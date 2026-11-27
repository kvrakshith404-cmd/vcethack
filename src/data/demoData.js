/**
 * Comprehensive simulated demonstration dataset for KNOWFLOW AI.
 * Clearly labeled throughout the UI as simulated demo content.
 */

export const WORKFLOW_STAGES = [
  { id: 'upload', label: 'Upload (≤100p)', tab: null },
  { id: 'skimming', label: 'Summary & Skim', tab: 'skimming' },
  { id: 'graph', label: '3D Knowledge Graph', tab: 'graph' },
  { id: 'overview', label: 'Ask & Verify', tab: 'overview' },
];

export const SUGGESTED_PROMPTS = [
  {
    text: 'Summarize & highlight the main topics in my document.',
    hint: 'Fast AI skimming & key takeaways (Max 100 pages)',
    recommendedTab: 'skimming',
    recommendedTool: 'topic-skimming',
  },
  {
    text: 'Show the 3D Knowledge Graph roadmap from first to last topic.',
    hint: 'Interactive 3D topic links & directional sequence',
    recommendedTab: 'graph',
    recommendedTool: 'knowledge-graph',
  },
  {
    text: 'Answer a specific question with page citations.',
    hint: 'Grounded document Q&A across uploaded pages',
    recommendedTab: 'overview',
    recommendedTool: 'brief-description',
  },
];

export const LEARNING_DEPTHS = [
  {
    id: 'beginner',
    label: 'Beginner',
    summary: 'Simple explanations, everyday analogies, and clear term definitions.',
    traits: [
      'Plain-language explanations without heavy jargon',
      'Definitions of core technical terms in context',
      'Everyday analogies and concrete examples',
    ],
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    summary: 'Structured concepts, architectural relationships, and applied examples.',
    traits: [
      'Structured synthesis across core mechanisms',
      'Explicit relationships between competing concepts',
      'Applied engineering and research examples',
    ],
  },
  {
    id: 'deep',
    label: 'Deep',
    summary: 'Research-grade technical nuance, assumptions, limitations, and critical synthesis.',
    traits: [
      'Fine-grained mathematical and algorithmic context',
      'Cross-paper boundary conditions and assumptions',
      'Critical evaluation of methodology and limitations',
    ],
  },
];

export const TOOL_CATEGORIES = [
  {
    id: 'document-analysis',
    title: 'Document Analysis',
    tools: [
      {
        id: 'topic-skimming',
        name: 'Summary & Skimming',
        description: 'Auto-summarize & highlight main topics (Max 100 pages).',
        icon: 'layers',
        targetTab: 'skimming',
      },
      {
        id: 'brief-description',
        name: 'Ask Document (Q&A)',
        description: 'Ask focused questions grounded in source pages.',
        icon: 'file-text',
        targetTab: 'overview',
      },
    ],
  },
  {
    id: 'visual-roadmap',
    title: 'Visual Roadmap',
    tools: [
      {
        id: 'knowledge-graph',
        name: 'Knowledge Graph',
        description: '3D linked topic roadmap from first topic to last.',
        icon: 'orbit',
        targetTab: 'graph',
      },
    ],
  },
];

export const SAMPLE_CORPUS = {
  title: 'Foundation Models, Sparse Attention & Retrieval-Grounded Reasoning (Demo Corpus)',
  documentCount: 4,
  totalPages: 96,
  mainTopic: 'Scaling Efficient Reasoning & Knowledge Grounding in Modern Neural Architectures',
  byDepth: {
    beginner: {
      overviewSummary:
        'Imagine trying to read a dense 96-page technical library in one sitting. This workspace breaks down how modern AI systems read documents, focus on the most important sentences (called "attention"), and verify facts using external libraries ("retrieval") so they guess less often.',
      keyConcepts: [
        {
          id: 'concept-attention',
          name: 'Self-Attention',
          definition: 'A spotlight mechanism that lets a model connect related words across a page, even when they sit far apart.',
          example: 'Like remembering who "she" refers to three paragraphs later in a story.',
        },
        {
          id: 'concept-rag',
          name: 'Retrieval-Augmented Generation (RAG)',
          definition: 'Looking up relevant pages in a reference library before answering, instead of relying only on memory.',
          example: 'Similar to an open-book exam where you cite the exact textbook page.',
        },
        {
          id: 'concept-sparse',
          name: 'Sparse Attention Windows',
          definition: 'Reading only the most relevant neighborhoods of text instead of comparing every word to every other word.',
          example: 'Using a book index rather than rereading every page from chapter one.',
        },
        {
          id: 'concept-hallucination',
          name: 'Factual Grounding',
          definition: 'Tying every claim back to a verifiable source passage so unsupported guesses stand out immediately.',
          example: 'Attaching a footnote with a page number to every key takeaway.',
        },
      ],
      importantFindings: [
        'Breaking long 500-page collections into structured topics reduces reader overwhelm before deep study begins.',
        'Combining smart lookup (retrieval) with focused reading (sparse attention) improves factual accuracy on specialized topics.',
        'Visualizing how ideas connect helps learners spot missing prerequisites much faster than reading linear summaries.',
      ],
      quickInsights: [
        'Start with Topic 1 & Topic 2 (120 pages combined) to build 80% of the foundational vocabulary.',
        'Use the Knowledge Graph tab to see how Retrieval Grounding directly reduces factual errors.',
        'Check the Decision Report before choosing between fine-tuning and retrieval for a new project.',
      ],
    },
    intermediate: {
      overviewSummary:
        'This simulated corpus synthesizes four foundational papers covering quadratic attention bottlenecks, structured sparse routing, retrieval-augmented grounding, and evaluation benchmarks across long-context reasoning tasks (500 simulated pages).',
      keyConcepts: [
        {
          id: 'concept-attention',
          name: 'Quadratic Attention Bottleneck',
          definition: 'Standard dense self-attention scales at O(n^2) memory and compute with sequence length, constraining long-document synthesis.',
          example: 'Doubling context length from 16k to 32k tokens quadruples pairwise attention score matrices.',
        },
        {
          id: 'concept-rag',
          name: 'Hybrid Dense-Sparse Retrieval',
          definition: 'Combines semantic vector embeddings with lexical BM25 matching to retrieve high-precision evidence chunks before generation.',
          example: 'Preserves exact acronym/citation matching while capturing conceptual paraphrases.',
        },
        {
          id: 'concept-sparse',
          name: 'Block-Sparse & Sliding Windows',
          definition: 'Restricts attention matrices to local windows plus global summary tokens, achieving near-linear scaling.',
          example: 'Allows processing 100k+ token technical manuals within single-node memory budgets.',
        },
        {
          id: 'concept-hallucination',
          name: 'Citation Attribution & Drift',
          definition: 'Quantifies whether generated claims are entailed by retrieved source spans rather than parametric priors.',
          example: 'Flags contradictions when two papers report divergent benchmark baselines.',
        },
      ],
      importantFindings: [
        'Hybrid retrieval outperforms pure dense embeddings on domain-specific terminology by 14–19% recall@10 (simulated benchmark).',
        'Long-context models still exhibit "lost-in-the-middle" degradation between 35% and 70% document depth without hierarchical indexing.',
        'Explicit prerequisite ordering reduces redundant rereading when onboarding engineers onto unfamiliar research domains.',
      ],
      quickInsights: [
        'Prioritize Topic 2 (pp. 46–120) and Topic 3 (pp. 121–250) for architectural trade-offs.',
        'Inspect the Contradiction Detection panel in Research Insights for conflicting sparse-attention latency claims.',
        'Use the Decision Matrix to weigh retrieval infrastructure cost against model fine-tuning.',
      ],
    },
    deep: {
      overviewSummary:
        'A critical research synthesis across four simulated primary sources examining KV-cache memory bandwidth bounds, sub-quadratic attention approximations, retrieval-conditioned log-probability calibration, and structural failure modes in multi-hop evidence attribution.',
      keyConcepts: [
        {
          id: 'concept-attention',
          name: 'IO-Aware Exact & Sparse Attention',
          definition: 'Minimizes HBM-to-SRAM memory transfers via tiled softmax rescaling while bounding asymptotic complexity via block-sparse routing masks.',
          example: 'Addresses memory-bandwidth saturation during autoregressive decoding where arithmetic intensity drops.',
        },
        {
          id: 'concept-rag',
          name: 'Latent Cross-Attention Conditioning',
          definition: 'Conditions decoder layers on retrieved passage representations via gated cross-attention rather than naive prompt concatenation.',
          example: 'Decouples knowledge corpus size from context-window interference and reduces attention dilution.',
        },
        {
          id: 'concept-sparse',
          name: 'Information-Theoretic Compression Limits',
          definition: 'Evaluates mutual information loss when evicting low-salience KV entries under streaming or fixed-budget cache policies.',
          example: 'Heavy-hitter eviction fails on needle-in-a-haystack queries requiring low-frequency early tokens.',
        },
        {
          id: 'concept-hallucination',
          name: 'Counterfactual Entailment Verification',
          definition: 'Applies NLI-based span verification and perturbation testing to isolate parametric hallucination from retrieval failure.',
          example: 'Separates corpus coverage gaps from synthesis-stage attribution errors.',
        },
      ],
      importantFindings: [
        'Reported sub-quadratic speedups frequently omit index construction overhead and degraded recall on multi-hop compositional queries (Paper B vs. Paper C).',
        'KV-cache quantization below 4-bit introduces non-monotonic accuracy cliffs on long-range numerical reasoning benchmarks (simulated).',
        'Most benchmark suites test single-document factoid extraction rather than cross-document contradiction resolution.',
      ],
      quickInsights: [
        'Examine Research Limitations (Insights tab) to review missing ablation controls on sequence lengths >128k.',
        'Use the 3D Knowledge Graph to isolate Research Gap nodes connected to KV-Cache Compression.',
        'Decision Report confidence remains Moderate due to non-standardized evaluation protocols across papers.',
      ],
    },
  },
};

export const TOPIC_SKIMMING_DATA = [
  {
    id: 'topic-1',
    number: 'Topic 1',
    title: 'Introduction to Artificial Intelligence & Knowledge Systems',
    pages: '1–45',
    pageCount: 45,
    priority: 'High',
    estimatedMinutes: 18,
    importanceScore: 94,
    description:
      'Establishes core cognitive motivation, historical shift from symbolic knowledge bases to neural representations, and why raw summarization fails deep comprehension.',
    subtopics: [
      { title: '1.1 From Information Overload to Cognitive Schema', pages: '1–14' },
      { title: '1.2 Symbolic Ontologies vs. Distributed Embeddings', pages: '15–29' },
      { title: '1.3 Cognitive Load Theory in Technical Reading', pages: '30–45' },
    ],
    keyTerms: ['Cognitive Load', 'Mental Models', 'Semantic Representation'],
  },
  {
    id: 'topic-2',
    number: 'Topic 2',
    title: 'Machine Learning Fundamentals & Representation Learning',
    pages: '46–120',
    pageCount: 75,
    priority: 'High',
    estimatedMinutes: 28,
    importanceScore: 91,
    description:
      'Covers optimization landscapes, generalization bounds, vector space geometry, and how dense embeddings encode conceptual similarity across large corpora.',
    subtopics: [
      { title: '2.1 Optimization, Loss Geometry & Generalization', pages: '46–68' },
      { title: '2.2 Vector Embeddings & Cosine Neighborhoods', pages: '69–94' },
      { title: '2.3 Calibration, Bias & Variance Trade-offs', pages: '95–120' },
    ],
    keyTerms: ['Embeddings', 'Generalization', 'Vector Indexing'],
  },
  {
    id: 'topic-3',
    number: 'Topic 3',
    title: 'Deep Learning Architectures & Long-Context Scaling',
    pages: '121–250',
    pageCount: 130,
    priority: 'Medium',
    estimatedMinutes: 45,
    importanceScore: 84,
    description:
      'Analyzes Transformer blocks, multi-head self-attention, positional encoding extrapolation, KV-cache memory bounds, and sparse attention approximations.',
    subtopics: [
      { title: '3.1 Multi-Head Self-Attention & Residual Streams', pages: '121–162' },
      { title: '3.2 Rotary Embeddings & Context Window Extrapolation', pages: '163–204' },
      { title: '3.3 Sparse Windows, Linear Attention & KV Compression', pages: '205–250' },
    ],
    keyTerms: ['Self-Attention', 'KV-Cache', 'Sparse Routing'],
  },
  {
    id: 'topic-4',
    number: 'Topic 4',
    title: 'Research Applications, Retrieval & Multi-Paper Synthesis',
    pages: '251–400',
    pageCount: 150,
    priority: 'Medium',
    estimatedMinutes: 52,
    importanceScore: 79,
    description:
      'Demonstrates applied pipelines: hybrid retrieval, citation verification, cross-paper contradiction detection, and domain adaptation benchmarks.',
    subtopics: [
      { title: '4.1 Hybrid Dense-Sparse Retrieval Pipelines', pages: '251–302' },
      { title: '4.2 Cross-Document Entailment & Claim Tracing', pages: '303–354' },
      { title: '4.3 Enterprise & Scientific Evaluation Benchmarks', pages: '355–400' },
    ],
    keyTerms: ['RAG', 'Citation Tracing', 'Benchmarking'],
  },
  {
    id: 'topic-5',
    number: 'Topic 5',
    title: 'Future Directions, Open Gaps & Governance',
    pages: '401–500',
    pageCount: 100,
    priority: 'Low',
    estimatedMinutes: 30,
    importanceScore: 68,
    description:
      'Explores neuro-symbolic knowledge graphs, continual learning without catastrophic forgetting, provenance auditing, and human-in-the-loop decision systems.',
    subtopics: [
      { title: '5.1 Dynamic Knowledge Graphs & Memory Consolidation', pages: '401–438' },
      { title: '5.2 Evaluation Gaps in Multi-Hop Reasoning', pages: '439–472' },
      { title: '5.3 Uncertainty Calibration & Decision Accountability', pages: '473–500' },
    ],
    keyTerms: ['Knowledge Graphs', 'Research Gaps', 'Calibration'],
  },
];

export const KNOWLEDGE_GRAPH_DATA = {
  nodes: [
    {
      id: 'cognitive-load',
      label: 'Cognitive Load Theory',
      type: 'core',
      typeLabel: 'Core Pillar',
      pages: 'pp. 30–45',
      summary: 'Working memory has strict chunk limits; structured decomposition reduces extraneous cognitive effort.',
      position2d: { x: 180, y: 150 },
      position3d: { x: -4.2, y: 1.4, z: 1.5 },
    },
    {
      id: 'self-attention',
      label: 'Self-Attention',
      type: 'core',
      typeLabel: 'Core Pillar',
      pages: 'pp. 121–162',
      summary: 'Computes pairwise token relevance weights, enabling long-range dependency modeling at O(n^2) cost.',
      position2d: { x: 430, y: 110 },
      position3d: { x: 0, y: 2.2, z: -0.8 },
    },
    {
      id: 'sparse-routing',
      label: 'Sparse Attention',
      type: 'method',
      typeLabel: 'Methodology',
      pages: 'pp. 205–232',
      summary: 'Limits attention to local sliding windows and global anchor tokens to achieve near-linear scaling.',
      position2d: { x: 650, y: 120 },
      position3d: { x: 3.8, y: 1.6, z: -1.6 },
    },
    {
      id: 'kv-compression',
      label: 'KV-Cache Compression',
      type: 'method',
      typeLabel: 'Methodology',
      pages: 'pp. 233–250',
      summary: 'Evicts or quantizes cached key-value states to fit long contexts within hardware memory bandwidth.',
      position2d: { x: 700, y: 270 },
      position3d: { x: 4.5, y: -0.4, z: 1.4 },
    },
    {
      id: 'hybrid-rag',
      label: 'Hybrid Retrieval (RAG)',
      type: 'method',
      typeLabel: 'Methodology',
      pages: 'pp. 251–302',
      summary: 'Combines dense semantic vectors with BM25 lexical matching to fetch verifiable context spans.',
      position2d: { x: 440, y: 270 },
      position3d: { x: 0.4, y: 0.1, z: 2.6 },
    },
    {
      id: 'knowledge-graph',
      label: 'Knowledge Graph Index',
      type: 'core',
      typeLabel: 'Core Pillar',
      pages: 'pp. 401–438',
      summary: 'Represents entities and typed relationships explicitly to support multi-hop traversal and prerequisite order.',
      position2d: { x: 220, y: 310 },
      position3d: { x: -3.6, y: -0.3, z: -1.2 },
    },
    {
      id: 'lost-middle',
      label: 'Lost-in-the-Middle',
      type: 'evidence',
      typeLabel: 'Empirical Evidence',
      pages: 'pp. 188–204',
      summary: 'Empirical degradation observed when key facts reside in the middle 35–70% of long context prompts.',
      position2d: { x: 560, y: 390 },
      position3d: { x: 2.2, y: -1.8, z: -2.2 },
    },
    {
      id: 'citation-tracing',
      label: 'Citation Attribution',
      type: 'evidence',
      typeLabel: 'Empirical Evidence',
      pages: 'pp. 303–354',
      summary: 'Links synthesized claims directly to source page spans, enabling human verification and auditability.',
      position2d: { x: 310, y: 420 },
      position3d: { x: -1.6, y: -1.7, z: 2.8 },
    },
    {
      id: 'multihop-gap',
      label: 'Multi-Hop Eval Gap',
      type: 'gap',
      typeLabel: 'Research Gap',
      pages: 'pp. 439–472',
      summary: 'Current benchmarks under-test contradiction detection and multi-document causal reasoning.',
      position2d: { x: 670, y: 440 },
      position3d: { x: 4.1, y: -2.1, z: 0.2 },
    },
    {
      id: 'decision-calibration',
      label: 'Decision Calibration',
      type: 'application',
      typeLabel: 'Decision Output',
      pages: 'pp. 473–500',
      summary: 'Pairs evidence certainty with explicit limitations so teams make accountable technical decisions.',
      position2d: { x: 140, y: 450 },
      position3d: { x: -4.4, y: -2.0, z: 0.9 },
    },
  ],
  edges: [
    { source: 'cognitive-load', target: 'knowledge-graph', label: 'chunks complexity' },
    { source: 'self-attention', target: 'sparse-routing', label: 'approximated by' },
    { source: 'self-attention', target: 'kv-compression', label: 'memory-bound by' },
    { source: 'self-attention', target: 'lost-middle', label: 'exhibits' },
    { source: 'sparse-routing', target: 'kv-compression', label: 'pairs with' },
    { source: 'hybrid-rag', target: 'lost-middle', label: 'mitigates' },
    { source: 'hybrid-rag', target: 'citation-tracing', label: 'enables' },
    { source: 'knowledge-graph', target: 'hybrid-rag', label: 'guides multi-hop' },
    { source: 'knowledge-graph', target: 'decision-calibration', label: 'structures' },
    { source: 'citation-tracing', target: 'decision-calibration', label: 'grounds' },
    { source: 'kv-compression', target: 'multihop-gap', label: 'degrades on' },
    { source: 'lost-middle', target: 'multihop-gap', label: 'motivates' },
    { source: 'cognitive-load', target: 'citation-tracing', label: 'reduces verification cost' },
  ],
};

export const LEARNING_JOURNEY_DATA = [
  {
    id: 'step-1',
    stage: 'Stage 1 · Understand First',
    title: 'Why Linear Reading & Raw Summaries Overload Working Memory',
    duration: '15 min',
    prerequisites: ['None — Entry Point'],
    relatedTopicId: 'topic-1',
    description:
      'Learn how working memory chunks complex technical claims and why jumping straight into dense equations without an overarching concept map causes rapid fatigue.',
    keyTakeaway: 'Always build a 4–6 node mental scaffold before reading detailed experimental tables.',
  },
  {
    id: 'step-2',
    stage: 'Stage 2 · Core Foundations',
    title: 'Embeddings, Attention Windows & Memory Scaling',
    duration: '25 min',
    prerequisites: ['Stage 1: Mental Scaffold'],
    relatedTopicId: 'topic-2',
    description:
      'Connect vector similarity (how documents are indexed) with self-attention (how models relate distant passages) and see why sequence length drives memory bottlenecks.',
    keyTakeaway: 'Dense attention scales quadratically; retrieval narrows the search space before reasoning.',
  },
  {
    id: 'step-3',
    stage: 'Stage 3 · Applied Mechanisms',
    title: 'Hybrid Retrieval (RAG) vs. Long-Context Sparse Architectures',
    duration: '30 min',
    prerequisites: ['Stage 2: Attention & Vector Indexing'],
    relatedTopicId: 'topic-3',
    description:
      'Compare keeping 100k+ tokens directly in context against retrieving targeted passages with BM25 + dense vectors and verifying citations.',
    keyTakeaway: 'Hybrid retrieval excels at precision and provenance; long-context aids holistic synthesis.',
  },
  {
    id: 'step-4',
    stage: 'Stage 4 · Research Synthesis & Decision',
    title: 'Evaluating Contradictions, Research Gaps & Architectural Trade-offs',
    duration: '20 min',
    prerequisites: ['Stage 3: Retrieval vs. Long-Context'],
    relatedTopicId: 'topic-5',
    description:
      'Apply critical reading lenses: check baseline fairness, spot KV-compression failure modes on multi-hop tasks, and select an evidence-backed architecture.',
    keyTakeaway: 'Distinguish verified experimental boundaries from extrapolated benchmark claims.',
  },
];

export const RESEARCH_INSIGHTS_DATA = [
  {
    id: 'insight-1',
    category: 'Key Findings',
    title: 'Hybrid Retrieval Outperforms Pure Vector Search on Exact Terminology',
    reference: 'Simulated Paper A · pp. 264–278',
    confidence: 'High (Simulated)',
    content:
      'Across technical corpora rich in acronyms, model identifiers, and equation labels, combining sparse BM25 lexical scoring with dense semantic embeddings raises top-10 evidence recall by +16.4% (simulated) over dense-only indexing.',
  },
  {
    id: 'insight-2',
    category: 'Agreements',
    title: 'Consensus on "Lost-in-the-Middle" Positional Sensitivity',
    reference: 'Simulated Papers A, B & D · pp. 188–204',
    confidence: 'High (Simulated)',
    content:
      'Three of four simulated sources independently observe U-shaped recall curves: models retrieve facts placed at the beginning or end of long prompts reliably while missing evidence embedded at 40–65% depth.',
  },
  {
    id: 'insight-3',
    category: 'Contradictions',
    title: 'Conflicting Latency Claims for Block-Sparse Attention at 128k Tokens',
    reference: 'Simulated Paper B (p. 219) vs. Paper C (p. 241)',
    confidence: 'Contested (Simulated)',
    content:
      'Paper B reports a 3.2x decoding speedup using fixed block-sparse windows without accuracy loss, whereas Paper C measures only 1.4x end-to-end speedup once dynamic routing overhead and multi-hop recall degradation (-8.2%) are included.',
  },
  {
    id: 'insight-4',
    category: 'Methodologies',
    title: 'Prompt-Stuffed Retrieval vs. Gated Cross-Attention Conditioning',
    reference: 'Simulated Paper C · pp. 285–312',
    confidence: 'Moderate (Simulated)',
    content:
      'Prompt concatenation is trivial to deploy across existing APIs but consumes decoder context budget; gated cross-attention scales to thousands of passages in parallel at the cost of custom pre-training.',
  },
  {
    id: 'insight-5',
    category: 'Research Gaps',
    title: 'Under-Tested Cross-Document Contradiction Resolution',
    reference: 'Simulated Paper D · pp. 439–465',
    confidence: 'Open Gap (Simulated)',
    content:
      'Standard long-context needle-in-a-haystack tests evaluate single isolated fact retrieval. Very few benchmarks evaluate whether a system detects and reconciles two conflicting empirical tables across separate PDFs.',
  },
  {
    id: 'insight-6',
    category: 'Limitations',
    title: 'Non-Standardized Chunking & Hardware Measurement Baselines',
    reference: 'Corpus Synthesis · pp. 388–400',
    confidence: 'Methodological Caveat',
    content:
      'Reported accuracy gains across papers vary by chunk size (256 vs. 1024 tokens) and overlap ratio, making direct cross-paper leaderboard comparisons unreliable without re-running controlled ablations.',
  },
];

export const DECISION_REPORT_DATA = {
  problemStatement:
    'Select the optimal knowledge-grounding architecture for a technical research platform processing 500+ page multi-document corpora with strict citation auditability.',
  confidenceLabel: 'Moderate-High Confidence · Simulated Heuristic Assessment',
  verifiedEvidence: [
    'Local source metadata and corpus structure map cleanly to 5 hierarchical topic tiers (pp. 1–500 simulated placeholder).',
    'Simulated Paper A & D show hybrid lexical + semantic retrieval preserves exact technical citations better than dense-only lookup.',
    'Simulated Paper B & C both confirm KV-cache memory grows linearly with raw context stuffing, raising latency on multi-user workloads.',
  ],
  simulatedRecommendations: [
    'Adopt a Hybrid Retrieval + Knowledge Graph Index architecture as the primary backbone.',
    'Use Long-Context Sparse Attention selectively for final synthesis over pre-filtered top-K sections rather than brute-forcing entire 500-page collections.',
    'Require inline page-span attribution on every generated insight before presenting decision options to users.',
  ],
  options: [
    {
      id: 'opt-1',
      name: 'Option A · Pure Long-Context Window (Stuff All Pages)',
      fit: 'Low-Medium Fit',
      pros: [
        'Zero external indexing pipeline required for small corpora (<50 pages)',
        'Captures global narrative flow without chunk boundary splits',
      ],
      cons: [
        'Susceptible to lost-in-the-middle recall drop across 500+ pages',
        'High per-query latency and compute cost; difficult to trace exact page provenance',
      ],
    },
    {
      id: 'opt-2',
      name: 'Option B · Hybrid Retrieval + Knowledge Graph Index (Recommended Demo Choice)',
      fit: 'Strong Fit',
      pros: [
        'Fast sub-second lookup across 500+ pages with exact lexical + semantic matching',
        'Supports multi-hop concept traversal and explicit page-level citation tracing',
      ],
      cons: [
        'Requires upfront chunking, graph extraction, and index maintenance pipeline',
        'Chunk boundaries can split tables if layout-aware parsing is omitted',
      ],
    },
    {
      id: 'opt-3',
      name: 'Option C · Domain Fine-Tuned Weights Only',
      fit: 'Weak Fit for Dynamic Research',
      pros: [
        'Low runtime inference overhead with internalized terminology',
        'Consistent stylistic formatting',
      ],
      cons: [
        'Cannot easily cite page numbers or update immediately when new papers arrive',
        'Higher risk of ungrounded parametric hallucinations',
      ],
    },
  ],
  limitations: [
    'All quantitative gains cited here (+16.4% recall, 3.2x vs 1.4x latency) are simulated demo figures representing typical literature patterns.',
    'Real production deployment requires benchmarking against your actual PDF/DOCX extraction quality and domain vocabulary.',
  ],
  nextSteps: [
    'Validate layout-aware PDF table & equation parsing on 5 representative domain papers.',
    'Run a controlled 20-query citation-accuracy evaluation comparing Hybrid RAG vs. Long-Context.',
    'Complete the Understanding Check quiz in Skill Analysis to confirm team alignment on trade-offs.',
  ],
};

export const QUIZ_QUESTIONS = [
  {
    id: 'q1',
    topic: 'Topic Skimming & Cognitive Load',
    question:
      'Why does KNOWFLOW AI emphasize structured topic skimming before full-text reading on a 500-page corpus?',
    options: [
      'To replace primary source reading permanently with one-line slogans',
      'To establish a manageable mental scaffold that reduces working-memory overload',
      'To increase the total word count of the research material',
      'To skip verifying citations and page references',
    ],
    correctIndex: 1,
    explanation:
      'Progressive disclosure and topic chunking help learners build a cognitive scaffold first, lowering extraneous cognitive load before diving into dense technical sections.',
  },
  {
    id: 'q2',
    topic: 'Deep Learning Architectures',
    question:
      'What primary scaling bottleneck limits standard dense self-attention on very long documents?',
    options: [
      'Quadratic O(n^2) memory and compute growth with sequence length',
      'Inability to process uppercase characters',
      'Complete lack of GPU support for matrix multiplication',
      'Fixed 10-word limit in all Transformer tokenizers',
    ],
    correctIndex: 0,
    explanation:
      'Dense self-attention computes pairwise interactions across every token pair, causing attention score matrices and KV-cache demands to scale rapidly with length.',
  },
  {
    id: 'q3',
    topic: 'Retrieval & Grounding',
    question:
      'Why is hybrid retrieval (dense embeddings + BM25 lexical matching) often preferred for scientific corpora?',
    options: [
      'It eliminates the need for any document storage',
      'It combines conceptual similarity with exact matching for acronyms, symbols, and citations',
      'It guarantees zero contradictions between different authors',
      'It disables all semantic similarity scoring',
    ],
    correctIndex: 1,
    explanation:
      'Pure semantic vectors can blur exact model codes or citation identifiers, whereas hybrid scoring preserves exact lexical hits alongside conceptual matches.',
  },
  {
    id: 'q4',
    topic: 'Research Intelligence',
    question:
      'In the simulated Research Insights corpus, what does the "Lost-in-the-Middle" phenomenon describe?',
    options: [
      'Models forgetting how to format JSON outputs',
      'Degraded recall for facts positioned in the middle 35–70% of a long context window',
      'A hardware failure in SSD storage blocks',
      'Automatic deletion of footnotes during PDF export',
    ],
    correctIndex: 1,
    explanation:
      'Empirical studies frequently show U-shaped attention recall, where information at the very start or end of a long prompt is recalled far better than middle passages.',
  },
  {
    id: 'q5',
    topic: 'Decision Intelligence',
    question:
      'What distinguishes evidence-based decision support from a plain summary?',
    options: [
      'Separating verified source references from recommendations, trade-offs, confidence, and limitations',
      'Hiding all disadvantages of the preferred option',
      'Presenting simulated estimates as guaranteed experimental proof',
      'Removing next-step actions to keep reports shorter',
    ],
    correctIndex: 0,
    explanation:
      'Decision intelligence makes assumptions, pros/cons, confidence levels, and source boundaries explicit so humans can make accountable judgments.',
  },
];

export const DEFAULT_DOCUMENTS = [
  {
    id: 'doc-demo-1',
    name: 'Attention_Scaling_and_Sparse_Routing_Survey.pdf',
    type: 'PDF',
    size: 4280320,
    uploadedAt: '2026-11-24T10:15:00Z',
    status: 'Demo Corpus Ready',
    isDemo: true,
    pages: 142,
    summaryNote: 'Simulated sample paper covering O(n^2) attention bottlenecks and block-sparse windows.',
  },
  {
    id: 'doc-demo-2',
    name: 'Hybrid_Retrieval_Grounding_Benchmarks_2026.pdf',
    type: 'PDF',
    size: 3152896,
    uploadedAt: '2026-11-25T14:30:00Z',
    status: 'Demo Corpus Ready',
    isDemo: true,
    pages: 118,
    summaryNote: 'Simulated sample paper evaluating BM25 + dense vector recall across technical citations.',
  },
  {
    id: 'doc-demo-3',
    name: 'Cognitive_Load_and_Knowledge_Graphs_Notes.docx',
    type: 'DOCX',
    size: 984120,
    uploadedAt: '2026-11-26T09:05:00Z',
    status: 'Demo Corpus Ready',
    isDemo: true,
    pages: 96,
    summaryNote: 'Simulated synthesis notes on progressive disclosure, chunking, and prerequisite graphs.',
  },
  {
    id: 'doc-demo-4',
    name: 'Multi_Hop_Contradiction_Evaluation_Draft.txt',
    type: 'TXT',
    size: 245760,
    uploadedAt: '2026-11-26T17:40:00Z',
    status: 'Demo Corpus Ready',
    isDemo: true,
    pages: 144,
    summaryNote: 'Simulated plain-text working draft analyzing open evaluation gaps.',
    previewText:
      'SIMULATED DEMO DOCUMENT EXCERPT\n\nSection 4.2: Multi-Hop Evaluation Gaps\nMost long-context benchmarks isolate single-passage retrieval. When two sources disagree on latency speedups under identical token budgets, synthesis systems must surface the contradiction alongside methodological differences rather than averaging claims.',
  },
];

export const DEFAULT_SAVED_KNOWLEDGE = [
  {
    id: 'saved-1',
    category: 'Topics',
    title: 'Topic 1: Introduction to AI & Cognitive Schema (pp. 1–45)',
    content: 'High-priority foundational reading explaining how mental models compress information overload before deep technical study.',
    source: 'Simulated Demo Corpus',
    savedAt: '2026-11-25T11:20:00Z',
  },
  {
    id: 'saved-2',
    category: 'Insights',
    title: 'Contradiction: Block-Sparse 128k Decoding Speedup',
    content: 'Paper B reports 3.2x speedup using fixed windows, whereas Paper C measures 1.4x end-to-end once routing overhead and multi-hop recall drop are counted (simulated).',
    source: 'Research Insights · Simulated',
    savedAt: '2026-11-26T08:45:00Z',
  },
  {
    id: 'saved-3',
    category: 'Graph Concepts',
    title: 'Hybrid Retrieval (RAG) → Mitigates Lost-in-the-Middle',
    content: 'Retrieving targeted lexical + semantic chunks avoids U-shaped recall drops observed in stuffed 100k+ token prompts.',
    source: 'Knowledge Graph · pp. 251–302',
    savedAt: '2026-11-26T16:10:00Z',
  },
];

export const DEFAULT_SESSIONS = [
  {
    id: 'sess-demo-2',
    title: 'Corpus Summary & Topic Skimming Map',
    prompt: 'Summarize and highlight the main topics in these documents.',
    depth: 'beginner',
    toolId: 'topic-skimming',
    activeTab: 'skimming',
    attachments: ['Attention_Scaling_and_Sparse_Routing_Survey.pdf'],
    createdAt: '2026-11-26T10:30:00Z',
  },
  {
    id: 'sess-demo-3',
    title: '3D Knowledge Graph Roadmap',
    prompt: 'Create a 3D knowledge graph linking the first topic step-by-step to the final topic.',
    depth: 'intermediate',
    toolId: 'knowledge-graph',
    activeTab: 'graph',
    attachments: [],
    createdAt: '2026-11-26T19:00:00Z',
  },
];

export const DEFAULT_LEARNING_HISTORY = [
  {
    id: 'lh-1',
    type: 'session',
    title: 'Explored Topic Skimming & Main Topic Highlights',
    detail: 'Beginner Depth · Mapped 5 priority topics (Demo)',
    timestamp: '2026-11-25T15:15:00Z',
  },
  {
    id: 'lh-3',
    type: 'graph',
    title: 'Inspected 3D Knowledge Graph Roadmap',
    detail: '3D Spatial View · Linked topics start to end',
    timestamp: '2026-11-26T18:20:00Z',
  },
];

export const INITIAL_STATE = {
  theme: 'dark',
  sidebarCollapsed: false,
  toolsPanelCollapsed: false,
  currentPage: 'home', // 'home' | 'workspace' | 'documents' | 'saved' | 'settings'
  learningDepth: 'beginner',
  selectedToolId: 'topic-skimming',
  activeWorkspaceTab: 'skimming', // 'skimming' | 'graph' | 'overview'
  graphViewMode: '3d', // '3d' | '2d'
  sessions: DEFAULT_SESSIONS,
  activeSessionId: null,
  documents: DEFAULT_DOCUMENTS,
  savedKnowledge: DEFAULT_SAVED_KNOWLEDGE,
  completedJourneySteps: ['step-1'],
  cognitiveEffortRating: 2,
  quizState: {
    answers: {},
    submitted: false,
    score: null,
    attempts: [],
  },
  learningHistory: DEFAULT_LEARNING_HISTORY,
  preferences: {
    defaultSidebarCollapsed: false,
    defaultDepth: 'beginner',
    reducedMotion: false,
    compactDensity: false,
    defaultGraph3D: true,
  },
};
