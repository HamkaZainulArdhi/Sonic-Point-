/**
 * EXECUTION LOGGER
 * Provides transparent, structured execution logging
 * No file I/O overhead - memory-based with optional export
 */
import { randomUUID } from "crypto";
import { ExecutionPhase, ExecutionStatus, } from "./execution.types.js";
class ExecutionLogger {
    logs = [];
    context;
    phaseTimers = new Map();
    metrics;
    constructor(rootDir, verbose = false) {
        this.context = {
            rootDir,
            startTime: Date.now(),
            requestId: randomUUID(),
            verbose,
        };
        this.metrics = {
            totalDuration: 0,
            filesProcessed: 0,
            endpointsFound: 0,
            phaseBreakdown: {},
            cacheHits: 0,
            cacheMisses: 0,
        };
        // Initialize phase breakdown
        Object.values(ExecutionPhase).forEach((phase) => {
            this.metrics.phaseBreakdown[phase] = 0;
        });
    }
    /**
     * Log entry point for a phase
     * Auto-tracks duration when phase ends
     */
    startPhase(phase) {
        const phaseId = `${phase}-${Date.now()}`;
        this.phaseTimers.set(phaseId, Date.now());
        return phaseId;
    }
    /**
     * Log completion of phase
     */
    endPhase(phaseId, status = ExecutionStatus.SUCCESS, description = "", data, error) {
        const startTime = this.phaseTimers.get(phaseId) || Date.now();
        const duration = Date.now() - startTime;
        const phase = Object.values(ExecutionPhase).find((p) => phaseId.startsWith(p));
        if (phase) {
            this.metrics.phaseBreakdown[phase] += duration;
        }
        const log = {
            id: phaseId,
            timestamp: Date.now(),
            phase: phase || ExecutionPhase.EXECUTION,
            status,
            description,
            duration,
            data,
            error,
            context: {
                requestId: this.context.requestId,
                verbose: this.context.verbose,
            },
        };
        this.logs.push(log);
        this.phaseTimers.delete(phaseId);
        if (this.context.verbose) {
            this.logToConsole(log);
        }
    }
    /**
     * Quick log for debugging
     */
    debug(phase, message, data) {
        const log = {
            id: `debug-${Date.now()}`,
            timestamp: Date.now(),
            phase,
            status: ExecutionStatus.IN_PROGRESS,
            description: message,
            duration: 0,
            data,
            context: {
                requestId: this.context.requestId,
                verbose: this.context.verbose,
            },
        };
        this.logs.push(log);
        if (this.context.verbose) {
            this.logToConsole(log);
        }
    }
    /**
     * Record cache hit/miss
     */
    recordCacheEvent(hit, key, data) {
        if (hit) {
            this.metrics.cacheHits++;
        }
        else {
            this.metrics.cacheMisses++;
        }
        this.debug(ExecutionPhase.RESOLUTION, `Cache ${hit ? "HIT" : "MISS"}: ${key}`, data);
    }
    /**
     * Update metrics
     */
    updateMetrics(partial) {
        this.metrics = { ...this.metrics, ...partial };
    }
    /**
     * Get all logs
     */
    getLogs() {
        return [...this.logs];
    }
    /**
     * Get logs filtered by phase or status
     */
    getFilteredLogs(phase, status) {
        return this.logs.filter((log) => (!phase || log.phase === phase) && (!status || log.status === status));
    }
    /**
     * Get execution metrics
     */
    getMetrics() {
        const totalDuration = Date.now() - this.context.startTime;
        return {
            ...this.metrics,
            totalDuration,
        };
    }
    /**
     * Export logs as JSON for storage/analysis
     */
    export() {
        return {
            context: this.context,
            logs: this.getLogs(),
            metrics: this.getMetrics(),
        };
    }
    /**
     * Console output for verbose mode
     */
    logToConsole(log) {
        const statusSymbol = {
            [ExecutionStatus.SUCCESS]: "✓",
            [ExecutionStatus.WARNING]: "⚠",
            [ExecutionStatus.ERROR]: "✗",
            [ExecutionStatus.SKIPPED]: "⊘",
            [ExecutionStatus.IN_PROGRESS]: "→",
            [ExecutionStatus.PENDING]: "○",
        }[log.status];
        const timestamp = new Date(log.timestamp).toISOString().split("T")[1];
        console.log(`[${timestamp}] ${statusSymbol} [${log.phase}] ${log.description} (${log.duration}ms)`);
        if (log.data && Object.keys(log.data).length > 0) {
            console.log("  Data:", JSON.stringify(log.data, null, 2));
        }
        if (log.error) {
            console.log("  Error:", log.error.message);
        }
    }
}
/**
 * Global logger instance (singleton)
 * Use: ExecutionLogger.getInstance()
 */
let globalLogger = null;
export function createLogger(rootDir, verbose = false) {
    globalLogger = new ExecutionLogger(rootDir, verbose);
    return globalLogger;
}
export function getLogger() {
    if (!globalLogger) {
        globalLogger = new ExecutionLogger(process.cwd(), false);
    }
    return globalLogger;
}
export default ExecutionLogger;
