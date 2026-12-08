// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { QWEN3_LANGUAGE_NAMES } from "../clone-policy";
import { FieldLabel } from "./field";

// Radix Select cannot hold an empty value, so "no language" travels as this.
const AUTO = "__auto__";

function isKnownLanguage(name: string): name is (typeof QWEN3_LANGUAGE_NAMES)[number] {
  return QWEN3_LANGUAGE_NAMES.some((language) => language === name);
}

export function LanguageSelect({
  id,
  label,
  value,
  onChange,
  emptyLabel,
  hint,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  emptyLabel?: string;
  hint?: string;
  disabled?: boolean;
}) {
  const t = useT();
  const names: string[] = [...QWEN3_LANGUAGE_NAMES];
  if (value && !names.includes(value)) names.push(value);
  return (
    <div className="grid gap-2">
      <FieldLabel
        className="text-ui-13 font-medium text-foreground"
        htmlFor={id}
      >
        {label}
      </FieldLabel>
      <Select
        value={value || AUTO}
        onValueChange={(next) => onChange(next === AUTO ? "" : next)}
        disabled={disabled}
      >
        <SelectTrigger id={id} size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={AUTO}>{emptyLabel ?? t("audioPage.auto")}</SelectItem>
          {names.map((name) => (
            <SelectItem key={name} value={name}>
              {isKnownLanguage(name)
                ? t(`audioPage.cloneLanguage.${name}`)
                : name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint ? (
        <p className="text-ui-12 leading-normal text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
