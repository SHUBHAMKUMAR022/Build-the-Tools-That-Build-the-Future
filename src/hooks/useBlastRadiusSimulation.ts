"use client";

import { useCallback, useState } from "react";
import { findScenarioById } from "@/lib/scenarios";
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

  const [githubUrl, setGithubUrl] = useState<string>("");
  const [isFetchingGithub, setIsFetchingGithub] = useState<boolean>(false);
  const [githubStatusMessage, setGithubStatusMessage] = useState<string | null>(
    null
  );
  const [githubError, setGithubError] = useState<string | null>(null);

  const [result, setResult] = useState<SimulationResult>(initialResult);
  const [submittedCode, setSubmittedCode] = useState<string>(
    initialScenario.afterCode
  );
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationError, setSimulationError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>(
    `Loaded scenario ${initialScenario.title}. Risk score ${initialResult.summary.riskScore} out of 100.`
  );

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
        const response = await fetch("/api/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language: params.lang,
            beforeCode: params.before,
            afterCode: params.after,
            scenarioId: params.scenarioId,
            sourceLabel: params.label,
          }),
        });

        const data: unknown = await response.json();
        if (!response.ok) {
          const message = extractErrorMessage(
            data,
            "Simulation request failed."
          );
          setSimulationError(message);
          setLiveAnnouncement(`Simulation error: ${message}`);
          return;
        }

        const simResult = data as SimulationResult;
        setResult(simResult);
        setSubmittedCode(params.after);
        setLiveAnnouncement(
          `Simulation complete. Risk score ${simResult.summary.riskScore} out of 100. Gate status: ${simResult.summary.gateStatus}.`
        );
      } catch {
        const message = "Network error while running simulation.";
        setSimulationError(message);
        setLiveAnnouncement(message);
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
      setGithubError(null);
      setGithubStatusMessage(null);

      void runSimulationRequest({
        lang: scenario.language,
        before: scenario.beforeCode,
        after: scenario.afterCode,
        scenarioId: scenario.id,
        label: scenario.title,
      });
    },
    [runSimulationRequest]
  );

  const handleFetchGithub = useCallback(async (): Promise<void> => {
    setIsFetchingGithub(true);
    setGithubError(null);
    setGithubStatusMessage(null);
    setLiveAnnouncement("Importing file from GitHub...");

    try {
      const response = await fetch("/api/fetch-github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: githubUrl }),
      });

      const data: unknown = await response.json();
      if (!response.ok) {
        const message = extractErrorMessage(
          data,
          "Failed to fetch GitHub raw file."
        );
        setGithubError(message);
        setLiveAnnouncement(`GitHub import failed: ${message}`);
        return;
      }

      const payload = data as {
        code: string;
        sourceLabel: string;
        inferredLanguage: SupportedLanguage | null;
      };

      setBeforeCode("");
      setAfterCode(payload.code);
      setActiveScenarioId(undefined);
      setSourceLabel(payload.sourceLabel);
      if (payload.inferredLanguage) {
        setLanguage(payload.inferredLanguage);
      }
      setGithubStatusMessage(`Imported ${payload.sourceLabel}`);
      setLiveAnnouncement(`Imported ${payload.sourceLabel} from GitHub.`);
    } catch {
      const message = "Network error while fetching GitHub raw file.";
      setGithubError(message);
      setLiveAnnouncement(message);
    } finally {
      setIsFetchingGithub(false);
    }
  }, [githubUrl]);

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
    githubUrl,
    setGithubUrl,
    isFetchingGithub,
    githubStatusMessage,
    githubError,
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

function extractErrorMessage(data: unknown, fallback: string): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof (data as { error: unknown }).error === "string"
  ) {
    return (data as { error: string }).error;
  }
  return fallback;
}
