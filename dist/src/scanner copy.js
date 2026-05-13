import fs from "fs";
import path from "path";
import chalk from "chalk";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
const traverse = traverseModule.default;
const HTTP_METHODS = [
    "get",
    "post",
    "put",
    "delete",
    "patch",
    "options",
    "head",
];
const PRIORITY_FOLDERS = ["routes", "router", "api"];
const IGNORE_FOLDERS = ["node_modules", ".git", "dist", "build", "coverage"];
/**
 * Cari semua file JS/TS
 */
function findCodeFiles(dir) {
    let results = [];
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (IGNORE_FOLDERS.includes(file)) {
            continue;
        }
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            results = results.concat(findCodeFiles(fullPath));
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
/**
 * Prioritaskan folder:
 * routes, router, api
 */
function prioritizeFiles(files) {
    const priority = [];
    const fallback = [];
    for (const file of files) {
        const normalized = file.toLowerCase();
        const isPriority = PRIORITY_FOLDERS.some((folder) => normalized.includes(`/${folder}/`) ||
            normalized.includes(`\\${folder}\\`));
        if (isPriority) {
            priority.push(file);
        }
        else {
            fallback.push(file);
        }
    }
    return [...priority, ...fallback];
}
/**
 * Extract endpoint dari AST
 */
function extractEndpoints(code, file) {
    const endpoints = [];
    let ast;
    try {
        ast = parse(code, {
            sourceType: "unambiguous",
            plugins: ["typescript", "jsx"],
        });
    }
    catch {
        return [];
    }
    traverse(ast, {
        CallExpression(astPath) {
            const callee = astPath.node.callee;
            if (callee.type !== "MemberExpression") {
                return;
            }
            /**
             * router.get()
             * app.post()
             */
            if (callee.object.type === "Identifier" &&
                callee.property.type === "Identifier") {
                const objectName = callee.object.name;
                const method = callee.property.name;
                const isRouteObject = objectName === "router" || objectName === "app";
                const isHttpMethod = HTTP_METHODS.includes(method);
                if (isRouteObject && isHttpMethod) {
                    const firstArg = astPath.node.arguments[0];
                    if (firstArg && firstArg.type === "StringLiteral") {
                        endpoints.push({
                            method: method.toUpperCase(),
                            path: firstArg.value,
                            file,
                        });
                    }
                }
            }
            /**
             * router.route("/x").get().post()
             */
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
                        endpoints.push({
                            method: method.toUpperCase(),
                            path: routeArg.value,
                            file,
                        });
                    }
                }
            }
        },
    });
    return endpoints;
}
/**
 * Scan semua endpoint
 */
export async function scanEndpoints(rootDir) {
    const allFiles = findCodeFiles(rootDir);
    const sortedFiles = prioritizeFiles(allFiles);
    const groupedEndpoints = {};
    for (const file of sortedFiles) {
        const code = fs.readFileSync(file, "utf-8");
        const endpoints = extractEndpoints(code, file);
        if (endpoints.length === 0) {
            continue;
        }
        groupedEndpoints[file] = endpoints;
    }
    const files = Object.keys(groupedEndpoints);
    if (files.length === 0) {
        console.log(chalk.red("ⓧ No endpoints found"));
        return;
    }
    console.log(chalk.green(`✔ Found ${files.length} route files\n`));
    for (const file of files) {
        const relativePath = path.relative(rootDir, file);
        console.log(chalk.cyan(`📂 ${relativePath}`));
        for (const endpoint of groupedEndpoints[file]) {
            console.log(`${chalk.green(endpoint.method.padEnd(8))} ${endpoint.path}`);
        }
        console.log("");
    }
}
