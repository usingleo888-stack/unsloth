// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

// JSX-free so the node test runner can load it; edit-panels.tsx adds the Components.

import {
  EDIT_ADAPTERS,
  type EditAdapter,
} from "../edit-adapters";
import type { AudioToolPanel } from "./types";
import { translateEnglish, type Translator } from "../../../i18n/message-format.ts";

export type EditPanelLogic = Omit<AudioToolPanel<null>, "Component"> & {
  adapter: EditAdapter;
};

function editPanelLogic(adapter: EditAdapter): EditPanelLogic {
  const family = adapter.family;
  return {
    id: `edit-${family}`,
    families: [family],
    workflows: ["edit"],
    title: "How edits apply",
    claims: adapter.claims,
    adapter,
    // DotTTS-MF is dots_tts too but cannot edit.
    appliesTo: (ctx) =>
      ctx.audioFamily === family &&
      ctx.audioWorkflows?.includes("edit") === true,
    initial: () => null,
    toRequest: () => ({}),
    validate: (_value, core, _ctx, t: Translator = translateEnglish) => {
      const edit = core.edit;
      if (!edit) return null;
      if (edit.mode === "delivery")
        return adapter.delivery
          ? null
          : t("audioPage.editAdapter.deliveryNeedsFireRed");
      return adapter.validateWords(edit.transcript, edit.edited, t);
    },
  };
}

export const EDIT_PANEL_LOGIC: readonly EditPanelLogic[] =
  Object.values(EDIT_ADAPTERS).map(editPanelLogic);
