// Content model — content.json is generated from content/content.xlsx (source of truth).
import raw from "./content.json"

export interface Profile {
  name: string
  headline: string
  location: string
  summaryBullets: string[]
  heroTaglines: string[]
  heroPrimaryCtaLabel: string
  heroPrimaryCtaHref: string
  heroSecondaryCtaLabel: string
  heroSecondaryCtaHref: string
  resumeLabel: string
  resumeUrl: string
  footerTagline?: string
  handle?: string
  statusText?: string
}

export interface SocialLink {
  name: string
  url: string
  icon: string
  order?: number
}

export interface SkillItem {
  name: string
  category: string
  icon?: string
  order?: number
}

export interface FeaturedProject {
  title: string
  summary: string
  tags: string[]
  stack: string[]
  githubUrl?: string
  liveUrl?: string
  order?: number
}

export interface Project {
  id: string
  title: string
  oneLine: string
  description: string
  tags: string[]
  stack: string[]
  links: { github?: string; demo?: string }
  highlights: string[]
  date: string
  order?: number
  projectImageUrl?: string
}

export interface Experience {
  company: string
  role: string
  dates: string
  location: string
  bullets: string[]
  techStack: string[]
  order?: number
}

export interface Certificate {
  title: string
  issuer: string
  date: string
  credentialUrl?: string
  skillsTags: string[]
  order?: number
}

export interface ExperienceStat {
  label: string
  value: string
  description: string
  order?: number
}

export interface NavItem {
  label: string
  href: string
  visible: boolean
  order?: number
}

export interface Content {
  profile: Profile
  socialLinks: SocialLink[]
  skills: SkillItem[]
  techStack: string[]
  featuredProjects: FeaturedProject[]
  projects: Project[]
  experience: Experience[]
  certificates: Certificate[]
  contact: { email: string; location: string; availability: string; socials: SocialLink[] }
  experienceStats: ExperienceStat[]
  navItems: NavItem[]
  seo: { siteTitle: string; siteDescription: string; keywords: string[]; ogImage: string }
}

const byOrder = <T extends { order?: number }>(arr: T[]) =>
  [...arr].sort((a, b) => (a.order ?? 999) - (b.order ?? 999))

const c = raw as unknown as Content

export const content: Content = {
  ...c,
  socialLinks: byOrder(c.socialLinks),
  skills: byOrder(c.skills),
  featuredProjects: byOrder(c.featuredProjects),
  projects: byOrder(c.projects),
  experience: byOrder(c.experience),
  certificates: byOrder(c.certificates),
  experienceStats: byOrder(c.experienceStats),
  navItems: byOrder(c.navItems.filter((n) => n.visible)),
}
