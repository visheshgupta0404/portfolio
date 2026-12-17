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

export interface Content {
  profile: Profile;
  chapters: Chapter[];
  projects: Project[];
  skills: string[];
  github: Block;
  beyond: Beyond;
  settings: Settings;
}
