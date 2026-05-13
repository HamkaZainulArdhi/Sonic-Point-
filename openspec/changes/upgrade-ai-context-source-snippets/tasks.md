## 1. Types and Configuration

- [x] 1.1 Add snippet, semantic evidence, context package, and privacy option types in `src/types/`.
- [x] 1.2 Define default snippet limits for max lines, max characters per snippet, and max total package characters.
- [x] 1.3 Add path normalization helpers for project-relative and debug absolute path modes.
- [x] 1.4 Add redaction helpers for common secret-like assignments.

## 2. Source Snippet Collector

- [x] 2.1 Implement snippet collection from graph evidence source file and line references.
- [x] 2.2 Implement symbol-aware snippet extraction for functions, object methods, and exported handlers.
- [x] 2.3 Implement line-window fallback when parsing or symbol lookup fails.
- [x] 2.4 Implement snippet deduplication by file, symbol, and line range.
- [x] 2.5 Implement collection failure records for missing, skipped, or unreadable files.

## 3. Semantic Evidence Integration

- [x] 3.1 Convert graph edge evidence into semantic evidence records with snippet references.
- [x] 3.2 Attach snippets to endpoint-level context for routes, controllers, services, models, and unresolved links.
- [x] 3.3 Mark evidence as partial when snippets are truncated or fallback-based.
- [x] 3.4 Preserve existing graph evidence fields for backward compatibility.

## 4. LLM Context Packaging

- [x] 4.1 Implement a package builder that combines graph data, endpoint contexts, semantic evidence, snippets, unresolved links, and package metadata.
- [x] 4.2 Add package size enforcement and snippet prioritization by confidence and endpoint relevance.
- [x] 4.3 Support reference-snippet mode where snippets are emitted once and evidence references snippet ids.
- [x] 4.4 Support inline-snippet mode for direct LLM prompt payloads.
- [x] 4.5 Ensure package generation is deterministic and does not call AI providers or network APIs.

## 5. Privacy Controls

- [x] 5.1 Normalize absolute file paths to project-relative paths by default.
- [x] 5.2 Add explicit debug/local mode for retaining absolute paths.
- [x] 5.3 Skip snippet collection for files outside the project root.
- [x] 5.4 Skip snippet collection for secret-bearing and ignored files such as `.env`.
- [x] 5.5 Apply secret redaction before snippets are emitted in LLM-facing payloads.

## 6. CLI and Rendering

- [x] 6.1 Add CLI options for snippet-enabled context output.
- [x] 6.2 Add CLI options for snippet mode, path mode, and package size limits.
- [x] 6.3 Extend JSON renderer to include snippets and semantic evidence.
- [x] 6.4 Keep existing `context` and `scan --context` outputs backward compatible when snippets are disabled.

## 7. Verification

- [x] 7.1 Add fixture files for route, controller, service, model, unresolved handler, missing file, and secret redaction cases.
- [x] 7.2 Add tests for symbol-aware snippet extraction.
- [x] 7.3 Add tests for line-window fallback and unreadable file handling.
- [x] 7.4 Add tests for deduplication, truncation, and package size enforcement.
- [x] 7.5 Add tests for path normalization, outside-root skip, and secret redaction.
- [x] 7.6 Add integration test proving LLM package contains enough code for endpoint-to-controller-to-service reasoning without local file access.
- [x] 7.7 Run TypeScript build and relevant test suite.
