// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { useTimeFormat, withTimeFormat } from "@/lib/time-format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { copyToClipboard } from "@/lib/copy-to-clipboard";
import { openExternalLink } from "@/lib/open-link";
import { useEffect, useRef, useState } from "react";
import {
  cancelCodexOAuthFlow,
  completeCodexOAuth,
  disconnectCodexOAuth,
  getCodexOAuthFlow,
  startCodexOAuth,
  type CodexOAuthFlow,
  type ProviderAuthStatus,
} from "./api/providers-api";
import { SubscriptionConnectionSection } from "./subscription-connection-section";

export function isTrustedCodexAuthUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return (
      url.origin === "https://auth.openai.com" &&
      (url.pathname === "/oauth/authorize" || url.pathname === "/codex/device") &&
      url.username === "" &&
      url.password === ""
    );
  } catch {
    return false;
  }
}

interface Props {
  providerId: string | null;
  authStatus?: ProviderAuthStatus;
  onChanged: () => void | Promise<void>;
  ensureProvider?: () => Promise<string>;
  initialFlow?: CodexOAuthFlow | null;
}

export function OpenAICodexConnect({
  providerId,
  authStatus,
  onChanged,
  ensureProvider,
  initialFlow = null,
}: Props) {
  const t = useT();
  const [flow, setFlow] = useState<CodexOAuthFlow | null>(initialFlow);
  useTimeFormat();
  const [callbackUrl, setCallbackUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [activeProviderId, setActiveProviderId] = useState(providerId);
  const [locallyDisconnected, setLocallyDisconnected] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (providerId) setActiveProviderId(providerId);
  }, [providerId]);
  useEffect(() => {
    if (!flow || flow.status !== "pending" || !activeProviderId) return;
    const delay = flow.method === "device" ? 2500 : 1500;
    const timer = window.setInterval(() => {
      if (Date.now() >= flow.expires_at * 1000) {
        setFlow((current) => current ? {
          ...current,
          status: "error",
          message: t("settings.subscriptionConnection.authorizationExpired"),
        } : current);
        setError(t("settings.subscriptionConnection.authorizationExpired"));
        return;
      }
      void getCodexOAuthFlow(activeProviderId, flow.flow_id)
        .then((next) => {
          if (!mounted.current) return;
          setFlow(next);
          if (next.status === "connected") void onChanged();
          if (next.status === "error") setError(next.message || t("settings.subscriptionConnection.authorizationFailed"));
        })
        .catch((cause) => mounted.current && setError(cause instanceof Error ? cause.message : t("settings.subscriptionConnection.authorizationFailed")));
    }, delay);
    return () => window.clearInterval(timer);
  }, [flow, activeProviderId, onChanged, t]);

  async function start(method: "browser" | "device") {
    setBusy(true);
    setError("");

    setLocallyDisconnected(false);
    try {
      const resolvedProviderId = activeProviderId ?? await ensureProvider?.();
      if (!resolvedProviderId) {
        throw new Error(t("settings.subscriptionConnection.createChatgptFailed"));
      }
      setActiveProviderId(resolvedProviderId);
      const next = await startCodexOAuth(resolvedProviderId, method);
      setFlow(next);
      const url = next.authorization_url || next.verification_url;
      if (url) {
        if (!isTrustedCodexAuthUrl(url)) throw new Error(t("settings.subscriptionConnection.untrustedUrl"));
        // Sign-in needs provider cookies, which the browser panel does not keep.
        openExternalLink(url);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("settings.subscriptionConnection.authorizationFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function complete() {
    if (!flow || !activeProviderId || !callbackUrl.trim()) return;
    setBusy(true);
    setError("");
    try {
      const next = await completeCodexOAuth(activeProviderId, flow.flow_id, callbackUrl.trim());
      setFlow(next);

      setLocallyDisconnected(false);
      setCallbackUrl("");
      await onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("settings.subscriptionConnection.authorizationFailed"));
    } finally {
      setBusy(false);
    }
  }
  async function cancel() {
    if (!flow || !activeProviderId || flow.status !== "pending") return;
    setBusy(true);
    setError("");
    try {
      await cancelCodexOAuthFlow(activeProviderId, flow.flow_id);
      setFlow({ ...flow, status: "cancelled", message: t("settings.subscriptionConnection.authorizationCancelled") });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("settings.subscriptionConnection.cancelFailed"));
    } finally {
      setBusy(false);
    }
  }



  async function disconnect() {
    if (!activeProviderId) return;
    setBusy(true);
    setError("");
    try {
      await disconnectCodexOAuth(activeProviderId);
      setFlow(null);

      setLocallyDisconnected(true);
      await onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("settings.subscriptionConnection.disconnectFailed"));
    } finally {
      setBusy(false);
    }
  }

  const connected =
    !locallyDisconnected &&
    (authStatus === "connected" || flow?.status === "connected");

  const visibleError = error || (flow?.status === "error" ? flow.message || t("settings.subscriptionConnection.authorizationFailed") : "");
  return (
    <SubscriptionConnectionSection
      title={t("settings.subscriptionConnection.chatgptSubscription")}
      description={
        connected
          ? t("settings.subscriptionConnection.connected")
          : authStatus === "reauthorization_required"
            ? t("settings.subscriptionConnection.authorizationInvalid")
            : t("settings.subscriptionConnection.authorizeInBrowser")
      }
    >
      {flow?.method === "device" && flow.status === "pending" ? (
        <div data-reload-snapshot-sensitive className="space-y-2 text-sm">
          <p>{t("settings.subscriptionConnection.chatgptEnterCode")}</p>
          <code className="block w-fit rounded-full bg-muted px-3 py-2 font-mono text-base">{flow.user_code}</code>
          <p className="text-xs text-muted-foreground">{t("settings.subscriptionConnection.chatgptDeviceHint")}</p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void copyToClipboard(flow.user_code || "")}
          >
            {t("settings.subscriptionConnection.copyCode")}
          </Button>

          <p className="text-xs text-muted-foreground">
            {t("settings.subscriptionConnection.expires", { time: new Date(flow.expires_at * 1000).toLocaleTimeString(undefined, withTimeFormat()) })}
          </p>
        </div>
      ) : null}
      {flow?.method === "browser" && flow.status === "pending" ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{t("settings.subscriptionConnection.callbackHint")}</p>
          <div className="flex gap-2">
            <Input data-reload-snapshot-sensitive value={callbackUrl} onChange={(event) => setCallbackUrl(event.target.value)} placeholder="http://localhost:1455/auth/callback?..." />
            <Button type="button" variant="outline" disabled={busy || !callbackUrl.trim()} onClick={() => void complete()}>{t("settings.subscriptionConnection.complete")}</Button>
          </div>
        </div>
      ) : null}
      {flow?.status === "cancelled" ? (
        <p className="text-xs text-muted-foreground">{t("settings.subscriptionConnection.authorizationCancelled")}</p>
      ) : null}

      {visibleError ? <p role="alert" className="text-xs text-destructive">{visibleError}</p> : null}
      <div className="flex flex-wrap gap-2">
        {!connected ? (
          <>
            <Button variant="dark" type="button" size="sm" disabled={busy} onClick={() => void start("browser")}>
              {authStatus === "reauthorization_required" ? t("settings.subscriptionConnection.reconnect") : t("settings.subscriptionConnection.connect")}
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void start("device")}>{t("settings.subscriptionConnection.deviceCode")}</Button>
            {flow?.status === "pending" ? (
              <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void cancel()}>{t("common.cancel")}</Button>
            ) : null}
          </>
        ) : (
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void disconnect()}>{t("settings.subscriptionConnection.disconnect")}</Button>
        )}
      </div>
    </SubscriptionConnectionSection>
  );
}
