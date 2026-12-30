// Shapes of the content shown on the home page (data lives in the sibling files)

export interface Profile {
  name: string;
  headline: string;
  tagline: string;
  credentials: string[];
  heroMetrics: string[];
  links: { linkedIn: string; github: string };
}

export type ProjectGroup = 'project' | 'lab';

/** One measured result on a project card, e.g. NDCG@10 0.417 → 0.581 (+39%) */
export interface ProjectReading {
  label: string;
  value: string;
  delta?: string;
}

export interface Project {
  name: string;
  group: ProjectGroup;
  tagline: string;
  summary: string;
  image: string; // 16:9 preview under /img/projects
  status?: 'live' | 'in-progress';
  readings: ProjectReading[];
  stack: string[];
  repo: string;
  demo?: string;
  post?: string; // in-site blog route; makes the whole card open the post
}

export interface Experience {
  company: string;
  role: string;
  period: string;
  highlights: string[]; // may contain <b>…</b>; rendered via [innerHTML]
  tags: string[];
  icon: 'work' | 'research' | 'intern';
  logo?: string;
}

export interface SkillGroup {
  title: string;
  skills: string[];
}

export interface Education {
  school: string;
  degree: string;
  period: string;
  location?: string;
  logo?: string;
  note?: string;
}

export interface Certification {
  name: string;
  issuer: string;
  status: 'Certified' | 'Passed';
  image?: string;
}


export interface SkillCategory {
  title: string;
  /** Tailwind gradient stops for the icon tile */
  color: string;
  /** SVG path data on a 24×24 viewBox */
  icon: string[];
  items: string[];
}
