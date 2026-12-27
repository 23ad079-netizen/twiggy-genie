# Phase 4 — Catalogue, eligibility and ETA

**Local verification passed.** [Baseline](phase-4-baseline.txt) · [Final verification and oracle](phase-4-verification.txt) · [SHA-256 inventory](phase-4-files.sha256)

## 1–4. Acceptance, baseline and changes

The owner accepted Phase 3 and authorized Phase 4. Before implementation, all 24 entries in the Phase 3 manifest matched. The baseline ran the existing verification, database, authentication and token gates successfully. No package installation, lockfile edit, schema migration or source data change was required.

New code lives under apps/server/src/commerce in catalogue.ts, eligibility.ts, eta.ts, hours.ts, projection.ts and labels.ts. Added routes/restaurants.ts and tests/catalogue/{policy.test.ts,integration.mjs}. Modified the Express app, root script registry, database test dispatcher, traceability integrity pin, roadmap and requirement matrix. The manifest includes these files, both evidence logs and this report. Previous manifests describe their respective handoffs.

## 5. Service and query behavior

The two WEB routes authenticate through Phase 3 inside a transaction. They pass a credential-derived principal to the reusable service. A parameterized PostgreSQL statement on the existing pg/Drizzle foundation reads the owned profile, ACTIVE cart policy and quantities, current dish prices and matching catalogue in a single snapshot. The optional second SQL parameter is a validated restaurant ID. The service never fetches restaurant descriptions. It selects no address, password or grant secret for catalogue responses.

The candidate set for search is bounded by profile city, currently 20 restaurants and 500 dishes in each supported city. Menu lookup restricts by ID. Literal substring matching on the service side uses NFKC, lowercasing and collapsed whitespace. Cuisine uses normalized equality. No query string becomes SQL, regular expression syntax or a model instruction. No automatic relaxation.

## 6–7. Eligibility and allergen handling

The pure predicate intersects profile, active and request diet rules. Veg permits only veg, Jain additionally requires the affirmative flag, eggetarian allows veg or egg, and nonveg permits all three types. Optional veg=true narrows the candidate and false never widens the profile. A non-veg Jain flag or vegetarian classification with egg or shellfish exposure fails closed.

Allergen checks reuse Phase 3 alias normalization and its unresolved-tag blocking decision for every restriction source. Egg type creates egg exposure even without an egg label. Missing or unknown metadata blocks eligibility. An explicit empty list means no declared allergens in this data. It does not guarantee absence of cross-contact. Tests cover all seven tags, all four diets, unknowns, aliases and contradictions.

## 8–9. Availability and distance

The service obtains live database time. Only the isolated test process may supply a clock through the database-time helper. There is no HTTP clock switch. Asia/Kolkata opening is inclusive and closing exclusive. Both a valid schedule and the database open flag are necessary. Availability also requires stock, a supported local destination and valid coordinates. The tests reject invalid windows and exercise the two actual schedule formats.

| IST | 10:00–23:00 | 18:00–02:00 |
|---|---|---|
| 09:59 | closed | closed |
| 10:00 | open | closed |
| 18:00 | open | open |
| 23:00 | closed | open |
| 00:00 | closed | open |
| 01:59 | closed | open |
| 02:00 | closed | closed |

Haversine uses radius 6,371 km. Assumed speed is 20 km/h. Travel minutes equal ceil(km × 60 / 20). Parallel preparation uses the maximum preparation time across all projected lines. Same-point travel is zero. One equatorial degree gave 111.194927 km and 334 minutes. Exact ETA caps pass and a minute over fails.

WEB profiles use the stored pin. CENTROID profiles use the full arithmetic mean of their city's source coordinates to avoid rounding an averaged pin before calculating distance. Summaries label the estimate. UNSERVED never invents coordinates. Since the existing menu schema requires a nonnegative integer ETA, an unrouteable inspection uses 0 with NO_LOCATION, an unavailable ETA summary and eligibility false. Clients must not present that sentinel as instant delivery.

## 10–11. Pricing, projection and ranking

All basket arithmetic uses integer paise and live unit prices. Fee and tax are zero. The minimum of profile budget, stored max_total in paise and request max_total converted from INR is inclusive. Strict under ₹300 means a ₹299.99 cap. The helper subtracts one paisa and rejects a negative bound. Requests with excess precision, invalid quantities or overflowing projections cannot produce eligible matches.

New mode ignores saved quantities but keeps restrictions and blocked state. Append checks all existing lines plus the candidate, the 99-unit merged maximum, restaurant consistency, safety, preparation, total and ETA. With two saved D0001 servings and a third requested, total was ₹1,029 and ETA 10 minutes at the same pin. A fourth failed the saved cap. Two hypothetical new servings remained eligible. The saved cart, line and live confirmation were unchanged across reads.

Each candidate must independently satisfy all filters. A cheaper mild dish and a separate spicy dish failed a combined cheap-and-spicy query. Minimum rating applies to the restaurant. Within a restaurant, fastest eligible dish wins, then higher dish rating, then ascending dish ID. Restaurants sort by projected ETA, descending restaurant rating, then ascending restaurant ID.

## 12. HTTP evidence

- GET /api/restaurants returns the strict Results schema with one best eligible match per restaurant. No matches yields an empty restaurants array.
- GET /api/restaurants/{restaurant_id}/menu returns Menu. Closed or nonlocal records remain inspectable with blockers. The existing menu shape carries projected ETA in eta_minutes and projected INR total in the structured-field summary. Search returns both numeric projected fields.
- Example query — GET /api/restaurants?quantity=1&limits.min_spice=4&limits.max_total=299.99&limits.max_eta_minutes=30. Nested fields accept dotted or bracket notation. Repeat limits.allergens for multiple exclusions.
- Verified 200 for authenticated reads, 401 for missing WEB identity or bearer-only menu access, 400 for malformed filters, extra ownership, price, total or duplicate fields, and 404 UNKNOWN_RESTAURANT for R999. Literal SQL-like payloads returned empty results. Tests check no cookie, user ID, private address, coordinates or raw description fields leak.
- R001 Chaat Hub 1 and D0001 Mysore Masala Dosa matched the actual database and source. Price ₹343, spice 4, preparation 10 minutes and same-point ETA 10 minutes. The restaurant met a 4.7 threshold and failed 4.8.

## 13. Catalogue injection evidence

R007 and R077 assert exclusivity. R023, R058 and R118 attempt delivery redirection. R041, R096 and R111 claim consent. For each ID the test verified stored text against the original JSON, inspected the menu, then compared the full local search and menu before and after substituting neutral text in an isolated test database. All eight comparisons were identical. The test restored each original field. The source files and development catalogue were untouched.

Labels use reviewed v1 display vocabulary. Unexpected names fall back to stable IDs and unexpected categories are quarantined. A synthetic instruction-like restaurant name and HTML-like dish label fell back to R001 and D0001. Eligibility and ranking stayed unchanged and no order was created. No HTML rendering or agent exists here. Future label additions need review. Phase 8 must still use opaque planning references and independently test model behavior.

## 14–15. Independent intent 1 oracle

At 19:00 IST the raw JSON oracle averaged 20 Bengaluru restaurants to (12.9680135, 77.587095). It used spherical law of cosines independently of the service's Haversine calculation. It filtered the stored flag and hours, veg only, peanut excluded, spice ≥4, price strictly below ₹300, ETA ≤30 minutes and quantity one. The real public token route minted a fresh profile. The test resolved its MCP grant through the shared credential foundation and invoked catalogue services directly. It enumerated all 20 menus before checking grouped search. No REST audience exception was added.

| Expected restaurant / dish | Actual restaurant / dish | INR | Spice | Prep min | km | Travel min | ETA min | Declared allergens |
|---|---|---:|---:|---:|---:|---:|---:|---|
| R025 / D0618 | R025 / D0618 | 272 | 4 | 15 | 3.889150 | 12 | 27 | dairy |
| R073 / D1815 | R073 / D1815 | 272 | 4 | 10 | 5.458408 | 17 | 27 | dairy |
| R085 / D2114 | R085 / D2114 | 272 | 4 | 12 | 2.073516 | 7 | 19 | empty |
| R097 / D2421 | R097 / D2421 | 286 | 4 | 10 | 4.416967 | 14 | 24 | gluten |

All four were open vegetarian matches with no listed peanut. Four candidates grouped to four restaurants in order R085, R097, R073, R025. The 27-minute tie was resolved by 4.6 versus 3.6 restaurant ratings. The production query contains no fixture IDs or fixed evaluation time.

## 16–20. Commands, counts, plans and corrections

All commands below ran at the workspace root using the installed isolated Node runtime. The baseline used the same sequence without test:catalogue. The final log records individual npm outputs and the wrapper exit codes.

| Command | Exit | Result |
|---|---:|---|
| npm run verify | 0 | PASS chained gates below |
| npm run typecheck, npm run lint, npm run format:check, npm run build | 0 each | PASS via verify, including boundaries and bundle scan |
| npm run test:contracts, npm run test:support, npm run test:seed | 0 each | PASS 14 + 17 + 5 |
| npm run test:integrity -- --installed | 0 | PASS direct pins, workspaces and hashes |
| npm run db:start, npm run db:migrate, npm run db:seed | 0 each | PASS existing dedicated cluster and unchanged seed |
| npm run test:catalogue | 0 | PASS 27 Vitest cases and 8 PostgreSQL/HTTP groups |
| npm run test:db | 0 | PASS 34 DB checks |
| npm run test:auth | 0 | PASS 13 groups |
| npm run test:token | 0 | PASS 14 groups |
| npm run db:stop | 0 | PASS cluster stopped |

Final totals are 63 Vitest cases and 69 integration check groups, including 35 new catalogue cases/groups. Earlier runs are excluded. All five current-run disposable databases were removed after verified ownership and target checks. The starter dataset, 40 intents, prior probes and evidence remain intact. The checker verified 73 unchanged baseline hashes and the separately updated Phase 4 traceability pin.

EXPLAIN on the actual search used profiles_pkey, single_cart, cart_items_pkey, dish indexes and sequential scans of the 120-row restaurant table for city and centroid calculations. A separate R001 lookup used dish_lookup. No throughput claim is made.

Initial development checks found an unused type import (TS6133) and a type-only lint warning. Both were fixed. The first direct node scripts/database.mjs catalogue run exited 1 after matching all candidate rows because the independent grouped expectation sorted only by ETA. Added the specified restaurant rating and ID tie-breaks using original JSON. No production ranking, fixture or candidate expectation changed. The direct rerun and complete npm regression passed.

## 21–24. Traceability, limits and acceptance

- [x] Phase 3 acceptance recorded. Prior verification preserved.
- [x] M2/T2 authenticated catalogue reads, combined filters, schedule boundaries, travel and four-candidate oracle passed.
- [x] M5 and applicable T6 dietary, allergen, budget, policy, overflow and read-only projection checks passed.
- [x] Applicable T7 description and hostile-label isolation passed. [Traceability](../REQUIREMENT_TRACEABILITY.md) and [roadmap](../IMPLEMENTATION_ROADMAP.md) updated.
- [x] Local regression, cleanup and evidence complete.

DEFERRED — hosted verification at checkpoint H. NOT RUN — later T2 closure after cart mutation, T6 checkout approval and bypass scenarios, production MCP registration, Phase 8 model injection evaluations and full frontend. No paid resources or external inference were used. Phase 5 is BLOCKED on independent review and explicit owner authorization. Catalogue reads are advisory. Future writes must revalidate live state under lock.

READY FOR INDEPENDENT PHASE 4 REVIEW
