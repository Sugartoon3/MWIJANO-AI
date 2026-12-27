
import { useRef, useState } from 'react'
import './ImageStudio.css'
import { generateMock } from './ai'

function ImageStudio() {
  const [mode, setMode] = useState('generate')
  const [model, setModel] = useState('MWIJANO Image Pro')
  const [prompt, setPrompt] = useState('')
  const [negativePrompt, setNegativePrompt] = useState('')
  const [aspectRatio, setAspectRatio] = useState('16:9')
  const [resolution, setResolution] = useState('2K')
  const [imageCount, setImageCount] = useState('1')
  const [images, setImages] = useState([])
  const [results, setResults] = useState([])
  const [activeTab, setActiveTab] = useState('all')
  const [notice, setNotice] = useState('')
  const fileRef = useRef(null)
  const [loading, setLoading] = useState(false)

  const models = [
    'MWIJANO Image Pro',
    'MWIJANO Image Fast',
    'Cinematic Realism',
    'Creative Art',
    'Portrait Studio'
  ]

  function uploadImages(event) {
    const files = Array.from(event.target.files || [])
    const validFiles = files.filter(file => file.type.startsWith('image/'))
    const remaining = Math.max(0, 10 - images.length)

    if (validFiles.length > remaining) {
      setNotice('Unaweza kuweka picha zisizozidi 10.')
    }

    const selected = validFiles.slice(0, remaining).map(file => ({
      id: `${file.name}-${file.lastModified}-${Math.random()}`,
      name: file.name,
      url: URL.createObjectURL(file)
    }))

    setImages(old => [...old, ...selected])
    event.target.value = ''
  }

  function removeImage(id) {
    setImages(old => {
      const target = old.find(image => image.id === id)
      if (target) URL.revokeObjectURL(target.url)
      return old.filter(image => image.id !== id)
    })
  }

  async function createImageRequest() {
    if (!prompt.trim()) {
      setNotice('Tafadhali andika maelezo ya picha unayotaka.')
      return
    }

    setLoading(true)
    setNotice('Inatengeneza...')
    const made = await generateMock({ prompt, ratio: aspectRatio, count: Number(imageCount) })
    setResults(old => [...made, ...old])
    setLoading(false)
    setNotice('Mfano wa majaribio umeongezwa (si AI halisi bado).')
  }

  return (
    <div className="image-studio">

      <header className="image-header">
        <div>
          <span className="image-kicker">MWIJANO AI WORKSPACE</span>
          <h1>Image <span>Studio</span></h1>
          <p>Tengeneza picha zako kwa ubunifu usio na mipaka.</p>
        </div>
        <div className="image-header-status">
          <span className="status-light" />
          CREATIVE WORKSPACE
        </div>
      </header>

      <div className="image-workspace">

        <aside className="image-controls">

          <div className="image-mode-tabs">
            <button
              className={mode === 'generate' ? 'selected' : ''}
              onClick={() => setMode('generate')}
              type="button"
            >
              ✦ Text to Image
            </button>
            <button
              className={mode === 'edit' ? 'selected' : ''}
              onClick={() => setMode('edit')}
              type="button"
            >
              ◈ Image Edit
            </button>
          </div>

          <div className="image-control-section">
            <label className="image-label">AI MODEL</label>
            <select
              className="image-select model-select"
              value={model}
              onChange={event => setModel(event.target.value)}
            >
              {models.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <small className="image-help">Chagua muundo wa ubunifu unaotaka.</small>
          </div>

          {mode === 'edit' && (
            <div className="image-control-section">
              <label className="image-label">UPLOAD REFERENCE IMAGES</label>

              <button
                className="image-upload-area"
                type="button"
                onClick={() => fileRef.current?.click()}
              >
                <span>＋</span>
                <strong>Ongeza picha za kuhariri</strong>
                <small>PNG, JPG, WEBP · Hadi picha 10</small>
              </button>

              <div className="image-upload-grid">
                {images.map(image => (
                  <div className="uploaded-image" key={image.id}>
                    <img src={image.url} alt={image.name} />
                    <button
                      type="button"
                      onClick={() => removeImage(image.id)}
                      aria-label="Ondoa picha"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={uploadImages}
              />
            </div>
          )}

          {mode === 'generate' && (
            <div className="image-control-section">
              <label className="image-label">PROMPT</label>
              <textarea
                className="image-prompt"
                value={prompt}
                onChange={event => setPrompt(event.target.value)}
                placeholder="Eleza picha unayotaka kutengeneza kwa undani...

Mfano: Picha ya sinema ya kijana wa Kitanzania akiwa amesimama kwenye barabara ya mjini wakati wa machweo..."
                rows={7}
              />
              <div className="prompt-footer">
                <span>Eleza mandhari, wahusika na mwanga.</span>
                <span>{prompt.length} / 3000</span>
              </div>
            </div>
          )}

          {mode === 'edit' && (
            <div className="image-control-section">
              <label className="image-label">EDIT INSTRUCTIONS</label>
              <textarea
                className="image-prompt"
                value={prompt}
                onChange={event => setPrompt(event.target.value)}
                placeholder="Eleza mabadiliko unayotaka kufanya kwenye picha..."
                rows={6}
              />
            </div>
          )}

          <div className="image-control-section">
            <label className="image-label">NEGATIVE PROMPT</label>
            <textarea
              className="image-negative"
              value={negativePrompt}
              onChange={event => setNegativePrompt(event.target.value)}
              placeholder="Eleza vitu usivyotaka vionekane..."
              rows={2}
            />
          </div>

          <div className="image-control-section">
            <label className="image-label">ASPECT RATIO</label>
            <div className="ratio-options">
              {[
                ['1:1', '□', 'Square'],
                ['16:9', '▭', 'Landscape'],
                ['9:16', '▯', 'Portrait'],
                ['4:3', '▭', 'Classic'],
                ['21:9', '▬', 'Wide']
              ].map(([value, icon, name]) => (
                <button
                  type="button"
                  key={value}
                  className={aspectRatio === value ? 'ratio-option active' : 'ratio-option'}
                  onClick={() => setAspectRatio(value)}
                >
                  <span>{icon}</span>
                  <small>{name}</small>
                  <strong>{value}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="image-settings-row">
            <div className="image-control-section">
              <label className="image-label">RESOLUTION</label>
              <select
                className="image-select"
                value={resolution}
                onChange={event => setResolution(event.target.value)}
              >
                <option value="1K">1K</option>
                <option value="2K">2K</option>
                <option value="4K">4K</option>
              </select>
            </div>

            <div className="image-control-section">
              <label className="image-label">IMAGE COUNT</label>
              <select
                className="image-select"
                value={imageCount}
                onChange={event => setImageCount(event.target.value)}
              >
                <option value="1">1 Image</option>
                <option value="2">2 Images</option>
                <option value="3">3 Images</option>
                <option value="4">4 Images</option>
              </select>
            </div>
          </div>

          <div className="image-generate-footer">
            <div className="image-credit">
              <span>✦</span>
              <div>
                <strong>Credits</strong>
                <small>Itapangwa baadaye</small>
              </div>
            </div>

            <button
              type="button"
              className="image-create-button"
              onClick={createImageRequest}
              disabled={loading}
            >
              {loading ? 'Inatengeneza...' : '✦ Create Image'}
            </button>
          </div>

          {notice && (
            <p className="image-notice" role="status">{notice}</p>
          )}

        </aside>

        <main className="image-results">

          <div className="image-results-header">
            <div>
              <span className="image-kicker">YOUR CREATIVE SPACE</span>
              <h2>Image Gallery</h2>
            </div>

            <button
              type="button"
              className="image-clear-button"
              onClick={() => {
                setResults([])
                setNotice('Eneo la matokeo limeondolewa.')
              }}
            >
              ↻ Clear
            </button>
          </div>

          <div className="image-gallery-tabs">
            {[
              ['all', 'All Images'],
              ['generated', 'Generated'],
              ['uploaded', 'Uploaded']
            ].map(([id, label]) => (
              <button
                type="button"
                key={id}
                className={activeTab === id ? 'active' : ''}
                onClick={() => setActiveTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'all' && images.length === 0 && results.length === 0 ? (
            <div className="image-empty-state">
              <div className="empty-image-icon">
                <span>✧</span>
                <i />
              </div>
              <h3>Ubunifu wako unaanzia hapa</h3>
              <p>
                Andika maelezo ya picha upande wa kushoto.
                Picha zako na matokeo vitaonekana hapa.
              </p>
              <span className="empty-image-tip">MWIJANO AI · IMAGE WORKSPACE</span>
            </div>
          ) : (
            <div className="image-gallery-grid">
              {(activeTab !== 'generated' ? images : []).map(image => (
                <div className="image-gallery-card" key={image.id}>
                  <img src={image.url} alt={image.name} />
                  <div className="gallery-card-info">
                    <span>{image.name}</span>
                    <button
                      type="button"
                      onClick={() => removeImage(image.id)}
                    >
                      Ondoa
                    </button>
                  </div>
                </div>
              ))}

              {(activeTab !== 'uploaded' ? results : []).map(result => (
                <div className="image-gallery-card" key={result.id}>
                  <img src={result.url} alt="Generated result" />
                  <div className="gallery-card-info">
                    <span>{result.name}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="image-gallery-bottom">
            <span>MWIJANO AI IMAGE STUDIO</span>
            <span>Creative tools for your imagination ✦</span>
          </div>

        </main>
      </div>
    </div>
  )
}

export default ImageStudio
