import type { PoseLandmark, RepSummary } from "./types"
import { POSE_LANDMARKS } from "./pose"

export function calculateAngle(point1: PoseLandmark, point2: PoseLandmark, point3: PoseLandmark): number {
  const vector1 = {
    x: point1.x - point2.x,
    y: point1.y - point2.y,
  }

  const vector2 = {
    x: point3.x - point2.x,
    y: point3.y - point2.y,
  }

  const dot = vector1.x * vector2.x + vector1.y * vector2.y
  const mag1 = Math.sqrt(vector1.x * vector1.x + vector1.y * vector1.y)
  const mag2 = Math.sqrt(vector2.x * vector2.x + vector2.y * vector2.y)

  if (mag1 === 0 || mag2 === 0) return 0

  const cosAngle = dot / (mag1 * mag2)
  const angle = Math.acos(Math.max(-1, Math.min(1, cosAngle)))

  return (angle * 180) / Math.PI
}

export function getBestArm(landmarks: PoseLandmark[]): "left" | "right" {
  const leftVisibility =
    landmarks[POSE_LANDMARKS.LEFT_SHOULDER]?.visibility +
    landmarks[POSE_LANDMARKS.LEFT_ELBOW]?.visibility +
    landmarks[POSE_LANDMARKS.LEFT_WRIST]?.visibility

  const rightVisibility =
    landmarks[POSE_LANDMARKS.RIGHT_SHOULDER]?.visibility +
    landmarks[POSE_LANDMARKS.RIGHT_ELBOW]?.visibility +
    landmarks[POSE_LANDMARKS.RIGHT_WRIST]?.visibility

  return leftVisibility > rightVisibility ? "left" : "right"
}

export function calculateElbowAngle(landmarks: PoseLandmark[]): number | null {
  const arm = getBestArm(landmarks)

  const shoulderIdx = arm === "left" ? POSE_LANDMARKS.LEFT_SHOULDER : POSE_LANDMARKS.RIGHT_SHOULDER
  const elbowIdx = arm === "left" ? POSE_LANDMARKS.LEFT_ELBOW : POSE_LANDMARKS.RIGHT_ELBOW
  const wristIdx = arm === "left" ? POSE_LANDMARKS.LEFT_WRIST : POSE_LANDMARKS.RIGHT_WRIST

  const shoulder = landmarks[shoulderIdx]
  const elbow = landmarks[elbowIdx]
  const wrist = landmarks[wristIdx]

  if (!shoulder || !elbow || !wrist || shoulder.visibility < 0.5 || elbow.visibility < 0.5 || wrist.visibility < 0.5) {
    return null
  }

  return calculateAngle(shoulder, elbow, wrist)
}

export function calculatePlankAngle(landmarks: PoseLandmark[]): number | null {
  const arm = getBestArm(landmarks)

  const shoulderIdx = arm === "left" ? POSE_LANDMARKS.LEFT_SHOULDER : POSE_LANDMARKS.RIGHT_SHOULDER
  const hipIdx = arm === "left" ? POSE_LANDMARKS.LEFT_HIP : POSE_LANDMARKS.RIGHT_HIP
  const ankleIdx = arm === "left" ? POSE_LANDMARKS.LEFT_ANKLE : POSE_LANDMARKS.RIGHT_ANKLE

  const shoulder = landmarks[shoulderIdx]
  const hip = landmarks[hipIdx]
  const ankle = landmarks[ankleIdx]

  if (!shoulder || !hip || !ankle || shoulder.visibility < 0.5 || hip.visibility < 0.5 || ankle.visibility < 0.5) {
    return null
  }

  return calculateAngle(shoulder, hip, ankle)
}

export class AngleSmoothing {
  private buffer: number[] = []
  private maxSize = 5

  addValue(value: number | null): number | null {
    if (value === null) return null

    this.buffer.push(value)
    if (this.buffer.length > this.maxSize) {
      this.buffer.shift()
    }

    // Return median of buffer
    const sorted = [...this.buffer].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
  }

  reset() {
    this.buffer = []
  }
}

export class PushUpStateMachine {
  private isDown = false
  private downStartTime = 0
  private upStartTime = 0
  private lastRepTime = 0
  private repCount = 0
  private currentRepId = 0

  private readonly MIN_DOWN_ANGLE = 90
  private readonly MIN_UP_ANGLE = 160
  private readonly MIN_HOLD_TIME = 0.25 // seconds
  private readonly MIN_REP_INTERVAL = 0.9 // seconds
  private readonly MIN_PLANK_ANGLE = 150

  processFrame(
    timestamp: number,
    elbowAngle: number | null,
    plankAngle: number | null,
  ): { repCount: number; isDown: boolean; repId: number | null } {
    const currentTime = timestamp / 1000 // convert to seconds

    if (elbowAngle === null || plankAngle === null) {
      return { repCount: this.repCount, isDown: this.isDown, repId: null }
    }

    // Check plank position
    const plankOk = plankAngle > this.MIN_PLANK_ANGLE

    if (!this.isDown && elbowAngle < this.MIN_DOWN_ANGLE) {
      // Entering down position
      this.isDown = true
      this.downStartTime = currentTime
    } else if (this.isDown && elbowAngle > this.MIN_UP_ANGLE) {
      // Potentially completing a rep
      const downHoldTime = currentTime - this.downStartTime
      const timeSinceLastRep = currentTime - this.lastRepTime

      if (downHoldTime >= this.MIN_HOLD_TIME && timeSinceLastRep >= this.MIN_REP_INTERVAL && plankOk) {
        // Valid rep completed
        this.repCount++
        this.currentRepId++
        this.lastRepTime = currentTime
        this.isDown = false
        this.upStartTime = currentTime
      }
    }

    return {
      repCount: this.repCount,
      isDown: this.isDown,
      repId: this.isDown ? this.currentRepId : null,
    }
  }

  reset() {
    this.isDown = false
    this.downStartTime = 0
    this.upStartTime = 0
    this.lastRepTime = 0
    this.repCount = 0
    this.currentRepId = 0
  }

  getRepCount() {
    return this.repCount
  }
}

export function scoreRep(rep: RepSummary): { label: RepSummary["qualityLabel"]; score: number } {
  const depthOk = rep.minElbowAngle < 85
  const plankOk = rep.plankPct > 0.6
  const tempoOk = rep.duration >= 1.0 && rep.duration <= 3.0

  // Estimate hip sag (simplified)
  const hipSag = rep.plankPct < 0.4

  if (depthOk && plankOk && tempoOk && !hipSag) {
    return { label: "perfect", score: Math.floor(80 + Math.random() * 15) }
  } else if (!depthOk) {
    return { label: "shallow", score: Math.floor(60 + Math.random() * 20) }
  } else if (hipSag) {
    return { label: "hip_sag", score: Math.floor(60 + Math.random() * 20) }
  } else if (!tempoOk) {
    return { label: "bounce", score: Math.floor(60 + Math.random() * 20) }
  }

  return { label: "unknown", score: 50 }
}
