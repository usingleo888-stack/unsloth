// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InfoHint } from "@/components/ui/info-hint";
import { PanelResizeHandle } from "@/components/ui/panel-resize-handle";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent } from "@/components/ui/tooltip";
import { usePlatformStore } from "@/config/env";
import {
  NumericValueInput,
  isServedByLlamaCpp,
  presetLoadSettingNames,
  snapToStep,
} from "@/features/model-picker";
import { RetrievalSettingsSection } from "@/features/rag";
import { useLlamaUpdateCheck } from "@/hooks/use-llama-update-check";
import { useScrollFades } from "@/hooks/use-scroll-fades";
import { useSliderDraft } from "@/hooks/use-slider-draft";
import { useUiSpaceScale } from "@/hooks/use-ui-space-scale";
import {
  CHAT_SETTINGS_WIDTH_MIN,
  clampChatSettingsWidth,
  useChatSettingsWidth,
} from "@/hooks/use-chat-settings-width";
import { useIsCompact } from "@/hooks/use-mobile";
import { useT, translate } from "@/i18n";
import { ChevronDownStandardIcon } from "@/lib/chevron-icons";
import { toast } from "@/lib/toast";
import { cornerInsets, watchChatSettingsInset } from "@/lib/toast-offset";
import { cn } from "@/lib/utils";
import { Edit03Icon, LinkSquare02Icon, PanelRightIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { type CSSProperties, Fragment, type ReactNode } from "react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { OpenAICodeExecSection } from "./components/openai-code-exec-section";
import {
  SystemPromptEditorDialog,
  type SystemPromptEditorDraft,
  type SystemPromptEditorValue,
} from "./components/system-prompt-editor-dialog";
import { PermissionModeDropdown } from "./permission-mode-select";
import { resyncInferenceStatusAfterServerModelChange } from "./hooks/use-chat-model-runtime";
import {
  type ExternalProviderConfig,
  getExternalProviderApiKey,
  parseExternalModelId,
  promptCacheTtlAppliesToModel,
  promptCachingAppliesToModel,
  providerModelSupportsStudioTools,
} from "./external-providers";
import {
  BUILTIN_PRESETS,
  BUILTIN_PRESET_NAMES,
  type Preset,
  applyPresetForProvider,
  getBuiltinVariantName,
  getOrderedPresets,
  getPresetSaveState,
  getPresetSource,
  editedSamplingKey,
  isSamePresetConfig,
  MAX_TOKENS_MIN,
  localMaxTokensCeiling,
  toPresetParams,
} from "./presets/preset-policy";
import {
  applyPresetLoadConfig,
  capturePresetLoadConfig,
  formatPresetLoadConfigSummary,
  isSamePresetLoadConfig,
} from "./presets/preset-load-config";
import {
  type ProviderCapabilities,
  externalMaxTokensUnboundedAtMax,
  getExternalMaxOutputTokens,
  getExternalMinOutputTokens,
  modelCatalogVersion,
  providerSupportsBuiltinCodeExecution,
  providerSupportsFastMode,
  providerSupportsSamplingSeed,
  resolveExternalMaxTokensClamp,
  subscribeModelCatalog,
} from "./provider-capabilities";
import {
  clearInheritedSystemPrompt,
  inheritedSystemPrompt,
  isLocalModelPath,
  UNLIMITED_TOOL_CALLS,
  useChatRuntimeStore,
} from "./stores/chat-runtime-store";
import {
  DEFAULT_INFERENCE_PARAMS,
  MAX_SAMPLING_SEED,
  modelReadsSamplingSeed,
  type InferenceParams,
} from "./types/runtime";

import { effectiveMinPMode, isMinPMode } from "./lib/min-p-policy";
import { mlxSpecFallbackMessage } from "./lib/mlx-spec-fallback";
import { resolveQwenThinkingParams } from "./utils/qwen-sampling-table";

const SamplingFooter = lazy(() => import("./components/sampling-footer"));
const CHAT_SETTINGS_TOP =
  "var(--chat-settings-top, var(--studio-custom-titlebar-height, 0px))";
const CHAT_SETTINGS_DOCKED_WIDTH_VAR = "--studio-chat-settings-docked-width";

export { defaultInferenceParams, type Preset } from "./presets/preset-policy";
export type { InferenceParams } from "./types/runtime";

function canUseStorage(): boolean {
  return typeof window !== "undefined";
}

export function ParamSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onDraft,
  format,
  info,
  valueSize,
  disabled,
  inline,
  commitWhileDragging = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  onDraft?: (value: number | null) => void;
  format?: (value: number) => string | undefined;
  info?: ReactNode;
  valueSize?: number;
  disabled?: boolean;
  inline?: boolean;
  commitWhileDragging?: boolean;
}) {
  const commit = (v: number) => onChange(snapToStep(v, step, min, max));
  const { draft, sliderProps: draftProps } = useSliderDraft(
    value,
    commit,
    onDraft,
  );
  const sliderProps = commitWhileDragging
    ? { value: [value], onValueChange: ([v]: number[]) => commit(v) }
    : draftProps;
  const shown = draft ?? value;
  if (inline) {
    return (
      <div className="flex items-center gap-3">
        <div className="flex min-w-[calc(104px*var(--ui-space-scale,1))] shrink-0 items-center gap-1.5">
          <span className="text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
            {label}
          </span>
          {info && <InfoHint>{info}</InfoHint>}
        </div>
        <Slider
          min={min}
          max={max}
          step={step}
          {...sliderProps}
          className="min-w-0 flex-1"
          disabled={disabled}
        />
        <NumericValueInput
          value={shown}
          min={min}
          max={max}
          step={step}
          onChange={onChange}
          displayValue={format?.(shown)}
          ariaLabel={label}
          size={valueSize ?? 4}
          className="panel-number-input"
          disabled={disabled}
        />
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
            {label}
          </span>
          {info && <InfoHint>{info}</InfoHint>}
        </div>
        <NumericValueInput
          value={shown}
          min={min}
          max={max}
          step={step}
          onChange={onChange}
          displayValue={format?.(shown)}
          ariaLabel={label}
          size={valueSize ?? 4}
          className="panel-number-input"
          disabled={disabled}
        />
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        {...sliderProps}
        disabled={disabled}
      />
    </div>
  );
}

const COLLAPSIBLE_STATE_KEY = "unsloth_chat_collapsible_state";

function loadCollapsibleState(): Record<string, boolean> {
  if (!canUseStorage()) return {};
  try {
    const raw = localStorage.getItem(COLLAPSIBLE_STATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return {};
    }
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
      ),
    );
  } catch (error) {
    console.warn("Failed to load collapsible state from localStorage:", error);
    return {};
  }
}

function saveCollapsibleOpen(label: string, open: boolean) {
  if (!canUseStorage()) return;
  try {
    const state = loadCollapsibleState();
    state[label] = open;
    localStorage.setItem(COLLAPSIBLE_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function CollapsibleSection({
  label,
  labelHref,
  headerAction,
  onLabelClick,
  children,
  defaultOpen = false,
  first = false,
}: {
  label: string;
  /** Makes the label an external link; link and chevron are siblings, not <a> in <button>. */
  labelHref?: string;
  headerAction?: ReactNode;
  onLabelClick?: () => void;
  children?: ReactNode;
  defaultOpen?: boolean;
  first?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(() => {
    const saved = loadCollapsibleState();
    return Object.hasOwn(saved, label) ? saved[label] : defaultOpen;
  });

  const toggle = () => {
    const next = !open;
    setOpen(next);
    saveCollapsibleOpen(label, next);
  };

  const headerClasses = cn(
    "flex w-full items-center justify-between text-ui-12 font-medium normal-case tracking-[0.04em] text-nav-fg-muted transition-colors focus-visible:outline-none focus-visible:ring-0",
    // pt-2 centers the first label on the sidebar's New chat row.
    first ? "pt-2 pb-5" : "py-5",
  );

  return (
    <div
      className={cn(
        !first && "border-t border-[rgb(0_0_0_/_calc(0.13*var(--contrast-edge-gain,1)))] dark:border-[rgb(255_255_255_/_calc(0.09*var(--contrast-edge-gain,1)))]",
      )}
    >
      {labelHref ? (
        <div className={headerClasses}>
          <a
            href={labelHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex cursor-pointer items-center gap-1 leading-none transition-colors hover:text-nav-fg"
          >
            <span>{label}</span>
            <HugeiconsIcon icon={LinkSquare02Icon} className="size-3" />
          </a>
          <button
            type="button"
            onClick={toggle}
            aria-label={t(open ? "chatRunSettings.collapseSection" : "chatRunSettings.expandSection", { label })}
            className="flex shrink-0 cursor-pointer items-center leading-none transition-colors hover:text-nav-fg"
          >
            <HugeiconsIcon
              icon={ChevronDownStandardIcon}
              className={cn("size-3.5", open ? "rotate-0" : "-rotate-90")}
            />
          </button>
        </div>
      ) : headerAction ? (
        <div className={headerClasses}>
          <button
            type="button"
            onClick={onLabelClick ?? toggle}
            className="flex min-w-0 flex-1 cursor-pointer items-center text-left leading-none transition-colors hover:text-nav-fg"
          >
            <span className="leading-none">{label}</span>
          </button>
          <span className="flex shrink-0 items-center gap-1">
            {headerAction}
            <button
              type="button"
              onClick={toggle}
              aria-label={t(open ? "chatRunSettings.collapseSection" : "chatRunSettings.expandSection", { label })}
              className="flex shrink-0 cursor-pointer items-center leading-none transition-colors hover:text-nav-fg"
            >
              <HugeiconsIcon
                icon={ChevronDownStandardIcon}
                className={cn("size-3.5", open ? "rotate-0" : "-rotate-90")}
              />
            </button>
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={toggle}
          className={cn("cursor-pointer hover:text-nav-fg", headerClasses)}
        >
          <span className="leading-none">{label}</span>
          <span className="flex shrink-0 items-center leading-none">
            <HugeiconsIcon
              icon={ChevronDownStandardIcon}
              className={cn("size-3.5", open ? "rotate-0" : "-rotate-90")}
            />
          </span>
        </button>
      )}
      {open && <div className="pb-5">{children}</div>}
    </div>
  );
}

interface ChatSettingsPanelProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  modelConfig?: ReactNode;
  /** Rendered last, collapsed by default. */
  modelInfo?: ReactNode;
  isExternalModel?: boolean;
  providerCapabilities?: ProviderCapabilities | null;
  activeExternalProvider?: ExternalProviderConfig | null;
  onExternalProviderChange?: (provider: ExternalProviderConfig) => void;
  externalProviderType?: string | null;
}

function specFallbackMessage({
  reason,
  drafter,
  isLocalGguf,
  updateAvailable,
}: {
  reason: string;
  drafter: "MTP" | "DSpark" | "DFlash" | "ngram-mod";
  isLocalGguf: boolean;
  updateAvailable: boolean;
}): string {
  switch (reason) {
    case "mla_mtp_disabled":
      return translate("chatRuntime.mtpDefaultOff");
    case "mtp_partial_offload":
      // Not the default copy: this build supports MTP, and a Manual layer count is the user's choice.
      return translate("chatRuntime.mtpPartialOffload");
    case "drafter_no_vram":
      // Only the drafter is off: the backend substitutes zero-VRAM ngram-mod where available.
      return translate("chatRuntime.drafterNoVram", { drafter });
    case "drafter_moe_spill":
      return translate("chatRuntime.drafterExpertSpill", { drafter });
    case "runtime_error":
      return translate("chatRuntime.drafterRuntimeFailed", { drafter });
    case "drafter_unloadable":
      // The file is present but unloadable as a draft, so neither placement nor network is the remedy.
      return translate("chatRuntime.mtpCannotOpen");
    case "drafter_not_found":
      if (drafter === "DSpark") {
        return isLocalGguf
          ? translate("chatRuntime.dsparkMissing")
          : translate("chatRuntime.dsparkDownloadFailed");
      }
      if (drafter === "DFlash") {
        return isLocalGguf
          ? translate("chatRuntime.dflashMissing")
          : translate("chatRuntime.dflashDownloadFailed");
      }
      return isLocalGguf
        ? translate("chatRuntime.mtpMissing")
        : translate("chatRuntime.mtpDownloadFailed");
    default:
      return [
        translate("chatRuntime.drafterUnavailable", { drafter }),
        updateAvailable && translate("chatRuntime.updateToEnableDrafter"),
      ].filter(Boolean).join(" ");
  }
}

export function ChatSettingsPanel({
  open,
  onOpenChange,
  modelConfig = null,
  modelInfo = null,
  isExternalModel = false,
  providerCapabilities = null,
  activeExternalProvider = null,
  onExternalProviderChange,
  externalProviderType = null,
}: ChatSettingsPanelProps) {
  const asideRef = useRef<HTMLElement>(null);
  const t = useT();
  const params = useChatRuntimeStore((s) => s.params);
  const setParams = useChatRuntimeStore((s) => s.setParams);
  const {
    width: settingsWidth,
    max: settingsMax,
    scale: settingsScale,
    stored: settingsStored,
    setWidth: setSettingsWidth,
    resetWidth: resetSettingsWidth,
  } = useChatSettingsWidth();
  // Unknown providers use the OpenAI-compat shape, so these flags never undercount.
  const showTemperature =
    !isExternalModel || Boolean(providerCapabilities?.temperature);
  const showTopP = !isExternalModel || Boolean(providerCapabilities?.topP);
  const showTopK = !isExternalModel || Boolean(providerCapabilities?.topK);
  const isVllm = isExternalModel && externalProviderType === "vllm";
  const showMinP = !isExternalModel || Boolean(providerCapabilities?.minP);
  const showRepetitionPenalty =
    !isExternalModel || Boolean(providerCapabilities?.repetitionPenalty);
  const showPresencePenalty =
    !isExternalModel || Boolean(providerCapabilities?.presencePenalty);
  const isCompact = useIsCompact();
  const uiSpaceScale = useUiSpaceScale();
  const activeGgufVariant = useChatRuntimeStore((s) => s.activeGgufVariant);
  const loadedIsGguf = useChatRuntimeStore((s) => s.loadedIsGguf);
  const activeNativePathToken = useChatRuntimeStore(
    (s) => s.activeNativePathToken,
  );
  useEffect(() => {
    if (!open || isCompact) return;
    return watchChatSettingsInset(
      cornerInsets,
      asideRef.current,
      settingsWidth * settingsScale,
      uiSpaceScale,
    );
  }, [open, isCompact, settingsWidth, settingsScale, uiSpaceScale]);
  useEffect(() => {
    const panel = asideRef.current;
    if (!open || isCompact || !panel) return;
    // On the strip, not <html>: an inherited root var restyles the thread every drag frame.
    let frame: HTMLElement | null = null;
    const apply = () => {
      const next = document.querySelector<HTMLElement>(
        '[data-slot="sidebar-container"][data-windows-glass-frame]',
      );
      if (frame && frame !== next) {
        frame.style.removeProperty(CHAT_SETTINGS_DOCKED_WIDTH_VAR);
      }
      frame = next;
      // Unrounded: offsetWidth leaves a sub-pixel seam.
      frame?.style.setProperty(
        CHAT_SETTINGS_DOCKED_WIDTH_VAR,
        `${panel.getBoundingClientRect().width}px`,
      );
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(panel);
    const pinObserver = new MutationObserver(apply);
    pinObserver.observe(document.documentElement, {
      attributeFilter: ["data-sidebar-glass-frame"],
    });
    return () => {
      observer.disconnect();
      pinObserver.disconnect();
      frame?.style.removeProperty(CHAT_SETTINGS_DOCKED_WIDTH_VAR);
    };
  }, [open, isCompact]);
  const currentCheckpoint = params.checkpoint;
  const activeModelIsLocal = useChatRuntimeStore(
    (s) => s.activeModelIsLocal,
  );
  const loadedContextLength = useChatRuntimeStore((s) => s.loadedContextLength);
  const isGguf = isServedByLlamaCpp({
    loadedIsGguf,
    activeGgufVariant,
    activeNativePathToken,
    checkpoint: currentCheckpoint,
  });
  const activeModel = useChatRuntimeStore(
    (s) => s.models.find((m) => m.id === currentCheckpoint) ?? null,
  );
  const loadedEngine = useChatRuntimeStore((s) => s.loadedEngine);
  // Same call the request body makes, so the panel cannot offer a seed the body drops.
  const showSeed = isExternalModel
    ? providerSupportsSamplingSeed(externalProviderType)
    : modelReadsSamplingSeed(activeModel, loadedEngine);
  const platformDeviceType = usePlatformStore((s) => s.deviceType);
  // Unified memory, not just Darwin: an Intel Mac spills to system RAM like a PC.
  const isUnifiedMemory = usePlatformStore((s) => s.appleSilicon);
  const platformChatOnlyReason = usePlatformStore((s) => s.chatOnlyReason);
  const platformMlxInference = usePlatformStore((s) => s.mlxInference);
  const loadSettingNames = presetLoadSettingNames(
    isGguf,
    platformDeviceType,
    platformChatOnlyReason,
    platformMlxInference,
  );
  // The backend's own classification: the native token survives a switch to a remote GGUF, and
  // org/name.gguf is a repo id, not a file.
  const isLocalGguf =
    isGguf && (activeModelIsLocal || isLocalModelPath(currentCheckpoint ?? ""));
  const maxContextLength = useChatRuntimeStore(
    (s) => s.maxContextLength,
  );
  const customContextLength = useChatRuntimeStore((s) => s.customContextLength);
  const kvCacheDtype = useChatRuntimeStore((s) => s.kvCacheDtype);
  const mlxKvQuant = useChatRuntimeStore((s) => s.mlxKvQuant);
  const gpuMemoryMode = useChatRuntimeStore((s) => s.gpuMemoryMode);
  const gpuLayers = useChatRuntimeStore((s) => s.gpuLayers);
  const nCpuMoe = useChatRuntimeStore((s) => s.nCpuMoe);
  const tensorParallel = useChatRuntimeStore((s) => s.tensorParallel);
  const disableVision = useChatRuntimeStore((s) => s.disableVision);
  const specDraftNMax = useChatRuntimeStore((s) => s.specDraftNMax);
  const nParallel = useChatRuntimeStore((s) => s.nParallel);
  const reasoningBudget = useChatRuntimeStore((s) =>
    s.reasoningBudget === s.loadedReasoningBudget
      ? (s.loadedReasoningBudgetRequested ?? s.reasoningBudget)
      : s.reasoningBudget,
  );
  const reasoningBudgetMessage = useChatRuntimeStore(
    (s) =>
      s.reasoningBudgetMessage === s.loadedReasoningBudgetMessage
        ? (s.loadedReasoningBudgetMessageRequested ?? s.reasoningBudgetMessage)
        : s.reasoningBudgetMessage,
  );
  const nBatch = useChatRuntimeStore((s) => s.nBatch);
  const nUbatch = useChatRuntimeStore((s) => s.nUbatch);
  const speculativeType = useChatRuntimeStore((s) => s.speculativeType);
  const specFallbackReason = useChatRuntimeStore((s) => s.specFallbackReason);
  const specDrafterKind = useChatRuntimeStore((s) => s.specDrafterKind);
  const loadedSpeculativeType = useChatRuntimeStore(
    (s) => s.loadedSpeculativeType,
  );
  // The loaded kind, not the pending control: the notice explains a fallback that already happened.
  const speculativeDrafterLabel: "MTP" | "DSpark" | "DFlash" | "ngram-mod" =
    // Before the drafter kind: ngram-mod opens none, so spec_drafter_kind still holds MTP's.
    loadedSpeculativeType === "ngram"
      ? "ngram-mod"
      : (specDrafterKind ?? speculativeType) === "dspark"
        ? "DSpark"
        : (specDrafterKind ?? speculativeType) === "dflash"
          ? "DFlash"
          : "MTP";
  const mtpUpdatable =
    specFallbackReason === "binary_no_mtp" ||
    specFallbackReason === "binary_outdated";
  const {
    status: llamaUpdateStatus,
    applying: llamaUpdating,
    apply: applyLlamaUpdate,
  } = useLlamaUpdateCheck({
    enabled: mtpUpdatable,
    onReloadRequired: resyncInferenceStatusAfterServerModelChange,
  });
  const handleMtpUpdate = useCallback(async () => {
    const result = await applyLlamaUpdate();
    if (result.ok) {
      const reloadHint = result.reloadRequired
        ? /reloaded/i.test(result.message ?? "")
          ? ` ${t("chatRunSettings.modelReloaded")}`
          : ` ${t("chatRunSettings.reloadModelToEnableDrafter", { drafter: speculativeDrafterLabel })}`
        : "";
      toast.success(
        `${t("chatRunSettings.llamaUpdated", { tag: result.tag ?? t("chatRunSettings.latestBuild") })}${reloadHint}`,
      );
    } else {
      toast.error(t("chatRunSettings.llamaUpdateFailed", { reason: result.error ?? t("chatRunSettings.unknownError") }));
    }
  }, [applyLlamaUpdate, speculativeDrafterLabel, t]);
  const loadedEffectiveContext = customContextLength ?? loadedContextLength;
  const showSpecFallback =
    !isExternalModel &&
    isGguf &&
    specFallbackReason != null &&
    (speculativeType === "auto" ||
      speculativeType === "mtp" ||
      speculativeType === "mtp+ngram" ||
      speculativeType === "dspark" ||
      speculativeType === "dflash" ||
      // ngram-mod runs no drafter, so only the binary stand-down reaches it.
      speculativeType === "ngram");
  const loadedIsMlx = useChatRuntimeStore((s) => s.loadedIsMlx);
  const mlxSpecFallback =
    !isExternalModel && loadedIsMlx && specFallbackReason != null
      ? mlxSpecFallbackMessage(specFallbackReason, specDrafterKind, t)
      : null;
  const showContextVramWarning =
    !isExternalModel &&
    isGguf &&
    maxContextLength != null &&
    loadedEffectiveContext != null &&
    loadedEffectiveContext > maxContextLength;
  const showLoadedDiagnostics =
    showSpecFallback || mlxSpecFallback != null || showContextVramWarning;
  const hasModelContent = showLoadedDiagnostics;
  const setActivePresetSource = useChatRuntimeStore(
    (s) => s.setActivePresetSource,
  );
  const activePresetSource = useChatRuntimeStore((s) => s.activePresetSource);
  const customPresets = useChatRuntimeStore((s) => s.customPresets);
  const setCustomPresets = useChatRuntimeStore((s) => s.setCustomPresets);
  const activePreset = useChatRuntimeStore((s) => s.activePreset);
  const setActivePreset = useChatRuntimeStore((s) => s.setActivePreset);
  const settingsHydrated = useChatRuntimeStore((s) => s.settingsHydrated);
  const threadScopedSettingsPending = useChatRuntimeStore(
    (s) => s.threadScopedSettingsPending,
  );

  const baseContext = loadedContextLength;
  const [presetNameInput, setPresetNameInput] = useState(activePreset);
  const [systemPromptEditorOpen, setSystemPromptEditorOpen] = useState(false);
  const systemPromptInherited = useChatRuntimeStore(
    (s) =>
      systemPromptEditorOpen &&
      !s.threadScopedSettingsPending &&
      inheritedSystemPrompt() !== undefined,
  );
  // Held here, not in the dialog: the Sheet/aside switch at the compact breakpoint remounts it.
  const [systemPromptEditorDraft, setSystemPromptEditorDraft] =
    useState<SystemPromptEditorDraft | null>(null);
  // Raw draft until blur: clamping mid-entry would rewrite the box.
  const [seedDraft, setSeedDraft] = useState<string | null>(null);
  // Save's mousedown blurs before React re-renders, so onClick needs this pre-blur commit value.
  const committedSeed = useMemo<number | null>(() => {
    if (seedDraft === null) return params.seed ?? null;
    const digits = seedDraft.replace(/^0+(?=\d)/, "");
    if (digits === "") return null;
    return digits.length > 10
      ? MAX_SAMPLING_SEED
      : Math.min(Number(digits), MAX_SAMPLING_SEED);
  }, [params.seed, seedDraft]);
  const paramsWithCommittedSeed = useMemo(
    () =>
      committedSeed === (params.seed ?? null)
        ? params
        : { ...params, seed: committedSeed },
    [committedSeed, params],
  );
  // Removing a focused element fires no blur, so drop the draft here.
  useEffect(() => {
    setSeedDraft(null);
  }, [currentCheckpoint, showSeed]);
  const systemPromptBoxRef = useRef<HTMLTextAreaElement>(null);
  const [systemPromptOverflows, setSystemPromptOverflows] = useState(false);
  const promptObserverRef = useRef<ResizeObserver | null>(null);
  const measurePromptRef = useRef<() => void>(() => {});
  // Callback ref: the textarea remounts when the section reopens.
  const attachPromptBox = useCallback((node: HTMLTextAreaElement | null) => {
    systemPromptBoxRef.current = node;
    promptObserverRef.current?.disconnect();
    promptObserverRef.current = null;
    if (!node || typeof ResizeObserver === "undefined") return;
    // A drag resizes via a custom property without re-rendering.
    const observer = new ResizeObserver(() => measurePromptRef.current());
    observer.observe(node);
    promptObserverRef.current = observer;
    measurePromptRef.current();
  }, []);
  const [activePresetBaseline, setActivePresetBaseline] = useState(params);
  const presets = useMemo(() => {
    return getOrderedPresets(customPresets);
  }, [customPresets]);
  const activePresetDefinition = useMemo(
    () => presets.find((preset) => preset.name === activePreset) ?? null,
    [activePreset, presets],
  );
  const activeCustomPreset = useMemo(
    () => customPresets.find((preset) => preset.name === activePreset) ?? null,
    [activePreset, customPresets],
  );
  const activeBuiltinPreset = useMemo(
    () =>
      BUILTIN_PRESETS.find((preset) => preset.name === activePreset) ?? null,
    [activePreset],
  );
  const hasUnsavedPresetChanges = useMemo(() => {
      if (activePresetDefinition == null) {
        return false;
      }
      const samplingChanged =
        activePresetDefinition.name === "Default"
          ? activePresetSource === "modified" ||
            committedSeed !== (params.seed ?? null)
          : !isSamePresetConfig(
              activePresetDefinition.params,
              paramsWithCommittedSeed,
            );
      const currentLoadConfig = capturePresetLoadConfig();
      const loadChanged = !isSamePresetLoadConfig(
        activePresetDefinition.loadConfig,
        currentLoadConfig,
      );
      return samplingChanged || loadChanged;
  }, [
    activePresetDefinition,
    activePresetSource,
    params,
    committedSeed,
    paramsWithCommittedSeed,
    customContextLength,
    loadedContextLength,
    kvCacheDtype,
    mlxKvQuant,
    gpuMemoryMode,
    gpuLayers,
    nCpuMoe,
    tensorParallel,
    disableVision,
    speculativeType,
    specDraftNMax,
    nParallel,
    reasoningBudget,
    reasoningBudgetMessage,
    nBatch,
    nUbatch,
    params.maxSeqLength,
  ]);
  const activePresetLoadSummary = useMemo(
    () => formatPresetLoadConfigSummary(activePresetDefinition?.loadConfig),
    [activePresetDefinition],
  );
  const currentLoadSummary = useMemo(
    () => formatPresetLoadConfigSummary(capturePresetLoadConfig()),
    [
      customContextLength,
      loadedContextLength,
      kvCacheDtype,
      mlxKvQuant,
      gpuMemoryMode,
      gpuLayers,
      nCpuMoe,
      tensorParallel,
      disableVision,
      speculativeType,
      specDraftNMax,
      nParallel,
      reasoningBudget,
      reasoningBudgetMessage,
      nBatch,
      nUbatch,
      params.maxSeqLength,
    ],
  );
  const presetSaveState = useMemo(
    () =>
      getPresetSaveState({
        rawName: presetNameInput,
        activePreset,
        presets,
        hasUnsavedPresetChanges,
      }),
    [activePreset, hasUnsavedPresetChanges, presetNameInput, presets],
  );
  const presetSaveTitle = (() => {
    switch (presetSaveState.mode) {
      case "disabled":
        return t("chatRunSettings.enterPresetName");
      case "copy-builtin":
        return presetSaveState.canSubmit
          ? t("chatRunSettings.saveCurrentSettingsAsPreset", {
              name: getBuiltinVariantName(
                presetNameInput.trim(),
                new Set(presets.map((preset) => preset.name)),
              ),
            })
          : t("chatRunSettings.noUnsavedPresetChanges");
      case "overwrite-active":
        return presetSaveState.canSubmit
          ? t("chatRunSettings.saveCurrentSettingsToPreset")
          : t("chatRunSettings.noUnsavedPresetChanges");
      case "overwrite-other":
        return t("chatRunSettings.overwritePreset", {
          name: presetNameInput.trim(),
        });
      case "create":
        return t("chatRunSettings.saveCurrentSettingsAsPreset", {
          name: presetNameInput.trim(),
        });
    }
  })();
  const presetSaveButtonLabel =
    presetSaveState.buttonLabel === "Saved"
      ? t("chatRunSettings.presetSaved")
      : t("common.save");
  const currentSystemPrompt = params.systemPrompt ?? "";
  const currentSystemVariables = params.systemVariables ?? "";
  const externalSelection = currentCheckpoint
    ? parseExternalModelId(currentCheckpoint)
    : null;
  // Budget, duration and dedupe are knobs of Unsloth's own tool loop, which external turns run
  // only when the provider supports Unsloth tools (`=== true`, the same test the request uses).
  const showStudioToolLoopControls =
    !isExternalModel ||
    providerModelSupportsStudioTools(
      externalProviderType,
      externalSelection?.modelId,
    ) === true;
  const showToolNudge = !isExternalModel || externalProviderType === "omlx";

  const showPromptCacheTtlControl = Boolean(
    activeExternalProvider &&
      promptCacheTtlAppliesToModel(
        activeExternalProvider.providerType,
        externalSelection?.modelId,
      ),
  );
  const showPromptCachingControl =
    activeExternalProvider != null &&
    promptCachingAppliesToModel(
      activeExternalProvider.providerType,
      externalSelection?.modelId,
    );
  const promptCachingEnabled =
    activeExternalProvider?.enablePromptCaching !== false;
  // The OpenRouter cap comes from the live catalog, which can land after this panel renders.
  useSyncExternalStore(subscribeModelCatalog, modelCatalogVersion);
  const maxTokensMax = isExternalModel
    ? getExternalMaxOutputTokens(
        externalProviderType,
        externalSelection?.modelId,
        activeExternalProvider?.maxOutputTokens,
      )
    : localMaxTokensCeiling(baseContext, params.maxSeqLength);
  const maxTokensUnboundedAtMax =
    isExternalModel &&
    externalMaxTokensUnboundedAtMax(
      externalProviderType,
      externalSelection?.modelId,
      activeExternalProvider?.maxOutputTokens,
    );
  const showOpenAICodeExecSection =
    activeExternalProvider != null &&
    providerSupportsBuiltinCodeExecution(
      activeExternalProvider.providerType,
      externalSelection?.modelId,
      activeExternalProvider.baseUrl,
    ) &&
    activeExternalProvider.providerType === "openai";
  const showFastModeControl =
    activeExternalProvider != null &&
    providerSupportsFastMode(
      activeExternalProvider.providerType,
      externalSelection?.modelId,
    );
  const activeThreadId = useChatRuntimeStore((s) => s.activeThreadId);
  const openAiApiKeyForSection =
    activeExternalProvider && !activeExternalProvider.hasApiKey
      ? getExternalProviderApiKey(activeExternalProvider.id) || null
      : null;

  function set<K extends keyof InferenceParams>(key: K) {
    return (v: InferenceParams[K]) => {
      const nextParams = {
        ...useChatRuntimeStore.getState().params,
        [key]: v,
        ...(key === "minP" ? { minPMode: "custom" as const } : {}),
      };
      const nextSource = isSamePresetConfig(activePresetBaseline, nextParams)
        ? getPresetSource(activePreset)
        : "modified";
      setActivePresetSource(nextSource, editedSamplingKey(key));
      setParams(nextParams, {
        minPChoiceEdited: key === "minP" || key === "minPMode",
      });
    };
  }

  const setSeed = set("seed");

  useEffect(() => {
    const clampedMaxTokens = resolveExternalMaxTokensClamp({
      settingsHydrated,
      hasActiveExternalProvider: activeExternalProvider != null,
      isExternalModel,
      maxTokens: params.maxTokens,
      maxTokensMax,
    });
    if (clampedMaxTokens == null) {
      return;
    }
    const nextParams = { ...params, maxTokens: clampedMaxTokens };
    const nextSource = isSamePresetConfig(activePresetBaseline, nextParams)
      ? getPresetSource(activePreset)
      : "modified";
    setActivePresetSource(nextSource);
    setParams(nextParams);
  }, [
    activeExternalProvider,
    activePreset,
    activePresetBaseline,
    isExternalModel,
    maxTokensMax,
    setParams,
    params,
    settingsHydrated,
    setActivePresetSource,
  ]);

  function applyPresetParamsWithinCurrentLimits(
    preset: Preset,
  ): InferenceParams {
    const nextParams = applyPresetForProvider(params, preset, isVllm ? "vllm" : null);
    // Without a provider maxTokensMax is the fallback, so applying here would lower it for good.
    if (!isExternalModel || activeExternalProvider == null) return nextParams;
    return {
      ...nextParams,
      maxTokens: Math.min(nextParams.maxTokens, maxTokensMax),
    };
  }

  function applyPreset(name: string) {
    if (!settingsHydrated) {
      return;
    }
    const p = presets.find((pr) => pr.name === name);
    if (p) {
      setParams(applyPresetParamsWithinCurrentLimits(p), {
        minPChoiceEdited: true,
        fromPreset: true,
        pinsSampling: getPresetSource(name) === "custom",
      });
      if (p.loadConfig) {
        applyPresetLoadConfig(p.loadConfig);
      }
      setActivePreset(name);
      setActivePresetSource(getPresetSource(name));
      if (p.loadConfig && params.checkpoint) {
        toast.info(t("chatRunSettings.reloadPreset"));
      }
    }
  }

  function savePresetWithName(rawName: string) {
    if (!settingsHydrated) {
      return;
    }
    const trimmed = rawName.trim();
    if (!trimmed) {
      toast.error(t("chatRunSettings.enterPresetName"));
      return;
    }
    const usedNames = new Set([
      ...BUILTIN_PRESET_NAMES,
      ...customPresets.map((preset) => preset.name),
    ]);
    const saveName = BUILTIN_PRESET_NAMES.has(trimmed)
      ? getBuiltinVariantName(trimmed, usedNames)
      : trimmed;
    const next = customPresets.filter((p) => p.name !== saveName);
    const loadConfig = capturePresetLoadConfig();
    // Live, as set() does: a number box this click blurred is not in this render's `params` yet.
    const live = useChatRuntimeStore.getState().params;
    const saved = seedDraft === null ? live : { ...live, seed: committedSeed };
    const merged = [
      ...next,
      {
        name: saveName,
        params: toPresetParams(saved),
        ...(loadConfig ? { loadConfig } : {}),
      },
    ];
    setCustomPresets(merged);
    // As a pick does: drop the hand edits filed under the loaded model, or Default replays them.
    setParams(saved, { fromPreset: true, pinsSampling: true });
    setActivePreset(saveName);
    setActivePresetSource("custom");
    setPresetNameInput(saveName);
  }

  function deletePreset(name: string) {
    if (!settingsHydrated) {
      return;
    }
    const hasCustomPreset = customPresets.some(
      (preset) => preset.name === name,
    );
    if (!hasCustomPreset) {
      return;
    }
    const fallbackPreset =
      BUILTIN_PRESETS.find((preset) => preset.name === "Default") ?? null;
    const next = customPresets.filter((preset) => preset.name !== name);
    setCustomPresets(next);
    if (activePreset === name) {
      if (fallbackPreset) {
        setParams(
          applyPresetParamsWithinCurrentLimits(fallbackPreset),
          { minPChoiceEdited: true, fromPreset: true },
        );
        if (fallbackPreset.loadConfig) {
          applyPresetLoadConfig(fallbackPreset.loadConfig);
        }
        setActivePreset(fallbackPreset.name);
        setActivePresetSource("builtin-default");
      }
    }
  }

  const editorContext = useRef({ epoch: 0, checkpoint: "", prompt: "" });

  function openSystemPromptEditor() {
    setSystemPromptEditorDraft(null);
    const state = useChatRuntimeStore.getState();
    editorContext.current = {
      epoch: state.activeThreadEpoch,
      checkpoint: state.params.checkpoint,
      prompt: currentSystemPrompt,
    };
    setSystemPromptEditorOpen(true);
  }

  async function saveSystemPromptEditor(value: SystemPromptEditorValue, clearDefault = false) {
    const context = editorContext.current;
    function currentParams() {
      const state = useChatRuntimeStore.getState();
      if (state.activeThreadEpoch !== context.epoch || state.params.checkpoint !== context.checkpoint ||
          (state.params.systemPrompt ?? "") !== context.prompt) {
        throw new Error(t("chatRunSettings.promptChanged"));
      }
      return state.params;
    }
    if (clearDefault) {
      currentParams();
      await clearInheritedSystemPrompt(context.prompt);
    }
    const nextParams = { ...currentParams(), ...value };
    const nextSource = isSamePresetConfig(activePresetBaseline, nextParams)
      ? getPresetSource(activePreset)
      : "modified";
    setActivePresetSource(nextSource);
    setParams(nextParams);
  }

  useEffect(() => {
    if (activePresetSource !== "modified") {
      setActivePresetBaseline(params);
    }
  }, [activePresetSource, params]);

  useEffect(() => {
    if (!settingsHydrated) {
      return;
    }
    if (presets.some((preset) => preset.name === activePreset)) {
      const expectedSource = getPresetSource(activePreset);
      if (
        activePresetSource !== "modified" &&
        activePresetSource !== expectedSource
      ) {
        setActivePresetSource(expectedSource);
      }
      return;
    }
    setActivePreset(translate("settings.connectionUi.defaultValue"));
    setActivePresetSource("builtin-default");
  }, [
    activePreset,
    activePresetSource,
    presets,
    setActivePreset,
    setActivePresetSource,
    settingsHydrated,
  ]);

  useEffect(() => {
    setPresetNameInput(activePreset);
  }, [activePreset]);

  useEffect(() => {
    if (!open) {
      setSystemPromptEditorOpen(false);
    }
  }, [open]);

  useEffect(() => {
    measurePromptRef.current = () => {
      const el = systemPromptBoxRef.current;
      setSystemPromptOverflows(
        currentSystemPrompt.length > 0 &&
          el != null &&
          el.clientHeight > 0 &&
          el.scrollHeight > el.clientHeight + 1,
      );
    };
    measurePromptRef.current();
  }, [currentSystemPrompt, open]);

  useEffect(() => () => promptObserverRef.current?.disconnect(), []);

  const {
    attach: attachSettingsScroll,
    onScroll: onSettingsScroll,
    className: settingsFadeClass,
  } = useScrollFades();

  const settingsContent = (
    <>
      <div className="hint-on-hover flex h-full min-h-0 flex-col">
      {/* Header outside the scroll area so the scrollbar never shifts the close button. */}
      <div className="flex h-[var(--studio-chat-header-height,48px)] shrink-0 items-start gap-2 bg-panel-surface pl-[calc(18px*var(--ui-space-scale,1))] pr-[calc(18px*var(--ui-space-scale,1))] pt-[var(--studio-chat-header-padding-top,11px)]">
        {isCompact ? (
          <span className="flex h-[var(--studio-chat-control-height,34px)] flex-1 items-center text-ui-16 font-semibold tracking-[0em] dark:tracking-[0.015em] text-nav-fg">
            {t("chatRunSettings.runSettings")}
          </span>
        ) : (
          <>
            <span className="flex h-[var(--studio-chat-control-height,34px)] flex-1 items-center text-ui-16 font-semibold tracking-[0em] dark:tracking-[0.015em] text-nav-fg">
              {t("chatRunSettings.runSettings")}
            </span>
            <Tooltip key={open ? "open" : "closed"}>
                <TooltipPrimitive.Trigger asChild={true}>
                <button
                  type="button"
                  onClick={() => onOpenChange?.(false)}
                  className="mt-[calc((var(--studio-chat-control-height,33px)-30px*var(--ui-space-scale,1))/2)] flex size-[calc(30px*var(--ui-space-scale,1))] cursor-pointer items-center justify-center rounded-[10px] text-nav-icon-idle dark:text-nav-fg-muted transition-colors hover:bg-nav-surface-hover hover:text-black dark:hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  aria-label={t("chatRunSettings.closeRunSettings")}
                >
                  <HugeiconsIcon
                    icon={PanelRightIcon}
                    strokeWidth={1.75}
                    className="size-icon"
                  />
                </button>
              </TooltipPrimitive.Trigger>
              <TooltipContent
                side="bottom"
                sideOffset={6}
                className="tooltip-compact"
              >
                {t("chatRunSettings.closeRunSettings")}
              </TooltipContent>
            </Tooltip>
          </>
        )}
      </div>

      <div
        ref={attachSettingsScroll}
        onScroll={onSettingsScroll}
        className={cn(
          "run-settings-scroll panel-scroll-fade relative min-h-0 flex-1 overflow-y-auto",
          settingsFadeClass,
        )}
      >
      <div className="px-[calc(18px*var(--ui-space-scale,1))] pt-3">
        {(hasModelContent || modelConfig) && (
              <CollapsibleSection label={t("settings.connectionUi.model")} defaultOpen={true} first={true}>
            <div className="flex flex-col gap-5">
              {modelConfig}
              {showSpecFallback && (
                <div className="rounded-lg bg-amber-500/[0.08] px-3 py-2 text-ui-12 leading-[1.4] text-nav-fg/80">
                  <p>
                    {specFallbackMessage({
                      reason: specFallbackReason,
                      drafter: speculativeDrafterLabel,
                      isLocalGguf,
                      updateAvailable: Boolean(llamaUpdateStatus?.llama.update_available),
                    })}
                  </p>
                  {mtpUpdatable && llamaUpdateStatus?.llama.update_available && (
                    <Button
                      size="sm"
                      className="corner-squircle mt-2 text-ui-12"
                      onClick={handleMtpUpdate}
                      disabled={llamaUpdating}
                      data-test-id="mtp-update-button"
                    >
                      {llamaUpdating ? t("chatRunSettings.updatingLlama") : t("chatRunSettings.updateLlama")}
                    </Button>
                  )}
                </div>
              )}
              {mlxSpecFallback && (
                <div className="rounded-lg bg-amber-500/[0.08] px-3 py-2 text-ui-12 leading-[1.4] text-nav-fg/80">
                  <p>{mlxSpecFallback}</p>
                </div>
              )}
              {showContextVramWarning && (
                <p className="text-ui-11 text-amber-500">
                  {isUnifiedMemory ? (
                    t("chatRunSettings.memoryEstimate", { count: maxContextLength?.toLocaleString() })
                  ) : (
                    t("chatRunSettings.vramEstimate", { count: maxContextLength?.toLocaleString() })
                  )}
                </p>
              )}
            </div>
          </CollapsibleSection>
        )}

        <CollapsibleSection
          label={t("chatRunSettings.preset")}
          headerAction={
            <InfoHint>
              {t("chatRunSettings.presetLoadSettings", { summary: loadSettingNames })}
              {currentLoadSummary ? (
                <>
                  {" "}
                  {t("chatRunSettings.activeNow")} {currentLoadSummary}.
                </>
              ) : null}
              {activePresetLoadSummary &&
              activePresetLoadSummary !== currentLoadSummary ? (
                <>
                  {" "}
                  {t("chatRunSettings.savedInPreset")} {activePresetLoadSummary}.
                </>
              ) : null}
            </InfoHint>
          }
          defaultOpen={true}
          first={!hasModelContent && !modelConfig}
        >
          <div className="flex flex-col gap-2">
            <DropdownMenu>
                  <DropdownMenuTrigger asChild={true}>
                <div
                  className="w-full min-w-0 cursor-pointer outline-none focus-visible:outline-none"
                  aria-label={t("chatRunSettings.openPresetList")}
                >
                  <InputGroup className="panel-input-group">
                    <InputGroupInput
                      id="inference-preset-name"
                      value={presetNameInput === "Default" ? t("chatRunSettings.defaultPreset") : presetNameInput}
                      onChange={(e) => setPresetNameInput(e.target.value)}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (
                          e.key === "Enter" &&
                          settingsHydrated &&
                          presetSaveState.canSubmit
                        ) {
                          e.preventDefault();
                          savePresetWithName(presetNameInput);
                        }
                        e.stopPropagation();
                      }}
                      placeholder={t("chatRunSettings.presetName")}
                      maxLength={80}
                      autoComplete="off"
                      className={cn(
                        "!h-9 min-h-0 min-w-0 self-stretch !pl-3.5 !pr-2 py-0 text-ui-13 font-medium leading-9 text-nav-fg md:text-ui-13",
                        presetSaveState.isSaveReady &&
                          "placeholder:text-foreground/50",
                      )}
                      aria-label={t("chatRunSettings.inferencePresetName")}
                    />
                    <InputGroupAddon
                      align="inline-end"
                      className="min-h-0 shrink-0 gap-0 self-stretch border-0 py-0 pl-0 !pr-1 has-[>button]:mr-0 !cursor-pointer"
                    >
                      <span
                        className="!h-7 min-h-7 !w-7 min-w-7 shrink-0 self-center inline-flex items-center justify-center rounded-full border-0 px-0 text-[#a0a097] dark:text-nav-fg pointer-events-none"
                        aria-hidden="true"
                      >
                        <HugeiconsIcon
                          icon={ChevronDownStandardIcon}
                          className="size-3.5"
                          strokeWidth={2}
                        />
                      </span>
                    </InputGroupAddon>
                  </InputGroup>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                sideOffset={0}
                className="menu-soft-surface ring-0 border-0 rounded-lg p-1"
              >
                {presets.map((p, index) => (
                  <Fragment key={p.name}>
                    <DropdownMenuItem
                      disabled={!settingsHydrated}
                      onSelect={(event) => {
                        if (!settingsHydrated) {
                          event.preventDefault();
                          return;
                        }
                        applyPreset(p.name);
                      }}
                      className="flex min-h-9 items-center px-3 py-0 text-ui-13 font-medium leading-[1.4] tracking-nav"
                    >
                      {p.name === "Default" ? t("chatRunSettings.defaultPreset") : p.name}
                    </DropdownMenuItem>
                    {index === BUILTIN_PRESETS.length - 1 &&
                      presets.length > BUILTIN_PRESETS.length && (
                        <DropdownMenuSeparator className="mx-3 my-1.5 h-px bg-[rgb(0_0_0_/_calc(0.08*var(--contrast-wash-gain,1)))] dark:bg-[rgb(255_255_255_/_calc(0.08*var(--contrast-wash-gain,1)))]" />
                      )}
                  </Fragment>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => savePresetWithName(presetNameInput)}
                disabled={!(settingsHydrated && presetSaveState.canSubmit)}
                variant={presetSaveState.isSaveReady ? "default" : "outline"}
                size="sm"
                title={presetSaveTitle}
                aria-label={presetSaveTitle}
              >
                {presetSaveButtonLabel}
              </Button>
              <Button
                type="button"
                onClick={() => deletePreset(activePreset)}
                disabled={!(settingsHydrated && activeCustomPreset)}
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-destructive"
                title={
                  activeCustomPreset
                    ? activeBuiltinPreset
                      ? t("chatRunSettings.resetPreset")
                      : t("chatRunSettings.deletePreset")
                    : t("chatRunSettings.noPresetOverride")
                }
              >
                {t("common.delete")}
              </Button>
            </div>
          </div>
        </CollapsibleSection>

        {showPromptCachingControl && activeExternalProvider ? (
          <CollapsibleSection label={t("chatRunSettings.provider")} defaultOpen={true}>
            <div className="flex min-h-8 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
                  {t("chatRunSettings.promptCaching")}
                </span>
                <InfoHint>
                      {t("chatRunSettings.promptCachingDescription")}
                </InfoHint>
              </div>
              <Switch
                className="shrink-0"
                checked={promptCachingEnabled}
                onCheckedChange={(checked) => {
                  onExternalProviderChange?.({
                    ...activeExternalProvider,
                    enablePromptCaching: checked,
                  });
                }}
                aria-label={t("chatRunSettings.enablePromptCaching")}
              />
            </div>
            {showPromptCacheTtlControl && promptCachingEnabled ? (
              <div className="flex min-h-8 items-center justify-between gap-3 pt-5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
                    {t("chatRunSettings.cacheTtl")}
                  </span>
                  <InfoHint>
                    {t("chatRunSettings.cacheTtlDescription")}
                  </InfoHint>
                </div>
                <Select
                  value={activeExternalProvider.promptCacheTtl ?? "5m"}
                  onValueChange={(value) => {
                    if (value !== "5m" && value !== "1h") return;
                    onExternalProviderChange?.({
                      ...activeExternalProvider,
                      promptCacheTtl: value,
                    });
                  }}
                >
                  <SelectTrigger
                    size="sm"
                    icon={ChevronDownStandardIcon}
                    iconClassName="size-3.5"
                    className="panel-select-trigger shrink-0"
                    aria-label={t("chatRunSettings.promptCacheTtl")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5m">{t("chatRunSettings.fiveMinutes")}</SelectItem>
                    <SelectItem value="1h">{t("chatRunSettings.oneHour")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            {showFastModeControl ? (
              <div className="flex min-h-8 items-center justify-between gap-3 pt-5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
                    {t("chatRunSettings.fastMode")}
                  </span>
                  <InfoHint>
                    {t("chatRunSettings.fastModeDescription")}
                  </InfoHint>
                </div>
                <Switch
                  className="shrink-0"
                  checked={Boolean(params.fastMode)}
                  onCheckedChange={set("fastMode")}
                  aria-label={t("chatRunSettings.fastMode")}
                />
              </div>
            ) : null}
          </CollapsibleSection>
        ) : null}

        {showOpenAICodeExecSection && activeExternalProvider ? (
          <CollapsibleSection label={t("chatRunSettings.codeExecution")} defaultOpen={false}>
            <OpenAICodeExecSection
              provider={activeExternalProvider}
              apiKey={openAiApiKeyForSection}
              activeThreadId={activeThreadId}
              onProviderChange={(p) => onExternalProviderChange?.(p)}
            />
          </CollapsibleSection>
        ) : null}

        <CollapsibleSection
          label={t("chatRunSettings.systemPromptTitle")}
          defaultOpen={true}
          onLabelClick={openSystemPromptEditor}
          headerAction={
            <Tooltip>
                  <TooltipPrimitive.Trigger asChild={true}>
                <button
                  type="button"
                  onClick={openSystemPromptEditor}
                  // 28px target laid out at the chevron's 14px.
                  className="nav-icon-btn -my-1.75 text-nav-icon-idle hover:bg-panel-surface-hover hover:text-black dark:hover:text-white"
                  aria-label={t("chatRunSettings.editSystemPrompt")}
                >
                  <HugeiconsIcon
                    icon={Edit03Icon}
                    strokeWidth={1.75}
                    className="size-3"
                  />
                </button>
              </TooltipPrimitive.Trigger>
              <TooltipContent
                side="top"
                sideOffset={6}
                className="tooltip-compact"
              >
                {t("chatRunSettings.editPrompt")}
              </TooltipContent>
            </Tooltip>
          }
        >
          <div
            className={cn(
              "panel-text-surface h-20 w-full overflow-hidden corner-squircle",
              systemPromptOverflows && "cursor-pointer",
            )}
          >
            <textarea
              ref={attachPromptBox}
              value={currentSystemPrompt}
              onChange={(e) => set("systemPrompt")(e.target.value)}
              onMouseDown={(e) => {
                if (
                  systemPromptOverflows &&
                  document.activeElement !== e.currentTarget
                ) {
                  e.preventDefault();
                  openSystemPromptEditor();
                }
              }}
              placeholder={t("chatRunSettings.systemPromptExample")}
              aria-label={t("chatRunSettings.systemPrompt")}
              className={cn(
                "block size-full resize-none bg-transparent px-3.5 py-2.5 text-left text-ui-13 font-medium leading-relaxed text-nav-fg outline-none placeholder:text-muted-foreground",
                systemPromptOverflows && "cursor-pointer",
              )}
            />
          </div>
        </CollapsibleSection>

        <CollapsibleSection label={t("chatRunSettings.sampling")} defaultOpen={true}>
          <div className="flex flex-col gap-5">
            {showTemperature ? (
              <ParamSlider
                label={t("chatRunSettings.temperature")}
                value={params.temperature}
                min={0}
                max={2}
                step={0.01}
                onChange={set("temperature")}
                info={t("chatRunSettings.temperatureInfo")}
              />
            ) : null}
            {showTopP ? (
              <ParamSlider
                label={t("chatRunSettings.topP")}
                value={params.topP}
                min={0}
                max={1}
                step={0.05}
                onChange={set("topP")}
                format={(v) => (v === 1 ? t("settings.networkAccess.off") : undefined)}
                info={t("chatRunSettings.topPInfo")}
              />
            ) : null}
            {showTopK ? (
              <ParamSlider
                label={t("chatRunSettings.topK")}
                value={params.topK}
                min={0}
                max={100}
                step={1}
                onChange={set("topK")}
                format={(v) => (v === 0 ? t("settings.networkAccess.off") : undefined)}
                info={t("chatRunSettings.topKInfo")}
              />
            ) : null}
            {showMinP ? (
              <div className="space-y-5">
                {isVllm ? (
                  <div className="space-y-1">
                    <Select
                      value={effectiveMinPMode(params)}
                      onValueChange={(value) => {
                        if (isMinPMode(value)) set("minPMode")(value);
                      }}
                    >
                      <SelectTrigger aria-label={t("chatRunSettings.minPMode")} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="server-default">
                          {t("chatRunSettings.serverDefault")}
                        </SelectItem>
                        <SelectItem value="custom">{t("settings.connectionUi.customProvider")}</SelectItem>
                      </SelectContent>
                    </Select>
                    {effectiveMinPMode(params) === "server-default" ? (
                      <p className="text-ui-11 text-muted-foreground">
                        {t("chatRunSettings.serverSampling")}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                <ParamSlider
                  label={t("chatRunSettings.minP")}
                  value={params.minP}
                  disabled={
                    isVllm && effectiveMinPMode(params) === "server-default"
                  }
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={set("minP")}
                  info={t("chatRunSettings.minPInfo")}
                />
              </div>
            ) : null}
            {showRepetitionPenalty ? (
              <ParamSlider
                label={t("chatRunSettings.repetitionPenalty")}
                value={params.repetitionPenalty}
                min={1}
                max={2}
                step={0.05}
                onChange={set("repetitionPenalty")}
                format={(v) => (v === 1 ? t("settings.networkAccess.off") : undefined)}
                info={t("chatRunSettings.repetitionPenaltyInfo")}
              />
            ) : null}
            {showPresencePenalty ? (
              <ParamSlider
                label={t("chatRunSettings.presencePenalty")}
                value={params.presencePenalty}
                min={0}
                max={2}
                step={0.1}
                onChange={set("presencePenalty")}
                format={(v) => (v === 0 ? t("settings.networkAccess.off") : undefined)}
                info={t("chatRunSettings.presencePenaltyInfo")}
              />
            ) : null}
            {externalProviderType !== "github_copilot" ? (
              <ParamSlider
                label={t("chatRunSettings.maxTokens")}
                value={params.maxTokens}
                min={
                  isExternalModel
                    ? getExternalMinOutputTokens(externalProviderType)
                    : MAX_TOKENS_MIN
                }
                max={maxTokensMax}
                step={64}
                onChange={set("maxTokens")}
                format={(v) =>
                  (!isExternalModel || maxTokensUnboundedAtMax) &&
                  v >= maxTokensMax
                    ? t("chatRunSettings.max")
                    : undefined
                }
                info={t("chatRunSettings.maxTokensInfo")}
              />
            ) : (
              <p className="text-xs text-muted-foreground">{t("chatRunSettings.copilotLength")}</p>
            )}
            {showSeed ? (
              <div className="flex min-h-8 items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
                    {t("chatRunSettings.seed")}
                  </span>
                  <InfoHint>
                    {t("chatRunSettings.seedDescription")}
                  </InfoHint>
                </div>
                <input
                  id="inference-seed"
                  // A TEXT input: type="number" reports an unreadable entry as "", clearing the pin.
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  spellCheck={false}
                  value={
                    seedDraft ?? (params.seed == null ? "" : String(params.seed))
                  }
                  onChange={(e) =>
                    setSeedDraft(e.target.value.replace(/\D/g, ""))
                  }
                  onBlur={() => {
                    if (seedDraft === null) return;
                    setSeedDraft(null);
                    setSeed(committedSeed);
                  }}
                  onKeyDown={(e) => {
                    // Blur is the only commit, so Enter has to reach it.
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  placeholder={t("chatRunSettings.random")}
                  aria-label={t("chatRunSettings.seed")}
                  className="panel-field h-8 w-[calc(84px*var(--ui-space-scale,1))] shrink-0"
                />
              </div>
            ) : null}
            {currentCheckpoint ? (
              <Suspense fallback={null}>
                <SamplingFooter
                  store={useChatRuntimeStore}
                  notify={toast}
                  Checkbox={Checkbox}
                  defaults={DEFAULT_INFERENCE_PARAMS}
                  qwenThinking={resolveQwenThinkingParams}
                />
              </Suspense>
            ) : null}
          </div>
        </CollapsibleSection>

            {showStudioToolLoopControls ? (
          <CollapsibleSection label={t("settings.chat.menu.tools")}>
            <div className="flex flex-col gap-5">
              <AutoHealToolCallsToggle />
              {showToolNudge ? <NudgeToolCallsToggle /> : null}
              <DeduplicateToolCallsToggle />
              <ConfirmToolCallsToggle />
              <BypassPermissionsToggle />
              <MaxToolCallsSlider />
              <ToolCallTimeoutSlider />
            </div>
          </CollapsibleSection>
            ) : null}

            {showStudioToolLoopControls ? (
          <CollapsibleSection label={t("chatRunSettings.retrieval")}>
            <RetrievalSettingsSection />
          </CollapsibleSection>
            ) : null}

        {modelInfo && (
          <CollapsibleSection label={t("chatRunSettings.information")}>{modelInfo}</CollapsibleSection>
        )}

      </div>
      </div>
      </div>
      <SystemPromptEditorDialog
        open={systemPromptEditorOpen}
        onOpenChange={setSystemPromptEditorOpen}
        systemPrompt={currentSystemPrompt}
        systemVariables={currentSystemVariables}
        onSave={saveSystemPromptEditor}
        clearLabel={t("chatRunSettings.systemPromptClear")}
        canClearDefault={systemPromptInherited}
        saveDisabled={!settingsHydrated || threadScopedSettingsPending}
        draft={systemPromptEditorDraft}
        onDraftChange={setSystemPromptEditorDraft}
        title={t("chatRunSettings.systemPromptDialog")}
        description={t("chatRunSettings.systemPromptPreset")}
        helperText={t("chatRunSettings.systemPromptHelperText")}
      />
    </>
  );

  if (isCompact) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" data-chat-settings-sheet="" className="w-[min(calc(18rem*var(--ui-space-scale,1)),100vw)] p-0 font-heading">
          <SheetHeader className="sr-only">
            <SheetTitle>{t("chatRunSettings.runSettings")}</SheetTitle>
            <SheetDescription>{t("chatRunSettings.inferenceSettings")}</SheetDescription>
          </SheetHeader>
          {/* The docked panel's slot, so the sheet gets its glass. */}
          <div data-tour="chat-settings" data-slot="chat-settings-panel" className="relative flex h-full flex-col">
            {settingsContent}
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <aside
      ref={asideRef}
      data-tour="chat-settings"
      data-slot="chat-settings-panel"
      inert={!open}
      className={cn(
        "relative z-50 shrink-0 bg-panel-surface text-panel-surface-fg font-heading",
        open ? "w-(--chat-settings-width)" : "w-0 overflow-hidden",
      )}
      style={
        {
          "--chat-settings-width": `${settingsWidth * settingsScale}px`,
          height: `calc(100% - ${CHAT_SETTINGS_TOP})`,
          marginTop: CHAT_SETTINGS_TOP,
        } as CSSProperties
      }
    >
      {open ? (
      <PanelResizeHandle
        edge="left"
        open={open}
        width={settingsWidth}
        stored={settingsStored}
        min={CHAT_SETTINGS_WIDTH_MIN}
        max={settingsMax}
        scale={settingsScale}
        clamp={clampChatSettingsWidth}
        setWidth={setSettingsWidth}
        resetWidth={resetSettingsWidth}
        onToggle={() => onOpenChange?.(!open)}
        target={() => asideRef.current}
        cssVar="--chat-settings-width"
        measure={() => (asideRef.current?.getBoundingClientRect().width ?? 0) / settingsScale}
        label={t("shell.aria.resizeRunSettings")}
        toggleLabel={t("shell.aria.openRunSettings")}
        collapseHint={t("shell.resize.collapse")}
        expandHint={t("shell.resize.expand")}
        dragHint={t("shell.resize.drag")}
        dataSlot="chat-settings-resize-handle"
      />
      ) : null}
      <div
        data-chat-settings-content=""
        className={cn(
          "h-full w-full overflow-hidden",
          open && "border-l border-panel-edge",
        )}
      >
        {settingsContent}
      </div>
    </aside>
  );
}

function MaxToolCallsSlider() {
  const t = useT();
  const maxToolCalls = useChatRuntimeStore((s) => s.maxToolCallsPerMessage);
  const setMaxToolCalls = useChatRuntimeStore(
    (s) => s.setMaxToolCallsPerMessage,
  );

  // Slider range 0-51; 51 maps to UNLIMITED_TOOL_CALLS ("Max")
  const sliderValue =
    maxToolCalls >= UNLIMITED_TOOL_CALLS ? 51 : Math.min(maxToolCalls, 50);

  return (
    <ParamSlider
      label={t("chatRunSettings.maxToolCalls")}
      value={sliderValue}
      min={0}
      max={51}
      step={1}
      onChange={(v) => setMaxToolCalls(v >= 51 ? UNLIMITED_TOOL_CALLS : v)}
      format={(v) => (v >= 51 ? t("chatRunSettings.max") : v === 0 ? t("settings.networkAccess.off") : undefined)}
      info={t("chatRunSettings.maxToolCallsInfo")}
    />
  );
}

function ToolCallTimeoutSlider() {
  const t = useT();
  const timeout = useChatRuntimeStore((s) => s.toolCallTimeout);
  const setTimeout_ = useChatRuntimeStore((s) => s.setToolCallTimeout);

  // Slider 1-31; 31 maps to 9999 ("Max")
  const sliderValue = timeout >= 9999 ? 31 : Math.min(Math.max(timeout, 1), 30);

  return (
    <ParamSlider
      label={t("chatRunSettings.maxToolDuration")}
      value={sliderValue}
      min={1}
      max={31}
      step={1}
      onChange={(v) => setTimeout_(v >= 31 ? 9999 : v)}
      format={(v) =>
        v >= 31 ? t("chatRunSettings.max") : v === 1 ? t("chatRunSettings.oneMinute") : t("chatRunSettings.minutes", { count: v })
      }
      valueSize={10}
      info={t("chatRunSettings.maxToolDurationInfo")}
    />
  );
}

function AutoHealToolCallsToggle() {
  const t = useT();
  const autoHealToolCalls = useChatRuntimeStore((s) => s.autoHealToolCalls);
  const setAutoHealToolCalls = useChatRuntimeStore(
    (s) => s.setAutoHealToolCalls,
  );

  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
          {t("chatRunSettings.toolAutoRepair")}
        </span>
        <InfoHint>
          {t("chatRunSettings.toolAutoRepairDescription")}
        </InfoHint>
      </div>
      <Switch
        className="shrink-0"
        checked={autoHealToolCalls}
        onCheckedChange={setAutoHealToolCalls}
      />
    </div>
  );
}

function NudgeToolCallsToggle() {
  const t = useT();
  const nudgeToolCalls = useChatRuntimeStore((s) => s.nudgeToolCalls);
  const setNudgeToolCalls = useChatRuntimeStore((s) => s.setNudgeToolCalls);

  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
          {t("chatRunSettings.toolNudge")}
        </span>
        <InfoHint>
          {t("chatRunSettings.toolNudgeDescription")}
        </InfoHint>
      </div>
      <Switch
        className="shrink-0"
        checked={nudgeToolCalls}
        onCheckedChange={setNudgeToolCalls}
      />
    </div>
  );
}

function DeduplicateToolCallsToggle() {
  const t = useT();
  const deduplicateToolCalls = useChatRuntimeStore(
    (s) => s.deduplicateToolCalls,
  );
  const setDeduplicateToolCalls = useChatRuntimeStore(
    (s) => s.setDeduplicateToolCalls,
  );

  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
          {t("chatRunSettings.toolDeduplicate")}
        </span>
        <InfoHint>
          {t("chatRunSettings.toolDeduplicateDescription")}
        </InfoHint>
      </div>
      <Switch
        className="shrink-0"
        checked={deduplicateToolCalls}
        onCheckedChange={setDeduplicateToolCalls}
      />
    </div>
  );
}

function ConfirmToolCallsToggle() {
  const t = useT();
  const setConfirmToolCalls = useChatRuntimeStore((s) => s.setConfirmToolCalls);
  const setPermissionMode = useChatRuntimeStore((s) => s.setPermissionMode);
  const permissionMode = useChatRuntimeStore((s) => s.permissionMode);

  return (
    <div
      className={cn(
        "flex min-h-8 justify-between gap-3",
        permissionMode === "full" ? "items-start" : "items-center",
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
            {t("chatRunSettings.confirmTools")}
          </span>
          <InfoHint>
            {t("chatRunSettings.confirmToolsDescription")}
          </InfoHint>
        </div>
        {permissionMode === "full" ? (
          <span className="text-ui-11 text-muted-foreground">
            {t("chatRunSettings.fullAccessOverride")}
          </span>
        ) : null}
      </div>
      <Switch
        // Cap top of the 13px title at leading 1.25 (Inter: 0.26em).
        className={cn(
          "shrink-0",
          permissionMode === "full" && "mt-[calc(var(--text-ui-13)*0.26)]",
        )}
        checked={permissionMode === "ask"}
        onCheckedChange={(checked) => {
          if (checked) {
            setConfirmToolCalls(true);
          } else {
            // Same as picking "Run automatically".
            setPermissionMode("off");
          }
        }}
        disabled={permissionMode === "full"}
      />
    </div>
  );
}

function BypassPermissionsToggle() {
  const t = useT();
  const permissionMode = useChatRuntimeStore((s) => s.permissionMode);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="whitespace-nowrap text-ui-13 font-medium leading-[1.25] tracking-nav text-nav-fg">
          {t("chatRunSettings.toolPermissions")}
        </span>
        <InfoHint>
          {t("chatRunSettings.toolPermissionsDescription")}
        </InfoHint>
      </div>
      <PermissionModeDropdown triggerClassName="h-9 w-full justify-between rounded-full border-0 bg-[var(--panel-input-surface)] px-3.5 text-ui-13 font-medium text-nav-fg shadow-none hover:bg-[var(--panel-input-surface)]" />
      {permissionMode === "full" ? (
        <span className="text-ui-11 text-muted-foreground">
          {t("chatRunSettings.fullAccessToolDescription")}
        </span>
      ) : null}
    </div>
  );
}
