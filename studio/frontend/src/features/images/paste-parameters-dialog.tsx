// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { isModEnter } from "@/features/settings/lib/keyboard-shortcuts";

const EXAMPLE =
  "a sloth hiking, <lora:sloth-style:0.8>\nNegative prompt: blurry\nSteps: 28, Sampler: DPM++ 2M, Schedule type: Karras, CFG scale: 6, Seed: 12345, Size: 832x1216";

/** Paste generation parameters: AUTOMATIC1111 / Forge / Civitai text (or an Unsloth recipe). */
export function PasteParametersDialog({
  open,
  onOpenChange,
  text,
  onTextChange,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  text: string;
  onTextChange: (text: string) => void;
  onApply: (text: string) => Promise<boolean>;
}) {
  const localize = useT();
  // Closes only once the settings are applied; a failed or superseded paste keeps the text.
  const apply = async () => {
    if (text.trim() && (await onApply(text))) {
      onTextChange("");
      onOpenChange(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="corner-squircle dialog-soft-surface gap-5 sm:max-w-lg">
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            void apply();
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-ui-21">
              {localize("imagesPage.pasteGenerationParameters")}
            </DialogTitle>
            <DialogDescription>
              {localize("imagesPage.theTextAUTOMATIC1111ForgeOrCivitai")}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label={localize("imagesPage.generationParameters")}
            autoFocus
            rows={8}
            spellCheck={false}
            placeholder={EXAMPLE}
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (isModEnter(e)) {
                e.preventDefault();
                void apply();
              }
            }}
            className="max-h-[50dvh] min-h-40 resize-y font-mono text-xs"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              {localize("imagesPage.cancel")}
            </Button>
            <Button type="submit" disabled={!text.trim()}>
              {localize("imagesPage.apply")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
