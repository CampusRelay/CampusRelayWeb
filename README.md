# CampusRelay Web

CampusRelay（校讯桥）Web 管理端，基于 **Vue 3 + TypeScript + Vite**。

现已接入 CampusRelayServer 的真实 API 与 Cookie 会话，不再使用演示数据。

## 已实现功能

| 模块 | 说明 |
| :--- | :--- |
| 登录与会话 | 账号密码登录、服务端会话、按角色进入工作台、退出 |
| 教师注册 | 公开注册页，使用学校名称和 6 位教师注册码；自动激活或等待平台审核 |
| 总览 | 按当前身份加载真实学校、账号、审核、班级和设备统计 |
| 学校管理 | 平台管理员创建、编辑、停用或删除学校 |
| 教师注册码 | 平台管理员生成、重置、撤销注册码；明文只展示一次并支持复制 |
| 审核中心 | 教师注册与班级创建申请审核，可填写拒绝原因 |
| 账号管理 | 平台管理员查看账号、学校角色并启用或停用账号 |
| 班级管理 | 班级列表、创建申请、编辑名称与年级、停用；教师只能看到自己任教的班级 |
| 设备管理 | 学校管理员登记设备、绑定班级、解绑，并在解绑后重新绑定 |
| 消息中心 | 选择班级发送消息，查看历史记录和投递状态 |
| 成员管理 | 查看班级成员、添加或停用成员，审核学生/家长的入班申请 |
| 系统设置 | 当前账号、所属学校切换、服务与 PostgreSQL 状态 |

平台管理员可在顶部的「学校工作台」选择任意启用的学校，使用班级、设备、消息和成员管理功能。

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
