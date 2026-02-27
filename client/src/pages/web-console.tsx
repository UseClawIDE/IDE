import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Agent } from "@shared/schema";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Send,
  Terminal,
  Search,
  Code,
  FileText,
  CalendarClock,
  Mail,
  Zap,
  MessageSquare,
  Bot,
  Plus,
  CircleDot,
  Download,
  ExternalLink,
} from "lucide-react";
import { Link } from "wouter";

function renderMessageContent(content: string) {
  const fileUrlPattern = /\/api\/agents\/\d+\/files\/[^\s)"\]]+/g;
  const urlPattern = /https?:\/\/[^\s)"\]]+/g;

  const fileUrls = content.match(fileUrlPattern) || [];
  const externalUrls = content.match(urlPattern) || [];

  const allMatches: { index: number; length: number; url: string; type: "file" | "link" }[] = [];

  for (const url of fileUrls) {
    const idx = content.indexOf(url);
    if (idx !== -1) allMatches.push({ index: idx, length: url.length, url, type: "file" });
  }
  for (const url of externalUrls) {
    const idx = content.indexOf(url);
    if (idx !== -1) allMatches.push({ index: idx, length: url.length, url, type: "link" });
  }

  allMatches.sort((a, b) => a.index - b.index);

  const dedupedMatches = allMatches.filter((m, i) => {
    for (let j = 0; j < i; j++) {
      const prev = allMatches[j];
      if (m.index >= prev.index && m.index < prev.index + prev.length) return false;
    }
    return true;
  });

  if (dedupedMatches.length === 0 && !fileUrls.length) {
    const downloadHintPattern = /(?:download|get) (?:it |the file |your file )?here\.?/gi;
    const hasDownloadHint = downloadHintPattern.test(content);

    if (!hasDownloadHint) {
      return <span>{content}</span>;
    }
  }

  const parts: (string | JSX.Element)[] = [];
  let lastIndex = 0;

  dedupedMatches.forEach((match, i) => {
    if (match.index > lastIndex) {
      parts.push(content.slice(lastIndex, match.index));
    }
    if (match.type === "file") {
      const filename = decodeURIComponent(match.url.split("/").pop() || "file");
      parts.push(
        <a
          key={`file-${i}`}
          href={match.url}
          download
          className="inline-flex items-center gap-1.5 px-2.5 py-1 my-1 rounded-md bg-red-500/10 border border-red-500/20 text-red-400/90 hover:bg-red-500/20 transition-colors text-[11px] font-mono"
          data-testid={`link-download-${filename}`}
        >
          <Download className="w-3 h-3" />
          {filename}
        </a>
      );
    } else {
      parts.push(
        <a
          key={`link-${i}`}
          href={match.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-red-400/80 hover:text-red-300 underline underline-offset-2"
          data-testid={`link-external-${i}`}
        >
          {match.url.length > 60 ? match.url.slice(0, 57) + "..." : match.url}
          <ExternalLink className="w-2.5 h-2.5 inline ml-1" />
        </a>
      );
    }
    lastIndex = match.index + match.length;
  });

  if (lastIndex < content.length) {
    parts.push(content.slice(lastIndex));
  }

  return <>{parts}</>;
}

const MODES = [
  { id: "general", label: "General", icon: MessageSquare, prefix: "" },
  { id: "research", label: "Research", icon: Search, prefix: "Research thoroughly and summarize: " },
  { id: "code", label: "Code", icon: Code, prefix: "Write code for: " },
  { id: "fileops", label: "File Ops", icon: FileText, prefix: "Perform file operations: " },
  { id: "schedule", label: "Schedule", icon: CalendarClock, prefix: "Create a scheduled task: " },
  { id: "email", label: "Email", icon: Mail, prefix: "Compose and send an email: " },
  { id: "automation", label: "Auto", icon: Zap, prefix: "Automate the following workflow: " },
];

const QUICK_ACTIONS = [
  { label: "Status", message: "What is your current status and what tools do you have available?" },
  { label: "List files", message: "List all files in the workspace" },
  { label: "Web search", message: "Search the web for the latest news today" },
  { label: "Run code", message: "Write and execute a simple hello world script" },
];

type ChatEntry = {
  role: "user" | "assistant" | "error";
  content: string;
  duration?: number;
  timestamp: Date;
};

export default function WebConsole() {
  const { toast } = useToast();
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [activeMode, setActiveMode] = useState("general");
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: agents = [], isLoading: agentsLoading } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  useEffect(() => {
    if (agents.length > 0 && !selectedAgentId) {
      setSelectedAgentId(String(agents[0].id));
    }
  }, [agents, selectedAgentId]);

  const selectedAgent = agents.find((a) => String(a.id) === selectedAgentId);

  const testMutation = useMutation({
    mutationFn: async (msg: string) => {
      const res = await apiRequest("POST", `/api/agents/${selectedAgentId}/test`, { message: msg });
      return res.json();
    },
    onSuccess: (data) => {
      setHistory((prev) => [
        ...prev,
        { role: "assistant", content: data.response || "No response", duration: data.duration, timestamp: new Date() },
      ]);
    },
    onError: (err: Error) => {
      setHistory((prev) => [
        ...prev,
        { role: "error", content: err.message, timestamp: new Date() },
      ]);
      toast({ title: "Request failed", description: err.message, variant: "destructive" });
    },
  });

  const handleSend = (rawMessage?: string) => {
    const text = rawMessage || message;
    if (!text.trim() || !selectedAgentId) return;

    const mode = MODES.find((m) => m.id === activeMode);
    const fullMessage = mode?.prefix ? `${mode.prefix}${text}` : text;

    setHistory((prev) => [...prev, { role: "user", content: text, timestamp: new Date() }]);
    testMutation.mutate(fullMessage);
    if (!rawMessage) setMessage("");
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history]);

  useEffect(() => {
    setHistory([]);
  }, [selectedAgentId]);

  if (agentsLoading) {
    return (
      <div className="flex-1 p-6 space-y-4">
        <Skeleton className="h-6 w-40 bg-white/[0.03]" />
        <Skeleton className="h-9 w-64 bg-white/[0.03]" />
        <Skeleton className="h-[60vh] w-full bg-white/[0.03]" />
      </div>
    );
  }

  if (agents.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="frost-card-static p-8 text-center max-w-sm">
          <div className="w-14 h-14 rounded-xl frost-card-static flex items-center justify-center mx-auto mb-5">
            <Bot className="w-6 h-6 text-white/15" />
          </div>
          <h2 className="text-base font-semibold text-white/70 mb-1.5" data-testid="text-no-agents">No agents deployed</h2>
          <p className="text-xs text-white/25 mb-6">Deploy an agent to use the Web Console.</p>
          <Button asChild size="sm" className="bg-red-600 hover:bg-red-700 text-white border-0 text-xs font-mono uppercase tracking-wider" data-testid="button-create-agent-cta">
            <Link href="/agents/new">
              <Plus className="w-3 h-3 mr-1.5" />
              Deploy Agent
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="frost-toolbar px-3 sm:px-4 py-3 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-red-500/50" />
            <span className="text-xs font-mono uppercase tracking-[0.15em] text-white/30">Console</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Select value={selectedAgentId} onValueChange={setSelectedAgentId}>
              <SelectTrigger className="w-full sm:w-48 h-10 sm:h-8 text-xs bg-white/[0.02] border-white/[0.06] font-mono" data-testid="select-agent">
                <SelectValue placeholder="Select agent" />
              </SelectTrigger>
              <SelectContent>
                {agents.map((agent) => (
                  <SelectItem key={agent.id} value={String(agent.id)} data-testid={`option-agent-${agent.id}`}>
                    <div className="flex items-center gap-2">
                      <CircleDot className={`w-2.5 h-2.5 ${agent.status === "running" ? "text-emerald-400" : "text-white/20"}`} />
                      <span className="font-mono text-xs">{agent.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedAgent && (
              <span className={`flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider whitespace-nowrap ${
                selectedAgent.status === "running" ? "text-emerald-400/70" : "text-white/20"
              }`} data-testid="badge-agent-status">
                <div className={`w-1.5 h-1.5 rounded-full ${
                  selectedAgent.status === "running" ? "bg-emerald-400 shadow-[0_0_4px] shadow-emerald-400/50" : "bg-white/15"
                }`} />
                {selectedAgent.status}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              onClick={() => setActiveMode(mode.id)}
              className={`flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-md text-[10px] font-mono uppercase tracking-wider transition-all duration-200 min-h-[44px] sm:min-h-0 ${
                activeMode === mode.id
                  ? "frost-card-static bg-red-600/15 text-red-400 border border-red-500/20"
                  : "text-white/25 hover:text-white/40 border border-transparent"
              }`}
              style={activeMode !== mode.id ? {
                background: 'rgba(255,255,255,0.02)',
                backdropFilter: 'blur(12px)',
              } : undefined}
              data-testid={`button-mode-${mode.id}`}
            >
              <mode.icon className="w-3 h-3" />
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5" ref={scrollRef}>
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[40vh] gap-6">
            <div className="frost-card-static p-10 flex flex-col items-center gap-5">
              <div className="w-14 h-14 rounded-xl frost-card-static flex items-center justify-center">
                <Terminal className="w-6 h-6 text-red-500/30" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-white/50" data-testid="text-console-welcome">
                  {selectedAgent ? `Connected to ${selectedAgent.name}` : "Select an agent"}
                </p>
                <p className="text-[10px] text-white/15 font-mono mt-2">
                  {activeMode !== "general"
                    ? `Mode: ${MODES.find((m) => m.id === activeMode)?.label}`
                    : "Send a message or use a quick action"}
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2.5 mt-2 w-full px-2 sm:px-0">
                {QUICK_ACTIONS.map((action, idx) => (
                  <button
                    key={action.label}
                    onClick={() => handleSend(action.message)}
                    disabled={testMutation.isPending || !selectedAgentId}
                    className={`frost-card px-4 py-3 sm:py-2 text-[11px] text-white/30 hover:text-white/50 font-mono disabled:opacity-30 animate-fade-in-up stagger-${idx + 1} min-h-[44px] sm:min-h-0`}
                    data-testid={`button-quick-${action.label.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 pb-2">
            {history.map((entry, i) => (
              <div
                key={i}
                className={`flex ${entry.role === "user" ? "justify-end" : "justify-start"}`}
                data-testid={`message-${entry.role}-${i}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-3 text-[13px] ${
                    entry.role === "user"
                      ? "bg-red-600/15 border border-red-500/15 text-white/70"
                      : entry.role === "error"
                      ? "bg-red-500/5 border border-red-500/20 text-red-400/80"
                      : "frost-card-static text-white/60"
                  }`}
                >
                  <p className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed">{renderMessageContent(entry.content)}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[9px] text-white/15 font-mono">
                      {entry.timestamp.toLocaleTimeString()}
                    </span>
                    {entry.duration !== undefined && (
                      <span className="text-[9px] text-white/15 font-mono">{entry.duration}ms</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {testMutation.isPending && (
              <div className="flex justify-start" data-testid="message-loading">
                <div className="frost-card-static px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1">
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                    </div>
                    <span className="text-[12px] font-mono text-white/25">Processing</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="frost-toolbar p-3 shrink-0">
        {activeMode !== "general" && (
          <div className="mb-2 px-1">
            <span className="text-[9px] text-white/15 font-mono" data-testid="text-mode-prefix">
              prefix: {MODES.find((m) => m.id === activeMode)?.prefix}
            </span>
          </div>
        )}
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              activeMode === "general"
                ? "Type a message..."
                : `${MODES.find((m) => m.id === activeMode)?.label} prompt...`
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            disabled={testMutation.isPending || !selectedAgentId}
            className="flex-1 font-mono text-xs bg-white/[0.02] border-white/[0.06] h-11 sm:h-9"
            data-testid="input-console-message"
          />
          <Button
            onClick={() => handleSend()}
            disabled={!message.trim() || testMutation.isPending || !selectedAgentId}
            size="icon"
            className="h-11 w-11 sm:h-9 sm:w-9 bg-red-600/80 hover:bg-red-600 border-0 text-white shrink-0"
            data-testid="button-send-message"
          >
            <Send className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
