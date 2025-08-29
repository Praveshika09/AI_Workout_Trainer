import type { PoseResults, PoseLandmark } from "./types"

export const POSE_LANDMARKS = {
  LEFT_SHOULDER: 5,
  RIGHT_SHOULDER: 6,
  LEFT_ELBOW: 7,
  RIGHT_ELBOW: 8,
  LEFT_WRIST: 9,
  RIGHT_WRIST: 10,
  LEFT_HIP: 11,
  RIGHT_HIP: 12,
  LEFT_ANKLE: 15,
  RIGHT_ANKLE: 16,
}

let poseDetector: any = null
let isInitializing = false

export async function initializePose() {
  if (poseDetector) return true
  if (isInitializing) return false

  isInitializing = true

  try {
    console.log("Starting TensorFlow.js MoveNet initialization...")

    await loadTensorFlowJS()

    console.log("TensorFlow.js MoveNet initialized successfully!")
    isInitializing = false
    return true
  } catch (error) {
    console.error("Failed to initialize pose detection:", error)
    isInitializing = false
    return false
  }
}

async function loadTensorFlowJS(): Promise<void> {
  try {
    const script1 = document.createElement("script")
    script1.src = "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@latest/dist/tf.min.js"
    document.head.appendChild(script1)

    // Wait for TensorFlow.js to load completely
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("TensorFlow.js loading timeout")), 15000)

      script1.onload = () => {
        clearTimeout(timeout)
        resolve(void 0)
      }
      script1.onerror = () => {
        clearTimeout(timeout)
        reject(new Error("Failed to load TensorFlow.js"))
      }
    })

    // Wait for tf global to be available and ready
    let attempts = 0
    while (!(window as any).tf) {
      if (attempts++ > 50) throw new Error("TensorFlow.js not available after waiting")
      await new Promise((resolve) => setTimeout(resolve, 100))
    }

    // Ensure TensorFlow.js is fully ready
    await (window as any).tf.ready()
    console.log("TensorFlow.js core loaded and ready")

    const script2 = document.createElement("script")
    script2.src = "https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@latest/dist/pose-detection.min.js"
    document.head.appendChild(script2)

    // Wait for pose-detection to load
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Pose detection loading timeout")), 15000)

      script2.onload = () => {
        clearTimeout(timeout)
        resolve(void 0)
      }
      script2.onerror = () => {
        clearTimeout(timeout)
        reject(new Error("Failed to load pose detection"))
      }
    })

    // Wait for poseDetection global to be available
    attempts = 0
    while (!(window as any).poseDetection) {
      if (attempts++ > 50) throw new Error("Pose detection not available after waiting")
      await new Promise((resolve) => setTimeout(resolve, 100))
    }

    console.log("TensorFlow.js loaded, creating MoveNet detector...")

    const tf = (window as any).tf
    const poseDetection = (window as any).poseDetection

    if (!tf || !tf.ready || !poseDetection || !poseDetection.createDetector) {
      throw new Error("TensorFlow.js or pose detection not properly loaded")
    }

    // Create MoveNet detector
    const detectorConfig = {
      modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
    }

    poseDetector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, detectorConfig)

    console.log("MoveNet detector created successfully")
  } catch (error) {
    console.error("Failed to load TensorFlow.js:", error)
    throw error
  }
}

export async function detectPose(videoElement: HTMLVideoElement, timestamp: number): Promise<PoseResults | null> {
  if (!poseDetector) return null

  try {
    const poses = await poseDetector.estimatePoses(videoElement)

    if (poses && poses.length > 0) {
      const pose = poses[0]
      return {
        landmarks: pose.keypoints.map((keypoint: any) => ({
          x: keypoint.x / videoElement.videoWidth,
          y: keypoint.y / videoElement.videoHeight,
          z: 0, // MoveNet doesn't provide z-coordinate
          visibility: keypoint.score || 1,
        })),
      }
    }
  } catch (error) {
    console.error("Pose detection error:", error)
  }

  return null
}

export function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: PoseLandmark[],
  width: number,
  height: number,
  showSkeleton = true,
) {
  if (!showSkeleton || !landmarks || landmarks.length === 0) return

  ctx.strokeStyle = "#00ff00"
  ctx.lineWidth = 2
  ctx.fillStyle = "#ff0000"

  const connections = [
    [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_ELBOW],
    [POSE_LANDMARKS.LEFT_ELBOW, POSE_LANDMARKS.LEFT_WRIST],
    [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_ELBOW],
    [POSE_LANDMARKS.RIGHT_ELBOW, POSE_LANDMARKS.RIGHT_WRIST],
    [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER],
    [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_HIP],
    [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_HIP],
    [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP],
    [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.LEFT_ANKLE],
    [POSE_LANDMARKS.RIGHT_HIP, POSE_LANDMARKS.RIGHT_ANKLE],
  ]

  connections.forEach(([start, end]) => {
    const startPoint = landmarks[start]
    const endPoint = landmarks[end]

    if (startPoint && endPoint && startPoint.visibility > 0.5 && endPoint.visibility > 0.5) {
      ctx.beginPath()
      ctx.moveTo(startPoint.x * width, startPoint.y * height)
      ctx.lineTo(endPoint.x * width, endPoint.y * height)
      ctx.stroke()
    }
  })

  const keyPoints = [
    POSE_LANDMARKS.LEFT_SHOULDER,
    POSE_LANDMARKS.RIGHT_SHOULDER,
    POSE_LANDMARKS.LEFT_ELBOW,
    POSE_LANDMARKS.RIGHT_ELBOW,
    POSE_LANDMARKS.LEFT_WRIST,
    POSE_LANDMARKS.RIGHT_WRIST,
    POSE_LANDMARKS.LEFT_HIP,
    POSE_LANDMARKS.RIGHT_HIP,
    POSE_LANDMARKS.LEFT_ANKLE,
    POSE_LANDMARKS.RIGHT_ANKLE,
  ]

  keyPoints.forEach((index) => {
    const point = landmarks[index]
    if (point && point.visibility > 0.5) {
      ctx.beginPath()
      ctx.arc(point.x * width, point.y * height, 4, 0, 2 * Math.PI)
      ctx.fill()
    }
  })
}
