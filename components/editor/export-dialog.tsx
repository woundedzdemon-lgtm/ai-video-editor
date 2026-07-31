"use client"

import type React from "react"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  X,
  Upload,
  ArrowUp,
  ArrowDown,
  Trash2,
  Clapperboard,
  FileVideo,
  Download,
  Loader2,
  CheckCircle2,
  Link2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useEditor, formatTime } from "@/components/editor/editor-context"

type JoinItem = {
  id: string
  name: string
  kind: "clip" | "upload"
  seconds: number // 0 if unknown (uploaded file)
}

type Phase = "idle" | "exporting" | "done"

let localId = 0
const uid = () => `join-${Date.now().toString(36)}-${(localId++).toString(36)}`

export function ExportDialog() {
  const { isExportOpen, setExportOpen, clips } = useEditor()
  const [items, setItems] = useState<JoinItem[]>([])
  const [phase, setPhase] = useState<Phase>("idle")
  const [progress, setProgress] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  // Seed the join list from the editor shorts whenever the dialog opens.
  useEffect(() => {
    if (isExportOpen) {
      setItems(
        clips
          .filter((c) => c.source === "editor")
          .map((c) => ({ id: c.id, name: c.name, kind: "clip" as const, seconds: c.end - c.start })),
      )
      setPhase("idle")
      setProgress(0)
    }
  }, [isExportOpen, clips])

  // Close on Escape.
  useEffect(() => {
    if (!isExportOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isExportOpen, setExportOpen])

  const totalSeconds = useMemo(() => items.reduce((acc, i) => acc + i.seconds, 0), [items])
  const hasUnknown = items.some((i) => i.kind === "upload")

  function onFilesChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files) return
    const added: JoinItem[] = Array.from(files).map((f) => ({
      id: uid(),
      name: f.name,
      kind: "upload",
      seconds: 0,
    }))
    setItems((prev) => [...prev, ...added])
    e.target.value = ""
  }

  function move(id: string, dir: -1 | 1) {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id)
      const target = idx + dir
      if (idx === -1 || target < 0 || target >= prev.length) return prev
      const next = [...prev]
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next
    })
  }

  function remove(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  function startExport() {
    if (items.length === 0) return
    setPhase("exporting")
    setProgress(0)
    const started = Date.now()
    const durationMs = 2200
    const tick = () => {
      const p = Math.min(100, Math.round(((Date.now() - started) / durationMs) * 100))
      setProgress(p)
      if (p < 100) {
        requestAnimationFrame(tick)
      } else {
        setPhase("done")
      }
    }
    requestAnimationFrame(tick)
  }

  if (!isExportOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Exportar y unir videos"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Cerrar"
        onClick={() => setExportOpen(false)}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />

      {/* Panel */}
      <div className="relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Download className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <h2 className="text-sm font-semibold text-foreground">Exportar video</h2>
              <p className="text-[11px] text-muted-foreground">Une varios clips en un solo archivo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExportOpen(false)}
            aria-label="Cerrar"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {phase === "done" ? (
            <ExportSuccess count={items.length} totalSeconds={totalSeconds} hasUnknown={hasUnknown} />
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Orden de unión ({items.length} {items.length === 1 ? "elemento" : "elementos"})
                  </span>
                </div>
                <input
                  ref={inputRef}
                  type="file"
                  accept="video/*"
                  multiple
                  onChange={onFilesChosen}
                  className="hidden"
                  aria-hidden="true"
                  tabIndex={-1}
                />
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={phase === "exporting"}
                  className="flex items-center gap-1.5 rounded-md border border-border bg-transparent px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Añadir video
                </button>
              </div>

              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/30 px-4 py-10 text-center">
                  <FileVideo className="mb-2 h-8 w-8 text-muted-foreground" aria-hidden="true" />
                  <p className="text-xs text-muted-foreground text-pretty">
                    No hay clips todavía. Crea shorts en el panel &quot;Shorts&quot; o añade archivos de video para
                    unirlos.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {items.map((item, i) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2 rounded-lg border border-border bg-background/60 p-2"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-secondary text-[10px] font-semibold text-foreground">
                        {i + 1}
                      </span>
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                          item.kind === "clip" ? "bg-primary/15 text-primary" : "bg-accent/15 text-accent",
                        )}
                      >
                        {item.kind === "clip" ? (
                          <Clapperboard className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <FileVideo className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-foreground">{item.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {item.kind === "clip" ? `Short · ${formatTime(item.seconds)}` : "Archivo importado"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <IconAction label="Subir" onClick={() => move(item.id, -1)} disabled={i === 0}>
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconAction>
                        <IconAction
                          label="Bajar"
                          onClick={() => move(item.id, 1)}
                          disabled={i === items.length - 1}
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconAction>
                        <IconAction label="Quitar" onClick={() => remove(item.id)} danger>
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconAction>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {phase === "exporting" && (
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Uniendo y exportando…</span>
                    <span className="font-mono">{progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {phase !== "done" && (
          <footer className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
            <span className="text-xs text-muted-foreground">
              Duración total:{" "}
              <span className="font-mono text-foreground">{formatTime(totalSeconds)}</span>
              {hasUnknown && <span className="text-muted-foreground"> + importados</span>}
            </span>
            <Button
              onClick={startExport}
              disabled={items.length === 0 || phase === "exporting"}
              className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {phase === "exporting" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {phase === "exporting" ? "Exportando…" : "Exportar y unir"}
            </Button>
          </footer>
        )}
      </div>
    </div>
  )
}

function ExportSuccess({
  count,
  totalSeconds,
  hasUnknown,
}: {
  count: number
  totalSeconds: number
  hasUnknown: boolean
}) {
  const { setExportOpen } = useEditor()
  return (
    <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
        <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold text-foreground">Exportación completada</h3>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground text-pretty">
        Se unieron {count} {count === 1 ? "elemento" : "elementos"} en un solo video
        {hasUnknown ? "" : ` de ${formatTime(totalSeconds)}`}. Tu archivo final está listo para descargar.
      </p>
      <div className="mt-5 flex gap-2">
        <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
          <Download className="h-4 w-4" aria-hidden="true" />
          Descargar MP4
        </Button>
        <Button
          variant="outline"
          onClick={() => setExportOpen(false)}
          className="border-border bg-transparent hover:bg-secondary"
        >
          Cerrar
        </Button>
      </div>
    </div>
  )
}

function IconAction({
  children,
  label,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-30",
        danger && "hover:text-destructive",
      )}
    >
      {children}
    </button>
  )
}
