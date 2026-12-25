export function computeResponsiveZoom(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return 0.92;
  if (viewportWidth < 860) {
    return Math.max(0.42, Number(((viewportWidth - 28) / 794).toFixed(2)));
  }
  return 0.92;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDim = 1600
): { width: number; height: number } {
  const safeW = Number.isFinite(width) && width > 0 ? width : 0;
  const safeH = Number.isFinite(height) && height > 0 ? height : 0;
  if (safeW === 0 || safeH === 0) {
    return { width: 0, height: 0 };
  }
  const longest = Math.max(safeW, safeH);
  if (longest <= maxDim) {
    return { width: Math.round(safeW), height: Math.round(safeH) };
  }
  const scale = maxDim / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

export function sanitizeFilename(raw: string, fallback: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || fallback;
}

export async function waitForFontsWithTimeout(ms = 1800): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, ms)),
  ]);
}

export function canvasToBlobSafe(
  canvas: HTMLCanvasElement,
  mimeType = 'image/png',
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to create image blob'));
        },
        mimeType,
        quality
      );
      return;
    }
    try {
      const dataUrl = canvas.toDataURL(mimeType, quality);
      const parts = dataUrl.split(',');
      const byteString = atob(parts[1] || '');
      const mimeMatch = parts[0]?.match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : mimeType;
      const bytes = new Uint8Array(byteString.length);
      for (let i = 0; i < byteString.length; i++) {
        bytes[i] = byteString.charCodeAt(i);
      }
      resolve(new Blob([bytes], { type: mime }));
    } catch (err) {
      reject(err);
    }
  });
}

interface AndroidFileBridge {
  saveAndOpenFile?: (base64Data: string, filename: string, mimeType: string) => void;
  saveFile?: (base64Data: string, filename: string, mimeType: string) => void;
}

export function getAndroidFileBridge(): AndroidFileBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { AndroidFileBridge?: AndroidFileBridge }).AndroidFileBridge;
  if (bridge && (typeof bridge.saveAndOpenFile === 'function' || typeof bridge.saveFile === 'function')) {
    return bridge;
  }
  return null;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode file'));
    reader.readAsDataURL(blob);
  });
}

export async function saveBlobOnNativeAndroid(
  blob: Blob,
  filename: string,
  openShare = false
): Promise<boolean> {
  const bridge = getAndroidFileBridge();
  if (!bridge) return false;
  try {
    const base64 = await blobToBase64(blob);
    const mimeType = blob.type || 'application/octet-stream';
    if (openShare && typeof bridge.saveAndOpenFile === 'function') {
      bridge.saveAndOpenFile(base64, filename, mimeType);
      return true;
    }
    if (typeof bridge.saveFile === 'function') {
      bridge.saveFile(base64, filename, mimeType);
      return true;
    }
    if (typeof bridge.saveAndOpenFile === 'function') {
      bridge.saveAndOpenFile(base64, filename, mimeType);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const bridge = getAndroidFileBridge();
  if (bridge) {
    void saveBlobOnNativeAndroid(blob, filename, true);
    return;
  }
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 4000);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageFile(
  file: File,
  maxDim = 1600,
  quality = 0.84
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(rawDataUrl), 5000);

    img.onload = () => {
      window.clearTimeout(timer);
      const dims = computeScaledDimensions(img.naturalWidth, img.naturalHeight, maxDim);
      if (dims.width === 0 || dims.height === 0) {
        resolve(rawDataUrl);
        return;
      }
      const needsResize =
        dims.width < img.naturalWidth || dims.height < img.naturalHeight || file.size > 450_000;
      if (!needsResize) {
        resolve(rawDataUrl);
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = dims.width;
      canvas.height = dims.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      try {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, dims.width, dims.height);
        ctx.drawImage(img, 0, 0, dims.width, dims.height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(rawDataUrl);
    };
    img.src = rawDataUrl;
  });
}
