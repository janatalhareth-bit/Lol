export interface CompressedImageResult {
  dataUrl: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
}

export async function compressImageFile(
  file: File,
  maxDimension = 1200,
  quality = 0.82
): Promise<CompressedImageResult> {
  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });

  if (file.type === 'image/svg+xml' || file.size < 160 * 1024) {
    return {
      dataUrl: originalDataUrl,
      mimeType: file.type || 'image/jpeg',
      originalBytes: file.size,
      compressedBytes: file.size,
      savedPercent: 0,
    };
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر فك ضغط الصورة.'));
      el.src = originalDataUrl;
    });

    let { naturalWidth: w, naturalHeight: h } = img;
    if (w > maxDimension || h > maxDimension) {
      if (w >= h) {
        h = Math.round((h * maxDimension) / w);
        w = maxDimension;
      } else {
        w = Math.round((w * maxDimension) / h);
        h = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, w);
    canvas.height = Math.max(1, h);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no-ctx');

    const usePng = file.type === 'image/png';
    if (!usePng) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);

    const outMime = usePng ? 'image/webp' : 'image/jpeg';
    const compressedUrl = canvas.toDataURL(outMime, quality);
    const approxBytes = Math.round(((compressedUrl.split(',')[1]?.length || 0) * 3) / 4);

    if (approxBytes >= file.size * 0.95) {
      return {
        dataUrl: originalDataUrl,
        mimeType: file.type || 'image/jpeg',
        originalBytes: file.size,
        compressedBytes: file.size,
        savedPercent: 0,
      };
    }

    return {
      dataUrl: compressedUrl,
      mimeType: outMime,
      originalBytes: file.size,
      compressedBytes: approxBytes,
      savedPercent: Math.max(0, Math.round((1 - approxBytes / file.size) * 100)),
    };
  } catch {
    return {
      dataUrl: originalDataUrl,
      mimeType: file.type || 'image/jpeg',
      originalBytes: file.size,
      compressedBytes: file.size,
      savedPercent: 0,
    };
  }
}
