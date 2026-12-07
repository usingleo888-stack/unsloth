// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { en } from "./locales/en.ts";
import type { InterpolationValues, MessageKey } from "./types.ts";

export type TranslationKey = MessageKey<typeof en>;
export type Translator = (key: TranslationKey, values?: InterpolationValues) => string;

const PLACEHOLDER_PATTERN = /\{([a-zA-Z0-9_]+)\}/g;

export function readMessage(tree: unknown, key: string): string | undefined {
  let cursor = tree;
  for (const segment of key.split(".")) {
    if (
      cursor === null ||
      typeof cursor !== "object" ||
      !Object.prototype.hasOwnProperty.call(cursor, segment)
    ) {
      return undefined;
    }
    cursor = (cursor as Record<string, unknown>)[segment];
  }
  return typeof cursor === "string" ? cursor : undefined;
}

export function interpolate(
  template: string,
  values: InterpolationValues | undefined,
): string {
  if (!values) return template;

  return template.replace(PLACEHOLDER_PATTERN, (match, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, name)) return match;
    const value = values[name];
    return value === null || value === undefined ? "" : String(value);
  });
}

/** English default for pure formatters whose UI callers pass a locale-aware translator. */
export const translateEnglish: Translator = (key, values) =>
  interpolate(readMessage(en, key) ?? key, values);
