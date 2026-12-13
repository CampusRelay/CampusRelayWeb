# CampusRelay Web

CampusRelay 的 Web 管理端，基于 **Vue 3 + TypeScript + Vite**。

> **当前状态：界面原型。** 总览与学校管理已具备完整交互，数据来自前端演示数据，**尚未接入后端 API**；班级、设备、消息、成员与系统设置目前为占位页面。

## 功能进度

| 模块 | 状态 | 说明 |
| :--- | :--- | :--- |
| 总览 | 🧪 原型 | 统计卡片、近期动态、快捷入口 |
| 学校管理 | 🧪 原型 | 列表、搜索、状态筛选、新增 / 编辑 / 删除（内存数据） |
| 班级管理 | ⏳ 占位 | 计划接入 `/school/classrooms` |
| 设备管理 | ⏳ 占位 | 计划接入 `/school/devices` |
| 消息中心 | ⏳ 占位 | 计划接入班级消息与投递记录 |
| 成员管理 | ⏳ 占位 | 计划接入班级成员与入班审批 |
| 系统设置 | ⏳ 占位 | — |

## 技术栈

| 依赖 | 版本 |
| :--- | :--- |
| Vue | ^3.5 |
| TypeScript | ~6.0 |
| Vite | ^8.3 |
| vue-tsc | ^3.3 |

## 快速开始

需要 Node.js（建议 22 LTS 或更高版本）与 npm。

```bash
npm install
npm run dev
```

开发服务器默认运行在 <http://localhost:5173>。

其他命令：

```bash
npm run build    # 类型检查 + 生产构建，输出到 dist/
npm run preview  # 本地预览构建产物
```

## 目录结构

```text
CampusRelayWeb/
├── src/
│   ├── App.vue           # 管理端整体布局与页面（当前为原型实现）
│   ├── main.ts           # 应用入口
│   ├── style.css         # 全局样式
│   ├── components/       # 组件
│   └── assets/           # 图片等静态资源
├── index.html
├── vite.config.ts
├── tsconfig*.json
└── package.json
```

## 与后端联调

1. 按 [CampusRelayServer 的说明](https://github.com/CampusRelay/CampusRelayServer#本地开发windows-powershell) 在 `localhost:8000` 启动 API；
2. 启动本项目的开发服务器，默认地址为 `http://localhost:5173`；
3. 接口文档：<http://localhost:8000/docs>。

后端会话 Cookie 使用 **HttpOnly + SameSite=Strict**，因此前后端要使用同一个主机名：

- ✅ `http://localhost:5173` → `http://localhost:8000`
- ❌ `http://localhost:5173` → `http://127.0.0.1:8000`

混用 `localhost` 与 `127.0.0.1` 会被视为跨站，登录 Cookie 不会随请求发送。跨源请求需要显式携带凭据：

```ts
fetch('http://localhost:8000/auth/me', { credentials: 'include' })
```

当前仓库尚未引入 HTTP 客户端或状态管理库。接入时建议新增 `src/api/`，统一封装请求、错误处理与类型定义。

## 相关仓库

- [CampusRelayServer](https://github.com/CampusRelay/CampusRelayServer) — 后端 API
- [CampusRelayClient](https://github.com/CampusRelay/CampusRelayClient) — 教室客户端（规划中）

## 参与贡献

CampusRelay 正在招募早期贡献者，前端、后端、设计、测试与文档都欢迎。方向与申请方式见
[招贤纳士](https://github.com/CampusRelay/.github/blob/main/JOIN_US.md)。

## 许可

[GPL-3.0](LICENSE)
