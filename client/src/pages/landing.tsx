import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { useState, useEffect } from "react";
import {
  Zap,
  Globe,
  Brain,
  Shield,
  ArrowRight,
  Check,
  Cpu,
  Lock,
  Key,
  Activity,
  Terminal,
  Code2,
  Mail,
  Clock,
  MonitorPlay,
  FileCode,
  Database,
  ChevronRight,
  Search,
  Workflow,
} from "lucide-react";
import {
  SiTelegram,
  SiWhatsapp,
  SiDiscord,
  SiSlack,
  SiSignal,
  SiMatrix,
  SiGooglechat,
} from "react-icons/si";

function useTypewriter(words: string[], speed = 80, pause = 2000) {
  const [text, setText] = useState("");
  const [wordIndex, setWordIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const current = words[wordIndex];
    let pauseTimer: ReturnType<typeof setTimeout> | null = null;
    const timeout = setTimeout(() => {
      if (!isDeleting) {
        setText(current.slice(0, text.length + 1));
        if (text.length === current.length) {
          pauseTimer = setTimeout(() => setIsDeleting(true), pause);
        }
      } else {
        setText(current.slice(0, text.length - 1));
        if (text.length === 0) {
          setIsDeleting(false);
          setWordIndex((prev) => (prev + 1) % words.length);
        }
      }
    }, isDeleting ? speed / 2 : speed);
    return () => {
      clearTimeout(timeout);
      if (pauseTimer) clearTimeout(pauseTimer);
    };
  }, [text, wordIndex, isDeleting, words, speed, pause]);

  return text;
}

const codeSnippets = [
  {
    filename: "agent.config.yaml",
    lines: [
      { key: "name", value: '"customer-support"' },
      { key: "model", value: '"gpt-4o"' },
      { key: "channels", value: null },
      { indent: true, value: "telegram" },
      { indent: true, value: "discord" },
      { indent: true, value: "whatsapp" },
      { key: "tools", value: "[search, browser, email, memory]" },
      { key: "risk_mode", value: '"safe"' },
    ],
  },
  {
    filename: "deploy.ts",
    lines: [
      { raw: true, text: '<span class="text-red-400/50">import</span> <span class="text-white/45">{ Agent, deploy }</span> <span class="text-red-400/50">from</span> <span class="text-white/35">"@openclaw/sdk"</span>' },
      { raw: true, text: "" },
      { raw: true, text: '<span class="text-red-400/50">const</span> <span class="text-white/45">agent</span> = <span class="text-red-400/50">new</span> <span class="text-white/45">Agent</span>({' },
      { raw: true, text: '  <span class="text-white/35">name</span>: <span class="text-white/45">"research-bot"</span>,' },
      { raw: true, text: '  <span class="text-white/35">model</span>: <span class="text-white/45">"claude-4"</span>,' },
      { raw: true, text: '  <span class="text-white/35">tools</span>: [<span class="text-white/45">"web-search"</span>, <span class="text-white/45">"browser"</span>],' },
      { raw: true, text: "});" },
      { raw: true, text: "" },
      { raw: true, text: '<span class="text-red-400/50">await</span> <span class="text-white/45">deploy</span>(<span class="text-white/45">agent</span>, { <span class="text-white/35">channels</span>: [<span class="text-white/45">"telegram"</span>, <span class="text-white/45">"slack"</span>] });' },
    ],
  },
  {
    filename: "workflow.ts",
    lines: [
      { raw: true, text: '<span class="text-red-400/50">import</span> <span class="text-white/45">{ Workflow, triggers }</span> <span class="text-red-400/50">from</span> <span class="text-white/35">"@openclaw/sdk"</span>' },
      { raw: true, text: "" },
      { raw: true, text: '<span class="text-red-400/50">const</span> <span class="text-white/45">flow</span> = <span class="text-red-400/50">new</span> <span class="text-white/45">Workflow</span>(<span class="text-white/45">"daily-digest"</span>)' },
      { raw: true, text: '  .<span class="text-white/45">trigger</span>(<span class="text-white/45">triggers</span>.<span class="text-white/35">cron</span>(<span class="text-white/45">"0 9 * * *"</span>))' },
      { raw: true, text: '  .<span class="text-white/45">step</span>(<span class="text-white/45">"fetch"</span>, <span class="text-red-400/50">async</span> () => {' },
      { raw: true, text: '    <span class="text-red-400/50">return</span> <span class="text-red-400/50">await</span> <span class="text-white/45">search</span>(<span class="text-white/45">"latest AI news"</span>);' },
      { raw: true, text: "  })" },
      { raw: true, text: '  .<span class="text-white/45">step</span>(<span class="text-white/45">"summarize"</span>, <span class="text-white/45">llm</span>.<span class="text-white/35">call</span>)' },
      { raw: true, text: '  .<span class="text-white/45">step</span>(<span class="text-white/45">"notify"</span>, <span class="text-white/45">telegram</span>.<span class="text-white/35">send</span>);' },
    ],
  },
];

function CodeShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setActiveIndex((prev) => (prev + 1) % codeSnippets.length);
        setFade(true);
      }, 300);
    }, 4500);
    return () => clearInterval(interval);
  }, []);

  const snippet = codeSnippets[activeIndex];

  return (
    <div className="mt-20 animate-fade-in-up stagger-4">
      <div className="max-w-2xl mx-auto rounded-xl border border-white/[0.06] bg-black/40 backdrop-blur-sm overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/[0.05] bg-white/[0.02]">
          <div className="flex gap-1.5 group/dots cursor-default">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500/50 transition-all duration-200 group-hover/dots:bg-red-500 group-hover/dots:scale-110 group-hover/dots:shadow-sm group-hover/dots:shadow-red-500/30" />
            <div className="w-2.5 h-2.5 rounded-full bg-white/10 transition-all duration-200 group-hover/dots:bg-yellow-400/70 group-hover/dots:scale-110" />
            <div className="w-2.5 h-2.5 rounded-full bg-white/10 transition-all duration-200 group-hover/dots:bg-green-400/70 group-hover/dots:scale-110" />
          </div>
          <span className={`text-[10px] text-white/15 font-mono ml-2 transition-opacity duration-300 ${fade ? "opacity-100" : "opacity-0"}`}>
            {snippet.filename}
          </span>
          <div className="flex-1" />
          <div className="flex gap-1">
            {codeSnippets.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => { setFade(false); setTimeout(() => { setActiveIndex(i); setFade(true); }, 300); }}
                className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${i === activeIndex ? "bg-red-500/60 w-3" : "bg-white/10 hover:bg-white/20"}`}
                data-testid={`button-snippet-${i}`}
              />
            ))}
          </div>
        </div>
        <div className={`p-5 text-left font-mono text-xs leading-6 text-white/25 transition-opacity duration-300 min-h-[220px] ${fade ? "opacity-100" : "opacity-0"}`}>
          {snippet.lines.map((line: any, i: number) => {
            if (line.raw) {
              return <div key={i} dangerouslySetInnerHTML={{ __html: line.text || "&nbsp;" }} />;
            }
            if (line.indent) {
              return <div key={i} className="pl-4">- <span className="text-white/45">{line.value}</span></div>;
            }
            if (line.key && line.value === null) {
              return <div key={i}><span className="text-red-400/50">{line.key}</span>:</div>;
            }
            return (
              <div key={i}>
                <span className="text-red-400/50">{line.key}</span>: <span className="text-white/45">{line.value}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Navbar({ onLogin, isAuthenticated }: { onLogin: () => void; isAuthenticated: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [, navigate] = useLocation();
  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <nav className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-4xl" data-testid="navbar">
      <div className={`flex items-center justify-between px-5 h-12 rounded-2xl border transition-all duration-500 ${
        scrolled
          ? "bg-black/80 backdrop-blur-xl border-white/[0.08] shadow-2xl shadow-black/50"
          : "bg-black/40 backdrop-blur-md border-white/[0.05]"
      }`}>
        <a href="/home" className="flex items-center gap-2 shrink-0" data-testid="link-logo">
          <img src="/logo.jpg" alt="ClawIDE" className="w-6 h-6 rounded-md object-cover" />
          <span className="font-bold text-sm tracking-tight text-white/90">ClawIDE</span>
        </a>

        <div className="hidden sm:flex items-center gap-1">
          <a href="#features" className="px-3 py-1.5 text-[12px] text-white/40 hover:text-white/80 transition-colors rounded-lg hover:bg-white/[0.04]" data-testid="link-nav-features">
            Features
          </a>
          <a href="#pricing" className="px-3 py-1.5 text-[12px] text-white/40 hover:text-white/80 transition-colors rounded-lg hover:bg-white/[0.04]" data-testid="link-nav-pricing">
            Pricing
          </a>
          <a href="#integrations" className="px-3 py-1.5 text-[12px] text-white/40 hover:text-white/80 transition-colors rounded-lg hover:bg-white/[0.04]" data-testid="link-nav-integrations">
            Integrations
          </a>
        </div>

        {isAuthenticated ? (
          <Button
            size="sm"
            onClick={() => navigate("/dashboard")}
            className="h-7 px-4 text-[11px] font-medium bg-red-600 hover:bg-red-700 text-white border-0 rounded-lg"
            data-testid="button-nav-dashboard"
          >
            Dashboard
            <ArrowRight className="ml-1.5 w-3 h-3" />
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={onLogin}
            className="h-7 px-4 text-[11px] font-medium bg-white/[0.08] hover:bg-white/[0.14] text-white/80 border border-white/[0.08] rounded-lg"
            data-testid="button-nav-signin"
          >
            Sign In
          </Button>
        )}
      </div>
    </nav>
  );
}

function HeroSection({ onLogin, isAuthenticated }: { onLogin: () => void; isAuthenticated: boolean }) {
  const typed = useTypewriter(["Telegram", "Discord", "WhatsApp", "Slack", "Signal", "Teams", "Matrix"], 100, 1800);
  const [, navigate] = useLocation();

  return (
    <section className="relative overflow-hidden min-h-screen flex items-center pt-20">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(220,38,38,0.06)_0%,_transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_rgba(220,38,38,0.03)_0%,_transparent_50%)]" />

      <div className="absolute inset-0 opacity-[0.015]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
      }} />

      <div className="relative z-10 max-w-5xl mx-auto px-6 py-12 text-center w-full">
        <h1
          className="text-5xl sm:text-7xl md:text-[5.5rem] font-black text-white tracking-[-0.04em] leading-[0.95] mb-8 animate-fade-in-up"
          data-testid="text-hero-title"
        >
          Run OpenClaw
          <br />
          <span className="bg-gradient-to-r from-red-500 via-red-400 to-red-600 bg-clip-text text-transparent">
            Anywhere.
          </span>
        </h1>

        <p
          className="text-base sm:text-lg text-white/30 max-w-lg mx-auto mb-5 leading-relaxed animate-fade-in-up stagger-2"
          data-testid="text-hero-subtitle"
        >
          A browser-based IDE for OpenClaw agents.
          <br />
          Full runtime. No setup. No local install.
        </p>

        <div className="h-7 mb-12 animate-fade-in-up stagger-2">
          <span className="text-white/15 text-sm font-mono">
            $ deploy --channel{" "}
            <span className="text-red-400/60">{typed}</span>
            <span className="animate-pulse text-red-400/40">_</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 animate-fade-in-up stagger-3">
          <Button
            size="lg"
            className="bg-red-600 hover:bg-red-700 text-white font-semibold tracking-wide border-0 h-11 px-7 text-sm"
            onClick={isAuthenticated ? () => navigate("/dashboard") : onLogin}
            data-testid="button-get-started"
          >
            {isAuthenticated ? "Go to Dashboard" : "Start Building Free"}
            <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
          <a href="#features">
            <Button
              size="lg"
              variant="outline"
              className="text-white/40 border-white/[0.06] bg-white/[0.02] h-11 px-7 text-sm hover:bg-white/[0.05] hover:text-white/60"
              data-testid="button-learn-more"
            >
              Explore Features
              <ChevronRight className="ml-1 w-4 h-4" />
            </Button>
          </a>
        </div>

        <CodeShowcase />

        <div className="mt-14 animate-fade-in-up stagger-5">
          <p className="text-[9px] text-white/10 uppercase tracking-[0.25em] mb-4 font-medium">Works with every major AI provider</p>
          <div className="flex flex-wrap justify-center gap-x-7 gap-y-2 text-white/[0.08]">
            {["OpenAI", "Anthropic", "Google", "Mistral", "OpenRouter", "DeepSeek", "Ollama"].map((name) => (
              <span key={name} className="text-[11px] font-medium hover:text-white/25 transition-colors duration-300 cursor-default">{name}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const features = [
  {
    icon: Cpu,
    title: "Full Runtime",
    description: "Complete OpenClaw runtime in the browser. Function calling, tool execution, risk modes, and multi-turn conversations.",
    span: "col-span-1 sm:col-span-2",
    extra: (
      <div className="flex gap-4 mt-4">
        {["Function Calling", "Risk Modes", "Multi-turn"].map(t => (
          <span key={t} className="text-[9px] text-white/20 font-mono px-2 py-1 rounded border border-white/[0.05] bg-white/[0.02]">{t}</span>
        ))}
      </div>
    ),
  },
  {
    icon: Brain,
    title: "Any AI Provider",
    description: "Use OpenAI, Anthropic, Google, Mistral, DeepSeek, OpenRouter, or bring your own API key.",
    span: "col-span-1",
    extra: null,
  },
  {
    icon: Terminal,
    title: "Code Execution",
    description: "Sandboxed shell execution for running code, scripts, and commands with full output capture.",
    span: "col-span-1",
    extra: null,
  },
  {
    icon: MonitorPlay,
    title: "Browser Control",
    description: "Fetch pages, extract content, take screenshots, and generate PDFs from any webpage.",
    span: "col-span-1",
    extra: null,
  },
  {
    icon: Database,
    title: "Persistent Memory",
    description: "Key-value memory store per agent. Save and recall context across conversations.",
    span: "col-span-1",
    extra: null,
  },
  {
    icon: Globe,
    title: "23+ Channels",
    description: "Deploy to Telegram, WhatsApp, Discord, Slack, Signal, Teams, Matrix, IRC, LINE, Google Chat, and more.",
    span: "col-span-1",
    extra: null,
  },
  {
    icon: Clock,
    title: "Scheduled Tasks",
    description: "Cron-based scheduling with retry backoff and run logs. Automate recurring tasks on any interval.",
    span: "col-span-1",
    extra: null,
  },
  {
    icon: Mail,
    title: "Email Integration",
    description: "Send transactional and notification emails via Resend. Full HTML support with templates.",
    span: "col-span-1",
    extra: null,
  },
  {
    icon: FileCode,
    title: "File Operations",
    description: "Create, edit, and patch files in agent workspace. Apply multi-file patches and manage storage.",
    span: "col-span-1 sm:col-span-2",
    extra: (
      <div className="flex gap-4 mt-4">
        {["write_file", "read_file", "apply_patch", "list_files"].map(t => (
          <span key={t} className="text-[9px] text-white/20 font-mono px-2 py-1 rounded border border-white/[0.05] bg-white/[0.02]">{t}</span>
        ))}
      </div>
    ),
  },
  {
    icon: Activity,
    title: "Real-Time Logs",
    description: "Live WebSocket log streaming, per-agent analytics, and usage dashboards.",
    span: "col-span-1",
    extra: null,
  },
];

function FeaturesSection() {
  return (
    <section id="features" className="relative py-28">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-16">
          <p className="text-[10px] text-red-400/60 uppercase tracking-[0.25em] font-mono mb-3">Platform Capabilities</p>
          <h2
            className="text-3xl sm:text-4xl font-bold mb-4 tracking-tight"
            data-testid="text-features-title"
          >
            Everything you need.
            <br />
            <span className="text-white/25">Nothing you don't.</span>
          </h2>
          <p className="text-white/25 text-sm max-w-md mx-auto">
            The complete OpenClaw runtime, accessible from your browser.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {features.map((feature, idx) => (
            <div
              key={feature.title}
              className={`${feature.span} group p-6 rounded-xl border border-white/[0.06] bg-white/[0.015] hover:border-white/[0.1] transition-all duration-300 cursor-default`}
              data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <div className="w-9 h-9 rounded-lg border border-white/[0.06] bg-white/[0.02] flex items-center justify-center mb-4 group-hover:border-red-500/15 transition-colors duration-300">
                <feature.icon className="w-4 h-4 text-white/25 group-hover:text-red-400/70 transition-colors duration-300" />
              </div>
              <h3 className="font-semibold text-sm mb-1.5 text-white/80">{feature.title}</h3>
              <p className="text-white/25 text-[13px] leading-relaxed">{feature.description}</p>
              {feature.extra}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const integrationsList = [
  { name: "Telegram", icon: SiTelegram },
  { name: "WhatsApp", icon: SiWhatsapp },
  { name: "Discord", icon: SiDiscord },
  { name: "Slack", icon: SiSlack },
  { name: "Signal", icon: SiSignal },
  { name: "Google Chat", icon: SiGooglechat },
  { name: "Matrix", icon: SiMatrix },
  { name: "Teams", icon: Workflow },
  { name: "IRC", icon: Terminal },
  { name: "Email", icon: Mail },
  { name: "LINE", icon: Globe },
  { name: "WebChat", icon: Zap },
];

function IntegrationsSection() {
  return (
    <section id="integrations" className="relative py-28">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-16">
          <p className="text-[10px] text-red-400/60 uppercase tracking-[0.25em] font-mono mb-3">Integrations</p>
          <h2 className="text-3xl sm:text-4xl font-bold mb-4 tracking-tight" data-testid="text-integrations-title">
            Deploy everywhere
            <br />
            <span className="text-white/25">your users are</span>
          </h2>
          <p className="text-white/25 text-sm max-w-md mx-auto">
            One agent. Every platform. Connect once and reach users wherever they communicate.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-2.5">
          {integrationsList.map((ch) => (
            <div
              key={ch.name}
              className="group flex items-center gap-2.5 px-4 py-2.5 rounded-lg border border-white/[0.05] bg-white/[0.015] hover:border-white/[0.1] transition-all duration-300 cursor-default"
              data-testid={`integration-${ch.name.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <ch.icon className="w-3.5 h-3.5 text-white/15 group-hover:text-white/50 transition-colors duration-300" />
              <span className="text-xs font-medium text-white/30 group-hover:text-white/60 transition-colors duration-300">{ch.name}</span>
            </div>
          ))}
        </div>
        <p className="text-center text-[10px] text-white/10 mt-6 font-mono">+ Mattermost, Nostr, iMessage, and more</p>
      </div>
    </section>
  );
}

const openBetaFeatures = [
  "Unlimited requests",
  "Unlimited agents",
  "Unlimited channels",
  "All 13+ tools included",
  "ClawIDE API access",
  "BYOK support for all providers",
  "All channel integrations",
  "Community support",
];

function PricingSection({ onLogin, isAuthenticated }: { onLogin: () => void; isAuthenticated: boolean }) {
  const [, navigate] = useLocation();
  return (
    <section id="pricing" className="py-28 relative">
      <div className="max-w-4xl mx-auto px-6">
        <div className="text-center mb-16">
          <p className="text-[10px] text-red-400/60 uppercase tracking-[0.25em] font-mono mb-3">Pricing</p>
          <h2 className="text-3xl sm:text-4xl font-bold mb-4 tracking-tight" data-testid="text-pricing-title">
            Free during Open Beta
          </h2>
          <p className="text-white/25 text-sm max-w-md mx-auto">
            All features are completely free while we're in open beta. Premium plans will be available after full launch.
          </p>
        </div>

        <div className="max-w-md mx-auto">
          <div
            className="rounded-xl border border-red-500/20 bg-red-500/[0.02] p-7 flex flex-col relative"
            data-testid="card-pricing-free"
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] px-3 py-1 rounded-full bg-red-600 text-white font-medium">
                Open Beta
              </span>
            </div>
            <div>
              <h3 className="text-base font-semibold mb-1 text-white/80">Free for Everyone</h3>
              <p className="text-[11px] text-white/20 mb-5">Full access to all features, no limits</p>
              <div className="flex items-baseline gap-1 mb-7">
                <span className="text-3xl font-black tracking-tight font-mono">$0</span>
                <span className="text-white/20 text-xs">forever during beta</span>
              </div>
              <ul className="space-y-2.5 mb-8 flex-1">
                {openBetaFeatures.map((f) => (
                  <li key={f} className="flex items-center gap-2.5 text-[13px]">
                    <div className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 bg-red-500/15">
                      <Check className="w-2 h-2 text-red-400" />
                    </div>
                    <span className="text-white/40">{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                className="w-full h-10 text-xs font-medium bg-red-600 hover:bg-red-700 text-white border-0"
                onClick={isAuthenticated ? () => navigate("/dashboard") : onLogin}
                data-testid="button-pricing-free"
              >
                {isAuthenticated ? "Go to Dashboard" : "Get Started Free"}
              </Button>
              </div>
            </div>
        </div>
        <p className="text-center text-[10px] text-white/10 mt-8">
          Premium plans (Pro & Enterprise) will be available after full launch. No credit card required.
        </p>
      </div>
    </section>
  );
}

function TrustSection() {
  return (
    <section className="max-w-4xl mx-auto px-6 py-16">
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-8 md:p-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
          {[
            {
              icon: Lock,
              title: "AES-256 Encrypted",
              desc: "API keys and credentials encrypted at rest with military-grade encryption."
            },
            {
              icon: Shield,
              title: "Production-Grade",
              desc: "Built on the real OpenClaw runtime with full tool support and risk modes."
            },
            {
              icon: Key,
              title: "BYOK Everywhere",
              desc: "Bring keys from OpenAI, Anthropic, Google, Mistral, and 10+ providers."
            },
          ].map((item) => (
            <div key={item.title} data-testid={`trust-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
              <div className="w-9 h-9 rounded-lg border border-white/[0.06] bg-white/[0.02] flex items-center justify-center mx-auto mb-3">
                <item.icon className="w-4 h-4 text-white/20" />
              </div>
              <h3 className="text-sm font-semibold mb-1 text-white/70">{item.title}</h3>
              <p className="text-white/20 text-xs leading-relaxed max-w-[250px] mx-auto">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTASection({ onLogin, isAuthenticated }: { onLogin: () => void; isAuthenticated: boolean }) {
  const [, navigate] = useLocation();
  return (
    <section className="max-w-4xl mx-auto px-6 py-24 text-center">
      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-14 md:p-20 relative overflow-hidden backdrop-blur-sm">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(220,38,38,0.06)_0%,_transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,_rgba(220,38,38,0.03)_0%,_transparent_50%)]" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-px bg-gradient-to-r from-transparent via-red-500/20 to-transparent" />
        <div className="relative">
          <img src="/logo.jpg" alt="ClawIDE" className="w-16 h-16 rounded-2xl mx-auto mb-8 shadow-lg shadow-red-600/20 object-cover" />
          <h2 className="text-3xl sm:text-5xl font-bold mb-5 tracking-tight leading-tight" data-testid="text-cta-title">
            Ready to deploy your
            <br />
            <span className="bg-gradient-to-r from-red-400 via-red-500 to-red-400 bg-clip-text text-transparent">first agent?</span>
          </h2>
          <p className="text-white/25 text-sm max-w-md mx-auto mb-10 leading-relaxed">
            Create, deploy, and manage OpenClaw agents from your browser.
          </p>
          <Button
            size="lg"
            className="bg-red-600 hover:bg-red-700 text-white font-semibold border-0 h-12 px-9 text-sm shadow-lg shadow-red-600/20 hover:shadow-red-600/30 transition-all duration-300"
            onClick={isAuthenticated ? () => navigate("/dashboard") : onLogin}
            data-testid="button-cta-get-started"
          >
            {isAuthenticated ? "Go to Dashboard" : "Start Building Free"}
            <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}

function Footer({ onLogin, isAuthenticated }: { onLogin: () => void; isAuthenticated: boolean }) {
  const [, navigate] = useLocation();
  return (
    <footer className="border-t border-white/[0.04] py-10">
      <div className="max-w-5xl mx-auto px-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          <a href="/home" className="flex items-center gap-2" data-testid="link-footer-logo">
            <img src="/logo.jpg" alt="ClawIDE" className="w-6 h-6 rounded-md object-cover" />
            <span className="font-semibold text-sm text-white/60">ClawIDE</span>
            <span className="text-white/[0.06] text-[10px] ml-1">Built on OpenClaw</span>
          </a>
          <div className="flex flex-wrap items-center gap-6 text-[11px] text-white/20">
            <a href="#features" className="hover:text-white/40 transition-colors" data-testid="link-footer-features">Features</a>
            <a href="#integrations" className="hover:text-white/40 transition-colors" data-testid="link-footer-integrations">Integrations</a>
            <a href="#pricing" className="hover:text-white/40 transition-colors" data-testid="link-footer-pricing">Pricing</a>
            <a href="https://github.com/openclaw/openclaw" target="_blank" rel="noopener noreferrer" className="hover:text-white/40 transition-colors" data-testid="link-footer-github">GitHub</a>
            {isAuthenticated ? (
              <button onClick={() => navigate("/dashboard")} className="hover:text-white/40 transition-colors" data-testid="link-footer-dashboard">Dashboard</button>
            ) : (
              <button onClick={onLogin} className="hover:text-white/40 transition-colors" data-testid="link-footer-login">Sign In</button>
            )}
          </div>
        </div>
        <div className="mt-7 pt-5 border-t border-white/[0.03] text-center">
          <p className="text-[10px] text-white/[0.06]">&copy; {new Date().getFullYear()} ClawIDE. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  const { login, user } = useAuth();
  const isAuthenticated = !!user;

  return (
    <div className="min-h-screen bg-background" data-testid="page-landing">
      <Navbar onLogin={login} isAuthenticated={isAuthenticated} />
      <HeroSection onLogin={login} isAuthenticated={isAuthenticated} />
      <FeaturesSection />
      <IntegrationsSection />
      <TrustSection />
      <PricingSection onLogin={login} isAuthenticated={isAuthenticated} />
      <CTASection onLogin={login} isAuthenticated={isAuthenticated} />
      <Footer onLogin={login} isAuthenticated={isAuthenticated} />
    </div>
  );
}
