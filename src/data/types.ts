export interface Profile {
  name: string;
  headline: string;
  tagline: string;
  location: string;
  email: string;
  github: string;
  linkedin: string;
  leetcode?: string;
  photo: string;
  resume: string;
  openTo: string;
}

export interface Chapter {
  slug: string;
  place: 'before' | 'end';
  eyebrow: string;
  title: string;
  meta?: string;
  body: string[];
  shape: string;
  color: string;
  showSkills?: boolean;
  visible: boolean;
}

export interface Project {
  slug: string;
  title: string;
  subtitle: string;
  hook: string;
  body: string;
  tech: string[];
  github: string;
  live: string;
  shape: string;
  color: string;
  visible: boolean;
  /** Work experience rather than a project: shown first in the project room, and in its own part of the one-page summary. */
  experience?: boolean;
  /** Deep-dive page text: "## Heading" lines and blank-line-separated paragraphs. */
  details?: string;
  /** Same-site image path for the deep-dive page. */
  image?: string;
}

export interface Block {
  title: string;
  body: string;
  shape: string;
  color: string;
  visible: boolean;
}

export interface Beyond extends Block {
  items: { role: string; org: string }[];
}

export interface Settings {
  accent: string;
  particles: number;
  particleSize: number;
}

export interface TimelineEntry { year: string; title: string }
export interface Testimonial { quote: string; who: string }
export interface Certificate { title: string; issuer: string; url: string }
export interface GameOver { title: string; body: string }

export interface Content {
  profile: Profile;
  /** Apartment story extras (optional: older content.json files don't have them). */
  timeline?: TimelineEntry[];
  testimonials?: Testimonial[];
  certificates?: Certificate[];
  gameOver?: GameOver | null;
  education?: string;
  currently?: string;
  /** A real calendar page. Empty: the meeting link is an email. */
  meeting?: string;
  /** A line under the GitHub graph, only while it is ticked in the editor. */
  githubNote?: string;
  chapters: Chapter[];
  projects: Project[];
  skills: string[];
  github: Block;
  beyond: Beyond;
  settings: Settings;
  /** Public contact-form config (Turnstile site key), added by the Worker. */
  contact?: { turnstileSiteKey?: string };
}

/** One entry per day from `from` (always a Sunday). `levels` holds GitHub's shade, 0-4, as one digit per day. */
export interface Calendar { total: number; from: string; counts: number[]; levels: string }

export interface GithubStats {
  user: string;
  repos: number;
  stars: number;
  languages: { name: string; count: number }[];
  recent: { name: string; description: string; language: string; stars: number; url: string; pushed: string }[];
  weeks: number[];
  /** GitHub's own contribution graph, day by day. Missing if GitHub couldn't be read. */
  calendar?: Calendar;
  /** True when both the repos and the graph were read; otherwise the site tries again after a few minutes. */
  complete?: boolean;
  updated: string;
}
