// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "./index";
import type { TranslationKey } from "./message-format";

/** Localizes text stored as a React node in a static definition, such as a tour step. */
export function LocalizedText({ message }: { message: TranslationKey }): string {
  const t = useT();
  return t(message);
}
