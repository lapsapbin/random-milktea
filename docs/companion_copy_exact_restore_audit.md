# Companion Copy Exact Restore Audit

Date: 2026-08-09

Scope: V0.5.2 Companion copy regression hotfix only

Status: **READY FOR MANUAL REVIEW**

## 1. Regression

V0.5.2 replaced previously Fairy-approved V0.5.1 Chihuahua Companion presentation copy while tightening the Recommendation ownership boundary. That cleanup treated personified stage actions such as “找、挑、翻、闻、扒拉、发现、圈起来、盯上” as if they meant that Companion participated in candidate generation or recommendation selection.

The boundary was applied too broadly. Recommendation ownership is an architecture boundary; Companion stage dialogue does not modify candidates, scores, weights, selection, or the recommendation pipeline. This hotfix restores the approved copy exactly and leaves the Recommendation Engine unchanged.

## 2. Scope

Only these four pools were restored:

- `IDLE`
- `THINKING`
- `RESULT_READY`
- `COMPANION_LIGHT_TEASING_MESSAGES`

The following remain byte-for-byte at current main/V0.5.2 values:

- BOOTING
- CELEBRATING
- LIKED
- SUPPORTIVE
- GENTLE_ERROR
- TIME PERIOD messages

No Companion state, transition, selector, random behavior, 75/25 teasing probability, recent-message avoidance, deterministic fallback, animation mapping, or time-period-first-idle behavior changed.

No Recommendation, Why Recommendation, Initial Match, Product Observation, calibration, Memory, Feedback, Supabase, catalog, product metadata, candidate filtering, weights, or reroll implementation changed.

## 3. Canonical Source

### IDLE

1. 我在呢
2. 慢慢选呀
3. 不急不急
4. 今天想喝点什么呀
5. 你挑，小狗陪着
6. 不想费脑子就交给小狗吧
7. 小狗先陪你逛一圈
8. 选不出来的话，小狗再陪你看看

### THINKING

1. 小狗找找
2. 等小狗一下下
3. 我翻翻菜单哦
4. 让我想想呀
5. 小狗来挑一杯
6. 我先帮你看一圈
7. 我扒拉扒拉菜单
8. 小狗先闻闻哪杯合适

### RESULT_READY

1. 这杯怎么样呀
2. 先看看这杯
3. 小狗觉得这杯还不错
4. 小狗先挑到它了
5. 这杯被小狗发现啦
6. 小狗先把这杯扒拉出来了
7. 小狗刚刚多看了它一眼

### LIGHT_TEASING

1. 小狗继续翻牌
2. 小狗先闻到这杯啦
3. 小狗翻到这一页啦
4. 小狗先把它圈起来
5. 这杯先被小狗盯上了
6. 可疑，感觉会好喝

## 4. Before / After

### IDLE

| # | V0.5.2 before | Canonical restore |
|---:|---|---|
| 1 | 我在呢 | 我在呢 |
| 2 | 慢慢选呀 | 慢慢选呀 |
| 3 | 不急不急 | 不急不急 |
| 4 | 今天想喝点什么呀 | 今天想喝点什么呀 |
| 5 | 你挑，小狗陪着 | 你挑，小狗陪着 |
| 6 | 不想费脑子就随手 Roll 一杯吧 | 不想费脑子就交给小狗吧 |
| 7 | 小狗先陪你逛一圈 | 小狗先陪你逛一圈 |
| 8 | 选不出来的话，小狗再陪你看看 | 选不出来的话，小狗再陪你看看 |

### THINKING

| # | V0.5.2 before | Canonical restore |
|---:|---|---|
| 1 | 结果马上就来 | 小狗找找 |
| 2 | 等一下下就好 | 等小狗一下下 |
| 3 | 菜单正在翻页 | 我翻翻菜单哦 |
| 4 | 再等一小会儿 | 让我想想呀 |
| 5 | 小狗先在旁边等着 | 小狗来挑一杯 |
| 6 | 很快就能一起看啦 | 我先帮你看一圈 |
| 7 | 菜单还在翻页 | 我扒拉扒拉菜单 |
| 8 | 结果出来就一起看看 | 小狗先闻闻哪杯合适 |

### RESULT_READY

| # | V0.5.2 before | Canonical restore |
|---:|---|---|
| 1 | 这杯怎么样呀 | 这杯怎么样呀 |
| 2 | 先一起看看这杯 | 先看看这杯 |
| 3 | 看看这杯是什么味道 | 小狗觉得这杯还不错 |
| 4 | 结果出来啦，先看看它 | 小狗先挑到它了 |
| 5 | 这杯已经在这里啦 | 这杯被小狗发现啦 |
| 6 | 先陪你看看这一杯 | 小狗先把这杯扒拉出来了 |
| 7 | 我们一起看看它 | 小狗刚刚多看了它一眼 |

### LIGHT_TEASING

| # | V0.5.2 before | Canonical restore |
|---:|---|---|
| 1 | 再看看这一杯 | 小狗继续翻牌 |
| 2 | 菜单又翻到一页啦 | 小狗先闻到这杯啦 |
| 3 | 这一杯也在这里 | 小狗翻到这一页啦 |
| 4 | 先看看它写了什么 | 小狗先把它圈起来 |
| 5 | 小狗陪你多看一眼 | 这杯先被小狗盯上了 |
| 6 | 这杯看起来有点特别 | 可疑，感觉会好喝 |

## 5. Runtime Integrity

The product-source diff contains only string replacements inside `src/companion/companionMessages.js`. The selector/runtime portion of that file was not edited.

SHA-256 values were captured before and after the restore and matched exactly for:

- `src/recommendation.js`
- `src/recommendationPresentation.js`
- `src/initialMatchReason.js`
- `src/main.js`
- `src/companion/companionMachine.js`
- `src/companion/companionController.js`
- `src/companion/companionPresentation.js`
- `src/companion/companionAssets.js`

The complete test suite also verified Companion states, state transitions, presentation metadata, animation, first-idle time copy, 75/25 Result Ready/Light Teasing selection, deterministic fallback, recent-message avoidance, Recommendation behavior, Why Recommendation, Initial Match, calibration, Memory, and Feedback.

## 6. Test Changes

- Updated `tests/companionMessages.test.js` expected values to the Fairy-approved canonical copy and renamed its exact-pool assertion to identify the V0.5.1 canonical contract.
- Replaced the over-broad keyword ownership assertion in `tests/copyFinalRecommendationVoice.test.js`. The old regex rejected approved presentation phrases such as “交给小狗”“小狗来挑一杯” and “小狗先挑到它了”. The replacement checks actual module isolation from Recommendation/services and explicitly protects approved stage language.
- Updated the stale full-file Companion SHA-256 baselines in `tests/initialMatchCopyPolish.test.js` and `tests/initialMatchReasonLibrary.test.js`. Their Initial Match and Why assertions were not changed.
- No test framework or runtime helper was added.

## 7. Exact Copy Regression

Added `tests/companionCopyExactRestore.test.js` with a test named:

`V0.5.1 approved Companion copy remains canonical`

It uses `assert.deepStrictEqual` independently against all four canonical arrays. Exact text, order, and length are therefore protected: 8 IDLE, 8 THINKING, 7 RESULT_READY, and 6 LIGHT_TEASING messages.

## 8. Validation

- Targeted Companion/copy tests: **35 passed, 0 failed**.
- `npm test`: **312 passed, 0 failed**.
- `npm run build`: **PASS**; Vite 7.3.6 built 82 modules in 733 ms.
- `node scripts/analyzePreferenceCalibration.js`: **PASS**; output was exactly identical before and after the restore.
  - Catalog: 215 total / 210 available
  - Exploration: 0.2
  - Wake Starbucks bonus: 2
  - Fresh Mixue bonus: 8
  - Comfort Starbucks factor: 0.5
- Why Recommendation and Initial Match regression tests: **PASS** within the full suite.
- Companion state, selector, animation, controller, presentation, and lifecycle tests: **PASS** within the full suite.
- Protected product/runtime source SHA-256 comparison: **exact match**.
- `git diff --check`: **PASS**.
- Build outputs remained ignored and did not enter the tracked diff.

## 9. Files Changed

Product source:

- `src/companion/companionMessages.js`

Directly related Companion/copy tests:

- `tests/companionCopyExactRestore.test.js` (new)
- `tests/companionMessages.test.js`
- `tests/copyFinalRecommendationVoice.test.js`
- `tests/initialMatchCopyPolish.test.js`
- `tests/initialMatchReasonLibrary.test.js`

Audit report:

- `docs/companion_copy_exact_restore_audit.md` (new)

No other product source file changed.

## 10. Manual Approval Required

**NOT RELEASED**

**NOT DEPLOYED**

**WAITING FOR FAIRY COPY APPROVAL**

No commit, push, PR, merge, tag, version bump, changelog edit, release-note edit, or production action was performed.
