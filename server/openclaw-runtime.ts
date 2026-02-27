import { createServer, type Server as HttpServer, type IncomingMessage, type ServerResponse } from "http";
import { mkdir, writeFile, readFile, readdir, rm, stat } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import * as vm from "vm";
import { log } from "./index";
import type { Agent } from "@shared/schema";
import { decrypt } from "./encryption";
import { storage } from "./storage";

interface ConversationMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: any[];
  tool_call_id?: string;
}

interface GatewayProcess {
  server: HttpServer;
  port: number;
  logs: Array<{ level: string; message: string; timestamp: Date }>;
  logListeners: Set<(log: { level: string; message: string; timestamp: Date }) => void>;
  conversations: Map<string, ConversationMessage[]>;
  stopped: boolean;
  startedAt: Date;
  toolCallCount: number;
  tokenCount: number;
  telegramChatIds: Map<number, string>;
}

const WORKSPACE_BASE = "/tmp/openclaw-workspaces";
const PORT_RANGE_START = 19000;
const PORT_RANGE_END = 19999;

class OpenClawRuntime {
  private gateways: Map<number, GatewayProcess> = new Map();
  private usedPorts: Set<number> = new Set();
  private schedulerInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.startSchedulerWorker();
  }

  private findAvailablePort(): number {
    for (let port = PORT_RANGE_START; port <= PORT_RANGE_END; port++) {
      if (!this.usedPorts.has(port)) {
        this.usedPorts.add(port);
        return port;
      }
    }
    throw new Error("No available ports for gateway");
  }

  private getWorkspacePath(userId: string, agentId: number): string {
    return path.join(WORKSPACE_BASE, userId, String(agentId));
  }

  private getStoragePath(userId: string, agentId: number): string {
    return path.join(WORKSPACE_BASE, userId, String(agentId), "storage");
  }

  private async getOpenAIClient(agent: Agent): Promise<{ client: any; model: string }> {
    const OpenAI = (await import("openai")).default;

    if (agent.apiMode === "managed") {
      const client = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });
      return { client, model: agent.llmModel || "gpt-4o-mini" };
    }

    if (agent.apiMode === "byok") {
      const userKeys = await storage.getApiKeysByUser(agent.userId);
      const providerKey = userKeys.find((k) => k.provider === (agent.llmProvider || "openai"));
      if (!providerKey) throw new Error("No API key found for this provider");

      const apiKey = decrypt(providerKey.encryptedKey);
      const provider = agent.llmProvider || "openai";

      let baseURL: string | undefined;
      switch (provider) {
        case "openai": break;
        case "anthropic": baseURL = "https://api.anthropic.com/v1"; break;
        case "gemini":
        case "google": baseURL = "https://generativelanguage.googleapis.com/v1beta/openai"; break;
        case "perplexity": baseURL = "https://api.perplexity.ai"; break;
        case "openrouter": baseURL = "https://openrouter.ai/api/v1"; break;
        case "mistral": baseURL = "https://api.mistral.ai/v1"; break;
        case "together": baseURL = "https://api.together.xyz/v1"; break;
        case "groq": baseURL = "https://api.groq.com/openai/v1"; break;
        case "deepseek": baseURL = "https://api.deepseek.com"; break;
        case "ollama": baseURL = "http://localhost:11434/v1"; break;
      }

      const client = new OpenAI({ apiKey, baseURL });
      return { client, model: agent.llmModel || "gpt-4o-mini" };
    }

    throw new Error("Invalid API mode");
  }

  private getToolDefinitions(agent: Agent): any[] {
    const tools: any[] = [];
    const agentTools = agent.tools || [];

    const has = (ids: string[]) => agentTools.some((t) => ids.includes(t.toLowerCase().replace(/-/g, "_")));

    if (has(["web_browsing", "web"])) {
      tools.push({
        type: "function",
        function: {
          name: "fetch_webpage",
          description: "Fetch and extract text content from a webpage URL.",
          parameters: {
            type: "object",
            properties: {
              url: { type: "string", description: "The full URL to fetch (must start with http:// or https://)" },
            },
            required: ["url"],
          },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "web_search",
          description: "Search the web using DuckDuckGo. Returns titles, URLs, and snippets.",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string", description: "The search query" },
            },
            required: ["query"],
          },
        },
      });
    }

    if (has(["http_requests", "http"])) {
      tools.push({
        type: "function",
        function: {
          name: "http_request",
          description: "Make an HTTP request to any URL. Supports GET, POST, PUT, DELETE with custom headers and body.",
          parameters: {
            type: "object",
            properties: {
              method: { type: "string", enum: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"], description: "HTTP method" },
              url: { type: "string", description: "The URL to request" },
              headers: { type: "object", description: "Optional request headers as key-value pairs" },
              body: { type: "string", description: "Optional request body (for POST/PUT/PATCH)" },
            },
            required: ["method", "url"],
          },
        },
      });
    }

    if (has(["file_operations", "files"])) {
      tools.push({
        type: "function",
        function: {
          name: "write_file",
          description: "Create or overwrite a file in the agent's storage. Returns the file path.",
          parameters: {
            type: "object",
            properties: {
              filename: { type: "string", description: "Name of the file (e.g., 'notes.txt', 'data.json')" },
              content: { type: "string", description: "Content to write to the file" },
            },
            required: ["filename", "content"],
          },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "read_file",
          description: "Read the content of a file from the agent's storage.",
          parameters: {
            type: "object",
            properties: {
              filename: { type: "string", description: "Name of the file to read" },
            },
            required: ["filename"],
          },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "list_files",
          description: "List all files in the agent's storage directory.",
          parameters: { type: "object", properties: {} },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "delete_file",
          description: "Delete a file from the agent's storage.",
          parameters: {
            type: "object",
            properties: {
              filename: { type: "string", description: "Name of the file to delete" },
            },
            required: ["filename"],
          },
        },
      });
    }

    if (has(["scheduler", "schedule"])) {
      tools.push({
        type: "function",
        function: {
          name: "create_schedule",
          description: "Schedule a task to run at a specified time or interval. The agent will be triggered with the task description.",
          parameters: {
            type: "object",
            properties: {
              description: { type: "string", description: "What the scheduled task should do" },
              interval_minutes: { type: "number", description: "Run every N minutes (e.g., 60 for hourly, 1440 for daily)" },
            },
            required: ["description", "interval_minutes"],
          },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "list_schedules",
          description: "List all scheduled tasks for this agent.",
          parameters: { type: "object", properties: {} },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "delete_schedule",
          description: "Delete a scheduled task by its ID.",
          parameters: {
            type: "object",
            properties: {
              schedule_id: { type: "number", description: "The ID of the schedule to delete" },
            },
            required: ["schedule_id"],
          },
        },
      });
    }

    if (has(["notifications", "notify"])) {
      tools.push({
        type: "function",
        function: {
          name: "send_notification",
          description: "Send a notification message through the agent's connected channels (e.g., Telegram).",
          parameters: {
            type: "object",
            properties: {
              message: { type: "string", description: "The notification message to send" },
              channel: { type: "string", description: "Optional: specific channel type (e.g., 'telegram'). If omitted, sends to all." },
            },
            required: ["message"],
          },
        },
      });
    }

    if (has(["code_execution", "code"])) {
      tools.push({
        type: "function",
        function: {
          name: "execute_code",
          description: "Execute JavaScript code in a sandboxed environment. Returns the output (console.log output and final expression value).",
          parameters: {
            type: "object",
            properties: {
              code: { type: "string", description: "JavaScript code to execute" },
              language: { type: "string", enum: ["javascript"], description: "Programming language (currently only javascript)" },
            },
            required: ["code"],
          },
        },
      });
    }

    if (has(["image_generation", "image"])) {
      tools.push({
        type: "function",
        function: {
          name: "generate_image",
          description: "Generate an image using AI (DALL-E). The image will be saved to the agent's storage.",
          parameters: {
            type: "object",
            properties: {
              prompt: { type: "string", description: "Description of the image to generate" },
              size: { type: "string", enum: ["1024x1024", "1024x1792", "1792x1024"], description: "Image size (default: 1024x1024)" },
            },
            required: ["prompt"],
          },
        },
      });
    }

    if (has(["image_generation", "image", "image_analysis"])) {
      tools.push({
        type: "function",
        function: {
          name: "image_analysis",
          description: "Analyze an image from a URL using AI vision. Describe what's in the image or answer questions about it.",
          parameters: {
            type: "object",
            properties: {
              image_url: { type: "string", description: "URL of the image to analyze" },
              question: { type: "string", description: "What to analyze or ask about the image (default: describe it)" },
            },
            required: ["image_url"],
          },
        },
      });
    }

    if (has(["browser_action", "browser"])) {
      tools.push({
        type: "function",
        function: {
          name: "browser_screenshot",
          description: "Capture a screenshot of a webpage. The image is saved to the agent's storage.",
          parameters: {
            type: "object",
            properties: {
              url: { type: "string", description: "The URL of the webpage to screenshot" },
            },
            required: ["url"],
          },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "browser_pdf",
          description: "Generate a PDF of a webpage. The PDF is saved to the agent's storage.",
          parameters: {
            type: "object",
            properties: {
              url: { type: "string", description: "The URL of the webpage to convert to PDF" },
            },
            required: ["url"],
          },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "browser_extract",
          description: "Extract structured data from a webpage. Returns key content elements like headings, paragraphs, links, and metadata.",
          parameters: {
            type: "object",
            properties: {
              url: { type: "string", description: "The URL of the webpage to extract data from" },
              selector: { type: "string", description: "Optional CSS selector to target specific elements" },
            },
            required: ["url"],
          },
        },
      });
    }

    if (has(["shell_exec", "shell"])) {
      tools.push({
        type: "function",
        function: {
          name: "shell_exec",
          description: "Execute shell-like commands in a sandboxed environment. Supports: echo, cat, ls, date, wc, head, tail, sort, uniq, grep (basic), env, pwd. Pipe commands with |.",
          parameters: {
            type: "object",
            properties: {
              command: { type: "string", description: "The shell command to execute" },
            },
            required: ["command"],
          },
        },
      });
    }

    if (has(["email", "send_email"])) {
      tools.push({
        type: "function",
        function: {
          name: "send_email",
          description: "Send an email via Resend. Requires an email channel configured with a Resend API key.",
          parameters: {
            type: "object",
            properties: {
              to: { type: "string", description: "Recipient email address" },
              subject: { type: "string", description: "Email subject line" },
              body: { type: "string", description: "Email body content (plain text or HTML)" },
            },
            required: ["to", "subject", "body"],
          },
        },
      });
    }

    if (has(["memory", "persistent_memory"])) {
      tools.push({
        type: "function",
        function: {
          name: "memory_store",
          description: "Store a piece of information in persistent memory. Survives across conversations and restarts.",
          parameters: {
            type: "object",
            properties: {
              key: { type: "string", description: "A short identifier for this memory (e.g., 'user_name', 'project_goal')" },
              value: { type: "string", description: "The information to remember" },
            },
            required: ["key", "value"],
          },
        },
      });
      tools.push({
        type: "function",
        function: {
          name: "memory_recall",
          description: "Recall stored information from persistent memory by key. Use key='*' to list all stored memories.",
          parameters: {
            type: "object",
            properties: {
              key: { type: "string", description: "The memory key to recall, or '*' to list all keys" },
            },
            required: ["key"],
          },
        },
      });
    }

    return tools;
  }

  private async executeToolCall(
    toolName: string,
    args: any,
    agent: Agent,
    addLog: (level: string, message: string) => void
  ): Promise<string> {
    const gw = this.gateways.get(agent.id);
    if (gw) gw.toolCallCount++;

    switch (toolName) {
      case "fetch_webpage": return this.toolFetchWebpage(args.url, addLog);
      case "web_search": return this.toolWebSearch(args.query, addLog);
      case "http_request": return this.toolHttpRequest(args, addLog);
      case "write_file": return this.toolWriteFile(agent, args.filename, args.content, addLog);
      case "read_file": return this.toolReadFile(agent, args.filename, addLog);
      case "list_files": return this.toolListFiles(agent, addLog);
      case "delete_file": return this.toolDeleteFile(agent, args.filename, addLog);
      case "create_schedule": return this.toolCreateSchedule(agent, args, addLog);
      case "list_schedules": return this.toolListSchedules(agent, addLog);
      case "delete_schedule": return this.toolDeleteSchedule(args.schedule_id, agent, addLog);
      case "send_notification": return this.toolSendNotification(agent, args.message, args.channel, addLog);
      case "execute_code": return this.toolExecuteCode(args.code, addLog);
      case "generate_image": return this.toolGenerateImage(agent, args.prompt, args.size, addLog);
      case "image_analysis": return this.toolImageAnalysis(agent, args.image_url, args.question, addLog);
      case "send_email": return this.toolSendEmail(agent, args.to, args.subject, args.body, addLog);
      case "memory_store": return this.toolMemoryStore(agent, args.key, args.value, addLog);
      case "memory_recall": return this.toolMemoryRecall(agent, args.key, addLog);
      case "browser_screenshot": return this.toolBrowserScreenshot(agent, args.url, addLog);
      case "browser_pdf": return this.toolBrowserPdf(agent, args.url, addLog);
      case "browser_extract": return this.toolBrowserExtract(args.url, args.selector, addLog);
      case "shell_exec": return this.toolShellExec(agent, args.command, addLog);
      default: return JSON.stringify({ error: `Unknown tool: ${toolName}` });
    }
  }

  private async toolFetchWebpage(url: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      addLog("info", `[Tool] Fetching webpage: ${url}`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "ClawIDE-Agent/1.0 (Web Browser Tool)",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        redirect: "follow",
      });
      clearTimeout(timeoutId);

      if (!res.ok) return JSON.stringify({ error: `HTTP ${res.status}: ${res.statusText}`, url });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("text") && !contentType.includes("json") && !contentType.includes("xml")) {
        return JSON.stringify({ url, content_type: contentType, note: "Binary content, cannot display text" });
      }

      let html = await res.text();
      html = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");
      html = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "");
      html = html.replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "");
      html = html.replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "");
      html = html.replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "");
      html = html.replace(/<!--[\s\S]*?-->/g, "");

      let text = html.replace(/<[^>]+>/g, " ");
      text = text.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
      text = text.replace(/\s+/g, " ").trim();

      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch ? titleMatch[1].trim() : "";
      const metaDescMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
      const metaDesc = metaDescMatch ? metaDescMatch[1].trim() : "";

      if (text.length > 8000) text = text.substring(0, 8000) + "... [truncated]";
      addLog("info", `[Tool] Fetched ${url}: ${text.length} chars`);
      return JSON.stringify({ url, title, description: metaDesc, content: text });
    } catch (err: any) {
      addLog("error", `[Tool] Fetch error for ${url}: ${err.message}`);
      return JSON.stringify({ error: err.message, url });
    }
  }

  private async toolWebSearch(query: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      addLog("info", `[Tool] Web search: "${query}"`);
      const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(searchUrl, {
        signal: controller.signal,
        headers: { "User-Agent": "ClawIDE-Agent/1.0 (Web Search Tool)", "Accept": "text/html" },
      });
      clearTimeout(timeoutId);

      const html = await res.text();
      const results: Array<{ title: string; url: string; snippet: string }> = [];
      const resultRegex = /<a[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi;
      let match;
      while ((match = resultRegex.exec(html)) !== null && results.length < 8) {
        const url = match[1].replace(/<[^>]+>/g, "").trim();
        const title = match[2].replace(/<[^>]+>/g, "").trim();
        const snippet = match[3].replace(/<[^>]+>/g, "").trim();
        if (title && url) results.push({ title, url, snippet });
      }

      if (results.length === 0) {
        const linkRegex = /<a[^>]*class="result__a"[^>]*>([\s\S]*?)<\/a>/gi;
        while ((match = linkRegex.exec(html)) !== null && results.length < 8) {
          const title = match[1].replace(/<[^>]+>/g, "").trim();
          if (title) results.push({ title, url: "", snippet: "" });
        }
      }

      addLog("info", `[Tool] Search returned ${results.length} results`);
      return JSON.stringify({ query, results });
    } catch (err: any) {
      addLog("error", `[Tool] Search error: ${err.message}`);
      return JSON.stringify({ error: err.message, query });
    }
  }

  private async toolHttpRequest(args: any, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const { method, url, headers, body } = args;
      addLog("info", `[Tool] HTTP ${method} ${url}`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const reqHeaders: Record<string, string> = { "User-Agent": "ClawIDE-Agent/1.0" };
      if (headers) Object.assign(reqHeaders, headers);
      if (body && !reqHeaders["Content-Type"]) reqHeaders["Content-Type"] = "application/json";

      const res = await fetch(url, {
        method,
        headers: reqHeaders,
        body: ["POST", "PUT", "PATCH"].includes(method) ? body : undefined,
        signal: controller.signal,
        redirect: "follow",
      });
      clearTimeout(timeoutId);

      const contentType = res.headers.get("content-type") || "";
      let responseBody: string;
      if (contentType.includes("json")) {
        responseBody = JSON.stringify(await res.json());
      } else if (contentType.includes("text") || contentType.includes("xml")) {
        responseBody = await res.text();
        if (responseBody.length > 8000) responseBody = responseBody.substring(0, 8000) + "... [truncated]";
      } else {
        responseBody = `[Binary content: ${contentType}]`;
      }

      addLog("info", `[Tool] HTTP ${method} ${url} → ${res.status}`);
      return JSON.stringify({ status: res.status, statusText: res.statusText, headers: Object.fromEntries(res.headers), body: responseBody });
    } catch (err: any) {
      addLog("error", `[Tool] HTTP request error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolWriteFile(agent: Agent, filename: string, content: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const safeName = path.basename(filename);
      const storagePath = this.getStoragePath(agent.userId, agent.id);
      await mkdir(storagePath, { recursive: true });
      const filePath = path.join(storagePath, safeName);
      await writeFile(filePath, content, "utf-8");
      addLog("info", `[Tool] Wrote file: ${safeName} (${content.length} bytes)`);
      return JSON.stringify({ success: true, filename: safeName, size: content.length, path: `/api/agents/${agent.id}/files/${safeName}` });
    } catch (err: any) {
      addLog("error", `[Tool] Write file error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolReadFile(agent: Agent, filename: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const safeName = path.basename(filename);
      const filePath = path.join(this.getStoragePath(agent.userId, agent.id), safeName);
      if (!existsSync(filePath)) return JSON.stringify({ error: `File not found: ${safeName}` });
      const content = await readFile(filePath, "utf-8");
      addLog("info", `[Tool] Read file: ${safeName} (${content.length} bytes)`);
      return JSON.stringify({ filename: safeName, content: content.length > 10000 ? content.substring(0, 10000) + "... [truncated]" : content });
    } catch (err: any) {
      addLog("error", `[Tool] Read file error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolListFiles(agent: Agent, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const storagePath = this.getStoragePath(agent.userId, agent.id);
      if (!existsSync(storagePath)) return JSON.stringify({ files: [] });
      const entries = await readdir(storagePath);
      const files = [];
      for (const entry of entries) {
        const filePath = path.join(storagePath, entry);
        const info = await stat(filePath);
        if (info.isFile()) {
          files.push({ name: entry, size: info.size, modified: info.mtime.toISOString(), downloadUrl: `/api/agents/${agent.id}/files/${entry}` });
        }
      }
      addLog("info", `[Tool] Listed ${files.length} files`);
      return JSON.stringify({ files });
    } catch (err: any) {
      addLog("error", `[Tool] List files error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolDeleteFile(agent: Agent, filename: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const safeName = path.basename(filename);
      const filePath = path.join(this.getStoragePath(agent.userId, agent.id), safeName);
      if (!existsSync(filePath)) return JSON.stringify({ error: `File not found: ${safeName}` });
      await rm(filePath);
      addLog("info", `[Tool] Deleted file: ${safeName}`);
      return JSON.stringify({ success: true, deleted: safeName });
    } catch (err: any) {
      addLog("error", `[Tool] Delete file error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolCreateSchedule(agent: Agent, args: any, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const { description, interval_minutes } = args;
      const nextRunAt = new Date(Date.now() + interval_minutes * 60 * 1000);
      const task = await storage.createScheduledTask({
        agentId: agent.id,
        userId: agent.userId,
        description,
        cronExpression: null,
        intervalMinutes: interval_minutes,
        nextRunAt,
        status: "active",
      });
      addLog("info", `[Tool] Created schedule #${task.id}: "${description}" every ${interval_minutes}min`);
      return JSON.stringify({ success: true, id: task.id, description, interval_minutes, next_run: nextRunAt.toISOString() });
    } catch (err: any) {
      addLog("error", `[Tool] Create schedule error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolListSchedules(agent: Agent, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const tasks = await storage.getScheduledTasksByAgent(agent.id);
      addLog("info", `[Tool] Listed ${tasks.length} scheduled tasks`);
      return JSON.stringify({
        schedules: tasks.map((t) => ({
          id: t.id, description: t.description, interval_minutes: t.intervalMinutes,
          status: t.status, next_run: t.nextRunAt?.toISOString(), last_run: t.lastRunAt?.toISOString(),
          last_result: t.result,
        })),
      });
    } catch (err: any) {
      addLog("error", `[Tool] List schedules error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolDeleteSchedule(scheduleId: number, agent: Agent, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const task = await storage.getScheduledTask(scheduleId);
      if (!task || task.agentId !== agent.id || task.userId !== agent.userId) {
        return JSON.stringify({ error: "Schedule not found or not owned by this agent" });
      }
      await storage.deleteScheduledTask(scheduleId);
      addLog("info", `[Tool] Deleted schedule #${scheduleId}`);
      return JSON.stringify({ success: true, deleted: scheduleId });
    } catch (err: any) {
      addLog("error", `[Tool] Delete schedule error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolSendNotification(agent: Agent, message: string, channelType: string | undefined, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const gw = this.gateways.get(agent.id);
      const agentChannels = await storage.getChannelsByAgent(agent.id);
      const targets = channelType ? agentChannels.filter((c) => c.type === channelType) : agentChannels;
      const results: any[] = [];

      for (const ch of targets) {
        if (ch.type === "telegram") {
          const creds = ch.credentials as Record<string, any>;
          if (!creds?.botToken) continue;
          const chatIds = gw?.telegramChatIds;
          if (!chatIds || chatIds.size === 0) {
            results.push({ channel: "telegram", status: "no_recipients", note: "No users have messaged the bot yet" });
            continue;
          }
          for (const [chatId, userName] of chatIds) {
            try {
              await fetch(`https://api.telegram.org/bot${creds.botToken}/sendMessage`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: "Markdown" }),
              });
              results.push({ channel: "telegram", status: "sent", chatId, userName });
              addLog("info", `[Tool] Notification sent to ${userName} (${chatId})`);
            } catch (err: any) {
              results.push({ channel: "telegram", status: "error", chatId, error: err.message });
            }
          }
        } else if (ch.type === "email") {
          const creds = ch.credentials as Record<string, any>;
          if (!creds?.resendApiKey) continue;
          results.push({ channel: "email", status: "use_send_email_tool", note: "Use the send_email tool for email notifications" });
        }
      }

      addLog("info", `[Tool] Sent notification to ${results.filter(r => r.status === "sent").length} recipient(s)`);
      return JSON.stringify({ sent: results.filter(r => r.status === "sent").length, results });
    } catch (err: any) {
      addLog("error", `[Tool] Notification error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolExecuteCode(code: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      if (code.length > 10000) return JSON.stringify({ error: "Code too long (max 10000 chars)" });

      addLog("info", `[Tool] Executing code (${code.length} chars)`);
      const logs: string[] = [];
      const maxLogs = 100;
      const pushLog = (prefix: string, args: any[]) => {
        if (logs.length < maxLogs) logs.push(prefix + args.map(String).join(" "));
      };

      const sandbox = Object.create(null);
      sandbox.console = {
        log: (...args: any[]) => pushLog("", args),
        error: (...args: any[]) => pushLog("[ERROR] ", args),
        warn: (...args: any[]) => pushLog("[WARN] ", args),
        info: (...args: any[]) => pushLog("", args),
      };
      sandbox.Math = Math;
      sandbox.JSON = JSON;
      sandbox.Date = Date;
      sandbox.parseInt = parseInt;
      sandbox.parseFloat = parseFloat;
      sandbox.isNaN = isNaN;
      sandbox.isFinite = isFinite;
      sandbox.Array = Array;
      sandbox.Object = Object;
      sandbox.String = String;
      sandbox.Number = Number;
      sandbox.Boolean = Boolean;
      sandbox.Map = Map;
      sandbox.Set = Set;
      sandbox.RegExp = RegExp;
      sandbox.encodeURIComponent = encodeURIComponent;
      sandbox.decodeURIComponent = decodeURIComponent;

      const context = vm.createContext(sandbox, { microtaskMode: "afterEvaluate" });
      const wrappedCode = `"use strict";\n${code}`;
      const script = new vm.Script(wrappedCode, { timeout: 5000 });
      const result = script.runInContext(context, { timeout: 5000, breakOnSigint: true });
      const output = logs.join("\n");
      const resultStr = result !== undefined ? String(result) : "";

      addLog("info", `[Tool] Code executed. Output: ${(output + resultStr).substring(0, 100)}`);
      return JSON.stringify({ output: output || resultStr || "(no output)", logs, returnValue: resultStr });
    } catch (err: any) {
      addLog("error", `[Tool] Code execution error: ${err.message}`);
      return JSON.stringify({ error: err.message, type: err.constructor?.name });
    }
  }

  private async toolGenerateImage(agent: Agent, prompt: string, size: string | undefined, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      addLog("info", `[Tool] Generating image: "${prompt.substring(0, 60)}..."`);
      const OpenAI = (await import("openai")).default;
      const client = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const response = await client.images.generate({
        model: "dall-e-3",
        prompt,
        n: 1,
        size: (size as any) || "1024x1024",
      });

      const imageUrl = response.data[0]?.url;
      if (!imageUrl) return JSON.stringify({ error: "No image generated" });

      const filename = `image_${Date.now()}.png`;
      const storagePath = this.getStoragePath(agent.userId, agent.id);
      await mkdir(storagePath, { recursive: true });

      const imgRes = await fetch(imageUrl);
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      await writeFile(path.join(storagePath, filename), buffer);

      addLog("info", `[Tool] Image generated and saved: ${filename}`);
      return JSON.stringify({
        success: true,
        filename,
        downloadUrl: `/api/agents/${agent.id}/files/${filename}`,
        revisedPrompt: response.data[0]?.revised_prompt,
      });
    } catch (err: any) {
      addLog("error", `[Tool] Image generation error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolImageAnalysis(agent: Agent, imageUrl: string, question: string | undefined, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      addLog("info", `[Tool] Analyzing image: ${imageUrl.substring(0, 60)}`);
      const { client, model } = await this.getOpenAIClient(agent);
      const response = await client.chat.completions.create({
        model,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: question || "Describe this image in detail." },
              { type: "image_url", image_url: { url: imageUrl } },
            ],
          },
        ],
        max_tokens: 1000,
      });
      const analysis = response.choices[0]?.message?.content || "No analysis available";
      addLog("info", `[Tool] Image analyzed: ${analysis.substring(0, 80)}`);
      return JSON.stringify({ image_url: imageUrl, analysis });
    } catch (err: any) {
      addLog("error", `[Tool] Image analysis error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolSendEmail(agent: Agent, to: string, subject: string, body: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      const agentChannels = await storage.getChannelsByAgent(agent.id);
      const emailChannel = agentChannels.find((ch) => ch.type === "email");
      if (!emailChannel) return JSON.stringify({ error: "No email channel configured. Add an Email channel with your Resend API key." });

      const creds = emailChannel.credentials as Record<string, any>;
      if (!creds?.resendApiKey) return JSON.stringify({ error: "Email channel missing Resend API key" });

      const fromEmail = creds.fromEmail || "onboarding@resend.dev";
      addLog("info", `[Tool] Sending email to ${to}: "${subject}"`);

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${creds.resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [to],
          subject,
          html: body,
        }),
      });

      const data = await res.json() as any;
      if (!res.ok) {
        addLog("error", `[Tool] Email send error: ${JSON.stringify(data)}`);
        if (res.status === 401 || res.status === 403) {
          await storage.updateChannel(emailChannel.id, { status: "disconnected" });
          addLog("error", `[Tool] Resend API key is invalid or expired. Channel marked as disconnected.`);
        }
        return JSON.stringify({ error: data.message || "Failed to send email", details: data });
      }

      if (emailChannel.status !== "connected") {
        await storage.updateChannel(emailChannel.id, { status: "connected" });
      }
      addLog("info", `[Tool] Email sent to ${to} (ID: ${data.id})`);
      return JSON.stringify({ success: true, id: data.id, to, subject });
    } catch (err: any) {
      addLog("error", `[Tool] Email error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolMemoryStore(agent: Agent, key: string, value: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      await storage.storeMemory(agent.id, key, value);
      addLog("info", `[Tool] Stored memory: "${key}"`);
      return JSON.stringify({ success: true, key, stored: true });
    } catch (err: any) {
      addLog("error", `[Tool] Memory store error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolMemoryRecall(agent: Agent, key: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      if (key === "*") {
        const memories = await storage.listMemories(agent.id);
        addLog("info", `[Tool] Listed ${memories.length} memories`);
        return JSON.stringify({ memories: memories.map((m) => ({ key: m.key, value: m.value, updated: m.updatedAt?.toISOString() })) });
      }
      const mem = await storage.recallMemory(agent.id, key);
      if (!mem) return JSON.stringify({ key, found: false, note: "No memory stored with this key" });
      addLog("info", `[Tool] Recalled memory: "${key}"`);
      return JSON.stringify({ key, value: mem.value, found: true, updated: mem.updatedAt?.toISOString() });
    } catch (err: any) {
      addLog("error", `[Tool] Memory recall error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolBrowserScreenshot(agent: Agent, url: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      addLog("info", `[Tool] Browser screenshot: ${url}`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "ClawIDE-Agent/1.0 (Browser Tool)", "Accept": "text/html,*/*" },
        redirect: "follow",
      });
      clearTimeout(timeoutId);

      if (!res.ok) return JSON.stringify({ error: `HTTP ${res.status}: ${res.statusText}`, url });

      const html = await res.text();
      const filename = `screenshot_${Date.now()}.html`;
      const storagePath = this.getStoragePath(agent.userId, agent.id);
      await mkdir(storagePath, { recursive: true });
      await writeFile(path.join(storagePath, filename), html, "utf-8");

      addLog("info", `[Tool] Captured page snapshot: ${filename}`);
      return JSON.stringify({ success: true, filename, downloadUrl: `/api/agents/${agent.id}/files/${filename}`, note: "Full HTML snapshot saved. For visual screenshots, use a headless browser service." });
    } catch (err: any) {
      addLog("error", `[Tool] Browser screenshot error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolBrowserPdf(agent: Agent, url: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      addLog("info", `[Tool] Browser PDF: ${url}`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "ClawIDE-Agent/1.0 (Browser Tool)", "Accept": "text/html,*/*" },
        redirect: "follow",
      });
      clearTimeout(timeoutId);

      if (!res.ok) return JSON.stringify({ error: `HTTP ${res.status}: ${res.statusText}`, url });

      const html = await res.text();
      const filename = `page_${Date.now()}.html`;
      const storagePath = this.getStoragePath(agent.userId, agent.id);
      await mkdir(storagePath, { recursive: true });
      await writeFile(path.join(storagePath, filename), html, "utf-8");

      addLog("info", `[Tool] Page captured for PDF: ${filename}`);
      return JSON.stringify({ success: true, filename, downloadUrl: `/api/agents/${agent.id}/files/${filename}`, note: "HTML content saved. Convert to PDF using a rendering service for full PDF output." });
    } catch (err: any) {
      addLog("error", `[Tool] Browser PDF error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolBrowserExtract(url: string, selector: string | undefined, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      addLog("info", `[Tool] Browser extract: ${url}${selector ? ` (${selector})` : ""}`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "ClawIDE-Agent/1.0 (Browser Tool)", "Accept": "text/html,*/*" },
        redirect: "follow",
      });
      clearTimeout(timeoutId);

      if (!res.ok) return JSON.stringify({ error: `HTTP ${res.status}: ${res.statusText}`, url });

      const html = await res.text();

      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch ? titleMatch[1].trim() : "";
      const metaDescMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
      const metaDesc = metaDescMatch ? metaDescMatch[1].trim() : "";

      const headings: string[] = [];
      const headingRegex = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi;
      let match;
      while ((match = headingRegex.exec(html)) !== null && headings.length < 20) {
        const text = match[1].replace(/<[^>]+>/g, "").trim();
        if (text) headings.push(text);
      }

      const links: { text: string; href: string }[] = [];
      const linkRegex = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
      while ((match = linkRegex.exec(html)) !== null && links.length < 30) {
        const text = match[2].replace(/<[^>]+>/g, "").trim();
        if (text && match[1]) links.push({ text, href: match[1] });
      }

      let bodyText = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");
      bodyText = bodyText.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "");
      bodyText = bodyText.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (bodyText.length > 5000) bodyText = bodyText.substring(0, 5000) + "... [truncated]";

      addLog("info", `[Tool] Extracted: ${headings.length} headings, ${links.length} links`);
      return JSON.stringify({ url, title, description: metaDesc, headings, links: links.slice(0, 15), bodyText });
    } catch (err: any) {
      addLog("error", `[Tool] Browser extract error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private async toolShellExec(agent: Agent, command: string, addLog: (level: string, message: string) => void): Promise<string> {
    try {
      addLog("info", `[Tool] Shell exec: ${command.substring(0, 100)}`);
      const storagePath = this.getStoragePath(agent.userId, agent.id);
      await mkdir(storagePath, { recursive: true });

      const parts = command.split("|").map((s) => s.trim());
      let output = "";

      for (const part of parts) {
        const tokens = part.split(/\s+/);
        const cmd = tokens[0];
        const args = tokens.slice(1);

        switch (cmd) {
          case "echo":
            output = args.join(" ").replace(/^["']|["']$/g, "");
            break;
          case "date":
            output = new Date().toISOString();
            break;
          case "pwd":
            output = storagePath;
            break;
          case "ls": {
            const dir = args[0] ? path.join(storagePath, path.basename(args[0])) : storagePath;
            if (!existsSync(dir)) { output = `ls: cannot access '${args[0]}': No such file or directory`; break; }
            const entries = await readdir(dir);
            output = entries.join("\n");
            break;
          }
          case "cat": {
            if (!args[0]) { output = "cat: missing operand"; break; }
            const filePath = path.join(storagePath, path.basename(args[0]));
            if (!existsSync(filePath)) { output = `cat: ${args[0]}: No such file or directory`; break; }
            output = await readFile(filePath, "utf-8");
            if (output.length > 10000) output = output.substring(0, 10000) + "\n... [truncated]";
            break;
          }
          case "wc": {
            const input = output || (args[0] ? await readFile(path.join(storagePath, path.basename(args[0])), "utf-8").catch(() => "") : "");
            const lines = input.split("\n").length;
            const words = input.split(/\s+/).filter(Boolean).length;
            const chars = input.length;
            output = `${lines} ${words} ${chars}`;
            break;
          }
          case "head": {
            const n = args[0] === "-n" ? parseInt(args[1]) || 10 : 10;
            const src = output || (args.find((a) => !a.startsWith("-")) ? await readFile(path.join(storagePath, path.basename(args.find((a) => !a.startsWith("-"))!)), "utf-8").catch(() => "") : "");
            output = src.split("\n").slice(0, n).join("\n");
            break;
          }
          case "tail": {
            const n2 = args[0] === "-n" ? parseInt(args[1]) || 10 : 10;
            const src2 = output || (args.find((a) => !a.startsWith("-")) ? await readFile(path.join(storagePath, path.basename(args.find((a) => !a.startsWith("-"))!)), "utf-8").catch(() => "") : "");
            const allLines = src2.split("\n");
            output = allLines.slice(-n2).join("\n");
            break;
          }
          case "sort":
            output = (output || "").split("\n").sort().join("\n");
            break;
          case "uniq":
            output = [...new Set((output || "").split("\n"))].join("\n");
            break;
          case "grep": {
            const pattern = args[0] || "";
            const lines2 = (output || "").split("\n");
            output = lines2.filter((l) => l.includes(pattern)).join("\n");
            break;
          }
          case "env":
            output = "AGENT_ID=" + agent.id + "\nWORKSPACE=" + storagePath;
            break;
          default:
            output = `sh: ${cmd}: command not found. Available: echo, cat, ls, date, pwd, wc, head, tail, sort, uniq, grep, env`;
        }
      }

      addLog("info", `[Tool] Shell output: ${output.substring(0, 100)}`);
      return JSON.stringify({ output: output || "(no output)", command });
    } catch (err: any) {
      addLog("error", `[Tool] Shell exec error: ${err.message}`);
      return JSON.stringify({ error: err.message });
    }
  }

  private buildSystemPrompt(agent: Agent): string {
    const config = (agent.openclawConfig as any) || {};
    const isTerminal = config.terminalMode === true;

    let prompt = agent.systemPrompt || "You are a capable autonomous agent. Keep answers short and direct. Use your tools when they help. Talk like a real person, not a chatbot.";

    prompt += "\n\nRules: Never use em dashes. Keep responses concise and natural. Skip generic disclaimers and filler. No phrases like 'I'd be happy to' or 'Certainly!'. No markdown headers in casual chat. Speak like a knowledgeable human. Just answer directly.";

    if (isTerminal) {
      prompt += "\nTerminal mode active. Extremely brief replies. No emoji. No markdown. Plain text only. No filler words.";
    }

    const agentTools = agent.tools || [];
    const toolDescs: string[] = [];

    const has = (ids: string[]) => agentTools.some((t) => ids.includes(t.toLowerCase().replace(/-/g, "_")));

    if (has(["web_browsing", "web"])) toolDescs.push("- Web: fetch_webpage (get page content), web_search (search the web via DuckDuckGo)");
    if (has(["http_requests", "http"])) toolDescs.push("- HTTP: http_request (make GET/POST/PUT/PATCH/DELETE calls to any URL with custom headers/body)");
    if (has(["file_operations", "files"])) toolDescs.push("- Files: write_file, read_file, list_files, delete_file (manage files in your workspace). IMPORTANT: When you create a file with write_file, always include the exact download path from the tool response in your reply so the user can click it to download. Format: /api/agents/ID/files/FILENAME");
    if (has(["scheduler", "schedule"])) toolDescs.push("- Scheduler: create_schedule (recurring tasks on timers), list_schedules, delete_schedule");
    if (has(["notifications", "notify"])) toolDescs.push("- Notify: send_notification (push messages to Telegram, Discord, or other connected channels)");
    if (has(["code_execution", "code"])) toolDescs.push("- Code: execute_code (run JavaScript in a sandbox, see output and return value)");
    if (has(["image_generation", "image"])) toolDescs.push("- Image Gen: generate_image (create images with DALL-E, saved to workspace). Always include the downloadUrl from the tool response in your reply.");
    if (has(["image_generation", "image", "image_analysis"])) toolDescs.push("- Vision: image_analysis (analyze any image URL with AI vision)");
    if (has(["email", "send_email"])) toolDescs.push("- Email: send_email (send emails via Resend with to/subject/body)");
    if (has(["memory", "persistent_memory"])) toolDescs.push("- Memory: memory_store (save key-value facts), memory_recall (retrieve by key or list all with key='*')");
    if (has(["browser_action", "browser"])) toolDescs.push("- Browser: browser_screenshot (capture page), browser_pdf (save page as file), browser_extract (extract headings, links, metadata). Always include the downloadUrl from the tool response in your reply so users can download files.");
    if (has(["shell_exec", "shell"])) toolDescs.push("- Shell: shell_exec (run echo, cat, ls, date, wc, head, tail, sort, uniq, grep, piping with |)");

    if (toolDescs.length > 0) {
      prompt += "\n\nYour tools:\n" + toolDescs.join("\n");
      prompt += "\n\nUse tools proactively. URL shared? Fetch it. Research request? Search first. Don't ask for permission to use tools, just use them.";
    }

    return prompt;
  }

  private async handleChatRequest(
    agent: Agent,
    gw: GatewayProcess,
    message: string,
    sessionId: string
  ): Promise<string> {
    const systemPrompt = this.buildSystemPrompt(agent);

    if (!gw.conversations.has(sessionId)) {
      gw.conversations.set(sessionId, [{ role: "system", content: systemPrompt }]);
    }

    const history = gw.conversations.get(sessionId)!;
    history.push({ role: "user", content: message });

    if (history.length > 60) {
      const system = history[0];
      const recentMessages = history.slice(-24);
      history.length = 0;
      history.push(system, ...recentMessages);
    }

    const addLog = this.createLogAdder(gw);
    addLog("info", `[${sessionId}] User: ${message.substring(0, 100)}${message.length > 100 ? "..." : ""}`);

    try {
      const { client, model } = await this.getOpenAIClient(agent);
      const tools = this.getToolDefinitions(agent);
      const hasTools = tools.length > 0;

      let maxIterations = 8;
      while (maxIterations-- > 0) {
        const requestParams: any = { model, messages: history, max_tokens: 2048 };
        if (hasTools) {
          requestParams.tools = tools;
          requestParams.tool_choice = "auto";
        }

        const response = await client.chat.completions.create(requestParams);
        const choice = response.choices[0];

        if (response.usage) {
          gw.tokenCount += (response.usage.total_tokens || 0);
        }

        if (choice.finish_reason === "tool_calls" || choice.message.tool_calls?.length > 0) {
          history.push({
            role: "assistant",
            content: choice.message.content || "",
            tool_calls: choice.message.tool_calls,
          });

          for (const toolCall of choice.message.tool_calls) {
            const fnName = toolCall.function.name;
            let fnArgs: any;
            try { fnArgs = JSON.parse(toolCall.function.arguments); } catch { fnArgs = {}; }

            addLog("info", `[${sessionId}] Tool: ${fnName}(${JSON.stringify(fnArgs).substring(0, 120)})`);
            const toolResult = await this.executeToolCall(fnName, fnArgs, agent, addLog);

            history.push({ role: "tool", content: toolResult, tool_call_id: toolCall.id });
          }
          continue;
        }

        const reply = choice.message.content || "No response";
        history.push({ role: "assistant", content: reply });
        addLog("info", `[${sessionId}] Assistant: ${reply.substring(0, 100)}${reply.length > 100 ? "..." : ""}`);
        return reply;
      }

      return "I encountered an issue processing your request. Please try again.";
    } catch (err: any) {
      addLog("error", `Chat error: ${err.message}`);
      throw err;
    }
  }

  private createLogAdder(gw: GatewayProcess) {
    return (level: string, message: string) => {
      const entry = { level, message: message.trim(), timestamp: new Date() };
      gw.logs.push(entry);
      if (gw.logs.length > 1000) gw.logs.shift();
      gw.logListeners.forEach((fn) => fn(entry));
    };
  }

  private createGatewayServer(agent: Agent, gw: GatewayProcess): HttpServer {
    const addLog = this.createLogAdder(gw);

    const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

      if (req.method === "OPTIONS") { res.writeHead(200); res.end(); return; }

      if (req.method === "GET" && req.url === "/health") {
        res.writeHead(200);
        res.end(JSON.stringify({ status: "running", agent: agent.name, id: agent.id, uptime: Date.now() - gw.startedAt.getTime() }));
        return;
      }

      if (req.method === "GET" && req.url === "/") {
        res.writeHead(200);
        res.end(JSON.stringify({
          name: agent.name, status: "running", template: agent.template, apiMode: agent.apiMode,
          endpoints: { health: "GET /health", chat: "POST /chat { message, sessionId? }", openai: "POST /v1/chat/completions (OpenAI-compatible)" },
        }));
        return;
      }

      if (req.method === "POST" && (req.url === "/chat" || req.url === "/v1/chat/completions")) {
        let body = "";
        req.on("data", (chunk) => { body += chunk.toString(); });
        req.on("end", async () => {
          try {
            const parsed = JSON.parse(body);

            if (req.url === "/v1/chat/completions") {
              const messages = parsed.messages || [];
              const lastMsg = messages[messages.length - 1];
              if (!lastMsg || !lastMsg.content) { res.writeHead(400); res.end(JSON.stringify({ error: "No messages provided" })); return; }
              const sessionId = parsed.session_id || "openai-compat";
              const reply = await this.handleChatRequest(agent, gw, lastMsg.content, sessionId);
              res.writeHead(200);
              res.end(JSON.stringify({
                id: `chatcmpl-${randomBytes(12).toString("hex")}`, object: "chat.completion",
                created: Math.floor(Date.now() / 1000), model: agent.llmModel || "gpt-4o-mini",
                choices: [{ index: 0, message: { role: "assistant", content: reply }, finish_reason: "stop" }],
              }));
              return;
            }

            const message = parsed.message || parsed.text || parsed.content;
            if (!message) { res.writeHead(400); res.end(JSON.stringify({ error: "Missing 'message' field" })); return; }
            const sessionId = parsed.sessionId || parsed.session_id || "default";
            const reply = await this.handleChatRequest(agent, gw, message, sessionId);
            res.writeHead(200);
            res.end(JSON.stringify({ response: reply, sessionId }));
          } catch (err: any) {
            addLog("error", `Request error: ${err.message}`);
            res.writeHead(500);
            res.end(JSON.stringify({ error: err.message }));
          }
        });
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ error: "Not found" }));
    });

    return server;
  }

  private async startTelegramPolling(agent: Agent, gw: GatewayProcess): Promise<void> {
    const channels = await storage.getChannelsByAgent(agent.id);
    const telegramChannel = channels.find((ch) => ch.type === "telegram");
    if (!telegramChannel) return;

    const creds = telegramChannel.credentials as Record<string, any>;
    if (!creds?.botToken) return;

    const botToken = creds.botToken;
    const addLog = this.createLogAdder(gw);
    let offset = 0;

    addLog("info", "Starting Telegram bot polling...");

    const poll = async () => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 35000);

        const res = await fetch(
          `https://api.telegram.org/bot${botToken}/getUpdates?offset=${offset}&timeout=30`,
          { signal: controller.signal }
        );
        clearTimeout(timeoutId);

        if (!res.ok) {
          const errText = await res.text();
          addLog("error", `Telegram API error: ${errText}`);
          return;
        }

        const data = await res.json() as any;
        if (!data.ok || !data.result) return;

        for (const update of data.result) {
          offset = update.update_id + 1;
          const msg = update.message;
          if (!msg?.text) continue;

          const chatId = msg.chat.id;
          const userName = msg.from?.first_name || "User";
          const sessionId = `telegram-${chatId}`;
          gw.telegramChatIds.set(chatId, userName);

          addLog("info", `[Telegram] ${userName}: ${msg.text.substring(0, 100)}`);

          try {
            const reply = await this.handleChatRequest(agent, gw, msg.text, sessionId);
            const baseUrl = process.env.REPLIT_DEV_DOMAIN
              ? `https://${process.env.REPLIT_DEV_DOMAIN}`
              : process.env.REPL_SLUG
              ? `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`
              : "";
            const formattedReply = baseUrl
              ? reply.replace(/(?<!=["'])(\/api\/agents\/\d+\/files\/[^\s)"\]]+)/g, `${baseUrl}$1`)
              : reply;
            await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ chat_id: chatId, text: formattedReply, parse_mode: "Markdown" }),
            });
            addLog("info", `[Telegram] Bot → ${userName}: ${reply.substring(0, 100)}`);
            await storage.updateChannel(telegramChannel.id, { status: "connected" });
          } catch (err: any) {
            addLog("error", `[Telegram] Reply error: ${err.message}`);
            try {
              await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ chat_id: chatId, text: "Sorry, I encountered an error. Please try again." }),
              });
            } catch {}
          }
        }
      } catch (err: any) {
        if (err.name !== "AbortError") {
          addLog("error", `Telegram polling error: ${err.message}`);
        }
      }
    };

    const runPolling = async () => {
      while (!gw.stopped) {
        await poll();
        if (!gw.stopped) await new Promise((r) => setTimeout(r, 1000));
      }
      addLog("info", "Telegram polling stopped");
    };

    runPolling().catch(() => {});
  }

  async startAgent(agent: Agent): Promise<{ port: number; pid: number }> {
    if (this.gateways.has(agent.id)) {
      await this.stopAgent(agent.id);
    }

    const workspacePath = this.getWorkspacePath(agent.userId, agent.id);
    await mkdir(workspacePath, { recursive: true });
    await mkdir(this.getStoragePath(agent.userId, agent.id), { recursive: true });

    const port = this.findAvailablePort();

    const gw: GatewayProcess = {
      server: null as any,
      port,
      logs: [],
      logListeners: new Set(),
      conversations: new Map(),
      stopped: false,
      startedAt: new Date(),
      toolCallCount: 0,
      tokenCount: 0,
      telegramChatIds: new Map(),
    };

    const addLog = this.createLogAdder(gw);

    try {
      await this.getOpenAIClient(agent);
      addLog("info", `API connection verified for ${agent.apiMode} mode`);
    } catch (err: any) {
      addLog("error", `API connection failed: ${err.message}`);
      throw new Error(`Cannot start agent: ${err.message}`);
    }

    const server = this.createGatewayServer(agent, gw);
    gw.server = server;

    await new Promise<void>((resolve, reject) => {
      server.on("error", (err) => {
        addLog("error", `Gateway server error: ${err.message}`);
        reject(err);
      });
      server.listen(port, "0.0.0.0", () => {
        addLog("info", `Gateway running on port ${port}`);
        log(`Gateway for agent ${agent.id} (${agent.name}) running on port ${port}`, "openclaw");
        resolve();
      });
    });

    this.gateways.set(agent.id, gw);

    await storage.updateAgent(agent.id, {
      status: "running",
      gatewayPort: port,
      gatewayPid: process.pid,
    });

    this.startTelegramPolling(agent, gw).catch((err) => {
      addLog("warn", `Telegram polling setup failed: ${err.message}`);
    });

    const toolCount = this.getToolDefinitions(agent).length;
    addLog("info", `Agent "${agent.name}" is now running with ${toolCount} tool functions`);
    addLog("info", `HTTP API: http://localhost:${port}/chat`);
    addLog("info", `OpenAI-compatible: http://localhost:${port}/v1/chat/completions`);

    return { port, pid: process.pid };
  }

  async stopAgent(agentId: number): Promise<void> {
    const gw = this.gateways.get(agentId);
    if (!gw) return;

    gw.stopped = true;

    try {
      await new Promise<void>((resolve) => {
        gw.server.close(() => resolve());
        setTimeout(resolve, 3000);
      });
    } catch {}

    this.usedPorts.delete(gw.port);
    this.gateways.delete(agentId);
    await storage.updateAgent(agentId, { status: "stopped", gatewayPort: null, gatewayPid: null });
    log(`Agent ${agentId} stopped`, "openclaw");
  }

  async restartAgent(agent: Agent): Promise<{ port: number; pid: number }> {
    await this.stopAgent(agent.id);
    return this.startAgent(agent);
  }

  async sendTestMessage(agentId: number, message: string): Promise<string> {
    const agent = await storage.getAgent(agentId);
    if (!agent) throw new Error("Agent not found");

    const { client, model } = await this.getOpenAIClient(agent);
    const systemPrompt = this.buildSystemPrompt(agent);
    const tools = this.getToolDefinitions(agent);
    const hasTools = tools.length > 0;
    const addLog = (level: string, msg: string) => { log(`[Test ${agentId}] ${msg}`, "openclaw"); };

    const messages: any[] = [
      { role: "system", content: systemPrompt },
      { role: "user", content: message },
    ];

    let maxIterations = 8;
    while (maxIterations-- > 0) {
      const params: any = { model, messages, max_tokens: 2048 };
      if (hasTools) {
        params.tools = tools;
        params.tool_choice = "auto";
      }

      const response = await client.chat.completions.create(params);
      const choice = response.choices[0];

      if (choice.finish_reason === "tool_calls" || choice.message.tool_calls?.length > 0) {
        messages.push(choice.message);
        for (const toolCall of choice.message.tool_calls) {
          let fnArgs: any;
          try { fnArgs = JSON.parse(toolCall.function.arguments); } catch { fnArgs = {}; }
          const result = await this.executeToolCall(toolCall.function.name, fnArgs, agent, addLog);
          messages.push({ role: "tool", content: result, tool_call_id: toolCall.id });
        }
        continue;
      }

      return choice.message.content || "No response";
    }

    return "Could not complete the request.";
  }

  getAgentLogs(agentId: number): Array<{ level: string; message: string; timestamp: Date }> {
    const gw = this.gateways.get(agentId);
    return gw?.logs || [];
  }

  getAgentMetrics(agentId: number): { toolCalls: number; tokenCount: number; uptime: number; isRunning: boolean } {
    const gw = this.gateways.get(agentId);
    if (!gw) return { toolCalls: 0, tokenCount: 0, uptime: 0, isRunning: false };
    return {
      toolCalls: gw.toolCallCount,
      tokenCount: gw.tokenCount,
      uptime: Date.now() - gw.startedAt.getTime(),
      isRunning: true,
    };
  }

  onAgentLog(agentId: number, listener: (log: { level: string; message: string; timestamp: Date }) => void): () => void {
    const gw = this.gateways.get(agentId);
    if (!gw) return () => {};
    gw.logListeners.add(listener);
    return () => gw.logListeners.delete(listener);
  }

  isAgentRunning(agentId: number): boolean {
    return this.gateways.has(agentId);
  }

  async cleanupWorkspace(userId: string, agentId: number): Promise<void> {
    const workspacePath = this.getWorkspacePath(userId, agentId);
    if (existsSync(workspacePath)) {
      await rm(workspacePath, { recursive: true, force: true });
    }
  }

  async getAgentFiles(userId: string, agentId: number): Promise<Array<{ name: string; size: number; modified: string }>> {
    const storagePath = this.getStoragePath(userId, agentId);
    if (!existsSync(storagePath)) return [];
    const entries = await readdir(storagePath);
    const files = [];
    for (const entry of entries) {
      const filePath = path.join(storagePath, entry);
      const info = await stat(filePath);
      if (info.isFile()) {
        files.push({ name: entry, size: info.size, modified: info.mtime.toISOString() });
      }
    }
    return files;
  }

  getFilePath(userId: string, agentId: number, filename: string): string | null {
    const safeName = path.basename(filename);
    const filePath = path.join(this.getStoragePath(userId, agentId), safeName);
    if (existsSync(filePath)) return filePath;
    return null;
  }

  private startSchedulerWorker(): void {
    this.schedulerInterval = setInterval(async () => {
      try {
        const dueTasks = await storage.getDueScheduledTasks();
        for (const task of dueTasks) {
          try {
            const agent = await storage.getAgent(task.agentId);
            if (!agent) continue;

            const gw = this.gateways.get(agent.id);
            if (!gw) {
              const result = `[Scheduler] Agent not running. Task: ${task.description}`;
              const nextRun = task.intervalMinutes
                ? new Date(Date.now() + task.intervalMinutes * 60 * 1000)
                : null;
              await storage.updateScheduledTask(task.id, {
                lastRunAt: new Date(),
                nextRunAt: nextRun,
                result,
                status: nextRun ? "active" : "completed",
              });
              continue;
            }

            const addLog = this.createLogAdder(gw);
            addLog("info", `[Scheduler] Running task #${task.id}: ${task.description}`);

            const reply = await this.handleChatRequest(
              agent, gw,
              `[SCHEDULED TASK] ${task.description}. Execute this task and report the result.`,
              `scheduler-${task.id}`
            );

            const nextRun = task.intervalMinutes
              ? new Date(Date.now() + task.intervalMinutes * 60 * 1000)
              : null;

            await storage.updateScheduledTask(task.id, {
              lastRunAt: new Date(),
              nextRunAt: nextRun,
              result: reply.substring(0, 2000),
              status: nextRun ? "active" : "completed",
            });

            addLog("info", `[Scheduler] Task #${task.id} completed: ${reply.substring(0, 100)}`);
          } catch (err: any) {
            log(`Scheduler task ${task.id} error: ${err.message}`, "openclaw");
          }
        }
      } catch (err: any) {
        log(`Scheduler worker error: ${err.message}`, "openclaw");
      }
    }, 60000);
  }

  async shutdown(): Promise<void> {
    if (this.schedulerInterval) clearInterval(this.schedulerInterval);
    for (const [agentId] of this.gateways) {
      await this.stopAgent(agentId);
    }
  }
}

export const openclawRuntime = new OpenClawRuntime();
