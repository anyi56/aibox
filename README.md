# 🤖 AIBox — Dify 智能助手

> 基于 [Dify](https://dify.ai) 对话型应用 API 构建的现代化 AI 聊天机器人 Web 应用。

AIBox 是一个开箱即用的前端聊天界面，对接 Dify 平台的对话型应用，提供流畅的流式对话体验与完整的会话管理能力。只需配置你的 Dify API Key，即可拥有一个功能完备的 AI 助手 Web 应用。

---

## ✨ 功能特性

### 💬 核心对话
- **流式输出**：基于 SSE（Server-Sent Events）实时逐字呈现回复，体验流畅
- **Markdown 渲染**：支持代码块、表格、列表、链接等完整 Markdown 语法
- **思考过程**：自动识别并折叠模型的 `<think>` 推理块，可展开查看

### 📋 会话管理
- **会话列表**：侧边栏展示所有历史会话，按最近活跃排序
- **新建对话**：一键开启全新对话
- **切换会话**：点击即可切换，自动加载对应历史消息
- **重命名 / 删除**：支持对会话进行重命名和删除操作

### 🎯 交互能力
- **停止生成**：流式过程中可随时中断，无需等待
- **消息反馈**：点赞 👍 / 点踩 👎 / 撤销，帮助优化模型表现
- **推荐问题**：获取下一轮推荐问题，引导深入对话（需 Dify 应用侧开启）
- **文件上传**：支持图片 / 文档上传，实现多模态对话

### 🎨 界面设计
- 简洁现代的 UI 风格
- 响应式布局，适配不同屏幕
- 用户 / 助手消息分左右气泡，视觉清晰
- 加载动画与打字光标，反馈即时

---

## 🛠️ 技术栈

| 技术 | 用途 |
|------|------|
| [React 18](https://react.dev) | UI 框架 |
| [Vite 5](https://vite.dev) | 构建工具 + 开发服务器 |
| [react-markdown](https://github.com/remarkjs/react-markdown) | Markdown 渲染 |
| [remark-gfm](https://github.com/remarkjs/remark-gfm) | GitHub Flavored Markdown 支持 |
| Vite Dev Server Proxy | API 代理转发 + 服务端注入鉴权头 |

---

## 🚀 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装与运行

```bash
# 1. 克隆仓库
git clone git@github.com:anyi56/aibox.git
cd aibox

# 2. 安装依赖
npm install

# 3. 配置 API Key
cp .env.example .env
# 编辑 .env，填入你的 Dify API Key

# 4. 启动开发服务器
npm run dev
```

打开浏览器访问 **http://localhost:5173** 即可使用。

### 获取 Dify API Key

1. 登录 [Dify 云端](https://cloud.dify.ai)（或自部署实例）
2. 进入你的对话型应用 → 「访问 API」
3. 在页面右上角复制你的 API Key（格式：`app-xxxxxxxx`）

---

## ⚙️ 配置说明

### 环境变量

在项目根目录创建 `.env` 文件（参考 `.env.example`）：

```env
DIFY_API_KEY=app-你的API密钥
```

### API 代理机制

`vite.config.js` 中配置了开发代理：

- 前端请求 `/dify-api/*`
- 代理转发到 `https://api.dify.ai/v1/*`
- **在服务端注入** `Authorization: Bearer <API_KEY>` 请求头

这样设计的好处：
- ✅ 避免 CORS 跨域问题
- ✅ API Key 不进入前端代码 bundle，不暴露给用户
- ✅ 切换应用只需修改 `.env`，无需改动代码

> 如需对接自部署的 Dify 实例，修改 `vite.config.js` 中代理的 `target` 为你的实例地址即可。

---

## 📡 已对接的 Dify API

| 功能 | 方法 | 路径 |
|------|------|------|
| 发送对话消息（流式） | `POST` | `/chat-messages` |
| 停止生成 | `POST` | `/chat-messages/{task_id}/stop` |
| 会话列表 | `GET` | `/conversations` |
| 消息历史 | `GET` | `/messages` |
| 会话重命名 | `POST` | `/conversations/{conversation_id}/name` |
| 删除会话 | `DELETE` | `/conversations/{conversation_id}` |
| 消息反馈 | `POST` | `/messages/{message_id}/feedbacks` |
| 文件上传 | `POST` | `/files/upload` |
| 推荐问题 | `GET` | `/messages/{message_id}/suggested` |

---

## 📁 项目结构

```
aibox/
├── index.html               # HTML 入口
├── vite.config.js           # Vite 配置 + Dify API 代理
├── .env.example             # 环境变量示例
├── .env                     # 环境变量（不提交，需自行创建）
├── package.json
├── README.md
├── public/
│   └── favicon.svg          # 站点图标
└── src/
    ├── main.jsx             # 应用入口
    ├── App.jsx              # 应用主体与状态管理
    ├── index.css            # 全局样式
    ├── api/
    │   └── dify.js          # Dify API 客户端封装（9 个接口）
    └── components/
        ├── Sidebar.jsx      # 会话侧边栏（列表/新建/重命名/删除）
        ├── ChatView.jsx     # 聊天主区（消息流/输入框/文件上传/停止）
        └── MessageBubble.jsx# 消息气泡（Markdown/思考块/反馈/推荐）
```

---

## 📦 构建与部署

### 构建生产版本

```bash
npm run build
```

构建产物输出到 `dist/` 目录。

### 部署说明

开发环境通过 Vite 代理注入 API Key。**生产部署时**，建议使用 Nginx 等反向代理：

```nginx
location /dify-api/ {
    proxy_pass https://api.dify.ai/v1/;
    proxy_set_header Authorization "Bearer app-你的API密钥";
    proxy_set_header Host api.dify.ai;
    # SSE 流式支持
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 300s;
}
```

这样可以确保 API Key 不暴露在前端代码中。

> ⚠️ **安全提示**：切勿将包含真实 API Key 的 `.env` 文件提交到 Git 仓库。本项目已将 `.env` 加入 `.gitignore`。

---

## 🔧 自定义

| 需求 | 修改位置 |
|------|---------|
| 修改应用名称 / 品牌色 | `src/index.css` 中的 CSS 变量、`src/components/Sidebar.jsx` |
| 对接自部署 Dify | `vite.config.js` 代理 `target` |
| 调整会话列表数量 | `src/App.jsx` 中 `listConversations({ limit })` |
| 修改默认用户标识 | `src/api/dify.js` 中 `getUser()` |

---

## 📄 开源协议

本项目仅供学习交流使用。

---

## 🙏 致谢

- [Dify](https://dify.ai) — 开源的 LLM 应用开发平台
- [React](https://react.dev) — UI 框架
- [Vite](https://vite.dev) — 下一代前端构建工具
