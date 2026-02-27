import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Trash2, Key, Shield, Eye, EyeOff, Sparkles, CheckCircle2, Lock, Loader2 } from "lucide-react";
import { SiOpenai, SiGooglegemini } from "react-icons/si";

type MaskedApiKey = {
  id: number;
  provider: string;
  label: string | null;
  maskedKey: string;
  createdAt: string | null;
};

type Provider = {
  id: string;
  name: string;
  models: string[];
};

const PROVIDER_DETAILS: Record<string, { description: string }> = {
  openai: { description: "GPT-4o, GPT-4 Turbo, o1 series" },
  anthropic: { description: "Claude Sonnet, Opus, Haiku" },
  gemini: { description: "Gemini 2.0 Flash, 1.5 Pro" },
  groq: { description: "Llama 3, Mixtral, Gemma via Groq" },
  deepseek: { description: "DeepSeek V3, DeepSeek Coder" },
  perplexity: { description: "Sonar, Sonar Pro, Reasoning" },
  openrouter: { description: "Access any model via OpenRouter" },
  mistral: { description: "Mistral Large, Medium, Codestral" },
  together: { description: "Llama 3, Mixtral, and more" },
  ollama: { description: "Local models via Ollama" },
};

function ProviderIcon({ provider, className }: { provider: string; className?: string }) {
  const iconClass = className || "w-4 h-4";
  switch (provider) {
    case "openai": return <SiOpenai className={iconClass} />;
    case "gemini": return <SiGooglegemini className={iconClass} />;
    default: return <Key className={iconClass} />;
  }
}

export default function ApiKeysPage() {
  const { toast } = useToast();
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState("");
  const [apiKeyValue, setApiKeyValue] = useState("");
  const [labelValue, setLabelValue] = useState("");
  const [showKey, setShowKey] = useState(false);

  const { data: keys, isLoading: keysLoading } = useQuery<MaskedApiKey[]>({
    queryKey: ["/api/api-keys"],
  });

  const { data: providers } = useQuery<Provider[]>({
    queryKey: ["/api/providers"],
  });

  const addKeyMutation = useMutation({
    mutationFn: async (data: { provider: string; apiKey: string; label: string }) => {
      const res = await apiRequest("POST", "/api/api-keys", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/api-keys"] });
      setAddDialogOpen(false);
      setSelectedProvider("");
      setApiKeyValue("");
      setLabelValue("");
      setShowKey(false);
      toast({ title: "API key added" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to add key", description: err.message, variant: "destructive" });
    },
  });

  const deleteKeyMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/api-keys/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/api-keys"] });
      toast({ title: "Key deleted" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to delete key", description: err.message, variant: "destructive" });
    },
  });

  function handleAddKey() {
    if (!selectedProvider || !apiKeyValue) return;
    addKeyMutation.mutate({
      provider: selectedProvider,
      apiKey: apiKeyValue,
      label: labelValue || selectedProvider,
    });
  }

  const selectedProviderInfo = providers?.find((p) => p.id === selectedProvider);
  const providerDetail = selectedProvider ? PROVIDER_DETAILS[selectedProvider] : null;

  return (
    <div className="flex-1 overflow-auto px-5 md:px-8 py-6 content-bg">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/15">Config</span>
            <span className="text-white/[0.06]">/</span>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-red-500/60">AI Keys</span>
          </div>
          <h1 className="text-lg font-semibold text-white/80" data-testid="text-page-title">AI Configuration</h1>
          <p className="text-xs text-white/20 mt-0.5" data-testid="text-page-description">
            Platform API or bring your own keys
          </p>
        </div>

        <div className="frost-card border-red-500/15 p-6" data-testid="card-clawideapi">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-600/15 border border-red-500/15 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-red-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white/80">ClawIDE API</h3>
                <p className="text-[11px] text-white/25">Powered by OpenAI — no key needed</p>
              </div>
            </div>
            <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-400/70">
              <CheckCircle2 className="w-3 h-3" />
              Active
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="frost-card-static p-4">
              <p className="text-[11px] text-white/20 uppercase tracking-wider font-mono mb-1">Provider</p>
              <p className="text-xs font-medium text-white/50 flex items-center gap-1.5">
                <SiOpenai className="w-3 h-3" />
                OpenAI
              </p>
            </div>
            <div className="frost-card-static p-4">
              <p className="text-[11px] text-white/20 uppercase tracking-wider font-mono mb-1">Models</p>
              <div className="space-y-0.5 text-[11px]">
                <p className="text-white/40 font-mono">Free: gpt-4o-mini</p>
                <p className="text-white/40 font-mono">Pro: gpt-4o</p>
              </div>
            </div>
            <div className="frost-card-static p-4">
              <p className="text-[11px] text-white/20 uppercase tracking-wider font-mono mb-1">Cost</p>
              <p className="text-xs font-medium text-emerald-400/70">Included</p>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-white/70">BYOK Keys</h2>
              <p className="text-[11px] text-white/20 mt-0.5">Your own API keys, AES-256 encrypted</p>
            </div>
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline" className="text-[11px] font-mono uppercase tracking-wider border-white/[0.06] text-white/40" data-testid="button-add-key">
                  <Plus className="w-3 h-3 mr-1.5" />
                  Add Key
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-base">Add API Key</DialogTitle>
                  <DialogDescription className="text-xs">
                    Encrypted with AES-256-GCM before storage.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-2">
                    <Label className="text-[11px] text-white/30 uppercase tracking-[0.15em] font-mono">Provider</Label>
                    <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                      <SelectTrigger className="h-8 text-xs bg-white/[0.02] border-white/[0.06] font-mono" data-testid="select-provider">
                        <SelectValue placeholder="Select provider" />
                      </SelectTrigger>
                      <SelectContent>
                        {providers?.map((p) => (
                          <SelectItem key={p.id} value={p.id} data-testid={`select-item-provider-${p.id}`}>
                            <div className="flex items-center gap-2">
                              <ProviderIcon provider={p.id} className="w-3.5 h-3.5" />
                              <span className="text-xs">{p.name}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedProviderInfo && (
                    <div className="frost-card-static p-4">
                      <p className="text-xs font-medium text-white/50">{selectedProviderInfo.name}</p>
                      <p className="text-[11px] text-white/20 mt-0.5">{providerDetail?.description}</p>
                      <p className="text-[11px] text-white/15 font-mono mt-1">Models: {selectedProviderInfo.models.join(", ")}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label className="text-[11px] text-white/30 uppercase tracking-[0.15em] font-mono">API Key</Label>
                    <div className="relative">
                      <Input
                        type={showKey ? "text" : "password"}
                        value={apiKeyValue}
                        onChange={(e) => setApiKeyValue(e.target.value)}
                        placeholder="sk-..."
                        className="pr-10 h-8 text-xs bg-white/[0.02] border-white/[0.06] font-mono"
                        data-testid="input-api-key"
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="absolute right-0 top-0 h-8 w-8"
                        onClick={() => setShowKey(!showKey)}
                        type="button"
                        data-testid="button-toggle-key-visibility"
                      >
                        {showKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] text-white/30 uppercase tracking-[0.15em] font-mono">Label (optional)</Label>
                    <Input
                      value={labelValue}
                      onChange={(e) => setLabelValue(e.target.value)}
                      placeholder="Production Key"
                      className="h-8 text-xs bg-white/[0.02] border-white/[0.06]"
                      data-testid="input-label"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setAddDialogOpen(false)} className="text-xs text-white/30" data-testid="button-cancel-add">Cancel</Button>
                  <Button
                    onClick={handleAddKey}
                    disabled={!selectedProvider || !apiKeyValue || addKeyMutation.isPending}
                    size="sm"
                    className="bg-red-600 hover:bg-red-700 text-white border-0 text-xs font-mono"
                    data-testid="button-save-key"
                  >
                    {addKeyMutation.isPending ? <Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> : <Lock className="w-3 h-3 mr-1.5" />}
                    {addKeyMutation.isPending ? "Encrypting..." : "Encrypt & Save"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <div className="flex items-center gap-2 mb-5 px-4 py-3 frost-card-static">
            <Lock className="w-3 h-3 text-white/15 shrink-0" />
            <span className="text-[11px] text-white/20 font-mono">Keys encrypted with AES-256-GCM. Never exposed in UI.</span>
          </div>

          {keysLoading ? (
            <div className="space-y-3" data-testid="loading-keys">
              {[1, 2].map((i) => (
                <div key={i} className="frost-card-static p-5">
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-8 h-8 rounded-md bg-white/[0.03]" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3 w-28 bg-white/[0.03]" />
                      <Skeleton className="h-2.5 w-20 bg-white/[0.03]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : keys && keys.length > 0 ? (
            <div className="space-y-3" data-testid="list-api-keys">
              {keys.map((key) => {
                const providerName = providers?.find((p) => p.id === key.provider)?.name || key.provider;
                return (
                  <div key={key.id} className="flex items-center gap-3 p-4 frost-card-static group" data-testid={`card-api-key-${key.id}`}>
                    <div className="w-9 h-9 rounded-lg bg-white/[0.02] flex items-center justify-center">
                      <ProviderIcon provider={key.provider} className="w-4 h-4 text-white/30" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium text-white/60">{key.label || providerName}</span>
                        <Badge variant="secondary" className="text-[11px] font-mono">{providerName}</Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-[11px] text-white/15 font-mono">{key.maskedKey}</span>
                        {key.createdAt && (
                          <span className="text-[11px] text-white/10">
                            {new Date(key.createdAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="icon" variant="ghost" className="text-white/15 opacity-0 group-hover:opacity-100 transition-all" data-testid={`button-delete-key-${key.id}`}>
                          {deleteKeyMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete API Key</AlertDialogTitle>
                          <AlertDialogDescription>
                            Agents using this key will need a new one. This cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteKeyMutation.mutate(key.id)}
                            className="bg-red-600 text-white hover:bg-red-700"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="frost-card-static p-10 text-center" data-testid="empty-state-keys">
              <div className="w-12 h-12 rounded-xl border border-white/[0.06] bg-white/[0.015] flex items-center justify-center mx-auto mb-4">
                <Key className="w-4 h-4 text-white/15" />
              </div>
              <h3 className="text-xs font-medium text-white/40 mb-1">No BYOK keys</h3>
              <p className="text-[11px] text-white/15 mb-4 max-w-xs mx-auto">
                Add keys from OpenAI, Anthropic, Gemini, and more.
              </p>
              <Button size="sm" variant="outline" onClick={() => setAddDialogOpen(true)} className="text-[11px] font-mono uppercase tracking-wider border-white/[0.06] text-white/40" data-testid="button-add-first-key">
                <Plus className="w-3 h-3 mr-1.5" />
                Add First Key
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
