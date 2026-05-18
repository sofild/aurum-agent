# Aurum-Agent

> A universal open-source AI Agent system supporting both CLI and Web modes, compatible with multiple LLM providers, and featuring a Skill extension ecosystem.

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-blue.svg)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Aurum-Agent is a **lightweight, extensible** general-purpose AI Agent framework that lets you quickly set up your own AI Agent development environment.

[中文 README →](README.md)

## ✨ Features

- 🤖 **Multi-LLM Provider Support** — Anthropic Claude, OpenAI GPT, Azure OpenAI, DeepSeek, and local/Ollama-compatible endpoints, all switchable
- 💻 **Dual Mode** — CLI interactive chat + Web UI, both available out of the box
- 🔌 **Skill Extension System** — Install third-party skills via `npx skills add`, auto-discover from `.agent`, `skills`, and `.trae/skills` directories
- 🛠️ **Built-in Core Tools** — File read/write/search, HTTP requests, web scraping, Bash command execution
- 📡 **Streaming Output** — Real-time SSE streaming, Web UI displays the thinking process
- ⚙️ **YAML Configuration** — Environment variable interpolation, flexible multi-environment configuration
- 🧪 **Native TypeScript** — Full type definitions with strict type checking
- 🎯 **Harness Engineering Architecture** — Designed following industry best practices

## 📦 Architecture Overview

```
aurum-agent/
├── src/
│   ├── agent/           # Agent core loop
│   ├── llm/            # LLM client abstraction + multi-provider implementations
│   ├── tools/          # Tool registry + built-in tool implementations
│   ├── skills/         # Skill discovery and loading module
│   ├── config/         # Configuration loader (YAML + env vars)
│   ├── web/            # Web server + UI
│   └── cli.ts          # CLI entry point
├── config/
│   └── settings.yaml   # Main configuration file
├── skills/             # Project-level custom skills (.agent takes priority)
├── .agent/             # Third-party skills installed via npx skills add
└── tests/              # Unit tests
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18.0+
- npm / yarn / pnpm

### Installation

```bash
git clone https://github.com/sofild/aurum-agent.git
cd aurum-agent
npm install
```

### Configuration

```bash
cp .env.example .env
# Edit .env and fill in your API key
```

**`.env` example:**
```env
# LLM Configuration
LLM_PROVIDER=deepseek
LLM_MODEL=deepseek-chat
LLM_API_KEY=your-api-key-here
LLM_BASE_URL=https://api.deepseek.com

# Agent Configuration
AGENT_NAME=Aurum-Agent
AGENT_MAX_TURNS=50
```

### Build

```bash
npm run build
```

### CLI Mode

```bash
# List installed skills
npm run cli skills

# Start interactive chat
npm run cli chat

# Single task execution
npm run cli run "Analyze the code structure of src/agent/core.ts"

# Streaming output
npm run cli run "Write a quicksort algorithm" -- --stream
```

### Web Mode

```bash
npm run start:web
```

Open your browser and visit `http://localhost:3000` to use the Web UI.

## 🧩 Skill Extensions

Aurum-Agent supports extending capabilities through Skills. After installing a skill via `npx skills add <url> --skill <name>`, the Agent automatically discovers and loads it from these locations:

| Search Path | Description |
|-------------|-------------|
| `.agent/skills/` | Project-installed skills, default location of `npx skills add` |
| `.agent/` | Direct installation to `.agent` root |
| `skills/` | Project-bundled skills |
| `.trae/skills/` | Trae IDE built-in skills |

After discovery:
1. All installed skill names and descriptions are injected into the system prompt
2. The Agent can load any skill's full content on demand via the `use_skill` tool

**Example:**
- This project ships with the `self-improving-agent` skill for continuous learning and improvement

## 🔧 Supported LLM Providers

| Provider | Description | Config Example |
|----------|-------------|----------------|
| **Anthropic Claude** | Claude 3 series | `provider: anthropic` |
| **OpenAI GPT** | GPT-3.5 / GPT-4 / GPT-4o | `provider: openai` |
| **Azure OpenAI** | Azure-hosted OpenAI | `provider: azure` |
| **DeepSeek** | DeepSeek Chat / DeepSeek V3 | `provider: deepseek` |
| **Local / Ollama** | Self-hosted, OpenAI API compatible | `provider: local` + `base_url` |

## 📖 API

### REST API

- `GET /api/health` — Health check
- `GET /api/config` — Get current configuration
- `GET /api/skills` — List loaded skills
- `POST /api/sessions` — Create a new session
- `GET /api/sessions/:id/messages` — Get session messages
- `DELETE /api/sessions/:id` — Delete a session
- `POST /api/sessions/:id/chat` — Send a chat message

### WebSocket

- `init` — Initialize a session
- `chat` — Send a chat message (streaming output)
- `reset` — Reset a session

## 🧪 Testing

```bash
npm run test
npm run typecheck
```

## 📝 Project Structure Guidelines

This project follows the structure conventions recommended by [agent-harness-engineer](https://github.com/sofild/agent-harness-engineer):

| Directory | Type | Description |
|-----------|------|-------------|
| `src/` | Core Framework | Agent framework code, overwritten on upgrades |
| `config/` | User Config | Fully modifiable |
| `.agent/` | Third-party Skills | Install location of `npx skills add` |
| `skills/` | User Extensions | Custom skill directory |
| `tests/` | Test Code | User tests |

## 🤝 Contributing

Issues and Pull Requests are welcome!

## 📄 License

MIT License — see [LICENSE](LICENSE) for details

## 🙏 Acknowledgements

This project was developed under the guidance of [agent-harness-engineer](https://github.com/sofild/agent-harness-engineer) — a huge thanks to the author for sharing excellent Agent architecture practices.

If you're looking to build your own Agent system from scratch, give this skill a try:

👉 **[https://github.com/sofild/agent-harness-engineer](https://github.com/sofild/agent-harness-engineer)**