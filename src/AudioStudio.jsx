import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './AudioStudio.css'

const COLORS = ['#10cde0', '#159ed0', '#8274d9', '#d52bc7', '#9a37df', '#a34bd7', '#e52ca8', '#55c58a']
const DEFAULT_SETTINGS = { volume: 75, pan: 0, muted: false, solo: false, armed: false }
const DEFAULT_EFFECTS = { eq: false, compressor: false, delay: false }
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
function formatTime(seconds = 0) {
  if (!Number.isFinite(seconds)) return '00:00'
  const mins = Math.floor(Math.max(0, seconds) / 60)
  const secs = Math.floor(Math.max(0, seconds) % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}
function formatFileSize(bytes = 0) {
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
function createWaveform(buffer, count = 220, offset = 0, duration = buffer.duration) {
  const data = buffer.getChannelData(0)
  const startIndex = Math.floor(offset * buffer.sampleRate)
  const frameCount = Math.max(1, Math.floor(duration * buffer.sampleRate))
  const block = Math.max(1, Math.floor(frameCount / count))
  const peaks = []
  for (let i = 0; i < count; i++) {
    let peak = 0
    const from = startIndex + i * block
    for (let j = 0; j < block && from + j < Math.min(data.length, startIndex + frameCount); j++) peak = Math.max(peak, Math.abs(data[from + j]))
    peaks.push(Math.max(3, peak * 100))
  }
  return peaks
}
function encodeWav(audioBuffer) {
  const channels = audioBuffer.numberOfChannels, sampleRate = audioBuffer.sampleRate, frames = audioBuffer.length
  const bytesPerSample = 2, dataSize = frames * channels * bytesPerSample
  const array = new ArrayBuffer(44 + dataSize), view = new DataView(array)
  const write = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)) }
  write(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true); write(8, 'WAVE'); write(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channels, true)
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * channels * 2, true)
  view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, dataSize, true)
  let offset = 44
  for (let i = 0; i < frames; i++) for (let ch = 0; ch < channels; ch++) {
    const sample = clamp(audioBuffer.getChannelData(ch)[i], -1, 1)
    view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true); offset += 2
  }
  return new Blob([array], { type: 'audio/wav' })
}

function AudioStudio() {
  const [tab, setTab] = useState('music')
  const [tracks, setTracks] = useState([])
  const [bpm, setBpm] = useState(124)
  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [playhead, setPlayhead] = useState(0)
  const [masterVolume, setMasterVolume] = useState(75)
  const [selectedTrackId, setSelectedTrackId] = useState(null)
  const [selectedClip, setSelectedClip] = useState(null)
  const [trackEffects, setTrackEffects] = useState({})
  const [audioError, setAudioError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [snap, setSnap] = useState(true)
  const [grid, setGrid] = useState('1/4')
  const [metronome, setMetronome] = useState(false)
  const [detectingTempo, setDetectingTempo] = useState(false)
  const [tempoStatus, setTempoStatus] = useState('')
  const [tool, setTool] = useState('pointer')
  const [zoom, setZoom] = useState(1)
  const [trackHeight, setTrackHeight] = useState(105)
  const [history, setHistory] = useState({ past: [], future: [] })

  const fileInputRef = useRef(null)
  const contextRef = useRef(null)
  const masterRef = useRef(null)
  const sourcesRef = useRef([])
  const trackNodesRef = useRef({})
  const startTimeRef = useRef(0)
  const offsetRef = useRef(0)
  const tracksRef = useRef([])
  const settingsRef = useRef({})
  const masterVolumeRef = useRef(75)
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const recordingTrackRef = useRef(null)
  const recordingStartRef = useRef(0)
  const dragRef = useRef(null)
  const metronomeTimerRef = useRef(null)
  const nextBeatRef = useRef(0)
  const playheadRef = useRef(0)
  const timelineRef = useRef(null)

  const tabs = [['music', '♫', 'Music Studio'], ['lyrics', '✍', 'Lyrics Generator'], ['voice', '🎙', 'AI Voice'], ['effects', '✦', 'Sound Effects'], ['editor', '🎧', 'Audio Editor']]

  useEffect(() => { tracksRef.current = tracks }, [tracks])
  useEffect(() => { playheadRef.current = playhead }, [playhead])
  useEffect(() => { masterVolumeRef.current = masterVolume }, [masterVolume])
  const [channelSettings, setChannelSettings] = useState({})
  useEffect(() => { settingsRef.current = channelSettings }, [channelSettings])

  const projectDuration = useMemo(() => Math.max(0, ...tracks.flatMap(t => t.clips.map(c => c.start + c.duration))), [tracks])
  const pixelsPerSecond = 42 * zoom
  const timelineWidth = Math.max(900, (projectDuration + 20) * pixelsPerSecond)
  const selectedTrack = tracks.find(t => t.id === selectedTrackId) || null
  const selectedClipData = selectedClip ? tracks.find(t => t.id === selectedClip.trackId)?.clips.find(c => c.id === selectedClip.clipId) : null

  const getAudioContext = useCallback(() => {
    if (!contextRef.current) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) throw new Error('Browser hii haiungi mkono Web Audio API.')
      const ctx = new Ctx(), master = ctx.createGain()
      master.gain.value = masterVolumeRef.current / 100
      master.connect(ctx.destination)
      contextRef.current = ctx; masterRef.current = master
    }
    return contextRef.current
  }, [])

  const clearSources = useCallback(() => {
    sourcesRef.current.forEach(source => { try { source.stop() } catch {} try { source.disconnect() } catch {} })
    sourcesRef.current = []
  }, [])

  const pushHistory = useCallback((nextTracks) => {
    setHistory(old => ({ past: [...old.past.slice(-79), tracksRef.current], future: [] }))
    tracksRef.current = nextTracks
    setTracks(nextTracks)
  }, [])

  const undo = useCallback(() => {
    setHistory(old => {
      if (!old.past.length) return old
      const previous = old.past[old.past.length - 1]
      const current = tracksRef.current
      tracksRef.current = previous; setTracks(previous)
      return { past: old.past.slice(0, -1), future: [current, ...old.future] }
    })
    stopPlayback()
  }, [])
  const redo = useCallback(() => {
    setHistory(old => {
      if (!old.future.length) return old
      const next = old.future[0]
      const current = tracksRef.current
      tracksRef.current = next; setTracks(next)
      return { past: [...old.past, current], future: old.future.slice(1) }
    })
    stopPlayback()
  }, [])

  const applyMixer = useCallback(() => {
    const ctx = contextRef.current
    if (!ctx) return
    const all = tracksRef.current, settings = settingsRef.current
    const hasSolo = all.some(t => settings[t.id]?.solo)
    all.forEach(track => {
      const node = trackNodesRef.current[track.id]
      if (!node) return
      const s = { ...DEFAULT_SETTINGS, ...settings[track.id] }
      node.gain.setTargetAtTime(s.muted || (hasSolo && !s.solo) ? 0 : s.volume / 100, ctx.currentTime, 0.015)
      if (node.pan) node.pan.pan.setTargetAtTime(s.pan / 100, ctx.currentTime, 0.015)
    })
    if (masterRef.current) masterRef.current.gain.setTargetAtTime(masterVolumeRef.current / 100, ctx.currentTime, 0.015)
  }, [])

  function updateChannel(id, property, value) {
    // Update the audio settings ref synchronously so live playback reacts immediately.
    const current = settingsRef.current || {}
    let next = { ...current, [id]: { ...DEFAULT_SETTINGS, ...current[id], [property]: value } }
    if (property === 'armed' && value) {
      next = Object.fromEntries(Object.entries(next).map(([key, item]) => [key, { ...DEFAULT_SETTINGS, ...item, armed: key === id }]))
    }
    settingsRef.current = next
    setChannelSettings(next)
    applyMixer()
  }

  async function detectTempo() {
    const clips = tracksRef.current.flatMap(track => track.clips.map(clip => ({ clip, trackId: track.id })))
    if (!clips.length) return setAudioError('Ingiza beat au wimbo kwanza ili Tempo Detector ichambue BPM.')
    setDetectingTempo(true)
    setAudioError('')
    setTempoStatus('')
    try {
      // Analyse each imported clip's amplitude-onset envelope and choose the clearest tempo estimate.
      const candidates = clips.map(({ clip }) => {
        const buffer = clip.buffer
        const channel = buffer.getChannelData(0)
        const frameSize = Math.max(1, Math.floor(buffer.sampleRate * 0.01)) // 10 ms envelope
        const frameCount = Math.min(9000, Math.floor((clip.duration * buffer.sampleRate) / frameSize))
        if (frameCount < 100) return null
        const envelope = new Float32Array(frameCount)
        for (let frame = 0; frame < frameCount; frame++) {
          const start = Math.floor(clip.offset * buffer.sampleRate) + frame * frameSize
          const end = Math.min(channel.length, start + frameSize)
          let energy = 0
          for (let i = start; i < end; i++) energy += channel[i] * channel[i]
          envelope[frame] = Math.sqrt(energy / Math.max(1, end - start))
        }
        const onset = new Float32Array(frameCount)
        for (let i = 1; i < frameCount; i++) onset[i] = Math.max(0, envelope[i] - envelope[i - 1])
        let best = { bpm: 0, score: 0 }
        for (let lag = 30; lag <= 100; lag++) {
          let correlation = 0, normA = 0, normB = 0
          for (let i = lag; i < frameCount; i++) {
            const a = onset[i], b = onset[i - lag]
            correlation += a * b; normA += a * a; normB += b * b
          }
          const score = correlation / Math.sqrt((normA * normB) || 1)
          if (score > best.score) best = { bpm: 6000 / lag, score }
        }
        return best.bpm ? best : null
      }).filter(Boolean)
      if (!candidates.length) throw new Error('Audio ni fupi sana au haina taarifa za kutosha za beat.')
      candidates.sort((a, b) => b.score - a.score)
      let detected = candidates[0].bpm
      // Prefer a conventional beat range while retaining the detected pulse.
      while (detected < 70) detected *= 2
      while (detected > 180) detected /= 2
      detected = clamp(Math.round(detected), 40, 240)
      setBpm(detected)
      setTempoStatus(`Tempo imegunduliwa: ${detected} BPM. Metronome sasa itatumia tempo hii.`)
    } catch (error) {
      console.error(error)
      setAudioError(error.message || 'Imeshindikana kugundua tempo ya audio hii.')
    } finally {
      setDetectingTempo(false)
    }
  }

  function setTracksSafely(updater) {
    const next = typeof updater === 'function' ? updater(tracksRef.current) : updater
    pushHistory(next)
  }

  async function addAudioFiles(files) {
    const list = Array.from(files || []).filter(f => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(f.name))
    if (!list.length) return
    try {
      const ctx = getAudioContext()
      for (const file of list) {
        const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
        const id = makeId(), clipId = makeId(), url = URL.createObjectURL(file)
        const clip = { id: clipId, name: file.name, buffer, peaks: createWaveform(buffer), start: 0, offset: 0, duration: buffer.duration, color: COLORS[tracksRef.current.length % COLORS.length] }
        const track = { id, name: file.name.replace(/\.[^/.]+$/, ''), file, url, color: COLORS[tracksRef.current.length % COLORS.length], clips: [clip] }
        const next = [...tracksRef.current, track]
        tracksRef.current = next; setTracks(next)
        setChannelSettings(old => ({ ...old, [id]: { ...DEFAULT_SETTINGS } }))
        setTrackEffects(old => ({ ...old, [id]: DEFAULT_EFFECTS }))
        setSelectedTrackId(id)
      }
      setAudioError('')
    } catch (error) { console.error(error); setAudioError('Imeshindikana kusoma audio. Jaribu MP3 au WAV.') }
  }

  function handleAddTracks(event) { addAudioFiles(event.target.files); event.target.value = '' }
  function addEmptyTrack() {
    const id = makeId(), track = { id, name: `Audio Track ${tracksRef.current.length + 1}`, color: COLORS[tracksRef.current.length % COLORS.length], clips: [] }
    setTracksSafely([...tracksRef.current, track]); setSelectedTrackId(id)
    setChannelSettings(old => ({ ...old, [id]: { ...DEFAULT_SETTINGS } })); setTrackEffects(old => ({ ...old, [id]: DEFAULT_EFFECTS }))
  }
  function removeTrack(id) {
    const next = tracksRef.current.filter(t => t.id !== id)
    const removed = tracksRef.current.find(t => t.id === id)
    if (removed?.url) URL.revokeObjectURL(removed.url)
    setTracksSafely(next); setChannelSettings(old => { const copy = { ...old }; delete copy[id]; return copy })
    if (selectedTrackId === id) setSelectedTrackId(next[0]?.id || null)
    if (selectedClip?.trackId === id) setSelectedClip(null)
    stopPlayback()
  }

  function updateClip(trackId, clipId, changes) {
    setTracksSafely(tracksRef.current.map(t => t.id !== trackId ? t : { ...t, clips: t.clips.map(c => c.id === clipId ? { ...c, ...changes } : c) }))
  }
  function deleteSelectedClip() {
    if (!selectedClip) return
    setTracksSafely(tracksRef.current.map(t => t.id !== selectedClip.trackId ? t : { ...t, clips: t.clips.filter(c => c.id !== selectedClip.clipId) }))
    setSelectedClip(null); stopPlayback()
  }
  function duplicateSelectedClip() {
    if (!selectedClip) return
    const track = tracksRef.current.find(t => t.id === selectedClip.trackId), clip = track?.clips.find(c => c.id === selectedClip.clipId)
    if (!clip) return
    const copy = { ...clip, id: makeId(), start: clip.start + clip.duration }
    setTracksSafely(tracksRef.current.map(t => t.id === track.id ? { ...t, clips: [...t.clips, copy] } : t))
    setSelectedClip({ trackId: track.id, clipId: copy.id })
  }
  function snapTime(value) {
    if (!snap) return Math.max(0, value)
    const beat = 60 / bpm
    const unit = grid === 'Bar' ? beat * 4 : grid === 'Beat' ? beat : grid === '1/2' ? beat / 2 : grid === '1/8' ? beat / 8 : grid === '1/16' ? beat / 16 : beat / 4
    return Math.max(0, Math.round(value / unit) * unit)
  }
  function splitSelectedClip() {
    if (!selectedClip) return setAudioError('Chagua clip unayotaka kuigawa kwanza.')
    const track = tracksRef.current.find(t => t.id === selectedClip.trackId), clip = track?.clips.find(c => c.id === selectedClip.clipId)
    const cutAt = playhead
    if (!clip || cutAt <= clip.start + 0.01 || cutAt >= clip.start + clip.duration - 0.01) return setAudioError('Weka playhead ndani ya clip unayotaka kugawa.')
    const leftDuration = cutAt - clip.start, rightDuration = clip.duration - leftDuration
    const left = { ...clip, duration: leftDuration, peaks: createWaveform(clip.buffer, 220, clip.offset, leftDuration) }
    const right = { ...clip, id: makeId(), start: cutAt, offset: clip.offset + leftDuration, duration: rightDuration, peaks: createWaveform(clip.buffer, 220, clip.offset + leftDuration, rightDuration) }
    setTracksSafely(tracksRef.current.map(t => t.id === track.id ? { ...t, clips: t.clips.flatMap(c => c.id === clip.id ? [left, right] : [c]) } : t))
    setSelectedClip({ trackId: track.id, clipId: right.id }); setAudioError('')
  }

  function moveClipTo(trackId, clipId, newTrackId, newStart) {
    const from = tracksRef.current.find(t => t.id === trackId), clip = from?.clips.find(c => c.id === clipId)
    if (!clip) return
    const start = snapTime(newStart)
    const next = tracksRef.current.map(t => {
      if (t.id === trackId && t.id === newTrackId) return { ...t, clips: t.clips.map(c => c.id === clipId ? { ...c, start } : c) }
      if (t.id === trackId) return { ...t, clips: t.clips.filter(c => c.id !== clipId) }
      if (t.id === newTrackId) return { ...t, clips: [...t.clips, { ...clip, start }] }
      return t
    })
    setTracksSafely(next); setSelectedClip({ trackId: newTrackId, clipId })
  }
  function startClipDrag(event, trackId, clip) {
    if (tool === 'split') { setSelectedClip({ trackId, clipId: clip.id }); return }
    if (tool === 'select') { setSelectedClip({ trackId, clipId: clip.id }); setSelectedTrackId(trackId); return }
    event.stopPropagation(); setSelectedClip({ trackId, clipId: clip.id }); setSelectedTrackId(trackId)
    dragRef.current = { trackId, clipId: clip.id, startX: event.clientX, startY: event.clientY, originalStart: clip.start, targetTrackId: trackId, moved: false }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  function handleClipDrag(event) {
    const drag = dragRef.current
    if (!drag) return
    if (Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY) > 3) drag.moved = true
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-track-id]')
    if (row) drag.targetTrackId = row.dataset.trackId
    const seconds = (event.clientX - drag.startX) / pixelsPerSecond
    const previewStart = snapTime(drag.originalStart + seconds)
    const el = document.querySelector(`[data-clip-id="${drag.clipId}"]`)
    if (el) el.style.transform = `translate(${(previewStart - drag.originalStart) * pixelsPerSecond}px, ${(tracksRef.current.findIndex(t => t.id === drag.targetTrackId) - tracksRef.current.findIndex(t => t.id === drag.trackId)) * trackHeight}px)`
  }
  function endClipDrag() {
    const drag = dragRef.current
    if (drag?.moved) {
      const seconds = (window.__lastPointerX - drag.startX) / pixelsPerSecond
      moveClipTo(drag.trackId, drag.clipId, drag.targetTrackId, drag.originalStart + seconds)
    }
    document.querySelectorAll('.clip').forEach(el => { el.style.transform = '' })
    dragRef.current = null
  }

  function makeTrackOutput(ctx, track) {
    if (trackNodesRef.current[track.id]) return trackNodesRef.current[track.id]
    const gain = ctx.createGain(), pan = ctx.createStereoPanner()
    const setting = { ...DEFAULT_SETTINGS, ...settingsRef.current[track.id] }
    gain.gain.value = setting.volume / 100; pan.pan.value = setting.pan / 100
    let node = gain
    const fx = trackEffects[track.id] || DEFAULT_EFFECTS
    if (fx.eq) { const low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 180; low.gain.value = 2; high.type = 'highshelf'; high.frequency.value = 6500; high.gain.value = 2; node.connect(low); low.connect(high); node = high }
    if (fx.compressor) { const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 3; node.connect(comp); node = comp }
    if (fx.delay) { const delay = ctx.createDelay(1), wet = ctx.createGain(); delay.delayTime.value = 0.28; wet.gain.value = 0.16; node.connect(delay); delay.connect(wet); wet.connect(masterRef.current) }
    node.connect(pan); pan.connect(masterRef.current)
    trackNodesRef.current[track.id] = { gain, pan }
    return trackNodesRef.current[track.id]
  }

  function scheduleMetronome(ctx, fromOffset) {
    if (!metronome) return
    const beat = 60 / bpm
    const first = Math.ceil(fromOffset / beat)
    nextBeatRef.current = ctx.currentTime + Math.max(0, first * beat - fromOffset)
    const schedule = () => {
      while (nextBeatRef.current < ctx.currentTime + 0.12) {
        const beatIndex = Math.round((nextBeatRef.current - (ctx.currentTime - 0.12)) / beat)
        const osc = ctx.createOscillator(), gain = ctx.createGain()
        osc.frequency.value = beatIndex % 4 === 0 ? 1200 : 850
        gain.gain.setValueAtTime(0.0001, nextBeatRef.current)
        gain.gain.exponentialRampToValueAtTime(0.22, nextBeatRef.current + 0.003)
        gain.gain.exponentialRampToValueAtTime(0.0001, nextBeatRef.current + 0.045)
        osc.connect(gain); gain.connect(ctx.destination); osc.start(nextBeatRef.current); osc.stop(nextBeatRef.current + 0.05)
        nextBeatRef.current += beat
      }
    }
    window.clearInterval(metronomeTimerRef.current)
    metronomeTimerRef.current = window.setInterval(schedule, 25)
  }

  async function startPlayback() {
    if (!tracksRef.current.some(t => t.clips.length)) return setAudioError('Ongeza audio kwenye arrangement kwanza.')
    try {
      const ctx = getAudioContext(); await ctx.resume(); clearSources()
      const offset = offsetRef.current >= projectDuration ? 0 : offsetRef.current
      offsetRef.current = offset
      const all = tracksRef.current, settings = settingsRef.current, hasSolo = all.some(t => settings[t.id]?.solo)
      all.forEach(track => {
        const setting = { ...DEFAULT_SETTINGS, ...settings[track.id] }
        if (setting.muted || (hasSolo && !setting.solo)) return
        const output = makeTrackOutput(ctx, track)
        track.clips.forEach(clip => {
          const elapsed = Math.max(0, offset - clip.start), remaining = clip.duration - elapsed
          if (clip.start + clip.duration <= offset || remaining <= 0) return
          const source = ctx.createBufferSource(), when = ctx.currentTime + Math.max(0, clip.start - offset)
          source.buffer = clip.buffer; source.connect(output.gain)
          source.start(when, clip.offset + elapsed, Math.min(remaining, clip.buffer.duration - clip.offset - elapsed))
          sourcesRef.current.push(source)
        })
      })
      startTimeRef.current = ctx.currentTime - offset; setPlayhead(offset); setPlaying(true); setAudioError('')
      if (metronome) scheduleMetronome(ctx, offset)
    } catch (error) { console.error(error); setAudioError('Imeshindikana kuanzisha playback.') }
  }
  function pausePlayback() {
    if (playing) { const ctx = contextRef.current; if (ctx) offsetRef.current = clamp(ctx.currentTime - startTimeRef.current, 0, projectDuration); setPlayhead(offsetRef.current) }
    clearSources(); setPlaying(false); window.clearInterval(metronomeTimerRef.current)
  }
  function stopPlayback() {
    clearSources(); offsetRef.current = 0; setPlayhead(0); setPlaying(false); window.clearInterval(metronomeTimerRef.current)
  }
  function goToStart() { pausePlayback(); offsetRef.current = 0; setPlayhead(0) }
  function goToEnd() { pausePlayback(); offsetRef.current = projectDuration; setPlayhead(projectDuration) }
  function seekTo(seconds) {
    const pos = clamp(seconds, 0, Math.max(projectDuration, seconds))
    if (playing) { pausePlayback() }
    offsetRef.current = pos; setPlayhead(pos)
  }
  function seekTimeline(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left
    seekTo(Math.max(0, x / pixelsPerSecond))
  }

  useEffect(() => {
    if (playing && metronome && contextRef.current) scheduleMetronome(contextRef.current, playheadRef.current)
    else if (!metronome) window.clearInterval(metronomeTimerRef.current)
  }, [metronome, playing, bpm])

  useEffect(() => {
    if (!playing) return undefined
    let frame
    const tick = () => {
      const ctx = contextRef.current
      if (!ctx) return
      const pos = Math.min(projectDuration, ctx.currentTime - startTimeRef.current)
      setPlayhead(pos)
      if (pos >= projectDuration) { stopPlayback(); return }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, projectDuration])

  async function toggleRecording() {
    if (recording) { recorderRef.current?.stop(); return }
    const armedTrack = tracksRef.current.find(t => t.id === selectedTrackId && settingsRef.current[t.id]?.armed) || tracksRef.current.find(t => settingsRef.current[t.id]?.armed)
    if (!armedTrack) return setAudioError('Chagua track, kisha washa R (Record Arm) kabla ya kurekodi.')
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone haipatikani')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream; chunksRef.current = []; recordingTrackRef.current = armedTrack.id
      recordingStartRef.current = playheadRef.current
      const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported?.(type))
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      recorderRef.current = recorder
      recorder.ondataavailable = e => { if (e.data.size) chunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        try {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
          const ctx = getAudioContext(), buffer = await ctx.decodeAudioData(await blob.arrayBuffer())
          const trackId = recordingTrackRef.current, track = tracksRef.current.find(t => t.id === trackId)
          if (track) {
            const clip = { id: makeId(), name: `Recording ${formatTime(recordingStartRef.current)}`, buffer, peaks: createWaveform(buffer), start: recordingStartRef.current, offset: 0, duration: buffer.duration, color: track.color }
            setTracksSafely(tracksRef.current.map(t => t.id === trackId ? { ...t, clips: [...t.clips, clip] } : t))
            setSelectedClip({ trackId, clipId: clip.id })
          }
        } catch (error) { console.error(error); setAudioError('Recording imefanyika lakini browser imeshindwa kuisoma.') }
        stream.getTracks().forEach(t => t.stop()); streamRef.current = null; setRecording(false)
      }
      recorder.start(150); setRecording(true); setAudioError('')
    } catch (error) { console.error(error); setAudioError('Imeshindikana kurekodi. Ruhusu browser kutumia microphone.'); setRecording(false) }
  }

  async function exportProject() {
    const all = tracksRef.current.filter(t => t.clips.length)
    if (!all.length) return setAudioError('Hakuna audio ya ku-export.')
    setExporting(true)
    try {
      const rate = 44100, length = Math.max(1, Math.ceil(projectDuration * rate)), offline = new OfflineAudioContext(2, length, rate)
      const master = offline.createGain(); master.gain.value = masterVolumeRef.current / 100; master.connect(offline.destination)
      const hasSolo = all.some(t => channelSettings[t.id]?.solo)
      all.forEach(track => {
        const s = { ...DEFAULT_SETTINGS, ...channelSettings[track.id] }
        if (s.muted || (hasSolo && !s.solo)) return
        const gain = offline.createGain(), pan = offline.createStereoPanner(); gain.gain.value = s.volume / 100; pan.pan.value = s.pan / 100; gain.connect(pan); pan.connect(master)
        track.clips.forEach(clip => { const src = offline.createBufferSource(); src.buffer = clip.buffer; src.connect(gain); src.start(clip.start, clip.offset, Math.min(clip.duration, clip.buffer.duration - clip.offset)) })
      })
      const wav = encodeWav(await offline.startRendering()), url = URL.createObjectURL(wav), a = document.createElement('a')
      a.href = url; a.download = 'MWIJANO-AI-Mix.wav'; a.click(); URL.revokeObjectURL(url); setAudioError('')
    } catch (error) { console.error(error); setAudioError('Export imeshindikana. Jaribu tena.') } finally { setExporting(false) }
  }

  useEffect(() => {
    const onKeyDown = event => {
      const tag = event.target?.tagName?.toLowerCase()
      const typing = ['input', 'textarea', 'select'].includes(tag) || event.target?.isContentEditable
      if (event.code === 'Space' && !typing) { event.preventDefault(); playing ? pausePlayback() : startPlayback() }
      if (typing) return
      if (event.key === 'Home') { event.preventDefault(); goToStart() }
      if (event.key === 'End') { event.preventDefault(); goToEnd() }
      if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); deleteSelectedClip() }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); event.shiftKey ? redo() : undo() }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') { event.preventDefault(); redo() }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  useEffect(() => () => {
    clearSources(); window.clearInterval(metronomeTimerRef.current)
    tracksRef.current.forEach(t => { if (t.url) URL.revokeObjectURL(t.url) })
    streamRef.current?.getTracks().forEach(t => t.stop())
    contextRef.current?.close()
  }, [clearSources])

  const mixerChannels = [...tracks, { id: 'master', name: 'MASTER' }]
  const bars = Math.max(16, Math.ceil((projectDuration + 8) / (240 / bpm)))

  return (
    <div className="audio-studio">
      <header className="audio-header"><div><span className="audio-kicker">MWIJANO AI WORKSPACE</span><h1>Audio <span>Studio</span></h1></div><span className="studio-version">PRO AUDIO WORKSTATION</span></header>
      <nav className="audio-tabs">{tabs.map(([id, icon, name]) => <button key={id} className={tab === id ? 'audio-tab active' : 'audio-tab'} onClick={() => setTab(id)}>{icon} {name}</button>)}</nav>
      {tab === 'music' && <div className="daw">
        <div className="daw-toolbar">
          <div className="daw-tools">
            {[['pointer', '↖', 'Pointer'], ['draw', '✎', 'Draw'], ['split', '✂', 'Split'], ['select', '▱', 'Select']].map(([id, icon, label]) => <button key={id} title={label} className={tool === id ? 'playing' : ''} onClick={() => setTool(id)}>{icon}</button>)}
            <button title="Delete selected clip" onClick={deleteSelectedClip}>×</button><button title="Duplicate selected clip" onClick={duplicateSelectedClip}>▣</button>
            <span className="toolbar-divider" />
            <button title="Undo (Ctrl+Z)" onClick={undo} disabled={!history.past.length}>↶ Undo</button><button title="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!history.future.length}>↷ Redo</button>
            <span className="toolbar-divider" />
            <button className={snap ? 'playing' : ''} onClick={() => setSnap(v => !v)}>Snap {snap ? 'ON' : 'OFF'}</button>
            <select aria-label="Grid resolution" value={grid} onChange={e => setGrid(e.target.value)}><option>Bar</option><option>Beat</option><option>1/2</option><option>1/4</option><option>1/8</option><option>1/16</option></select>
            <button className={metronome ? 'playing' : ''} onClick={() => setMetronome(v => !v)}>♩ Click {metronome ? 'ON' : 'OFF'}</button>
            <button onClick={detectTempo} disabled={detectingTempo}>{detectingTempo ? 'ANALYZING…' : '⏱ TEMPO DETECTOR'}</button>
          </div>
          <div className="daw-transport">
            <button title="Go to start (Home)" onClick={goToStart}>|◀</button><button title="Go to end (End)" onClick={goToEnd}>▶|</button><button title="Stop" onClick={stopPlayback}>■</button><button title="Pause" onClick={pausePlayback}>Ⅱ</button><button title="Play (Space)" className={playing ? 'playing' : ''} onClick={() => playing ? pausePlayback() : startPlayback()}>▶</button><button title="Record" className="record" onClick={toggleRecording}>{recording ? '■' : '●'}</button>
          </div>
          <div className="daw-project-settings"><label>BPM <input type="number" min="40" max="240" value={bpm} onChange={e => setBpm(clamp(Number(e.target.value) || 40, 40, 240))} /></label><span className="project-time">{formatTime(playhead)} / {formatTime(projectDuration)}</span><button className="audio-primary" onClick={exportProject} disabled={exporting}>{exporting ? 'EXPORTING...' : 'EXPORT WAV'}</button></div>
        </div>
        <div className="daw-main">
          <aside className="library"><div className="library-tabs"><button className="selected">Library</button><button>Files</button><button>Tracks</button></div><input className="library-search" placeholder="⌕ Search audio..." /><div className="library-categories">{['◈ All', '♫ Audio', '▰ Bass', '⌁ Synth', '♩ Vocal', '▦ FX'].map(x => <button key={x}>{x}</button>)}</div><div className="library-heading">YOUR AUDIO FILES</div>{tracks.length === 0 ? <p className="audio-note">Audio zako zitaonekana hapa.</p> : tracks.map(t => <div className="sound-file" key={t.id}><span style={{ color: t.color }}>◢</span><div>{t.name}<small>{t.clips.length} clips · {t.file ? formatFileSize(t.file.size) : 'Track'}</small></div></div>)}</aside>
          <section className="arrangement">
            <div className="arrangement-top"><strong>ARRANGEMENT</strong><div className="arrangement-actions"><span>{playing ? '● PLAYING' : recording ? '● RECORDING' : 'READY'}</span><input ref={fileInputRef} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac" multiple onChange={handleAddTracks} hidden /><button className="audio-upload" onClick={() => fileInputRef.current?.click()}>+ ADD AUDIO</button><button className="audio-upload" onClick={addEmptyTrack}>+ TRACK</button></div></div>
            {audioError && <p role="alert" className="audio-error">{audioError}</p>}
            {tempoStatus && <p role="status" className="audio-note">{tempoStatus}</p>}
            <div className="timeline-tools"><label>Horizontal zoom <input type="range" min="0.35" max="3.5" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label><button onClick={() => setZoom(v => clamp(v / 1.2, .35, 3.5))}>−</button><button onClick={() => setZoom(v => clamp(v * 1.2, .35, 3.5))}>＋</button><label>Track height <input type="range" min="70" max="190" step="5" value={trackHeight} onChange={e => setTrackHeight(Number(e.target.value))} /></label><button title="Zoom tracks taller" onClick={() => setTrackHeight(v => clamp(v + 10, 70, 190))}>↕＋</button><button title="Zoom tracks shorter" onClick={() => setTrackHeight(v => clamp(v - 10, 70, 190))}>↕−</button></div>
            <div className="timeline-scroll" ref={timelineRef}>
              <div className="timeline-content" style={{ width: `${Math.max(100, timelineWidth / 9)}%`, minWidth: `${timelineWidth}px` }}>
                <div className="timeline-ruler" style={{ marginLeft: 94, width: `calc(100% - 94px)` }} onClick={seekTimeline}>{Array.from({ length: bars }, (_, i) => <span key={i} style={{ minWidth: `${240 / bpm * pixelsPerSecond}px` }}>{i + 1}</span>)}</div>
                <div className="section-markers" style={{ marginLeft: 94, width: `calc(100% - 94px)` }}>{['INTRO', 'BUILD', 'DROP', 'BREAK', 'OUTRO'].map(x => <span key={x}>{x}</span>)}</div>
                {tracks.length === 0 && <div className="empty-arrangement"><strong>Arrangement yako iko tupu</strong><p>Bonyeza ADD AUDIO kuingiza sauti zako au + TRACK kuanza kurekodi.</p></div>}
                {tracks.map(track => <div className={`daw-track ${selectedTrackId === track.id ? 'track-selected' : ''}`} key={track.id} data-track-id={track.id} style={{ minHeight: trackHeight, gridTemplateColumns: '94px minmax(0, 1fr)' }}>
                  <div className="track-label" onClick={() => setSelectedTrackId(track.id)}><i style={{ background: track.color }} /><div><strong>{track.name}</strong><small>{track.clips.length} Clips</small><div className="track-arm-buttons"><button className={channelSettings[track.id]?.muted ? 'active mute' : ''} onClick={e => { e.stopPropagation(); updateChannel(track.id, 'muted', !channelSettings[track.id]?.muted) }}>M</button><button className={channelSettings[track.id]?.solo ? 'active solo' : ''} onClick={e => { e.stopPropagation(); updateChannel(track.id, 'solo', !channelSettings[track.id]?.solo) }}>S</button><button className={channelSettings[track.id]?.armed ? 'active arm' : ''} onClick={e => { e.stopPropagation(); updateChannel(track.id, 'armed', !channelSettings[track.id]?.armed) }}>R</button></div></div><button title="Remove track" onClick={() => removeTrack(track.id)}>×</button></div>
                  <div className="track-content" onPointerDown={e => { if (e.target === e.currentTarget) { setSelectedTrackId(track.id); seekTimeline(e) } }} onPointerMove={e => { if (dragRef.current) { window.__lastPointerX = e.clientX; handleClipDrag(e) } }} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} onDoubleClick={e => { if (tool === 'draw') seekTimeline(e) }} style={{ minHeight: trackHeight, backgroundSize: `${pixelsPerSecond * (240 / bpm)}px 100%` }}>
                    {track.clips.map(clip => { const selected = selectedClip?.clipId === clip.id; return <div key={clip.id} data-clip-id={clip.id} className={`clip ${selected ? 'clip-selected' : ''}`} onPointerDown={e => startClipDrag(e, track.id, clip)} onPointerMove={e => { if (dragRef.current) { window.__lastPointerX = e.clientX; handleClipDrag(e) } }} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} onClick={e => { e.stopPropagation(); setSelectedClip({ trackId: track.id, clipId: clip.id }); setSelectedTrackId(track.id) }} style={{ left: clip.start * pixelsPerSecond, width: Math.max(24, clip.duration * pixelsPerSecond), top: 5, bottom: 5, background: `${track.color}20`, borderColor: track.color, cursor: tool === 'pointer' ? 'grab' : 'crosshair', touchAction: 'none' }}><small className="clip-title">{clip.name || track.name}</small><div className="waveform">{clip.peaks.map((peak, i) => <i key={i} style={{ height: `${peak}%`, background: track.color }} />)}</div></div> })}
                  </div>
                </div>)}
                <div className="playhead-line" style={{ left: 94 + playhead * pixelsPerSecond }}><i /></div>
              </div>
            </div>
          </section>
          <aside className="inspector"><div className="inspector-tabs"><button className="selected">Inspector</button><button>Meters</button></div><div className="inspector-section"><strong>PROJECT</strong><p>{tracks.length} Audio Tracks</p><small>Duration: {formatTime(projectDuration)}</small><small>Position: {formatTime(playhead)}</small><small>Tempo: {bpm} BPM</small><small>Grid: {snap ? grid : 'OFF'}</small></div><div className="inspector-section"><strong>SELECTED CLIP</strong>{selectedClipData ? <><p>{selectedClipData.name || selectedTrack?.name}</p><small>Track: {selectedTrack?.name}</small><small>Start: {formatTime(selectedClipData.start)}</small><small>Length: {formatTime(selectedClipData.duration)}</small><button className="audio-upload" onClick={duplicateSelectedClip}>Duplicate Clip</button><button className="audio-upload" onClick={deleteSelectedClip}>Delete Clip</button></> : <small>Chagua clip kwenye arrangement.</small>}</div><div className="inspector-section"><strong>TRACK EFFECTS</strong>{selectedTrack ? [['eq', 'EQ'], ['compressor', 'Compressor'], ['delay', 'Delay']].map(([key, name]) => <div className="effect-card" key={key}><button onClick={() => setTrackEffects(old => ({ ...old, [selectedTrack.id]: { ...DEFAULT_EFFECTS, ...old[selectedTrack.id], [key]: !old[selectedTrack.id]?.[key] } }))}><span>{name}</span><span className={(trackEffects[selectedTrack.id]?.[key]) ? 'effect-on' : 'effect-off'}>{trackEffects[selectedTrack.id]?.[key] ? '● ON' : '○ OFF'}</span></button></div>) : <small>Chagua track ili kuona effects.</small>}</div></aside>
        </div>
        <section className="mixer"><div className="mixer-heading"><strong>♫ MIXER CONSOLE</strong><span>MASTER OUTPUT ● READY</span></div><div className="mixer-scroll"><div className="mixer-strips" style={{ gridTemplateColumns: `repeat(${mixerChannels.length}, minmax(75px, 1fr))` }}>{mixerChannels.map(channel => { const master = channel.id === 'master', setting = { ...DEFAULT_SETTINGS, ...channelSettings[channel.id] }; return <div className="mixer-strip" key={channel.id}><strong>{channel.name}</strong><div className="mixer-plugin">{master ? 'Master Output' : 'Channel'}</div><div className="mixer-meter"><i style={{ height: `${master ? masterVolume : setting.volume}%` }} /></div><input type="range" min="0" max="100" value={master ? masterVolume : setting.volume} onChange={e => { const value = Number(e.target.value); if (master) { masterVolumeRef.current = value; setMasterVolume(value); if (masterRef.current && contextRef.current) masterRef.current.gain.setTargetAtTime(value / 100, contextRef.current.currentTime, .015) } else updateChannel(channel.id, 'volume', value) }} /><small>{master ? masterVolume : setting.volume}%</small>{!master && <><label>PAN</label><input type="range" min="-100" max="100" value={setting.pan} onChange={e => updateChannel(channel.id, 'pan', Number(e.target.value))} /><div className="mixer-buttons"><button className={setting.muted ? 'active' : ''} onClick={() => updateChannel(channel.id, 'muted', !setting.muted)}>M</button><button className={setting.solo ? 'active' : ''} onClick={() => updateChannel(channel.id, 'solo', !setting.solo)}>S</button><button className={setting.armed ? 'active arm' : ''} onClick={() => updateChannel(channel.id, 'armed', !setting.armed)}>R</button></div></>}</div> })}</div></div></section>
      </div>}
      {tab === 'lyrics' && <div className="audio-panel"><h2>Lyrics Generator</h2><label>Mada ya wimbo</label><input placeholder="Mfano: Mapenzi, maisha, matumaini..." /><label>Maelezo ya wimbo</label><textarea rows="6" placeholder="Andika wazo lako..." /><p className="audio-note">AI Lyrics itaunganishwa na huduma ya AI katika hatua ya backend.</p></div>}
      {tab === 'voice' && <div className="audio-panel"><h2>AI Voice Generator</h2><textarea rows="6" placeholder="Andika maneno ya kusomwa..." /><select><option>Mwanaume</option><option>Mwanamke</option></select><p className="audio-note">AI Voice itahitaji kuunganishwa na API ya sauti kupitia backend.</p></div>}
      {tab === 'effects' && <div className="audio-panel"><h2>Sound Effects</h2><textarea rows="6" placeholder="Eleza sauti unayotaka..." /><p className="audio-note">Sound Effects generator itahitaji API ya kutengeneza sauti.</p></div>}
      {tab === 'editor' && <div className="audio-panel"><h2>Audio Editor</h2><p className="audio-note">Tumia Arrangement kugawa, kuhamisha, kurudia na kufuta clips.</p><button className="audio-upload" onClick={() => setTab('music')}>OPEN ARRANGEMENT</button></div>}
    </div>
  )
}
export default AudioStudio