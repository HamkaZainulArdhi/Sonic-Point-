import fs from "fs";
import path from "path";
import chalk from "chalk";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
const traverse = traverseModule.default;
/* =========================================
   CONSTANTS
========================================= */
const HTTP_METHODS = [
    "get",
    "post",
    "put",
    "delete",
    "patch",
    "options",
    "head",
];
const IGNORE_FOLDERS = ["node_modules", ".git", "dist", "build", "coverage"];
/* =========================================
   FILE DISCOVERY
========================================= */
function findAllCodeFiles(dir) {
    let results = [];
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (IGNORE_FOLDERS.includes(file)) {
            continue;
        }
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            results = results.concat(findAllCodeFiles(fullPath));
        }
        else {
            const isCodeFile = file.endsWith(".js") || file.endsWith(".ts");
            if (isCodeFile) {
                results.push(fullPath);
            }
        }
    }
    return results;
}
/* =========================================
   IMPORT RESOLVER
========================================= */
function resolveImportPath(currentFile, importPath) {
    const resolvedBase = path.resolve(path.dirname(currentFile), importPath);
    const possiblePaths = [
        resolvedBase,
        resolvedBase + ".js",
        resolvedBase + ".ts",
        resolvedBase + ".mjs",
        resolvedBase + ".cjs",
        path.join(resolvedBase, "index.js"),
        path.join(resolvedBase, "index.ts"),
    ];
    for (const possiblePath of possiblePaths) {
        if (fs.existsSync(possiblePath)) {
            return path.normalize(possiblePath);
        }
    }
    return null;
}
/* =========================================
   FILE ANALYZER
========================================= */
function analyzeFile(file) {
    const code = fs.readFileSync(file, "utf-8");
    const analysis = {
        file,
        imports: {},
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
        /* =========================================
           IMPORT
        ========================================= */
        ImportDeclaration(astPath) {
            const source = astPath.node.source.value;
            for (const specifier of astPath.node.specifiers) {
                if (specifier.type === "ImportDefaultSpecifier") {
                    analysis.imports[specifier.local.name] = source;
                }
            }
        },
        /* =========================================
           REQUIRE
        ========================================= */
        VariableDeclarator(astPath) {
            const init = astPath.node.init;
            if (init &&
                init.type === "CallExpression" &&
                init.callee.type === "Identifier" &&
                init.callee.name === "require") {
                const arg = init.arguments[0];
                if (arg &&
                    arg.type === "StringLiteral" &&
                    astPath.node.id.type === "Identifier") {
                    analysis.imports[astPath.node.id.name] = arg.value;
                }
            }
        },
        /* =========================================
           CALL EXPRESSIONS
        ========================================= */
        CallExpression(astPath) {
            const callee = astPath.node.callee;
            if (callee.type !== "MemberExpression") {
                return;
            }
            /* =========================================
               app.use / router.use
            ========================================= */
            if (callee.object.type === "Identifier" &&
                callee.property.type === "Identifier") {
                const objectName = callee.object.name;
                const method = callee.property.name;
                if ((objectName === "app" || objectName === "router") &&
                    method === "use") {
                    const args = astPath.node.arguments;
                    if (args.length >= 2) {
                        const prefixArg = args[0];
                        const routerArg = args[1];
                        if (prefixArg.type === "StringLiteral" &&
                            routerArg.type === "Identifier") {
                            analysis.mounts.push({
                                prefix: prefixArg.value,
                                variableName: routerArg.name,
                                type: objectName === "app" ? "app" : "router",
                            });
                        }
                    }
                }
                /* =========================================
                   router.get/post
                ========================================= */
                const isRouterObject = objectName === "router" || objectName === "app";
                if (isRouterObject && HTTP_METHODS.includes(method)) {
                    const args = astPath.node.arguments;
                    const firstArg = args[0];
                    if (firstArg && firstArg.type === "StringLiteral") {
                        const middlewares = [];
                        let controller;
                        for (let i = 1; i < args.length; i++) {
                            const arg = args[i];
                            if (arg.type === "Identifier") {
                                if (i === args.length - 1) {
                                    controller = arg.name;
                                }
                                else {
                                    middlewares.push(arg.name);
                                }
                            }
                        }
                        analysis.endpoints.push({
                            method: method.toUpperCase(),
                            path: firstArg.value,
                            sourceFile: file,
                            middlewares,
                            controller,
                        });
                    }
                }
            }
            /* =========================================
               router.route().get()
            ========================================= */
            if (callee.object.type === "CallExpression") {
                const innerCall = callee.object;
                if (innerCall.callee.type === "MemberExpression" &&
                    innerCall.callee.object.type === "Identifier" &&
                    innerCall.callee.object.name === "router" &&
                    innerCall.callee.property.type === "Identifier" &&
                    innerCall.callee.property.name === "route") {
                    const routeArg = innerCall.arguments[0];
                    const method = callee.property.type === "Identifier" ? callee.property.name : "";
                    if (routeArg &&
                        routeArg.type === "StringLiteral" &&
                        HTTP_METHODS.includes(method)) {
                        analysis.endpoints.push({
                            method: method.toUpperCase(),
                            path: routeArg.value,
                            sourceFile: file,
                            middlewares: [],
                        });
                    }
                }
            }
        },
    });
    return analysis;
}
/* =========================================
   ROUTE TREE BUILDER
========================================= */
function buildRouteTree(fileMap, currentFile, currentPrefix = "") {
    const analysis = fileMap.get(currentFile);
    if (!analysis) {
        return [];
    }
    const results = [];
    /* =========================================
       LOCAL ENDPOINTS
    ========================================= */
    for (const endpoint of analysis.endpoints) {
        results.push({
            ...endpoint,
            path: currentPrefix + endpoint.path,
        });
    }
    /* =========================================
       NESTED ROUTERS
    ========================================= */
    for (const mount of analysis.mounts) {
        const importPath = analysis.imports[mount.variableName];
        if (!importPath) {
            continue;
        }
        const resolvedFile = resolveImportPath(currentFile, importPath);
        if (!resolvedFile) {
            continue;
        }
        const childEndpoints = buildRouteTree(fileMap, resolvedFile, currentPrefix + mount.prefix);
        results.push(...childEndpoints);
    }
    return results;
}
/* =========================================
   CLI RENDERER
========================================= */
function renderCLI(endpoints) {
    const grouped = new Map();
    for (const endpoint of endpoints) {
        const existing = grouped.get(endpoint.sourceFile) || [];
        existing.push(endpoint);
        grouped.set(endpoint.sourceFile, existing);
    }
    console.log(chalk.green(`\n✔ Found ${grouped.size} route files\n`));
    for (const [file, fileEndpoints] of grouped.entries()) {
        const relativePath = path.relative(process.cwd(), file);
        console.log(chalk.cyan(`📂 ${relativePath}`));
        for (const endpoint of fileEndpoints) {
            console.log(`${chalk.green(endpoint.method.padEnd(8))} ${endpoint.path}`);
        }
        console.log("");
    }
}
/* =========================================
   MAIN SCANNER
========================================= */
export async function scanEndpoints(rootDir) {
    const allFiles = findAllCodeFiles(rootDir);
    const fileMap = new Map();
    for (const file of allFiles) {
        const analysis = analyzeFile(file);
        fileMap.set(file, analysis);
    }
    /**
     * ENTRY FILE
     */
    const entryFiles = allFiles.filter((file) => {
        const analysis = fileMap.get(file);
        if (!analysis) {
            return false;
        }
        return analysis.mounts.length > 0;
    });
    if (entryFiles.length === 0) {
        console.log(chalk.red("❌ Entry file not found"));
        return;
    }
    let allEndpoints = [];
    for (const entryFile of entryFiles) {
        const endpoints = buildRouteTree(fileMap, entryFile);
        allEndpoints.push(...endpoints);
    }
    /**
     * REMOVE DUPLICATES
     */
    const uniqueEndpoints = allEndpoints.filter((endpoint, index, self) => index ===
        self.findIndex((e) => e.method === endpoint.method && e.path === endpoint.path));
    if (uniqueEndpoints.length === 0) {
        console.log(chalk.red("❌ No endpoints found"));
        return;
    }
    renderCLI(uniqueEndpoints);
}
