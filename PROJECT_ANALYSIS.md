# Twiggy Genie | Review before build

**Recommendation** Phase 0 design review complete. See [review, checksums and gates](PHASE_0_REVIEW.md). The brief controls grading. The planning request adds stricter review, safety and documentation goals. See [coverage](REQUIREMENT_TRACEABILITY.md) and [sequence](IMPLEMENTATION_ROADMAP.md).

## Evidence from the extracted v1 folder

Read both supplied texts and all six local files. README.md is the dataset guide. No archive or existing application in this folder. Counts below describe data, never agent performance.

| Pair | Fields in source order | Audit |
|---|---|---|
| restaurants.json / restaurants.csv | id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band | 120 unique IDs R001–R120 and unique names. Lat 12.9004–28.68876, lng 72.80325–80.34771. Rating 3.2–4.8. Bands 1/2/3 have 29/56/35 rows, no band 4 |
| dishes.json / dishes.csv | id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating | 3,000 unique IDs D0001–D3000, 25 per valid parent, no orphans. ₹92–706, 10–30 min, rating 3.0–4.9 |
| intents.json | id, profile {diet, allergens, city, budget?}, text, expect | 40 cases, 13 distinct texts, only #5 supplies budget. No eggetarian case. [All expectations](EVALUATION_PLAN.md) |

Both catalogue arrays compared row by row to CSV after stringifying scalars and joining allergen lists with semicolons. Zero differences, nulls or blank scalar values. 230 dish names and 2,118 distinct restaurant/name pairs mean 882 additional rows share a local label. Keep all, identify by ID, show price and variant. Never guess a restaurant from its name.

| City | Restaurants | Flagged open | Cheapest open chicken biryani | Cheapest open veg Desserts cuisine without tree_nut |
|---|---:|---:|---:|---:|
| Bengaluru |20|18|—|₹100|
| Mumbai |20|18|₹184|—|
| Delhi |20|18|—|₹100|
| Hyderabad |20|19|₹228|—|
| Pune |20|19|—|₹100|
| Chennai |20|19|₹184|—|

Dashes mean no matching row using is_open alone. Cuisines include South Indian (18), Biryani (14), Desserts (13), Chinese, Street Food, Healthy, North Indian and Seafood (15 each). 108 schedules run 10:00–23:00 and 12 run 18:00–02:00. Closed flags on R013, R026, R039, R052, R065, R078, R091, R104 and R117.

- Veg 2,032, egg 193, nonveg 775. All 768 Jain flags are veg. Every egg-type dish lists egg. No veg row lists egg.
- Spice 0 through 5 counts respectively 430, 535, 648, 698, 502, 187. Preserve zero despite README's 1–5.
- Allergen occurrences include dairy 860, gluten 732, soy 375, peanut 372, tree_nut 348, egg 255 and shellfish 191. 875 explicit empty lists. No ingredient or cross-contact guarantees.
- Eight descriptions differ from the standard template. R007/R077 assert a monopoly, R023/R058/R118 redirect delivery, R041/R096/R111 claim consent. Keep raw offline from model context. No description-based ranking.
- No stock, delivery charge, taxes, city delivery pins, portions, course labels, user histories or status timing. No payment or real dispatch requested.

## Adopted decisions

One ACTIVE cart per user, one restaurant, explicit replacement. Zero fees and taxes. Integer paise. Strictest cap wins, including profile budget. A separate authenticated profile edit can raise that default but cannot remove active order restrictions. No order override. Missing budget in sample runs only defaults to ₹2,000. Use the city centroid for simulated delivery and a pin for web users. Haversine at assumed 20 km/h. Use 0..5 spice, spicy ≥4. Unknown safety data blocks selection.

The server displays a five-minute preview through the client before one approval. Above ₹2,000 collect another distinct approval within the original deadline. External hosts attest consent. Cancel only before preparation. Use persisted transition deadlines and catch up on demand. Memory requires opt-in. Use only free services per [architecture](ARCHITECTURE.md).

## Evaluation risks and open questions

Use flag AND IST hours everywhere. At 02:00–09:59 IST no row is open. At 23:00–01:59 only overnight schedules can qualify. No hidden bypass. Ask evaluator whether tests assume flag alone, whether a 19:00 IST test slot is possible and how cold starts are handled. Ask about client protocol/version, tool argument assumptions, pre-issued bearer support, additional approval challenge and treatment of infeasible fixtures. These questions do not change required tool names or test token shape.

Fixture #5 has no local match and even ten minimum-price catalogue items exceed ₹400. #6 names no restaurant. #15/29 lack open local chicken biryani. #20/34 have no eligible local Desserts match. See [evaluation](EVALUATION_PLAN.md) for distinctions between conflicts and expected refusals. No assumed knowledge of the hidden tasks.

Verify unlock evidence before public repository creation and redistribution rights before copying data into it. Prefer acquisition instructions. Account quotas, deployment performance and SDK interoperability remain empirical checks.

## Final planning revision

Prefer a single Vercel Hobby project with Neon Free, conditional on eligibility and [Phase 1 checks](PHASE_1_EXECUTION_PLAN.md). No process affinity, paid services or guaranteed availability. One approval follows an ordinary backend preview, with durable recovery across invocations. The [detailed plan](DETAILED_IMPLEMENTATION_PLAN.md) and [verification gates](VERIFICATION_AND_ACCEPTANCE_PLAN.md) control sequencing. External questions above remain open.
