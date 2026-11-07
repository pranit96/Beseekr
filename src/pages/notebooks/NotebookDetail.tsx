// src/pages/notebooks/NotebookDetail.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Notebook detail page — content source editor + 4-tab AI output viewer.
// Redesigned with 2-col sidebar layout, proper z-index, and premium UI.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Wand2, Loader2, Edit3, Save, X, RefreshCw,
  CreditCard, HelpCircle, Mic, Map, CheckCircle, AlertCircle, Sparkles,
  Clock, Zap, PanelLeftClose, PanelLeftOpen, BookOpen, ChevronLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { FlashcardViewer } from "./components/FlashcardViewer";
import { QuizViewer } from "./components/QuizViewer";
import { InterviewQuestionsViewer } from "./components/InterviewQuestionsViewer";
import { MindMapViewer } from "./components/MindMapViewer";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "flashcards", label: "Flashcards", icon: CreditCard, emoji: "🃏" },
  { id: "quiz", label: "Quiz", icon: HelpCircle, emoji: "📝" },
  { id: "interview_questions", label: "Interview Prep", icon: Mic, emoji: "💼" },
  { id: "mind_map", label: "Mind Map", icon: Map, emoji: "🗺️" },
] as const;

type TabId = typeof TABS[number]["id"];

const STATUS_CONFIG = {
  draft: {
    label: "Draft",
    dot: "bg-gray-400",
    class: "text-gray-600 dark:text-gray-400",
  },
  processing: {
    label: "Generating...",
    dot: "bg-blue-500 animate-pulse",
    class: "text-blue-600 dark:text-blue-400",
  },
  ready: {
    label: "Ready",
    dot: "bg-emerald-500",
    class: "text-emerald-600 dark:text-emerald-400",
  },
  error: {
    label: "Error",
    dot: "bg-red-500",
    class: "text-red-600 dark:text-red-400",
  },
};

export default function NotebookDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TabId>("flashcards");
  const [editingText, setEditingText] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [isNoteCollapsed, setIsNoteCollapsed] = useState(false);

  const { data: notebookData, isLoading, error } = useQuery({
    queryKey: ["notebook", id],
    queryFn: () => apiClient.getNotebook(id!),
    enabled: !!id,
    staleTime: 30_000,
  });

  const notebook = notebookData?.data;
  const content = notebook?.content || {};
  const activeContent = content[activeTab];

  const tier = user?.tier || "free";
  const isUltra = tier === "ultra";

  // Generate all content types
  const generateAllMutation = useMutation({
    mutationFn: () =>
      apiClient.generateNotebookContent(id!, {
        types: ["flashcards", "quiz", "interview_questions", "mind_map"],
        difficulty,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notebook", id] });
      toast({ title: "✨ Content generated!", description: "All learning materials are ready." });
    },
    onError: (err: any) => {
      toast({ title: "Generation failed", description: err.message, variant: "destructive" });
    },
  });

  // Regenerate single tab
  const regenerateMutation = useMutation({
    mutationFn: (type: TabId) =>
      apiClient.generateSingleNotebookContent(id!, { type, difficulty }),
    onSuccess: (_, type) => {
      queryClient.invalidateQueries({ queryKey: ["notebook", id] });
      toast({ title: `${type.replace("_", " ")} regenerated!` });
    },
    onError: (err: any) => {
      toast({ title: "Regeneration failed", description: err.message, variant: "destructive" });
    },
  });

  // Save source text
  const saveMutation = useMutation({
    mutationFn: (text: string) => apiClient.updateNotebook(id!, { source_text: text }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notebook", id] });
      setEditingText(false);
      toast({ title: "Content saved" });
    },
    onError: (err: any) => {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    },
  });

  const startEdit = useCallback(() => {
    setDraftText(notebook?.source_text || "");
    setEditingText(true);
  }, [notebook]);

  const charCount = (notebook?.source_text || "").length;
  const wordCount = (notebook?.source_text || "").trim().split(/\s+/).filter(Boolean).length;
  const hasContent = charCount >= 100;
  const isGenerating = generateAllMutation.isPending || notebook?.status === "processing";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-indigo-500/20 blur-xl animate-pulse" />
            <Loader2 className="relative h-8 w-8 animate-spin text-indigo-500" />
          </div>
          <p className="text-sm text-muted-foreground">Loading notebook...</p>
        </div>
      </div>
    );
  }

  if (error || !notebook) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-5">
        <div className="rounded-2xl border bg-card p-8 text-center max-w-sm space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto">
            <AlertCircle className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h2 className="font-semibold text-lg">Notebook Not Found</h2>
            <p className="text-sm text-muted-foreground mt-1">
              This notebook doesn't exist or you don't have access.
            </p>
          </div>
          <Button onClick={() => navigate("/notebooks")} variant="outline" className="gap-2 w-full">
            <ArrowLeft className="h-4 w-4" /> Back to Notebooks
          </Button>
        </div>
      </div>
    );
  }

  const statusConfig = STATUS_CONFIG[notebook.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.draft;

  return (
    <div className="min-h-screen bg-background">
      {/* ── Inner top bar (z-[5] — sits below GlobalHeader which is z-50) ── */}
      <div className="sticky top-[56px] z-[5] bg-background/90 backdrop-blur-sm border-b">
        <div className="max-w-[1680px] mx-auto px-4 sm:px-6 h-14 flex items-center gap-3">
          {/* Breadcrumb navigation */}
          <nav className="flex items-center gap-1 text-sm text-muted-foreground shrink-0">
            <Link
              to="/notebooks"
              className="flex items-center gap-1.5 hover:text-foreground transition-colors font-medium"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Notebooks</span>
            </Link>
            <ChevronLeft className="h-4 w-4 rotate-180 opacity-40" />
            <span className="text-foreground font-semibold truncate max-w-[180px] sm:max-w-xs">
              {notebook.title}
            </span>
          </nav>

          {/* Status dot */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={cn("w-2 h-2 rounded-full", statusConfig.dot)} />
            <span className={cn("text-xs font-medium hidden sm:inline", statusConfig.class)}>
              {isGenerating ? "Generating..." : statusConfig.label}
            </span>
            {isGenerating && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />}
            {isUltra && (
              <span className="text-xs text-muted-foreground hidden lg:flex items-center gap-1 ml-1">
                <Sparkles className="h-3 w-3 text-indigo-500" /> Claude Sonnet 4.6
              </span>
            )}
          </div>

          <div className="flex-1" />

          {/* Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Collapse note panel toggle */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsNoteCollapsed((prev) => !prev)}
                    className="gap-1.5 text-xs h-8"
                  >
                    {isNoteCollapsed ? (
                      <>
                        <PanelLeftOpen className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Show Note</span>
                      </>
                    ) : (
                      <>
                        <PanelLeftClose className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Collapse Note</span>
                      </>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {isNoteCollapsed
                    ? "Show source note editor"
                    : "Collapse source note to maximize workspace"}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {/* Difficulty selector */}
            <Select value={difficulty} onValueChange={(v: any) => setDifficulty(v)}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="intermediate">Intermediate</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>

            {/* Generate all button */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    onClick={() => generateAllMutation.mutate()}
                    disabled={isGenerating || !hasContent}
                    size="sm"
                    className="gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white border-0"
                  >
                    {isGenerating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Wand2 className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">Generate All</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {hasContent
                    ? "Generate flashcards, quiz, interview questions, and mind map"
                    : "Add at least 100 characters of content first"}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </div>

      {/* ── Main content area ── */}
      <div
        className={cn(
          "mx-auto px-4 sm:px-6 py-6 transition-all duration-300",
          isNoteCollapsed ? "max-w-[1680px]" : "max-w-7xl"
        )}
      >
        <div
          className={cn(
            "grid gap-6 transition-all duration-300",
            isNoteCollapsed ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-5"
          )}
        >
          {/* ── Left: Source content editor (2/5 width) ── */}
          <AnimatePresence>
            {!isNoteCollapsed && (
              <motion.div
                initial={{ opacity: 0, x: -15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -15 }}
                transition={{ duration: 0.2 }}
                className="lg:col-span-2 space-y-4"
              >
                {/* Source editor card */}
                <div className="rounded-2xl border border-border/40 bg-card overflow-hidden shadow-sm">
                  {/* Card header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-border/40 bg-muted/20">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsNoteCollapsed(true)}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                        title="Collapse note"
                      >
                        <PanelLeftClose className="h-3.5 w-3.5" />
                      </Button>
                      <span className="text-sm font-semibold">Source Content</span>
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {charCount.toLocaleString()} chars · {wordCount.toLocaleString()} words
                      </span>
                    </div>
                    {!editingText ? (
                      <Button variant="ghost" size="sm" onClick={startEdit} className="gap-1.5 h-7 text-xs">
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </Button>
                    ) : (
                      <div className="flex gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingText(false)}
                          className="h-7 w-7 p-0"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => saveMutation.mutate(draftText)}
                          disabled={saveMutation.isPending}
                          className="h-7 gap-1 text-xs"
                        >
                          {saveMutation.isPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          Save
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Editor body */}
                  {editingText ? (
                    <Textarea
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      placeholder="Paste your content here (articles, notes, documentation...)..."
                      className="min-h-[400px] rounded-none border-0 resize-y focus-visible:ring-0 text-sm"
                    />
                  ) : (
                    <div
                      className={cn(
                        "min-h-[400px] p-4 text-sm leading-relaxed whitespace-pre-wrap overflow-auto max-h-[600px]",
                        !notebook.source_text && "text-muted-foreground italic"
                      )}
                      onClick={startEdit}
                      style={{ cursor: "text" }}
                    >
                      {notebook.source_text || "Click to add content..."}
                    </div>
                  )}
                </div>

                {/* Tier info card */}
                <div className="rounded-xl border border-border/40 bg-gradient-to-br from-muted/30 to-muted/10 p-4 space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    {isUltra ? (
                      <>
                        <div className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center">
                          <Sparkles className="h-4 w-4 text-indigo-500" />
                        </div>
                        <span>Ultra — Claude Sonnet 4.6</span>
                      </>
                    ) : (
                      <>
                        <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
                          <Zap className="h-4 w-4 text-amber-500" />
                        </div>
                        <span>{tier === "pro" ? "Pro" : "Free"} — Groq</span>
                      </>
                    )}
                  </div>
                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    {[
                      { label: "Flashcards", value: isUltra ? "50+ cards" : tier === "pro" ? "25 cards" : "15 cards" },
                      { label: "Quiz questions", value: isUltra ? "50+ Qs" : tier === "pro" ? "25 Qs" : "15 Qs" },
                      { label: "Interview Qs", value: isUltra ? "50+ Qs" : tier === "pro" ? "25 Qs" : "15 Qs" },
                      { label: "Content limit", value: isUltra ? "24k tokens" : "12k tokens" },
                    ].map((item) => (
                      <div key={item.label} className="flex justify-between">
                        <span>{item.label}</span>
                        <span className="font-medium text-foreground">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Right: AI output tabs (3/5 width) ── */}
          <div
            className={cn(
              "transition-all duration-300",
              isNoteCollapsed ? "col-span-1 w-full" : "lg:col-span-3"
            )}
          >
            {/* Show note banner when collapsed */}
            {isNoteCollapsed && (
              <div className="flex items-center justify-between mb-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsNoteCollapsed(false)}
                  className="gap-1.5 text-xs h-8 shadow-sm border-dashed hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  <PanelLeftOpen className="h-3.5 w-3.5 text-indigo-500" />
                  <span>
                    Expand Source Note ({charCount.toLocaleString()} chars · {wordCount.toLocaleString()} words)
                  </span>
                </Button>
              </div>
            )}

            {/* Tabs panel */}
            <div className="rounded-2xl border border-border/40 bg-card overflow-hidden shadow-sm">
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabId)}>
                {/* Tab bar */}
                <div className="border-b border-border/40 bg-muted/20 px-4 pt-3">
                  <TabsList className="w-full bg-transparent gap-1 h-auto flex-wrap justify-start">
                    {TABS.map((tab) => (
                      <TabsTrigger
                        key={tab.id}
                        value={tab.id}
                        className={cn(
                          "gap-1.5 rounded-t-lg rounded-b-none border-b-2 border-transparent pb-2.5 pt-1.5 px-3 text-sm font-medium transition-all",
                          "data-[state=active]:border-indigo-500 data-[state=active]:text-indigo-600 dark:data-[state=active]:text-indigo-400",
                          "data-[state=active]:bg-transparent data-[state=active]:shadow-none",
                          "hover:text-foreground"
                        )}
                      >
                        <span>{tab.emoji}</span>
                        <span className="hidden sm:inline">{tab.label}</span>
                        {content[tab.id] && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ml-0.5" />
                        )}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>

                {TABS.map((tab) => {
                  const tabContent = content[tab.id];
                  const isRegenerating =
                    regenerateMutation.isPending && regenerateMutation.variables === tab.id;

                  return (
                    <TabsContent key={tab.id} value={tab.id} className="mt-0 p-5">
                      {/* Tab action bar */}
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{tab.emoji}</span>
                          <span className="font-semibold">{tab.label}</span>
                          {tabContent && (
                            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle className="h-3 w-3" /> Ready
                            </span>
                          )}
                        </div>
                        {tabContent && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => regenerateMutation.mutate(tab.id)}
                            disabled={isRegenerating || !hasContent}
                            className="gap-1.5 text-xs h-7"
                          >
                            {isRegenerating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                            Regenerate
                          </Button>
                        )}
                      </div>

                      <AnimatePresence mode="wait">
                        {/* Generating state */}
                        {(isGenerating || isRegenerating) && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex flex-col items-center justify-center py-20 gap-4"
                          >
                            <div className="relative">
                              <div className="absolute inset-0 rounded-full bg-indigo-500/20 blur-xl animate-pulse" />
                              <Wand2 className="relative h-10 w-10 text-indigo-500" />
                            </div>
                            <div className="text-center">
                              <p className="font-medium">Generating {tab.label}...</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {isUltra
                                  ? "Claude Sonnet is analyzing your content"
                                  : "AI is analyzing your content"}
                              </p>
                            </div>
                          </motion.div>
                        )}

                        {/* Empty state */}
                        {!isGenerating && !isRegenerating && !tabContent && (
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="flex flex-col items-center justify-center py-20 gap-4 text-center"
                          >
                            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/40 dark:to-purple-950/40 flex items-center justify-center border border-border/40">
                              <span className="text-4xl">{tab.emoji}</span>
                            </div>
                            <div className="max-w-xs">
                              <p className="font-semibold text-lg">No {tab.label} Yet</p>
                              <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                                {hasContent
                                  ? `Click "Generate All" to create ${tab.label.toLowerCase()}, or generate this tab individually.`
                                  : "Add source content (at least 100 characters) first, then generate learning materials."}
                              </p>
                            </div>
                            {hasContent && (
                              <Button
                                onClick={() => regenerateMutation.mutate(tab.id)}
                                variant="outline"
                                size="sm"
                                className="gap-1.5 border-indigo-300 dark:border-indigo-700 hover:border-indigo-500 hover:text-indigo-600"
                              >
                                <Wand2 className="h-4 w-4" /> Generate {tab.label}
                              </Button>
                            )}
                          </motion.div>
                        )}

                        {/* Content */}
                        {!isGenerating && !isRegenerating && tabContent && (
                          <motion.div
                            key={tab.id + "-content"}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.25 }}
                          >
                            {tab.id === "flashcards" && <FlashcardViewer data={tabContent} />}
                            {tab.id === "quiz" && <QuizViewer data={tabContent} />}
                            {tab.id === "interview_questions" && (
                              <InterviewQuestionsViewer data={tabContent} />
                            )}
                            {tab.id === "mind_map" && <MindMapViewer data={tabContent} />}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </TabsContent>
                  );
                })}
              </Tabs>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
