# Cloudflare Pages Deployment Guide

本文档说明如何为 `random-milktea` 创建 Cloudflare Pages 镜像部署，同时保留现有 Vercel + Supabase 架构。

Cloudflare Pages 只托管 Vite 生成的静态前端。推荐逻辑仍在浏览器本地运行，匿名认证和选择记录仍由原 Supabase 项目提供。

## 兼容性结论

当前项目无需修改代码即可部署到 Cloudflare Pages：

| 检查项 | 当前实现 | Cloudflare Pages 配置 |
| --- | --- | --- |
| 应用类型 | Vite + Vanilla JavaScript | 静态站点 |
| 依赖安装 | `npm install` | Pages 自动安装，或按 lockfile 安装 |
| 构建命令 | `npm run build` | `npm run build` |
| 输出目录 | `dist` | `dist` |
| 浏览器路由 | 无 | 不需要 SPA redirect 配置 |
| 服务端代码 | 无 | 不需要 Pages Functions |
| Supabase 配置 | `import.meta.env` | 构建环境变量注入 |

Vite 会在构建时读取所有 `VITE_` 环境变量。Cloudflare Pages 在执行 `npm run build` 前注入项目环境变量，因此不需要 `.env` 文件，也不需要修改 Supabase client。

## 前置条件

- Cloudflare account；
- 已推送到 GitHub 的 repository；
- Cloudflare GitHub App 对目标 repository 的读取权限；
- 已启用 Anonymous Sign In 的 Supabase 项目；
- 已应用 `public.selections` migration 和 RLS policy；
- Supabase project URL；
- Supabase 前端 publishable key。

不要使用 Supabase `service_role` key、secret key 或任何服务器密钥。

## 1. 创建 Cloudflare Pages 项目

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)；
2. 打开 **Workers & Pages**；
3. 选择 **Create application**；
4. 选择 **Pages**；
5. 选择 **Import an existing Git repository**；
6. 连接 GitHub，或选择已经连接的 GitHub account；
7. 选择包含 `random-milktea` 的 repository；
8. 选择 **Begin setup**。

Cloudflare Pages 的 Git integration 会在 production branch 更新时自动部署，并可为其他分支或 Pull Request 创建 preview deployment。

> Git integration 项目创建后不能直接切换为 Direct Upload 项目。当前方案明确使用 GitHub 自动部署。

## 2. 配置 GitHub 权限

授权 Cloudflare GitHub App 时，建议只允许它访问需要部署的 repository，不要无必要地授权所有 repositories。

如果 Pages 无法列出或拉取 repository：

1. 检查 GitHub 的 Cloudflare Pages App installation；
2. 确认目标 repository 在允许范围内；
3. repository 属于 organization 时，确认 organization 已批准该 App；
4. 返回 Cloudflare Dashboard 重新选择 repository。

## 3. 配置构建

当前 Git repository 的应用位于 `Desktop/random_milktea` 子目录。Pages 创建页面中填写：

```text
Project name: random-milktea（或另一个未占用名称）
Production branch: main
Root directory (advanced): Desktop/random_milktea
Build command: npm run build
Build output directory: dist
```

Framework preset 可以选择 Vite（如果当前 Dashboard 提供），也可以不使用 preset 并手动填写上述构建参数。真正决定构建行为的是 build command 和 output directory。

`dist` 相对于 Root directory，不要填写 repository 根目录下的绝对路径。

### Node.js 版本

Cloudflare Pages Build System v3 默认提供 Node.js 22，与当前 Vite 7 构建要求兼容。

为了减少未来构建镜像更新带来的差异，可以在 Pages 的构建环境中额外设置：

```text
NODE_VERSION=22
```

这是可选的构建运行时设置，不是应用密钥，也不需要加入本地 `.env.example`。

## 4. 配置环境变量

在首次部署的构建配置中，或项目创建后的 **Settings → Environment variables** 中添加：

```text
VITE_SUPABASE_URL=<Supabase project URL>
VITE_SUPABASE_PUBLISHABLE_KEY=<Supabase publishable key>
```

配置原则：

- Production 环境必须填写两个变量；
- Preview 环境需要测试匿名认证和云端提交时，也应填写；
- 只使用前端 publishable key；
- 不要上传本地 `.env`；
- 不要把真实值写入 Git、README、构建日志或截图；
- 修改环境变量后重新部署，因为 Vite 在构建期间写入 `VITE_` 配置。

当前源码读取方式：

```js
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
```

代码中没有硬编码 Supabase URL 或真实 key。

## 5. 执行首次部署

1. 确认 production branch、Root directory、build command 和 output directory；
2. 确认 Production 环境变量已经保存；
3. 选择 **Save and Deploy**；
4. 在 build log 中确认依赖安装成功；
5. 确认 `npm run build` 退出码为 `0`；
6. 确认 Pages 发布 `dist`；
7. 记录生成的 `*.pages.dev` URL。

后续向 production branch 推送 commit 时，Cloudflare Pages 会自动构建和部署。其他分支可生成独立 preview URL，不影响 production。

## Production Deployment Checklist

### Build

- [ ] GitHub repository 包含最新 release 文件；
- [ ] Production branch 为 `main`；
- [ ] Root directory 为 `Desktop/random_milktea`；
- [ ] Build System 使用 v3；
- [ ] Build command 为 `npm run build`；
- [ ] Build output directory 为 `dist`；
- [ ] Build log 无 install 或 Vite 错误；
- [ ] `dist/index.html` 已发布。

### Environment and security

- [ ] `VITE_SUPABASE_URL` 已配置；
- [ ] `VITE_SUPABASE_PUBLISHABLE_KEY` 已配置；
- [ ] 未配置 `service_role` 或其他服务器密钥；
- [ ] Supabase Anonymous Sign In 已启用；
- [ ] `public.selections` migration 已应用；
- [ ] RLS 仍只允许用户插入自己的记录；
- [ ] Production 与 Preview 变量范围符合预期。

### User journey

- [ ] 首页可正常加载；
- [ ] 四个页面状态可以切换；
- [ ] goal 与 restrictions 能生成推荐；
- [ ] “再 Roll 一次”正常；
- [ ] 推荐解释正常显示；
- [ ] 匿名 session 可以创建或恢复；
- [ ] “就这个”只创建一条 selection；
- [ ] 提交成功后进入确认页；
- [ ] 断网或 Supabase 错误时显示可重试提示；
- [ ] 手机宽度无明显横向溢出；
- [ ] 浏览器控制台无明显 JavaScript 错误。

### Mainland China access validation

- [ ] 使用至少一个中国大陆移动网络测试 `*.pages.dev`；
- [ ] 使用至少一个中国大陆宽带网络测试；
- [ ] 分别检查 DNS、HTML、JavaScript 和 CSS 加载；
- [ ] 验证 Supabase Anonymous Auth 请求可以完成；
- [ ] 验证 Supabase selection insert 可以完成；
- [ ] 与现有 Vercel URL 对比首屏加载和提交稳定性；
- [ ] 记录运营商、地区、时间和失败阶段。

Cloudflare Pages mirror 增加了部署入口和供应商冗余，但不能保证所有中国大陆地区、运营商或网络环境下都稳定可用。静态页面可访问也不代表 Supabase Auth 和 Database 请求一定可达，因此必须测试完整用户旅程。

## 回滚与故障处理

- 构建失败：先检查 Root directory、Node.js 版本和 build log；
- 页面 404：确认输出目录是 `dist` 且其中存在顶层 `index.html`；
- 页面打开但云端不可用：检查两个 `VITE_SUPABASE_*` 变量并重新部署；
- 匿名登录失败：检查 Supabase Anonymous Sign In 和浏览器网络请求；
- insert 失败：检查匿名 user id、migration 和 RLS policy；
- 新 deployment 异常：在 Cloudflare Pages Deployments 中回滚到上一个成功版本；
- Git 自动部署需要暂停时：在 Pages 的 branch control 中关闭 production 或 preview 自动部署。

## 参考文档

- [Cloudflare Pages: Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/)
- [Cloudflare Pages: Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Cloudflare Pages: Vite guide](https://developers.cloudflare.com/pages/framework-guides/deploy-a-vite3-project/)
- [Cloudflare Pages: Build image](https://developers.cloudflare.com/pages/configuration/build-image/)
