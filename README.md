# Thinner trays

> **How full should a freeze dryer tray be?** Half-full trays give 24% more dry food a day than full ones.

Freeze drying turns fresh vegetables into light, crisp pieces that keep for months without preservatives. It is slow, and the dryer is an expensive machine. How full should the trays be to get the most dry food a day?

**[Run the dryer](https://harshpaswanpro.github.io/thinner-trays/)**

![A round freeze dryer with trays of vegetables](assets/dryer.jpg)

**Run one batch.** Choose how much food goes into the tray, set the shelf temperature while the ice front sinks, and open the door when you think the ice is gone. Then compare four ways to run the dryer.

![Inside the dryer: ice at the bottom, a dry layer on top](assets/drying.jpg)
![Sacks of dry food for four ways to run the dryer](assets/compare.jpg)

## Why I made it

In December 2026 I read about an Indian maker of instant meals that [doubled its revenue in a year](https://indianretailer.com/news/yu-foods-posts-strong-fy26-growth-steady-demand) and uses [freeze drying](https://inc42.com/startups/how-this-convenience-food-brand-is-making-healthy-taste-like-a-treat/) in its own factory. When sales double, someone has to get more out of the slowest machine. I wondered how much can be won without buying a second dryer. I do not know if the dryer is the slow step in any real plant.

## What it found

One dryer with 40 square metres of trays, 6 hours between batches, average of 400 simulated batches:

| How the dryer is run | Food in the tray | Hours for a batch | Dry food a day |
|---|---|---|---|
| Full trays, one fixed shelf temperature | 2.6 cm | 45 | 60 kg |
| Best fill, one fixed shelf temperature | 1.3 cm | 18 | 75 kg |
| Best fill, shelf follows a thermometer in the food | 1.6 cm | 21 | 81 kg |
| Same, and a model predicts the end | 1.6 cm | 20 | 84 kg |

- **Half-full trays gave 24% more dry food a day.** All vapour must pass through the dry layer, so twice the food needs more than twice the time.
- **The best fill depends on the time between batches.** With 3 hours it is 1.0 cm, with 12 hours 1.7 cm.
- **The shelf should start hot and then cool down.** That gives another 8%.
- **Machine learning added only 4%.** It helps, but the tray and the shelf come first.

![Dry food a day against the fill of the tray](assets/fill.png)

## How it works

- `src/trays/model.py` follows the ice front in steps of six minutes. Heat comes through the tray and the ice, vapour leaves through the dry layer, and both must match. These are the usual textbook equations for primary drying.
- Each batch has its own resistance to vapour. A recipe must be safe for 98% of the batches: no ice left, and never warmer than the limit.
- The end is predicted by a regression on one reading after two hours, learned from 150 other simulated batches.
- `web/` runs the same model in the browser. A test checks that it matches Python.

```
pip install -e ".[dev]"
python -m trays        # writes reports/, assets/fill.png and web/data.json
pytest -q
npm install && npm run build
```

## Limits

I had no plant data. The numbers for the food and the dryer are my guesses (`config.yml`), and one mix stands for all products. Thin trays mean about twice as many batches, so more loading, more cleaning and more energy for freezing and pumping, and none of that is counted as a cost. A real trial would weigh two trays in the same batch, one full and one half full, and note when each is dry.

A practice project by Harsh Paswan. Not connected to any company.

**[See all my projects](https://harshpaswanpro.github.io/)** in one room.
