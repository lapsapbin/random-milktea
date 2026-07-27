# random-milktea V0.2.1 Release Notes

状态：**Release candidate**  
版本主题：**Release Hardening**

## Release Summary

V0.2.1 是一个不增加业务功能的稳定性与发布整理版本。推荐算法、商品数据、用户流程、Supabase schema 和 UI 设计均保持不变。

本版本的目标是让现有 V0.2 功能具备更清晰的生产边界、仓库卫生、双入口部署说明和可重复执行的发布检查流程。

## Hardening changes

- 将测试命令限定为主项目 `tests/*.test.js`，避免意外嵌套工作区被重复扫描；
- 扩充 `.gitignore`，覆盖环境文件、构建产物、Vercel 和 Cloudflare 本地状态；
- 增加 V0.2.1 production release checklist；
- 增加结构化 `CHANGELOG.md`；
- 完善 README 的项目架构、本地开发、环境配置、Supabase、双平台部署和路线图；
- 补充 Cloudflare Pages mirror 部署和中国大陆网络人工验收指南；
- 明确 production diagnostics、publishable key 与服务器密钥之间的安全边界；
- 核对生产依赖，仅保留 `@supabase/supabase-js`。

## Validation baseline

发布候选需要同时满足：

```text
npm test
npm run build
git diff --check
```

自动化测试覆盖匿名认证、商品数据质量、推荐权重与分布、推荐解释、提交 payload、Supabase error 和重复提交防护。

## Deployment status

- Vercel 继续作为当前主生产入口；
- Cloudflare Pages 作为附加 production mirror；
- 两个入口使用同一份 Vite 构建和同一个 Supabase 项目；
- 本版本不修改任何 Vercel 或 Supabase schema 配置。

## Known limitations

- Cloudflare Pages mirror 不保证所有中国大陆网络稳定访问；
- Supabase Auth 和 Database 仍需要独立测试可达性；
- personal preference profile 不会自动学习；
- 商品价格、库存和部分配方 metadata 不是实时数据；
- 没有用户历史、管理员后台、通知或完整端到端 CI；
- 创建正式 tag 前仍需完成两个入口的人工 smoke test 和 Supabase insert 核对。

## Release procedure

1. 完成 `release-checklist-v0.2.1.md`；
2. 检查所有计划发布的文件；
3. 提交并 push release commit；
4. 核对 Vercel 与 Cloudflare Pages production；
5. 核对两个入口产生的 Supabase selection；
6. 人工批准后再创建 `v0.2.1` tag 和 GitHub Release。

本阶段不创建 tag。

