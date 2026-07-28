# V0.3.0 Personal Memory Release Checklist

目标版本：`v0.3.0`

当前状态：**Release candidate — 尚未 merge 或部署**

本清单区分 repository 自动验证与必须在 Supabase、真实浏览器和生产网络中
完成的人工验证。勾选项只代表当前代码仓库能够确认的结果。

## Release scope

- [x] Personal Memory additive migration；
- [x] `memoryService` 数据访问层；
- [x] 可跳过的匿名 onboarding；
- [x] 有上限的 Memory 推荐权重影响；
- [x] 用户可见的“我的口味”、历史和规则趋势；
- [x] 无 Memory 时保持 V0.2.1 推荐行为；
- [x] 移动端安全 UUID fallback；
- [x] 未重写 `recommendation.js` 核心算法；
- [x] 未修改商品数据。

## Git and version

- [x] 开发分支为 `feature/v0.3.0-personal-memory`；
- [x] `v0.2.1` baseline tag 存在；
- [x] V0.3.0 代码未 merge 到 `main`；
- [x] `package.json` 和 lockfile 版本为 `0.3.0`；
- [x] CHANGELOG 包含 V0.3.0；
- [x] README 包含 V0.3.0 架构与数据库说明；
- [ ] Release preparation changes 已 commit；
- [ ] Feature branch 与远端同步；
- [ ] 合并前工作区 clean；
- [ ] 本地 `main` 与目标 remote baseline 的分叉已处理；
- [ ] 创建 `v0.3.0` tag；
- [ ] 创建 GitHub Release。

## Database migration

按顺序应用：

```text
supabase/migrations/create_selections_table.sql
supabase/migrations/20260727_create_personal_memory.sql
```

- [x] migration 为 additive，不删除或改写现有 selection 数据；
- [x] `user_preferences.user_id` 一名用户一行；
- [x] `selection_feedback.selection_id` 一次选择一行；
- [x] sweetness、temperature、sentiment 和 version 具有约束；
- [x] updated-at triggers 已包含；
- [x] 新表启用 RLS；
- [x] preferences 与 feedback 只允许本人 SELECT/INSERT/UPDATE；
- [x] feedback 写入校验关联 selection ownership；
- [x] selections 只增加本人 SELECT policy，不改变原 INSERT policy；
- [ ] 确认部署工具能够识别 Personal Memory migration 文件；
- [ ] 在 staging 应用 migration；
- [ ] 使用两个匿名用户验证 RLS 隔离；
- [ ] 验证已有 selections 数据仍可读取；
- [ ] 验证已有 selection insert 流程不受影响；
- [ ] 在 production 应用 migration；
- [ ] 记录 production migration 执行时间与负责人。

## Automated validation

- [x] Node.js 内置测试覆盖 Memory service、adapter、onboarding、UI
  presentation、导航、migration contract 和 UUID fallback；
- [x] `npm test` 最终通过（65/65）；
- [x] `npm run build` 最终通过；
- [x] `git diff --check` 最终通过；
- [ ] `git diff --check main...HEAD` 最终通过；
- [ ] production build 不包含真实 `.env` 或服务器密钥。

## Functional smoke test

分别验证全新匿名用户和已有 V0.2.1 匿名用户：

- [ ] 首页无需 onboarding 即可继续 Roll；
- [ ] onboarding 可以保存 categories、taste、sweetness 和 temperature；
- [ ] onboarding 可以跳过；
- [ ] 未保存草稿在返回首页后仍保留；
- [ ] 已保存 preferences 在刷新页面后恢复；
- [ ] Memory bonus 会轻量影响权重；
- [ ] 当前 restrictions 始终高于 Memory；
- [ ] “我的口味”正确展示 preferences；
- [ ] 最近选择展示名称、品牌和时间；
- [ ] 数据足够时显示可解释趋势；
- [ ] 无 preferences 或 history 时显示空状态；
- [ ] Memory 查询失败时原推荐流程仍可用；
- [ ] selection submission 成功；
- [ ] 没有 `crypto.randomUUID()` 的移动环境仍可提交；
- [ ] 快速连续点击不会产生重复 selection。

## Mobile and production verification

- [ ] iPhone Safari HTTPS；
- [ ] Android Chrome HTTPS；
- [ ] 局域网 HTTP 移动测试；
- [ ] 微信内置浏览器；
- [ ] 375px、390px 和 430px 无横向溢出；
- [ ] Tencent Cloud / Nginx production；
- [ ] Vercel 或 Cloudflare mirror（如仍启用）；
- [ ] Supabase Anonymous Auth、preferences、history 和 insert 均可达；
- [ ] 浏览器 Console 没有未处理异常；
- [ ] Network 不暴露 private key、service role 或敏感 payload。

## Known limitations

- 匿名 Memory 与浏览器中的 Supabase session 绑定；
- 清除浏览器数据后可能得到新的匿名身份；
- Memory 只使用显式偏好和简单历史计数，不自动学习；
- feedback 表已预留，但 V0.3.0 没有 liked/disliked 控件；
- 没有跨设备同步、注册账号、管理员后台或通知；
- 商品价格、供应情况和部分配方 metadata 不是实时数据；
- 中国大陆不同网络对 Supabase 的可达性仍需单独验证。

## Release approval

- [ ] 数据库 migration 与 RLS 人工验收完成；
- [ ] 真实移动端 smoke test 完成；
- [ ] release commit 已审核；
- [ ] feature branch 获得 merge 批准；
- [ ] 部署顺序和回滚负责人已确认；
- [ ] V0.3.0 production 验收完成。
