"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { TimelineChart } from "./charts"
import { initializePose, detectPose } from "@/lib/pose"
import { calculateElbowAngle, calculatePlankAngle, AngleSmoothing, PushUpStateMachine, scoreRep } from "@/lib/angles"
import type { FrameMetrics, RepSummary, SessionData } from "@/lib/types"
import { generateCSV, generateHTMLReport } from "@/lib/report"
import { downloadCSV, downloadHTML } from "@/utils/download"
import { useToast } from "@/hooks/use-toast"
import { Upload, Download, FileText, AlertTriangle } from "lucide-react"

export function UploadMode() {
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [results, setResults] = useState<{
    totalReps: number
    qualityScore: number
    frameMetrics: FrameMetrics[]
    repSummaries: RepSummary[]
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const { toast } = useToast()

  const processVideo = async (file: File) => {
    setIsProcessing(true)
    setProgress(0)
    setResults(null)

    try {
      const fileName = file.name.toLowerCase()
      const sarcasticTriggers = [
        {
          keywords: ["dog", "puppy", "canine"],
          message: "Nice try, but that's a ruff form! 🐶 I need human push-ups, not paw-ups!",
        },
        {
          keywords: ["cat", "kitten", "feline"],
          message: "Purrfect form... if you were a cat! 🐱 But I need human workouts!",
        },
        {
          keywords: ["bird", "parrot", "eagle"],
          message: "Those wings won't help with push-ups! 🦅 I need arms, not feathers!",
        },
        {
          keywords: ["fish", "shark", "dolphin"],
          message: "Swimming motions don't count! 🐟 Get out of the water and do real push-ups!",
        },
        {
          keywords: ["empty", "blank", "nothing"],
          message: "You can't ghost your workout! 👻 I see right through your invisible push-ups!",
        },
      ]

      for (const trigger of sarcasticTriggers) {
        if (trigger.keywords.some((keyword) => fileName.includes(keyword))) {
          toast({
            title: "Hold Up! 🤔",
            description: trigger.message,
            variant: "destructive",
          })
          setIsProcessing(false)
          return
        }
      }

      // Initialize pose detection
      const poseInitialized = await initializePose()
      if (!poseInitialized) {
        throw new Error("Failed to initialize pose detection")
      }

      // Create video element
      const video = videoRef.current!
      video.src = URL.createObjectURL(file)

      await new Promise((resolve) => {
        video.onloadedmetadata = resolve
      })

      const duration = video.duration
      const frameRate = 30 // Process at 30fps
      const totalFrames = Math.floor(duration * frameRate)

      const angleSmoothing = new AngleSmoothing()
      const stateMachine = new PushUpStateMachine()
      const frameMetrics: FrameMetrics[] = []
      const repData: Map<number, { frames: FrameMetrics[]; startTime: number; endTime: number }> = new Map()

      let noHumanFrames = 0
      let totalProcessedFrames = 0

      // Process video frame by frame
      for (let frame = 0; frame < totalFrames; frame++) {
        const currentTime = frame / frameRate
        video.currentTime = currentTime

        await new Promise((resolve) => {
          video.onseeked = resolve
        })

        const pose = detectPose(video, currentTime * 1000)

        if (pose && pose.landmarks) {
          const elbowAngle = calculateElbowAngle(pose.landmarks)
          const plankAngle = calculatePlankAngle(pose.landmarks)
          const smoothedElbow = angleSmoothing.addValue(elbowAngle)

          if (smoothedElbow !== null && plankAngle !== null) {
            const result = stateMachine.processFrame(currentTime * 1000, smoothedElbow, plankAngle)

            const frameMetric: FrameMetrics = {
              t: currentTime,
              elbowAngle: smoothedElbow,
              plankAngle,
              isDown: result.isDown,
              repId: result.repId,
            }

            frameMetrics.push(frameMetric)

            // Track rep data
            if (result.repId !== null) {
              if (!repData.has(result.repId)) {
                repData.set(result.repId, {
                  frames: [],
                  startTime: currentTime,
                  endTime: currentTime,
                })
              }
              const rep = repData.get(result.repId)!
              rep.frames.push(frameMetric)
              rep.endTime = currentTime
            }
          }
        } else {
          noHumanFrames++
        }

        totalProcessedFrames++
        setProgress((frame / totalFrames) * 100)
      }

      const humanDetectionRate = (totalProcessedFrames - noHumanFrames) / totalProcessedFrames
      if (humanDetectionRate < 0.3) {
        const sarcasticMessages = [
          "I'm seeing more empty space than a philosophy textbook! 🤔",
          "Are you doing quantum push-ups? Because I can't detect them! ⚛️",
          "This video has fewer humans than a robot convention! 🤖",
          "I've seen more action in a still photograph! 📸",
        ]
        const randomMessage = sarcasticMessages[Math.floor(Math.random() * sarcasticMessages.length)]

        toast({
          title: "Where's the Human? 🕵️",
          description: randomMessage,
          variant: "destructive",
        })
        setIsProcessing(false)
        return
      }

      // Generate rep summaries
      const repSummaries: RepSummary[] = []
      repData.forEach((data, repId) => {
        if (data.frames.length > 0) {
          const elbowAngles = data.frames.map((f) => f.elbowAngle).filter((a): a is number => a !== null)
          const plankAngles = data.frames.map((f) => f.plankAngle).filter((a): a is number => a !== null)

          if (elbowAngles.length > 0 && plankAngles.length > 0) {
            const minElbowAngle = Math.min(...elbowAngles)
            const maxElbowAngle = Math.max(...elbowAngles)
            const plankPct = plankAngles.filter((a) => a > 160).length / plankAngles.length

            const rep: RepSummary = {
              id: repId,
              startTime: data.startTime,
              endTime: data.endTime,
              minElbowAngle,
              rom: maxElbowAngle - minElbowAngle,
              plankPct,
              duration: data.endTime - data.startTime,
              qualityLabel: "unknown",
              qualityScore: 0,
            }

            const scored = scoreRep(rep)
            rep.qualityLabel = scored.label
            rep.qualityScore = scored.score

            repSummaries.push(rep)
          }
        }
      })

      const totalReps = repSummaries.length
      const averageQuality =
        totalReps > 0 ? repSummaries.reduce((sum, rep) => sum + rep.qualityScore, 0) / totalReps : 0

      setResults({
        totalReps,
        qualityScore: averageQuality,
        frameMetrics,
        repSummaries,
      })

      if (totalReps === 0) {
        toast({
          title: "No Push-ups Detected! 🤷",
          description: "I couldn't find any push-ups in this video. Try again with proper form!",
          variant: "destructive",
        })
      } else if (averageQuality >= 80) {
        toast({
          title: "🏆 Excellent Form!",
          description: `Found ${totalReps} reps with ${averageQuality.toFixed(0)}% average quality. You're crushing it!`,
        })
      } else if (averageQuality >= 60) {
        toast({
          title: "✅ Good Work!",
          description: `Found ${totalReps} reps with ${averageQuality.toFixed(0)}% average quality. Room for improvement!`,
        })
      } else {
        toast({
          title: "⚠️ Needs Work",
          description: `Found ${totalReps} reps with ${averageQuality.toFixed(0)}% average quality. Focus on form!`,
        })
      }
    } catch (error) {
      console.error("Video processing error:", error)
      toast({
        title: "Processing Error",
        description: "Failed to process video. Please try again with a different file.",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
      setProgress(0)
    }
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      if (!file.type.startsWith("video/")) {
        toast({
          title: "Invalid File Type",
          description: "Please select a video file (MP4, MOV, AVI, etc.)",
          variant: "destructive",
        })
        return
      }

      if (file.size > 100 * 1024 * 1024) {
        // 100MB limit
        toast({
          title: "File Too Large",
          description: "Please select a video file smaller than 100MB",
          variant: "destructive",
        })
        return
      }

      processVideo(file)
    }
  }

  const downloadResults = (format: "csv" | "html") => {
    if (!results) return

    const sessionData: SessionData = {
      date: new Date().toISOString(),
      totalReps: results.totalReps,
      averageQuality: results.qualityScore,
      duration: results.frameMetrics.length > 0 ? results.frameMetrics[results.frameMetrics.length - 1].t : 0,
      reps: results.repSummaries,
      frames: results.frameMetrics,
    }

    if (format === "csv") {
      const csv = generateCSV(sessionData)
      downloadCSV(csv, `pushup-analysis-${Date.now()}.csv`)
      toast({
        title: "CSV Downloaded!",
        description: "Your workout data has been exported to CSV format.",
      })
    } else {
      const html = generateHTMLReport(sessionData)
      downloadHTML(html, `pushup-report-${Date.now()}.html`)
      toast({
        title: "Report Generated!",
        description: "Your detailed workout report has been created.",
      })
    }
  }

  return (
    <div className="space-y-6">
      {/* Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle>Upload Video</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleFileSelect}
              disabled={isProcessing}
            />

            <Button onClick={() => fileInputRef.current?.click()} disabled={isProcessing} className="w-full">
              <Upload className="w-4 h-4 mr-2" />
              {isProcessing ? "Processing..." : "Select Video File"}
            </Button>

            <div className="text-sm text-muted-foreground space-y-1">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Requirements:</span>
              </div>
              <ul className="ml-6 space-y-1">
                <li>• Video format: MP4, MOV, AVI, etc.</li>
                <li>• Maximum size: 100MB</li>
                <li>• Clear view of person doing push-ups</li>
                <li>• Good lighting recommended</li>
              </ul>
            </div>

            {isProcessing && (
              <div className="space-y-2">
                <Progress value={progress} />
                <p className="text-sm text-muted-foreground text-center">Processing video... {progress.toFixed(0)}%</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results Section */}
      {results && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Total Reps</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{results.totalReps}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quality Score</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{results.qualityScore.toFixed(0)}%</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button onClick={() => downloadResults("csv")} variant="outline" className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  Download CSV
                </Button>
                <Button onClick={() => downloadResults("html")} variant="outline" className="w-full">
                  <FileText className="w-4 h-4 mr-2" />
                  Download Report
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Timeline Chart */}
          {results.frameMetrics.length > 0 && (
            <Card>
              <CardContent className="p-6">
                <TimelineChart data={results.frameMetrics} />
              </CardContent>
            </Card>
          )}

          {/* Rep Details */}
          {results.repSummaries.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Rep Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2">Rep #</th>
                        <th className="text-left p-2">Duration</th>
                        <th className="text-left p-2">Min Angle</th>
                        <th className="text-left p-2">ROM</th>
                        <th className="text-left p-2">Plank %</th>
                        <th className="text-left p-2">Quality</th>
                        <th className="text-left p-2">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.repSummaries.map((rep) => (
                        <tr key={rep.id} className="border-b">
                          <td className="p-2">{rep.id}</td>
                          <td className="p-2">{rep.duration.toFixed(1)}s</td>
                          <td className="p-2">{rep.minElbowAngle.toFixed(0)}°</td>
                          <td className="p-2">{rep.rom.toFixed(0)}°</td>
                          <td className="p-2">{(rep.plankPct * 100).toFixed(0)}%</td>
                          <td className="p-2">
                            <span
                              className={`px-2 py-1 rounded text-xs ${
                                rep.qualityLabel === "perfect"
                                  ? "bg-green-100 text-green-800"
                                  : rep.qualityLabel === "shallow"
                                    ? "bg-yellow-100 text-yellow-800"
                                    : rep.qualityLabel === "hip_sag"
                                      ? "bg-red-100 text-red-800"
                                      : rep.qualityLabel === "bounce"
                                        ? "bg-orange-100 text-orange-800"
                                        : "bg-gray-100 text-gray-800"
                              }`}
                            >
                              {rep.qualityLabel.replace("_", " ")}
                            </span>
                          </td>
                          <td className="p-2">{rep.qualityScore}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Hidden video element for processing */}
      <video ref={videoRef} style={{ display: "none" }} />
    </div>
  )
}
