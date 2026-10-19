import unittest
from main import (
    _normalize_backend_fn_expr,
    _validate_graph_data,
    sanitize_and_enrich_mindmap_graphs,
    repair_math_syntax_backend,
    synthesize_fallback_node_questions,
    _validate_and_sanitize_node_questions,
    get_system_prompt,
    get_mindmap_graphs_system_prompt,
    get_node_questions_system_prompt,
    _collect_mindmap_nodes_for_graphs,
    _apply_llm_graphs_to_mindmap,
)


class TestGraphGenerationPipeline(unittest.TestCase):
    def test_normalize_backend_fn_expr(self):
        self.assertEqual(
            _normalize_backend_fn_expr(r"$y = 2(x - 2)^2 - 5$"),
            "2(x - 2)^2 - 5",
        )
        self.assertEqual(
            _normalize_backend_fn_expr(r"f(x) = \frac{x^2 - 1}{x + 2}"),
            "((x^2 - 1)/(x + 2))",
        )
        self.assertEqual(
            _normalize_backend_fn_expr(r"z = \sin(x) + \sqrt{y}"),
            "sin(x) + sqrt(y)",
        )

    def test_validate_llm_2d_and_3d_graph_data(self):
        raw_2d = {
            "dimension": "2d",
            "title": "Quadratic Curve",
            "xDomain": [-3, 5],
            "yDomain": [-6, 10],
            "functions": [{"fn": "$y = 2*(x-2)^2 - 5$", "label": "y = 2(x-2)^2 - 5"}],
            "points": [{"x": 2, "y": -5, "label": "Vertex (2, -5)"}],
            "annotations": [{"x": 2, "text": "x = 2"}],
        }
        valid_2d = _validate_graph_data(raw_2d)
        self.assertIsNotNone(valid_2d)
        self.assertEqual(valid_2d["dimension"], "2d")
        self.assertEqual(valid_2d["functions"][0]["fn"], "2*(x-2)^2 - 5")
        self.assertEqual(valid_2d["points"][0]["x"], 2.0)

        raw_3d = {
            "title": "Saddle Surface",
            "functions": [{"fn": "z = x^2 - y^2", "label": "z = x^2 - y^2"}],
        }
        valid_3d = _validate_graph_data(raw_3d)
        self.assertIsNotNone(valid_3d)
        # Should auto-detect 3D since both x and y variables are present
        self.assertEqual(valid_3d["dimension"], "3d")

    def test_enrich_mindmap_graphs_selective_application(self):
        sample_mindmap = {
            "id": "root",
            "label": "Algebraic Foundations & Multivariable Calculus",
            "summary": "Overview of syllabus.",
            "children": [
                {
                    "id": "node-1",
                    "label": "Chapter 1: Quadratic Functions & Completing the Square",
                    "summary": "For y = 2(x-2)^2 - 5, minimum point is (2, -5).",
                    "children": [
                        {
                            "id": "node-1-1",
                            "label": "1.1 The Discriminant & Nature of Roots",
                            "summary": "Discriminant b^2 - 4ac determines real roots.",
                            "children": [],
                        }
                    ],
                },
                {
                    "id": "node-2",
                    "label": "Chapter 2: Surds & Conjugate Rationalization",
                    "summary": "Multiply numerator and denominator by conjugate.",
                    "children": [],
                },
                {
                    "id": "node-3",
                    "label": "Chapter 3: 3D Surfaces & Saddle Points",
                    "summary": "Investigating multivariable surface z = x^2 - y^2.",
                    "children": [],
                },
                {
                    "id": "node-4",
                    "label": "Chapter 4: Kinematics & Velocity-Time Motion Graphs",
                    "summary": "Gradient of velocity-time graph gives acceleration.",
                    "children": [],
                },
            ],
        }

        enriched = sanitize_and_enrich_mindmap_graphs(sample_mindmap, subject="math")

        # Root should never have a graph attached
        self.assertNotIn("graphData", enriched)

        # Node 1 (Quadratic Vertex Form) should have 2D graphData with vertex (2, -5)
        n1 = enriched["children"][0]
        self.assertIn("graphData", n1)
        self.assertEqual(n1["graphData"]["dimension"], "2d")
        self.assertEqual(n1["graphData"]["points"][0]["x"], 2.0)
        self.assertEqual(n1["graphData"]["points"][0]["y"], -5.0)

        # Node 1.1 (Discriminant) should have 3 comparison functions
        n1_1 = n1["children"][0]
        self.assertIn("graphData", n1_1)
        self.assertEqual(len(n1_1["graphData"]["functions"]), 3)

        # Node 2 (Surds) is non-graphical and MUST NOT have graphData
        n2 = enriched["children"][1]
        self.assertNotIn("graphData", n2)

        # Node 3 (3D Surfaces) should have 3D graphData
        n3 = enriched["children"][2]
        self.assertIn("graphData", n3)
        self.assertEqual(n3["graphData"]["dimension"], "3d")

        # Node 4 (Kinematics) should have 2D motion graphData
        n4 = enriched["children"][3]
        self.assertIn("graphData", n4)
        self.assertEqual(n4["graphData"]["dimension"], "2d")

    def test_repair_math_syntax_backend_preserves_display_math(self):
        raw = (
            "### Core Concept & Exam Rule\n"
            "- **Key Principle**: The hyperbolic paraboloid $z = x^2 - y^2$ exhibits a 3D saddle point at $(0, 0, 0)$.\n\n"
            "### Formulas & Identities\n"
            "- **Governing Identity**: $$z = x^2 - y^2$$"
        )
        cleaned = repair_math_syntax_backend(raw)
        self.assertIn("- **Governing Identity**: $$z = x^2 - y^2$$", cleaned)

    def test_generate_stem_and_humanities_node_questions(self):
        # 1. STEM node with worked example (2x^2 - 8x + 3) -> must generate non-identical questions testing same concept
        stem_summary = (
            "### Core Concept & Exam Rule\n"
            "- **Key Principle**: Completing the square converts $y = 2x^2 - 8x + 3$ into $y = 2(x - 2)^2 - 5$.\n"
            "### Worked Exam Example\n"
            "- **Problem Walkthrough**: Express $2x^2 - 8x + 3$ in vertex form."
        )
        stem_questions = synthesize_fallback_node_questions(
            "Chapter 1: Quadratic Vertex Form", stem_summary, subject="math", count=3
        )
        self.assertEqual(len(stem_questions), 3)
        for q in stem_questions:
            self.assertNotIn("2x^2 - 8x + 3", q["question"])
            self.assertEqual(len(q["options"]), 4)
            self.assertEqual(len(q["optionExplanations"]), 4)
            self.assertTrue(0 <= q["correctIndex"] <= 3)
            self.assertTrue(len(q["workings"]) > 20)

        # 2. Humanities node without worked example -> must still generate active-recall questions from node content
        hum_summary = (
            "### Core Concept & Syllabus Overview\n"
            "- **Key Inquiry & Definition**: Meritocracy ensures public appointments are based on talent and effort.\n"
            "- **Underlying Principle**: Builds institutional trust and social mobility through fair competition.\n"
            "- **Common Pitfalls & Evaluation Tip**: Always weigh efficiency against equity in SRQ evaluations."
        )
        hum_questions = synthesize_fallback_node_questions(
            "2.1 Leadership with Integrity & Meritocracy", hum_summary, subject="general", count=3
        )
        self.assertEqual(len(hum_questions), 3)
        self.assertIn("Meritocracy ensures public appointments", hum_questions[0]["options"][0])
        for q in hum_questions:
            self.assertEqual(len(q["options"]), 4)
            self.assertEqual(len(q["optionExplanations"]), 4)
            self.assertTrue(len(q["workings"]) > 20)

        # 3. Validate LLM question sanitizer
        validated = _validate_and_sanitize_node_questions({"questions": stem_questions})
        self.assertEqual(len(validated), 3)

    def test_comprehensive_latex_sanitization_and_delimiters(self):
        # Test \[ ... \], \( ... \), \begin{align*}...\end{align*}, JSON \t/\f/\n corruption, spaced $ ... $, and \text{...} removal
        corrupted_latex = (
            "Given \\( y = 2x^2 - 8x + 3 \\), we complete the square:\n"
            "\\[ y = 2(x - 2)^2 - 5 \\]\n"
            "And with JSON control characters: $\x0crac{-b \\pm \\sqrt{b^2 - 4ac}}{2a} \times \tan(\theta) \neq 0$\n"
            "And spaced inline math: $ x + 2 $ and backtick math `\\frac{1}{2}`.\n"
            "And velocity $v(t) = 4t\\text{ m/s}$ with acceleration $a = -3\\text{ m/s}^2$."
        )
        repaired = repair_math_syntax_backend(corrupted_latex)
        self.assertIn("$y = 2x^2 - 8x + 3$", repaired)
        self.assertIn("$$ y = 2(x - 2)^2 - 5 $$", repaired)
        self.assertIn(r"\frac{-b \pm \sqrt{b^2 - 4ac}}{2a}", repaired)
        self.assertIn(r"\times \tan(\theta) \neq 0", repaired)
        self.assertIn("$x + 2$", repaired)
        self.assertIn(r"$\frac{1}{2}$", repaired)
        # Ensure \text{...} words/units are stripped out of LaTeX math
        self.assertNotIn(r"\text", repaired)
        self.assertIn("$v(t) = 4t$ m/s", repaired)
        self.assertIn("$a = -3$ m/s²", repaired)

    def test_separate_prompts_for_content_graphs_and_questions(self):
        content_prompt = get_system_prompt("math")
        graphs_prompt = get_mindmap_graphs_system_prompt("math")
        questions_prompt = get_node_questions_system_prompt("math")

        # 1. Content prompt must NOT contain graphData or questions schema
        self.assertNotIn("graphData", content_prompt)
        self.assertNotIn("optionExplanations", content_prompt)

        # 2. Post-content graphs prompt is dedicated to graphData mapping
        self.assertIn("graphs", graphs_prompt)
        self.assertIn("graphData", graphs_prompt)

        # 3. On-demand questions prompt is dedicated to MCQ generation
        self.assertIn("optionExplanations", questions_prompt)
        self.assertIn("workings", questions_prompt)

        # Verify _collect_mindmap_nodes_for_graphs and _apply_llm_graphs_to_mindmap
        tree = {
            "id": "root",
            "label": "Quadratics",
            "summary": "Overview",
            "children": [
                {"id": "node-1", "label": "Vertex Form", "summary": "y = (x-2)^2 - 5", "children": []}
            ],
        }
        nodes = _collect_mindmap_nodes_for_graphs(tree)
        self.assertEqual(len(nodes), 1)
        self.assertEqual(nodes[0]["id"], "node-1")

        _apply_llm_graphs_to_mindmap(
            tree,
            {
                "node-1": {
                    "dimension": "2d",
                    "title": "Parabola",
                    "functions": [{"fn": "(x - 2)^2 - 5", "label": "y = (x-2)^2 - 5"}],
                }
            },
        )
        self.assertIn("graphData", tree["children"][0])


if __name__ == "__main__":
    unittest.main()


