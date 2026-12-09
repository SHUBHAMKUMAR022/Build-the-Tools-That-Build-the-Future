const ALLOWED_DIAGRAM_HEADERS = [
  "flowchart ",
  "flowchart\n",
  "graph ",
  "graph\n",
  "sequenceDiagram",
];

/**
 * Sanitizes Mermaid diagram source before passing to Mermaid.js.
 * Strips dangerous directives (`click`, `href`, HTML script tags, javascript: URIs)
 * and ensures a safe flowchart/graph header is present.
 */
export function sanitizeMermaidSyntax(raw: string): string {
  const cleanedLines = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/<[^>]*>/g, "").trimEnd())
    .filter((line) => {
      const lower = line.trim().toLowerCase();
      if (!lower) return false;
      if (lower.startsWith("click ")) return false;
      if (lower.includes("javascript:")) return false;
      if (lower.includes("vbscript:")) return false;
      if (lower.includes("data:text/html")) return false;
      if (lower.startsWith("%%{")) return false;
      return true;
    });

  const joined = cleanedLines.join("\n").trim();
  if (!joined) {
    return "flowchart TD\n  Entry[Changed Module] --> Downstream[Downstream Callers]";
  }

  const hasAllowedHeader = ALLOWED_DIAGRAM_HEADERS.some((header) =>
    joined.startsWith(header)
  );

  if (!hasAllowedHeader) {
    return `flowchart TD\n${joined}`;
  }

  return joined;
}

/**
 * Sanitizes rendered SVG markup by stripping scripts, foreignObject blocks,
 * and inline event handlers so no unsafe HTML execution can occur.
 */
export function sanitizeSvgMarkup(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

/**
 * Extracts readable fallback node/edge lines from Mermaid syntax for accessible
 * text fallback when SVG rendering is unavailable or fails.
 */
export function extractMermaidTextFallback(mermaidSource: string): string[] {
  return sanitizeMermaidSyntax(mermaidSource)
    .split("\n")
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !line.startsWith("flowchart") &&
        !line.startsWith("graph") &&
        !line.startsWith("classDef") &&
        !line.startsWith("style ")
    );
}
