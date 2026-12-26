import { useEffect, useLayoutEffect, useRef } from 'react'
import github from './icons/github.png'
import huggingface from './icons/huggingface.png'
import linkedin from './icons/linkedin.png'
import resume from '../assets/resume/FranciscoRamirez.pdf'
import './Landing.css'

const EMAIL = 'franciscojramirezreyna@gmail.com'

const PROFILES = [
  { name: 'GitHub', url: 'https://github.com/framirez64', icon: github },
  { name: 'LinkedIn', url: 'https://www.linkedin.com/in/francisco-ram%C3%ADrez-7482082bb/', icon: linkedin },
  { name: 'Hugging Face', url: 'https://huggingface.co/frank277', icon: huggingface },
]

/**
 * The landing page: six places on one scroll, over a landscape that wears down from mountains to prairie.
 * The words are here; `world.js` draws the land behind them, places them, and shows the section that is on.
 * React renders this once and never again, so `world.js` may set classes on it and add its own copies.
 */
function Landing() {
  const root = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    document.documentElement.classList.add('landing-open')
    if (['', '#home'].includes(location.hash)) root.current?.classList.add('greeting')
    return () => document.documentElement.classList.remove('landing-open')
  }, [])

  useEffect(() => {
    let gone = false
    let stop: (() => void) | undefined
    const start = async () => {
      // Loading world.js carves the land, which holds the page up for a second or so. Let the name appear first.
      await document.fonts.load('80px "Landing Poiret"').catch(() => {})
      await new Promise((painted) => setTimeout(painted, 50))
      if (gone) return
      const { startWorld } = await import('./world.js')
      if (!gone && root.current) stop = startWorld(root.current)
    }
    start()
    return () => {
      gone = true
      stop?.()
    }
  }, [])

  return (
    <div className="landing" ref={root}>
      <canvas className="scene" aria-hidden="true" />
      <canvas className="grain" aria-hidden="true" />
      <div className="layer night head">
        <div className="page">
          <a className="brand" href="#home">Francisco Ramirez</a>
          <nav aria-label="Main">
            <a href="#about">About</a>
            <a href="#expertise">Expertise</a>
            <a href="#skills">Skills</a>
            <a href="#projects">Projects</a>
            <a href="#contact">Contact</a>
          </nav>
        </div>
      </div>
      <div className="layer night now">
        <div className="page">
          <section className="panel hello" data-k="5" tabIndex={-1} aria-label="Francisco Ramirez">
            <h1><span>Francisco{' '}</span><span>Ramirez</span></h1>
            <p>AI engineer · Omaha, NE</p>
          </section>
          <section className="panel" data-k="0" tabIndex={-1} aria-labelledby="about-title">
            <h2 id="about-title">About</h2>
            <p className="lead">A bilingual computer scientist with roots in Mexico and a home in the Midwest.</p>
            <dl>
              <div><dt>Studied</dt><dd>B.S. in Computer Science, concentration in Artificial Intelligence. University of Nebraska Omaha, 2025.</dd></div>
              <div><dt>Speaks</dt><dd>English and Spanish. Learning French and German.</dd></div>
              <div><dt>Off the clock</dt><dd>Rock climbing, working out, and reading about AI.</dd></div>
            </dl>
          </section>
          <section className="panel" data-k="1" tabIndex={-1} aria-labelledby="expertise-title">
            <h2 id="expertise-title">Expertise</h2>
            <p className="lead">The questions and technical domains I keep returning to.</p>
            <dl>
              <div><dt>Evaluation</dt><dd>Benchmarking open language models: LLaMA, DeepSeek, Mistral.</dd></div>
              <div><dt>Reasoning</dt><dd>Knowledge representation and Answer Set Programming.</dd></div>
              <div><dt>Local AI</dt><dd>Systems that run on your own machine and keep your data there.</dd></div>
            </dl>
          </section>
          <section className="panel" data-k="2" tabIndex={-1} aria-labelledby="skills-title">
            <h2 id="skills-title">Skills</h2>
            <p className="lead">The tools and foundations I use to turn ideas into working systems.</p>
            <dl>
              <div><dt>Languages</dt><dd>Python, C, Java, JavaScript, TypeScript</dd></div>
              <div><dt>Web</dt><dd>React, Tailwind CSS, Django, Tomcat, SQLite, MySQL</dd></div>
              <div><dt>AI</dt><dd>PyTorch, TensorFlow, CUDA, Jupyter</dd></div>
              <div><dt>Systems</dt><dd>Linux, Docker, AWS, Firebase</dd></div>
            </dl>
          </section>
          <section className="panel" data-k="3" tabIndex={-1} aria-labelledby="projects-title">
            <h2 id="projects-title">Projects</h2>
            <p className="lead">Each project starts with a question and becomes something you can use.</p>
            <dl>
              <div><dt>Eidolon</dt><dd>An AI assistant that plans around your goals. No email or phone number, just a private key.</dd></div>
              <div><dt>Eidolon Desktop</dt><dd>AI that runs on your own Windows computer, so conversations stay private.</dd></div>
              <div><dt>HalGPT</dt><dd>The voice of HAL 9000, cloned for a text-to-speech app.</dd></div>
            </dl>
          </section>
          <section className="panel" data-k="4" tabIndex={-1} aria-labelledby="contact-title">
            <h2 id="contact-title">Contact</h2>
            <p className="lead">Get in touch, or see more of my work.</p>
            <dl>
              <div><dt>Email</dt><dd><a href={`mailto:${EMAIL}`}>{EMAIL}</a></dd></div>
              <div><dt>Résumé</dt><dd><a href={resume} target="_blank" rel="noopener noreferrer">Open the PDF</a></dd></div>
            </dl>
            <ul className="profiles">
              {PROFILES.map(({ name, url, icon }) => (
                <li key={name}>
                  <a href={url} target="_blank" rel="noopener noreferrer"><img src={icon} alt="" width="56" height="56" />{name}</a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <div className="tall" aria-hidden="true" />
      <div className="track" aria-hidden="true">
        <div id="home" />
        <div id="about" />
        <div id="expertise" />
        <div id="skills" />
        <div id="projects" />
        <div id="contact" />
      </div>
    </div>
  )
}

export default Landing
