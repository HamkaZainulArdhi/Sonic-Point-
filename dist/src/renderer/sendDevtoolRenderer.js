import chalk from "chalk";
function prettyValue(value, maxChars = 1600) {
    if (value === undefined) {
        return "(empty)";
    }
    const text = typeof value === "string"
        ? value
        : JSON.stringify(value, null, 2) || "(empty)";
    if (text.length <= maxChars) {
        return text;
    }
    return `${text.slice(0, maxChars)}\n... [truncated ${text.length - maxChars} chars]`;
}
function appendSection(lines, title, body) {
    lines.push(`| ${title}`);
    for (const line of body.split("\n")) {
        lines.push(`| ${line}`);
    }
}
function buildAnalysisText(analysis, retried = false, attempt = 1) {
    if (!analysis || analysis.payloadSource !== "gemini") {
        return null;
    }
    const lines = [];
    if (retried) {
        lines.push(`Retry attempt: ${attempt}`);
    }
    if (analysis.endpointSummary) {
        lines.push(analysis.endpointSummary);
    }
    if (analysis.authAssumption) {
        lines.push(`Auth: ${analysis.authAssumption}`);
    }
    if (analysis.reasoning && analysis.reasoning.length > 0) {
        lines.push("Reasoning:");
        lines.push(...analysis.reasoning.map((item) => `- ${item}`));
    }
    if (analysis.expectedResponse && analysis.expectedResponse.length > 0) {
        lines.push("Expected Response:");
        lines.push(...analysis.expectedResponse.map((item) => `- ${item}`));
    }
    return lines.join("\n");
}
function printBox(lines, color) {
    const width = Math.max(...lines.map((line) => line.length), 10);
    const border = color(`+${"-".repeat(width + 2)}+`);
    console.log(border);
    for (const line of lines) {
        const padded = line.padEnd(width, " ");
        console.log(color(`| ${padded} |`));
    }
    console.log(border);
    console.log("");
}
export function renderSendExecution(args) {
    const lines = [];
    const analysisText = buildAnalysisText(args.analysis, args.retried, args.attempt);
    lines.push(`${args.method} ${args.path}`);
    if (args.mutation) {
        lines.push("Mutation endpoint");
    }
    if (analysisText) {
        appendSection(lines, "AI Analysis", analysisText);
    }
    appendSection(lines, "Request", `${args.method} ${args.path}\n${prettyValue(args.requestBody)}`);
    const statusLines = [
        `${args.response.status} ${args.response.statusText}`.trim(),
        args.response.success ? "success" : "failure",
    ];
    if (args.analysis && args.analysis.payloadSource !== "gemini") {
        statusLines.push(`request source: ${args.analysis.payloadSource}`);
    }
    appendSection(lines, "Status", statusLines.join("\n"));
    appendSection(lines, "Response", args.response.errorMessage
        ? args.response.errorMessage
        : prettyValue(args.response.responseBody));
    printBox(lines, args.response.success ? chalk.green : chalk.red);
}
export function renderSkippedExecution(args) {
    const lines = [];
    const analysisText = buildAnalysisText(args.analysis);
    lines.push(`${args.method} ${args.path}`);
    if (analysisText) {
        appendSection(lines, "AI Analysis", analysisText);
    }
    appendSection(lines, "Request", `${args.method} ${args.path}`);
    appendSection(lines, "Status", `skipped\n${args.reason}`);
    appendSection(lines, "Response", "(not executed)");
    printBox(lines, chalk.yellow);
}
