# random-milktea V0.2 Release Notes

发布日期：2026-07-25  
版本主题：**Anonymous Cloud Submission**

## Release Summary

V0.2 将 `random-milktea` 从本地推荐 Demo 升级为可以在生产环境使用的完整匿名云端流程。用户无需注册即可获得个性化推荐，并在确认后将选择安全地写入 Supabase。

本版本保持 Vite + Vanilla JavaScript 架构，没有引入前端框架、路由库或状态管理库。

## V0.2 新增功能

### 匿名身份

- 集成 Supabase JavaScript client；
- 应用启动时自动恢复已有匿名 session；
- 无 session 时自动执行 Anonymous Sign In；
- 认证失败时保留本地推荐能力。

### 云端选择记录

- 新增 `public.selections` PostgreSQL table migration；
- 保存匿名用户、商品、点单方式、目标、限制条件、推荐模式和 Roll 次数；
- 使用 Row Level Security 限制用户只能插入自己的记录；
- 前端保持 insert-only，不开放全表读取、修改或删除。

### 生产发布

- 完成 Vercel production 环境配置；
- 使用 Vercel 构建环境注入 Supabase publishable 配置；
- 正式域名：<https://random-milktea.vercel.app>；
- 验证生产构建和匿名云端提交链路。

### 用户体验

- 提交期间显示加载状态和可访问的状态提示；
- 按钮禁用与服务层 in-flight Promise 共同防止重复提交；
- 成功后显示确认状态和轻量动画；
- 网络、认证和云端错误使用更明确的可重试文案；
- “为什么推荐它”使用更自然的个性化表达；
- 优化窄屏结果卡片布局。

### 生产诊断

- 新增轻量诊断快照；
- 可观察认证状态、提交状态和运行环境；
- 不暴露匿名 user id、Supabase URL、key、payload 或原始错误对象。

## 技术改进

- 将 Supabase client、匿名认证和 selection submission 分离为独立模块；
- 使用 `selectionService` 保持提交调用方稳定；
- 客户端生成 selection UUID，从而在 insert-only RLS 下无需追加 SELECT；
- 提交错误继续向调用方抛出，不静默失败；
- 为并发重复提交复用同一个 Promise；
- 使用 Node.js 内置 test runner，未增加测试框架依赖；
- 增加认证、数据质量、推荐分布、解释、诊断和云端提交服务测试；
- 保持推荐计算在浏览器本地完成，不依赖外部推荐 API。

## 已解决问题

- 解决固定模拟提交无法形成真实数据闭环的问题；
- 解决用户连续点击可能创建重复选择记录的问题；
- 解决提交期间缺少明确反馈的问题；
- 解决云端失败后按钮不可清晰重试的问题；
- 解决成功前提前进入确认页的问题；
- 解决推荐理由偏算法化、缺少个性化表达的问题；
- 解决生产诊断可能泄露身份或配置细节的风险；
- 完成 Vercel 子目录项目的 production 构建与部署配置。

## 已知限制

- 当前没有管理员后台或面向用户的历史记录页面；
- RLS 暂不向前端开放 SELECT、UPDATE 或 DELETE；
- personal preference profile 是静态配置，不会自动学习；
- 商品价格、库存和配方不是品牌官方实时数据；
- 部分奶感和配方 metadata 仍需人工核验；
- 匿名身份与当前浏览器 session 关联，清除浏览器数据后可能创建新身份；
- 应用只确认一个主杯，不处理凑单、通知或自动下单；
- 当前测试重点为模块和服务逻辑，尚未建立完整的生产端到端测试流水线。

## Upgrade Notes

从 V0.1 升级时需要：

1. 安装 `@supabase/supabase-js`；
2. 配置 `VITE_SUPABASE_URL`；
3. 配置 `VITE_SUPABASE_PUBLISHABLE_KEY`；
4. 在 Supabase 应用 `create_selections_table.sql` migration；
5. 启用 Supabase Anonymous Sign In；
6. 在 Vercel Production 环境配置相同的前端变量并重新部署。

不要在浏览器或 Vercel 前端环境中使用 Supabase `service_role` key。

