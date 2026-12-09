// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2026-present the Unsloth AI Inc. team. All rights reserved. See /studio/LICENSE.AGPL-3.0

import {
  nativeFileName,
  registerNativeAttachmentPath,
  useNativeDropTarget,
} from "@/features/native-intents";
import { MAX_FOLDER_FILES, filesFromDrop } from "@/lib/dropped-folders";
import { toast } from "@/lib/toast";
import { useT } from "@/i18n";
import {
  type DragEvent as ReactDragEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import {
  SUPPORTED_LIBRARY_SOURCES_HINT_KEY,
  SUPPORTED_SOURCES_HINT_KEY,
  isSupportedLibrarySourceName,
  isSupportedSourceName,
  partitionLibrarySupported,
  partitionSupported,
} from "./source-drop-policy";
import { type RagUploadItem, uploadItemFromIntent } from "./use-rag-documents";

export interface SourceDropOptions {
  onItems: (items: RagUploadItem[]) => void;
  disabledReason?: string;
  allowMedia?: boolean;
}

export interface SourceDropProps {
  onDragEnter: (event: ReactDragEvent) => void;
  onDragOver: (event: ReactDragEvent) => void;
  onDragLeave: (event: ReactDragEvent) => void;
  onDrop: (event: ReactDragEvent) => void;
}

export interface SourceDrop {
  dragging: boolean;
  dropProps: SourceDropProps;
  nativeDropTarget: (element: HTMLElement | null) => void;
}

function isFileDrag(event: ReactDragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files");
}

export function useSourceDrop({
  onItems,
  disabledReason,
  allowMedia = false,
}: SourceDropOptions): SourceDrop {
  const t = useT();
  const disabled = disabledReason !== undefined;
  const isSupported = allowMedia
    ? isSupportedLibrarySourceName
    : isSupportedSourceName;
  const partition = allowMedia ? partitionLibrarySupported : partitionSupported;
  const supportedHint = allowMedia
    ? t(SUPPORTED_LIBRARY_SOURCES_HINT_KEY)
    : t(SUPPORTED_SOURCES_HINT_KEY);
  // A native drop registers before upload() flips `uploading`, so it needs its own flag.
  const registering = useRef(false);
  // Count enter/leave pairs: children fire dragleave on the parent.
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const reportUnsupported = useCallback(
    (names: string[]) => {
      if (names.length === 0) return;
      toast.info(
        names.length === 1
          ? t("ragUi.uploads.cannotAddOne", { name: names[0] })
          : t("ragUi.uploads.cannotAddFiles", { count: names.length }),
        { description: supportedHint },
      );
    },
    [supportedHint, t],
  );

  const addNativePaths = useCallback(
    async (paths: string[]) => {
      const { supported, unsupported } = partition(paths, nativeFileName);
      reportUnsupported(unsupported);
      if (supported.length === 0) return;
      registering.current = true;
      const settled = await Promise.allSettled(
        supported.map(registerNativeAttachmentPath),
      ).finally(() => {
        registering.current = false;
      });
      const items = settled.flatMap((result) =>
        result.status === "fulfilled"
          ? [uploadItemFromIntent(result.value)]
          : [],
      );
      const failed = settled.length - items.length;
      if (failed > 0) {
        toast.error(
          failed === 1
            ? t("ragUi.uploads.couldNotAddDroppedFile")
            : t("ragUi.uploads.couldNotAddDroppedFiles", { count: failed }),
        );
      }
      if (items.length > 0) onItems(items);
    },
    [onItems, partition, reportUnsupported, t],
  );

  const refusal = useCallback(
    () =>
      disabledReason ??
      (registering.current
        ? t("ragUi.uploads.stillAddingDrop")
        : undefined),
    [disabledReason, t],
  );

  const nativeDropTarget = useNativeDropTarget({
    onDrop: (paths) => {
      const reason = refusal();
      if (reason !== undefined) {
        toast.info(reason);
        return;
      }
      void addNativePaths(paths);
    },
    onDragOver: (over) => setDragging(over && !disabled),
  });

  const endDrag = useCallback(() => {
    dragDepth.current = 0;
    setDragging(false);
  }, []);

  // Cancel every drag, not just files, or a link drop navigates away from Unsloth.
  const dropProps: SourceDropProps = {
    onDragEnter: (event) => {
      event.preventDefault();
      if (disabled || !isFileDrag(event)) return;
      dragDepth.current += 1;
      setDragging(true);
    },
    onDragOver: (event) => {
      event.preventDefault();
      if (disabled || !isFileDrag(event)) return;
      event.dataTransfer.dropEffect = "copy";
    },
    onDragLeave: (event) => {
      if (disabled || !isFileDrag(event)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    },
    onDrop: (event) => {
      event.preventDefault();
      endDrag();
      if (!isFileDrag(event)) return;
      const reason = refusal();
      if (reason !== undefined) {
        toast.info(reason);
        return;
      }
      void filesFromDrop(event.dataTransfer, isSupported).then(
        ({ files, truncated, hadFolder }) => {
          const { supported, unsupported } = partition(
            files,
            (file) => file.name,
          );
          if (!hadFolder) reportUnsupported(unsupported);
          if (hadFolder && supported.length === 0) {
            toast.info(t("ragUi.uploads.noSupportedFiles"), {
              description: supportedHint,
            });
          }
          if (truncated > 0) {
            toast.info(t("ragUi.uploads.addedFirstFiles", { count: MAX_FOLDER_FILES }), {
              description: t("ragUi.uploads.restLeftOutDropSmaller"),
            });
          }
          if (supported.length > 0) {
            onItems(supported.map((file) => ({ kind: "file" as const, file })));
          }
        },
        () => toast.error(t("ragUi.uploads.couldNotReadFolder")),
      );
    },
  };

  return { dragging, dropProps, nativeDropTarget };
}
