"use client"

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import type { FrameMetrics } from "@/lib/types"

interface TimelineChartProps {
  data: FrameMetrics[]
  className?: string
}

export function TimelineChart({ data, className }: TimelineChartProps) {
  const chartData = data
    .filter((frame) => frame.elbowAngle !== null)
    .map((frame) => ({
      time: frame.t,
      angle: frame.elbowAngle,
      isDown: frame.isDown,
    }))

  return (
    <div className={className}>
      <h3 className="text-lg font-semibold mb-4">Elbow Angle Over Time</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="time" label={{ value: "Time (s)", position: "insideBottom", offset: -5 }} />
          <YAxis label={{ value: "Angle (°)", angle: -90, position: "insideLeft" }} />
          <Tooltip
            formatter={(value: number) => [`${value.toFixed(1)}°`, "Elbow Angle"]}
            labelFormatter={(value: number) => `Time: ${value.toFixed(1)}s`}
          />
          <Line type="monotone" dataKey="angle" stroke="#2563eb" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

interface TrendsChartProps {
  sessions: Array<{
    date: string
    totalReps: number
    averageQuality: number
  }>
  className?: string
}

export function TrendsChart({ sessions, className }: TrendsChartProps) {
  const chartData = sessions.map((session, index) => ({
    session: index + 1,
    reps: session.totalReps,
    quality: session.averageQuality,
    date: new Date(session.date).toLocaleDateString(),
  }))

  return (
    <div className={className}>
      <h3 className="text-lg font-semibold mb-4">Progress Over Time</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="session" label={{ value: "Session", position: "insideBottom", offset: -5 }} />
          <YAxis yAxisId="reps" label={{ value: "Reps", angle: -90, position: "insideLeft" }} />
          <YAxis
            yAxisId="quality"
            orientation="right"
            label={{ value: "Quality (%)", angle: 90, position: "insideRight" }}
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              name === "reps" ? value : `${value.toFixed(0)}%`,
              name === "reps" ? "Reps" : "Quality",
            ]}
            labelFormatter={(value: number) => `Session ${value}`}
          />
          <Line yAxisId="reps" type="monotone" dataKey="reps" stroke="#2563eb" strokeWidth={2} />
          <Line yAxisId="quality" type="monotone" dataKey="quality" stroke="#dc2626" strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
