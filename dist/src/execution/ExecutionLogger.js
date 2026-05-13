import chalk from "chalk";
export class ExecutionLogger {
    events = [];
    verbose = true;
    startTime = Date.now();
    constructor(verbose = true) {
        this.verbose = verbose;
        this.startTime = Date.now();
    }
    log(level, category, message, details) {
        const event = {
            timestamp: Date.now(),
            level,
            category,
            message,
            details,
        };
        this.events.push(event);
        if (!this.verbose)
            return;
        const icons = {
            info: "ℹ️ ",
            success: "✅",
            warn: "⚠️ ",
            error: "❌",
            debug: "🔧",
        };
        const colors = {
            info: chalk.blue,
            success: chalk.green,
            warn: chalk.yellow,
            error: chalk.red,
            debug: chalk.gray,
        };
        const timeMs = Date.now() - this.startTime;
        const prefix = `${icons[level]} [${timeMs}ms]`;
        const categoryText = chalk.gray(`[${category}]`);
        const messageText = colors[level](message);
        console.log(`${prefix} ${categoryText} ${messageText}`);
        if (details && Object.keys(details).length > 0) {
            const indent = "   ";
            for (const [key, value] of Object.entries(details)) {
                const displayValue = typeof value === "object" ? JSON.stringify(value, null, 2) : value;
                console.log(`${indent}${chalk.gray(`→ ${key}:`)} ${displayValue}`);
            }
        }
    }
    // ==================== Param Resolution ====================
    detectDynamicParams(path, params) {
        this.log("debug", "param-resolver", `Detected ${params.length} dynamic param(s) in path`, { path, params });
    }
    inferCollectionEndpoint(param, inferred) {
        if (inferred) {
            this.log("success", "param-resolver", `Inferred collection endpoint`, {
                param,
                inferred,
            });
        }
        else {
            this.log("warn", "param-resolver", `Could not infer collection endpoint`, {
                param,
            });
        }
    }
    startResolvingParam(param) {
        this.log("info", "param-resolver", `Resolving :${param}...`);
    }
    paramCacheHit(param, value) {
        this.log("success", "param-cache", `Cache hit for :${param}`, {
            param,
            value,
        });
    }
    paramFetchStart(endpoint) {
        this.log("debug", "param-fetcher", `Fetching sample data`, { endpoint });
    }
    paramFetchSuccess(endpoint, id) {
        this.log("success", "param-fetcher", `Extracted ID from response`, {
            endpoint,
            extractedId: id,
        });
    }
    paramFetchFailed(endpoint, reason) {
        this.log("warn", "param-fetcher", `Failed to fetch from endpoint`, {
            endpoint,
            reason,
        });
    }
    paramPromptUser(param) {
        this.log("info", "param-resolver", `Prompting user for :${param}`);
    }
    paramResolved(param, value, source) {
        this.log("success", "param-resolver", `Resolved :${param}`, {
            param,
            value,
            source,
        });
    }
    // ==================== Endpoint Testing ====================
    startTestingEndpoint(method, path) {
        this.log("info", "endpoint-test", `Testing endpoint`, { method, path });
    }
    endpointResponse(method, path, status, success) {
        const level = success ? "success" : "error";
        this.log(level, "endpoint-test", `Response received`, {
            method,
            path,
            status,
        });
    }
    endpointError(method, path, error) {
        this.log("error", "endpoint-test", `Endpoint error`, {
            method,
            path,
            error,
        });
    }
    // ==================== Schema Extraction ====================
    schemaFileFound(filePath, validationFramework) {
        this.log("success", "schema-extractor", `Found schema file`, {
            filePath,
            framework: validationFramework,
        });
    }
    schemaParsingStart(filePath) {
        this.log("debug", "schema-parser", `Parsing schema definitions`, {
            filePath,
        });
    }
    schemaExtracted(schemaName, fields, framework) {
        this.log("success", "schema-parser", `Extracted schema`, {
            schemaName,
            fieldCount: fields.length,
            fields,
            framework,
        });
    }
    schemaLinkedToRoute(schemaName, endpoint, method) {
        this.log("success", "schema-linker", `Linked schema to route`, {
            schema: schemaName,
            endpoint,
            method,
        });
    }
    schemaParsingFailed(filePath, reason) {
        this.log("error", "schema-parser", `Schema parsing failed`, {
            filePath,
            reason,
        });
    }
    // ==================== Summary ====================
    summary(stats) {
        console.log("\n" + chalk.cyan("═══════════════════════════════════════════"));
        console.log(chalk.cyan("📊 EXECUTION SUMMARY"));
        console.log(chalk.cyan("═══════════════════════════════════════════"));
        for (const [key, value] of Object.entries(stats)) {
            const formattedKey = chalk.gray(key.padEnd(25));
            console.log(`${formattedKey} ${value}`);
        }
        console.log(chalk.cyan("═══════════════════════════════════════════\n"));
    }
    // ==================== Getters ====================
    getEvents() {
        return this.events;
    }
    getEventsByCategory(category) {
        return this.events.filter((e) => e.category === category);
    }
    getTotalTime() {
        return Date.now() - this.startTime;
    }
    exportAsJSON() {
        return JSON.stringify({
            totalTime: this.getTotalTime(),
            eventCount: this.events.length,
            events: this.events,
        }, null, 2);
    }
    exportAsMarkdown() {
        let md = "# Execution Log\n\n";
        md += `**Total Time**: ${this.getTotalTime()}ms\n`;
        md += `**Events**: ${this.events.length}\n\n`;
        const grouped = new Map();
        for (const event of this.events) {
            if (!grouped.has(event.category)) {
                grouped.set(event.category, []);
            }
            grouped.get(event.category).push(event);
        }
        for (const [category, events] of grouped) {
            md += `## ${category}\n\n`;
            for (const event of events) {
                const time = event.timestamp - this.startTime;
                md += `- [${time}ms] ${event.level.toUpperCase()}: ${event.message}\n`;
                if (event.details) {
                    md += `  \`\`\`json\n  ${JSON.stringify(event.details)}\n  \`\`\`\n`;
                }
            }
            md += "\n";
        }
        return md;
    }
}
// Global logger instance
let globalLogger = null;
export function getGlobalLogger() {
    if (!globalLogger) {
        globalLogger = new ExecutionLogger(true);
    }
    return globalLogger;
}
export function resetGlobalLogger() {
    globalLogger = null;
}
