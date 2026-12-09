// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { formatBytes } from "@/features/hub/lib/format";
import {
  type OrphanCompanion,
  deleteCachedModel,
  fetchOrphanCompanions,
} from "../inventory";
import { useHfTokenStore } from "@/features/hub/stores/hf-token-store";
import { toast } from "@/lib/toast";
import { useCallback, useEffect, useState } from "react";
import { useT } from "@/i18n";

/** Remove companion assets (shared encoders, VAE) no installed model still needs. Every row
 *  is opt-in and removal uses the normal delete endpoint and its shared-asset guard. */
/** Keyed per cache root: a repo cached twice must appear as two distinct rows. */
const companionIdentity = (companion: OrphanCompanion) =>
  `${companion.repo_id}\u0000${companion.cache_path ?? ""}`;

export function FreeUpSpaceDialog({
  open,
  onOpenChange,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange?: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [companions, setCompanions] = useState<OrphanCompanion[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const hfToken = useHfTokenStore((s) => s.token);
  const t = useT();

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchOrphanCompanions();
      setCompanions(result.companions);
      // Empty, not everything: every row in this delete dialog is opt-in.
      setSelected(new Set());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setCompanions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void refresh();
  }, [open, refresh]);

  const selectedCompanions = companions.filter((c) => selected.has(companionIdentity(c)));
  const selectedBytes = selectedCompanions.reduce(
    (sum, c) => sum + c.size_bytes,
    0,
  );

  const runDelete = useCallback(async () => {
    setDeleting(true);
    let removed = 0;
    let freed = 0;
    try {
      for (const companion of selectedCompanions) {
        try {
          await deleteCachedModel(
            companion.repo_id,
            undefined,
            hfToken || undefined,
            companion.cache_path ?? undefined,
            true,
          );
          removed += 1;
          freed += companion.size_bytes;
        } catch (e) {
          toast.error(t("hubCatalogUi.freeSpace.removeFailed", {
            model: companion.repo_id,
          }), {
            description: e instanceof Error ? e.message : String(e),
          });
        }
      }
    } finally {
      setDeleting(false);
    }
    if (removed > 0) {
      toast.success(
        t(removed === 1
          ? "hubCatalogUi.freeSpace.removedOne"
          : "hubCatalogUi.freeSpace.removedMany", {
          count: removed,
          size: formatBytes(freed),
        }),
      );
      onChange?.();
    }
    onOpenChange(false);
  }, [hfToken, onChange, onOpenChange, selectedCompanions, t]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(520px*var(--ui-space-scale,1))]">
        <DialogHeader>
          <DialogTitle>{t("hubCatalogUi.freeSpace.title")}</DialogTitle>
          <DialogDescription>
            {t("hubCatalogUi.freeSpace.description")}
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex items-center gap-2 py-6 text-ui-13 text-muted-foreground">
            <Spinner /> {t("hubCatalogUi.freeSpace.checking")}
          </div>
        ) : error ? (
          <p className="py-6 text-ui-13 text-destructive">{error}</p>
        ) : companions.length === 0 ? (
          <p className="py-6 text-ui-13 text-muted-foreground" data-testid="free-up-space-empty">
            {t("hubCatalogUi.freeSpace.empty")}
          </p>
        ) : (
          <ul className="flex max-h-[calc(260px*var(--ui-space-scale,1))] flex-col gap-1 overflow-y-auto py-1">
            {companions.map((companion, index) => (
              <li
                key={companionIdentity(companion)}
                className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/50"
              >
                <Checkbox
                  id={`orphan-${index}`}
                  checked={selected.has(companionIdentity(companion))}
                  onCheckedChange={(checked) =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (checked) next.add(companionIdentity(companion));
                      else next.delete(companionIdentity(companion));
                      return next;
                    })
                  }
                />
                <label
                  htmlFor={`orphan-${index}`}
                  className="min-w-0 flex-1 cursor-pointer truncate text-ui-13"
                >
                  {companion.repo_id}
                </label>
                <span className="shrink-0 text-ui-12p5 text-muted-foreground">
                  {formatBytes(companion.size_bytes)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button
            variant="ghost"
            disabled={deleting}
            onClick={() => onOpenChange(false)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={deleting || selectedCompanions.length === 0}
            onClick={() => void runDelete()}
            data-testid="free-up-space-confirm"
          >
            {deleting
              ? t("hubCatalogUi.freeSpace.removing")
              : t("hubCatalogUi.freeSpace.remove", {
                  size: formatBytes(selectedBytes),
                })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
