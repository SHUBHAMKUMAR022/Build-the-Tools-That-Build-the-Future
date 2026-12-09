import { computeLineDiff, type DiffLine } from "@/lib/diff-lcs";

export { computeLineDiff };
export type { DiffLine, DiffLineKind } from "@/lib/diff-lcs";

export interface SideBySideCell {
  lineNumber: number | null;
  content: string;
  kind: "unchanged" | "added" | "removed" | "empty";
}

export interface SideBySideRow {
  left: SideBySideCell;
  right: SideBySideCell;
}

export interface DiffStats {
  added: number;
  removed: number;
  unchanged: number;
}

/**
 * Aligns line-by-line diff output into paired side-by-side rows and summary stats.
 */
export function computeSideBySideDiff(
  original: string,
  modified: string
): { rows: SideBySideRow[]; stats: DiffStats } {
  const lines = computeLineDiff(original, modified);
  const rows: SideBySideRow[] = [];
  const stats: DiffStats = { added: 0, removed: 0, unchanged: 0 };

  let idx = 0;
  while (idx < lines.length) {
    const current = lines[idx];
    if (current.kind === "unchanged") {
      stats.unchanged += 1;
      rows.push({
        left: {
          lineNumber: current.oldLineNumber,
          content: current.content,
          kind: "unchanged",
        },
        right: {
          lineNumber: current.newLineNumber,
          content: current.content,
          kind: "unchanged",
        },
      });
      idx += 1;
      continue;
    }

    const removedBatch: DiffLine[] = [];
    const addedBatch: DiffLine[] = [];

    while (idx < lines.length && lines[idx].kind === "removed") {
      removedBatch.push(lines[idx]);
      stats.removed += 1;
      idx += 1;
    }

    while (idx < lines.length && lines[idx].kind === "added") {
      addedBatch.push(lines[idx]);
      stats.added += 1;
      idx += 1;
    }

    const pairCount = Math.max(removedBatch.length, addedBatch.length);
    for (let k = 0; k < pairCount; k += 1) {
      const rem = removedBatch[k];
      const add = addedBatch[k];
      rows.push({
        left: rem
          ? {
              lineNumber: rem.oldLineNumber,
              content: rem.content,
              kind: "removed",
            }
          : { lineNumber: null, content: "", kind: "empty" },
        right: add
          ? {
              lineNumber: add.newLineNumber,
              content: add.content,
              kind: "added",
            }
          : { lineNumber: null, content: "", kind: "empty" },
      });
    }
  }

  return { rows, stats };
}
