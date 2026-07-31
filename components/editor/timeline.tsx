"use client"

import type React from "react"

import { useCallback, useRef, useState } from "react"
import { Video, AudioLines, Captions, ZoomIn, ZoomOut, Magnet, Scissors } from "lucide-react"
import { cn } from "@/lib/utils"
import { useEditor, formatTime, type Subtitle } from "@/components/editor/editor-context"

// Deterministic pseudo-random heights for the waveform (avoids hydration mismatch)
const WAVE_BARS = Array.from({ length: 90 }, (_, i) => {
  const v = Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))
  return 25 + Math.round(v * 70)
})

// Shown before the user generates real subtitles (percent-based positions).
const PLACEHOLDER_BLOCKS = [
  { left: 2, width: 16, text: "Hola a todos" },
  { left: 22, width: 20, text: "en el video de hoy" },
  { left: 46, width: 14, text: "vamos a ver" },
  { left: 64, width: 24, text: "cómo editar con IA" },
]

export function Timeline() {
  const { currentTime, duration, seek, subtitles, removedRegions, clips } = useEditor()
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)

  const editorClips = clips.filter((c) => c.source === "editor")
  const pct = (t: number) => (duration > 0 ? (t / duration) * 100 : 0)

  const playhead = duration > 0 ? (currentTime / duration) * 100 : 0

  const seekFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
      seek(pct * duration)
    },
    [seek, duration],
  )

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    setDragging(true)
    seekFromClientX(e.clientX)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return
    seekFromClientX(e.clientX)
  }
  const onPointerUp = () => setDragging(false)

  // Convert real subtitle segments (seconds) into percent-based blocks.
  const hasReal = subtitles.length > 0
  const subtitleBlocks = hasReal
    ? subtitles.map((s: Subtitle) => ({
        left: (s.start / duration) * 100,
        width: Math.max(3, ((s.end - s.start) / duration) * 100),
        text: s.text,
        start: s.start,
      }))
    : PLACEHOLDER_BLOCKS.map((b) => ({ ...b, start: (b.left / 100) * duration }))

  return (
    <div className="flex h-64 shrink-0 flex-col border-t border-border bg-sidebar">
      {/* Timeline toolbar */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-foreground">Línea de tiempo</span>
          <span className="font-mono text-xs tabular-nums text-primary">{formatTime(currentTime)}</span>
        </div>
        <div className="flex items-center gap-1 text-muted-foreground">
          <IconBtn label="Ajustar a la cuadrícula">
            <Magnet className="h-4 w-4" aria-hidden="true" />
          </IconBtn>
          <IconBtn label="Alejar">
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </IconBtn>
          <IconBtn label="Acercar">
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </IconBtn>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Track labels */}
        <div className="flex w-28 shrink-0 flex-col border-r border-border">
          <div className="h-6 border-b border-border" />
          <TrackLabel icon={Video} label="Video" />
          <TrackLabel icon={AudioLines} label="Audio" />
          <TrackLabel icon={Captions} label="Subtítulos" />
        </div>

        {/* Tracks + playhead */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {/* Ruler + drag surface (pointer handlers only here so subtitle clicks aren't hijacked) */}
          <div
            ref={trackRef}
            className="absolute inset-0 cursor-pointer select-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            aria-hidden="true"
          />

          {/* Ruler */}
          <div className="pointer-events-none relative flex h-6 items-end border-b border-border">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex-1 border-l border-border/60 pl-1 text-[9px] text-muted-foreground">
                {formatTime((i / 10) * duration)}
              </div>
            ))}
          </div>

          {/* Video track */}
          <div className="pointer-events-none relative flex h-[52px] items-center border-b border-border px-1 py-1">
            <div
              className="h-full w-[88%] overflow-hidden rounded-md border border-primary/40 bg-cover bg-center"
              style={{ backgroundImage: "url(/filmstrip.png)", backgroundRepeat: "repeat-x" }}
            />
          </div>

          {/* Audio track */}
          <div className="pointer-events-none relative flex h-[52px] items-center border-b border-border px-1 py-1">
            <div className="flex h-full w-[88%] items-center gap-px overflow-hidden rounded-md border border-accent/40 bg-accent/10 px-2">
              {WAVE_BARS.map((h, i) => (
                <span
                  key={i}
                  className="w-full max-w-[3px] flex-1 rounded-full bg-accent/70"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>

          {/* Subtitles track (clickable to seek) */}
          <div className="relative flex h-[52px] items-center px-1 py-1">
            <div className="relative h-full w-[88%]">
              {subtitleBlocks.map((b, i) => {
                const isActive = i === activeIndex(subtitleBlocks, currentTime)
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => seek(b.start)}
                    title={`Ir a ${formatTime(b.start)} — ${b.text}`}
                    className={cn(
                      "absolute top-1/2 flex h-8 -translate-y-1/2 items-center overflow-hidden rounded-md border px-2 text-left transition-colors",
                      isActive
                        ? "border-chart-4 bg-chart-4/40 ring-1 ring-chart-4"
                        : "border-chart-4/50 bg-chart-4/20 hover:bg-chart-4/30",
                    )}
                    style={{ left: `${b.left}%`, width: `${b.width}%` }}
                  >
                    <span className="truncate text-[10px] font-medium text-foreground">{b.text}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Removed regions (silences / cut words) — spans all tracks below the ruler */}
          {removedRegions.map((r) => (
            <div
              key={r.id}
              className="pointer-events-none absolute bottom-0 top-6 z-[5] border-x border-destructive/70 bg-destructive/25"
              style={{
                left: `${pct(r.start)}%`,
                width: `${Math.max(0.4, pct(r.end - r.start))}%`,
                backgroundImage:
                  "repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(0,0,0,0.15) 4px, rgba(0,0,0,0.15) 8px)",
              }}
              title={`Eliminado (${r.reason}): ${formatTime(r.start)}–${formatTime(r.end)}`}
            />
          ))}

          {/* Clip boundary markers on the ruler */}
          {editorClips.map((c) => (
            <div
              key={c.id}
              className="pointer-events-none absolute top-0 z-[6] h-6 border-l border-primary"
              style={{ left: `${pct(c.start)}%` }}
              title={c.name}
            >
              <Scissors className="absolute left-0.5 top-0.5 h-2.5 w-2.5 text-primary" aria-hidden="true" />
            </div>
          ))}

          {/* Playhead */}
          <div
            className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-destructive"
            style={{ left: `${playhead}%` }}
          >
            <div
              className={cn(
                "absolute -left-[7px] -top-0.5 h-3 w-3.5 rounded-sm bg-destructive shadow",
                dragging && "scale-110",
              )}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

// Index of the subtitle block that contains the current playback time.
function activeIndex(blocks: { start: number }[], currentTime: number) {
  let idx = -1
  for (let i = 0; i < blocks.length; i++) {
    if (currentTime >= blocks[i].start) idx = i
    else break
  }
  return idx
}

function TrackLabel({ icon: Icon, label }: { icon: typeof Video; label: string }) {
  return (
    <div className="flex h-[52px] items-center gap-2 border-b border-border px-3 last:border-b-0">
      <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      <span className="text-xs font-medium text-foreground">{label}</span>
    </div>
  )
}

function IconBtn({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-secondary hover:text-foreground"
    >
      {children}
    </button>
  )
}
