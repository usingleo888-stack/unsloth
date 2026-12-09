// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { ChevronDownStandardIcon } from "@/lib/chevron-icons";
import { useT } from "@/i18n";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { SystemGpuDevice } from "@/hooks/gpu-selection";
import type { GpuMemoryEstimate, MemoryEstimate } from "../api/memory-estimate";
import {
  type MemoryFitVerdict,
  NOTE_SEPARATOR,
  formatMemoryGb,
  glueNoteItems,
  memoryFigureCandidates,
  mlxOffloadPercent,
  resolveDraftCacheNote,
  resolveKvNote,
  resolveMemoryFit,
} from "../model-config/memory-fit";

const MEMORY_VALUE_TONE: Record<MemoryFitVerdict, string> = {
  fits: "text-foreground",
  tight: "text-amber-500",
  exceeds: "text-red-500",
  unknown: "text-foreground",
};

function MemoryFigure({
  label,
  bytes,
  bounded,
  tone,
  warning,
}: {
  label: string;
  bytes: number;
  bounded: boolean;
  tone?: string;
  warning?: string;
}) {
  const candidates = useMemo(
    () => memoryFigureCandidates(bytes, bounded),
    [bytes, bounded],
  );
  const value = candidates[0];
  const [displayIndex, setDisplayIndex] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const button = buttonRef.current;
    const measurement = measureRef.current;
    const row = button?.parentElement;
    if (!button || !measurement || !row) return;
    let active = true;
    const fit = () => {
      if (!active) return;
      // Measured on the row: the pill and label shrink to the figure and would confirm the first pass.
      const style = getComputedStyle(button);
      const gutters =
        Number.parseFloat(style.paddingLeft) +
        Number.parseFloat(style.paddingRight);
      const rowStyle = getComputedStyle(row);
      const gap = Number.parseFloat(rowStyle.columnGap) || 0;
      const siblings = Array.from(row.children).filter(
        (child) => child !== button,
      );
      const room =
        row.clientWidth -
        Number.parseFloat(rowStyle.paddingLeft) -
        Number.parseFloat(rowStyle.paddingRight) -
        gap * siblings.length -
        siblings.reduce(
          (total, child) =>
            total +
            Math.max(child.getBoundingClientRect().width, child.scrollWidth),
          0,
        ) -
        gutters;
      const index = Array.from(measurement.children).findIndex(
        (child) => child.getBoundingClientRect().width <= room + 0.5,
      );
      setDisplayIndex(index < 0 ? candidates.length - 1 : index);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    observer.observe(measurement);
    void document.fonts.ready.then(fit);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [candidates]);
  return (
    <div className="flex min-h-8 min-w-0 items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="text-ui-13 font-medium leading-[1.25] tracking-nav text-muted-foreground">
          {label}
        </span>
        {warning && <span className="text-ui-12 text-amber-700 dark:text-amber-400">{warning}</span>}
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            ref={buttonRef}
            type="button"
            aria-label={`${label}: ${value}`}
            className={`relative inline-flex h-8 w-auto min-w-[calc(64px*var(--ui-space-scale,1))] max-w-full shrink-0 cursor-default! items-center justify-center overflow-hidden rounded-full border-transparent bg-[var(--panel-input-surface)] px-3.5 text-ui-13 font-medium leading-none tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${tone ?? "text-foreground"}`}
          >
            <span aria-hidden="true" className="min-w-0 truncate">
              {candidates[displayIndex] ?? value}
            </span>
            <span
              ref={measureRef}
              aria-hidden="true"
              className="pointer-events-none invisible absolute left-0 top-0 flex w-max flex-col items-start whitespace-nowrap"
            >
              {candidates.map((candidate) => (
                <span key={candidate}>{candidate}</span>
              ))}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent>{value}</TooltipContent>
      </Tooltip>
    </div>
  );
}

function MemoryBreakdownLine({
  label,
  value,
  note,
  muted,
  exceeds,
}: {
  label: string;
  value: string;
  note?: string;
  muted?: boolean;
  exceeds?: boolean;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1">
      <span className="min-w-0 text-ui-12 text-muted-foreground">{label}</span>
      <span
        className={`whitespace-nowrap pr-2 text-ui-12 tabular-nums ${exceeds ? MEMORY_VALUE_TONE.exceeds : muted ? "text-muted-foreground" : "text-foreground"}`}
      >
        {value}
      </span>
      {note ? (
        <span className="col-span-2 min-w-0 text-ui-11 leading-relaxed text-muted-foreground/80">
          {glueNoteItems(note)}
        </span>
      ) : null}
    </div>
  );
}

function gpuPlacementRow(
  estimate: GpuMemoryEstimate,
  device: SystemGpuDevice | undefined,
  residentGpuIds: readonly number[] | null | undefined,
  t: ReturnType<typeof useT>,
) {
  const { gpuId, weightsBytes, cacheBytes, layerCount, outputLayer } = estimate;
  const subtotal = weightsBytes + (cacheBytes ?? 0);
  const gib = 1024 ** 3;
  // An APU's reported VRAM may be a reserved window onto host memory.
  const dedicated = device && !device.unifiedMemory && !device.sharedMemory;
  const total = dedicated && device.memoryTotalGb > 0 ? device.memoryTotalGb * gib : null;
  const free = dedicated && (device.memoryFreeKnown ?? device.memoryFreeGb > 0)
    ? device.memoryFreeGb * gib
    : null;
  const exceedsTotal = total !== null && subtotal > total;
  // Free VRAM on a resident GPU includes no credit for memory released by reload.
  const mayReleaseMemory = residentGpuIds === null || residentGpuIds?.includes(gpuId);
  const exceedsFree = !mayReleaseMemory && free !== null && subtotal > free;
  const name = t("chatRunSettings.modelConfig.memoryGpuName", {
    index: gpuId,
  });
  const details = [
    t("chatRunSettings.modelConfig.memoryRepeatingLayers", {
      count: layerCount,
      label: t(
        layerCount === 1
          ? "chatRunSettings.modelConfig.memoryLayer"
          : "chatRunSettings.modelConfig.memoryLayers",
      ),
    }),
    outputLayer ? t("chatRunSettings.modelConfig.memoryOutputLayer") : null,
    t("chatRunSettings.modelConfig.memoryWeightsDetail", {
      value: formatMemoryGb(weightsBytes),
    }),
    cacheBytes === null
      ? t("chatRunSettings.modelConfig.memoryCacheUnknown")
      : t("chatRunSettings.modelConfig.memoryCacheDetail", {
          value: formatMemoryGb(cacheBytes),
        }),
    free !== null
      ? t("chatRunSettings.modelConfig.memoryFreeDetail", {
          value: formatMemoryGb(free),
        })
      : null,
    total !== null
      ? t("chatRunSettings.modelConfig.memoryTotalDetail", {
          value: formatMemoryGb(total),
        })
      : null,
  ];
  return {
    gpuId,
    warning: exceedsTotal
      ? cacheBytes !== null && subtotal - total >= gib / 100
        ? t("chatRunSettings.modelConfig.memoryGpuCapacityExceeded", {
            gpu: name,
            amount: formatMemoryGb(subtotal - total),
          })
        : t("chatRunSettings.modelConfig.memoryGpuExceedsCapacity", {
            gpu: name,
          })
      : exceedsFree
        ? t("chatRunSettings.modelConfig.memoryGpuExceedsFree", { gpu: name })
        : null,
    deviceLabel: device?.name && device.name !== name ? `${name} · ${device.name}` : name,
    value: cacheBytes === null ? memoryFigureCandidates(subtotal, true)[0] : formatMemoryGb(subtotal),
    note: details.filter(Boolean).join(NOTE_SEPARATOR),
    exceedsTotal,
    exceedsFree,
  };
}

function gpuLayersNote(
  estimate: MemoryEstimate,
  t: ReturnType<typeof useT>,
): string | null {
  if (estimate.perGpu.length > 0) {
    // layerCount can include unused draft slots: count placed blocks.
    const layers = estimate.perGpu.reduce((sum, gpu) => sum + gpu.layerCount, 0);
    const output = estimate.perGpu.some((gpu) => gpu.outputLayer);
    return t("chatRunSettings.modelConfig.memoryRepeatingLayersOnGpu", {
      count: layers,
      label: t(
        layers === 1
          ? "chatRunSettings.modelConfig.memoryLayer"
          : "chatRunSettings.modelConfig.memoryLayers",
      ),
      output: output ? t("chatRunSettings.modelConfig.memoryOutputLayer") : "",
    });
  }
  if (estimate.gpuLayers === null || estimate.gpuLayers < 0 || estimate.layerCount === null) return null;
  const slots = estimate.layerCount + 1;
  return t("chatRunSettings.modelConfig.memoryLayersOnGpu", {
    placed: Math.min(estimate.gpuLayers, slots),
    total: slots,
  });
}

function MemoryEstimateHeader({
  expanded,
  contentId,
  onExpandedChange,
}: {
  expanded: boolean;
  contentId: string;
  onExpandedChange: (next: boolean) => void;
}) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => onExpandedChange(!expanded)}
      aria-expanded={expanded}
      aria-controls={contentId}
      aria-label={t("chatRunSettings.modelConfig.memoryBreakdownAria", {
        action: t(
          expanded
            ? "chatRunSettings.modelConfig.memoryFigureHide"
            : "chatRunSettings.modelConfig.memoryFigureShow",
        ),
      })}
      className="group flex min-h-8 w-full items-center justify-between gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 text-ui-13 font-medium leading-[1.25] tracking-nav text-foreground">
          {t("chatRunSettings.modelConfig.estimatedMemoryUsage")}
        </span>
        <span className="shrink-0 rounded-md bg-[rgb(0_0_0_/_calc(0.04*var(--contrast-wash-gain,1)))] px-1.5 py-0.5 text-ui-10 font-medium uppercase tracking-wide text-muted-foreground dark:bg-muted">
          {t("chatRunSettings.modelConfig.beta")}
        </span>
      </span>
      <HugeiconsIcon
        icon={ChevronDownStandardIcon}
        aria-hidden="true"
        className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:text-foreground motion-reduce:transition-none ${expanded ? "rotate-0" : "-rotate-90"}`}
      />
    </button>
  );
}

export function MemoryEstimateRow({
  estimate,
  loading,
  stale,
  gpuDevices,
  residentGpuIds,
  placementMode,
  gpuCapacityGb,
  totalCapacityGb,
  systemRamCapacityGb,
  freeGpuCapacityGb,
  freeGpuCapacityKnown,
  freeGpuReserveDeficitGb,
  usableSystemRamGb,
  usableSystemRamKnown,
  systemRamReserveDeficitGb,
  isUnifiedMemory,
  singleMemoryPool,
  reclaimableTotalBytes,
  reclaimableGpuBytes,
  expanded,
  onExpandedChange,
  loaded = false,
}: {
  estimate: MemoryEstimate | null;
  loading: boolean;
  stale: boolean;
  gpuDevices?: SystemGpuDevice[];
  /** Reloading devices, null when their identities are unknown, undefined for a fresh load. */
  residentGpuIds?: readonly number[] | null;
  placementMode?: "auto" | "manual";
  /** GiB; 0 means unknown. */
  gpuCapacityGb: number;
  /** GiB; 0 means unknown. */
  totalCapacityGb: number;
  systemRamCapacityGb: number;
  /** Warnings only, since replacement can free memory. */
  freeGpuCapacityGb: number;
  freeGpuCapacityKnown?: boolean;
  freeGpuReserveDeficitGb?: number;
  usableSystemRamGb: number;
  usableSystemRamKnown?: boolean;
  systemRamReserveDeficitGb?: number;
  isUnifiedMemory: boolean;
  singleMemoryPool: boolean;
  reclaimableTotalBytes?: number;
  reclaimableGpuBytes?: number;
  expanded: boolean;
  onExpandedChange: (next: boolean) => void;
  loaded?: boolean;
}) {
  const t = useT();
  const contentId = useId();
  if (!estimate?.available) {
    if (!loading) return null;
    // Same frame as the loaded row, so the panel keeps its shape until the first answer lands.
    return (
      <div data-memory-estimate="" className="flex flex-col border-b border-border pb-5">
        <MemoryEstimateHeader
          expanded={expanded}
          contentId={contentId}
          onExpandedChange={onExpandedChange}
        />
        <div aria-busy="true" className="space-y-3">
          {(singleMemoryPool
            ? [
                t(
                  isUnifiedMemory
                    ? "chatRunSettings.modelConfig.memoryUnified"
                    : "chatRunSettings.modelConfig.memoryShared",
                ),
              ]
            : gpuCapacityGb > 0
              ? [
                  t("chatRunSettings.modelConfig.memoryGpu"),
                  t("chatRunSettings.modelConfig.memoryGpuAndRam"),
                ]
              : [t("chatRunSettings.modelConfig.memoryRam")]
          ).map((label) => (
            <div
              key={label}
              className="flex min-h-8 min-w-0 items-center justify-between gap-3"
            >
              <span className="text-ui-13 font-medium leading-[1.25] tracking-nav text-muted-foreground">
                {label}
              </span>
              <span
                data-memory-placeholder=""
                className="h-8 w-[calc(96px*var(--ui-space-scale,1))] shrink-0 animate-pulse rounded-full bg-[var(--panel-input-surface)] motion-reduce:animate-none"
              />
            </div>
          ))}
        </div>
        <div id={contentId} hidden={!expanded} className="mt-3 space-y-3">
          {[
            t("chatRunSettings.modelConfig.memoryWeights"),
            t("chatRunSettings.modelConfig.memoryKvCache"),
            t("chatRunSettings.modelConfig.memoryComputeBuffers"),
          ].map((label) => (
            <MemoryBreakdownLine key={label} label={label} value="…" muted />
          ))}
        </div>
      </div>
    );
  }
  const localizeMemoryFit = (
    key: string,
    values?: Record<string, string | number>,
  ) => t(key as Parameters<typeof t>[0], values);
  const { gpuFit, totalFit, cpuOnly, bounded, advisory } = resolveMemoryFit(
    estimate,
    {
      gpuCapacityGb,
      totalCapacityGb,
      systemRamCapacityGb,
      freeGpuCapacityGb,
      freeGpuCapacityKnown,
      freeGpuReserveDeficitGb,
      usableSystemRamGb,
      usableSystemRamKnown,
      systemRamReserveDeficitGb,
      singleMemoryPool,
      reclaimableTotalBytes,
      reclaimableGpuBytes,
    },
    localizeMemoryFit,
  );
  const gpuRows = stale
    ? []
    : estimate.perGpu.map((gpu) =>
        gpuPlacementRow(
          gpu,
          gpuDevices?.find((device) => device.index === gpu.gpuId),
          residentGpuIds,
          t,
        ),
      );
  const overCapacity = gpuRows.find((row) => row.exceedsTotal);
  const pressured = overCapacity ?? gpuRows.find((row) => row.exceedsFree);
  const kvNote = resolveKvNote(estimate, localizeMemoryFit);
  const weightsNote = [
    gpuLayersNote(estimate, t),
    estimate.mlxPleOffload
      ? t("chatRunSettings.modelConfig.memoryOffloadOnDisk", {
          name: "PLE",
          value: mlxOffloadPercent(estimate.mlxPleOffload),
        })
      : null,
    estimate.mlxExpertOffload
      ? t("chatRunSettings.modelConfig.memoryOffloadOnDisk", {
          name: t("chatRunSettings.modelConfig.memoryExperts"),
          value: mlxOffloadPercent(estimate.mlxExpertOffload),
        })
      : null,
  ]
    .filter(Boolean)
    .join(NOTE_SEPARATOR);
  const draftCacheNote = resolveDraftCacheNote(
    estimate.drafterRuntimeGpuBytes,
    estimate.drafterRuntimeBytes,
    localizeMemoryFit,
  );
  return (
    <div data-memory-estimate="" className="flex flex-col border-b border-border pb-5">
      <MemoryEstimateHeader
        expanded={expanded}
        contentId={contentId}
        onExpandedChange={onExpandedChange}
      />
      <div
        aria-busy={loading || stale}
        className={`space-y-3 transition-opacity ${stale || loading ? "opacity-50" : ""}`}
      >
        <MemoryFigure
          label={
            cpuOnly
              ? t("chatRunSettings.modelConfig.memoryRam")
              : singleMemoryPool
                ? isUnifiedMemory
                  ? t("chatRunSettings.modelConfig.memoryUnified")
                  : t("chatRunSettings.modelConfig.memoryShared")
                : t("chatRunSettings.modelConfig.memoryGpu")
          }
          bytes={
            singleMemoryPool || cpuOnly
              ? estimate.totalBytes
              : estimate.gpuBytes
          }
          bounded={bounded}
          warning={pressured?.warning ?? undefined}
          tone={
            overCapacity
              ? MEMORY_VALUE_TONE.exceeds
              : MEMORY_VALUE_TONE[singleMemoryPool || cpuOnly ? totalFit : gpuFit]
          }
        />
        {singleMemoryPool || cpuOnly ? null : (
          <MemoryFigure
            label={t("chatRunSettings.modelConfig.memoryGpuAndRam")}
            bytes={estimate.totalBytes}
            bounded={bounded}
            tone={MEMORY_VALUE_TONE[totalFit]}
          />
        )}
      </div>
      <div id={contentId} hidden={!expanded} className="mt-3 space-y-3">
        <MemoryBreakdownLine
          label={t("chatRunSettings.modelConfig.memoryWeights")}
          value={formatMemoryGb(estimate.weightsBytes)}
          note={weightsNote || undefined}
        />
        <MemoryBreakdownLine
          label={t("chatRunSettings.modelConfig.memoryKvCache")}
          value={
            estimate.kvEstimable
              ? formatMemoryGb(estimate.kvBytes - estimate.kvCheckpointBytes)
              : t("chatRunSettings.modelConfig.memoryUnknown")
          }
          note={estimate.kvEstimable ? kvNote : undefined}
          muted={!estimate.kvEstimable}
        />
        {estimate.kvEstimable && estimate.kvCheckpointBytes > 0 && (
          <MemoryBreakdownLine
            label={t("chatRunSettings.modelConfig.memoryContextCheckpoints")}
            value={formatMemoryGb(estimate.kvCheckpointBytes)}
            note={t("chatRunSettings.modelConfig.memoryHostRamGrowth")}
          />
        )}
        <MemoryBreakdownLine
          label={t("chatRunSettings.modelConfig.memoryComputeBuffers")}
          value={formatMemoryGb(estimate.computeBytes)}
        />
        {estimate.projectorRuntimeBytes > 0 && (
          <MemoryBreakdownLine
            label={t("chatRunSettings.modelConfig.memoryVisionEncoder")}
            value={formatMemoryGb(estimate.projectorRuntimeBytes)}
          />
        )}
        {/* Streamed: outside Weights and Total, only the rows in use page in. Resident:
            already inside Weights, so the note says so rather than adding it twice. */}
        {(estimate.lookupTableBytes ?? 0) > 0 && (
          <MemoryBreakdownLine
            label={t("chatRunSettings.modelConfig.memoryLookupTables")}
            value={formatMemoryGb(estimate.lookupTableBytes ?? 0)}
            note={
              estimate.lookupTableOnDisk
                ? t("chatRunSettings.modelConfig.memoryOnDisk")
                : t("chatRunSettings.modelConfig.memoryInRamPartOfWeights")
            }
          />
        )}
        {estimate.drafterRuntimeBytes > 0 && (
          <MemoryBreakdownLine
          label={t("chatRunSettings.modelConfig.memoryDraftCache")}
            value={formatMemoryGb(estimate.drafterRuntimeBytes)}
            note={draftCacheNote}
          />
        )}
        {gpuRows.length > 0 ? (
          <details className="group/placement text-ui-11 leading-relaxed text-muted-foreground">
            <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 rounded-md text-ui-12 font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
              <span>{t("chatRunSettings.modelConfig.memoryWeightsCachePerGpu")}</span>
              <HugeiconsIcon
                icon={ChevronDownStandardIcon}
                aria-hidden="true"
                className="size-3.5 shrink-0 -rotate-90 text-muted-foreground transition-transform duration-200 group-open/placement:rotate-0 group-hover/placement:text-foreground motion-reduce:transition-none"
              />
            </summary>
            <div className="mt-2 space-y-2">
              {gpuRows.map((row) => (
                <MemoryBreakdownLine
                  key={row.gpuId}
                  label={row.deviceLabel}
                  value={row.value}
                  note={row.note}
                  exceeds={row.exceedsTotal || row.exceedsFree}
                />
              ))}
              <p>
                {t("chatRunSettings.modelConfig.memoryRuntimeAllocations")}
                {estimate.perGpuBasis === "free_memory" &&
                  t("chatRunSettings.modelConfig.memoryFreeVramSplit")}
              </p>
            </div>
          </details>
        ) : placementMode && !stale && !cpuOnly ? (
          <p className="text-ui-12 text-muted-foreground">
            {placementMode === "auto"
              ? t("chatRunSettings.modelConfig.memoryPlacementAtLoad")
              : t("chatRunSettings.modelConfig.memoryPlacementUnavailable")}
          </p>
        ) : null}
      </div>
      {advisory && !(loaded && advisory.tone === "muted") && (
        <p
          data-memory-advisory=""
          className={`mt-1.5 text-pretty text-ui-12 leading-relaxed ${advisory.tone === "warn" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}
        >
          {advisory.text}
        </p>
      )}
    </div>
  );
}
