"""One freeze dryer. Heat goes in from the shelf, ice leaves as vapour, and a dry layer grows on top."""

from __future__ import annotations

import math

import numpy as np

RULES = ["full", "thin", "follow", "read"]
HEAT = 2838.0  # joules to turn a gram of ice into vapour
DT = 0.1


class Luck:
    """The same small random generator as in web/model.js."""

    def __init__(self, seed: int):
        self.s = (seed * 2654435761) & 0xFFFFFFFF

    def u(self) -> float:
        self.s = (self.s + 0x6D2B79F5) & 0xFFFFFFFF
        t = self.s
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t = (t ^ (t + ((t ^ (t >> 7)) * (t | 61) & 0xFFFFFFFF))) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296

    def n(self) -> float:
        a, b = self.u(), self.u()
        return math.sqrt(-2 * math.log(1 - a)) * math.cos(2 * math.pi * b)


def batch(c: dict, seed: int) -> dict:
    r = Luck(seed)
    return {"r": math.exp(c["spread"] * r.n()), "err": c["noise"] * r.n()}


def vapour(t: float) -> float:
    """Pressure of ice in torr at t deg C."""
    return 2.698e10 * math.exp(-6144.96 / (t + 273.15))


def flux(c: dict, t: float, dry: float, r: float) -> float:
    """Grams of ice that leave a square centimetre in an hour when the frozen core is at t."""
    return max(0.0, vapour(t) - c["pressure"]) / ((c["r0"] + c["r1"] * dry) * r)


def shelf_for(c: dict, t: float, dry: float, thick: float, r: float) -> float:
    """Shelf temperature that keeps the core at t."""
    q = flux(c, t, dry, r) * HEAT / 3600 * 1e4  # W per square metre
    return t + q * ((thick - dry) / 100 / c["kice"] + 1 / c["kv"])


def core_for(c: dict, shelf: float, dry: float, thick: float, r: float) -> float:
    lo, hi = -60.0, 0.0
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if shelf_for(c, m, dry, thick, r) < shelf else (lo, m)
    return (lo + hi) / 2


def dry(c: dict, thick: float, r: float, shelf: float | None = None) -> dict:
    """Hours until the ice is gone. shelf=None: a thermometer in the food sets the shelf, so the core stays just cold enough."""
    ice = c["bulk"] * c["water"]
    gone, t, hot, trace = 0.0, 0.0, -99.0, []
    while gone < thick and t < 200:
        if shelf is None:
            goal = c["limit"] - c["guard"]
            s = min(c["shelf_max"], shelf_for(c, goal, gone, thick, r))
            core = goal if s < c["shelf_max"] else core_for(c, s, gone, thick, r)
        else:
            s, core = shelf, core_for(c, shelf, gone, thick, r)
        trace.append((t, gone, s, core))
        hot = max(hot, core)
        gone += flux(c, core, gone, r) / ice * DT
        t += DT
    return {"hours": t, "hot": hot, "trace": trace}


def after(c: dict, thick: float) -> float:
    return c["second"][0] + c["second"][1] * thick**2


def safe_shelf(c: dict, thick: float, rs: list[float]) -> float:
    """The warmest fixed shelf that keeps the core below the limit in nearly every batch."""
    r = float(np.quantile(rs, c["sure"]))
    lo, hi = -30.0, float(c["shelf_max"])
    for _ in range(24):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if dry(c, thick, r, m)["hot"] < c["limit"] else (lo, m)
    return lo


def reading(c: dict, d: dict, b: dict) -> float:
    """How much warmer the shelf is than the core after the first hours, with an error. A slow batch shows a small gap."""
    _, _, shelf, core = d["trace"][min(len(d["trace"]) - 1, round(c["look"] / DT))]
    return shelf - core + b["err"]


def plan(c: dict, seeds: range) -> dict:
    """Recipes learned from old batches."""
    bs = [batch(c, s) for s in seeds]
    rs = [b["r"] for b in bs]
    kg = lambda h, hours: 24 / (hours + after(c, h) + c["turn"]) * h
    out = {}
    s = safe_shelf(c, c["full"], rs)
    out["full"] = {"thick": c["full"], "shelf": s, "hours": float(np.quantile([dry(c, c["full"], r, s)["hours"] for r in rs], c["sure"]))}
    best = None
    for h in np.arange(0.6, c["full"], 0.1):
        h = round(float(h), 1)
        s = safe_shelf(c, h, rs)
        hours = float(np.quantile([dry(c, h, r, s)["hours"] for r in rs[:60]], c["sure"]))
        if best is None or kg(h, hours) > best[0]:
            best = (kg(h, hours), h, s)
    out["thin"] = {"thick": best[1], "shelf": best[2], "hours": float(np.quantile([dry(c, best[1], r, best[2])["hours"] for r in rs], c["sure"]))}
    best = None
    for h in np.arange(0.6, c["full"], 0.1):
        h = round(float(h), 1)
        hours = float(np.quantile([dry(c, h, r)["hours"] for r in rs[:60]], c["sure"]))
        if best is None or kg(h, hours) > best[0]:
            best = (kg(h, hours), h)
    h = best[1]
    ds = [dry(c, h, b["r"]) for b in bs]
    y = np.array([d["hours"] for d in ds])
    out["follow"] = {"thick": h, "shelf": None, "hours": float(np.quantile(y, c["sure"]))}
    x = np.array([[1, z, z * z] for z in (reading(c, d, b) for d, b in zip(ds, bs))])
    w = np.linalg.lstsq(x, y, rcond=None)[0]
    out["read"] = {"thick": h, "shelf": None, "w": w.tolist(), "extra": float(np.quantile(y - x @ w, c["sure"]))}
    return out


def play(c: dict, p: dict, b: dict) -> dict:
    d = dry(c, p["thick"], b["r"], p["shelf"])
    if "w" in p:
        z = reading(c, d, b)
        hours = p["w"][0] + p["w"][1] * z + p["w"][2] * z * z + p["extra"]
    else:
        hours = p["hours"]
    bad = d["hours"] > hours + 1e-9 or d["hot"] > c["limit"]
    total = hours + after(c, p["thick"]) + c["turn"]
    kg = c["area"] * p["thick"] * 10 * c["bulk"]
    return {"hours": total, "bad": bad, "kg": kg, "dry": kg * (1 - c["water"])}


def average(c: dict, p: dict, seeds: range) -> dict:
    r = [play(c, p, batch(c, s)) for s in seeds]
    time = sum(x["hours"] for x in r)
    return {"day": 24 * sum(x["dry"] for x in r if not x["bad"]) / time, "hours": time / len(r),
            "load": r[0]["kg"], "bad": 100 * sum(x["bad"] for x in r) / len(r)}
