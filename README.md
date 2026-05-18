# Aurum-Agent

> 一款通用开源 AI Agent 系统，支持 CLI 和 Web 双模式，兼容多 LLM 供应商，支持 Skill 扩展体系。

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-blue.svg)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Aurum-Agent 是一个**轻量、可扩展**的通用 AI Agent 框架，让你快速搭建自己的 AI Agent 开发环境。

[English README →](README.en.md)

## ✨ 特性

- 🤖 **多 LLM 供应商支持** — Anthropic Claude、OpenAI GPT、Azure OpenAI、DeepSeek、本地/Ollama 兼容端点，可切换
- 💻 **双运行模式** — 命令行交互式聊天 + Web UI 双端可用
- 🔌 **Skill 扩展体系** — 通过 `npx skills add` 安装第三方技能，自动发现 `.agent`、`skills`、`.trae/skills` 目录
- 🛠️ **内置核心工具** — 文件读写搜索、HTTP 请求、网页抓取、Bash 命令执行
- 📡 **流式输出** — 支持 SSE 流式响应，Web UI 实时显示思考过程
- ⚙️ **YAML 配置** — 环境变量插值，多环境灵活配置
- 🧪 **TypeScript 原生** — 完整类型定义，严格类型检查
- 🎯 **基于 Harness Engineering 架构** — 遵循行业最佳实践设计

## 📦 架构概述

```
aurum-agent/
├── src/
│   ├── agent/           # Agent 核心循环
│   ├── llm/            # LLM 客户端抽象 + 多供应商实现
│   ├── tools/          # 工具注册表 + 内置工具实现
│   ├── skills/         # Skill 发现与加载模块
│   ├── config/         # 配置加载（YAML + 环境变量）
│   ├── web/            # Web 服务器 + UI
│   └── cli.ts          # CLI 入口
├── config/
│   └── settings.yaml   # 主配置文件
├── skills/             # 项目级自定义 skills（.agent 优先）
├── .agent/             # npx skills add 安装的第三方 skills
└── tests/              # 单元测试
```

## 🚀 快速开始

### 前置要求

- Node.js 18.0+
- npm / yarn / pnpm

### 安装

```bash
git clone https://github.com/sofild/aurum-agent.git
cd aurum-agent
npm install
```

### 配置

```bash
cp .env.example .env
# 编辑 .env，填入你的 API Key
```

**`.env` 示例：**
```env
# LLM 配置
LLM_PROVIDER=deepseek
LLM_MODEL=deepseek-chat
LLM_API_KEY=your-api-key-here
LLM_BASE_URL=https://api.deepseek.com

# Agent 配置
AGENT_NAME=Aurum-Agent
AGENT_MAX_TURNS=50
```

### 编译

```bash
npm run build
```

### 使用 CLI 模式

```bash
# 列出已安装的 skills
npm run cli skills

# 启动交互式聊天
npm run cli chat

# 单次执行任务
npm run cli run "帮我分析一下 src/agent/core.ts 文件的结构"

# 流式输出
npm run cli run "写一个快速排序算法" -- --stream
```

### 使用 Web 模式

```bash
npm run start:web
```

打开浏览器访问 `http://localhost:3000` 即可使用 Web UI。

## 🧩 Skill 扩展

Aurum-Agent 支持通过 Skill 扩展能力。使用 `npx skills add <url> --skill <name>` 安装后，Agent 会自动从以下位置发现并加载：

| 搜索路径 | 说明 |
|---------|------|
| `.agent/skills/` | 项目级安装的 skills，`npx skills add` 默认位置 |
| `.agent/` | 直接安装到 .agent 根目录 |
| `skills/` | 项目自带的 skills |
| `.trae/skills/` | Trae IDE 内置 skills |

发现后：
1. 在 system prompt 注入所有已安装 skill 的名称和描述
2. Agent 可通过 `use_skill` 工具按需加载完整内容

**示例：**
- 当前项目已内置 `self-improving-agent` skill 用于持续学习改进

## 🔧 支持的 LLM 供应商

| 供应商 | 说明 | 配置示例 |
|--------|------|----------|
| **Anthropic Claude** | Claude 3 系列 | `provider: anthropic` |
| **OpenAI GPT** | GPT-3.5 / GPT-4 / GPT-4o | `provider: openai` |
| **Azure OpenAI** | Azure 托管 OpenAI | `provider: azure` |
| **DeepSeek** | DeepSeek Chat / DeepSeek V3 | `provider: deepseek` |
| **Local / Ollama** | 本地部署，兼容 OpenAI API | `provider: local` + `base_url` |

## 📖 API

### REST API

- `GET /api/health` — 健康检查
- `GET /api/config` — 获取当前配置信息
- `GET /api/skills` — 列出已加载的 skills
- `POST /api/sessions` — 创建新会话
- `GET /api/sessions/:id/messages` — 获取会话消息
- `DELETE /api/sessions/:id` — 删除会话
- `POST /api/sessions/:id/chat` — 发送消息

### WebSocket

- `init` — 初始化会话
- `chat` — 发送聊天消息（流式输出）
- `reset` — 重置会话

## 🧪 测试

```bash
npm run test
npm run typecheck
```

## 📝 项目结构规范

遵循 [agent-harness-engineer](https://github.com/sofild/agent-harness-engineer) 推荐的项目结构规范：

| 目录 | 类型 | 说明 |
|------|------|------|
| `src/` | 核心框架 | Agent 框架代码，升级时覆盖 |
| `config/` | 用户配置 | 完全可修改 |
| `.agent/` | 第三方 skills | npx skills add 安装位置 |
| `skills/` | 用户扩展 | 自定义 skill 目录 |
| `tests/` | 测试代码 | 用户测试 |

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License — 详见 [LICENSE](LICENSE)

## 🙏 致谢

本项目基于 [agent-harness-engineer](https://github.com/sofild/agent-harness-engineer) 指导开发，感谢作者分享优秀的 Agent 架构实践。

如果你也想从零搭建自己的 Agent 系统，不妨试试这个 skill：

👉 **[https://github.com/sofild/agent-harness-engineer](https://github.com/sofild/agent-harness-engineer)**
