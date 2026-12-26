// Vercel Serverless Function for NutriFit AI Food Photo Analysis
// Uses Gemini 3.5 Flash Lite Vision API to identify dishes, ingredients, and estimate macros.

function sanitizeEnvValue(val) {
  if (!val) return '';
  return String(val).trim().replace(/^["'`]|["'`]$/g, '').trim();
}

function round1(val) {
  return Math.round((Math.max(0, Number(val) || 0)) * 10) / 10;
}

export function createAnalyzeFoodHandler(deps = {}) {
  const fetchImpl = deps.fetchImpl || globalThis.fetch;

  return async function handler(req, res) {
    if (res.setHeader) {
      res.setHeader('Cache-Control', 'no-store');
    }

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    const serverKey = sanitizeEnvValue(
      deps.apiKey ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_AI_API_KEY
    );

    if (req.method === 'GET') {
      return res.status(200).json({
        success: true,
        configured: Boolean(serverKey),
      });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

    const userKey = sanitizeEnvValue(req.headers?.['x-gemini-api-key']);
    const apiKey = serverKey || userKey;

    if (!apiKey) {
      return res.status(503).json({
        success: false,
        configured: false,
        error: 'Chưa cấu hình GEMINI_API_KEY trên server (hoặc bạn có thể nhập Gemini API Key cá nhân để dùng ngay).',
      });
    }

    const { imageBase64, mimeType = 'image/jpeg', note = '' } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ success: false, error: 'Thiếu dữ liệu hình ảnh.' });
    }

    // Strip data URL prefix if client sent one
    const pureBase64 = imageBase64.includes(',') ? imageBase64.split(',').pop() : imageBase64;
    if (!pureBase64 || pureBase64.length < 32) {
      return res.status(400).json({ success: false, error: 'Ảnh không hợp lệ.' });
    }

    const promptText = [
      'Bạn là chuyên gia dinh dưỡng Việt Nam. Hãy phân tích bức ảnh món ăn này.',
      note ? `Ghi chú thêm của người dùng: "${String(note).slice(0, 200)}".` : '',
      'Nhiệm vụ:',
      '1. Xác định tên món ăn chính bằng tiếng Việt ngắn gọn, tự nhiên.',
      '2. Tách các thành phần / nguyên liệu có trong ảnh (bao gồm tinh bột, thịt/cá/trứng, rau, dầu mỡ/nước sốt ước lượng) cùng khối lượng ước lượng (gram).',
      '3. Ước lượng Calo (kcal), Protein (g), Carbs (g), Fats (g), Fiber (g) cho từng thành phần.',
      'Trả về JSON đúng schema sau (không kèm markdown):',
      '{"dishName":"Tên món","items":[{"name":"Thành phần","grams":100,"calories":130,"protein":2.7,"carbs":28.2,"fats":0.3,"fiber":0.4}],"notes":"Ghi chú ngắn về khẩu phần ước lượng"}',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const endpoint =
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

      const aiRes = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: promptText },
                {
                  inline_data: {
                    mime_type: String(mimeType || 'image/jpeg'),
                    data: pureBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      const aiJson = await aiRes.json().catch(() => null);

      if (!aiRes.ok) {
        const msg = aiJson?.error?.message || `Gemini API error (${aiRes.status})`;
        return res.status(aiRes.status >= 400 && aiRes.status < 500 ? aiRes.status : 502).json({
          success: false,
          configured: Boolean(serverKey),
          error: msg,
        });
      }

      const textPart = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleanedText = String(textPart)
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      let parsed;
      try {
        parsed = JSON.parse(cleanedText);
      } catch {
        return res.status(502).json({
          success: false,
          error: 'AI trả về định dạng chưa hợp lệ. Vui lòng thử chụp rõ hơn.',
        });
      }

      const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
      const items = rawItems
        .map(it => ({
          name: String(it?.name || '').trim(),
          grams: Math.round(Math.max(0, Number(it?.grams) || 0)),
          calories: Math.round(Math.max(0, Number(it?.calories) || 0)),
          protein: round1(it?.protein),
          carbs: round1(it?.carbs),
          fats: round1(it?.fats),
          fiber: round1(it?.fiber),
        }))
        .filter(it => it.name);

      const totals = items.reduce(
        (acc, it) => ({
          calories: Math.round(acc.calories + it.calories),
          protein: round1(acc.protein + it.protein),
          carbs: round1(acc.carbs + it.carbs),
          fats: round1(acc.fats + it.fats),
          fiber: round1(acc.fiber + it.fiber),
        }),
        { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 }
      );

      return res.status(200).json({
        success: true,
        dishName: String(parsed.dishName || 'Món ăn từ ảnh').trim(),
        items,
        totals,
        notes: String(parsed.notes || '').trim(),
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Lỗi máy chủ khi phân tích ảnh món ăn.',
      });
    }
  };
}

export default createAnalyzeFoodHandler();
