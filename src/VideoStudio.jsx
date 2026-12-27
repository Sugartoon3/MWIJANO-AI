import { useRef, useState } from 'react'
import './VideoStudio.css'
import { generateMock } from './ai'

export default function VideoStudio({ initialProject, onSave }) {
  const [mode, setMode] = useState(initialProject?.mode || 'generate')
  const [prompt, setPrompt] = useState(initialProject?.prompt || '')
  const [model, setModel] = useState(initialProject?.model || 'MWIJANO VIDEO 1.0')
  const [ratio, setRatio] = useState(initialProject?.ratio || '16:9')
  const [resolution, setResolution] = useState(initialProject?.resolution || '1080p')
  const [duration, setDuration] = useState(initialProject?.duration || '5 seconds')
  const [reference, setReference] = useState(null)
  const [video, setVideo] = useState(null)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [extendPrompt, setExtendPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const imageInput = useRef(null)
  const videoInput = useRef(null)

  const [projectId] = useState(() => initialProject?.id || `video-${Date.now()}`)
  const [projectName, setProjectName] = useState(initialProject?.name || '')
  const [saved, setSaved] = useState('')

  const saveProject = () => {
    const name = projectName.trim() || window.prompt('Jina la mradi:')?.trim()
    if (!name) return
    setProjectName(name)
    onSave({ ...initialProject, id: projectId, name, savedAt: new Date().toISOString(), mode, prompt, model, ratio, resolution, duration })
    setSaved('Imehifadhiwa ✓ (picha na video hazihifadhiwi bado)')
  }

  const generate = async () => {
    if (!prompt.trim()) return alert('Andika maelezo kwanza.')
    setMode('generate')
    setLoading(true)
    const [made] = await generateMock({ prompt, ratio })
    setResult(made)
    setLoading(false)
  }

  const handleImage = (event) => {
    const file = event.target.files?.[0]
    if (file) setReference(URL.createObjectURL(file))
  }
  const handleVideo = (event) => {
    const file = event.target.files?.[0]
    if (file) setVideo(URL.createObjectURL(file))
  }

  const placeholder = mode === 'generate'
    ? 'Elezea scene unayotaka kutengeneza...'
    : mode === 'edit'
      ? 'Eleza mabadiliko unayotaka kufanya kwenye video...'
      : 'Eleza aina ya mwendo unaotaka...'

  return (
    <section className="video-studio">
      <header className="vs-topbar">
        <div><span className="vs-kicker">MWIJANO AI WORKSPACE</span><h1>Video Studio</h1></div>
        <div className="vs-top-actions">{saved && <small role="status">{saved}</small>}<button className="vs-upload-main" type="button" onClick={saveProject}>💾 Hifadhi Mradi</button><span className="vs-status"><i /> Workspace Ready</span><button className="vs-icon-button" title="Settings">⚙</button></div>
      </header>

      <div className="vs-mode-tabs">
        <button className={mode === 'generate' ? 'active' : ''} onClick={() => setMode('generate')}><span>✦</span> Tengeneza Video</button>
        <button className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')}><span>◫</span> Hariri Video</button>
        <button className={mode === 'motion' ? 'active' : ''} onClick={() => setMode('motion')}><span>⌁</span> Motion Control</button>
      </div>

      <div className="vs-workspace">
        <div className="vs-canvas">
          {mode === 'generate' && result ? <img src={result.url} alt="Mfano wa majaribio" className="vs-reference-preview" />
            : mode === 'edit' && video ? <video src={video} controls className="vs-preview-video" />
            : reference && mode === 'generate' ? <img src={reference} alt="Reference" className="vs-reference-preview" />
            : <div className="vs-empty">
                <div className="vs-empty-icon">▶</div>
                <h2>{mode === 'generate' ? 'Video yako itaanzia hapa' : mode === 'edit' ? 'Anza kuhariri video yako' : 'Unda mwendo wa kipekee'}</h2>
                <p>{mode === 'generate' ? 'Andika maelezo ya video unayotaka kutengeneza.' : mode === 'edit' ? 'Pakia video unayotaka kuhariri.' : 'Pakia picha au video ya kuanzia motion control.'}</p>
                {mode !== 'generate' && <button className="vs-upload-main" onClick={() => videoInput.current?.click()}>+ Pakia Video</button>}
              </div>}
        </div>

        <div className="vs-composer-row">
          <div className="vs-prompt-panel">
            <div className="vs-prompt-main">
              <button className="vs-add-button" type="button" title="Ongeza picha" onClick={() => imageInput.current?.click()}>+</button>
              <div className="vs-prompt-content">
                <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={placeholder} aria-label="Maelezo ya video" />
                <div className="vs-prompt-hint">Unaweza kuelezea scene au kuongeza picha/video ya rejea. <span>Maudhui yatatengenezwa kwa AI.</span></div>
              </div>
            </div>

            {reference && <div className="vs-file-chip"><img src={reference} alt="Picha ya rejea" /><span>Picha ya rejea imeongezwa</span><button type="button" onClick={() => setReference(null)}>×</button></div>}
            {video && <div className="vs-file-chip vs-video-chip"><span>▶</span><span>Video imeongezwa</span><button type="button" onClick={() => setVideo(null)}>×</button></div>}

            <div className="vs-composer-bottom">
              <div className="vs-settings">
                <label className="vs-select-wrap"><span>◈</span><select value={model} onChange={(e) => setModel(e.target.value)} aria-label="Modeli"><option>MWIJANO VIDEO 1.0</option><option>MWIJANO CINEMATIC</option><option>MWIJANO MOTION</option></select></label>
                <label className="vs-select-wrap"><span>◉</span><select value={resolution} onChange={(e) => setResolution(e.target.value)} aria-label="Ubora"><option>720p</option><option>1080p</option><option>4K</option></select></label>
                <label className="vs-select-wrap"><span>◷</span><select value={duration} onChange={(e) => setDuration(e.target.value)} aria-label="Muda"><option>5 seconds</option><option>10 seconds</option><option>15 seconds</option></select></label>
                <label className="vs-select-wrap"><span>▣</span><select value={ratio} onChange={(e) => setRatio(e.target.value)} aria-label="Uwiano"><option>16:9</option><option>9:16</option><option>1:1</option><option>4:3</option><option>21:9</option></select></label>
              </div>
              <button className="vs-generate-button" type="button" onClick={generate} disabled={loading}>{loading ? 'Inatengeneza...' : 'Generate'} <span>✦</span></button>
            </div>
          </div>

          <div className="vs-tools-wrap">
            <button className={`vs-tools-button ${toolsOpen ? 'active' : ''}`} type="button" onClick={() => setToolsOpen((open) => !open)} aria-expanded={toolsOpen}><span className="vs-tools-icon">▦</span><span>Tools</span></button>
            {toolsOpen && <div className="vs-tools-popover"><strong>Video Tools</strong><button type="button" onClick={() => imageInput.current?.click()}>＋ Ongeza picha</button><button type="button" onClick={() => videoInput.current?.click()}>＋ Ongeza video</button><button type="button" onClick={() => setPrompt('')}>Futa prompt</button></div>}
          </div>
        </div>
      </div>

      <div className="vs-bottom-info"><span>MWIJANO AI · VIDEO WORKSPACE</span><span>Creative tools for your imagination</span></div>
      <input ref={imageInput} type="file" accept="image/*" hidden onChange={handleImage} />
      <input ref={videoInput} type="file" accept="video/*" hidden onChange={handleVideo} />
    </section>
  )
}