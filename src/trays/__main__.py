"""python -m trays : writes reports/, assets/fill.png and web/data.json"""

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import yaml

from .model import RULES, after, average, batch, dry, plan, safe_shelf

ROOT = Path(__file__).resolve().parents[2]
NAMES = {"full": "Full trays, one fixed shelf", "thin": "Best fill, one fixed shelf",
         "follow": "Best fill, shelf follows the food", "read": "Same, and predict the end"}
TURNS = [3, 6, 12]


def main() -> None:
    c = yaml.safe_load((ROOT / "config.yml").read_text())
    old, new = range(9001, 9151), range(1, c["runs"] + 1)
    plans, table = {}, {}
    for t in TURNS:
        k = {**c, "turn": t}
        plans[t] = plan(k, old)
        for r in RULES:
            table[f"{r}-{t}"] = average(k, plans[t][r], new)
            print(f"{t:3} {NAMES[r]:34}", {q: round(v, 1) for q, v in table[f"{r}-{t}"].items()}, plans[t][r]["thick"])
    (ROOT / "reports").mkdir(exist_ok=True)
    (ROOT / "assets").mkdir(exist_ok=True)
    (ROOT / "reports/results.json").write_text(json.dumps({"plans": plans, "table": table}, indent=1))
    (ROOT / "web/data.json").write_text(json.dumps({"config": c, "plans": plans, "table": table, "turns": TURNS}))
    rs = [batch(c, s)["r"] for s in old]
    x = np.arange(0.6, 2.61, 0.1)
    fig, ax = plt.subplots(figsize=(8.4, 4.4))
    for t, col in zip(TURNS, ("#1d6fa5", "#2f8f3a", "#d8701a")):
        y = []
        for h in x:
            s = safe_shelf(c, h, rs)
            hours = float(np.quantile([dry(c, h, r, s)["hours"] for r in rs[:60]], c["sure"]))
            y.append(24 / (hours + after(c, h) + t) * c["area"] * h * 10 * c["bulk"] * (1 - c["water"]))
        ax.plot(x, y, lw=2.2, color=col, label=f"{t} hours between batches")
        i = int(np.argmax(y))
        ax.plot(x[i], y[i], "o", color=col, ms=8)
    ax.set(xlabel="Food in the tray (cm)", ylabel="Dry food a day (kg)", ylim=(0, None))
    ax.set_title("Filling the tray to the rim is never the best choice", loc="left")
    ax.legend(frameon=False, loc="lower right")
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(ROOT / "assets/fill.png", dpi=130)


if __name__ == "__main__":
    main()
