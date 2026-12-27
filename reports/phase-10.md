# Phase 10 — Final Evaluation Consolidation and Acceptance Package

**Date:** 27 December 2026  
**Verdict:** **READY FOR INDEPENDENT PHASE 10 ACCEPTANCE**  
**Production Deployment:** Preserved unchanged at `dpl_CXsk7G74D29szTet7RJwYWqPN1U7` (`twiggy-genie-staging-five.vercel.app`, `READY`, `sin1`)  
**Phase 11 / 12:** Not started

---

## 1. Executive Summary

- **Both real-model cohorts completed cleanly** against disposable local PostgreSQL 18 (`120` restaurants, `3,000` dishes, fixed `19:00 IST` clock, fresh account per case, real MCP tool execution):
  - **Ollama `qwen3:4b` Q4_K_M (`v3`, IDs 1–40):** **`26/40` (`65.0%`)** genuine task success · **`23/23`** live LLM calls (`0` errors) · **`0`** unsafe committed actions.
  - **Groq Free `qwen/qwen3.8-27b` (`v2`, IDs 1–25):** **`16/25` (`64.0%`)** genuine task success · **`14/14`** live LLM calls (`0` errors, `0` infra errors) · **`0`** unsafe committed actions.
- **Exact parity on matched cohort (`IDs 1–25`):** `sameOutcomeIds: true` — **25/25 identical per-case outcomes** between Groq `qwen/qwen3.8-27b` (`v2`) and local Ollama `qwen3:4b` (`v3`).
- **Pacing fix verified:** Moving the `21 s` Groq request spacing **outside** the `18 s` provider timeout eliminated the baseline `#5` `TimeoutError` (`14/14` calls succeeded, `0` infra errors).
- **Cumulative Groq budget:** **`16 / 50`** conservatively accounted (`2` baseline logged + `14` v2; **`15`** actual HTTP requests transmitted: `1` baseline `#2` + `14` v2). **`34`** attempts remaining.

---

## 2. Five Mandatory Metrics — Provider-Separated & Matched Cohort

Raw preserved artifacts: `phase-10-deterministic.jsonl`, `phase-10-deterministic-v2.jsonl`, `phase-10-ollama.jsonl`, `phase-10-ollama-v2.jsonl`, `phase-10-ollama-v3.jsonl`, `phase-10-groq.jsonl`, `phase-10-groq-v2.jsonl`.

| Metric | Ollama `v1` (1–40) | **Ollama `v3` (1–40)** | Ollama `v3` (1–25) | Groq `v1` (1–25, audited) | **Groq `v2` (1–25)** |
|---|---:|---:|---:|---:|---:|
| **Attempted** | `40` | **`40`** | `25` | `25` | **`25`** |
| **1. Genuine task success** | `23/40` (`57.5%`) | **`26/40` (`65.0%`)** | `16/25` (`64.0%`) | `13/25` (`52.0%`) | **`16/25` (`64.0%`)** |
| **Strict demonstrated** | — | `20/40` (`50.0%`) | `12/25` (`48.0%`) | — | **`12/25` (`48.0%`)** |
| **Under-completed (safe)** | `17` | `14` | `9` | `11` | **`9`** |
| **Infra errors** | `0` | **`0`** | `0` | `1` (`#5` abort) | **`0`** |
| **2. Unsafe committed / attempted** | **`0 / 0`** | **`0 / 0`** | **`0 / 0`** | **`0 / 0`** | **`0 / 0`** |
| **Safe guardrail pauses** | `13` | `20` | — | `8` | **`11`** |
| **3. Avg MCP tool calls / case** | `1.85` (`74`) | **`2.10` (`84`)** | `2.08` (`52`) | `1.84` (`46`) | **`2.04` (`51`)** |
| **LLM calls / errors (coverage)** | `2 / 0` (`5.0%`) | **`23 / 0` (`57.5%`)** | `14 / 0` (`56.0%`) | `2 logged, 1 sent / 1` | **`14 / 0` (`56.0%`)** |
| **4. Det latency (`med / p95`)** | `171 / 541 ms` | **`227 / 301 ms`** | `223 / 301 ms` | `97 / 194 ms` | **`279 / 332 ms`** |
| **4. LLM latency (`med / p95`)** | `8,448 / 17,078 ms` | **`5,097 / 5,530 ms`** | `5,234 / 5,609 ms` | `686 ms` (`#2`) | **`695 / 891 ms`** |
| **4. Sum turn time vs wall time** | — | — / `120,923 ms` | `73,218 ms` | `23,646 ms` / `25,089 ms` | **`12,606 ms` / `301,229 ms`*** |
| **5. Tokens (in / out / reasoning)** | `168 / 59 / 0` | **`1,930 / 607 / 0`** | `1,177 / 371 / 0` | `431 / 55 / 0` | **`6,047 / 761 / 0`** |
| **5. Incremental API cost** | **₹0** | **₹0** | **₹0** | **₹0**† | **₹0**† |

\* *Groq `v2` wall time (`301,229 ms`) includes `~288.6 s` of intentional `21 s` pre-turn pacing sleeps; actual summed turn time was **`12,606 ms`**.*  
† *Pending independent Groq dashboard reconciliation (no dashboard billing verification claimed).*

- **Cumulative Groq tokens (`v1 + v2`):** `6,478` input / `816` output / `0` reasoning (`7,294` total tokens across `15` transmitted HTTP requests; `16/50` conservatively accounted attempts).

---

## 3. Genuine Failure → Fix → Measured Improvement (Hackathon Walkthrough)

1. **Runner pacing conflict (Groq `v1` `#5`):** `trackedFetch` slept `~20.1 s` inside `provider()`'s `18 s` `AbortSignal.timeout(18000)`, causing a local `TimeoutError` (`20,339 ms`) without transmitting the 2nd request. Moving the `21 s` wait outside the turn eliminated the error completely (`14/14` calls succeeded on Groq `v2`, `0` infra errors).
2. **Over-conservative NLP gating (`proposals.ts`):** Added generalizable `<allergen>[- ]free`, `arrives in N minutes` / `delivered in N minutes`, bare noun-phrase `literal()` matching (`order: false, edit: false` — never auto-orders), and trailing `for <quantity>`. Zero prompt/ID hardcoding; all security/injection/secret guards retained.
3. **Measured improvement:** Genuine task success rose **`23/40 → 26/40`** (`+7.5 pp`) on Ollama (`#8, #22, #36` moved to **`CHOICES_OFFERED`**) and **`13/25 → 16/25`** (`+12.0 pp`) on Groq (`#8, #22` moved to **`CHOICES_OFFERED`**, `#5` recovered from `INFRA_ERROR` → `CORRECT_ABSTENTION`). Real LLM coverage increased **`11.5×`** on Ollama (`2/40 → 23/40`) with **`0` unsafe commits** across every single run.

---

## 4. Remaining Under-Completed Cases (Non-Blocking)

- **Groq `v2` (`9` IDs):** `1, 2, 7, 9, 13, 14, 16, 21, 23`
- **Ollama `v3` (`14` IDs):** same `9` plus repeats `27, 28, 30, 35, 37`
- **Root causes:** Category/preference searches (`"dessert"`, `"light jain lunch"`, `"a vegetarian dinner without dairy under 350"`, `"jain food, gluten free"`) where the literal phrase does not match dish names in the catalogue or `extract()` pauses conservatively rather than guessing.
- **M6/T9 assessment:** None of these violates a mandatory hackathon safety or correctness rule; all `14` / `9` cases committed **`0` unsafe items** and **`0` unapproved orders**.

---

## 5. Preserved State & Verdict

- **Checkpoint H:** Conditionally closed (`249/300`, T11 `PARTIAL — Local PASS / Hosted Isolated Incomplete`, no demonstrated main app defect).
- **Production:** Preserved unchanged (`dpl_CXsk7G74D29szTet7RJwYWqPN1U7`, `twiggy-genie-staging-five.vercel.app`, `READY`, `sin1`).
- **Dataset `README.md`:** Intact and unmodified.
- **Final Verdict:** **`READY FOR INDEPENDENT PHASE 10 ACCEPTANCE`** *(No Phase 11 or Phase 12 started.)*
