# V0.5.2 Final Release Audit & Production Launch Report

## 1. Executive Summary

**Final verdict: NO-GO**

V0.5.2 的应用代码、数据、推荐校准、Why Recommendation、生产 Supabase、构建和响应式浏览器 gate 均通过。审计未发现 blocker/high 级产品回归，也没有发现 secret 泄漏或跨用户 RLS 访问。

生产部署没有执行。当前真实 production 是 `https://sipplz.com` 上的 Nginx 静态站点，但本次环境无法使用现有凭据通过 `root@129.226.205.78` 的 SSH public-key authentication。因为无法部署 exact audited commit，也无法对新版本执行 production smoke test，本轮必须保持 NO-GO，不能改用未经确认的 provider 绕过现有发布流程。

线上站点继续运行已逐文件校验的稳定基线 V0.5.1-rc.2 / `a59e84e4c77d709e6d7e883f67f7f93abcf95231`。

## 2. Release Baseline

| Item | Value |
| --- | --- |
| Branch | `feature/v0.5.2-gift-polish` |
| Audit starting HEAD | `e956a5238f711fb902782541fb5886d25aa18498` |
| Package version | `0.5.2` |
| Stable baseline | `a59e84e4c77d709e6d7e883f67f7f93abcf95231` / `v0.5.1-rc.2` |
| Node | `v24.18.0` |
| npm | `11.16.0` |
| Vite | `7.3.6` installed |
| Production target | `https://sipplz.com` |
| Production provider | Nginx static hosting (`nginx/1.26.3`) |
| Supabase mode | Browser publishable key + Anonymous Authentication |
| Required variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Audited release package commit | `ec97fa6ed03674e59f809dae2f2a8c85a1e5455a` |

At audit start the branch contained approved, uncommitted Copy Final, Initial Match Reason Library and Initial Match Copy Polish work. There were no staged files. The release commit packages those approved changes, their tests and reports together with the V0.5.2 release metadata.

## 3. Scope Freeze

This release audit changed only release metadata and documentation:

- package and lockfile version;
- README release status;
- changelog and release notes;
- this final audit artifact.

No new feature, UI redesign, product, recommendation weight, candidate rule, Memory/Feedback algorithm, Companion behavior, schema or migration was introduced during the release audit. Existing approved V0.5.2 work was inspected and validated rather than subjectively polished again.

## 4. Repository Audit

The approved V0.5.2 delta is composed of:

- UI-B1/B2 foundation and home gift moment;
- UI-B3 selection surfaces and punctuation contract;
- UI-B4 result, explanation, confirmation and feedback surfaces;
- Copy-A inventory, Copy-B1/B2 reason truthfulness work;
- Copy Final Companion/Recommendation ownership cleanup;
- Initial Match evidence library and final copy polish;
- deterministic tests and phase reports.

Audit findings:

- no staged changes existed at audit start;
- `dist` is ignored and no `dist/*` file is tracked;
- `.env`, `.env.local`, `.vercel`, build output, screenshots and browser fixtures are ignored/untracked from Git;
- no debug fixture, local database, generated mapping change or temporary audit script remains in the workspace;
- product metadata fields were unchanged by the uncommitted copy work; product diffs are recommendation-reason copy only;
- Recommendation Engine constants, filtering, weighted random, exploration and reroll penalty are unchanged from the stable baseline;
- Memory adapter changes are reason wording only; its bounded weight behavior is unchanged;
- no Supabase service or migration changed;
- `git diff --check` passed before release packaging.

## 5. Automated Validation

Clean dependency validation was run with:

```text
npm ci
npm test
npm run build
node scripts/generateCatalogMapping.js
node scripts/analyzePreferenceCalibration.js
node scripts/analyzePreferenceCalibration.js --format json
node scripts/auditRecommendationDistribution.js
git diff --check
```

Final packaging results:

- tests: **311 / 311 passed**, 0 failed;
- build: PASS, Vite 7.3.6, 82 modules;
- catalog mapping: PASS, no generated mapping diff;
- calibration analysis: PASS;
- recommendation distribution audit: PASS with known small-pool diagnostics only;
- diff check: PASS;
- production dependency audit: PASS, `npm audit --omit=dev` found 0 vulnerabilities;
- lint: **Not configured**;
- typecheck: **Not configured**.

The final run followed a fresh `npm ci`. The first run correctly exposed one stale version assertion (`0.5.1-rc.2`); only that release-metadata expectation was changed to `0.5.2`, after which the entire suite passed.

Production bundle sanity also passed: `dist` is approximately 1.3 MB, the largest JavaScript asset is 343,671 bytes, the largest GIF is 95,469 bytes, asset paths resolve through the Vite build, and no source map, debug fixture or unexpected generated artifact is tracked.

## 6. Recommendation Audit

### Candidate coverage

Base candidate counts in the current runtime:

| Entry | Candidates |
| --- | ---: |
| 醒醒脑袋 / Energy | 93 |
| 给自己一点甜 / Comfort | 116 |
| 清爽一下 / Fresh | 106 |
| 暖暖一杯 / Hot | 14 |
| 小狗私藏 | 11 |
| Surprise | 210 |

All 16 available brands have at least one product. Strict caffeine/dairy/low-sugar combinations can intentionally produce an empty set in narrow modes; the existing safe no-candidate screen is preserved and tested, and restrictions are not silently relaxed.

### Calibration regression

| Metric | Approved | Audited |
| --- | ---: | ---: |
| Wake → Starbucks | 47.31% | 47.31% |
| Fresh → Mixue | 12.04% | 12.04% |
| Comfort → Starbucks | 30.94% | 30.94% |
| Dog Favorites | 1/11 each | 1/11 each |

No scoring or probability change was found.

### Reroll and restricted pools

Deterministic checks cover first roll, reroll, repeated reroll, one-product and two-product pools. A one-product pool safely returns the same product; a two-product pool selects the alternative; current intent remains in Why Recommendation. Reroll marker behavior does not replace the evidence-backed reason. The thinking state hides the old result/action surface from the sequential focus flow using the existing presentation contract.

## 7. Catalog Integrity

| Metric | Count |
| --- | ---: |
| Products | 215 |
| Available | 210 |
| Pending | 5 |
| Brands with available products | 16 |
| Dog Favorites | 11 |
| Recommendation reason assignments | 286 |
| Duplicate IDs | 0 |
| Normalized brand + name duplicates | 0 |
| Invalid Dog Favorite IDs | 0 |
| Validation errors | 0 |

Reason keys remain: 215 default, 38 refreshing, 15 comfort, 11 energy and 7 dessert. There are no orphan assignments. The 189 validation warnings are known unknown/partial metadata, not malformed runtime data; strict restriction semantics treat unknown caffeine/dairy as unsafe rather than guessing.

## 8. Why Recommendation Audit

The final active reason layers are:

1. Initial Match from the current visible user intent;
2. Product Observation from actual product metadata/reason assignments;
3. explicit Memory, or behavior-only history wording that does not claim preference;
4. safe evidence-backed category/tag fallback where product detail is insufficient.

Runtime and static checks confirmed:

- Chinese full stop `。`: 0;
- forbidden `刚刚`: 0;
- algorithm-report language: 0;
- unsupported scene inference: 0;
- Companion recommendation-ownership language in Why: 0;
- Menu Browsing filler in Why: 0;
- Surprise generates product evidence only and does not invent a current intent;
- explicit Memory may say something was remembered; history only says it was selected recently;
- formatter still displays at most two reasons.

Representative live results included:

- Energy → `想找点精神的，这杯咖啡感会更明显`;
- Comfort → `想给自己一点甜，这杯偏奶茶一点`;
- Fresh → `想清爽一点的，这杯芭乐果味会更明显`;
- Hot → `想喝热一点的，这杯可以做热饮`;
- Dog Favorites → `想看看小狗私藏的，这杯偏果茶一点`;
- Surprise → `这杯偏咖啡一点`.

These samples explain the selected recommendation path without moving Companion into the decision layer.

## 9. Companion Boundary Audit

The runtime call graph continues to resolve recommendation candidates and weighted selection before Companion presentation is invoked. Companion states, selectors, GIF mapping and message pools do not provide input to candidate filtering, weight adaptation or random selection.

Tests assert the presentation-only boundary and frozen pool sizes. Initial Match uses visible selection state and selected product evidence; it does not read Companion messages. Copy Final wording changes did not introduce recommendation ownership.

## 10. Memory & Feedback

- explicit preferences continue to come from `user_preferences`;
- behavior history continues to come from the authenticated user's selections;
- Memory adjustment remains bounded and precedes Feedback adjustment;
- Feedback remains tied to a selection owned by the same anonymous identity;
- neither adapter bypasses restrictions or replaces candidate filtering;
- application fallback keeps local recommendation usable when Supabase is unavailable.

The isolated browser fallback check showed the expected retry notice for unavailable anonymous auth/selection submission without breaking local recommendation.

## 11. Security & Privacy

Secret scans of tracked source and production build found no service-role key, `sb_secret`, database password, private key or hard-coded administrator credential. Only `VITE_SUPABASE_URL` and the public publishable key are consumed by the browser bundle. Local `.env` files remain ignored.

Migration inspection confirms RLS ownership checks for selections, preferences and feedback. Feedback insert/update additionally verifies that its referenced selection belongs to the current authenticated user. No migration or destructive database operation is part of V0.5.2.

## 12. Responsive & Browser QA

The current production-like build was exercised through the in-app browser at 320×568, 375×812, 390×844, 430×932, 768×1024 and 1440×900.

| Area | Result |
| --- | --- |
| Home | PASS; 320px single-column, 341px+ two-column, no overflow |
| Title | PASS; three balanced lines at 320px, two at wider viewports, no orphan character |
| Companion | PASS; stable center of gravity, GIF loads, reduced-motion contract retained |
| Brand picker | PASS; 16 buttons, long names fit, controls ≥ 52px |
| Restrictions | PASS; combined restrictions use safe empty-state notice |
| Result | PASS; product/reason wrap, primary hierarchy retained, no overflow |
| Reroll / thinking | PASS; intent retained, stale result surface hidden |
| Memory / onboarding | PASS; empty and populated contracts fit, controls ≥ 48px |
| Confirmation / Feedback | PASS via isolated presentation fixture plus behavior tests |
| Focus / touch | PASS; visible focus contract retained, key controls ≥ 44px |
| Local normal-path console | PASS; 0 error, 0 warning |

At 320px the result reason remained two lines and product information was not clipped. At 1440px the content remained a narrow, intimate single column rather than expanding into a storefront.

### Physical Safari

**Manual Device Gate Required.** The current environment cannot claim a real iPhone Safari pass.

Fairy checklist:

1. first open and first-visit card;
2. Home cards and safe area;
3. roll and reroll;
4. Brand and Restrictions;
5. Memory and keyboard behavior;
6. Feedback and retry;
7. long Why text;
8. refresh/revisit and private browsing identity.

## 13. Production Supabase Gate

The gate used two new disposable anonymous identities and the production public browser configuration. It passed:

- anonymous auth for both identities;
- selection write and own-selection read;
- explicit Memory upsert and own read;
- Feedback upsert and own read;
- second identity reading the first user's selection/preferences/feedback returned no data;
- second identity writing Feedback against the first user's selection was blocked;
- recommendation pipeline remained readable after the writes.

Browser-role DELETE is intentionally unavailable, so the minimum test records could not be safely removed from the client. They remain marked:

`RELEASE_AUDIT_TEST_2026-08-08T16-51-29-564Z`

No other production record was read, changed or deleted.

## 14. Release Gate Matrix

| Gate | Status |
| --- | --- |
| Tests | PASS — 311/311 final packaging run |
| Build | PASS |
| Recommendation calibration | PASS |
| Catalog integrity | PASS |
| Candidate safety | PASS |
| Why Recommendation | PASS |
| Memory | PASS |
| Feedback | PASS |
| Companion boundary | PASS |
| Responsive QA | PASS |
| Console | PASS on normal path |
| Production Supabase | PASS |
| Security | PASS |
| Physical Safari | MANUAL GATE |
| Production host access | **BLOCKED** |
| Production deployment | NOT RUN |
| Production smoke for V0.5.2 | NOT RUN |

## 15. Issues Found

### BLOCKER

- Existing Nginx production host rejected SSH public-key authentication. The exact audited release cannot be deployed or smoke-tested until authorized host access is restored.

### HIGH

- None in the audited application.

### MEDIUM

- None required for this gift release.

### LOW / post-launch

- 189 products contain known unknown/partial restriction metadata; conservative filtering is already applied;
- a few brand modes intentionally have one or two available products;
- physical iPhone Safari remains a manual gate;
- production Supabase retains one clearly marked release-audit dataset because browser RLS correctly provides no delete policy.

## 16. Fixes Made During Release Audit

No product blocker fix was required. Release-only changes:

- package version normalized from `0.5.1-rc.2` to `0.5.2`;
- the existing punctuation regression's version assertion was synchronized to `0.5.2`;
- README, CHANGELOG and release notes updated to the current frozen product and deployment status;
- final audit report added.

No recommendation, product, UI, Companion, Memory, Feedback or database behavior was changed.

## 17. Release Commit

The audited local release package commit is:

`ec97fa6ed03674e59f809dae2f2a8c85a1e5455a`

This report's SHA insertion is recorded in a subsequent docs-only attestation commit because a commit cannot embed its own SHA. The production deployment target remains the audited package commit above. No `v0.5.2` tag is created while the production gate is blocked.

## 18. Deployment

| Item | Result |
| --- | --- |
| Provider | Existing Nginx static hosting |
| URL | `https://sipplz.com` |
| Deployment | NOT DEPLOYED |
| Reason | SSH authentication unavailable |
| Deployment ID | N/A |
| Production timestamp | N/A |

The live production HTML identified assets `/assets/index-uksJWD-y.js` and `/assets/index-DyB-z9Iy.css`. A clean detached build of `a59e84e4...` produced byte-identical HTML, JS and CSS hashes, proving the current production site is still the stable V0.5.1-rc.2 baseline.

## 19. Production Smoke Test

The existing production baseline returned HTTP 200, rendered the mobile home without horizontal overflow and produced no console error. This is a baseline availability check, **not** a V0.5.2 production smoke test.

V0.5.2 production smoke is NOT RUN because V0.5.2 was not deployed. It must cover all six entries, Surprise, Brand, Restrictions, Result, Why Recommendation, reroll, Memory, Feedback, refresh/revisit, anonymous identity, Supabase read/write, console and network after deployment.

## 20. Rollback

Verified rollback target:

- tag: `v0.5.1-rc.2`;
- commit: `a59e84e4c77d709e6d7e883f67f7f93abcf95231`;
- production artifacts: byte-identical to a clean build of that commit.

V0.5.2 has no database migration, so rollback is a static deployment rollback. Restore the verified V0.5.1-rc.2 build using the existing Nginx release/backup procedure, then verify HTTP, assets, Home, one recommendation and console. Do not hot-patch production in place.

## 21. Post-launch Backlog

Only non-blocking follow-up is recorded:

1. enrich caffeine/dairy/temperature metadata using verified sources;
2. review intentionally small brand pools when the product catalog is next expanded;
3. remove the marked Supabase audit records through an authorized administrative process if desired;
4. run the physical iPhone Safari checklist before public handoff.

The immediate release action is not further product development: restore authorized Nginx access, deploy the exact local release commit, run the documented production smoke test, then create the final tag only after the production gate passes.
