// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import type { EditorMcpId } from "./api/mcp-servers-api";

/** Technical metadata for editor MCPs. User-facing setup copy lives in the locale catalogs. */
type EditorCopy = {
  name: string;
  duplicate: RegExp;
  link: { url: string };
  /** Section of the MCP engines docs page with the app's install steps. */
  guide: string;
  /** Unreal: optional EngineWire project folder, read for its capability token. */
  projectField?: boolean;
  /** Unreal: Unsloth's level-save toolset, installed into the project. */
  installTools?: boolean;
  noPort?: boolean;
  more?: boolean;
  sandboxWarning?: boolean;
};

export const EDITOR_MCP: Record<EditorMcpId, EditorCopy> = {
  unity: {
    name: "Unity",
    duplicate: /unity/i,
    link: { url: "https://github.com/CoplayDev/unity-mcp" },
    guide: "unity",
    sandboxWarning: true,
  },
  unreal: {
    name: "Unreal Engine",
    duplicate: /unreal/i,
    link: {
      url: "https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor",
    },
    guide: "unreal-engine",
    sandboxWarning: true,
    projectField: true,
    installTools: true,
  },
  godot: {
    name: "Godot",
    duplicate: /godot/i,
    link: { url: "https://github.com/yurineko73/Godot-MCP-Native" },
    guide: "godot",
    more: true,
  },
  figma: {
    name: "Figma",
    duplicate: /figma/i,
    link: {
      url: "https://help.figma.com/hc/en-us/articles/39216419318551-Get-started-with-the-Figma-MCP-server",
    },
    guide: "figma",
    more: true,
  },
  roblox: {
    name: "Roblox Studio",
    duplicate: /roblox/i,
    link: { url: "https://create.roblox.com/docs/studio/mcp" },
    guide: "roblox-studio",
    noPort: true,
    more: true,
  },
};
