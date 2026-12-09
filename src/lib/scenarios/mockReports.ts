import { buildAvatarUploadMockReport } from "@/lib/scenarios/mocks/avatarUpload";
import { buildBankTransferMockReport } from "@/lib/scenarios/mocks/bankTransfer";
import { buildCartMockReport } from "@/lib/scenarios/mocks/cart";
import { buildGenericMockReport } from "@/lib/scenarios/mocks/generic";
import { buildInventoryJavaMockReport } from "@/lib/scenarios/mocks/inventoryJava";
import { buildJwtMockReport } from "@/lib/scenarios/mocks/jwt";
import { buildRedisLimiterMockReport } from "@/lib/scenarios/mocks/redisLimiter";
import { buildSqlSearchMockReport } from "@/lib/scenarios/mocks/sqlSearch";
import { buildStripeMockReport } from "@/lib/scenarios/mocks/stripe";
import type { ScenarioMockBuilder } from "@/lib/scenarios/types";
import type { SimulateRequestPayload, SimulationResult } from "@/types/analysis";

const SCENARIO_MOCK_BUILDERS: Record<string, ScenarioMockBuilder> = {
  "stripe-webhook": buildStripeMockReport,
  "jwt-middleware": buildJwtMockReport,
  "cart-pricing": buildCartMockReport,
  "sql-user-search": buildSqlSearchMockReport,
  "redis-rate-limiter": buildRedisLimiterMockReport,
  "bank-transfer-go": buildBankTransferMockReport,
  "avatar-upload-ts": buildAvatarUploadMockReport,
  "inventory-reservation-java": buildInventoryJavaMockReport,
};

function inferScenarioIdFromCode(afterCode: string): string | undefined {
  if (
    afterCode.includes("handleStripeWebhook") &&
    afterCode.includes("payment_intent.succeeded")
  ) {
    return "stripe-webhook";
  }
  if (
    afterCode.includes("authenticateRequest") &&
    afterCode.includes("x-internal-service")
  ) {
    return "jwt-middleware";
  }
  if (afterCode.includes("calculate_checkout_total")) {
    return "cart-pricing";
  }
  if (afterCode.includes("search_users")) {
    return "sql-user-search";
  }
  if (afterCode.includes("createRateLimiter")) {
    return "redis-rate-limiter";
  }
  if (afterCode.includes("func Transfer(") && afterCode.includes("sync.Mutex")) {
    return "bank-transfer-go";
  }
  if (afterCode.includes("saveUserAvatar")) {
    return "avatar-upload-ts";
  }
  if (afterCode.includes("reserveStock")) {
    return "inventory-reservation-java";
  }
  return undefined;
}

/**
 * Generates deterministic, scenario-aware simulation output when GEMINI_API_KEY
 * is absent or when an upstream fallback is needed.
 */
export function buildDemoSimulation(
  payload: SimulateRequestPayload
): SimulationResult {
  const analyzedAt = new Date().toISOString();
  const matchedId =
    payload.scenarioId ?? inferScenarioIdFromCode(payload.afterCode);

  if (matchedId && matchedId in SCENARIO_MOCK_BUILDERS) {
    return SCENARIO_MOCK_BUILDERS[matchedId](analyzedAt);
  }

  return buildGenericMockReport(payload, analyzedAt);
}
