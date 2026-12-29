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
    subtitle: 'Block 1: Social Studies (Static PDF) → Block 2: Physics (Static PDF)',
  },
  G2A: {
    title: 'Group 2A — Crossover',
    subtitle: 'Block 1: Social Studies (Static PDF) → Block 2: Physics (Interactive Mind Map)',
  },
  G2B: {
    title: 'Group 2B — Crossover',
    subtitle: 'Block 1: Physics (Static PDF) → Block 2: Social Studies (Interactive Mind Map)',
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
  ...RESEARCH_TOPICS.H2.preTestQuestions,
];
