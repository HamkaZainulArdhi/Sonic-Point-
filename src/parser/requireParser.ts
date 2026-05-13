import { ImportReference } from "../types/import.types.js";

export function parseRequire(
  imports: Record<string, string>,
  importRefs: Record<string, ImportReference>,
  astPath: any,
) {
  const init = astPath.node.init;

  if (
    init &&
    init.type === "CallExpression" &&
    init.callee.type === "Identifier" &&
    init.callee.name === "require"
  ) {
    const arg = init.arguments[0];

    if (
      arg &&
      arg.type === "StringLiteral" &&
      astPath.node.id.type === "Identifier"
    ) {
      imports[astPath.node.id.name] = arg.value;
      importRefs[astPath.node.id.name] = {
        source: arg.value,
        imported: null,
        kind: "require",
      };
    }
  }
}
