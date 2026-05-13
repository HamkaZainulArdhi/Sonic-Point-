import fs from "node:fs";
import path from "node:path";
export class SessionCache {
    cachePath;
    session;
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
    loadFromDisk() {
        if (!this.cachePath || !fs.existsSync(this.cachePath)) {
            return;
        }
        try {
            const raw = fs.readFileSync(this.cachePath, "utf-8");
            const parsed = JSON.parse(raw);
            this.session = parsed.session;
        }
        catch {
            this.session = undefined;
        }
    }
    persist() {
        if (!this.cachePath) {
            return;
        }
        fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
        fs.writeFileSync(this.cachePath, JSON.stringify({
            session: this.session,
        }, null, 2), "utf-8");
    }
}
