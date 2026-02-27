import { LayoutDashboard, Plus, Key, BarChart3, Terminal, Workflow, LogOut, Pencil, Check, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";

const navItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Web Console", url: "/console", icon: Terminal },
  { title: "Workflows", url: "/skill-graph", icon: Workflow },
  { title: "Create Agent", url: "/agents/new", icon: Plus },
  { title: "API Keys", url: "/api-keys", icon: Key },
  { title: "Usage & Billing", url: "/usage", icon: BarChart3 },
];

function SidebarProfile() {
  const { user, logout } = useAuth();
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const { toast } = useToast();

  const handleSave = async () => {
    if (!nameInput.trim()) return;
    try {
      await apiRequest("PATCH", "/api/auth/user", { firstName: nameInput.trim() });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      setEditing(false);
      toast({ title: "Name updated" });
    } catch {
      toast({ title: "Failed to update name", variant: "destructive" });
    }
  };

  if (!user) return null;

  const displayName = user.firstName || user.email || "User";
  const initial = (user.firstName?.[0] || user.email?.[0] || "U").toUpperCase();

  return (
    <div className="space-y-3 animate-fade-in" style={{ animationDelay: "0.3s", animationFillMode: "both" }}>
      {editing ? (
        <div className="flex items-center gap-1.5 px-1 animate-scale-in">
          <Input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSave()}
            className="h-8 text-xs bg-white/[0.03] border-white/[0.08] px-2.5 font-mono flex-1"
            autoFocus
            data-testid="input-edit-name"
          />
          <Button size="icon" variant="ghost" onClick={handleSave} className="h-8 w-8 text-emerald-400 hover:bg-white/[0.04] shrink-0" data-testid="button-save-name">
            <Check className="w-3.5 h-3.5" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => setEditing(false)} className="h-8 w-8 text-white/25 hover:bg-white/[0.04] shrink-0" data-testid="button-cancel-name">
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      ) : (
        <div
          className="flex items-center gap-3 cursor-pointer group px-1 py-1.5 rounded-xl hover:bg-white/[0.03] transition-all duration-200"
          onClick={() => { setNameInput(user.firstName || ""); setEditing(true); }}
          data-testid="text-user-name"
        >
          <Avatar className="w-9 h-9 rounded-xl shrink-0">
            <AvatarFallback className="rounded-xl bg-gradient-to-br from-red-500/25 to-red-600/10 border border-red-500/20 text-red-400/90 text-xs font-bold shadow-inner shadow-red-500/5">
              {initial}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-[13px] text-white/70 font-medium truncate group-hover:text-white/90 transition-colors">
              {displayName}
            </span>
            <span className="text-[10px] text-white/20 font-mono truncate">
              Free Plan
            </span>
          </div>
          <Pencil className="w-3 h-3 text-white/0 group-hover:text-white/20 transition-colors shrink-0" />
        </div>
      )}
      <Button
        variant="ghost"
        onClick={() => logout()}
        className="w-full h-8 justify-start gap-2 px-2 text-[11px] font-mono uppercase tracking-wider text-white/20 hover:text-red-400/70 hover:bg-red-500/[0.06] border border-white/[0.04] hover:border-red-500/10 rounded-lg transition-all"
        data-testid="button-logout"
      >
        <LogOut className="w-3 h-3" />
        Logout
      </Button>
    </div>
  );
}

export function AppSidebar() {
  const [location] = useLocation();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Sidebar data-testid="sidebar-main">
      <SidebarHeader className="px-5 pt-5 pb-4">
        <Link href="/home">
          <div
            className={`flex items-center gap-3 cursor-pointer group transition-all duration-500 ${
              mounted ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-3"
            }`}
            data-testid="link-logo"
          >
            <img src="/logo.jpg" alt="ClawIDE" className="w-9 h-9 rounded-xl object-cover group-hover:scale-105 transition-transform duration-300 shadow-lg shadow-red-600/20" />
            <div className="flex flex-col">
              <span className="font-bold text-[15px] tracking-tight text-white/90">ClawIDE</span>
              <span className="text-[11px] text-white/20 font-mono tracking-wide">by OpenClaw</span>
            </div>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent className="px-3">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-0.5">
              {navItems.map((item, index) => {
                const isActive =
                  location === item.url ||
                  (item.url === "/dashboard" && location === "/") ||
                  (item.url !== "/" && item.url !== "/dashboard" && location.startsWith(item.url));

                return (
                  <SidebarMenuItem
                    key={item.title}
                    className="transition-all duration-500 ease-out"
                    style={{
                      opacity: mounted ? 1 : 0,
                      transform: mounted ? "translateX(0)" : "translateX(-12px)",
                      transitionDelay: `${80 + index * 50}ms`,
                    }}
                  >
                    <SidebarMenuButton
                      asChild
                      data-active={isActive}
                      data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
                      className={`relative rounded-xl h-10 transition-all duration-200 ${
                        isActive
                          ? "bg-red-600/10 text-white/90 border border-red-500/15"
                          : "text-white/40 hover:text-white/60 hover:bg-white/[0.04] border border-transparent"
                      }`}
                    >
                      <Link href={item.url}>
                        {isActive && (
                          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full bg-red-500 animate-scale-in" />
                        )}
                        <item.icon className={`w-4 h-4 ml-1 ${isActive ? "text-red-400" : ""}`} />
                        <span className={`text-[13px] ${isActive ? "font-semibold" : "font-medium"}`}>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter
        className="px-4 pb-4 pt-3 border-t border-white/[0.04] transition-all duration-500"
        style={{
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(8px)",
          transitionDelay: "400ms",
        }}
      >
        <SidebarProfile />
      </SidebarFooter>
    </Sidebar>
  );
}
