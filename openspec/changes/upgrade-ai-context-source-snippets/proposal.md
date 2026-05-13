## Why

The current AI Context Builder can describe backend structure, but much of the evidence is still metadata: file paths, symbols, and line numbers. An external LLM cannot open local project files from those paths, so Sonic Point must read local files itself and attach relevant source snippets before sending context to the LLM.

## What Changes

- Upgrade AI Context Builder into a Backend Semantic Context Engine.
- Add a Source Snippet Collector that reads local source files referenced by graph evidence.
- Attach focused code snippets to endpoint, schema, controller, service, model, middleware, and entity evidence.
- Include snippet metadata such as file, line range, symbol, language, reason, confidence, and truncation status.
- Add semantic evidence objects that combine graph relationships with the source code needed for LLM reasoning.
- Add token/size controls so context sent to the LLM is relevant and bounded.
- Add privacy and safety controls so local absolute paths can be normalized and snippets can be filtered before external LLM calls.
- Keep AI provider calls out of scope; this change prepares richer context for any future LLM caller.

## Capabilities

### New Capabilities

- `source-snippet-collection`: Collect relevant local source snippets for graph nodes and edges using file, line, symbol, and AST context.
- `semantic-evidence-context`: Represent graph evidence with source snippets so an LLM can reason without accessing local files directly.
- `llm-context-packaging`: Package Backend Knowledge Graph data and snippets into bounded, AI-ready context payloads.
- `context-privacy-controls`: Normalize local paths and filter snippet content before context leaves the local machine.

### Modified Capabilities

None.

## Impact

- **Code modified**:
  - `src/aiContextBuilder.ts` integrates snippet collection into endpoint context and graph evidence.
  - `src/types/` gains snippet, semantic evidence, and LLM context package types.
  - `src/parser/` or a new `src/context/` module reads source files and extracts symbol/line-range snippets.
  - `src/renderer/` includes snippet-aware JSON output.
  - CLI context output gains options for snippet inclusion, path normalization, and size limits.
- **API changes**: AI context JSON gains optional `snippets` and `semanticEvidence` fields while keeping existing graph fields backward compatible.
- **Breaking**: None expected.
- **Dependencies**: No AI provider dependency is required.
