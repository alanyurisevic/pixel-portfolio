import { profile, projects, skills, type SectionId } from '../content'

/** The real HTML content for each stop. Themes only change how it looks. */
export function SectionContent({ id, headingId, narration }: { id: SectionId; headingId: string; narration: string }) {
  const Narration = <p className="narration">{narration}</p>
  switch (id) {
    case 'home':
      return (
        <>
          <h1 id={headingId}>{profile.name}</h1>
          <p className="role">{profile.role.toUpperCase()}</p>
          {Narration}
          <p>{profile.tagline}</p>
          <p className="scroll-hint" aria-hidden="true">SCROLL TO BEGIN ▼</p>
        </>
      )
    case 'about':
      return (
        <>
          <h2 id={headingId}>About</h2>
          {Narration}
          {profile.about.map((p) => <p key={p}>{p}</p>)}
        </>
      )
    case 'projects':
      return (
        <>
          <h2 id={headingId}>Projects</h2>
          {Narration}
          <ul className="cards">
            {projects.map((p) => (
              <li className="card" key={p.title}>
                <h3>{p.title}</h3>
                <p className="stack">{p.stack}</p>
                <p>{p.blurb}</p>
              </li>
            ))}
          </ul>
        </>
      )
    case 'skills':
      return (
        <>
          <h2 id={headingId}>Skills</h2>
          {Narration}
          {skills.map((g) => (
            <div className="skill-group" key={g.group}>
              <h3>{g.group}</h3>
              <ul className="chips">{g.items.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
          ))}
        </>
      )
    case 'contact':
      return (
        <>
          <h2 id={headingId}>Contact</h2>
          {Narration}
          <p>Have a project in mind, or just want to say hi?</p>
          <ul className="links">
            <li><a className="btn" href={`mailto:${profile.email}`}>Email me</a></li>
            {profile.links.map((l) => (
              <li key={l.label}><a className="btn" href={l.href} rel="noopener">{l.label}</a></li>
            ))}
          </ul>
        </>
      )
  }
}
