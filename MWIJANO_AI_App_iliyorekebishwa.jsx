import { useEffect, useRef, useState } from 'react'
import './App.css'

const DEFAULT_SCENES = [
  { name: 'Utangulizi', duration: 5, description: '', characters: '', dialogue: '', camera: '' },
  { name: 'Tukio kuu', duration: 5, description: '', characters: '', dialogue: '', camera: '' },
  { name: 'Hitimisho', duration: 5, description: '', characters: '', dialogue: '', camera: '' }
]

const VIDEO_STYLES = [
  ['🎬', 'Sinema halisi'], ['✨', 'Fantasy'], ['👻', 'Horror'],
  ['🎨', 'Katuni'], ['🚀', 'Sci-fi'], ['💥', 'Action']
]

function readStorage(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value ?? fallback
  } catch {
    return fallback
  }
}

function App() {
  const [activeView, setActiveView] = useState('dashboard')
  const [studioMode, setStudioMode] = useState('create')
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState('Sinema halisi')
  const [duration, setDuration] = useState('5')
  const [quality, setQuality] = useState('1080p')
  const [aspectRatio, setAspectRatio] = useState('16:9')
  const [imageName, setImageName] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const [videoName, setVideoName] = useState('')
  const [audioName, setAudioName] = useState('')
  const [notice, setNotice] = useState('')
  const [scenes, setScenes] = useState(() => readStorage('mwijano-ai-scenes', DEFAULT_SCENES))
  const [selectedScene, setSelectedScene] = useState(0)
  const [draggedScene, setDraggedScene] = useState(null)
  const [projects, setProjects] = useState(() => readStorage('mwijano-ai-projects', []))
  const [currentProjectId, setCurrentProjectId] = useState(null)
  const [searchProject, setSearchProject] = useState('')
  const [media, setMedia] = useState(() => readStorage('mwijano-ai-media', []))
  const [settings, setSettings] = useState(() => readStorage('mwijano-ai-settings', {
    language: 'Kiswahili', theme: 'Dark', autoSave: true
  }))
  const imageInput = useRef(null)
  const videoInput = useRef(null)
  const audioInput = useRef(null)
  const projectInput = useRef(null)

  useEffect(() => {
    localStorage.setItem('mwijano-ai-scenes', JSON.stringify(scenes))
  }, [scenes])

  useEffect(() => {
    localStorage.setItem('mwijano-ai-projects', JSON.stringify(projects))
  }, [projects])

  useEffect(() => {
    localStorage.setItem('mwijano-ai-media', JSON.stringify(media))
  }, [media])

  useEffect(() => {
    localStorage.setItem('mwijano-ai-settings', JSON.stringify(settings))
  }, [settings])

  useEffect(() => () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl)
    if (videoUrl) URL.revokeObjectURL(videoUrl)
    if (audioUrl) URL.revokeObjectURL(audioUrl)
  }, [imageUrl, videoUrl, audioUrl])

  function updateScene(index, changes) {
    setScenes(current => current.map((scene, i) => i === index ? { ...scene, ...changes } : scene))
  }

  function moveScene(from, to) {
    if (from === null || from === to || from < 0 || to < 0) return
    setScenes(current => {
      const updated = [...current]
      const [item] = updated.splice(from, 1)
      updated.splice(to, 0, item)
      return updated
    })
    setDraggedScene(null)
    setSelectedScene(to)
  }

  function handleImage(file) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setNotice('Tafadhali chagua faili la picha.')
      return
    }
    if (imageUrl) URL.revokeObjectURL(imageUrl)
    setImageName(file.name)
    setImageUrl(URL.createObjectURL(file))
    setMedia(current => [...current.filter(item => item.name !== file.name), {
      id: Date.now(), name: file.name, type: 'Picha', size: file.size
    }])
    setNotice('Picha imechaguliwa. Haijatumwa kwenye seva.')
  }

  function handleVideo(file) {
    if (!file) return
    if (!file.type.startsWith('video/')) {
      setNotice('Tafadhali chagua faili la video.')
      return
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl)
    setVideoName(file.name)
    setVideoUrl(URL.createObjectURL(file))
    setMedia(current => [...current.filter(item => item.name !== file.name), {
      id: Date.now(), name: file.name, type: 'Video', size: file.size
    }])
  }

  function handleAudio(file) {
    if (!file) return
    if (!file.type.startsWith('audio/')) {
      setNotice('Tafadhali chagua faili la sauti.')
      return
    }
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    setAudioName(file.name)
    setAudioUrl(URL.createObjectURL(file))
    setMedia(current => [...current.filter(item => item.name !== file.name), {
      id: Date.now(), name: file.name, type: 'Sauti', size: file.size
    }])
  }

  function projectData(id = currentProjectId ?? Date.now()) {
    return {
      id, name: prompt.trim().slice(0, 40) || `Mradi ${projects.length + 1}`,
      app: 'MWIJANO AI', version: 2, savedAt: new Date().toISOString(),
      scenes, prompt, style, duration, quality, aspectRatio
    }
  }

  function saveProject() {
    const project = projectData()
    setProjects(current => {
      const exists = current.some(item => item.id === project.id)
      return exists
        ? current.map(item => item.id === project.id ? project : item)
        : [...current, project]
    })
    setCurrentProjectId(project.id)
    setNotice('Mradi umehifadhiwa kwenye My Projects.')
  }

  function downloadProjectFile() {
    const project = projectData()
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${project.name.replace(/[^\w-]+/g, '_')}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  function openProject(file) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const project = JSON.parse(String(reader.result))
        if (!Array.isArray(project.scenes)) throw new Error('Mradi hauna scenes')
        const safeScenes = project.scenes.map((scene, index) => ({
          name: scene?.name || `Scene ${index + 1}`,
          duration: Number(scene?.duration) || 5,
          description: scene?.description || '',
          characters: scene?.characters || '',
          dialogue: scene?.dialogue || '',
          camera: scene?.camera || ''
        }))
        setScenes(safeScenes)
        setPrompt(project.prompt || '')
        setStyle(project.style || 'Sinema halisi')
        setDuration(String(project.duration || 5))
        setQuality(project.quality || '1080p')
        setAspectRatio(project.aspectRatio || '16:9')
        setCurrentProjectId(project.id ?? Date.now())
        setSelectedScene(0)
        setActiveView('video')
        setStudioMode('create')
        setNotice('Mradi umefunguliwa vizuri.')
      } catch {
        setNotice('Faili hili si mradi halali wa MWIJANO AI.')
      }
    }
    reader.readAsText(file)
  }

  function handleCreateVideo() {
    if (!prompt.trim()) {
      setNotice('Andika kwanza maelekezo ya video unayotaka.')
      return
    }
    setNotice(`Ombi limeandaliwa: ${style}, sekunde ${duration}, ${quality}, ${aspectRatio}. Huduma ya AI bado haijaunganishwa.`)
  }

  function addScene() {
    setScenes(current => [...current, {
      name: `Scene ${String(current.length + 1).padStart(2, '0')}`,
      duration: 5, description: '', characters: '', dialogue: '', camera: ''
    }])
    setSelectedScene(scenes.length)
  }

  const navItems = [
    ['dashboard', '⌂', 'Dashboard'], ['video', '▶', 'Video Studio'],
    ['image', '▧', 'Image Studio'], ['audio', '♫', 'Audio Studio'],
    ['projects', '▤', 'My Projects'], ['library', '▣', 'Media Library'],
    ['settings', '⚙', 'Settings']
  ]

  return (
    <div className={`app-shell dashboard-layout view-${activeView}`}>
      <aside className="dashboard-sidebar">
        <button type="button" className="brand" onClick={() => setActiveView('dashboard')}>
          <span className="brand-mark">M</span>
          <span>MWIJANO<span className="brand-ai"> AI</span></span>
        </button>
        <div className="dashboard-sidebar-menu">
          {navItems.map(([id, icon, label]) => (
            <button key={id} type="button" className={activeView === id ? 'active' : ''}
              onClick={() => { setActiveView(id); setNotice('') }}>
              {icon} <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="sidebar-account">
          <div className="account-avatar">M</div>
          <div className="account-info"><strong>Mtumiaji</strong><span>Akaunti yangu</span></div>
        </div>
      </aside>

      <div className="dashboard-workspace">
        <header className="topbar">
          <button type="button" className="brand" onClick={() => setActiveView('dashboard')}>
            <span className="brand-mark">M</span>
            <span>MWIJANO<span className="brand-ai"> AI</span></span>
          </button>
          <nav className="navigation">
            <button type="button" onClick={() => setActiveView('dashboard')}>Dashboard</button>
            <button type="button" onClick={() => setActiveView('image')}>Picha AI</button>
            <button type="button" onClick={() => setActiveView('video')}>Video AI</button>
            <button type="button" onClick={() => setActiveView('audio')}>Sauti AI</button>
          </nav>
          <button className="login-button" type="button" onClick={() => setActiveView('settings')}>Akaunti ↗</button>
        </header>

        {activeView === 'dashboard' && (
          <section className="dashboard-page">
            <div className="dashboard-welcome">
              <div><span className="section-kicker">WORKSPACE YAKO</span>
                <h1>Karibu MWIJANO AI <span>✦</span></h1>
                <p>Leo una wazo gani jipya la kulifanya kuwa uhalisia?</p>
              </div>
              <button className="create-button dashboard-new-project" type="button" onClick={() => setActiveView('video')}>＋ Anza mradi mpya</button>
            </div>
            <div className="dashboard-stats">
              <article className="dashboard-stat"><small>Scenes ulizonazo</small><strong>{scenes.length}</strong><span>Katika mpangilio wako</span></article>
              <article className="dashboard-stat"><small>Miradi iliyohifadhiwa</small><strong>{projects.length}</strong><span>My Projects</span></article>
              <article className="dashboard-stat"><small>Faili za media</small><strong>{media.length}</strong><span>Picha, video na sauti</span></article>
            </div>
            <h2 className="dashboard-section-title">Chagua studio ya kuanza</h2>
            <div className="dashboard-services">
              <article className="dashboard-service"><span className="dashboard-service-icon">▶</span><h3>Video Studio</h3><p>Tengeneza mpangilio wa video, scenes na maelekezo ya kamera.</p><button type="button" onClick={() => setActiveView('video')}>Fungua Studio →</button></article>
              <article className="dashboard-service"><span className="dashboard-service-icon">▧</span><h3>Image Studio</h3><p>Andaa maelekezo na chagua picha za rejea.</p><button type="button" onClick={() => setActiveView('image')}>Fungua Studio →</button></article>
              <article className="dashboard-service"><span className="dashboard-service-icon">♫</span><h3>Audio Studio</h3><p>Panga maelekezo ya muziki, sauti na voice-over.</p><button type="button" onClick={() => setActiveView('audio')}>Fungua Studio →</button></article>
            </div>
            <div className="dashboard-recent-header"><h2 className="dashboard-section-title">Miradi ya hivi karibuni</h2><button type="button" onClick={() => setActiveView('projects')}>Ona yote →</button></div>
            {projects.length === 0 ? <div className="dashboard-recent-empty"><span>▤</span><h3>Bado huna mradi</h3><p>Miradi utakayohifadhi itaonekana hapa.</p></div> :
              <div className="dashboard-services">{projects.slice(-3).reverse().map(project => <article className="dashboard-service" key={project.id}><h3>{project.name}</h3><p>{project.scenes?.length || 0} Scenes</p><button type="button" onClick={() => { setScenes(project.scenes || DEFAULT_SCENES); setPrompt(project.prompt || ''); setCurrentProjectId(project.id); setActiveView('video'); setStudioMode('create') }}>Fungua mradi →</button></article>)}</div>}
          </section>
        )}

        {activeView === 'video' && (
          <main className="dashboard-page studio-page">
            <div className="section-heading"><div><span className="section-kicker">MWIJANO AI · VIDEO</span><h1>Video Studio</h1><p>Tengeneza mpangilio wa video na andaa maelekezo yako.</p></div></div>
            <div className="project-file-actions">
              <button type="button" onClick={downloadProjectFile}>↓ Pakua Mradi</button>
              <button type="button" onClick={saveProject}>💾 Hifadhi Mradi</button>
              <label className="open-project-button">↑ Fungua Mradi<input ref={projectInput} type="file" accept=".json,application/json" onChange={event => { openProject(event.target.files?.[0]); event.target.value = '' }} /></label>
            </div>
            <div className="studio-tabs">
              <button type="button" className={`studio-tab ${studioMode === 'create' ? 'active' : ''}`} onClick={() => setStudioMode('create')}>Tengeneza Video</button>
              <button type="button" className={`studio-tab ${studioMode === 'edit' ? 'active' : ''}`} onClick={() => setStudioMode('edit')}>Hariri Video</button>
              <button type="button" className={`studio-tab ${studioMode === 'motion' ? 'active' : ''}`} onClick={() => setStudioMode('motion')}>Motion Control</button>
            </div>

            {studioMode === 'create' && <>
              <div className="studio-grid">
                <div className="creation-panel">
                  <label htmlFor="video-prompt">1. Una wazo gani la video?</label>
                  <textarea id="video-prompt" rows={5} value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Eleza tukio, wahusika, mazingira na kinachotokea..." />
                  <div className="label-row"><label>2. Chagua mtindo</label><span>Chagua mmoja</span></div>
                  <div className="style-grid">{VIDEO_STYLES.map(([icon, name]) => <button key={name} type="button" className={`style-option ${style === name ? 'selected' : ''}`} onClick={() => setStyle(name)}><span>{icon}</span>{name}</button>)}</div>
                  <div className="label-row"><label>3. Muda wa video</label></div>
                  <select value={duration} onChange={event => setDuration(event.target.value)}><option value="5">Sekunde 5</option><option value="15">Sekunde 15</option><option value="30">Sekunde 30</option><option value="60">Sekunde 60</option><option value="120">Dakika 2</option><option value="300">Dakika 5</option></select>
                  <div className="label-row"><label>4. Ubora wa video</label></div>
                  <select value={quality} onChange={event => setQuality(event.target.value)}><option>720p</option><option>1080p</option><option>2K</option><option>4K</option></select>
                  <div className="label-row"><label>5. Uwiano wa video</label></div>
                  <select value={aspectRatio} onChange={event => setAspectRatio(event.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option><option>4:3</option><option>21:9</option></select>
                  <label>6. Picha ya rejea (si lazima)</label>
                  <input ref={imageInput} hidden type="file" accept="image/*" onChange={event => handleImage(event.target.files?.[0])} />
                  <button className="upload-area" type="button" onClick={() => imageInput.current?.click()}><span className="upload-icon">↑</span><strong>{imageName || 'Chagua picha ya rejea'}</strong><small>PNG, JPG au WEBP</small></button>
                  {imageUrl && <img src={imageUrl} alt="Picha ya rejea" style={{ maxWidth: '100%', borderRadius: 12, marginTop: 12 }} />}
                  <button className="create-button" type="button" onClick={handleCreateVideo}>✦ Andaa ombi la video →</button>
                </div>
                <aside className="preview-panel">
                  <div className="preview-top"><span>MUHTASARI WA OMBI</span><span className="preview-status">● Rasimu</span></div>
                  <div className="preview-art"><div className="preview-orb" /><div className="preview-hills" /><span className="preview-art-label">VIDEO · RASIMU</span></div>
                  <div className="preview-details"><span className="section-kicker">SCENE ILIYOCHAGULIWA</span><h3>{scenes[selectedScene]?.name || 'Hakuna Scene'}</h3><p>Mtindo: {style} · {quality} · {aspectRatio}</p>
                    <label>Maelezo ya tukio<textarea value={scenes[selectedScene]?.description || ''} onChange={event => updateScene(selectedScene, { description: event.target.value })} /></label>
                    <label>Wahusika<textarea value={scenes[selectedScene]?.characters || ''} onChange={event => updateScene(selectedScene, { characters: event.target.value })} /></label>
                    <label>Mazungumzo<textarea value={scenes[selectedScene]?.dialogue || ''} onChange={event => updateScene(selectedScene, { dialogue: event.target.value })} /></label>
                    <label>Maelekezo ya kamera<textarea value={scenes[selectedScene]?.camera || ''} onChange={event => updateScene(selectedScene, { camera: event.target.value })} /></label>
                  </div>
                  <div className="preview-warning"><span>ⓘ</span><p><strong>Huduma ya maandalizi</strong><br />AI ya kutengeneza video halisi bado haijaunganishwa.</p></div>
                </aside>
              </div>
              <div className="studio-timeline">
                <div className="timeline-heading"><div><span className="section-kicker">MPANGILIO WA VIDEO</span><h3>Timeline ya Scenes</h3></div><div className="timeline-actions"><span className="timeline-duration">{scenes.length} Scenes · {scenes.reduce((total, scene) => total + (Number(scene.duration) || 0), 0)} sek</span><button className="add-scene-button" type="button" onClick={addScene}>＋ Ongeza Scene</button></div></div>
                <div className="timeline-track">{scenes.map((scene, index) => <div key={`${index}-${scene.name}`} className={`timeline-scene ${selectedScene === index ? 'scene-selected' : ''} ${draggedScene === index ? 'scene-dragging' : ''}`} draggable onClick={() => setSelectedScene(index)} onDragStart={event => { setDraggedScene(index); event.dataTransfer.setData('text/plain', String(index)) }} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); moveScene(Number(event.dataTransfer.getData('text/plain')), index) }} onDragEnd={() => setDraggedScene(null)}>
                  <span>SCENE {String(index + 1).padStart(2, '0')}</span><input className="scene-name-input" value={scene.name} aria-label={`Jina la Scene ${index + 1}`} onChange={event => updateScene(index, { name: event.target.value })} />
                  <label className="scene-duration-control">Muda<select value={scene.duration} onChange={event => updateScene(index, { duration: Number(event.target.value) })}><option value={5}>5 sek</option><option value={10}>10 sek</option><option value={15}>15 sek</option><option value={20}>20 sek</option><option value={30}>30 sek</option></select></label>
                  <button type="button" className="delete-scene-button" onClick={event => {
                    event.stopPropagation()
                    if (window.confirm(`Ufute Scene ${index + 1}?`)) {
                      setScenes(current => {
                        const next = current.filter((_, i) => i !== index)
                        if (next.length === 0) {
                          next.push({ name: 'Scene mpya', duration: 5, description: '', characters: '', dialogue: '', camera: '' })
                        }
                        return next
                      })
                      setSelectedScene(current => Math.max(0, current > index ? current - 1 : Math.min(current, scenes.length - 2)))
                    }
                  }}>Futa Scene</button>
                </div>)}</div>
              </div>
            </>}

            {studioMode === 'edit' && <section className="video-editor-panel"><h2>Hariri Video</h2><p>Chagua video kutoka kwenye kompyuta yako ili kuiona hapa.</p><input ref={videoInput} type="file" accept="video/*" onChange={event => handleVideo(event.target.files?.[0])} />{videoUrl && <><p>{videoName}</p><video src={videoUrl} controls style={{ width: '100%', maxWidth: 900, marginTop: 20 }} /></>}</section>}
            {studioMode === 'motion' && <section className="video-editor-panel"><h2>Motion Control</h2><p>Sehemu ya kupanga mwendo wa kamera na wahusika itaunganishwa na huduma ya video AI katika hatua inayofuata.</p><label>Maelekezo ya mwendo<textarea rows={5} placeholder="Mfano: Kamera izunguke taratibu kuzunguka mhusika..." /></label><p className="privacy-note">Hii ni sehemu ya kuandaa maelekezo; bado haitengenezi video yenyewe.</p></section>}
          </main>
        )}

        {activeView === 'image' && <main className="dashboard-page studio-page"><span className="section-kicker">MWIJANO AI · IMAGE</span><h1>Image Studio</h1><p>Andaa maelekezo ya picha na chagua picha ya rejea.</p><div className="creation-panel"><label htmlFor="image-prompt">Una picha gani unataka kuunda?</label><textarea id="image-prompt" rows={5} placeholder="Eleza picha unayotaka: wahusika, mavazi, mazingira, mwanga na mtindo..." /><div className="label-row"><label>Mtindo wa picha</label></div><select><option>Uhalisia wa picha</option><option>Sinema</option><option>Katuni</option><option>Fantasy</option><option>Uchoraji wa kidijitali</option></select><div className="label-row"><label>Uwiano</label></div><select><option>1:1</option><option>16:9</option><option>9:16</option><option>4:3</option></select><input ref={imageInput} type="file" accept="image/*" onChange={event => handleImage(event.target.files?.[0])} /><button type="button" className="create-button" onClick={() => setNotice('Maelekezo ya picha yako yameandaliwa. Huduma ya kutengeneza picha AI bado haijaunganishwa.')}>✦ Andaa ombi la picha</button>{imageUrl && <img src={imageUrl} alt="Picha iliyochaguliwa" style={{ maxWidth: '100%', marginTop: 16 }} />}</div>{notice && <p className="notice">{notice}</p>}</main>}

        {activeView === 'audio' && <main className="dashboard-page studio-page"><span className="section-kicker">MWIJANO AI · AUDIO</span><h1>Audio Studio</h1><p>Andaa mawazo ya muziki, sauti na voice-over kwa mradi wako.</p><div className="creation-panel"><label htmlFor="audio-prompt">Eleza sauti au muziki unaotaka</label><textarea id="audio-prompt" rows={5} placeholder="Mfano: Muziki wa Bongo Flava wenye piano, violin na gitaa la acoustic..." /><div className="label-row"><label>Aina ya kazi</label></div><select><option>Muziki</option><option>Sound effects</option><option>Voice-over</option><option>Mandhari ya filamu</option></select><div className="label-row"><label>Chagua faili la sauti la kusikiliza</label></div><input ref={audioInput} type="file" accept="audio/*" onChange={event => handleAudio(event.target.files?.[0])} />{audioUrl && <><p>{audioName}</p><audio src={audioUrl} controls style={{ width: '100%' }} /></>}<button type="button" className="create-button" onClick={() => setNotice('Maelekezo ya sauti yameandaliwa. Huduma ya kutengeneza sauti AI bado haijaunganishwa.')}>✦ Andaa ombi la sauti</button></div>{notice && <p className="notice">{notice}</p>}</main>}

        {activeView === 'projects' && <section className="dashboard-page dashboard-placeholder"><span className="section-kicker">MWIJANO AI WORKSPACE</span><h1>My Projects</h1><input className="project-search" placeholder="Tafuta mradi kwa jina..." value={searchProject} onChange={event => setSearchProject(event.target.value)} />{projects.length === 0 ? <div className="dashboard-recent-empty"><h3>Bado huna mradi</h3><p>Hifadhi mradi kutoka Video Studio.</p></div> : <div className="dashboard-services">{projects.filter(project => (project.name || '').toLowerCase().includes(searchProject.toLowerCase())).map(project => <article className="dashboard-service" key={project.id}><span className="dashboard-service-icon">🎬</span><h3>{project.name}</h3><p>{project.scenes?.length || 0} Scenes · {new Date(project.savedAt).toLocaleDateString()}</p><div className="project-actions"><button type="button" onClick={() => { setScenes(project.scenes || DEFAULT_SCENES); setPrompt(project.prompt || ''); setStyle(project.style || 'Sinema halisi'); setDuration(String(project.duration || 5)); setQuality(project.quality || '1080p'); setAspectRatio(project.aspectRatio || '16:9'); setCurrentProjectId(project.id); setSelectedScene(0); setActiveView('video'); setStudioMode('create'); setNotice('Mradi umefunguliwa.') }}>Fungua</button><button type="button" onClick={() => { const name = window.prompt('Jina jipya la mradi:', project.name); if (name?.trim()) setProjects(current => current.map(item => item.id === project.id ? { ...item, name: name.trim() } : item)) }}>Badili jina</button><button type="button" onClick={() => { if (window.confirm(`Ufute ${project.name}?`)) setProjects(current => current.filter(item => item.id !== project.id)) }}>Futa</button></div></article>)}</div>}<button type="button" onClick={() => setActiveView('video')}>＋ Anza mradi mpya</button></section>}

        {activeView === 'library' && <section className="dashboard-page dashboard-placeholder"><span className="section-kicker">MWIJANO AI WORKSPACE</span><h1>Media Library</h1><p>Orodha ya majina ya faili ulizochagua kwenye studio zako. Faili zenyewe zinabaki kwenye kompyuta yako.</p>{media.length === 0 ? <div className="dashboard-recent-empty"><h3>Bado hakuna media</h3><p>Picha, video na sauti utakazochagua zitaorodheshwa hapa.</p></div> : <div className="dashboard-services">{media.map(item => <article className="dashboard-service" key={item.id}><span className="dashboard-service-icon">{item.type === 'Video' ? '▶' : item.type === 'Sauti' ? '♫' : '▧'}</span><h3>{item.name}</h3><p>{item.type} · {(item.size / 1024 / 1024).toFixed(2)} MB</p><button type="button" onClick={() => setMedia(current => current.filter(file => file.id !== item.id))}>Ondoa kwenye orodha</button></article>)}</div>}</section>}

        {activeView === 'settings' && <section className="dashboard-page dashboard-placeholder"><span className="section-kicker">MWIJANO AI WORKSPACE</span><h1>Settings</h1><div className="creation-panel"><label>Lugha</label><select value={settings.language} onChange={event => setSettings(current => ({ ...current, language: event.target.value }))}><option>Kiswahili</option><option>English</option></select><label>Muonekano</label><select value={settings.theme} onChange={event => setSettings(current => ({ ...current, theme: event.target.value }))}><option>Dark</option><option>Light</option></select><label><input type="checkbox" checked={settings.autoSave} onChange={event => setSettings(current => ({ ...current, autoSave: event.target.checked }))} /> Hifadhi mabadiliko kiotomatiki</label><p className="privacy-note">Mipangilio hii huhifadhiwa kwenye kivinjari hiki.</p></div></section>}

        {notice && <div className="notice" role="status" style={{ margin: '16px 0' }}>{notice}</div>}
        <footer className="footer"><button type="button" className="brand" onClick={() => setActiveView('dashboard')}><span className="brand-mark">M</span><span>MWIJANO<span className="brand-ai"> AI</span></span></button><p>Waza ulipo. Dunia ione ulichonacho.</p><span>© 2026 MWIJANO AI · Mwanzo wa ubunifu</span></footer>
      </div>
    </div>
  )
}

export default App
