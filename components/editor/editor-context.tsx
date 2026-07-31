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
  // Internal sync (called by the <video> element events)
  handlePlay: () => void
  handlePause: () => void
  handleTimeUpdate: (t: number) => void
  handleLoadedMetadata: (d: number) => void

  // Subtitles
  subtitles: Subtitle[]
  isTranscribing: boolean
  transcribeError: string | null
  generateSubtitles: () => Promise<void>
}

const EditorContext = createContext<EditorContextValue | null>(null)

// Fallback duration (01:30) so the timeline stays usable before a real video loads.
const FALLBACK_DURATION = 90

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

  // Keep a reference to the current object URL so we can revoke the previous one.
  const objectUrlRef = useRef<string | null>(null)

  const importVideo = useCallback((file: File) => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
    }
    const url = URL.createObjectURL(file)
    objectUrlRef.current = url
    setVideoUrl(url)
    setFileName(file.name)
    setCurrentTime(0)
    setIsPlaying(false)
    setSubtitles([])
    setTranscribeError(null)
  }, [])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) {
      // No real media yet — still toggle the visual state.
      setIsPlaying((p) => !p)
      return
    }
    if (video.paused) {
      void video.play()
    } else {
      video.pause()
    }
  }, [])

  const seek = useCallback((seconds: number) => {
    const clamped = Math.min(duration, Math.max(0, seconds))
    const video = videoRef.current
    if (video) {
      video.currentTime = clamped
    }
    setCurrentTime(clamped)
  }, [duration])

  const handlePlay = useCallback(() => setIsPlaying(true), [])
  const handlePause = useCallback(() => setIsPlaying(false), [])
  const handleTimeUpdate = useCallback((t: number) => setCurrentTime(t), [])
  const handleLoadedMetadata = useCallback((d: number) => {
    if (Number.isFinite(d) && d > 0) setDuration(d)
  }, [])

  const generateSubtitles = useCallback(async () => {
    setIsTranscribing(true)
    setTranscribeError(null)
    try {
      const body = new FormData()
      const video = videoRef.current
      // If we have the source file blob, send it; otherwise send metadata only.
      if (videoUrl) {
        try {
          const blob = await fetch(videoUrl).then((r) => r.blob())
          body.append("video", blob, fileName ?? "video.mp4")
        } catch {
          // Blob may be unavailable; the API still returns a demo transcript.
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
    ],
  )

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>
}

export function useEditor() {
  const ctx = useContext(EditorContext)
  if (!ctx) throw new Error("useEditor debe usarse dentro de <EditorProvider>")
  return ctx
}

export function formatTime(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds))
  const mm = Math.floor(s / 60)
  const ss = s % 60
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`
}
