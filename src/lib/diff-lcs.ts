import { MAX_DIFF_DP_CELLS } from "@/lib/constants";

export type DiffLineKind = "unchanged" | "added" | "removed";

export interface DiffLine {
  kind: DiffLineKind;
  content: string;
  oldLineNumber: number | null;
  newLineNumber: number | null;
}

function splitLines(text: string): string[] {
  if (text.length === 0) {
    return [];
  }
  return text.replace(/\r\n/g, "\n").split("\n");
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
 * Computes an exact LCS line-by-line diff for normal files, falling back to
 * a bounded linear comparison when inputs exceed the DP table budget.
 */
export function computeLineDiff(original: string, modified: string): DiffLine[] {
  const oldLines = splitLines(original);
  const newLines = splitLines(modified);

  if (oldLines.length === 0 && newLines.length === 0) {
    return [];
  }

  if (oldLines.length * newLines.length > MAX_DIFF_DP_CELLS) {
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
