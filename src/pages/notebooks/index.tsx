// src/pages/notebooks/index.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Notebooks list page — shows all user notebooks, allows creating new ones.
// Redesigned with premium dark-first aesthetic.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, BookOpen, Search, Loader2, Sparkles, Brain, CreditCard, HelpCircle, Map } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { NotebookCard } from "./components/NotebookCard";
import { CreateNotebookModal } from "./components/CreateNotebookModal";
import { useNavigate } from "react-router-dom";

const FEATURE_CARDS = [
  {
    emoji: "🃏",
    icon: CreditCard,
    label: "Flashcards",
    desc: "Active recall cards to cement knowledge",
    color: "from-indigo-500/10 to-indigo-500/5 border-indigo-500/20",
    iconColor: "text-indigo-500",
  },
  {
    emoji: "📝",
    icon: HelpCircle,
    label: "Quizzes",
    desc: "Multiple choice questions with explanations",
    color: "from-cyan-500/10 to-cyan-500/5 border-cyan-500/20",
    iconColor: "text-cyan-500",
  },
  {
    emoji: "💼",
    icon: Brain,
    label: "Interview Prep",
    desc: "Curated interview Q&A from your content",
    color: "from-violet-500/10 to-violet-500/5 border-violet-500/20",
    iconColor: "text-violet-500",
  },
  {
    emoji: "🗺️",
    icon: Map,
    label: "Mind Maps",
    desc: "Visual knowledge graphs with branches",
    color: "from-emerald-500/10 to-emerald-500/5 border-emerald-500/20",
    iconColor: "text-emerald-500",
  },
];

export default function NotebooksPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["notebooks", search],
    queryFn: () => apiClient.listNotebooks({ search: search || undefined, limit: 50 }),
    staleTime: 30_000,
  });

  const notebooks = data?.data?.notebooks || [];

  const createMutation = useMutation({
    mutationFn: (payload: any) => apiClient.createNotebook(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["notebooks"] });
      toast({ title: "Notebook created!", description: "Add content and generate learning materials." });
      if (res?.data?.id) navigate(`/notebooks/${res.data.id}`);
    },
    onError: (err: any) => {
      toast({ title: "Failed to create", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteNotebook(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notebooks"] });
      toast({ title: "Notebook deleted" });
    },
    onError: (err: any) => {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    },
  });

  const handleCreate = useCallback(
    async (data: any) => {
      await createMutation.mutateAsync(data);
    },
    [createMutation]
  );

  const tier = user?.tier || "free";
  const isUltra = tier === "ultra";

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* ── Top bar ── */}
      <div className="sticky top-[56px] z-[5] bg-background/90 backdrop-blur-sm border-b border-border/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 border border-indigo-500/20">
              <BookOpen className="h-4 w-4 text-indigo-500" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-none">Notebooks</h1>
              <p className="text-xs text-muted-foreground leading-none mt-0.5">
                AI-powered learning from any content
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isUltra && (
              <div className="hidden sm:flex items-center gap-1.5 text-xs bg-gradient-to-r from-indigo-500/10 to-violet-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-full font-medium">
                <Sparkles className="h-3 w-3" />
                Claude Sonnet 4.6
              </div>
            )}
            {(notebooks.length > 0 || search) && (
              <div className="relative hidden sm:block">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search notebooks..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-8 w-48 text-xs"
                />
              </div>
            )}
            <Button
              onClick={() => setCreateOpen(true)}
              size="sm"
              className="gap-1.5 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white border-0"
            >
              <Plus className="h-4 w-4" /> New Notebook
            </Button>
          </div>
        </div>
      </div>

      {/* ── Main content ── */}
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {/* Loading state */}
        {isLoading && (
          <div className="flex justify-center py-24">
            <div className="flex flex-col items-center gap-3">
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-indigo-500/20 blur-xl animate-pulse" />
                <Loader2 className="relative h-7 w-7 animate-spin text-indigo-500" />
              </div>
              <p className="text-sm text-muted-foreground">Loading notebooks...</p>
            </div>
          </div>
        )}

        {/* Empty hero — no notebooks, no search */}
        {!isLoading && notebooks.length === 0 && !search && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-center py-16 space-y-10"
          >
            {/* Icon */}
            <div className="flex items-center justify-center">
              <div className="relative">
                <div className="absolute inset-0 rounded-3xl bg-indigo-500/20 blur-2xl" />
                <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 flex items-center justify-center shadow-2xl shadow-indigo-500/30">
                  <BookOpen className="h-12 w-12 text-white" />
                </div>
              </div>
            </div>

            {/* Headline */}
            <div className="space-y-3">
              <h2 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-indigo-500 to-violet-600 bg-clip-text text-transparent">
                Turn Any Content Into Mastery
              </h2>
              <p className="text-muted-foreground max-w-lg mx-auto text-base leading-relaxed">
                Paste articles, JSON, code docs, or lecture notes. Get AI-generated flashcards, quizzes,
                interview questions, and a visual mind map — instantly.
              </p>
            </div>

            {/* Feature cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
              {FEATURE_CARDS.map((item) => (
                <div
                  key={item.label}
                  className={`rounded-2xl border bg-gradient-to-br ${item.color} p-4 text-left space-y-2`}
                >
                  <div className="text-2xl">{item.emoji}</div>
                  <div className="font-semibold text-sm">{item.label}</div>
                  <div className="text-xs text-muted-foreground leading-snug">{item.desc}</div>
                </div>
              ))}
            </div>

            <Button
              onClick={() => setCreateOpen(true)}
              size="lg"
              className="gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white border-0 shadow-lg shadow-indigo-500/25 px-8"
            >
              <Plus className="h-5 w-5" /> Create Your First Notebook
            </Button>
          </motion.div>
        )}

        {/* Notebooks grid */}
        {!isLoading && (notebooks.length > 0 || search) && (
          <div className="space-y-6">
            {/* Mobile search + count */}
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-xs sm:hidden">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search notebooks..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              {notebooks.length > 0 && (
                <p className="text-sm text-muted-foreground shrink-0 ml-auto sm:ml-0">
                  {notebooks.length} notebook{notebooks.length !== 1 ? "s" : ""}
                </p>
              )}
            </div>

            <AnimatePresence mode="popLayout">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {notebooks.map((nb: any, i: number) => (
                  <NotebookCard
                    key={nb.id}
                    notebook={nb}
                    index={i}
                    onDelete={(id) => deleteMutation.mutate(id)}
                  />
                ))}
              </div>
            </AnimatePresence>

            {/* Empty search result */}
            {notebooks.length === 0 && search && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-16"
              >
                <Search className="h-12 w-12 mx-auto mb-3 text-muted-foreground/30" />
                <p className="font-medium text-muted-foreground">
                  No notebooks match "{search}"
                </p>
                <p className="text-sm text-muted-foreground/70 mt-1">
                  Try a different search term
                </p>
              </motion.div>
            )}
          </div>
        )}
      </div>

      <CreateNotebookModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
      />
    </div>
  );
}
