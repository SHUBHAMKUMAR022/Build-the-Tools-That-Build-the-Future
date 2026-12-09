import { describe, expect, it } from "vitest";
import { computeLineDiff, computeSideBySideDiff } from "@/lib/diff";

describe("computeLineDiff", () => {
  it("marks identical lines as unchanged with matching line numbers", () => {
    const lines = computeLineDiff("const a = 1;\nconst b = 2;", "const a = 1;\nconst b = 2;");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({
      kind: "unchanged",
      content: "const a = 1;",
      oldLineNumber: 1,
      newLineNumber: 1,
    });
    expect(lines[1]).toEqual({
      kind: "unchanged",
      content: "const b = 2;",
      oldLineNumber: 2,
      newLineNumber: 2,
    });
  });

  it("identifies removed and added lines accurately", () => {
    const original = "const a = 1;\nconst b = 2;\nreturn a + b;";
    const modified = "const a = 1;\nconst b = 42;\nconst c = 3;\nreturn a + b + c;";

    const lines = computeLineDiff(original, modified);
    const removed = lines.filter((l) => l.kind === "removed");
    const added = lines.filter((l) => l.kind === "added");

    expect(removed.map((r) => r.content)).toEqual([
      "const b = 2;",
      "return a + b;",
    ]);
    expect(added.map((a) => a.content)).toEqual([
      "const b = 42;",
      "const c = 3;",
      "return a + b + c;",
    ]);
  });

  it("handles empty original string cleanly", () => {
    const lines = computeLineDiff("", "line1\nline2");
    expect(lines).toHaveLength(2);
    expect(lines.every((l) => l.kind === "added")).toBe(true);
  });
});

describe("computeSideBySideDiff", () => {
  it("pairs removed and added blocks and computes accurate stats", () => {
    const original = "a\nb\nc";
    const modified = "a\nB_NEW\nc\nd";
    const { rows, stats } = computeSideBySideDiff(original, modified);

    expect(stats).toEqual({
      added: 2,
      removed: 1,
      unchanged: 2,
    });

    expect(rows).toHaveLength(4);
    expect(rows[1].left.kind).toBe("removed");
    expect(rows[1].left.content).toBe("b");
    expect(rows[1].right.kind).toBe("added");
    expect(rows[1].right.content).toBe("B_NEW");
    expect(rows[3].left.kind).toBe("empty");
    expect(rows[3].right.content).toBe("d");
  });
});
