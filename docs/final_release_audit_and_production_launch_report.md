# V0.5.2 Final Release Audit & Production Launch Report

## 1. Executive Summary

**Final verdict: GO**

**Production Deployment: DEPLOYED**

Project status: **sipplz v0.5.2 — Production Released**

V0.5.2 的应用代码、数据、推荐校准、Why Recommendation、生产 Supabase、构建、响应式 QA 与 public production smoke 均通过。审计未发现 blocker/high 级产品回归，也没有发现 secret 泄漏或跨用户 RLS 访问。

此前唯一 NO-GO blocker 是 Codex 环境无法通过 SSH 登录现有 Nginx production host。Fairy 已使用既有生产访问方式，从 exact audited application commit 完成 clean build、artifact 校验、备份、目录切换与服务器验证。Codex 没有修改 SSH 配置、没有重新部署，而是从 public internet 独立验证 `https://sipplz.com` 当前服务的 HTML、JavaScript、CSS、favicon 和 Chihuahua GIF 与 audited V0.5.2 build 逐字节一致，并完成核心流程 smoke。

## 2. Release Baseline

| Item | Value |
| --- | --- |
| Branch | `feature/v0.5.2-gift-polish` |
| Package version | `0.5.2` |
| Audited application commit | `ec97fa6ed03674e59f809dae2f2a8c85a1e5455a` |
| Docs attestation commit | `b5ccf79d64edbef5b036cdb6827512b7fb86c9f4` |
| Previous stable baseline | `a59e84e4c77d709e6d7e883f67f7f93abcf95231` / `v0.5.1-rc.2` |
| Node | `v24.18.0` |
| npm | `11.16.0` |
| Vite | `7.3.6` |
| Production target | `https://sipplz.com` |
| Production provider | Nginx static hosting (`nginx/1.26.3`) |
| Production web root | `/usr/share/nginx/html` |
| Supabase mode | Browser publishable key + Anonymous Authentication |
| Required variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Artifact SHA-256 | `0eeaaafcfe023b94b6e530a9feb34c1f348b12020678ad9bf0d00ecaf9ef851d` |

## 3. Scope Freeze

Release Audit 阶段只修改了 package/version metadata、README、CHANGELOG、release notes、tests 中的版本断言和 release report。Release Closeout 只更新 README、release notes 与本报告的真实生产状态。

没有新增或修改：

- Recommendation ranking、weight、filter、weighted random、exploration 或 reroll penalty；
- Catalog 商品、价格、availability、metadata 或 Dog Favorites whitelist；
- restrictions 语义；
- Memory / Feedback 算法与数据 pipeline；
- Chihuahua Companion state、selector、GIF 或产品边界；
- Why Recommendation runtime copy；
- HTML/CSS/UI；
- Supabase schema、migration 或 RLS。

## 4. Repository Audit

V0.5.2 的批准范围包括 UI-B1/B2、UI-B3、UI-B4、Copy-A、Copy-B1/B2、Copy Final、Initial Match Reason Library、Initial Match Copy Polish，以及相应 deterministic tests 与阶段报告。

Repository hygiene 结果：

- `dist` 被忽略，Git 没有跟踪 `dist/*`；
- `.env`、`.env.local`、`.vercel`、screenshots、browser fixtures 和临时脚本未提交；
- 没有 debug fixture、local database 或生成 mapping diff；
- product metadata fields 没有被 copy work 修改；
- Recommendation Engine constants、Memory/Feedback weighting 和 Supabase migrations 未发生意外变化；
- release audit 和 closeout 均通过 `git diff --check`。

## 5. Automated Validation

Clean dependency validation：

```text
npm ci
npm test
npm run build
node scripts/generateCatalogMapping.js
node scripts/analyzePreferenceCalibration.js
node scripts/analyzePreferenceCalibration.js --format json
node scripts/auditRecommendationDistribution.js
npm audit --omit=dev
git diff --check
```

结果：

- tests: **311 / 311 passed**；
- build: PASS，Vite 7.3.6，82 modules；
- catalog mapping: PASS，无生成文件 diff；
- calibration: PASS；
- distribution audit: PASS，仅保留已知 small-pool diagnostics；
- production dependency audit: 0 vulnerabilities；
- lint: Not configured；
- typecheck: Not configured；
- build output: 约 1.3 MB；最大 JS 343,671 bytes，最大 GIF 95,469 bytes；
- 未生成或提交 source map、debug fixture 或异常 artifact。

Fairy 的 detached audited-build 流程也独立得到 311/311 与 build PASS。

## 6. Recommendation Audit

Base candidate counts：

| Entry | Candidates |
| --- | ---: |
| 醒醒脑袋 / Energy | 93 |
| 给自己一点甜 / Comfort | 116 |
| 清爽一下 / Fresh | 106 |
| 暖暖一杯 / Hot | 14 |
| 小狗私藏 | 11 |
| Surprise | 210 |

所有 16 个 available brand 均有候选。严格 caffeine/dairy/low-sugar 组合可能在窄入口得到空池，现有安全 no-candidate notice 会保留在 Restrictions，不会静默放松限制。

Calibration regression：

| Metric | Approved | Final |
| --- | ---: | ---: |
| Wake → Starbucks | 47.31% | 47.31% |
| Fresh → Mixue | 12.04% | 12.04% |
| Comfort → Starbucks | 30.94% | 30.94% |
| Dog Favorites | 1/11 each | 1/11 each |

Deterministic reroll tests 覆盖第一次 roll、连续 reroll、single candidate、two candidates 与 restricted pool；无 crash、无无限重复，current intent 和 evidence-backed Why 均保留。

## 7. Catalog Integrity

| Metric | Count |
| --- | ---: |
| Products | 215 |
| Available | 210 |
| Pending | 5 |
| Brands | 16 |
| Dog Favorites | 11 |
| Recommendation reason assignments | 286 |
| Duplicate IDs | 0 |
| Normalized duplicates | 0 |
| Invalid Dog Favorite IDs | 0 |
| Validation errors | 0 |

Reason keys 保持 215 default、38 refreshing、15 comfort、11 energy、7 dessert。189 个 validation warnings 是已知 unknown/partial restriction metadata；严格限制继续把 unknown 当作不安全，而不是猜测。

## 8. Why Recommendation Audit

最终 active layers：

1. Initial Match：来自用户本轮可见 intent；
2. Product Observation：来自实际商品 evidence；
3. explicit Memory 或严格区分的 behavior-only history；
4. evidence-backed category/tag fallback。

Static/runtime checks：

- Chinese full stop `。`: 0；
- `刚刚`: 0；
- algorithm-report language: 0；
- unsupported Scene inference: 0；
- Companion recommendation ownership in Why: 0；
- Menu Browsing filler in Why: 0；
- Surprise 不伪造 current intent；
- behavior history 不升级为 preference；
- formatter 最多显示两条 reason。

Production public smoke 显示的 representative Why：

- Energy: `想找点精神的，这杯茶感会更明显`；
- Comfort: `想给自己一点甜，这杯偏奶茶一点`；
- Fresh: `想清爽一点的，这杯柠檬酸香会更明显`；
- Hot: `想喝热一点的，这杯可以做热饮`；
- Brand: `想喝Manner Coffee的话，这杯偏咖啡一点`；
- Dog Favorites: `想看看小狗私藏的，这杯偏果茶一点`；
- Surprise: product-only observation，无 current-intent overclaim。

## 9. Companion Boundary Audit

Recommendation candidates 和 weighted selection 在 Companion presentation 之前完成。Companion state、selector、GIF 和 message pools 不参与 candidate filtering、weight adaptation 或 random selection。

Tests 保持 presentation-only boundary 与固定 pool sizes；Initial Match 不读取 Companion message。Production smoke 中“​​小狗说的话”与 Why Recommendation 保持不同职责。

## 10. Memory & Feedback

- explicit preference 来自 `user_preferences`；
- behavior history 来自当前匿名用户自己的 selections；
- Memory adjustment 仍有界并先于 Feedback；
- Feedback 关联同一用户拥有的 selection；
- 两者都不能绕过 restrictions；
- Supabase 不可用时本地推荐仍然可用并展示安全 retry/fallback。

## 11. Security & Privacy

Tracked source 与 production bundle 的 secret scan 未发现 service-role key、`sb_secret`、database password、private key 或 administrator credential。浏览器只使用公开 publishable configuration；本地 `.env` 文件保持 ignored。

Migration/RLS 审计确认 selections、preferences、feedback 采用 ownership policies，Feedback 写入还会验证 referenced selection owner。V0.5.2 没有 schema migration 或 destructive database operation。

## 12. Responsive & Browser QA

Audited exact build 已在 320×568、375×812、390×844、430×932、768×1024、1440×900 完成真实 Browser QA：

| Area | Result |
| --- | --- |
| Home | PASS；320px 单列，341px+ 两列，无 overflow |
| Title | PASS；320px 三行，较宽 viewport 两行，无孤字 |
| Companion | PASS；GIF load/reduced-motion contract 保留 |
| Brand picker | PASS；16 buttons，长品牌名完整 |
| Restrictions | PASS；组合限制与空池 notice 安全 |
| Result / Why | PASS；long content wrap，无裁切 |
| Reroll / thinking | PASS；旧卡隐藏，intent 保留 |
| Memory / onboarding | PASS |
| Confirmation / Feedback | PASS |
| Focus / touch | PASS；关键 controls ≥ 44px |
| Normal-path Console | PASS；0 error，0 warning |

### Physical iPhone Safari

**MANUAL POST-DEPLOY GATE / recommended**

当前环境不能声称真实 iPhone Safari full-checklist PASS。由于 exact production artifact 已通过六个 viewport 的 responsive QA、Fairy production browser smoke 和 Codex public mobile-width smoke，没有 blocker-level evidence，因此这不是 rollback/NO-GO 条件。

建议 Fairy 在方便时检查首次打开、safe area、roll/reroll、Brand、Restrictions、Memory keyboard、Feedback、long Why、refresh/revisit 和 private browsing identity。

## 13. Production Supabase Gate

此前 Production Gate 使用两个 disposable anonymous identities 验证并通过：

- anonymous auth；
- selection write/read own；
- explicit Memory write/read own；
- Feedback write/read own；
- identity B 无法读取 identity A 的 selections/preferences/feedback；
- identity B 无法对 A 的 selection 写 Feedback；
- recommendation pipeline 在写入后正常。

Browser role 没有 DELETE policy，因此保留一组明确标记的最小记录：

`RELEASE_AUDIT_TEST_2026-08-08T16-51-29-564Z`

Closeout 没有重复创建 production data，也没有 destructive cleanup。

## 14. Final Release Gate Matrix

| Gate | Final status |
| --- | --- |
| Tests | PASS — 311/311 |
| Build | PASS |
| Recommendation calibration | PASS |
| Catalog integrity | PASS |
| Candidate safety | PASS |
| Restrictions | PASS |
| Memory | PASS |
| Feedback | PASS |
| Companion boundary | PASS |
| Why Recommendation | PASS |
| Security | PASS |
| Production Supabase | PASS |
| Responsive QA | PASS |
| Public production | PASS |
| Static assets | PASS — byte-identical audited build |
| Production smoke | PASS |
| Rollback | PASS — live directory + archive |
| Physical iPhone Safari | MANUAL POST-DEPLOY GATE / recommended |
| Repository bookkeeping | MANUAL ACTION — non-product gate |

## 15. Issues Found

### BLOCKER

- None. The prior SSH access blocker is resolved by Fairy's completed manual deployment.

### HIGH

- None.

### MEDIUM

- The in-app browser initially reused cached V0.5.1 HTML on the bare URL. A cache-busted fresh navigation loaded V0.5.2 and passed all smoke checks. Public curl and file hashes prove the origin is current, but a previous visitor may briefly need a refresh.

### LOW / post-launch

- 189 products retain known unknown/partial restriction metadata；
- a few brand modes intentionally contain one or two products；
- physical iPhone Safari full checklist remains recommended；
- production Supabase retains the marked audit dataset。

## 16. Fixes Made During Release Audit

No product blocker fix was required. Release-only changes：

- package version normalized to `0.5.2`；
- punctuation regression's package-version assertion synchronized to `0.5.2`；
- README、CHANGELOG、release notes 与 final report updated；
- closeout updated deployment status and independent public evidence。

No product code was changed during closeout.

## 17. Release Commit and Repository Bookkeeping

Audited application/package commit：

`ec97fa6ed03674e59f809dae2f2a8c85a1e5455a`

Docs attestation commit：

`b5ccf79d64edbef5b036cdb6827512b7fb86c9f4`

Repository convention was inspected rather than assumed. Recent releases use feature branch → PR merge to `main` → annotated tag on the resulting merge/release commit. The V0.5.1-rc.2 history includes its final docs audit before tagging. Therefore `v0.5.2` should point to the future `main` merge commit containing the complete V0.5.2 feature history, including the closeout documentation, not directly to either intermediate commit above.

At closeout, refreshed `origin/main` remains `a59e84e...`, the V0.5.2 branch is local-only and `v0.5.2` does not exist. The required `gh` CLI prerequisite for the established PR publication workflow is unavailable in this environment. Push/PR/merge/tag therefore remains a repository bookkeeping manual action and does not change the production GO verdict.

Minimal repository closeout after installing/authenticating `gh`：

```bash
git push -u origin feature/v0.5.2-gift-polish
gh pr create --base main --head feature/v0.5.2-gift-polish --title "feat(v0.5.2): release Gift Polish" --body-file <prepared-pr-body>
# merge through the normal GitHub PR workflow without squash/force
git switch main
git pull --ff-only origin main
git tag -a v0.5.2 -m "V0.5.2 — Gift Polish"
git push origin v0.5.2
```

The tag command must run only after confirming local `main` is the merged V0.5.2 commit.

## 18. Deployment Attestation

| Item | Result |
| --- | --- |
| Provider | Existing Nginx static hosting |
| URL | `https://sipplz.com` |
| Deployment | DEPLOYED |
| Audited commit | `ec97fa6ed03674e59f809dae2f2a8c85a1e5455a` |
| Artifact | `/tmp/sipplz-v0.5.2-dist.tar.gz` |
| Artifact SHA-256 | `0eeaaafcfe023b94b6e530a9feb34c1f348b12020678ad9bf0d00ecaf9ef851d` |
| Web root | `/usr/share/nginx/html` |
| Production assets | `index-DFadc7I5.js`, `index-CGCZvLg_.css` |

### Fairy manual deployment evidence

This evidence was provided by Fairy and is not represented as Codex-executed work：

- detached clean worktree from exact `ec97fa6...`；
- `npm ci`、311/311 tests、Vite build/82 modules PASS；
- artifact SHA-256 identical on Fairy's Mac and production server；
- old production backup, staging extraction, Nginx config validation and production directory swap completed；
- `nginx -t`: syntax is ok / test is successful；
- local HTTP 301 and production HTTPS 200；
- production HTML referenced audited JS/CSS；
- public CSS、JS、`IMG_9232.GIF` returned 200；
- Fairy opened `https://sipplz.com` and confirmed the production page and core flow worked normally。

Codex did not retry/change SSH configuration and did not redeploy.

## 19. Codex Public Production Verification and Smoke

### HTTP and assets

Independent no-SSH verification：

- `http://sipplz.com/` → HTTP 301，`Location: https://sipplz.com/`；
- `https://sipplz.com/` → HTTP 200，server `nginx/1.26.3`；
- public HTML references `/assets/index-DFadc7I5.js` and `/assets/index-CGCZvLg_.css`；
- JS 200 / 343,671 bytes；
- CSS 200 / 31,221 bytes；
- `/chihuahua/IMG_9232.GIF` 200 / 39,484 bytes；
- `/favicon.svg` 200；
- public files are byte-identical to the local audited build。

| File | SHA-256 |
| --- | --- |
| `index.html` | `b344b9c061a9d9a35eec76def845e633089b60ebbed97e0582937e181645eda1` |
| `index-DFadc7I5.js` | `b61e7f78060f224b9d6eb9fb077e61287663650a60ef0042aa2ed83ed34d9410` |
| `index-CGCZvLg_.css` | `92211f82b0c6efdfe1f1a196ea40a2eee77ce78e146972e6b08092744c6c8284` |
| `IMG_9232.GIF` | `79063efeab222e98487f114727d52caea57383f52f40e7cfdad831b26d334bec` |
| `favicon.svg` | `745801006e44d7b6857fb8243f9738632325f7a214531348b0fa9c98f5d95c39` |

### Core browser smoke

Using a fresh cache-busted production navigation at 390×844, Codex verified：

- Home: six entries，Companion images loaded，overflow 0；
- Energy、Comfort、Fresh、Hot: valid Result and correct Initial Match Why；
- Brand: 16 brands，Manner result and brand Initial Match；
- Dog Favorites: valid result and Dog-favorite Initial Match；
- Surprise: product-only evidence，no invented intent；
- Restrictions: no-caffeine Energy stayed safely on Restrictions with approved no-candidate notice；
- reroll: thinking state hid old card，then returned a new product/reason；
- Why Recommendation: no old preference-overclaim copy on the fresh V0.5.2 runtime；
- Console: 0 errors，0 warnings；
- observed horizontal overflow: 0。

Memory、Feedback、anonymous selection writes and RLS isolation retain the earlier Production Supabase PASS. Closeout intentionally did not create redundant production records.

## 20. Rollback

Fairy attested both production-side rollback layers exist and should be retained：

- live directory rollback: `/usr/share/nginx/html-pre-v0.5.2-live`；
- archive: `/root/sipplz-backups/sipplz-pre-v0.5.2-20260809-022602.tar.gz`。

The verified Git/build rollback baseline remains：

- tag: `v0.5.1-rc.2`；
- commit: `a59e84e4c77d709e6d7e883f67f7f93abcf95231`；
- old production artifacts were previously byte-matched to a clean build of that commit。

V0.5.2 has no database migration, so rollback is a static directory/artifact rollback followed by HTTP/assets/core-flow/Console smoke. Do not delete the backups yet and do not hot-patch production in place.

## 21. Post-launch Backlog and Remaining Manual Checks

Only non-blocking follow-up remains：

1. complete physical iPhone Safari checklist when convenient；
2. finish repository push/PR/merge/annotated-tag bookkeeping；
3. retain both production backups for an appropriate observation window；
4. optionally remove the marked Supabase audit records through an authorized administrative process；
5. consider explicit HTML revalidation/cache headers during a future operations maintenance window if stale repeat-visitor HTML is observed；
6. enrich verified restriction metadata only in a future catalog maintenance cycle。

No new product-development phase is required for release closeout.
