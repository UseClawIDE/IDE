# ClawIDE - Browser-Based AI Agent IDE

## Overview
ClawIDE is a production-ready browser-based IDE platform for creating, configuring, testing, and deploying OpenClaw AI agents. Mirrors OpenClaw's full capabilities in a browser runtime. No local/terminal setup required.

## Tech Stack
- **Frontend**: React + Vite + TypeScript + TailwindCSS + Shadcn/ui + Framer Motion
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL via Drizzle ORM
- **Auth**: Privy (email + Solana wallets: Phantom, Solflare, Jupiter, Backpack)
- **Payments**: Stripe (checkout sessions + webhooks)
- **AI**: ClawIDE API (OpenAI via Replit AI Integrations) + BYOK for all providers
- **Real-time**: WebSocket for log streaming
- **Encryption**: AES-256-GCM for stored API keys

## Project Structure
```
client/src/
  App.tsx              - Router + layout (PrivyProvider wraps everything)
  index.css            - Dark theme with red/black accents, glassmorphism, animations
  hooks/
    use-auth.ts        - Privy auth hook (JWT-based)
    use-agent-logs.ts  - WebSocket log streaming hook
  pages/
    landing.tsx        - Public landing page: "Run OpenClaw Anywhere" hero, features grid, pricing
    dashboard.tsx      - Agent overview + usage stats + real-time metrics per agent
    create-agent.tsx   - Multi-step agent creation wizard (5 steps) with tool guidance
    agent-dashboard.tsx - Single agent management (overview, channels, logs, schedules, settings)
    web-console.tsx    - Standalone webchat console with mode selectors (Research, Code, etc.)
    skill-graph.tsx    - Visual workflow editor with React Flow drag-and-drop nodes
    api-keys.tsx       - ClawIDE API config + BYOK API key management
    usage.tsx          - Usage stats + billing
  components/
    app-sidebar.tsx    - Navigation sidebar with profile footer (branding: "by OpenClaw")
    onboarding-tour.tsx - 4-step guided walkthrough for new users
    notification-center.tsx - Bell icon notification dropdown
    ui/                - Shadcn components
  lib/
    queryClient.ts     - TanStack Query setup with Privy JWT auth headers

server/
  index.ts             - Express server entry
  routes.ts            - All API routes (agents, channels, keys, usage, subscriptions, files, schedules, metrics, user profile)
  storage.ts           - DatabaseStorage with Drizzle ORM (all CRUD ops + memory)
  db.ts                - Database connection
  privy-auth.ts        - Privy JWT verification middleware
  encryption.ts        - AES-256-GCM encryption for BYOK keys
  openclaw-runtime.ts  - Full agent runtime with 13+ tool implementations, scheduler worker, Telegram polling
  vite.ts              - Vite dev server setup (DO NOT MODIFY)
  static.ts            - Static file serving for production

shared/
  schema.ts            - Drizzle schema (agents, channels, apiKeys, usageLogs, subscriptions, scheduledTasks, agentMemory)
  models/
    auth.ts            - Users + sessions tables (Privy auth)
    chat.ts            - Conversations + messages tables
```

## Key Features
1. **Agent Management**: Create/configure/test/deploy AI agents with 5-step wizard
2. **13+ Real Tools**: Web browsing, web search, HTTP requests, file operations, scheduler, notifications, code execution, image generation, image analysis, email (Resend), persistent memory, browser control, shell execution
3. **Multi-Channel**: Telegram, Discord, Slack, WebChat, Google Chat, Matrix, Teams, IRC, Line, Mattermost, Email (Resend), WhatsApp & Signal (selectable with risk disclaimer, status "coming soon" until backend integration is built)
4. **BYOK Support**: OpenAI, Anthropic, Gemini, Perplexity, OpenRouter, Mistral, Together, Groq, DeepSeek, Ollama, Custom
5. **ClawIDE API**: Platform-provided AI (powered by OpenAI), tier-based model access
6. **Web Console**: Standalone chat page with mode selectors (General, Research, Code, File Ops, Schedule, Email, Automation)
7. **Workflows**: Visual workflow editor using React Flow with drag-and-drop nodes for creating custom agent workflows
8. **Persistent Memory**: Key-value memory store per agent that survives across conversations
9. **Email Integration**: Send emails via Resend API (free: 100/day)
10. **User Profile**: Editable name in sidebar footer profile section, saved to DB
11. **Real-time Logs**: WebSocket streaming with color-coded tool call highlighting
12. **Scheduler System**: Persistent scheduled tasks with background worker (60s interval)
13. **Terminal Mode**: Concise response style with monospace UI
14. **Onboarding Tour**: 4-step guided walkthrough for first-time users (stored in localStorage)
15. **Template Previews**: Dialog showing sample conversations and recommended tools per template
16. **Live Activity Dashboard**: Real-time animated metrics (active conversations, messages/hour, response time) with AnimatedCounter
17. **Notification Center**: Bell icon in header with popover dropdown, unread badges, sample notifications
18. **Mobile Responsive**: All pages optimized for 375px+ viewports with touch-friendly targets

## Tool Implementations (server/openclaw-runtime.ts)
- **web-browsing**: fetch_webpage (HTML to text), web_search (DuckDuckGo)
- **http-requests**: http_request (any method with headers/body)
- **file-operations**: write_file, read_file, list_files, delete_file
- **scheduler**: create_schedule, list_schedules, delete_schedule
- **notifications**: send_notification (uses stored Telegram chatIds from polling)
- **code-execution**: execute_code (Node.js vm sandbox)
- **image-generation**: generate_image (DALL-E 3), image_analysis (vision API)
- **email**: send_email (Resend HTTP API)
- **memory**: memory_store, memory_recall (persistent DB storage)
- **browser**: browser_screenshot, browser_pdf, browser_extract
- **shell**: shell_exec (sandboxed commands)

## Database Tables
- `users` - Privy auth users (id=UUID, authProvider, providerUserId)
- `sessions` - Express sessions
- `agents` - AI agent configurations (tools, apiMode, llmProvider, openclawConfig)
- `channels` - Channel connections per agent (telegram, email, discord, etc.)
- `api_keys` - Encrypted BYOK API keys
- `usage_logs` - Daily usage tracking
- `subscriptions` - Stripe subscription data
- `scheduled_tasks` - Persistent scheduled tasks with intervals, results, status
- `agent_memory` - Persistent key-value memory per agent
- `conversations` / `messages` - Chat data

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection
- `SESSION_SECRET` - Encryption fallback key
- `VITE_PRIVY_APP_ID` - Privy app ID
- `PRIVY_APP_SECRET` - Privy server secret
- `AI_INTEGRATIONS_OPENAI_API_KEY` - ClawIDE API access
- `AI_INTEGRATIONS_OPENAI_BASE_URL` - OpenAI base URL
- `STRIPE_SECRET_KEY` - Stripe payments (optional)
- `STRIPE_WEBHOOK_SECRET` - Stripe webhooks (optional)

## API Routes
- `GET/PATCH /api/auth/user` - Get/update user profile
- `GET/POST /api/agents` - List/create agents
- `GET/PATCH/DELETE /api/agents/:id` - Agent CRUD
- `POST /api/agents/:id/start|stop|restart|test` - Agent lifecycle
- `GET /api/agents/:id/logs` - Agent logs
- `GET /api/agents/:id/metrics` - Real-time metrics
- `GET /api/agents/:id/files` - List/download agent files
- `GET/POST/DELETE /api/agents/:id/schedules` - Schedule management
- `GET/POST/DELETE /api/agents/:id/channels` - Channel management
- `GET/POST/DELETE /api/api-keys` - BYOK key management
- `GET /api/usage` - Usage statistics
- `WS /ws?agentId=N` - Real-time log streaming

## Design System
- Red and black terminal-style theme (no orange/amber)
- Glassmorphism effects (glass-card, glass-strong)
- Custom animations: fade-in, slide-up, shimmer, pulse-glow
- Fonts: Inter (sans), JetBrains Mono (mono)

## Production Serving
The app runs in **production mode** (`npm run build && npm run start`) to avoid dev-mode issues with locked vite.ts and error overlay plugin.

## Notes
- **Privy Deferred Mount**: PrivyProvider defers mounting until after first render
- **OpenClaw Package**: Real npm package requires Node >= 22. Replit uses Node 20, so we use enhanced in-process runtime
- **Agent File Storage**: `/tmp/openclaw-workspaces/{userId}/{agentId}/storage/`
- **Channel Credential Validation**: Email (Resend) and Telegram channels validate API keys/tokens on creation via external API calls; invalid credentials return 400. Runtime email failures (401/403) auto-mark channel as disconnected
- **Coming Soon Channels**: WhatsApp and Signal are selectable with a risk disclaimer warning; channels save with "coming_soon" status; channel list shows "coming soon" badge until full backend integration is built
- **Telegram ChatId Storage**: chatIds stored in gateway process when users message the bot, used for scheduled notifications
- **Scheduler Worker**: Runs every 60s, checks for due tasks, executes agent with task context

## Running
```bash
npm run build        # Build frontend + server to dist/
npm run start        # Start production server (port 5000)
npm run db:push      # Push schema to database
```
