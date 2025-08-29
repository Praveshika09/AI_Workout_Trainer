from pydantic import BaseModel
from typing import List, Optional

class FrameMetrics(BaseModel):
    t: float
    elbowAngle: Optional[float]
    plankAngle: Optional[float]
    isDown: bool
    repId: Optional[int]

class RepSummary(BaseModel):
    id: int
    startTime: float
    endTime: float
    minElbowAngle: float
    rom: float
    plankPct: float
    duration: float
    qualityLabel: str
    qualityScore: float

class AnalysisResponse(BaseModel):
    totalReps: int
    reps: List[RepSummary]
    frames: List[FrameMetrics]
