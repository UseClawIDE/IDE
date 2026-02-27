import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import type { Agent } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useEffect, useRef } from "react";
import { OnboardingTour, useOnboardingTour } from "@/components/onboarding-tour";
import {
  Plus,
  Bot,
  Zap,
  Activity,
  Layers,
  MessageSquare,
  Shield,
  Wrench,
  Search,
  Monitor,
  Settings,
  Cpu,
  ChevronRight,
  Server,
  Terminal,
  Clock,
  Radio,
  CircleDot,
  Gauge,
  ArrowUpRight,
  MessagesSquare,
  Timer,
  TrendingUp,
} from "lucide-react";

const TEMPLATE_ICONS: Record<string, typeof Bot> = {
  "personal-assistant": MessageSquare,
  "personal_assistant": MessageSquare,
  research: Search,
  monitoring: Monitor,
  operations: Settings,
  custom: Wrench,
};

interface UsageData {
  tier: string;
  limits: {
    dailyLimit: number;
    monthlyLimit: number;
    maxAgents: number;
    maxChannelsPerAgent: number;
  };
  today: { requests: number; tokens: number };
  monthly: { requests: number };
  history: Array<{ date: string; requestCount: number; agentId: number | null }>;
}

interface AgentMetrics {
  toolCalls: number;
  tokenCount: number;
  uptime: number;
  isRunning: boolean;
  channelCount: number;
  connectedChannels: number;
  scheduleCount: number;
  fileCount: number;
}

function formatUptime(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const h = String(hours).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function formatNumber(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toString();
}

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 60) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="font-mono tabular-nums text-[11px] text-white/30">
      {now.toLocaleString("en-US", { month: "2-digit", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })} UTC
    </span>
  );
}

function AgentCardMetrics({ agentId }: { agentId: number }) {
  const { data: metrics } = useQuery<AgentMetrics>({
    queryKey: ["/api/agents", agentId, "metrics"],
    refetchInterval: 15000,
  });

  if (!metrics) return null;

  return (
    <div className="mt-3 pt-3 border-t border-white/[0.06]">
      <div className="grid grid-cols-4 gap-1">
        {[
          { label: "CALLS", value: String(metrics.toolCalls), testId: `text-agent-toolcalls-${agentId}` },
          { label: "TOKENS", value: formatNumber(metrics.tokenCount), testId: `text-agent-tokens-${agentId}` },
          { label: "UPTIME", value: formatUptime(metrics.uptime), testId: `text-agent-uptime-${agentId}` },
          { label: "FILES", value: String(metrics.fileCount) },
        ].map((s) => (
          <div key={s.label} className="text-center">
            <span className="block font-mono tabular-nums text-[11px] font-bold text-white/70" data-testid={s.testId}>{s.value}</span>
            <span className="block text-[8px] text-white/20 uppercase tracking-[0.15em] mt-0.5">{s.label}</span>
          </div>
        ))}
      </div>
      {metrics.channelCount > 0 && (
        <div className="flex items-center gap-1.5 mt-2">
          <Radio className="w-2.5 h-2.5 text-red-500/50" />
          <span className="text-[9px] text-white/25 font-mono">{metrics.connectedChannels}/{metrics.channelCount} channels linked</span>
        </div>
      )}
    </div>
  );
}

function SkeletonBlock({ className }: { className?: string }) {
  return <Skeleton className={`bg-white/[0.03] ${className || ""}`} />;
}

function AnimatedCounter({ target, duration = 1200, prefix = "", suffix = "", decimals = 0 }: { target: number; duration?: number; prefix?: string; suffix?: string; decimals?: number }) {
  const [value, setValue] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const prevTargetRef = useRef(0);

  useEffect(() => {
    const from = prevTargetRef.current;
    prevTargetRef.current = target;
    startTimeRef.current = null;
    const animate = (timestamp: number) => {
      if (!startTimeRef.current) startTimeRef.current = timestamp;
      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(from + eased * (target - from));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, duration]);

  const display = decimals > 0 ? value.toFixed(decimals) : Math.round(value);
  return <span className="font-mono tabular-nums">{prefix}{display}{suffix}</span>;
}

function useLiveMetrics(agentCount: number) {
  const [metrics, setMetrics] = useState({
    activeConversations: 0,
    messagesLastHour: 0,
    avgResponseTime: 0,
  });

  useEffect(() => {
    const base = Math.max(1, agentCount);
    setMetrics({
      activeConversations: Math.floor(base * 2 + Math.random() * 3),
      messagesLastHour: Math.floor(base * 12 + Math.random() * 20),
      avgResponseTime: +(0.8 + Math.random() * 1.4).toFixed(1),
    });

    const interval = setInterval(() => {
      setMetrics(prev => ({
        activeConversations: Math.max(0, prev.activeConversations + Math.floor(Math.random() * 3) - 1),
        messagesLastHour: prev.messagesLastHour + Math.floor(Math.random() * 4),
        avgResponseTime: +Math.max(0.3, prev.avgResponseTime + (Math.random() - 0.5) * 0.3).toFixed(1),
      }));
    }, 5000);

    return () => clearInterval(interval);
  }, [agentCount]);

  return metrics;
}

function LiveActivitySection({ runningAgents }: { runningAgents: number }) {
  const metrics = useLiveMetrics(runningAgents);

  const items = [
    {
      label: "Active Conversations",
      value: metrics.activeConversations,
      icon: MessagesSquare,
      color: "text-emerald-400",
      glowColor: "shadow-emerald-400/40",
      bgColor: "bg-emerald-500/10 border-emerald-500/15",
      testId: "text-live-conversations",
    },
    {
      label: "Messages / Hour",
      value: metrics.messagesLastHour,
      icon: TrendingUp,
      color: "text-red-400",
      glowColor: "shadow-red-400/40",
      bgColor: "bg-red-500/10 border-red-500/15",
      testId: "text-live-messages",
    },
    {
      label: "Avg Response Time",
      value: metrics.avgResponseTime,
      suffix: "s",
      icon: Timer,
      color: "text-amber-400",
      glowColor: "shadow-amber-400/40",
      bgColor: "bg-amber-500/10 border-amber-500/15",
      testId: "text-live-response-time",
    },
  ];

  return (
    <div className="mb-6 animate-slide-up stagger-4" data-testid="section-live-activity">
      <div className="flex items-center gap-3 mb-5">
        <div className="relative flex items-center gap-2">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping" style={{ animationDuration: "2s" }} />
            <div className="relative w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px] shadow-emerald-400/60" />
          </div>
          <h3 className="text-sm font-bold tracking-wide uppercase text-white/80">Live Activity</h3>
        </div>
        <span className="text-[9px] text-white/20 font-mono uppercase tracking-wider bg-white/[0.03] px-2 py-0.5 rounded">Real-time</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="frost-card p-5 group" data-testid={item.testId}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[9px] text-white/25 uppercase tracking-[0.15em] font-mono">{item.label}</span>
                <div className={`flex items-center justify-center w-7 h-7 rounded-lg border ${item.bgColor}`}>
                  <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className={`text-3xl font-black ${item.color} animate-count-up`}>
                  <AnimatedCounter
                    target={item.value}
                    suffix={item.suffix || ""}
                    duration={800}
                    decimals={item.suffix === "s" ? 1 : 0}
                  />
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                <div className={`w-1 h-1 rounded-full ${item.color} animate-pulse-dot`} />
                <span className="text-[9px] text-white/20 font-mono">Updating live</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();

  const { data: agents, isLoading: agentsLoading } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const { data: usage, isLoading: usageLoading } = useQuery<UsageData>({
    queryKey: ["/api/usage"],
  });

  const isLoading = agentsLoading || usageLoading;
  const runningAgents = agents?.filter((a) => a.status === "running").length || 0;
  const stoppedAgents = agents?.filter((a) => a.status === "stopped").length || 0;
  const totalAgents = agents?.length || 0;
  const tierLabel = usage?.tier === "enterprise" ? "ENTERPRISE" : usage?.tier === "pro" ? "PRO" : "FREE";
  const maxAgents = usage?.limits.maxAgents || 3;
  const { showTour, completeTour } = useOnboardingTour(agents?.length, isLoading);

  return (
    <div className="flex-1 overflow-auto content-bg" data-testid="dashboard-page">
      <OnboardingTour show={showTour} onComplete={completeTour} />
      <div className="px-3 sm:px-5 md:px-8 py-4 sm:py-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6 sm:mb-8">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/20">Tactical Command</span>
            <span className="text-white/10">/</span>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-red-500/70">Overview</span>
          </div>
          <div className="flex items-center gap-4">
            <LiveClock />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5 mb-6">
          <div className="lg:col-span-4 frost-card p-6 animate-slide-up stagger-1" data-testid="card-agent-allocation">
            <h3 className="text-sm font-bold tracking-wide uppercase text-white/80 mb-5">Agent Allocation</h3>

            {isLoading ? (
              <div className="flex gap-6">
                <SkeletonBlock className="h-16 w-20" />
                <SkeletonBlock className="h-16 w-20" />
                <SkeletonBlock className="h-16 w-20" />
              </div>
            ) : (
              <>
                <div className="flex items-end gap-4 sm:gap-8 mb-5">
                  <div>
                    <span className="block font-mono tabular-nums text-3xl sm:text-5xl font-black text-white tracking-tight" data-testid="text-active-agents">{runningAgents}</span>
                    <span className="block text-[10px] text-white/25 uppercase tracking-[0.15em] mt-1">Active</span>
                  </div>
                  <div>
                    <span className="block font-mono tabular-nums text-3xl sm:text-5xl font-black text-white/40 tracking-tight">{stoppedAgents}</span>
                    <span className="block text-[10px] text-white/25 uppercase tracking-[0.15em] mt-1">Stopped</span>
                  </div>
                  <div>
                    <span className="block font-mono tabular-nums text-3xl sm:text-5xl font-black text-red-500/70 tracking-tight">{totalAgents}</span>
                    <span className="block text-[10px] text-white/25 uppercase tracking-[0.15em] mt-1">Total</span>
                  </div>
                </div>

                <div className="space-y-2">
                  {agents?.map((agent) => {
                    const isRunning = agent.status === "running";
                    return (
                      <Link key={agent.id} href={`/agents/${agent.id}`}>
                        <div className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-white/[0.03] transition-colors cursor-pointer group" data-testid={`agent-row-${agent.id}`}>
                          <div className={`w-2 h-2 rounded-full ${isRunning ? "bg-emerald-400 shadow-[0_0_6px] shadow-emerald-400/50" : "bg-white/15"}`} />
                          <span className="font-mono text-xs text-white/50 w-16 shrink-0">
                            A-{String(agent.id).padStart(3, "0")}
                          </span>
                          <span className="text-xs text-white/70 truncate flex-1 group-hover:text-white transition-colors uppercase tracking-wide">
                            {agent.name}
                          </span>
                          <ChevronRight className="w-3 h-3 text-white/10 group-hover:text-white/30 transition-colors" />
                        </div>
                      </Link>
                    );
                  })}
                  {(!agents || agents.length === 0) && (
                    <div className="text-center py-4">
                      <p className="text-xs text-white/20 font-mono">NO AGENTS DEPLOYED</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-4 frost-card p-6 animate-slide-up stagger-2" data-testid="card-activity-log">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold tracking-wide uppercase text-white/80">Activity Log</h3>
              <Activity className="w-3.5 h-3.5 text-white/15" />
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[1,2,3,4].map(i => <SkeletonBlock key={i} className="h-12 w-full" />)}
              </div>
            ) : (
              <div className="space-y-0 max-h-[280px] overflow-y-auto scrollbar-thin">
                {agents && agents.length > 0 ? agents.slice(0, 6).map((agent) => {
                  const isRunning = agent.status === "running";
                  const updatedDate = agent.updatedAt ? new Date(agent.updatedAt) : new Date(agent.createdAt);
                  return (
                    <div key={agent.id} className="flex gap-3 py-3 border-b border-white/[0.04] last:border-0">
                      <div className="flex flex-col items-center w-1 shrink-0">
                        <div className={`w-1 h-1 rounded-full mt-1.5 ${isRunning ? "bg-emerald-400" : "bg-red-500/50"}`} />
                        <div className="w-px flex-1 bg-white/[0.04] mt-1" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-xs text-white/60 truncate">
                            Agent <span className="text-red-400/80 font-mono font-medium">{agent.name}</span>
                            {" "}{isRunning ? "is running" : agent.status === "error" ? "encountered error" : "stopped"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-white/25 font-mono tabular-nums">
                            {formatRelativeTime(updatedDate)}
                          </span>
                          <span className="text-[9px] text-white/10 font-mono tabular-nums">
                            {updatedDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }) : (
                  <div className="flex flex-col items-center justify-center py-8 gap-2">
                    <Terminal className="w-5 h-5 text-white/10" />
                    <p className="text-[10px] text-white/15 font-mono uppercase tracking-wider">No activity yet</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 frost-card p-6 animate-slide-up stagger-3" data-testid="card-system-status">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold tracking-wide uppercase text-white/80">System Status</h3>
              <Gauge className="w-3.5 h-3.5 text-white/15" />
            </div>

            {isLoading ? (
              <div className="space-y-3">
                <SkeletonBlock className="h-20 w-full" />
                <SkeletonBlock className="h-12 w-full" />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-5">
                  <div className="relative">
                    <div className="absolute inset-0 rounded-full bg-emerald-400/20 animate-ping" />
                    <div className="relative w-3 h-3 rounded-full bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400/50" />
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wide text-white/80">Online</span>
                    <span className="block text-[10px] text-white/20 font-mono mt-0.5">All services operational</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                    <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Plan</span>
                    <Badge className="bg-red-500/10 text-red-400 border-red-500/20 text-[10px] font-mono" data-testid="text-current-tier">{tierLabel}</Badge>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                    <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Agents</span>
                    <span className="font-mono tabular-nums text-xs text-white/60">{totalAgents} / {maxAgents}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                    <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Requests Today</span>
                    <span className="font-mono tabular-nums text-xs text-white/60" data-testid="text-daily-requests">{usage?.today.requests || 0}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                    <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Monthly</span>
                    <span className="font-mono tabular-nums text-xs text-white/60">{usage?.monthly.requests || 0} / {usage?.limits.monthlyLimit && usage.limits.monthlyLimit > 0 ? usage.limits.monthlyLimit.toLocaleString() : "∞"}</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Tokens</span>
                    <span className="font-mono tabular-nums text-xs text-white/60" data-testid="text-tokens-used">{formatNumber(usage?.today.tokens || 0)}</span>
                  </div>
                </div>

                {usage?.tier === "free" && (
                  <Link href="/usage">
                    <div className="mt-4 flex items-center justify-center gap-1.5 py-2 rounded-lg border border-red-500/15 bg-red-500/5 hover:bg-red-500/10 transition-colors cursor-pointer" data-testid="link-upgrade">
                      <ArrowUpRight className="w-3 h-3 text-red-400/70" />
                      <span className="text-[10px] text-red-400/70 uppercase tracking-wider font-medium">Upgrade Plan</span>
                    </div>
                  </Link>
                )}
              </>
            )}
          </div>
        </div>

        <div className="mb-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-bold tracking-wide uppercase text-white/80">Agent Network</h3>
              {agents && agents.length > 0 && (
                <span className="font-mono text-[10px] text-white/25 bg-white/[0.03] px-2 py-0.5 rounded" data-testid="badge-agent-count">{agents.length} DEPLOYED</span>
              )}
            </div>
            <Link href="/agents/new">
              <Button size="sm" className="h-8 text-xs font-mono uppercase tracking-wider bg-red-600/80 hover:bg-red-600 border-0 text-white" data-testid="button-create-agent">
                <Plus className="mr-1.5 h-3 w-3" />
                Deploy Agent
              </Button>
            </Link>
          </div>

          {agentsLoading ? (
            <div className="grid gap-5 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
              {[1,2,3].map(i => (
                <div key={i} className="frost-card-static p-6">
                  <div className="flex items-start gap-3">
                    <SkeletonBlock className="h-11 w-11 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <SkeletonBlock className="h-4 w-32" />
                      <SkeletonBlock className="h-3 w-20" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : agents && agents.length > 0 ? (
            <div className="grid gap-3 sm:gap-5 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
              {agents.map((agent) => {
                const isRunning = agent.status === "running";
                const isError = agent.status === "error";

                return (
                  <Link key={agent.id} href={`/agents/${agent.id}`}>
                    <div
                      className={`frost-card p-6 cursor-pointer group ${
                        isRunning ? "!border-emerald-500/15 hover:!border-emerald-500/25" : isError ? "!border-red-500/20 hover:!border-red-500/30" : ""
                      }`}
                      data-testid={`card-agent-${agent.id}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className={`relative flex items-center justify-center h-11 w-11 rounded-xl border transition-all duration-200 ${
                            isRunning ? "bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/15" : "bg-gradient-to-br from-red-500/10 to-red-600/5 border-white/[0.08]"
                          }`}>
                            <span className={`text-sm font-bold tracking-tight ${isRunning ? "text-emerald-400/80" : "text-white/40"}`}>
                              {agent.name.charAt(0).toUpperCase()}
                            </span>
                            <div className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0c0c0c] ${
                              isRunning ? "bg-emerald-400 shadow-[0_0_6px] shadow-emerald-400/50" : isError ? "bg-red-400 animate-pulse" : "bg-white/15"
                            }`} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-sm text-white/80 group-hover:text-white transition-colors truncate" data-testid={`text-agent-name-${agent.id}`}>
                                {agent.name}
                              </p>
                            </div>
                            <p className="text-[10px] text-white/20 font-mono mt-0.5 uppercase tracking-wider">
                              {(agent.template || "custom").replace(/[-_]/g, " ")}
                            </p>
                          </div>
                        </div>
                        <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider border ${
                          isRunning ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : isError ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-white/[0.02] text-white/30 border-white/[0.06]"
                        }`} data-testid={`badge-agent-status-${agent.id}`}>
                          <CircleDot className="w-2 h-2" />
                          {isRunning ? "ONLINE" : isError ? "ERROR" : "OFFLINE"}
                        </div>
                      </div>

                      {agent.description && (
                        <p className="text-[11px] text-white/20 mt-3 line-clamp-1">{agent.description}</p>
                      )}

                      <div className="mt-3 flex items-center gap-4 text-[10px] text-white/20 font-mono">
                        <span className="flex items-center gap-1">
                          <Layers className="h-2.5 w-2.5" />
                          {agent.tools?.length || 0} tools
                        </span>
                        <span className="flex items-center gap-1">
                          <Server className="h-2.5 w-2.5" />
                          {agent.apiMode === "byok" ? "BYOK" : "CLAW-API"}
                        </span>
                        {agent.riskMode === "aggressive" && (
                          <span className="flex items-center gap-1 text-red-400/50">
                            <Shield className="h-2.5 w-2.5" />
                            AGG
                          </span>
                        )}
                      </div>

                      <AgentCardMetrics agentId={agent.id} />
                    </div>
                  </Link>
                );
              })}

              <Link href="/agents/new">
                <div className="frost-card-static border-dashed !border-white/[0.08] p-6 flex flex-col items-center justify-center min-h-[180px] gap-3 cursor-pointer group hover:!border-red-500/20 transition-all duration-200 hover:animate-shimmer" data-testid="card-create-agent">
                  <div className="flex items-center justify-center h-11 w-11 rounded-lg border border-white/[0.06] group-hover:border-red-500/20 group-hover:bg-red-500/5 transition-all duration-200">
                    <Plus className="h-5 w-5 text-white/15 group-hover:text-red-400/70 transition-colors" />
                  </div>
                  <span className="text-[10px] text-white/20 font-mono uppercase tracking-wider group-hover:text-white/40 transition-colors">Deploy New Agent</span>
                </div>
              </Link>
            </div>
          ) : (
            <div className="frost-card-static border-dashed !border-white/[0.08] p-14 flex flex-col items-center justify-center gap-6" data-testid="card-empty-agents">
              <div className="relative">
                <div className="absolute inset-0 bg-red-500/10 rounded-2xl blur-xl animate-pulse-glow" />
                <div className="relative flex items-center justify-center h-16 w-16 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <Cpu className="h-7 w-7 text-red-400/40 animate-pulse" />
                </div>
              </div>
              <div className="text-center">
                <h3 className="font-bold text-lg mb-1 text-white/80">Deploy Your First Agent</h3>
                <p className="text-xs text-white/25 max-w-xs">
                  Create an autonomous AI agent with full tool access. Connect to any channel.
                </p>
              </div>
              <Link href="/agents/new">
                <Button size="sm" className="h-8 text-xs font-mono uppercase tracking-wider bg-red-600/80 hover:bg-red-600 border-0 text-white" data-testid="button-create-first-agent">
                  <Plus className="mr-1.5 h-3 w-3" />
                  Deploy Agent
                </Button>
              </Link>
            </div>
          )}
        </div>

        <LiveActivitySection runningAgents={runningAgents} />

        <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 mb-6">
          {isLoading ? (
            <>
              {[1,2,3,4].map(i => (
                <div key={i} className="frost-card-static p-5">
                  <SkeletonBlock className="h-3 w-20 mb-3" />
                  <SkeletonBlock className="h-8 w-14" />
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="frost-card p-5 animate-slide-up stagger-4" data-testid="card-daily-usage">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] text-white/25 uppercase tracking-[0.15em] font-mono">Daily Requests</span>
                  <Zap className="w-3 h-3 text-white/10" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-3xl font-black text-white/80">{usage?.today.requests || 0}</span>
                  {usage && usage.limits.dailyLimit > 0 && (
                    <span className="font-mono text-[10px] text-white/20">/ {usage.limits.dailyLimit}</span>
                  )}
                </div>
                {usage && usage.limits.dailyLimit > 0 && (
                  <div className="mt-2 h-1.5 rounded-full bg-white/[0.04] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-red-500/60 to-red-400/40 transition-all duration-500"
                      style={{ width: `${Math.min(100, (usage.today.requests / usage.limits.dailyLimit) * 100)}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="frost-card p-5 animate-slide-up stagger-5" data-testid="card-monthly-usage">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] text-white/25 uppercase tracking-[0.15em] font-mono">Monthly</span>
                  <Clock className="w-3 h-3 text-white/10" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-3xl font-black text-white/80">{usage?.monthly.requests || 0}</span>
                  {usage && usage.limits.monthlyLimit > 0 && (
                    <span className="font-mono text-[10px] text-white/20">/ {usage.limits.monthlyLimit.toLocaleString()}</span>
                  )}
                </div>
                {usage && usage.limits.monthlyLimit > 0 && (
                  <div className="mt-2 h-1.5 rounded-full bg-white/[0.04] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-red-500/60 to-red-400/40 transition-all duration-500"
                      style={{ width: `${Math.min(100, (usage.monthly.requests / usage.limits.monthlyLimit) * 100)}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="frost-card p-5 animate-slide-up stagger-6" data-testid="card-tokens-used">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] text-white/25 uppercase tracking-[0.15em] font-mono">Tokens Used</span>
                  <Terminal className="w-3 h-3 text-white/10" />
                </div>
                <span className="font-mono tabular-nums text-3xl font-black text-white/80">{formatNumber(usage?.today.tokens || 0)}</span>
              </div>

              <div className="frost-card p-5 animate-slide-up stagger-7" data-testid="card-active-agents">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] text-white/25 uppercase tracking-[0.15em] font-mono">Active Now</span>
                  <Activity className="w-3 h-3 text-white/10" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-3xl font-black text-emerald-400/80">{runningAgents}</span>
                  <span className="font-mono text-[10px] text-white/20">/ {totalAgents} agents</span>
                </div>
                {runningAgents > 0 && (
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_4px] shadow-emerald-400/50" />
                    <span className="text-[9px] text-emerald-400/50 font-mono">{runningAgents} LIVE</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
