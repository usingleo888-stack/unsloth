// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { ChevronDownStandardIcon } from "@/lib/chevron-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { openLink } from "@/lib/open-link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n";
import type { InterpolationValues, TranslationKey } from "@/i18n";
import { subscribeToMcpServerMutationSettlements } from "./api/mcp-server-mutation-tracker";
import {
  type EditorMcpId,
  type McpBuiltinConfig,
  type McpServerConfig,
  installUnrealTools,
  listMcpBuiltins,
  testEditorMcp,
  updateEditorMcp,
  updateMcpServer,
} from "./api/mcp-servers-api";
import { EDITOR_MCP } from "./editor-mcp-catalog";
import { openInstallGuide } from "./mcp-install-guide";
import { useChatRuntimeStore } from "./stores/chat-runtime-store";

/** Epic's Unreal MCP can build a level but not save it; this installs Unsloth's save tools into the project. */
function UnrealToolsInstaller() {
  const t = useT();
  const [projectPath, setProjectPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function install() {
    setBusy(true);
    setResult(null);
    try {
      await installUnrealTools(projectPath.trim());
      setResult({ ok: true, text: t("mcpSetup.unrealTools.installed") });
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 border-t pt-3">
      <p>{t("mcpSetup.unrealTools.description")}</p>
      <Label htmlFor="unreal-tools-project">{t("mcpSetup.unrealTools.projectFolder")}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input id="unreal-tools-project" className="min-w-0 flex-1" value={projectPath} disabled={busy} placeholder={t("mcpSetup.common.projectFolderPlaceholder")} onChange={(event) => { setProjectPath(event.target.value); setResult(null); }} />
        <Button size="sm" variant="outline" disabled={busy || !projectPath.trim()} onClick={() => void install()}>{t("mcpSetup.unrealTools.install")}</Button>
      </div>
      {result && <p role={result.ok ? "status" : "alert"} className={`text-xs ${result.ok ? "" : "text-destructive"}`}>{result.text}</p>}
    </div>
  );
}

export function EditorMcpSetup({ editorId, servers, onBusyChange, onClose }: {
  editorId: EditorMcpId;
  servers: McpServerConfig[];
  onBusyChange: (busy: boolean) => void;
  onClose?: () => void;
}) {
  const t = useT();
  const copy = EDITOR_MCP[editorId];
  const editorT = (key: string, values?: InterpolationValues) =>
    t(`mcpSetup.editors.${editorId}.${key}` as TranslationKey, values);
  const stepKeys = editorId === "godot"
    ? ["step1", "step2", "step3"]
    : ["step1", "step2"];
  const steps = stepKeys.map((key) =>
    editorT(key, editorId === "unity" && key === "step1"
      ? { url: "https://github.com/CoplayDev/unity-mcp.git?path=/MCPForUnity#main" }
      : undefined),
  );
  const [config, setConfig] = useState<McpBuiltinConfig | null>(null);
  const [port, setPort] = useState("");
  const [projectPath, setProjectPath] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [connection, setConnection] = useState<"checking" | "ready" | "partial" | "failed" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const generation = useRef(0);
  const busyRef = useRef(false);
  const initialized = useRef(false);
  const mounted = useRef(false);

  const refresh = useCallback(async (wait = true) => {
    const current = ++generation.current;
    try {
      const rows = await listMcpBuiltins(wait, editorId);
      if (generation.current !== current) return;
      const row = rows.find((item) => item.builtin_id === editorId);
      if (!row) throw new Error(t("mcpSetup.common.builtinUnavailable", { name: copy.name }));
      setConfig(row);
      setLoadError(null);
      if (!initialized.current) {
        initialized.current = true;
        setPort(String(row.port));
        setProjectPath(row.project_path ?? "");
      }
    } catch (err) {
      if (generation.current === current) setLoadError(err instanceof Error ? err.message : String(err));
    }
  }, [editorId, copy.name, t]);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void refresh(); });
    const unsubscribe = subscribeToMcpServerMutationSettlements(() => void refresh(false));
    return () => {
      cancelled = true;
      mounted.current = false;
      unsubscribe();
      generation.current += 1;
      onBusyChange(false);
    };
  }, [refresh, onBusyChange]);

  const validPort = /^\d+$/.test(port) && Number(port) >= 1 && Number(port) <= 65535;
  const ready = copy.noPort || validPort;
  const locked = busy;
  const duplicate = servers.some((server) => !server.builtin_id && copy.duplicate.test(`${server.display_name} ${server.url}`));

  async function act(action: "test" | "save" | "enable" | "disable") {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    onBusyChange(true);
    setError(null);
    setMessage(null);
    setConnection(action === "test" ? "checking" : null);
    try {
      const settings = { port: copy.noPort ? null : Number(port), project_path: projectPath.trim() };
      if (action === "test") {
        const result = await testEditorMcp(editorId, { ...settings, consent });
        if (!mounted.current) return;
        if (!result.ok) throw new Error(result.error ?? t("mcpSetup.common.connectionFailedFallback"));
        setConnection(result.editor_ready ? "ready" : "partial");
        setMessage(t("mcpSetup.common.connectedTools", {
          count: result.tool_count,
          status: result.editor_ready
            ? t("mcpSetup.common.ready")
            : result.editor_error ?? t("mcpSetup.common.notConnectedSetupHelp", { name: copy.name }),
        }));
      } else if (action === "disable" && config?.server_id) {
        await updateMcpServer(config.server_id, { isEnabled: false });
        if (!mounted.current) return;
        setMessage(t("mcpSetup.common.toolsDisabledKeepOpen", { name: copy.name }));
      } else {
        const updated = await updateEditorMcp(editorId, { ...settings, is_enabled: action === "enable", consent });
        if (!mounted.current) return;
        if (updated.is_enabled) useChatRuntimeStore.getState().setMcpEnabledForChat(true);
        setConfig(updated);
        setMessage(updated.is_enabled
          ? t("mcpSetup.editor.enabledForChat", { name: copy.name })
          : t("mcpSetup.common.settingsSavedDisabled", { name: copy.name }));
      }
    } catch (err) {
      if (mounted.current && action === "test") setConnection("failed");
      if (mounted.current) setError(err instanceof Error ? err.message : String(err));
    } finally {
      busyRef.current = false;
      if (mounted.current) {
        setBusy(false);
        onBusyChange(false);
      }
    }
  }

  const portInput = (
    <div className="space-y-1">
      <Label htmlFor={`${editorId}-mcp-port`}>{t("mcpSetup.common.port")}</Label>
      <Input id={`${editorId}-mcp-port`} inputMode="numeric" value={port} disabled={locked || !config} onChange={(event) => { setPort(event.target.value); setMessage(null); setConnection(null); }} />
    </div>
  );

  return (
    <section className="space-y-4 rounded-xl border p-4" aria-label={t("mcpSetup.common.sectionLabel", { name: copy.name })}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-medium">{copy.name}</h3>
          {connection && (
            <span role="status" className={`inline-flex items-center gap-1.5 text-xs ${
              connection === "ready" ? "text-emerald-600 dark:text-emerald-400"
                : connection === "partial" ? "text-amber-600 dark:text-amber-400"
                  : connection === "failed" ? "text-destructive" : "text-muted-foreground"
            }`}>
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-full bg-current ${connection === "checking" ? "motion-safe:animate-pulse" : ""}`} />
              {connection === "ready" ? t("mcpSetup.common.connected")
                : connection === "partial" ? t("mcpSetup.common.mcpOnly")
                  : connection === "failed" ? t("mcpSetup.common.connectionFailed") : t("mcpSetup.common.testing")}
            </span>
          )}
        </div>
        <span className="text-xs text-muted-foreground">
          {!config ? t("mcpSetup.common.loading") : config.is_enabled ? t("mcpSetup.common.enabled") : !config.available ? t("mcpSetup.common.unavailable") : t("mcpSetup.common.disabled")}
        </span>
      </div>
      {!config?.is_enabled && <p className="text-sm leading-relaxed text-muted-foreground">
        {t("mcpSetup.editor.description", { name: copy.name })}
      </p>}
      {config?.installed === false && !config.is_enabled && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs leading-relaxed text-muted-foreground">{t("mcpSetup.editor.notFound", { name: copy.name })}</p>
          <Button size="sm" variant="outline" disabled={locked} onClick={() => openInstallGuide(copy.guide, onClose)}>{t("mcpSetup.common.guide")}</Button>
        </div>
      )}
      {duplicate && <p className="text-xs leading-relaxed text-amber-600">{t("mcpSetup.editor.duplicateServer", { name: copy.name })}</p>}
      {copy.sandboxWarning && (
        <p
          id={`${editorId}-mcp-sandbox-warning`}
          className="text-xs leading-relaxed text-amber-700 dark:text-amber-400"
        >
          {t("settings.sandbox.editorMcpWarning", { name: copy.name })}
        </p>
      )}
      {config && !config.is_enabled && (
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${editorId}-mcp-consent`}
            aria-describedby={copy.sandboxWarning ? `${editorId}-mcp-sandbox-warning` : undefined}
            className="mt-0.5"
            checked={consent}
            disabled={locked}
            onCheckedChange={(checked) => setConsent(checked === true)}
          />
          <Label htmlFor={`${editorId}-mcp-consent`} className="text-xs font-normal leading-relaxed">{editorT("consent")}</Label>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {config && !config.is_enabled && (
          <Button size="sm" disabled={locked || !config.available || !ready || !consent} onClick={() => void act("enable")}>{t("mcpSetup.common.enable", { name: copy.name })}</Button>
        )}
        <Button size="sm" variant="outline" disabled={locked || !config?.available || !ready || (!config.is_enabled && !consent)} onClick={() => void act("test")}>{t("mcpSetup.common.testConnection")}</Button>
        {config?.is_enabled && <Button size="sm" variant="outline" disabled={locked} onClick={() => void act("disable")}>{t("mcpSetup.common.disable")}</Button>}
        {busy && <span role="status" className="inline-flex items-center gap-2 text-xs text-muted-foreground"><Spinner />{t("mcpSetup.common.checking")}</span>}
      </div>
      <Collapsible className="border-t pt-3">
        <CollapsibleTrigger className="group flex items-center gap-1 rounded-full py-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {config?.server_id ? t("mcpSetup.common.setupHelp") : t("mcpSetup.editor.setUp", { name: copy.name })}
          <HugeiconsIcon icon={ChevronDownStandardIcon} aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </CollapsibleTrigger>
        <CollapsibleContent className="[--duration:200ms] motion-reduce:animate-none">
        <div className="space-y-4 pt-4 text-sm leading-relaxed text-muted-foreground">
          <p>{t("mcpSetup.common.runOnBackend", { name: copy.name })}</p>
          <Button size="sm" variant="outline" onClick={() => openLink(copy.link.url)}>{editorT("linkLabel")}</Button>
          <ol className="list-decimal space-y-3 pl-5">
            {steps.map((step, index) => <li key={index}>{step}</li>)}
          </ol>
          <p>{t("mcpSetup.common.setupKeepOpen", { name: copy.name })}</p>
          {copy.installTools && <UnrealToolsInstaller />}
        </div>
        </CollapsibleContent>
      </Collapsible>

      <Collapsible className="border-t pt-3">
        <CollapsibleTrigger className="group flex w-full items-center justify-between rounded-full py-1 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {t("mcpSetup.common.advancedSettings")}
          <HugeiconsIcon icon={ChevronDownStandardIcon} aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </CollapsibleTrigger>
        <CollapsibleContent className="[--duration:200ms] motion-reduce:animate-none">
        <div className="space-y-4 pt-4">
          <p className="text-xs leading-relaxed text-muted-foreground">{copy.noPort ? "" : `${t("mcpSetup.common.loopbackOnly")} `}{editorT("portHint")}</p>
          {!copy.noPort && <div className="grid gap-3 sm:grid-cols-[100px_1fr]">{portInput}</div>}
          {copy.projectField && (
            <div className="space-y-1">
              <Label htmlFor={`${editorId}-mcp-project`}>{t("mcpSetup.common.engineWireProjectFolder")}</Label>
              <Input id={`${editorId}-mcp-project`} value={projectPath} disabled={locked || !config} placeholder={t("mcpSetup.common.projectFolderPlaceholder")} onChange={(event) => { setProjectPath(event.target.value); setMessage(null); setConnection(null); }} />
            </div>
          )}
          <Button size="sm" variant="outline" disabled={locked || !config || !ready} onClick={() => void act("save")}>{t("mcpSetup.common.saveAndDisable")}</Button>
        </div>
        </CollapsibleContent>
      </Collapsible>
      {config?.unavailable_reason && <p className="text-xs text-muted-foreground">{config.unavailable_reason}</p>}
      {message && <p role="status" className="text-xs">{message}</p>}
      {(error || loadError) && <div role="alert" className="text-xs text-destructive">{error || loadError}{loadError && <Button size="sm" variant="ghost" onClick={() => void refresh()}>{t("mcpSetup.common.retry")}</Button>}</div>}
    </section>
  );
}
