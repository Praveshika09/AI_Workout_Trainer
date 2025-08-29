export type FrameMetrics = {
  t: number // seconds
  elbowAngle: number | null // smoothed angle
  plankAngle: number | null // shoulder-hip-ankle
  isDown: boolean
  repId: number | null // which rep this frame belongs to
}

export type RepSummary = {
  id: number
  startTime: number
  endTime: number
  minElbowAngle: number
  rom: number // max - min elbow angle
  plankPct: number // fraction of frames with plankAngle>160
  duration: number // seconds
  qualityLabel: "perfect" | "shallow" | "hip_sag" | "bounce" | "unknown"
  qualityScore: number // 0-100
}

export type PoseLandmark = {
  x: number
  y: number
  z: number
  visibility: number
}

export type PoseResults = {
  landmarks: PoseLandmark[]
}

export type SessionData = {
  date: string
  totalReps: number
  averageQuality: number
  duration: number
  reps: RepSummary[]
  frames: FrameMetrics[]
}
