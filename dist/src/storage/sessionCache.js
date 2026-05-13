import fs from "node:fs";
import path from "node:path";
export class SessionCache {
    cachePath;
    session;
    syncResult;
    constructor(rootDir) {
        if (rootDir) {
            this.cachePath = path.join(rootDir, ".sonic-point", "session-cache.json");
            this.loadFromDisk();
        }
    }
    setSession(session) {
        this.session = session;
        this.persist();
    }
    getSession() {
        return this.session;
    }
    setSyncResult(result) {
        this.syncResult = result;
        this.persist();
    }
    getSyncResult() {
        return this.syncResult;
    }
    loadFromDisk() {
        if (!this.cachePath || !fs.existsSync(this.cachePath)) {
            return;
        }
        try {
            const raw = fs.readFileSync(this.cachePath, "utf-8");
            const parsed = JSON.parse(raw);
            this.session = parsed.session;
            this.syncResult = parsed.syncResult;
        }
        catch {
            this.session = undefined;
            this.syncResult = undefined;
        }
    }
    persist() {
        if (!this.cachePath) {
            return;
        }
        fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
        fs.writeFileSync(this.cachePath, JSON.stringify({
            session: this.session,
            syncResult: this.syncResult,
        }, null, 2), "utf-8");
    }
}
