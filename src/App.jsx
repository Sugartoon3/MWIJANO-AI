
import { useEffect, useState } from 'react'
import './App.css'
import HomePage from './HomePage'
import AudioStudio from './AudioStudio'
import ImageStudio from './ImageStudio'
import VideoStudio from './VideoStudio'
import AdminDashboard from './AdminDashboard'

function App() {
  const [showHome, setShowHome] = useState(true)
  const [activeView, setActiveView] = useState('dashboard')
  const [notice, setNotice] = useState('')

  const [scenes] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('mwijano-ai-scenes') || 'null')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })

  const [projects, setProjects] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('mwijano-ai-projects') || '[]')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })

  const [searchProject, setSearchProject] = useState('')
  const [topbarPanel, setTopbarPanel] = useState('')
  const [appTheme, setAppTheme] = useState('dark')
  const [appLanguage, setAppLanguage] = useState('sw')
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [defaultAIModel, setDefaultAIModel] = useState('MWIJANO AI')

  useEffect(() => {
    localStorage.setItem('mwijano-ai-projects', JSON.stringify(projects))
  }, [projects])

  // PUBLIC HOME PAGE
  if (showHome) {
    return (
      <HomePage
        onEnterApp={() => {
          setActiveView('dashboard')
          setShowHome(false)
        }}
        onLogin={() => {
          setActiveView('dashboard')
          setShowHome(false)
        }}
      />
    )
  }

  return (
    <div className={`app-shell dashboard-layout view-${activeView}`}>

      <aside className="dashboard-sidebar">
        <a
          className="brand"
          href="#dashboard"
          onClick={event => {
            event.preventDefault()
            setActiveView('dashboard')
          }}
        >
          <span className="brand-mark">M</span>
          <span>MWIJANO<span className="brand-ai"> AI</span></span>
        </a>

        <div className="dashboard-sidebar-menu">
          <button
            type="button"
            className={activeView === 'dashboard' ? 'active' : ''}
            onClick={() => setActiveView('dashboard')}
          >
            ⌂ <span>Dashboard</span>
          </button>

          <button
            type="button"
            className={activeView === 'video' ? 'active' : ''}
            onClick={() => setActiveView('video')}
          >
            ▶ <span>Video Studio</span>
          </button>

          <button
            type="button"
            className={activeView === 'image' ? 'active' : ''}
            onClick={() => setActiveView('image')}
          >
            ▧ <span>Image Studio</span>
          </button>

          <button
            type="button"
            className={activeView === 'audio' ? 'active' : ''}
            onClick={() => setActiveView('audio')}
          >
            ♫ <span>Audio Studio</span>
          </button>

          <button
            type="button"
            className={activeView === 'projects' ? 'active' : ''}
            onClick={() => setActiveView('projects')}
          >
            ▤ <span>My Projects</span>
          </button>

          <button
            type="button"
            className={activeView === 'library' ? 'active' : ''}
            onClick={() => setActiveView('library')}
          >
            ▣ <span>Media Library</span>
          </button>

          <div className="sidebar-menu-divider" />

          <button
            type="button"
            className={`admin-sidebar-link ${activeView === 'admin' ? 'active' : ''}`}
            onClick={() => {
              setActiveView('admin')
              setTopbarPanel('')
            }}
          >
            <span className="admin-sidebar-icon">⚙</span>
            <span>Admin Dashboard</span>
          </button>
        </div>

        <div className="sidebar-account">
          <div className="account-avatar">M</div>

          <div className="account-info">
            <strong>Mtumiaji</strong>
            <span>Akaunti yangu</span>
          </div>

          <details className="account-dropdown">
            <summary className="account-menu">⋯</summary>

            <div className="account-dropdown-menu">
              <div className="account-menu-heading">Akaunti yangu</div>

              <button
                type="button"
                onClick={() => setNotice('Taarifa za akaunti zitaongezwa baadaye.')}
              >
                👤 Wasifu wangu
              </button>

              <button
                type="button"
                onClick={() => setNotice('Umetumia toleo la majaribio la MWIJANO AI.')}
              >
                ℹ Kuhusu MWIJANO AI
              </button>
            </div>
          </details>
        </div>
      </aside>

      <div className="dashboard-workspace">

        {activeView !== 'admin' && (
          <header className="topbar">

            <a
              className="brand"
              href="#home"
              onClick={event => {
                event.preventDefault()
                setActiveView('dashboard')
              }}
            >
              <span className="brand-mark">M</span>
              <span>MWIJANO<span className="brand-ai"> AI</span></span>
            </a>

            <nav className="navigation">
              <a
                href="#home"
                onClick={event => {
                  event.preventDefault()
                  setActiveView('dashboard')
                }}
              >
                Gundua
              </a>

              <a
                href="#studio"
                onClick={event => {
                  event.preventDefault()
                  setActiveView('image')
                }}
              >
                Picha AI
              </a>

              <a
                href="#studio"
                onClick={event => {
                  event.preventDefault()
                  setActiveView('video')
                }}
              >
                Video AI
              </a>

              <a
                href="#studio"
                onClick={event => {
                  event.preventDefault()
                  setActiveView('audio')
                }}
              >
                Sauti AI
              </a>

              <a
                href="#gallery"
                onClick={event => event.preventDefault()}
              >
                Mifano
              </a>
            </nav>

            <div className="topbar-actions">

              <button
                type="button"
                className="topbar-icon"
                title="Unda mpya"
                aria-label="Unda mpya"
                onClick={() => setTopbarPanel(topbarPanel === 'create' ? '' : 'create')}
              >
                ＋
              </button>

              <button
                type="button"
                className="topbar-icon"
                title="Msaada"
                aria-label="Msaada"
                onClick={() => setNotice('Msaada wa MWIJANO AI utaongezwa hapa hivi karibuni.')}
              >
                ?
              </button>

              <button
                type="button"
                className={`topbar-icon ${topbarPanel === 'settings' ? 'active' : ''}`}
                title="Mipangilio ya haraka"
                aria-label="Mipangilio ya haraka"
                onClick={() => setTopbarPanel(topbarPanel === 'settings' ? '' : 'settings')}
              >
                ⚙
              </button>

              <button
                type="button"
                className="topbar-icon"
                title="Chaguo zaidi"
                aria-label="Chaguo zaidi"
                onClick={() => setTopbarPanel(topbarPanel === 'more' ? '' : 'more')}
              >
                ⋮
              </button>

              <button
                type="button"
                className="topbar-avatar"
                title="Akaunti yangu"
                onClick={() => setNotice('Sehemu ya akaunti itaongezwa baadaye.')}
              >
                M
              </button>
            </div>

            {topbarPanel && (
              <div className="topbar-popover">

                {topbarPanel === 'create' && (
                  <>
                    <strong>Anza kuunda</strong>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('video')
                        setTopbarPanel('')
                      }}
                    >
                      ▶ Video mpya
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('image')
                        setTopbarPanel('')
                      }}
                    >
                      ▧ Picha mpya
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('audio')
                        setTopbarPanel('')
                      }}
                    >
                      ♫ Sauti mpya
                    </button>
                  </>
                )}

                {topbarPanel === 'settings' && (
                  <>
                    <strong>Mipangilio ya haraka</strong>

                    <label className="quick-setting-label" htmlFor="quick-theme">
                      Muonekano
                    </label>

                    <select
                      id="quick-theme"
                      value={appTheme}
                      onChange={event => setAppTheme(event.target.value)}
                    >
                      <option value="dark">Dark Mode</option>
                      <option value="light">Light Mode</option>
                      <option value="system">System Default</option>
                    </select>

                    <label className="quick-setting-label" htmlFor="quick-language">
                      Lugha
                    </label>

                    <select
                      id="quick-language"
                      value={appLanguage}
                      onChange={event => setAppLanguage(event.target.value)}
                    >
                      <option value="sw">Kiswahili</option>
                      <option value="en">English</option>
                    </select>

                    <label className="quick-setting-check">
                      <span>Arifa</span>
                      <input
                        type="checkbox"
                        checked={notificationsEnabled}
                        onChange={event => setNotificationsEnabled(event.target.checked)}
                      />
                    </label>

                    <label className="quick-setting-label" htmlFor="quick-model">
                      AI ya msingi
                    </label>

                    <select
                      id="quick-model"
                      value={defaultAIModel}
                      onChange={event => setDefaultAIModel(event.target.value)}
                    >
                      <option value="MWIJANO AI">MWIJANO AI</option>
                      <option value="MWIJANO CINEMATIC">MWIJANO CINEMATIC</option>
                    </select>
                  </>
                )}

                {topbarPanel === 'more' && (
                  <>
                    <strong>Chaguo zaidi</strong>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('projects')
                        setTopbarPanel('')
                      }}
                    >
                      ▤ Miradi yangu
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('library')
                        setTopbarPanel('')
                      }}
                    >
                      ▣ Media Library
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setNotice('MWIJANO AI — Mwanzo wa ubunifu.')
                        setTopbarPanel('')
                      }}
                    >
                      ℹ Kuhusu programu
                    </button>
                  </>
                )}

              </div>
            )}
          </header>
        )}

        {notice && (
          <div className="notice app-global-notice" role="status">
            {notice}
            <button type="button" onClick={() => setNotice('')}>
              ✕
            </button>
          </div>
        )}

        {activeView === 'dashboard' && (
          <section className="dashboard-page">

            <div className="dashboard-welcome">
              <div>
                <span className="section-kicker">WORKSPACE YAKO</span>
                <h1>Karibu MWIJANO AI <span>✦</span></h1>
                <p>Leo una wazo gani jipya la kulifanya kuwa uhalisia?</p>
              </div>

              <button
                type="button"
                className="create-button dashboard-new-project"
                onClick={() => setActiveView('video')}
              >
                ＋ Anza mradi mpya
              </button>
            </div>

            <div className="dashboard-stats">
              <article className="dashboard-stat">
                <small>Scenes ulizonazo</small>
                <strong>{scenes.length}</strong>
                <span>Katika mpangilio wako</span>
              </article>

              <article className="dashboard-stat">
                <small>Studio zinazopatikana</small>
                <strong>3</strong>
                <span>Video, picha na sauti</span>
              </article>

              <article className="dashboard-stat">
                <small>Hali ya mfumo</small>
                <strong className="dashboard-ready">Tayari</strong>
                <span>AI itaunganishwa baadaye</span>
              </article>
            </div>

            <h2 className="dashboard-section-title">Chagua studio ya kuanza</h2>

            <div className="dashboard-services">

              <article className="dashboard-service">
                <span className="dashboard-service-icon">▶</span>
                <h3>Video Studio</h3>
                <p>Tengeneza mawazo yako kuwa video na panga scenes za filamu zako.</p>
                <button type="button" onClick={() => setActiveView('video')}>
                  Fungua Studio →
                </button>
              </article>

              <article className="dashboard-service">
                <span className="dashboard-service-icon">▧</span>
                <h3>Image Studio</h3>
                <p>Sehemu ya kutengeneza na kuhariri picha inaandaliwa.</p>
                <button type="button" onClick={() => setActiveView('image')}>
                  Angalia huduma →
                </button>
              </article>

              <article className="dashboard-service">
                <span className="dashboard-service-icon">♫</span>
                <h3>Audio Studio</h3>
                <p>Sehemu ya muziki na utengenezaji wa sauti inaandaliwa.</p>
                <button type="button" onClick={() => setActiveView('audio')}>
                  Angalia huduma →
                </button>
              </article>

            </div>

            <div className="dashboard-recent-header">
              <h2 className="dashboard-section-title">Kazi yako ya hivi karibuni</h2>
              <button type="button" onClick={() => setActiveView('projects')}>
                Ona yote →
              </button>
            </div>

            <div className="dashboard-recent-empty">
              <span>▤</span>
              <h3>Bado huna mradi</h3>
              <p>Miradi utakayoanza itajitokeza hapa.</p>
              <button type="button" onClick={() => setActiveView('video')}>
                ＋ Anza mradi wako wa kwanza
              </button>
            </div>

          </section>
        )}

        {activeView === 'projects' && (
          <section className="dashboard-page dashboard-placeholder">

            <span className="section-kicker">MWIJANO AI WORKSPACE</span>
            <h1>My Projects</h1>

            <input
              type="text"
              placeholder="Tafuta mradi kwa jina..."
              value={searchProject}
              onChange={event => setSearchProject(event.target.value)}
              className="project-search"
            />

            <p>Miradi yako yote iliyohifadhiwa itaonekana hapa.</p>

            {projects.length === 0 ? (
              <div className="dashboard-recent-empty">
                <span>▤</span>
                <h3>Bado huna mradi uliohifadhiwa</h3>
                <p>Anza Video Studio na uhifadhi mradi wako.</p>
                <button type="button" onClick={() => setActiveView('video')}>
                  ＋ Anza mradi mpya
                </button>
              </div>
            ) : (
              <div className="dashboard-services">
                {projects
                  .filter(project =>
                    (project.name || '').toLowerCase().includes(searchProject.toLowerCase())
                  )
                  .map(project => (
                    <article className="dashboard-service" key={project.id}>
                      <span className="dashboard-service-icon">🎬</span>
                      <h3>{project.name}</h3>
                      <p>{(project.scenes || []).length} Scenes</p>

                      <small>
                        Imehifadhiwa: {new Date(project.savedAt).toLocaleDateString()}
                      </small>

                      <div className="project-actions">
                        <button type="button" onClick={() => setActiveView('video')}>
                          ↗ Fungua
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const newName = window.prompt(
                              'Andika jina jipya la mradi:',
                              project.name
                            )

                            if (newName && newName.trim()) {
                              setProjects(current =>
                                current.map(item =>
                                  item.id === project.id
                                    ? { ...item, name: newName.trim() }
                                    : item
                                )
                              )
                            }
                          }}
                        >
                          ✎ Hariri
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Una uhakika unataka kufuta ${project.name}?`)) {
                              setProjects(current =>
                                current.filter(item => item.id !== project.id)
                              )
                            }
                          }}
                        >
                          🗑 Futa
                        </button>
                      </div>
                    </article>
                  ))}
              </div>
            )}

            <button
              type="button"
              className="create-button"
              onClick={() => setActiveView('dashboard')}
            >
              ← Rudi Dashboard
            </button>

          </section>
        )}

        {activeView === 'admin' ? (
          <AdminDashboard
            projects={projects}
            scenes={scenes}
            onBack={() => setActiveView('dashboard')}
          />
        ) : activeView === 'video' ? (
          <VideoStudio />
        ) : activeView === 'audio' ? (
          <AudioStudio />
        ) : activeView === 'image' ? (
          <ImageStudio />
        ) : activeView === 'library' ? (
          <section className="dashboard-page dashboard-placeholder">
            <span className="section-kicker">MWIJANO AI WORKSPACE</span>
            <h1>Media Library</h1>
            <p>Faili na media utakazotumia kwenye miradi yako zitaonekana hapa.</p>

            <div className="dashboard-recent-empty">
              <span>▣</span>
              <h3>Maktaba yako bado haina media</h3>
              <p>Unapoongeza picha, sauti au video kwenye miradi, zitaonekana hapa.</p>
              <button type="button" onClick={() => setActiveView('image')}>
                ＋ Fungua Image Studio
              </button>
            </div>
          </section>
        ) : null}

        {activeView !== 'admin' && (
          <footer className="footer">
            <a
              className="brand"
              href="#home"
              onClick={event => {
                event.preventDefault()
                setActiveView('dashboard')
              }}
            >
              <span className="brand-mark">M</span>
              <span>MWIJANO<span className="brand-ai"> AI</span></span>
            </a>

            <p>Waza ulipo. Dunia ione ulichonacho.</p>
            <span>© 2026 MWIJANO AI · Mwanzo wa ubunifu</span>
          </footer>
        )}

      </div>
    </div>
  )
}

export default App
