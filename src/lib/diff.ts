export type DiffLineKind = "unchanged" | "added" | "removed";

export interface DiffLine {
  kind: DiffLineKind;
  content: string;
  oldLineNumber: number | null;
  newLineNumber: number | null;
}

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

const MAX_DP_CELLS = 400_000;

function splitLines(text: string): string[] {
  if (text.length === 0) {
    return [];
  }
  return text.replace(/\r\n/g, "\n").split("\n");
}

/**
 * Computes an exact LCS line-by-line diff for normal files, falling back to
 * a bounded linear comparison when inputs exceed the DP table budget.
 */
export function computeLineDiff(original: string, modified: string): DiffLine[] {
  const oldLines = splitLines(original);
  const newLines = splitLines(modified);

  if (oldLines.length === 0 && newLines.length === 0) {
    return [];
  }

  if (oldLines.length * newLines.length > MAX_DP_CELLS) {
    return computeLinearFallbackDiff(oldLines, newLines);
  }

  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldNum = 1;
  let newNum = 1;

  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      result.push({
        kind: "unchanged",
        content: oldLines[i],
        oldLineNumber: oldNum,
        newLineNumber: newNum,
      });
      i += 1;
      j += 1;
      oldNum += 1;
      newNum += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({
        kind: "removed",
        content: oldLines[i],
        oldLineNumber: oldNum,
        newLineNumber: null,
      });
      i += 1;
      oldNum += 1;
    } else {
      result.push({
        kind: "added",
        content: newLines[j],
        oldLineNumber: null,
        newLineNumber: newNum,
      });
      j += 1;
      newNum += 1;
    }
  }

  while (i < m) {
    result.push({
      kind: "removed",
      content: oldLines[i],
      oldLineNumber: oldNum,
      newLineNumber: null,
    });
    i += 1;
    oldNum += 1;
  }

  while (j < n) {
    result.push({
      kind: "added",
      content: newLines[j],
      oldLineNumber: null,
      newLineNumber: newNum,
    });
    j += 1;
    newNum += 1;
  }

  return result;
}

function computeLinearFallbackDiff(
  oldLines: string[],
  newLines: string[]
): DiffLine[] {
  const result: DiffLine[] = [];
  const maxLen = Math.max(oldLines.length, newLines.length);
  for (let idx = 0; idx < maxLen; idx += 1) {
    const hasOld = idx < oldLines.length;
    const hasNew = idx < newLines.length;
    if (hasOld && hasNew && oldLines[idx] === newLines[idx]) {
      result.push({
        kind: "unchanged",
        content: oldLines[idx],
        oldLineNumber: idx + 1,
        newLineNumber: idx + 1,
      });
    } else {
      if (hasOld) {
        result.push({
          kind: "removed",
          content: oldLines[idx],
          oldLineNumber: idx + 1,
          newLineNumber: null,
        });
      }
      if (hasNew) {
        result.push({
          kind: "added",
          content: newLines[idx],
          oldLineNumber: null,
          newLineNumber: idx + 1,
        });
      }
    }
  }
  return result;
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
