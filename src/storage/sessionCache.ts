import fs from "node:fs";
import path from "node:path";

import { RuntimeSession, SyncExecutionResult } from "../sync/types.js";

export class SessionCache {
  private readonly cachePath?: string;

  private session?: RuntimeSession;

  private syncResult?: SyncExecutionResult;

  constructor(rootDir?: string) {
    if (rootDir) {
      this.cachePath = path.join(rootDir, ".sonic-point", "session-cache.json");
      this.loadFromDisk();
    }
  }

  setSession(session: RuntimeSession): void {
    this.session = session;
    this.persist();
  }

  getSession(): RuntimeSession | undefined {
    return this.session;
  }

  setSyncResult(result: SyncExecutionResult): void {
    this.syncResult = result;
    this.persist();
  }

  getSyncResult(): SyncExecutionResult | undefined {
    return this.syncResult;
  }

  private loadFromDisk(): void {
    if (!this.cachePath || !fs.existsSync(this.cachePath)) {
      return;
    }

    try {
      const raw = fs.readFileSync(this.cachePath, "utf-8");
      const parsed = JSON.parse(raw) as {
        session?: RuntimeSession;
        syncResult?: SyncExecutionResult;
      };

      this.session = parsed.session;
      this.syncResult = parsed.syncResult;
    } catch {
      this.session = undefined;
      this.syncResult = undefined;
    }
  }

  private persist(): void {
    if (!this.cachePath) {
      return;
    }

    fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
    fs.writeFileSync(
      this.cachePath,
      JSON.stringify(
        {
          session: this.session,
          syncResult: this.syncResult,
        },
        null,
        2,
      ),
      "utf-8",
    );
  }
}
