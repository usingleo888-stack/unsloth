// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { Button } from "@/components/ui/button";
import { ChevronDownStandardIcon } from "@/lib/chevron-icons";
import { Share01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "@/i18n";
import type { ModelPickTarget } from "../components/model-selector/types";
import type { PerModelConfig } from "../model-config/per-model-config";
import {
  SHARED_CONFIG_FIELDS,
  SHARED_CONFIG_KEYS,
  formatSharedConfigValue,
} from "./fields";
import { scheduleRunConfigImport } from "./import-config";
import { type RunConfigImport, runConfigInbox } from "./inbox";
import { ShareRunConfigDialog } from "./share-dialog";

export function SharedRunConfigActions({
  target,
  draftKey: key,
  config,
  ready,
  hydrated,
  canImport,
  disabled,
  className,
  onImport,
}: {
  target: ModelPickTarget;
  draftKey: string;
  config: PerModelConfig;
  ready: boolean;
  hydrated: boolean;
  canImport: boolean;
  disabled: boolean;
  className: string;
  onImport: (imported: RunConfigImport) => void;
}) {
  const t = useT();
  const [sharing, setSharing] = useState(false);
  const pending = useSyncExternalStore(
    runConfigInbox.subscribe,
    runConfigInbox.getSnapshot,
  );
  useEffect(
    () =>
      scheduleRunConfigImport({
        canImport,
        ready,
        pending,
        key,
        hydrated,
        onImport,
      }),
    [canImport, hydrated, key, onImport, pending, ready],
  );
  return (
    <>
      <Button
        type="button"
        size="icon-sm"
        variant="outline"
        className={className}
        aria-label={t("runConfigSharing.shareButton")}
        title={t("runConfigSharing.shareButton")}
        disabled={!ready || disabled}
        onClick={() => setSharing(true)}
      >
        <HugeiconsIcon
          icon={Share01Icon}
          strokeWidth={1.75}
          className="size-[calc(1rem*var(--ui-space-scale,1))]"
        />
      </Button>
      {sharing && (
        <ShareRunConfigDialog
          target={target}
          config={config}
          onClose={() => setSharing(false)}
        />
      )}
    </>
  );
}

function reviewTitle(
  t: ReturnType<typeof useT>,
  changed: boolean,
  model?: string,
  ggufVariant?: string,
) {
  if (changed) {
    return t("runConfigSharing.review.changed");
  }
  if (model) {
    return t("runConfigSharing.review.modelSelected");
  }
  return ggufVariant
    ? t("runConfigSharing.review.variantSelected")
    : t("runConfigSharing.review.alreadyMatch");
}

function downloadNote(t: ReturnType<typeof useT>, model?: string, ggufVariant?: string) {
  if (model) {
    return t("runConfigSharing.review.modelDownloadNote");
  }
  return ggufVariant
    ? t("runConfigSharing.review.variantDownloadNote")
    : null;
}

function savedSettingsNote(
  t: ReturnType<typeof useT>,
  remember: boolean,
  hasSavedSettings: boolean,
) {
  if (remember) {
    return hasSavedSettings
      ? t("runConfigSharing.review.replacesSaved")
      : t("runConfigSharing.review.savesSettings");
  }
  return hasSavedSettings
    ? t("runConfigSharing.review.clearsSaved")
    : t("runConfigSharing.review.rememberForNextTime");
}

export function SharedRunConfigReview({
  imported,
  draftConfig,
  currentConfig,
  remember = false,
  hasSavedSettings = false,
}: {
  imported: RunConfigImport | null;
  draftConfig: PerModelConfig;
  currentConfig: PerModelConfig;
  remember?: boolean;
  hasSavedSettings?: boolean;
}) {
  const t = useT();
  if (!imported) {
    return null;
  }
  const { changes: config, model, ggufVariant } = imported;
  const keys = SHARED_CONFIG_KEYS.filter((key) => Object.hasOwn(config, key));
  if (
    keys.some(
      (key) => JSON.stringify(config[key]) !== JSON.stringify(draftConfig[key]),
    )
  ) {
    return null;
  }
  const selection = [model, ggufVariant].filter(Boolean).join(" · ");
  const download = downloadNote(t, model, ggufVariant);
  return (
    <details open={true} className="group mb-5 border-b border-border pb-5">
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
        <span className="flex min-h-8 min-w-0 items-center gap-2">
          <span className="min-w-0 truncate text-ui-13 font-medium leading-[1.25] tracking-nav text-foreground">
            {reviewTitle(t, keys.length > 0, model, ggufVariant)}
          </span>
          {keys.length > 0 && (
            <span className="shrink-0 rounded-md bg-[rgb(0_0_0_/_calc(0.04*var(--contrast-wash-gain,1)))] px-1.5 py-0.5 text-ui-10 font-medium tabular-nums text-muted-foreground dark:bg-muted">
              {keys.length}
            </span>
          )}
        </span>
        <HugeiconsIcon
          icon={ChevronDownStandardIcon}
          aria-hidden="true"
          className="size-3.5 shrink-0 -rotate-90 text-muted-foreground transition-transform duration-200 group-open:rotate-0 group-hover:text-foreground motion-reduce:transition-none"
        />
        {selection && (
          <span className="col-span-2 -mt-1 min-w-0 text-ui-11 text-muted-foreground [overflow-wrap:anywhere]">
            {selection}
          </span>
        )}
      </summary>
      <div className="mt-3 space-y-3">
        {keys.length > 0 && (
          <dl className="space-y-2">
            {keys.map((key) => (
              <div
                key={key}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-0.5"
              >
                <dt className="text-ui-12 text-muted-foreground">
                  {t(SHARED_CONFIG_FIELDS[key].label)}
                </dt>
                <dd className="min-w-0 whitespace-pre-wrap text-right text-ui-12 text-foreground [overflow-wrap:anywhere]">
                  {formatSharedConfigValue(key, currentConfig, t)}
                </dd>
                {JSON.stringify(config[key]) !==
                  JSON.stringify(currentConfig[key]) && (
                  <dd className="col-span-2 min-w-0 whitespace-pre-wrap text-ui-11 leading-relaxed text-muted-foreground/80 [overflow-wrap:anywhere]">
                    {t("runConfigSharing.requestedAdjusted", {
                      value: formatSharedConfigValue(key, config, t),
                    })}
                  </dd>
                )}
              </div>
            ))}
          </dl>
        )}
        <div className="space-y-1 text-pretty text-ui-12 leading-relaxed text-muted-foreground">
          {download && <p>{download}</p>}
          <p>{savedSettingsNote(t, remember, hasSavedSettings)}</p>
        </div>
      </div>
    </details>
  );
}
