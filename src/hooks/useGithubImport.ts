"use client";

import { useCallback, useState } from "react";
import {
  type GithubImportResponse,
  postGithubImport,
  StudioApiError,
} from "@/lib/studio-api";

export interface UseGithubImportReturn {
  githubUrl: string;
  setGithubUrl: (url: string) => void;
  isFetchingGithub: boolean;
  githubStatusMessage: string | null;
  githubError: string | null;
  clearGithubMessages: () => void;
  importFromGithub: (
    onImported: (payload: GithubImportResponse) => void,
    onAnnounce: (message: string) => void
  ) => Promise<void>;
}

/**
 * Manages raw.githubusercontent.com URL state, status feedback, and fetch lifecycle.
 */
export function useGithubImport(): UseGithubImportReturn {
  const [githubUrl, setGithubUrl] = useState<string>("");
  const [isFetchingGithub, setIsFetchingGithub] = useState<boolean>(false);
  const [githubStatusMessage, setGithubStatusMessage] = useState<string | null>(
    null
  );
  const [githubError, setGithubError] = useState<string | null>(null);

  const clearGithubMessages = useCallback((): void => {
    setGithubError(null);
    setGithubStatusMessage(null);
  }, []);

  const importFromGithub = useCallback(
    async (
      onImported: (payload: GithubImportResponse) => void,
      onAnnounce: (message: string) => void
    ): Promise<void> => {
      setIsFetchingGithub(true);
      setGithubError(null);
      setGithubStatusMessage(null);
      onAnnounce("Importing file from GitHub...");

      try {
        const payload = await postGithubImport(githubUrl);
        onImported(payload);
        setGithubStatusMessage(`Imported ${payload.sourceLabel}`);
        onAnnounce(`Imported ${payload.sourceLabel} from GitHub.`);
      } catch (error: unknown) {
        const message =
          error instanceof StudioApiError
            ? error.message
            : "Network error while fetching GitHub raw file.";
        setGithubError(message);
        onAnnounce(`GitHub import failed: ${message}`);
      } finally {
        setIsFetchingGithub(false);
      }
    },
    [githubUrl]
  );

  return {
    githubUrl,
    setGithubUrl,
    isFetchingGithub,
    githubStatusMessage,
    githubError,
    clearGithubMessages,
    importFromGithub,
  };
}
