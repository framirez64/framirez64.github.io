import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import './RelationshipField.css'

/** Fonts from Franp/fonts and src/assets/fonts (declared in RelationshipField.css).
 *  Text fonts replace Inter/Arial, mono fonts replace the monospace labels. */
const FONTS: { label: string; sans?: string; mono?: string }[] = [
  { label: 'Original' },
  { label: 'Archivo', sans: '"RF Archivo", Arial, sans-serif' },
  { label: 'Jost', sans: '"RF Jost", Arial, sans-serif' },
  { label: 'Poiret One', sans: '"RF Poiret One", Arial, sans-serif' },
  { label: 'Solway', sans: '"RF Solway", Arial, sans-serif' },
  { label: 'Roboto Mono', mono: '"RF Roboto Mono", monospace' },
  { label: 'White Rabbit', mono: '"RF White Rabbit", monospace' },
]

/**
 * Cycles the page through the fonts above (Shift+click goes back). It writes
 * straight onto the root element and keeps its state to itself, so picking a
 * font never re-renders the page.
 */
function FontSwitch({ rootRef }: { rootRef: RefObject<HTMLDivElement | null> }) {
  const [index, setIndex] = useState(0)
  const font = FONTS[index]

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    root.toggleAttribute('data-sans', !!font.sans)
    root.toggleAttribute('data-mono', !!font.mono)
    root.style.setProperty('--rf-sans', font.sans ?? null)
    root.style.setProperty('--rf-mono', font.mono ?? null)
  }, [rootRef, font])

  return (
    <button
      className="font-switch"
      aria-label={`Preview font: ${font.label}. Click for the next font.`}
      onClick={(e) => setIndex((i) => (i + (e.shiftKey ? FONTS.length - 1 : 1)) % FONTS.length)}
    >
      Aa · {font.label}
      {font.sans ? ' · text' : font.mono ? ' · labels' : ''}
    </button>
  )
}

/** Each section takes one band of the spectrum. `c` is the bright band colour for
 *  bars and borders; `ink` is a deeper shade of it that stays readable as text on cream. */
type Section = {
  id: string
  title: string
  desc: string
  tags: string[]
  sub: string
  detail: string
  c: string
  ink: string
}

const tint = (s: Section) => ({ '--c': s.c, '--c-ink': s.ink }) as CSSProperties

/** The sections further down the page; the links under the name jump to them by id. */
const SECTIONS: Section[] = [
  {
    id: 'about',
    c: '#d9442b',
    ink: '#b8361f',
    title: 'About',
    desc: 'The person behind the work: background, education, and the interests that shape how I think.',
    tags: ['México', 'Omaha', 'español', 'English', 'UNO · CS'],
    sub: 'Background & perspective',
    detail:
      'A bilingual computer scientist with roots in Mexico and a home in the Midwest. My path brings together curiosity about people, language, and technology.',
  },
  {
    id: 'expertise',
    c: '#1d8fd6',
    ink: '#11689f',
    title: 'Expertise',
    desc: 'The questions and technical domains I keep returning to.',
    tags: ['LLM evals', 'benchmarks', 'local AI', 'privacy-first'],
    sub: 'Research & domains',
    detail:
      'AI and language-model evaluation, knowledge representation, formal reasoning, and local-first intelligent systems.',
  },
  {
    id: 'skills',
    c: '#8dc63f',
    ink: '#4d7f17',
    title: 'Skills',
    desc: 'The tools and foundations I use to turn ideas into working systems.',
    tags: ['Python', 'C', 'React', 'Deutsch', 'français'],
    sub: 'Languages & tools',
    detail:
      'Programming, application development, model experimentation, and the ability to move between technical and human contexts.',
  },
  {
    id: 'projects',
    c: '#e83a8c',
    ink: '#b51f66',
    title: 'Projects',
    desc: 'Experiments, applications, and research translated into tangible work.',
    tags: ['Eidolon', 'HalGPT', 'desktop app', 'GitHub', 'consulting'],
    sub: 'Selected work',
    detail:
      'A selected collection of AI experiments and software projects. Each project starts with a question and becomes something you can inspect, test, or use.',
  },
]

/**
 * Landing page: the name with links beneath it, and one section per link further
 * down the same page. The links are plain #fragment anchors, so the browser does the
 * scrolling (smoothly, unless reduced motion is on) and moves focus to the section.
 */
export default function RelationshipField() {
  const rootRef = useRef<HTMLDivElement>(null)

  // Arriving at /#skills: the section didn't exist yet when the browser looked for it.
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1))
    if (id) rootRef.current?.querySelector(`[id="${CSS.escape(id)}"]`)?.scrollIntoView()
  }, [])

  return (
    <div className="relationship-field" ref={rootRef}>
      <header className="hero" id="top">
        <h1>Francisco Ramirez</h1>
        <p>AI engineer · Omaha, NE</p>
        <div className="spectrum" aria-hidden="true" />
        <nav className="jump-links" aria-label="Sections">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} style={tint(s)}>
              {s.title}
            </a>
          ))}
        </nav>
      </header>

      {SECTIONS.map((s, i) => (
        <section key={s.id} id={s.id} className="section" style={tint(s)} aria-labelledby={`${s.id}-title`}>
          <div>
            <div className="kicker">
              {String(i + 1).padStart(2, '0')} · {s.title}
            </div>
            <h2 id={`${s.id}-title`}>{s.title}</h2>
            <p className="desc">{s.desc}</p>
            <div className="pills">
              {s.tags.map((t) => (
                <span key={t} className="pill">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <aside className="details">
            <h3>{s.sub}</h3>
            <p>{s.detail}</p>
          </aside>
        </section>
      ))}

      <footer className="page-foot">
        <a href="#top">Back to top ↑</a>
      </footer>

      <FontSwitch rootRef={rootRef} />
    </div>
  )
}
