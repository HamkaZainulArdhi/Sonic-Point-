import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { buildBackendKnowledgeGraph } from "../src/backendGraph.js";

async function main() {
  const resolved = await runResolvedFlowFixture();
  assert.equal(resolved.endpoint?.schema, "createLahanSchema");
  assert.equal(resolved.endpoint?.controller, "lahanController.createLahan");
  assert.ok(resolved.endpoint?.service.includes("lahanService.create"));
  assert.ok(resolved.endpoint?.model.includes("Lahan"));
  assert.equal(resolved.graph.unresolved, 0);

  const partial = await runPartialFlowFixture();
  assert.equal(partial.endpoint?.controller, "sensorController.deleteSensor");
  assert.deepEqual(partial.endpoint?.service, []);
  assert.ok(partial.endpoint?.unresolved.includes("service"));
}

async function runResolvedFlowFixture() {
  const root = createFixtureRoot("resolved-flow");

  writeFile(root, "src/app.js", `
    import express from "express";
    import lahanRoutes from "./routes/lahanRoutes.js";
    const app = express();
    app.use("/api/lahan", lahanRoutes);
    export default app;
  `);

  writeFile(root, "src/routes/lahanRoutes.js", `
    import express from "express";
    import { validate } from "../middleware/validate.js";
    import { createLahanSchema } from "../validations/lahanSchema.js";
    import { lahanController } from "../controllers/lahanController.js";
    const router = express.Router();
    router.post("/create", validate(createLahanSchema), lahanController.createLahan);
    export default router;
  `);

  writeFile(root, "src/middleware/validate.js", `
    export function validate(schema) {
      return (req, res, next) => next();
    }
  `);

  writeFile(root, "src/validations/lahanSchema.js", `
    import Joi from "joi";
    export const createLahanSchema = Joi.object({
      name: Joi.string().required(),
    });
  `);

  writeFile(root, "src/controllers/lahanController.js", `
    import { lahanService } from "../services/lahanService.js";
    export const lahanController = {
      createLahan: async (req, res) => {
        return lahanService.create(req.body);
      },
    };
  `);

  writeFile(root, "src/services/lahanService.js", `
    import { Lahan } from "../models/Lahan.js";
    export const lahanService = {
      create: async (payload) => {
        return Lahan.create(payload);
      },
    };
  `);

  writeFile(root, "src/models/Lahan.js", `
    export const Lahan = {
      create(payload) {
        return payload;
      },
    };
  `);

  const graph = await buildBackendKnowledgeGraph(root);
  const endpoint = graph.endpoints.find((item) => item.endpoint === "/api/lahan/create");

  return { graph, endpoint };
}

async function runPartialFlowFixture() {
  const root = createFixtureRoot("partial-flow");

  writeFile(root, "src/app.js", `
    import express from "express";
    import sensorRoutes from "./routes/sensorRoutes.js";
    const app = express();
    app.use("/api/sensor", sensorRoutes);
    export default app;
  `);

  writeFile(root, "src/routes/sensorRoutes.js", `
    import express from "express";
    import { sensorController } from "../controllers/sensorController.js";
    const router = express.Router();
    router.delete("/sensor/:sensorId", sensorController.deleteSensor);
    export default router;
  `);

  writeFile(root, "src/controllers/sensorController.js", `
    export const sensorController = {
      deleteSensor: async () => {
        return true;
      },
    };
  `);

  const graph = await buildBackendKnowledgeGraph(root);
  const endpoint = graph.endpoints.find((item) => item.endpoint === "/api/sensor/sensor/:sensorId");

  return { graph, endpoint };
}

function createFixtureRoot(name: string): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sonic-point-${name}-`));
  fs.mkdirSync(path.join(root, "src"), { recursive: true });
  return root;
}

function writeFile(root: string, relativePath: string, content: string): void {
  const filePath = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content.trimStart(), "utf-8");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
