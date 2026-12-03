import { useEffect, useRef, useState, type RefObject } from 'react'
import { mountField } from './field'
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
 * Cycles the field through the fonts above (Shift+click goes back). It writes
 * straight onto the root element and keeps its state to itself, so picking a
 * font never re-renders RelationshipField or touches the running animation.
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

/** The page tiles under the name; `key` picks the layer content in field.ts.
 *  Captions match each page's subheading there. */
const PAGES = [
  { key: 'about', label: 'About', caption: 'Background & perspective' },
  { key: 'expertise', label: 'Expertise', caption: 'Research & domains' },
  { key: 'skills', label: 'Skills', caption: 'Languages & tools' },
  { key: 'projects', label: 'Projects', caption: 'Selected work' },
]

/**
 * Landing page: the name, the page boxes beneath it, and the layer each box opens.
 * React renders only the static markup; field.ts fills and animates the layer
 * directly on the DOM (see the note there).
 */
export default function RelationshipField() {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => mountField(rootRef.current!), [])

  return (
    <div className="relationship-field" ref={rootRef}>
      <div id="field">
        <div className="center">
          <h1>Francisco Ramirez</h1>
          <p>AI engineer · Omaha, NE</p>
          <nav className="page-boxes" aria-label="Main pages">
            {PAGES.map((p, i) => (
              <button key={p.key} className="page-box" data-page={p.key}>
                <span className="page-box-top" aria-hidden="true">
                  <span className="page-box-num">{String(i + 1).padStart(2, '0')}</span>
                  <svg className="page-box-arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 11 11 5M6 5h5v5" />
                  </svg>
                </span>
                <span className="page-box-label">{p.label}</span>
                <span className="page-box-caption">{p.caption}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>
      <section id="layer" aria-live="polite">
        <div className="layer-head">
          <div>
            <div className="kicker" id="layerKicker">Layer / 01</div>
          </div>
          <button className="close" id="close">← RETURN TO FIELD</button>
        </div>
        <div className="layer-body">
          <div>
            <h2 id="layerTitle">Research</h2>
            <p className="desc" id="layerDesc"></p>
            <div className="pills" id="pills"></div>
          </div>
          <aside className="details">
            <h3 id="detailTitle">Inside this layer</h3>
            <div id="detailCopy"></div>
          </aside>
        </div>
      </section>
      <FontSwitch rootRef={rootRef} />
      <div id="fly" aria-hidden="true"></div>
    </div>
  )
}
