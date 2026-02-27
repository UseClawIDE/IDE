import type { Express } from "express";
import { type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { z } from "zod";
import { storage } from "./storage";
import { privyAuthMiddleware, getPrivyUserId } from "./privy-auth";
import { openclawRuntime } from "./openclaw-runtime";
import { encrypt, decrypt } from "./encryption";
import { randomBytes } from "crypto";
import Stripe from "stripe";

const createAgentSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  template: z.string().min(1).default("custom"),
  tools: z.array(z.string()).default([]),
  riskMode: z.enum(["safe", "standard", "power"]).default("standard"),
  apiMode: z.enum(["managed", "byok"]).default("managed"),
  llmProvider: z.string().nullable().optional(),
  llmModel: z.string().nullable().optional(),
  systemPrompt: z.string().max(10000).nullable().optional(),
});

const updateAgentSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  template: z.string().optional(),
  tools: z.array(z.string()).optional(),
  riskMode: z.enum(["safe", "standard", "power"]).optional(),
  apiMode: z.enum(["managed", "byok"]).optional(),
  llmProvider: z.string().nullable().optional(),
  llmModel: z.string().nullable().optional(),
  systemPrompt: z.string().max(10000).nullable().optional(),
  openclawConfig: z.record(z.unknown()).nullable().optional(),
});

const createChannelSchema = z.object({
  type: z.string().min(1),
  credentials: z.record(z.unknown()).optional().default({}),
  config: z.record(z.unknown()).optional().default({}),
});

const createApiKeySchema = z.object({
  provider: z.string().min(1),
  apiKey: z.string().min(1),
  label: z.string().max(100).optional(),
});

let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2025-04-30.basil",
  });
}

const isAuthenticated = privyAuthMiddleware;

const TIERS = {
  free: { dailyLimit: -1, monthlyLimit: -1, maxAgents: -1, maxChannelsPerAgent: -1 },
  pro: { dailyLimit: -1, monthlyLimit: -1, maxAgents: -1, maxChannelsPerAgent: -1 },
  enterprise: { dailyLimit: -1, monthlyLimit: -1, maxAgents: -1, maxChannelsPerAgent: -1 },
};

function getUserId(req: any): string {
  return getPrivyUserId(req);
}

async function getUserTier(userId: string): Promise<string> {
  const sub = await storage.getSubscriptionByUser(userId);
  return sub?.tier || "free";
}

function generatePlatformKey(): string {
  return `CLAW_sk_${randomBytes(24).toString("hex")}`;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ====== AGENTS ======
  app.post("/api/agents", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const parsed = createAgentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten().fieldErrors });
      }

      const { name, description, template, tools, riskMode, apiMode, llmProvider, llmModel, systemPrompt } = parsed.data;
      const platformKey = generatePlatformKey();

      const agent = await storage.createAgent({
        userId,
        name,
        description,
        template,
        tools,
        riskMode,
        apiMode,
        llmProvider: llmProvider || null,
        llmModel: llmModel || null,
        systemPrompt: systemPrompt || null,
        platformKey,
        openclawConfig: null,
      });

      res.status(201).json(agent);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/agents", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agents = await storage.getAgentsByUser(userId);
      res.json(agents);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/agents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }
      res.json(agent);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.patch("/api/agents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      const parsed = updateAgentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten().fieldErrors });
      }

      const { name, description, template, tools, riskMode, apiMode, llmProvider, llmModel, systemPrompt, openclawConfig } = parsed.data;
      const updated = await storage.updateAgent(agent.id, {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(template !== undefined && { template }),
        ...(tools !== undefined && { tools }),
        ...(riskMode !== undefined && { riskMode }),
        ...(apiMode !== undefined && { apiMode }),
        ...(llmProvider !== undefined && { llmProvider }),
        ...(llmModel !== undefined && { llmModel }),
        ...(systemPrompt !== undefined && { systemPrompt }),
        ...(openclawConfig !== undefined && { openclawConfig }),
      });

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete("/api/agents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      await openclawRuntime.stopAgent(agent.id);
      await openclawRuntime.cleanupWorkspace(agent.userId, agent.id);
      await storage.deleteAgent(agent.id);

      res.status(204).send();
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== AGENT LIFECYCLE ======
  app.post("/api/agents/:id/start", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      const result = await openclawRuntime.startAgent(agent);
      res.json({ status: "running", ...result });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/agents/:id/stop", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      await openclawRuntime.stopAgent(agent.id);
      res.json({ status: "stopped" });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/agents/:id/restart", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      const result = await openclawRuntime.restartAgent(agent);
      res.json({ status: "running", ...result });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== TEST CONSOLE ======
  app.post("/api/agents/:id/test", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      const tier = await getUserTier(userId);
      const tierLimits = TIERS[tier as keyof typeof TIERS] || TIERS.free;

      const today = new Date().toISOString().split("T")[0];
      let usageLog = await storage.getUsageLogByDate(userId, today);

      if (!usageLog) {
        usageLog = await storage.createUsageLog({
          userId,
          agentId: agent.id,
          requestCount: 0,
          tokenCount: 0,
          date: today,
          tier,
        });
      }


      const { message } = req.body;
      if (!message) {
        return res.status(400).json({ message: "Message is required" });
      }

      const startTime = Date.now();
      const response = await openclawRuntime.sendTestMessage(agent.id, message);
      const duration = Date.now() - startTime;

      await storage.updateUsageLog(usageLog.id, {
        requestCount: usageLog.requestCount + 1,
      });

      res.json({ response, duration });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== AGENT LOGS ======
  app.get("/api/agents/:id/logs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      const logs = openclawRuntime.getAgentLogs(agent.id);
      res.json(logs);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== CHANNELS ======
  app.post("/api/agents/:id/channels", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      const parsed = createChannelSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten().fieldErrors });
      }

      const { type, credentials, config } = parsed.data;

      const comingSoonChannels = ["whatsapp", "signal"];
      let validatedStatus = comingSoonChannels.includes(type) ? "coming_soon" : "disconnected";

      if (type === "email" && credentials?.resendApiKey) {
        try {
          const resendRes = await fetch("https://api.resend.com/api-keys", {
            headers: { "Authorization": `Bearer ${credentials.resendApiKey}` },
          });
          if (resendRes.ok) {
            validatedStatus = "connected";
          } else {
            return res.status(400).json({ message: "Invalid Resend API key. Please check your key and try again." });
          }
        } catch {
          return res.status(400).json({ message: "Could not validate Resend API key. Please check your internet connection and try again." });
        }
      }

      if (type === "telegram" && credentials?.botToken) {
        try {
          const tgRes = await fetch(`https://api.telegram.org/bot${credentials.botToken}/getMe`);
          const tgData = await tgRes.json() as any;
          if (tgData.ok) {
            validatedStatus = "connected";
          } else {
            return res.status(400).json({ message: "Invalid Telegram bot token. Please check your token from @BotFather and try again." });
          }
        } catch {
          return res.status(400).json({ message: "Could not validate Telegram bot token. Please check your connection and try again." });
        }
      }

      const channel = await storage.createChannel({
        agentId: agent.id,
        type,
        credentials,
        config,
        status: validatedStatus,
      });

      res.status(201).json(channel);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/agents/:id/channels", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      const channelsList = await storage.getChannelsByAgent(agent.id);
      res.json(channelsList);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete("/api/agents/:id/channels/:channelId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      await storage.deleteChannel(parseInt(req.params.channelId));
      res.status(204).send();
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.patch("/api/agents/:id/channels/:channelId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }

      const { status, credentials, config } = req.body;
      const channelId = parseInt(req.params.channelId);
      const existingChannel = await storage.getChannel(channelId);

      if (!existingChannel || existingChannel.agentId !== agent.id) {
        return res.status(404).json({ message: "Channel not found" });
      }

      const comingSoonChannels = ["whatsapp", "signal"];
      let newStatus = comingSoonChannels.includes(existingChannel.type) ? undefined : status;

      if (credentials) {
        if (existingChannel.type === "email" && credentials.resendApiKey) {
          try {
            const resendRes = await fetch("https://api.resend.com/api-keys", {
              headers: { "Authorization": `Bearer ${credentials.resendApiKey}` },
            });
            if (!resendRes.ok) {
              return res.status(400).json({ message: "Invalid Resend API key." });
            }
            newStatus = "connected";
          } catch {
            return res.status(503).json({ message: "Could not validate Resend API key. Please try again later." });
          }
        }

        if (existingChannel.type === "telegram" && credentials.botToken) {
          try {
            const tgRes = await fetch(`https://api.telegram.org/bot${credentials.botToken}/getMe`);
            const tgData = await tgRes.json() as any;
            if (!tgData.ok) {
              return res.status(400).json({ message: "Invalid Telegram bot token." });
            }
            newStatus = "connected";
          } catch {
            return res.status(503).json({ message: "Could not validate Telegram bot token. Please try again later." });
          }
        }
      }

      const updated = await storage.updateChannel(channelId, {
        ...(newStatus !== undefined && { status: newStatus }),
        ...(credentials !== undefined && { credentials }),
        ...(config !== undefined && { config }),
      });

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== API KEYS (BYOK) ======
  app.post("/api/api-keys", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const parsed = createApiKeySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten().fieldErrors });
      }
      const { provider, apiKey, label } = parsed.data;

      const encryptedKey = encrypt(apiKey);

      const key = await storage.createApiKey({
        userId,
        provider,
        encryptedKey,
        label: label || provider,
      });

      res.status(201).json({
        id: key.id,
        provider: key.provider,
        label: key.label,
        maskedKey: `...${apiKey.slice(-4)}`,
        createdAt: key.createdAt,
      });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/api-keys", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const keys = await storage.getApiKeysByUser(userId);

      const masked = keys.map((k) => {
        let lastFour = "****";
        try {
          const decrypted = decrypt(k.encryptedKey);
          lastFour = decrypted.slice(-4);
        } catch {}

        return {
          id: k.id,
          provider: k.provider,
          label: k.label,
          maskedKey: `...${lastFour}`,
          createdAt: k.createdAt,
        };
      });

      res.json(masked);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete("/api/api-keys/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const key = await storage.getApiKey(parseInt(req.params.id));
      if (!key || key.userId !== userId) {
        return res.status(404).json({ message: "API key not found" });
      }

      await storage.deleteApiKey(key.id);
      res.status(204).send();
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== USAGE ======
  app.get("/api/usage", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const tier = await getUserTier(userId);
      const tierLimits = TIERS[tier as keyof typeof TIERS] || TIERS.free;

      const today = new Date().toISOString().split("T")[0];
      const todayUsage = await storage.getUsageLogByDate(userId, today);

      const allUsage = await storage.getUsageLogsByUser(userId);
      const monthStart = new Date();
      monthStart.setDate(1);
      const monthlyTotal = allUsage
        .filter((u) => new Date(u.date) >= monthStart)
        .reduce((sum, u) => sum + u.requestCount, 0);

      res.json({
        tier,
        limits: tierLimits,
        today: {
          requests: todayUsage?.requestCount || 0,
          tokens: todayUsage?.tokenCount || 0,
        },
        monthly: {
          requests: monthlyTotal,
        },
        history: allUsage.slice(0, 30),
      });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== SUBSCRIPTIONS / STRIPE ======
  app.get("/api/subscriptions/current", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const sub = await storage.getSubscriptionByUser(userId);
      res.json(sub || { tier: "free", status: "active" });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/subscriptions/checkout", isAuthenticated, async (req: any, res) => {
    return res.status(503).json({ message: "Pricing plans are coming soon. All features are currently free during our open beta." });
  });

  app.post("/api/webhooks/stripe", async (req: any, res) => {
    try {
      if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
        return res.status(200).send();
      }

      const sig = req.headers["stripe-signature"];
      const event = stripe!.webhooks.constructEvent(
        req.rawBody as Buffer,
        sig!,
        process.env.STRIPE_WEBHOOK_SECRET!
      );

      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object as Stripe.Checkout.Session;
          const userId = session.metadata?.userId;
          const tier = session.metadata?.tier;

          if (userId && tier) {
            const existing = await storage.getSubscriptionByUser(userId);
            if (existing) {
              await storage.updateSubscription(existing.id, {
                tier,
                stripeCustomerId: session.customer as string,
                stripeSubscriptionId: session.subscription as string,
                status: "active",
              });
            } else {
              await storage.createSubscription({
                userId,
                tier,
                stripeCustomerId: session.customer as string || null,
                stripeSubscriptionId: session.subscription as string || null,
                status: "active",
                currentPeriodEnd: null,
              });
            }
          }
          break;
        }
        case "customer.subscription.deleted": {
          const sub = event.data.object as Stripe.Subscription;
          const existingSub = await storage.getSubscriptionByUser(sub.metadata?.userId || "");
          if (existingSub) {
            await storage.updateSubscription(existingSub.id, {
              tier: "free",
              status: "cancelled",
            });
          }
          break;
        }
      }

      res.status(200).send();
    } catch (err: any) {
      res.status(400).json({ message: err.message });
    }
  });

  app.post("/api/subscriptions/portal", isAuthenticated, async (req: any, res) => {
    return res.status(503).json({ message: "Subscription management is coming soon." });
  });

  // ====== AGENT FILES ======
  app.get("/api/agents/:id/files", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }
      const files = await openclawRuntime.getAgentFiles(agent.userId, agent.id);
      res.json(files);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/agents/:id/files/:filename", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }
      const filePath = openclawRuntime.getFilePath(agent.userId, agent.id, req.params.filename);
      if (!filePath) {
        return res.status(404).json({ message: "File not found" });
      }
      res.download(filePath);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== AGENT SCHEDULES ======
  app.get("/api/agents/:id/schedules", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }
      const tasks = await storage.getScheduledTasksByAgent(agent.id);
      res.json(tasks);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/agents/:id/schedules", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }
      const { description, intervalMinutes } = req.body;
      if (!description) {
        return res.status(400).json({ message: "Description is required" });
      }
      const nextRunAt = new Date(Date.now() + (intervalMinutes || 60) * 60 * 1000);
      const task = await storage.createScheduledTask({
        agentId: agent.id,
        userId,
        description,
        cronExpression: null,
        intervalMinutes: intervalMinutes || 60,
        nextRunAt,
        status: "active",
      });
      res.status(201).json(task);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete("/api/agents/:id/schedules/:taskId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }
      const task = await storage.getScheduledTask(parseInt(req.params.taskId));
      if (!task || task.agentId !== agent.id || task.userId !== userId) {
        return res.status(404).json({ message: "Schedule not found" });
      }
      await storage.deleteScheduledTask(task.id);
      res.status(204).send();
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== AGENT METRICS ======
  app.get("/api/agents/:id/metrics", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const agent = await storage.getAgent(parseInt(req.params.id));
      if (!agent || agent.userId !== userId) {
        return res.status(404).json({ message: "Agent not found" });
      }
      const metrics = openclawRuntime.getAgentMetrics(agent.id);
      const channels = await storage.getChannelsByAgent(agent.id);
      const schedules = await storage.getScheduledTasksByAgent(agent.id);
      const files = await openclawRuntime.getAgentFiles(agent.userId, agent.id);

      res.json({
        ...metrics,
        channelCount: channels.length,
        connectedChannels: channels.filter((c) => c.status === "connected").length,
        scheduleCount: schedules.filter((s) => s.status === "active").length,
        fileCount: files.length,
      });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== SUPPORTED PROVIDERS ======
  app.get("/api/providers", (req, res) => {
    res.json([
      {
        id: "openai",
        name: "OpenAI",
        models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o1", "o1-mini", "o3-mini"],
      },
      {
        id: "anthropic",
        name: "Anthropic (Claude)",
        models: ["claude-sonnet-4-20250514", "claude-3-5-sonnet-20241022", "claude-3-opus-20240229", "claude-3-haiku-20240307"],
      },
      {
        id: "gemini",
        name: "Google Gemini",
        models: ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"],
      },
      {
        id: "perplexity",
        name: "Perplexity",
        models: ["sonar", "sonar-pro", "sonar-reasoning"],
      },
      {
        id: "openrouter",
        name: "OpenRouter",
        models: ["auto", "openai/gpt-4o", "anthropic/claude-3.5-sonnet", "google/gemini-2.0-flash"],
      },
      {
        id: "mistral",
        name: "Mistral AI",
        models: ["mistral-large-latest", "mistral-medium-latest", "mistral-small-latest", "codestral-latest"],
      },
      {
        id: "together",
        name: "Together AI",
        models: ["meta-llama/Llama-3-70b-chat-hf", "mistralai/Mixtral-8x7B-Instruct-v0.1"],
      },
      {
        id: "groq",
        name: "Groq",
        models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768", "gemma2-9b-it"],
      },
      {
        id: "deepseek",
        name: "DeepSeek",
        models: ["deepseek-chat", "deepseek-coder", "deepseek-reasoner"],
      },
      {
        id: "ollama",
        name: "Ollama (Local)",
        models: ["llama3", "mistral", "codellama", "gemma"],
      },
    ]);
  });

  // ====== SUPPORTED CHANNELS ======
  app.get("/api/supported-channels", (req, res) => {
    res.json([
      { id: "webchat", name: "WebChat", description: "Browser-based chat widget, always available", requiresCredentials: false },
      { id: "telegram", name: "Telegram", description: "Connect via Telegram Bot API", requiresCredentials: true, fields: [{ key: "botToken", label: "Bot Token", type: "password", placeholder: "123456:ABCDEF..." }] },
      { id: "discord", name: "Discord", description: "Connect via Discord Bot", requiresCredentials: true, fields: [{ key: "botToken", label: "Bot Token", type: "password" }, { key: "serverId", label: "Server ID", type: "text" }, { key: "channelId", label: "Channel ID", type: "text" }] },
      { id: "whatsapp", name: "WhatsApp", description: "Connect via WhatsApp Web (unofficial API)", requiresCredentials: true, fields: [{ key: "phoneNumber", label: "Phone Number", type: "text", placeholder: "+1234567890" }] },
      { id: "slack", name: "Slack", description: "Connect to Slack workspace", requiresCredentials: true, fields: [{ key: "botToken", label: "Bot Token", type: "password", placeholder: "xoxb-..." }, { key: "appToken", label: "App Token", type: "password", placeholder: "xapp-..." }] },
      { id: "signal", name: "Signal", description: "Connect via Signal (unofficial integration)", requiresCredentials: true, fields: [{ key: "phoneNumber", label: "Phone Number", type: "text" }] },
      { id: "googlechat", name: "Google Chat", description: "Connect to Google Chat", requiresCredentials: true, fields: [{ key: "serviceAccountJson", label: "Service Account JSON", type: "textarea" }] },
      { id: "matrix", name: "Matrix", description: "Connect to Matrix/Element", requiresCredentials: true, fields: [{ key: "homeserverUrl", label: "Homeserver URL", type: "text" }, { key: "accessToken", label: "Access Token", type: "password" }] },
      { id: "msteams", name: "Microsoft Teams", description: "Connect to MS Teams", requiresCredentials: true, fields: [{ key: "appId", label: "App ID", type: "text" }, { key: "appSecret", label: "App Secret", type: "password" }] },
      { id: "irc", name: "IRC", description: "Connect to IRC server", requiresCredentials: true, fields: [{ key: "server", label: "Server", type: "text" }, { key: "channel", label: "Channel", type: "text" }, { key: "nick", label: "Nickname", type: "text" }] },
      { id: "line", name: "LINE", description: "Connect to LINE", requiresCredentials: true, fields: [{ key: "channelAccessToken", label: "Channel Access Token", type: "password" }] },
      { id: "mattermost", name: "Mattermost", description: "Connect to Mattermost", requiresCredentials: true, fields: [{ key: "botToken", label: "Bot Token", type: "password" }, { key: "url", label: "Server URL", type: "text" }] },
    ]);
  });

  // ====== AUTH ======
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    res.json(req.privyUser);
  });

  app.patch("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      const { firstName, lastName } = req.body;
      const updates: Record<string, string> = {};
      if (typeof firstName === "string" && firstName.trim().length > 0 && firstName.trim().length <= 100) {
        updates.firstName = firstName.trim();
      }
      if (typeof lastName === "string" && lastName.trim().length > 0 && lastName.trim().length <= 100) {
        updates.lastName = lastName.trim();
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid fields to update" });
      }
      await storage.updateUser(userId, updates);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ====== WEBSOCKET FOR LOG STREAMING ======
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const agentId = parseInt(url.searchParams.get("agentId") || "0");

    if (!agentId) {
      ws.close();
      return;
    }

    const unsubscribe = openclawRuntime.onAgentLog(agentId, (log) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(log));
      }
    });

    ws.on("close", () => {
      unsubscribe();
    });
  });

  return httpServer;
}
