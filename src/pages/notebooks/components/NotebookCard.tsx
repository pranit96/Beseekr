// src/pages/notebooks/components/NotebookCard.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Notebook list card — premium redesign with colored top border per category,
// clean bg-card base, hover effects, status dot, and better typography.
// ─────────────────────────────────────────────────────────────────────────────
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import {
  BookOpen,
  FileText,
  Link as LinkIcon,
  Code,
  Loader2,
  AlertCircle,
  CheckCircle,
  Trash2,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Notebook {
  id: string;
  title: string;
  description?: string;
  source_type: string;
  tags: string[];
  status: "draft" | "processing" | "ready" | "error";
  created_at: string;
  updated_at: string;
}

interface Props {
  notebook: Notebook;
  onDelete: (id: string) => void;
  index?: number;
}

const SOURCE_ICON: Record<string, React.ReactNode> = {
  text: <FileText className="h-4 w-4" />,
  url: <LinkIcon className="h-4 w-4" />,
  json: <Code className="h-4 w-4" />,
  pdf: <FileText className="h-4 w-4" />,
  word: <FileText className="h-4 w-4" />,
  image: <FileText className="h-4 w-4" />,
};

const STATUS_CONFIG = {
  draft: {
    icon: <Clock className="h-3 w-3" />,
    label: "Draft",
    dot: "bg-gray-400",
    textClass: "text-gray-500 dark:text-gray-400",
  },
  processing: {
    icon: <Loader2 className="h-3 w-3 animate-spin" />,
    label: "Generating...",
    dot: "bg-blue-500 animate-pulse",
    textClass: "text-blue-500",
  },
  ready: {
    icon: <CheckCircle className="h-3 w-3" />,
    label: "Ready",
    dot: "bg-emerald-500",
    textClass: "text-emerald-500",
  },
  error: {
    icon: <AlertCircle className="h-3 w-3" />,
    label: "Error",
    dot: "bg-red-500",
    textClass: "text-red-500",
  },
};

// Top-border accent per card index — rotates through a palette
const TOP_BORDER_COLORS = [
  "before:bg-indigo-500",
  "before:bg-cyan-500",
  "before:bg-violet-500",
  "before:bg-emerald-500",
  "before:bg-amber-500",
  "before:bg-pink-500",
  "before:bg-blue-500",
  "before:bg-teal-500",
];

const SOURCE_TYPE_LABEL: Record<string, string> = {
  text: "Text",
  url: "Article",
  json: "JSON",
  pdf: "PDF",
  word: "Word",
  image: "Image",
  file: "File",
};

export function NotebookCard({ notebook, onDelete, index = 0 }: Props) {
  const status = STATUS_CONFIG[notebook.status] || STATUS_CONFIG.draft;
  const topBorderClass = TOP_BORDER_COLORS[index % TOP_BORDER_COLORS.length];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.04 }}
      className="group relative"
    >
      <Link to={`/notebooks/${notebook.id}`} className="block h-full">
        <div
          className={cn(
            "relative h-full rounded-2xl border border-border/40 bg-card overflow-hidden",
            "hover:border-indigo-400/60 dark:hover:border-indigo-500/40",
            "hover:shadow-lg hover:shadow-indigo-500/5",
            "transition-all duration-200 cursor-pointer",
            // Top accent bar via pseudo-element emulation using a real div inside
          )}
        >
          {/* Colored top accent bar */}
          <div
            className={cn(
              "absolute top-0 left-0 right-0 h-[3px] rounded-t-2xl",
              topBorderClass.replace("before:bg-", "bg-")
            )}
          />

          <div className="p-5 pt-6 flex flex-col gap-3 h-full">
            {/* Header */}
            <div className="flex items-start gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-muted border border-border/40 text-muted-foreground shrink-0">
                {SOURCE_ICON[notebook.source_type] || <BookOpen className="h-4 w-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-sm leading-snug line-clamp-2">
                  {notebook.title}
                </h3>
                {notebook.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                    {notebook.description}
                  </p>
                )}
              </div>
            </div>

            {/* Tags */}
            {notebook.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {notebook.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-full bg-muted border border-border/40 text-xs text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
                {notebook.tags.length > 3 && (
                  <span className="px-2 py-0.5 rounded-full bg-muted text-xs text-muted-foreground">
                    +{notebook.tags.length - 3}
                  </span>
                )}
              </div>
            )}

            {/* Footer */}
            <div className="mt-auto flex items-center justify-between pt-2 border-t border-border/30">
              {/* Status dot + label */}
              <div className={cn("flex items-center gap-1.5 text-xs font-medium", status.textClass)}>
                <span className={cn("w-1.5 h-1.5 rounded-full", status.dot)} />
                {status.label}
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="capitalize">
                  {SOURCE_TYPE_LABEL[notebook.source_type] || notebook.source_type}
                </span>
                <span>·</span>
                <span>
                  {formatDistanceToNow(new Date(notebook.updated_at), { addSuffix: true })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Link>

      {/* Delete button (appears on hover) */}
      <Button
        variant="ghost"
        size="sm"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDelete(notebook.id);
        }}
        className={cn(
          "absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity",
          "h-7 w-7 p-0 text-muted-foreground",
          "hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
        )}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </motion.div>
  );
}
