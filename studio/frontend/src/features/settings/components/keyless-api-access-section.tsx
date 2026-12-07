// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { type TranslationKey, useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { usePlatformStore } from "@/config/env";
import {
  type KeylessApiAccessScope,
  type KeylessApiAccessSettings,
  loadKeylessApiAccess,
  updateKeylessApiAccess,
} from "@/features/settings/api/keyless-api-access";
import { useCallback, useEffect, useState } from "react";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

type PendingGrant = Exclude<KeylessApiAccessScope, "off"> | "tools";

function activeExposureWarning(
  exposure: KeylessApiAccessSettings["exposure"],
  t: ReturnType<typeof useT>,
): string {
  if (exposure === "public_url") {
    return t("settings.networkAccess.keylessPublicWarning");
  }
  if (exposure === "colab") {
    return t("settings.networkAccess.keylessColabWarning");
  }
  return "";
}

const CONFIRM_COPY: Record<
  PendingGrant,
  {
    title: TranslationKey;
    body: TranslationKey;
    action: TranslationKey;
  }
> = {
  inference: {
    title: "settings.networkAccess.keylessGrantChat",
    body: "settings.networkAccess.keylessGrantChatDescription",
    action: "settings.networkAccess.keylessAllowChat",
  },
  full: {
    title: "settings.networkAccess.keylessGrantFull",
    body: "settings.networkAccess.keylessGrantFullDescription",
    action: "settings.networkAccess.keylessAllowFull",
  },
  tools: {
    title: "settings.networkAccess.keylessGrantTools",
    body: "settings.networkAccess.keylessGrantToolsDescription",
    action: "settings.networkAccess.keylessTools",
  },
};

export function KeylessApiAccessSection({
  onSettingsChange,
}: {
  onSettingsChange?: (settings: {
    scope: KeylessApiAccessScope;
    tools: boolean;
    exposure: KeylessApiAccessSettings["exposure"];
  }) => void;
}) {
  const t = useT();
  const cloudflareUrl = usePlatformStore((state) => state.cloudflareUrl);
  const [settings, setSettings] = useState<KeylessApiAccessSettings | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<PendingGrant | null>(null);
  // the examples follow what the server admits, not the saved choice
  const notify = useCallback(
    (next: KeylessApiAccessSettings) =>
      onSettingsChange?.({
        scope: next.suspendedByAccounts ? "off" : next.scope,
        tools: next.tools,
        exposure: next.exposure,
      }),
    [onSettingsChange],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: cloudflareUrl is a trigger, not an input -- exposure is recomputed by the backend when a tunnel appears or goes away
  useEffect(() => {
    let cancelled = false;
    loadKeylessApiAccess()
      .then((next) => {
        if (!cancelled) {
          setSettings(next);
          setError(null);
          notify(next);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : t("settings.networkAccess.keylessLoadError"),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cloudflareUrl, notify, t]);

  const save = async (next: KeylessApiAccessScope, tools?: boolean) => {
    setSaving(true);
    setError(null);
    try {
      const saved = await updateKeylessApiAccess(next, tools);
      setSettings(saved);
      notify(saved);
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("settings.networkAccess.keylessSaveError"),
      );
    } finally {
      setSaving(false);
      setPending(null);
    }
  };

  // re-read who the dialog names, held busy so no second click lands during the round trip
  const confirm = async (confirmAs: PendingGrant) => {
    setSaving(true);
    try {
      const refreshed = await loadKeylessApiAccess();
      setSettings(refreshed);
      notify(refreshed);
    } catch {
      // keep the exposure already on screen; the dialog still states the scope
    } finally {
      setSaving(false);
    }
    setPending(confirmAs);
  };

  const scope = settings?.scope ?? "off";
  const tools = settings?.tools === true;
  const busy = settings === null || saving;

  const request = (next: KeylessApiAccessScope, confirmAs: PendingGrant) => {
    if (next === "off" || scope === "full") {
      void save(next);
      return;
    }
    void confirm(confirmAs);
  };

  const requestTools = (on: boolean) => {
    if (!on) {
      void save(scope, false);
      return;
    }
    void confirm("tools");
  };

  const applyPending = () => {
    if (pending === "tools") {
      void save(scope, true);
      return;
    }
    if (pending) {
      void save(pending);
    }
  };

  return (
    <SettingsSection
      title={t("settings.networkAccess.keylessTitle")}
      description={t("settings.networkAccess.keylessDescription")}
    >
      {settings?.suspendedByAccounts ? (
        <p className="py-1.5 text-xs leading-snug text-muted-foreground">
          {t("settings.networkAccess.keylessSuspended")}
        </p>
      ) : null}

      {error ? (
        <p className="py-1.5 text-xs leading-snug text-destructive">{error}</p>
      ) : null}

      <SettingsRow
        label={t("settings.networkAccess.keylessInference")}
        description={t("settings.networkAccess.keylessInferenceDescription")}
      >
        <Switch
          checked={scope !== "off"}
          disabled={busy}
          onCheckedChange={(on) =>
            request(on ? "inference" : "off", "inference")
          }
          aria-label={t("settings.networkAccess.keylessInference")}
        />
      </SettingsRow>

      <SettingsRow
        label={t("settings.networkAccess.keylessFull")}
        description={t("settings.networkAccess.keylessFullDescription")}
      >
        <Switch
          checked={scope === "full"}
          disabled={busy}
          onCheckedChange={(on) => request(on ? "full" : "inference", "full")}
          aria-label={t("settings.networkAccess.keylessFull")}
        />
      </SettingsRow>

      <SettingsRow
        label={t("settings.networkAccess.keylessTools")}
        description={t("settings.networkAccess.keylessToolsDescription")}
      >
        <Switch
          checked={tools}
          disabled={busy || scope === "off"}
          onCheckedChange={requestTools}
          aria-label={t("settings.networkAccess.keylessTools")}
        />
      </SettingsRow>

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pending ? t(CONFIRM_COPY[pending].title) : ""}
            </DialogTitle>
            <DialogDescription>
              {pending
                ? [t(CONFIRM_COPY[pending].body), activeExposureWarning(settings?.exposure ?? null, t)]
                    .filter(Boolean).join(" ")
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant={
                pending === "full" || pending === "tools"
                  ? "destructive"
                  : "dark"
              }
              disabled={saving}
              onClick={applyPending}
            >
              {pending ? t(CONFIRM_COPY[pending].action) : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SettingsSection>
  );
}
