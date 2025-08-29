import cv2, time, numpy as np
import mediapipe as mp
from typing import Dict, List, Optional, Tuple
from utils import angle, MedianSmoother

DOWN_TH = 90.0
UP_TH   = 160.0
MIN_DOWN_HOLD = 0.25
MIN_UP_HOLD   = 0.25
MIN_REP_TIME  = 0.90

def pick_arm(lm) -> Tuple[Tuple[float,float],Tuple[float,float],Tuple[float,float]]:
    L = mp.solutions.pose.PoseLandmark
    left_vis  = lm[L.LEFT_SHOULDER.value].visibility + lm[L.LEFT_ELBOW.value].visibility + lm[L.LEFT_WRIST.value].visibility
    right_vis = lm[L.RIGHT_SHOULDER.value].visibility + lm[L.RIGHT_ELBOW.value].visibility + lm[L.RIGHT_WRIST.value].visibility
    if left_vis >= right_vis:
        s = (lm[L.LEFT_SHOULDER.value].x, lm[L.LEFT_SHOULDER.value].y)
        e = (lm[L.LEFT_ELBOW.value].x,    lm[L.LEFT_ELBOW.value].y)
        w = (lm[L.LEFT_WRIST.value].x,    lm[L.LEFT_WRIST.value].y)
    else:
        s = (lm[L.RIGHT_SHOULDER.value].x, lm[L.RIGHT_SHOULDER.value].y)
        e = (lm[L.RIGHT_ELBOW.value].x,    lm[L.RIGHT_ELBOW.value].y)
        w = (lm[L.RIGHT_WRIST.value].x,    lm[L.RIGHT_WRIST.value].y)
    return s,e,w

def side_chain(lm) -> Tuple[Tuple[float,float],Tuple[float,float],float]:
    L = mp.solutions.pose.PoseLandmark
    left_vis  = lm[L.LEFT_HIP.value].visibility + lm[L.LEFT_ANKLE.value].visibility
    right_vis = lm[L.RIGHT_HIP.value].visibility + lm[L.RIGHT_ANKLE.value].visibility
    if left_vis >= right_vis:
        hip = (lm[L.LEFT_HIP.value].x, lm[L.LEFT_HIP.value].y)
        ankle=(lm[L.LEFT_ANKLE.value].x, lm[L.LEFT_ANKLE.value].y)
    else:
        hip = (lm[L.RIGHT_HIP.value].x, lm[L.RIGHT_HIP.value].y)
        ankle=(lm[L.RIGHT_ANKLE.value].x, lm[L.RIGHT_ANKLE.value].y)
    # return also a crude hip drop estimate vs shoulder->ankle line (approx)
    return hip, ankle, 0.0  # (hipDrop computed later if you want)

def analyze_video(path:str, scorer) -> Dict:
    mp_pose = mp.solutions.pose
    pose = mp_pose.Pose(min_detection_confidence=0.5, min_tracking_confidence=0.5)

    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise RuntimeError("Could not open video")

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    t = 0.0
    is_down = False
    last_state_change = 0.0
    last_rep_time = -999.0
    rep_id = 0
    rep_active = False
    rep_start = 0.0

    elbow_smooth = MedianSmoother(5)

    frames = []
    reps = []

    while True:
        ok, frame = cap.read()
        if not ok: break
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        res = pose.process(rgb)

        elbow_ang = None; plank_ang = None
        rep_for_frame = None

        if res.pose_landmarks:
            lm = res.pose_landmarks.landmark
            s,e,w = pick_arm(lm)
            hip,ankle,_ = side_chain(lm)
            # pick corresponding shoulder used above for plank angle reference
            plank_ang = angle(s, hip, ankle)

            elbow_ang = angle(s, e, w)
            elbow_ang = elbow_smooth.push(elbow_ang)

            now = t
            # gates
            up_gate_ok = (now - last_state_change) >= MIN_UP_HOLD
            down_gate_ok = (now - last_state_change) >= MIN_DOWN_HOLD
            plank_ok = (plank_ang or 0) > 150.0

            if elbow_ang is not None:
                if not is_down and elbow_ang < DOWN_TH and up_gate_ok:
                    is_down = True
                    last_state_change = now
                    rep_active = True
                    rep_start = now
                elif is_down and elbow_ang > UP_TH:
                    # leaving down; count rep if held enough & cadence ok & plank ok
                    held = now - last_state_change
                    if held >= MIN_DOWN_HOLD and (now - last_rep_time) >= MIN_REP_TIME and plank_ok:
                        rep_id += 1
                        last_rep_time = now
                        # finalize rep summary from frames since rep_start
                        seg = [f for f in frames if (f["t"] >= rep_start and f["t"] <= now)]
                        if seg:
                            angles = [v for v in (f["elbowAngle"] for f in seg) if v is not None]
                            min_elb = float(np.min(angles)) if angles else 999.0
                            max_elb = float(np.max(angles)) if angles else 0.0
                            rom = max(0.0, max_elb - min_elb)
                            plank_vals = [v for v in (f["plankAngle"] for f in seg) if v is not None]
                            plank_pct = float(np.mean([1.0 if v>160 else 0.0 for v in plank_vals])) if plank_vals else 0.0
                            avg_plank = float(np.mean(plank_vals)) if plank_vals else 0.0
                            rep_feat = {
                                "id": rep_id,
                                "startTime": rep_start,
                                "endTime": now,
                                "minElbowAngle": min_elb,
                                "rom": rom,
                                "plankPct": plank_pct,
                                "duration": now - rep_start,
                                "hipDropMax": 0.0,
                                "avgPlankAngle": avg_plank,
                            }
                            scored = scorer.score(rep_feat)
                            reps.append({
                                **{k: rep_feat[k] for k in ["id","startTime","endTime","minElbowAngle","rom","plankPct","duration"]},
                                "qualityLabel": scored["label"],
                                "qualityScore": scored["score"],
                            })
                        rep_active = False
                    is_down = False
                    last_state_change = now

            rep_for_frame = rep_id if rep_active else None

        frames.append({
            "t": float(t),
            "elbowAngle": None if elbow_ang is None else float(elbow_ang),
            "plankAngle": None if plank_ang is None else float(plank_ang),
            "isDown": bool(is_down),
            "repId": rep_for_frame,
        })

        t += 1.0 / fps

    cap.release()
    return {
        "totalReps": len(reps),
        "reps": reps,
        "frames": frames
    }
