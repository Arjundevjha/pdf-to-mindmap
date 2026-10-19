# Graph Report - pdf-to-mindmap  (2026-10-18)

## Corpus Check
- 31 files · ~31,413 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 325 nodes · 393 edges · 29 communities (21 shown, 8 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.71)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4638b095`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- devDependencies
- FunctionPlot.tsx
- main.py
- compilerOptions
- compilerOptions
- dependencies
- frontend/package.json
- backend
- System Architecture Overview
- package.json
- Favicon Brand Icon
- start.sh
- build.sh
- SVG UI Icon Sprite Sheet
- setup_tesseract.py
- Robust API & UI Resilience Guidelines
- sanitize_and_enrich_mindmap_graphs
- backend
- package.json
- layout.worker.ts
- tsconfig.json
- backend/build.sh
- backend/set.sh
- setup.sh
- set.sh

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 17 edges
2. `compilerOptions` - 16 edges
3. `generate_mindmap()` - 13 edges
4. `Robust API & UI Resilience Guidelines` - 13 edges
5. `ensure_tesseract_installed()` - 9 edges
6. `ocr_image_bytes()` - 8 edges
7. `sanitize_and_enrich_mindmap_graphs()` - 7 edges
8. `_normalize_backend_fn_expr()` - 6 edges
9. `_validate_graph_data()` - 6 edges
10. `AuthRequest` - 6 edges

## Surprising Connections (you probably didn't know these)
- `Frontend HTML Entrypoint` --implements--> `System Architecture Overview`  [INFERRED]
  frontend/index.html → ARCHITECTURE.md
- `Handoff Session Executive Summary` --references--> `System Architecture Overview`  [EXTRACTED]
  handoff.md → ARCHITECTURE.md
- `Backend Python Dependencies` --implements--> `Dual-Layer PDF Extraction`  [INFERRED]
  backend/requirements.txt → ARCHITECTURE.md
- `Favicon Brand Icon` --semantically_similar_to--> `Vite Brand Logo`  [INFERRED] [semantically similar]
  frontend/public/favicon.svg → frontend/src/assets/vite.svg
- `ocr_image_bytes()` --calls--> `configure_tessdata_prefix()`  [EXTRACTED]
  backend/main.py → backend/setup_tesseract.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Study App Core System Architecture** — architecture_system_overview, handoff_session_summary, backend_requirements_dependencies [EXTRACTED 1.00]

## Communities (29 total, 8 thin omitted)

### Community 0 - "devDependencies"
Cohesion: 0.06
Nodes (33): autoprefixer, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, devDependencies, autoprefixer, eslint (+25 more)

### Community 1 - "FunctionPlot.tsx"
Cohesion: 0.10
Nodes (28): App(), SavedDocument, FunctionPlot, GraphData, inferNodeGraphData(), MathRenderer, MathRendererProps, prepareMathInput() (+20 more)

### Community 2 - "main.py"
Cohesion: 0.07
Nodes (46): auth_forgot_password(), auth_reset_password(), auth_signin(), auth_signup(), AuthRequest, clean_extracted_text(), configure_tessdata_prefix(), consolidate_summaries() (+38 more)

### Community 3 - "compilerOptions"
Cohesion: 0.09
Nodes (22): ES2023, DOM, src, vite/client, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, jsx (+14 more)

### Community 4 - "compilerOptions"
Cohesion: 0.10
Nodes (20): ES2023, node, vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module (+12 more)

### Community 5 - "dependencies"
Cohesion: 0.07
Nodes (27): @dagrejs/dagre, dependencies, @dagrejs/dagre, function-plot, katex, lucide-react, react, react-dom (+19 more)

### Community 6 - "frontend/package.json"
Cohesion: 0.20
Nodes (9): name, private, scripts, build, dev, lint, preview, type (+1 more)

### Community 7 - "backend"
Cohesion: 0.16
Nodes (15): compileMathExpression(), DEFAULT_COLORS, FunctionPlotProps, GraphAnnotation, GraphFunctionItem, GraphParametric3D, GraphPoint, GraphVector3D (+7 more)

### Community 8 - "System Architecture Overview"
Cohesion: 0.22
Nodes (9): Distributed Multi-Model LLM Routing, Dual-Layer PDF Extraction, Dynamic Tree Layout Algorithm, Hybrid Storage & Sync Architecture, System Architecture Overview, Backend Python Dependencies, Frontend HTML Entrypoint, React TypeScript Vite Template Guide (+1 more)

### Community 9 - "package.json"
Cohesion: 0.25
Nodes (8): clean_json_string(), fix_inner_unescaped_quotes(), Extracts and cleans a JSON block from the model's text response,     handling <t, Escapes unescaped LaTeX backslashes inside JSON strings so json.loads     does n, Finds string fields like "summary": "..." or "label": "..." and escapes     any, Cleans, repairs, and parses LLM JSON responses into a Python dict.     If the re, repair_and_parse_json(), sanitize_json_latex()

### Community 10 - "Favicon Brand Icon"
Cohesion: 0.50
Nodes (4): Favicon Brand Icon, Hero Isometric Layer Graphic, React Framework Logo, Vite Brand Logo

### Community 20 - "setup_tesseract.py"
Cohesion: 0.17
Nodes (15): configure_tessdata_prefix(), _download_file(), _ensure_executable(), ensure_tesseract_installed(), _get_target_bin_paths(), get_tesseract_cmd(), Automatic User-Space Tesseract Provisioner for Linux / Render / PaaS environment, Ensures user, group, and other execute permissions are set on the binary. (+7 more)

### Community 21 - "Robust API & UI Resilience Guidelines"
Cohesion: 0.14
Nodes (13): 10. Tri-Cloud LLM Federation & Dynamic Failover (Groq, Gemini, OpenRouter), 11. Large Document Chunking & 25x Generation Acceleration, 12. OCR Mathematical Syntax Healing & Delimiter Auto-Wrapping, 1. Input Validation & Error Boundaries, 2. API Resilience & Rate Limit Mitigation, 3. LLM Compatibility & Model Pools, 4. Document Consolidation, 5. Agent Subprocess Isolation & Security Invariants (+5 more)

### Community 22 - "sanitize_and_enrich_mindmap_graphs"
Cohesion: 0.21
Nodes (9): _infer_graph_for_node(), _normalize_backend_fn_expr(), Recursively validates LLM-generated graphData and attaches deterministic 2D/3D, Cleans a mathematical expression string for 2D/3D JS evaluation., Validates and normalizes an LLM-produced graphData dictionary.     Returns None, Stage 2 Fallback Enricher:     Inspects a node's label and summary to attach an, sanitize_and_enrich_mindmap_graphs(), _validate_graph_data() (+1 more)

### Community 24 - "backend"
Cohesion: 0.20
Nodes (9): entrypoint, root, routePrefix, experimentalServices, backend, frontend, framework, root (+1 more)

### Community 25 - "package.json"
Cohesion: 0.22
Nodes (8): author, description, keywords, license, name, scripts, start, version

### Community 26 - "layout.worker.ts"
Cohesion: 0.40
Nodes (4): LayoutEdgeInput, LayoutNodeInput, LayoutWorkerInput, LayoutWorkerOutput

## Knowledge Gaps
- **132 isolated node(s):** `build.sh script`, `set.sh script`, `setup.sh script`, `build.sh script`, `name` (+127 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `devDependencies` connect `devDependencies` to `frontend/package.json`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Why does `dependencies` connect `dependencies` to `frontend/package.json`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Why does `ensure_tesseract_installed()` connect `setup_tesseract.py` to `main.py`?**
  _High betweenness centrality (0.006) - this node is a cross-community bridge._
- **What connects `build.sh script`, `set.sh script`, `setup.sh script` to the rest of the system?**
  _132 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._
- **Should `FunctionPlot.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Should `main.py` be split into smaller, more focused modules?**
  _Cohesion score 0.06887755102040816 - nodes in this community are weakly interconnected._