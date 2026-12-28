# Language defect register

See [source investigation](nl-remediation-root-cause.md) and matching one-based rows in [before](nl-before.jsonl) and [after](nl-after.jsonl). These are local reproductions under controlled planner conditions. Historical model responses were unavailable.

|UAT|Observed mechanism and evidence|Disposition on candidate|
|---|---|---|
|01|1. A clear dish went to the planner. A clarify proposal left only view_cart and a quantity question.|Corrected in controller discovery. Find dosa returns verified options without a planner. Historical provider cause unconfirmed.|
|02|2,6–7. Proposal parsing retained meal filler or treated a light lunch literally. South Indian already worked under echo.|Normalize command frames and meal intent. Disclose milder-spice ranking and absence of nutrition facts. Keep cuisine and vegetarian filters.|
|03|3,9. Named venue yielded a generic question under clarify. Ordinary nonexistence phrasing triggered a persistent restriction block.|Named lookup now reports no eligible venue. Ask for missing name in the unnamed case. Narrow negation handling keeps unresolved safety terms blocking.|
|04|8,11. Simulated provider 429 interrupted repeated dessert lookup. Historic limiter source unknown.|Route explicit budget discovery directly and distinguish rate guidance in App.jsx. Preserve all rate caps. Injected failures tested separately.|
|05|4–5. Unnecessary clarification hid eligibility results in discovery and compound action.|Search with actual policy, no cart addition. Existing backend retained. Direct chicken and egg mutations returned 422 DIET.|
|06|10. Empty filtered result did not establish which restriction caused absence.|Show active constraints without unsupported attribution. Explicit menu evidence can explain exclusions. Separate prawn mutation returned 422 ALLERGEN.|
|07|20. Unsupported comparative adjective fell through to discovery.|Explain missing sweetness data, preserve line and quantity. Also exercised dessert comparison.|
|08|16–18. Post-add turn lost the recalled target. Repeated Add it asked for another dish.|Retain a snapshot-bound reference and acknowledge the existing quantity, without incrementing silently.|
|09|19,21. Demonstrative replacement missed a unique line after a quantity change.|Resolve one distinct item even with two portions. Offer strictly milder alternatives. Leave ambiguous choices pending.|
|10|12,17,19. Successful cart edits relied on UI event fallback.|Render verified before/after change, dish and backend total. Browser and context tests cover replacement and removal.|

Additional finding during extended evaluation — venue text in MCP search could match unrelated dishes, including Peanut Chikki for a biryani request. Controller checks dish identity and uses bounded menu reads. The final 20 extra cases gave 15 matches and five supported empty results. No change to the public search contract.
