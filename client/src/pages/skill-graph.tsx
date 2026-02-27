import { useState, useCallback, useRef, useMemo } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Controls,
  Background,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  Handle,
  Position,
  BackgroundVariant,
  type Connection,
  type Node,
  type Edge,
  type NodeTypes,
  type NodeProps,
  MarkerType,
  Panel,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Brain,
  MessageSquare,
  Globe,
  Database,
  Mail,
  Clock,
  Shield,
  Zap,
  Search,
  FileCode,
  Send,
  Bot,
  Workflow,
  GripVertical,
  Trash2,
  Copy,
  Settings,
  Play,
  Save,
  ChevronRight,
  X,
  Plus,
  AlertTriangle,
} from "lucide-react";
import { SiTelegram, SiDiscord, SiSlack, SiWhatsapp } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface SkillNodeData {
  label: string;
  description: string;
  icon: string;
  category: string;
  config?: Record<string, string>;
  [key: string]: unknown;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Brain, MessageSquare, Globe, Database, Mail, Clock, Shield, Zap,
  Search, FileCode, Send, Bot, Workflow, AlertTriangle,
  SiTelegram, SiDiscord, SiSlack, SiWhatsapp,
};

const categoryColors: Record<string, { border: string; bg: string; accent: string; text: string }> = {
  trigger: { border: "border-red-500/30", bg: "bg-red-500/[0.08]", accent: "bg-red-500", text: "text-red-400" },
  ai: { border: "border-purple-500/30", bg: "bg-purple-500/[0.08]", accent: "bg-purple-500", text: "text-purple-400" },
  action: { border: "border-blue-500/30", bg: "bg-blue-500/[0.08]", accent: "bg-blue-500", text: "text-blue-400" },
  channel: { border: "border-emerald-500/30", bg: "bg-emerald-500/[0.08]", accent: "bg-emerald-500", text: "text-emerald-400" },
  logic: { border: "border-white/20", bg: "bg-white/[0.04]", accent: "bg-white/40", text: "text-white/60" },
  data: { border: "border-amber-500/30", bg: "bg-amber-500/[0.08]", accent: "bg-amber-500", text: "text-amber-400" },
};

const nodeTemplates = [
  { type: "skill", icon: "Zap", label: "Trigger", description: "Start workflow", category: "trigger" },
  { type: "skill", icon: "Clock", label: "Schedule", description: "Cron trigger", category: "trigger" },
  { type: "skill", icon: "Brain", label: "LLM Call", description: "AI inference", category: "ai" },
  { type: "skill", icon: "Search", label: "Web Search", description: "Search the web", category: "ai" },
  { type: "skill", icon: "MessageSquare", label: "Prompt", description: "System prompt", category: "ai" },
  { type: "skill", icon: "Globe", label: "HTTP Request", description: "API call", category: "action" },
  { type: "skill", icon: "Mail", label: "Send Email", description: "Via Resend", category: "action" },
  { type: "skill", icon: "FileCode", label: "Run Code", description: "Execute script", category: "action" },
  { type: "skill", icon: "SiTelegram", label: "Telegram", description: "Send message", category: "channel" },
  { type: "skill", icon: "SiDiscord", label: "Discord", description: "Send message", category: "channel" },
  { type: "skill", icon: "SiSlack", label: "Slack", description: "Send message", category: "channel" },
  { type: "skill", icon: "SiWhatsapp", label: "WhatsApp", description: "Send message", category: "channel" },
  { type: "skill", icon: "Shield", label: "Condition", description: "If/else branch", category: "logic" },
  { type: "skill", icon: "Workflow", label: "Loop", description: "Iterate items", category: "logic" },
  { type: "skill", icon: "Database", label: "Memory", description: "Read/write data", category: "data" },
  { type: "skill", icon: "AlertTriangle", label: "Validator", description: "Check output", category: "data" },
];

const categoryLabels: Record<string, string> = {
  trigger: "Triggers",
  ai: "AI & Prompts",
  action: "Actions",
  channel: "Channels",
  logic: "Logic",
  data: "Data",
};

function SkillNode({ data, selected }: NodeProps<Node<SkillNodeData>>) {
  const colors = categoryColors[data.category] || categoryColors.logic;
  const IconComp = iconMap[data.icon] || Zap;

  return (
    <div
      className={`group relative rounded-xl border backdrop-blur-xl transition-all duration-200 min-w-[180px] ${
        colors.border
      } ${selected ? "ring-1 ring-red-500/40 shadow-lg shadow-red-500/10" : "hover:shadow-lg hover:shadow-black/30"}`}
      style={{ background: "rgba(12,12,12,0.55)", backdropFilter: "blur(20px) saturate(1.2)" }}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-4 !h-4 !bg-white/20 !border-2 !border-white/10 hover:!bg-red-500 hover:!border-red-400 transition-colors !-top-2"
      />
      <div className="p-3.5">
        <div className="flex items-center gap-2.5 mb-1.5">
          <div className={`w-7 h-7 rounded-lg ${colors.bg} flex items-center justify-center shrink-0`}>
            <IconComp className={`w-3.5 h-3.5 ${colors.text}`} />
          </div>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-white/90 truncate">{data.label}</div>
            <div className="text-[10px] text-white/30 font-mono truncate">{data.description}</div>
          </div>
        </div>
      </div>
      <div className={`h-[2px] rounded-b-xl ${colors.accent} opacity-40`} />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-4 !h-4 !bg-white/20 !border-2 !border-white/10 hover:!bg-red-500 hover:!border-red-400 transition-colors !-bottom-2"
      />
    </div>
  );
}

const nodeTypes: NodeTypes = { skill: SkillNode };

const defaultEdgeOptions = {
  type: "smoothstep",
  animated: true,
  style: { stroke: "rgba(220,38,38,0.3)", strokeWidth: 2 },
  markerEnd: { type: MarkerType.ArrowClosed, color: "rgba(220,38,38,0.4)", width: 16, height: 16 },
};

const initialNodes: Node<SkillNodeData>[] = [
  {
    id: "trigger-1",
    type: "skill",
    position: { x: 300, y: 50 },
    data: { label: "Trigger", description: "Start workflow", icon: "Zap", category: "trigger" },
  },
  {
    id: "llm-1",
    type: "skill",
    position: { x: 300, y: 200 },
    data: { label: "LLM Call", description: "AI inference", icon: "Brain", category: "ai" },
  },
  {
    id: "condition-1",
    type: "skill",
    position: { x: 300, y: 350 },
    data: { label: "Condition", description: "If/else branch", icon: "Shield", category: "logic" },
  },
  {
    id: "telegram-1",
    type: "skill",
    position: { x: 120, y: 500 },
    data: { label: "Telegram", description: "Send message", icon: "SiTelegram", category: "channel" },
  },
  {
    id: "email-1",
    type: "skill",
    position: { x: 480, y: 500 },
    data: { label: "Send Email", description: "Via Resend", icon: "Mail", category: "action" },
  },
];

const initialEdges: Edge[] = [
  { id: "e1", source: "trigger-1", target: "llm-1" },
  { id: "e2", source: "llm-1", target: "condition-1" },
  { id: "e3", source: "condition-1", target: "telegram-1" },
  { id: "e4", source: "condition-1", target: "email-1" },
];

export default function SkillGraphPage() {
  return (
    <ReactFlowProvider>
      <SkillGraphInner />
    </ReactFlowProvider>
  );
}

function SkillGraphInner() {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<SkillNodeData>>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { screenToFlowPosition } = useReactFlow();

  const selectedNode = useMemo(() => nodes.find((n) => n.id === selectedNodeId) || null, [nodes, selectedNodeId]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node<SkillNodeData>) => {
    setSelectedNodeId(node.id);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  const onDragStart = (event: React.DragEvent, template: typeof nodeTemplates[0]) => {
    event.dataTransfer.setData("application/reactflow", JSON.stringify(template));
    event.dataTransfer.effectAllowed = "move";
  };

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const data = event.dataTransfer.getData("application/reactflow");
      if (!data) return;

      const template = JSON.parse(data) as typeof nodeTemplates[0];
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode: Node<SkillNodeData> = {
        id: `${template.label.toLowerCase().replace(/\s/g, "-")}-${Date.now()}`,
        type: "skill",
        position,
        data: {
          label: template.label,
          description: template.description,
          icon: template.icon,
          category: template.category,
        },
      };

      setNodes((nds) => [...nds, newNode]);
    },
    [setNodes, screenToFlowPosition],
  );

  const deleteSelected = useCallback(() => {
    setNodes((nds) => nds.filter((n) => !n.selected));
    setEdges((eds) => {
      const selectedIds = nodes.filter((n) => n.selected).map((n) => n.id);
      return eds.filter((e) => !selectedIds.includes(e.source) && !selectedIds.includes(e.target));
    });
    setSelectedNodeId(null);
  }, [nodes, setNodes, setEdges]);

  const duplicateSelected = useCallback(() => {
    if (!selectedNode) return;
    const newNode: Node<SkillNodeData> = {
      id: `${selectedNode.data.label.toLowerCase().replace(/\s/g, "-")}-${Date.now()}`,
      type: "skill",
      position: { x: selectedNode.position.x + 40, y: selectedNode.position.y + 60 },
      data: { ...selectedNode.data },
    };
    setNodes((nds) => [...nds, newNode]);
  }, [selectedNode, setNodes]);

  const filteredTemplates = useMemo(() => {
    if (!searchQuery) return nodeTemplates;
    const q = searchQuery.toLowerCase();
    return nodeTemplates.filter(
      (t) => t.label.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.description.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const groupedTemplates = useMemo(() => {
    const groups: Record<string, typeof nodeTemplates> = {};
    filteredTemplates.forEach((t) => {
      if (!groups[t.category]) groups[t.category] = [];
      groups[t.category].push(t);
    });
    return groups;
  }, [filteredTemplates]);

  const handleSave = () => {
    toast({ title: "Workflow saved", description: `${nodes.length} nodes, ${edges.length} connections` });
  };

  return (
    <div className="flex h-full w-full overflow-hidden relative" data-testid="page-skill-graph">
      {sidebarOpen && (
        <div className="absolute inset-0 z-30 sm:relative sm:inset-auto w-full sm:w-64 shrink-0 border-r border-white/[0.06] bg-black/90 sm:bg-black/40 backdrop-blur-md flex flex-col">
          <div className="px-4 pt-4 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-white/70 tracking-wide">Nodes</h2>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1 rounded-md hover:bg-white/[0.06] text-white/30 hover:text-white/60 transition-colors"
                data-testid="button-close-node-panel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-white/20" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search nodes..."
                className="w-full h-8 pl-7 pr-8 rounded-lg bg-white/[0.04] border border-white/[0.06] text-xs text-white/70 placeholder:text-white/20 focus:outline-none focus:border-red-500/30 font-mono"
                data-testid="input-search-nodes"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-white/[0.08] text-white/25 hover:text-white/50 transition-colors"
                  data-testid="button-clear-search"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 scrollbar-thin">
            {Object.entries(groupedTemplates).map(([category, templates]) => {
              const colors = categoryColors[category] || categoryColors.logic;
              return (
                <div key={category}>
                  <div className="flex items-center gap-2 mb-2 px-1">
                    <div className={`w-1.5 h-1.5 rounded-full ${colors.accent}`} />
                    <span className="text-[10px] font-semibold text-white/30 uppercase tracking-wider">
                      {categoryLabels[category] || category}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {templates.map((template) => {
                      const IconComp = iconMap[template.icon] || Zap;
                      return (
                        <div
                          key={template.label}
                          draggable
                          onDragStart={(e) => onDragStart(e, template)}
                          className={`flex items-center gap-2.5 px-2.5 py-3 sm:py-2 rounded-lg border ${colors.border} bg-white/[0.02] hover:bg-white/[0.05] cursor-grab active:cursor-grabbing transition-all group min-h-[44px]`}
                          data-testid={`node-template-${template.label.toLowerCase().replace(/\s/g, "-")}`}
                        >
                          <GripVertical className="w-3 h-3 text-white/10 group-hover:text-white/25 shrink-0" />
                          <div className={`w-8 h-8 sm:w-6 sm:h-6 rounded-md ${colors.bg} flex items-center justify-center shrink-0`}>
                            <IconComp className={`w-3.5 h-3.5 sm:w-3 sm:h-3 ${colors.text}`} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-white/70 truncate">{template.label}</div>
                            <div className="text-[9px] text-white/25 font-mono truncate">{template.description}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex-1 relative" ref={reactFlowWrapper}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          onDragOver={onDragOver}
          onDrop={onDrop}
          nodeTypes={nodeTypes}
          defaultEdgeOptions={defaultEdgeOptions}
          fitView
          fitViewOptions={{ padding: 0.3 }}
          snapToGrid
          snapGrid={[20, 20]}
          deleteKeyCode="Delete"
          proOptions={{ hideAttribution: true }}
          style={{ background: "transparent" }}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="rgba(255,255,255,0.03)" />
          <Controls
            showInteractive={false}
            className="!bg-black/60 !border !border-white/[0.08] !rounded-xl !shadow-xl !backdrop-blur-md [&>button]:!bg-transparent [&>button]:!border-white/[0.06] [&>button]:!text-white/40 [&>button:hover]:!bg-white/[0.06] [&>button:hover]:!text-white/70 [&>button]:!w-7 [&>button]:!h-7 [&>button>svg]:!fill-current"
          />

          <Panel position="top-left" className="flex items-center gap-2 !mt-3 !ml-3">
            {!sidebarOpen && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSidebarOpen(true)}
                className="h-8 px-3 text-[11px] bg-black/60 backdrop-blur-md border-white/[0.08] text-white/50 hover:bg-white/[0.06] hover:text-white/70"
                data-testid="button-open-node-panel"
              >
                <Plus className="w-3 h-3 mr-1.5" />
                Nodes
              </Button>
            )}
          </Panel>

          <Panel position="top-right" className="flex items-center gap-2 !mt-3 !mr-3">
            {selectedNode && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={duplicateSelected}
                  className="h-8 px-3 text-[11px] bg-black/60 backdrop-blur-md border-white/[0.08] text-white/50 hover:bg-white/[0.06] hover:text-white/70"
                  data-testid="button-duplicate-node"
                >
                  <Copy className="w-3 h-3 mr-1.5" />
                  Duplicate
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={deleteSelected}
                  className="h-8 px-3 text-[11px] bg-black/60 backdrop-blur-md border-red-500/20 text-red-400/70 hover:bg-red-500/10 hover:text-red-400"
                  data-testid="button-delete-node"
                >
                  <Trash2 className="w-3 h-3 mr-1.5" />
                  Delete
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={handleSave}
              className="h-8 px-3 text-[11px] bg-black/60 backdrop-blur-md border-white/[0.08] text-white/50 hover:bg-white/[0.06] hover:text-white/70"
              data-testid="button-save-workflow"
            >
              <Save className="w-3 h-3 mr-1.5" />
              Save
            </Button>
            <Button
              size="sm"
              className="h-8 px-3 text-[11px] bg-red-600 hover:bg-red-700 text-white border-0"
              data-testid="button-run-workflow"
            >
              <Play className="w-3 h-3 mr-1.5" />
              Run
            </Button>
          </Panel>

          <Panel position="bottom-left" className="!mb-3 !ml-3">
            <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-black/60 backdrop-blur-md border border-white/[0.08]">
              <span className="text-[10px] text-white/25 font-mono">{nodes.length} nodes</span>
              <span className="text-white/10">·</span>
              <span className="text-[10px] text-white/25 font-mono">{edges.length} edges</span>
              <span className="text-white/10">·</span>
              <span className="text-[10px] text-white/25 font-mono">snap: 20px</span>
            </div>
          </Panel>
        </ReactFlow>
      </div>

      {selectedNode && (
        <div className="absolute inset-x-0 bottom-0 z-30 h-[50vh] sm:relative sm:inset-auto sm:h-auto sm:w-72 shrink-0 border-t sm:border-t-0 sm:border-l border-white/[0.06] bg-black/90 sm:bg-black/40 backdrop-blur-md flex flex-col rounded-t-xl sm:rounded-none">
          <div className="px-4 pt-4 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="w-3.5 h-3.5 text-white/30" />
                <h2 className="text-xs font-semibold text-white/70 tracking-wide">Properties</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                className="p-1 rounded-md hover:bg-white/[0.06] text-white/30 hover:text-white/60 transition-colors"
                data-testid="button-close-properties"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            <div>
              <label className="text-[10px] text-white/30 font-mono uppercase tracking-wider mb-1.5 block">Name</label>
              <input
                type="text"
                value={selectedNode.data.label}
                onChange={(e) => {
                  const val = e.target.value;
                  setNodes((nds) =>
                    nds.map((n) =>
                      n.id === selectedNode.id ? { ...n, data: { ...n.data, label: val } } : n,
                    ),
                  );
                }}
                className="w-full h-8 px-3 rounded-lg bg-white/[0.04] border border-white/[0.06] text-xs text-white/70 focus:outline-none focus:border-red-500/30 font-mono"
                data-testid="input-node-name"
              />
            </div>
            <div>
              <label className="text-[10px] text-white/30 font-mono uppercase tracking-wider mb-1.5 block">Description</label>
              <input
                type="text"
                value={selectedNode.data.description}
                onChange={(e) => {
                  const val = e.target.value;
                  setNodes((nds) =>
                    nds.map((n) =>
                      n.id === selectedNode.id ? { ...n, data: { ...n.data, description: val } } : n,
                    ),
                  );
                }}
                className="w-full h-8 px-3 rounded-lg bg-white/[0.04] border border-white/[0.06] text-xs text-white/70 focus:outline-none focus:border-red-500/30 font-mono"
                data-testid="input-node-description"
              />
            </div>
            <div>
              <label className="text-[10px] text-white/30 font-mono uppercase tracking-wider mb-1.5 block">Category</label>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${categoryColors[selectedNode.data.category]?.accent || "bg-white/20"}`} />
                <span className="text-xs text-white/50 font-mono capitalize">{selectedNode.data.category}</span>
              </div>
            </div>
            <div>
              <label className="text-[10px] text-white/30 font-mono uppercase tracking-wider mb-1.5 block">Node ID</label>
              <span className="text-[10px] text-white/25 font-mono break-all">{selectedNode.id}</span>
            </div>
            <div>
              <label className="text-[10px] text-white/30 font-mono uppercase tracking-wider mb-1.5 block">Position</label>
              <div className="flex gap-2">
                <div className="flex-1 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                  <span className="text-[9px] text-white/20 font-mono">X</span>
                  <span className="text-[11px] text-white/40 font-mono ml-1">{Math.round(selectedNode.position.x)}</span>
                </div>
                <div className="flex-1 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                  <span className="text-[9px] text-white/20 font-mono">Y</span>
                  <span className="text-[11px] text-white/40 font-mono ml-1">{Math.round(selectedNode.position.y)}</span>
                </div>
              </div>
            </div>
            <div className="pt-2 border-t border-white/[0.06]">
              <label className="text-[10px] text-white/30 font-mono uppercase tracking-wider mb-2 block">Connections</label>
              {edges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id).length === 0 ? (
                <span className="text-[10px] text-white/15 font-mono">No connections</span>
              ) : (
                <div className="space-y-1">
                  {edges
                    .filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
                    .map((e) => {
                      const isSource = e.source === selectedNode.id;
                      const otherId = isSource ? e.target : e.source;
                      const otherNode = nodes.find((n) => n.id === otherId);
                      return (
                        <div key={e.id} className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-white/[0.02] border border-white/[0.04]">
                          <ChevronRight className={`w-3 h-3 text-white/20 ${!isSource ? "rotate-180" : ""}`} />
                          <span className="text-[10px] text-white/40 font-mono truncate">
                            {isSource ? "→" : "←"} {otherNode?.data.label || otherId}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
