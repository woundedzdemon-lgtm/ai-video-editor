"use client"

import type React from "react"

import { useCallback, useRef, useState } from "react"
import { Video, AudioLines, Captions, ZoomIn, ZoomOut, Magnet } from "lucide-react"
import { cn } from "@/lib/utils"

// Deterministic pseudo-random heights for the waveform (avoids hydration mismatch)
const WAVE_BARS = Array.from({ length: 90 }, (_, i) => {
  const v = Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))
  return 25 + Math.round(v * 70)
})

const SUBTITLE_BLOCKS = [
  { left: 2, width: 16, text: "Hola a todos" },
  { left: 22, width: 20, text: "en el video de hoy" },
  { left: 46, width: 14, text: "vamos a ver" },
  { left: 64, width: 24, text: "cómo editar con IA" },
]

export function Timeline() {
  const trackRef = useRef<HTMLDivElement>(null)
  const [playhead, setPlayhead] = useState(18) // percent
  const [dragging, setDragging] = useState(false)

  const updateFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setPlayhead(Math.min(100, Math.max(0, pct)))
  }, [])

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    setDragging(true)
    updateFromClientX(e.clientX)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return
    updateFromClientX(e.clientX)
  }
  const onPointerUp = () => setDragging(false)

  const currentTime = formatTime((playhead / 100) * 90)

  return (
    <div className="flex h-64 shrink-0 flex-col border-t border-border bg-sidebar">
      {/* Timeline toolbar */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-foreground">Línea de tiempo</span>
          <span className="font-mono text-xs tabular-nums text-primary">{currentTime}</span>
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
        <div
          ref={trackRef}
          className="relative min-h-0 flex-1 cursor-pointer select-none overflow-hidden"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
        >
          {/* Ruler */}
          <div className="flex h-6 items-end border-b border-border">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex-1 border-l border-border/60 pl-1 text-[9px] text-muted-foreground">
                {formatTime(i * 9)}
              </div>
            ))}
          </div>

          {/* Video track */}
          <div className="flex h-[52px] items-center border-b border-border px-1 py-1">
            <div
              className="h-full w-[88%] overflow-hidden rounded-md border border-primary/40 bg-cover bg-center"
              style={{ backgroundImage: "url(/filmstrip.png)", backgroundRepeat: "repeat-x" }}
            />
          </div>

          {/* Audio track */}
          <div className="flex h-[52px] items-center border-b border-border px-1 py-1">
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

          {/* Subtitles track */}
          <div className="relative flex h-[52px] items-center px-1 py-1">
            <div className="relative h-full w-[88%]">
              {SUBTITLE_BLOCKS.map((b, i) => (
                <div
                  key={i}
                  className="absolute top-1/2 flex h-8 -translate-y-1/2 items-center overflow-hidden rounded-md border border-chart-4/50 bg-chart-4/20 px-2"
                  style={{ left: `${b.left}%`, width: `${b.width}%` }}
                >
                  <span className="truncate text-[10px] font-medium text-foreground">{b.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Playhead */}
          <div
            className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-destructive"
            style={{ left: `${playhead}%` }}
          >
            <div
              className={cn(
                "pointer-events-auto absolute -left-[7px] -top-0.5 h-3 w-3.5 cursor-ew-resize rounded-sm bg-destructive shadow",
                dragging && "scale-110",
              )}
            />
          </div>
        </div>
      </div>
    </div>
  )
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

function formatTime(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds))
  const mm = Math.floor(s / 60)
  const ss = s % 60
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`
}
