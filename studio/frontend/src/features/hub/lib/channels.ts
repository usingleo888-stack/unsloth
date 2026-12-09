// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { HfSortKey } from "@/features/hub/hooks/use-hub-model-search";
import {
  NewReleasesIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { ModelFormatFilter } from "../types";
import type { TranslationKey } from "@/i18n";

export type ChannelId =
  | "unsloth-trending"
  | "unsloth-latest"
  | "unsloth-safetensors";

export interface ChannelPreset {
  id: ChannelId;
  labelKey: TranslationKey;
  icon: IconSvgElement;
  hintKey: TranslationKey;
  owner?: string;
  tags?: readonly string[];
  query?: string;
  idSuffix?: string;
  format: ModelFormatFilter;
  sort: HfSortKey;
  finetunableOnly?: boolean;
}

export const CHANNEL_PRESETS: readonly ChannelPreset[] = [
  {
    id: "unsloth-trending",
    labelKey: "hubCatalogUi.channels.labelTrending",
    icon: SparklesIcon,
    hintKey: "hubCatalogUi.channels.hintTrending",
    owner: "unsloth",
    tags: ["gguf"],
    format: "recommended",
    sort: "trendingScore",
  },
  {
    id: "unsloth-latest",
    labelKey: "hubCatalogUi.channels.labelLatest",
    icon: NewReleasesIcon,
    hintKey: "hubCatalogUi.channels.hintLatest",
    owner: "unsloth",
    format: "all",
    // Trending weighed against creation date (lib/fresh-ranking.ts).
    sort: "fresh",
  },
  {
    id: "unsloth-safetensors",
    labelKey: "hubCatalogUi.channels.labelFineTune",
    icon: SlidersHorizontalIcon,
    hintKey: "hubCatalogUi.channels.hintFineTune",
    owner: "unsloth",
    format: "checkpoint",
    sort: "lastModified",
    finetunableOnly: true,
  },
];

export function findChannel(id: ChannelId | null): ChannelPreset | null {
  if (!id) return null;
  return CHANNEL_PRESETS.find((preset) => preset.id === id) ?? null;
}

export type HubSection = "trending" | "latest" | "finetune";

export const SECTION_TO_CHANNEL: Record<HubSection, ChannelId> = {
  trending: "unsloth-trending",
  latest: "unsloth-latest",
  finetune: "unsloth-safetensors",
};

export const CHANNEL_TO_SECTION: Record<ChannelId, HubSection> = {
  "unsloth-trending": "trending",
  "unsloth-latest": "latest",
  "unsloth-safetensors": "finetune",
};

export const HUB_SECTION_TITLE: Record<
  HubSection,
  TranslationKey
> = {
  trending: "hubCatalogUi.channels.sectionTrending",
  latest: "hubCatalogUi.channels.sectionLatest",
  finetune: "hubCatalogUi.channels.sectionFineTune",
};
