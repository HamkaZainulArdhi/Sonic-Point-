import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { saveConfig } from "../src/config.js";
import { scanEndpoints } from "../src/scanner.js";
import { SessionCache } from "../src/storage/sessionCache.js";
import {
  ReportSessionInsert,
  ReportSessionResultInsert,
  SyncProvider,
} from "../src/sync/types.js";
import { runTests } from "../src/tester.js";

type RequestLog = {
  method: string;
  path: string;
};

async function main() {
  await runLocalSessionWithoutSyncTest();
  await runSyncAfterExecutionTest();
  await runSyncFailureDoesNotFailSessionTest();
}

async function runLocalSessionWithoutSyncTest() {
  const root = createFixtureRoot("send-sync-local-only");
  writeFixture(root);

  const requestLogs: RequestLog[] = [];
  const server = createServer(requestLogs);
  await listen(server);

  try {
    const address = server.address();
    assert(address && typeof address === "object");

    saveConfig(root, {
      baseUrl: `http://127.0.0.1:${address.port}`,
      loginEndpoint: "/api/auth/login",
      email: "admin@example.com",
      password: "admin123",
      tokenField: "data.token",
      token: "preset-token",
    });

    const endpoints = await scanEndpoints(root);
    const sessionCache = new SessionCache();
    let upsertCalls = 0;
    const provider = createMockProvider({
      onUpsert: () => {
        upsertCalls += 1;
      },
    });

    await runTests(endpoints, {
      rootDir: root,
      allEndpoints: endpoints,
      sessionCache,
      syncProvider: provider,
    });

    const session = sessionCache.getSession();
    assert(session);
    assert.deepEqual(
      session.results.map((record) => normalizeRequestPath(record.resolvedPath)),
      ["/api/items"],
    );
    assert.equal(upsertCalls, 0);
  } finally {
    await closeServer(server);
  }
}

async function runSyncAfterExecutionTest() {
  const root = createFixtureRoot("send-sync-enabled");
  writeFixture(root);

  const requestLogs: RequestLog[] = [];
  const server = createServer(requestLogs);
  await listen(server);

  try {
    const address = server.address();
    assert(address && typeof address === "object");

    saveConfig(root, {
      baseUrl: `http://127.0.0.1:${address.port}`,
      loginEndpoint: "/api/auth/login",
      email: "admin@example.com",
      password: "admin123",
      tokenField: "data.token",
      token: "preset-token",
    });

    const endpoints = await scanEndpoints(root);
    const sessionCache = new SessionCache();
    const upsertedRows: string[] = [];
    const insertedExamples: number[] = [];
    const insertedSessions: ReportSessionInsert[] = [];
    const insertedSessionResults: ReportSessionResultInsert[][] = [];
    let trimKeepLatest = 0;

    const provider = createMockProvider({
      onUpsert: (rows) => {
        assert.equal(
          requestLogs.filter((entry) => entry.path === "/api/items").length,
          1,
        );
        rows.forEach((row) => upsertedRows.push(`${row.method} ${row.path}`));
      },
      onInsertExamples: (rows) => {
        insertedExamples.push(rows.length);
      },
      onCreateReportSession: (row) => {
        insertedSessions.push(row);
      },
      onInsertReportSessionResults: (rows) => {
        insertedSessionResults.push(rows);
      },
      onTrimExamples: (_, keepLatest) => {
        trimKeepLatest = keepLatest;
      },
    });

    await runTests(endpoints, {
      rootDir: root,
      allEndpoints: endpoints,
      sync: true,
      syncProvider: provider,
      sessionCache,
    });

    const syncResult = sessionCache.getSyncResult();
    assert(syncResult);
    assert.equal(syncResult.status, "success");
    assert.deepEqual(
      upsertedRows.map((entry) => {
        const [method, routePath] = entry.split(" ");
        return `${method} ${normalizeRequestPath(routePath || "/")}`;
      }),
      ["GET /api/items"],
    );
    assert.deepEqual(insertedExamples, [1]);
    assert.equal(trimKeepLatest, 5);
    assert.equal(insertedSessions.length, 1);
    assert.equal(insertedSessions[0].total_tested, 2);
    assert.equal(insertedSessions[0].total_skipped, 1);
    assert.equal(insertedSessionResults.length, 1);
    assert.equal(insertedSessionResults[0].length, 2);
    assert.equal(insertedSessionResults[0][1].status_code, "SKIPPED");
  } finally {
    await closeServer(server);
  }
}

async function runSyncFailureDoesNotFailSessionTest() {
  const root = createFixtureRoot("send-sync-failure");
  writeFixture(root);

  const requestLogs: RequestLog[] = [];
  const server = createServer(requestLogs);
  await listen(server);

  try {
    const address = server.address();
    assert(address && typeof address === "object");

    saveConfig(root, {
      baseUrl: `http://127.0.0.1:${address.port}`,
      loginEndpoint: "/api/auth/login",
      email: "admin@example.com",
      password: "admin123",
      tokenField: "data.token",
      token: "preset-token",
    });

    const endpoints = await scanEndpoints(root);
    const sessionCache = new SessionCache();
  const provider = createMockProvider({
      onUpsert: () => {
        throw new Error("sync exploded");
      },
    });

    const logs = await captureConsole(async () => {
      await runTests(endpoints, {
        rootDir: root,
        allEndpoints: endpoints,
        sync: true,
        syncProvider: provider,
        sessionCache,
      });
    });

    const syncResult = sessionCache.getSyncResult();
    assert(syncResult);
    assert.equal(syncResult.status, "failed");
    assert.match(logs.join("\n"), /Sync failed: sync exploded/);
    assert.deepEqual(
      requestLogs.map((entry) => `${entry.method} ${entry.path}`),
      ["GET /", "GET /api/items"],
    );
  } finally {
    await closeServer(server);
  }
}

function createMockProvider(hooks: {
  onUpsert?: SyncProvider["upsertEndpoints"];
  onInsertExamples?: SyncProvider["insertExamples"];
  onCreateReportSession?: (row: ReportSessionInsert) => Promise<void> | void;
  onInsertReportSessionResults?: (
    rows: ReportSessionResultInsert[],
  ) => Promise<void> | void;
  onTrimExamples?: SyncProvider["trimExamples"];
}): SyncProvider {
  return {
    name: "mock",
    async upsertEndpoints(rows) {
      if (hooks.onUpsert) {
        await hooks.onUpsert(rows);
      }

      return rows.map((row, index) => ({
        ...row,
        id: `endpoint-${index + 1}`,
      }));
    },
    async insertExamples(rows) {
      if (hooks.onInsertExamples) {
        await hooks.onInsertExamples(rows);
      }
    },
    async createReportSession(row) {
      if (hooks.onCreateReportSession) {
        await hooks.onCreateReportSession(row);
      }

      return {
        ...row,
        id: "session-1",
      };
    },
    async insertReportSessionResults(rows) {
      if (hooks.onInsertReportSessionResults) {
        await hooks.onInsertReportSessionResults(rows);
      }
    },
    async trimExamples(endpointIds, keepLatest) {
      if (hooks.onTrimExamples) {
        await hooks.onTrimExamples(endpointIds, keepLatest);
      }
    },
    getDashboardUrl() {
      return "https://example.com/dashboard";
    },
    getReportUrl(sessionId) {
      return `https://sider.hackathon.sev-2.com/report/session/${sessionId}`;
    },
  };
}

function createServer(requestLogs: RequestLog[]): http.Server {
  return http.createServer(async (req, res) => {
    const requestPath = normalizeRequestPath(req.url || "/");
    requestLogs.push({
      method: req.method || "GET",
      path: requestPath,
    });

    if (requestPath === "/" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (requestPath === "/api/items" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "item-1" }] }));
      return;
    }

    res.writeHead(404);
    res.end();
  });
}

function createFixtureRoot(name: string): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sonic-point-${name}-`));
  fs.mkdirSync(path.join(root, "src"), { recursive: true });
  return root;
}

function writeFixture(root: string): void {
  writeFile(root, "src/app.js", `
    import express from "express";
    import itemRoutes from "./routes/itemRoutes.js";
    const app = express();
    app.use("/api/items", itemRoutes);
    export default app;
  `);

  writeFile(root, "src/routes/itemRoutes.js", `
    import express from "express";
    const router = express.Router();
    router.get("/", async () => {});
    router.post("/", async () => {});
    export default router;
  `);
}

function writeFile(root: string, relativePath: string, content: string): void {
  const filePath = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content.trimStart(), "utf-8");
}

function listen(server: http.Server): Promise<void> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
}

function closeServer(server: http.Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function normalizeRequestPath(value: string): string {
  if (value === "/") {
    return value;
  }

  return value.replace(/\/+$/, "") || "/";
}

async function captureConsole(
  callback: () => Promise<void>,
): Promise<string[]> {
  const logs: string[] = [];
  const originalLog = console.log;

  console.log = (...args: unknown[]) => {
    logs.push(args.map((value) => String(value)).join(" "));
  };

  try {
    await callback();
    return logs;
  } finally {
    console.log = originalLog;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
