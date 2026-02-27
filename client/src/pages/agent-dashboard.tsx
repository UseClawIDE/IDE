import { useState, useRef, useEffect } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Agent, Channel, ScheduledTask } from "@shared/schema";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

import {
  Play,
  Square,
  RotateCcw,
  Copy,
  Check,
  Plus,
  Trash2,
  Settings,
  Loader2,
  MessageSquare,
  ScrollText,
  LayoutDashboard,
  Network,
  Search,
  AlertCircle,
  Info,
  AlertTriangle,
  Zap,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Globe,
  Bot,
  Clock,
  Activity,
  Download,
  FileText,
  CalendarClock,
  Terminal,
  Wrench,
  ChevronLeft,
} from "lucide-react";
import { Link } from "wouter";

const COMING_SOON_CHANNELS = ["whatsapp", "signal"];

const CHANNEL_INFO: Record<string, { name: string; description: string; comingSoon?: boolean; disclaimer?: string; fields?: { key: string; label: string; type: string; placeholder?: string }[] }> = {
  webchat: { name: "WebChat", description: "Browser-based chat widget. Always available with no setup required." },
  telegram: { name: "Telegram", description: "Connect via Telegram Bot API. Create a bot with @BotFather on Telegram, then paste the token here.", fields: [{ key: "botToken", label: "Bot Token", type: "password", placeholder: "123456:ABCDEF..." }] },
  discord: { name: "Discord", description: "Connect via Discord Bot. Create an application at discord.com/developers, add a bot, and provide the credentials below.", fields: [{ key: "botToken", label: "Bot Token", type: "password" }, { key: "serverId", label: "Server ID", type: "text" }, { key: "channelId", label: "Channel ID", type: "text" }] },
  whatsapp: { name: "WhatsApp", description: "Connect via WhatsApp Web (unofficial API). Your account may be at risk of being banned by WhatsApp.", disclaimer: "This integration uses an unofficial WhatsApp Web API. Using it may result in your WhatsApp account being temporarily or permanently banned by WhatsApp. Proceed at your own risk.", fields: [{ key: "phoneNumber", label: "Phone Number", type: "text", placeholder: "+1234567890" }] },
  slack: { name: "Slack", description: "Connect to a Slack workspace. Create a Slack app at api.slack.com/apps, enable Socket Mode, and provide both tokens.", fields: [{ key: "botToken", label: "Bot Token", type: "password", placeholder: "xoxb-..." }, { key: "appToken", label: "App Token", type: "password", placeholder: "xapp-..." }] },
  signal: { name: "Signal", description: "Connect via Signal (unofficial integration). Signal may restrict or block your account.", disclaimer: "This integration uses an unofficial Signal API. Using it may result in your Signal account being restricted or blocked. Proceed at your own risk.", fields: [{ key: "phoneNumber", label: "Phone Number", type: "text" }] },
  googlechat: { name: "Google Chat", description: "Connect to Google Chat using a service account.", fields: [{ key: "serviceAccountJson", label: "Service Account JSON", type: "textarea" }] },
  matrix: { name: "Matrix", description: "Connect to a Matrix/Element homeserver.", fields: [{ key: "homeserverUrl", label: "Homeserver URL", type: "text" }, { key: "accessToken", label: "Access Token", type: "password" }] },
  msteams: { name: "Microsoft Teams", description: "Connect to Microsoft Teams via Bot Framework.", fields: [{ key: "appId", label: "App ID", type: "text" }, { key: "appSecret", label: "App Secret", type: "password" }] },
  irc: { name: "IRC", description: "Connect to an IRC server and channel.", fields: [{ key: "server", label: "Server", type: "text" }, { key: "channel", label: "Channel", type: "text" }, { key: "nick", label: "Nickname", type: "text" }] },
  line: { name: "Line", description: "Connect via Line Messaging API.", fields: [{ key: "channelAccessToken", label: "Channel Access Token", type: "password" }] },
  email: { name: "Email", description: "Send emails via Resend API. Sign up for a free Resend account at resend.com and paste your API key below.", fields: [{ key: "resendApiKey", label: "Resend API Key", type: "password", placeholder: "re_..." }, { key: "fromEmail", label: "From Email", type: "text", placeholder: "onboarding@resend.dev" }] },
};

const TOOLS_LIST = [
  { id: "web_browsing", label: "Web Browsing", icon: Globe },
  { id: "http_requests", label: "HTTP Requests", icon: Network },
  { id: "file_operations", label: "File Operations", icon: ScrollText },
  { id: "scheduler", label: "Scheduler", icon: Clock },
  { id: "notifications", label: "Notifications", icon: MessageSquare },
  { id: "code_execution", label: "Code Execution", icon: Zap },
  { id: "image_generation", label: "Image Generation", icon: Activity },
  { id: "email", label: "Email", icon: MessageSquare },
  { id: "memory", label: "Persistent Memory", icon: Bot },
  { id: "browser_action", label: "Browser Control", icon: Globe },
  { id: "image_analysis", label: "Image Analysis", icon: Search },
  { id: "shell_exec", label: "Shell Execution", icon: Terminal },
];

const sectionTitle = "text-[10px] font-mono uppercase tracking-[0.15em] text-white/40";
const sectionLabel = "text-[11px] font-mono uppercase tracking-[0.12em] text-white/30";

function FilesSection({ agent }: { agent: Agent }) {
  const { data: files = [], isLoading } = useQuery<{ name: string; size: number; modified: string }[]>({
    queryKey: ["/api/agents", agent.id, "files"],
  });

  if (isLoading) {
    return (
      <div className="frost-card-static rounded-xl p-5">
        <p className={sectionTitle}>Agent Files</p>
        <Skeleton className="h-16 w-full mt-3" />
      </div>
    );
  }

  return (
    <div className="frost-card-static rounded-xl p-5 animate-slide-up stagger-5">
      <div className="flex items-center justify-between mb-4">
        <p className={sectionTitle}>Agent Files</p>
        <FileText className="w-3.5 h-3.5 text-white/15" />
      </div>
      {files.length === 0 ? (
        <div className="py-6 text-center">
          <FileText className="w-6 h-6 mx-auto mb-2 text-white/10" />
          <p className="text-[11px] text-white/20 font-mono">No files generated yet</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {files.map((file) => (
            <div
              key={file.name}
              className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.02] border border-white/[0.04] px-3 py-2.5 hover:bg-white/[0.04] transition-colors"
              data-testid={`file-entry-${file.name}`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <FileText className="w-3.5 h-3.5 text-white/20 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-mono text-white/70 truncate" data-testid={`text-filename-${file.name}`}>{file.name}</p>
                  <p className="text-[10px] text-white/20 font-mono">
                    {file.size < 1024 ? `${file.size} B` : file.size < 1048576 ? `${(file.size / 1024).toFixed(1)} KB` : `${(file.size / 1048576).toFixed(1)} MB`}
                    {file.modified && ` · ${new Date(file.modified).toLocaleDateString()}`}
                  </p>
                </div>
              </div>
              <Button
                size="icon"
                variant="ghost"
                asChild
                className="h-7 w-7 text-white/20 hover:text-white/50 hover:bg-white/[0.04]"
                data-testid={`button-download-${file.name}`}
              >
                <a href={`/api/agents/${agent.id}/files/${encodeURIComponent(file.name)}`} download>
                  <Download className="w-3.5 h-3.5" />
                </a>
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SchedulesTab({ agent }: { agent: Agent }) {
  const { toast } = useToast();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newDescription, setNewDescription] = useState("");
  const [newInterval, setNewInterval] = useState("60");

  const { data: schedules = [], isLoading } = useQuery<ScheduledTask[]>({
    queryKey: ["/api/agents", agent.id, "schedules"],
  });

  const createMutation = useMutation({
    mutationFn: (data: { description: string; intervalMinutes: number }) =>
      apiRequest("POST", `/api/agents/${agent.id}/schedules`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents", agent.id, "schedules"] });
      toast({ title: "Scheduled task created" });
      setCreateDialogOpen(false);
      setNewDescription("");
      setNewInterval("60");
    },
    onError: (err: Error) => toast({ title: "Failed to create task", description: err.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (taskId: number) =>
      apiRequest("DELETE", `/api/agents/${agent.id}/schedules/${taskId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents", agent.id, "schedules"] });
      toast({ title: "Scheduled task deleted" });
    },
    onError: (err: Error) => toast({ title: "Failed to delete task", description: err.message, variant: "destructive" }),
  });

  const handleCreate = () => {
    if (!newDescription.trim()) return;
    createMutation.mutate({ description: newDescription, intervalMinutes: parseInt(newInterval) || 60 });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const activeSchedules = schedules.filter((s) => s.status === "active");
  const completedSchedules = schedules.filter((s) => s.status !== "active");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={sectionTitle}>Scheduled Tasks</p>
        <Button
          onClick={() => setCreateDialogOpen(true)}
          className="bg-red-600 hover:bg-red-700 text-white text-xs"
          data-testid="button-create-schedule"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          New Schedule
        </Button>
      </div>

      {schedules.length === 0 ? (
        <div className="frost-card-static rounded-xl py-10 text-center">
          <CalendarClock className="w-8 h-8 mx-auto mb-3 text-white/10" />
          <p className="text-sm text-white/30">No scheduled tasks yet</p>
          <p className="text-[11px] text-white/15 font-mono mt-1">Create a schedule to run your agent on a recurring basis</p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeSchedules.length > 0 && (
            <div className="space-y-2.5">
              <p className={sectionLabel}>Active</p>
              {activeSchedules.map((task) => (
                <div key={task.id} className="frost-card-static rounded-xl p-4" data-testid={`card-schedule-${task.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white/80" data-testid={`text-schedule-desc-${task.id}`}>{task.description}</p>
                      <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-white/25 font-mono">
                        {task.intervalMinutes && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Every {task.intervalMinutes} min
                          </span>
                        )}
                        {task.nextRunAt && <span>Next: {new Date(task.nextRunAt).toLocaleString()}</span>}
                        {task.lastRunAt && <span>Last: {new Date(task.lastRunAt).toLocaleString()}</span>}
                      </div>
                      {task.result && (
                        <p className="mt-2 text-[11px] font-mono bg-white/[0.03] border border-white/[0.04] rounded-lg px-2.5 py-1.5 text-white/30 truncate">{task.result}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="default" className="bg-emerald-500/15 text-emerald-400/80 border-emerald-500/20 text-[10px]" data-testid={`badge-schedule-status-${task.id}`}>
                        {task.status}
                      </Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(task.id)}
                        disabled={deleteMutation.isPending}
                        className="h-7 w-7 text-white/15 hover:text-red-400/60 hover:bg-red-500/[0.06]"
                        data-testid={`button-delete-schedule-${task.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {completedSchedules.length > 0 && (
            <div className="space-y-2.5">
              <p className={sectionLabel}>Completed / Paused</p>
              {completedSchedules.map((task) => (
                <div key={task.id} className="frost-card-static rounded-xl p-4 opacity-60" data-testid={`card-schedule-${task.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white/50" data-testid={`text-schedule-desc-${task.id}`}>{task.description}</p>
                      {task.result && (
                        <p className="mt-1.5 text-[11px] font-mono bg-white/[0.02] border border-white/[0.03] rounded-lg px-2.5 py-1.5 text-white/20 truncate">{task.result}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-[10px]" data-testid={`badge-schedule-status-${task.id}`}>
                        {task.status}
                      </Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(task.id)}
                        disabled={deleteMutation.isPending}
                        className="h-7 w-7 text-white/15 hover:text-red-400/60 hover:bg-red-500/[0.06]"
                        data-testid={`button-delete-schedule-${task.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="bg-[#0a0a0a] border-white/[0.08]">
          <DialogHeader>
            <DialogTitle className="text-white/90">Create Scheduled Task</DialogTitle>
            <DialogDescription className="text-white/30">Schedule your agent to run a task at regular intervals.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className={sectionLabel}>Task Description</Label>
              <Textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="e.g., Check latest news and summarize..."
                className="mt-1.5 bg-white/[0.03] border-white/[0.06] text-white/80 placeholder:text-white/15"
                data-testid="input-schedule-description"
              />
            </div>
            <div>
              <Label className={sectionLabel}>Interval</Label>
              <Select value={newInterval} onValueChange={setNewInterval}>
                <SelectTrigger className="mt-1.5 bg-white/[0.03] border-white/[0.06]" data-testid="select-schedule-interval">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">Every 15 minutes</SelectItem>
                  <SelectItem value="30">Every 30 minutes</SelectItem>
                  <SelectItem value="60">Every hour</SelectItem>
                  <SelectItem value="360">Every 6 hours</SelectItem>
                  <SelectItem value="720">Every 12 hours</SelectItem>
                  <SelectItem value="1440">Every 24 hours</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)} className="border-white/[0.06] text-white/40 hover:bg-white/[0.04]" data-testid="button-cancel-schedule">
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!newDescription.trim() || createMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="button-confirm-create-schedule"
            >
              {createMutation.isPending ? "Creating..." : "Create Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <div className="flex items-center gap-2 frost-card-static rounded-lg px-3 py-1.5" data-testid={`badge-status-${status}`}>
      <span className="relative flex items-center justify-center w-3 h-3">
        {status === "running" && (
          <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-40" />
        )}
        <span className={`relative block w-2 h-2 rounded-full ${
          status === "running" ? "bg-emerald-400 shadow-[0_0_6px] shadow-emerald-400/50"
          : status === "error" ? "bg-red-400"
          : "bg-white/20"
        }`} />
      </span>
      <span className="text-xs font-mono uppercase tracking-wider text-white/60">
        {status}
      </span>
    </div>
  );
}

function OverviewTab({ agent, onRefresh }: { agent: Agent; onRefresh: () => void }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const startMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/agents/${agent.id}/start`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents", agent.id] });
      toast({ title: "Agent started" });
      onRefresh();
    },
    onError: (err: Error) => toast({ title: "Failed to start", description: err.message, variant: "destructive" }),
  });

  const stopMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/agents/${agent.id}/stop`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents", agent.id] });
      toast({ title: "Agent stopped" });
      onRefresh();
    },
    onError: (err: Error) => toast({ title: "Failed to stop", description: err.message, variant: "destructive" }),
  });

  const restartMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/agents/${agent.id}/restart`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents", agent.id] });
      toast({ title: "Agent restarted" });
      onRefresh();
    },
    onError: (err: Error) => toast({ title: "Failed to restart", description: err.message, variant: "destructive" }),
  });

  const copyKey = () => {
    navigator.clipboard.writeText(agent.platformKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isRunning = agent.status === "running";
  const isPending = startMutation.isPending || stopMutation.isPending || restartMutation.isPending;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-slide-up stagger-1">
        <div className="frost-card-static rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <p className={sectionTitle}>Status</p>
            <Activity className="w-3.5 h-3.5 text-white/15" />
          </div>
          <StatusBadge status={agent.status} />
        </div>

        <div className="frost-card-static rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <p className={sectionTitle}>Template</p>
            <Bot className="w-3.5 h-3.5 text-white/15" />
          </div>
          <p className="text-base font-semibold text-white/80 font-mono" data-testid="text-template">{agent.template}</p>
        </div>

        <div className="frost-card-static rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <p className={sectionTitle}>API Mode</p>
            <Zap className="w-3.5 h-3.5 text-white/15" />
          </div>
          <p className="text-base font-semibold text-white/80" data-testid="text-api-mode">
            {agent.apiMode === "managed" ? "ClawIDE API" : "BYOK"}
          </p>
          {agent.llmProvider && (
            <p className="text-[11px] text-white/25 font-mono mt-1">{agent.llmProvider} / {agent.llmModel}</p>
          )}
        </div>
      </div>

      <div className="frost-card-static rounded-xl p-5 animate-slide-up stagger-2">
        <div className="flex items-center justify-between mb-1">
          <p className={sectionTitle}>Platform Key</p>
        </div>
        <p className="text-[11px] text-white/20 mb-3">Use this key to authenticate API requests to your agent</p>
        <div className="flex items-center gap-2">
          <code className="flex-1 rounded-lg bg-white/[0.03] border border-white/[0.05] px-3 py-2.5 font-mono text-xs text-white/50 truncate" data-testid="text-platform-key">
            {agent.platformKey}
          </code>
          <Button
            size="icon"
            variant="ghost"
            onClick={copyKey}
            className="h-9 w-9 shrink-0 text-white/20 hover:text-white/50 hover:bg-white/[0.04] border border-white/[0.05] rounded-lg"
            data-testid="button-copy-key"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      <div className="frost-card-static rounded-xl p-5 animate-slide-up stagger-3">
        <p className={`${sectionTitle} mb-4`}>Agent Controls</p>
        <div className="flex flex-wrap gap-2.5">
          {!isRunning ? (
            <Button
              onClick={() => startMutation.mutate()}
              disabled={isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="button-start-agent"
            >
              {startMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
              {startMutation.isPending ? "Starting..." : "Start"}
            </Button>
          ) : (
            <Button
              variant="ghost"
              onClick={() => stopMutation.mutate()}
              disabled={isPending}
              className="border border-red-500/20 text-red-400/80 hover:bg-red-500/[0.08] hover:text-red-400"
              data-testid="button-stop-agent"
            >
              {stopMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Square className="w-4 h-4 mr-2" />}
              {stopMutation.isPending ? "Stopping..." : "Stop"}
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => restartMutation.mutate()}
            disabled={isPending || !isRunning}
            className="border border-white/[0.06] text-white/40 hover:bg-white/[0.04] hover:text-white/60"
            data-testid="button-restart-agent"
          >
            {restartMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RotateCcw className="w-4 h-4 mr-2" />}
            {restartMutation.isPending ? "Restarting..." : "Restart"}
          </Button>
        </div>
      </div>

      {agent.tools && agent.tools.length > 0 && (
        <div className="frost-card-static rounded-xl p-5 animate-slide-up stagger-4">
          <p className={`${sectionTitle} mb-4`}>Enabled Tools</p>
          <div className="flex flex-wrap gap-2">
            {agent.tools.map((tool) => {
              const info = TOOLS_LIST.find((t) => t.id === tool);
              const Icon = info?.icon;
              return (
                <div
                  key={tool}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05] text-[11px] font-mono text-white/40"
                  data-testid={`badge-tool-${tool}`}
                >
                  {Icon && <Icon className="w-3 h-3 text-red-400/40" />}
                  {info?.label || tool}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <FilesSection agent={agent} />
    </div>
  );
}

function ChannelsTab({ agent }: { agent: Agent }) {
  const { toast } = useToast();
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [selectedChannelType, setSelectedChannelType] = useState("");
  const [channelCredentials, setChannelCredentials] = useState<Record<string, string>>({});

  const { data: channels = [], isLoading } = useQuery<Channel[]>({
    queryKey: ["/api/agents", agent.id, "channels"],
  });

  const addChannelMutation = useMutation({
    mutationFn: (data: { type: string; credentials: Record<string, string> }) =>
      apiRequest("POST", `/api/agents/${agent.id}/channels`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents", agent.id, "channels"] });
      toast({ title: "Channel added" });
      setAddDialogOpen(false);
      setSelectedChannelType("");
      setChannelCredentials({});
    },
    onError: (err: Error) => toast({ title: "Failed to add channel", description: err.message, variant: "destructive" }),
  });

  const deleteChannelMutation = useMutation({
    mutationFn: (channelId: number) =>
      apiRequest("DELETE", `/api/agents/${agent.id}/channels/${channelId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents", agent.id, "channels"] });
      toast({ title: "Channel removed" });
    },
    onError: (err: Error) => toast({ title: "Failed to remove channel", description: err.message, variant: "destructive" }),
  });

  const handleAddChannel = () => {
    if (!selectedChannelType) return;
    addChannelMutation.mutate({ type: selectedChannelType, credentials: channelCredentials });
  };

  const channelInfo = selectedChannelType ? CHANNEL_INFO[selectedChannelType] : null;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={sectionTitle}>Connected Channels</p>
        <Button
          onClick={() => setAddDialogOpen(true)}
          className="bg-red-600 hover:bg-red-700 text-white text-xs"
          data-testid="button-add-channel"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Add Channel
        </Button>
      </div>

      {channels.length === 0 ? (
        <div className="frost-card-static rounded-xl py-10 text-center">
          <Network className="w-8 h-8 mx-auto mb-3 text-white/10" />
          <p className="text-sm text-white/30">No channels connected yet</p>
          <p className="text-[11px] text-white/15 font-mono mt-1">Add a channel to let your agent communicate</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {channels.map((channel) => {
            const info = CHANNEL_INFO[channel.type];
            return (
              <div key={channel.id} className="frost-card-static rounded-xl p-4" data-testid={`card-channel-${channel.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center">
                      <Network className="w-3.5 h-3.5 text-white/30" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white/80" data-testid={`text-channel-type-${channel.id}`}>
                        {info?.name || channel.type}
                      </p>
                      <p className="text-[11px] text-white/20 font-mono">
                        {info?.description?.split(".")[0]}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {COMING_SOON_CHANNELS.includes(channel.type) ? (
                      <Badge
                        className="text-[10px] bg-white/[0.04] text-white/25 border-white/[0.06]"
                        data-testid={`badge-channel-status-${channel.id}`}
                      >
                        coming soon
                      </Badge>
                    ) : (
                      <Badge
                        className={`text-[10px] ${
                          channel.status === "connected"
                            ? "bg-emerald-500/15 text-emerald-400/80 border-emerald-500/20"
                            : "bg-white/[0.04] text-white/30 border-white/[0.06]"
                        }`}
                        data-testid={`badge-channel-status-${channel.id}`}
                      >
                        {channel.status}
                      </Badge>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteChannelMutation.mutate(channel.id)}
                      disabled={deleteChannelMutation.isPending}
                      className="h-7 w-7 text-white/15 hover:text-red-400/60 hover:bg-red-500/[0.06]"
                      data-testid={`button-delete-channel-${channel.id}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="bg-[#0a0a0a] border-white/[0.08]">
          <DialogHeader>
            <DialogTitle className="text-white/90">Add Channel</DialogTitle>
            <DialogDescription className="text-white/30">Connect a messaging platform to your agent.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className={sectionLabel}>Channel Type</Label>
              <Select value={selectedChannelType} onValueChange={(v) => { setSelectedChannelType(v); setChannelCredentials({}); }}>
                <SelectTrigger className="mt-1.5 bg-white/[0.03] border-white/[0.06]" data-testid="select-channel-type">
                  <SelectValue placeholder="Select a channel" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CHANNEL_INFO).map(([id, info]) => (
                    <SelectItem key={id} value={id} data-testid={`option-channel-${id}`}>
                      {info.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {channelInfo && (
              <div className="rounded-lg bg-white/[0.03] border border-white/[0.05] p-3 text-[11px] text-white/30 font-mono">
                <Info className="w-3.5 h-3.5 inline mr-1.5 text-white/20" />
                {channelInfo.description}
              </div>
            )}

            {channelInfo?.disclaimer && (
              <div className="rounded-lg bg-red-500/[0.08] border border-red-500/20 p-3.5 space-y-1.5" data-testid="channel-disclaimer">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400/80 flex-shrink-0" />
                  <p className="text-[12px] font-semibold text-red-400/80">Risk Warning</p>
                </div>
                <p className="text-[11px] text-red-300/50 leading-relaxed">{channelInfo.disclaimer}</p>
                <p className="text-[10px] text-white/20 font-mono mt-1">Status will show "coming soon" until full integration is available.</p>
              </div>
            )}

            {channelInfo?.fields?.map((field) => (
              <div key={field.key}>
                <Label className={sectionLabel}>{field.label}</Label>
                {field.type === "textarea" ? (
                  <Textarea
                    value={channelCredentials[field.key] || ""}
                    onChange={(e) => setChannelCredentials({ ...channelCredentials, [field.key]: e.target.value })}
                    placeholder={field.placeholder}
                    className="mt-1.5 bg-white/[0.03] border-white/[0.06] text-white/80 placeholder:text-white/15"
                    data-testid={`input-channel-${field.key}`}
                  />
                ) : (
                  <Input
                    type={field.type}
                    value={channelCredentials[field.key] || ""}
                    onChange={(e) => setChannelCredentials({ ...channelCredentials, [field.key]: e.target.value })}
                    placeholder={field.placeholder}
                    className="mt-1.5 bg-white/[0.03] border-white/[0.06] text-white/80 placeholder:text-white/15"
                    data-testid={`input-channel-${field.key}`}
                  />
                )}
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)} className="border-white/[0.06] text-white/40 hover:bg-white/[0.04]" data-testid="button-cancel-channel">
              Cancel
            </Button>
            <Button
              onClick={handleAddChannel}
              disabled={!selectedChannelType || addChannelMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="button-confirm-add-channel"
            >
              {addChannelMutation.isPending ? "Adding..." : "Add Channel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


function LogsTab({ agent }: { agent: Agent }) {
  const [levelFilter, setLevelFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: logs = [], isLoading, refetch } = useQuery<{ level: string; message: string; timestamp: string }[]>({
    queryKey: ["/api/agents", agent.id, "logs"],
    refetchInterval: agent.status === "running" ? 3000 : false,
  });

  const filteredLogs = logs.filter((log) => {
    if (levelFilter !== "all" && log.level !== levelFilter) return false;
    if (searchQuery && !log.message.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const levelIcon = (level: string) => {
    switch (level) {
      case "error": return <AlertCircle className="w-3 h-3 text-red-400/70" />;
      case "warn": return <AlertTriangle className="w-3 h-3 text-red-400/50" />;
      default: return <Info className="w-3 h-3 text-white/15" />;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search logs..."
              className="pl-9 bg-white/[0.03] border-white/[0.06] text-white/70 placeholder:text-white/15 text-xs"
              data-testid="input-search-logs"
            />
          </div>
        </div>
        <Select value={levelFilter} onValueChange={setLevelFilter}>
          <SelectTrigger className="w-[130px] bg-white/[0.03] border-white/[0.06] text-xs" data-testid="select-log-level">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            <SelectItem value="info">Info</SelectItem>
            <SelectItem value="warn">Warning</SelectItem>
            <SelectItem value="error">Error</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="ghost"
          onClick={() => refetch()}
          className="border border-white/[0.06] text-white/30 hover:bg-white/[0.04]"
          data-testid="button-refresh-logs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="frost-card-static rounded-xl overflow-hidden">
        <ScrollArea className="h-96">
          {isLoading ? (
            <div className="p-4 space-y-2">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-5 w-5/6" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-10 text-center">
              <Terminal className="w-6 h-6 mx-auto mb-2 text-white/10" />
              <p className="text-[11px] text-white/20 font-mono">
                {logs.length === 0 ? "No logs available. Start your agent to see logs." : "No logs matching your filters."}
              </p>
            </div>
          ) : (
            <div className="font-mono text-[11px]">
              {filteredLogs.map((log, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 px-4 py-1.5 border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors"
                  data-testid={`log-entry-${i}`}
                >
                  {levelIcon(log.level)}
                  <span className="text-white/20 shrink-0 tabular-nums">{log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : ""}</span>
                  <span className="break-all text-white/50">
                    {log.message.startsWith("[Tool]") ? (
                      <>
                        <span className="text-blue-400/60 font-semibold">[Tool]</span>
                        <span>{log.message.slice(6)}</span>
                      </>
                    ) : log.message.startsWith("[Error]") ? (
                      <>
                        <span className="text-red-400/70 font-semibold">[Error]</span>
                        <span>{log.message.slice(7)}</span>
                      </>
                    ) : log.message.startsWith("[System]") ? (
                      <>
                        <span className="text-red-400/50 font-semibold">[System]</span>
                        <span>{log.message.slice(8)}</span>
                      </>
                    ) : log.message.startsWith("[Agent]") ? (
                      <>
                        <span className="text-emerald-400/60 font-semibold">[Agent]</span>
                        <span>{log.message.slice(7)}</span>
                      </>
                    ) : (
                      log.message
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}

function SettingsTab({ agent, onRefresh }: { agent: Agent; onRefresh: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState(agent.name);
  const [description, setDescription] = useState(agent.description || "");
  const [template, setTemplate] = useState(agent.template);
  const [riskMode, setRiskMode] = useState(agent.riskMode);
  const [apiMode, setApiMode] = useState(agent.apiMode);
  const [tools, setTools] = useState<string[]>(agent.tools || []);
  const [terminalMode, setTerminalMode] = useState(((agent.openclawConfig as any) || {}).terminalMode === true);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const updateMutation = useMutation({
    mutationFn: (data: Partial<Agent>) =>
      apiRequest("PATCH", `/api/agents/${agent.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents", agent.id] });
      toast({ title: "Settings saved" });
      onRefresh();
    },
    onError: (err: Error) => toast({ title: "Failed to save", description: err.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/agents/${agent.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
      toast({ title: "Agent deleted" });
      window.location.href = "/dashboard";
    },
    onError: (err: Error) => toast({ title: "Failed to delete", description: err.message, variant: "destructive" }),
  });

  const handleSave = () => {
    const existingConfig = (agent.openclawConfig as any) || {};
    updateMutation.mutate({
      name, description, template, riskMode, apiMode, tools,
      openclawConfig: { ...existingConfig, terminalMode },
    });
  };

  const toggleTool = (toolId: string) => {
    setTools((prev) => prev.includes(toolId) ? prev.filter((t) => t !== toolId) : [...prev, toolId]);
  };

  const riskModes = [
    { id: "safe", label: "Safe", icon: ShieldCheck, description: "Restrictive. Agent asks for confirmation." },
    { id: "standard", label: "Standard", icon: Shield, description: "Balanced. Most actions allowed." },
    { id: "power", label: "Power", icon: ShieldAlert, description: "Unrestricted. Full autonomy." },
  ];

  return (
    <div className="space-y-5">
      <div className="frost-card-static rounded-xl p-5">
        <p className={`${sectionTitle} mb-4`}>Basic Information</p>
        <div className="space-y-4">
          <div>
            <Label className={sectionLabel}>Agent Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 bg-white/[0.03] border-white/[0.06] text-white/80" data-testid="input-agent-name" />
          </div>
          <div>
            <Label className={sectionLabel}>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1.5 bg-white/[0.03] border-white/[0.06] text-white/80 placeholder:text-white/15" data-testid="input-agent-description" />
          </div>
          <div>
            <Label className={sectionLabel}>Template</Label>
            <Select value={template} onValueChange={setTemplate}>
              <SelectTrigger className="mt-1.5 bg-white/[0.03] border-white/[0.06]" data-testid="select-template">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="personal_assistant">Personal Assistant</SelectItem>
                <SelectItem value="research">Research</SelectItem>
                <SelectItem value="monitoring">Monitoring</SelectItem>
                <SelectItem value="operations">Operations</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="frost-card-static rounded-xl p-5">
        <p className={`${sectionTitle} mb-4`}>API Mode</p>
        <div className="flex items-center gap-3">
          <span className="text-xs text-white/40 font-mono">ClawIDE API</span>
          <Switch
            checked={apiMode === "byok"}
            onCheckedChange={(checked) => setApiMode(checked ? "byok" : "managed")}
            data-testid="switch-api-mode"
          />
          <span className="text-xs text-white/40 font-mono">BYOK</span>
        </div>
        <p className="text-[11px] text-white/20 mt-2 font-mono">
          {apiMode === "managed"
            ? "ClawIDE API provides optimized AI models powered by OpenAI."
            : "Use your own API key from any supported provider."}
        </p>
      </div>

      <div className="frost-card-static rounded-xl p-5">
        <p className={`${sectionTitle} mb-4`}>Tools</p>
        <div className="space-y-2">
          {TOOLS_LIST.map((tool) => (
            <div key={tool.id} className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg hover:bg-white/[0.02] transition-colors">
              <div className="flex items-center gap-2.5">
                <tool.icon className="w-3.5 h-3.5 text-white/20" />
                <span className="text-xs text-white/50">{tool.label}</span>
              </div>
              <Switch
                checked={tools.includes(tool.id)}
                onCheckedChange={() => toggleTool(tool.id)}
                data-testid={`switch-tool-${tool.id}`}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="frost-card-static rounded-xl p-5">
        <p className={`${sectionTitle} mb-4`}>Risk Mode</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {riskModes.map((mode) => (
            <button
              key={mode.id}
              onClick={() => setRiskMode(mode.id)}
              className={`relative rounded-xl p-4 text-left transition-all duration-200 ${
                riskMode === mode.id
                  ? "bg-red-500/[0.06] border border-red-500/20"
                  : "bg-white/[0.02] border border-white/[0.05] hover:border-white/[0.1]"
              }`}
              data-testid={`button-risk-${mode.id}`}
            >
              <mode.icon className={`w-5 h-5 mb-2 ${riskMode === mode.id ? "text-red-400/80" : "text-white/20"}`} />
              <p className={`text-xs font-semibold ${riskMode === mode.id ? "text-white/80" : "text-white/40"}`}>{mode.label}</p>
              <p className="text-[10px] text-white/20 mt-1">{mode.description}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="frost-card-static rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className={sectionTitle}>Terminal Mode</p>
            <p className="text-[11px] text-white/20 mt-1">Concise, direct responses. No fluff. Terminal-style output.</p>
          </div>
          <Switch
            checked={terminalMode}
            onCheckedChange={setTerminalMode}
            data-testid="switch-terminal-mode"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          onClick={handleSave}
          disabled={updateMutation.isPending}
          className="bg-red-600 hover:bg-red-700 text-white"
          data-testid="button-save-settings"
        >
          {updateMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {updateMutation.isPending ? "Saving..." : "Save Settings"}
        </Button>
        <Button
          variant="ghost"
          onClick={() => setDeleteConfirmOpen(true)}
          className="text-red-400/50 hover:text-red-400/80 hover:bg-red-500/[0.06]"
          data-testid="button-delete-agent"
        >
          <Trash2 className="w-4 h-4 mr-2" />
          Delete Agent
        </Button>
      </div>

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="bg-[#0a0a0a] border-white/[0.08]">
          <DialogHeader>
            <DialogTitle className="text-white/90">Delete Agent</DialogTitle>
            <DialogDescription className="text-white/30">
              Are you sure you want to delete "{agent.name}"? This will stop the agent, remove all channels, and delete all data. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)} className="border-white/[0.06] text-white/40 hover:bg-white/[0.04]" data-testid="button-cancel-delete">
              Cancel
            </Button>
            <Button
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {deleteMutation.isPending ? "Deleting..." : "Delete Agent"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AgentDashboard() {
  const params = useParams<{ id: string }>();
  const agentId = parseInt(params.id || "0");

  const { data: agent, isLoading, refetch } = useQuery<Agent>({
    queryKey: ["/api/agents", agentId],
    enabled: agentId > 0,
  });

  if (isLoading) {
    return (
      <div className="flex-1 p-6 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-full max-w-md" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="flex-1 p-6 flex items-center justify-center">
        <div className="frost-card-static rounded-xl max-w-md w-full p-8 text-center">
          <AlertCircle className="w-8 h-8 mx-auto mb-3 text-red-400/50" />
          <h2 className="text-base font-semibold text-white/80">Agent Not Found</h2>
          <p className="text-[11px] text-white/25 font-mono mt-1">This agent doesn't exist or you don't have access to it.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 md:px-8 py-6 space-y-6">
        <div className="animate-fade-in">
          <Link href="/dashboard" className="inline-flex items-center gap-1 text-[11px] font-mono text-white/20 hover:text-white/40 transition-colors mb-4">
            <ChevronLeft className="w-3 h-3" />
            Back to Dashboard
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-white/90 tracking-tight" data-testid="text-agent-name">{agent.name}</h1>
              {agent.description && (
                <p className="text-xs text-white/30 mt-0.5 font-mono" data-testid="text-agent-description">{agent.description}</p>
              )}
            </div>
            <StatusBadge status={agent.status} />
          </div>
        </div>

        <Tabs defaultValue="overview">
          <TabsList className="bg-white/[0.03] border border-white/[0.05] p-1 rounded-xl" data-testid="tabs-agent-navigation">
            <TabsTrigger value="overview" className="rounded-lg text-xs data-[state=active]:bg-red-600/10 data-[state=active]:text-white/90 data-[state=active]:border data-[state=active]:border-red-500/15 text-white/40 font-mono" data-testid="tab-overview">
              <LayoutDashboard className="w-3.5 h-3.5 mr-1.5" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="channels" className="rounded-lg text-xs data-[state=active]:bg-red-600/10 data-[state=active]:text-white/90 data-[state=active]:border data-[state=active]:border-red-500/15 text-white/40 font-mono" data-testid="tab-channels">
              <Network className="w-3.5 h-3.5 mr-1.5" />
              Channels
            </TabsTrigger>
            <TabsTrigger value="schedules" className="rounded-lg text-xs data-[state=active]:bg-red-600/10 data-[state=active]:text-white/90 data-[state=active]:border data-[state=active]:border-red-500/15 text-white/40 font-mono" data-testid="tab-schedules">
              <CalendarClock className="w-3.5 h-3.5 mr-1.5" />
              Schedules
            </TabsTrigger>
            <TabsTrigger value="logs" className="rounded-lg text-xs data-[state=active]:bg-red-600/10 data-[state=active]:text-white/90 data-[state=active]:border data-[state=active]:border-red-500/15 text-white/40 font-mono" data-testid="tab-logs">
              <ScrollText className="w-3.5 h-3.5 mr-1.5" />
              Logs
            </TabsTrigger>
            <TabsTrigger value="settings" className="rounded-lg text-xs data-[state=active]:bg-red-600/10 data-[state=active]:text-white/90 data-[state=active]:border data-[state=active]:border-red-500/15 text-white/40 font-mono" data-testid="tab-settings">
              <Settings className="w-3.5 h-3.5 mr-1.5" />
              Settings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-5">
            <OverviewTab agent={agent} onRefresh={refetch} />
          </TabsContent>

          <TabsContent value="channels" className="mt-5">
            <ChannelsTab agent={agent} />
          </TabsContent>

          <TabsContent value="schedules" className="mt-5">
            <SchedulesTab agent={agent} />
          </TabsContent>

          <TabsContent value="logs" className="mt-5">
            <LogsTab agent={agent} />
          </TabsContent>

          <TabsContent value="settings" className="mt-5">
            <SettingsTab agent={agent} onRefresh={refetch} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
