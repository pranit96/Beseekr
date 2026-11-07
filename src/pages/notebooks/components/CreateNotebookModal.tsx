// src/pages/notebooks/components/CreateNotebookModal.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Modal for creating a new notebook.
// Supports file upload (PDF, Word, JSON, TXT), URL scraping, text, and JSON.
// Redesigned with wider modal, better dropzone, and cleaner tab design.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Link, Code, UploadCloud, Loader2, FileCheck, X, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

const schema = z.object({
  title: z.string().max(200, "Max 200 chars").optional().or(z.literal("")),
  description: z.string().max(1000).optional(),
  source_text: z.string().max(50000).optional(),
  source_url: z.string().url("Must be a valid URL").optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onClose: () => void;
  onCreate: (data: {
    title: string;
    description?: string;
    source_type: string;
    source_text?: string;
    source_url?: string;
  }) => Promise<any>;
}

export function CreateNotebookModal({ open, onClose, onCreate }: Props) {
  const [sourceTab, setSourceTab] = useState<"file" | "text" | "url" | "json">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const handleClose = () => {
    reset();
    setSelectedFile(null);
    setSourceTab("file");
    setIsDragging(false);
    onClose();
  };

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 10MB on the free tier render.",
        variant: "destructive",
      });
      return;
    }
    setSelectedFile(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files?.[0]);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files?.[0]);
  };

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      if (sourceTab === "file") {
        if (!selectedFile) {
          toast({
            title: "Please choose a file",
            description: "Select a PDF, DOCX, TXT, or JSON file to upload.",
            variant: "destructive",
          });
          setLoading(false);
          return;
        }

        const formData = new FormData();
        formData.append("file", selectedFile);
        if (values.title?.trim()) formData.append("title", values.title.trim());
        if (values.description?.trim()) formData.append("description", values.description.trim());

        const res = await apiClient.uploadNotebookDocument(formData);
        if (res?.success) {
          toast({
            title: "Document processed!",
            description: "Notebook created and text extracted successfully.",
          });
          handleClose();
          await onCreate(res.data);
          return;
        } else {
          throw new Error(res?.error || "Upload failed");
        }
      }

      const title =
        values.title?.trim() || (sourceTab === "url" ? "Article Notebook" : "New Notebook");
      await onCreate({
        title,
        description: values.description,
        source_type: sourceTab,
        source_text: sourceTab !== "url" ? values.source_text : undefined,
        source_url: sourceTab === "url" ? values.source_url : undefined,
      });
      handleClose();
    } catch (err: any) {
      toast({
        title: "Failed to create notebook",
        description: err.message || "An error occurred",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <DialogTitle className="text-lg">Create New Notebook</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                Import articles, documents, JSON, or paste text. AI generates flashcards, quizzes,
                interview questions, and a mind map.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 pt-1">
          {/* Title + Description row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="title" className="text-sm font-medium">
                Title{" "}
                <span className="text-muted-foreground font-normal text-xs">(optional)</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g. System Design Principles"
                {...register("title")}
                className={cn(errors.title && "border-red-500")}
              />
              {errors.title && <p className="text-xs text-red-500">{errors.title.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-sm font-medium">
                Description{" "}
                <span className="text-muted-foreground font-normal text-xs">(optional)</span>
              </Label>
              <Input
                id="description"
                placeholder="Brief context or goals"
                {...register("description")}
              />
            </div>
          </div>

          {/* Source content tabs */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Source Content *</Label>
            <Tabs value={sourceTab} onValueChange={(v) => setSourceTab(v as any)}>
              {/* Tab list */}
              <TabsList className="w-full grid grid-cols-4 h-9 bg-muted/50 border border-border/40 p-1 rounded-xl">
                <TabsTrigger
                  value="file"
                  className="gap-1.5 text-xs rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Document</span>
                </TabsTrigger>
                <TabsTrigger
                  value="url"
                  className="gap-1.5 text-xs rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm"
                >
                  <Link className="h-3.5 w-3.5" />
                  <span>URL</span>
                </TabsTrigger>
                <TabsTrigger
                  value="text"
                  className="gap-1.5 text-xs rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Paste Text</span>
                </TabsTrigger>
                <TabsTrigger
                  value="json"
                  className="gap-1.5 text-xs rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm"
                >
                  <Code className="h-3.5 w-3.5" />
                  <span>JSON</span>
                </TabsTrigger>
              </TabsList>

              {/* File upload tab */}
              <TabsContent value="file" className="mt-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf,.docx,.doc,.txt,.json,.md"
                  className="hidden"
                />
                {!selectedFile ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={cn(
                      "border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200",
                      isDragging
                        ? "border-indigo-500 bg-indigo-500/5 scale-[1.01]"
                        : "border-border hover:border-indigo-400 hover:bg-muted/30"
                    )}
                  >
                    <div className="flex flex-col items-center gap-3">
                      <div
                        className={cn(
                          "w-14 h-14 rounded-2xl flex items-center justify-center transition-colors",
                          isDragging
                            ? "bg-indigo-100 dark:bg-indigo-900/40"
                            : "bg-muted"
                        )}
                      >
                        <UploadCloud
                          className={cn(
                            "h-7 w-7 transition-colors",
                            isDragging ? "text-indigo-500" : "text-muted-foreground"
                          )}
                        />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">
                          {isDragging ? "Drop it here!" : "Drag & drop or click to upload"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          PDF, DOCX, TXT, JSON, MD · Max 10 MB
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="border border-border/40 rounded-xl p-4 flex items-center justify-between bg-muted/20">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 flex items-center justify-center">
                        <FileCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold truncate max-w-[300px]">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {(selectedFile.size / 1024 / 1024).toFixed(2)} MB · Ready to extract
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedFile(null)}
                      className="h-8 w-8 p-0 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </TabsContent>

              {/* URL tab */}
              <TabsContent value="url" className="mt-3 space-y-2">
                <Input
                  type="url"
                  placeholder="https://example.com/article-or-documentation"
                  {...register("source_url")}
                  className={cn(errors.source_url && "border-red-500")}
                />
                {errors.source_url && (
                  <p className="text-xs text-red-500">{errors.source_url.message}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  ✨ The backend automatically fetches and extracts the clean article content from this URL.
                </p>
              </TabsContent>

              {/* Paste text tab */}
              <TabsContent value="text" className="mt-3">
                <Textarea
                  placeholder="Paste your notes, article, documentation, or lecture material here..."
                  className="min-h-[180px] resize-y text-sm"
                  {...register("source_text")}
                />
                <p className="text-xs text-muted-foreground mt-1.5">
                  Minimum 100 characters for high-quality AI analysis
                </p>
              </TabsContent>

              {/* JSON tab */}
              <TabsContent value="json" className="mt-3">
                <Textarea
                  placeholder={'Paste JSON data here. Example: [{"key": "value"}]'}
                  className="min-h-[180px] resize-y font-mono text-xs"
                  {...register("source_text")}
                />
                <p className="text-xs text-muted-foreground mt-1.5">
                  Structured JSON data will be parsed and synthesized
                </p>
              </TabsContent>
            </Tabs>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2 border-t border-border/40">
            <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white border-0"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {sourceTab === "file" ? "Upload & Process" : "Create Notebook"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
