"use client"

import type React from "react"

import { useState } from "react"
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Maximize2,
  Scissors,
  ArrowUp,
  Sparkles,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useEditor, formatTime } from "@/components/editor/editor-context"

export function VideoCanvas() {
  const {
    videoRef,
    videoUrl,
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
    runCommand,
  } = useEditor()

  const [prompt, setPrompt] = useState("")
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null)

  const activeCaption = subtitles.find((s) => currentTime >= s.start && currentTime < s.end)
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!prompt.trim()) return
    const result = runCommand(prompt)
    setFeedback(result)
    if (result.ok) setPrompt("")
  }

  function skip(delta: number) {
    seek(currentTime + delta)
  }

  function onProgressClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const pct = (e.clientX - rect.left) / rect.width
    seek(pct * duration)
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      {/* Preview area */}
      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        <div className="flex aspect-video w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-black shadow-2xl">
          {/* Video frame */}
          <div className="relative min-h-0 flex-1">
            {videoUrl ? (
              <video
                ref={videoRef}
                src={videoUrl}
                playsInline
                className="h-full w-full bg-black object-contain"
                onPlay={handlePlay}
                onPause={handlePause}
                onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => handleLoadedMetadata(e.currentTarget.duration)}
                onClick={togglePlay}
              />
            ) : (
              <img
                src="/video-poster.png"
                alt="Vista previa del video: creadora hablando frente a cámara"
                className="h-full w-full object-cover"
              />
            )}

            {/* Live caption preview */}
            {activeCaption ? (
              <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 rounded-md bg-black/70 px-3 py-1.5">
                <p className="text-sm font-semibold text-white text-balance text-center">{activeCaption.text}</p>
              </div>
            ) : (
              !videoUrl && (
                <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 rounded-md bg-black/70 px-3 py-1.5">
                  <p className="text-sm font-semibold text-white">
                    Resalta en <span className="rounded bg-primary px-1 text-primary-foreground">amarillo</span> lo
                    importante
                  </p>
                </div>
              )
            )}

            {/* Center play (hidden while playing so it doesn't cover the video) */}
            {!isPlaying && (
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Reproducir"
                className="absolute inset-0 flex items-center justify-center transition-colors hover:bg-black/10"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/90 text-primary-foreground shadow-lg backdrop-blur">
                  <Play className="ml-1 h-7 w-7" aria-hidden="true" />
                </span>
              </button>
            )}
          </div>

          {/* Player controls */}
          <div className="flex items-center gap-3 border-t border-white/10 bg-black px-4 py-2.5">
            <div className="flex items-center gap-1 text-white">
              <ControlButton label="Retroceder 5s" onClick={() => skip(-5)}>
                <SkipBack className="h-4 w-4" aria-hidden="true" />
              </ControlButton>
              <ControlButton label={isPlaying ? "Pausar" : "Reproducir"} onClick={togglePlay}>
                {isPlaying ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
              </ControlButton>
              <ControlButton label="Avanzar 5s" onClick={() => skip(5)}>
                <SkipForward className="h-4 w-4" aria-hidden="true" />
              </ControlButton>
            </div>

            <span className="font-mono text-xs tabular-nums text-white/80">
              {formatTime(currentTime)} <span className="text-white/40">/ {formatTime(duration)}</span>
            </span>

            {/* Progress */}
            <div
              className="group mx-1 h-1 flex-1 cursor-pointer rounded-full bg-white/15"
              onClick={onProgressClick}
              role="slider"
              aria-label="Progreso del video"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") skip(5)
                if (e.key === "ArrowLeft") skip(-5)
              }}
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
            </div>

            <div className="flex items-center gap-1 text-white">
              <ControlButton label="Volumen">
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </ControlButton>
              <ControlButton label="Pantalla completa" onClick={() => videoRef.current?.requestFullscreen?.()}>
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </ControlButton>
            </div>
          </div>
        </div>
      </div>

      {/* AI prompt box */}
      <div className="shrink-0 border-t border-border bg-sidebar px-6 py-4">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
          {feedback && (
            <div
              className={cn(
                "mb-2 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs",
                feedback.ok
                  ? "border-primary/40 bg-primary/10 text-foreground"
                  : "border-destructive/40 bg-destructive/10 text-foreground",
              )}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="text-pretty">{feedback.message}</span>
            </div>
          )}
          <div className="flex items-end gap-2 rounded-xl border border-border bg-card p-2 focus-within:border-primary">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault()
                  handleSubmit(e)
                }
              }}
              rows={1}
              placeholder="Pídele a la IA que edite este video (ej. 'elimina las muletillas', 'resalta en amarillo la palabra clave')..."
              className="max-h-32 min-h-9 flex-1 resize-none bg-transparent py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!prompt.trim()}
              className="h-9 w-9 shrink-0 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
              aria-label="Enviar instrucción a la IA"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {[
              { icon: Scissors, label: "Elimina las muletillas" },
              { icon: Scissors, label: "Corta los silencios" },
              { icon: Sparkles, label: "Corta cuando diga 'ahora'" },
              { icon: Play, label: "Crea shorts cada 30 segundos" },
            ].map((s) => {
              const Icon = s.icon
              return (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setPrompt(s.label)}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                >
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {s.label}
                </button>
              )
            })}
          </div>
        </form>
      </div>
    </section>
  )
}

function ControlButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode
  label: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white",
      )}
    >
      {children}
    </button>
  )
}
