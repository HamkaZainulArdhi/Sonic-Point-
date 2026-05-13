import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { SessionCache } from "../src/storage/sessionCache.js";
import { publishStoredReport } from "../src/tester.js";
import {
  ReportSessionInsert,
  ReportSessionResultInsert,
  RuntimeSession,
  ReportPublishProvider,
} from "../src/report/types.js";

async function main() {
  await runPublishesSessionUrlTest();
  await runMethodFilterTest();
  await runEndpointFilterTest();
  await runMissingSessionTest();
  await runNoMatchFilterTest();
}

async function runPublishesSessionUrlTest() {
  const root = createFixtureRoot("report-all");
  const sessionCache = new SessionCache(root);
  const session = createSession();
  sessionCache.setSession(session);

  const provider = createMockProvider();

  const logs = await captureConsole(async () => {
    const published = await publishStoredReport({
      rootDir: root,
      sessionCache,
      publishProvider: provider,
    });

    assert.equal(published, true);
  });

  assert.match(
    logs.join("\n"),
    /Session Report: https:\/\/sider\.hackathon\.sev-2\.com\/report\/session\/session-1/,
  );
  assert.match(logs.join("\n"), /Session ID: session-1/);
}

async function runMethodFilterTest() {
  const root = createFixtureRoot("report-post");
  const sessionCache = new SessionCache(root);
  sessionCache.setSession(createSession());

  const provider = createMockProvider();

  await captureConsole(async () => {
    const published = await publishStoredReport({
      rootDir: root,
      method: "POST",
      sessionCache,
      publishProvider: provider,
    });

    assert.equal(published, true);
  });

  assert.equal(provider.lastSessionRows?.length, 2);
  assert.equal(provider.lastSessionRows?.[0].method, "POST");
  assert.equal(provider.lastSessionRows?.[1].status_code, "SKIPPED");
}

async function runEndpointFilterTest() {
  const root = createFixtureRoot("report-single-post");
  const sessionCache = new SessionCache(root);
  sessionCache.setSession(createSession());

  const provider = createMockProvider();

  await captureConsole(async () => {
    const published = await publishStoredReport({
      rootDir: root,
      method: "POST",
      endpointTarget: "/api/items",
      sessionCache,
      publishProvider: provider,
    });

    assert.equal(published, true);
  });

  assert.equal(provider.lastSessionRows?.length, 2);
  assert.equal(provider.lastSessionRows?.[0].path, "/api/items/");
  assert.equal(provider.lastSessionRows?.[1].status_code, "SKIPPED");
}

async function runMissingSessionTest() {
  const root = createFixtureRoot("report-empty");

  const logs = await captureConsole(async () => {
    const published = await publishStoredReport({
      rootDir: root,
      sessionCache: new SessionCache(root),
      publishProvider: createMockProvider(),
    });

    assert.equal(published, false);
  });

  assert.match(logs.join("\n"), /No cached report session found/);
}

async function runNoMatchFilterTest() {
  const root = createFixtureRoot("report-no-match");
  const sessionCache = new SessionCache(root);
  sessionCache.setSession(createSession());

  const logs = await captureConsole(async () => {
    const published = await publishStoredReport({
      rootDir: root,
      method: "DELETE",
      sessionCache,
      publishProvider: createMockProvider(),
    });

    assert.equal(published, false);
  });

  assert.match(logs.join("\n"), /No cached report entries matched/);
}

function createMockProvider() {
  const provider = {
    lastSessionRows: undefined as ReportSessionResultInsert[] | undefined,
    name: "mock",
    async upsertEndpoints() {
      return [];
    },
    async insertExamples() {},
    async createReportSession(row: ReportSessionInsert) {
      return {
        ...row,
        id: "session-1",
      };
    },
    async insertReportSessionResults(rows: ReportSessionResultInsert[]) {
      provider.lastSessionRows = rows;
    },
    async trimExamples() {},
    getDashboardUrl() {
      return undefined;
    },
    getReportUrl(sessionId: string) {
      return `https://sider.hackathon.sev-2.com/report/session/${sessionId}`;
    },
  };

  return provider as ReportPublishProvider & {
    lastSessionRows?: ReportSessionResultInsert[];
  };
}

function createSession(): RuntimeSession {
  return {
    projectId: "agricultural-monitoring-backend",
    projectName: "Agricultural Monitoring Backend",
    startedAt: "2026-05-13T00:00:00.000Z",
    finishedAt: "2026-05-13T00:00:05.000Z",
    maxResponseChars: 1000,
    maxExamplesPerEndpoint: 5,
    results: [
      {
        method: "GET",
        path: "/api/rekomendasi/",
        resolvedPath: "/api/rekomendasi/",
        responseBody: { success: true, data: [] },
        responsePreview: "{\"success\":true}",
        statusCode: 200,
        success: true,
        latencyMs: 32,
        authUsed: "bearer",
        aiGenerated: false,
        testedAt: "2026-05-13T00:00:01.000Z",
      },
      {
        method: "POST",
        path: "/api/items/",
        resolvedPath: "/api/items/",
        requestPayload: {
          name: "Sample item",
        },
        responseBody: {
          created: true,
        },
        responsePreview: "{\"created\":true}",
        statusCode: 201,
        success: true,
        latencyMs: 45,
        authUsed: "bearer",
        aiGenerated: false,
        testedAt: "2026-05-13T00:00:02.000Z",
      },
    ],
    skipped: [
      {
        method: "POST",
        path: "/api/items/",
        reason: "No request payload could be generated",
        testedAt: "2026-05-13T00:00:03.000Z",
      },
    ],
  };
}

function createFixtureRoot(name: string): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sonic-point-${name}-`));
  fs.mkdirSync(path.join(root, "src"), { recursive: true });
  return root;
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
