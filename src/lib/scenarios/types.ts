import type {
  PresetScenario,
  SimulateRequestPayload,
  SimulationResult,
} from "@/types/analysis";

export type { PresetScenario, SimulateRequestPayload, SimulationResult };

/**
 * Builder function producing a deterministic Demo Mode simulation result for a given timestamp.
 */
export type ScenarioMockBuilder = (analyzedAt: string) => SimulationResult;
