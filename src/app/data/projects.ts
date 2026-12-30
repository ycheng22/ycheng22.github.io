import { Project, ProjectGroup } from './types';

export const PROJECT_GROUPS: Record<ProjectGroup, string> = {
  project: 'AI projects',
  lab: 'Hands-on labs',
};

// Numbers come from each repo's README; update them together.
export const PROJECTS: Project[] = [
  {
    name: 'ShopRank',
    group: 'project',
    tagline: 'Hybrid search and reranking',
    summary: 'Multilingual product search: BM25 and dense retrieval, fused, then reranked by a cross-encoder.',
    image: '/img/projects/shoprank.webp',
    status: 'live',
    readings: [
      { label: 'NDCG@10', value: '0.417 → 0.581', delta: '+39%' },
      { label: 'MRR@10', value: '0.662 → 0.794' },
    ],
    stack: ['BGE-M3', 'pgvector', 'Cross-encoder', 'FastAPI'],
    repo: 'https://github.com/ycheng22/ShopRank',
    demo: 'https://shoprank.vectorlab.me',
  },
  {
    name: 'TripHub',
    group: 'project',
    tagline: 'Multimodal LLM travel app',
    summary: 'Snap a flight ticket and get the whole trip as a timeline, with reminders and live airport status.',
    image: '/img/projects/triphub.webp',
    status: 'live',
    readings: [
      { label: 'Ticket scan', value: 'photo → flight fields' },
      { label: 'Live data', value: 'weather, FAA status' },
    ],
    stack: ['Flutter', 'FastAPI', 'Gemini', 'Cloud Run'],
    repo: 'https://github.com/ycheng22/Trip-Hub',
    demo: 'https://triphub.vectorlab.me',
  },
  {
    name: 'doc-parser',
    group: 'project',
    tagline: 'Financial document understanding',
    summary: 'Reads everyday financial documents and answers questions, with a confidence and a source for each.',
    image: '/img/projects/doc-parser.webp',
    status: 'live',
    readings: [
      { label: 'Baseline', value: '617 / 620 fields' },
      { label: 'Cost', value: '$0.0005 / document' },
    ],
    stack: ['Python', 'OCR', 'LLM', 'Playwright'],
    repo: 'https://github.com/ycheng22/doc-parser',
    demo: 'https://docparser.vectorlab.me',
  },
  {
    name: 'local-llm-lab',
    group: 'lab',
    tagline: 'Post-training a 2B model',
    summary: 'Five post-training methods compared on Qwen3.5-2B for verified code, all on free Kaggle GPUs.',
    image: '/img/projects/local-llm-lab.webp',
    readings: [
      { label: 'MBPP+ Pass@1', value: '43.0% → 53.5%', delta: '+10.5 pt' },
      { label: 'Compute', value: '47.5 T4 GPU-hours' },
    ],
    stack: ['GRPO', 'LoRA', 'TRL', 'Distillation'],
    repo: 'https://github.com/ycheng22/local-llm-lab',
    post: '/blog/llm_01_inside_local_llm_lab',
  },
  {
    name: 'hands-on-vLLM',
    group: 'lab',
    tagline: 'LLM serving on one 8 GB GPU',
    summary: 'How much real traffic one consumer GPU can serve under production latency targets, and why.',
    image: '/img/projects/hands-on-vllm.webp',
    readings: [
      { label: 'Throughput', value: '14.9 → 478 tok/s', delta: '32×' },
      { label: '4-bit Qwen3-4B', value: '98.7% of FP16' },
    ],
    stack: ['vLLM', 'GPTQ', 'GuideLLM', 'CUDA'],
    repo: 'https://github.com/ycheng22/hands-on-vLLM',
    post: '/blog/vllm_01_inside_hands_on_vllm',
  },
  {
    name: 'RAG-lab',
    group: 'lab',
    tagline: 'RAG from scratch to production',
    summary: 'A notebook series from 40 lines of Python to an evaluated, defended FastAPI service and an agent.',
    image: '/img/projects/rag-lab.webp',
    readings: [
      { label: 'Notebooks', value: '13' },
      { label: 'Cost to run all', value: '≈ $0.02' },
    ],
    stack: ['LangChain', 'LangGraph', 'RAGAS', 'pgvector'],
    repo: 'https://github.com/ycheng22/RAG-lab',
    post: '/blog/rag_01_inside_rag_lab',
  },
];
