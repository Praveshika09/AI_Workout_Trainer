from typing import Dict
import joblib
import numpy as np

class HeuristicScorer:
    def score(self, f: Dict) -> Dict:
        depth_ok = f["minElbowAngle"] < 85
        plank_ok = f["plankPct"] > 0.6
        tempo_ok = 1.0 <= f["duration"] <= 3.0
        hip_sag = f.get("avgPlankAngle", 160) < 155 or f.get("hipDropMax", 0.0) > 0.10

        if depth_ok and plank_ok and tempo_ok and not hip_sag:
            return {"label": "perfect", "score": 88.0}
        if not depth_ok:
            return {"label": "shallow", "score": 72.0}
        if hip_sag:
            return {"label": "hip_sag", "score": 70.0}
        if not tempo_ok:
            return {"label": "bounce", "score": 65.0}
        return {"label": "unknown", "score": 50.0}

class MLScorer(HeuristicScorer):
    def __init__(self, path:str):
        self.clf = joblib.load(path)  # e.g., XGBoost/Sklearn model
        self.labels = list(self.clf.classes_) if hasattr(self.clf, "classes_") else ["perfect","shallow","hip_sag","bounce","unknown"]

    def _to_vec(self, f: Dict):
        keys = ["minElbowAngle","rom","plankPct","duration","hipDropMax","avgPlankAngle"]
        return np.array([f.get(k, 0.0) for k in keys], dtype=float)

    def score(self, f: Dict) -> Dict:
        x = self._to_vec(f).reshape(1,-1)
        if hasattr(self.clf, "predict_proba"):
            proba = self.clf.predict_proba(x)[0]
            idx = int(proba.argmax())
            return {"label": self.labels[idx], "score": float(100*proba[idx])}
        pred = self.clf.predict(x)[0]
        return {"label": str(pred), "score": 75.0}
