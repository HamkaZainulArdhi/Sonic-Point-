import { ImportReference } from "../types/import.types.js";

export function parseImports(
  imports: Record<string, string>,
  importRefs: Record<string, ImportReference>,
  astPath: any,
) {
  const source = astPath.node.source.value;

  for (const specifier of astPath.node.specifiers) {
    if (
      specifier.type === "ImportDefaultSpecifier" ||
      specifier.type === "ImportSpecifier" ||
      specifier.type === "ImportNamespaceSpecifier"
    ) {
      imports[specifier.local.name] = source;
      importRefs[specifier.local.name] = {
        source,
        imported:
          specifier.type === "ImportSpecifier"
            ? specifier.imported.type === "Identifier"
              ? specifier.imported.name
              : specifier.imported.value
            : null,
        kind:
          specifier.type === "ImportDefaultSpecifier"
            ? "default"
            : specifier.type === "ImportNamespaceSpecifier"
              ? "namespace"
              : "named",
      };
    }
  }
}
