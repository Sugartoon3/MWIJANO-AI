
import './HomePage.css'

function ImageIcon() {
  return <svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="1.7"/><circle cx="8.5" cy="8.5" r="1.5" fill="currentColor"/><path d="m4 17 5-5 3 3 3-4 5 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
}

function VideoIcon() {
  return <svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="5" width="19" height="14" rx="3" stroke="currentColor" strokeWidth="1.7"/><path d="m10 9 5 3-5 3V9Z" fill="currentColor"/></svg>
}

function AudioIcon() {
  return <svg viewBox="0 0 24 24" fill="none"><path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
}

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
}

const tools = [
  {
    name: 'Image Studio',
    description: 'Create stunning images from simple text prompts or transform your existing photos.',
    icon: <ImageIcon />,
    tag: 'AI IMAGE GENERATION',
    color: 'cyan'
  },
  {
    name: 'Video Studio',
    description: 'Turn your ideas, images and videos into amazing AI-powered video creations.',
    icon: <VideoIcon />,
    tag: 'AI VIDEO GENERATION',
    color: 'purple'
  },
  {
    name: 'Audio Studio',
    description: 'Record, edit and produce your audio projects in one creative workspace.',
    icon: <AudioIcon />,
    tag: 'AUDIO PRODUCTION',
    color: 'pink'
  }
]

export default function HomePage({ onEnterApp = () => {}, onLogin = () => {} }) {
  const scrollToTools = () => {
    document.getElementById('ai-tools')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <main className="mw-home">
      <header className="mw-header">
        <a className="mw-brand" href="#home">
          <img className="mw-logo-image" src="/logo-ma.png" alt="MWIJANO AI Logo" />
          <span>MWIJANO<span className="mw-brand-ai"> AI</span></span>
        </a>

        <nav className="mw-nav">
          <a href="#home">Home</a>
          <a href="#ai-tools">AI Tools</a>
          <a href="#how-it-works">How it works</a>
          <a href="#about">About</a>
        </nav>

        <div className="mw-header-actions">
          <button className="mw-login" onClick={onLogin}>Log in</button>
          <button className="mw-button mw-button-small" onClick={onEnterApp}>
            Get started <ArrowIcon />
          </button>
        </div>
      </header>

      <section className="mw-hero" id="home">
        <div className="mw-hero-content">
          <div className="mw-eyebrow">
            <span className="mw-live-dot" />
            YOUR CREATIVE AI WORKSPACE
          </div>

          <h1>
            Turn your ideas<br />
            into <span className="mw-gradient-text">reality.</span>
          </h1>

          <p className="mw-hero-description">
            Create images, generate videos and produce audio with the power
            of AI. Everything you need to bring your creativity to life,
            all in one place.
          </p>

          <div className="mw-hero-actions">
            <button className="mw-button" onClick={onEnterApp}>
              Start creating <ArrowIcon />
            </button>
            <button className="mw-button-outline" onClick={scrollToTools}>
              Explore AI tools
            </button>
          </div>

          <div className="mw-hero-note">
            <span className="mw-note-icon">✦</span>
            One platform. Endless possibilities.
          </div>
        </div>

        <div className="mw-visual">
          <div className="mw-visual-glow" />
          <div className="mw-orbit mw-orbit-one" />
          <div className="mw-orbit mw-orbit-two" />

          <div className="mw-main-orb">
            <div className="mw-orb-inner">
              <img className="mw-orb-logo" src="/logo-ma.png" alt="MA Logo" />
              <span className="mw-orb-name">MWIJANO AI</span>
              <span className="mw-orb-caption">CREATE WITHOUT LIMITS</span>
            </div>
          </div>

          <div className="mw-float-card mw-float-image">
            <span className="mw-float-icon cyan"><ImageIcon /></span>
            <span><strong>Image Studio</strong><small>Create images</small></span>
            <span className="mw-float-status">✦</span>
          </div>

          <div className="mw-float-card mw-float-video">
            <span className="mw-float-icon purple"><VideoIcon /></span>
            <span><strong>Video Studio</strong><small>Generate videos</small></span>
            <span className="mw-float-status">✦</span>
          </div>

          <div className="mw-float-card mw-float-audio">
            <span className="mw-float-icon pink"><AudioIcon /></span>
            <span><strong>Audio Studio</strong><small>Create audio</small></span>
            <span className="mw-float-status">✦</span>
          </div>
        </div>
      </section>

      <section className="mw-tools-section" id="ai-tools">
        <div className="mw-section-heading">
          <span className="mw-section-label">WHAT YOU CAN CREATE</span>
          <h2>Everything you need to <span className="mw-gradient-text">create.</span></h2>
          <p>Powerful creative tools designed to turn your imagination into reality.</p>
        </div>

        <div className="mw-tools-grid">
          {tools.map((tool) => (
            <article className="mw-tool-card" key={tool.name}>
              <div className={`mw-tool-icon ${tool.color}`}>{tool.icon}</div>
              <span className="mw-tool-tag">{tool.tag}</span>
              <h3>{tool.name}</h3>
              <p>{tool.description}</p>
              <button className="mw-tool-link" onClick={onEnterApp}>
                Explore tool <ArrowIcon />
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="mw-how-section" id="how-it-works">
        <div className="mw-section-heading">
          <span className="mw-section-label">SIMPLE WORKFLOW</span>
          <h2>Create in <span className="mw-gradient-text">three steps.</span></h2>
          <p>Getting started with MWIJANO AI is simple.</p>
        </div>

        <div className="mw-steps">
          <div className="mw-step">
            <span className="mw-step-number">01</span>
            <h3>Choose your tool</h3>
            <p>Select Image Studio, Video Studio or Audio Studio.</p>
          </div>
          <div className="mw-step-line" />
          <div className="mw-step">
            <span className="mw-step-number">02</span>
            <h3>Bring your idea</h3>
            <p>Write a prompt, upload your media or start creating.</p>
          </div>
          <div className="mw-step-line" />
          <div className="mw-step">
            <span className="mw-step-number">03</span>
            <h3>Create and save</h3>
            <p>Generate your work, make changes and save your projects.</p>
          </div>
        </div>
      </section>

      <section className="mw-cta" id="about">
        <div className="mw-cta-glow" />
        <span className="mw-section-label">YOUR IDEAS DESERVE TO EXIST</span>
        <h2>Ready to create something <span className="mw-gradient-text">amazing?</span></h2>
        <p>Step into your creative workspace and start building your next idea.</p>
        <button className="mw-button" onClick={onEnterApp}>
          Get started now <ArrowIcon />
        </button>
      </section>

      <footer className="mw-footer">
        <a className="mw-brand" href="#home">
          <img className="mw-logo-image" src="/logo-ma.png" alt="MWIJANO AI Logo" />
          <span>MWIJANO<span className="mw-brand-ai"> AI</span></span>
        </a>
        <span className="mw-footer-copy">© {new Date().getFullYear()} MWIJANO AI. All rights reserved.</span>
        <a href="#home" className="mw-back-top">Back to top ↑</a>
      </footer>
    </main>
  )
}
