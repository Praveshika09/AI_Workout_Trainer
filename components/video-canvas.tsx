"use client"

import { useRef, useEffect, forwardRef, useImperativeHandle } from "react"
import type { PoseLandmark } from "@/lib/types"
import { drawSkeleton } from "@/lib/pose"

interface VideoCanvasProps {
  width: number
  height: number
  showSkeleton: boolean
  landmarks?: PoseLandmark[]
  elbowAngle?: number | null
  repCount?: number
  status?: string
  className?: string
}

export interface VideoCanvasRef {
  getVideoElement: () => HTMLVideoElement | null
  getCanvasElement: () => HTMLCanvasElement | null
}

export const VideoCanvas = forwardRef<VideoCanvasRef, VideoCanvasProps>(
  ({ width, height, showSkeleton, landmarks, elbowAngle, repCount, status, className }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const animationRef = useRef<number>()

    useImperativeHandle(ref, () => ({
      getVideoElement: () => videoRef.current,
      getCanvasElement: () => canvasRef.current,
    }))

    useEffect(() => {
      const canvas = canvasRef.current
      const video = videoRef.current

      if (!canvas || !video) return

      const ctx = canvas.getContext("2d")
      if (!ctx) return

      const draw = () => {
        const rect = canvas.getBoundingClientRect()
        const scaleX = canvas.width / rect.width
        const scaleY = canvas.height / rect.height

        ctx.clearRect(0, 0, canvas.width, canvas.height)

        if (landmarks && landmarks.length > 0) {
          drawSkeleton(ctx, landmarks, canvas.width, canvas.height, showSkeleton)

          if (elbowAngle !== null && elbowAngle !== undefined) {
            const fontSize = Math.max(14, Math.min(18, canvas.width / 35))
            ctx.font = `bold ${fontSize}px Arial`
            ctx.lineWidth = 2

            const text = `Elbow: ${elbowAngle.toFixed(0)}°`
            const textMetrics = ctx.measureText(text)
            const textWidth = textMetrics.width
            const textHeight = fontSize

            // Draw background for better readability
            ctx.fillStyle = "rgba(0, 0, 0, 0.8)"
            ctx.fillRect(10, 10, textWidth + 20, textHeight + 15)

            // Draw text
            ctx.fillStyle = "#00ff00"
            ctx.fillText(text, 20, 10 + textHeight)
          }

          const indicatorWidth = Math.min(120, canvas.width * 0.2)
          const indicatorHeight = 25
          ctx.fillStyle = "rgba(0, 255, 0, 0.9)"
          ctx.fillRect(canvas.width - indicatorWidth - 10, 10, indicatorWidth, indicatorHeight)
          ctx.fillStyle = "#000000"
          const indicatorFontSize = Math.max(10, Math.min(14, canvas.width / 45))
          ctx.font = `bold ${indicatorFontSize}px Arial`
          ctx.textAlign = "center"
          ctx.fillText("POSE DETECTED", canvas.width - indicatorWidth / 2 - 10, 27)
          ctx.textAlign = "left"
        } else {
          const indicatorWidth = Math.min(140, canvas.width * 0.25)
          const indicatorHeight = 25
          ctx.fillStyle = "rgba(255, 0, 0, 0.9)"
          ctx.fillRect(canvas.width - indicatorWidth - 10, 10, indicatorWidth, indicatorHeight)
          ctx.fillStyle = "#ffffff"
          const indicatorFontSize = Math.max(10, Math.min(14, canvas.width / 45))
          ctx.font = `bold ${indicatorFontSize}px Arial`
          ctx.textAlign = "center"
          ctx.fillText("NO POSE DETECTED", canvas.width - indicatorWidth / 2 - 10, 27)
          ctx.textAlign = "left"
        }

        if (repCount !== undefined) {
          const repFontSize = Math.max(18, Math.min(24, canvas.width / 25))
          ctx.font = `bold ${repFontSize}px Arial`
          const repText = `Reps: ${repCount}`
          const repTextWidth = ctx.measureText(repText).width

          ctx.fillStyle = "rgba(0, 0, 0, 0.8)"
          ctx.fillRect(10, canvas.height - 80, repTextWidth + 20, 35)
          ctx.fillStyle = "#ffffff"
          ctx.fillText(repText, 20, canvas.height - 55)
        }

        if (status) {
          const statusFontSize = Math.max(14, Math.min(18, canvas.width / 35))
          ctx.font = `${statusFontSize}px Arial`

          // Simple word wrapping for long status messages on small screens
          const maxWidth = canvas.width - 40
          const words = status.split(" ")
          let line = ""
          const lines = []

          for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + " "
            const metrics = ctx.measureText(testLine)
            const testWidth = metrics.width

            if (testWidth > maxWidth && n > 0) {
              lines.push(line)
              line = words[n] + " "
            } else {
              line = testLine
            }
          }
          lines.push(line)

          const totalHeight = lines.length * (statusFontSize + 5) + 10
          const maxLineWidth = Math.max(...lines.map((line) => ctx.measureText(line).width))

          ctx.fillStyle = "rgba(0, 0, 0, 0.8)"
          ctx.fillRect(
            10,
            canvas.height - 40 - (lines.length - 1) * (statusFontSize + 5),
            maxLineWidth + 20,
            totalHeight,
          )

          ctx.fillStyle = "#ffffff"
          lines.forEach((line, index) => {
            ctx.fillText(line.trim(), 20, canvas.height - 20 - (lines.length - 1 - index) * (statusFontSize + 5))
          })
        }

        animationRef.current = requestAnimationFrame(draw)
      }

      draw()

      return () => {
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current)
        }
      }
    }, [width, height, showSkeleton, landmarks, elbowAngle, repCount, status])

    return (
      <div className={`relative ${className}`}>
        <video
          ref={videoRef}
          width={width}
          height={height}
          className="absolute inset-0 w-full h-full object-cover rounded-lg"
          autoPlay
          muted
          playsInline
        />
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          className="absolute inset-0 w-full h-full pointer-events-none rounded-lg"
        />
      </div>
    )
  },
)

VideoCanvas.displayName = "VideoCanvas"
