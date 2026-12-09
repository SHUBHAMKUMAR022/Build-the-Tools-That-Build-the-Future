import type { SimulationResult } from "@/types/analysis";

/**
 * Builds the deterministic Demo Mode simulation report for the Concurrent Bank Transfer scenario.
 */
export function buildBankTransferMockReport(
  analyzedAt: string
): SimulationResult {
  return {
    summary: {
      riskScore: 93,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "AB-BA goroutine deadlock, self-transfer hang & negative amount fund theft",
      executiveSummary:
        "Locking from.mu then to.mu without canonical ID ordering causes a fatal AB-BA deadlock whenever two goroutines concurrently run Transfer(A, B) and Transfer(B, A). Calling Transfer(A, A) also deadlocks immediately on a non-reentrant sync.Mutex, and omitting amount <= 0 validation allows negative transfers to drain the destination account.",
      impactedServices: [
        "Core Ledger Transfer Engine",
        "Settlement Worker Pool",
        "Account Balance API",
      ],
    },
    mermaidGraph: `flowchart TD
  G1["Goroutine 1: Transfer(A -> B)"] -->|"Locks A.mu"| WaitB["Waits for B.mu"]
  G2["Goroutine 2: Transfer(B -> A)"] -->|"Locks B.mu"| WaitA["Waits for A.mu"]
  WaitB --> Deadlock["Permanent AB-BA Deadlock"]
  WaitA --> Deadlock
  Self["Transfer(A -> A)"] -->|"Double-locks A.mu"| Deadlock
  Neg["amount = -10000"] -->|"from.Balance -= -10000"| Theft["Unauthorized Fund Theft"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Nil account or self-transfer causes panic or immediate deadlock",
        component: "Transfer(from, to, amount)",
        impact:
          "Removing nil and from.ID == to.ID guards causes nil-pointer panic or permanent mutex deadlock.",
        severity: "CRITICAL",
      },
      {
        id: "bc-2",
        title: "Negative transfer amount validation removed",
        component: "amount check",
        impact:
          "Negative amounts pass from.Balance < amount and transfer money in reverse from recipient to sender.",
        severity: "CRITICAL",
      },
      {
        id: "bc-3",
        title: "Canonical lock ordering removed",
        component: "sync.Mutex acquisition",
        impact:
          "Concurrent bidirectional transfers deadlock worker goroutines permanently.",
        severity: "CRITICAL",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Concurrent Bidirectional AB-BA Deadlock",
        category: "Concurrency Deadlock",
        maliciousInput: `go Transfer(acctA, acctB, 100) + go Transfer(acctB, acctA, 100)`,
        expectedBehavior:
          "Goroutine 1 holds acctA.mu waiting on acctB.mu while Goroutine 2 holds acctB.mu waiting on acctA.mu forever.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Negative Transfer Reverse Theft",
        category: "Business Logic Exploit",
        maliciousInput: `Transfer(attackerAcct, victimAcct, -50000)`,
        expectedBehavior:
          "Check from.Balance < -50000 is false; attackerAcct gains +50000 and victimAcct loses -50000.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "Self-Transfer Mutex Hang",
        category: "Deadlock",
        maliciousInput: `Transfer(acctA, acctA, 10)`,
        expectedBehavior:
          "Acquires acctA.mu twice on non-reentrant sync.Mutex, hanging the goroutine permanently.",
        severity: "HIGH",
      },
    ],
    healedCode: `package ledger

import (
	"errors"
	"sync"
)

type Account struct {
	ID      string
	Balance int64
	mu      sync.Mutex
}

func Transfer(from, to *Account, amount int64) error {
	if from == nil || to == nil || from.ID == to.ID {
		return errors.New("invalid transfer accounts")
	}
	if amount <= 0 {
		return errors.New("transfer amount must be positive")
	}

	first, second := from, to
	if to.ID < from.ID {
		first, second = to, from
	}

	first.mu.Lock()
	defer first.mu.Unlock()
	second.mu.Lock()
	defer second.mu.Unlock()

	if from.Balance < amount {
		return errors.New("insufficient funds")
	}

	from.Balance -= amount
	to.Balance += amount
	return nil
}`,
    regressionTests: `package ledger

import (
	"sync"
	"testing"
)

func TestTransferBlocksNegativeAndSelfTransfer(t *testing.T) {
	a := &Account{ID: "acct-a", Balance: 500}
	b := &Account{ID: "acct-b", Balance: 500}

	if err := Transfer(a, b, -100); err == nil {
		t.Fatal("expected error for negative transfer amount")
	}
	if err := Transfer(a, a, 10); err == nil {
		t.Fatal("expected error for self-transfer")
	}
}

func TestConcurrentBidirectionalTransfersDoNotDeadlock(t *testing.T) {
	a := &Account{ID: "acct-a", Balance: 10000}
	b := &Account{ID: "acct-b", Balance: 10000}

	var wg sync.WaitGroup
	for i := 0; i < 100; i++ {
		wg.Add(2)
		go func() { defer wg.Done(); _ = Transfer(a, b, 10) }()
		go func() { defer wg.Done(); _ = Transfer(b, a, 10) }()
	}
	wg.Wait()

	if a.Balance+b.Balance != 20000 {
		t.Fatalf("conservation invariant violated: got %d", a.Balance+b.Balance)
	}
}`,
    testFramework: "go test",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Positive transfer amount & account validation",
        passed: false,
        details: "Negative amounts and nil/self accounts are not rejected.",
      },
      {
        id: "chk-2",
        category: "Error Handling",
        check: "Deadlock-free deterministic mutex lock ordering",
        passed: false,
        details: "Locks acquired in caller order instead of sorted Account.ID.",
      },
      {
        id: "chk-3",
        category: "Complexity",
        check: "O(1) lock acquisition and balance update",
        passed: true,
        details: "Constant-time balance mutation without allocations.",
      },
      {
        id: "chk-4",
        category: "Maintainability",
        check: "Clear Go error returns & deferred unlocks",
        passed: true,
        details: "Uses defer Unlock() cleanly after acquiring mutexes.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}
