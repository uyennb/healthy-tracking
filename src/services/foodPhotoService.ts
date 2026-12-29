import { MealIngredient } from '../types/health';

const GEMINI_KEY_STORAGE = 'nutrifit_gemini_api_key_v1';

export interface FoodPhotoAnalysisResult {
  success: boolean;
  configured?: boolean;
  dishName?: string;
  items?: MealIngredient[];
  totals?: {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
  };
  notes?: string;
  error?: string;
}

export function getSavedGeminiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveGeminiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) {
      localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {}
}

export async function checkFoodPhotoServerStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/analyze-food', { method: 'GET' });
    const json = await res.json().catch(() => null);
    return Boolean(json?.configured);
  } catch {
    return false;
  }
}

/**
 * Compress and resize mobile/desktop food photo in browser (max 1024px, JPEG)
 * so uploads stay fast and under serverless payload limits.
 */
export function compressFoodImageFile(file: File, maxDimension = 1024, quality = 0.8): Promise<{
  base64: string;
  mimeType: string;
  previewUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không được hỗ trợ.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const pure = dataUrl.includes(',') ? dataUrl.split(',').pop() || '' : dataUrl;
          resolve({ base64: pure, mimeType: file.type || 'image/jpeg', previewUrl: dataUrl });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', quality);
        const pureBase64 = compressedUrl.split(',').pop() || '';
        resolve({
          base64: pureBase64,
          mimeType: 'image/jpeg',
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export interface FoodPhotoInput {
  base64: string;
  mimeType: string;
  previewUrl?: string;
}

export const MAX_AI_FOOD_PHOTOS = 5;

export async function analyzeFoodPhotos(
  photos: FoodPhotoInput[],
  note?: string
): Promise<FoodPhotoAnalysisResult> {
  const customKey = getSavedGeminiKey();
  const normalized = photos.slice(0, MAX_AI_FOOD_PHOTOS).filter(p => Boolean(p.base64));
  if (normalized.length === 0) {
    return {
      success: false,
      error: 'Chưa có ảnh nào được chọn để phân tích.',
    };
  }
  try {
    const res = await fetch('/api/analyze-food', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(customKey ? { 'x-gemini-api-key': customKey } : {}),
      },
      body: JSON.stringify({
        images: normalized.map(p => ({ base64: p.base64, mimeType: p.mimeType })),
        ...(normalized.length === 1
          ? { imageBase64: normalized[0].base64, mimeType: normalized[0].mimeType }
          : {}),
        note: note || '',
      }),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        configured: json?.configured,
        error: json?.error || `Lỗi phân tích ảnh (${res.status})`,
      };
    }

    return {
      success: true,
      dishName: json.dishName,
      items: json.items || [],
      totals: json.totals,
      notes: json.notes,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Lỗi mạng khi gửi ảnh phân tích.',
    };
  }
}

export async function analyzeFoodPhoto(
  imageBase64: string,
  mimeType: string,
  note?: string
): Promise<FoodPhotoAnalysisResult> {
  return analyzeFoodPhotos([{ base64: imageBase64, mimeType }], note);
}
