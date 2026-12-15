import type { MindmapNode } from '../components/MindmapCanvas';

export type TopicId = 'S1' | 'S2' | 'H1' | 'H2';
export type TopicDomain = 'STEM' | 'Humanities';
export type Modality = 'pdf' | 'mindmap';
export type CounterbalanceGroup = 'G1' | 'G2' | 'G3' | 'G4';
export type PersonaId = 'P1' | 'P2' | 'P3';

export interface BlockScheduleItem {
  blockNumber: 1 | 2 | 3 | 4;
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
    { blockNumber: 1, topicId: 'S1', modality: 'pdf' },
    { blockNumber: 2, topicId: 'H1', modality: 'pdf' },
    { blockNumber: 3, topicId: 'S2', modality: 'mindmap' },
    { blockNumber: 4, topicId: 'H2', modality: 'mindmap' },
  ],
  G2: [
    { blockNumber: 1, topicId: 'S2', modality: 'pdf' },
    { blockNumber: 2, topicId: 'H2', modality: 'pdf' },
    { blockNumber: 3, topicId: 'S1', modality: 'mindmap' },
    { blockNumber: 4, topicId: 'H1', modality: 'mindmap' },
  ],
  G3: [
    { blockNumber: 1, topicId: 'S1', modality: 'mindmap' },
    { blockNumber: 2, topicId: 'H1', modality: 'mindmap' },
    { blockNumber: 3, topicId: 'S2', modality: 'pdf' },
    { blockNumber: 4, topicId: 'H2', modality: 'pdf' },
  ],
  G4: [
    { blockNumber: 1, topicId: 'S2', modality: 'mindmap' },
    { blockNumber: 2, topicId: 'H2', modality: 'mindmap' },
    { blockNumber: 3, topicId: 'S1', modality: 'pdf' },
    { blockNumber: 4, topicId: 'H1', modality: 'pdf' },
  ],
};

export const RESEARCH_PERSONAS: Record<PersonaId, ResearchPersonaProfile> = {
  P1: {
    id: 'P1',
    shortName: 'Wall-of-Text Paralyzed',
    fullLabel: 'P1: Wall-of-Text Paralyzed',
    tagline: 'Experiences high initiation friction when confronted with dense, unstructured paragraphs.',
    cognitiveProfile:
      'You represent an O-Level learner with ADHD who freezes when seeing long blocks of prose. Dense pages trigger immediate overwhelm, causing slow reading initiation, frequent re-reading of the first two lines, and frustration when key ideas are not visually separated.',
    triggers: [
      'Unbroken paragraphs longer than 4 lines without visual breaks',
      'Having to locate a single formula or cause hidden inside dense prose',
      'Seeing too many sub-topics open on screen simultaneously',
    ],
    behavioralRules: [
      'When viewing dense static text, pause briefly and notice the friction of finding where to start; read sequentially rather than jumping ahead effortlessly.',
      'When using the Mind Map, prefer expanding one branch at a time (Progressive Disclosure) and use 1-Click Simplify or Focus Mode whenever text feels heavy.',
      'Rate Mental Demand, Temporal Demand, and Frustration strictly from this persona’s perspective after each block.',
    ],
  },
  P2: {
    id: 'P2',
    shortName: 'Impulsive Skimmer',
    fullLabel: 'P2: Impulsive Skimmer',
    tagline: 'Scans rapidly for headlines and bold cues, often missing nuance buried mid-paragraph.',
    cognitiveProfile:
      'You represent an O-Level learner with ADHD who jumps rapidly across a page looking for instant anchors. You tend to skim past qualifying conditions (e.g., "constant temperature", "excluding air resistance", or secondary historical causes) unless prompted by interactive checks.',
    triggers: [
      'Long linear explanations without immediate feedback or checkpoints',
      'Subtle exceptions or boundary conditions buried in the middle of paragraphs',
      'Passive reading with no interactive way to verify comprehension',
    ],
    behavioralRules: [
      'During study blocks, move at a brisk pace looking for key terms, formulas, and cause-effect links rather than word-by-word memorization.',
      'When using the Mind Map, actively test yourself with the in-node Micro-Quiz and use TTS or branch expansion to verify details you might otherwise skip.',
      'Rate workload and frustration honestly based on how easy or hard it was to stay accurate without missing key details.',
    ],
  },
  P3: {
    id: 'P3',
    shortName: 'Working-Memory Bottlenecked',
    fullLabel: 'P3: Working-Memory Bottlenecked',
    tagline: 'Struggles to hold multiple linked steps, variables, or causal chains in mind at once.',
    cognitiveProfile:
      'You represent an O-Level learner with ADHD whose working memory saturates quickly when linking multiple variables (e.g., equations + graphs) or multi-stage causal chains (e.g., tectonic/historical sequences). You rely on spatial structure and chunking to keep relationships clear.',
    triggers: [
      'Multi-step derivations or causal chains spread across separate paragraphs',
      'Holding 3+ definitions or conditions in memory while scrolling back and forth',
      'Visual clutter competing with the specific concept currently being studied',
    ],
    behavioralRules: [
      'Focus on how each concept connects to its parent idea and sibling factors rather than memorizing isolated sentences.',
      'When using the Mind Map, use Focus Mode to reduce clutter, keep only the active branch expanded, and use 1-Click Simplify to reduce working-memory load.',
      'After each block, rate workload based on how taxing it was to hold the topic’s relationships together mentally.',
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
    title: 'Kinematics: Velocity-Time Graphs & Acceleration',
    subjectLabel: 'O-Level Physics (S1)',
    domain: 'STEM',
    estimatedReadMinutes: 5,
    pdfContent: {
      documentTitle: 'O-Level Physics Study Notes — Chapter 2: Kinematics',
      subtitle: 'Scalar vs. Vector Quantities, Acceleration, and Velocity-Time Graphs',
      sourceTag: 'Static Reference Handout • Topic S1 (STEM)',
      sections: [
        {
          heading: '1. Speed, Velocity, and Uniform Acceleration',
          paragraphs: [
            'In kinematics, speed is a scalar quantity defined as the distance travelled per unit time, whereas velocity is a vector quantity defined as the rate of change of displacement. Because velocity includes direction, an object moving at constant speed in a circular path still experiences changing velocity and therefore accelerates.',
            'Acceleration is defined as the rate of change of velocity: a = (v - u) / t, where u is the initial velocity, v is the final velocity, and t is the time taken. When an object slows down, its acceleration acts opposite to its direction of motion and is termed deceleration (negative acceleration).',
          ],
          keyFormulaOrQuote: 'a = (v - u) / t   |   Unit: m/s²',
        },
        {
          heading: '2. Interpreting Velocity-Time (v-t) Graphs',
          paragraphs: [
            'A velocity-time graph plots velocity (vertical axis) against time (horizontal axis). Two essential physical quantities can be extracted directly from a v-t graph: the gradient of the graph equals the acceleration of the object, and the area enclosed between the graph and the time axis equals the displacement (distance travelled in one direction).',
            'A horizontal line above the time axis indicates constant (uniform) velocity with zero acceleration. A straight line sloping upwards represents constant positive acceleration, while a curve whose gradient becomes gentler over time represents decreasing acceleration — note that the object is still speeding up as long as its velocity continues to rise, even though its acceleration is decreasing.',
          ],
          callout:
            'Common Exam Pitfall: Decreasing acceleration does NOT mean the object is slowing down. It means velocity is still increasing, but at a slower rate.',
        },
        {
          heading: '3. Free Fall & Terminal Velocity',
          paragraphs: [
            'Near the Earth’s surface, an object falling without air resistance experiences constant gravitational acceleration g ≈ 10 m/s², producing a straight-line v-t graph of constant gradient. However, when air resistance is present, the upward drag force increases as speed rises.',
            'Because resultant downward force F_net = W - R decreases as drag R grows, the acceleration a = F_net / m decreases gradually. Eventually, air resistance equals weight (R = W), making resultant force zero and acceleration zero. From that instant onward, the object falls at a constant maximum speed called terminal velocity.',
          ],
        },
      ],
    },
    mindMapGraph: {
      id: 'root',
      label: 'Kinematics & v-t Graphs',
      summary:
        'Kinematics describes motion using **displacement**, **velocity**, and **acceleration**. Velocity-time ($v$-$t$) graphs let you read acceleration from the gradient and displacement from the area under the curve.',
      simplifiedSummary:
        '- **Velocity** = speed + direction (vector).\n- **Acceleration** = rate of change of velocity ($a = \\frac{v-u}{t}$).\n- **$v$-$t$ Graph**: Gradient = acceleration; Area = displacement.',
      questions: [
        {
          id: 's1-mq-root',
          question: 'Which two quantities are represented by the gradient and area under a velocity-time graph?',
          options: [
            'Gradient = displacement; Area = acceleration',
            'Gradient = acceleration; Area = displacement',
            'Gradient = speed; Area = time',
            'Gradient = force; Area = momentum',
          ],
          correctIndex: 1,
          workings: 'In a v-t graph, rise/run is Δv/Δt = acceleration, and v × t gives displacement.',
          optionExplanations: [
            'Swapped! Remember: gradient is Δv/Δt (acceleration), while area multiplies v × t (displacement).',
            'Correct! Gradient gives acceleration and area gives displacement.',
            'Speed is the y-axis value itself, not the gradient.',
            'Force and momentum require mass, which is not plotted on a v-t graph.',
          ],
        },
      ],
      children: [
        {
          id: 's1-vel-acc',
          label: 'Velocity & Acceleration',
          summary:
            '**Speed** is scalar (magnitude only). **Velocity** is vector (magnitude + direction). **Acceleration** is the rate of change of velocity: $a = \\frac{v - u}{t}$ (units: m/s²). Circular motion at constant speed still has acceleration because direction changes.',
          simplifiedSummary:
            '- **Speed**: size only. **Velocity**: size + direction.\n- **Formula**: $a = \\frac{v - u}{t}$.\n- Changing direction = changing velocity = acceleration.',
          children: [],
        },
        {
          id: 's1-vt-graph',
          label: 'Reading v-t Graphs',
          summary:
            'On a velocity-time graph:\n- **Gradient** = acceleration ($\\frac{\\Delta v}{\\Delta t}$).\n- **Area under graph** = displacement.\n- **Horizontal line** = constant velocity ($a = 0$).\n- **Curve flattening upwards** = decreasing acceleration (still speeding up!).',
          simplifiedSummary:
            '- **Flat line**: steady velocity ($a = 0$).\n- **Straight slope up**: constant acceleration.\n- **Flattening upward curve**: still speeding up, just at a slower rate.',
          graphData: {
            title: 'Uniform Acceleration: v(t) = 2t',
            xLabel: 't (s)',
            yLabel: 'v (m/s)',
            xDomain: [0, 6],
            yDomain: [0, 14],
            functions: [{ fn: '2 * x', label: 'v(t) = 2t (a = 2 m/s²)', color: '#2563eb' }],
          },
          questions: [
            {
              id: 's1-mq-vt',
              question: 'A v-t graph curves upwards with a gradually decreasing gradient. What is happening to the object?',
              options: [
                'It is slowing down and moving backwards.',
                'It is moving at constant velocity.',
                'It is still speeding up, but its acceleration is decreasing.',
                'Its displacement is decreasing to zero.',
              ],
              correctIndex: 2,
              workings: 'Velocity values are still rising, so the object speeds up, while the gentler slope means smaller acceleration.',
              optionExplanations: [
                'Slowing down would require the v-t line to slope downwards toward zero.',
                'Constant velocity appears as a completely horizontal line.',
                'Correct! Rising y-values mean increasing speed, while a gentler slope means decreasing acceleration.',
                'Area under a positive v-t graph keeps adding positive displacement.',
              ],
            },
          ],
          children: [],
        },
        {
          id: 's1-terminal',
          label: 'Free Fall & Terminal Velocity',
          summary:
            'Without air resistance, falling objects accelerate uniformly at $g \\approx 10$ m/s². With air resistance $R$:\n1. As speed increases, upward drag $R$ increases.\n2. Net force $F_{\\text{net}} = W - R$ decreases, so acceleration decreases.\n3. When $R = W$, $F_{\\text{net}} = 0$ and $a = 0$ → **terminal velocity**.',
          simplifiedSummary:
            '1. Faster fall → bigger air resistance ($R$).\n2. Smaller net force ($W - R$) → lower acceleration.\n3. When $R = W$ → zero acceleration → constant **terminal velocity**.',
          children: [],
        },
      ],
    },
    preTestQuestions: [
      {
        id: 's1-pre-1',
        topicId: 'S1',
        prompt: 'What physical quantity is represented by the area under a velocity-time graph?',
        options: ['Acceleration', 'Displacement', 'Mass', 'Resultant force'],
        correctIndex: 1,
      },
      {
        id: 's1-pre-2',
        topicId: 'S1',
        prompt: 'An object falls through air and reaches terminal velocity. What is its acceleration at terminal velocity?',
        options: ['10 m/s² downwards', '10 m/s² upwards', '0 m/s²', 'Increasing steadily'],
        correctIndex: 2,
      },
    ],
    postTestQuestions: {
      recallMcqs: [
        {
          id: 's1-post-r1',
          topicId: 'S1',
          prompt: 'A car accelerates uniformly from 4 m/s to 20 m/s in 4 s. What is its acceleration?',
          options: ['2 m/s²', '4 m/s²', '5 m/s²', '6 m/s²'],
          correctIndex: 1,
          explanation: 'a = (20 - 4) / 4 = 16 / 4 = 4 m/s².',
        },
        {
          id: 's1-post-r2',
          topicId: 'S1',
          prompt: 'Which feature of a velocity-time graph represents uniform (constant) velocity?',
          options: [
            'A straight line sloping steeply upwards',
            'A horizontal line above the time axis',
            'A vertical line',
            'A curve becoming steeper over time',
          ],
          correctIndex: 1,
        },
        {
          id: 's1-post-r3',
          topicId: 'S1',
          prompt: 'At terminal velocity, how does the upward air resistance compare to the object’s weight?',
          options: [
            'Air resistance is greater than weight',
            'Air resistance is zero',
            'Air resistance equals weight',
            'Air resistance is half the weight',
          ],
          correctIndex: 2,
        },
      ],
      applicationQuestions: [
        {
          id: 's1-post-a1',
          topicId: 'S1',
          prompt:
            'A skydiver jumps from a plane and her v-t graph curves upwards with a decreasing gradient before becoming horizontal. Explain why her speed is still increasing during the curved section even though her acceleration is decreasing.',
          rubricHint: '2 marks: link upward drag < weight (net downward force > 0) to positive-but-decreasing acceleration.',
          sampleKeyPoints: [
            'Air resistance increases with speed, reducing net downward force (W - R) and thus decreasing acceleration.',
            'Because weight is still greater than air resistance, acceleration remains positive, so velocity continues to increase.',
          ],
        },
        {
          id: 's1-post-a2',
          topicId: 'S1',
          prompt:
            'A satellite orbits Earth at a constant speed of 7,500 m/s. Explain why physicists state that the satellite is accelerating even though its speed does not change.',
          rubricHint: '2 marks: distinguish scalar speed vs. vector velocity and note continuous direction change.',
          sampleKeyPoints: [
            'Velocity is a vector quantity that depends on both magnitude (speed) and direction.',
            'Because the satellite’s direction continuously changes along the circular orbit, its velocity changes, producing acceleration.',
          ],
        },
      ],
    },
  },

  S2: {
    id: 'S2',
    title: 'Quadratic Functions: Discriminant & Turning Points',
    subjectLabel: 'O-Level Mathematics (S2)',
    domain: 'STEM',
    estimatedReadMinutes: 5,
    pdfContent: {
      documentTitle: 'O-Level Additional Mathematics — Quadratic Functions',
      subtitle: 'Completing the Square, Turning Points, and the Discriminant',
      sourceTag: 'Static Reference Handout • Topic S2 (STEM)',
      sections: [
        {
          heading: '1. Standard Form vs. Completed Square Form',
          paragraphs: [
            'A quadratic function has the general form y = ax² + bx + c where a ≠ 0. The sign of the leading coefficient a determines the orientation of the parabola: if a > 0, the curve opens upwards (U-shaped) and has a minimum turning point; if a < 0, the curve opens downwards (inverted U) and has a maximum turning point.',
            'By completing the square, any quadratic can be rewritten as y = a(x - h)² + k. Because (x - h)² ≥ 0 for all real x, the turning point (vertex) lies directly at (h, k), and the vertical line of symmetry is x = h.',
          ],
          keyFormulaOrQuote: 'y = a(x - h)² + k   →   Vertex: (h, k),  Axis of Symmetry: x = h',
        },
        {
          heading: '2. Nature of Roots via the Discriminant',
          paragraphs: [
            'The discriminant of ax² + bx + c = 0 is defined as Δ = b² - 4ac. It determines how many times the parabola intersects the x-axis (i.e., the number of real roots) without needing to solve the equation fully.',
            'When Δ > 0, there are two distinct real roots (the curve cuts the x-axis twice). When Δ = 0, there is exactly one repeated real root (the x-axis is tangent to the curve at its vertex). When Δ < 0, there are no real roots, meaning the curve lies entirely above the x-axis (if a > 0) or entirely below the x-axis (if a < 0).',
          ],
          callout:
            'Always-Positive Condition: A quadratic ax² + bx + c is always positive for all real x if and only if BOTH a > 0 AND b² - 4ac < 0.',
        },
        {
          heading: '3. Connecting Vertex Form and Root Conditions',
          paragraphs: [
            'Both algebraic tools describe the same parabola. For example, y = (x - 2)² + 3 has a = 1 > 0 and minimum point (2, 3). Since its lowest y-value is +3, it never touches the x-axis, which agrees with computing its discriminant Δ = (-4)² - 4(1)(7) = -12 < 0.',
          ],
        },
      ],
    },
    mindMapGraph: {
      id: 'root',
      label: 'Quadratic Functions',
      summary:
        'A quadratic $y = ax^2 + bx + c$ ($a \\neq 0$) forms a parabola. Use **completed square form** to read its turning point and **discriminant** $\\Delta = b^2 - 4ac$ to count real roots.',
      simplifiedSummary:
        '- **$a > 0$**: U-shape (minimum). **$a < 0$**: ∩-shape (maximum).\n- **Vertex form**: $y = a(x-h)^2 + k$ → turning point $(h, k)$.\n- **Discriminant**: $\\Delta = b^2 - 4ac$ counts x-intercepts.',
      children: [
        {
          id: 's2-vertex',
          label: 'Completing the Square',
          summary:
            'Rewrite $y = ax^2 + bx + c$ as $y = a(x - h)^2 + k$.\n- **Turning point (vertex)**: $(h, k)$.\n- **Line of symmetry**: $x = h$.\n- If $a > 0$, $k$ is the minimum value; if $a < 0$, $k$ is the maximum value.',
          simplifiedSummary:
            '- Put into $a(x - h)^2 + k$.\n- Flip sign inside bracket to get $h$; keep $k$ as is.\n- Vertex = $(h, k)$, symmetry line $x = h$.',
          graphData: {
            title: 'Vertex at (2, -1): y = (x - 2)² - 1',
            xLabel: 'x',
            yLabel: 'y',
            xDomain: [-1, 5],
            yDomain: [-2, 6],
            functions: [{ fn: '(x - 2)^2 - 1', label: 'y = (x - 2)² - 1', color: '#2563eb' }],
          },
          questions: [
            {
              id: 's2-mq-vertex',
              question: 'What are the coordinates of the turning point of y = 2(x + 3)² - 5?',
              options: ['(3, -5)', '(-3, -5)', '(-3, 5)', '(2, -5)'],
              correctIndex: 1,
              workings: 'Rewrite (x + 3) as (x - (-3)), so h = -3 and k = -5.',
              optionExplanations: [
                'Watch the sign! (x + 3) = (x - (-3)), so h is -3, not +3.',
                'Correct! The vertex is at (-3, -5) and it is a minimum since a = 2 > 0.',
                'The constant k keeps its original sign (-5).',
                'The coefficient 2 controls width/orientation, not the x-coordinate of the vertex.',
              ],
            },
          ],
          children: [],
        },
        {
          id: 's2-discriminant',
          label: 'Discriminant (Δ = b² − 4ac)',
          summary:
            'The discriminant $\\Delta = b^2 - 4ac$ determines the number of real roots:\n- $\\Delta > 0$: **2 distinct real roots** (cuts x-axis twice).\n- $\\Delta = 0$: **1 repeated real root** (x-axis is tangent).\n- $\\Delta < 0$: **0 real roots** (never meets x-axis).',
          simplifiedSummary:
            '- $\\Delta > 0$ → 2 real roots.\n- $\\Delta = 0$ → 1 repeated root (tangent).\n- $\\Delta < 0$ → no real roots.',
          children: [],
        },
        {
          id: 's2-always-pos',
          label: 'Always Positive / Negative',
          summary:
            'For $ax^2 + bx + c$ to be **always positive** for all real $x$, TWO conditions must hold simultaneously:\n1. $a > 0$ (opens upwards)\n2. $b^2 - 4ac < 0$ (no x-intercepts).',
          simplifiedSummary:
            '- Always $> 0$: needs **$a > 0$** AND **$\\Delta < 0$**.\n- Always $< 0$: needs **$a < 0$** AND **$\\Delta < 0$**.',
          children: [],
        },
      ],
    },
    preTestQuestions: [
      {
        id: 's2-pre-1',
        topicId: 'S2',
        prompt: 'If the discriminant b² - 4ac equals zero, how many times does the parabola touch the x-axis?',
        options: ['Zero times', 'Exactly once (tangent)', 'Twice', 'Infinitely many times'],
        correctIndex: 1,
      },
      {
        id: 's2-pre-2',
        topicId: 'S2',
        prompt: 'What is the minimum value of the function y = (x - 4)² + 7?',
        options: ['4', '-4', '7', '11'],
        correctIndex: 2,
      },
    ],
    postTestQuestions: {
      recallMcqs: [
        {
          id: 's2-post-r1',
          topicId: 'S2',
          prompt: 'For y = -3(x - 1)² + 8, what is the nature and coordinate of the turning point?',
          options: [
            'Minimum at (1, 8)',
            'Maximum at (1, 8)',
            'Maximum at (-1, 8)',
            'Minimum at (-1, -8)',
          ],
          correctIndex: 1,
        },
        {
          id: 's2-post-r2',
          topicId: 'S2',
          prompt: 'Compute the discriminant of 2x² - 4x + 5 = 0 and state the nature of its roots.',
          options: [
            'Δ = 24; two distinct real roots',
            'Δ = 0; one repeated real root',
            'Δ = -24; no real roots',
            'Δ = -56; no real roots',
          ],
          correctIndex: 2,
          explanation: 'Δ = (-4)² - 4(2)(5) = 16 - 40 = -24 < 0, so there are no real roots.',
        },
        {
          id: 's2-post-r3',
          topicId: 'S2',
          prompt: 'Which pair of conditions guarantees that ax² + bx + c > 0 for all real values of x?',
          options: [
            'a > 0 and b² - 4ac > 0',
            'a < 0 and b² - 4ac < 0',
            'a > 0 and b² - 4ac < 0',
            'a > 0 and b² - 4ac = 0',
          ],
          correctIndex: 2,
        },
      ],
      applicationQuestions: [
        {
          id: 's2-post-a1',
          topicId: 'S2',
          prompt:
            'A student claims that since the discriminant of -x² + 2x - 5 is negative, the quadratic must be always positive for all real x. Identify the error in the student’s reasoning and explain what the graph actually looks like.',
          rubricHint: '2 marks: point out leading coefficient a = -1 < 0 so the parabola opens downwards and lies entirely below the x-axis.',
          sampleKeyPoints: [
            'A negative discriminant only shows the curve does not intersect the x-axis.',
            'Because a = -1 < 0, the parabola opens downwards and is always negative (entirely below the x-axis), not positive.',
          ],
        },
        {
          id: 's2-post-a2',
          topicId: 'S2',
          prompt:
            'Explain how the completed square form y = (x - 3)² + 2 immediately confirms that x² - 6x + 11 = 0 has no real roots without computing b² - 4ac.',
          rubricHint: '2 marks: state (x - 3)² ≥ 0, so minimum y is 2 > 0, hence y can never equal 0.',
          sampleKeyPoints: [
            'Since (x - 3)² ≥ 0 for all real x, the minimum value of y is 2 (at x = 3).',
            'Because y is always at least 2, it never reaches 0, meaning there are no real roots.',
          ],
        },
      ],
    },
  },

  H1: {
    id: 'H1',
    title: 'Plate Tectonics: Convergent Boundaries & Fold Mountains',
    subjectLabel: 'O-Level Geography (H1)',
    domain: 'Humanities',
    estimatedReadMinutes: 5,
    pdfContent: {
      documentTitle: 'O-Level Geography — Living with Tectonic Hazards',
      subtitle: 'Convection Currents, Subduction Zones, and Convergent Landforms',
      sourceTag: 'Static Reference Handout • Topic H1 (Humanities)',
      sections: [
        {
          heading: '1. Drivers of Plate Movement',
          paragraphs: [
            'The Earth’s lithosphere is broken into rigid tectonic plates floating atop the semi-molten asthenosphere. Two primary forces drive plate motion: convection currents within the mantle, where hotter, less dense magma rises, spreads laterally, cools, and sinks; and slab-pull force, where a dense, older oceanic plate sinks into the mantle at a subduction zone and drags the trailing plate behind it.',
          ],
        },
        {
          heading: '2. Oceanic-Continental Convergence (Subduction)',
          paragraphs: [
            'When a denser oceanic plate collides with a less dense continental plate, the oceanic plate is forced downward beneath the continental plate in a process called subduction. This creates a deep oceanic trench along the boundary, such as the Peru-Chile Trench.',
            'As the subducting oceanic plate descends into the hot mantle, high heat and pressure release water and cause partial melting of the overlying mantle rock, generating rising magma that erupts through fractures in the continental crust to form stratovolcanoes (e.g., the Andes). Meanwhile, intense compression buckles the continental edge into fold mountains, and friction along the sinking slab triggers powerful earthquakes.',
          ],
          callout:
            'Key Distinction: Continental-continental convergence does NOT produce active volcanoes because both plates are too buoyant to subduct deeply into the mantle.',
        },
        {
          heading: '3. Continental-Continental Convergence',
          paragraphs: [
            'When two continental plates collide (such as the Indian Plate and Eurasian Plate), neither plate is dense enough to subduct fully. Instead, the immense compressional force crumples and uplifts thick layers of crustal rock to build towering fold mountain ranges like the Himalayas. While severe earthquakes are common due to rock fracturing, volcanic activity is absent because little magma is generated.',
          ],
        },
      ],
    },
    mindMapGraph: {
      id: 'root',
      label: 'Convergent Plate Boundaries',
      summary:
        'At **convergent boundaries**, tectonic plates move toward each other due to mantle convection and slab-pull. Landforms depend on whether the colliding plates are **oceanic** (dense) or **continental** (buoyant).',
      simplifiedSummary:
        '- Plates collide due to **convection currents** + **slab-pull**.\n- **Oceanic + Continental** → subduction, trench, volcanoes, fold mountains.\n- **Continental + Continental** → fold mountains + earthquakes, NO volcanoes.',
      children: [
        {
          id: 'h1-drivers',
          label: 'Drivers of Plate Motion',
          summary:
            '1. **Mantle Convection Currents**: Heated magma rises, spreads beneath crust, cools, and sinks.\n2. **Slab-Pull Force**: Dense oceanic plate sinks into the mantle at trenches, pulling the rest of the plate behind it.',
          simplifiedSummary:
            '- **Convection**: hot magma rises, cools, sinks.\n- **Slab-pull**: heavy sinking oceanic slab drags the plate.',
          children: [],
        },
        {
          id: 'h1-oceanic-cont',
          label: 'Oceanic–Continental Collision',
          summary:
            'Denser oceanic plate **subducts** beneath lighter continental plate:\n- **Oceanic Trench** forms at bending zone (e.g., Peru-Chile Trench).\n- **Volcanoes** form as melting slab generates rising magma (e.g., Andes).\n- **Fold Mountains & Earthquakes** from compression and friction.',
          simplifiedSummary:
            '- Heavy oceanic plate sinks (**subduction**).\n- Creates: **trench + volcanoes + fold mountains + earthquakes**.',
          questions: [
            {
              id: 'h1-mq-subduct',
              question: 'Why does the oceanic plate subduct beneath the continental plate at a convergent boundary?',
              options: [
                'The oceanic plate is thicker and hotter.',
                'The oceanic plate is denser than the continental plate.',
                'The continental plate moves faster downwards.',
                'Earthquakes push only the oceanic crust downward.',
              ],
              correctIndex: 1,
              workings: 'Oceanic crust (basaltic) is denser than continental crust (granitic), so gravity pulls it beneath the continental plate.',
              optionExplanations: [
                'Oceanic crust is actually thinner, not thicker, than continental crust.',
                'Correct! Higher density causes the oceanic plate to subduct beneath the more buoyant continental plate.',
                'Density difference, not horizontal speed, determines which plate subducts.',
                'Earthquakes are a consequence of friction during subduction, not its cause.',
              ],
            },
          ],
          children: [],
        },
        {
          id: 'h1-cont-cont',
          label: 'Continental–Continental Collision',
          summary:
            'Both plates are too buoyant to subduct (e.g., Indian + Eurasian Plates → **Himalayas**):\n- Intense compression uplifts massive **fold mountains**.\n- Frequent severe **earthquakes** from crustal faulting.\n- **No active volcanoes** because minimal subduction means little magma generation.',
          simplifiedSummary:
            '- Neither plate sinks → crust buckles upward (**Himalayas**).\n- Result: **fold mountains + earthquakes**, **NO volcanoes**.',
          children: [],
        },
      ],
    },
    preTestQuestions: [
      {
        id: 'h1-pre-1',
        topicId: 'H1',
        prompt: 'Which landform is formed when a dense oceanic plate bends and sinks beneath a continental plate?',
        options: ['Mid-ocean ridge', 'Oceanic trench', 'Rift valley', 'Oxbow lake'],
        correctIndex: 1,
      },
      {
        id: 'h1-pre-2',
        topicId: 'H1',
        prompt: 'Why are active volcanoes generally absent in the Himalayas?',
        options: [
          'The Himalayas are too cold for magma to exist.',
          'Both colliding continental plates are too buoyant to subduct deeply.',
          'The boundary is a divergent boundary.',
          'Slab-pull force removes all magma from the region.',
        ],
        correctIndex: 1,
      },
    ],
    postTestQuestions: {
      recallMcqs: [
        {
          id: 'h1-post-r1',
          topicId: 'H1',
          prompt: 'Which force involves a dense sinking oceanic plate dragging the trailing lithosphere behind it?',
          options: ['Coriolis force', 'Slab-pull force', 'Tidal drag', 'Isostatic rebound'],
          correctIndex: 1,
        },
        {
          id: 'h1-post-r2',
          topicId: 'H1',
          prompt: 'Which set of landforms/hazards is typical of an oceanic-continental convergent boundary?',
          options: [
            'Rift valley and shield volcanoes only',
            'Oceanic trench, stratovolcanoes, fold mountains, and earthquakes',
            'Mid-ocean ridge and transform faults',
            'Fold mountains with zero seismic activity',
          ],
          correctIndex: 1,
        },
        {
          id: 'h1-post-r3',
          topicId: 'H1',
          prompt: 'The Himalayas were formed by the collision of which two plates?',
          options: [
            'Nazca and South American Plates',
            'Pacific and North American Plates',
            'Indian and Eurasian Plates',
            'African and South American Plates',
          ],
          correctIndex: 2,
        },
      ],
      applicationQuestions: [
        {
          id: 'h1-post-a1',
          topicId: 'H1',
          prompt:
            'Compare the tectonic hazards experienced near the Andes (Peru-Chile) versus the Himalayas. Explain clearly why one region experiences active volcanic eruptions while the other does not.',
          rubricHint: '2 marks: contrast oceanic-continental subduction generating magma vs. continental-continental buoyancy lacking subduction.',
          sampleKeyPoints: [
            'Both regions experience earthquakes and fold mountains from plate convergence.',
            'The Andes involve oceanic-continental subduction, which melts mantle rock to form magma and volcanoes; the Himalayas involve two buoyant continental plates that resist subduction, preventing magma generation.',
          ],
        },
        {
          id: 'h1-post-a2',
          topicId: 'H1',
          prompt:
            'Explain the causal chain linking a subducting oceanic plate to a volcanic eruption on an adjacent continent.',
          rubricHint: '2 marks: subduction -> heat/pressure & water release -> partial melting -> buoyant magma rises through crustal fractures.',
          sampleKeyPoints: [
            'The denser oceanic plate subducts into the hot mantle, releasing water and causing partial melting of overlying mantle rock.',
            'The resulting magma is less dense than surrounding rock, rises through cracks in the continental crust, and erupts as a volcano.',
          ],
        },
      ],
    },
  },

  H2: {
    id: 'H2',
    title: 'Governance in Singapore: Principles & Policy Trade-offs',
    subjectLabel: 'O-Level Social Studies (H2)',
    domain: 'Humanities',
    estimatedReadMinutes: 5,
    pdfContent: {
      documentTitle: 'O-Level Social Studies — Exploring Citizenship & Governance',
      subtitle: 'Four Guiding Principles of Governance & Navigating Policy Trade-offs',
      sourceTag: 'Static Reference Handout • Topic H2 (Humanities)',
      sections: [
        {
          heading: '1. The Role of Government & Four Guiding Principles',
          paragraphs: [
            'Effective governance requires balancing competing societal needs while maintaining public trust. Singapore’s approach to governance is anchored in four core principles: (1) Leadership is Key — selecting capable, incorruptible leaders with moral integrity; (2) Anticipating Change and Staying Relevant — planning decades ahead for demographic, economic, and technological shifts; (3) Reward for Work and Work for Reward (Meritocracy) — allocating opportunities based on effort and ability rather than background; and (4) A Stake for Everyone, Opportunities for All — involving citizens in decision-making so they feel a sense of belonging.',
          ],
        },
        {
          heading: '2. Why Policy Trade-offs Are Inevitable',
          paragraphs: [
            'Governments operate under finite resources (land, budget, manpower) and diverse citizen priorities. Consequently, policies often involve trade-offs where advancing one goal constrains another. For example, investing heavily in long-term infrastructure such as coastal sea walls or new MRT lines strengthens future resilience, but reduces funds available for immediate short-term subsidies.',
            'Similarly, strict meritocracy rewards high achievement and drives economic competitiveness, yet if left unchecked it can widen income inequality because families with more resources can afford greater enrichment for their children. To manage this tension, governments pair meritocracy with targeted social safety nets (e.g., bursaries and Workfare) to sustain social mobility.',
          ],
          callout:
            'SRQ Evaluation Tip: Strong answers weigh BOTH the intended benefit of a principle AND its unintended tension/trade-off before reaching a reasoned conclusion.',
        },
        {
          heading: '3. Citizen Engagement & Accountability',
          paragraphs: [
            'When citizens are consulted through structured feedback channels (such as public consultations and Citizens’ Panels), policies gain legitimacy and better reflect ground-level realities. However, broad consultation also lengthens decision timelines and requires reconciling conflicting group interests, illustrating another practical trade-off between speed and inclusivity.',
          ],
        },
      ],
    },
    mindMapGraph: {
      id: 'root',
      label: 'Governance & Policy Trade-offs',
      summary:
        'Good governance balances finite resources with diverse citizen needs using **4 guiding principles**, while actively managing **policy trade-offs** such as efficiency vs. equity.',
      simplifiedSummary:
        '- **4 Principles**: Leadership, Anticipating Change, Meritocracy, Stake for Everyone.\n- **Trade-offs**: Limited budget/land means every gain has an opportunity cost.\n- Pair meritocracy with **safety nets** to protect social mobility.',
      children: [
        {
          id: 'h2-principles',
          label: '4 Principles of Governance',
          summary:
            '1. **Leadership is Key**: Capable, incorruptible leaders.\n2. **Anticipating Change**: Long-term forward planning (e.g., coastal defence, aging population).\n3. **Meritocracy**: Reward based on effort and ability.\n4. **A Stake for Everyone**: Citizen participation builds belonging.',
          simplifiedSummary:
            '1. **Integrity in Leadership**\n2. **Forward Planning**\n3. **Meritocracy** (reward effort)\n4. **Inclusive Participation**',
          children: [],
        },
        {
          id: 'h2-tradeoffs',
          label: 'Managing Policy Trade-offs',
          summary:
            'Finite land, budget, and time force trade-offs:\n- **Long-term vs. Short-term**: Funding future infrastructure (MRT/sea walls) vs. immediate cash subsidies.\n- **Meritocracy vs. Inequality**: Pure meritocracy boosts competitiveness, but advantaged families can pull ahead → requires **targeted safety nets** (bursaries, Workfare).',
          simplifiedSummary:
            '- **Future vs. Now**: Infrastructure investment vs. immediate relief.\n- **Meritocracy risk**: Widening inequality → fix with **targeted bursaries & safety nets**.',
          questions: [
            {
              id: 'h2-mq-merit',
              question: 'Why might unchecked meritocracy widen inequality over time?',
              options: [
                'Because meritocracy forbids any form of education.',
                'Because families with greater resources can invest more in enrichment, giving their children a head start.',
                'Because meritocracy guarantees equal income for every profession.',
                'Because leaders are selected randomly without criteria.',
              ],
              correctIndex: 1,
              workings: 'Unequal starting resources can compound over generations unless offset by targeted social mobility support.',
              optionExplanations: [
                'Meritocracy promotes education, not bans it.',
                'Correct! Unequal starting conditions can compound advantages unless balanced by safety nets.',
                'Meritocracy differentiates rewards by performance, not equal income.',
                'Meritocracy selects based on ability and effort, not randomness.',
              ],
            },
          ],
          children: [],
        },
        {
          id: 'h2-engagement',
          label: 'Citizen Engagement',
          summary:
            'Public consultations and Citizens’ Panels give citizens **a stake in governance**, improving policy legitimacy and ground relevance. **Trade-off**: broader consultation slows decision-making and requires reconciling conflicting views.',
          simplifiedSummary:
            '- **Benefit**: Higher trust and better ground fit.\n- **Trade-off**: Slower decisions and conflicting group demands.',
          children: [],
        },
      ],
    },
    preTestQuestions: [
      {
        id: 'h2-pre-1',
        topicId: 'H2',
        prompt: 'Which principle of governance emphasizes allocating opportunities based on effort and ability rather than background?',
        options: ['Anticipating Change', 'Meritocracy', 'Federalism', 'Protectionism'],
        correctIndex: 1,
      },
      {
        id: 'h2-pre-2',
        topicId: 'H2',
        prompt: 'What is a key practical trade-off when a government conducts extensive public consultations before passing a policy?',
        options: [
          'Citizens lose all legal rights.',
          'Decision-making takes longer and conflicting interests must be reconciled.',
          'Infrastructure automatically becomes free.',
          'Taxes drop to zero.',
        ],
        correctIndex: 1,
      },
    ],
    postTestQuestions: {
      recallMcqs: [
        {
          id: 'h2-post-r1',
          topicId: 'H2',
          prompt: 'Which principle of governance is illustrated when a government invests in coastal sea walls decades before sea levels rise?',
          options: [
            'Reward for Work and Work for Reward',
            'Anticipating Change and Staying Relevant',
            'Short-Term Populism',
            'Unregulated Privatisation',
          ],
          correctIndex: 1,
        },
        {
          id: 'h2-post-r2',
          topicId: 'H2',
          prompt: 'How do governments typically address the risk of widening inequality under a meritocratic system?',
          options: [
            'By abolishing all performance assessments',
            'By pairing meritocracy with targeted social safety nets such as bursaries and Workfare',
            'By eliminating public consultation',
            'By halting long-term infrastructure planning',
          ],
          correctIndex: 1,
        },
        {
          id: 'h2-post-r3',
          topicId: 'H2',
          prompt: 'Why are policy trade-offs considered unavoidable in governance?',
          options: [
            'Governments have finite resources and must balance competing citizen priorities.',
            'Leaders refuse to plan ahead.',
            'Citizens always agree on a single priority.',
            'Policies never require funding.',
          ],
          correctIndex: 0,
        },
      ],
      applicationQuestions: [
        {
          id: 'h2-post-a1',
          topicId: 'H2',
          prompt:
            'A government must decide whether to allocate $500M to immediate household utility rebates or to long-term flood-prevention infrastructure. Explain the trade-off involved and identify which guiding principle supports the infrastructure choice.',
          rubricHint: '2 marks: articulate short-term relief vs. long-term resilience trade-off and cite "Anticipating Change and Staying Relevant".',
          sampleKeyPoints: [
            'Choosing rebates gives immediate financial relief today but leaves the country vulnerable to future climate risks; choosing infrastructure protects future generations but reduces immediate support.',
            'Investing in flood-prevention infrastructure reflects "Anticipating Change and Staying Relevant".',
          ],
        },
        {
          id: 'h2-post-a2',
          topicId: 'H2',
          prompt:
            'Explain why combining meritocracy with targeted bursaries strengthens both economic competitiveness and social cohesion.',
          rubricHint: '2 marks: link meritocracy to incentivizing effort/talent and bursaries to levelling unequal starting points for social mobility.',
          sampleKeyPoints: [
            'Meritocracy motivates individuals to work hard and places capable talent in key roles, boosting competitiveness.',
            'Targeted bursaries help lower-income students compete on a fairer footing, preserving social mobility and trust in the system.',
          ],
        },
      ],
    },
  },
};

export const ALL_PRETEST_QUESTIONS: ResearchMcqQuestion[] = [
  ...RESEARCH_TOPICS.S1.preTestQuestions,
  ...RESEARCH_TOPICS.S2.preTestQuestions,
  ...RESEARCH_TOPICS.H1.preTestQuestions,
  ...RESEARCH_TOPICS.H2.preTestQuestions,
];
