"use client";

import { useCallback, useState } from "react";
import { useGithubImport } from "@/hooks/useGithubImport";
import { findScenarioById } from "@/lib/scenarios";
import { postSimulation, StudioApiError } from "@/lib/studio-api";
import type {
  InputMode,
  PresetScenario,
  SimulationResult,
  SupportedLanguage,
} from "@/types/analysis";

export interface UseBlastRadiusSimulationReturn {
  inputMode: InputMode;
  setInputMode: (mode: InputMode) => void;
  language: SupportedLanguage;
  setLanguage: (language: SupportedLanguage) => void;
  beforeCode: string;
  afterCode: string;
  activeScenarioId: string | undefined;
  sourceLabel: string;
  githubUrl: string;
  setGithubUrl: (url: string) => void;
  isFetchingGithub: boolean;
  githubStatusMessage: string | null;
  githubError: string | null;
  result: SimulationResult;
  submittedCode: string;
  isSimulating: boolean;
  simulationError: string | null;
  liveAnnouncement: string;
  handleSelectScenario: (scenarioId: string) => void;
  handleFetchGithub: () => Promise<void>;
  handleRunSimulation: () => void;
  handleBeforeChange: (value: string) => void;
  handleAfterChange: (value: string) => void;
}

/**
 * Manages client state, scenario switching, GitHub raw file import,
 * and /api/simulate execution for BlastRadiusStudio.
 */
export function useBlastRadiusSimulation(
  initialScenario: PresetScenario,
  initialResult: SimulationResult
): UseBlastRadiusSimulationReturn {
  const [inputMode, setInputMode] = useState<InputMode>("diff");
  const [language, setLanguage] = useState<SupportedLanguage>(
    initialScenario.language
  );
  const [beforeCode, setBeforeCode] = useState<string>(
    initialScenario.beforeCode
  );
  const [afterCode, setAfterCode] = useState<string>(initialScenario.afterCode);
  const [activeScenarioId, setActiveScenarioId] = useState<string | undefined>(
    initialScenario.id
  );
  const [sourceLabel, setSourceLabel] = useState<string>(initialScenario.title);

  const [result, setResult] = useState<SimulationResult>(initialResult);
  const [submittedCode, setSubmittedCode] = useState<string>(
    initialScenario.afterCode
  );
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationError, setSimulationError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>(
    `Loaded scenario ${initialScenario.title}. Risk score ${initialResult.summary.riskScore} out of 100.`
  );

  const github = useGithubImport();

  const runSimulationRequest = useCallback(
    async (params: {
      lang: SupportedLanguage;
      before: string;
      after: string;
      scenarioId?: string;
      label?: string;
    }): Promise<void> => {
      setIsSimulating(true);
      setSimulationError(null);
      setLiveAnnouncement("Running BlastRadius simulation...");

      try {
        const simResult = await postSimulation({
          language: params.lang,
          beforeCode: params.before,
          afterCode: params.after,
          scenarioId: params.scenarioId,
          sourceLabel: params.label,
        });
        setResult(simResult);
        setSubmittedCode(params.after);
        setLiveAnnouncement(
          `Simulation complete. Risk score ${simResult.summary.riskScore} out of 100. Gate status: ${simResult.summary.gateStatus}.`
        );
      } catch (error: unknown) {
        const message =
          error instanceof StudioApiError
            ? error.message
            : "Network error while running simulation.";
        setSimulationError(message);
        setLiveAnnouncement(`Simulation error: ${message}`);
      } finally {
        setIsSimulating(false);
      }
    },
    []
  );

  const handleSelectScenario = useCallback(
    (scenarioId: string): void => {
      const scenario = findScenarioById(scenarioId);
      if (!scenario) return;

      setInputMode("diff");
      setLanguage(scenario.language);
      setBeforeCode(scenario.beforeCode);
      setAfterCode(scenario.afterCode);
      setActiveScenarioId(scenario.id);
      setSourceLabel(scenario.title);
      github.clearGithubMessages();

      void runSimulationRequest({
        lang: scenario.language,
        before: scenario.beforeCode,
        after: scenario.afterCode,
        scenarioId: scenario.id,
        label: scenario.title,
      });
    },
    [github, runSimulationRequest]
  );

  const handleFetchGithub = useCallback(async (): Promise<void> => {
    await github.importFromGithub((payload) => {
      setBeforeCode("");
      setAfterCode(payload.code);
      setActiveScenarioId(undefined);
      setSourceLabel(payload.sourceLabel);
      if (payload.inferredLanguage) {
        setLanguage(payload.inferredLanguage);
      }
    }, setLiveAnnouncement);
  }, [github]);

  const handleRunSimulation = useCallback((): void => {
    void runSimulationRequest({
      lang: language,
      before: inputMode === "diff" ? beforeCode : "",
      after: afterCode,
      scenarioId: activeScenarioId,
      label: sourceLabel,
    });
  }, [
    activeScenarioId,
    afterCode,
    beforeCode,
    inputMode,
    language,
    runSimulationRequest,
    sourceLabel,
  ]);

  const handleBeforeChange = useCallback((value: string): void => {
    setBeforeCode(value);
    setActiveScenarioId(undefined);
    setSourceLabel("Custom Code Diff");
  }, []);

  const handleAfterChange = useCallback(
    (value: string): void => {
      setAfterCode(value);
      setActiveScenarioId(undefined);
      if (inputMode !== "github") {
        setSourceLabel(
          inputMode === "diff" ? "Custom Code Diff" : "Single-File Audit"
        );
      }
    },
    [inputMode]
  );

  return {
    inputMode,
    setInputMode,
    language,
    setLanguage,
    beforeCode,
    afterCode,
    activeScenarioId,
    sourceLabel,
    githubUrl: github.githubUrl,
    setGithubUrl: github.setGithubUrl,
    isFetchingGithub: github.isFetchingGithub,
    githubStatusMessage: github.githubStatusMessage,
    githubError: github.githubError,
    result,
    submittedCode,
    isSimulating,
    simulationError,
    liveAnnouncement,
    handleSelectScenario,
    handleFetchGithub,
    handleRunSimulation,
    handleBeforeChange,
    handleAfterChange,
  };
}
