import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { saveConfig } from "../src/config.js";

type RequestLog = {
  method: string;
  path: string;
};

async function main() {
  await runSingleEndpointMethodExecutionTest();
  await runMissingEndpointTargetErrorTest();
  await runUnknownEndpointTargetErrorTest();
}

async function runSingleEndpointMethodExecutionTest() {
  const root = createFixtureRoot("send-method-single");
  writeFixture(root);

  const requestLogs: RequestLog[] = [];
  const server = http.createServer(async (req, res) => {
    const requestPath = normalizeRequestPath(req.url || "/");
    requestLogs.push({
      method: req.method || "GET",
      path: requestPath,
    });

    if (requestPath === "/api/items" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "item-1" }] }));
      return;
    }

    res.writeHead(404);
    res.end();
  });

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

    const result = await runCli(root, ["send", "--method", "GET", "/api/items"]);

    assert.equal(result.status, 0);
    assert.match(result.stdout, /\/api\/items\/?/);
    assert.match(result.stdout, /\(200\)/);
    assert.doesNotMatch(result.stdout, /POST\s+\/api\/items/);

    const methods = requestLogs.map((entry) => `${entry.method} ${entry.path}`);
    assert.deepEqual(methods, ["GET /", "GET /api/items"]);
  } finally {
    await closeServer(server);
  }
}

async function runMissingEndpointTargetErrorTest() {
  const root = createFixtureRoot("send-method-missing-target");
  writeFixture(root);

  const result = await runCli(root, ["send", "--method", "POST"]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Error: endpoint target is required\./);
  assert.match(result.stderr, /send --method POST \/api\/lahan/);
}

async function runUnknownEndpointTargetErrorTest() {
  const root = createFixtureRoot("send-method-unknown-target");
  writeFixture(root);

  const result = await runCli(root, ["send", "--method", "GET", "/api/unknown"]);

  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /Error: endpoint not found for GET \/api\/unknown\./,
  );
}

function runCli(cwd: string, args: string[]) {
  const repoRoot = process.cwd();
  const tsxPath = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
  const entryPath = path.join(repoRoot, "bin", "index.ts");

  return new Promise<{
    status: number | null;
    stdout: string;
    stderr: string;
  }>((resolve, reject) => {
    const child = spawn(process.execPath, [tsxPath, entryPath, ...args], {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });

    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });

    child.on("error", reject);
    child.on("close", (status) => {
      resolve({
        status,
        stdout,
        stderr,
      });
    });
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

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
