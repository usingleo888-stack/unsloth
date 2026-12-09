// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { MIN_RANGE_S } from "../components/waveform-range";
import { translateEnglish, type TranslationKey, type Translator } from "../../../i18n/message-format.ts";
import type {
  MusicEditAction,
  MusicEditDraft,
  MusicModeRule,
} from "./music-types";

export const MUSIC_EDIT_ACTION_LABEL_KEYS: Record<MusicEditAction, TranslationKey> = {
  repaint: "audioPage.musicEditAction.repaint",
  extend: "audioPage.musicEditAction.extend",
  cover: "audioPage.musicEditAction.cover",
  continue: "audioPage.musicEditAction.addParts",
  inpaint: "audioPage.musicEditAction.inpaint",
  restyle: "audioPage.musicEditAction.restyle",
};

export const MUSIC_EDIT_ACTION_HINT_KEYS: Record<MusicEditAction, TranslationKey> = {
  repaint: "audioPage.musicEditActionHint.repaint",
  extend: "audioPage.musicEditActionHint.extend",
  cover: "audioPage.musicEditActionHint.cover",
  continue: "audioPage.musicEditActionHint.addParts",
  inpaint: "audioPage.musicEditActionHint.inpaint",
  restyle: "audioPage.musicEditActionHint.restyle",
};

export const REPAINT_BEYOND_END_S = 30;

export const EXTEND_MIN_S = 5;
export const EXTEND_MAX_S = 120;

export const MUSIC_EDIT_DEFAULT_STRENGTH: Partial<
  Record<MusicEditAction, number>
> = {
  cover: 0.5,
  restyle: 0.45,
};

export function editUsesRanges(action: MusicEditAction | null): boolean {
  return action === "repaint" || action === "inpaint";
}

export function editUsesStrength(action: MusicEditAction | null): boolean {
  return action === "cover" || action === "restyle";
}

export function editMaxRanges(
  rule: MusicModeRule,
  action: MusicEditAction | null,
): number {
  if (action === "repaint") return 1;
  if (action === "inpaint") return Math.max(1, rule.max_ranges ?? 1);
  return 0;
}

export function editBeyondEndS(action: MusicEditAction | null): number {
  return action === "repaint" ? REPAINT_BEYOND_END_S : 0;
}

export function editActions(rule: MusicModeRule): MusicEditAction[] {
  return rule.actions ?? [];
}

export function formatEditLimit(seconds: number, t: Translator = translateEnglish): string {
  if (seconds >= 60 && seconds % 60 === 0) {
    const count = seconds / 60;
    return count === 1
      ? t("audioPage.musicEditLimit.minute")
      : t("audioPage.musicEditLimit.minutes", { count });
  }
  return t("audioPage.musicEditLimit.seconds", { count: Math.round(seconds) });
}

export function editSourceTooLong(
  rule: MusicModeRule,
  sourceDurationS: number | null,
  t: Translator = translateEnglish,
): string | null {
  if (rule.max_source_s === undefined || sourceDurationS === null) return null;
  return sourceDurationS > rule.max_source_s
    ? t("audioPage.musicEditError.sourceTooLong", { duration: formatEditLimit(rule.max_source_s, t) })
    : null;
}

// Times come back rounded to a hundredth; allow that much slack.
const EPSILON = 0.011;

export function editRangeProblem(
  rule: MusicModeRule,
  draft: Pick<MusicEditDraft, "action" | "ranges">,
  sourceDurationS: number | null,
  t: Translator = translateEnglish,
): string | null {
  const { action, ranges } = draft;
  if (!editUsesRanges(action)) return null;
  if (ranges.length === 0) {
    return action === "inpaint"
      ? t("audioPage.musicEditError.selectParts")
      : t("audioPage.musicEditError.selectPart");
  }
  const max = editMaxRanges(rule, action);
  if (ranges.length > max) {
    return max === 1
      ? t("audioPage.musicEditError.selectOnePart")
      : t("audioPage.musicEditError.selectUpToParts", { count: max });
  }
  for (const range of ranges) {
    if (
      !(Number.isFinite(range.start_s) && Number.isFinite(range.end_s)) ||
      range.start_s < 0 ||
      range.end_s - range.start_s < MIN_RANGE_S - EPSILON
    ) {
      return t("audioPage.musicEditError.minimumPartLength", { seconds: MIN_RANGE_S });
    }
    if (sourceDurationS === null) continue;
    if (range.start_s >= sourceDurationS) {
      return t("audioPage.musicEditError.partStartsAfterClip");
    }
    if (range.end_s > sourceDurationS + editBeyondEndS(action) + EPSILON) {
      return action === "repaint"
        ? t("audioPage.musicEditError.repaintPastEnd", { seconds: REPAINT_BEYOND_END_S })
        : t("audioPage.musicEditError.partPastEnd");
    }
  }
  return null;
}

export function musicEditProblem(
  rule: MusicModeRule,
  draft: MusicEditDraft,
  sourceDurationS: number | null,
  t: Translator = translateEnglish,
): string | null {
  if (!draft.source) return t("audioPage.musicEditError.pickClip");
  const actions = editActions(rule);
  if (actions.length === 0) return t("audioPage.musicEditError.modelCannotEdit");
  if (!(draft.action && actions.includes(draft.action))) {
    return t("audioPage.musicEditError.pickAction");
  }
  const tooLong = editSourceTooLong(rule, sourceDurationS, t);
  if (tooLong) return tooLong;
  const rangeProblem = editRangeProblem(rule, draft, sourceDurationS, t);
  if (rangeProblem) return rangeProblem;
  if (
    draft.action === "extend" &&
    !(draft.extendS >= EXTEND_MIN_S && draft.extendS <= EXTEND_MAX_S)
  ) {
    return t("audioPage.musicEditError.extendRange", { min: EXTEND_MIN_S, max: EXTEND_MAX_S });
  }
  if (!draft.prompt.trim()) {
    return editUsesStrength(draft.action)
      ? t("audioPage.musicEditError.describeNewStyle")
      : t("audioPage.musicEditError.describeNewPart");
  }
  return null;
}

export type SendAction = "edit" | "extend";

export function sendActionsFor(
  editActions: readonly string[],
): readonly SendAction[] {
  if (editActions.length === 0) return [];
  return editActions.includes("extend") ? ["edit", "extend"] : ["edit"];
}
