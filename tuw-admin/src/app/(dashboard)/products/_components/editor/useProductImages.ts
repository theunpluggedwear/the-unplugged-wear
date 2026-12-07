'use client';

import React, { useEffect, useRef } from 'react';
import { useToast } from '@/components/providers/ToastProvider';
import { baseName } from './productEditorUtils';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

type ImageEntry = { id: string; src: string; name: string; persisted: boolean };
type ShowToast = ReturnType<typeof useToast>['showToast'];

interface ProductImagesDeps {
  setFormImages: React.Dispatch<React.SetStateAction<ImageEntry[]>>;
  addImageUrl: string;
  setAddImageUrl: React.Dispatch<React.SetStateAction<string>>;
  showToast: ShowToast;
}

function revokeUploads(uploads: Array<{ url: string }>) {
  uploads.forEach((u) => {
    try {
      URL.revokeObjectURL(u.url);
    } catch {
    }
  });
}

function releaseUploadPreviews(deps: ProductImagesDeps) {
  deps.setFormImages((prev) => {
    revokeUploads(prev.filter((im) => !im.persisted).map((im) => ({ url: im.src })));
    return prev;
  });
}

function setCoverImage(deps: ProductImagesDeps, id: string) {
  deps.setFormImages((prev) => {
    const idx = prev.findIndex((im) => im.id === id);
    if (idx <= 0) return prev;
    const next = [...prev];
    const [item] = next.splice(idx, 1);
    if (!item) return prev;
    return [item, ...next];
  });
}

function moveImageTo(deps: ProductImagesDeps, dragId: string, targetId: string) {
  deps.setFormImages((prev) => {
    const from = prev.findIndex((im) => im.id === dragId);
    const to = prev.findIndex((im) => im.id === targetId);
    if (from < 0 || to < 0 || from === to) return prev;
    const next = [...prev];
    const [item] = next.splice(from, 1);
    if (!item) return prev;
    next.splice(to, 0, item);
    return next;
  });
}

function removeImage(deps: ProductImagesDeps, id: string) {
  deps.setFormImages((prev) => {
    const target = prev.find((im) => im.id === id);
    if (target && !target.persisted) revokeUploads([{ url: target.src }]);
    return prev.filter((im) => im.id !== id);
  });
}

function addImageUrlEntry(deps: ProductImagesDeps) {
  const url = deps.addImageUrl.trim();
  if (!url) return;
  deps.setFormImages((prev) =>
    prev.some((im) => im.src === url) ? prev : [...prev, { id: `g-${Date.now()}`, src: url, name: baseName(url), persisted: true }]
  );
  deps.setAddImageUrl('');
}

function handlePickedFiles(deps: ProductImagesDeps, files: FileList | null) {
  if (!files) return;
  [...files].forEach((f) => {
    if (f.size > MAX_UPLOAD_BYTES) {
      deps.showToast({
        type: 'warning',
        title: 'File too large',
        description: `"${f.name}" exceeds the 25MB limit and was skipped.`,
      });
      return;
    }
    if (f.type.startsWith('image/')) {
      const url = URL.createObjectURL(f);
      deps.setFormImages((prev) => [...prev, { id: `up-${Date.now()}-${f.name}`, src: url, name: f.name, persisted: false }]);
    }
  });
}

export function useProductImages({ formImages, setFormImages, addImageUrl, setAddImageUrl }: Omit<ProductImagesDeps, 'showToast'> & { formImages: ImageEntry[] }) {
  const { showToast } = useToast();
  const liveUploadPreviews = useRef(formImages);
  useEffect(() => {
    liveUploadPreviews.current = formImages;
  });
  useEffect(() => () => {
    liveUploadPreviews.current.forEach((image) => {
      if (image.persisted) return;
      try {
        URL.revokeObjectURL(image.src);
      } catch {
      }
    });
  }, []);

  const deps: ProductImagesDeps = { setFormImages, addImageUrl, setAddImageUrl, showToast };
  return {
    releaseUploadPreviews: () => releaseUploadPreviews(deps),
    setCoverImage: (id: string) => setCoverImage(deps, id),
    moveImageTo: (dragId: string, targetId: string) => moveImageTo(deps, dragId, targetId),
    removeImage: (id: string) => removeImage(deps, id),
    addImageUrlEntry: () => addImageUrlEntry(deps),
    handlePickedFiles: (files: FileList | null) => handlePickedFiles(deps, files),
  };
}
