# ClawIDE Documentation

> Complete reference for ClawIDE — a browser-based IDE for creating, configuring, testing, and deploying OpenClaw AI agents.

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Getting Started](#2-getting-started)
3. [Architecture](#3-architecture)
4. [Authentication](#4-authentication)
5. [Agent System](#5-agent-system)
6. [Tools Reference](#6-tools-reference)
7. [Channels](#7-channels)
8. [BYOK (Bring Your Own Key)](#8-byok-bring-your-own-key)
9. [API Reference](#9-api-reference)
10. [Database Schema](#10-database-schema)
11. [WebSocket](#11-websocket)
12. [Scheduler System](#12-scheduler-system)
13. [Pricing & Plans](#13-pricing--plans)
14. [Coming Soon Features](#14-coming-soon-features)
15. [Security](#15-security)
16. [Design System](#16-design-system)
17. [Deployment](#17-deployment)

---

## 1. Introduction

### What is ClawIDE?

ClawIDE is a production-ready, browser-based IDE platform for creating, configuring, testing, and deploying OpenClaw AI agents. It mirrors OpenClaw's full capabilities in a browser runtime — no local install, no terminal setup required.

Users can build autonomous AI agents with 13+ real tools, deploy them across 12+ messaging channels, and manage everything from a single dashboard.

### Project Overview

- Full in-browser agent runtime with function calling, multi-turn conversations, and tool execution
- 5-step agent creation wizard with templates
- Real-time WebSocket log streaming
- Visual workflow editor (React Flow)
- BYOK support for 11 AI providers
- Persistent memory, scheduled tasks, file operations, email, and more
- Multi-channel deployment: Telegram, Discord, Slack, WebChat, and more

### Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript + TailwindCSS + Shadcn/ui + Framer Motion |
| Backend | Express.js 5 + TypeScript |
| Database | PostgreSQL via Drizzle ORM |
| Authentication | Privy (email + Solana wallets) |
| Payments | Stripe (planned — checkout sessions + webhooks) |
| AI | OpenAI API (managed) + BYOK for all providers |
| Real-time | WebSocket for log streaming |
| Encryption | AES-256-GCM for stored API keys |
| Routing | wouter (frontend), Express (backend) |
| State | TanStack Query v5 |
| Charts | Recharts |
| Workflow Editor | @xyflow/react (React Flow) |

---

## 2. Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL database
- npm

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `SESSION_SECRET` | Yes | Used for encryption fallback key |
| `VITE_PRIVY_APP_ID` | Yes | Privy application ID (also used client-side) |
| `PRIVY_APP_SECRET` | Yes | Privy server-side secret |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | Yes | OpenAI API key for managed (ClawIDE API) mode |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | No | Custom OpenAI base URL |
| `STRIPE_SECRET_KEY` | No | Stripe secret key (optional, for future billing) |
| `STRIPE_WEBHOOK_SECRET` | No | Stripe webhook signing secret (optional) |
| `ENCRYPTION_KEY` | No | Custom encryption key (falls back to `SESSION_SECRET`) |

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/clawid.git
cd clawid

# Install dependencies
npm install

# Push database schema
npm run db:push

# Start development server
npm run dev
```

### Running Locally

```bash
# Development (hot reload)
npm run dev

# Production build
npm run build

# Start production server
npm run start

# Type checking
npm run check

# Push schema changes to database
npm run db:push
```

The application runs on port **5000** by default. Vite serves the frontend and Express handles API routes on the same port.

---

## 3. Architecture

### Overview

ClawIDE follows a full-stack JavaScript architecture with a clear separation between frontend, backend, and shared code.

```
clawid/
├── client/                    # Frontend (React + Vite)
│   ├── index.html             # HTML entry point
│   ├── public/                # Static assets (favicon, logo)
│   └── src/
│       ├── App.tsx            # Router + layout (PrivyProvider wraps everything)
│       ├── main.tsx           # React entry point
│       ├── index.css          # Dark theme, glassmorphism, animations
│       ├── components/
│       │   ├── app-sidebar.tsx          # Navigation sidebar with profile footer
│       │   ├── notification-center.tsx  # Bell icon notification dropdown
│       │   ├── onboarding-tour.tsx      # 4-step guided walkthrough
│       │   └── ui/                      # Shadcn/ui components
│       ├── hooks/
│       │   ├── use-auth.ts              # Privy auth hook (JWT-based)
│       │   └── use-agent-logs.ts        # WebSocket log streaming hook
│       ├── lib/
│       │   ├── queryClient.ts           # TanStack Query + Privy JWT auth headers
│       │   ├── auth-utils.ts            # Auth utility functions
│       │   └── utils.ts                 # General utility functions
│       └── pages/
│           ├── landing.tsx              # Public landing page
│           ├── dashboard.tsx            # Agent overview + live metrics
│           ├── create-agent.tsx         # 5-step agent creation wizard
│           ├── agent-dashboard.tsx      # Single agent management
│           ├── web-console.tsx          # Standalone webchat console
│           ├── skill-graph.tsx          # Visual workflow editor (React Flow)
│           ├── api-keys.tsx             # BYOK API key management
│           ├── usage.tsx                # Usage stats + billing
│           └── not-found.tsx            # 404 page
├── server/
│   ├── index.ts               # Express server entry
│   ├── routes.ts              # All API routes
│   ├── storage.ts             # DatabaseStorage with Drizzle ORM
│   ├── db.ts                  # Database connection
│   ├── privy-auth.ts          # Privy JWT verification middleware
│   ├── encryption.ts          # AES-256-GCM encryption for BYOK keys
│   ├── openclaw-runtime.ts    # Full agent runtime (tools, scheduler, Telegram)
│   ├── vite.ts                # Vite dev server setup (DO NOT MODIFY)
│   └── static.ts              # Static file serving for production
├── shared/
│   ├── schema.ts              # Drizzle schema (agents, channels, apiKeys, etc.)
│   └── models/
│       ├── auth.ts            # Users + sessions tables
│       └── chat.ts            # Conversations + messages tables
├── script/
│   └── build.ts               # Production build script
├── drizzle.config.ts          # Drizzle ORM configuration
├── tailwind.config.ts         # Tailwind CSS configuration
├── tsconfig.json              # TypeScript configuration
├── vite.config.ts             # Vite configuration
└── package.json               # Dependencies and scripts
```

### How the System Connects

1. **Frontend** sends authenticated requests to the Express backend using Privy JWT tokens attached via TanStack Query's default fetcher.
2. **Backend** validates tokens through Privy middleware, performs CRUD via the storage interface (Drizzle ORM), and delegates agent operations to the OpenClaw runtime.
3. **OpenClaw Runtime** manages agent lifecycle (start/stop/restart), creates per-agent HTTP gateway servers, handles tool execution, Telegram polling, and the scheduler worker.
4. **WebSocket** provides real-time log streaming from running agents to the frontend.
5. **Shared schema** ensures type consistency between frontend and backend via Drizzle types and Zod validation schemas.

### Data Flow

```
User Browser
    │
    ├── Privy Auth (JWT) ──> Express Middleware ──> Route Handlers
    │                                                    │
    │                                                    ├── Storage (Drizzle/PostgreSQL)
    │                                                    └── OpenClaw Runtime
    │                                                         ├── Agent Gateway (HTTP Server per agent)
    │                                                         ├── Tool Execution (13+ tools)
    │                                                         ├── Telegram Polling
    │                                                         └── Scheduler Worker (60s interval)
    │
    └── WebSocket ──> Real-time Log Streaming
```

---

## 4. Authentication

### Privy Setup

ClawIDE uses [Privy](https://privy.io) for authentication, supporting:

- **Email** login (magic link / OTP)
- **Solana wallet** login with supported wallets:
  - Phantom
  - Solflare
  - Jupiter
  - Backpack

### Configuration

The Privy provider is configured in `client/src/App.tsx`:

```typescript
<PrivyProvider
  appId={import.meta.env.VITE_PRIVY_APP_ID}
  config={{
    appearance: {
      theme: "dark",
      accentColor: "#dc2626",
      logo: "/logo.jpg",
      walletList: ["phantom", "solflare", "jupiter", "backpack"],
      walletChainType: "solana-only",
    },
    loginMethods: ["email", "wallet"],
    embeddedWallets: { createOnLogin: "off" },
    externalWallets: {
      solana: { connectors: toSolanaWalletConnectors() },
    },
  }}
/>
```

### JWT Flow

1. User authenticates via Privy (email or Solana wallet)
2. Frontend obtains a JWT access token via `getAccessToken()`
3. Every API request includes `Authorization: Bearer <token>` header
4. Backend middleware (`privy-auth.ts`) verifies the token using `PrivyClient.verifyAuthToken()`
5. On first login, a user record is created in the `users` table with `authProvider: "privy"` and the Privy user ID stored as `providerUserId`
6. Subsequent requests look up the user by `(authProvider, providerUserId)` and return the internal UUID

### Middleware

The `privyAuthMiddleware` function:

1. Extracts the Bearer token from the `Authorization` header
2. Verifies it with the Privy server SDK
3. Fetches user details (email, name) from Privy
4. Creates or updates the local user record
5. Attaches `req.privyUser` with `{ id, email, firstName, privyUserId }`

### User Profile

Users can edit their display name from the sidebar footer. The `PATCH /api/auth/user` endpoint updates `firstName` and/or `lastName` in the database.

---

## 5. Agent System

### Agent Creation Wizard

The 5-step wizard (`create-agent.tsx`) guides users through agent configuration:

#### Step 1: Basic Info
- **Name** (required, 1-100 chars)
- **Description** (optional, max 500 chars)
- **Template** selection (required)
- **System Prompt** (optional custom instructions)

#### Step 2: AI Configuration
- **API Mode**: Managed (ClawIDE API) or BYOK
- For BYOK: select provider and model, optionally link a saved API key

#### Step 3: Tools
- Select from 13+ available tools
- Each tool shows name, icon, description, and optional hints

#### Step 4: Risk Mode
- **Safe**: Strict guardrails
- **Standard**: Balanced autonomy (default)
- **Power**: Maximum capabilities

#### Step 5: Review
- Summary of all selections before deployment

### Templates

| Template | Description | Recommended Tools |
|---|---|---|
| Personal Assistant | General purpose AI assistant | web-browsing, email, scheduler, memory, notifications |
| Research | Deep research and analysis | web-browsing, file-operations, code-execution, image-analysis, memory |
| Monitoring | System and data monitoring | http-requests, notifications, scheduler, code-execution, shell-exec |
| Operations | DevOps and automation | shell-exec, http-requests, file-operations, code-execution, notifications |
| Custom | Build from scratch | (user's choice) |

Each template includes a preview dialog showing:
- Typical use case description
- Recommended tools
- Sample conversation demonstrating the agent's capabilities

### Agent Lifecycle

| Action | Endpoint | Description |
|---|---|---|
| Start | `POST /api/agents/:id/start` | Creates an HTTP gateway server on an available port (19000-19999), verifies API connection, starts Telegram polling if configured |
| Stop | `POST /api/agents/:id/stop` | Shuts down the gateway server, releases the port, stops Telegram polling |
| Restart | `POST /api/agents/:id/restart` | Stops then starts the agent |
| Test | `POST /api/agents/:id/test` | Sends a test message without requiring the agent to be running (uses direct API call) |

### System Prompt

The system prompt is dynamically constructed from:
1. User-provided custom prompt (or default)
2. Behavioral rules (no em dashes, concise responses, no filler)
3. Terminal mode flag (if enabled via `openclawConfig.terminalMode`)
4. Auto-generated tool descriptions based on enabled tools
5. Proactive tool usage instructions

### Terminal Mode

When `openclawConfig.terminalMode` is `true`:
- Extremely brief replies
- No markdown
- Plain text only
- No filler words

### Risk Modes

| Mode | Description |
|---|---|
| Safe | Strict guardrails, conservative responses |
| Standard | Balanced autonomy, default behavior |
| Power | Maximum capabilities, minimal restrictions |

### API Modes

| Mode | Description |
|---|---|
| Managed | Uses ClawIDE's platform API (OpenAI-powered), no user key needed |
| BYOK | Uses the user's own API key for their chosen provider |

---

## 6. Tools Reference

ClawIDE agents have access to 13+ tool categories. Each tool is implemented as a function call that the LLM can invoke during conversations.

### Web Browsing

#### `fetch_webpage`
Fetch and extract text content from a webpage URL.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `url` | string | Yes | Full URL to fetch (must start with http:// or https://) |

**Returns**: `{ url, title, description, content }` — HTML stripped to plain text, truncated at 8000 chars.

**Behavior**: Strips scripts, styles, nav, footer, header elements. Extracts title and meta description. 15-second timeout.

#### `web_search`
Search the web using DuckDuckGo. Returns titles, URLs, and snippets.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `query` | string | Yes | The search query |

**Returns**: `{ query, results: [{ title, url, snippet }] }` — Up to 8 results.

### HTTP Requests

#### `http_request`
Make an HTTP request to any URL with custom headers and body.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `method` | string | Yes | GET, POST, PUT, PATCH, DELETE, HEAD |
| `url` | string | Yes | The URL to request |
| `headers` | object | No | Request headers as key-value pairs |
| `body` | string | No | Request body (for POST/PUT/PATCH) |

**Returns**: `{ status, statusText, headers, body }` — Response body truncated at 8000 chars. 30-second timeout.

### File Operations

#### `write_file`
Create or overwrite a file in the agent's storage directory.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `filename` | string | Yes | Name of the file (e.g., 'notes.txt') |
| `content` | string | Yes | Content to write |

**Returns**: `{ success, filename, path, downloadUrl }` — Includes `/api/agents/:id/files/:filename` URL.

#### `read_file`
Read the content of a file from the agent's storage.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `filename` | string | Yes | Name of the file to read |

**Returns**: `{ filename, content }` — Content truncated at 50000 chars.

#### `list_files`
List all files in the agent's storage directory.

**Parameters**: None

**Returns**: `{ files: [{ name, size, modified }] }`

#### `delete_file`
Delete a file from the agent's storage.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `filename` | string | Yes | Name of the file to delete |

**Returns**: `{ success, filename }`

**Storage path**: `/tmp/openclaw-workspaces/{userId}/{agentId}/storage/`

### Scheduler

#### `create_schedule`
Schedule a recurring task for the agent.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `description` | string | Yes | What the scheduled task should do |
| `interval_minutes` | number | Yes | Run every N minutes (e.g., 60 for hourly) |

**Returns**: The created `ScheduledTask` object.

#### `list_schedules`
List all scheduled tasks for this agent.

**Parameters**: None

**Returns**: Array of `ScheduledTask` objects.

#### `delete_schedule`
Delete a scheduled task by its ID.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `schedule_id` | number | Yes | The ID of the schedule to delete |

**Returns**: `{ success, id }`

### Notifications

#### `send_notification`
Send a notification through connected channels (e.g., Telegram).

| Parameter | Type | Required | Description |
|---|---|---|---|
| `message` | string | Yes | The notification message to send |
| `channel` | string | No | Specific channel type (e.g., 'telegram'). If omitted, sends to all |

**Returns**: `{ sent: number, channels: [...] }`

**Behavior**: For Telegram, uses stored chat IDs from polling. Messages are sent to all users who have messaged the bot.

### Code Execution

#### `execute_code`
Execute JavaScript code in a sandboxed Node.js `vm` environment.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `code` | string | Yes | JavaScript code to execute |
| `language` | string | No | Programming language (currently only "javascript") |

**Returns**: `{ output, returnValue }` — console.log output captured, final expression value returned. 10-second timeout.

### Image Generation

#### `generate_image`
Generate an image using DALL-E 3. Saved to agent's storage.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `prompt` | string | Yes | Description of the image to generate |
| `size` | string | No | "1024x1024" (default), "1024x1792", or "1792x1024" |

**Returns**: `{ success, filename, downloadUrl }` — Image saved as PNG in storage.

### Image Analysis

#### `image_analysis`
Analyze an image from a URL using AI vision capabilities.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `image_url` | string | Yes | URL of the image to analyze |
| `question` | string | No | What to analyze (default: describe it) |

**Returns**: `{ analysis }` — Text description/answer from the vision model.

### Email

#### `send_email`
Send an email via Resend API. Requires an email channel with a valid Resend API key.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `to` | string | Yes | Recipient email address |
| `subject` | string | Yes | Email subject line |
| `body` | string | Yes | Email body (plain text or HTML) |

**Returns**: `{ success, id }` or error details.

**Behavior**: Looks up the agent's email channel credentials for the Resend API key. From address defaults to channel config or `onboarding@resend.dev`. If the API returns 401/403, the channel status is automatically set to "disconnected".

### Persistent Memory

#### `memory_store`
Store a key-value pair in persistent memory. Survives across conversations and restarts.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `key` | string | Yes | Identifier (e.g., 'user_name', 'project_goal') |
| `value` | string | Yes | The information to remember |

**Returns**: `{ success, key, value }`

**Behavior**: Upserts — updates existing key or creates new one.

#### `memory_recall`
Recall stored information by key.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `key` | string | Yes | The memory key, or '*' to list all keys |

**Returns**: `{ key, value }` or `{ memories: [{ key, value }] }` when using '*'.

### Browser Actions

#### `browser_screenshot`
Capture a screenshot of a webpage. Saved to agent's storage.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `url` | string | Yes | The URL to screenshot |

**Returns**: `{ success, filename, downloadUrl }`

**Note**: Current implementation fetches HTML content and saves it. Full headless browser rendering requires additional infrastructure.

#### `browser_pdf`
Generate a PDF of a webpage. Saved to agent's storage.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `url` | string | Yes | The URL to convert to PDF |

**Returns**: `{ success, filename, downloadUrl }`

#### `browser_extract`
Extract structured data from a webpage.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `url` | string | Yes | The URL to extract from |
| `selector` | string | No | CSS selector to target specific elements |

**Returns**: `{ url, title, description, headings, links, bodyText }` — Up to 20 headings, 15 links, 5000 chars of body text.

### Shell Execution

#### `shell_exec`
Execute shell-like commands in a sandboxed environment.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `command` | string | Yes | The shell command to execute |

**Supported commands**: `echo`, `cat`, `ls`, `date`, `pwd`, `wc`, `head`, `tail`, `sort`, `uniq`, `grep`, `env`

**Piping**: Commands can be chained with `|`

**Returns**: `{ output, command }` — All file operations are scoped to the agent's storage directory.

---

## 7. Channels

ClawIDE supports 12+ channel types for deploying agents. Each channel has specific credential requirements and validation behavior.

### Channel Status Flow

```
disconnected ──> connected      (on successful credential validation)
disconnected ──> coming_soon    (for WhatsApp, Signal)
connected    ──> disconnected   (on runtime failure, e.g., invalid API key at send time)
```

### Channel Types

#### WebChat
- **Description**: Browser-based chat widget, always available
- **Requires Credentials**: No
- **Status**: Always available via the Web Console page
- **Validation**: None required

#### Telegram
- **Description**: Connect via Telegram Bot API
- **Requires Credentials**: Yes
- **Fields**: `botToken` (Bot Token from @BotFather)
- **Validation**: On creation/update, calls `https://api.telegram.org/bot{token}/getMe` to verify the token
- **Runtime**: When agent is started, long-polling is initiated to receive and respond to messages

#### Discord
- **Description**: Connect via Discord Bot
- **Requires Credentials**: Yes
- **Fields**: `botToken`, `serverId`, `channelId`
- **Validation**: No automated validation at creation
- **Status**: Selectable, credentials stored

#### WhatsApp
- **Description**: Connect via WhatsApp Web (unofficial API)
- **Requires Credentials**: Yes
- **Fields**: `phoneNumber`
- **Status**: `coming_soon` — backend integration not yet built
- **Risk Disclaimer**: "This integration uses an unofficial WhatsApp Web API. Using it may result in your WhatsApp account being temporarily or permanently banned by WhatsApp. Proceed at your own risk."

#### Slack
- **Description**: Connect to a Slack workspace
- **Requires Credentials**: Yes
- **Fields**: `botToken` (xoxb-...), `appToken` (xapp-...)
- **Validation**: No automated validation at creation

#### Signal
- **Description**: Connect via Signal (unofficial integration)
- **Requires Credentials**: Yes
- **Fields**: `phoneNumber`
- **Status**: `coming_soon` — backend integration not yet built
- **Risk Disclaimer**: "This integration uses an unofficial Signal API. Using it may result in your Signal account being restricted or blocked. Proceed at your own risk."

#### Google Chat
- **Description**: Connect to Google Chat using a service account
- **Requires Credentials**: Yes
- **Fields**: `serviceAccountJson`

#### Matrix
- **Description**: Connect to a Matrix/Element homeserver
- **Requires Credentials**: Yes
- **Fields**: `homeserverUrl`, `accessToken`

#### Microsoft Teams
- **Description**: Connect to MS Teams via Bot Framework
- **Requires Credentials**: Yes
- **Fields**: `appId`, `appSecret`

#### IRC
- **Description**: Connect to an IRC server and channel
- **Requires Credentials**: Yes
- **Fields**: `server`, `channel`, `nick`

#### LINE
- **Description**: Connect via LINE Messaging API
- **Requires Credentials**: Yes
- **Fields**: `channelAccessToken`

#### Mattermost
- **Description**: Connect to Mattermost
- **Requires Credentials**: Yes
- **Fields**: `botToken`, `url` (Server URL)

#### Email (Resend)
- **Description**: Send emails via Resend API
- **Requires Credentials**: Yes
- **Fields**: `resendApiKey` (re_...), `fromEmail`
- **Validation**: On creation/update, calls `https://api.resend.com/api-keys` with the provided key. Returns 400 if invalid.
- **Runtime**: The `send_email` tool uses the stored Resend API key. If API returns 401/403, channel status is auto-set to "disconnected".

### Credential Validation Summary

| Channel | Validated On Create | Validated On Update | Runtime Validation |
|---|---|---|---|
| Telegram | Yes (getMe API) | Yes | Polling errors logged |
| Email (Resend) | Yes (API keys endpoint) | Yes | 401/403 marks disconnected |
| All others | No | No | N/A |

---

## 8. BYOK (Bring Your Own Key)

ClawIDE supports 11 AI providers through the Bring Your Own Key (BYOK) system. Users can add their own API keys, which are encrypted before storage.

### Supported Providers

| Provider | Base URL | Supported Models |
|---|---|---|
| OpenAI | (default) | gpt-4o, gpt-4o-mini, gpt-4-turbo, o1, o1-mini, o3-mini |
| Anthropic (Claude) | `https://api.anthropic.com/v1` | claude-sonnet-4-20250514, claude-3-5-sonnet-20241022, claude-3-opus-20240229, claude-3-haiku-20240307 |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | gemini-2.0-flash, gemini-1.5-pro, gemini-1.5-flash |
| Perplexity | `https://api.perplexity.ai` | sonar, sonar-pro, sonar-reasoning |
| OpenRouter | `https://openrouter.ai/api/v1` | auto, openai/gpt-4o, anthropic/claude-3.5-sonnet, google/gemini-2.0-flash |
| Mistral AI | `https://api.mistral.ai/v1` | mistral-large-latest, mistral-medium-latest, mistral-small-latest, codestral-latest |
| Together AI | `https://api.together.xyz/v1` | meta-llama/Llama-3-70b-chat-hf, mistralai/Mixtral-8x7B-Instruct-v0.1 |
| Groq | `https://api.groq.com/openai/v1` | llama-3.3-70b-versatile, llama-3.1-8b-instant, mixtral-8x7b-32768, gemma2-9b-it |
| DeepSeek | `https://api.deepseek.com` | deepseek-chat, deepseek-coder, deepseek-reasoner |
| Ollama (Local) | `http://localhost:11434/v1` | llama3, mistral, codellama, gemma |
| Custom | (user-defined) | (user-defined) |

### How It Works

1. User navigates to **API Keys** page
2. Selects a provider and enters their API key
3. Key is encrypted with **AES-256-GCM** using a derived key from `ENCRYPTION_KEY` or `SESSION_SECRET`
4. Encrypted key is stored in the `api_keys` table
5. When an agent with `apiMode: "byok"` runs, the runtime decrypts the key and initializes an OpenAI-compatible client with the appropriate `baseURL`

### Encryption Details

- **Algorithm**: AES-256-GCM (authenticated encryption)
- **Key Derivation**: `scryptSync(secret, "clawid3-salt", 32)` — derives a 32-byte key from the environment secret
- **IV**: 16 random bytes per encryption
- **Auth Tag**: GCM authentication tag stored alongside ciphertext
- **Storage Format**: `{iv_hex}:{auth_tag_hex}:{ciphertext_hex}`

### Key Management

- Keys are **never** exposed in the UI — only a masked version (`...XXXX`, last 4 chars) is shown
- Keys can be deleted but not retrieved
- Keys are scoped per user
- Each key has an optional label for identification

---

## 9. API Reference

All endpoints (except public ones) require authentication via `Authorization: Bearer <privy_jwt_token>`.

### Authentication

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/auth/user` | Yes | Get current user profile |
| `PATCH` | `/api/auth/user` | Yes | Update user profile (firstName, lastName) |

**PATCH body**:
```json
{ "firstName": "string", "lastName": "string" }
```

### Agents

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/agents` | Yes | Create a new agent |
| `GET` | `/api/agents` | Yes | List all agents for current user |
| `GET` | `/api/agents/:id` | Yes | Get agent details |
| `PATCH` | `/api/agents/:id` | Yes | Update agent |
| `DELETE` | `/api/agents/:id` | Yes | Delete agent (stops runtime, cleans workspace) |

**POST body**:
```json
{
  "name": "string (required)",
  "description": "string (optional)",
  "template": "string (default: custom)",
  "tools": ["string"],
  "riskMode": "safe | standard | power",
  "apiMode": "managed | byok",
  "llmProvider": "string | null",
  "llmModel": "string | null",
  "systemPrompt": "string | null"
}
```

### Agent Lifecycle

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/agents/:id/start` | Yes | Start agent runtime |
| `POST` | `/api/agents/:id/stop` | Yes | Stop agent runtime |
| `POST` | `/api/agents/:id/restart` | Yes | Restart agent runtime |
| `POST` | `/api/agents/:id/test` | Yes | Send a test message |

**Test body**:
```json
{ "message": "string (required)" }
```

**Test response**:
```json
{ "response": "string", "duration": 1234 }
```

### Agent Logs

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/agents/:id/logs` | Yes | Get agent logs (in-memory) |

### Agent Metrics

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/agents/:id/metrics` | Yes | Get agent runtime metrics |

**Response**:
```json
{
  "toolCalls": 0,
  "tokenCount": 0,
  "uptime": 0,
  "isRunning": false,
  "channelCount": 0,
  "connectedChannels": 0,
  "scheduleCount": 0,
  "fileCount": 0
}
```

### Agent Files

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/agents/:id/files` | Yes | List agent files |
| `GET` | `/api/agents/:id/files/:filename` | Yes | Download a specific file |

### Agent Schedules

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/agents/:id/schedules` | Yes | List scheduled tasks |
| `POST` | `/api/agents/:id/schedules` | Yes | Create a scheduled task |
| `DELETE` | `/api/agents/:id/schedules/:taskId` | Yes | Delete a scheduled task |

**POST body**:
```json
{
  "description": "string (required)",
  "intervalMinutes": 60
}
```

### Channels

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/agents/:id/channels` | Yes | List channels for agent |
| `POST` | `/api/agents/:id/channels` | Yes | Create a channel |
| `PATCH` | `/api/agents/:id/channels/:channelId` | Yes | Update a channel |
| `DELETE` | `/api/agents/:id/channels/:channelId` | Yes | Delete a channel |

**POST body**:
```json
{
  "type": "string (required)",
  "credentials": {},
  "config": {}
}
```

### API Keys (BYOK)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/api-keys` | Yes | List user's API keys (masked) |
| `POST` | `/api/api-keys` | Yes | Add a new API key |
| `DELETE` | `/api/api-keys/:id` | Yes | Delete an API key |

**POST body**:
```json
{
  "provider": "string (required)",
  "apiKey": "string (required)",
  "label": "string (optional)"
}
```

**GET response** (keys are masked):
```json
[
  {
    "id": 1,
    "provider": "openai",
    "label": "Production Key",
    "maskedKey": "...abcd",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
]
```

### Usage

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/usage` | Yes | Get usage statistics |

**Response**:
```json
{
  "tier": "free",
  "limits": {
    "dailyLimit": -1,
    "monthlyLimit": -1,
    "maxAgents": -1,
    "maxChannelsPerAgent": -1
  },
  "today": { "requests": 0, "tokens": 0 },
  "monthly": { "requests": 0 },
  "history": [...]
}
```

### Subscriptions

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/subscriptions/current` | Yes | Get current subscription |
| `POST` | `/api/subscriptions/checkout` | Yes | Create checkout session (returns 503 during beta) |
| `POST` | `/api/subscriptions/portal` | Yes | Access billing portal (returns 503 during beta) |
| `POST` | `/api/webhooks/stripe` | No | Stripe webhook endpoint |

### Public Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/providers` | No | List supported AI providers and models |
| `GET` | `/api/supported-channels` | No | List supported channel types |

### WebSocket

| Protocol | Path | Description |
|---|---|---|
| `WS/WSS` | `/ws?agentId=N` | Real-time log streaming for a specific agent |

---

## 10. Database Schema

ClawIDE uses PostgreSQL with Drizzle ORM. The schema is defined across `shared/schema.ts` and `shared/models/`.

### `users`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | varchar | PK, default `gen_random_uuid()` | Internal user UUID |
| `email` | varchar | | User email |
| `first_name` | varchar | | Display name |
| `last_name` | varchar | | Last name |
| `profile_image_url` | varchar | | Profile image URL |
| `auth_provider` | varchar | default `'privy'` | Authentication provider |
| `provider_user_id` | varchar | | External provider user ID |
| `created_at` | timestamp | default now | |
| `updated_at` | timestamp | default now | |

**Indexes**: Unique index on `(auth_provider, provider_user_id)`

### `sessions`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `sid` | varchar | PK | Session ID |
| `sess` | jsonb | NOT NULL | Session data |
| `expire` | timestamp | NOT NULL | Expiration time |

**Indexes**: Index on `expire`

### `agents`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Auto-incrementing agent ID |
| `user_id` | varchar | FK -> users.id, CASCADE | Owner user |
| `name` | text | NOT NULL | Agent name |
| `description` | text | | Agent description |
| `template` | text | NOT NULL, default 'custom' | Template used |
| `tools` | text[] | NOT NULL, default '{}' | Enabled tool IDs |
| `risk_mode` | text | NOT NULL, default 'standard' | safe/standard/power |
| `api_mode` | text | NOT NULL, default 'managed' | managed/byok |
| `llm_provider` | text | | BYOK provider name |
| `llm_model` | text | | LLM model identifier |
| `system_prompt` | text | | Custom system prompt |
| `status` | text | NOT NULL, default 'stopped' | running/stopped/error |
| `platform_key` | text | NOT NULL | Generated platform API key |
| `gateway_port` | integer | | Runtime gateway port |
| `gateway_pid` | integer | | Runtime process PID |
| `openclaw_config` | jsonb | | Additional config (terminalMode, etc.) |
| `created_at` | timestamp | default now | |
| `updated_at` | timestamp | default now | |

### `channels`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Channel ID |
| `agent_id` | integer | FK -> agents.id, CASCADE | Parent agent |
| `type` | text | NOT NULL | Channel type (telegram, discord, etc.) |
| `status` | text | NOT NULL, default 'disconnected' | connected/disconnected/coming_soon |
| `credentials` | jsonb | | Encrypted channel credentials |
| `config` | jsonb | | Channel configuration |
| `created_at` | timestamp | default now | |

### `api_keys`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Key ID |
| `user_id` | varchar | FK -> users.id, CASCADE | Owner user |
| `provider` | text | NOT NULL | AI provider name |
| `encrypted_key` | text | NOT NULL | AES-256-GCM encrypted API key |
| `label` | text | | User-friendly label |
| `created_at` | timestamp | default now | |

### `usage_logs`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Log entry ID |
| `user_id` | varchar | FK -> users.id, CASCADE | User |
| `agent_id` | integer | FK -> agents.id, SET NULL | Agent (nullable) |
| `request_count` | integer | NOT NULL, default 0 | Requests made today |
| `token_count` | integer | NOT NULL, default 0 | Tokens consumed |
| `date` | date | NOT NULL | Calendar date |
| `tier` | text | NOT NULL, default 'free' | User tier at time of log |

### `subscriptions`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Subscription ID |
| `user_id` | varchar | FK -> users.id, CASCADE | User |
| `tier` | text | NOT NULL, default 'free' | free/pro/enterprise |
| `stripe_customer_id` | text | | Stripe customer ID |
| `stripe_subscription_id` | text | | Stripe subscription ID |
| `status` | text | NOT NULL, default 'active' | active/cancelled |
| `current_period_end` | timestamp | | Subscription period end |

### `scheduled_tasks`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Task ID |
| `agent_id` | integer | FK -> agents.id, CASCADE | Parent agent |
| `user_id` | varchar | FK -> users.id, CASCADE | Owner user |
| `description` | text | NOT NULL | What the task does |
| `cron_expression` | text | | Cron expression (reserved for future use) |
| `interval_minutes` | integer | | Recurrence interval in minutes |
| `next_run_at` | timestamp | | Next scheduled execution time |
| `last_run_at` | timestamp | | Last execution time |
| `status` | text | NOT NULL, default 'active' | active/completed/paused |
| `result` | text | | Last execution result |
| `created_at` | timestamp | default now | |

### `agent_memory`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Memory entry ID |
| `agent_id` | integer | FK -> agents.id, CASCADE | Parent agent |
| `key` | text | NOT NULL | Memory key identifier |
| `value` | text | NOT NULL | Stored value |
| `created_at` | timestamp | default now | |
| `updated_at` | timestamp | default now | |

### `conversations`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Conversation ID |
| `title` | text | NOT NULL | Conversation title |
| `created_at` | timestamp | NOT NULL, default now | |

### `messages`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | serial | PK | Message ID |
| `conversation_id` | integer | FK -> conversations.id, CASCADE | Parent conversation |
| `role` | text | NOT NULL | user/assistant/system/tool |
| `content` | text | NOT NULL | Message content |
| `created_at` | timestamp | NOT NULL, default now | |

### Entity Relationships

```
users
  ├── agents (1:N)
  │     ├── channels (1:N)
  │     ├── scheduled_tasks (1:N)
  │     ├── agent_memory (1:N)
  │     └── usage_logs (1:N)
  ├── api_keys (1:N)
  ├── subscriptions (1:1)
  └── usage_logs (1:N)

conversations
  └── messages (1:N)
```

---

## 11. WebSocket

### Real-time Log Streaming Protocol

ClawIDE provides real-time log streaming from running agents via WebSocket.

### Connection

```
ws://hostname/ws?agentId={agentId}
wss://hostname/ws?agentId={agentId}  (production)
```

### Message Format

Messages are JSON-encoded with the following structure:

```json
{
  "type": "log",
  "level": "info | warn | error",
  "message": "string",
  "timestamp": "ISO 8601 date string"
}
```

### Log Categories

| Prefix | Description |
|---|---|
| `[Tool]` | Tool execution events (start, result, error) |
| `[Telegram]` | Telegram polling events |
| `[session-id]` | Per-conversation message logs |
| No prefix | System-level logs (gateway start, API verification) |

### Client Implementation

The `useAgentLogs` hook (`client/src/hooks/use-agent-logs.ts`):

1. Connects to WebSocket using the agent ID
2. Parses incoming JSON messages
3. Maintains a log buffer (max 500 entries)
4. Auto-reconnects on disconnect (3-second delay)
5. Exposes `{ logs, connected, clearLogs }`

### Server Implementation

The WebSocket server is set up in `server/routes.ts`:

1. On connection, extracts `agentId` from query params
2. Subscribes to the agent's log listener via `openclawRuntime.onAgentLog()`
3. Forwards each log entry as JSON to the WebSocket client
4. Cleans up listener on disconnect

### Log Retention

- In-memory only (not persisted to database)
- Maximum 1000 log entries per agent
- Logs are lost on agent stop/restart

---

## 12. Scheduler System

### Overview

ClawIDE includes a persistent scheduler system that runs background tasks on configurable intervals.

### Background Worker

- Runs every **60 seconds** (tick cycle)
- Started automatically when the `OpenClawRuntime` class is instantiated
- Queries for tasks where `status = 'active'` and `next_run_at <= now`

### Task Execution Flow

1. Worker finds due tasks via `storage.getDueScheduledTasks()`
2. For each due task:
   a. Loads the associated agent from the database
   b. Initializes the OpenAI client for the agent
   c. Sends the task description as a message to the LLM
   d. Stores the LLM response as the task's `result`
   e. Updates `last_run_at` to current time
   f. Calculates `next_run_at` = now + `interval_minutes` minutes
   g. Logs the execution to the agent's log stream

### Task Properties

| Property | Description |
|---|---|
| `description` | Natural language description of what to do |
| `intervalMinutes` | How often to run (in minutes) |
| `nextRunAt` | Next scheduled execution time |
| `lastRunAt` | When the task last ran |
| `status` | `active` or `completed`/`paused` |
| `result` | Text result from the last execution |

### Available Intervals (UI)

| Label | Minutes |
|---|---|
| Every 15 minutes | 15 |
| Every 30 minutes | 30 |
| Every hour | 60 |
| Every 6 hours | 360 |
| Every 12 hours | 720 |
| Every 24 hours | 1440 |

### Creating Tasks

Tasks can be created in two ways:
1. **Via the agent dashboard UI** — Schedules tab with a dialog form
2. **Via the agent's `create_schedule` tool** — The LLM can create scheduled tasks during conversation

---

## 13. Pricing & Plans

### Current: Open Beta

During the open beta period, **all features are completely free with no limits**:

- Unlimited API requests
- Unlimited agents
- Unlimited channels per agent
- All 13+ tools included
- ClawIDE API access (managed mode)
- BYOK support for all 11 providers
- All channel integrations
- Community support

### Planned Tiers (Post-Launch)

| Feature | Free ($0/mo) | Pro ($19/mo) | Enterprise ($79/mo) |
|---|---|---|---|
| Agents | Limited | More | Unlimited |
| Requests/day | Limited | Higher | Unlimited |
| Requests/month | Limited | Higher | Unlimited |
| Channels/agent | Limited | More | Unlimited |
| Tools | All | All | All |
| BYOK | Yes | Yes | Yes |
| ClawIDE API Model | gpt-4o-mini | gpt-4o | gpt-4o + priority |
| Support | Community | Priority | Dedicated |

### Stripe Integration (Planned)

The codebase includes Stripe scaffolding for future billing:

- **Checkout Sessions**: `POST /api/subscriptions/checkout` — currently returns 503 with "coming soon" message
- **Customer Portal**: `POST /api/subscriptions/portal` — currently returns 503
- **Webhooks**: `POST /api/webhooks/stripe` — handles `checkout.session.completed` and `customer.subscription.deleted` events
- **Subscription tracking**: The `subscriptions` table stores Stripe customer/subscription IDs and tier info

During beta, all tier limits are set to `-1` (unlimited).

---

## 14. Coming Soon Features

### WhatsApp Integration
- **Technology**: Baileys (unofficial WhatsApp Web API)
- **Status**: Channel is selectable in the UI with a risk disclaimer warning
- **Current behavior**: Channel saves with `coming_soon` status; badge shown in channel list
- **Risk**: Account ban risk disclosed to users

### Signal Integration
- **Technology**: Unofficial Signal API
- **Status**: Same as WhatsApp — selectable with disclaimer, saves as `coming_soon`
- **Risk**: Account restriction/block risk disclosed

### Stripe Billing
- **Status**: Checkout and portal endpoints return 503 with "coming soon" message
- **Infrastructure**: Stripe SDK initialized, webhook handler implemented, subscription CRUD ready
- **Remaining**: Connect Stripe account, configure products/prices, enable checkout flow

### Premium Tier Enforcement
- **Status**: Tier limits defined in code but all set to `-1` (unlimited) during beta
- **Remaining**: Set actual limits per tier, add enforcement checks to rate-limiting middleware

---

## 15. Security

### AES-256-GCM Encryption

All BYOK API keys are encrypted before database storage:

- **Algorithm**: AES-256-GCM (Galois/Counter Mode) — provides both confidentiality and integrity
- **Key derivation**: `scryptSync(secret, "clawid3-salt", 32)` from `ENCRYPTION_KEY` or `SESSION_SECRET`
- **IV**: 16 random bytes generated per encryption operation
- **Storage format**: `{iv}:{authTag}:{ciphertext}` (all hex-encoded)

### Privy JWT Authentication

- All API endpoints (except public ones) require a valid Privy JWT
- Tokens are verified server-side using `PrivyClient.verifyAuthToken()`
- User identity is resolved from the JWT claims, not from client-provided data
- The middleware creates/updates local user records automatically

### Credential Validation

- **Telegram**: Bot token validated via `getMe` API call before saving
- **Email (Resend)**: API key validated via `/api-keys` endpoint before saving
- Invalid credentials return HTTP 400 with descriptive error messages
- Runtime failures (401/403 from Resend) auto-mark the channel as disconnected

### Sandboxed Code Execution

- JavaScript code runs in Node.js `vm` module sandbox
- 10-second execution timeout
- Custom `console.log` capture
- No access to file system, network, or process

### Shell Execution Sandbox

- Only whitelisted commands: `echo`, `cat`, `ls`, `date`, `pwd`, `wc`, `head`, `tail`, `sort`, `uniq`, `grep`, `env`
- All file operations scoped to the agent's storage directory (`/tmp/openclaw-workspaces/{userId}/{agentId}/storage/`)
- Path traversal prevented via `path.basename()` on user-provided filenames

### Agent Isolation

- Each agent gets its own:
  - HTTP gateway server on a unique port
  - Storage directory
  - Conversation history
  - Log buffer
  - Memory store
- Agents from different users cannot access each other's resources (enforced via `userId` checks on all endpoints)

---

## 16. Design System

### Theme

ClawIDE uses a dark, terminal-inspired aesthetic with red and black as primary colors.

### Colors

| Token | Value | Usage |
|---|---|---|
| `--background` | `0 0% 3%` | Page background |
| `--foreground` | `0 0% 95%` | Default text |
| `--primary` | `0 72% 51%` | Red accent (buttons, highlights) |
| `--card` | `0 0% 5%` | Card backgrounds |
| `--sidebar` | `0 0% 4%` | Sidebar background |
| `--muted-foreground` | `0 0% 50%` | Secondary text |
| `--accent` | `0 30% 10%` | Subtle accent background |
| `--destructive` | `0 84% 60%` | Error/destructive actions |

### Glassmorphism Effects

```css
.glass {
  background: rgba(8, 8, 8, 0.75);
  backdrop-filter: blur(20px) saturate(1.2);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.glass-card {
  background: rgba(10, 10, 10, 0.65);
  backdrop-filter: blur(32px) saturate(1.2);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.frost-card {
  background: rgba(12, 12, 12, 0.55);
  backdrop-filter: blur(20px) saturate(1.2);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 16px;
}
```

### Typography

| Font | Usage |
|---|---|
| **Inter** | Sans-serif body text, UI elements |
| **JetBrains Mono** | Monospace text — code, labels, badges, counters, terminal output |

### Custom Animations

| Class | Description |
|---|---|
| `animate-fade-in` | Fade in from opacity 0 |
| `animate-fade-in-up` | Fade in + slide up |
| `animate-slide-up` | Slide up from below |
| `animate-scale-in` | Scale in from 95% |
| `animate-shimmer` | Horizontal shimmer effect |
| `animate-pulse-glow` | Pulsing glow effect |
| `animate-page-enter` | Page transition animation |
| `animate-count-up` | Counter animation |

### Stagger Classes

Elements use `stagger-1` through `stagger-5` classes for sequenced animation delays.

### Interactive Elements

- **frost-card**: Hover state with red border glow and subtle lift
- **glass-card**: Stronger hover effect with red shadow
- **frost-toolbar**: Fixed toolbar with glassmorphism
- **content-bg**: Subtle radial gradient background

### Responsive Design

- All pages optimized for 375px+ viewports
- Touch-friendly targets (minimum 44px hit areas on mobile)
- Sidebar collapses on mobile via Shadcn sidebar primitives
- Grid layouts adjust from 1 to 3 columns based on viewport

---

## 17. Deployment

### Production Build Process

```bash
# Build frontend (Vite) + backend (esbuild)
npm run build

# Output:
# dist/public/    - Frontend static assets
# dist/index.cjs  - Bundled backend

# Start production server
npm run start
# Equivalent to: NODE_ENV=production node dist/index.cjs
```

### Build Script

The build process (`script/build.ts`):

1. Runs Vite to build the frontend into `dist/public/`
2. Uses esbuild to bundle the server into `dist/index.cjs`
3. Production server serves static files from `dist/public/` and handles API routes

### Environment Setup

1. Provision a PostgreSQL database
2. Set all required environment variables (see [Getting Started](#2-getting-started))
3. Run `npm run db:push` to create/update database tables
4. Run `npm run build` to create the production bundle
5. Run `npm run start` to launch the server

### Port Configuration

- Default port: **5000**
- Agent gateway ports: **19000-19999** (one per running agent)

### File Storage

Agent file storage uses the local filesystem:

```
/tmp/openclaw-workspaces/{userId}/{agentId}/storage/
```

Files created by tools (write_file, generate_image, browser_screenshot, etc.) are stored here and accessible via the `/api/agents/:id/files/:filename` endpoint.

### Notes

- **Privy Deferred Mount**: The PrivyProvider defers mounting until after the first render to avoid SSR issues
- **OpenClaw Package**: The real npm package requires Node >= 22; ClawIDE uses an enhanced in-process runtime compatible with Node 20
- **Telegram ChatId Storage**: Chat IDs are stored in memory during polling and used for sending scheduled notifications
- **Scheduler Worker**: Runs every 60 seconds, independent of agent status — tasks for stopped agents will still be checked but may fail if the API connection requires a running gateway

---

*Built by OpenClaw. Documentation generated for ClawIDE v1.0.*
