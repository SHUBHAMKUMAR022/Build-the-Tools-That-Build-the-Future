"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { GitBranch, ListTree } from "lucide-react";
import {
  extractMermaidTextFallback,
  sanitizeMermaidSyntax,
  sanitizeSvgMarkup,
} from "@/lib/mermaid";

interface MermaidDiagramProps {
  chart: string;
}

export function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const uniqueId = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [renderFailed, setRenderFailed] = useState(false);
  const [showTextFallback, setShowTextFallback] = useState(false);
  const [isRendering, setIsRendering] = useState(true);

  const sanitizedChart = useMemo(() => sanitizeMermaidSyntax(chart), [chart]);
  const textFallbackLines = useMemo(
    () => extractMermaidTextFallback(sanitizedChart),
    [sanitizedChart]
  );

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      setIsRendering(true);
      setRenderFailed(false);

      try {
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          htmlLabels: false,
          themeVariables: {
            background: "#050507",
            primaryColor: "#0C0D12",
            primaryTextColor: "#F8FAFC",
            primaryBorderColor: "#22D3EE",
            lineColor: "#22D3EE",
            secondaryColor: "#11131A",
            tertiaryColor: "#0C0D12",
            textColor: "#F8FAFC",
            nodeTextColor: "#F8FAFC",
            edgeLabelBackground: "#0C0D12",
            fontFamily: "JetBrains Mono, ui-monospace, monospace",
            fontSize: "13px",
          },
          themeCSS: `
            .node text, .node tspan, .nodeLabel, .label text, .label tspan {
              fill: #F8FAFC !important;
              color: #F8FAFC !important;
            }
            .node text, .node .label {
              text-anchor: middle;
            }
            .edgeLabel text, .edgeLabel tspan, .edgeLabel .label text {
              fill: #F8FAFC !important;
              color: #F8FAFC !important;
            }
          `,
          flowchart: {
            htmlLabels: false,
            curve: "basis",
            padding: 16,
            nodeSpacing: 40,
            rankSpacing: 50,
          },
        });

        const renderId = `blastradius-${uniqueId}-${Date.now()}`;
        const { svg } = await mermaid.render(renderId, sanitizedChart);
        if (cancelled) return;

        const cleanSvg = sanitizeSvgMarkup(svg);
        const container = containerRef.current;
        if (!container) return;

        const parser = new DOMParser();
        const doc = parser.parseFromString(cleanSvg, "image/svg+xml");
        const svgElement = doc.documentElement;
        if (!svgElement || svgElement.tagName.toLowerCase() !== "svg") {
          throw new Error("Invalid SVG output");
        }

        const styleEl = doc.createElementNS("http://www.w3.org/2000/svg", "style");
        styleEl.textContent = `
          .node text, .node tspan, .nodeLabel, .label text, .label tspan {
            fill: #F8FAFC !important;
            color: #F8FAFC !important;
          }
          .node text, .node .label {
            text-anchor: middle;
          }
        `;
        svgElement.prepend(styleEl);

        svgElement.setAttribute("class", "mx-auto max-w-full h-auto");
        svgElement.removeAttribute("height");
        container.replaceChildren(document.importNode(svgElement, true));
        setIsRendering(false);
      } catch {
        if (!cancelled) {
          setRenderFailed(true);
          setIsRendering(false);
        }
      }
    }

    if (!showTextFallback) {
      void renderDiagram();
    } else {
      setIsRendering(false);
    }

    return () => {
      cancelled = true;
    };
  }, [sanitizedChart, showTextFallback, uniqueId]);

  const showingFallback = showTextFallback || renderFailed;

  return (
    <div className="rounded-xl border border-[#1E2028] bg-[#050507] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2028] pb-3">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
            Dependency & Failure Blast Radius
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowTextFallback((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2028] bg-[#0C0D12] px-2.5 py-1 font-mono text-[11px] text-[#94A3B8] transition-colors hover:border-[#22D3EE]/50 hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
        >
          <ListTree className="h-3.5 w-3.5" aria-hidden="true" />
          {showingFallback && !renderFailed
            ? "Show Interactive Graph"
            : "Safe Text Fallback"}
        </button>
      </div>

      {showingFallback ? (
        <div className="space-y-2 rounded-lg border border-[#1E2028] bg-[#0C0D12] p-3">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
            {renderFailed
              ? "Graph Fallback View (Sanitized Dependency Flow)"
              : "Structured Dependency Flow"}
          </p>
          <ul className="space-y-1.5 font-mono text-xs text-[#F8FAFC]">
            {textFallbackLines.map((line, index) => (
              <li
                key={`${index}-${line.slice(0, 20)}`}
                className="rounded border border-[#1E2028]/80 bg-[#050507] px-2.5 py-1.5 text-[#22D3EE]"
              >
                {line}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="relative min-h-[220px] overflow-x-auto">
          {isRendering && (
            <div className="flex h-[220px] items-center justify-center font-mono text-xs text-[#94A3B8]">
              Rendering Blast Radius topology...
            </div>
          )}
          <div
            ref={containerRef}
            className={
              isRendering
                ? "hidden"
                : "mermaid-obsidian flex justify-center py-2"
            }
            aria-label="Blast radius dependency graph"
          />
        </div>
      )}
    </div>
  );
}
