# Changelog

本文件记录 `random-milktea` 的重要版本变化。版本发布前的候选改动保留在
`Unreleased`，创建正式 release 时再移动到对应版本。

## [Unreleased]

暂无待发布变更。

## [0.2.1] - 2026-07-27

### Release hardening

- 补充 V0.2.1 production release checklist；
- 增加 Vercel 与 Cloudflare Pages 双入口部署文档；
- 收紧测试扫描范围，只运行主项目 `tests/`；
- 完善环境变量、部署状态、安全边界和已知限制说明；
- 扩充 `.gitignore`，覆盖 Vercel、Cloudflare 和本地环境文件。
- 使用线上静态资源指纹确认 production 与 release build 一致。

## [0.2.0] - 2026-07-25

### Added

- 基于真实商品数据和 personal preference profile 的推荐系统；
- 目标与限制条件筛选、weighted random、reroll diversity 和 exploration；
- 可解释推荐理由；
- Supabase Anonymous Authentication；
- `public.selections` migration、RLS 和云端提交；
- 提交加载、重复点击防护、失败重试和成功确认；
- Vercel production deployment；
- Cloudflare Pages mirror deployment preparation；
- Node.js 内置测试覆盖推荐、认证、数据质量和提交服务。

### Security

- 前端只使用 Supabase publishable key；
- RLS 只允许 authenticated 用户插入自己的 selection；
- 不向普通前端用户开放 selections 全表读取、更新或删除；
- 生产诊断不包含匿名 user id、Supabase URL、key 或 payload。
