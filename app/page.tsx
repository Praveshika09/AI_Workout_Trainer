"use client"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Settings } from "lucide-react"
import { LiveMode } from "@/components/live-mode"
import { UploadMode } from "@/components/upload-mode"
import { HistoryMode } from "@/components/history-mode"

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      {/* Top Bar */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="text-2xl">💪</div>
            <h1 className="text-2xl font-bold text-foreground">AI Fitness Coach</h1>
          </div>
          <Button variant="outline" size="icon">
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6">
        <Tabs defaultValue="live" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="live">Live</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent value="live" className="mt-6">
            <LiveMode />
          </TabsContent>

          <TabsContent value="upload" className="mt-6">
            <UploadMode />
          </TabsContent>

          <TabsContent value="history" className="mt-6">
            <HistoryMode />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
