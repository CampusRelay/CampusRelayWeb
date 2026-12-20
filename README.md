# CampusRelay Web

CampusRelay（校讯桥）Web 管理端，基于 **Vue 3 + TypeScript + Vite**。

现已接入 CampusRelayServer 的真实 API 与 Cookie 会话，不再使用演示数据。

## 已实现功能

| 模块 | 说明 |
| :--- | :--- |
| 登录与会话 | 账号密码登录、服务端会话（14 天）、按角色进入工作台、退出 |
| 学校注册码可见性 | 所有登录用户在侧栏直接看到当前学校注册码；服务器管理员及以上可在「学校管理」查看所有学校注册码 |
| 深色模式 | 按本地时间自动切换：07:00–16:59 浅色，其余时间深色 |
| 教师注册 | 公开注册页，只输入学校注册码，无需学校名称；自动激活或等待审核 |
| 学校注册 | 注册页双入口之一；填写学校和管理员信息，选择省/市/区县自动带出邮编（不可修改），审核通过后按 `SCH-区县邮编+2位顺序号` 生成注册码 |
| 总览 | 按当前身份加载真实学校、账号、审核、班级和设备统计 |
| 学校管理 | 最高管理员或服务器管理员创建、编辑、停用或删除学校，管理学校注册码；添加/编辑时可勾选为测试学校，注册码格式为 TEST-xxxxxxxx（后 8 位字母或数字可由管理员自定义） |
| 学校管理员 | 最高管理员或服务器管理员可统一添加、修改、删除各校的学校管理员；每所学校至少保留一名 |
| 审核中心 | 教师注册与学校注册申请审核，可填写拒绝原因 |
| 账号管理 | 查看账号与学校角色，可按服务器管理员 / 学校管理员（仅 admin）/ 普通用户三类筛选并启用或停用普通账号；学校 owner 与最高管理员只显示在全部中 |
| 服务器管理员 | 仅最高管理员可见；添加新账号或提升已有账号，也可移除服务器管理员 |
| 班级管理 | 所有管理员（最高管理员、服务器管理员、学校 owner/admin）可直接新建、编辑、停用、删除班级；教师及其他角色只读查看。删除会解绑设备并停止投递，客户端重新提交学校/班级配置后恢复；网页新建班级后客户端填写同名班级（忽略大小写）会自动对应，每班仅允许一台有效绑定设备，被占用时提示“该班级已被占用” |
| 设备管理 | 不展示设备 ID 或序列号，不提供手动登记；客户端连接后服务器自动生成设备身份并随配置加入班级，显示在线状态并每 10 秒刷新 |
| 消息中心 | 登录后的默认页面；按普通/重要/紧急通知等级发送消息，发送前必须核对确认并等待 1 秒；可填写发送人名称（默认账号显示名，历史名称按账号记忆并显示下拉候选）；客户端通知标题显示“发送人 - 标题（通知等级）”；查看历史记录和投递状态；超过 45 天的消息记录自动清理 |
| 操作审计日志 | 记录管理员对学校、班级、设备、消息、账号、管理员和注册审核的操作；平台管理员可看全部，学校管理员仅看当前学校，支持类别/关键词筛选 |
| 诊断日志 | 查看当前学校设备最近上报的客户端版本、在线状态、设备与班级信息和运行日志；客户端连接/配置/定时自动上传，也可手动上传 |
| 系统设置 | 当前账号、所属学校切换、服务与 PostgreSQL 状态 |

最高管理员可在「服务器管理员」页面添加、移除服务器管理员，并自动拥有服务器管理员和学校管理员的全部权限。最高管理员和服务器管理员可在顶部「学校工作台」选择任意启用的学校，使用班级、设备与消息功能。

## 管理员层级

| 层级 | 权限 |
| :--- | :--- |
| 最高管理员 | 所有业务权限；添加、移除服务器管理员 |
| 服务器管理员 | 所有学校的学校管理权限；审核学校注册；不能管理服务器管理员 |
| 学校管理员 | 只管理本校教师、班级、设备和消息 |

管理员权限仅限 CampusRelay 平台业务，不包括 Linux、Nginx、Cloudflare 或数据库底层权限。登录、注册及全部管理页面已适配手机宽度，表格在窄屏内可横向滚动。

## 技术栈

| 依赖 | 版本 |
| :--- | :--- |
| Vue | ^3.5 |
| TypeScript | ~6.0 |
| Vite | ^8.3 |
| vue-tsc | ^3.3 |

## 本地开发

需要 Node.js 22 LTS 或更高版本、npm，以及已启动的 [CampusRelayServer](https://github.com/CampusRelay/CampusRelayServer)（默认 `http://127.0.0.1:8000`）。

```powershell
npm ci
npm run dev
```

访问 <http://127.0.0.1:5173>。Vite 会把 `/api`、`/auth`、`/school`、`/platform` 等后端路径代理到 8000 端口，页面与接口保持同源；请勿混用 `localhost` 和 `127.0.0.1`，否则登录 Cookie 不会生效。

```powershell
npm run build    # 类型检查 + 生产构建，输出到 dist/
npm run preview  # 本地预览构建产物
```

## 目录结构

```text
CampusRelayWeb/
├── src/
│   ├── api/            # 类型化接口封装、统一错误处理
│   ├── components/     # 管理布局、弹窗、提示、确认对话框
│   ├── composables/    # 全局提示条
│   ├── router/         # 路由和登录/角色守卫
│   ├── stores/         # 会话、学校状态
│   ├── views/          # 各个业务页面
│   ├── App.vue
│   ├── main.ts
│   └── style.css
├── index.html
├── vite.config.ts
└── package.json
```

## 发布

生产站点为 <https://cr.orlyn.top>，由 Nginx 直接托管 `dist/` 静态产物，并把后端路径反代到 FastAPI（`127.0.0.1:8101`）。后端 API 文档位于 <https://cr.orlyn.top/docs>。

## 相关仓库

- [CampusRelayServer](https://github.com/CampusRelay/CampusRelayServer) — 后端 API
- [CampusRelayClient](https://github.com/CampusRelay/CampusRelayClient) — 教室客户端（规划中）

## 参与贡献

CampusRelay 正在招募早期贡献者，前端、后端、设计、测试与文档都欢迎。方向与申请方式见
[招贤纳士](https://github.com/CampusRelay/.github/blob/main/JOIN_US.md)。

## 许可

[GPL-3.0](LICENSE)

## 更新日志发布约定

网页端「更新日志」页（`/changelog`）会自动读取 CampusRelayClient、CampusRelayServer、CampusRelayWeb 的 GitHub Releases。

- 每次网页端更新上线后，也必须为 CampusRelayWeb 创建或更新 GitHub Release。
- 网页端 Release 标题写「CampusRelay 网页端 vX.Y.Z」，Notes 写用户可见的变更。
- 同一版本继续修改时更新原 Release Notes，不遗漏；后端和客户端也各自提交对应仓库的 Release。
- 示例：`gh release create vX.Y.Z -R CampusRelay/CampusRelayWeb --target main --title "CampusRelay 网页端 vX.Y.Z" --notes-file notes.md`。

## 客户端下载中心

- 下载站：`https://download.orlyn.top`（最新版、安装步骤、SHA-256、多个下载线路）。
- 客户端更新会优先选择本站直链，并测速使用 GitHub 官方与可用镜像线路；失败自动切换。

## 版本号约定

- 重要功能更新：客户端 `主.次.修订` 的次版本 +1，修订归零（例如 `1.0.3` → `1.1.0`）。
- 后端/网页端小修小补：在现有版本后追加 5 位提交 SHA，例如 `1.0.8.<5位sha>`。
