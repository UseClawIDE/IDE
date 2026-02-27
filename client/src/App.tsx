import { Switch, Route, useLocation } from "wouter";
import { queryClient, setAccessTokenGetter } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { useAuth } from "@/hooks/use-auth";
import { PrivyProvider } from "@privy-io/react-auth";
import { toSolanaWalletConnectors } from "@privy-io/react-auth/solana";
import { useEffect, useState } from "react";

import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import CreateAgent from "@/pages/create-agent";
import AgentDashboard from "@/pages/agent-dashboard";
import ApiKeys from "@/pages/api-keys";
import Usage from "@/pages/usage";
import WebConsole from "@/pages/web-console";
import SkillGraph from "@/pages/skill-graph";
import { Cpu } from "lucide-react";
import { NotificationCenter } from "@/components/notification-center";

function AuthTokenSync() {
  const { getAccessToken } = useAuth();
  useEffect(() => {
    setAccessTokenGetter(getAccessToken);
  }, [getAccessToken]);
  return null;
}

function AuthenticatedLayout() {
  const style = {
    "--sidebar-width": "15rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as Record<string, string>}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center justify-between gap-3 px-4 h-12 shrink-0 frost-toolbar border-b border-white/[0.04]">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <NotificationCenter />
          </header>
          <main className="flex-1 overflow-auto">
            <div className="animate-page-enter">
              <Switch>
                <Route path="/dashboard" component={Dashboard} />
                <Route path="/console" component={WebConsole} />
                <Route path="/skill-graph" component={SkillGraph} />
                <Route path="/agents/new" component={CreateAgent} />
                <Route path="/agents/:id" component={AgentDashboard} />
                <Route path="/api-keys" component={ApiKeys} />
                <Route path="/usage" component={Usage} />
                <Route path="/" component={Dashboard} />
                <Route component={NotFound} />
              </Switch>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function AppRouter() {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  if (location === "/home") {
    return <Landing />;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="flex flex-col items-center gap-6 animate-fade-in">
          <div className="relative">
            <div className="absolute inset-0 rounded-2xl bg-red-600/20 animate-ping" style={{ animationDuration: "2s" }} />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-red-600 to-red-700 flex items-center justify-center shadow-lg shadow-red-600/20">
              <Cpu className="w-6 h-6 text-white" />
            </div>
          </div>
          <div className="flex flex-col items-center gap-3">
            <div className="font-mono text-[11px] text-white/20 space-y-1 text-left">
              <div className="animate-fade-in" style={{ animationDelay: "0.2s", animationFillMode: "both" }}>
                <span className="text-red-400/40">$</span> <span className="text-white/25">initializing runtime</span><span className="animate-pulse text-red-400/30">...</span>
              </div>
              <div className="animate-fade-in" style={{ animationDelay: "0.6s", animationFillMode: "both" }}>
                <span className="text-red-400/40">$</span> <span className="text-white/25">loading modules</span><span className="animate-pulse text-red-400/30">...</span>
              </div>
              <div className="animate-fade-in" style={{ animationDelay: "1.0s", animationFillMode: "both" }}>
                <span className="text-red-400/40">$</span> <span className="text-white/25">connecting to ClawIDE</span><span className="animate-pulse text-red-400/30">...</span>
              </div>
            </div>
            <div className="w-32 h-[2px] rounded-full bg-white/[0.04] overflow-hidden mt-1">
              <div className="h-full rounded-full bg-gradient-to-r from-red-500/60 to-red-400/40 animate-shimmer" style={{ width: "60%" }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Switch>
        <Route path="/pricing" component={Landing} />
        <Route path="/" component={Landing} />
        <Route component={Landing} />
      </Switch>
    );
  }

  return <AuthenticatedLayout />;
}

function PrivyWrapper({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="w-12 h-12 rounded-xl bg-red-600 flex items-center justify-center animate-pulse">
          <Cpu className="w-6 h-6 text-white" />
        </div>
      </div>
    );
  }

  return (
    <PrivyProvider
      appId={import.meta.env.VITE_PRIVY_APP_ID || ""}
      config={{
        appearance: {
          theme: "dark",
          accentColor: "#dc2626",
          logo: "/logo.jpg",
          walletList: ["phantom", "solflare", "jupiter", "backpack"],
          walletChainType: "solana-only",
        },
        loginMethods: ["email", "wallet"],
        embeddedWallets: {
          createOnLogin: "off",
        },
        externalWallets: {
          solana: {
            connectors: toSolanaWalletConnectors(),
          },
        },
      }}
    >
      {children}
    </PrivyProvider>
  );
}

function App() {
  return (
    <PrivyWrapper>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthTokenSync />
          <Toaster />
          <AppRouter />
        </TooltipProvider>
      </QueryClientProvider>
    </PrivyWrapper>
  );
}

export default App;
