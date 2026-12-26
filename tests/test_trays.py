import json
import subprocess
from pathlib import Path

import pytest
import yaml

from trays.model import RULES, average, batch, dry, plan, play

ROOT = Path(__file__).resolve().parents[1]
C = yaml.safe_load((ROOT / "config.yml").read_text())


@pytest.fixture(scope="module")
def p():
    return plan(C, range(9001, 9081))


def test_thick_layers_take_more_than_their_share_of_time():
    a, b = (dry(C, h, 1.0, 0.0)["hours"] for h in (1.0, 2.0))
    assert b > 2.1 * a


def test_a_warmer_shelf_is_faster_but_warms_the_core():
    a, b = dry(C, 1.5, 1.0, 0.0), dry(C, 1.5, 1.0, 30.0)
    assert b["hours"] < a["hours"] and b["hot"] > a["hot"]


def test_following_the_food_never_breaks_the_limit():
    for s in range(1, 60):
        assert dry(C, 1.6, batch(C, s)["r"])["hot"] <= C["limit"] - C["guard"] + 0.01


def test_each_step_dries_more_food_a_day(p):
    r = [average(C, p[k], range(1, 151))["day"] for k in RULES]
    assert r[1] > 1.15 * r[0]
    assert r[1] < r[2] < r[3] < 1.1 * r[2]


def test_few_batches_fail(p):
    assert all(average(C, p[k], range(1, 151))["bad"] < 7 for k in RULES)


def test_web_page_gives_the_same_batch(p):
    js = """import{batch,play,RULES}from'./web/model.js';const[c,p]=JSON.parse(process.argv[1]);
    console.log(JSON.stringify(RULES.map(r=>[1,2,3,77].map(s=>{const x=play(c,p[r],batch(c,s));return[x.hours,x.dry,+x.bad]}))))"""
    got = json.loads(subprocess.run(["node", "--input-type=module", "-e", js, json.dumps([C, p])],
                                    cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    for r, row in zip(RULES, got):
        for s, v in zip((1, 2, 3, 77), row):
            x = play(C, p[r], batch(C, s))
            assert v == pytest.approx([x["hours"], x["dry"], int(x["bad"])], rel=1e-6)
