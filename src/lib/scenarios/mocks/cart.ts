import type { SimulationResult } from "@/types/analysis";

/**
 * Builds the deterministic Demo Mode simulation report for the Cart Pricing Engine scenario.
 */
export function buildCartMockReport(analyzedAt: string): SimulationResult {
  return {
    summary: {
      riskScore: 89,
      gateStatus: "BLOCK DEPLOY",
      headline:
        "Negative quantity credit exploit, >100% discount inversion & IEEE-754 float drift",
      executiveSummary:
        "Replacing Decimal with binary float causes cent-level rounding errors in financial totals. More critically, removing validation on item.quantity, unit_price, and discount_percent enables attackers to pass negative quantities or >100% coupons to produce negative checkout charges.",
      impactedServices: [
        "Checkout Pricing Service",
        "Stripe Charge Amount Builder",
        "Promo Coupon Validator",
        "Invoice & Tax Reconciliation",
      ],
    },
    mermaidGraph: `flowchart TD
  Cart["Cart Checkout Request"] --> Engine["calculate_checkout_total()"]
  Engine -->|"quantity = -5"| NegQty["Negative Subtotal Exploit"]
  Engine -->|"discount_percent = 150"| OverDiscount["Total Inversion (< 0)"]
  Engine -->|"IEEE-754 float math"| Drift["0.1 + 0.2 Rounding Drift"]
  NegQty --> Payment["Payment Gateway Receives Negative/Zero Charge"]
  OverDiscount --> Payment
  Drift --> Tax["Tax & Invoice Mismatch"]`,
    breakingChanges: [
      {
        id: "bc-1",
        title: "Return type changed from Decimal to float",
        component: "calculate_checkout_total()",
        impact:
          "Downstream callers expecting Decimal.quantize() or exact precision arithmetic will raise AttributeError or suffer rounding drift.",
        severity: "HIGH",
      },
      {
        id: "bc-2",
        title: "Invalid cart lines no longer raise ValueError",
        component: "CartItem quantity & unit_price checks",
        impact:
          "Zero or negative quantities silently reduce the cart total instead of failing validation.",
        severity: "CRITICAL",
      },
      {
        id: "bc-3",
        title: "CartItem mutability reintroduced",
        component: "CartItem dataclass",
        impact:
          "Removing frozen=True allows downstream mutation of line items mid-checkout.",
        severity: "MEDIUM",
      },
    ],
    chaosExploits: [
      {
        id: "ce-1",
        title: "Negative Quantity Credit Attack",
        category: "Business Logic Exploit",
        maliciousInput: `[CartItem("SKU-LAPTOP", 1000.0, 1), CartItem("SKU-CABLE", 20.0, -50)]`,
        expectedBehavior:
          "Total evaluates to 0.00, allowing attacker to check out a $1000 laptop for free.",
        severity: "CRITICAL",
      },
      {
        id: "ce-2",
        title: "Discount > 100% Negative Total Inversion",
        category: "Boundary Overflow",
        maliciousInput: `items=[CartItem("SKU-1", 50.0, 2)], discount_percent=150.0`,
        expectedBehavior:
          "Returns -50.0 instead of raising ValueError, causing payment gateway rejection or refund credit.",
        severity: "CRITICAL",
      },
      {
        id: "ce-3",
        title: "NaN / Infinity Poisoning",
        category: "Float NaN Trap",
        maliciousInput: `discount_percent = float("nan")`,
        expectedBehavior:
          "round(nan, 2) raises ValueError: cannot convert float NaN to integer or propagates NaN downstream.",
        severity: "HIGH",
      },
      {
        id: "ce-4",
        title: "IEEE-754 Cent Drift",
        category: "Precision Loss",
        maliciousInput: `items=[CartItem("SKU-A", 19.99, 3)], discount_percent=15.0`,
        expectedBehavior:
          "Binary float arithmetic introduces rounding discrepancies on half-cent boundaries across tax audits.",
        severity: "MEDIUM",
      },
    ],
    healedCode: `from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import List


@dataclass(frozen=True)
class CartItem:
    sku: str
    unit_price: Decimal
    quantity: int


def calculate_checkout_total(items: List[CartItem], discount_percent: Decimal) -> Decimal:
    if not items:
        return Decimal("0.00")

    try:
        discount = Decimal(str(discount_percent))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError("Invalid discount percentage") from exc

    if not discount.is_finite() or discount < Decimal("0") or discount > Decimal("100"):
        raise ValueError("Discount percent must be finite and between 0 and 100")

    subtotal = Decimal("0.00")
    for item in items:
        price = Decimal(str(item.unit_price))
        if not price.is_finite() or price < Decimal("0") or item.quantity <= 0:
            raise ValueError(f"Invalid item line for {item.sku}")
        subtotal += price * item.quantity

    multiplier = (Decimal("100") - discount) / Decimal("100")
    total = (subtotal * multiplier).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return max(total, Decimal("0.00"))`,
    regressionTests: `from decimal import Decimal
import pytest
from cart_pricing import CartItem, calculate_checkout_total


def test_blocks_negative_quantity_exploit():
    items = [
        CartItem("SKU-LAPTOP", Decimal("1000.00"), 1),
        CartItem("SKU-CABLE", Decimal("20.00"), -50),
    ]
    with pytest.raises(ValueError, match="Invalid item line"):
        calculate_checkout_total(items, Decimal("0"))


def test_blocks_over_100_percent_discount():
    items = [CartItem("SKU-1", Decimal("50.00"), 2)]
    with pytest.raises(ValueError, match="between 0 and 100"):
        calculate_checkout_total(items, Decimal("150"))


def test_exact_decimal_rounding_without_float_drift():
    items = [CartItem("SKU-A", Decimal("19.99"), 3)]
    assert calculate_checkout_total(items, Decimal("15")) == Decimal("50.97")`,
    testFramework: "Pytest",
    checklist: [
      {
        id: "chk-1",
        category: "Security",
        check: "Positive quantity & non-negative price bounds",
        passed: false,
        details: "Negative quantities and negative unit prices are accepted silently.",
      },
      {
        id: "chk-2",
        category: "Error Handling",
        check: "Discount clamped & finite-number guard",
        passed: false,
        details: "Allows discount_percent > 100, < 0, NaN, and Infinity.",
      },
      {
        id: "chk-3",
        category: "Maintainability",
        check: "Deterministic Decimal monetary precision",
        passed: false,
        details: "Replaced exact Decimal arithmetic with binary IEEE-754 float.",
      },
      {
        id: "chk-4",
        category: "Complexity",
        check: "Linear O(n) cart summation",
        passed: true,
        details: "Single pass over line items with O(1) auxiliary space.",
      },
    ],
    mode: "demo",
    modelUsed: "demo-engine-v1",
    analyzedAt,
  };
}
