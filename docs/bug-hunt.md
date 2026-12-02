# Bug Hunt Debugging Log – Nhom01 (Session 8, Part B)

> **Target:** Instructor seeded-bug app (`Instructor/demos/bug-hunt/`, 5 seeded bugs)
> **Method:** Strict 5-step debugging loop — **1. Reproduce → 2. Isolate → 3. Hypothesise → 4. Fix → 5. Regression test**
> **Pairs (Nhom01):** `[FILL DURING S8 LAB: Pair 1 (<names>), Pair 2 (<names>), Pair 3 (<name>)]`

## Standard Agent Prompt Pattern (Lab 08)
- **Step 1 (Reproduce before touching app code):**
  ```text
  Bug: <symptom>. Steps to reproduce: <steps>. Expected: <x>. Actual: <y>.
  First write a failing test that reproduces this. Do not fix anything yet.
  ```
- **Step 3–4 (Verify human hypothesis, then minimal root-cause fix):**
  ```text
  Here is my hypothesis: <...>. Check whether it's correct by reading the code. If yes, fix the root cause with the smallest change.
  ```

---

## Summary Tracker
| Bug # | Symptom | Isolated File / Function | Root Cause | Found? (Y/N) | Time (min) | Regression Test |
|-------|---------|--------------------------|------------|--------------|------------|-----------------|
| 1 | `[FILL]` | `[FILL: path:line / fn]` | `[FILL]` | `[Y/N]` | `[__]` | `[FILL: test file / name]` |
| 2 | `[FILL]` | `[FILL: path:line / fn]` | `[FILL]` | `[Y/N]` | `[__]` | `[FILL: test file / name]` |
| 3 | `[FILL]` | `[FILL: path:line / fn]` | `[FILL]` | `[Y/N]` | `[__]` | `[FILL: test file / name]` |
| 4 | `[FILL]` | `[FILL: path:line / fn]` | `[FILL]` | `[Y/N]` | `[__]` | `[FILL: test file / name]` |
| 5 | `[FILL]` | `[FILL: path:line / fn]` | `[FILL]` | `[Y/N]` | `[__]` | `[FILL: test file / name]` |

- **Bugs found:** `__ / 5`
- **Total time:** `__ min` · **Average time per bug:** `__ min`

---

## Bug 1 – `[FILL: Short title]`
- **Time spent:** `[__ min]` · **Pair:** `[names]`
1. **Reproduce:**
   - Exact steps: `[FILL]`
   - Expected vs. Actual: `[FILL]`
   - Failing test written first: `[FILL: test file & test name]` (confirmed RED before editing source)
2. **Isolate:**
   - File / function / lines: `[FILL]`
   - Search / logs used: `[FILL]`
3. **Hypothesise (written before fixing):**
   - `[FILL: exact explanation of why the bug happens]`
4. **Fix:**
   - Minimal root-cause change: `[FILL]`
5. **Regression test:**
   - Command & result: `[FILL: e.g., npm test -> new test PASS, all N existing tests PASS]`

---

## Bug 2 – `[FILL: Short title]`
- **Time spent:** `[__ min]` · **Pair:** `[names]`
1. **Reproduce:**
   - Exact steps: `[FILL]`
   - Expected vs. Actual: `[FILL]`
   - Failing test written first: `[FILL: test file & test name]` (confirmed RED before editing source)
2. **Isolate:**
   - File / function / lines: `[FILL]`
   - Search / logs used: `[FILL]`
3. **Hypothesise (written before fixing):**
   - `[FILL: exact explanation of why the bug happens]`
4. **Fix:**
   - Minimal root-cause change: `[FILL]`
5. **Regression test:**
   - Command & result: `[FILL: e.g., npm test -> new test PASS, all N existing tests PASS]`

---

## Bug 3 – `[FILL: Short title]`
- **Time spent:** `[__ min]` · **Pair:** `[names]`
1. **Reproduce:**
   - Exact steps: `[FILL]`
   - Expected vs. Actual: `[FILL]`
   - Failing test written first: `[FILL: test file & test name]` (confirmed RED before editing source)
2. **Isolate:**
   - File / function / lines: `[FILL]`
   - Search / logs used: `[FILL]`
3. **Hypothesise (written before fixing):**
   - `[FILL: exact explanation of why the bug happens]`
4. **Fix:**
   - Minimal root-cause change: `[FILL]`
5. **Regression test:**
   - Command & result: `[FILL: e.g., npm test -> new test PASS, all N existing tests PASS]`

---

## Bug 4 – `[FILL: Short title]`
- **Time spent:** `[__ min]` · **Pair:** `[names]`
1. **Reproduce:**
   - Exact steps: `[FILL]`
   - Expected vs. Actual: `[FILL]`
   - Failing test written first: `[FILL: test file & test name]` (confirmed RED before editing source)
2. **Isolate:**
   - File / function / lines: `[FILL]`
   - Search / logs used: `[FILL]`
3. **Hypothesise (written before fixing):**
   - `[FILL: exact explanation of why the bug happens]`
4. **Fix:**
   - Minimal root-cause change: `[FILL]`
5. **Regression test:**
   - Command & result: `[FILL: e.g., npm test -> new test PASS, all N existing tests PASS]`

---

## Bug 5 – `[FILL: Short title]`
- **Time spent:** `[__ min]` · **Pair:** `[names]`
1. **Reproduce:**
   - Exact steps: `[FILL]`
   - Expected vs. Actual: `[FILL]`
   - Failing test written first: `[FILL: test file & test name]` (confirmed RED before editing source)
2. **Isolate:**
   - File / function / lines: `[FILL]`
   - Search / logs used: `[FILL]`
3. **Hypothesise (written before fixing):**
   - `[FILL: exact explanation of why the bug happens]`
4. **Fix:**
   - Minimal root-cause change: `[FILL]`
5. **Regression test:**
   - Command & result: `[FILL: e.g., npm test -> new test PASS, all N existing tests PASS]`

---

## Wrong AI First-Guess Analysis
*(Required by Lab 08: document at least one concrete case where the agent's initial diagnosis was wrong.)*

- **Bug #:** `[FILL DURING S8 LAB: Bug #__]`
- **Agent's first guess:** `[FILL: What did the agent blame first, and what patch did it want to apply?]`
- **Why it sounded plausible:** `[FILL: Surface clue or error message that misled the agent]`
- **Evidence that disproved it:** `[FILL: Exact failing test assertion, log output, or file:line read that ruled out the first guess]`
- **Actual root cause & how we redirected the agent:** `[FILL: Our updated hypothesis prompt and the real fix]`
- **Takeaway:** `[FILL: What rule this reinforces for debugging with coding agents]`
