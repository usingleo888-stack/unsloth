import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
// SPDX-License-Identifier: AGPL-3.0-only
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createNavigationNonce } from "@/lib/navigation-nonce";
import { authFetch } from "@/features/auth";
import { refreshContextUsage, useChatRuntimeStore } from "@/features/chat";
import { listChatProjects } from "@/features/chat/api/chat-api";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import {
  type LearnedMemory,
  requestLearnedMemory as requestMemory,
} from "../api/learned-memory";
import { useT } from "@/i18n";
import { useSettingsDialogStore } from "../stores/settings-dialog-store";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

type MemoryDraft = { kind: "new" | "edit"; key: string; value: string };

function newMemoryDraft(): MemoryDraft {
  return {
    kind: "new",
    key: `note_${createNavigationNonce()
      .replace(/[^a-z0-9_]/gi, "")
      .toLowerCase()
      .slice(0, 59)}`,
    value: "",
  };
}
export function LearnedMemorySection() {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const scrollTarget = useSettingsDialogStore((state) => state.scrollTarget);
  useEffect(() => {
    if (scrollTarget !== "chat-memory") return;
    const frame = requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      useSettingsDialogStore.getState().consumeScrollTarget("chat-memory");
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollTarget]);
  const threadId = useChatRuntimeStore((state) => state.activeThreadId);
  const incognito = useChatRuntimeStore((state) => state.incognito);
  const memoryScopeRequested = useSettingsDialogStore(
    (state) => state.memoryScopeRequested,
  );
  const [projectId, setProjectId] = useState(memoryScopeRequested?.projectId ?? "");
  useEffect(() => {
    if (!memoryScopeRequested) return;
    setProjectId(memoryScopeRequested.projectId ?? "");
    useSettingsDialogStore.getState().consumeMemoryScopeRequest();
  }, [memoryScopeRequested]);
  const [projects, setProjects] = useState<
    Awaited<ReturnType<typeof listChatProjects>>
  >([]);
  useEffect(() => {
    void listChatProjects()
      .then(setProjects)
      .catch(() => {});
  }, []);
  return (
    <div ref={ref}>
      <SettingsSection
        title={t("settings.learnedMemory.title")}
        description={t("settings.learnedMemory.description")}
      >
        <MemoryEditor
          key={`${projectId}:${threadId}:${incognito}`}
          projectId={projectId}
          threadId={incognito ? undefined : (threadId ?? undefined)}
          scopeControl={
            <Select
              value={projectId || "personal"}
              onValueChange={(value) =>
                setProjectId(value === "personal" ? "" : value)
              }
            >
              <SelectTrigger aria-label={t("settings.learnedMemory.scope")} className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="personal">{t("settings.learnedMemory.personalScope")}</SelectItem>
                {projects.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>{t("settings.learnedMemory.scopeProjects")}</SelectLabel>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
              </SelectContent>
            </Select>
          }
        />
      </SettingsSection>
    </div>
  );
}

function MemoryEditor({
  projectId,
  threadId,
  scopeControl,
}: { projectId: string; threadId?: string; scopeControl: ReactNode }) {
  const t = useT();
  const factId = useId();
  const [memory, setMemory] = useState<LearnedMemory | null>(null);
  const [draft, setDraft] = useState(newMemoryDraft);
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [omitted, setOmitted] = useState(0);
  const contextLength = useChatRuntimeStore(
    (state) => state.loadedContextLength ?? 4096,
  );
  const query = new URLSearchParams({
    ...(projectId ? { project_id: projectId } : {}),
    ...(threadId ? { thread_id: threadId } : {}),
  }).toString();
  useEffect(() => {
    let cancelled = false;
    void requestMemory(query)
      .then((result) => {
        if (!cancelled) setMemory(result);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(String(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [query]);
  useEffect(() => {
    let cancelled = false;
    setOmitted(0);
    if (threadId && memory?.enabled && memory.thread_enabled)
      void authFetch(
        `/api/chat/memory-context?${new URLSearchParams({
          thread_id: threadId,
          context_length: String(contextLength),
        })}`,
      )
        .then((response) => response.json())
        .then((body: unknown) => {
          if (
            !cancelled &&
            typeof body === "object" &&
            body !== null &&
            "omitted" in body &&
            typeof body.omitted === "number"
          )
            setOmitted(body.omitted);
        })
        .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    threadId,
    contextLength,
    memory?.enabled,
    memory?.thread_enabled,
    memory?.revision,
  ]);
  async function save(patch: object) {
    if (!memory || busy) return false;
    setBusy(true);
    setError("");
    try {
      setMemory(
        await requestMemory(query, { revision: memory.revision, ...patch }),
      );
      void refreshContextUsage({ invalidate: true });
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      try {
        setMemory(await requestMemory(query));
      } catch {
        /* Keep the last readable state. */
      }
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function saveDraft() {
    if (await save({ key: draft.key, value: draft.value })) {
      setDraft(newMemoryDraft());
    }
  }
  async function deleteMemory(key: string) {
    if ((await save({ key, value: null })) && key === draft.key) {
      setDraft(newMemoryDraft());
    }
  }
  const count = Object.keys(memory?.entries ?? {}).length;
  return (
    <div className="flex flex-col">
      <SettingsRow
        label={t("settings.learnedMemory.useMemory")}
        description={t("settings.learnedMemory.useMemoryDescription")}
      >
        <Switch
          aria-label={t("settings.learnedMemory.useMemory")}
          disabled={!memory || busy}
          checked={memory?.enabled ?? false}
          onCheckedChange={(enabled) => void save({ enabled })}
        />
      </SettingsRow>
      {threadId && (
        <SettingsRow
          label={t("settings.learnedMemory.useInChat")}
          description={t("settings.learnedMemory.useInChatDescription")}
        >
          <Switch
            aria-label={t("settings.learnedMemory.useInChat")}
            disabled={!memory?.enabled || busy}
            checked={Boolean(memory?.enabled && memory.thread_enabled)}
            onCheckedChange={(threadEnabled) =>
              void save({ thread_enabled: threadEnabled })
            }
          />
        </SettingsRow>
      )}
      <SettingsRow
        label={t("settings.learnedMemory.scope")}
        description={
          projectId
            ? t("settings.learnedMemory.projectScopeDescription")
            : t("settings.learnedMemory.personalScopeDescription")
        }
      >
        {scopeControl}
      </SettingsRow>
      {omitted > 0 && (
        <p aria-live="polite" className="text-xs">
          {t("settings.learnedMemory.omitted", { count: omitted })}
        </p>
      )}
      {memory &&
        Object.entries(memory.entries).map(([entryKey, entry]) => (
          <div
            key={entryKey}
            className="flex flex-wrap items-start gap-2 border-b border-border/60 py-3"
          >
            <div className="min-w-0 flex-1 basis-48">
              <p className="whitespace-pre-wrap break-words text-sm">
                {entry.value}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setDraft({ kind: "edit", key: entryKey, value: entry.value });
                document.getElementById(factId)?.focus();
              }}
            >
              {t("settings.learnedMemory.editAction")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => void deleteMemory(entryKey)}
            >
              {t("common.delete")}
            </Button>
          </div>
        ))}
      {memory && count === 0 && (
        <p className="py-3 text-xs text-muted-foreground">
          {projectId
            ? t("settings.learnedMemory.projectEmpty")
            : t("settings.learnedMemory.personalEmpty")}{" "}{t("settings.learnedMemory.emptyHint")}
        </p>
      )}
      <div className="flex flex-col gap-2 py-3">
        <label htmlFor={factId} className="text-sm font-medium">
          {draft.kind === "edit"
            ? t("settings.learnedMemory.editMemory")
            : t("settings.learnedMemory.whatToRemember")}
        </label>
        <Textarea
          id={factId}
          fieldSizing="fixed"
          rows={3}
          className="max-h-[calc(240px*var(--ui-space-scale,1))] resize-y text-sm md:text-sm"
          placeholder={
            projectId
              ? t("settings.learnedMemory.projectExample")
              : t("settings.learnedMemory.personalExample")
          }
          value={draft.value}
          disabled={!memory || busy}
          onChange={(event) =>
            setDraft({ ...draft, value: event.target.value })
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className="text-xs tabular-nums text-muted-foreground">
            {count === 1
              ? t("settings.learnedMemory.memoryCountOne")
              : t("settings.learnedMemory.memoryCount", { count })}
            {memory && count > 0
              ? ` · ${t("settings.learnedMemory.capacity", {
                  percent: Math.round((memory.used_bytes / memory.max_bytes) * 100),
                })}`
              : ""}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {(draft.kind === "edit" || draft.value) && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => setDraft(newMemoryDraft())}
              >
                {t("common.cancel")}
              </Button>
            )}
            <Button
              variant="outline"
              disabled={!memory || busy || !draft.value.trim()}
              onClick={() => void saveDraft()}
            >
              {busy
                ? t("settings.learnedMemory.saving")
                : draft.kind === "edit"
                  ? t("settings.learnedMemory.saveChanges")
                  : t("settings.learnedMemory.addMemory")}
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {memory && !memory.enabled
            ? t("settings.learnedMemory.disabled")
            : ""}{" "}
          {t("settings.learnedMemory.retention")}
        </p>
        {count > 0 && (
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => setConfirmClear(true)}
            >
              {t("settings.learnedMemory.deleteAll")}
            </Button>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t(projectId
                ? "settings.learnedMemory.deleteAllProjectTitle"
                : "settings.learnedMemory.deleteAllPersonalTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(projectId
                ? "settings.learnedMemory.deleteAllProjectDescription"
                : "settings.learnedMemory.deleteAllPersonalDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                void save({ clear: true }).then((saved) => {
                  if (saved) setDraft(newMemoryDraft());
                });
              }}
            >
              {t("settings.learnedMemory.deleteAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
