// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

"use client";

import { Loader2Icon } from "lucide-react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** Spinner in current text color; `label` overrides the "loading" announcement. */
function Spinner({
  className,
  label,
  "data-testid": dataTestId,
}: {
  className?: string;
  label?: string;
  "data-testid"?: string;
}) {
  const t = useT();
  return (
    <Loader2Icon
      role="status"
      aria-label={label ?? t("common.loading")}
      data-testid={dataTestId}
      className={cn("size-4 shrink-0 animate-spin", className)}
    />
  );
}

export { Spinner };
