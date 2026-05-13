/**
 * EXECUTION CACHE
 * Avoids re-parsing files that haven't changed
 * Tracks: file content hash, parse results, analysis
 */
import { createHash } from "crypto";
class ExecutionCache {
    cache = new Map();
    stats = { hits: 0, misses: 0, evictions: 0 };
    maxSize;
    constructor(maxSize = 500) {
        this.maxSize = maxSize;
    }
    /**
     * Compute hash of file content
     * Used to detect if file has changed since last parse
     */
    static hashContent(content) {
        return createHash("sha256").update(content).digest("hex");
    }
    /**
     * Get cached analysis if valid (hash matches)
     */
    get(filePath, currentHash) {
        const entry = this.cache.get(filePath);
        if (!entry) {
            this.stats.misses++;
            return null;
        }
        // Check if expired
        if (entry.ttl && Date.now() - entry.timestamp > entry.ttl) {
            this.cache.delete(filePath);
            this.stats.evictions++;
            this.stats.misses++;
            return null;
        }
        // Check if content hash matches
        if (entry.hash !== currentHash) {
            this.stats.misses++;
            return null;
        }
        this.stats.hits++;
        return entry.data;
    }
    /**
     * Store analysis in cache
     */
    set(filePath, hash, data, ttl) {
        // Simple LRU: if cache is full, remove oldest entry
        if (this.cache.size >= this.maxSize) {
            const firstKey = this.cache.keys().next().value;
            if (firstKey !== undefined) {
                this.cache.delete(firstKey);
                this.stats.evictions++;
            }
        }
        this.cache.set(filePath, {
            hash,
            timestamp: Date.now(),
            ttl,
            data,
        });
    }
    /**
     * Invalidate specific file cache
     */
    invalidate(filePath) {
        this.cache.delete(filePath);
    }
    /**
     * Clear entire cache
     */
    clear() {
        this.cache.clear();
        this.stats = { hits: 0, misses: 0, evictions: 0 };
    }
    /**
     * Get cache statistics
     */
    getStats() {
        const totalRequests = this.stats.hits + this.stats.misses;
        const hitRate = totalRequests > 0 ? ((this.stats.hits / totalRequests) * 100).toFixed(2) : "N/A";
        return {
            ...this.stats,
            size: this.cache.size,
            hitRate: `${hitRate}%`,
        };
    }
    /**
     * Get cache size in entries
     */
    size() {
        return this.cache.size;
    }
}
export default ExecutionCache;
