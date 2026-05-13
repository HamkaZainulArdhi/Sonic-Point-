import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  createResponsePreview,
  RuntimeCollector,
} from "../src/runtime/runtimeCollector.js";
import {
  buildEndpointExampleInsert,
  buildEndpointUpsertRow,
  buildReportSessionInsert,
  buildReportSessionResultInserts,
} from "../src/report/provider.js";
import {
  normalizeProjectId,
  resolveProjectIdentity,
  publishReportSession,
} from "../src/report/engine.js";
import { RuntimeSession, ReportPublishProvider } from "../src/report/types.js";

async function main() {
  await runResponsePreviewTruncationTest();
  await runRuntimeCollectorShapeTest();
  await runEndpointRowMappingTest();
  await runReportSessionMappingTest();
  await runProjectIdentityResolutionTest();
  await runRetentionForwardingTest();
}

async function runResponsePreviewTruncationTest() {
  const preview = createResponsePreview("abcdefghijklmnopqrstuvwxyz", 10);

  assert.equal(preview, "abcdefghij...");
}

async function runRuntimeCollectorShapeTest() {
  const collector = new RuntimeCollector({
    projectId: "sonic-point",
    projectName: "sonic-point",
    maxResponseChars: 12,
    maxExamplesPerEndpoint: 3,
    startedAt: "2026-01-01T00:00:00.000Z",
  });

  collector.collectExecution({
    method: "GET",
    path: "/api/items",
    resolvedPath: "/api/items",
    responseBody: { data: [{ id: "item-1" }] },
    statusCode: 200,
    success: true,
    latencyMs: 25,
    authUsed: "bearer",
    aiGenerated: false,
    testedAt: "2026-01-01T00:00:01.000Z",
  });
  collector.collectSkipped({
    method: "POST",
    path: "/api/items",
    reason: "No request payload could be generated",
    testedAt: "2026-01-01T00:00:02.000Z",
  });

  const session = collector.finalize();

  assert.equal(session.projectId, "sonic-point");
  assert.equal(session.results.length, 1);
  assert.equal(session.skipped.length, 1);
  assert.equal(session.results[0].responsePreview, '{\n  "data": ...');
}

async function runEndpointRowMappingTest() {
  const row = buildEndpointUpsertRow("project-alpha", {
    method: "GET",
    path: "/api/items",
    resolvedPath: "/api/items/1",
    requestPayload: { id: 1 },
    responsePreview: '{"ok":true}',
    statusCode: 200,
    success: true,
    latencyMs: 42,
    authUsed: "bearer",
    testedAt: "2026-01-01T00:00:00.000Z",
  });
  const example = buildEndpointExampleInsert("endpoint-1", {
    requestPayload: { id: 1 },
    responsePreview: '{"ok":true}',
    statusCode: 200,
    testedAt: "2026-01-01T00:00:00.000Z",
  });

  assert.equal(row.project_id, "project-alpha");
  assert.equal(row.auth_required, true);
  assert.equal(row.latest_payload, '{"id":1}');
  assert.equal(example.endpoint_id, "endpoint-1");
  assert.equal(example.payload, '{"id":1}');
}

async function runProjectIdentityResolutionTest() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sonic-point-project-id-"));
  fs.writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ name: "@Acme/Sonic Point" }, null, 2),
    "utf-8",
  );

  const identity = resolveProjectIdentity(root);

  assert.equal(normalizeProjectId("@Acme/Sonic Point"), "acme-sonic-point");
  assert.equal(identity.projectId, "acme-sonic-point");
  assert.equal(identity.projectName, "@Acme/Sonic Point");
}

async function runReportSessionMappingTest() {
  const session: RuntimeSession = {
    projectId: "project-alpha",
    projectName: "Project Alpha",
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:00:03.000Z",
    maxResponseChars: 1000,
    maxExamplesPerEndpoint: 5,
    results: [
      {
        method: "GET",
        path: "/api/items",
        resolvedPath: "/api/items",
        responsePreview: '{"ok":true}',
        statusCode: 200,
        success: true,
        latencyMs: 10,
        authUsed: "bearer",
        aiGenerated: false,
        testedAt: "2026-01-01T00:00:01.000Z",
      },
    ],
    skipped: [
      {
        method: "POST",
        path: "/api/items",
        reason: "No request payload could be generated",
        testedAt: "2026-01-01T00:00:02.000Z",
      },
    ],
  };

  const header = buildReportSessionInsert(session);
  const rows = buildReportSessionResultInserts("session-1", session);

  assert.equal(header.project_id, "project-alpha");
  assert.equal(header.total_tested, 2);
  assert.equal(header.total_success, 1);
  assert.equal(header.total_failed, 0);
  assert.equal(header.total_skipped, 1);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].session_id, "session-1");
  assert.equal(rows[1].status_code, "SKIPPED");
  assert.equal(rows[1].error_message, "No request payload could be generated");
}

async function runRetentionForwardingTest() {
  const trimCalls: Array<{ endpointIds: string[]; keepLatest: number }> = [];
  const session: RuntimeSession = {
    projectId: "sonic-point",
    projectName: "sonic-point",
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:00:02.000Z",
    maxResponseChars: 1000,
    maxExamplesPerEndpoint: 2,
    results: [
      {
        method: "GET",
        path: "/api/items",
        resolvedPath: "/api/items",
        responsePreview: '{"ok":true}',
        statusCode: 200,
        success: true,
        latencyMs: 10,
        authUsed: "bearer",
        aiGenerated: false,
        testedAt: "2026-01-01T00:00:01.000Z",
      },
    ],
    skipped: [],
  };

  const provider: ReportPublishProvider = {
    name: "mock",
    async upsertEndpoints(rows) {
      return rows.map((row, index) => ({
        ...row,
        id: `endpoint-${index + 1}`,
      }));
    },
    async insertExamples() {},
    async createReportSession(row) {
      return {
        ...row,
        id: "session-1",
      };
    },
    async insertReportSessionResults() {},
    async trimExamples(endpointIds, keepLatest) {
      trimCalls.push({
        endpointIds,
        keepLatest,
      });
    },
    getDashboardUrl() {
      return undefined;
    },
    getReportUrl(sessionId) {
      return `https://sider.hackathon.sev-2.com/report/session/${sessionId}`;
    },
  };

  const result = await publishReportSession(session, {
    provider,
  });

  assert.equal(result.status, "success");
  assert.deepEqual(trimCalls, [
    {
      endpointIds: ["endpoint-1"],
      keepLatest: 2,
    },
  ]);
  assert.equal(result.summary.sessionId, "session-1");
  assert.equal(
    result.summary.reportUrl,
    "https://sider.hackathon.sev-2.com/report/session/session-1",
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
