"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { VideoCanvas, type VideoCanvasRef } from "./video-canvas"
import { GamificationPanel } from "./gamification-panel"
import { initializePose, detectPose } from "@/lib/pose"
import { calculateElbowAngle, calculatePlankAngle, AngleSmoothing, PushUpStateMachine } from "@/lib/angles"
import { GamificationSystem, type UserStats } from "@/lib/gamification"
import { AICoach } from "@/lib/ai-coach"
import { generateMotivationalComment } from "@/app/actions"
import type { PoseLandmark, FrameMetrics } from "@/lib/types"
import { useToast } from "@/hooks/use-toast"
import { Play, Square, RotateCcw, Volume2, VolumeX, FileText, Video, Download } from "lucide-react"

export function LiveMode() {
  const [isActive, setIsActive] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null)
  const [isReplaying, setIsReplaying] = useState(false)
  const [showSkeleton, setShowSkeleton] = useState(true)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [target, setTarget] = useState(5)
  const [duration, setDuration] = useState(30)
  const [repCount, setRepCount] = useState(0)
  const [timeLeft, setTimeLeft] = useState(30)
  const [status, setStatus] = useState("Ready to start")
  const [landmarks, setLandmarks] = useState<PoseLandmark[]>([])
  const [currentAngle, setCurrentAngle] = useState<number | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [logs, setLogs] = useState<Array<{ timestamp: string; level: string; message: string }>>([])
  const [userStats, setUserStats] = useState<UserStats | null>(null)

  const videoCanvasRef = useRef<VideoCanvasRef>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunksRef = useRef<Blob[]>([])
  const animationRef = useRef<number | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const poseInitialized = useRef(false)
  const speechSynthesis = useRef<SpeechSynthesis | null>(null)
  const startTime = useRef<number>(0)
  const lastVoiceFeedback = useRef<number>(0)
  const angleSmoothing = useRef(new AngleSmoothing())
  const stateMachine = useRef(new PushUpStateMachine())
  const frameMetrics = useRef<FrameMetrics[]>([])

  const { toast } = useToast()

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      speechSynthesis.current = window.speechSynthesis
    }
  }, [])

  useEffect(() => {
    const originalConsole = {
      log: console.log,
      error: console.error,
      warn: console.warn,
    }

    const addLog = (level: string, ...args: any[]) => {
      const timestamp = new Date().toLocaleTimeString()
      const message = args.map((arg) => (typeof arg === "object" ? JSON.stringify(arg) : String(arg))).join(" ")

      setLogs((prev) => [...prev.slice(-49), { timestamp, level, message }])
    }

    console.log = (...args) => {
      originalConsole.log(...args)
      addLog("info", ...args)
    }

    console.error = (...args) => {
      originalConsole.error(...args)
      addLog("error", ...args)
    }

    console.warn = (...args) => {
      originalConsole.warn(...args)
      addLog("warn", ...args)
    }

    return () => {
      console.log = originalConsole.log
      console.error = originalConsole.error
      console.warn = originalConsole.warn
    }
  }, [])

  const speakFeedback = useCallback(
    (message: string) => {
      if (!voiceEnabled || !speechSynthesis.current) return

      const now = Date.now()
      if (now - lastVoiceFeedback.current < 2000) return // Throttle to every 2 seconds

      lastVoiceFeedback.current = now
      speechSynthesis.current.cancel() // Cancel any ongoing speech

      const utterance = new SpeechSynthesisUtterance(message)
      utterance.rate = 1.2
      utterance.pitch = 1.0
      utterance.volume = 0.8
      speechSynthesis.current.speak(utterance)
    },
    [voiceEnabled],
  )

  const initCamera = useCallback(async () => {
    try {
      const constraints = {
        video: {
          facingMode: "user",
          width: { ideal: 1280, max: 1920, min: 320 },
          height: { ideal: 720, max: 1080, min: 240 },
          frameRate: { ideal: 30, max: 60, min: 15 },
        },
      }

      console.log("Requesting camera access...")
      const stream = await navigator.mediaDevices.getUserMedia(constraints)

      const videoElement = videoCanvasRef.current?.getVideoElement()
      if (videoElement) {
        videoElement.srcObject = stream
        streamRef.current = stream

        await new Promise((resolve) => {
          videoElement.onloadedmetadata = () => {
            console.log("Video metadata loaded:", {
              width: videoElement.videoWidth,
              height: videoElement.videoHeight,
            })
            resolve(true)
          }
        })

        try {
          await videoElement.play()
          console.log("Video started playing successfully")
        } catch (playError) {
          console.error("Video play failed:", playError)
          // Try to play again after a short delay
          setTimeout(() => {
            videoElement.play().catch((e) => {/* [Delayed video play failed */})
          }, 100)
        }
      }

      return true
    } catch (error) {
  // console.error("Camera access failed:", error)
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please check permissions and try again.",
        variant: "destructive",
      })
      return false
    }
  }, [toast])

  const processFrame = useCallback(() => {
    const videoElement = videoCanvasRef.current?.getVideoElement()
    if (!videoElement || !poseInitialized.current) return

    const currentTime = Date.now()
    const pose = detectPose(videoElement, currentTime)

    if (pose && pose.landmarks) {
      setLandmarks(pose.landmarks)

      const elbowAngle = calculateElbowAngle(pose.landmarks)
      const plankAngle = calculatePlankAngle(pose.landmarks)

      const smoothedElbow = angleSmoothing.current.addValue(elbowAngle)
      setCurrentAngle(smoothedElbow)

      if (isActive && smoothedElbow !== null && plankAngle !== null) {
        const result = stateMachine.current.processFrame(currentTime, smoothedElbow, plankAngle)

        if (result.repCount > repCount) {
          setRepCount(result.repCount)
          speakFeedback(`${result.repCount}`)

          if (result.repCount >= target && isActive) {
            speakFeedback("Target reached! Great job!")
            stopSession()
            return
          }
        }

        let newStatus = ""
        if (plankAngle < 150) {
          newStatus = "Straighten your back!"
          speakFeedback("Straighten your back")
        } else if (result.isDown && smoothedElbow > 90) {
          newStatus = "Go lower!"
          speakFeedback("Lower")
        } else if (result.isDown) {
          newStatus = "Good depth! Push up!"
        } else if (smoothedElbow < 160) {
          newStatus = "Great rep!"
          speakFeedback("Good rep")
        } else {
          newStatus = "Perfect form!"
        }

        setStatus(newStatus)

        // Store frame metrics
        const elapsedTime = (currentTime - startTime.current) / 1000
        frameMetrics.current.push({
          t: elapsedTime,
          elbowAngle: smoothedElbow,
          plankAngle,
          isDown: result.isDown,
          repId: result.repId,
        })
      }
    } else {
      setLandmarks([])
      setCurrentAngle(null)

      if (isActive) {
        const sarcasticMessages = [
          "You can't ghost your workout!",
          "I see you trying to hide from me!",
          "Come back! The camera won't bite!",
          "Are you doing invisible push-ups?",
          "Step into frame, champion!",
        ]
        const randomMessage = sarcasticMessages[Math.floor(Math.random() * sarcasticMessages.length)]
        setStatus(randomMessage)
      }
    }

    if (isActive) {
      animationRef.current = requestAnimationFrame(processFrame)
    }
  }, [isActive, repCount, target, speakFeedback])

  const startRecording = useCallback(() => {
    if (!streamRef.current) return

    try {
      const mediaRecorder = new MediaRecorder(streamRef.current, {
        mimeType: "video/webm;codecs=vp9",
      })

      recordedChunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: "video/webm" })
        const url = URL.createObjectURL(blob)
        setRecordedVideoUrl(url)
        console.log("Recording saved successfully")
      }

      mediaRecorder.start()
      mediaRecorderRef.current = mediaRecorder
      setIsRecording(true)
      console.log("Recording started")
    } catch (error) {
      console.error("Failed to start recording:", error)
      toast({
        title: "Recording Error",
        description: "Could not start recording. Please try again.",
        variant: "destructive",
      })
    }
  }, [toast])

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      mediaRecorderRef.current = null
      setIsRecording(false)
      console.log("Recording stopped")
    }
  }, [isRecording])

  const downloadRecording = useCallback(() => {
    if (recordedVideoUrl) {
      const a = document.createElement("a")
      a.href = recordedVideoUrl
      a.download = `pushup-session-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.webm`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    }
  }, [recordedVideoUrl])

  const replayRecording = useCallback(() => {
    if (recordedVideoUrl) {
      setIsReplaying(true)
      const videoElement = videoCanvasRef.current?.getVideoElement()
      if (videoElement) {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop())
        }

        videoElement.srcObject = null
        videoElement.src = recordedVideoUrl

        videoElement.onloadedmetadata = () => {
          console.log("Replay video metadata loaded:", {
            width: videoElement.videoWidth,
            height: videoElement.videoHeight,
          })
        }

        videoElement.onended = async () => {
          console.log("Replay ended, switching back to live camera")
          setIsReplaying(false)
          const cameraReady = await initCamera()
          if (cameraReady) {
            console.log("Camera restarted after replay")
          }
        }

        videoElement.onerror = (error) => {
          console.error("Replay video error:", error)
          setIsReplaying(false)
          toast({
            title: "Replay Error",
            description: "Could not play recorded video. Please try again.",
            variant: "destructive",
          })
        }

        videoElement.play().catch((error) => {
          console.error("Failed to play replay video:", error)
          setIsReplaying(false)
        })
      }
    }
  }, [recordedVideoUrl, initCamera, toast])

  const startSession = async () => {
    console.log("Starting session...")

    if (!poseInitialized.current) {
      setStatus("Initializing AI...")
      const initialized = await initializePose()
      if (!initialized) {
        toast({
          title: "Initialization Error",
          description: "Could not initialize pose detection. Please refresh and try again.",
          variant: "destructive",
        })
        setStatus("Initialization failed")
        return
      }
      poseInitialized.current = true
    }

    setStatus("Setting up camera...")
    const cameraReady = await initCamera()
    if (!cameraReady) return

    setIsActive(true)
    setTimeLeft(duration)
    setRepCount(0)
    setStatus("Get ready...")

    speakFeedback("Get ready! Starting in 3, 2, 1, go!")

    startRecording()

    startTime.current = Date.now()
    frameMetrics.current = []
    stateMachine.current.reset()
    angleSmoothing.current.reset()

    // Start timer
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          stopSession()
          return 0
        }
        if (prev <= 10) {
          speakFeedback(`${prev - 1}`)
        }
        return prev - 1
      })
    }, 1000)

    // Start pose processing
    processFrame()
  }

  const stopSession = async () => {
    if (!isActive) return

    setIsActive(false)
    setStatus("Session complete!")

    stopRecording()

    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
    }

    if (timerRef.current) {
      clearInterval(timerRef.current)
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }

    const formAccuracy =
      frameMetrics.current.length > 0
        ? frameMetrics.current.filter((f) => f.plankAngle > 150).length / frameMetrics.current.length
        : 0

    const updatedStats = GamificationSystem.updateAfterSession(repCount, formAccuracy)
    setUserStats(updatedStats)

    let motivationalMessage = GamificationSystem.getMotivationalMessage(updatedStats, repCount)

    try {
      const aiComment = await generateMotivationalComment(repCount, formAccuracy, updatedStats.currentStreak)
      motivationalMessage = aiComment
    } catch (error) {
      console.log("Using fallback motivational message")
      motivationalMessage = AICoach.getMotivationalFallback(repCount, formAccuracy, updatedStats.currentStreak)
    }

    if (repCount >= target) {
      speakFeedback(`Excellent! You crushed your target with ${repCount} reps!`)
      toast({
        title: "🎉 Target Crushed!",
        description: motivationalMessage,
      })
    } else {
      speakFeedback(`Session complete. ${repCount} reps finished.`)
      toast({
        title: "Session Complete",
        description: motivationalMessage,
      })
    }
  }

  const resetSession = () => {
    setRepCount(0)
    setTimeLeft(duration)
    setStatus("Ready to start")
    setCurrentAngle(null)
    setLandmarks([])
    if (recordedVideoUrl) {
      URL.revokeObjectURL(recordedVideoUrl)
      setRecordedVideoUrl(null)
    }
    setIsReplaying(false)

    stateMachine.current.reset()
    angleSmoothing.current.reset()
    frameMetrics.current = []
  }

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
      if (recordedVideoUrl) {
        URL.revokeObjectURL(recordedVideoUrl)
      }
    }
  }, [])

  useEffect(() => {
    setUserStats(GamificationSystem.getStats())
  }, [])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 lg:gap-6 p-4 lg:p-6">
      {/* Video Feed */}
      <div className="lg:col-span-3">
        <Card>
          <CardContent className="p-3 lg:p-6 relative">
            <VideoCanvas
              ref={videoCanvasRef}
              width={640}
              height={480}
              showSkeleton={showSkeleton}
              landmarks={landmarks}
              elbowAngle={currentAngle}
              repCount={repCount}
              status={status}
              className="w-full aspect-video bg-black rounded-lg overflow-hidden"
            />
            <div className="absolute top-4 left-4 flex gap-2">
              {!isRecording ? (
                <Button
                  onClick={startRecording}
                  size="sm"
                  variant="secondary"
                  disabled={!streamRef.current || isReplaying}
                  className="bg-red-500 hover:bg-red-600 text-white"
                >
                  <div className="w-2 h-2 bg-white rounded-full mr-2"></div>
                  Record
                </Button>
              ) : (
                <Button
                  onClick={stopRecording}
                  size="sm"
                  variant="secondary"
                  className="bg-gray-800 hover:bg-gray-900 text-white"
                >
                  <Square className="w-3 h-3 mr-2" />
                  Stop
                </Button>
              )}
            </div>
            {isRecording && (
              <div className="absolute top-4 right-4 bg-red-500 text-white px-2 py-1 rounded-full text-xs font-semibold flex items-center">
                <div className="w-2 h-2 bg-white rounded-full mr-1 animate-pulse"></div>
                REC
              </div>
            )}
            {isReplaying && (
              <div className="absolute top-4 right-4 bg-blue-500 text-white px-2 py-1 rounded-full text-xs font-semibold">
                REPLAY
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <div className="lg:col-span-2 space-y-4 lg:space-y-6">
        {userStats && <GamificationPanel stats={userStats} />}

        {/* HUD */}
        <Card>
          <CardHeader className="pb-3 lg:pb-6">
            <CardTitle className="text-lg lg:text-xl">Progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 lg:space-y-4">
            <div className="text-center">
              <div className="text-3xl lg:text-4xl font-bold">{repCount}</div>
              <div className="text-sm lg:text-base text-muted-foreground">/ {target} reps</div>
            </div>

            <div className="text-center">
              <div className="text-xl lg:text-2xl font-semibold">
                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, "0")}
              </div>
              <div className="text-sm lg:text-base text-muted-foreground">Time remaining</div>
            </div>

            <div className="text-center">
              <div className="text-xs lg:text-sm text-muted-foreground px-2">{status}</div>
            </div>
          </CardContent>
        </Card>

        {/* Settings */}
        <Card>
          <CardHeader className="pb-3 lg:pb-6">
            <CardTitle className="text-lg lg:text-xl">Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 lg:space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="skeleton" className="text-sm lg:text-base">
                Show Skeleton
              </Label>
              <Switch id="skeleton" checked={showSkeleton} onCheckedChange={setShowSkeleton} />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="voice" className="text-sm lg:text-base">
                Voice Coaching
              </Label>
              <Switch id="voice" checked={voiceEnabled} onCheckedChange={setVoiceEnabled} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="target" className="text-sm lg:text-base">
                Target Reps
              </Label>
              <Input
                id="target"
                type="number"
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
                disabled={isActive}
                min={1}
                max={100}
                className="text-sm lg:text-base"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="duration" className="text-sm lg:text-base">
                Duration (seconds)
              </Label>
              <Input
                id="duration"
                type="number"
                value={duration}
                onChange={(e) => {
                  const newDuration = Number(e.target.value)
                  setDuration(newDuration)
                  if (!isActive) setTimeLeft(newDuration)
                }}
                disabled={isActive}
                min={10}
                max={300}
                className="text-sm lg:text-base"
              />
            </div>
          </CardContent>
        </Card>

        {/* Controls */}
        <Card>
          <CardContent className="p-4 lg:p-6">
            <div className="flex gap-2">
              {!isActive ? (
                <Button onClick={startSession} className="flex-1 text-sm lg:text-base" disabled={isReplaying}>
                  <Play className="w-4 h-4 mr-2" />
                  Start
                </Button>
              ) : (
                <Button onClick={stopSession} variant="destructive" className="flex-1 text-sm lg:text-base">
                  <Square className="w-4 h-4 mr-2" />
                  Stop
                </Button>
              )}

              <Button
                onClick={resetSession}
                variant="outline"
                disabled={isActive || isReplaying}
                className="text-sm lg:text-base bg-transparent"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset
              </Button>

              <Button
                onClick={() => setShowLogs(true)}
                variant="outline"
                className="text-sm lg:text-base bg-transparent"
              >
                <FileText className="w-4 h-4 mr-2" />
                Log
              </Button>
            </div>

            {recordedVideoUrl && (
              <div className="flex gap-2 mt-3">
                <Button
                  onClick={replayRecording}
                  variant="outline"
                  disabled={isActive || isReplaying}
                  className="flex-1 text-sm lg:text-base bg-transparent"
                >
                  <Video className="w-4 h-4 mr-2" />
                  Replay
                </Button>
                <Button
                  onClick={downloadRecording}
                  variant="outline"
                  disabled={isActive}
                  className="text-sm lg:text-base bg-transparent"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
              </div>
            )}

            <div className="flex items-center justify-center mt-4 text-xs lg:text-sm text-muted-foreground">
              {voiceEnabled ? (
                <>
                  <Volume2 className="w-3 h-3 lg:w-4 lg:h-4 mr-1" />
                  Voice coaching enabled
                </>
              ) : (
                <>
                  <VolumeX className="w-3 h-3 lg:w-4 lg:h-4 mr-1" />
                  Voice coaching disabled
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Log Modal */}
        {showLogs && (
          <Card className="fixed inset-4 z-50 bg-background border shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Debug Logs</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowLogs(false)}>
                ✕
              </Button>
            </CardHeader>
            <CardContent className="max-h-96 overflow-y-auto">
              <div className="space-y-1 font-mono text-xs">
                {logs.map((log, i) => (
                  <div
                    key={i}
                    className={`p-2 rounded ${
                      log.level === "error"
                        ? "bg-red-100 text-red-800"
                        : log.level === "warn"
                          ? "bg-yellow-100 text-yellow-800"
                          : "bg-gray-100 text-gray-800"
                    }`}
                  >
                    <span className="text-gray-500">[{log.timestamp}]</span> {log.message}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
