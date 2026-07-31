import { NextResponse } from "next/server"

export const runtime = "nodejs"

type Segment = { id: string; start: number; end: number; text: string }

// Demo phrases used to build a realistic-looking transcript. In a production
// setup this endpoint would stream the uploaded file to a speech-to-text model
// (e.g. Whisper) and return the real segments with timestamps.
const PHRASES = [
  "Hola a todos",
  "en el video de hoy",
  "vamos a ver",
  "cómo editar con IA",
  "de forma rápida",
  "y profesional",
  "primero importamos el clip",
  "generamos los subtítulos",
  "cortamos los silencios",
  "y exportamos el resultado",
]

export async function POST(request: Request) {
  let duration = 90
  try {
    const form = await request.formData()
    const raw = form.get("duration")
    const parsed = raw ? Number(raw) : NaN
    if (Number.isFinite(parsed) && parsed > 0) duration = parsed
  } catch {
    // No form body (or unsupported) — fall back to the default duration.
  }

  // Simulate model processing latency.
  await new Promise((r) => setTimeout(r, 1400))

  // Distribute phrases evenly across the available duration, leaving a small gap.
  const slot = duration / PHRASES.length
  const segments: Segment[] = PHRASES.map((text, i) => {
    const start = +(i * slot).toFixed(2)
    const end = +(start + slot * 0.82).toFixed(2)
    return { id: `seg-${i}`, start, end, text }
  })

  return NextResponse.json({ language: "es", duration, segments })
}
