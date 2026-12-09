import type { SimulationResult } from "@/types/analysis";

/**
 * Builds the deterministic Demo Mode simulation report for the Order Inventory Reservation scenario.
 */
export function buildInventoryJavaMockReport(
  analyzedAt: string
): SimulationResult {
  return {
    summary: {
      riskScore: 88,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "NullPointerException on unknown SKU, negative stock oversell & check-then-act race",
      executiveSummary:
        "Unboxing stock.get(sku) directly into primitive int throws a NullPointerException whenever an unknown SKU is passed. Furthermore, checking available >= 0 instead of available >= quantity allows reserving more units than exist in stock—driving inventory negative—and non-atomic Map get/put calls oversell the final unit under concurrent checkouts.",
      impactedServices: [
        "Order Fulfillment Service",
        "Warehouse Inventory Cache",
        "Checkout Reservation API",
      ],
    },
    mermaidGraph: `flowchart TD
  Checkout["Concurrent Checkout Requests"] --> Reserve["reserveStock(sku, qty)"]
  Reserve -->|"Unknown SKU -> null unbox"| NPE["NullPointerException (500)"]
  Reserve -->|"available >= 0 (off-by-one)"| NegStock["Negative Inventory Oversell"]
  Reserve -->|"Non-atomic get/put race"| Race["Double-Reserved Final Unit"]
  NegStock --> Warehouse["Backorder Fulfillment Failure"]
  Race --> Warehouse`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Unknown SKU throws NullPointerException instead of returning false",
        component: "int available = stock.get(sku)",
        impact:
          "Callers expecting boolean false for out-of-catalog SKUs suffer unhandled 500 exceptions.",
        severity: "CRITICAL",
      },
      {
        id: "bc-2",
        title: "Non-positive quantity validation removed",
        component: "reserveStock(sku, quantity)",
        impact:
          "Negative quantities silently add phantom stock to inventory instead of throwing IllegalArgumentException.",
        severity: "HIGH",
      },
      {
        id: "bc-3",
        title: "Atomic ConcurrentHashMap.computeIfPresent replaced with unsynchronized Map",
        component: "InventoryService.stock",
        impact:
          "Multithreaded checkout workers corrupt inventory counts and oversell.",
        severity: "CRITICAL",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Missing SKU NullPointerException Crash",
        category: "Null Dereference",
        maliciousInput: `reserveStock("SKU-DOES-NOT-EXIST", 1)`,
        expectedBehavior:
          "stock.get(sku) returns null; Java auto-unboxing to int immediately throws NullPointerException.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Off-by-One Oversell When Stock Hits Zero",
        category: "Boundary Condition",
        maliciousInput: `stock["SKU-1"] = 0; reserveStock("SKU-1", 5)`,
        expectedBehavior:
          "Condition available >= 0 evaluates true for 0, setting stock to -5 and confirming an unfulfillable order.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "Negative Quantity Phantom Stock Injection",
        category: "Business Logic Exploit",
        maliciousInput: `stock["SKU-1"] = 1; reserveStock("SKU-1", -100)`,
        expectedBehavior: "Subtracts -100 from 1, inflating stock to 101.",
        severity: "HIGH",
      },
      {
        id: "ce-4",
        title: "Concurrent Last-Unit Race",
        category: "Concurrency Race",
        maliciousInput: `10 threads calling reserveStock("SKU-1", 1) when available == 1`,
        expectedBehavior:
          "Multiple threads read available=1 before stock.put(), overselling the last unit.",
        severity: "CRITICAL",
      },
    ],
    healedCode: `package inventory;

import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

public class InventoryService {
    private final ConcurrentHashMap<String, Integer> stock;

    public InventoryService(ConcurrentHashMap<String, Integer> stock) {
        this.stock = Objects.requireNonNull(stock, "stock map must not be null");
    }

    public boolean reserveStock(String sku, int quantity) {
        if (sku == null || sku.isBlank() || quantity <= 0) {
            throw new IllegalArgumentException("Invalid SKU or reservation quantity");
        }

        AtomicBoolean reserved = new AtomicBoolean(false);
        stock.computeIfPresent(sku, (key, available) -> {
            if (available >= quantity) {
                reserved.set(true);
                return available - quantity;
            }
            return available;
        });
        return reserved.get();
    }
}`,
    regressionTests: `package inventory;

import static org.junit.jupiter.api.Assertions.*;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.Test;

class InventoryServiceTest {
    @Test
    void returnsFalseWithoutNpeForUnknownSku() {
        var service = new InventoryService(new ConcurrentHashMap<>());
        assertFalse(service.reserveStock("SKU-UNKNOWN", 1));
    }

    @Test
    void blocksOversellWhenQuantityExceedsStock() {
        var map = new ConcurrentHashMap<String, Integer>();
        map.put("SKU-1", 0);
        var service = new InventoryService(map);
        assertFalse(service.reserveStock("SKU-1", 5));
        assertEquals(0, map.get("SKU-1"));
    }

    @Test
    void rejectsZeroOrNegativeQuantities() {
        var map = new ConcurrentHashMap<String, Integer>();
        map.put("SKU-1", 10);
        var service = new InventoryService(map);
        assertThrows(IllegalArgumentException.class, () -> service.reserveStock("SKU-1", -2));
    }
}`,
    testFramework: "JUnit 5",
    checklist: [
      {
        id: "chk-1",
        category: "Error Handling",
        check: "Null-safe SKU lookup without primitive unboxing NPE",
        passed: false,
        details: "Unboxes nullable Integer directly to int.",
      },
      {
        id: "chk-2",
        category: "Security",
        check: "Atomic check-and-decrement preventing overselling",
        passed: false,
        details:
          "Uses non-atomic get/put and checks available >= 0 instead of >= quantity.",
      },
      {
        id: "chk-3",
        category: "Error Handling",
        check: "Reject null/blank SKU and quantity <= 0",
        passed: false,
        details: "Negative quantity inflates available inventory.",
      },
      {
        id: "chk-4",
        category: "Complexity",
        check: "O(1) hash map reservation",
        passed: true,
        details: "Single atomic hash bucket operation per reservation.",
      },
      {
        id: "chk-5",
        category: "Maintainability",
        check: "Thread-safe ConcurrentHashMap contract",
        passed: false,
        details: "Downgraded ConcurrentHashMap dependency to unsynchronized Map.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}
