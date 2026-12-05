// src/components/ChatInterface.tsx
import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from "react";
import {
  Send,
  Workflow,
  Lock,
  LockOpen,
  X,
  WifiOff,
  Loader2,
  Download,
  ChevronRight,
  ChevronLeft,
  ArrowDown,
  Plus,
} from "lucide-react";
import { ChatFileUpload } from "@/components/ChatFileUpload";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AgentSelector } from "./AgentSelector";
import MessageList from "./MessageList";
import { AutonomousWorkflowInterface } from "./AutonomousWorkflowInterface";
import { WelcomeScreen } from "./WelcomeScreen";
import { ExportChatDialog } from "./ExportChatDialog";
import type {
  ChatMessage,
  ExecutionMode,
  Agent,
  AgentResponse,
} from "@/types/agent";
import { useToast } from "@/hooks/use-toast";
import { useConversation } from "@/hooks/use-conversation";
import useOrchestration from "@/hooks/use-orchestration";
import { useAuth } from "@/contexts/AuthContext";
import { createLogger } from "@/services/logging";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import guestSessionService from "@/services/guestSessionService";
import socketService from "@/services/socketService";
import { LoginPromptModal } from "@/components/LoginPromptModal";

const logger = createLogger("ChatInterface");

function generateConversationTitle(message: string, agents: Agent[]): string {
  const text = message.trim();
  if (!text) return `Chat with ${agents.map((a) => a.name).join(", ")}`;
  let clean = text
    .replace(
      /^(hey|hi|hello|can you|could you|please|I want to|I need to|I'd like to|help me|tell me|show me|explain|write|create|make|generate)\s+/i,
      "",
    )
    .replace(/[.!?,;]+$/, "")
    .trim();
  if (!clean) clean = text;
  const title = clean
    .split(/\s+/)
    .map((w, i) => {
      if (
        i > 0 &&
        [
          "a",
          "an",
          "the",
          "in",
          "on",
          "at",
          "to",
          "for",
          "of",
          "and",
          "or",
          "but",
          "is",
          "with",
        ].includes(w.toLowerCase())
      )
        return w.toLowerCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
  if (title.length <= 50) return title;
  const truncated = title.substring(0, 50);
  const lastSpace = truncated.lastIndexOf(" ");
  return (
    (lastSpace > 20 ? truncated.substring(0, lastSpace) : truncated) + "..."
  );
}

// ──────────────────────────────── Top Loading Bar ─────────────────────────────
const TopBar = ({ active }: { active: boolean }) => (
  <div
    className={`top-progress-bar ${active ? "top-progress-bar-active" : ""}`}
    aria-hidden
  />
);

// ──────────────────────────────── Agent Loading Indicator (in-chat) ─────────
const AgentLoadingCard = ({
  step,
  total,
  agentName,
  agentNames,
  isCompactMode = false,
}: {
  step?: number;
  total?: number;
  agentName?: string;
  agentNames: string[];
  isCompactMode?: boolean;
}) => {
  const label = agentName || agentNames[0] || "Agent";
  const pct = step && total ? Math.round((step / total) * 100) : null;

  return (
    <div
      className={`mb-6 px-2 animate-in fade-in duration-700 ${isCompactMode ? "flex items-start gap-3" : ""}`}
    >
      {isCompactMode && (
        <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 text-primary mt-1 shadow-lg shadow-primary/5 animate-pulse">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        </div>
      )}

      <div
        className={cn(
          "relative overflow-hidden transition-all duration-500 ease-in-out",
          isCompactMode
            ? "flex-1 rounded-2xl border border-primary/20 bg-primary/[0.02] backdrop-blur-sm px-5 py-4 shadow-sm"
            : "w-full rounded-xl border border-border/50 bg-muted/10 p-4",
        )}
        style={{
          animation: "pulse-subtle 3s ease-in-out infinite",
        }}
      >
        <style>{`
          @keyframes pulse-subtle {
            0%, 100% { border-color: hsl(var(--primary) / 0.2); opacity: 0.9; }
            50% { border-color: hsl(var(--primary) / 0.4); opacity: 1; }
          }
        `}</style>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {!isCompactMode && (
              <Loader2 className="w-4 h-4 animate-spin text-primary/70" />
            )}
            <div className="flex flex-col">
              <span className="text-[13px] font-medium text-foreground/90 flex items-center gap-2">
                {label} is working...
              </span>
              {step && total ? (
                <span className="text-[11px] text-muted-foreground/60 font-medium">
                  Phase {step} of {total} completed
                </span>
              ) : (
                <span className="text-[11px] text-muted-foreground/60 font-medium">
                  Thinking and synthesizing data...
                </span>
              )}
            </div>
          </div>

          {pct !== null && (
            <span className="text-[11px] font-black tracking-wider text-primary/80">
              {pct}%
            </span>
          )}
        </div>

        {/* High fidelity Progress Track */}
        <div className="mt-3 w-full h-1 bg-muted/50 rounded-full overflow-hidden relative">
          <div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer"
            style={{
              backgroundSize: "200% 100%",
              animation: "shimmer-slide 1.5s infinite linear",
            }}
          />
          <div
            className="h-full bg-primary transition-all duration-500 ease-out rounded-full shadow-glow"
            style={{
              width: `${pct !== null ? pct : 30}%`,
              animation:
                pct === null
                  ? "indeterminate-slide 2s infinite ease-in-out"
                  : "none",
            }}
          />
        </div>
        <style>{`
          @keyframes indeterminate-slide {
            0% { transform: translateX(-100%) scaleX(0.2); }
            50% { transform: translateX(0%) scaleX(0.5); }
            100% { transform: translateX(100%) scaleX(0.2); }
          }
        `}</style>
      </div>
    </div>
  );
};

const MemoizedMessageList = React.memo(MessageList);
const MemoizedWelcomeScreen = React.memo(WelcomeScreen);

const SUPPORTS_FIELD_SIZING =
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("field-sizing", "content");

const COMPACT_TEXTAREA_MIN_HEIGHT = 44;
const COMPACT_TEXTAREA_MAX_HEIGHT = 200;

interface CompactInputAttachedFile {
  id: string;
  name: string;
  type: string;
  size: number;
  size_readable: string;
  storage_path: string;
  url: string | null;
}

interface CompactChatInputHandle {
  setValue: (value: string) => void;
  clear: () => void;
  focus: (options?: FocusOptions) => void;
  getValue: () => string;
}

interface CompactChatInputProps {
  attachedFiles: CompactInputAttachedFile[];
  onFilesUploaded: (files: CompactInputAttachedFile[]) => void;
  onRemoveFile: (id: string) => void;
  isInputDisabled: boolean;
  sendDisabled: boolean;
  isCancelling: boolean;
  isExecuting: boolean;
  preparingMessage: boolean;
  onSubmit: (messageText: string) => void;
  onCancel: () => void;
  statusLineNode: React.ReactNode;
}

const CompactChatInput = React.memo(
  forwardRef<CompactChatInputHandle, CompactChatInputProps>(
    (
      {
        attachedFiles,
        onFilesUploaded,
        onRemoveFile,
        isInputDisabled,
        sendDisabled,
        isCancelling,
        isExecuting,
        preparingMessage,
        onSubmit,
        onCancel,
        statusLineNode,
      },
      ref,
    ) => {
      const [input, setInput] = useState("");
      const textareaRef = useRef<HTMLTextAreaElement>(null);
      const inputRef = useRef("");
      inputRef.current = input;

      const resizeTextareaFallback = useCallback(() => {
        if (SUPPORTS_FIELD_SIZING) return;
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = "auto";
        const nextHeight = Math.min(
          Math.max(el.scrollHeight, COMPACT_TEXTAREA_MIN_HEIGHT),
          COMPACT_TEXTAREA_MAX_HEIGHT,
        );
        el.style.height = `${nextHeight}px`;
        el.style.overflowY =
          el.scrollHeight > COMPACT_TEXTAREA_MAX_HEIGHT ? "auto" : "hidden";
      }, []);

      useLayoutEffect(() => {
        resizeTextareaFallback();
      }, [input, resizeTextareaFallback]);

      useEffect(() => {
        if (SUPPORTS_FIELD_SIZING) return;
        const el = textareaRef.current;
        if (!el || typeof ResizeObserver === "undefined") return;
        let lastWidth = el.clientWidth;
        const observer = new ResizeObserver((entries) => {
          const width = entries[0]?.contentRect.width ?? el.clientWidth;
          if (Math.abs(width - lastWidth) > 1) {
            lastWidth = width;
            resizeTextareaFallback();
          }
        });
        observer.observe(el);
        return () => observer.disconnect();
      }, [resizeTextareaFallback]);

      useImperativeHandle(
        ref,
        () => ({
          setValue: (value: string) => {
            inputRef.current = value;
            setInput(value);
          },
          clear: () => {
            inputRef.current = "";
            setInput("");
          },
          focus: (options?: FocusOptions) => {
            textareaRef.current?.focus(options);
          },
          getValue: () => inputRef.current,
        }),
        [],
      );

      const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
          if (e.nativeEvent.isComposing || e.keyCode === 229) {
            return;
          }
          e.preventDefault();
          onSubmit(inputRef.current);
        }
      };

      return (
        <div className="input-area-root">
          <div className="input-row">
            <ChatFileUpload
              onFilesUploaded={onFilesUploaded}
              attachedFiles={attachedFiles}
              onRemoveFile={onRemoveFile}
              disabled={isInputDisabled}
            />
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isExecuting ? "Agents are working…" : "Message your agents…"
              }
              className="flex-1 min-w-0 w-full resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 min-h-[44px] max-h-[200px] h-auto overflow-y-auto text-sm leading-5 placeholder:text-muted-foreground/40 py-3"
              style={
                SUPPORTS_FIELD_SIZING
                  ? ({ fieldSizing: "content" } as React.CSSProperties)
                  : undefined
              }
              disabled={isInputDisabled}
              rows={1}
              aria-label="Message input"
            />
            <div className="flex-shrink-0">
              {isCancelling ? (
                <button
                  className="send-btn send-btn-cancel"
                  disabled
                  aria-label="Cancelling"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                </button>
              ) : isExecuting ? (
                <button
                  onClick={onCancel}
                  className="send-btn send-btn-cancel"
                  aria-label="Stop"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <button
                  onClick={() => onSubmit(inputRef.current)}
                  disabled={
                    (!input.trim() && attachedFiles.length === 0) ||
                    sendDisabled
                  }
                  className="send-btn"
                  aria-label="Send"
                >
                  {preparingMessage ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </div>
          {statusLineNode}
        </div>
      );
    },
  ),
);
CompactChatInput.displayName = "CompactChatInput";

const CyclingAgentPill = React.memo(
  ({
    availableAgents,
    onSelect,
  }: {
    availableAgents: Agent[];
    onSelect: (agent: Agent) => void;
  }) => {
    const [cyclingAgentIndex, setCyclingAgentIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);

    useEffect(() => {
      if (isPaused || availableAgents.length <= 1) return;
      const cycleTimer = setInterval(() => {
        setCyclingAgentIndex((prev) => prev + 1);
      }, 4000);
      return () => clearInterval(cycleTimer);
    }, [isPaused, availableAgents.length]);

    if (availableAgents.length === 0) return null;

    const cyclingAgent =
      availableAgents[cyclingAgentIndex % availableAgents.length];

    return (
      <Tooltip key={`cycle-${cyclingAgent.id}`}>
        <TooltipTrigger asChild>
          <button
            onClick={() => onSelect(cyclingAgent)}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocus={() => setIsPaused(true)}
            onBlur={() => setIsPaused(false)}
            className="flex-shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-full border border-transparent bg-transparent opacity-60 hover:opacity-100 hover:bg-muted/30 text-muted-foreground transition-colors duration-200 text-[11px] font-medium"
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor: cyclingAgent.color || "#d1d5db",
              }}
            />
            <span className="text-muted-foreground/80 hover:text-foreground font-medium">
              {cyclingAgent.name}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-xs font-medium max-w-xs">
          {cyclingAgent.description
            ? `${cyclingAgent.name} — ${cyclingAgent.description}`
            : cyclingAgent.name}
        </TooltipContent>
      </Tooltip>
    );
  },
);
CyclingAgentPill.displayName = "CyclingAgentPill";

interface CompactHeaderProps {
  onNewSession?: () => void;
  renderHistoryButton?: React.ReactNode;
  onOpenWorkflow: () => void;
  agents: Agent[];
  selectedAgents: Agent[];
  onAgentsChange: React.Dispatch<React.SetStateAction<Agent[]>>;
  executionMode: ExecutionMode;
  onExecutionModeChange: (mode: ExecutionMode) => void;
  saveToConversation: boolean;
  onTogglePrivateChat: () => void;
  connectionStatus: "connected" | "disconnected" | "connecting";
  isExecuting: boolean;
}

const CompactHeader = React.memo(
  ({
    onNewSession,
    renderHistoryButton,
    onOpenWorkflow,
    agents,
    selectedAgents,
    onAgentsChange,
    executionMode,
    onExecutionModeChange,
    saveToConversation,
    onTogglePrivateChat,
    connectionStatus,
    isExecuting,
  }: CompactHeaderProps) => {
    const [agentsToolbarExpanded, setAgentsToolbarExpanded] = useState(false);

    const availableAgents = useMemo(() => {
      const selectedIds = new Set(selectedAgents.map((sa) => sa.id));
      return agents.filter((a) => !selectedIds.has(a.id));
    }, [agents, selectedAgents]);

    const handleAddAgent = useCallback(
      (agent: Agent) => {
        onAgentsChange((prev) =>
          prev.some((a) => a.id === agent.id) ? prev : [...prev, agent],
        );
      },
      [onAgentsChange],
    );

    const handleRemoveAgent = useCallback(
      (agentId: string) => {
        onAgentsChange((prev) => prev.filter((a) => a.id !== agentId));
      },
      [onAgentsChange],
    );

    return (
      <div className="flex items-center justify-between px-5 py-3 border-b border-border/30 bg-muted/5 shrink-0 relative">
        {/* Dynamic Real Agents Mapping */}
        <div className="flex items-center gap-2.5 overflow-x-auto hide-scrollbar scroll-smooth flex-1 min-w-0 pr-4">
          {/* New Chat Action Button */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 rounded-full bg-white/[0.05] border border-white/[0.1] text-foreground hover:bg-white/[0.1] hover:text-primary transition-colors shrink-0"
                aria-label="Start new chat"
                onClick={onNewSession}
              >
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs font-medium">
              New Chat
            </TooltipContent>
          </Tooltip>

          {/* Render Injected History Sidebar Button */}
          {renderHistoryButton}

          {/* Workflow Action Button */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 rounded-full bg-white/[0.05] border border-white/[0.1] text-foreground hover:bg-white/[0.1] hover:text-primary transition-colors shrink-0"
                aria-label="Open autonomous workflow"
                onClick={onOpenWorkflow}
              >
                <Workflow className="w-3.5 h-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs font-medium">
              Workflows
            </TooltipContent>
          </Tooltip>

          {/* Micro Selector for adding & exploring deeper choice queue */}
          <AgentSelector
            agents={agents}
            selectedAgents={selectedAgents}
            onAgentsChange={onAgentsChange}
            compactMode={true}
          />

          <div className="h-4 w-px bg-border/40 mx-0.5 shrink-0" />

          {/* 1. Always show Selected Agents first (in selection order) */}
          {selectedAgents.map((agent, selectionIndex) => (
            <Tooltip key={agent.id}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => handleRemoveAgent(agent.id)}
                  className="flex-shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-full border transition-colors text-[11px] font-bold bg-primary/10 border-primary/30 text-foreground shadow-sm"
                >
                  <span className="w-3.5 h-3.5 flex items-center justify-center bg-primary text-primary-foreground text-[9px] font-black rounded-full">
                    {selectionIndex + 1}
                  </span>
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: agent.color || "#d1d5db" }}
                  />
                  {agent.name}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-medium">
                Remove {agent.name}
              </TooltipContent>
            </Tooltip>
          ))}

          {/* Integrated Chevron & Dynamic Expansion Flow */}
          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setAgentsToolbarExpanded((prev) => !prev)}
                  className={cn(
                    "h-6 w-6 flex items-center justify-center rounded-full transition-colors duration-200",
                    "hover:bg-primary/20 border border-border/50 text-muted-foreground hover:text-primary shadow-sm",
                    agentsToolbarExpanded
                      ? "bg-primary/10 text-primary border-primary/30"
                      : "bg-muted/20",
                  )}
                  aria-label={
                    agentsToolbarExpanded
                      ? "Collapse available agents"
                      : "Expand available agents"
                  }
                >
                  {agentsToolbarExpanded ? (
                    <ChevronLeft className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-medium">
                {agentsToolbarExpanded ? "Collapse agents" : "Expand agents"}
              </TooltipContent>
            </Tooltip>

            {availableAgents.length > 0 &&
              (agentsToolbarExpanded ? (
                <div className="flex items-center gap-2">
                  {availableAgents.map((agent) => (
                    <Tooltip key={agent.id}>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => handleAddAgent(agent)}
                          className="flex-shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-full border border-transparent bg-transparent opacity-60 hover:opacity-100 hover:bg-muted/30 text-muted-foreground transition-colors text-[11px] font-medium"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{
                              backgroundColor: agent.color || "#d1d5db",
                            }}
                          />
                          {agent.name}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        className="text-xs font-medium max-w-xs"
                      >
                        {agent.description
                          ? `${agent.name} — ${agent.description}`
                          : agent.name}
                      </TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              ) : (
                <CyclingAgentPill
                  availableAgents={availableAgents}
                  onSelect={handleAddAgent}
                />
              ))}
          </div>
        </div>

        {/* Functional Tooling */}
        <div className="flex items-center gap-3 ml-auto flex-shrink-0">
          <div className="flex items-center gap-2 border-r border-border/40 pr-3 mr-1.5">
            {/* Mini Execution Mode Toggle */}
            <div className="hidden sm:flex bg-muted/50 p-0.5 rounded-md border border-border/30">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => onExecutionModeChange("sequential")}
                    className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded transition-colors ${executionMode === "sequential" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/60 hover:text-foreground"}`}
                  >
                    Seq
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs font-medium">
                  Sequential Mode
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => onExecutionModeChange("parallel")}
                    className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded transition-colors ${executionMode === "parallel" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/60 hover:text-foreground"}`}
                  >
                    Par
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs font-medium">
                  Parallel Mode
                </TooltipContent>
              </Tooltip>
            </div>

            {/* Private Mode */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onTogglePrivateChat}
                  className={`h-6 w-6 flex items-center justify-center rounded border transition-colors ${!saveToConversation ? "bg-amber-500/10 border-amber-500/30 text-amber-500" : "bg-transparent border-border/30 text-muted-foreground hover:text-foreground"}`}
                >
                  {saveToConversation ? (
                    <LockOpen className="w-3 h-3" />
                  ) : (
                    <Lock className="w-3 h-3" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-medium">
                {saveToConversation
                  ? "Save to History (Click for Private)"
                  : "Private Mode (Not Saved)"}
              </TooltipContent>
            </Tooltip>
          </div>

          {/* Dynamic Socket Streaming Status */}
          <div
            className={`flex items-center gap-1.5 text-[10px] tracking-wider uppercase font-bold select-none transition-colors ${
              connectionStatus === "connected"
                ? "text-primary/80"
                : connectionStatus === "connecting"
                  ? "text-amber-500/80"
                  : "text-destructive/80"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                connectionStatus === "connected"
                  ? "bg-primary"
                  : connectionStatus === "connecting"
                    ? "bg-amber-500"
                    : "bg-destructive"
              } ${isExecuting || connectionStatus === "connecting" ? "animate-pulse" : ""}`}
            />
            {connectionStatus === "connected"
              ? isExecuting
                ? "STREAMING"
                : "READY"
              : connectionStatus.toUpperCase()}
          </div>
        </div>
      </div>
    );
  },
);
CompactHeader.displayName = "CompactHeader";

export const ChatInterface: React.FC<{
  agents: Agent[];
  initialAgentId?: string | null;
  activeConversationId?: string;
  onConversationChange?: (conversationId: string | null) => void;
  onConversationCreated?: (conversationId: string) => void;
  isCompactMode?: boolean;
  onChatStartedChange?: (started: boolean) => void;
  onNewSession?: () => void;
  renderHistoryButton?: React.ReactNode;
}> = ({
  agents,
  initialAgentId,
  activeConversationId,
  onConversationChange,
  onConversationCreated,
  isCompactMode = false,
  onChatStartedChange,
  onNewSession,
  renderHistoryButton,
}) => {
  const [input, setInput] = useState("");
  const [selectedAgents, setSelectedAgents] = useState<Agent[]>([]);
  const [executionMode, setExecutionMode] =
    useState<ExecutionMode>("sequential");
  const [workflowDialogOpen, setWorkflowDialogOpen] = useState(false);
  const [saveToConversation, setSaveToConversation] = useState(true);
  const [isLoadingLocal, setIsLoadingLocal] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    "connected" | "disconnected" | "connecting"
  >("connecting");
  const [preparingMessage, setPreparingMessage] = useState(false);
  const [orchestrationProgress, setOrchestrationProgress] = useState<{
    step: number;
    total: number;
    agent_name?: string;
  } | null>(null);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [toolExecutions, setToolExecutions] = useState<
    Array<{
      callId: string;
      toolName: string;
      status: "running" | "success" | "error";
      executionTimeMs?: number;
    }>
  >([]);
  const [attachedFiles, setAttachedFiles] = useState<
    Array<{
      id: string;
      name: string;
      type: string;
      size: number;
      size_readable: string;
      storage_path: string;
      url: string | null;
    }>
  >([]);
  const [rateLimitedUntil, setRateLimitedUntil] = useState<number | null>(null);

  const cancelRef = useRef<null | (() => void)>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const compactInputRef = useRef<CompactChatInputHandle>(null);
  const retryMessageRef = useRef<string>("");
  const isCreatingConversationRef = useRef(false);
  const rateLimitTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const scrolledConversationRef = useRef<string | null>(null);
  const userScrolledUpRef = useRef(false);
  const isProgrammaticScrollRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const tokenBufferRef = useRef<{
    content: string;
    status: "executing" | "synthesizing" | null;
    rafId: number | null;
    lastFlush: number;
    agentMessageId: string | null;
  }>({
    content: "",
    status: null,
    rafId: null,
    lastFlush: 0,
    agentMessageId: null,
  });

  const { toast } = useToast();
  const { user, socketConnected } = useAuth();
  const queryClient = useQueryClient();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [guestMessageCount, setGuestMessageCount] = useState(() =>
    !user ? guestSessionService.getDailyMessageCount() : 0,
  );

  useEffect(() => {
    if (!user) {
      setGuestMessageCount(guestSessionService.getDailyMessageCount());
    }
  }, [user]);

  const {
    messages,
    setMessages,
    conversationId,
    setConversationId,
    loadConversationMessages,
    isLoading: convLoading,
    hasStarted,
    setHasStarted,
    isActiveOrchestrationRef,
    messageCache,
  } = useConversation(activeConversationId);

  const { execute, ensureConnected, getStatus } = useOrchestration();

  useEffect(() => {
    const isOnline = socketConnected || socketService.isConnected();
    setConnectionStatus(isOnline ? "connected" : "connecting");
  }, [socketConnected]);

  useEffect(() => {
    const checkConnection = () => {
      const s = getStatus();
      const isOnline = socketConnected || s.connected || socketService.isConnected();
      setConnectionStatus(isOnline ? "connected" : "connecting");
    };
    checkConnection();
    const id = setInterval(checkConnection, 1500);
    return () => clearInterval(id);
  }, [getStatus, socketConnected]);

  useEffect(() => {
    if (!isExecuting && !preparingMessage) {
      if (isCompactMode) {
        compactInputRef.current?.focus({ preventScroll: true });
      } else if (textareaRef.current) {
        textareaRef.current.focus();
      }
    }
  }, [isExecuting, hasStarted, preparingMessage, isCompactMode]);

  const handleChatScroll = useCallback(() => {
    if (!isCompactMode || isProgrammaticScrollRef.current) return;
    const el = chatScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = distanceFromBottom > 80;
    userScrolledUpRef.current = scrolledUp;
    setShowScrollToBottom((prev) => (prev !== scrolledUp ? scrolledUp : prev));
  }, [isCompactMode]);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = chatScrollRef.current;
    if (!el) return;
    userScrolledUpRef.current = false;
    setShowScrollToBottom(false);
    isProgrammaticScrollRef.current = true;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
    requestAnimationFrame(() => {
      isProgrammaticScrollRef.current = false;
    });
  }, []);

  // Auto-scroll to bottom whenever messages change or execution state changes
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;

    if (isCompactMode) {
      if (userScrolledUpRef.current) return;
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        const container = chatScrollRef.current;
        if (!container || userScrolledUpRef.current) return;
        isProgrammaticScrollRef.current = true;
        container.scrollTop = container.scrollHeight;
        requestAnimationFrame(() => {
          isProgrammaticScrollRef.current = false;
        });
      });
      return;
    }

    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 200;
    if (isNearBottom || isExecuting || preparingMessage) {
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      });
    }
  }, [messages, isExecuting, preparingMessage, isCompactMode]);

  // Track scrolled conversations to force instant scroll to bottom on initial load
  useEffect(() => {
    if (!activeConversationId) {
      scrolledConversationRef.current = null;
      return;
    }

    // Only scroll to the bottom when:
    // 1. The currently loaded conversation ID matches the requested active conversation ID
    // 2. We are not in the middle of loading new messages (i.e. loading is complete)
    // 3. We haven't scrolled to the bottom of this specific conversation yet
    if (
      conversationId === activeConversationId &&
      !convLoading &&
      scrolledConversationRef.current !== activeConversationId
    ) {
      scrolledConversationRef.current = activeConversationId;
      if (isCompactMode) {
        userScrolledUpRef.current = false;
        setShowScrollToBottom(false);
        requestAnimationFrame(() => {
          const el = chatScrollRef.current;
          if (!el) return;
          isProgrammaticScrollRef.current = true;
          el.scrollTop = el.scrollHeight;
          requestAnimationFrame(() => {
            isProgrammaticScrollRef.current = false;
          });
        });
      } else {
        requestAnimationFrame(() => {
          messagesEndRef.current?.scrollIntoView({
            behavior: "auto", // Instant scroll for initial load, smooth is too jarring
            block: "end",
          });
        });
      }
    }
  }, [activeConversationId, conversationId, convLoading, isCompactMode]);

  useEffect(
    () => () => {
      if (rateLimitTimerRef.current)
        window.clearInterval(rateLimitTimerRef.current);
      if (scrollRafRef.current !== null)
        cancelAnimationFrame(scrollRafRef.current);
      if (tokenBufferRef.current.rafId !== null)
        cancelAnimationFrame(tokenBufferRef.current.rafId);
    },
    [],
  );

  useEffect(() => {
    if (!activeConversationId) return;
    if (activeConversationId.startsWith("temp-")) {
      setConversationId(activeConversationId);
      return;
    }
    setConversationId(activeConversationId);
    if (isActiveOrchestrationRef?.current) return;
    loadConversationMessages(activeConversationId);
  }, [activeConversationId]);

  useEffect(() => {
    if (isCompactMode) {
      onChatStartedChange?.(
        hasStarted || messages.length > 0 || isExecuting || preparingMessage,
      );
    } else {
      onChatStartedChange?.(hasStarted);
    }
  }, [
    hasStarted,
    messages.length,
    isExecuting,
    preparingMessage,
    isCompactMode,
    onChatStartedChange,
  ]);

  const hasRestoredAgentsRef = useRef<string | null>(null);

  useEffect(() => {
    const currentId = activeConversationId || "temp";
    if (hasRestoredAgentsRef.current !== currentId && messages.length > 0) {
      const lastAgentMsg = [...messages]
        .reverse()
        .find(
          (m) =>
            m.type === "agent" && m.agentTraces && m.agentTraces.length > 0,
        );

      if (lastAgentMsg && lastAgentMsg.agentTraces) {
        const previousAgentIds = lastAgentMsg.agentTraces
          .map((t) => t.agentId)
          .filter(Boolean);
        const agentsToSelect = agents.filter((a) =>
          previousAgentIds.includes(a.id),
        );

        if (agentsToSelect.length > 0) {
          // Sort them to match the original execution order
          agentsToSelect.sort(
            (a, b) =>
              previousAgentIds.indexOf(a.id) - previousAgentIds.indexOf(b.id),
          );
          setSelectedAgents(agentsToSelect);

          if (lastAgentMsg.executionMode) {
            setExecutionMode(lastAgentMsg.executionMode);
          }
        }
      }

      hasRestoredAgentsRef.current = currentId;
    }
  }, [messages, agents, activeConversationId]);

  // Ensure default agent is selected when agents become available
  useEffect(() => {
    if (selectedAgents.length === 0 && agents.length > 0 && !hasRestoredAgentsRef.current) {
      const defaultAgent =
        (initialAgentId && agents.find((a) => a.id === initialAgentId)) ||
        agents.find((a) => a.id === "tutor") ||
        agents.find((a) => a.is_default || a.is_template) ||
        agents[0];
      if (defaultAgent) {
        setSelectedAgents([defaultAgent]);
      }
    }
  }, [agents, selectedAgents.length, initialAgentId]);

  // When initialAgentId changes (e.g. user selects an agent from /agents to open in AI Chat)
  useEffect(() => {
    if (initialAgentId && agents.length > 0) {
      const target = agents.find((a) => a.id === initialAgentId);
      if (target) {
        setSelectedAgents([target]);
      }
    }
  }, [initialAgentId, agents]);

  const startRateLimitCountdown = (seconds: number) => {
    const until = Date.now() + seconds * 1000;
    setRateLimitedUntil(until);
    if (rateLimitTimerRef.current)
      window.clearInterval(rateLimitTimerRef.current);
    rateLimitTimerRef.current = window.setInterval(() => {
      if (Date.now() >= until) {
        setRateLimitedUntil(null);
        if (rateLimitTimerRef.current) {
          window.clearInterval(rateLimitTimerRef.current);
          rateLimitTimerRef.current = null;
        }
      }
    }, 500);
  };

  const flushTokenBuffer = useCallback(() => {
    const buf = tokenBufferRef.current;
    if (buf.rafId !== null) {
      cancelAnimationFrame(buf.rafId);
      buf.rafId = null;
    }
    const targetMsgId = buf.agentMessageId;
    const chunk = buf.content;
    const nextStatus = buf.status;
    if (!targetMsgId || (!chunk && !nextStatus)) return;
    buf.content = "";
    buf.status = null;
    buf.lastFlush = performance.now();

    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== targetMsgId) return m;
        return {
          ...m,
          content: chunk ? (m.content || "") + chunk : m.content,
          workflowStatus: nextStatus || m.workflowStatus,
        } as ChatMessage;
      }),
    );
  }, [setMessages]);

  const scheduleTokenFlush = useCallback(
    (
      targetMsgId: string,
      token: string,
      status: "executing" | "synthesizing",
    ) => {
      const buf = tokenBufferRef.current;
      buf.agentMessageId = targetMsgId;
      buf.content += token;
      buf.status = status;

      if (buf.rafId !== null) return;

      const tick = () => {
        const now = performance.now();
        if (now - buf.lastFlush >= 32) {
          buf.rafId = null;
          flushTokenBuffer();
        } else {
          buf.rafId = requestAnimationFrame(tick);
        }
      };

      buf.rafId = requestAnimationFrame(tick);
    },
    [flushTokenBuffer],
  );

  const handleSubmit = async (
    overrideMessage?: string,
    overrideAgents?: Agent[],
    fromCompactInput: boolean = false,
  ) => {
    let finalAgents = overrideAgents || selectedAgents;
    if (finalAgents.length === 0 && agents.length > 0) {
      const defaultAgent =
        agents.find((a) => a.id === "tutor") ||
        agents.find((a) => a.is_default || a.is_template) ||
        agents[0];
      if (defaultAgent) {
        finalAgents = [defaultAgent];
        setSelectedAgents([defaultAgent]);
      }
    }
    const messageText =
      overrideMessage !== undefined
        ? overrideMessage
        : isCompactMode
          ? compactInputRef.current?.getValue() || ""
          : input;

    if (!messageText.trim() && attachedFiles.length === 0) return;
    if (finalAgents.length === 0) {
      toast({
        title: "No agents available",
        description: "Please select or create an agent to start chatting.",
        variant: "destructive",
      });
      return;
    }
    let isConnected = socketConnected || socketService.isConnected();
    if (!isConnected) {
      socketService.connect();
      for (let i = 0; i < 20; i++) {
        if (socketConnected || socketService.isConnected()) {
          isConnected = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    if (!isConnected) {
      toast({
        title: "Connecting to server",
        description: "Waiting for connection… Please try again in a moment.",
        variant: "destructive",
      });
      return;
    }
    if (rateLimitedUntil && Date.now() < rateLimitedUntil) {
      toast({
        title: "Rate limited",
        description: "Please wait before sending.",
        variant: "destructive",
      });
      return;
    }

    if (!user && guestSessionService.isDailyMessageLimitReached()) {
      setShowLoginModal(true);
      return;
    }

    if (fromCompactInput) {
      compactInputRef.current?.clear();
    } else if (!overrideMessage) {
      setInput("");
    }
    if (isCompactMode) {
      userScrolledUpRef.current = false;
      setShowScrollToBottom(false);
    }
    if (tokenBufferRef.current.rafId !== null) {
      cancelAnimationFrame(tokenBufferRef.current.rafId);
    }
    tokenBufferRef.current = {
      content: "",
      status: null,
      rafId: null,
      lastFlush: 0,
      agentMessageId: null,
    };
    retryMessageRef.current = messageText;
    if (isActiveOrchestrationRef) isActiveOrchestrationRef.current = true;
    setPreparingMessage(true);
    setHasStarted(true);

    let errorHandled = false;

    try {
      let convId = conversationId;
      const isTempConversation = convId?.startsWith("temp-");

      if (isTempConversation && convId) {
        const realId = sessionStorage.getItem(`conv_mapping_${convId}`);
        if (realId) {
          const tempKey = convId; // capture before overwrite
          convId = realId;
          // Pre-seed cache before activating the query key, same reason as the
          // new-conversation path: prevents an immediate empty API fetch.
          if (!queryClient.getQueryData(["messages", convId])) {
            queryClient.setQueryData(["messages", convId], []);
          }
          setConversationId(realId);
          sessionStorage.removeItem(`conv_mapping_${tempKey}`); // remove the temp key, not the real one
          setTimeout(() => {
            onConversationChange?.(realId);
            onConversationCreated?.(realId);
          }, 100);
        }
      }

      if (
        saveToConversation &&
        (!convId || isTempConversation) &&
        !isCreatingConversationRef.current
      ) {
        isCreatingConversationRef.current = true;
        try {
          if (!user) {
            const title = generateConversationTitle(messageText, finalAgents);
            const guestConv = guestSessionService.createGuestConversation(title, finalAgents[0]?.id);
            convId = guestConv.id;
            queryClient.setQueryData(["messages", convId], []);
            setConversationId(convId);
            setTimeout(() => {
              onConversationChange?.(convId);
              onConversationCreated?.(convId);
            }, 100);
          } else {
            const { apiClient } = await import("@/lib/api");
            const title = generateConversationTitle(messageText, finalAgents);
            const res = await apiClient.createConversation({
              agent_id: finalAgents[0]?.id || null,
              title,
            });
            if (res.success && res.data?.id) {
              convId = res.data.id;
              queryClient.setQueryData(["messages", convId], []);
              setConversationId(convId);
              setTimeout(() => {
                onConversationChange?.(convId);
                onConversationCreated?.(convId);
                queryClient.invalidateQueries({ queryKey: ["conversations"] });
              }, 200);
            }
          }
        } catch (err) {
          logger.error("Failed to create conversation", { error: err });
        } finally {
          isCreatingConversationRef.current = false;
        }
      }

      if (!isCompactMode) {
        await new Promise((r) => setTimeout(r, 50));
      }

      const userMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        type: "user",
        content: messageText,
        timestamp: new Date(),
        isFromCache: false,
      };
      const agentMessageId = `msg-${Date.now()}-agents`;
      const agentMessage: ChatMessage = {
        id: agentMessageId,
        type: "agent",
        content: "",
        timestamp: new Date(),
        agentResponses: [],
        agentTraces: finalAgents.map((a) => ({
          agentId: a.id,
          agentName: a.name,
          domain: a.domain,
          status: "pending",
        })),
        executionMode,
        markdownOutput: "",
        finalOutput: "",
        workflowStatus: "executing",
        isFromCache: false,
      };

      // Ensure hasStarted is true before injecting messages into the cache.
      // This closes the window between setConversationId and setMessages where
      // a stale effect could reset hasStarted to false and blank the screen.
      setHasStarted(true);
      setMessages((prev) => [...prev, userMessage, agentMessage]);
      setPreparingMessage(false);
      setIsExecuting(true);
      setIsLoadingLocal(true);

      if (!isCompactMode) {
        await new Promise((r) => setTimeout(r, 100));
      }

      if (!user) {
        guestSessionService.incrementDailyMessageCount();
        setGuestMessageCount(guestSessionService.getDailyMessageCount());
      }

      const payload: any = {
        agent_ids: finalAgents.map((a) => a.id),
        message: messageText,
        mode: executionMode,
        save_to_conversation: saveToConversation,
      };
      if (!user) {
        payload.custom_agents = guestSessionService.getGuestAgents();
        payload.guest_agents = payload.custom_agents;
      }
      if (saveToConversation && convId) payload.conversation_id = convId;
      if (attachedFiles.length > 0) {
        payload.attached_files = attachedFiles.map((f) => ({
          name: f.name,
          type: f.type,
          size: f.size,
          storage_path: f.storage_path,
          url: f.url,
          extracted_content: (f as any).extracted_content || null,
          word_count: (f as any).word_count || 0,
        }));
      }

      ensureConnected();
      cancelRef.current = null;

      await execute(payload, {
        onAck: () => {},
        onAgentToken: (agentId, token) => {
          if (finalAgents.length === 1) {
            if (isCompactMode) {
              scheduleTokenFlush(agentMessageId, token, "executing");
              return;
            }
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== agentMessageId) return m;
                return {
                  ...m,
                  content: (m.content || "") + token,
                  workflowStatus: "executing",
                } as ChatMessage;
              }),
            );
          }
        },
        onToken: (agentId, token) => {
          if (agentId === "synthesis") {
            if (finalAgents.length === 1) return;
            if (isCompactMode) {
              scheduleTokenFlush(agentMessageId, token, "synthesizing");
              return;
            }
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== agentMessageId) return m;
                // Ignore the huge synthesis token for single agents, since we streamed it via onAgentToken
                return {
                  ...m,
                  content: (m.content || "") + token,
                  workflowStatus: "synthesizing",
                } as ChatMessage;
              }),
            );
          }
        },
        onAgentStart: (agentId, agentName) => {
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== agentMessageId) return m;
              return {
                ...m,
                agentTraces:
                  m.agentTraces?.map((at) =>
                    at.agentId === agentId ? { ...at, status: "running" } : at,
                  ) || [],
              } as ChatMessage;
            }),
          );
        },
        onAgentDone: (agentId, usage) => {
          if (isCompactMode) flushTokenBuffer();
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== agentMessageId) return m;
              return {
                ...m,
                agentTraces:
                  m.agentTraces?.map((at) =>
                    at.agentId === agentId
                      ? {
                          ...at,
                          status: "success",
                          tokens: usage?.total_tokens || 0,
                        }
                      : at,
                  ) || [],
              } as ChatMessage;
            }),
          );
        },
        onAgentError: (agentId, errorMsg) => {
          if (isCompactMode) flushTokenBuffer();
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== agentMessageId) return m;
              return {
                ...m,
                agentTraces:
                  m.agentTraces?.map((at) =>
                    at.agentId === agentId
                      ? {
                          ...at,
                          status: "error",
                          error: String(errorMsg || "Error"),
                        }
                      : at,
                  ) || [],
              } as ChatMessage;
            }),
          );
        },
        onWarning: () => {},
        onRateLimit: (rl) => {
          if (rl?.reason === "GUEST_LIMIT_REACHED" || rl?.requiresAuth) {
            setShowLoginModal(true);
            return;
          }
          const r = Number(rl?.retryAfter ?? 30);
          toast({ title: "Rate limit", description: `Retry in ${r}s.` });
          startRateLimitCountdown(r);
        },
        onGuestUsage: (usage) => {
          if (usage && typeof usage.used === "number") {
            guestSessionService.setDailyMessageCount(usage.used);
            setGuestMessageCount(usage.used);
            if (usage.used >= (usage.limit || 5)) {
              setShowLoginModal(true);
            }
          }
        },
        onCancelReady: (fn) => {
          cancelRef.current = fn;
        },
        onProgress: (p) =>
          setOrchestrationProgress({
            step: p.step,
            total: p.total,
            agent_name: p.agent_name,
          }),
        onCancelled: () => {
          if (isCompactMode) flushTokenBuffer();
          setOrchestrationProgress(null);
          setToolExecutions([]);
        },
        onToolStart: (d) =>
          setToolExecutions((prev) => [
            ...prev,
            { callId: d.call_id, toolName: d.tool_name, status: "running" },
          ]),
        onToolResult: (d) =>
          setToolExecutions((prev) =>
            prev.map((te) =>
              te.callId === d.call_id
                ? {
                    ...te,
                    status: (d.success ? "success" : "error") as
                      | "success"
                      | "error",
                    executionTimeMs: d.execution_time_ms,
                  }
                : te,
            ),
          ),
        onDone: (doneData) => {
          if (isCompactMode) flushTokenBuffer();
          setOrchestrationProgress(null);
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== agentMessageId) return m;
              return {
                ...m,
                workflowStatus: "completed",
                agentTraces: m.agentTraces?.map((at) =>
                  at.status === "pending" || at.status === "running"
                    ? { ...at, status: "success" }
                    : at,
                ),
                agentResponses:
                  doneData.results?.map(
                    (r: {
                      agent_id: string;
                      agent_name: string;
                      response_sanitized?: string;
                      response?: string;
                      error?: string;
                      usage?: Record<string, number>;
                      execution_time_ms?: number;
                      agent_domain?: string;
                    }) => ({
                      agentId: r.agent_id,
                      agentName: r.agent_name,
                      content: r.response_sanitized || r.response || "",
                      timestamp: new Date(),
                      status: r.error ? "error" : "success",
                      metadata: {
                        usage: r.usage,
                        execution_time_ms: r.execution_time_ms,
                        agent_domain: r.agent_domain,
                      },
                    }),
                  ) || m.agentResponses,
                markdownOutput: doneData.final_markdown || m.markdownOutput,
                finalOutput: doneData.final_markdown || m.finalOutput,
                content:
                  doneData.final_markdown ||
                  m.content ||
                  (m.executionMode === "parallel" ? "" : "Response completed."),
                perAgentSummary: doneData.per_agent_summary || undefined,
              } as ChatMessage;
            }),
          );
          if (isCompactMode) {
            if (!userScrolledUpRef.current) {
              requestAnimationFrame(() => {
                const el = chatScrollRef.current;
                if (!el || userScrolledUpRef.current) return;
                isProgrammaticScrollRef.current = true;
                el.scrollTop = el.scrollHeight;
                requestAnimationFrame(() => {
                  isProgrammaticScrollRef.current = false;
                });
              });
            }
          } else {
            // Force scroll to reveal content after completion
            setTimeout(() => {
              messagesEndRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "end",
              });
            }, 100);
          }
          // Mark hasStarted so the welcome screen never re-appears after a response
          setHasStarted(true);
        },
        onError: (err) => {
          errorHandled = true;
          if (isCompactMode) flushTokenBuffer();
          if (err?.error?.includes("rate") || err?.error?.includes("Too many"))
            return;
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== agentMessageId) return m;
              return {
                ...m,
                workflowStatus: "error",
                agentTraces:
                  m.agentTraces?.map((at) =>
                    at.status === "pending" || at.status === "running"
                      ? {
                          ...at,
                          status: "error",
                          error: err?.error || "Failed",
                        }
                      : at,
                  ) || [],
              } as ChatMessage;
            }),
          );
          toast({
            title: "Execution failed",
            description: err?.error || "Please try again.",
            variant: "destructive",
          });
        },
      });
    } catch (err: any) {
      setPreparingMessage(false);
      if (
        !errorHandled &&
        !err?.message?.includes("rate") &&
        !err?.message?.includes("Too many")
      ) {
        toast({
          title: "Error",
          description: err?.message || "Failed to execute agents.",
          variant: "destructive",
        });
      }
    } finally {
      if (isCompactMode) flushTokenBuffer();
      setIsExecuting(false);
      setIsLoadingLocal(false);
      setPreparingMessage(false);
      setOrchestrationProgress(null);
      setToolExecutions([]);
      setAttachedFiles([]);
      cancelRef.current = null;
      if (isActiveOrchestrationRef) isActiveOrchestrationRef.current = false;
    }
  };

  const handleCancelExecution = () => {
    if (!cancelRef.current) return;
    if (isCompactMode) flushTokenBuffer();
    setIsCancelling(true);
    try {
      cancelRef.current();
      setMessages((prev) =>
        prev.map((m) => {
          if (m.type === "agent" && m.agentResponses) {
            return {
              ...m,
              agentResponses: m.agentResponses.map((ar) =>
                ar.status === "pending"
                  ? {
                      ...ar,
                      status: "error",
                      content: ar.content
                        ? `${ar.content}\n\n*[Cancelled]*`
                        : "Cancelled by user",
                    }
                  : ar,
              ),
            } as ChatMessage;
          }
          return m;
        }),
      );
    } catch (e) {
      logger.error("Cancel error", { error: e });
    }
    setTimeout(() => {
      cancelRef.current = null;
      setIsExecuting(false);
      setIsLoadingLocal(false);
      setPreparingMessage(false);
      setIsCancelling(false);
      if (isActiveOrchestrationRef) isActiveOrchestrationRef.current = false;
    }, 300);
  };

  const handleSubmitRef = useRef(handleSubmit);
  handleSubmitRef.current = handleSubmit;

  const handleCancelRef = useRef(handleCancelExecution);
  handleCancelRef.current = handleCancelExecution;

  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const selectedAgentsRef = useRef(selectedAgents);
  selectedAgentsRef.current = selectedAgents;

  const agentsRef = useRef(agents);
  agentsRef.current = agents;

  const handleCompactSubmit = useCallback((text: string) => {
    handleSubmitRef.current(text, undefined, true);
  }, []);

  const handleCompactCancel = useCallback(() => {
    handleCancelRef.current();
  }, []);

  const handleFilesUploaded = useCallback(
    (files: CompactInputAttachedFile[]) => {
      setAttachedFiles((prev) => [...prev, ...files]);
    },
    [],
  );

  const handleRemoveFile = useCallback((id: string) => {
    setAttachedFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const handlePromptSelect = useCallback(
    (prompt: string) => {
      if (isCompactMode) {
        compactInputRef.current?.setValue(prompt);
        compactInputRef.current?.focus({ preventScroll: true });
      } else {
        setInput(prompt);
        textareaRef.current?.focus();
      }
    },
    [isCompactMode],
  );

  const handleOpenWorkflow = useCallback(() => {
    setWorkflowDialogOpen(true);
  }, []);

  const handleRetryMessage = useCallback(
    async (messageId: string) => {
      const currentMessages = messagesRef.current;
      const currentAgents = agentsRef.current;
      const idx = currentMessages.findIndex((m) => m.id === messageId);
      if (idx > 0 && currentMessages[idx - 1].type === "user") {
        const prev = currentMessages[idx - 1];
        const failed = currentMessages[idx];

        let agentsToRetry: Agent[] = [];
        if (failed.agentTraces && failed.agentTraces.length > 0) {
          agentsToRetry = failed.agentTraces
            .map((t) => currentAgents.find((a) => a.id === t.agentId))
            .filter(Boolean) as Agent[];
        } else if (failed.agentResponses && failed.agentResponses.length > 0) {
          agentsToRetry = failed.agentResponses
            .map((ar) => currentAgents.find((a) => a.id === ar.agentId))
            .filter(Boolean) as Agent[];
        }

        if (agentsToRetry.length === 0) {
          agentsToRetry = selectedAgentsRef.current;
        }

        if (!agentsToRetry.length) {
          toast({
            title: "Cannot retry",
            description: "No agents available.",
            variant: "destructive",
          });
          return;
        }

        setSelectedAgents(agentsToRetry);

        // Execute the retry using handleSubmit directly
        handleSubmitRef.current(prev.content, agentsToRetry);
      }
    },
    [toast],
  );

  const togglePrivateChat = useCallback(() => {
    setSaveToConversation((prevSave) => {
      const newSave = !prevSave;
      if (!newSave) {
        setConversationId(null);
        setMessages([]);
        setHasStarted(false);
        onConversationChange?.(null);
      } else {
        setConversationId(null);
      }
      return newSave;
    });
  }, [setConversationId, setMessages, setHasStarted, onConversationChange]);

  const isInputDisabled =
    isLoadingLocal ||
    isExecuting ||
    isCancelling ||
    preparingMessage ||
    (!!rateLimitedUntil && Date.now() < rateLimitedUntil);

  const sendDisabled = isInputDisabled;
  const isActive = isExecuting || preparingMessage;

  // ── Inline status line — only system-level states, not execution progress ───
  const isCurrentlyConnected =
    socketConnected ||
    connectionStatus === "connected" ||
    socketService.isConnected();

  const statusLineKind =
    !isCurrentlyConnected && connectionStatus === "disconnected"
      ? "disconnected"
      : rateLimitedUntil && Date.now() < rateLimitedUntil
        ? "rateLimited"
        : isCancelling
          ? "cancelling"
          : null;

  const rateLimitSecondsRemaining =
    statusLineKind === "rateLimited" && rateLimitedUntil
      ? Math.ceil((rateLimitedUntil - Date.now()) / 1000)
      : 0;

  const statusLineNode = useMemo(() => {
    if (statusLineKind === "disconnected") {
      return (
        <div className="status-line status-line-error">
          <WifiOff className="w-3 h-3" />
          <span>Connecting…</span>
        </div>
      );
    }
    if (statusLineKind === "rateLimited") {
      return (
        <div className="status-line status-line-warn">
          Rate limited — wait {rateLimitSecondsRemaining}s
        </div>
      );
    }
    if (statusLineKind === "cancelling") {
      return (
        <div className="status-line">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>Cancelling…</span>
        </div>
      );
    }
    return null;
  }, [statusLineKind, rateLimitSecondsRemaining]);

  // ── Bottom input (classic mode) ──────────────────────────────────────────────
  const inputAreaNode = isCompactMode ? null : (
    <div className="input-area-root">
      {/* Agent selector & toolbar row - hidden in compact mode as it lives at top */}
      {!isCompactMode && (
        <div className="input-toolbar flex-wrap md:flex-nowrap">
          <div className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1 md:pb-0">
            <AgentSelector
              agents={agents}
              selectedAgents={selectedAgents}
              onAgentsChange={setSelectedAgents}
            />
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Execution Mode Toggle */}
            <div className="flex bg-muted/50 p-0.5 rounded-lg border border-border/50">
              <button
                onClick={() => setExecutionMode("sequential")}
                className={`flex px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all ${
                  executionMode === "sequential"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                aria-label="Sequential Mode"
              >
                Sequential
              </button>
              <button
                onClick={() => setExecutionMode("parallel")}
                className={`flex px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all ${
                  executionMode === "parallel"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                aria-label="Parallel Mode"
              >
                Parallel
              </button>
            </div>
            {/* Autonomous Workflow Button — opens intelligent workflow agent modal */}
            <button
              onClick={() => setWorkflowDialogOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20 text-primary hover:bg-primary/20"
              title="Open Autonomous Workflow"
              aria-label="Open autonomous workflow"
            >
              <Workflow className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Workflow</span>
            </button>
            {/* Private mode */}
            <button
              onClick={togglePrivateChat}
              className={`toolbar-icon-btn ${!saveToConversation ? "toolbar-icon-btn-active" : ""}`}
              title={
                saveToConversation
                  ? "Enable private mode"
                  : "Disable private mode"
              }
              aria-label="Toggle private mode"
            >
              {saveToConversation ? (
                <LockOpen className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Textarea row */}
      <div className="input-row">
        <ChatFileUpload
          onFilesUploaded={(files) =>
            setAttachedFiles((prev) => [...prev, ...files])
          }
          attachedFiles={attachedFiles}
          onRemoveFile={(id) =>
            setAttachedFiles((prev) => prev.filter((f) => f.id !== id))
          }
          disabled={isInputDisabled}
        />
        <Textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder={
            isExecuting ? "Agents are working…" : "Message your agents…"
          }
          className="flex-1 resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 min-h-[44px] max-h-[180px] text-sm placeholder:text-muted-foreground/40 py-3"
          disabled={isInputDisabled}
          rows={1}
          aria-label="Message input"
        />
        <div className="flex-shrink-0">
          {isCancelling ? (
            <button
              className="send-btn send-btn-cancel"
              disabled
              aria-label="Cancelling"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
            </button>
          ) : isExecuting ? (
            <button
              onClick={handleCancelExecution}
              className="send-btn send-btn-cancel"
              aria-label="Stop"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={() => handleSubmit()}
              disabled={
                (!input.trim() && attachedFiles.length === 0) || sendDisabled
              }
              className="send-btn"
              aria-label="Send"
            >
              {preparingMessage ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Status line */}
      {statusLineNode}
    </div>
  );

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      {/* Top loader bar */}
      <TopBar active={isActive} />

      {/* Compact Mode Header (Top Agents & Tooling Bar) */}
      {isCompactMode && (
        <CompactHeader
          onNewSession={onNewSession}
          renderHistoryButton={renderHistoryButton}
          onOpenWorkflow={handleOpenWorkflow}
          agents={agents}
          selectedAgents={selectedAgents}
          onAgentsChange={setSelectedAgents}
          executionMode={executionMode}
          onExecutionModeChange={setExecutionMode}
          saveToConversation={saveToConversation}
          onTogglePrivateChat={togglePrivateChat}
          connectionStatus={connectionStatus}
          isExecuting={isExecuting}
        />
      )}

      {messages.length === 0 &&
      !isExecuting &&
      !preparingMessage &&
      !hasStarted &&
      !convLoading ? (
        /* ── Welcome state ───────────────────────────────────────────────────── */
        <div className="flex-1 flex flex-col overflow-y-auto">
          <MemoizedWelcomeScreen
            onPromptSelect={handlePromptSelect}
            hideHeader={isCompactMode}
          />
        </div>
      ) : (
        /* ── Active chat ─────────────────────────────────────────────────────── */
        <div className="flex-1 min-h-0 relative overflow-hidden flex flex-col">
          <div
            ref={chatScrollRef}
            onScroll={isCompactMode ? handleChatScroll : undefined}
            style={isCompactMode ? { overflowAnchor: "none" } : undefined}
            className="flex-1 min-h-0 overflow-y-auto px-2 md:px-6 py-4"
          >
            <div className="max-w-5xl 2xl:max-w-6xl mx-auto w-full">
              <div className="flex items-center justify-end mb-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExportDialogOpen(true)}
                  className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                  disabled={messages.length === 0}
                >
                  <Download className="w-3.5 h-3.5" /> Export
                </Button>
              </div>
              <MemoizedMessageList
                messages={messages}
                isLoading={isLoadingLocal || isExecuting}
                onRetryMessage={handleRetryMessage}
                isCompactMode={isCompactMode}
                activeAgentName={orchestrationProgress?.agent_name}
              />
              {/* In-chat agent loading card — only shown in classic mode while executing */}
              {isExecuting && !isCompactMode && (
                <AgentLoadingCard
                  step={orchestrationProgress?.step}
                  total={orchestrationProgress?.total}
                  agentName={orchestrationProgress?.agent_name}
                  agentNames={selectedAgents.map((a) => a.name)}
                  isCompactMode={isCompactMode}
                />
              )}
              {/* Scroll anchor — always kept at bottom to enable auto-scroll */}
              <div ref={messagesEndRef} className="h-2" />
            </div>
          </div>
          {isCompactMode && showScrollToBottom && (
            <button
              type="button"
              onClick={() => scrollToBottom(true)}
              aria-label="Scroll to bottom"
              className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background/95 border border-border/60 shadow-lg text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              <ArrowDown className="w-3.5 h-3.5 text-primary" />
              <span>Latest</span>
            </button>
          )}
        </div>
      )}

      {/* Bottom input area — always rendered */}
      <div
        className={`flex-shrink-0 border-t border-border/30 pb-4 ${
          isCompactMode
            ? "bg-background/95"
            : "bg-background/80 backdrop-blur-md"
        }`}
      >
        {!user && (
          <div
            className={`${
              isCompactMode
                ? "max-w-5xl 2xl:max-w-6xl"
                : messages.length === 0
                  ? "max-w-2xl 2xl:max-w-3xl"
                  : "max-w-5xl 2xl:max-w-6xl"
            } mx-auto w-full px-4 pt-2.5 pb-1 flex items-center justify-between text-xs text-muted-foreground`}
          >
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${guestMessageCount >= 5 ? "bg-amber-500" : "bg-primary animate-pulse"}`} />
              <span className="font-semibold text-foreground">Guest Sandbox Mode:</span>
              <span className="font-medium text-muted-foreground">
                {guestMessageCount}/5 free messages used today
              </span>
            </div>
            <button
              onClick={() => setShowLoginModal(true)}
              className="text-primary hover:text-primary/80 font-bold text-[11px] underline underline-offset-4 decoration-primary/40 hover:decoration-primary transition-all"
            >
              Sign in for unlimited
            </button>
          </div>
        )}
        <div
          className={`${
            isCompactMode
              ? "max-w-5xl 2xl:max-w-6xl"
              : messages.length === 0
                ? "max-w-2xl 2xl:max-w-3xl"
                : "max-w-5xl 2xl:max-w-6xl"
          } mx-auto w-full`}
        >
          {isCompactMode ? (
            <CompactChatInput
              ref={compactInputRef}
              attachedFiles={attachedFiles}
              onFilesUploaded={handleFilesUploaded}
              onRemoveFile={handleRemoveFile}
              isInputDisabled={isInputDisabled}
              sendDisabled={sendDisabled}
              isCancelling={isCancelling}
              isExecuting={isExecuting}
              preparingMessage={preparingMessage}
              onSubmit={handleCompactSubmit}
              onCancel={handleCompactCancel}
              statusLineNode={statusLineNode}
            />
          ) : (
            inputAreaNode
          )}
        </div>
      </div>

      <ExportChatDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        messages={messages}
        conversationTitle={undefined}
      />

      {/* Full-screen Autonomous Workflow Modal */}
      {workflowDialogOpen && (
        <AutonomousWorkflowInterface
          onClose={() => setWorkflowDialogOpen(false)}
          onWorkflowComplete={() => {
            // Refresh the sidebar's Workflows section automatically
            queryClient.invalidateQueries({ queryKey: ["workflow-history"] });
          }}
        />
      )}

      {/* Guest Login / Signup Prompt Modal */}
      <LoginPromptModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        reason="message_limit"
      />
    </div>
  );
};

export default ChatInterface;
