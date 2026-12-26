# CampusRelay Web

CampusRelay 网页管理端，基于 **Vue 3 + TypeScript + Vite**。最新发布：**v1.2.2**。

生产站点：<https://cr.orlyn.top>。已接入 CampusRelayServer 的真实 API 与 Cookie 会话，不使用演示数据。

## 已实现功能

| 模块 | 说明 |
| :--- | :--- |
| 登录与会话 | 账号密码登录、14 天服务端会话、按角色进入工作台、多校切换、退出 |
| 学校注册码可见性 | 登录用户在侧栏看到当前学校注册码；服务器管理员及以上可在「学校管理」查看所有学校注册码 |
| 深色模式 | 按本地时间自动切换：07:00–16:59 浅色，其余时间深色 |
| 教师注册 | 公开注册页，只输入学校注册码，无需学校名称；自动激活或等待审核 |
| 学校注册 | 填写学校和管理员信息，选择省/市/区县自动带出邮编；审核通过后生成学校注册码 |
| 总览 | 按当前身份加载真实学校、账号、审核、班级和设备统计 |
| 学校管理 | 最高管理员或服务器管理员创建、编辑、停用或删除学校；删除要求该学校已删除全部班级，随后清理已软删除班级的残留消息/投递/设备绑定；支持 TEST-xxxxxxxx 测试学校注册码 |
| 学校管理员 | 最高管理员或服务器管理员统一添加、修改、删除各校学校管理员；每所学校至少保留一名 |
| 审核中心 | 教师注册与学校注册申请审核，可填写拒绝原因 |
| 账号管理 | 查看账号与学校角色，按服务器管理员 / 学校管理员 / 普通用户筛选并启用或停用普通账号 |
| 服务器管理员 | 仅最高管理员可见；添加新账号或提升已有账号，也可移除服务器管理员 |
| 班级管理 | 所有管理员可直接新建、编辑、停用、删除班级；删除会解绑设备并停止投递。网页新建班级后客户端填写同名班级（忽略大小写）会自动对应；每班仅允许一台有效绑定设备，被占用时提示“该班级已被占用” |
| 设备管理 | 学校管理员可查看设备列表/在线状态、解绑和删除设备；**有效学校成员（含普通教师）也可进入设备管理，但只显示安装码卡片，只能生成和复制一次性安装码**；设备列表、绑定/解绑、删除、诊断仍仅学校管理员可用。安装码为 6 位字母数字混合、不区分大小写、网页大写显示、15 分钟有效且仅可使用一次 |
| 消息中心 | 登录后的默认页面；按普通/重要/紧急通知等级发送消息，支持发送人名称历史，查看历史记录和投递状态（已送达 / 已确认）；超过 45 天的消息记录自动清理 |
| 操作审计日志 | 记录管理员对学校、班级、设备、消息、账号、管理员和注册审核的操作；平台管理员可看全部，学校管理员仅看当前学校，支持类别/关键词筛选 |
| 诊断日志 | 查看当前学校设备最近上报的客户端版本、在线状态、设备与班级信息和运行日志；客户端连接/配置/定时自动上传，也可手动上传 |
| 更新日志 | 自带 `/changelog` 页面，自动汇总 CampusRelayClient、CampusRelayServer、CampusRelayWeb 三个仓库的 GitHub Releases |
| 系统设置 | 当前账号、所属学校切换、服务与 PostgreSQL 状态；显示的 CampusRelay Web 版本从 `package.json` 读取（当前 1.2.2） |

最高管理员可在「服务器管理员」页面添加、移除服务器管理员，并自动拥有服务器管理员和学校管理员的全部权限。最高管理员和服务器管理员可在顶部「学校工作台」选择任意启用的学校，使用班级、设备与消息功能。

## 角色与权限

| 角色 | 权限 |
| :--- | :--- |
| 最高管理员 | 所有业务权限；添加、移除服务器管理员 |
| 服务器管理员 | 所有学校的学校管理权限；审核学校注册；不能管理服务器管理员 |
| 学校管理员 | 只管理本校教师、班级、设备、消息和成员 |
| 普通学校成员（教师、学生） | 使用本校班级与消息；有效学校成员可以进入「设备管理」生成一次性设备安装码，但不能查看设备列表、绑定/解绑、删除设备或查看诊断 |

管理员权限仅限 CampusRelay 平台业务，不包括 Linux、Nginx、Cloudflare 或数据库底层权限。登录、注册及管理页面已适配手机宽度，表格在窄屏内可横向滚动。

## 技术栈

| 依赖 | 版本 |
| :--- | :--- |
| Vue | ^3.5 |
| TypeScript | ~6.0 |
| Vite | ^8.3 |
| vue-tsc | ^3.3 |
| Node.js | 22 LTS 或更高 |

## 快速开始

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
└── package.json       # version 是系统设置页显示的 Web 版本来源
```

## 发布

生产站点为 <https://cr.orlyn.top>，由 Nginx 托管 `dist/` 静态产物，并把后端路径反代到 FastAPI（`127.0.0.1:8101`）。

- 在 CampusRelayServer 仓库手动运行 GitHub Actions 的 `Deploy Website` 工作流，会拉取本仓库最新 `main`、构建并发布。
- 网页端上线后按约定在 CampusRelayWeb 创建/更新 GitHub Release。
- 系统设置的版本号直接读取本仓库 `package.json` 的 `version`，修改时同步 `package-lock.json` 的两处根版本。

## 相关仓库与站点

- [CampusRelayServer](https://github.com/CampusRelay/CampusRelayServer) — 后端 API
- [CampusRelayClient](https://github.com/CampusRelay/CampusRelayClient) — Windows 教室客户端（v1.2.3）
- [CampusRelayDocs](https://github.com/CampusRelay/CampusRelayDocs) — 文档中心（https://docs.orlyn.top）
- [客户端下载中心](https://download.orlyn.top) — 自动同步最新客户端 Release
- [CampusRelay/.github](https://github.com/CampusRelay/.github) — 组织主页与公开配置

## 更新日志发布约定

网页端「更新日志」页（`/changelog`）会自动读取 CampusRelayClient、CampusRelayServer、CampusRelayWeb 的 GitHub Releases。

- 每次网页端更新上线后，必须为 CampusRelayWeb 创建或更新 GitHub Release。
- 网页端 Release 标题写「CampusRelay 网页端 vX.Y.Z」，Notes 写用户可见的变更。
- 同一版本继续修改时更新原 Release Notes，不遗漏；后端和客户端也各自提交对应仓库的 Release。
- 示例：`gh release create vX.Y.Z -R CampusRelay/CampusRelayWeb --target main --title "CampusRelay 网页端 vX.Y.Z" --notes-file notes.md`。

## 客户端下载中心

- 下载站：<https://download.orlyn.top>（最新版、安装步骤、SHA-256、多个下载线路）。
- 下载站每 15 分钟自动检查 CampusRelayClient 最新 Release，并比对 manifest 的 tag + SHA-256；有变化才更新 `releases.json` 与下载文件。
- 客户端更新会优先选择本站直链，并测速使用 GitHub 官方与可用镜像线路；失败自动切换。

## 版本号约定

- 三端各自在 GitHub Releases 上标记版本；当前：Server **v1.2.2**、Web **v1.2.2**、Client **v1.2.3**。
- Web 版本唯一来源为 `package.json`（并同步 `package-lock.json`），系统设置页读取它显示；发版时先改版本，再部署并创建/更新对应的 GitHub Release。

## 参与贡献

CampusRelay 正在招募早期贡献者，前端、后端、设计、测试和文档都欢迎。方向与申请方式见
[招贤纳士](https://github.com/CampusRelay/.github/blob/main/JOIN_US.md)。

## 许可

[GPL-3.0](LICENSE)
