import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Bot,
  Brain,
  Search,
  Activity,
  Wrench,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Globe,
  Network,
  FileText,
  Clock,
  Bell,
  Code,
  Image,
  Shield,
  ShieldAlert,
  Zap,
  Check,
  ArrowLeft,
  Key,
  Mail,
  Database,
  Monitor,
  Eye,
  Terminal,
  Info,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { ApiKey } from "@shared/schema";

const TEMPLATES = [
  { id: "personal-assistant", label: "Personal Assistant", icon: Bot, description: "General purpose AI assistant" },
  { id: "research", label: "Research", icon: Search, description: "Deep research and analysis" },
  { id: "monitoring", label: "Monitoring", icon: Activity, description: "System and data monitoring" },
  { id: "operations", label: "Operations", icon: Wrench, description: "DevOps and automation" },
  { id: "custom", label: "Custom", icon: Sparkles, description: "Build from scratch" },
];

const PROVIDERS: Record<string, { label: string; models: string[] }> = {
  openai: { label: "OpenAI", models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o1", "o1-mini", "o3-mini"] },
  anthropic: { label: "Anthropic", models: ["claude-3.5-sonnet", "claude-3-opus", "claude-3-haiku", "claude-4"] },
  gemini: { label: "Google Gemini", models: ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"] },
  groq: { label: "Groq", models: ["llama-3.3-70b", "llama-3.1-8b", "mixtral-8x7b", "gemma2-9b"] },
  deepseek: { label: "DeepSeek", models: ["deepseek-chat", "deepseek-coder", "deepseek-reasoner"] },
  perplexity: { label: "Perplexity", models: ["sonar", "sonar-pro", "sonar-reasoning"] },
  openrouter: { label: "OpenRouter", models: ["any model via openrouter"] },
  mistral: { label: "Mistral", models: ["mistral-large", "mistral-medium", "mistral-small", "codestral"] },
  together: { label: "Together", models: ["llama-3", "mixtral"] },
  ollama: { label: "Ollama", models: ["local models"] },
  custom: { label: "Custom", models: ["custom endpoint"] },
};

const TOOLS: { id: string; label: string; icon: any; description: string; hint?: string }[] = [
  { id: "web-browsing", label: "Web Browsing", icon: Globe, description: "Browse and extract web content" },
  { id: "http-requests", label: "HTTP Requests", icon: Network, description: "Make API calls and HTTP requests" },
  { id: "file-operations", label: "File Operations", icon: FileText, description: "Read, write, and manage files" },
  { id: "scheduler", label: "Scheduler", icon: Clock, description: "Schedule tasks and reminders" },
  { id: "notifications", label: "Notifications", icon: Bell, description: "Send notifications across channels" },
  { id: "code-execution", label: "Code Execution", icon: Code, description: "Execute code in sandboxed environments" },
  { id: "image-generation", label: "Image Generation", icon: Image, description: "Generate images using AI models" },
  { id: "email", label: "Email", icon: Mail, description: "Send emails via Resend API", hint: "Requires free Resend API key -- add in Email channel after creation" },
  { id: "memory", label: "Persistent Memory", icon: Database, description: "Store and recall facts across conversations" },
  { id: "browser-action", label: "Browser Control", icon: Monitor, description: "Screenshots, PDFs, and data extraction" },
  { id: "image-analysis", label: "Image Analysis", icon: Eye, description: "Analyze images using AI vision models" },
  { id: "shell-exec", label: "Shell Execution", icon: Terminal, description: "Run shell commands in a sandbox" },
];

const RISK_MODES = [
  { id: "safe", label: "Safe", icon: Shield, description: "Strict guardrails", score: 1 },
  { id: "standard", label: "Standard", icon: ShieldAlert, description: "Balanced autonomy", score: 2 },
  { id: "power", label: "Power", icon: Zap, description: "Maximum capabilities", score: 3 },
];

const TEMPLATE_PREVIEWS: Record<string, {
  useCase: string;
  recommendedTools: string[];
  sampleConversation: { role: "user" | "assistant"; content: string }[];
}> = {
  "personal-assistant": {
    useCase: "A versatile AI assistant that handles everyday tasks like scheduling, answering questions, drafting emails, and managing information across multiple channels.",
    recommendedTools: ["web-browsing", "email", "scheduler", "memory", "notifications"],
    sampleConversation: [
      { role: "user", content: "Can you check my schedule for tomorrow and send a reminder to the team about the 2pm standup?" },
      { role: "assistant", content: "I found 3 events on your calendar for tomorrow:\n\n1. 10:00 AM - Design Review\n2. 2:00 PM - Team Standup\n3. 4:30 PM - Client Call\n\nI've sent a reminder to #engineering about the 2pm standup with the agenda from last week's notes." },
      { role: "user", content: "Great, also summarize the latest news about AI regulations." },
      { role: "assistant", content: "Here's a summary of the latest AI regulation developments:\n\n- The EU AI Act enforcement timeline has been updated with new compliance deadlines for high-risk systems\n- Several US states introduced new AI transparency bills\n- Industry groups published updated best-practice frameworks for responsible AI deployment" },
    ],
  },
  "research": {
    useCase: "A deep research agent that can browse the web, analyze documents, extract data, and compile comprehensive reports on any topic.",
    recommendedTools: ["web-browsing", "file-operations", "code-execution", "image-analysis", "memory"],
    sampleConversation: [
      { role: "user", content: "Research the current state of quantum computing and compile a brief report." },
      { role: "assistant", content: "I'll research this now. Browsing multiple sources including academic papers, industry reports, and recent announcements..." },
      { role: "user", content: "Focus on practical applications and timelines." },
      { role: "assistant", content: "Here's my compiled research report:\n\n**Quantum Computing: Practical Applications & Timeline**\n\n1. **Drug Discovery** - Active trials using quantum simulation for molecular modeling. Expected production use: 2027-2029\n2. **Financial Modeling** - Portfolio optimization algorithms showing 40% improvement. Limited production today\n3. **Cryptography** - Post-quantum encryption standards finalized. Migration underway\n4. **Materials Science** - Battery chemistry optimization showing promising results\n\nFull report saved to research-quantum-2024.pdf" },
    ],
  },
  "monitoring": {
    useCase: "A system monitoring agent that watches metrics, logs, and alerts in real-time. Automatically detects anomalies and notifies the right people.",
    recommendedTools: ["http-requests", "notifications", "scheduler", "code-execution", "shell-exec"],
    sampleConversation: [
      { role: "user", content: "Monitor our API endpoints and alert me if response times exceed 500ms." },
      { role: "assistant", content: "Monitoring configured. I'll check the following endpoints every 60 seconds:\n\n- /api/health (currently 45ms)\n- /api/users (currently 120ms)\n- /api/transactions (currently 230ms)\n\nAlerts will be sent via Slack and email if any endpoint exceeds 500ms for 3 consecutive checks." },
      { role: "user", content: "What happened last night? I saw some alerts." },
      { role: "assistant", content: "Last night at 02:47 UTC, /api/transactions spiked to 1,200ms for approximately 18 minutes. Root cause: database connection pool exhaustion due to a long-running migration job. The pool recovered automatically at 03:05 UTC. I've logged the full incident timeline and suggest scheduling migrations during a dedicated maintenance window." },
    ],
  },
  "operations": {
    useCase: "A DevOps automation agent that manages deployments, infrastructure tasks, CI/CD pipelines, and operational workflows with safety guardrails.",
    recommendedTools: ["shell-exec", "http-requests", "file-operations", "code-execution", "notifications"],
    sampleConversation: [
      { role: "user", content: "Deploy the latest main branch to staging and run the integration tests." },
      { role: "assistant", content: "Starting deployment pipeline:\n\n1. Pulling latest from main (commit a3f29b1)\n2. Building Docker image... Done (2m 14s)\n3. Pushing to registry... Done\n4. Deploying to staging cluster... Done\n5. Running integration tests...\n\n42/42 tests passed. Staging deployment successful. Ready for production promotion." },
      { role: "user", content: "Looks good, promote to production." },
      { role: "assistant", content: "Production deployment initiated with rolling update strategy:\n\n- Canary (10% traffic): healthy, avg latency 89ms\n- Rolling to 50%... healthy\n- Rolling to 100%... complete\n\nAll health checks passing. Zero-downtime deployment confirmed. Rollback snapshot saved if needed." },
    ],
  },
  "custom": {
    useCase: "Start with a blank slate and configure every aspect of your agent. Choose your own tools, system prompt, and behavior from scratch.",
    recommendedTools: [],
    sampleConversation: [
      { role: "user", content: "Hello, what can you do?" },
      { role: "assistant", content: "I'm a custom agent configured to your specifications. My capabilities depend on the tools and system prompt you've set up. I can be tailored for any workflow - from data processing to customer interactions to creative tasks. Configure my tools and prompt to get started." },
    ],
  },
};

const STEPS = ["Basic Info", "AI Config", "Tools", "Risk Mode", "Review"];

const formSchema = z.object({
  name: z.string().min(1, "Agent name is required").max(100),
  description: z.string().max(500).optional(),
  template: z.string().min(1, "Select a template"),
  apiMode: z.enum(["managed", "byok"]),
  llmProvider: z.string().optional(),
  llmModel: z.string().optional(),
  tools: z.array(z.string()),
  riskMode: z.string().min(1),
  systemPrompt: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

const pageVariants = {
  enter: { opacity: 0, x: 20 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -20 },
};

export default function CreateAgent() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedApiKeyId, setSelectedApiKeyId] = useState<string>("");

  const { data: savedKeys = [] } = useQuery<ApiKey[]>({
    queryKey: ["/api/api-keys"],
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      description: "",
      template: "",
      apiMode: "managed",
      llmProvider: "",
      llmModel: "",
      tools: [],
      riskMode: "standard",
      systemPrompt: "",
    },
  });

  const values = form.watch();

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const res = await apiRequest("POST", "/api/agents", {
        ...data,
        userId: "",
        platformKey: "",
      });
      return res.json();
    },
    onSuccess: (agent) => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
      toast({ title: "Agent deployed", description: `${agent.name} is ready.` });
      navigate(`/agents/${agent.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create agent", description: err.message, variant: "destructive" });
    },
  });

  const canProceed = (): boolean => {
    switch (currentStep) {
      case 0: return !!values.name && !!values.template;
      case 1: {
        if (values.apiMode === "managed") return true;
        return !!values.llmProvider && !!values.llmModel;
      }
      case 2: return true;
      case 3: return !!values.riskMode;
      case 4: return true;
      default: return false;
    }
  };

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) setCurrentStep(currentStep + 1);
  };

  const handleBack = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  const handleSubmit = () => {
    createMutation.mutate(form.getValues());
  };

  const toggleTool = (toolId: string) => {
    const current = values.tools;
    if (current.includes(toolId)) {
      form.setValue("tools", current.filter((t) => t !== toolId));
    } else {
      form.setValue("tools", [...current, toolId]);
    }
  };

  const filteredKeys = savedKeys.filter((k) => k.provider === values.llmProvider);

  return (
    <div className="flex-1 overflow-y-auto content-bg">
      <div className="max-w-2xl mx-auto px-3 sm:px-5 py-4 sm:py-8">
        <div className="flex items-center gap-3 mb-8">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/dashboard")}
            className="text-white/25 hover:text-white/50"
            data-testid="button-back-dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold text-white/80" data-testid="text-page-title">Deploy New Agent</h1>
            <p className="text-[10px] text-white/20 font-mono uppercase tracking-[0.15em]">Step {currentStep + 1} of {STEPS.length}</p>
          </div>
        </div>

        <div className="flex items-center gap-0 mb-6 sm:mb-8 overflow-x-auto pb-2 scrollbar-thin" data-testid="stepper">
          {STEPS.map((step, idx) => (
            <div key={step} className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => idx < currentStep && setCurrentStep(idx)}
                className={`flex items-center gap-1.5 sm:gap-2 text-[10px] font-mono uppercase tracking-wider transition-colors min-h-[44px] sm:min-h-0 ${
                  idx === currentStep
                    ? "text-red-400"
                    : idx < currentStep
                    ? "text-white/30 cursor-pointer hover:text-white/50"
                    : "text-white/10"
                }`}
                disabled={idx > currentStep}
                data-testid={`step-${idx}`}
              >
                <span
                  className={`flex items-center justify-center w-7 h-7 rounded-full text-[10px] font-bold transition-all duration-300 ${
                    idx < currentStep
                      ? "bg-red-600/20 text-red-400 ring-1 ring-red-500/30"
                      : idx === currentStep
                      ? "bg-red-600 text-white ring-2 ring-red-500/40 ring-offset-1 ring-offset-transparent"
                      : "bg-white/[0.04] text-white/15"
                  }`}
                >
                  {idx < currentStep ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                </span>
                <span className="hidden sm:inline">{step}</span>
              </button>
              {idx < STEPS.length - 1 && (
                <div className={`w-4 sm:w-8 h-[2px] mx-1 sm:mx-1.5 rounded-full transition-all duration-300 ${
                  idx < currentStep ? "bg-red-500/40" : "bg-white/[0.06]"
                }`} />
              )}
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            variants={pageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.15, ease: "easeInOut" }}
          >
            <div className="frost-card-static p-6">
              {currentStep === 0 && (
                <StepBasicInfo
                  values={values}
                  onNameChange={(v) => form.setValue("name", v)}
                  onDescChange={(v) => form.setValue("description", v)}
                  onTemplateChange={(v) => form.setValue("template", v)}
                  onPromptChange={(v) => form.setValue("systemPrompt", v)}
                />
              )}
              {currentStep === 1 && (
                <StepAIConfig
                  values={values}
                  onApiModeChange={(v) => {
                    form.setValue("apiMode", v);
                    if (v === "managed") {
                      form.setValue("llmProvider", "");
                      form.setValue("llmModel", "");
                    }
                  }}
                  onProviderChange={(v) => {
                    form.setValue("llmProvider", v);
                    form.setValue("llmModel", "");
                  }}
                  onModelChange={(v) => form.setValue("llmModel", v)}
                  savedKeys={filteredKeys}
                  selectedApiKeyId={selectedApiKeyId}
                  onSelectApiKey={setSelectedApiKeyId}
                />
              )}
              {currentStep === 2 && (
                <StepTools selectedTools={values.tools} onToggle={toggleTool} />
              )}
              {currentStep === 3 && (
                <StepRiskMode
                  selected={values.riskMode}
                  onChange={(v) => form.setValue("riskMode", v)}
                />
              )}
              {currentStep === 4 && (
                <StepReview values={values} />
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between gap-3 mt-6 sm:mt-8 pt-4 sm:pt-6 border-t border-white/[0.04]">
          <Button
            variant="ghost"
            onClick={handleBack}
            disabled={currentStep === 0}
            className="text-xs text-white/30 hover:text-white/50"
            data-testid="button-back"
          >
            <ChevronLeft className="w-3.5 h-3.5 mr-1" />
            Back
          </Button>
          {currentStep < STEPS.length - 1 ? (
            <Button
              onClick={handleNext}
              disabled={!canProceed()}
              size="sm"
              className="bg-red-600/80 hover:bg-red-600 text-white border-0 text-xs font-mono uppercase tracking-wider"
              data-testid="button-next"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || !canProceed()}
              size="sm"
              className="bg-red-600 hover:bg-red-700 text-white border-0 text-xs font-mono uppercase tracking-wider"
              data-testid="button-create-agent"
            >
              {createMutation.isPending ? "Deploying..." : "Deploy Agent"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function TemplatePreviewDialog({
  templateId,
  open,
  onOpenChange,
}: {
  templateId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!templateId) return null;
  const template = TEMPLATES.find((t) => t.id === templateId);
  const preview = TEMPLATE_PREVIEWS[templateId];
  if (!template || !preview) return null;

  const Icon = template.icon;
  const recommendedToolObjects = TOOLS.filter((t) => preview.recommendedTools.includes(t.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-[hsl(var(--background))] border-white/[0.08] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md flex items-center justify-center bg-red-600/20">
              <Icon className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <DialogTitle className="text-sm font-semibold text-white/80" data-testid="preview-template-title">{template.label}</DialogTitle>
              <p className="text-[10px] text-white/30 font-mono uppercase tracking-wider mt-0.5">Template Preview</p>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          <div>
            <h4 className="text-[10px] text-white/25 font-mono uppercase tracking-[0.15em] mb-2">Typical Use Case</h4>
            <p className="text-xs text-white/50 leading-relaxed" data-testid="preview-use-case">{preview.useCase}</p>
          </div>

          {recommendedToolObjects.length > 0 && (
            <div>
              <h4 className="text-[10px] text-white/25 font-mono uppercase tracking-[0.15em] mb-2">Recommended Tools</h4>
              <div className="flex gap-2 flex-wrap">
                {recommendedToolObjects.map((tool) => {
                  const ToolIcon = tool.icon;
                  return (
                    <span
                      key={tool.id}
                      className="inline-flex items-center gap-1.5 text-[10px] font-mono text-white/40 px-2.5 py-1.5 rounded-md border border-white/[0.06] bg-white/[0.02]"
                      data-testid={`preview-tool-${tool.id}`}
                    >
                      <ToolIcon className="w-3 h-3 text-white/25" />
                      {tool.label}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <h4 className="text-[10px] text-white/25 font-mono uppercase tracking-[0.15em] mb-3">Sample Conversation</h4>
            <div className="space-y-3 rounded-md border border-white/[0.06] bg-white/[0.02] p-4" data-testid="preview-conversation">
              {preview.sampleConversation.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex gap-2.5 ${msg.role === "user" ? "" : ""}`}
                >
                  <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                    msg.role === "user" ? "bg-white/[0.06]" : "bg-red-600/20"
                  }`}>
                    {msg.role === "user" ? (
                      <User className="w-3 h-3 text-white/30" />
                    ) : (
                      <Bot className="w-3 h-3 text-red-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-[10px] font-mono uppercase tracking-wider mb-1 ${
                      msg.role === "user" ? "text-white/25" : "text-red-400/60"
                    }`}>
                      {msg.role === "user" ? "User" : template.label}
                    </p>
                    <p className="text-xs text-white/50 leading-relaxed whitespace-pre-wrap" data-testid={`preview-msg-${idx}`}>
                      {msg.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StepBasicInfo({
  values,
  onNameChange,
  onDescChange,
  onTemplateChange,
  onPromptChange,
}: {
  values: FormData;
  onNameChange: (v: string) => void;
  onDescChange: (v: string) => void;
  onTemplateChange: (v: string) => void;
  onPromptChange: (v: string) => void;
}) {
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="agent-name" className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-mono">Agent Name</Label>
        <Input
          id="agent-name"
          placeholder="my-agent"
          value={values.name}
          onChange={(e) => onNameChange(e.target.value)}
          className="bg-white/[0.03] border-white/[0.06] font-mono text-sm h-10"
          data-testid="input-agent-name"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="agent-desc" className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-mono">Description (optional)</Label>
        <Textarea
          id="agent-desc"
          placeholder="What does this agent do?"
          value={values.description || ""}
          onChange={(e) => onDescChange(e.target.value)}
          className="resize-none bg-white/[0.03] border-white/[0.06] text-sm h-20"
          data-testid="input-agent-description"
        />
      </div>

      <div className="space-y-2">
        <Label className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-mono">Template</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            const isSelected = values.template === tpl.id;
            const hasPreview = !!TEMPLATE_PREVIEWS[tpl.id];
            return (
              <div
                key={tpl.id}
                className={`relative flex items-center gap-3 p-4 rounded-xl text-left transition-all duration-200 frost-card-static cursor-pointer min-h-[44px] ${
                  isSelected
                    ? "!border-red-500/25 !bg-red-500/[0.06]"
                    : "hover:!border-white/[0.12]"
                }`}
                onClick={() => onTemplateChange(tpl.id)}
                data-testid={`template-${tpl.id}`}
              >
                <div className={`w-9 h-9 rounded-md flex items-center justify-center ${
                  isSelected ? "bg-red-600/20" : "bg-white/[0.03]"
                }`}>
                  <Icon className={`w-4 h-4 ${isSelected ? "text-red-400" : "text-white/25"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-medium ${isSelected ? "text-white/80" : "text-white/50"}`}>{tpl.label}</p>
                  <p className="text-[10px] text-white/20">{tpl.description}</p>
                  {hasPreview && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 mt-1.5 text-[10px] font-mono text-red-400/60 hover:text-red-400 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewTemplateId(tpl.id);
                      }}
                      data-testid={`preview-btn-${tpl.id}`}
                    >
                      <Eye className="w-3 h-3" />
                      Preview
                    </button>
                  )}
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-red-400 shrink-0" />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="system-prompt" className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-mono">System Prompt (optional)</Label>
        <Textarea
          id="system-prompt"
          placeholder="Custom instructions..."
          value={values.systemPrompt || ""}
          onChange={(e) => onPromptChange(e.target.value)}
          className="resize-none min-h-[80px] font-mono text-xs bg-white/[0.03] border-white/[0.06]"
          data-testid="input-system-prompt"
        />
      </div>

      <TemplatePreviewDialog
        templateId={previewTemplateId}
        open={!!previewTemplateId}
        onOpenChange={(open) => { if (!open) setPreviewTemplateId(null); }}
      />
    </div>
  );
}

function StepAIConfig({
  values,
  onApiModeChange,
  onProviderChange,
  onModelChange,
  savedKeys,
  selectedApiKeyId,
  onSelectApiKey,
}: {
  values: FormData;
  onApiModeChange: (v: "managed" | "byok") => void;
  onProviderChange: (v: string) => void;
  onModelChange: (v: string) => void;
  savedKeys: ApiKey[];
  selectedApiKeyId: string;
  onSelectApiKey: (v: string) => void;
}) {
  const isBYOK = values.apiMode === "byok";
  const providerModels = values.llmProvider ? PROVIDERS[values.llmProvider]?.models || [] : [];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-mono">API Mode</Label>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { mode: "managed" as const, label: "ClawIDE API", desc: "No key needed", icon: Sparkles },
            { mode: "byok" as const, label: "BYOK", desc: "Your own key", icon: Key },
          ].map(({ mode, label, desc, icon: Icon }) => (
            <button
              type="button"
              key={mode}
              className={`flex items-center gap-3 p-4 rounded-xl text-left transition-all duration-200 frost-card-static min-h-[44px] ${
                values.apiMode === mode
                  ? "!border-red-500/25 !bg-red-500/[0.06]"
                  : "hover:!border-white/[0.12]"
              }`}
              onClick={() => onApiModeChange(mode)}
              data-testid={`api-mode-${mode}`}
            >
              <div className={`w-9 h-9 rounded-md flex items-center justify-center ${
                values.apiMode === mode ? "bg-red-600/20" : "bg-white/[0.03]"
              }`}>
                <Icon className={`w-4 h-4 ${values.apiMode === mode ? "text-red-400" : "text-white/25"}`} />
              </div>
              <div>
                <p className={`text-xs font-medium ${values.apiMode === mode ? "text-white/80" : "text-white/50"}`}>{label}</p>
                <p className="text-[10px] text-white/20">{desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {!isBYOK && (
        <div className="frost-card-static p-5 space-y-3">
          <p className="text-xs text-white/30">Model availability depends on your plan tier.</p>
          <Select value={values.llmModel || "gpt-4o-mini"} onValueChange={onModelChange}>
            <SelectTrigger className="h-10 text-xs bg-white/[0.03] border-white/[0.06] font-mono" data-testid="select-clawideapi-model">
              <SelectValue placeholder="Select model" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="gpt-4o-mini" data-testid="model-gpt-4o-mini">
                <span className="font-mono text-xs">gpt-4o-mini</span>
                <Badge variant="outline" className="ml-2 text-[8px] px-1 py-0 bg-white/[0.03] border-white/10">Free+</Badge>
              </SelectItem>
              <SelectItem value="gpt-4o" data-testid="model-gpt-4o">
                <span className="font-mono text-xs">gpt-4o</span>
                <Badge variant="outline" className="ml-2 text-[8px] px-1 py-0 bg-red-500/10 text-red-400 border-red-500/20">Pro+</Badge>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {isBYOK && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-mono">Provider</Label>
            <Select value={values.llmProvider || ""} onValueChange={onProviderChange}>
              <SelectTrigger className="h-10 text-xs bg-white/[0.03] border-white/[0.06] font-mono" data-testid="select-provider">
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PROVIDERS).map(([key, p]) => (
                  <SelectItem key={key} value={key} data-testid={`provider-${key}`}>
                    <span className="font-mono text-xs">{p.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {values.llmProvider && (
            <div className="space-y-2">
              <Label className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-mono">Model</Label>
              <Select value={values.llmModel || ""} onValueChange={onModelChange}>
                <SelectTrigger className="h-10 text-xs bg-white/[0.03] border-white/[0.06] font-mono" data-testid="select-model">
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  {providerModels.map((model) => (
                    <SelectItem key={model} value={model} data-testid={`model-${model}`}>
                      <span className="font-mono text-xs">{model}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {values.llmProvider && savedKeys.length > 0 && (
            <div className="space-y-2">
              <Label className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-mono">Saved Key</Label>
              <Select value={selectedApiKeyId} onValueChange={onSelectApiKey}>
                <SelectTrigger className="h-10 text-xs bg-white/[0.03] border-white/[0.06] font-mono" data-testid="select-saved-key">
                  <SelectValue placeholder="Select saved key" />
                </SelectTrigger>
                <SelectContent>
                  {savedKeys.map((k) => (
                    <SelectItem key={k.id} value={String(k.id)} data-testid={`saved-key-${k.id}`}>
                      {k.label || k.provider} (****{k.encryptedKey.slice(-4)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {values.llmProvider && savedKeys.length === 0 && (
            <div className="flex items-center gap-2 px-1">
              <p className="text-[10px] text-white/20 font-mono">No saved keys for this provider.</p>
              <a
                href="/api-keys"
                className="text-[10px] text-red-400 hover:text-red-300 font-mono underline underline-offset-2"
                data-testid="link-manage-api-keys"
              >
                Manage API Keys
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StepTools({
  selectedTools,
  onToggle,
}: {
  selectedTools: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-xs text-white/25">Select capabilities for your agent.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isActive = selectedTools.includes(tool.id);
          return (
            <div
              key={tool.id}
              className={`flex items-center gap-3 p-4 rounded-xl transition-all duration-200 frost-card-static ${
                isActive ? "!border-red-500/20 !bg-red-500/[0.05]" : ""
              }`}
              data-testid={`tool-${tool.id}`}
            >
              <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                isActive ? "bg-red-600/20" : "bg-white/[0.03]"
              }`}>
                <Icon className={`w-4 h-4 ${isActive ? "text-red-400" : "text-white/20"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-medium ${isActive ? "text-white/70" : "text-white/40"}`}>{tool.label}</p>
                <p className="text-[10px] text-white/20">{tool.description}</p>
                {isActive && tool.hint && (
                  <div className="flex items-center gap-1.5 mt-1.5 text-[9px] text-white/15 font-mono">
                    <Info className="w-2.5 h-2.5 shrink-0" />
                    <span data-testid={`hint-tool-${tool.id}`}>{tool.hint}</span>
                  </div>
                )}
              </div>
              <Switch
                checked={isActive}
                onCheckedChange={() => onToggle(tool.id)}
                data-testid={`switch-tool-${tool.id}`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StepRiskMode({
  selected,
  onChange,
}: {
  selected: string;
  onChange: (v: string) => void;
}) {
  const selectedMode = RISK_MODES.find((m) => m.id === selected);
  const safetyScore = selectedMode?.score || 2;

  return (
    <div className="space-y-6">
      <p className="text-xs text-white/25">Choose agent autonomy level.</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {RISK_MODES.map((mode) => {
          const Icon = mode.icon;
          const isSelected = selected === mode.id;
          return (
            <button
              type="button"
              key={mode.id}
              className={`flex flex-col items-center gap-2.5 p-4 rounded-xl text-center transition-all duration-200 frost-card-static relative ${
                isSelected
                  ? "!border-red-500/25 !bg-red-500/[0.06]"
                  : "hover:!border-white/[0.12]"
              }`}
              onClick={() => onChange(mode.id)}
              data-testid={`risk-${mode.id}`}
            >
              {isSelected && <Check className="w-3 h-3 text-red-400 absolute top-2.5 right-2.5" />}
              <div className={`w-10 h-10 rounded-md flex items-center justify-center ${
                isSelected ? "bg-red-600/20" : "bg-white/[0.03]"
              }`}>
                <Icon className={`w-4.5 h-4.5 ${
                  isSelected
                    ? mode.id === "safe" ? "text-emerald-400" : mode.id === "standard" ? "text-white/60" : "text-red-400"
                    : "text-white/25"
                }`} />
              </div>
              <div>
                <p className={`text-xs font-medium ${isSelected ? "text-white/70" : "text-white/40"}`}>{mode.label}</p>
                <p className="text-[10px] text-white/20 mt-0.5">{mode.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="frost-card-static p-4">
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-[10px] text-white/30 font-mono uppercase tracking-wider">Safety Level</span>
          <span className={`text-[10px] font-mono font-bold ${
            safetyScore === 1 ? "text-emerald-400" : safetyScore === 2 ? "text-white/60" : "text-red-400"
          }`}>
            {safetyScore === 1 ? "HIGH" : safetyScore === 2 ? "BALANCED" : "LOW"}
          </span>
        </div>
        <div className="w-full bg-white/[0.04] rounded-full h-1">
          <div className={`h-1 rounded-full transition-all duration-300 ${
            safetyScore === 1 ? "w-1/3 bg-emerald-500" : safetyScore === 2 ? "w-2/3 bg-white/30" : "w-full bg-red-500"
          }`} />
        </div>
      </div>
    </div>
  );
}

function StepReview({ values }: { values: FormData }) {
  const template = TEMPLATES.find((t) => t.id === values.template);
  const riskMode = RISK_MODES.find((m) => m.id === values.riskMode);
  const selectedToolsList = TOOLS.filter((t) => values.tools.includes(t.id));

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/25 mb-2">Review configuration before deploying.</p>

      {[
        { title: "Basic Info", rows: [
          { k: "Name", v: values.name, tid: "review-name" },
          ...(values.description ? [{ k: "Description", v: values.description, tid: "review-description" }] : []),
          { k: "Template", v: template?.label || values.template, tid: "review-template" },
        ]},
        { title: "AI Config", rows: [
          { k: "Mode", v: values.apiMode === "managed" ? "ClawIDE API" : "BYOK", tid: "review-api-mode" },
          ...(values.apiMode === "byok" && values.llmProvider ? [
            { k: "Provider", v: PROVIDERS[values.llmProvider]?.label || values.llmProvider, tid: "review-provider" },
            { k: "Model", v: values.llmModel || "", tid: "review-model" },
          ] : []),
        ]},
      ].map((section) => (
        <div key={section.title} className="frost-card-static p-5">
          <h4 className="text-[10px] text-white/20 font-mono uppercase tracking-[0.15em] mb-4">{section.title}</h4>
          <div className="space-y-3">
            {section.rows.map((row) => (
              <div key={row.k} className="flex justify-between gap-3 text-xs">
                <span className="text-white/25">{row.k}</span>
                <span className="text-white/60 font-mono text-right" data-testid={row.tid}>{row.v}</span>
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="frost-card-static p-5">
        <h4 className="text-[10px] text-white/20 font-mono uppercase tracking-[0.15em] mb-4">Tools ({selectedToolsList.length})</h4>
        {selectedToolsList.length > 0 ? (
          <div className="flex gap-2 flex-wrap">
            {selectedToolsList.map((tool) => (
              <span key={tool.id} className="text-[10px] font-mono text-white/40 px-2.5 py-1 rounded-md border border-white/[0.06] bg-white/[0.02]" data-testid={`review-tool-${tool.id}`}>
                {tool.label}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[10px] text-white/15 font-mono">No tools selected</p>
        )}
      </div>

      <div className="frost-card-static p-5">
        <h4 className="text-[10px] text-white/20 font-mono uppercase tracking-[0.15em] mb-4">Risk Mode</h4>
        {riskMode && (
          <div className="flex items-center gap-2">
            <riskMode.icon className={`w-3.5 h-3.5 ${
              riskMode.id === "safe" ? "text-emerald-400" : riskMode.id === "standard" ? "text-white/60" : "text-red-400"
            }`} />
            <span className="text-xs text-white/50 font-mono" data-testid="review-risk-mode">{riskMode.label}</span>
            <span className="text-[10px] text-white/20">- {riskMode.description}</span>
          </div>
        )}
      </div>

      {values.systemPrompt && (
        <div className="frost-card-static p-5">
          <h4 className="text-[10px] text-white/20 font-mono uppercase tracking-[0.15em] mb-4">System Prompt</h4>
          <pre className="text-[11px] text-white/40 font-mono whitespace-pre-wrap break-words leading-relaxed bg-white/[0.02] rounded-md p-3 border border-white/[0.04]" data-testid="review-system-prompt">
            {values.systemPrompt}
          </pre>
        </div>
      )}
    </div>
  );
}
