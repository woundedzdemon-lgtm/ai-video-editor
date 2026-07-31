"use client"

import { useState } from "react"
import {
  Captions,
  Scissors,
  LayoutTemplate,
  Type,
  Settings,
  Sparkles,
  Wand2,
  Info,
  Plus,
  Loader2,
  Check,
  Film,
  Clapperboard,
  Trash2,
  Crosshair,
  Split,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useEditor, formatTime } from "@/components/editor/editor-context"

type TabId = "subtitles" | "silences" | "shorts" | "templates" | "text" | "settings"

const TABS: { id: TabId; label: string; icon: typeof Captions }[] = [
  { id: "subtitles", label: "Subtítulos IA", icon: Captions },
  { id: "silences", label: "Cortar Silencios", icon: Scissors },
  { id: "shorts", label: "Shorts", icon: Film },
  { id: "templates", label: "Plantillas", icon: LayoutTemplate },
  { id: "text", label: "Texto", icon: Type },
  { id: "settings", label: "Configuración", icon: Settings },
]

export function EditorToolbar() {
  const [active, setActive] = useState<TabId>("subtitles")

  return (
    <aside className="flex min-h-0 w-[320px] shrink-0 border-r border-border bg-sidebar">
      {/* Vertical tab rail */}
      <nav
        className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-border py-3"
        aria-label="Herramientas del editor"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = active === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActive(tab.id)}
              aria-pressed={isActive}
              className={cn(
                "flex w-14 flex-col items-center gap-1 rounded-lg py-2 text-[10px] font-medium transition-colors",
                isActive
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="leading-tight text-center">{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Panel content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {active === "subtitles" && <SubtitlesPanel />}
        {active === "silences" && <SilencesPanel />}
        {active === "shorts" && <ShortsPanel />}
        {active === "templates" && <TemplatesPanel />}
        {active === "text" && <TextPanel />}
        {active === "settings" && <SettingsPanel />}
      </div>
    </aside>
  )
}

function PanelHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">{description}</p>
    </div>
  )
}

function SubtitlesPanel() {
  const { generateSubtitles, isTranscribing, subtitles, transcribeError, videoUrl } = useEditor()
  const hasSubtitles = subtitles.length > 0

  return (
    <div>
      <PanelHeader
        title="Subtítulos IA"
        description="Genera subtítulos precisos en segundos. La IA transcribe tu audio y los sincroniza automáticamente con el video."
      />

      <Button
        onClick={() => generateSubtitles()}
        disabled={isTranscribing}
        className="h-auto w-full flex-col items-start gap-1 whitespace-normal rounded-xl bg-primary px-4 py-4 text-left text-primary-foreground hover:bg-primary/90 disabled:opacity-80"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          {isTranscribing ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {isTranscribing ? "Generando subtítulos…" : "Generar Subtítulos Automáticos"}
        </span>
        <span className="text-xs font-normal text-primary-foreground/80">
          {isTranscribing ? "Transcribiendo el audio con IA" : "Detección de idioma incluida"}
        </span>
      </Button>

      {!videoUrl && !isTranscribing && (
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          Sugerencia: importa un video para transcribir su audio real. Sin video se genera una demostración.
        </p>
      )}

      {transcribeError && (
        <p className="mt-2 text-[11px] leading-relaxed text-destructive">{transcribeError}</p>
      )}

      {hasSubtitles && !isTranscribing && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 p-3 text-xs text-foreground">
          <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {subtitles.length} segmentos generados y añadidos a la línea de tiempo.
          </span>
        </div>
      )}

      <ol className="mt-5 space-y-3">
        {[
          "Selecciona el idioma del audio (auto-detectado por defecto).",
          "La IA transcribe y sincroniza cada palabra con el video.",
          "Edita el estilo, la fuente y los colores desde el panel de texto.",
        ].map((step, i) => (
          <li key={i} className="flex gap-3 text-xs leading-relaxed text-muted-foreground">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-foreground">
              {i + 1}
            </span>
            <span className="text-pretty">{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex items-start gap-2 rounded-lg border border-border bg-secondary/50 p-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Soporta más de 100 idiomas y estilos preconfigurados tipo redes sociales.
        </p>
      </div>
    </div>
  )
}

const GAP_OPTIONS = [
  { label: "0.3s", value: 0.3 },
  { label: "0.5s", value: 0.5 },
  { label: "1.0s", value: 1 },
]

function SilencesPanel() {
  const { cutSilences, isProcessingSilences, removedRegions, removedDuration, clearRemovedRegions } = useEditor()
  const [removePauses, setRemovePauses] = useState(true)
  const [removeFillers, setRemoveFillers] = useState(false)
  const [minGap, setMinGap] = useState(0.5)
  const [lastCount, setLastCount] = useState<number | null>(null)

  async function handleProcess() {
    const count = await cutSilences({
      minGap: removePauses ? minGap : Number.POSITIVE_INFINITY,
      removeFillers,
    })
    setLastCount(count)
  }

  return (
    <div>
      <PanelHeader
        title="Cortar Silencios"
        description="Elimina pausas y muletillas automáticamente para un video más dinámico y profesional."
      />

      <div className="space-y-3">
        <ToggleRow
          label={`Eliminar pausas > ${minGap}s`}
          hint="Recorta silencios largos entre frases"
          checked={removePauses}
          onChange={setRemovePauses}
        />
        <ToggleRow
          label="Eliminar muletillas (eh, um)"
          hint="Detecta y corta palabras de relleno"
          checked={removeFillers}
          onChange={setRemoveFillers}
        />
      </div>

      <div className="mt-4 rounded-lg border border-border bg-secondary/40 p-3">
        <p className="mb-2 text-xs text-muted-foreground">Umbral de pausa</p>
        <div className="flex gap-2">
          {GAP_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setMinGap(o.value)}
              className={cn(
                "flex-1 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                minGap === o.value
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <Button
        onClick={handleProcess}
        disabled={isProcessingSilences}
        className="mt-5 w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-80"
      >
        {isProcessingSilences ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Wand2 className="h-4 w-4" aria-hidden="true" />
        )}
        {isProcessingSilences ? "Procesando con IA…" : "Procesar con IA"}
      </Button>

      {removedRegions.length > 0 && !isProcessingSilences && (
        <div className="mt-4 rounded-lg border border-primary/40 bg-primary/10 p-3">
          <div className="flex items-center gap-2 text-xs text-foreground">
            <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              {removedRegions.length} recortes ·{" "}
              <span className="font-mono">{formatTime(removedDuration)}</span> eliminados
            </span>
          </div>
          <button
            type="button"
            onClick={clearRemovedRegions}
            className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground transition-colors hover:text-destructive"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            Deshacer todos los cortes
          </button>
        </div>
      )}

      <div className="mt-5 flex items-start gap-2 rounded-lg border border-border bg-secondary/50 p-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Los cortes son no destructivos: se marcan en rojo en la línea de tiempo y se omiten al reproducir. Puedes
          deshacerlos cuando quieras.
        </p>
      </div>
    </div>
  )
}

const SHORT_PRESETS = [15, 30, 45, 60]

function ShortsPanel() {
  const { createEqualShorts, createShortFromPlayhead, clips, removeClip, clearClips, currentTime, seek } = useEditor()
  const [seconds, setSeconds] = useState(30)
  const editorClips = clips.filter((c) => c.source === "editor")

  return (
    <div>
      <PanelHeader
        title="Shorts"
        description="Genera clips verticales listos para redes. Define la duración y divide el video o extrae un fragmento desde el cabezal."
      />

      <label className="text-xs font-medium text-muted-foreground" htmlFor="short-length">
        Longitud del short (segundos)
      </label>
      <div className="mt-2 flex items-center gap-2">
        <input
          id="short-length"
          type="number"
          min={1}
          max={180}
          value={seconds}
          onChange={(e) => setSeconds(Math.max(1, Math.min(180, Number(e.target.value) || 1)))}
          className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary"
        />
        <span className="text-xs text-muted-foreground">seg</span>
      </div>
      <div className="mt-2 flex gap-2">
        {SHORT_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setSeconds(p)}
            className={cn(
              "flex-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
              seconds === p
                ? "border-primary bg-primary/15 text-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {p}s
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        <Button
          onClick={() => createEqualShorts(seconds)}
          className="w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Split className="h-4 w-4" aria-hidden="true" />
          Dividir todo en clips de {seconds}s
        </Button>
        <Button
          onClick={() => createShortFromPlayhead(seconds)}
          variant="outline"
          className="w-full justify-start gap-2 border-border bg-transparent hover:bg-secondary"
        >
          <Crosshair className="h-4 w-4" aria-hidden="true" />
          Extraer {seconds}s desde {formatTime(currentTime)}
        </Button>
      </div>

      {editorClips.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">{editorClips.length} clips creados</span>
            <button
              type="button"
              onClick={clearClips}
              className="text-[11px] text-muted-foreground transition-colors hover:text-destructive"
            >
              Limpiar
            </button>
          </div>
          <ul className="space-y-2">
            {editorClips.map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-2 rounded-lg border border-border bg-card p-2 text-xs"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
                  <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <button
                  type="button"
                  onClick={() => seek(c.start)}
                  className="min-w-0 flex-1 truncate text-left text-foreground hover:text-primary"
                  title={`Ir a ${formatTime(c.start)}`}
                >
                  {c.name}
                </button>
                <button
                  type="button"
                  onClick={() => removeClip(c.id)}
                  aria-label={`Eliminar ${c.name}`}
                  className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            Tip: crea varios shorts y únelos en el diálogo de exportación.
          </p>
        </div>
      )}
    </div>
  )
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-secondary",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform",
            checked ? "translate-x-4" : "translate-x-0.5",
          )}
        />
      </button>
    </div>
  )
}

function TemplatesPanel() {
  return (
    <div>
      <PanelHeader
        title="Plantillas"
        description="Aplica estilos y layouts prediseñados optimizados para cada plataforma."
      />
      <div className="grid grid-cols-2 gap-3">
        {["Reels vertical", "YouTube 16:9", "Podcast", "Tutorial", "Anuncio", "Highlights"].map(
          (name, i) => (
            <button
              key={name}
              type="button"
              className="group overflow-hidden rounded-lg border border-border bg-card text-left transition-colors hover:border-primary"
            >
              <div
                className={cn(
                  "flex aspect-video items-center justify-center bg-secondary",
                  i % 2 === 0 ? "bg-primary/10" : "bg-accent/10",
                )}
              >
                <LayoutTemplate className="h-6 w-6 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
              </div>
              <span className="block px-2 py-1.5 text-[11px] font-medium text-foreground">{name}</span>
            </button>
          ),
        )}
      </div>
    </div>
  )
}

function TextPanel() {
  return (
    <div>
      <PanelHeader
        title="Texto"
        description="Agrega títulos, subtítulos animados y llamados a la acción sobre tu video."
      />
      <Button variant="outline" className="w-full gap-2 border-border bg-transparent hover:bg-secondary">
        <Plus className="h-4 w-4" aria-hidden="true" />
        Añadir cuadro de texto
      </Button>
      <div className="mt-4 space-y-2">
        {["Título grande", "Subtítulo animado", "Lista con viñetas", "Cita destacada"].map((t) => (
          <button
            key={t}
            type="button"
            className="flex w-full items-center gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary"
          >
            <Type className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span className="text-xs font-medium text-foreground">{t}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function SettingsPanel() {
  return (
    <div>
      <PanelHeader
        title="Configuración"
        description="Ajusta la resolución, la relación de aspecto y la calidad de exportación."
      />
      <div className="space-y-4">
        <SettingBlock label="Relación de aspecto" options={["16:9", "9:16", "1:1", "4:5"]} active="16:9" />
        <SettingBlock label="Resolución" options={["720p", "1080p", "4K"]} active="1080p" />
        <SettingBlock label="Fotogramas / s" options={["24", "30", "60"]} active="30" />
      </div>
    </div>
  )
}

function SettingBlock({
  label,
  options,
  active,
}: {
  label: string
  options: string[]
  active: string
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            className={cn(
              "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
              o === active
                ? "border-primary bg-primary/15 text-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}
