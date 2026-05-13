## Context

The completed AI Context Builder can produce graph-level and endpoint-level context, including evidence that points to local source files and symbols. That is useful for a local tool, but not sufficient for a hosted or API-based LLM. The LLM sees file paths only as strings and cannot open `C:\...` or project-relative files by itself.

This change upgrades the context builder into a Backend Semantic Context Engine by making Sonic Point responsible for reading local files and attaching relevant snippets to graph evidence before any LLM caller consumes the payload.

## Goals / Non-Goals

**Goals:**
- Collect focused source snippets for graph evidence, endpoint contexts, and unresolved links.
- Prefer symbol-aware snippets over arbitrary line windows when AST context is available.
- Include enough source for LLM reasoning without sending entire project files.
- Normalize local paths so external payloads do not leak absolute machine paths by default.
- Add size controls for snippet length and total context payload size.
- Keep existing context graph output backward compatible.

**Non-Goals:**
- Do not call OpenAI, Anthropic, local models, or any other AI provider in this change.
- Do not upload files directly.
- Do not send entire repositories to the LLM.
- Do not execute target backend source code.
- Do not solve every dynamic JavaScript pattern perfectly.

## Decisions

### Add a Source Snippet Collector after graph construction

The snippet collector runs after graph nodes, edges, endpoint contexts, and unresolved links are built. It reads evidence source locations and produces snippets keyed by stable snippet IDs.

Rationale: the graph builder already knows which files, symbols, and line references matter. Running snippet collection after graph construction avoids scanning unrelated code.

Alternative considered: collect snippets during every parser/resolver pass. That would duplicate file reads and make resolver logic heavier.

### Represent snippets as first-class context records

Snippet records include:
- `id`
- `file`
- `relativeFile`
- `language`
- `symbol`
- `startLine`
- `endLine`
- `code`
- `reason`
- `confidence`
- `truncated`

Graph evidence and endpoint context can reference snippet IDs. Renderers can optionally inline snippet content for LLM payloads.

Rationale: deduplicating snippets prevents repeated controller/service code from bloating the payload when multiple edges reference the same source.

### Prefer symbol-aware extraction

Extraction order:
1. AST symbol body when the evidence has a symbol and the file parses.
2. Line-range window around the evidence line.
3. Small file header or fallback context when no line is available.

Rationale: a controller function body is more useful to an LLM than a single line, but line fallback keeps output available for parse failures.

### Bound context size locally

The collector enforces:
- maximum lines per snippet
- maximum characters per snippet
- maximum total characters per context package
- truncation metadata when limits are applied

Rationale: LLM context windows and cost are limited. The local tool must curate context before sending it.

### Normalize paths by default

External-facing context uses project-relative paths by default. Absolute paths may remain available behind an explicit local/debug option.

Rationale: absolute paths can leak usernames, folder names, or machine layout. The LLM does not need them for reasoning.

### Add semantic evidence packages for LLM calls

The LLM-facing package contains:
- endpoint-centric context
- relevant graph nodes and edges
- semantic evidence entries
- source snippets
- unresolved links with supporting snippets where possible

Rationale: this gives the LLM both the structured relationship graph and the raw source text needed to verify or reason about behavior.

## Risks / Trade-offs

- **Payload becomes too large** -> Enforce configurable max snippet and package sizes and deduplicate snippets.
- **Sensitive data in code snippets** -> Normalize paths, add filter hooks, and avoid `.env`, lockfiles, generated output, and ignored directories.
- **AST extraction fails on some files** -> Fall back to line windows and mark extraction method in metadata.
- **Snippet loses important surrounding context** -> Include configurable context lines before/after line references and prefer whole function bodies.
- **LLM may treat snippets as complete truth** -> Include truncation and unresolved metadata so downstream prompts can acknowledge partial context.

## Migration Plan

1. Add snippet and semantic evidence types without changing existing graph fields.
2. Implement snippet collection from existing evidence source locations.
3. Add path normalization and size limit defaults.
4. Extend JSON renderer and CLI context options to include snippets.
5. Add tests for symbol extraction, line fallback, deduplication, path normalization, truncation, and LLM package shape.

## Open Questions

- Should snippet inclusion be enabled by default for `context --json`, or gated behind `--snippets`?
- What default package size limit should Sonic Point use before there is a real AI caller?
- Should future AI callers receive snippets inline, by snippet ID references, or both?
