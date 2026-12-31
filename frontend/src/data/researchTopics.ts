import type { MindmapNode } from '../components/MindmapCanvas';

export type TopicId = 'S1' | 'H2';
export type TopicDomain = 'STEM' | 'Humanities';
export type Modality = 'pdf' | 'mindmap';
export type CounterbalanceGroup = 'G1' | 'G2A' | 'G2B';
export type PersonaId = 'CONTROL' | 'ADHD';

export interface BlockScheduleItem {
  blockNumber: 1 | 2;
  topicId: TopicId;
  modality: Modality;
}

export interface ResearchPersonaProfile {
  id: PersonaId;
  shortName: string;
  fullLabel: string;
  tagline: string;
  cognitiveProfile: string;
  triggers: string[];
  behavioralRules: string[];
}

export interface ResearchMcqQuestion {
  id: string;
  topicId: TopicId;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation?: string;
}

export interface ResearchShortAnswerQuestion {
  id: string;
  topicId: TopicId;
  prompt: string;
  rubricHint: string;
  sampleKeyPoints: string[];
}

export interface PdfSection {
  heading: string;
  paragraphs: string[];
  keyFormulaOrQuote?: string;
  callout?: string;
}

export interface StaticPdfDocument {
  documentTitle: string;
  subtitle: string;
  sourceTag: string;
  sections: PdfSection[];
}

export interface ResearchMindmapNode extends MindmapNode {
  simplifiedSummary?: string;
  children: ResearchMindmapNode[];
}

export interface ResearchTopic {
  id: TopicId;
  title: string;
  subjectLabel: string;
  domain: TopicDomain;
  estimatedReadMinutes: number;
  pdfContent: StaticPdfDocument;
  mindMapGraph: ResearchMindmapNode;
  preTestQuestions: ResearchMcqQuestion[];
  postTestQuestions: {
    recallMcqs: ResearchMcqQuestion[];
    applicationQuestions: ResearchShortAnswerQuestion[];
  };
}

export const COUNTERBALANCE_MATRIX: Record<CounterbalanceGroup, BlockScheduleItem[]> = {
  G1: [
    { blockNumber: 1, topicId: 'H2', modality: 'pdf' },
    { blockNumber: 2, topicId: 'S1', modality: 'pdf' },
  ],
  G2A: [
    { blockNumber: 1, topicId: 'H2', modality: 'pdf' },
    { blockNumber: 2, topicId: 'S1', modality: 'mindmap' },
  ],
  G2B: [
    { blockNumber: 1, topicId: 'S1', modality: 'pdf' },
    { blockNumber: 2, topicId: 'H2', modality: 'mindmap' },
  ],
};

export const GROUP_LABELS: Record<CounterbalanceGroup, { title: string; subtitle: string }> = {
  G1: {
    title: 'Group 1 — Control (Static PDF)',
    subtitle: 'Block 1: Social Studies (Static PDF) → Block 2: Mathematics (Static PDF)',
  },
  G2A: {
    title: 'Group 2A — Crossover',
    subtitle: 'Block 1: Social Studies (Static PDF) → Block 2: Mathematics (Interactive Mind Map)',
  },
  G2B: {
    title: 'Group 2B — Crossover',
    subtitle: 'Block 1: Mathematics (Static PDF) → Block 2: Social Studies (Interactive Mind Map)',
  },
};

export const RESEARCH_PERSONAS: Record<PersonaId, ResearchPersonaProfile> = {
  CONTROL: {
    id: 'CONTROL',
    shortName: 'Standard Student (Control)',
    fullLabel: 'Control: Standard O-Level Student',
    tagline: 'Study naturally using your own normal reading and revision habits.',
    cognitiveProfile:
      'You are in the baseline control persona. Read and revise each passage naturally as yourself — no special roleplay constraints are required. Focus on understanding key definitions, formulas, and cause-effect links accurately.',
    triggers: [
      'No artificial roleplay triggers — simply notice what naturally feels clear or mentally demanding',
      'Pay attention to how quickly you can locate key facts and link concepts together',
      'Use whichever study tools are available in the active block at your own comfortable pace',
    ],
    behavioralRules: [
      'Study each passage normally at your own pace, aiming to answer both factual recall and application questions accurately.',
      'If your block uses the Mind Map, feel free to explore nodes, Focus Mode, Simplify, TTS, or Micro-Quizzes whenever helpful.',
      'After each block, rate Mental Demand, Temporal Demand, and Frustration honestly based on your actual experience.',
    ],
  },
  ADHD: {
    id: 'ADHD',
    shortName: 'Unified ADHD Learner',
    fullLabel: 'ADHD Persona: Executive-Function Constrained Learner',
    tagline: 'Experiences wall-of-text initiation friction, impulsive skimming, and working-memory overload.',
    cognitiveProfile:
      'You represent an O-Level learner with ADHD who faces three linked challenges during revision: dense prose triggers task paralysis when starting, attention tends to skim past qualifying details unless anchored interactively, and working memory saturates quickly when holding multi-step equations or causal chains together.',
    triggers: [
      'Dense, unbroken paragraphs longer than 4 lines without visual chunking or clear entry points',
      'Qualifying conditions, formulas, or exceptions buried mid-paragraph without interactive checks',
      'Holding 3+ linked concepts or causal steps in memory while scrolling across static pages',
    ],
    behavioralRules: [
      'When viewing dense static text, notice the friction of finding where to start and the effort of holding multiple linked details in mind without visual separation.',
      'When using the Mind Map, use Progressive Disclosure (one branch at a time), Focus Mode to reduce clutter, 1-Click Simplify for heavy text, and Micro-Quizzes/TTS to lock in details.',
      'After each block, rate Mental Demand, Temporal Demand, and Frustration strictly from this ADHD learner’s perspective.',
    ],
  },
};

export const SUS_ITEMS: Array<{ number: number; text: string; positive: boolean }> = [
  { number: 1, text: 'I think that I would like to use the PDF-to-Mindmap system frequently for revision.', positive: true },
  { number: 2, text: 'I found the PDF-to-Mindmap system unnecessarily complex.', positive: false },
  { number: 3, text: 'I thought the PDF-to-Mindmap system was easy to use.', positive: true },
  { number: 4, text: 'I think that I would need the support of a technical person to be able to use this system.', positive: false },
  { number: 5, text: 'I found the various functions in this system (progressive disclosure, focus mode, simplify, micro-quiz, TTS) were well integrated.', positive: true },
  { number: 6, text: 'I thought there was too much inconsistency in this system.', positive: false },
  { number: 7, text: 'I would imagine that most students would learn to use this system very quickly.', positive: true },
  { number: 8, text: 'I found the system very cumbersome to use.', positive: false },
  { number: 9, text: 'I felt very confident using the system.', positive: true },
  { number: 10, text: 'I needed to learn a lot of things before I could get going with this system.', positive: false },
];

export const RESEARCH_TOPICS: Record<TopicId, ResearchTopic> = {
  S1: {
    id: 'S1',
    title: 'Complex Numbers in Cartesian Form (Section 4.1)',
    subjectLabel: 'Mathematics (S1)',
    domain: 'STEM',
    estimatedReadMinutes: 5,
    pdfContent: {
      documentTitle: '4.1 Complex Numbers in Cartesian Form',
      subtitle: 'Real to Complex Extension, Operations, Conjugates, Equations & Conjugate Roots',
      sourceTag: 'Static Reference Handout • Topic S1 (STEM — Mathematics)',
      sections: [
        {
          heading: '1. Real to Complex Extension & Cartesian Form',
          paragraphs: [
            'Early in history, it was observed that there are equations which are not satisfied by any real numbers, for example x² + 1 = 0 and x² - 2x + 5 = 0. This led to the introduction of complex numbers. A complex number z has the Cartesian form z = x + iy, where x and y are real numbers and the letter "i" is the imaginary unit such that i² = -1 (for example, 2 + i, 3 - 4i, and -1 + 2i). Complex numbers may also be denoted as an ordered pair z = x + iy ⇔ z = (x, y). In some literature the imaginary unit is written in italic as i, while electrical engineers often use j because i is reserved for electric current.',
            'The component x is called the real (Re) part of z and y is the imaginary (Im) part of z, written as Re(z) = Re(x + iy) = x and Im(z) = Im(x + iy) = y. For example, Re(2 + i) = 2 and Im(2 + i) = 1; Re(3 - 4i) = 3 and Im(3 - 4i) = -4. Note that the real and imaginary parts of a complex number are independent: for two complex numbers to be equal, they must have the same real and imaginary parts, i.e., x₁ + iy₁ = x₂ + iy₂ ⇔ x₁ = x₂ and y₁ = y₂. Thus x + iy = 0 ⇔ x = 0 and y = 0; x + iy = 3 ⇔ x = 3 and y = 0; and x + iy = 2i ⇔ x = 0 and y = 2. If the real part x is zero, the number is a purely imaginary number; if the imaginary part y is zero, the number is a real number. Introducing i extends the real number system to complex numbers with ordinary algebraic arithmetic operations remaining applicable.',
          ],
          keyFormulaOrQuote: 'z = x + iy,  where i² = -1   |   Re(z) = x,  Im(z) = y   |   x₁ + iy₁ = x₂ + iy₂ ⇔ x₁ = x₂ and y₁ = y₂',
        },
        {
          heading: '2. Addition, Subtraction & Multiplication in Cartesian Form',
          paragraphs: [
            'Addition and subtraction of complex numbers in Cartesian form are defined by (x₁ + iy₁) + (x₂ + iy₂) = (x₁ + x₂) + i(y₁ + y₂) and (x₁ + iy₁) - (x₂ + iy₂) = (x₁ - x₂) + i(y₁ - y₂). The real and imaginary parts are operated in two separate groups, and the operations are otherwise the same as in real-number algebra. For example, (1 + 2i) + (3 + i) = (1 + 3) + i(2 + 1) = 4 + 3i, and (1 + 2i) - (3 + 2i) = (1 - 3) + i(2 - 2) = -2.',
            'Multiplication of complex numbers in Cartesian form is defined by (x₁ + iy₁)(x₂ + iy₂) = x₁x₂ + i(y₁x₂ + x₁y₂) + i²y₁y₂ = (x₁x₂ - y₁y₂) + i(y₁x₂ + x₁y₂). The usual distributive law of multiplication applies, extended by equating i² to -1 wherever it occurs. For example: (1 + 2i)(3 + i) = (1)(3) + i[(2)(3) + (1)(1)] + i²(2)(1) = 3 + 7i - 2 = 1 + 7i; (2)(3 + i) = 6 + 2i; and (2i)(3 + i) = i(2)(3) + i²(2)(1) = 6i - 2 = -2 + 6i.',
          ],
          keyFormulaOrQuote: '(x₁ + iy₁)(x₂ + iy₂) = (x₁x₂ - y₁y₂) + i(y₁x₂ + x₁y₂)',
        },
        {
          heading: '3. Complex Conjugates & Division',
          paragraphs: [
            'The conjugate of a complex number z = x + iy, denoted by z*, is defined as z* = x - iy — that is, the imaginary part of a complex number and its conjugate have opposite signs. Key properties of conjugates include: z + z* = 2 Re(z) = 2x ∈ ℝ; z - z* = i[2 Im(z)] = 2iy; zz* = Re(z)² + Im(z)² = x² + y² ∈ ℝ; (z*)* = z; (z₁ ± z₂)* = z₁* ± z₂*; (z₁z₂)* = z₁*z₂*; and (z₁/z₂)* = z₁*/z₂*. For example, (3 + 2i) + (3 + 2i)* = 2(3) = 6, (3 + 2i) - (3 + 2i)* = 2(2i) = 4i, and (3 + 2i)(3 + 2i)* = 3² + 6i - 6i - 2²i² = 3² + 2² = 13.',
            'Direct division by a complex number, which comprises two separate parts, is usually not possible (unless the numerator is a multiple of the denominator or vice versa). It is resolved by making the denominator real — usually by multiplying both the numerator and the denominator by the conjugate of the denominator: (x₁ + iy₁)/(x₂ + iy₂) = [(x₁ + iy₁)(x₂ - iy₂)] / [(x₂ + iy₂)(x₂ - iy₂)] = [(x₁x₂ + y₁y₂) + i(y₁x₂ - x₁y₂)] / (x₂² + y₂²). For example, (3 + i)/(1 + 2i) = [(3 + i)(1 - 2i)] / [(1 + 2i)(1 - 2i)] = [(3 + 2) + (1 - 6)i] / (1² + 2²) = (5 - 5i)/5 = 1 - i; and (2 - i)/(3 + 6i) = [(-2i - 1)i] / [3(1 + 2i)] = -(1 + 2i)i / [3(1 + 2i)] = -(1/3)i.',
          ],
          keyFormulaOrQuote: 'z* = x - iy   |   zz* = x² + y² ∈ ℝ   |   (x₁ + iy₁)/(x₂ + iy₂) = [(x₁ + iy₁)(x₂ - iy₂)] / (x₂² + y₂²)',
          callout:
            'NB: A critical error is mistaking z* as 1/z. Also note that the sum of any two real numbers squared can be factorised as a conjugate pair: x² + y² = (x + iy)(x - iy), e.g., 2² + 3² = (2 + 3i)(2 - 3i).',
        },
        {
          heading: '4. Complex Number Equations & Simultaneous Equations',
          paragraphs: [
            'A complex number equation is usually equivalent to two separate real equations — the real and imaginary parts are separately equal. Solving a complex number equation therefore usually involves equating the real and imaginary parts of both sides. For example, to find real numbers x and y such that √(3 + 4i) = x + iy, squaring both sides gives 3 + 4i = (x + iy)² = (x² - y²) + 2xyi. Equating real parts gives 3 = x² - y² (1), and equating imaginary parts gives 4 = 2xy ⇒ y = 2/x (2). Substituting (2) into (1) gives 3 = x² - (2/x)², so x⁴ - 3x² - 4 = 0 ⇒ (x² + 1)(x² - 4) = 0. Since x is real, x² = -1 is rejected (NA), leaving x² = 4 ⇒ x = ±2 and y = 2/x = ±1. Hence √(3 + 4i) = 2 + i or -2 - i.',
            'Solving simultaneous equations involving complex numbers is no different from solving ordinary real-number simultaneous equations; only the arithmetic operations are extended for the imaginary unit i wherever it occurs. For example, to solve (1 + i)z + (2 - i)w = 3 + 4i (1) and iz + (3 + i)w = -1 + 5i (2), eliminating z via (1)×i - (2)×(1 + i) gives [i(2 - i) - (1 + i)(3 + i)]w = i(3 + 4i) - (1 + i)(-1 + 5i), which simplifies to (-1 - 2i)w = 2 - i, so w = (2 - i)/(-1 - 2i) × (-1 + 2i)/(-1 + 2i) = 5i / 5 = i. Substituting w = i into (2) gives iz + (3 + i)(i) = -1 + 5i ⇒ iz - 1 + 3i = -1 + 5i ⇒ iz = 2i ⇒ z = 2.',
          ],
        },
        {
          heading: '5. Conjugate Roots of Polynomial Equations with Real Coefficients',
          paragraphs: [
            'A polynomial with real coefficients (a real polynomial) can be expressed as a product of real linear factors and/or irreducible real quadratic factors. A real linear factor gives a real root, while an irreducible real quadratic factor ax² + bx + c with discriminant Δ = b² - 4ac < 0 gives a pair of complex conjugate roots: -b/(2a) + i√(4ac - b²)/(2a) and -b/(2a) - i√(4ac - b²)/(2a). It follows that for any polynomial equation P(z) = 0 with real coefficients, any non-real roots must occur in conjugate pairs. For example, z³ - 4z² + 6z - 4 = 0 has roots z = 2 and z = 1 ± i; and 4z³ - 6z² + 12z - 5 = 0 has roots z = 1/2 and z = 1/2 ± (3/2)i.',
            'If a polynomial equation P(z) = 0 has real coefficients and a root x + iy, then its conjugate x - iy is also a root, so a real quadratic factor of the equation is [z - (x + iy)][z - (x - iy)] = z² - 2xz + (x² + y²) = z² - (sum of roots)z + (product of roots). For example, given that z³ - 4z² + 6z - 4 = 0 has root 1 - i: since the equation has real coefficients, the conjugate 1 + i is also a root, yielding the quadratic factor [z - (1 - i)][z - (1 + i)] = z² - 2z + 2. By inspection or long division, z³ - 4z² + 6z - 4 = (z - 2)(z² - 2z + 2), giving all roots z = 2, 1 - i, and 1 + i. While a graphing calculator (GC) in complex mode can find complex roots, exam questions stipulating no GC require full algebraic workings.',
          ],
          keyFormulaOrQuote: '[z - (x + iy)][z - (x - iy)] = z² - 2xz + (x² + y²) = z² - (sum of roots)z + (product of roots)',
        },
      ],
    },
    mindMapGraph: {
      id: 'root',
      label: 'Complex Numbers (Cartesian Form)',
      summary:
        'Complex numbers extend the real number system to solve equations like $x^2 + 1 = 0$. Written in **Cartesian form** $z = x + iy$ (with $i^2 = -1$), they support standard algebra, **conjugates** ($z^* = x - iy$), equation solving by equating parts, and **conjugate root pairs** for real polynomials.',
      simplifiedSummary:
        '- **Cartesian form**: $z = x + iy$, where $i^2 = -1$.\n- **Parts**: $\\text{Re}(z) = x$, $\\text{Im}(z) = y$.\n- **Conjugate**: $z^* = x - iy$ (makes denominators real in division).\n- **Real polynomials**: non-real roots always come in conjugate pairs $x \\pm iy$.',
      questions: [
        {
          id: 's1-mq-root',
          question: 'When are two complex numbers x₁ + iy₁ and x₂ + iy₂ equal?',
          options: [
            'When x₁ + y₁ = x₂ + y₂',
            'When x₁ = x₂ and y₁ = y₂',
            'When x₁² + y₁² = x₂² + y₂²',
            'When x₁ = y₂ and y₁ = x₂',
          ],
          correctIndex: 1,
          workings: 'Real and imaginary parts are independent, so both must match separately.',
          optionExplanations: [
            'Equal sums do not mean equal complex numbers (e.g., 1 + 3i ≠ 2 + 2i).',
            'Correct! Real parts must match (x₁ = x₂) and imaginary parts must match (y₁ = y₂).',
            'Equal magnitudes do not guarantee equality (e.g., 3 + 4i ≠ 4 + 3i).',
            'Real and imaginary components cannot be swapped.',
          ],
        },
      ],
      children: [
        {
          id: 's1-cartesian',
          label: '1. Real to Complex & Parts',
          summary:
            '- **Cartesian form**: $z = x + iy$ where $x, y \\in \\mathbb{R}$ and $i^2 = -1$ (also written as ordered pair $(x, y)$).\n- **Real & Imaginary parts**: $\\text{Re}(z) = x$, $\\text{Im}(z) = y$ (e.g., $\\text{Re}(3 - 4i) = 3$, $\\text{Im}(3 - 4i) = -4$).\n- **Special cases**: $x = 0 \\Rightarrow$ purely imaginary; $y = 0 \\Rightarrow$ real number.\n- **Equality**: $x_1 + iy_1 = x_2 + iy_2 \\iff x_1 = x_2$ and $y_1 = y_2$.',
          simplifiedSummary:
            '- $z = x + iy$, $i^2 = -1$.\n- $\\text{Re}(z) = x$, $\\text{Im}(z) = y$ (no $i$ in $\\text{Im}(z)$!).\n- Equal complex numbers $\\iff$ same Re and same Im.',
          children: [],
        },
        {
          id: 's1-operations',
          label: '2. +, −, × Operations',
          summary:
            '- **Add / Subtract**: operate real and imaginary parts separately:\n  $(x_1 + iy_1) \\pm (x_2 + iy_2) = (x_1 \\pm x_2) + i(y_1 \\pm y_2)$.\n- **Multiply**: expand using distributive law and replace $i^2 = -1$:\n  $(x_1 + iy_1)(x_2 + iy_2) = (x_1x_2 - y_1y_2) + i(y_1x_2 + x_1y_2)$.\n- **Example**: $(1 + 2i)(3 + i) = 3 + 7i + 2i^2 = 1 + 7i$.',
          simplifiedSummary:
            '- **Add/Sub**: group Re with Re, Im with Im.\n- **Multiply**: expand normally, then substitute $i^2 = -1$.\n- **Example**: $(1 + 2i)(3 + i) = 1 + 7i$.',
          children: [],
        },
        {
          id: 's1-conjugates-div',
          label: '3. Conjugates & Division',
          summary:
            '- **Conjugate**: $z = x + iy \\iff z^* = x - iy$ (flip sign of imaginary part only; **never** confuse $z^*$ with $1/z$).\n- **Key properties**:\n  - $z + z^* = 2x \\in \\mathbb{R}$, $\\; z - z^* = 2iy$\n  - $zz^* = x^2 + y^2 \\in \\mathbb{R}$ (also factorises sums of squares!)\n  - $(z_1 \\pm z_2)^* = z_1^* \\pm z_2^*$, $\\; (z_1z_2)^* = z_1^*z_2^*$, $\\; (z_1/z_2)^* = z_1^*/z_2^*$\n- **Division**: multiply top & bottom by denominator’s conjugate to make denominator real:\n  $\\frac{3 + i}{1 + 2i} = \\frac{(3 + i)(1 - 2i)}{1^2 + 2^2} = \\frac{5 - 5i}{5} = 1 - i$.',
          simplifiedSummary:
            '- **Conjugate**: $z^* = x - iy$ (NOT $1/z$).\n- $zz^* = x^2 + y^2$ (always real!).\n- **To divide**: multiply numerator & denominator by denominator’s conjugate.',
          questions: [
            {
              id: 's1-mq-div',
              question: 'Why do we multiply both numerator and denominator by the conjugate of the denominator when dividing complex numbers?',
              options: [
                'To turn the numerator into zero',
                'Because multiplying a complex number by its conjugate produces a real denominator (x² + y²)',
                'Because z* is always equal to 1/z',
                'To eliminate the real part of the denominator',
              ],
              correctIndex: 1,
              workings: '(x₂ + iy₂)(x₂ - iy₂) = x₂² + y₂², which is real, letting us separate Re and Im parts cleanly.',
              optionExplanations: [
                'We do not want the numerator to become zero.',
                'Correct! zz* = x² + y² ∈ ℝ, making the denominator a single real number.',
                'Common pitfall! z* = x - iy is NOT equal to 1/z.',
                'It eliminates the imaginary part of the denominator, not the real part.',
              ],
            },
          ],
          children: [],
        },
        {
          id: 's1-equations',
          label: '4. Complex & Simultaneous Equations',
          summary:
            '- **Equating Re & Im parts**: 1 complex equation = 2 real equations.\n  - *Example*: $\\sqrt{3 + 4i} = x + iy \\Rightarrow 3 + 4i = (x^2 - y^2) + 2xyi$\n  - Re: $x^2 - y^2 = 3$; Im: $2xy = 4 \\Rightarrow y = 2/x$\n  - Solving $x^4 - 3x^2 - 4 = 0$ gives $x = \\pm 2, y = \\pm 1$ (reject $x^2 = -1$ since $x \\in \\mathbb{R}$) $\\Rightarrow 2 + i$ or $-2 - i$.\n- **Simultaneous equations**: eliminate one complex variable just like real algebra, using $i^2 = -1$ and conjugate division.',
          simplifiedSummary:
            '- Split any complex equation into **Re = Re** and **Im = Im**.\n- Reject non-real solutions when solving for real $x, y$.\n- Simultaneous complex equations use standard elimination + $i^2 = -1$.',
          children: [],
        },
        {
          id: 's1-conj-roots',
          label: '5. Conjugate Roots of Real Polynomials',
          summary:
            '- **Conjugate Roots Theorem**: If $P(z) = 0$ has **real coefficients** and root $x + iy$, then its conjugate $x - iy$ is **also a root**.\n- **Quadratic factor**: $[z - (x + iy)][z - (x - iy)] = z^2 - 2xz + (x^2 + y^2) = z^2 - (\\text{sum})z + (\\text{product})$.\n- **Example**: $z^3 - 4z^2 + 6z - 4 = 0$ has root $1 - i \\Rightarrow 1 + i$ is also a root $\\Rightarrow$ factor $z^2 - 2z + 2 \\Rightarrow (z - 2)(z^2 - 2z + 2) = 0 \\Rightarrow z = 2, 1 \\pm i$.',
          simplifiedSummary:
            '- **Real coefficients** $\\Rightarrow$ non-real roots come in conjugate pairs ($x \\pm iy$).\n- **Quadratic factor**: $z^2 - 2xz + (x^2 + y^2)$.\n- Factor out the quadratic (inspection/long division) to find remaining roots.',
          questions: [
            {
              id: 's1-mq-roots',
              question: 'A real polynomial has roots 1 - i and 1 + i. What is the real quadratic factor formed by this conjugate pair?',
              options: [
                'z² + 2z + 2',
                'z² - 2z + 2',
                'z² - 2z - 2',
                'z² + 2',
              ],
              correctIndex: 1,
              workings: 'Sum of roots = (1 - i) + (1 + i) = 2; Product = 1² + 1² = 2; so z² - 2z + 2.',
              optionExplanations: [
                'Check the sign: the middle term is -(sum of roots)z = -2z.',
                'Correct! z² - 2(1)z + (1² + 1²) = z² - 2z + 2.',
                'Product of conjugates is x² + y² = 1 + 1 = +2, not -2.',
                'Missing the -2xz term from x = 1.',
              ],
            },
          ],
          children: [],
        },
      ],
    },
    preTestQuestions: [
      {
        id: 's1-pre-1',
        topicId: 'S1',
        prompt: 'In the complex number system, what is the defining value of i²?',
        options: ['1', '-1', '0', 'i'],
        correctIndex: 1,
      },
      {
        id: 's1-pre-2',
        topicId: 'S1',
        prompt: 'If z = 3 - 4i, what is its complex conjugate z*?',
        options: ['-3 - 4i', '-3 + 4i', '3 + 4i', '4 - 3i'],
        correctIndex: 2,
      },
    ],
    postTestQuestions: {
      recallMcqs: [
        {
          id: 's1-post-r1',
          topicId: 'S1',
          prompt: 'What is the result of multiplying (1 + 2i)(3 + i) in Cartesian form?',
          options: ['3 + 7i', '5 + 7i', '1 + 7i', '1 + 5i'],
          correctIndex: 2,
          explanation: '(1)(3) + i(6 + 1) + 2i² = 3 + 7i - 2 = 1 + 7i.',
        },
        {
          id: 's1-post-r2',
          topicId: 'S1',
          prompt: 'For any complex number z = x + iy, what does the product zz* always equal?',
          options: ['2x', '2iy', 'x² - y²', 'x² + y²'],
          correctIndex: 3,
          explanation: '(x + iy)(x - iy) = x² - i²y² = x² + y² ∈ ℝ.',
        },
        {
          id: 's1-post-r3',
          topicId: 'S1',
          prompt: 'A polynomial equation P(z) = 0 with real coefficients has a root z = 1 - i. Which of the following must also be a root?',
          options: ['-1 - i', '1 + i', '-1 + i', '1 / (1 - i)'],
          correctIndex: 1,
        },
      ],
      applicationQuestions: [
        {
          id: 's1-post-a1',
          topicId: 'S1',
          prompt:
            'Explain how to express (3 + i) / (1 + 2i) in Cartesian form x + iy, and explain why multiplying numerator and denominator by the conjugate of the denominator resolves direct division.',
          rubricHint: '2 marks: explain that (x₂ + iy₂)(x₂ - iy₂) = x₂² + y₂² makes the denominator real, and compute (3 + i)(1 - 2i) / (1² + 2²) = (5 - 5i)/5 = 1 - i.',
          sampleKeyPoints: [
            'Multiplying denominator (1 + 2i) by its conjugate (1 - 2i) yields a real number 1² + 2² = 5, allowing real and imaginary parts to be separated.',
            'Numerator (3 + i)(1 - 2i) = 3 - 6i + i - 2i² = 5 - 5i; dividing by 5 gives 1 - i.',
          ],
        },
        {
          id: 's1-post-a2',
          topicId: 'S1',
          prompt:
            'Given that 1 - i is a root of the real polynomial equation z³ - 4z² + 6z - 4 = 0, explain how to use the Conjugate Roots Theorem to construct a real quadratic factor and find all roots of the equation.',
          rubricHint: '2 marks: state conjugate 1 + i is also a root (real coefficients), derive quadratic factor z² - 2z + 2, and factor to get z = 2, 1 ± i.',
          sampleKeyPoints: [
            'Because the polynomial has real coefficients, the conjugate 1 + i must also be a root.',
            'Form quadratic factor [z - (1 - i)][z - (1 + i)] = z² - 2z + 2; dividing z³ - 4z² + 6z - 4 by z² - 2z + 2 gives (z - 2), so roots are z = 2, 1 - i, and 1 + i.',
          ],
        },
      ],
    },
  },

  H2: {
    id: 'H2',
    title: 'Attributes of Citizenship & Roles of Government (Chapters 1 & 2)',
    subjectLabel: 'O-Level Social Studies (H2)',
    domain: 'Humanities',
    estimatedReadMinutes: 5,
    pdfContent: {
      documentTitle: 'SHSS Social Studies Consolidated Revision — Chapters 1 & 2',
      subtitle: 'Attributes That Shape Citizenship & The Roles of Government in Singapore',
      sourceTag: 'Static Reference Handout • Topic H2 (Humanities — Social Studies)',
      sections: [
        {
          heading: 'Chapter 1: 1.1 Citizenship Is Shaped by Legal Status',
          paragraphs: [
            'When an individual has legal status, it means that he or she is recognised as an official citizen of the country. There are four main ways to become a citizen: (1) By descent — a child requires at least one parent to be a citizen of that country; (2) By birth — a small number of countries grant citizenship to those who were born in the country; (3) By marriage — in many countries, citizenship can be obtained by marrying a citizen of that country; and (4) By naturalisation — many countries grant citizenship to immigrants who have resided there for a given number of years and registered themselves as citizens, sometimes requiring aspiring citizens to pass a test and/or give up their original citizenship.',
            'Upon gaining legal status, citizens can be assured that their well-being is protected by the state. As a citizen, the government respects all the rights of citizens and nobody is discriminated against because of their religion, ethnicity, social status, or place of birth.',
          ],
        },
        {
          heading: 'Chapter 1: 1.2 Sense of Identity & 1.3 Shared Values',
          paragraphs: [
            'A sense of national identity comes from a shared belief that we belong to the same country, supported by shared aspects of a common way of life. For example, Hawker Centres are important common spaces in Singapore representing multicultural heritage; in 2020, Singapore’s hawker culture was recognised on UNESCO’s Representative List of Intangible Cultural Heritage of Humanity, becoming a great source of pride as a melting pot of cultures and local food where people bond over a shared pastime. Common practices such as pledge-taking, singing the National Anthem, and National Day celebrations likewise build shared experiences. A sense of national identity results in connectedness to fellow citizens — expressed through belonging, emotional attachment, and pride towards the country.',
            'Shared values refer to values seen as important to a group of people, formed when citizens consciously adopt certain ways of thinking and acting in society. Three key Shared Values in Singapore are: (1) Nation before community and society above self — national interests should supersede community and self-interests; (2) Family as the basic unit of society — upholding the family as the most important building block of society; and (3) Racial and religious harmony — looking past differences and beliefs so a harmonious society is preserved for the nation’s progress. Shared values influence citizens’ thinking, attitudes, behaviours, collective decision-making, and judgement, uniting Singaporeans together.',
          ],
        },
        {
          heading: 'Chapter 1: 1.4 Citizenship Shaped by Civic Participation',
          paragraphs: [
            'Civic participation — participating in public affairs or matters of general concern in society — also shapes citizenship. Citizens can contribute towards the good of society either as individuals or in organised community groups. As individuals, citizens volunteer their time, effort, and money towards meaningful social causes. For example, Mr Benny Se Teo, a former addict, founded the restaurant chain Eighteen Chefs, which employs ex-offenders and youths at risk to give people who previously broke the law hope to turn over a new leaf.',
            'Citizens with common interests also organise into community groups, which are either formal or informal. Formal groups — such as non-governmental organisations (NGOs) and voluntary welfare organisations (VWOs) — have clear objectives, are formally registered with the government, and devote sustained efforts to a specific cause so that benefits to society are sustainable. Informal groups are temporarily formed, may not be registered, and address a specific short-term objective when a sudden issue or gap arises, complementing government support structures. When citizens feel affiliation towards the country, contribution and participation build greater ownership and commitment for the good of society.',
          ],
        },
        {
          heading: 'Chapter 2: 2.1 Maintaining Law and Order',
          paragraphs: [
            'The government has three core roles: maintaining law and order, ensuring the economic and social well-being of citizens, and promoting and protecting national interests. To maintain law and order, the Singapore government (A) preserves safety and security by protecting citizens’ lives and properties from harmful acts: the Singapore Police Force (SPF) protects residents from crime and criminal harm, while the Internal Security Department (ISD) collects accurate intelligence, makes impartial assessments, and counters security threats to Singapore’s internal stability and sovereignty. Together, these agencies assure citizens that internal order is in safe hands.',
            'The government also (B) ensures justice. For example, to protect Singaporeans against family violence, the Family Justice Court defines family violence and grants a Personal Protection Order (PPO) if satisfied that family violence has been committed — enabling the court to prevent or restrict the offender from entering the applicant’s house or part of it. Ensuring justice establishes social stability and gives Singaporeans confidence that the courts judge fairly and punish those guilty of crimes.',
          ],
        },
        {
          heading: 'Chapter 2: 2.2 Ensuring Economic and Social Well-Being of Citizens',
          paragraphs: [
            'Economic and social well-being means an individual not only has basic needs for food, water, and shelter met, but also has the opportunity to pursue personal goals and enjoy a satisfactory quality of life. The Singapore government devotes significant resources to subsidise or provide essential goods and services across five key areas:',
            '• Education: Public education from primary to tertiary levels is heavily subsidised, and the MOE Financial Assistance Scheme (MOE FAS) provides subsidies to low-income Singaporean students for essential school-related expenses so no student is deprived of education due to financial constraints. • Healthcare: Schemes like MediSave, MediShield Life, and subsidies at polyclinics and public hospitals ensure affordable healthcare. • Housing: The Housing and Development Board (HDB) provides subsidised public housing along with grants such as the Additional CPF Housing Grant and Special CPF Housing Grant. • Public Transport: Buses and MRT services are subsidised, with concessions for students, seniors, and persons with disabilities. • Utilities: Water, electricity, and gas are indirectly subsidised through programmes like Utilities-Save (U-Save) rebates for lower-income households. Together, these initiatives safeguard citizens’ quality of life and standard of living.',
          ],
        },
        {
          heading: 'Chapter 2: 2.3 Promoting and Protecting National Interests',
          paragraphs: [
            'A country’s national interests refer to what is necessary to ensure its security and well-being, shaping the objectives of its foreign policy. Singapore protects its national interests across three pillars: (A) Gross Domestic Product (GDP) — promoting economic growth through international trade partnerships, such as trading opportunities with China and transfer of technology and skills with Germany; (B) Food & Water Sufficiency — ensuring the population has sufficient food and water for survival, e.g., NEWater provides a sustainable and resilient water supply for the nation when Singapore’s water agreement with Malaysia expires; and (C) Military Defence and Sovereignty — keeping Singapore safe from external attacks through deterrence, which discourages potential aggressors by making attacks costly.',
            'Because Singapore is a small country, external security is vital. Under the Ministry of Defence (MINDEF), the Singapore Armed Forces (Army), Republic of Singapore Navy (RSN), and Republic of Singapore Air Force (RSAF) defend Singapore on land, sea, and air. Singapore also mandates National Service (NS) for all 18-year-old male Singaporeans and Permanent Residents so the nation is ready to defend itself and deter aggressors. Alongside defence, diplomatic ties through ASEAN maintain regional stability, supporting a safe environment, job opportunities, and continued economic prosperity.',
          ],
          callout:
            'Summary Link: Citizenship (Chapter 1) and Government Roles (Chapter 2) work hand in hand — the state provides security, justice, and socio-economic support, while active citizens strengthen identity, shared values, and community ownership.',
        },
      ],
    },
    mindMapGraph: {
      id: 'root',
      label: 'Citizenship & Roles of Government',
      summary:
        'O-Level Social Studies Chapters 1 & 2 examine **what shapes citizenship** (legal status, identity, shared values, civic participation) and **what roles the government plays** (law & order, economic & social well-being, national interests & deterrence).',
      simplifiedSummary:
        '- **Chapter 1 (Citizenship)**: Legal status, Sense of identity, Shared values, Civic participation.\n- **Chapter 2 (Government)**: Maintain law & order, Ensure well-being, Protect national interests.',
      children: [
        {
          id: 'h2-ch1',
          label: 'Ch 1: Attributes of Citizenship',
          summary:
            'Four attributes shape citizenship in a country: **Legal Status**, **Sense of Identity**, **Shared Values**, and **Civic Participation**.',
          simplifiedSummary:
            '- **4 Attributes**: Legal Status, Identity, Shared Values, Civic Participation.',
          children: [
            {
              id: 'h2-ch1-legal',
              label: '1.1 Legal Status',
              summary:
                'Official recognition as a citizen protects rights without discrimination (religion, ethnicity, social status, birthplace).\n**4 ways to become a citizen**:\n- **Descent**: at least one parent is a citizen.\n- **Birth**: born in the country (small number of countries).\n- **Marriage**: marrying a citizen.\n- **Naturalisation**: immigrants reside for set years & register (may require test / renouncing prior citizenship).',
              simplifiedSummary:
                '- **4 Paths**: Descent, Birth, Marriage, Naturalisation.\n- Guarantees state protection and non-discrimination.',
              children: [],
            },
            {
              id: 'h2-ch1-identity',
              label: '1.2 Sense of Identity',
              summary:
                'Shared belief of belonging to the same country through a common way of life:\n- **Common Space**: Hawker Centres — Singapore’s hawker culture joined **UNESCO’s Intangible Cultural Heritage list (2020)**, fostering pride and multicultural bonding.\n- **Common Practices**: Pledge-taking, National Anthem, National Day.\n- Builds belonging, emotional attachment, and national pride.',
              simplifiedSummary:
                '- **Common spaces**: Hawker Centres (UNESCO 2020).\n- **Common practices**: Pledge, National Anthem, National Day.\n- Creates belonging, bonding, and pride.',
              children: [],
            },
            {
              id: 'h2-ch1-values',
              label: '1.3 Shared Values',
              summary:
                'Common beliefs consciously adopted by citizens that guide thinking, attitudes, and collective decisions:\n1. **Nation before community and society above self**: national interest supersedes self/group interest.\n2. **Family as the basic unit of society**: core building block of society.\n3. **Racial and religious harmony**: looking past differences for national progress.',
              simplifiedSummary:
                '1. **Nation before community / society above self**\n2. **Family as basic unit**\n3. **Racial & religious harmony**',
              children: [],
            },
            {
              id: 'h2-ch1-civic',
              label: '1.4 Civic Participation',
              summary:
                'Contributing to public affairs and the good of society builds ownership:\n- **Individuals**: volunteer time/effort/money (e.g., **Mr Benny Se Teo** founded **Eighteen Chefs**, employing ex-offenders & at-risk youths).\n- **Formal Groups (NGOs, VWOs)**: registered with government, clear objectives, sustained long-term impact.\n- **Informal Groups**: temporary, may be unregistered, form rapidly to address sudden short-term gaps.',
              simplifiedSummary:
                '- **Individuals**: e.g., Benny Se Teo (Eighteen Chefs).\n- **Formal groups (NGOs/VWOs)**: registered, sustained long-term work.\n- **Informal groups**: temporary, unregistered, rapid short-term response.',
              questions: [
                {
                  id: 'h2-mq-civic',
                  question: 'Which statement accurately distinguishes formal community groups from informal community groups?',
                  options: [
                    'Formal groups are temporary and unregistered, while informal groups are registered with the government.',
                    'Formal groups (NGOs/VWOs) are registered with clear sustained objectives, while informal groups form temporarily for sudden short-term needs.',
                    'Informal groups replace the government entirely, while formal groups only operate overseas.',
                    'Formal groups consist of only one individual, while informal groups require government funding.',
                  ],
                  correctIndex: 1,
                  workings: 'Formal groups (NGOs/VWOs) register with the government for sustained impact; informal groups respond rapidly to short-term gaps.',
                  optionExplanations: [
                    'That reverses the two definitions.',
                    'Correct! Formal groups are registered for sustained work; informal groups address short-term gaps and may be unregistered.',
                    'Both types complement government structures rather than replacing them.',
                    'Both are organised community groups, not single individuals.',
                  ],
                },
              ],
              children: [],
            },
          ],
        },
        {
          id: 'h2-ch2',
          label: 'Ch 2: Roles of Government',
          summary:
            'The Singapore government fulfils **three core roles**: (1) Maintaining Law & Order, (2) Ensuring Economic & Social Well-Being, and (3) Promoting & Protecting National Interests.',
          simplifiedSummary:
            '- **3 Roles**: Law & Order, Socio-Economic Well-Being, National Interests.',
          children: [
            {
              id: 'h2-ch2-law',
              label: '2.1 Law & Order',
              summary:
                '- **Safety & Security**:\n  - **Singapore Police Force (SPF)**: protects residents from crime and criminal harm.\n  - **Internal Security Department (ISD)**: gathers intelligence and counters threats to internal stability and sovereignty.\n- **Ensuring Justice**:\n  - **Family Justice Court**: grants **Personal Protection Orders (PPO)** in family violence cases to restrict offenders from entering the victim’s home, sustaining confidence in fair courts.',
              simplifiedSummary:
                '- **SPF**: crime prevention.\n- **ISD**: intelligence & internal sovereignty.\n- **Family Justice Court**: PPOs for family violence → fair justice & social stability.',
              children: [],
            },
            {
              id: 'h2-ch2-wellbeing',
              label: '2.2 Economic & Social Well-Being',
              summary:
                'Meeting basic needs + enabling a good quality of life through subsidised services:\n- **Education**: subsidised primary–tertiary; **MOE FAS** for low-income students.\n- **Healthcare**: **MediSave**, **MediShield Life**, subsidised polyclinics/public hospitals.\n- **Housing**: **HDB** flats + Additional/Special CPF Housing Grants.\n- **Public Transport**: subsidised buses/MRT + concessions (students, seniors, persons with disabilities).\n- **Utilities**: **U-Save** rebates for lower-income households.',
              simplifiedSummary:
                '- **Education**: MOE FAS.\n- **Healthcare**: MediSave, MediShield Life.\n- **Housing**: HDB + CPF grants.\n- **Transport & Utilities**: MRT/bus concessions & U-Save rebates.',
              children: [],
            },
            {
              id: 'h2-ch2-interests',
              label: '2.3 National Interests & Deterrence',
              summary:
                'Shapes foreign policy across 3 areas:\n- **GDP / Economic Growth**: trade with China; technology & skills transfer with Germany.\n- **Food & Water Sufficiency**: **NEWater** ensures resilient water supply when Malaysia’s water agreement expires.\n- **Military Defence & Deterrence**: **MINDEF** (Army/SAF, RSN, RSAF) + mandatory **National Service (NS)** for 18-year-old male citizens & PRs deter aggressors; **ASEAN** diplomacy preserves regional stability.',
              simplifiedSummary:
                '- **GDP**: trade (China) & tech transfer (Germany).\n- **Water**: NEWater for self-sufficiency.\n- **Defence**: MINDEF (SAF/RSN/RSAF) + NS deterrence + ASEAN diplomacy.',
              questions: [
                {
                  id: 'h2-mq-deterrence',
                  question: 'How does National Service (NS) under MINDEF protect Singapore’s external security?',
                  options: [
                    'By replacing all diplomatic ties with ASEAN',
                    'By practising deterrence — equipping 18-year-old male citizens and PRs to defend the nation and making attacks costly for aggressors',
                    'By subsidising household utility bills through U-Save',
                    'By issuing Personal Protection Orders in family courts',
                  ],
                  correctIndex: 1,
                  workings: 'Deterrence discourages potential aggressors by maintaining well-trained forces across land, sea, and air.',
                  optionExplanations: [
                    'Singapore uses both defence deterrence AND ASEAN diplomacy together.',
                    'Correct! NS builds a credible defence force that deters external aggressors.',
                    'U-Save is a utilities rebate under socio-economic well-being.',
                    'PPOs are issued by the Family Justice Court for domestic safety.',
                  ],
                },
              ],
              children: [],
            },
          ],
        },
      ],
    },
    preTestQuestions: [
      {
        id: 'h2-pre-1',
        topicId: 'H2',
        prompt: 'Which of the following is NOT one of the four main ways to acquire citizenship by legal status?',
        options: ['By descent', 'By naturalisation', 'By marriage', 'By holding a short-term tourist visa'],
        correctIndex: 3,
      },
      {
        id: 'h2-pre-2',
        topicId: 'H2',
        prompt: 'Which Singapore agency collects intelligence and counters threats to Singapore’s internal stability and sovereignty?',
        options: [
          'Housing and Development Board (HDB)',
          'Internal Security Department (ISD)',
          'Ministry of Education (MOE)',
          'UNESCO',
        ],
        correctIndex: 1,
      },
    ],
    postTestQuestions: {
      recallMcqs: [
        {
          id: 'h2-post-r1',
          topicId: 'H2',
          prompt: 'How do formal community groups (e.g., NGOs and VWOs) differ from informal community groups?',
          options: [
            'Formal groups are registered with clear sustained objectives, while informal groups form temporarily for specific short-term needs and may not be registered.',
            'Informal groups are registered with the government, while formal groups are always temporary.',
            'Formal groups cannot work alongside government agencies.',
            'Informal groups only focus on foreign policy.',
          ],
          correctIndex: 0,
        },
        {
          id: 'h2-post-r2',
          topicId: 'H2',
          prompt: 'Which initiative specifically provides subsidies to Singaporean students from low-income families to cover essential school-related expenses?',
          options: ['U-Save Rebate', 'MOE Financial Assistance Scheme (MOE FAS)', 'MediShield Life', 'Personal Protection Order (PPO)'],
          correctIndex: 1,
        },
        {
          id: 'h2-post-r3',
          topicId: 'H2',
          prompt: 'How does NEWater help Singapore promote and protect its national interests?',
          options: [
            'By replacing the need for public transport subsidies',
            'By ensuring a sustainable and resilient water supply when the water agreement with Malaysia expires',
            'By serving as a formal NGO for ex-offenders',
            'By granting citizenship by naturalisation',
          ],
          correctIndex: 1,
        },
      ],
      applicationQuestions: [
        {
          id: 'h2-post-a1',
          topicId: 'H2',
          prompt:
            'Explain how BOTH a Sense of Identity (e.g., Singapore’s Hawker Culture) and Civic Participation (by individuals or community groups) strengthen citizens’ sense of belonging and commitment to the country.',
          rubricHint: '2 marks: connect shared spaces/practices (e.g., Hawker Centres / UNESCO 2020) to emotional attachment & pride, and civic participation (e.g., Benny Se Teo / Eighteen Chefs or NGOs/VWOs) to active ownership.',
          sampleKeyPoints: [
            'Common spaces like Hawker Centres (UNESCO-recognised in 2020) and shared practices build emotional attachment, bonding, and pride in Singapore’s multicultural heritage.',
            'Civic participation — such as individuals volunteering/starting social enterprises like Eighteen Chefs or joining formal/informal groups — gives citizens a direct role in improving society, deepening ownership and commitment.',
          ],
        },
        {
          id: 'h2-post-a2',
          topicId: 'H2',
          prompt:
            'Explain how the Singapore government safeguards BOTH internal law and order and external security, using specific agencies or policies from the notes to illustrate how they protect citizens’ well-being.',
          rubricHint: '2 marks: cite internal order (SPF/ISD/Family Justice Court PPO) and external deterrence (MINDEF — SAF/RSN/RSAF, National Service, ASEAN diplomacy) and link to citizen safety/peace of mind.',
          sampleKeyPoints: [
            'Internally, SPF prevents crime, ISD counters internal security threats, and the Family Justice Court issues PPOs to ensure fair justice and social stability.',
            'Externally, MINDEF (Army, RSN, RSAF) and mandatory National Service practise deterrence against aggressors, complemented by ASEAN diplomatic ties to preserve peace and economic prosperity.',
          ],
        },
      ],
    },
  },
};

export const ALL_PRETEST_QUESTIONS: ResearchMcqQuestion[] = [
  ...RESEARCH_TOPICS.S1.preTestQuestions,
  ...RESEARCH_TOPICS.H2.preTestQuestions,
];
