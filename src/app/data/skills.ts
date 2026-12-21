import { SkillCategory } from './types';

export const SKILLS: SkillCategory[] = [
  {
    title: 'LLM & Agents',
    color: 'from-pink-500 to-rose-600',
    icon: [
      'm12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z',
    ],
    items: [
      'OpenAI API',
      'Claude Agent SDK',
      'LangGraph',
      'LangChain',
      'CrewAI',
      'MCP servers',
      'AI agents & skills',
      'RAG',
      'Prompt engineering',
      'vLLM',
      'PyTorch',
      'Scikit-learn',
      'NLP',
      'GRPO',
      'LoRA',
    ],
  },
  {
    title: 'AI Tools & Languages',
    color: 'from-blue-500 to-blue-600',
    icon: ['m16 18 6-6-6-6', 'm8 6-6 6 6 6'],
    items: ['Claude Code', 'Cursor', 'Qodo', 'Endor Labs', 'Python', 'C#', 'TypeScript', 'SQL'],
  },
  {
    title: 'Cloud & DevOps',
    color: 'from-purple-500 to-purple-600',
    icon: [
      'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z',
      'M22 10a3 3 0 0 0-3-3h-2.207a5.502 5.502 0 0 0-10.702.5',
    ],
    items: [
      'AWS ECS',
      'AWS Lambda',
      'Step Functions',
      'CloudFormation',
      'CloudWatch',
      'GCP Cloud Run',
      'Docker',
      'GitHub Actions',
      'JFrog Artifactory',
      'OpenTelemetry',
      'Playwright',
    ],
  },
  {
    title: 'Databases',
    color: 'from-orange-500 to-orange-600',
    icon: [
      'M21 5c0 1.7-4 3-9 3S3 6.7 3 5s4-3 9-3 9 1.3 9 3Z',
      'M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5',
      'M3 12c0 1.7 4 3 9 3s9-1.3 9-3',
    ],
    items: ['PostgreSQL / pgvector', 'MySQL', 'DynamoDB', 'Redshift', 'Redis'],
  },
  {
    title: 'Backend & Frontend',
    color: 'from-green-500 to-green-600',
    icon: ['m12 2 10 5-10 5L2 7Z', 'm2 12 10 5 10-5', 'm2 17 10 5 10-5'],
    items: [
      'FastAPI',
      'Pydantic',
      '.NET Core',
      'Entity Framework',
      'REST APIs',
      'GraphQL',
      'Node.js',
      'Angular',
      'Next.js',
      'Micro-frontends',
    ],
  },
  {
    title: 'Retrieval & Evaluation',
    color: 'from-sky-500 to-cyan-600',
    icon: ['M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z', 'm21 21-4.3-4.3'],
    items: ['Hybrid search', 'Embeddings', 'Reranking', 'Cross-lingual', 'NDCG / MRR', 'LLM evals'],
  },
];

export const SKILL_DOMAIN =
  'Auto finance and consumer lending: loan servicing, payments, collections, credit risk, compliance';

const DEVICON = 'https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons';

const LOBE = 'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@1.107.0/icons';
const SIMPLE = 'https://cdn.jsdelivr.net/npm/simple-icons@16.40.0/icons';
const SVG_LOGOS =
  'https://cdn.jsdelivr.net/gh/gilbarbara/logos@875d71c5a8e4aa90a33f8b3ea15b8945de9cc183/logos';

/** Icons drawn as a single black glyph; inverted in the dark theme so they stay visible. */
export const SKILL_ICONS_MONO = new Set(['OpenAI API', 'MCP servers', 'Cursor', 'Qodo', 'Pydantic', 'Next.js']);

/** Pill icons, keyed by the item text in SKILLS. Items without an entry show text only. */
export const SKILL_ICONS: Record<string, string> = {
  'OpenAI API': `${LOBE}/openai.svg`,
  'Claude Agent SDK': `${LOBE}/claude-color.svg`,
  LangGraph: `${LOBE}/langgraph-color.svg`,
  LangChain: `${LOBE}/langchain-color.svg`,
  CrewAI: `${LOBE}/crewai-color.svg`,
  'MCP servers': `${LOBE}/mcp.svg`,
  vLLM: `${LOBE}/vllm-color.svg`,
  PyTorch: `${DEVICON}/pytorch/pytorch-original.svg`,
  'Scikit-learn': `${DEVICON}/scikitlearn/scikitlearn-original.svg`,
  'Claude Code': `${LOBE}/claudecode-color.svg`,
  Cursor: `${LOBE}/cursor.svg`,
  Qodo: `${SIMPLE}/qodo.svg`,
  Python: `${DEVICON}/python/python-original.svg`,
  'C#': `${DEVICON}/csharp/csharp-original.svg`,
  TypeScript: `${DEVICON}/typescript/typescript-original.svg`,
  FastAPI: `${DEVICON}/fastapi/fastapi-original.svg`,
  Pydantic: `${SIMPLE}/pydantic.svg`,
  '.NET Core': `${DEVICON}/dotnetcore/dotnetcore-original.svg`,
  GraphQL: `${DEVICON}/graphql/graphql-plain.svg`,
  'Node.js': `${DEVICON}/nodejs/nodejs-original.svg`,
  Angular: `${DEVICON}/angular/angular-original.svg`,
  'Next.js': `${DEVICON}/nextjs/nextjs-original.svg`,
  'PostgreSQL / pgvector': `${DEVICON}/postgresql/postgresql-original.svg`,
  MySQL: `${DEVICON}/mysql/mysql-original.svg`,
  DynamoDB: `${SVG_LOGOS}/aws-dynamodb.svg`,
  Redshift: `${SVG_LOGOS}/aws-redshift.svg`,
  Redis: `${DEVICON}/redis/redis-original.svg`,
  'AWS ECS': `${SVG_LOGOS}/aws-ecs.svg`,
  'AWS Lambda': `${SVG_LOGOS}/aws-lambda.svg`,
  'Step Functions': `${SVG_LOGOS}/aws-step-functions.svg`,
  CloudFormation: `${SVG_LOGOS}/aws-cloudformation.svg`,
  CloudWatch: `${SVG_LOGOS}/aws-cloudwatch.svg`,
  'GCP Cloud Run': `${SVG_LOGOS}/google-cloud-run.svg`,
  Docker: `${DEVICON}/docker/docker-original.svg`,
  'GitHub Actions': `${DEVICON}/githubactions/githubactions-original.svg`,
  'JFrog Artifactory': `${SVG_LOGOS}/jfrog.svg`,
  OpenTelemetry: `${DEVICON}/opentelemetry/opentelemetry-original.svg`,
  Playwright: `${DEVICON}/playwright/playwright-original.svg`,
};
