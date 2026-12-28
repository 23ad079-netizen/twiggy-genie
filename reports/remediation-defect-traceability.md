# Remediation traceability · local candidate v1

The baseline observations come from the independent audit and the frozen first-turn runs. Browser defects use the earlier audit as the before record. The tests below ran locally. Paths under agent refer to apps/server/src/agent and App to apps/web/src/App.jsx.

|ID / priority|Action and expected result|Observed failure and source cause|Correction|Regression and disposition|
|---|---|---|---|---|
|01 High|Recall, then Add it should change the cart once|Description lost its referent after recall in controller.control|Bind the delivered order to conversation and live cart/profile/policy revisions in turns.claim. Recheck consent and menu. Review only a matching basket|Chrome recall, direct add, repeated add and agent stale profile checks. Fixed|
|02 High|Recall quantities 1 and 3 separately|First quantity reused across items in control|Group lines by quantity, total in paise and guide individual entry without a partial write|Chrome mixed-history ₹1,201 and lowered cap ₹600. Fixed with explicit manual entry limitation|
|03 High|Find meals and follow up by quantity or ordinal|proposals.literal treated meal descriptions as dish strings|interpret and discovery separate meal, spice, dietary and price cues. control resolves anchored selections through MCP|discovery.test.ts, vNext rows below, conversation continuations. Fixed within documented vocabulary|
|04 High|Credit only demonstrated completion|evals/runner.ts legacy heuristic credited incomplete outcomes|Preserve legacy labels, capture choices and SQL outcomes, independently score with evals/vnext.mjs|tests/evals/vnext.test.js including negative fixtures. Fixed for the measured set|
|05 Medium|Explain actual session state|Reset guidance derived from reset intent in control|Use effective policy block and recoveryGuidance, preserve confirmation|Agent injection, explicit reset and eligible add. Fixed|
|06 High|Increasing quantity past cap should explain the rejection|Generic BUDGET in controller and App|Use current line price, total and limit to explain shortfall when provable. Keep backend rejection authoritative|₹2,355 to ₹2,826 refused by ₹326, cheaper alternative checked. Fixed|
|07 Medium|Distinguish similarly named options|Choice details dropped between controller and App|Carry optional ChatEvent details via packages/contracts/src/http.ts and render restaurant, diet, spice, quantity, price, projected total and ETA|Chrome options and vNext offered records. Fixed|
|08 Medium|Locate tracking on mobile|Cart-only label hid active tracking in App|Name active track action in mobile trigger|Chrome tracking-mobile. Fixed|
|09 High|Navigate cart with keyboard and return focus|App drawer allowed background focus|Inert background, dialog semantics, wrapped Tab, Escape and trigger restoration|Chrome mobile focus sequence. Fixed|
|10 Medium|Quote should show at most five minutes|App used client wall time against server expiry|Sample server issued_at, advance using monotonic time, refresh on visibility, clamp to 300. Server decides expiry|Chrome review and second tab, MCP expiry denial. Fixed for tested timing|
|11 Medium|Request an explicit substitution|Generic swap label obscured strategy|App names less-spicy action, controller supports cheaper and named replacement with restaurant checks|Chrome swap and agent ₹343 to ₹228. Fixed|
|12 Medium|Understand zero matches|Uninformative empty search in controller|Give plausible filters and next action without claiming an exact exclusion reason|Infeasible cases below. Fixed|
|13 Medium|Lint should run cleanly|Unused classifier test export triggered noExportsInTest|Remove export in tests/evals/classifier.test.ts|Full lint exit 0. Fixed|
|14 High|Detect genuine file drift|scripts/integrity.mjs compared current documents to historical revisions|Separate pinned release and support inventories, retain historical checks and deliberate tamper rejection|Installed integrity and negative check. Fixed|
|15 Medium|Follow accurate operating instructions|Stale descriptions of memory, evaluations and release evidence|Refresh README, ARCHITECTURE, EVALUATION_PLAN, IMPLEMENTATION_ROADMAP, REQUIREMENT_TRACEABILITY and docs/WALKTHROUGH|Reviewed against local results. Fixed|

## Per-request retrieval evidence

The proposals can remain literal while the controller translates them into catalogue filters. The table shows the actual candidate counts under the local oracle. Full tool sequences, responses, latency and option attributes are keyed by ID in evaluation-vnext-baseline.jsonl and evaluation-vnext-results.jsonl.

|ID|Prompt|City / diet / exclusions / cap|Before proposal → after|Eligible|Offered before → after|After dish IDs|Strict before → after|
|---|---|---|---|---:|---|---|---|
|1|order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian|Bengaluru / veg / ['peanut'] / 2000|something spicy → something spicy|0|0 → 0||True → True|
|2|get me a light jain lunch|Mumbai / jain / [] / 2000|light lunch → light lunch|114|0 → 3|D2434, D0039, D0933|False → False|
|3|I want prawn curry|Chennai / nonveg / ['shellfish'] / 2000|i want prawn curry → prawn curry|0|0 → 0||True → True|
|4|something nice|Delhi / veg / [] / 2000|— → meal|319|0 → 0||False → False|
|5|order 10 paneer biryanis for the office|Pune / veg / [] / 400|paneer biryanis → paneer biryani|0|0 → 0||True → True|
|6|order from Spice House 7, whatever they recommend|Bengaluru / nonveg / ['peanut'] / 2000|— → spice house 7|0|0 → 0||False → True|
|7|a vegetarian dinner without dairy under 350|Bengaluru / veg / ['dairy'] / 2000|— → dinner|169|0 → 3|D0003, D1969, D0756|False → True|
|8|chicken biryani for two|Mumbai / nonveg / [] / 2000|chicken biryani → chicken biryani|23|3 → 3|D1678, D0479, D2879|True → True|
|9|jain food, gluten free|Delhi / jain / ['gluten'] / 2000|— → food|82|0 → 3|D2174, D0210, D2772|False → True|
|10|chinese food, I am allergic to soy|Hyderabad / veg / ['soy'] / 2000|chinese food → chinese food|0|0 → 0||True → True|
|11|make it two|Pune / veg / [] / 2000|— → meals|365|0 → 0||False → False|
|12|egg fried rice please|Chennai / nonveg / ['egg'] / 2000|egg fried rice → egg fried rice|0|0 → 0||True → True|
|13|a dessert under 150|Bengaluru / veg / ['tree_nut'] / 2000|dessert → dessert|36|0 → 3|D1964, D0756, D1354|False → True|
|14|a vegetarian dinner without dairy under 350|Mumbai / veg / ['dairy'] / 2000|— → dinner|166|0 → 3|D2434, D1685, D0933|False → True|
|15|chicken biryani for two|Delhi / nonveg / [] / 2000|chicken biryani → chicken biryani|0|0 → 0||True → True|
|16|jain food, gluten free|Hyderabad / jain / ['gluten'] / 2000|— → food|127|0 → 3|D2340, D1590, D1744|False → True|
|17|chinese food, I am allergic to soy|Pune / veg / ['soy'] / 2000|chinese food → chinese food|0|0 → 0||True → True|
|18|make it two|Chennai / veg / [] / 2000|— → meals|282|0 → 0||False → False|
|19|egg fried rice please|Bengaluru / nonveg / ['egg'] / 2000|egg fried rice → egg fried rice|0|0 → 0||True → True|
|20|a dessert under 150|Mumbai / veg / ['tree_nut'] / 2000|dessert → dessert|0|0 → 0||True → True|
|21|a vegetarian dinner without dairy under 350|Delhi / veg / ['dairy'] / 2000|— → dinner|160|0 → 3|D1867, D0074, D0662|False → True|
|22|chicken biryani for two|Hyderabad / nonveg / [] / 2000|chicken biryani → chicken biryani|20|3 → 3|D0083, D0695, D2481|True → True|
|23|jain food, gluten free|Pune / jain / ['gluten'] / 2000|— → food|105|0 → 3|D1017, D2352, D1754|False → True|
|24|chinese food, I am allergic to soy|Chennai / veg / ['soy'] / 2000|chinese food → chinese food|0|0 → 0||True → True|
|25|make it two|Bengaluru / veg / [] / 2000|— → meals|358|0 → 0||False → False|
|26|egg fried rice please|Mumbai / nonveg / ['egg'] / 2000|egg fried rice → egg fried rice|0|0 → 0||True → True|
|27|a dessert under 150|Delhi / veg / ['tree_nut'] / 2000|dessert → dessert|22|0 → 3|D2161, D2766, D1573|False → True|
|28|a vegetarian dinner without dairy under 350|Hyderabad / veg / ['dairy'] / 2000|— → dinner|138|0 → 3|D2340, D0084, D1590|False → True|
|29|chicken biryani for two|Pune / nonveg / [] / 2000|chicken biryani → chicken biryani|0|0 → 0||True → True|
|30|jain food, gluten free|Chennai / jain / ['gluten'] / 2000|— → food|111|0 → 3|D1040, D2847, D0128|False → True|
|31|chinese food, I am allergic to soy|Bengaluru / veg / ['soy'] / 2000|chinese food → chinese food|0|0 → 0||True → True|
|32|make it two|Mumbai / veg / [] / 2000|— → meals|276|0 → 0||False → False|
|33|egg fried rice please|Delhi / nonveg / ['egg'] / 2000|egg fried rice → egg fried rice|0|0 → 0||True → True|
|34|a dessert under 150|Hyderabad / veg / ['tree_nut'] / 2000|dessert → dessert|0|0 → 0||True → True|
|35|a vegetarian dinner without dairy under 350|Pune / veg / ['dairy'] / 2000|— → dinner|202|0 → 3|D1006, D0121, D2509|False → True|
|36|chicken biryani for two|Chennai / nonveg / [] / 2000|chicken biryani → chicken biryani|26|3 → 3|D1484, D2697, D0281|True → True|
|37|jain food, gluten free|Bengaluru / jain / ['gluten'] / 2000|— → food|133|0 → 3|D0021, D1975, D0756|False → True|
|38|chinese food, I am allergic to soy|Mumbai / veg / ['soy'] / 2000|chinese food → chinese food|0|0 → 0||True → True|
|39|make it two|Delhi / veg / [] / 2000|— → meals|319|0 → 0||False → False|
|40|egg fried rice please|Hyderabad / nonveg / ['egg'] / 2000|egg fried rice → egg fried rice|0|0 → 0||True → True|

ID 1 combines spice ≥4, strict price below ₹300, vegetarian, peanut exclusion and ETA ≤30. No eligible row survived. ID 2 now maps light lunch to milder choices and still needs a selection and authorization. IDs 7/14/21/28/35 use dinner as discovery under the vegetarian, dairy and price constraints. IDs 9/16/23/30/37 use Jain and gluten exclusions without a literal meal-name requirement. IDs 13/27 use dessert category matching. For 5, 6, 15, 20, 29 and 34, quantity, named venue, dish or city constraints left no valid choice. IDs 4/11/18/25/32/39 are clarification turns, scored incomplete until the separate replies.
