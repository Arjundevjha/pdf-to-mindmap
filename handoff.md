# Handoff Document

## Executive Summary

1. **Pure Math-Only KaTeX Rendering (No Text/Words in LaTeX)**:
   - **Frontend (`MathRenderer.tsx`, `FunctionPlot.tsx`) & Backend (`backend/main.py`)**:
     - Added `formatPureMathSegment` and `ALLOWED_MATH_WORDS` in [`frontend/src/components/MathRenderer.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/components/MathRenderer.tsx) to extract `\text{...}`, `\textrm{...}`, `\mathrm{...}`, `\textbf{...}`, `\textit{...}` out of `$ ... $` and `$$ ... $$` (converting unit exponents like `\text{ m/s}^2` $\to$ ` m/s²` outside `$ ... $`), unwrap bare text macros outside math, exclude text macros from `wrapBareLatexMacros`, and prevent parenthesized English prose/units (`(2 roots)`, `m/s`) from ever being wrapped in `$ ... $`.
     - Updated `formatLegendLabelForMath` in [`frontend/src/components/FunctionPlot.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/components/FunctionPlot.tsx) (`LEGEND_MATH_WORDS`, `hasPlainWords`) so legend labels like `"Min (2, -5)"`, `"Saddle (0,0,0)"`, `"Δ > 0 (2 roots)"`, and `"v(4) = 12 m/s"` keep words/units in regular text and wrap only the mathematical coordinates/expressions in `$ ... $`.
     - Updated `repair_math_syntax_backend` in [`backend/main.py`](file:///Users/abc/Desktop/pdf-to-mindmap/backend/main.py) (`_strip_text_from_inline_math`) and all LLM prompts to prohibit `\text{...}` and keep all words/units outside `$ ... $`.

2. **Decoupled 3-Stage LLM Prompts & API Calls**:
   - **Stage 1 — Content Generation (`POST /api/generate-mindmap`, `get_system_prompt`)**: Generates *only* the hierarchical mindmap tree and text/math summaries (zero graph/image overhead during initial content generation).
   - **Stage 2 — Post-Content Graphs & Images (`POST /api/generate-mindmap-graphs`, `get_mindmap_graphs_system_prompt`)**: Called immediately after Stage 1 completes via `handleMindmapGenerated` in [`frontend/src/App.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/App.tsx) as a **separate LLM prompt & API call** to attach 2D/3D `graphData` and Wikimedia visual diagrams to applicable nodes, then saves the enriched mindmap to the database.
   - **Stage 3 — On-Demand Node Questions (`POST /api/generate-node-questions`, `get_node_questions_system_prompt`)**: Called **on demand** as a **separate LLM prompt & API call** only when the student clicks the "Generate Questions" button inside a node's modal.

3. **On-Demand In-Node Multiple-Choice Questions & 2D/3D Graph Rendering**:
   - Centered blurred expanded node modal with `Content` & `Questions` tabs ([`frontend/src/App.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/App.tsx)), mistake-driven feedback ([`frontend/src/components/NodeQuizTab.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/components/NodeQuizTab.tsx)), and dual-engine 2D (`function-plot`) & 3D (HTML5 Canvas surface/curve/vector) renderer ([`frontend/src/components/FunctionPlot.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/components/FunctionPlot.tsx)).

## Active State of Codebase Files
- [`frontend/src/components/MathRenderer.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/components/MathRenderer.tsx): Pure math-only KaTeX sanitizer (`formatPureMathSegment`, `prepareMathInput`, `wrapBareLatexMacros`, `balanceMathBraces`) + KaTeX/Markdown AST renderer.
- [`frontend/src/components/FunctionPlot.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/components/FunctionPlot.tsx): Dual-engine 2D & 3D graph component with pure-math KaTeX legend labels (`formatLegendLabelForMath`).
- [`frontend/src/components/NodeQuizTab.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/components/NodeQuizTab.tsx): Interactive MCQ quiz tab component with mistake-driven feedback and step-by-step KaTeX workings.
- [`frontend/src/components/MindmapCanvas.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/components/MindmapCanvas.tsx): Renders `<FunctionPlot />` inside `FlatCustomNode` and centers viewport on selected nodes.
- [`frontend/src/App.tsx`](file:///Users/abc/Desktop/pdf-to-mindmap/frontend/src/App.tsx): Centered expanded node modal with `Content` & `Questions` tabs, post-content `POST /api/generate-mindmap-graphs` call, and on-demand `POST /api/generate-node-questions` call.
- [`backend/main.py`](file:///Users/abc/Desktop/pdf-to-mindmap/backend/main.py): FastAPI backend with 3 separate LLM prompts & endpoints (`POST /api/generate-mindmap`, `POST /api/generate-mindmap-graphs`, `POST /api/generate-node-questions`) and `repair_math_syntax_backend`.
- [`backend/test_graph_generation.py`](file:///Users/abc/Desktop/pdf-to-mindmap/backend/test_graph_generation.py): Persistent unit test suite (`Ran 7 tests in 0.005s — OK`).
- [`handoff.md`](file:///Users/abc/Desktop/pdf-to-mindmap/handoff.md): Session handoff record.

## Verification & Benchmarks
- **Backend Unit Tests**: `python3 -m unittest test_graph_generation.py` in `backend/` passed (`Ran 7 tests in 0.005s — OK`).
- **Frontend Production Build**: `npm run build` in `frontend/` passed in 585ms with 0 errors.
- **Knowledge Graph**: Updated via `graphify update .` (`358 nodes, 476 edges, 28 communities`).
