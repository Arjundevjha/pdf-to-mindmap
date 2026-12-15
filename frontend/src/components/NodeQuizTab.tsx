import React from 'react';
import { MathRenderer } from './MathRenderer';
import { CheckCircle2, XCircle, Sparkles, RotateCcw, HelpCircle, BookOpenCheck } from 'lucide-react';

export interface NodeQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  optionExplanations: string[];
  workings: string;
}

export interface NodeQuizTabProps {
  nodeId: string;
  nodeLabel: string;
  questions: NodeQuizQuestion[];
  selectedAnswers: Record<string, number>;
  isGenerating: boolean;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onResetAnswers: () => void;
  onGenerateQuestions: () => void;
  allowRegenerate?: boolean;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

/**
 * Deterministic client-side concept-isomorphic question generator used as an offline
 * fallback if the backend server is unreachable in local-only mode.
 */
export function generateClientFallbackQuestions(
  nodeLabel: string,
  nodeSummary: string
): NodeQuizQuestion[] {
  const cleanTitle =
    nodeLabel.replace(/^(?:Chapter\s+\d+|Issue\s+\d+|\d+\.\d+)\s*[:\-–—]?\s*/i, '').trim() ||
    'Core Concept';
  const combined = `${nodeLabel} ${nodeSummary}`.toLowerCase();

  // 1. Quadratic Vertex Form / Completing the Square (non-identical to 2(x-2)^2 - 5)
  if (
    combined.includes('vertex') ||
    combined.includes('completing the square') ||
    combined.includes('turning point') ||
    combined.includes('parabola')
  ) {
    return [
      {
        id: 'q-quad-1',
        question:
          'By completing the square, find the coordinates of the minimum turning point of the quadratic curve $y = 3x^2 - 12x + 7$.',
        options: ['$(2, -5)$', '$(-2, -5)$', '$(2, 7)$', '$(4, -5)$'],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Factoring $3$ gives $y = 3(x - 2)^2 - 5$, so the minimum occurs when $x - 2 = 0 \\implies x = 2$ and $y = -5$.',
          'Incorrect: This reverses the horizontal shift sign inside $(x - 2)^2$. Setting $x - 2 = 0$ gives $x = +2$, not $-2$.',
          'Incorrect: This uses the unadjusted constant $c = 7$ without subtracting $3(-2)^2 = 12$ after completing the square.',
          'Incorrect: This forgets to halve the coefficient of $x$ ($-4 \\div 2 = -2$) when forming the squared binomial.',
        ],
        workings:
          '**Step-by-Step Completing the Square**:\n' +
          '1. Factor out the leading coefficient $a = 3$ from the $x^2$ and $x$ terms:\n' +
          '   $$y = 3(x^2 - 4x) + 7$$\n' +
          '2. Halve the coefficient of $x$ ($\\frac{-4}{2} = -2$), square it, and balance inside the bracket:\n' +
          '   $$y = 3\\left[(x - 2)^2 - (-2)^2\\right] + 7$$\n' +
          '3. Expand and simplify the constant terms:\n' +
          '   $$y = 3(x - 2)^2 - 12 + 7 = 3(x - 2)^2 - 5$$\n' +
          '4. In vertex form $y = a(x - h)^2 + k$, the turning point is $(h, k) = (2, -5)$.',
      },
      {
        id: 'q-quad-2',
        question:
          'A quadratic function is written in completed square form as $f(x) = -2(x + 3)^2 + 11$. Which statement accurately describes its graph?',
        options: [
          'Maximum turning point at $(-3, 11)$ with axis of symmetry $x = -3$',
          'Minimum turning point at $(-3, 11)$ with axis of symmetry $x = -3$',
          'Maximum turning point at $(3, 11)$ with axis of symmetry $x = 3$',
          'Minimum turning point at $(3, -11)$ with axis of symmetry $x = 3$',
        ],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Because $a = -2 < 0$, the parabola opens downward (maximum), and $x + 3 = 0 \\implies x = -3$ gives vertex $(-3, 11)$.',
          'Incorrect: Since the leading coefficient $a = -2$ is negative, the parabola opens downward and has a maximum, not a minimum.',
          'Incorrect: Writing $(x + 3)^2$ as $(x - (-3))^2$ shows $h = -3$, not $+3$.',
          'Incorrect: Both the concavity ($a < 0$) and the signs of $h = -3$ and $k = 11$ are inverted.',
        ],
        workings:
          '**Step-by-Step Analysis**:\n' +
          '1. Compare $f(x) = -2(x + 3)^2 + 11$ with standard vertex form $f(x) = a(x - h)^2 + k$.\n' +
          '2. Identify parameters: $a = -2$, $h = -3$, and $k = 11$.\n' +
          '3. Since $a = -2 < 0$, $-2(x + 3)^2 \\le 0$, so $f(x) \\le 11$ for all real $x$.\n' +
          '4. Thus the curve has a **maximum** turning point at $(-3, 11)$ and axis of symmetry $x = -3$.',
      },
      {
        id: 'q-quad-3',
        question:
          'If $2x^2 + 8x + 15$ is rewritten in the form $a(x + p)^2 + q$, what are the values of $p$ and $q$?',
        options: [
          '$p = 2, \\; q = 7$',
          '$p = 4, \\; q = -1$',
          '$p = 2, \\; q = 11$',
          '$p = -2, \\; q = 7$',
        ],
        correctIndex: 0,
        optionExplanations: [
          'Correct! $2(x^2 + 4x) + 15 = 2[(x + 2)^2 - 4] + 15 = 2(x + 2)^2 + 7$, so $p = 2$ and $q = 7$.',
          'Incorrect: This forgets to factor out $2$ from $8x$ before halving the linear coefficient.',
          'Incorrect: This subtracts $4$ instead of $2 \\times 4 = 8$ from $15$ when expanding the outer factor $a = 2$.',
          'Incorrect: Since all terms in $2x^2 + 8x + 15$ are positive, $p$ must be $+2$, not $-2$.',
        ],
        workings:
          '**Step-by-Step Derivation**:\n' +
          '1. Factor $2$ from the first two terms: $$2x^2 + 8x + 15 = 2(x^2 + 4x) + 15$$\n' +
          '2. Complete the square inside the bracket: $$2\\left[(x + 2)^2 - 2^2\\right] + 15 = 2(x + 2)^2 - 8 + 15$$\n' +
          '3. Combine constants: $$2(x + 2)^2 + 7 \\implies p = 2, \\; q = 7$$',
      },
    ];
  }

  // 2. Discriminant & Nature of Roots
  if (
    combined.includes('discriminant') ||
    combined.includes('nature of roots') ||
    combined.includes('b^2 - 4ac')
  ) {
    return [
      {
        id: 'q-disc-1',
        question:
          'Find the range of values of $k$ for which the quadratic equation $x^2 - 6x + k = 0$ has two distinct real roots.',
        options: ['$k < 9$', '$k > 9$', '$k \\le 9$', '$k < -9$'],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Two distinct real roots require $\\Delta = (-6)^2 - 4(1)(k) > 0 \\implies 36 - 4k > 0 \\implies k < 9$.',
          'Incorrect: Dividing $-4k > -36$ by $-4$ reverses the inequality sign from $>$ to $<$.',
          'Incorrect: $k \\le 9$ includes $\\Delta = 0$ (repeated roots), whereas the question requires two *distinct* real roots ($\\Delta > 0$).',
          'Incorrect: $(-6)^2 = +36$, not $-36$.',
        ],
        workings:
          '**Step-by-Step Discriminant Condition**:\n' +
          '1. Identify coefficients: $a = 1$, $b = -6$, $c = k$.\n' +
          '2. Apply $\\Delta = b^2 - 4ac > 0$: $$(-6)^2 - 4(1)(k) > 0$$\n' +
          '3. Solve for $k$: $$36 - 4k > 0 \\implies 4k < 36 \\implies k < 9$$',
      },
      {
        id: 'q-disc-2',
        question:
          'The line $y = 2x + c$ is a tangent to the parabola $y = x^2 - 4x + 5$. Find the value of the constant $c$.',
        options: ['$c = -4$', '$c = 4$', '$c = 5$', '$c = -9$'],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Equating gives $x^2 - 6x + (5 - c) = 0$; tangency requires $\\Delta = 36 - 4(5 - c) = 0 \\implies c = -4$.',
          'Incorrect: Sign error when solving $16 + 4c = 0 \\implies 4c = -16 \\implies c = -4$.',
          'Incorrect: This sets $5 - c = 0$ instead of setting the discriminant $\\Delta = 0$.',
          'Incorrect: This comes from adding $2x$ instead of subtracting $2x$ when rearranging $x^2 - 4x + 5 = 2x + c$.',
        ],
        workings:
          '**Step-by-Step Intersection & Tangency Method**:\n' +
          '1. Equate curve and line: $$x^2 - 4x + 5 = 2x + c \\implies x^2 - 6x + (5 - c) = 0$$\n' +
          '2. Apply tangency condition $\\Delta = 0$: $$(-6)^2 - 4(1)(5 - c) = 0$$\n' +
          '3. Solve for $c$: $$36 - 20 + 4c = 0 \\implies 16 + 4c = 0 \\implies c = -4$$',
      },
      {
        id: 'q-disc-3',
        question:
          'Which condition guarantees that the quadratic curve $y = ax^2 + bx + c$ lies strictly above the $x$-axis ($y > 0$ for all real $x$)?',
        options: [
          '$a > 0$ and $b^2 - 4ac < 0$',
          '$a > 0$ and $b^2 - 4ac > 0$',
          '$a < 0$ and $b^2 - 4ac < 0$',
          '$a > 0$ and $b^2 - 4ac = 0$',
        ],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Upward concavity ($a > 0$) combined with no real $x$-intercepts ($\\Delta < 0$) keeps the entire parabola strictly above the $x$-axis.',
          'Incorrect: If $b^2 - 4ac > 0$, the parabola crosses the $x$-axis twice and dips below $y = 0$.',
          'Incorrect: If $a < 0$ and $\\Delta < 0$, the parabola lies strictly *below* the $x$-axis.',
          'Incorrect: If $\\Delta = 0$, the vertex touches $y = 0$, violating $y > 0$ strictly.',
        ],
        workings:
          '**Step-by-Step Analysis**:\n' +
          '1. For $ax^2 + bx + c > 0$ for all $x \\in \\mathbb{R}$, the parabola must open upward ($a > 0$).\n' +
          '2. It must never touch or cross $y = 0$, meaning no real roots: $\\Delta = b^2 - 4ac < 0$.',
      },
    ];
  }

  // 3. 3D Surfaces, Saddle Points & Multivariable Extrema
  if (
    combined.includes('3d') ||
    combined.includes('saddle') ||
    combined.includes('paraboloid') ||
    combined.includes('surface')
  ) {
    return [
      {
        id: 'q-3d-1',
        question:
          'Consider the 3D surface $z = 3x^2 - 2y^2$. What is the nature of the critical point at $(0, 0, 0)$ and why?',
        options: [
          'Saddle point, because the surface curves upward along the $x$-axis ($z = 3x^2$) and downward along the $y$-axis ($z = -2y^2$)',
          'Local minimum, because the coefficient of $x^2$ is positive ($3 > 0$)',
          'Local maximum, because the product of second partial derivatives is negative',
          'Flat inflection plane, because both first partial derivatives vanish at $(0, 0)$',
        ],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Along $y = 0$, $z = 3x^2$ has a minimum at the origin; along $x = 0$, $z = -2y^2$ has a maximum, forming a 3D saddle point.',
          'Incorrect: A local minimum requires the surface to curve upward in *every* direction ($z_{xx} > 0$ and $D = z_{xx}z_{yy} - z_{xy}^2 > 0$).',
          'Incorrect: When the Hessian determinant $D = z_{xx}z_{yy} - (z_{xy})^2 < 0$, the critical point is a saddle point, not a local maximum.',
          'Incorrect: $\\partial z/\\partial x = 0$ and $\\partial z/\\partial y = 0$ only identify that $(0,0)$ is a stationary point, not that the surface is flat.',
        ],
        workings:
          '**Step-by-Step Multivariable Second Derivative Test**:\n' +
          '1. Compute first partial derivatives: $$\\frac{\\partial z}{\\partial x} = 6x = 0, \\quad \\frac{\\partial z}{\\partial y} = -4y = 0 \\implies (x, y) = (0, 0)$$\n' +
          '2. Compute second partial derivatives: $$z_{xx} = 6, \\quad z_{yy} = -4, \\quad z_{xy} = 0$$\n' +
          '3. Evaluate the Hessian discriminant: $$D = z_{xx}z_{yy} - (z_{xy})^2 = (6)(-4) - 0^2 = -24 < 0$$\n' +
          '4. Since $D < 0$, $(0, 0, 0)$ is a **3D saddle point**.',
      },
      {
        id: 'q-3d-2',
        question:
          'Which 2D cross-sectional trace is obtained when the hyperbolic paraboloid $z = x^2 - y^2$ is intersected by the vertical plane $x = 0$?',
        options: [
          'A downward-opening parabola $z = -y^2$ in the $yz$-plane',
          'An upward-opening parabola $z = y^2$ in the $yz$-plane',
          'A hyperbola $x^2 - y^2 = 1$ in the $xy$-plane',
          'A circle of radius $1$ centered at the origin',
        ],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Substituting $x = 0$ directly into $z = x^2 - y^2$ yields $z = -y^2$, which is a downward-opening parabola in the $yz$-plane.',
          'Incorrect: This drops the minus sign in front of $y^2$; the upward parabola $z = x^2$ occurs in the $y = 0$ ($xz$) plane.',
          'Incorrect: Hyperbolas appear in horizontal level curves ($z = c \\neq 0$), not in the vertical plane $x = 0$.',
          'Incorrect: $x^2 - y^2$ has opposite signs on $x^2$ and $y^2$, so none of its cross-sections are circles.',
        ],
        workings:
          '**Step-by-Step Cross-Section Trace**:\n' +
          '1. Fix $x = 0$ in the surface equation $z = x^2 - y^2$.\n' +
          '2. Substitute $x = 0$: $$z = (0)^2 - y^2 = -y^2$$\n' +
          '3. In the $yz$-plane, $z = -y^2$ is a parabola opening in the negative $z$-direction with maximum at $(0, 0, 0)$.',
      },
      {
        id: 'q-3d-3',
        question:
          'What are the coordinates and nature of the stationary point of the 3D surface $z = (x - 1)^2 + (y + 2)^2 - 4$?',
        options: [
          'Global minimum at $(1, -2, -4)$',
          'Saddle point at $(1, -2, -4)$',
          'Global minimum at $(-1, 2, -4)$',
          'Global maximum at $(1, -2, 4)$',
        ],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Since $(x - 1)^2 \\ge 0$ and $(y + 2)^2 \\ge 0$, their sum is minimized at $x = 1, y = -2$, giving $z_{\\min} = -4$.',
          'Incorrect: Both squared terms have positive coefficients ($+1$ and $+1$), creating an elliptic paraboloid bowl rather than a saddle.',
          'Incorrect: Setting $x - 1 = 0$ and $y + 2 = 0$ gives $(1, -2)$, not $(-1, 2)$.',
          'Incorrect: Sum of squares is non-negative, so $-4$ is the minimum $z$-value, not a maximum.',
        ],
        workings:
          '**Step-by-Step Analysis**:\n' +
          '1. For all $(x, y) \\in \\mathbb{R}^2$, $(x - 1)^2 \\ge 0$ and $(y + 2)^2 \\ge 0$.\n' +
          '2. Both squares simultaneously equal $0$ when $x - 1 = 0 \\implies x = 1$ and $y + 2 = 0 \\implies y = -2$.\n' +
          '3. At $(1, -2)$, $z = 0 + 0 - 4 = -4$, which is the **global minimum** on the surface.',
      },
    ];
  }

  // 4. Kinematics & Motion Graphs
  if (
    combined.includes('kinematics') ||
    combined.includes('velocity') ||
    combined.includes('displacement') ||
    combined.includes('motion graph')
  ) {
    return [
      {
        id: 'q-kin-1',
        question:
          'A particle starts from rest at $t = 0$ and moves in a straight line with velocity $v(t) = 4t\\text{ m/s}$. What is its total displacement between $t = 0\\text{ s}$ and $t = 5\\text{ s}$?',
        options: ['$50\\text{ m}$', '$20\\text{ m}$', '$100\\text{ m}$', '$4\\text{ m}$'],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Displacement is the area under the $v$–$t$ graph: $\\frac{1}{2} \\times 5\\text{ s} \\times 20\\text{ m/s} = 50\\text{ m}$.',
          'Incorrect: $20\\text{ m/s}$ is the instantaneous velocity $v(5) = 4(5)$ at $t = 5\\text{ s}$, not the area under the graph.',
          'Incorrect: $100\\text{ m}$ computes base $\\times$ height ($5 \\times 20$) without the triangle factor $\\frac{1}{2}$.',
          'Incorrect: $4\\text{ m/s}^2$ is the gradient (acceleration $a = dv/dt$), not the displacement.',
        ],
        workings:
          '**Step-by-Step Kinematics Integration / Area Method**:\n' +
          '1. At $t = 5\\text{ s}$, final velocity is $v(5) = 4(5) = 20\\text{ m/s}$.\n' +
          '2. Displacement $s$ equals the shaded triangular area under $v(t)$ from $t = 0$ to $t = 5$:\n' +
          '   $$s = \\int_0^5 4t\\,dt = \\left[2t^2\\right]_0^5 = 2(5)^2 = 50\\text{ m}$$',
      },
      {
        id: 'q-kin-2',
        question:
          'On a velocity-time ($v$–$t$) graph, a vehicle’s velocity decreases linearly from $18\\text{ m/s}$ to $6\\text{ m/s}$ over a $4\\text{ s}$ interval. What is the vehicle’s acceleration?',
        options: ['$-3\\text{ m/s}^2$', '$+3\\text{ m/s}^2$', '$48\\text{ m/s}^2$', '$-4.5\\text{ m/s}^2$'],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Acceleration is the gradient of the $v$–$t$ line: $a = \\frac{6 - 18}{4} = \\frac{-12}{4} = -3\\text{ m/s}^2$.',
          'Incorrect: Since velocity decreases from $18\\text{ m/s}$ to $6\\text{ m/s}$, the gradient is negative (deceleration).',
          'Incorrect: $48\\text{ m}$ is the trapezoidal area (displacement $\\frac{18 + 6}{2} \\times 4$), not the gradient.',
          'Incorrect: This divides initial velocity $18$ by $4$ instead of using $\\Delta v = 6 - 18 = -12\\text{ m/s}$.',
        ],
        workings:
          '**Step-by-Step Gradient Calculation**:\n' +
          '1. Use the gradient formula on the velocity-time graph:\n' +
          '   $$a = \\frac{v_f - v_i}{\\Delta t} = \\frac{6 - 18}{4 - 0}$$\n' +
          '2. Evaluate: $$a = \\frac{-12}{4} = -3\\text{ m/s}^2$$',
      },
      {
        id: 'q-kin-3',
        question:
          'The displacement of an object is given by $s(t) = 2.5t^2\\text{ m}$. How do you find its instantaneous velocity at $t = 3\\text{ s}$, and what is its value?',
        options: [
          'Take the gradient (derivative) $v(t) = \\frac{ds}{dt} = 5t$, giving $15\\text{ m/s}$',
          'Evaluate $s(3) / 3$, giving $7.5\\text{ m/s}$',
          'Integrate $s(t)$ from $0$ to $3$, giving $22.5\\text{ m/s}$',
          'Evaluate $2.5(3)^2$, giving $22.5\\text{ m/s}$',
        ],
        correctIndex: 0,
        optionExplanations: [
          'Correct! Instantaneous velocity is the gradient of the displacement-time curve: $v(t) = ds/dt = 5t \\implies v(3) = 15\\text{ m/s}$.',
          'Incorrect: $s(3)/3 = 7.5\\text{ m/s}$ is the *average* velocity over $[0, 3]\\text{ s}$, not the instantaneous velocity at $t = 3\\text{ s}$.',
          'Incorrect: Integrating displacement does not give velocity; velocity is the derivative of displacement.',
          'Incorrect: $2.5(3)^2 = 22.5\\text{ m}$ is the displacement $s(3)$ at $t = 3\\text{ s}$, not the velocity.',
        ],
        workings:
          '**Step-by-Step Differentiation**:\n' +
          '1. Instantaneous velocity is the first derivative of displacement with respect to time:\n' +
          '   $$v(t) = \\frac{ds}{dt} = \\frac{d}{dt}(2.5t^2) = 5t$$\n' +
          '2. Substitute $t = 3\\text{ s}$: $$v(3) = 5(3) = 15\\text{ m/s}$$',
      },
    ];
  }

  // 5. Humanities / General Active-Recall Generator (extracts bullet points from nodeSummary)
  const bullets = (nodeSummary || '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => (line.startsWith('-') || line.startsWith('*')) && line.length > 15)
    .map((line) => line.replace(/^[-*]\s*(?:\*\*[^*]+\*\*\s*:\s*)?/, '').trim())
    .filter((line) => line.length > 12);

  const primaryFact =
    bullets[0] ||
    `${cleanTitle} establishes the core framework and governing principles covered in this section.`;
  const secondaryFact =
    bullets[1] ||
    `Applying ${cleanTitle} requires linking specific evidence and examples back to the main principle.`;
  const tertiaryFact =
    bullets[2] ||
    `Avoid common misconceptions by distinguishing core definitions from secondary effects in ${cleanTitle}.`;

  return [
    {
      id: 'q-gen-1',
      question: `According to the study notes on **${cleanTitle}**, which statement best captures the primary concept and key principle?`,
      options: [
        primaryFact,
        `It argues that ${cleanTitle} operates independently of any formal rules, evidence, or structural conditions.`,
        `It states that ${cleanTitle} is an obsolete theory replaced entirely by unverified informal customs.`,
        `It restricts ${cleanTitle} exclusively to short-term outcomes while ignoring underlying causal mechanisms.`,
      ],
      correctIndex: 0,
      optionExplanations: [
        `Correct! This directly reflects the core principle documented in the **${cleanTitle}** node.`,
        `Incorrect: The notes emphasize structured principles and conditions governing ${cleanTitle}, never that it operates without rules.`,
        `Incorrect: ${cleanTitle} is a foundational syllabus concept, not an obsolete or informal custom.`,
        `Incorrect: The node explicitly examines underlying mechanisms and long-term implications rather than ignoring them.`,
      ],
      workings:
        `**Active Recall & Concept Breakdown (${cleanTitle})**:\n` +
        `- **Core Principle**: ${primaryFact}\n` +
        `- **Supporting Mechanism**: ${secondaryFact}\n` +
        `- **Memory Tip**: Anchor your revision on the key definition above before elaborating with specific examples.`,
    },
    {
      id: 'q-gen-2',
      question: `When applying **${cleanTitle}** in an exam explanation or structured evaluation, which supporting mechanism or evidence from the node is essential?`,
      options: [
        secondaryFact,
        'Relying solely on unsupported personal opinion without citing any mechanism or case study from the notes.',
        'Contradicting the primary definition in the conclusion to avoid taking an analytical stand.',
        'Omitting all causal links between the core principle and its real-world application.',
      ],
      correctIndex: 0,
      optionExplanations: [
        `Correct! This accurately states the supporting mechanism/application highlighted under **${cleanTitle}**.`,
        'Incorrect: High-scoring answers require concrete mechanisms and evidence from the study notes rather than unsubstantiated opinion.',
        'Incorrect: Coherent exam responses maintain logical consistency between the point, elaboration, and link.',
        'Incorrect: Explaining the causal link between principle and outcome is required for full marks.',
      ],
      workings:
        `**Step-by-Step Application Guide**:\n` +
        `1. **Identify the Principle**: Start with ${primaryFact}\n` +
        `2. **Elaborate with Mechanism / Evidence**: ${secondaryFact}\n` +
        `3. **Link Back**: Show how this evidence proves the thesis for **${cleanTitle}**.`,
    },
    {
      id: 'q-gen-3',
      question: `Which key takeaway or pitfall warning should you remember when revising **${cleanTitle}**?`,
      options: [
        tertiaryFact,
        'Memorize only the heading title without understanding the underlying trade-offs or conditions.',
        'Treat all distinct sub-concepts in this topic as interchangeable synonyms.',
        'Skip step-by-step verification when checking your final conclusion.',
      ],
      correctIndex: 0,
      optionExplanations: [
        `Correct! Mastering this takeaway from **${cleanTitle}** prevents common exam mistakes.`,
        'Incorrect: Understanding the conditions and trade-offs is essential for answering application and evaluation questions.',
        'Incorrect: Exam questions frequently test precise distinctions between sub-concepts.',
        'Incorrect: Careful verification of each step or argument is critical for accuracy.',
      ],
      workings:
        `**Exam Pitfall & Revision Summary**:\n` +
        `- **Key Takeaway**: ${tertiaryFact}\n` +
        `- **Why It Matters**: Examiners test whether students can distinguish precise mechanisms in **${cleanTitle}** from superficial summaries.`,
    },
  ];
}

export const NodeQuizTab: React.FC<NodeQuizTabProps> = ({
  nodeLabel,
  questions,
  selectedAnswers,
  isGenerating,
  onSelectAnswer,
  onResetAnswers,
  onGenerateQuestions,
  allowRegenerate = true,
}) => {
  if (isGenerating) {
    return (
      <div className="py-12 px-6 flex flex-col items-center justify-center text-center bg-slate-50/70 rounded-xl border border-slate-200/80">
        <div className="w-10 h-10 rounded-full border-2 border-blue-600 border-t-transparent animate-spin mb-3.5" />
        <h3 className="text-sm font-bold text-slate-800">
          Generating Concept Questions...
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md leading-relaxed">
          Crafting multiple-choice questions and step-by-step workings tailored to{' '}
          <span className="font-semibold text-slate-700">{nodeLabel}</span>.
        </p>
      </div>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <div className="py-10 px-6 flex flex-col items-center justify-center text-center bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
        <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-blue-600 mb-3">
          <HelpCircle className="w-5 h-5 stroke-[1.75]" />
        </div>
        <h3 className="text-sm font-bold text-slate-800">
          Test Your Understanding of This Node
        </h3>
        <p className="text-xs text-slate-500 mt-1.5 max-w-md leading-relaxed">
          Generate multiple-choice questions based on this node&apos;s concepts and worked examples.
          Each question provides instant mistake-driven feedback and step-by-step workings.
        </p>
        <button
          onClick={onGenerateQuestions}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-xs cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Generate Questions
        </button>
      </div>
    );
  }

  const totalQuestions = questions.length;
  const answeredCount = questions.filter((q) => selectedAnswers[q.id] !== undefined).length;
  const correctCount = questions.filter(
    (q) => selectedAnswers[q.id] !== undefined && selectedAnswers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="space-y-5">
      {/* Quiz Progress & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 rounded-xl border border-slate-200/80">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <BookOpenCheck className="w-4 h-4 text-blue-600" />
            Practice Quiz ({answeredCount}/{totalQuestions} Answered)
          </span>
          {answeredCount > 0 && (
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                correctCount === answeredCount
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              Score: {correctCount}/{answeredCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {answeredCount > 0 && (
            <button
              onClick={onResetAnswers}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Retry Quiz
            </button>
          )}
          {allowRegenerate && (
            <button
              type="button"
              onClick={onGenerateQuestions}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold text-blue-600 bg-blue-50 border border-blue-200 hover:bg-blue-100 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              Regenerate Questions
            </button>
          )}
        </div>
      </div>

      {/* Question Cards */}
      <div className="space-y-5">
        {questions.map((q, qIdx) => {
          const selectedIdx = selectedAnswers[q.id];
          const hasAnswered = selectedIdx !== undefined;
          const isUserCorrect = hasAnswered && selectedIdx === q.correctIndex;

          return (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden"
            >
              {/* Question Header & Prompt */}
              <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Question {qIdx + 1} of {totalQuestions}
                  </span>
                  {hasAnswered && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isUserCorrect
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300'
                      }`}
                    >
                      {isUserCorrect ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 text-rose-600" />
                          Incorrect — Review Mistake Below
                        </>
                      )}
                    </span>
                  )}
                </div>
                <div className="text-xs font-medium text-slate-800 leading-relaxed">
                  <MathRenderer content={q.question} />
                </div>
              </div>

              {/* 4 Multiple Choice Options */}
              <div className="p-4 space-y-2.5">
                {q.options.map((optText, optIdx) => {
                  const isThisCorrect = optIdx === q.correctIndex;
                  const isThisSelected = selectedIdx === optIdx;
                  const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);

                  // Determine styling based on answer state
                  let optionContainerClass =
                    'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/30 text-slate-800';
                  let badgeClass = 'bg-slate-100 text-slate-600 border-slate-200';
                  let statusPill: React.ReactNode = null;

                  if (hasAnswered) {
                    if (isThisCorrect) {
                      // Mark correct option green (when user got it right) or light green (when user got it wrong)
                      optionContainerClass = isUserCorrect
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-400/60'
                        : 'bg-emerald-50/90 border-emerald-400 text-emerald-950 ring-1 ring-emerald-300/60';
                      badgeClass = 'bg-emerald-600 text-white border-emerald-600';
                      statusPill = (
                        <span className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          {isUserCorrect ? 'Your Answer (Correct)' : 'Correct Answer'}
                        </span>
                      );
                    } else if (isThisSelected) {
                      // User selected this wrong option -> mark light red
                      optionContainerClass =
                        'bg-rose-50 border-rose-300 text-rose-950 ring-1 ring-rose-300/60';
                      badgeClass = 'bg-rose-600 text-white border-rose-600';
                      statusPill = (
                        <span className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300 shrink-0">
                          <XCircle className="w-3 h-3 text-rose-600" />
                          Your Choice (Incorrect)
                        </span>
                      );
                    } else {
                      optionContainerClass = 'border-slate-150 bg-slate-50/40 text-slate-400 opacity-75';
                      badgeClass = 'bg-slate-100 text-slate-400 border-slate-200';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => onSelectAnswer(q.id, optIdx)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center gap-3 cursor-pointer ${optionContainerClass}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center border shrink-0 ${badgeClass}`}
                      >
                        {letter}
                      </span>
                      <div className="text-xs font-medium leading-relaxed flex-1">
                        <MathRenderer content={optText} inline />
                      </div>
                      {statusPill}
                    </button>
                  );
                })}
              </div>

              {/* Explanation & Step-by-Step Workings Panel (shown after selecting an option) */}
              {hasAnswered && (
                <div className="px-4 pb-4 space-y-3">
                  {/* 1. If user chose a WRONG option: light red explanation of why their choice is wrong */}
                  {!isUserCorrect && (
                    <div className="p-3.5 rounded-xl bg-rose-50/90 border border-rose-200 text-rose-950 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-800 uppercase tracking-wider">
                        <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        Why Option {OPTION_LETTERS[selectedIdx]} is Incorrect
                      </div>
                      <div className="text-xs text-rose-900 leading-relaxed">
                        <MathRenderer
                          content={
                            q.optionExplanations[selectedIdx] ||
                            'This choice does not satisfy the governing principle for this node.'
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* 2. Always show the Light Green / Green explanation for the Correct Answer + Step-by-Step Workings */}
                  <div className="p-4 rounded-xl bg-emerald-50/90 border border-emerald-300 text-emerald-950 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {isUserCorrect
                        ? `Correct! Why Option ${OPTION_LETTERS[q.correctIndex]} is Right`
                        : `Correct Answer: Option ${OPTION_LETTERS[q.correctIndex]} — Explanation & Workings`}
                    </div>

                    <div className="text-xs text-emerald-900 leading-relaxed">
                      <MathRenderer
                        content={
                          q.optionExplanations[q.correctIndex] ||
                          'This option directly follows from the governing identity and concept.'
                        }
                      />
                    </div>

                    {q.workings && (
                      <div className="pt-2.5 mt-2 border-t border-emerald-200/80">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-1.5">
                          Step-by-Step Workings & Concept Breakdown
                        </div>
                        <div className="text-xs text-slate-800 bg-white/90 p-3 rounded-lg border border-emerald-200/70">
                          <MathRenderer content={q.workings} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default NodeQuizTab;
