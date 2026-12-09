import { BACKEND_SCENARIOS } from "@/lib/scenarios/catalog/backend";
import { FINTECH_SCENARIOS } from "@/lib/scenarios/catalog/fintech";
import { SECURITY_SCENARIOS } from "@/lib/scenarios/catalog/security";
import type { PresetScenario } from "@/types/analysis";

/**
 * Complete catalog of 8 realistic pre-deployment engineering scenarios across
 * TypeScript, Python, JavaScript, Go, and Java.
 */
export const PRESET_SCENARIOS: readonly PresetScenario[] = [
  FINTECH_SCENARIOS[0], // stripe-webhook
  SECURITY_SCENARIOS[0], // jwt-middleware
  FINTECH_SCENARIOS[1], // cart-pricing
  SECURITY_SCENARIOS[1], // sql-user-search
  BACKEND_SCENARIOS[0], // redis-rate-limiter
  FINTECH_SCENARIOS[2], // bank-transfer-go
  SECURITY_SCENARIOS[2], // avatar-upload-ts
  BACKEND_SCENARIOS[1], // inventory-reservation-java
];

/**
 * Finds a preset scenario by its unique identifier.
 */
export function findScenarioById(
  id: string | undefined
): PresetScenario | undefined {
  if (!id) return undefined;
  return PRESET_SCENARIOS.find((scenario) => scenario.id === id);
}
