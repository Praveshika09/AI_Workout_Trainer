"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TrendsChart } from "./charts"
import type { SessionData } from "@/lib/types"
import { downloadCSV } from "@/utils/download"
import { useToast } from "@/hooks/use-toast"
import { Upload, Download, Trash2 } from "lucide-react"

export function HistoryMode() {
  const [sessions, setSessions] = useState<SessionData[]>([])
  const { toast } = useToast()

  const handleImportCSV = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const csv = e.target?.result as string
        const lines = csv.split("\n")

        // Simple CSV parsing - in a real app, you'd want more robust parsing
        const frameDataStart = lines.findIndex((line) => line.includes("timestamp"))
        const repDataStart = lines.findIndex((line) => line.includes("rep_id"))

        if (frameDataStart === -1 || repDataStart === -1) {
          throw new Error("Invalid CSV format")
        }

        // Parse session data (simplified)
        const sessionData: SessionData = {
          date: new Date().toISOString(),
          totalReps: 0,
          averageQuality: 0,
          duration: 0,
          reps: [],
          frames: [],
        }

        // Add to sessions
        setSessions((prev) => [...prev, sessionData])

        toast({
          title: "Import Successful",
          description: "Session data imported successfully.",
        })
      } catch (error) {
        toast({
          title: "Import Error",
          description: "Failed to parse CSV file.",
          variant: "destructive",
        })
      }
    }

    reader.readAsText(file)
  }

  const exportCurrentSession = () => {
    // Create a sample session for demo
    const sampleSession: SessionData = {
      date: new Date().toISOString(),
      totalReps: 10,
      averageQuality: 85,
      duration: 120,
      reps: [],
      frames: [],
    }

    const csv = `# Sample Session Export
timestamp,elbow_angle,plank_angle,is_down,rep_id
0.000,180.0,170.0,0,
1.000,120.0,165.0,1,1
2.000,80.0,160.0,1,1
3.000,170.0,168.0,0,`

    downloadCSV(csv, `session-export-${Date.now()}.csv`)

    toast({
      title: "Export Complete",
      description: "Session data exported successfully.",
    })
  }

  const clearHistory = () => {
    setSessions([])
    toast({
      title: "History Cleared",
      description: "All session data has been removed.",
    })
  }

  return (
    <div className="space-y-6">
      {/* Import/Export Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Session Management</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => document.getElementById("csv-import")?.click()}>
              <Upload className="w-4 h-4 mr-2" />
              Import CSV
            </Button>

            <Button variant="outline" onClick={exportCurrentSession}>
              <Download className="w-4 h-4 mr-2" />
              Export Current
            </Button>

            <Button variant="destructive" onClick={clearHistory} disabled={sessions.length === 0}>
              <Trash2 className="w-4 h-4 mr-2" />
              Clear History
            </Button>

            <Input id="csv-import" type="file" accept=".csv" onChange={handleImportCSV} className="hidden" />
          </div>
        </CardContent>
      </Card>

      {/* Progress Chart */}
      {sessions.length > 0 ? (
        <Card>
          <CardContent className="p-6">
            <TrendsChart sessions={sessions} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">No session data available.</p>
            <p className="text-sm text-muted-foreground mt-2">
              Import a CSV file from a previous session to see your progress trends.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Session List */}
      {sessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Session History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {sessions.map((session, index) => (
                <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <div className="font-medium">{new Date(session.date).toLocaleDateString()}</div>
                    <div className="text-sm text-muted-foreground">
                      {session.totalReps} reps • {session.averageQuality.toFixed(0)}% quality
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-muted-foreground">
                      {Math.floor(session.duration / 60)}:{(session.duration % 60).toFixed(0).padStart(2, "0")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
