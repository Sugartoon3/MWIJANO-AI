import { useEffect, useRef, useState } from 'react'
import './App.css'
import AudioStudio from './AudioStudio'
import ImageStudio from './ImageStudio'
import VideoStudio from './VideoStudio'

function App() {
  const [activeView, setActiveView] = useState('dashboard')
  const [studioMode, setStudioMode] = useState('create')
  const [editorVideo, setEditorVideo] = useState(null)
const [editorVideoUrl, setEditorVideoUrl] = useState('')
  const [currentProjectId, setCurrentProjectId] = useState(null)
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState('Sinema halisi')
  const [imageName, setImageName] = useState('')
  const [notice, setNotice] = useState('')
  const fileInput = useRef(null)
  const [duration, setDuration] = useState('5')
  const [quality, setQuality] = useState('1080p')
  const [aspectRatio, setAspectRatio] = useState('16:9')
  const [scenes, setScenes] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('mwijano-ai-scenes') || 'null')
      const names = Array.isArray(saved) ? saved : ['Utangulizi', 'Tukio kuu', 'Hitimisho']
      return names.map(scene => typeof scene === 'string'
        ? { name: scene, duration: 5, description: '', characters: '', dialogue: '', camera: '' }
        : {
            ...scene,
            name: scene.name || 'Scene',
            duration: Number(scene.duration) || 5,
            description: scene.description || '',
            characters: scene.characters || '',
            dialogue: scene.dialogue || '',
            camera: scene.camera || ''
          })
    } catch {
      return ['Utangulizi', 'Tukio kuu', 'Hitimisho'].map(name => ({ name, duration: 5 }))
    }
  })
  const [draggedScene, setDraggedScene] = useState(null)
  const [selectedScene, setSelectedScene] = useState(0)
  const [projects, setProjects] = useState(() => {
  try {
    return JSON.parse(localStorage.getItem('mwijano-ai-projects') || '[]')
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

  function updateScene(index, changes) {
    setScenes(current => current.map((scene, i) =>
      i === index ? { ...scene, ...changes } : scene
    ))
  }

  function moveScene(from, to) {
    if (from === null || from === to) return
    setScenes(current => {
      const updated = [...current]
      const [moved] = updated.splice(from, 1)
      updated.splice(to, 0, moved)
      return updated
    })
    setDraggedScene(null)
  }


  useEffect(() => {
    localStorage.setItem('mwijano-ai-scenes', JSON.stringify(scenes))
  }, [scenes])
  useEffect(() => {
  localStorage.setItem('mwijano-ai-projects', JSON.stringify(projects))
}, [projects])
  const styles = [
    ['🎬', 'Sinema halisi'],
    ['✨', 'Fantasy'],
    ['👻', 'Horror'],
    ['🎨', 'Katuni'],
    ['🚀', 'Sci-fi'],
    ['💥', 'Action'],
  ]

  function handleFile(file) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setNotice('Tafadhali chagua faili la picha.')
      return
    }
    setImageName(file.name)
    setNotice('Picha imechaguliwa vizuri.')
  }

 
function downloadProject() {
  const id = currentProjectId ?? Date.now()

  const existingProject = projects.find(item => item.id === id)

  const project = {
    id,
    name: existingProject?.name ||
      prompt.trim().slice(0, 40) ||
      `Mradi ${projects.length + 1}`,
    app: 'MWIJANO AI',
    version: 1,
    savedAt: new Date().toISOString(),
    scenes,
    prompt,
    style,
    duration,
    quality,
    aspectRatio
  }

  setProjects(current => {
    const exists = current.some(item => item.id === id)

    const updated = exists
      ? current.map(item => item.id === id ? project : item)
      : [...current, project]

    localStorage.setItem('mwijano-ai-projects', JSON.stringify(updated))
    return updated
  })

  setCurrentProjectId(id)
  setNotice('Mabadiliko ya mradi yamehifadhiwa vizuri.')
}
  function downloadProjectFile() {
  const project = {
    id: currentProjectId ?? Date.now(),
    name: prompt.trim().slice(0, 40) || 'Mradi wangu',
    app: 'MWIJANO AI',
    version: 1,
    savedAt: new Date().toISOString(),
    scenes,
    prompt,
    style,
    duration,
    quality,
    aspectRatio
  }

  const blob = new Blob(
    [JSON.stringify(project, null, 2)],
    { type: 'application/json' }
  )

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${project.name}.json`
  link.click()
  URL.revokeObjectURL(url)
}

  function openProject(file) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = event => {
      try {
        const project = JSON.parse(event.target.result)
        if (!project || typeof project !== 'object') throw new Error('Invalid project')
        setScenes(Array.isArray(project.scenes) ? project.scenes : [])
        setCurrentProjectId(project.id ?? Date.now())
        setPrompt(project.prompt || '')
        setStyle(project.style || 'Sinema halisi')
        setDuration(String(project.duration || 5))
        setQuality(project.quality || '1080p')
        setAspectRatio(project.aspectRatio || '16:9')
        setSelectedScene(0)
        setActiveView('video')
        setNotice('Mradi umefunguliwa vizuri.')
      } catch {
        setNotice('Faili hili si mradi halali wa MWIJANO AI.')
      }
    }
    reader.readAsText(file)
  }

  function handleCreate() {
    if (!prompt.trim()) {
      setNotice('Andika kwanza maelekezo ya video unayotaka.')
      return
    }
        setNotice(
      `Ombi lako limeandaliwa! Mtindo: ${style}. Muda: ${duration} sekunde. Ubora: ${quality}. Uwiano: ${aspectRatio}. Huduma ya AI ya kutengeneza video bado haijaunganishwa.`
    )
  }

  return (
    <div className={`app-shell dashboard-layout view-${activeView}`}>
      <aside className="dashboard-sidebar">
        <a className="brand" href="#dashboard" onClick={(event) => { event.preventDefault(); setActiveView('dashboard') }}>
          <span className="brand-mark">M</span>
          <span>MWIJANO<span className="brand-ai"> AI</span></span>
        </a>
        <div className="dashboard-sidebar-menu">
          <button type="button" className={activeView === 'dashboard' ? 'active' : ''} onClick={() => setActiveView('dashboard')}>⌂ <span>Dashboard</span></button>
          <button type="button" className={activeView === 'video' ? 'active' : ''} onClick={() => setActiveView('video')}>▶ <span>Video Studio</span></button>
          <button type="button" className={activeView === 'image' ? 'active' : ''} onClick={() => setActiveView('image')}>▧ <span>Image Studio</span></button>
          <button type="button" className={activeView === 'audio' ? 'active' : ''} onClick={() => setActiveView('audio')}>♫ <span>Audio Studio</span></button>
          <button type="button" className={activeView === 'projects' ? 'active' : ''} onClick={() => setActiveView('projects')}>▤ <span>My Projects</span></button>
          <button type="button" className={activeView === 'library' ? 'active' : ''} onClick={() => setActiveView('library')}>▣ <span>Media Library</span></button>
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
    <button type="button" onClick={() => setNotice('Taarifa za akaunti zitaongezwa baadaye.')}>
      👤 Wasifu wangu
    </button>
    <button type="button" onClick={() => setNotice('Umetumia toleo la majaribio la MWIJANO AI.')}>
      ℹ Kuhusu MWIJANO AI
    </button>
  </div>
</details>

</div>
      </aside>
      <div className="dashboard-workspace">
      <header className="topbar">
        <a className="brand" href="#home">
          <span className="brand-mark">M</span>
          <span>MWIJANO<span className="brand-ai"> AI</span></span>
        </a>

        <nav className="navigation">
          <a href="#home">Gundua</a>
          <a href="#studio">Picha AI</a>
          <a href="#studio">Video AI</a>
          <a href="#studio">Sauti AI</a>
          <a href="#gallery">Mifano</a>
        </nav>

        
<div className="topbar-actions">
  <button
    type="button"
    className="topbar-icon"
    title="Unda mpya"
    aria-label="Unda mpya"
    onClick={() => setTopbarPanel(topbarPanel === 'create' ? '' : 'create')}
  >＋</button>
  <button
    type="button"
    className="topbar-icon"
    title="Msaada"
    aria-label="Msaada"
    onClick={() => setNotice('Msaada wa MWIJANO AI utaongezwa hapa hivi karibuni.')}
  >?</button>
  <button
    type="button"
    className={`topbar-icon ${topbarPanel === 'settings' ? 'active' : ''}`}
    title="Mipangilio ya haraka"
    aria-label="Mipangilio ya haraka"
    onClick={() => setTopbarPanel(topbarPanel === 'settings' ? '' : 'settings')}
  >⚙</button>
  <button
    type="button"
    className="topbar-icon"
    title="Chaguo zaidi"
    aria-label="Chaguo zaidi"
    onClick={() => setTopbarPanel(topbarPanel === 'more' ? '' : 'more')}
  >⋮</button>
  <button
    type="button"
    className="topbar-avatar"
    title="Akaunti yangu"
    onClick={() => setNotice('Sehemu ya akaunti itaongezwa baadaye.')}
  >M</button>
</div>

{topbarPanel && (
  <div className="topbar-popover">
    {topbarPanel === 'create' && (
      <>
        <strong>Anza kuunda</strong>
        <button type="button" onClick={() => { setActiveView('video'); setTopbarPanel('') }}>▶ Video mpya</button>
        <button type="button" onClick={() => { setActiveView('image'); setTopbarPanel('') }}>▧ Picha mpya</button>
        <button type="button" onClick={() => { setActiveView('audio'); setTopbarPanel('') }}>♫ Sauti mpya</button>
      </>
    )}
    {topbarPanel === 'settings' && (
      <>
        <strong>Mipangilio ya haraka</strong>
        <label className="quick-setting-label" htmlFor="quick-theme">Muonekano</label>
        <select id="quick-theme" value={appTheme} onChange={event => setAppTheme(event.target.value)}>
          <option value="dark">Dark Mode</option>
          <option value="light">Light Mode</option>
          <option value="system">System Default</option>
        </select>
        <label className="quick-setting-label" htmlFor="quick-language">Lugha</label>
        <select id="quick-language" value={appLanguage} onChange={event => setAppLanguage(event.target.value)}>
          <option value="sw">Kiswahili</option>
          <option value="en">English</option>
        </select>
        <label className="quick-setting-check">
          <span>Arifa</span>
          <input type="checkbox" checked={notificationsEnabled} onChange={event => setNotificationsEnabled(event.target.checked)} />
        </label>
        <label className="quick-setting-label" htmlFor="quick-model">AI ya msingi</label>
        <select id="quick-model" value={defaultAIModel} onChange={event => setDefaultAIModel(event.target.value)}>
          <option value="MWIJANO AI">MWIJANO AI</option>
          <option value="MWIJANO CINEMATIC">MWIJANO CINEMATIC</option>
        </select>
      </>
    )}
    {topbarPanel === 'more' && (
      <>
        <strong>Chaguo zaidi</strong>
        <button type="button" onClick={() => { setActiveView('projects'); setTopbarPanel('') }}>▤ Miradi yangu</button>
        <button type="button" onClick={() => { setActiveView('library'); setTopbarPanel('') }}>▣ Media Library</button>
        <button type="button" onClick={() => { setNotice('MWIJANO AI — Mwanzo wa ubunifu.'); setTopbarPanel('') }}>ℹ Kuhusu programu</button>
      </>
    )}
  </div>
)}

      </header>

      {activeView === 'dashboard' && (
        <section className="dashboard-page">
          <div className="dashboard-welcome">
            <div>
              <span className="section-kicker">WORKSPACE YAKO</span>
              <h1>Karibu MWIJANO AI <span>✦</span></h1>
              <p>Leo una wazo gani jipya la kulifanya kuwa uhalisia?</p>
            </div>
            <button type="button" className="create-button dashboard-new-project" onClick={() => setActiveView('video')}>＋ Anza mradi mpya</button>
          </div>
          <div className="dashboard-stats">
            <article className="dashboard-stat"><small>Scenes ulizonazo</small><strong>{scenes.length}</strong><span>Katika mpangilio wako</span></article>
            <article className="dashboard-stat"><small>Studio zinazopatikana</small><strong>3</strong><span>Video, picha na sauti</span></article>
            <article className="dashboard-stat"><small>Hali ya mfumo</small><strong className="dashboard-ready">Tayari</strong><span>AI itaunganishwa baadaye</span></article>
          </div>
          <h2 className="dashboard-section-title">Chagua studio ya kuanza</h2>
          <div className="dashboard-services">
            <article className="dashboard-service"><span className="dashboard-service-icon">▶</span><h3>Video Studio</h3><p>Tengeneza mawazo yako kuwa video na panga scenes za filamu zako.</p><button type="button" onClick={() => setActiveView('video')}>Fungua Studio →</button></article>
            <article className="dashboard-service"><span className="dashboard-service-icon">▧</span><h3>Image Studio</h3><p>Sehemu ya kutengeneza na kuhariri picha inaandaliwa.</p><button type="button" onClick={() => setActiveView('image')}>Angalia huduma →</button></article>
            <article className="dashboard-service"><span className="dashboard-service-icon">♫</span><h3>Audio Studio</h3><p>Sehemu ya muziki na utengenezaji wa sauti inaandaliwa.</p><button type="button" onClick={() => setActiveView('audio')}>Angalia huduma →</button></article>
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
      
{activeView === 'projects' ? (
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
        {projects.filter(project =>
          (project.name || '').toLowerCase().includes(searchProject.toLowerCase())
        ).map(project => (
          <article className="dashboard-service" key={project.id}>
            <span className="dashboard-service-icon">🎬</span>
            <h3>{project.name}</h3>
            <p>{(project.scenes || []).length} Scenes</p>
            <small>Imehifadhiwa: {new Date(project.savedAt).toLocaleDateString()}</small>
            <div className="project-actions">
              <button type="button" onClick={() => {
                setScenes(project.scenes || [])
                setCurrentProjectId(project.id)
                setPrompt(project.prompt || '')
                setStyle(project.style || 'Sinema halisi')
                setDuration(String(project.duration || 5))
                setQuality(project.quality || '1080p')
                setAspectRatio(project.aspectRatio || '16:9')
                setSelectedScene(0)
                setActiveView('video')
                setNotice('Mradi umefunguliwa vizuri.')
              }}>↗ Fungua</button>
              <button type="button" onClick={() => {
                const newName = window.prompt('Andika jina jipya la mradi:', project.name)
                if (newName && newName.trim()) {
                  setProjects(current => current.map(item =>
                    item.id === project.id ? { ...item, name: newName.trim() } : item
                  ))
                }
              }}>✎ Hariri</button>
              <button type="button" onClick={() => {
                if (window.confirm(`Una uhakika unataka kufuta ${project.name}?`)) {
                  setProjects(current => current.filter(item => item.id !== project.id))
                }
              }}>🗑 Futa</button>
            </div>
          </article>
        ))}
      </div>
    )}
    <button type="button" className="create-button" onClick={() => setActiveView('dashboard')}>
      ← Rudi Dashboard
    </button>
  </section>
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
      <button type="button" onClick={() => setActiveView('image')}>＋ Fungua Image Studio</button>
    </div>
  </section>
) : null}

      <main id="home" className="hidden-view" style={{ display: 'none' }}>
        <section className="hero">
          <div className="hero-content">
            <div className="eyebrow"><span /> UBUNIFU WAKO, BILA MIPAKA YA UBUNIFU</div>
            <h1>Waza ulipo.<br /><span>Dunia ione</span><br />ulichonacho.</h1>
            <p className="hero-description">
              Geuza mawazo yako kuwa picha na video za kuvutia kwa msaada wa
              akili unde. Wewe eleza tu unachotaka kuona.
            </p>
            <a className="primary-button" href="#studio">
              Anza kuunda <span>↗</span>
            </a>
            <div className="hero-note">
              <span className="sparkle">✦</span>
              Mawazo yako. Ubunifu wako. Hadithi yako.
            </div>
          </div>

          <div className="hero-art">
            <div className="art-glow" />
            <div className="art-scene">
              <div className="scene-sun" />
              <div className="mountain mountain-back" />
              <div className="mountain mountain-front" />
              <div className="scene-person"><span /></div>
              <div className="scene-caption">
                <span className="live-dot" /> TASWIRA YA MAWAZO YAKO
              </div>
              <div className="scene-tag">MWIJANO ORIGINALS</div>
            </div>
            <div className="floating-card">
              <span className="floating-icon">✧</span>
              <span><strong>Wazo lako, uhalisia mpya</strong><small>Ubunifu unaoanza na wewe</small></span>
            </div>
          </div>
        </section>

        <section className="benefits">
          <div><span>✧</span><p><strong>Wazia chochote</strong><small>Eleza hadithi yako kwa maneno</small></p></div>
          <div><span>▧</span><p><strong>Ongeza picha yako</strong><small>Anza na picha ya mhusika</small></p></div>
          <div><span>▶</span><p><strong>Unda kwa mtindo wako</strong><small>Chagua mwonekano unaotaka</small></p></div>
        </section>

        <section className="studio-section" id="studio">
          <div className="section-heading">
            <div>
              <span className="section-kicker">STUDIO YA UBUNIFU</span>
              <h2>Tuunde kitu cha <span>ajabu.</span></h2>
              <p>Andika wazo lako, chagua mtindo na tuandae ombi lako la video.</p>
            </div>
            <span className="beta-badge">TOLEO LA MAJARIBIO</span>
          </div>

          <div className="project-file-actions">
            <button type="button" onClick={downloadProjectFile}>↓ Pakua Mradi</button>
            <button type="button" onClick={downloadProject}>💾 Hifadhi Mradi</button>
            <label className="open-project-button">
              ↑ Fungua Mradi
              <input
                type="file"
                accept=".json,application/json"
                onChange={event => {
                  openProject(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
            </label>
          </div>

          <div className="studio-grid">
        <div className="studio-tabs">
          <button type="button" className="studio-tab active">
            Tengeneza Video
          </button>
          <button
            type="button"
            className="studio-tab"
            onClick={() => setStudioMode('edit')}
            
          >
            Hariri Video
          </button>
          <button
            type="button"
            className={`studio-tab ${studioMode === 'edit' ? 'active' : ''}`}
            onClick={() => setNotice('Motion Control — huduma hii bado inaandaliwa.')}
          >
            Motion Control
          </button>
        </div>   
        {studioMode === 'edit' && (
  <div className="video-editor-panel">
    <h2>Hariri Video</h2>
    <p>Chagua video kutoka kwenye kompyuta yako ili uanze kuihariri.</p>

    <input
      type="file"
      accept="video/*"
      onChange={event => {
        const file = event.target.files?.[0]
        if (file) {
          setEditorVideo(file)
          setEditorVideoUrl(URL.createObjectURL(file))
        }
      }}
    />

    {editorVideoUrl && (
      <video
        src={editorVideoUrl}
        controls
        style={{ width: '100%', maxWidth: '800px', marginTop: '20px' }}
      />
    )}
  </div>
)}         

{studioMode === 'create' && (
  <>
    <div className="creation-panel">
      <label htmlFor="video-prompt">1. Una wazo gani la video?</label>
      <textarea
        id="video-prompt"
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        placeholder="Mfano: Basi la kisasa likipita kwenye barabara za Tabora wakati wa machweo, kwa ubora wa sinema..."
        rows={5}
      />

      <div className="label-row">
        <label>2. Chagua mtindo</label>
        <span>Chagua mmoja</span>
      </div>

      <div className="style-grid">
        {styles.map(([icon, name]) => (
          <button
            key={name}
            className={`style-option ${style === name ? 'selected' : ''}`}
            onClick={() => setStyle(name)}
            type="button"
          >
            <span>{icon}</span>{name}
          </button>
        ))}
      </div>

      <div className="label-row">
        <label>4. Muda wa video</label>
        <span>Chagua muda</span>
      </div>

      <select value={duration} onChange={(event) => setDuration(event.target.value)}>
        <option value="5">Sekunde 5</option>
        <option value="15">Sekunde 15</option>
        <option value="30">Sekunde 30</option>
        <option value="60">Sekunde 60</option>
        <option value="120">Dakika 2</option>
        <option value="300">Dakika 5</option>
      </select>

      <div className="label-row">
        <label>5. Ubora wa video</label>
      </div>

      <select value={quality} onChange={(event) => setQuality(event.target.value)}>
        <option value="720p">720p HD</option>
        <option value="1080p">1080p Full HD</option>
        <option value="2K">2K</option>
        <option value="4K">4K</option>
      </select>

      <div className="label-row">
        <label>6. Uwiano wa video</label>
      </div>

      <select value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value)}>
        <option value="16:9">16:9 — YouTube na filamu</option>
        <option value="9:16">9:16 — TikTok na Reels</option>
        <option value="1:1">1:1 — Mraba</option>
        <option value="4:3">4:3</option>
        <option value="21:9">21:9 — Sinema pana</option>
      </select>

      <label>3. Ongeza picha ya kuanzia (si lazima)</label>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => handleFile(event.target.files?.[0])}
      />

      <button
        className="upload-area"
        onClick={() => fileInput.current?.click()}
        type="button"
      >
        <span className="upload-icon">↑</span>
        <strong>{imageName || 'Bonyeza hapa kuchagua picha'}</strong>
        <small>PNG, JPG au WEBP · Picha ya mhusika au mandhari</small>
      </button>

      <button className="create-button" onClick={handleCreate}>
        ✦ Andaa ombi la video <span>→</span>
      </button>

      {notice && <p className="notice" role="status">{notice}</p>}

      <p className="privacy-note">
        Picha yako haitapakiwa kwenye seva katika toleo hili la majaribio.
      </p>
    </div>

    <aside className="preview-panel">
      <div className="preview-top">
        <span>MUONEKANO WA OMBI</span>
        <span className="preview-status">● Tayari</span>
      </div>

      <div className="preview-art" aria-label="Eneo la muonekano wa video">
        <div className="preview-orb" />
        <div className="preview-hills" />

        <button
          className="preview-play"
          type="button"
          aria-label="Hali ya video"
          onClick={() => setNotice("Video bado haijatengenezwa. Unganisha huduma ya AI ili kucheza video halisi.")}
        >
          ▶
        </button>

        <span className="preview-art-label">MUONEKANO WA VIDEO · RASIMU</span>
      </div>

      <div className="preview-controls">
        <span>16:9 · Muonekano wa rasimu</span>
        <button
          type="button"
          onClick={() => document.querySelector('.preview-panel')?.requestFullscreen?.()}
        >
          ⛶ Panua eneo
        </button>
      </div>

      <div className="preview-details">
        <span className="section-kicker">SCENE ILIYOCHAGULIWA</span>

        <h3>{scenes[selectedScene]?.name ?? "Hakuna Scene iliyochaguliwa"}</h3>

        <p className="selected-scene-style">Mtindo wa video: {style}</p>

        <div className="scene-notes-editor">
          <label>
            Maelezo ya tukio
            <textarea
              value={scenes[selectedScene]?.description || ''}
              placeholder="Eleza kinachotokea kwenye Scene hii..."
              onChange={event => updateScene(selectedScene, { description: event.target.value })}
            />
          </label>

          <label>
            Wahusika
            <textarea
              value={scenes[selectedScene]?.characters || ''}
              placeholder="Majina ya wahusika waliopo..."
              onChange={event => updateScene(selectedScene, { characters: event.target.value })}
            />
          </label>

          <label>
            Mazungumzo
            <textarea
              value={scenes[selectedScene]?.dialogue || ''}
              placeholder="Andika mazungumzo ya wahusika..."
              onChange={event => updateScene(selectedScene, { dialogue: event.target.value })}
            />
          </label>

          <label>
            Maelekezo ya kamera
            <textarea
              value={scenes[selectedScene]?.camera || ''}
              placeholder="Mfano: close-up, wide shot, drone..."
              onChange={event => updateScene(selectedScene, { camera: event.target.value })}
            />
          </label>
        </div>

        <div className="preview-meta">
          <span>✦ {style}</span>
          <span>Video · AI</span>
        </div>
      </div>

      <div className="preview-warning">
        <span>ⓘ</span>
        <p>
          <strong>Hatua ya maandalizi</strong><br />
          AI ya kutengeneza video itaunganishwa katika hatua inayofuata.
        </p>
      </div>
    </aside>

    <div className="studio-timeline">
      <div className="timeline-heading">
        <div>
          <span className="section-kicker">MPANGILIO WA VIDEO</span>
          <h3>Timeline ya Scenes</h3>
        </div>

        <div className="timeline-actions">
          <span className="timeline-duration">
            Scene {scenes.length} · Rasimu
          </span>

          <button
            type="button"
            className="add-scene-button"
            onClick={() => setScenes(current => [
              ...current,
              {
                name: `Scene ${String(current.length + 1).padStart(2, '0')}`,
                duration: 5
              }
            ])}
          >
            + Ongeza Scene
          </button>
        </div>
      </div>

      <div className="timeline-track">
        {scenes.map((scene, index) => (
          <div
            className={`timeline-scene${draggedScene === index ? ' scene-dragging' : ''}${selectedScene === index ? ' scene-selected' : ''}`}
            key={index}
            onClick={() => setSelectedScene(index)}
            draggable
            onDragStart={(event) => {
              setDraggedScene(index)
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('text/plain', String(index))
            }}
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
            }}
            onDrop={(event) => {
              event.preventDefault()
              const from = Number(event.dataTransfer.getData('text/plain'))
              moveScene(from, index)
            }}
            onDragEnd={() => setDraggedScene(null)}
          >
            <span>SCENE {String(index + 1).padStart(2, '0')}</span>

            <input
              className="scene-name-input"
              aria-label={`Jina la Scene ${index + 1}`}
              value={scene.name}
              onChange={(event) => setScenes(current =>
                current.map((item, i) =>
                  i === index ? { ...item, name: event.target.value } : item
                )
              )}
            />

            <label className="scene-duration-control">
              Muda
              <select
                aria-label={`Muda wa Scene ${index + 1}`}
                value={scene.duration}
                onChange={(event) => setScenes(current =>
                  current.map((item, i) =>
                    i === index
                      ? { ...item, duration: Number(event.target.value) }
                      : item
                  )
                )}
              >
                <option value={5}>Sekunde 5</option>
                <option value={10}>Sekunde 10</option>
                <option value={15}>Sekunde 15</option>
                <option value={20}>Sekunde 20</option>
                <option value={30}>Sekunde 30</option>
              </select>
            </label>

            <button
              type="button"
              className="delete-scene-button"
              aria-label={`Futa Scene ${index + 1}`}
              onClick={() => {
                if (window.confirm(`Una uhakika unataka kufuta Scene ${index + 1}?`)) {
                  setScenes(current => current.filter((_, i) => i !== index))
                }
              }}
            >
              Futa Scene
            </button>
          </div>
        ))}
      </div>

      <p className="timeline-note">
        Huu ni mpangilio wa mfano. Scenes halisi zitaongezwa katika hatua inayofuata.
      </p>
    </div>
  </>
)}
</div>
</section>


        <section className="gallery-section" id="gallery">
          <div className="section-heading">
            <div>
              <span className="section-kicker">MSUKUMO WA UBUNIFU</span>
              <h2>Hadithi <span>hazina mwisho.</span></h2>
            </div>
          </div>
      <section className="services-section" id="services">
        <div className="section-heading">
          <div>
            <span className="section-kicker">HUDUMA ZETU ZA AI</span>
            <h2>Ubunifu wako, <span>bila mipaka.</span></h2>
          </div>
        </div>

        <div className="services-grid">
          <article className="service-card service-video">
            <span className="service-icon">✦</span>
            <span className="service-tag">VIDEO CREATION</span>
            <h3>Video AI</h3>
            <p>Badilisha mawazo yako kuwa video za kuvutia za sinema.</p>
            <a href="#studio">Anza kutengeneza ↗</a>
          </article>

          <article className="service-card service-image">
            <span className="service-icon">◈</span>
            <span className="service-tag">IMAGE GENERATION</span>
            <h3>Picha AI</h3>
            <p>Unda picha, mabango na taswira za kipekee kwa maelekezo yako.</p>
            <a href="#picha-ai">Anza kutengeneza ↗</a>
          </article>

          <article className="service-card service-audio">
            <span className="service-icon">♫</span>
            <span className="service-tag">MUSIC & SOUND</span>
            <h3>Sauti AI</h3>
            <p>Chunguza ubunifu wa muziki na sauti kwa miradi yako.</p>
            <a href="#sauti-ai">Gundua huduma ↗</a>
          </article>
        </div>
      </section>
          <div className="gallery-grid">
            <article className="gallery-card gallery-one"><span>01 / SINEMA</span><strong>Safari ya machweo</strong></article>
            <article className="gallery-card gallery-two"><span>02 / FANTASY</span><strong>Dunia nyingine</strong></article>
            <article className="gallery-card gallery-three"><span>03 / SCI-FI</span><strong>Kesho inaanza leo</strong></article>
          </div>
        </section>
      <section className="services-section" id="picha-ai">
        <div className="section-heading">
          <div>
            <span className="section-kicker">HUDUMA INAYOANDALIWA</span>
            <h2>Picha <span>AI</span></h2>
            <p>Hivi karibuni utaweza kutengeneza picha na mabango kwa kutumia maelekezo yako.</p>
          </div>
        </div>
      </section>

      <section className="services-section" id="sauti-ai">
        <div className="section-heading">
          <div>
            <span className="section-kicker">HUDUMA INAYOANDALIWA</span>
            <h2>Sauti <span>AI</span></h2>
            <p>Hivi karibuni utaweza kuchunguza utengenezaji wa muziki na sauti kwa miradi yako.</p>
          </div>
        </div>
      </section>
      </main>

      <footer className="footer">
        <a className="brand" href="#home"><span className="brand-mark">M</span><span>MWIJANO<span className="brand-ai"> AI</span></span></a>
        <p>Waza ulipo. Dunia ione ulichonacho.</p>
        <span>© 2026 MWIJANO AI · Mwanzo wa ubunifu</span>
      </footer>
      </div>
    </div>
  )
}

export default App