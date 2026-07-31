import { EditorHeader } from "@/components/editor/editor-header"
import { EditorToolbar } from "@/components/editor/editor-toolbar"
import { VideoCanvas } from "@/components/editor/video-canvas"
import { Timeline } from "@/components/editor/timeline"

export default function Page() {
  return (
    <main className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <EditorHeader />
      <div className="flex min-h-0 flex-1">
        <EditorToolbar />
        <div className="flex min-h-0 flex-1 flex-col">
          <VideoCanvas />
          <Timeline />
        </div>
      </div>
    </main>
  )
}
