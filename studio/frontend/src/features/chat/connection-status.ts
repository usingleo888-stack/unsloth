// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { translateEnglish, type TranslationKey, type Translator } from "../../i18n/message-format.ts";
import type {
  ProviderAuthKind,
  ProviderAuthStatus,
  ProviderTestErrorKind,
} from "./api/providers-api";

export interface ConnectionCheck {
  ok: boolean;
  message: string;
  kind?: ProviderTestErrorKind | null;
  checkedAt: number;
}

export type ConnectionStatusTone = "ok" | "warn" | "error" | "muted";

export interface ConnectionStatus {
  tone: ConnectionStatusTone;
  label: string;
  detail?: string;
  /** The provider's own wording, for a tooltip; `detail` is the short form a row has room for. */
  full?: string;
}

const FAILED_CHECK_LABELS: Record<ProviderTestErrorKind, TranslationKey> = {
  auth: "settings.connectionUi.keyRejected",
  billing: "settings.connectionUi.noCredit",
  rate_limit: "settings.connectionUi.rateLimited",
  not_found: "settings.connectionUi.noEndpoint",
  unreachable: "settings.connectionUi.unreachable",
  timeout: "settings.connectionUi.timedOut",
  invalid_url: "settings.connectionUi.invalidUrl",
  other: "settings.connectionUi.checkFailed",
};

const FAILED_CHECK_HINTS: Partial<Record<ProviderTestErrorKind, TranslationKey>> = {
  auth: "settings.connectionUi.checkKey",
  billing: "settings.connectionUi.addCredit",
  rate_limit: "settings.connectionUi.tryShortly",
  not_found: "settings.connectionUi.checkUrl",
  unreachable: "settings.connectionUi.isRunning",
  timeout: "settings.connectionUi.timeoutHint",
  invalid_url: "settings.connectionUi.checkUrl",
};

const FAILED_CHECK_PREFIX = /^Connection failed[:.]\s*/;

export function checkFailureDetail(message: string): string {
  return message.replace(FAILED_CHECK_PREFIX, "").trim();
}

export function formatCheckedAgo(checkedAt: number, now: number, t: Translator = translateEnglish): string {
  const seconds = Math.max(0, Math.round((now - checkedAt) / 1000));
  if (seconds < 45) return t("settings.connectionUi.justNow");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return t("settings.connectionUi.minutesAgo", { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("settings.connectionUi.hoursAgo", { count: hours });
  return t("settings.connectionUi.daysAgo", { count: Math.round(hours / 24) });
}

export function connectionStatus(
  provider: {
    authKind?: ProviderAuthKind;
    authStatus?: ProviderAuthStatus;
    hasApiKey?: boolean;
    models: readonly string[];
  },
  options: {
    enabled: boolean;
    /** Self-hosted servers and browser-held legacy keys work without a saved key. */
    keyOptional: boolean;
    checking?: boolean;
    check?: ConnectionCheck;
    now?: number;
  },
  t: Translator = translateEnglish,
): ConnectionStatus {
  if (!options.enabled) return { tone: "muted", label: t("settings.connectionUi.off") };
  if (options.checking) return { tone: "muted", label: t("settings.connectionUi.checking") };
  const subscription = provider.authKind === "chatgpt_oauth" || provider.authKind === "github_oauth";
  if (subscription) {
    if (provider.authStatus === "reauthorization_required") {
      return {
        tone: "warn",
        label: t("settings.connectionUi.signInAgain"),
        detail: t("settings.connectionUi.signInExpired"),
      };
    }
    if (provider.authStatus !== "connected") {
      return {
        tone: "warn",
        label: t("settings.connectionUi.notSignedIn"),
        detail: provider.authKind === "github_oauth" ? t("settings.connectionUi.signInGithub") : t("settings.connectionUi.signInChatGpt"),
      };
    }
  } else if (!provider.hasApiKey && !options.keyOptional) {
    return {
      tone: "warn",
      label: t("settings.connectionUi.needsKey"),
      detail: t("settings.connectionUi.addKey"),
    };
  }
  const check = options.check;
  if (check && !check.ok) {
    const kind = check.kind ?? "other";
    const hint = FAILED_CHECK_HINTS[kind];
    return {
      tone: "error",
      label:
        t(FAILED_CHECK_LABELS[kind] ?? FAILED_CHECK_LABELS.other),
      detail:
        hint ? t(hint) : checkFailureDetail(check.message),
      full: checkFailureDetail(check.message),
    };
  }
  if (provider.models.length === 0) {
    return {
      tone: "warn",
      label: t("settings.connectionUi.noModelsEnabled"),
      detail: t("settings.connectionUi.chooseModels"),
    };
  }
  if (check) {
    return {
      tone: "ok",
      label: t("settings.connectionUi.connected"),
      detail: t("settings.connectionUi.checkedAgo", { when: formatCheckedAgo(check.checkedAt, options.now ?? Date.now(), t) }),
    };
  }
  return {
    tone: "muted",
    label: subscription ? t("settings.connectionUi.signedIn") : t("settings.connectionUi.ready"),
  };
}

/** Suggestions the provider still lists; else every model of a short self-hosted list. */
export function suggestedModelIds(
  seeds: readonly string[],
  listed: readonly string[],
  limit = 6,
): string[] {
  const live = new Set(listed);
  const suggested = seeds.filter((id) => live.has(id)).slice(0, limit);
  if (suggested.length > 0) return suggested;
  return seeds.length === 0 && listed.length <= limit ? [...listed] : [];
}
