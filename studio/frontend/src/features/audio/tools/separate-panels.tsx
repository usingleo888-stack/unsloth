// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { Switch } from "@/components/ui/switch";
import { FieldLabel } from "../components/field";
import { type OverlapValue, roformerOverlapLogic } from "../separate-policy";
import type { AudioToolPanel } from "./types";

export const roformerOverlapPanel: AudioToolPanel<OverlapValue> = {
  ...roformerOverlapLogic,
  Component: ({ value, onChange, disabled }) => {
    const t = useT();
    return (
    <div className="grid gap-2">
      <FieldLabel
        htmlFor="separate-overlap"
        className="flex items-center justify-between gap-3 text-ui-13 font-medium text-foreground"
      >
        {t("audioPage.overlapSlowerCleaner")}
        <Switch
          id="separate-overlap"
          checked={value.overlap}
          disabled={disabled}
          onCheckedChange={(overlap) => onChange({ overlap })}
        />
      </FieldLabel>
      <p className="text-ui-12 leading-normal text-muted-foreground">
        {t("audioPage.runsTheModelOverOverlappingWindowsAnd")}
      </p>
    </div>
    );
  },
};

export const SEPARATE_TOOL_PANELS = [roformerOverlapPanel] as const;
