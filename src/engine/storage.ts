import { SavedWorldData } from '../types/world';

const STORAGE_KEY = 'siz_chizgan_dunyo_v1';

export function saveWorld(data: SavedWorldData): boolean {
  try {
    const payload = JSON.stringify({
      ...data,
      lastSavedAt: Date.now(),
    });
    localStorage.setItem(STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function loadWorld(): SavedWorldData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedWorldData;
    if (!parsed || !Array.isArray(parsed.entities)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedWorld(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function captureCanvasPng(canvas: HTMLCanvasElement, filename = 'siz-chizgan-dunyo.png') {
  try {
    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch {
    // ignore
  }
}
