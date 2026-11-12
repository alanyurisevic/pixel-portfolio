// Shared placeholder content. Both themes read from here, so real copy only
// has to be written once. Swap these out when the design direction is picked.

export const profile = {
  name: 'Alan',
  role: 'Front-End Developer',
  tagline: 'I build fast, polished websites from Figma to production.',
  about: [
    'Front-end developer at a creative agency, turning designs into sites people actually enjoy using.',
    'Most days that means Drupal, WordPress and Webflow builds: custom themes, components, and motion that feels right.',
  ],
  email: 'hello@example.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
  ],
}

export const projects = [
  { title: 'Project One', stack: 'WordPress · Custom theme · SCSS', blurb: 'Placeholder: a marketing site built from a full Figma design system.' },
  { title: 'Project Two', stack: 'Webflow · Interactions', blurb: 'Placeholder: a product microsite with scroll-driven animation.' },
  { title: 'Project Three', stack: 'Drupal 11 · Paragraphs · Bootstrap 5', blurb: 'Placeholder: a component-based CMS build editors can run themselves.' },
  { title: 'Project Four', stack: 'Three.js · React', blurb: 'Placeholder: an experimental 3D landing page.' },
]

export const skills = [
  { group: 'Core', items: ['HTML', 'CSS / SCSS', 'JavaScript', 'TypeScript', 'React'] },
  { group: 'CMS', items: ['Drupal', 'WordPress', 'Webflow'] },
  { group: 'Craft', items: ['Figma to code', 'Animation', 'Accessibility', 'Performance'] },
]

/** The five stops on the journey, in scroll order. */
export const SECTIONS = ['home', 'about', 'projects', 'skills', 'contact'] as const
export type SectionId = (typeof SECTIONS)[number]
