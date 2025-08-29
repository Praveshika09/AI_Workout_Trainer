import numpy as np
from collections import deque

def angle(a, b, c):
    a = np.array(a); b = np.array(b); c = np.array(c)
    ab = a - b; cb = c - b
    ang = np.degrees(np.abs(np.arctan2(cb[1], cb[0]) - np.arctan2(ab[1], ab[0])))
    return 360 - ang if ang > 180 else float(ang)

class MedianSmoother:
    def __init__(self, k=5):
        self.buf = deque(maxlen=k)
    def push(self, v):
        if v is not None: self.buf.append(float(v))
        return None if not self.buf else float(np.median(self.buf))
