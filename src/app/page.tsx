import React from "react";
import { BlastRadiusStudio } from "@/components/BlastRadiusStudio";
import { buildDemoSimulation } from "@/lib/demo-fallback";
import { PRESET_SCENARIOS } from "@/lib/scenarios";

/**
 * Server-rendered entry page hydrating BlastRadiusStudio with the default scenario.
 */
export default function HomePage(): React.ReactElement {
  const initialScenario = PRESET_SCENARIOS[0];
  const initialResult = buildDemoSimulation({
    language: initialScenario.language,
    beforeCode: initialScenario.beforeCode,
    afterCode: initialScenario.afterCode,
    scenarioId: initialScenario.id,
    sourceLabel: initialScenario.title,
  });

  return (
    <BlastRadiusStudio
      initialScenario={initialScenario}
      initialResult={initialResult}
    />
  );
}
