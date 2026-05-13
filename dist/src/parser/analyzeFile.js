import fs from "fs";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import { parseImports } from "./importParser.js";
import { parseRequire } from "./requireParser.js";
import { parseMount } from "./mountParser.js";
import { parseEndpoints } from "./endpointParser.js";
import { parseRouteChain } from "./routeChainParser.js";
const traverse = traverseModule.default;
export function analyzeFile(file) {
    const code = fs.readFileSync(file, "utf-8");
    const analysis = {
        file,
        imports: {},
        importRefs: {},
        mounts: [],
        endpoints: [],
    };
    let ast;
    try {
        ast = parse(code, {
            sourceType: "unambiguous",
            plugins: ["typescript", "jsx"],
        });
    }
    catch {
        return analysis;
    }
    traverse(ast, {
        ImportDeclaration(astPath) {
            parseImports(analysis.imports, analysis.importRefs, astPath);
        },
        VariableDeclarator(astPath) {
            parseRequire(analysis.imports, analysis.importRefs, astPath);
        },
        CallExpression(astPath) {
            parseMount(analysis.mounts, astPath);
            parseEndpoints(analysis.endpoints, astPath, file);
            parseRouteChain(analysis.endpoints, astPath, file);
        },
    });
    return analysis;
}
