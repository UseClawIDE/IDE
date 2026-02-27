import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Zap,
  TrendingUp,
  CreditCard,
  ExternalLink,
  ArrowUpRight,
  Activity,
  Calendar,
  Key,
  Loader2,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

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
  history: Array<{
    id: number;
    userId: string;
    agentId: number | null;
    requestCount: number;
    tokenCount: number;
    date: string;
    tier: string;
  }>;
}

interface SubscriptionData {
  id?: number;
  tier: string;
  status: string;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  currentPeriodEnd?: string | null;
}

interface Agent {
  id: number;
  name: string;
  status: string;
}

const TIER_INFO: Record<string, { label: string; price: string }> = {
  free: { label: "Open Beta", price: "Free" },
  pro: { label: "Pro", price: "Coming Soon" },
  enterprise: { label: "Enterprise", price: "Coming Soon" },
};

export default function UsagePage() {
  const { toast } = useToast();

  const { data: usage, isLoading: usageLoading } = useQuery<UsageData>({
    queryKey: ["/api/usage"],
  });

  const { data: subscription, isLoading: subLoading } = useQuery<SubscriptionData>({
    queryKey: ["/api/subscriptions/current"],
  });

  const { data: agents } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const checkoutMutation = useMutation({
    mutationFn: async (tier: string) => {
      const res = await apiRequest("POST", "/api/subscriptions/checkout", { tier });
      return res.json();
    },
    onSuccess: (data: { url: string }) => {
      if (data.url) window.location.href = data.url;
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const portalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/subscriptions/portal");
      return res.json();
    },
    onSuccess: (data: { url: string }) => {
      if (data.url) window.location.href = data.url;
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const isLoading = usageLoading || subLoading;
  const currentTier = subscription?.tier || usage?.tier || "free";
  const tierInfo = TIER_INFO[currentTier] || TIER_INFO.free;

  const dailyUsed = usage?.today.requests || 0;
  const dailyLimit = usage?.limits.dailyLimit || 50;
  const dailyPercent = dailyLimit > 0 ? Math.min((dailyUsed / dailyLimit) * 100, 100) : 0;

  const monthlyUsed = usage?.monthly.requests || 0;
  const monthlyLimit = usage?.limits.monthlyLimit || 1500;
  const monthlyPercent = monthlyLimit > 0 ? Math.min((monthlyUsed / monthlyLimit) * 100, 100) : 0;

  const chartData = (usage?.history || [])
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => ({
      date: new Date(entry.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      requests: entry.requestCount,
    }));

  const agentBreakdown = (usage?.history || []).reduce<Record<number, { agentId: number; requests: number; tokens: number }>>((acc, entry) => {
    if (entry.agentId) {
      if (!acc[entry.agentId]) {
        acc[entry.agentId] = { agentId: entry.agentId, requests: 0, tokens: 0 };
      }
      acc[entry.agentId].requests += entry.requestCount;
      acc[entry.agentId].tokens += entry.tokenCount;
    }
    return acc;
  }, {});

  const agentBreakdownList = Object.values(agentBreakdown);

  function getAgentName(agentId: number): string {
    return agents?.find((a) => a.id === agentId)?.name || `Agent #${agentId}`;
  }

  if (isLoading) {
    return (
      <div className="px-5 md:px-8 py-8 space-y-6 max-w-4xl mx-auto content-bg">
        <Skeleton className="h-5 w-40 bg-white/[0.03]" />
        <div className="grid grid-cols-3 gap-4">
          {[1,2,3].map(i => <Skeleton key={i} className="h-36 bg-white/[0.03] rounded-2xl" />)}
        </div>
        <Skeleton className="h-56 bg-white/[0.03] rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="px-5 md:px-8 py-8 space-y-6 max-w-4xl mx-auto content-bg" data-testid="page-usage">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/15">Account</span>
          <span className="text-white/[0.06]">/</span>
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-red-500/60">Usage</span>
        </div>
        <h1 className="text-lg font-semibold text-white/80" data-testid="text-page-title">Usage & Billing</h1>
        <p className="text-xs text-white/20 mt-0.5">Monitor your usage — all features are free during open beta</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="frost-card p-6" data-testid="card-current-plan">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[11px] text-white/20 uppercase tracking-[0.15em] font-mono">Current Plan</span>
            <Zap className="w-3.5 h-3.5 text-white/10" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-4xl font-black text-white/80" data-testid="text-current-tier">{tierInfo.label}</span>
          </div>
          <span className="text-[11px] text-white/20 font-mono mt-1 block" data-testid="badge-plan-price">{tierInfo.price}</span>
        </div>

        <div className="frost-card p-6" data-testid="card-daily-usage">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[11px] text-white/20 uppercase tracking-[0.15em] font-mono">Daily Requests</span>
            <Activity className="w-3.5 h-3.5 text-white/10" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-4xl font-black text-white/80" data-testid="text-daily-usage">{dailyUsed}</span>
            <span className="font-mono text-[11px] text-white/20">today</span>
          </div>
          <p className="text-[11px] text-white/15 font-mono mt-2">No limits during open beta</p>
        </div>

        <div className="frost-card p-6" data-testid="card-monthly-usage">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[11px] text-white/20 uppercase tracking-[0.15em] font-mono">Monthly</span>
            <TrendingUp className="w-3.5 h-3.5 text-white/10" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-4xl font-black text-white/80" data-testid="text-monthly-usage">{monthlyUsed.toLocaleString()}</span>
            <span className="font-mono text-[11px] text-white/20">this month</span>
          </div>
          <p className="text-[11px] text-white/15 font-mono mt-2">No limits during open beta</p>
        </div>
      </div>

      <div className="frost-card flex items-center gap-4 px-6 py-5" data-testid="card-beta-info">
        <div className="flex items-center gap-3">
          <Zap className="w-4 h-4 text-red-500/40" />
          <div>
            <p className="text-[11px] text-white/40">You're on the Open Beta — all features are free with no limits.</p>
            <p className="text-[10px] text-white/15 font-mono mt-0.5">Premium plans will be available after full launch.</p>
          </div>
        </div>
      </div>

      {chartData.length > 0 && (
        <div className="frost-card-static p-6" data-testid="card-usage-chart">
          <h3 className="text-[11px] text-white/20 font-mono uppercase tracking-[0.15em] mb-5">Usage History</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "rgba(255,255,255,0.15)" }} axisLine={{ stroke: "rgba(255,255,255,0.04)" }} />
                <YAxis tick={{ fontSize: 10, fill: "rgba(255,255,255,0.15)" }} axisLine={{ stroke: "rgba(255,255,255,0.04)" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(12,12,12,0.9)",
                    backdropFilter: "blur(16px)",
                    border: "1px solid rgba(255,255,255,0.07)",
                    borderRadius: "12px",
                    color: "rgba(255,255,255,0.6)",
                    fontSize: "11px",
                    fontFamily: "monospace",
                  }}
                />
                <Bar dataKey="requests" fill="rgba(220,38,38,0.5)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {agentBreakdownList.length > 0 && (
        <div className="frost-card-static p-6" data-testid="card-agent-breakdown">
          <h3 className="text-[11px] text-white/20 font-mono uppercase tracking-[0.15em] mb-5">Per-Agent Breakdown</h3>
          <div className="space-y-2">
            {agentBreakdownList.map((item) => (
              <div key={item.agentId} className="flex items-center justify-between py-2.5 border-b border-white/[0.04] last:border-0" data-testid={`row-agent-${item.agentId}`}>
                <span className="text-xs text-white/50 font-mono" data-testid={`text-agent-name-${item.agentId}`}>{getAgentName(item.agentId)}</span>
                <div className="flex items-center gap-4">
                  <span className="text-[11px] text-white/25 font-mono" data-testid={`text-agent-requests-${item.agentId}`}>{item.requests.toLocaleString()} req</span>
                  <span className="text-[11px] text-white/15 font-mono" data-testid={`text-agent-tokens-${item.agentId}`}>{item.tokens.toLocaleString()} tok</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="frost-card-static p-6" data-testid="card-billing">
        <div className="flex items-center gap-2 mb-5">
          <CreditCard className="w-4 h-4 text-white/15" />
          <h3 className="text-[11px] text-white/20 font-mono uppercase tracking-[0.15em]">Billing</h3>
        </div>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <p className="text-sm font-medium text-white/50 font-mono" data-testid="text-billing-plan">
              {tierInfo.label} — {tierInfo.price}
            </p>
            <p className="text-[11px] text-white/15 mt-1.5 font-mono">
              No billing during open beta. Premium plans coming soon.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
