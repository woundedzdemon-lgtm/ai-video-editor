"use client"

import type React from "react"

import { useRef } from "react"
import { Clapperboard, Upload, Share2, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useEditor } from "@/components/editor/editor-context"

export function EditorHeader() {
  const { importVideo, fileName, setExportOpen } = useEditor()
  const inputRef = useRef<HTMLInputElement>(null)

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) importVideo(file)
    // Reset so selecting the same file again re-triggers change.
    e.target.value = ""
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-sidebar px-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Clapperboard className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="leading-tight">
          <h1 className="text-sm font-semibold tracking-tight">AI Video Editor</h1>
          <p className="max-w-[180px] truncate text-[11px] text-muted-foreground">
            {fileName ?? "Proyecto sin título"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="video/*"
          onChange={onFileChange}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
          className="gap-2 border-border bg-transparent text-foreground hover:bg-secondary"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Importar video</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground"
          aria-label="Compartir"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          size="sm"
          onClick={() => setExportOpen(true)}
          className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Exportar video
        </Button>
      </div>
    </header>
  )
}
