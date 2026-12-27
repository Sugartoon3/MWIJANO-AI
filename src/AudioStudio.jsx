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

async function blobToBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function base64ToArrayBuffer(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function AudioStudio({ active = true }) {
  const [tab, setTab] = useState('music')
  const [tracks, setTracks] = useState([])
  const [bpm, setBpm] = useState(124)
  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordingPreview, setRecordingPreview] = useState(null)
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
  const [arrangementDragOver, setArrangementDragOver] = useState(false)
  const [dropTargetTrackId, setDropTargetTrackId] = useState(null)

  // Audio Editor controls
  const [editorTrimStart, setEditorTrimStart] = useState(0)
  const [editorTrimEnd, setEditorTrimEnd] = useState(0)
  const [editorGain, setEditorGain] = useState(100)
  const [editorBusy, setEditorBusy] = useState(false)

  const fileInputRef = useRef(null)
  const projectInputRef = useRef(null)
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
  const recordingAudioStartRef = useRef(0)
  const recordingAnalyserRef = useRef(null)
  const recordingAnimationRef = useRef(null)
  const recordingPeaksRef = useRef([])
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
      node.gain.gain.setTargetAtTime(s.muted || (hasSolo && !s.solo) ? 0 : s.volume / 100, ctx.currentTime, 0.015)
      if (node.pan) node.pan.pan.setTargetAtTime(s.pan / 100, ctx.currentTime, 0.015)
    })
    if (masterRef.current) masterRef.current.gain.setTargetAtTime(masterVolumeRef.current / 100, ctx.currentTime, 0.015)
  }, [])

  function updateChannel(id, property, value) {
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
      const candidates = clips.map(({ clip }) => {
        const buffer = clip.buffer
        const channel = buffer.getChannelData(0)
        const frameSize = Math.max(1, Math.floor(buffer.sampleRate * 0.01))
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

  async function addAudioFiles(files, dropOptions = {}) {
    const list = Array.from(files || []).filter(f => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(f.name))
    if (!list.length) return
    try {
      const ctx = getAudioContext()
      const targetTrackId = dropOptions.targetTrackId || null
      const startAt = Math.max(0, Number(dropOptions.startAt) || 0)
      for (const file of list) {
        const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
        const target = targetTrackId ? tracksRef.current.find(t => t.id === targetTrackId) : null
        let importedTrackId = targetTrackId
        if (!target) {
          const id = makeId(), url = URL.createObjectURL(file)
          const color = COLORS[tracksRef.current.length % COLORS.length]
          const clip = { id: makeId(), name: file.name, buffer, peaks: createWaveform(buffer), start: startAt, offset: 0, duration: buffer.duration, color }
          const track = { id, name: file.name.replace(/\.[^/.]+$/, ''), file, url, color, clips: [clip] }
          setTracksSafely([...tracksRef.current, track])
          setChannelSettings(old => ({ ...old, [id]: { ...DEFAULT_SETTINGS } }))
          setTrackEffects(old => ({ ...old, [id]: DEFAULT_EFFECTS }))
          importedTrackId = id
        } else {
          const clip = { id: makeId(), name: file.name, buffer, peaks: createWaveform(buffer), start: startAt, offset: 0, duration: buffer.duration, color: target.color }
          setTracksSafely(tracksRef.current.map(t => t.id === targetTrackId ? { ...t, clips: [...t.clips, clip] } : t))
        }
        setSelectedTrackId(importedTrackId)
      }
      setAudioError('')
    } catch (error) { console.error(error); setAudioError('Imeshindikana kusoma audio. Jaribu MP3 au WAV.') }
  }

  function hasAudioFiles(dataTransfer) {
    return Array.from(dataTransfer?.items || []).some(item => item.kind === 'file' && (item.type.startsWith('audio/') || item.type === '')) ||
      Array.from(dataTransfer?.files || []).some(file => file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.name))
  }

  function handleArrangementDragOver(event) {
    if (!hasAudioFiles(event.dataTransfer)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    const row = event.target.closest('[data-track-id]')
    setDropTargetTrackId(row?.dataset.trackId || null)
    setArrangementDragOver(true)
  }

  function handleArrangementDragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setArrangementDragOver(false)
      setDropTargetTrackId(null)
    }
  }

  function handleArrangementDrop(event) {
    if (!hasAudioFiles(event.dataTransfer)) return
    event.preventDefault()
    const files = Array.from(event.dataTransfer.files || [])
    const row = event.target.closest('[data-track-id]')
    const targetTrackId = row?.dataset.trackId || null
    const trackContent = targetTrackId ? row.querySelector('.track-content') : null
    const rect = trackContent?.getBoundingClientRect() || timelineRef.current?.getBoundingClientRect()
    const leftOffset = trackContent ? 0 : 94
    const scrollOffset = timelineRef.current?.scrollLeft || 0
    const startAt = rect ? snapTime(Math.max(0, (event.clientX - rect.left + (trackContent ? 0 : scrollOffset) - leftOffset) / pixelsPerSecond)) : 0
    setArrangementDragOver(false)
    setDropTargetTrackId(null)
    addAudioFiles(files, { targetTrackId, startAt })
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
    delete trackNodesRef.current[id]
    if (selectedTrackId === id) setSelectedTrackId(next[0]?.id || null)
    if (selectedClip?.trackId === id) setSelectedClip(null)
    stopPlayback()
  }

  function updateClip(trackId, clipId, changes) {
    setTracksSafely(tracksRef.current.map(t => t.id !== trackId ? t : { ...t, clips: t.clips.map(c => c.id === clipId ? { ...c, ...changes } : c) }))
  }

  // Double-click a clip in Arrangement to open that exact clip in Audio Editor.
  function openClipEditor(trackId, clip) {
    if (recording) {
      setAudioError('Simamisha recording kwanza.')
      return
    }
    if (playing) pausePlayback()
    setSelectedTrackId(trackId)
    setSelectedClip({ trackId, clipId: clip.id })
    setEditorTrimStart(0)
    setEditorTrimEnd(clip.duration)
    setEditorGain(100)
    setAudioError('')
    setTab('editor')
  }

  // Apply trim and gain to the selected clip, then replace the clip in Arrangement.
  async function applyClipEditor() {
    if (!selectedClipData) return

    const start = clamp(Number(editorTrimStart) || 0, 0, selectedClipData.duration)
    const end = clamp(Number(editorTrimEnd) || 0, 0, selectedClipData.duration)

    if (end <= start) {
      setAudioError('Mwisho wa audio lazima uwe baada ya mwanzo.')
      return
    }

    setEditorBusy(true)
    setAudioError('')
    try {
      const original = selectedClipData.buffer
      const ctx = getAudioContext()
      const duration = end - start
      const frames = Math.max(1, Math.floor(duration * original.sampleRate))
      const output = ctx.createBuffer(original.numberOfChannels, frames, original.sampleRate)
      const gain = clamp(Number(editorGain) || 0, 0, 200) / 100

      for (let ch = 0; ch < original.numberOfChannels; ch++) {
        const source = original.getChannelData(ch)
        const target = output.getChannelData(ch)
        const offset = Math.floor((selectedClipData.offset + start) * original.sampleRate)

        for (let i = 0; i < frames; i++) {
          target[i] = (source[offset + i] || 0) * gain
        }
      }

      updateClip(selectedClip.trackId, selectedClip.clipId, {
        buffer: output,
        offset: 0,
        duration: output.duration,
        peaks: createWaveform(output),
      })

      setEditorTrimStart(0)
      setEditorTrimEnd(output.duration)
      setEditorGain(100)
      setAudioError('Mabadiliko yamehifadhiwa kwenye Arrangement.')
    } catch (error) {
      console.error(error)
      setAudioError('Imeshindikana kutumia mabadiliko ya audio.')
    } finally {
      setEditorBusy(false)
    }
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
    dragRef.current = { trackId, clipId: clip.id, startX: event.clientX, startY: event.clientY, originalStart: clip.start, targetTrackId: trackId, moved: false, pointerX: event.clientX }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  function handleClipDrag(event) {
    const drag = dragRef.current
    if (!drag) return
    drag.pointerX = event.clientX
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
      const seconds = (drag.pointerX - drag.startX) / pixelsPerSecond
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
      const all = tracksRef.current
      all.forEach(track => {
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
      applyMixer()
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
    if (playing) pausePlayback()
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

  function stopRecording() {
    const ctx = contextRef.current
    if (ctx && recordingAudioStartRef.current) {
      const elapsed = Math.max(0, ctx.currentTime - recordingAudioStartRef.current)
      const endPosition = recordingStartRef.current + elapsed
      playheadRef.current = endPosition
      offsetRef.current = endPosition
      setPlayhead(endPosition)
    }
    if (recordingAnimationRef.current) cancelAnimationFrame(recordingAnimationRef.current)
    recordingAnimationRef.current = null
    recordingAnalyserRef.current = null
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
    if (playing) pausePlayback()
    else { clearSources(); setPlaying(false); window.clearInterval(metronomeTimerRef.current) }
  }

  async function toggleRecording() {
    if (recording) { stopRecording(); return }
    const selected = tracksRef.current.find(t => t.id === selectedTrackId)
    const armedTrack = (selected && (settingsRef.current[selected.id]?.armed || selected.id === selectedTrackId) ? selected : null) || tracksRef.current.find(t => settingsRef.current[t.id]?.armed)
    if (!armedTrack) return setAudioError('Chagua track, kisha washa R (Record Arm) kabla ya kurekodi.')
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone haipatikani')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const ctx = getAudioContext()
      await ctx.resume()
      streamRef.current = stream; chunksRef.current = []; recordingTrackRef.current = armedTrack.id
      const startPosition = playheadRef.current
      recordingStartRef.current = startPosition
      offsetRef.current = startPosition
      recordingAudioStartRef.current = ctx.currentTime
      recordingPeaksRef.current = []
      const micSource = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      micSource.connect(analyser)
      recordingAnalyserRef.current = analyser
      const preview = { trackId: armedTrack.id, start: startPosition, duration: 0, peaks: [] }
      setRecordingPreview(preview)
      const sampleBuffer = new Uint8Array(analyser.fftSize)
      const drawRecordingWaveform = () => {
        if (!recordingAnalyserRef.current) return
        analyser.getByteTimeDomainData(sampleBuffer)
        let peak = 0
        for (let i = 0; i < sampleBuffer.length; i++) peak = Math.max(peak, Math.abs(sampleBuffer[i] - 128) / 128)
        const elapsed = Math.max(0, ctx.currentTime - recordingAudioStartRef.current)
        const nextPeaks = [...recordingPeaksRef.current, Math.max(3, peak * 100)]
        recordingPeaksRef.current = nextPeaks
        setRecordingPreview({ trackId: armedTrack.id, start: startPosition, duration: elapsed, peaks: nextPeaks.slice(-500) })
        if (!playing) {
          const position = startPosition + elapsed
          playheadRef.current = position
          offsetRef.current = position
          setPlayhead(position)
        }
        recordingAnimationRef.current = requestAnimationFrame(drawRecordingWaveform)
      }
      const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported?.(type))
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      recorderRef.current = recorder
      recorder.ondataavailable = e => { if (e.data.size) chunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        if (recordingAnimationRef.current) cancelAnimationFrame(recordingAnimationRef.current)
        recordingAnimationRef.current = null
        recordingAnalyserRef.current = null
        try {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
          const buffer = await ctx.decodeAudioData(await blob.arrayBuffer())
          const trackId = recordingTrackRef.current, track = tracksRef.current.find(t => t.id === trackId)
          if (track) {
            const clip = { id: makeId(), name: `Recording ${formatTime(recordingStartRef.current)}`, buffer, peaks: createWaveform(buffer), start: recordingStartRef.current, offset: 0, duration: buffer.duration, color: track.color }
            setTracksSafely(tracksRef.current.map(t => t.id === trackId ? { ...t, clips: [...t.clips, clip] } : t))
            setSelectedClip({ trackId, clipId: clip.id })
            setSelectedTrackId(trackId)
          }
        } catch (error) { console.error(error); setAudioError('Recording imefanyika lakini browser imeshindwa kuisoma.') }
        stream.getTracks().forEach(t => t.stop()); streamRef.current = null
        setRecordingPreview(null); setRecording(false)
      }
      recorder.start(150)
      setRecording(true); setAudioError('')
      drawRecordingWaveform()
      if (tracksRef.current.some(t => t.clips.length)) await startPlayback()
    } catch (error) {
      console.error(error)
      streamRef.current?.getTracks().forEach(t => t.stop())
      streamRef.current = null
      setRecordingPreview(null)
      setAudioError('Imeshindikana kurekodi. Ruhusu browser kutumia microphone.')
      setRecording(false)
    }
  }

  async function saveProject() {
    if (recording) {
      setAudioError('Simamisha kurekodi kwanza, kisha hifadhi project yako.')
      return
    }
    setExporting(true)
    setAudioError('')
    try {
      const savedTracks = []
      for (const track of tracksRef.current) {
        const savedClips = []
        for (const clip of track.clips) {
          const wav = encodeWav(clip.buffer)
          savedClips.push({
            id: clip.id,
            name: clip.name || '',
            start: clip.start,
            offset: clip.offset,
            duration: clip.duration,
            color: clip.color || track.color,
            audioBase64: await blobToBase64(wav),
          })
        }
        savedTracks.push({ id: track.id, name: track.name, color: track.color, clips: savedClips })
      }
      const project = {
        format: 'MWIJANO-AI-PROJECT',
        version: 1,
        savedAt: new Date().toISOString(),
        settings: {
          bpm, masterVolume, channelSettings, trackEffects, snap, grid,
          metronome, zoom, trackHeight, playhead: playheadRef.current,
          selectedTrackId, selectedClip,
        },
        tracks: savedTracks,
      }
      const blob = new Blob([JSON.stringify(project)], { type: 'application/json' })
      downloadBlob(blob, `MWIJANO-AI-Project-${new Date().toISOString().slice(0, 10)}.mwijano`)
      setAudioError('Project imehifadhiwa. Unaweza kuifungua tena kupitia LOAD PROJECT.')
    } catch (error) {
      console.error(error)
      setAudioError('Imeshindikana kuhifadhi project. Hakikisha una nafasi ya kutosha kwenye kifaa.')
    } finally {
      setExporting(false)
    }
  }

  async function loadProject(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (recording) {
      setAudioError('Simamisha kurekodi kwanza kabla ya kufungua project nyingine.')
      return
    }
    setExporting(true)
    setAudioError('')
    try {
      const project = JSON.parse(await file.text())
      if (project.format !== 'MWIJANO-AI-PROJECT' || !Array.isArray(project.tracks)) {
        throw new Error('Faili hili si project ya MWIJANO AI.')
      }
      const ctx = getAudioContext()
      await ctx.resume()
      const restoredTracks = []
      for (const track of project.tracks) {
        const clips = []
        for (const clip of (track.clips || [])) {
          const buffer = await ctx.decodeAudioData(base64ToArrayBuffer(clip.audioBase64))
          clips.push({
            id: clip.id || makeId(),
            name: clip.name || track.name,
            buffer,
            peaks: createWaveform(buffer, 220, clip.offset || 0, clip.duration || buffer.duration),
            start: Number(clip.start) || 0,
            offset: Number(clip.offset) || 0,
            duration: Number(clip.duration) || buffer.duration,
            color: clip.color || track.color || COLORS[0],
          })
        }
        restoredTracks.push({
          id: track.id || makeId(),
          name: track.name || 'Audio Track',
          color: track.color || COLORS[0],
          clips,
        })
      }
      clearSources()
      trackNodesRef.current = {}
      tracksRef.current = restoredTracks
      setTracks(restoredTracks)
      const settings = project.settings || {}
      setBpm(clamp(Number(settings.bpm) || 124, 40, 240))
      const volume = clamp(Number(settings.masterVolume ?? 75), 0, 100)
      masterVolumeRef.current = volume
      setMasterVolume(volume)
      settingsRef.current = settings.channelSettings || {}
      setChannelSettings(settingsRef.current)
      setTrackEffects(settings.trackEffects || {})
      setSnap(settings.snap ?? true)
      setGrid(settings.grid || '1/4')
      setMetronome(Boolean(settings.metronome))
      setZoom(clamp(Number(settings.zoom) || 1, 0.01, 3.5))
      setTrackHeight(clamp(Number(settings.trackHeight) || 105, 70, 190))
      const restoredPosition = Math.max(0, Number(settings.playhead) || 0)
      offsetRef.current = restoredPosition
      playheadRef.current = restoredPosition
      setPlayhead(restoredPosition)
      setSelectedTrackId(restoredTracks.some(t => t.id === settings.selectedTrackId) ? settings.selectedTrackId : restoredTracks[0]?.id || null)
      const savedSelection = settings.selectedClip
      const selectionExists = savedSelection && restoredTracks.some(t => t.id === savedSelection.trackId && t.clips.some(c => c.id === savedSelection.clipId))
      setSelectedClip(selectionExists ? savedSelection : null)
      if (masterRef.current && contextRef.current) masterRef.current.gain.setTargetAtTime(volume / 100, contextRef.current.currentTime, 0.015)
      setHistory({ past: [], future: [] })
      setAudioError('Project imefunguliwa vizuri. Unaweza kuendelea na kazi yako.')
    } catch (error) {
      console.error(error)
      setAudioError(error.message || 'Imeshindikana kufungua project hii.')
    } finally {
      setExporting(false)
    }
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
    if (!active) { if (playing) pausePlayback(); return }
    const onKeyDown = event => {
      const tag = event.target?.tagName?.toLowerCase()
      const typing = ['input', 'textarea', 'select'].includes(tag) || event.target?.isContentEditable
      if (event.code === 'Space' && !typing) {
        event.preventDefault()
        if (recording) stopRecording()
        else if (playing) pausePlayback()
        else startPlayback()
      }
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
            <button title="Go to start (Home)" onClick={goToStart}>|◀</button><button title="Go to end (End)" onClick={goToEnd}>▶|</button><button title="Stop" onClick={() => recording ? stopRecording() : stopPlayback()}>■</button><button title="Pause" onClick={pausePlayback}>Ⅱ</button><button title="Play (Space)" className={playing ? 'playing' : ''} onClick={() => playing ? pausePlayback() : startPlayback()}>▶</button><button title={recording ? 'Stop recording' : 'Record (selected / armed track)'} className="record" onClick={toggleRecording}>{recording ? '■' : '★'}</button>
          </div>
          <div className="daw-project-settings"><label>BPM <input type="number" min="40" max="240" value={bpm} onChange={e => setBpm(clamp(Number(e.target.value) || 40, 40, 240))} /></label><span className="project-time">{formatTime(playhead)} / {formatTime(projectDuration)}</span><input ref={projectInputRef} type="file" accept=".mwijano,.json,application/json" onChange={loadProject} hidden /><button className="audio-upload" onClick={saveProject} disabled={exporting}>{exporting ? 'SAVING...' : 'SAVE PROJECT'}</button><button className="audio-upload" onClick={() => projectInputRef.current?.click()} disabled={exporting}>LOAD PROJECT</button><button className="audio-primary" onClick={exportProject} disabled={exporting}>{exporting ? 'EXPORTING...' : 'EXPORT WAV'}</button></div>
        </div>
        <div className="daw-main">
          <aside className="library"><div className="library-tabs"><button className="selected">Library</button><button>Files</button><button>Tracks</button></div><input className="library-search" placeholder="⌕ Search audio..." /><div className="library-categories">{['◈ All', '♫ Audio', '▰ Bass', '⌁ Synth', '♩ Vocal', '▦ FX'].map(x => <button key={x}>{x}</button>)}</div><div className="library-heading">YOUR AUDIO FILES</div>{tracks.length === 0 ? <p className="audio-note">Audio zako zitaonekana hapa.</p> : tracks.map(t => <div className="sound-file" key={t.id}><span style={{ color: t.color }}>◢</span><div>{t.name}<small>{t.clips.length} clips · {t.file ? formatFileSize(t.file.size) : 'Track'}</small></div></div>)}</aside>
          <section className="arrangement">
            <div className="arrangement-top"><strong>ARRANGEMENT</strong><div className="arrangement-actions"><span className={recording ? 'recording-status' : ''}>{recording ? '🔴 RECORDING' : playing ? '● PLAYING' : 'READY'}</span><input ref={fileInputRef} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac" multiple onChange={handleAddTracks} hidden /><button className="audio-upload" onClick={() => fileInputRef.current?.click()}>+ ADD AUDIO</button><button className="audio-upload" onClick={addEmptyTrack}>+ TRACK</button></div></div>
            {audioError && <p role="alert" className="audio-error">{audioError}</p>}
            {tempoStatus && <p role="status" className="audio-note">{tempoStatus}</p>}
            <div className="timeline-tools"><label>Horizontal zoom <input type="range" min="0.01" max="3.5" step="0.01" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label><button title="Zoom out" onClick={() => setZoom(v => clamp(v / 1.2, 0.01, 3.5))}>−</button><button title="Zoom in" onClick={() => setZoom(v => clamp(v * 1.2, 0.01, 3.5))}>＋</button><button title="Fit entire project in timeline" onClick={() => { const available = Math.max(120, (timelineRef.current?.clientWidth || 900) - 110); const duration = Math.max(1, projectDuration + 2); setZoom(clamp(available / (duration * 42), 0.01, 3.5)) }}>FIT</button><label>Track height <input type="range" min="70" max="190" step="5" value={trackHeight} onChange={e => setTrackHeight(Number(e.target.value))} /></label><button title="Zoom tracks taller" onClick={() => setTrackHeight(v => clamp(v + 10, 70, 190))}>↕＋</button><button title="Zoom tracks shorter" onClick={() => setTrackHeight(v => clamp(v - 10, 70, 190))}>↕−</button></div>
            <div className={`timeline-scroll ${arrangementDragOver ? 'audio-drop-active' : ''}`} ref={timelineRef} onDragOver={handleArrangementDragOver} onDragLeave={handleArrangementDragLeave} onDrop={handleArrangementDrop} style={arrangementDragOver ? { outline: '2px dashed #19cbdc', outlineOffset: '-4px', background: '#10283a' } : undefined}>
              <div className="timeline-content" style={{ width: `${Math.max(100, timelineWidth / 9)}%`, minWidth: `${timelineWidth}px` }}>
                <div className="timeline-ruler" style={{ marginLeft: 94, width: `calc(100% - 94px)` }} onClick={seekTimeline}>{Array.from({ length: bars }, (_, i) => <span key={i} style={{ minWidth: `${240 / bpm * pixelsPerSecond}px` }}>{i + 1}</span>)}</div>
                <div className="section-markers" style={{ marginLeft: 94, width: `calc(100% - 94px)` }}>{['INTRO', 'BUILD', 'DROP', 'BREAK', 'OUTRO'].map(x => <span key={x}>{x}</span>)}</div>
                {tracks.length === 0 && <div className="empty-arrangement"><strong>Arrangement yako iko tupu</strong><p>Buruta audio kutoka kwenye mafaili ya kompyuta na uiache hapa, au bonyeza ADD AUDIO.</p></div>}
                {tracks.map(track => <div className={`daw-track ${selectedTrackId === track.id ? 'track-selected' : ''} ${dropTargetTrackId === track.id ? 'track-drop-target' : ''}`} key={track.id} data-track-id={track.id} style={{ minHeight: trackHeight, gridTemplateColumns: '94px minmax(0, 1fr)', boxShadow: dropTargetTrackId === track.id ? 'inset 0 0 0 2px #19cbdc' : undefined }}>
                  <div className="track-label" onClick={() => setSelectedTrackId(track.id)}><i style={{ background: track.color }} /><div><strong>{track.name}</strong><small>{track.clips.length} Clips</small><div className="track-arm-buttons"><button className={channelSettings[track.id]?.muted ? 'active mute' : ''} onClick={e => { e.stopPropagation(); updateChannel(track.id, 'muted', !channelSettings[track.id]?.muted) }}>M</button><button className={channelSettings[track.id]?.solo ? 'active solo' : ''} onClick={e => { e.stopPropagation(); updateChannel(track.id, 'solo', !channelSettings[track.id]?.solo) }}>S</button><button className={channelSettings[track.id]?.armed ? 'active arm' : ''} onClick={e => { e.stopPropagation(); updateChannel(track.id, 'armed', !channelSettings[track.id]?.armed) }}>R</button></div></div><button title="Remove track" onClick={() => removeTrack(track.id)}>×</button></div>
                  <div className="track-content" onPointerDown={e => { if (e.target === e.currentTarget) { setSelectedTrackId(track.id); seekTimeline(e) } }} onPointerMove={e => { if (dragRef.current) handleClipDrag(e) }} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} onDoubleClick={e => { if (tool === 'draw') seekTimeline(e) }} style={{ minHeight: trackHeight, backgroundSize: `${pixelsPerSecond * (240 / bpm)}px 100%` }}>
                    {track.clips.map(clip => { const selected = selectedClip?.clipId === clip.id; return <div key={clip.id} data-clip-id={clip.id} className={`clip ${selected ? 'clip-selected' : ''}`} onPointerDown={e => startClipDrag(e, track.id, clip)} onPointerMove={e => { if (dragRef.current) handleClipDrag(e) }} onPointerUp={endClipDrag} onPointerCancel={endClipDrag} onClick={e => { e.stopPropagation(); setSelectedClip({ trackId: track.id, clipId: clip.id }); setSelectedTrackId(track.id) }} onDoubleClick={e => { e.stopPropagation(); openClipEditor(track.id, clip) }} style={{ left: clip.start * pixelsPerSecond, width: Math.max(24, clip.duration * pixelsPerSecond), top: 5, bottom: 5, background: `${track.color}20`, borderColor: track.color, cursor: tool === 'pointer' ? 'grab' : 'crosshair', touchAction: 'none' }}><small className="clip-title">{clip.name || track.name}</small><div className="waveform">{clip.peaks.map((peak, i) => <i key={i} style={{ height: `${peak}%`, background: track.color }} />)}</div></div> })}
                    {recordingPreview?.trackId === track.id && <div className="clip recording-live-clip" style={{ left: recordingPreview.start * pixelsPerSecond, width: Math.max(8, recordingPreview.duration * pixelsPerSecond), top: 5, bottom: 5, background: 'rgba(239, 68, 68, 0.16)', borderColor: '#ef4444', boxShadow: '0 0 12px rgba(239,68,68,.45)', pointerEvents: 'none' }}><small className="clip-title" style={{ color: '#ff7777' }}>● REC {formatTime(recordingPreview.duration)}</small><div className="waveform">{recordingPreview.peaks.map((peak, i) => <i key={i} style={{ height: `${peak}%`, background: '#ff4d5e' }} />)}</div></div>}
                  </div>
                </div>)}
                <div className="playhead-line" style={{ left: 94 + playhead * pixelsPerSecond }}><i /></div>
              </div>
            </div>
          </section>
          <aside className="inspector"><div className="inspector-tabs"><button className="selected">Inspector</button><button>Meters</button></div><div className="inspector-section"><strong>PROJECT</strong><p>{tracks.length} Audio Tracks</p><small>Duration: {formatTime(projectDuration)}</small><small>Position: {formatTime(playhead)}</small><small>Tempo: {bpm} BPM</small><small>Grid: {snap ? grid : 'OFF'}</small></div><div className="inspector-section"><strong>SELECTED CLIP</strong>{selectedClipData ? <><p>{selectedClipData.name || selectedTrack?.name}</p><small>Track: {selectedTrack?.name}</small><small>Start: {formatTime(selectedClipData.start)}</small><small>Length: {formatTime(selectedClipData.duration)}</small><button className="audio-upload" onClick={() => openClipEditor(selectedClip.trackId, selectedClipData)}>OPEN IN AUDIO EDITOR</button><button className="audio-upload" onClick={duplicateSelectedClip}>Duplicate Clip</button><button className="audio-upload" onClick={deleteSelectedClip}>Delete Clip</button></> : <small>Chagua clip kwenye arrangement.</small>}</div><div className="inspector-section"><strong>TRACK EFFECTS</strong>{selectedTrack ? [['eq', 'EQ'], ['compressor', 'Compressor'], ['delay', 'Delay']].map(([key, name]) => <div className="effect-card" key={key}><button onClick={() => setTrackEffects(old => ({ ...old, [selectedTrack.id]: { ...DEFAULT_EFFECTS, ...old[selectedTrack.id], [key]: !old[selectedTrack.id]?.[key] } }))}><span>{name}</span><span className={(trackEffects[selectedTrack.id]?.[key]) ? 'effect-on' : 'effect-off'}>{trackEffects[selectedTrack.id]?.[key] ? '● ON' : '○ OFF'}</span></button></div>) : <small>Chagua track ili kuona effects.</small>}</div></aside>
        </div>
        <section className="mixer"><div className="mixer-heading"><strong>♫ MIXER CONSOLE</strong><span>MASTER OUTPUT ● READY</span></div><div className="mixer-scroll"><div className="mixer-strips" style={{ gridTemplateColumns: `repeat(${mixerChannels.length}, minmax(75px, 1fr))` }}>{mixerChannels.map(channel => { const master = channel.id === 'master', setting = { ...DEFAULT_SETTINGS, ...channelSettings[channel.id] }; return <div className="mixer-strip" key={channel.id}><strong>{channel.name}</strong><div className="mixer-plugin">{master ? 'Master Output' : 'Channel'}</div><div className="mixer-meter"><i style={{ height: `${master ? masterVolume : setting.volume}%` }} /></div><input type="range" min="0" max="100" value={master ? masterVolume : setting.volume} onChange={e => { const value = Number(e.target.value); if (master) { masterVolumeRef.current = value; setMasterVolume(value); if (masterRef.current && contextRef.current) masterRef.current.gain.setTargetAtTime(value / 100, contextRef.current.currentTime, .015) } else updateChannel(channel.id, 'volume', value) }} /><small>{master ? masterVolume : setting.volume}%</small>{!master && <><label>PAN</label><input type="range" min="-100" max="100" value={setting.pan} onChange={e => updateChannel(channel.id, 'pan', Number(e.target.value))} /><div className="mixer-buttons"><button className={setting.muted ? 'active' : ''} onClick={() => updateChannel(channel.id, 'muted', !setting.muted)}>M</button><button className={setting.solo ? 'active' : ''} onClick={() => updateChannel(channel.id, 'solo', !setting.solo)}>S</button><button className={setting.armed ? 'active arm' : ''} onClick={() => updateChannel(channel.id, 'armed', !setting.armed)}>R</button></div></>}</div> })}</div></div></section>
      </div>}
      {tab === 'lyrics' && <div className="audio-panel"><h2>Lyrics Generator</h2><label>Mada ya wimbo</label><input placeholder="Mfano: Mapenzi, maisha, matumaini..." /><label>Maelezo ya wimbo</label><textarea rows="6" placeholder="Andika wazo lako..." /><p className="audio-note">AI Lyrics itaunganishwa na huduma ya AI katika hatua ya backend.</p></div>}
      {tab === 'voice' && <div className="audio-panel"><h2>AI Voice Generator</h2><textarea rows="6" placeholder="Andika maneno ya kusomwa..." /><select><option>Mwanaume</option><option>Mwanamke</option></select><p className="audio-note">AI Voice itahitaji kuunganishwa na API ya sauti kupitia backend.</p></div>}
      {tab === 'effects' && <div className="audio-panel"><h2>Sound Effects</h2><textarea rows="6" placeholder="Eleza sauti unayotaka..." /><p className="audio-note">Sound Effects generator itahitaji API ya kutengeneza sauti.</p></div>}
      {tab === 'editor' && (
        <div className="audio-panel">
          <h2>Audio Editor</h2>
          {selectedClipData ? (
            <>
              <h3>{selectedClipData.name || selectedTrack?.name || 'Audio Clip'}</h3>
              <p className="audio-note">
                {formatTime(selectedClipData.duration)} · {selectedClipData.buffer.sampleRate} Hz · {selectedClipData.buffer.numberOfChannels} Channel(s)
              </p>

              <label>Trim Start (seconds)</label>
              <input
                type="number"
                min="0"
                max={selectedClipData.duration}
                step="0.01"
                value={editorTrimStart}
                onChange={e => setEditorTrimStart(e.target.value)}
              />

              <label>Trim End (seconds)</label>
              <input
                type="number"
                min="0"
                max={selectedClipData.duration}
                step="0.01"
                value={editorTrimEnd}
                onChange={e => setEditorTrimEnd(e.target.value)}
              />

              <label>Audio Gain: {editorGain}%</label>
              <input
                type="range"
                min="0"
                max="200"
                value={editorGain}
                onChange={e => setEditorGain(Number(e.target.value))}
              />

              <div className="arrangement-actions">
                <button className="audio-primary" onClick={applyClipEditor} disabled={editorBusy}>
                  {editorBusy ? 'APPLYING...' : 'APPLY & SAVE'}
                </button>
                <button className="audio-upload" onClick={() => setTab('music')}>
                  BACK TO ARRANGEMENT
                </button>
              </div>
              {audioError && <p role="alert" className="audio-error">{audioError}</p>}
            </>
          ) : (
            <>
              <p className="audio-note">Hakuna audio iliyochaguliwa. Rudi Arrangement kisha double-click audio clip unayotaka kuhariri.</p>
              <button className="audio-upload" onClick={() => setTab('music')}>OPEN ARRANGEMENT</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
export default AudioStudio