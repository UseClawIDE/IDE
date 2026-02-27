import {
  type Agent, type InsertAgent, agents,
  type Channel, type InsertChannel, channels,
  type ApiKey, type InsertApiKey, apiKeys,
  type UsageLog, type InsertUsageLog, usageLogs,
  type Subscription, type InsertSubscription, subscriptions,
  type ScheduledTask, type InsertScheduledTask, scheduledTasks,
  type AgentMemory, type InsertAgentMemory, agentMemory,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, lte } from "drizzle-orm";

export interface IStorage {
  createAgent(agent: InsertAgent): Promise<Agent>;
  getAgent(id: number): Promise<Agent | undefined>;
  getAgentsByUser(userId: string): Promise<Agent[]>;
  updateAgent(id: number, data: Partial<Agent>): Promise<Agent | undefined>;
  deleteAgent(id: number): Promise<void>;

  createChannel(channel: InsertChannel & { status?: string }): Promise<Channel>;
  getChannel(id: number): Promise<Channel | undefined>;
  getChannelsByAgent(agentId: number): Promise<Channel[]>;
  updateChannel(id: number, data: Partial<Channel>): Promise<Channel | undefined>;
  deleteChannel(id: number): Promise<void>;

  createApiKey(apiKey: InsertApiKey): Promise<ApiKey>;
  getApiKey(id: number): Promise<ApiKey | undefined>;
  getApiKeysByUser(userId: string): Promise<ApiKey[]>;
  deleteApiKey(id: number): Promise<void>;

  createUsageLog(log: InsertUsageLog): Promise<UsageLog>;
  getUsageLogsByUser(userId: string): Promise<UsageLog[]>;
  getUsageLogByDate(userId: string, date: string): Promise<UsageLog | undefined>;
  updateUsageLog(id: number, data: Partial<UsageLog>): Promise<UsageLog | undefined>;

  createSubscription(sub: InsertSubscription): Promise<Subscription>;
  getSubscriptionByUser(userId: string): Promise<Subscription | undefined>;
  updateSubscription(id: number, data: Partial<Subscription>): Promise<Subscription | undefined>;

  createScheduledTask(task: InsertScheduledTask): Promise<ScheduledTask>;
  getScheduledTasksByAgent(agentId: number): Promise<ScheduledTask[]>;
  getScheduledTask(id: number): Promise<ScheduledTask | undefined>;
  getDueScheduledTasks(): Promise<ScheduledTask[]>;
  updateScheduledTask(id: number, data: Partial<ScheduledTask>): Promise<ScheduledTask | undefined>;
  deleteScheduledTask(id: number): Promise<void>;

  storeMemory(agentId: number, key: string, value: string): Promise<AgentMemory>;
  recallMemory(agentId: number, key: string): Promise<AgentMemory | undefined>;
  listMemories(agentId: number): Promise<AgentMemory[]>;
  deleteMemory(agentId: number, key: string): Promise<void>;

  updateUser(id: string, data: { firstName?: string; lastName?: string }): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async createAgent(agent: InsertAgent): Promise<Agent> {
    const [result] = await db.insert(agents).values(agent).returning();
    return result;
  }

  async getAgent(id: number): Promise<Agent | undefined> {
    const [result] = await db.select().from(agents).where(eq(agents.id, id));
    return result;
  }

  async getAgentsByUser(userId: string): Promise<Agent[]> {
    return db.select().from(agents).where(eq(agents.userId, userId)).orderBy(desc(agents.createdAt));
  }

  async updateAgent(id: number, data: Partial<Agent>): Promise<Agent | undefined> {
    const [result] = await db.update(agents).set({ ...data, updatedAt: new Date() }).where(eq(agents.id, id)).returning();
    return result;
  }

  async deleteAgent(id: number): Promise<void> {
    await db.delete(agents).where(eq(agents.id, id));
  }

  async createChannel(channel: InsertChannel & { status?: string }): Promise<Channel> {
    const [result] = await db.insert(channels).values(channel).returning();
    return result;
  }

  async getChannel(id: number): Promise<Channel | undefined> {
    const [result] = await db.select().from(channels).where(eq(channels.id, id));
    return result;
  }

  async getChannelsByAgent(agentId: number): Promise<Channel[]> {
    return db.select().from(channels).where(eq(channels.agentId, agentId)).orderBy(desc(channels.createdAt));
  }

  async updateChannel(id: number, data: Partial<Channel>): Promise<Channel | undefined> {
    const [result] = await db.update(channels).set(data).where(eq(channels.id, id)).returning();
    return result;
  }

  async deleteChannel(id: number): Promise<void> {
    await db.delete(channels).where(eq(channels.id, id));
  }

  async createApiKey(apiKey: InsertApiKey): Promise<ApiKey> {
    const [result] = await db.insert(apiKeys).values(apiKey).returning();
    return result;
  }

  async getApiKey(id: number): Promise<ApiKey | undefined> {
    const [result] = await db.select().from(apiKeys).where(eq(apiKeys.id, id));
    return result;
  }

  async getApiKeysByUser(userId: string): Promise<ApiKey[]> {
    return db.select().from(apiKeys).where(eq(apiKeys.userId, userId)).orderBy(desc(apiKeys.createdAt));
  }

  async deleteApiKey(id: number): Promise<void> {
    await db.delete(apiKeys).where(eq(apiKeys.id, id));
  }

  async createUsageLog(log: InsertUsageLog): Promise<UsageLog> {
    const [result] = await db.insert(usageLogs).values(log).returning();
    return result;
  }

  async getUsageLogsByUser(userId: string): Promise<UsageLog[]> {
    return db.select().from(usageLogs).where(eq(usageLogs.userId, userId)).orderBy(desc(usageLogs.date));
  }

  async getUsageLogByDate(userId: string, date: string): Promise<UsageLog | undefined> {
    const [result] = await db.select().from(usageLogs).where(
      and(eq(usageLogs.userId, userId), eq(usageLogs.date, date))
    );
    return result;
  }

  async updateUsageLog(id: number, data: Partial<UsageLog>): Promise<UsageLog | undefined> {
    const [result] = await db.update(usageLogs).set(data).where(eq(usageLogs.id, id)).returning();
    return result;
  }

  async createSubscription(sub: InsertSubscription): Promise<Subscription> {
    const [result] = await db.insert(subscriptions).values(sub).returning();
    return result;
  }

  async getSubscriptionByUser(userId: string): Promise<Subscription | undefined> {
    const [result] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId));
    return result;
  }

  async updateSubscription(id: number, data: Partial<Subscription>): Promise<Subscription | undefined> {
    const [result] = await db.update(subscriptions).set(data).where(eq(subscriptions.id, id)).returning();
    return result;
  }

  async createScheduledTask(task: InsertScheduledTask): Promise<ScheduledTask> {
    const [result] = await db.insert(scheduledTasks).values(task).returning();
    return result;
  }

  async getScheduledTasksByAgent(agentId: number): Promise<ScheduledTask[]> {
    return db.select().from(scheduledTasks).where(eq(scheduledTasks.agentId, agentId)).orderBy(desc(scheduledTasks.createdAt));
  }

  async getScheduledTask(id: number): Promise<ScheduledTask | undefined> {
    const [result] = await db.select().from(scheduledTasks).where(eq(scheduledTasks.id, id));
    return result;
  }

  async getDueScheduledTasks(): Promise<ScheduledTask[]> {
    return db.select().from(scheduledTasks).where(
      and(eq(scheduledTasks.status, "active"), lte(scheduledTasks.nextRunAt, new Date()))
    );
  }

  async updateScheduledTask(id: number, data: Partial<ScheduledTask>): Promise<ScheduledTask | undefined> {
    const [result] = await db.update(scheduledTasks).set(data).where(eq(scheduledTasks.id, id)).returning();
    return result;
  }

  async deleteScheduledTask(id: number): Promise<void> {
    await db.delete(scheduledTasks).where(eq(scheduledTasks.id, id));
  }

  async storeMemory(agentId: number, key: string, value: string): Promise<AgentMemory> {
    const existing = await this.recallMemory(agentId, key);
    if (existing) {
      const [result] = await db.update(agentMemory)
        .set({ value, updatedAt: new Date() })
        .where(and(eq(agentMemory.agentId, agentId), eq(agentMemory.key, key)))
        .returning();
      return result;
    }
    const [result] = await db.insert(agentMemory).values({ agentId, key, value }).returning();
    return result;
  }

  async recallMemory(agentId: number, key: string): Promise<AgentMemory | undefined> {
    const [result] = await db.select().from(agentMemory)
      .where(and(eq(agentMemory.agentId, agentId), eq(agentMemory.key, key)));
    return result;
  }

  async listMemories(agentId: number): Promise<AgentMemory[]> {
    return db.select().from(agentMemory)
      .where(eq(agentMemory.agentId, agentId))
      .orderBy(desc(agentMemory.updatedAt));
  }

  async deleteMemory(agentId: number, key: string): Promise<void> {
    await db.delete(agentMemory)
      .where(and(eq(agentMemory.agentId, agentId), eq(agentMemory.key, key)));
  }

  async updateUser(id: string, data: { firstName?: string; lastName?: string }): Promise<void> {
    const { users } = await import("@shared/schema");
    await db.update(users).set({ ...data, updatedAt: new Date() }).where(eq(users.id, id));
  }
}

export const storage = new DatabaseStorage();
