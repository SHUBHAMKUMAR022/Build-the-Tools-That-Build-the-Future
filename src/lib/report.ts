import type { SimulationResult, SupportedLanguage } from "@/types/analysis";

export interface ReportMetadata {
  language: SupportedLanguage;
  sourceLabel?: string;
}

/**
 * Generates a clean, GitHub-flavored Markdown PR review report from a SimulationResult.
 */
export function generateMarkdownReport(
  result: SimulationResult,
  meta: ReportMetadata
): string {
  const { summary, breakingChanges, chaosExploits, checklist, regressionTests } =
    result;

  const lines: string[] = [
    `# BlastRadius AI — Pre-Deployment Risk & Chaos Audit`,
    ``,
    `- **Merge Gate:** \`${summary.gateStatus}\``,
    `- **Risk Score:** \`${summary.riskScore}/100\``,
    `- **Language:** \`${meta.language}\``,
    `- **Analysis Mode:** \`${result.mode === "live" ? `Live Gemini (${result.modelUsed})` : "Demo Simulation Mode"}\``,
    `- **Timestamp:** \`${result.analyzedAt}\``,
  ];

  if (meta.sourceLabel) {
    lines.push(`- **Source:** \`${meta.sourceLabel}\``);
  }

  lines.push(
    ``,
    `## Executive Summary`,
    ``,
    `**${summary.headline}**`,
    ``,
    summary.executiveSummary,
    ``,
    `### Impacted Services`,
    ...summary.impactedServices.map((svc) => `- ${svc}`),
    ``,
    `## 1. Blast Radius & Breaking Changes (${breakingChanges.length})`,
    ``
  );

  if (breakingChanges.length === 0) {
    lines.push(`No breaking changes detected.`);
  } else {
    for (const item of breakingChanges) {
      lines.push(
        `- **[${item.severity}] ${item.title}** (\`${item.component}\`): ${item.impact}`
      );
    }
  }

  lines.push(
    ``,
    `### Dependency Impact Graph`,
    ``,
    `\`\`\`mermaid`,
    result.mermaidGraph.trim(),
    `\`\`\``,
    ``,
    `## 2. Adversarial Chaos Exploits (${chaosExploits.length})`,
    ``
  );

  if (chaosExploits.length === 0) {
    lines.push(`No adversarial chaos vectors identified.`);
  } else {
    for (const exploit of chaosExploits) {
      lines.push(
        `### [${exploit.severity}] ${exploit.title} (${exploit.category})`,
        `- **Malicious / Edge Input:** \`${exploit.maliciousInput}\``,
        `- **Expected Failure:** ${exploit.expectedBehavior}`,
        ``
      );
    }
  }

  lines.push(
    `## 3. Production Readiness Checklist`,
    ``,
    `| Category | Check | Status | Details |`,
    `| :--- | :--- | :--- | :--- |`
  );

  for (const row of checklist) {
    const status = row.passed ? "PASS" : "FAIL";
    const safeDetails = row.details.replace(/\|/g, "\\|");
    const safeCheck = row.check.replace(/\|/g, "\\|");
    lines.push(`| ${row.category} | ${safeCheck} | ${status} | ${safeDetails} |`);
  }

  const fenceLang =
    meta.language === "Python"
      ? "python"
      : meta.language === "Go"
        ? "go"
        : meta.language === "Java"
          ? "java"
          : "typescript";

  lines.push(
    ``,
    `## 4. Self-Healing Patch`,
    ``,
    `\`\`\`${fenceLang}`,
    result.healedCode.trim(),
    `\`\`\``,
    ``,
    `## 5. Regression Test Suite (${result.testFramework})`,
    ``,
    `\`\`\`${fenceLang}`,
    regressionTests.trim(),
    `\`\`\``,
    ``
  );

  return lines.join("\n");
}
