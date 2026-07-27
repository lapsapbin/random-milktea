# V0.2.1 Release Hardening Checklist

目标版本：`v0.2.1`
当前状态：**Released — production baseline 已确认**

本文档用于完成 `random-milktea` V0.2.1 的发布验收。勾选项只代表已经可以从当前 repository 验证的状态；涉及云端 Dashboard、真实网络或生产数据的项目必须人工复核。

## Deployment status

| 组件 | 当前状态 | 地址或说明 |
| --- | --- | --- |
| Vercel production | 已部署 | <https://random-milktea.vercel.app> |
| Cloudflare Pages mirror | 已部署，待记录最终 URL | 在 Cloudflare Dashboard 核对 `*.pages.dev` production URL |
| Supabase Auth | 已配置 | Anonymous Sign In |
| Supabase Database | 已配置 | `public.selections` + insert-only RLS |
| Git release | 已建立本地基线 | annotated `v0.2.1` tag；remote push 需单独执行 |

## Repository and build

- [x] 使用 Vite + Vanilla JavaScript；
- [x] `package.json` 与 lockfile 版本为 `0.2.1`；
- [x] `npm install` 可完成；
- [x] `npm test` 仅扫描主项目 `tests/*.test.js`；
- [x] `npm run build` 输出 `dist`；
- [x] `dist/index.html` 存在；
- [x] 项目不依赖浏览器路由或 SPA fallback；
- [x] 生产依赖只有 `@supabase/supabase-js`；
- [x] `.env.example` 不包含真实值；
- [x] `.gitignore` 覆盖 `node_modules`、`dist` 和本地部署状态；
- [ ] 确认所有计划发布的文件已经 commit；
- [ ] 确认 `git status` 在发布前为空；
- [ ] 确认 GitHub `main` 与本地 release commit 一致。

## Environment configuration

### Required frontend variables

- [x] 源码只读取 `VITE_SUPABASE_URL`；
- [x] 源码只读取 `VITE_SUPABASE_PUBLISHABLE_KEY`；
- [x] 没有硬编码真实 Supabase URL 或 key；
- [ ] Vercel Production 已核对两个变量；
- [ ] Cloudflare Pages Production 已核对两个变量；
- [ ] 需要云端测试时，Preview 环境已配置对应变量；
- [ ] 修改变量后已经重新部署对应平台。

`VITE_` 变量会进入浏览器构建产物，只能放置允许公开的 Supabase project URL 和 publishable key。不得放置 `service_role`、private key 或其他服务器密钥。

## Supabase status

- [x] client 通过 `import.meta.env` 初始化；
- [x] 缺少配置时不会导致整个页面白屏；
- [x] Anonymous Auth 支持恢复已有 session；
- [x] 没有 session 时自动创建匿名用户；
- [x] selection payload 使用当前匿名 `user.id`；
- [x] `public.selections` migration 已纳入 repository；
- [x] RLS policy 要求 `user_id = auth.uid()`；
- [x] 前端没有 SELECT、UPDATE 或 DELETE 全表权限；
- [x] submission error 会向 UI 抛出并允许重试；
- [x] in-flight Promise 防止并发重复 insert；
- [ ] 在 Supabase Dashboard 复核 Anonymous Sign In 仍为启用；
- [ ] 在 SQL Editor 或 Table Editor 复核 table、constraint、grant 和 policy；
- [ ] 从两个生产入口分别完成一次真实 insert。

## Security checklist

- [x] 未发现 `service_role` key；
- [x] 未发现 hardcoded secret、private key 或真实 `.env` 内容；
- [x] 未发现生产逻辑依赖 localhost；
- [x] 测试中的 localhost 和 mock client 不进入生产执行路径；
- [x] 生产诊断不暴露 user id、URL、key、payload 或原始错误；
- [x] 错误日志不主动输出 selection payload；
- [x] 没有新增外部 API、后台服务或管理权限；
- [ ] 确认 Git history 中没有曾经提交的真实密钥；
- [ ] 确认 Vercel 与 Cloudflare 项目成员权限；
- [ ] 确认 Supabase Dashboard 成员和 API key 管理权限；
- [ ] 检查生产浏览器 Network/Console 不包含意外敏感信息。

## Manual production verification

分别在 Vercel 和 Cloudflare Pages production URL 执行：

1. 使用全新或无 session 的浏览器打开首页；
2. 确认页面没有白屏或明显 JavaScript error；
3. 选择一个 goal；
4. 勾选至少一个 restriction；
5. 生成推荐并确认推荐理由；
6. 点击“再 Roll 一次”，确认页面正常更新；
7. 点击“就这个”；
8. 确认提交期间按钮禁用且只发出一次 insert；
9. 确认成功后进入 confirmation 页面；
10. 在 Supabase Table Editor 核对 selection 的 user、product、goal、restrictions 和 roll count；
11. 断网或阻止 Supabase 请求，确认出现可重试提示且不会误进入成功页；
12. 在 375px、390px 和 430px 宽度检查横向溢出与安全区域。

中国大陆访问验收还应覆盖至少一个移动网络和一个宽带网络，并分别记录 DNS、静态资源、Supabase Auth 和 insert 是否成功。

## Known limitations

- personal preference profile 是静态配置，不会自动学习；
- 商品价格、库存和部分配方 metadata 不是官方实时数据；
- 匿名身份依赖浏览器 session，清除浏览器数据后可能创建新用户；
- 前端不提供历史记录、反馈、管理员后台或通知；
- selections 对普通前端用户保持 insert-only；
- Cloudflare Pages mirror 不保证所有中国大陆运营商和地区稳定访问；
- 静态页面可访问不代表 Supabase Auth 与 Database 请求一定可达；
- 尚未建立完整的浏览器端到端 CI 测试；
- 当前 repository 的应用位于 `Desktop/random_milktea` 子目录，两个部署平台都需要正确设置 Root Directory。

## Release approval

- [x] `npm test` 通过；
- [x] `npm run build` 通过；
- [x] `git diff --check` 通过；
- [ ] Vercel smoke test 通过；
- [ ] Cloudflare Pages smoke test 通过；
- [ ] Supabase insert 在两个入口均通过；
- [x] CHANGELOG 的 `Unreleased` 内容已确认；
- [x] `release-notes-v0.2.1.md` 已确认；
- [ ] release commit 已 push；
- [ ] 获得人工发布批准。

本地 annotated `v0.2.1` tag 用于标记已确认的 production baseline。release commit、tag 和 GitHub Release 的远端发布仍需单独执行。
