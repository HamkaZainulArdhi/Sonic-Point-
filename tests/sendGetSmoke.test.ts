import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { saveConfig } from "../src/config.js";
import { scanEndpoints } from "../src/scanner.js";
import { runTests } from "../src/tester.js";

type RequestLog = {
  method: string;
  path: string;
};

async function main() {
  await runGetOnlySessionTest();
  await runDynamicGetResolutionTest();
  await runUnresolvedDynamicGetSkipsWithoutPromptTest();
}

async function runGetOnlySessionTest() {
  const root = createFixtureRoot("send-get-only");
  writeGetFixture(root);

  const requestLogs: RequestLog[] = [];
  let loginCount = 0;

  const server = http.createServer(async (req, res) => {
    const requestPath = normalizeRequestPath(req.url || "/");
    const entry = {
      method: req.method || "GET",
      path: requestPath,
    };

    if (entry.path === "/api/auth/login" && entry.method === "POST") {
      loginCount += 1;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: { token: "session-token" } }));
      return;
    }

    requestLogs.push(entry);

    if (entry.path === "/api/items" && entry.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "item-1", name: "first" }] }));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await listen(server);

  try {
    const address = server.address();
    assert(address && typeof address === "object");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    saveConfig(root, {
      baseUrl,
      loginEndpoint: "/api/auth/login",
      email: "admin@example.com",
      password: "admin123",
      tokenField: "data.token",
    });

    const endpoints = await scanEndpoints(root);
    await runTests(endpoints, {
      rootDir: root,
      allEndpoints: endpoints,
    });

    const methods = requestLogs.map((log) => `${log.method} ${log.path}`);
    assert.deepEqual(methods, ["GET /", "GET /api/items"]);
    assert.equal(loginCount, 1);

    const configAfterRun = JSON.parse(
      fs.readFileSync(path.join(root, ".sonic-point.json"), "utf-8"),
    );
    assert.equal(configAfterRun.token, "session-token");
  } finally {
    await closeServer(server);
  }
}

async function runDynamicGetResolutionTest() {
  const root = createFixtureRoot("send-dynamic-get");
  writeDynamicFixture(root);

  const requestLogs: RequestLog[] = [];

  const server = http.createServer(async (req, res) => {
    const requestPath = normalizeRequestPath(req.url || "/");
    const entry = {
      method: req.method || "GET",
      path: requestPath,
    };

    requestLogs.push(entry);

    if (entry.path === "/api/items" && entry.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "item-42", name: "picked" }] }));
      return;
    }

    if (entry.path === "/api/items/item-42" && entry.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: { id: "item-42", name: "picked" } }));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await listen(server);

  try {
    const address = server.address();
    assert(address && typeof address === "object");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    saveConfig(root, {
      baseUrl,
      loginEndpoint: "/api/auth/login",
      email: "admin@example.com",
      password: "admin123",
      tokenField: "data.token",
      token: "preset-token",
    });

    const endpoints = await scanEndpoints(root);
    await runTests(endpoints, {
      rootDir: root,
      allEndpoints: endpoints,
    });

    const methods = requestLogs.map((log) => `${log.method} ${log.path}`);
    assert(methods.includes("GET /"));
    assert(methods.includes("GET /api/items"));
    assert(methods.includes("GET /api/items/item-42"));
  } finally {
    await closeServer(server);
  }
}

async function runUnresolvedDynamicGetSkipsWithoutPromptTest() {
  const root = createFixtureRoot("send-unresolved-get");
  writeDynamicFixture(root);

  const requestLogs: RequestLog[] = [];

  const server = http.createServer(async (req, res) => {
    const requestPath = normalizeRequestPath(req.url || "/");
    const entry = {
      method: req.method || "GET",
      path: requestPath,
    };

    requestLogs.push(entry);

    if (entry.path === "/api/items" && entry.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [] }));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await listen(server);

  try {
    const address = server.address();
    assert(address && typeof address === "object");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    saveConfig(root, {
      baseUrl,
      loginEndpoint: "/api/auth/login",
      email: "admin@example.com",
      password: "admin123",
      tokenField: "data.token",
      token: "preset-token",
    });

    const endpoints = await scanEndpoints(root);
    let promptCalls = 0;
    const prompt = async <T extends Record<string, any>>(_: any[]) => {
      promptCalls += 1;
      throw new Error("Prompt should not be called for unresolved GET params");
    };

    await runTests(endpoints, {
      rootDir: root,
      allEndpoints: endpoints,
      prompt,
    });

    const methods = requestLogs.map((log) => `${log.method} ${log.path}`);
    assert.deepEqual(methods, ["GET /", "GET /api/items", "GET /api/items"]);
    assert.equal(promptCalls, 0);
  } finally {
    await closeServer(server);
  }
}

function createFixtureRoot(name: string): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sonic-point-${name}-`));
  fs.mkdirSync(path.join(root, "src"), { recursive: true });
  return root;
}

function writeGetFixture(root: string): void {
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

function writeDynamicFixture(root: string): void {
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
    router.get("/:itemId", async () => {});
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
