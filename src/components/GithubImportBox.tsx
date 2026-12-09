"use client";

import React from "react";
import { Loader2, ShieldCheck } from "lucide-react";

interface GithubImportBoxProps {
  githubUrl: string;
  onGithubUrlChange: (url: string) => void;
  onFetchGithub: () => void;
  isFetchingGithub: boolean;
  githubStatusMessage: string | null;
  githubError: string | null;
}

/**
 * SSRF-hardened raw GitHub file importer form.
 */
export function GithubImportBox({
  githubUrl,
  onGithubUrlChange,
  onFetchGithub,
  isFetchingGithub,
  githubStatusMessage,
  githubError,
}: GithubImportBoxProps): React.ReactElement {
  return (
    <div className="space-y-2.5 rounded-xl border border-[#1E2638] bg-[#0B0E17] p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Allowed source: public{" "}
          <code className="font-mono">https://raw.githubusercontent.com/</code>{" "}
          files
        </span>
      </div>

      <label htmlFor="github-raw-url" className="sr-only">
        Public GitHub Raw File URL
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="github-raw-url"
          type="url"
          value={githubUrl}
          onChange={(e) => onGithubUrlChange(e.target.value)}
          placeholder="https://raw.githubusercontent.com/owner/repo/main/src/auth.ts"
          className="flex-1 rounded-xl border border-[#1E2638] bg-[#111520] px-3 py-2 font-mono text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        />
        <button
          type="button"
          onClick={onFetchGithub}
          disabled={isFetchingGithub}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/10 px-4 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          {isFetchingGithub ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Importing...
            </>
          ) : (
            "Import File"
          )}
        </button>
      </div>

      {githubStatusMessage && (
        <p className="text-xs font-medium text-[#10B981]">
          {githubStatusMessage}
        </p>
      )}
      {githubError && (
        <p role="alert" className="text-xs font-medium text-[#F43F5E]">
          {githubError}
        </p>
      )}
    </div>
  );
}
