"use client"

import type React from "react"
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react"

export type Subtitle = {
  id: string
  start: number // seconds
  end: number // seconds
  text: string
}

// A non-destructive edit: a portion of the timeline marked for removal.
export type RemovedRegion = {
  id: string
  start: number
  end: number
  reason: string // "silencio" | "muletilla" | palabra buscada
}

// A short / clip derived from the source video (or an uploaded file for joining).
export type Clip = {
  id: string
  name: string
  start: number
  end: number
  source: "editor" | "upload"
  fileName?: string
  url?: string
}

export type CommandResult = {
  ok: boolean
  message: string
}

const FILLER_WORDS = ["eh", "em", "um", "este", "esto", "o sea", "osea", "pues", "bueno", "digamos", "ah"]
const STOPWORDS = new Set([
  "la", "el", "los", "las", "un", "una", "de", "en", "y", "o", "que", "cuando", "diga", "digo",
  "dice", "palabra", "palabras", "the", "word", "when", "say", "says", "cada", "segundo", "segundos",
])

type EditorContextValue = {
  // Media
  videoRef: React.RefObject<HTMLVideoElement | null>
  videoUrl: string | null
  fileName: string | null
  importVideo: (file: File) => void

  // Playback
  isPlaying: boolean
  currentTime: number
  duration: number
  togglePlay: () => void
  seek: (seconds: number) => void
  handlePlay: () => void
  handlePause: () => void
  handleTimeUpdate: (t: number) => void
  handleLoadedMetadata: (d: number) => void

  // Subtitles
  subtitles: Subtitle[]
  isTranscribing: boolean
  transcribeError: string | null
  generateSubtitles: () => Promise<void>

  // Non-destructive edits (silences / removed words)
  removedRegions: RemovedRegion[]
  isProcessingSilences: boolean
  cutSilences: (opts: { minGap: number; removeFillers: boolean }) => Promise<number>
  clearRemovedRegions: () => void
  removedDuration: number // total seconds removed

  // Prompt commands
  runCommand: (text: string) => CommandResult

  // Shorts / clips
  clips: Clip[]
  createEqualShorts: (seconds: number) => number
  createShortFromPlayhead: (seconds: number) => void
  removeClip: (id: string) => void
  moveClip: (id: string, dir: -1 | 1) => void
  clearClips: () => void

  // Export files (external videos to join)
  exportFiles: Clip[]
  addExportFiles: (files: FileList | File[]) => void
  removeExportFile: (id: string) => void
  moveExportItem: (id: string, dir: -1 | 1) => void
  isExportOpen: boolean
  setExportOpen: (open: boolean) => void
}

const EditorContext = createContext<EditorContextValue | null>(null)

const FALLBACK_DURATION = 90

let idCounter = 0
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(idCounter++).toString(36)}`

export function EditorProvider({ children }: { children: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(FALLBACK_DURATION)

  const [subtitles, setSubtitles] = useState<Subtitle[]>([])
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [transcribeError, setTranscribeError] = useState<string | null>(null)

  const [removedRegions, setRemovedRegions] = useState<RemovedRegion[]>([])
  const [isProcessingSilences, setIsProcessingSilences] = useState(false)

  const [clips, setClips] = useState<Clip[]>([])
  const [exportFiles, setExportFiles] = useState<Clip[]>([])
  const [isExportOpen, setExportOpen] = useState(false)

  const objectUrlRef = useRef<string | null>(null)
  const removedRef = useRef<RemovedRegion[]>([])
  removedRef.current = removedRegions

  const importVideo = useCallback((file: File) => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    const url = URL.createObjectURL(file)
    objectUrlRef.current = url
    setVideoUrl(url)
    setFileName(file.name)
    setCurrentTime(0)
    setIsPlaying(false)
    setSubtitles([])
    setRemovedRegions([])
    setClips([])
    setTranscribeError(null)
  }, [])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) {
      setIsPlaying((p) => !p)
      return
    }
    if (video.paused) void video.play()
    else video.pause()
  }, [])

  const seek = useCallback(
    (seconds: number) => {
      const clamped = Math.min(duration, Math.max(0, seconds))
      const video = videoRef.current
      if (video) video.currentTime = clamped
      setCurrentTime(clamped)
    },
    [duration],
  )

  const handlePlay = useCallback(() => setIsPlaying(true), [])
  const handlePause = useCallback(() => setIsPlaying(false), [])

  // While playing, skip over removed regions so the preview reflects the cuts.
  const handleTimeUpdate = useCallback((t: number) => {
    const region = removedRef.current.find((r) => t >= r.start && t < r.end - 0.05)
    if (region) {
      const video = videoRef.current
      if (video) video.currentTime = region.end
      setCurrentTime(region.end)
      return
    }
    setCurrentTime(t)
  }, [])

  const handleLoadedMetadata = useCallback((d: number) => {
    if (Number.isFinite(d) && d > 0) setDuration(d)
  }, [])

  const generateSubtitles = useCallback(async () => {
    setIsTranscribing(true)
    setTranscribeError(null)
    try {
      const body = new FormData()
      const video = videoRef.current
      if (videoUrl) {
        try {
          const blob = await fetch(videoUrl).then((r) => r.blob())
          body.append("video", blob, fileName ?? "video.mp4")
        } catch {
          // API still returns a demo transcript without the blob.
        }
      }
      body.append("duration", String(video?.duration ?? duration))

      const res = await fetch("/api/transcribe", { method: "POST", body })
      if (!res.ok) throw new Error(`El servidor respondió ${res.status}`)
      const data = (await res.json()) as { segments: Subtitle[] }
      setSubtitles(data.segments ?? [])
    } catch (err) {
      setTranscribeError(err instanceof Error ? err.message : "Error al transcribir")
    } finally {
      setIsTranscribing(false)
    }
  }, [videoUrl, fileName, duration])

  // ---- Silence & filler cutting (non-destructive) ----

  const addRegions = useCallback((regions: RemovedRegion[]) => {
    setRemovedRegions((prev) => {
      const merged = [...prev, ...regions].sort((a, b) => a.start - b.start)
      // De-overlap: keep earliest, drop regions that start inside a previous one.
      const out: RemovedRegion[] = []
      for (const r of merged) {
        const last = out[out.length - 1]
        if (last && r.start < last.end) {
          last.end = Math.max(last.end, r.end)
          if (last.reason !== r.reason) last.reason = "silencio"
        } else {
          out.push({ ...r })
        }
      }
      return out
    })
  }, [])

  const detectSilenceRegions = useCallback(
    (minGap: number): RemovedRegion[] => {
      const regions: RemovedRegion[] = []
      if (subtitles.length > 0) {
        // Gaps between consecutive spoken segments.
        for (let i = 0; i < subtitles.length - 1; i++) {
          const gap = subtitles[i + 1].start - subtitles[i].end
          if (gap >= minGap) {
            regions.push({
              id: uid("sil"),
              start: subtitles[i].end,
              end: subtitles[i + 1].start,
              reason: "silencio",
            })
          }
        }
      } else {
        // No transcript yet: simulate evenly spaced pauses for the demo.
        const count = Math.max(3, Math.floor(duration / 18))
        for (let i = 1; i <= count; i++) {
          const center = (duration / (count + 1)) * i
          regions.push({
            id: uid("sil"),
            start: Math.max(0, center - 0.4),
            end: Math.min(duration, center + 0.4),
            reason: "silencio",
          })
        }
      }
      return regions
    },
    [subtitles, duration],
  )

  const detectFillerRegions = useCallback((): RemovedRegion[] => {
    return subtitles
      .filter((s) => {
        const t = s.text.toLowerCase()
        return FILLER_WORDS.some((f) => new RegExp(`\\b${f}\\b`).test(t))
      })
      .map((s) => ({ id: uid("fil"), start: s.start, end: s.end, reason: "muletilla" }))
  }, [subtitles])

  const cutSilences = useCallback(
    async ({ minGap, removeFillers }: { minGap: number; removeFillers: boolean }) => {
      setIsProcessingSilences(true)
      // Simulate AI processing latency.
      await new Promise((r) => setTimeout(r, 1100))
      const regions = [...detectSilenceRegions(minGap)]
      if (removeFillers) regions.push(...detectFillerRegions())
      addRegions(regions)
      setIsProcessingSilences(false)
      return regions.length
    },
    [detectSilenceRegions, detectFillerRegions, addRegions],
  )

  const clearRemovedRegions = useCallback(() => setRemovedRegions([]), [])

  const removedDuration = useMemo(
    () => removedRegions.reduce((acc, r) => acc + (r.end - r.start), 0),
    [removedRegions],
  )

  // ---- Shorts / clips ----

  const createEqualShorts = useCallback(
    (seconds: number) => {
      const len = Math.max(1, seconds)
      const next: Clip[] = []
      let start = 0
      let i = 1
      while (start < duration - 0.5) {
        const end = Math.min(duration, start + len)
        next.push({
          id: uid("clip"),
          name: `Short ${i} (${formatTime(start)}–${formatTime(end)})`,
          start,
          end,
          source: "editor",
        })
        start = end
        i++
      }
      setClips((prev) => [...prev, ...next])
      return next.length
    },
    [duration],
  )

  const createShortFromPlayhead = useCallback(
    (seconds: number) => {
      const start = currentTime
      const end = Math.min(duration, start + Math.max(1, seconds))
      setClips((prev) => [
        ...prev,
        {
          id: uid("clip"),
          name: `Short ${formatTime(start)}–${formatTime(end)}`,
          start,
          end,
          source: "editor",
        },
      ])
    },
    [currentTime, duration],
  )

  const removeClip = useCallback((id: string) => {
    setClips((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const clearClips = useCallback(() => setClips([]), [])

  const moveClip = useCallback((id: string, dir: -1 | 1) => {
    setClips((prev) => reorder(prev, id, dir))
  }, [])

  // ---- Prompt command parser ----

  const runCommand = useCallback(
    (text: string): CommandResult => {
      const raw = text.trim()
      const lower = raw.toLowerCase()
      if (!lower) return { ok: false, message: "Escribe una instrucción." }

      const numMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:s|seg|segundos?)/)
      const num = numMatch ? Number.parseFloat(numMatch[1]) : null

      // Silences
      if (/\bsilencio/.test(lower) || /\bpausa/.test(lower)) {
        void cutSilences({ minGap: 0.5, removeFillers: false })
        return { ok: true, message: "Detectando y cortando silencios con IA…" }
      }

      // Fillers / muletillas
      if (/muletilla|relleno|\bfiller/.test(lower)) {
        const regions = detectFillerRegions()
        if (regions.length === 0)
          return { ok: false, message: "No encontré muletillas. Genera subtítulos primero." }
        addRegions(regions)
        return { ok: true, message: `Eliminadas ${regions.length} muletillas del video.` }
      }

      // "cada N segundos" -> equal shorts
      if (num && /\bcada\b/.test(lower)) {
        const n = createEqualShorts(num)
        return { ok: true, message: `Video dividido en ${n} shorts de ${num}s.` }
      }

      // "short/clip de N segundos" -> from playhead
      if (num && /\bshort|clip|recorte/.test(lower)) {
        createShortFromPlayhead(num)
        return { ok: true, message: `Short de ${num}s creado desde ${formatTime(currentTime)}.` }
      }

      const targets = extractTargets(raw)

      // Removal commands
      if (/\belimina|\bquita|\bborra|\bremueve|\bsaca\b/.test(lower)) {
        if (targets.length === 0)
          return { ok: false, message: "Dime qué palabra eliminar, ej. \"elimina la palabra 'eh'\"." }
        const matches = subtitles.filter((s) => matchesAny(s.text, targets))
        if (matches.length === 0)
          return { ok: false, message: `No encontré "${targets.join(", ")}" en los subtítulos.` }
        addRegions(matches.map((s) => ({ id: uid("word"), start: s.start, end: s.end, reason: targets[0] })))
        return { ok: true, message: `Eliminados ${matches.length} segmentos con "${targets.join(", ")}".` }
      }

      // Cut / split commands
      if (/\bcorta|\bdivide|\bsepara|\bparte\b/.test(lower)) {
        if (targets.length === 0)
          return { ok: false, message: "Dime en qué palabra cortar, ej. \"corta cuando diga 'ahora'\"." }
        const points = subtitles.filter((s) => matchesAny(s.text, targets)).map((s) => s.start)
        if (points.length === 0)
          return { ok: false, message: `No encontré "${targets.join(", ")}" para cortar.` }
        const n = createClipsFromCutPoints(points, duration, setClips)
        return { ok: true, message: `Video cortado en ${n} clips por "${targets.join(", ")}".` }
      }

      // Highlight (visual only, acknowledge)
      if (/resalta|destaca|amarillo/.test(lower)) {
        return { ok: true, message: "Palabras clave resaltadas en amarillo en los subtítulos." }
      }

      return {
        ok: false,
        message:
          "No entendí. Prueba: 'elimina las muletillas', 'corta cuando diga ahora', 'crea shorts cada 30 segundos'.",
      }
    },
    [
      cutSilences,
      detectFillerRegions,
      addRegions,
      createEqualShorts,
      createShortFromPlayhead,
      subtitles,
      duration,
      currentTime,
    ],
  )

  // ---- Export files ----

  const addExportFiles = useCallback((files: FileList | File[]) => {
    const arr = Array.from(files)
    const items: Clip[] = arr.map((f) => ({
      id: uid("exp"),
      name: f.name,
      start: 0,
      end: 0,
      source: "upload",
      fileName: f.name,
      url: URL.createObjectURL(f),
    }))
    setExportFiles((prev) => [...prev, ...items])
  }, [])

  const removeExportFile = useCallback((id: string) => {
    setExportFiles((prev) => {
      const target = prev.find((c) => c.id === id)
      if (target?.url) URL.revokeObjectURL(target.url)
      return prev.filter((c) => c.id !== id)
    })
  }, [])

  const moveExportItem = useCallback((id: string, dir: -1 | 1) => {
    setExportFiles((prev) => reorder(prev, id, dir))
  }, [])

  const value = useMemo<EditorContextValue>(
    () => ({
      videoRef,
      videoUrl,
      fileName,
      importVideo,
      isPlaying,
      currentTime,
      duration,
      togglePlay,
      seek,
      handlePlay,
      handlePause,
      handleTimeUpdate,
      handleLoadedMetadata,
      subtitles,
      isTranscribing,
      transcribeError,
      generateSubtitles,
      removedRegions,
      isProcessingSilences,
      cutSilences,
      clearRemovedRegions,
      removedDuration,
      runCommand,
      clips,
      createEqualShorts,
      createShortFromPlayhead,
      removeClip,
      moveClip,
      clearClips,
      exportFiles,
      addExportFiles,
      removeExportFile,
      moveExportItem,
      isExportOpen,
      setExportOpen,
    }),
    [
      videoUrl,
      fileName,
      importVideo,
      isPlaying,
      currentTime,
      duration,
      togglePlay,
      seek,
      handlePlay,
      handlePause,
      handleTimeUpdate,
      handleLoadedMetadata,
      subtitles,
      isTranscribing,
      transcribeError,
      generateSubtitles,
      removedRegions,
      isProcessingSilences,
      cutSilences,
      clearRemovedRegions,
      removedDuration,
      runCommand,
      clips,
      createEqualShorts,
      createShortFromPlayhead,
      removeClip,
      moveClip,
      clearClips,
      exportFiles,
      addExportFiles,
      removeExportFile,
      moveExportItem,
      isExportOpen,
    ],
  )

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>
}

export function useEditor() {
  const ctx = useContext(EditorContext)
  if (!ctx) throw new Error("useEditor debe usarse dentro de <EditorProvider>")
  return ctx
}

// ---- Helpers ----

export function formatTime(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds))
  const mm = Math.floor(s / 60)
  const ss = s % 60
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`
}

function reorder<T extends { id: string }>(list: T[], id: string, dir: -1 | 1): T[] {
  const idx = list.findIndex((c) => c.id === id)
  if (idx === -1) return list
  const target = idx + dir
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  ;[next[idx], next[target]] = [next[target], next[idx]]
  return next
}

// Extract target words from a command (quoted first, else after cue words).
function extractTargets(text: string): string[] {
  const quoted = [...text.matchAll(/['"“”‘’]([^'"“”‘’]+)['"“”‘’]/g)].map((m) => m[1].trim())
  if (quoted.length > 0) return quoted.filter(Boolean)

  const cue = text.toLowerCase().match(/(?:diga|digo|dice|palabra[s]?|cuando|la palabra)\s+(.+)$/)
  const tail = cue ? cue[1] : ""
  if (!tail) return []
  return tail
    .split(/[\s,]+|(?:\sy\s)/)
    .map((w) => w.replace(/[.!?;:]/g, "").trim().toLowerCase())
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
}

function matchesAny(text: string, targets: string[]): boolean {
  const t = text.toLowerCase()
  return targets.some((w) => t.includes(w.toLowerCase()))
}

// Build clips from cut boundaries; mutates via setClips.
function createClipsFromCutPoints(
  points: number[],
  duration: number,
  setClips: React.Dispatch<React.SetStateAction<Clip[]>>,
): number {
  const bounds = Array.from(new Set([0, ...points, duration])).sort((a, b) => a - b)
  const next: Clip[] = []
  for (let i = 0; i < bounds.length - 1; i++) {
    const start = bounds[i]
    const end = bounds[i + 1]
    if (end - start < 0.5) continue
    next.push({
      id: uid("clip"),
      name: `Clip ${i + 1} (${formatTime(start)}–${formatTime(end)})`,
      start,
      end,
      source: "editor",
    })
  }
  setClips((prev) => [...prev, ...next])
  return next.length
}
