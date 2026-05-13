import fs from "node:fs";
import path from "node:path";

import { RuntimeSession } from "../report/types.js";

export class SessionCache {
  private readonly cachePath?: string;

  private session?: RuntimeSession;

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

  private loadFromDisk(): void {
    if (!this.cachePath || !fs.existsSync(this.cachePath)) {
      return;
    }

    try {
      const raw = fs.readFileSync(this.cachePath, "utf-8");
      const parsed = JSON.parse(raw) as {
        session?: RuntimeSession;
      };

      this.session = parsed.session;
    } catch {
      this.session = undefined;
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
        },
        null,
        2,
      ),
      "utf-8",
    );
  }
}
