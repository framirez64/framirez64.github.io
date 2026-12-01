import { useEffect, useRef } from 'react'
import { mountField } from './field'
import './RelationshipField.css'

/**
 * Landing page: the relationship field. React renders only the static markup;
 * field.ts drives everything else directly on the DOM (see the note there).
 */
export default function RelationshipField() {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => mountField(rootRef.current!), [])

  return (
    <div className="relationship-field" ref={rootRef}>
      <div id="field">
        <header className="top">
          <span>Embedding space · 2-D projection</span>
          <nav className="links main-nav" aria-label="Main pages">
            <a href="#about" data-page="about">ABOUT</a>
            <a href="#expertise" data-page="expertise">EXPERTISE</a>
            <a href="#skills" data-page="skills">SKILLS</a>
            <a href="#projects" data-page="projects">PROJECTS</a>
          </nav>
        </header>
        <div id="dots"></div>
        <div className="center">
          <h1>Francisco Ramirez</h1>
          <p>AI engineer · Omaha, NE</p>
        </div>
        <div className="hint">Select a point to gather its related tags · Esc to return</div>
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
      <div id="fly" aria-hidden="true"></div>
    </div>
  )
}
