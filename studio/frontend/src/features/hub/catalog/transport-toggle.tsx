// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { SegmentedPill } from "@/components/segmented-control";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useDownloadTransportCapabilities,
  useTransportMode,
} from "@/features/hub/download-manager";
import { cn } from "@/lib/utils";
import { useEffect, useId } from "react";
import { useT, type TranslationKey } from "@/i18n";

const OPTIONS: {
  value: "auto" | "http" | "xet";
  label?: string;
  labelKey?: TranslationKey;
  hintKey: TranslationKey;
}[] =
  [
    {
      value: "auto",
      labelKey: "hubCatalogUi.transport.auto",
      hintKey: "hubCatalogUi.transport.autoHint",
    },
    {
      value: "http",
      label: "HTTP",
      hintKey: "hubCatalogUi.transport.httpHint",
    },
    {
      value: "xet",
      label: "Xet",
      hintKey: "hubCatalogUi.transport.xetHint",
    },
  ];

export function TransportToggle() {
  const t = useT();
  const [mode, setMode] = useTransportMode();
  const pillId = useId();
  const { capabilities, isLoading } = useDownloadTransportCapabilities();
  // Xet cannot be chosen until known available; fallback fires only once known unavailable.
  const xetKnownUnavailable = capabilities?.xet.available === false;
  const xetUnavailable = isLoading || xetKnownUnavailable;
  const autoResolvesTo = capabilities?.auto_resolves_to ?? "xet";
  const autoReason = capabilities?.auto_reason;

  useEffect(() => {
    if (mode === "xet" && xetKnownUnavailable) {
      // Not persisted: a stored fallback would outrank the install setting and outlive hf_xet installs.
      setMode("http", { persist: false });
    }
  }, [mode, setMode, xetKnownUnavailable]);

  return (
    <fieldset
      aria-label={t("hubCatalogUi.transport.ariaLabel")}
      className="hub-tag-soft isolate m-0 inline-flex h-[calc(26px*var(--ui-space-scale,1))] min-w-0 items-center gap-0.5 rounded-full border-0 p-0.5 text-ui-11"
    >
      {OPTIONS.map((opt) => {
        const active = mode === opt.value;
        const disabled = opt.value === "xet" && xetUnavailable;
        let hint = t(opt.hintKey);
        if (disabled && capabilities?.xet.reason) {
          hint = capabilities.xet.reason;
        } else if (opt.value === "auto") {
          const label = autoResolvesTo === "http" ? "HTTP" : "Xet";
          hint = autoReason
            ? t("hubCatalogUi.transport.currently", {
                hint,
                transport: label,
                reason: autoReason,
              })
            : t("hubCatalogUi.transport.currentlyWithoutReason", {
                hint,
                transport: label,
              });
        }
        return (
          <Tooltip key={opt.value}>
            <TooltipTrigger asChild={true}>
              <button
                type="button"
                aria-disabled={disabled || undefined}
                aria-pressed={active}
                onClick={() => {
                  if (!disabled) setMode(opt.value);
                }}
                className={cn(
                  "relative inline-flex h-[calc(22px*var(--ui-space-scale,1))] items-center justify-center rounded-full px-2 font-medium tracking-tight transition-colors",
                  disabled
                    ? "cursor-not-allowed text-muted-foreground/45"
                    : active
                      ? "cursor-pointer text-foreground"
                      : "cursor-pointer text-muted-foreground hover:text-foreground/80",
                )}
              >
                {active && !disabled && (
                  <SegmentedPill group={`${pillId}-transport`} />
                )}
                {opt.labelKey ? t(opt.labelKey) : opt.label}
              </button>
            </TooltipTrigger>
            <TooltipContent
              side="bottom"
              sideOffset={6}
              className="tooltip-compact"
            >
              {hint}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </fieldset>
  );
}
