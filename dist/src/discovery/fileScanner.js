import fs from "fs";
import path from "path";
import { IGNORE_FOLDERS } from "../constants/scanner.constants.js";
export function findAllCodeFiles(dir) {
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
