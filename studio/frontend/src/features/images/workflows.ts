// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import {
  Edit03Icon,
  MagicWand01Icon,
  ZoomInAreaIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { translateEnglish, type Translator } from "../../i18n/message-format.ts";
// Relative with .ts: the node tests import this file and cannot resolve @/.
import { ExpandArrowsIcon } from "../../lib/expand-icons.ts";
import { AiImageIcon } from "../../lib/hugeicons-derived.ts";
import { ImagesIcon } from "../../lib/hugeicons-derived.ts";
import { PaintbrushIcon } from "../../lib/paintbrush-icon.ts";

export type WorkflowId =
  | "create"
  | "transform"
  | "inpaint"
  | "extend"
  | "upscale"
  | "reference"
  | "edit";

/** `requires` is the backend workflow id the loaded model must support; null = always. */
export function localizedImageWorkflowTabs(localize: Translator = translateEnglish): Array<{
  id: WorkflowId;
  label: string;
  heading?: string;
  requires: string | null;
  icon: IconSvgElement;
  hint: string;
}> {
  return [
    {
      id: "create",
      label: localize("imagesPage.create"),
      heading: localize("imagesPage.createImages"),
      requires: null,
      // Not the pencil: that is the sidebar's New chat icon.
      icon: AiImageIcon,
      hint: localize("imagesPage.createWorkflowHint"),
    },
    {
      id: "edit",
      label: localize("imagesPage.edit"),
      icon: Edit03Icon,
      requires: "edit",
      hint: localize("imagesPage.editWorkflowHint"),
    },
    {
      id: "transform",
      label: localize("imagesPage.transform"),
      icon: MagicWand01Icon,
      requires: "img2img",
      hint: localize("imagesPage.transformWorkflowHint"),
    },
    {
      id: "inpaint",
      label: localize("imagesPage.inpaint"),
      icon: PaintbrushIcon,
      requires: "inpaint",
      hint: localize("imagesPage.inpaintWorkflowHint"),
    },
    {
      id: "extend",
      label: localize("imagesPage.extend"),
      icon: ExpandArrowsIcon,
      requires: "outpaint",
      hint: localize("imagesPage.extendWorkflowHint"),
    },
    {
      id: "upscale",
      label: localize("imagesPage.upscale"),
      icon: ZoomInAreaIcon,
      requires: "upscale",
      hint: localize("imagesPage.upscaleWorkflowHint"),
    },
    {
      id: "reference",
      label: localize("imagesPage.reference"),
      icon: ImagesIcon,
      requires: "reference",
      hint: localize("imagesPage.referenceWorkflowHint"),
    },
  ];
}

export const WORKFLOW_TABS = localizedImageWorkflowTabs();

/** Create and Edit only: the others need a strength or mask, which servers' /images/edits do not take uniformly. */
export const CONNECTION_WORKFLOWS: readonly WorkflowId[] = ["create", "edit"];

const BACKEND_WORKFLOW_RECIPE_KEYS = {
  txt2img: "imagesPage.create",
  img2img: "imagesPage.transform",
  edit: "imagesPage.edit",
  inpaint: "imagesPage.inpaint",
  outpaint: "imagesPage.extend",
  upscale: "imagesPage.upscale",
  reference: "imagesPage.reference",
  controlnet: "imagesPage.controlNet",
} as const;

export function recipeWorkflowLabel(
  workflow: string | null | undefined,
  localize: Translator = translateEnglish,
): string {
  const id = workflow || "txt2img";
  if (!Object.hasOwn(BACKEND_WORKFLOW_RECIPE_KEYS, id)) return id;
  const labelKey = BACKEND_WORKFLOW_RECIPE_KEYS[id as keyof typeof BACKEND_WORKFLOW_RECIPE_KEYS];
  return localize(labelKey);
}

export function recipeWorkflowTab(workflow: string | null | undefined): WorkflowId {
  return WORKFLOW_TABS.find((t) => t.requires === workflow)?.id ?? "create";
}

const WORKFLOW_EXAMPLE_PROMPT_KEYS = {
  create: "imagesPage.createExamplePrompt",
  edit: "imagesPage.editExamplePrompt2",
  transform: "imagesPage.transformExamplePrompt",
  inpaint: "imagesPage.inpaintExamplePrompt2",
  extend: "imagesPage.extendExamplePrompt",
  upscale: "imagesPage.upscaleExamplePrompt2",
  reference: "imagesPage.referenceExamplePrompt2",
} as const;

export function workflowExamplePrompt(
  id: WorkflowId,
  localize: Translator = translateEnglish,
): string {
  return localize(WORKFLOW_EXAMPLE_PROMPT_KEYS[id]);
}

export const WORKFLOW_EXAMPLE_PROMPTS = Object.fromEntries(
  WORKFLOW_TABS.map(({ id }) => [id, workflowExamplePrompt(id)]),
) as Record<WorkflowId, string>;
