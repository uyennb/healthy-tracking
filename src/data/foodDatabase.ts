import { FoodItem, MealEntry } from '../types/health';

const CUSTOM_FOODS_KEY = 'nutrifit_custom_foods_v1';

export function normalizeVietnameseText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function computeMacrosForGrams(
  item: Pick<
    FoodItem,
    'caloriesPer100g' | 'proteinPer100g' | 'carbsPer100g' | 'fatsPer100g' | 'fiberPer100g'
  >,
  grams: number
): { calories: number; protein: number; carbs: number; fats: number; fiber: number } {
  const ratio = Math.max(0, grams) / 100;
  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    calories: Math.round(item.caloriesPer100g * ratio),
    protein: round1(item.proteinPer100g * ratio),
    carbs: round1(item.carbsPer100g * ratio),
    fats: round1(item.fatsPer100g * ratio),
    fiber: round1(item.fiberPer100g * ratio),
  };
}

export const BUILTIN_FOOD_DATABASE: FoodItem[] = [
  // ================= PREPARED DISHES (MÓN ĂN CÓ SẴN) =================
  {
    id: 'dish-pho-bo',
    name: 'Phở bò tái chín',
    category: 'dish',
    servingLabel: '1 tô vừa (550g)',
    servingGrams: 550,
    caloriesPer100g: 82,
    proteinPer100g: 4.5,
    carbsPer100g: 10.5,
    fatsPer100g: 2.3,
    fiberPer100g: 0.4,
  },
  {
    id: 'dish-pho-ga',
    name: 'Phở gà ta',
    category: 'dish',
    servingLabel: '1 tô vừa (500g)',
    servingGrams: 500,
    caloriesPer100g: 76,
    proteinPer100g: 4.8,
    carbsPer100g: 10.2,
    fatsPer100g: 1.8,
    fiberPer100g: 0.4,
  },
  {
    id: 'dish-bun-bo-hue',
    name: 'Bún bò Huế',
    category: 'dish',
    servingLabel: '1 tô vừa (600g)',
    servingGrams: 600,
    caloriesPer100g: 95,
    proteinPer100g: 4.8,
    carbsPer100g: 10.0,
    fatsPer100g: 3.8,
    fiberPer100g: 0.5,
  },
  {
    id: 'dish-bun-cha',
    name: 'Bún chả Hà Nội',
    category: 'dish',
    servingLabel: '1 suất (450g)',
    servingGrams: 450,
    caloriesPer100g: 130,
    proteinPer100g: 6.2,
    carbsPer100g: 14.5,
    fatsPer100g: 5.2,
    fiberPer100g: 0.8,
  },
  {
    id: 'dish-bun-thit-nuong',
    name: 'Bún thịt nướng',
    category: 'dish',
    servingLabel: '1 tô (420g)',
    servingGrams: 420,
    caloriesPer100g: 125,
    proteinPer100g: 5.8,
    carbsPer100g: 15.0,
    fatsPer100g: 4.5,
    fiberPer100g: 0.9,
  },
  {
    id: 'dish-bun-rieu',
    name: 'Bún riêu cua',
    category: 'dish',
    servingLabel: '1 tô (520g)',
    servingGrams: 520,
    caloriesPer100g: 80,
    proteinPer100g: 4.2,
    carbsPer100g: 10.2,
    fatsPer100g: 2.5,
    fiberPer100g: 0.6,
  },
  {
    id: 'dish-com-tam-suon',
    name: 'Cơm tấm sườn nướng',
    category: 'dish',
    servingLabel: '1 đĩa (380g)',
    servingGrams: 380,
    caloriesPer100g: 165,
    proteinPer100g: 7.4,
    carbsPer100g: 21.0,
    fatsPer100g: 5.6,
    fiberPer100g: 0.6,
  },
  {
    id: 'dish-com-tam-suon-bi-cha',
    name: 'Cơm tấm sườn bì chả',
    category: 'dish',
    servingLabel: '1 đĩa đầy đủ (450g)',
    servingGrams: 450,
    caloriesPer100g: 174,
    proteinPer100g: 7.8,
    carbsPer100g: 19.5,
    fatsPer100g: 7.1,
    fiberPer100g: 0.6,
  },
  {
    id: 'dish-com-ga-xoi-mo',
    name: 'Cơm gà xối mỡ',
    category: 'dish',
    servingLabel: '1 đĩa (400g)',
    servingGrams: 400,
    caloriesPer100g: 178,
    proteinPer100g: 7.5,
    carbsPer100g: 20.5,
    fatsPer100g: 7.2,
    fiberPer100g: 0.5,
  },
  {
    id: 'dish-com-ga-xe',
    name: 'Cơm gà xé Hội An / gà luộc',
    category: 'dish',
    servingLabel: '1 đĩa (350g)',
    servingGrams: 350,
    caloriesPer100g: 148,
    proteinPer100g: 8.2,
    carbsPer100g: 19.5,
    fatsPer100g: 3.8,
    fiberPer100g: 0.7,
  },
  {
    id: 'dish-banh-mi-thit',
    name: 'Bánh mì thịt chả đầy đủ',
    category: 'dish',
    servingLabel: '1 ổ (220g)',
    servingGrams: 220,
    caloriesPer100g: 225,
    proteinPer100g: 8.6,
    carbsPer100g: 26.5,
    fatsPer100g: 9.2,
    fiberPer100g: 1.5,
  },
  {
    id: 'dish-banh-mi-op-la',
    name: 'Bánh mì ốp la (2 trứng)',
    category: 'dish',
    servingLabel: '1 phần (200g)',
    servingGrams: 200,
    caloriesPer100g: 210,
    proteinPer100g: 9.0,
    carbsPer100g: 24.0,
    fatsPer100g: 8.5,
    fiberPer100g: 1.2,
  },
  {
    id: 'dish-banh-cuon',
    name: 'Bánh cuốn nóng thịt bằm & chả',
    category: 'dish',
    servingLabel: '1 đĩa (300g)',
    servingGrams: 300,
    caloriesPer100g: 145,
    proteinPer100g: 5.5,
    carbsPer100g: 20.0,
    fatsPer100g: 4.5,
    fiberPer100g: 0.6,
  },
  {
    id: 'dish-xoi-ga',
    name: 'Xôi gà xé',
    category: 'dish',
    servingLabel: '1 gói (250g)',
    servingGrams: 250,
    caloriesPer100g: 215,
    proteinPer100g: 8.0,
    carbsPer100g: 32.0,
    fatsPer100g: 5.8,
    fiberPer100g: 0.9,
  },
  {
    id: 'dish-xoi-xeo',
    name: 'Xôi xéo đậu xanh hành phi',
    category: 'dish',
    servingLabel: '1 gói (220g)',
    servingGrams: 220,
    caloriesPer100g: 225,
    proteinPer100g: 5.2,
    carbsPer100g: 36.5,
    fatsPer100g: 6.2,
    fiberPer100g: 1.5,
  },
  {
    id: 'dish-hu-tieu',
    name: 'Hủ tiếu Nam Vang',
    category: 'dish',
    servingLabel: '1 tô (500g)',
    servingGrams: 500,
    caloriesPer100g: 84,
    proteinPer100g: 4.6,
    carbsPer100g: 11.2,
    fatsPer100g: 2.2,
    fiberPer100g: 0.5,
  },
  {
    id: 'dish-mi-quang',
    name: 'Mì Quảng gà / tôm thịt',
    category: 'dish',
    servingLabel: '1 tô (450g)',
    servingGrams: 450,
    caloriesPer100g: 115,
    proteinPer100g: 5.8,
    carbsPer100g: 13.5,
    fatsPer100g: 4.0,
    fiberPer100g: 0.9,
  },
  {
    id: 'dish-chao-ga',
    name: 'Cháo gà',
    category: 'dish',
    servingLabel: '1 tô (400g)',
    servingGrams: 400,
    caloriesPer100g: 68,
    proteinPer100g: 4.5,
    carbsPer100g: 9.2,
    fatsPer100g: 1.4,
    fiberPer100g: 0.3,
  },
  {
    id: 'dish-goi-cuon',
    name: 'Gỏi cuốn tôm thịt',
    category: 'dish',
    servingLabel: '1 cuốn (85g)',
    servingGrams: 85,
    caloriesPer100g: 118,
    proteinPer100g: 7.5,
    carbsPer100g: 16.5,
    fatsPer100g: 2.2,
    fiberPer100g: 1.2,
  },
  {
    id: 'dish-banh-xeo',
    name: 'Bánh xèo tôm thịt',
    category: 'dish',
    servingLabel: '1 cái (220g)',
    servingGrams: 220,
    caloriesPer100g: 190,
    proteinPer100g: 6.2,
    carbsPer100g: 20.5,
    fatsPer100g: 9.2,
    fiberPer100g: 1.1,
  },
  {
    id: 'dish-salad-uc-ga',
    name: 'Salad ức gà áp chảo',
    category: 'dish',
    servingLabel: '1 tô (320g)',
    servingGrams: 320,
    caloriesPer100g: 96,
    proteinPer100g: 10.5,
    carbsPer100g: 4.8,
    fatsPer100g: 3.6,
    fiberPer100g: 1.8,
  },
  {
    id: 'dish-salad-ca-ngu',
    name: 'Salad cá ngừ sốt nhẹ',
    category: 'dish',
    servingLabel: '1 tô (300g)',
    servingGrams: 300,
    caloriesPer100g: 105,
    proteinPer100g: 9.8,
    carbsPer100g: 4.5,
    fatsPer100g: 5.0,
    fiberPer100g: 1.7,
  },
  {
    id: 'dish-poke-ca-hoi',
    name: 'Poke Bowl cá hồi & bơ',
    category: 'dish',
    servingLabel: '1 tô (400g)',
    servingGrams: 400,
    caloriesPer100g: 142,
    proteinPer100g: 8.2,
    carbsPer100g: 14.5,
    fatsPer100g: 5.6,
    fiberPer100g: 1.6,
  },
  {
    id: 'dish-sua-chua-hy-lap',
    name: 'Sữa chua Hy Lạp không đường',
    category: 'dish',
    servingLabel: '1 hộp (150g)',
    servingGrams: 150,
    caloriesPer100g: 62,
    proteinPer100g: 9.5,
    carbsPer100g: 3.6,
    fatsPer100g: 0.8,
    fiberPer100g: 0,
  },
  {
    id: 'dish-overnight-oats',
    name: 'Yến mạch qua đêm (Overnight Oats)',
    category: 'dish',
    servingLabel: '1 hũ (250g)',
    servingGrams: 250,
    caloriesPer100g: 135,
    proteinPer100g: 5.6,
    carbsPer100g: 19.2,
    fatsPer100g: 3.8,
    fiberPer100g: 2.8,
  },
  {
    id: 'dish-whey-shake',
    name: 'Whey Protein (1 muỗng + nước)',
    category: 'dish',
    servingLabel: '1 muỗng (32g bột)',
    servingGrams: 32,
    caloriesPer100g: 375,
    proteinPer100g: 75.0,
    carbsPer100g: 9.4,
    fatsPer100g: 4.7,
    fiberPer100g: 0,
  },
  {
    id: 'dish-ca-phe-sua-da',
    name: 'Cà phê sữa đá',
    category: 'dish',
    servingLabel: '1 ly vừa (220g)',
    servingGrams: 220,
    caloriesPer100g: 62,
    proteinPer100g: 1.4,
    carbsPer100g: 9.5,
    fatsPer100g: 2.0,
    fiberPer100g: 0,
  },
  {
    id: 'dish-ca-phe-den',
    name: 'Cà phê đen đá không đường',
    category: 'dish',
    servingLabel: '1 ly (200g)',
    servingGrams: 200,
    caloriesPer100g: 2,
    proteinPer100g: 0.1,
    carbsPer100g: 0.3,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'dish-tra-sua',
    name: 'Trà sữa trân châu (đường bình thường)',
    category: 'dish',
    servingLabel: '1 ly M (450g)',
    servingGrams: 450,
    caloriesPer100g: 85,
    proteinPer100g: 1.0,
    carbsPer100g: 14.5,
    fatsPer100g: 2.5,
    fiberPer100g: 0.1,
  },
  {
    id: 'dish-sinh-to-bo',
    name: 'Sinh tố bơ sữa',
    category: 'dish',
    servingLabel: '1 ly (300g)',
    servingGrams: 300,
    caloriesPer100g: 118,
    proteinPer100g: 1.8,
    carbsPer100g: 11.0,
    fatsPer100g: 7.5,
    fiberPer100g: 2.5,
  },
  {
    id: 'dish-canh-chua-ca',
    name: 'Canh chua cá lóc',
    category: 'dish',
    servingLabel: '1 tô (350g)',
    servingGrams: 350,
    caloriesPer100g: 52,
    proteinPer100g: 4.8,
    carbsPer100g: 4.5,
    fatsPer100g: 1.6,
    fiberPer100g: 1.0,
  },
  {
    id: 'dish-thit-kho-trung',
    name: 'Thịt kho tàu (thịt + 1 trứng)',
    category: 'dish',
    servingLabel: '1 phần (180g)',
    servingGrams: 180,
    caloriesPer100g: 205,
    proteinPer100g: 13.5,
    carbsPer100g: 4.2,
    fatsPer100g: 14.8,
    fiberPer100g: 0,
  },
  {
    id: 'dish-rau-muong-xao',
    name: 'Rau muống xào tỏi',
    category: 'dish',
    servingLabel: '1 đĩa (180g)',
    servingGrams: 180,
    caloriesPer100g: 72,
    proteinPer100g: 2.6,
    carbsPer100g: 4.8,
    fatsPer100g: 4.8,
    fiberPer100g: 2.2,
  },

  // ================= COOKING INGREDIENTS (NGUYÊN LIỆU TỰ NẤU) =================
  {
    id: 'ing-com-trang',
    name: 'Cơm trắng nấu chín',
    category: 'ingredient',
    servingLabel: '1 chén vừa (150g)',
    servingGrams: 150,
    caloriesPer100g: 130,
    proteinPer100g: 2.7,
    carbsPer100g: 28.2,
    fatsPer100g: 0.3,
    fiberPer100g: 0.4,
  },
  {
    id: 'ing-gao-lut-chin',
    name: 'Cơm gạo lứt nấu chín',
    category: 'ingredient',
    servingLabel: '1 chén vừa (150g)',
    servingGrams: 150,
    caloriesPer100g: 112,
    proteinPer100g: 2.6,
    carbsPer100g: 23.5,
    fatsPer100g: 0.9,
    fiberPer100g: 1.8,
  },
  {
    id: 'ing-gao-trang-song',
    name: 'Gạo tẻ trắng (khô/sống)',
    category: 'ingredient',
    servingLabel: '100g gạo sống',
    servingGrams: 100,
    caloriesPer100g: 360,
    proteinPer100g: 7.1,
    carbsPer100g: 79.5,
    fatsPer100g: 0.7,
    fiberPer100g: 1.3,
  },
  {
    id: 'ing-yen-mach',
    name: 'Yến mạch cán dẹt khô',
    category: 'ingredient',
    servingLabel: '1 phần (50g)',
    servingGrams: 50,
    caloriesPer100g: 389,
    proteinPer100g: 16.9,
    carbsPer100g: 66.3,
    fatsPer100g: 6.9,
    fiberPer100g: 10.6,
  },
  {
    id: 'ing-khoai-lang',
    name: 'Khoai lang luộc / hấp',
    category: 'ingredient',
    servingLabel: '1 củ vừa (150g)',
    servingGrams: 150,
    caloriesPer100g: 86,
    proteinPer100g: 1.6,
    carbsPer100g: 20.1,
    fatsPer100g: 0.1,
    fiberPer100g: 3.0,
  },
  {
    id: 'ing-khoai-tay',
    name: 'Khoai tây luộc / hấp',
    category: 'ingredient',
    servingLabel: '1 củ vừa (150g)',
    servingGrams: 150,
    caloriesPer100g: 87,
    proteinPer100g: 1.9,
    carbsPer100g: 20.1,
    fatsPer100g: 0.1,
    fiberPer100g: 1.8,
  },
  {
    id: 'ing-bun-tuoi',
    name: 'Bún tươi',
    category: 'ingredient',
    servingLabel: '1 phần (150g)',
    servingGrams: 150,
    caloriesPer100g: 110,
    proteinPer100g: 1.8,
    carbsPer100g: 25.0,
    fatsPer100g: 0.2,
    fiberPer100g: 0.4,
  },
  {
    id: 'ing-mi-y-kho',
    name: 'Mì Ý (Pasta) khô',
    category: 'ingredient',
    servingLabel: '1 suất (80g khô)',
    servingGrams: 80,
    caloriesPer100g: 371,
    proteinPer100g: 13.0,
    carbsPer100g: 74.7,
    fatsPer100g: 1.5,
    fiberPer100g: 3.2,
  },
  {
    id: 'ing-banh-mi-nguyen-cam',
    name: 'Bánh mì lát nguyên cám',
    category: 'ingredient',
    servingLabel: '1 lát (35g)',
    servingGrams: 35,
    caloriesPer100g: 247,
    proteinPer100g: 12.5,
    carbsPer100g: 41.3,
    fatsPer100g: 3.4,
    fiberPer100g: 6.8,
  },
  {
    id: 'ing-uc-ga-chin',
    name: 'Ức gà bỏ da luộc/áp chảo (chín)',
    category: 'ingredient',
    servingLabel: '1 phần (150g)',
    servingGrams: 150,
    caloriesPer100g: 165,
    proteinPer100g: 31.0,
    carbsPer100g: 0,
    fatsPer100g: 3.6,
    fiberPer100g: 0,
  },
  {
    id: 'ing-uc-ga-song',
    name: 'Ức gà phi lê bỏ da (sống)',
    category: 'ingredient',
    servingLabel: '100g sống',
    servingGrams: 100,
    caloriesPer100g: 120,
    proteinPer100g: 22.5,
    carbsPer100g: 0,
    fatsPer100g: 2.6,
    fiberPer100g: 0,
  },
  {
    id: 'ing-dui-ga',
    name: 'Thịt đùi gà bỏ da (sống)',
    category: 'ingredient',
    servingLabel: '100g sống',
    servingGrams: 100,
    caloriesPer100g: 125,
    proteinPer100g: 19.6,
    carbsPer100g: 0,
    fatsPer100g: 4.5,
    fiberPer100g: 0,
  },
  {
    id: 'ing-thit-heo-nac',
    name: 'Thịt heo nạc thăn (sống)',
    category: 'ingredient',
    servingLabel: '100g sống',
    servingGrams: 100,
    caloriesPer100g: 143,
    proteinPer100g: 21.4,
    carbsPer100g: 0,
    fatsPer100g: 5.5,
    fiberPer100g: 0,
  },
  {
    id: 'ing-thit-ba-chi',
    name: 'Thịt ba chỉ heo (sống)',
    category: 'ingredient',
    servingLabel: '100g sống',
    servingGrams: 100,
    caloriesPer100g: 390,
    proteinPer100g: 14.5,
    carbsPer100g: 0,
    fatsPer100g: 36.5,
    fiberPer100g: 0,
  },
  {
    id: 'ing-thit-bo-nac',
    name: 'Thịt bò thăn nạc (sống)',
    category: 'ingredient',
    servingLabel: '100g sống',
    servingGrams: 100,
    caloriesPer100g: 145,
    proteinPer100g: 21.8,
    carbsPer100g: 0,
    fatsPer100g: 6.0,
    fiberPer100g: 0,
  },
  {
    id: 'ing-ca-hoi',
    name: 'Cá hồi phi lê (sống)',
    category: 'ingredient',
    servingLabel: '1 miếng (150g)',
    servingGrams: 150,
    caloriesPer100g: 208,
    proteinPer100g: 20.4,
    carbsPer100g: 0,
    fatsPer100g: 13.4,
    fiberPer100g: 0,
  },
  {
    id: 'ing-ca-basa',
    name: 'Cá basa / cá tra phi lê',
    category: 'ingredient',
    servingLabel: '1 miếng (150g)',
    servingGrams: 150,
    caloriesPer100g: 118,
    proteinPer100g: 16.5,
    carbsPer100g: 0,
    fatsPer100g: 5.5,
    fiberPer100g: 0,
  },
  {
    id: 'ing-tom-tuoi',
    name: 'Tôm tươi bóc vỏ',
    category: 'ingredient',
    servingLabel: '100g',
    servingGrams: 100,
    caloriesPer100g: 99,
    proteinPer100g: 21.0,
    carbsPer100g: 0.2,
    fatsPer100g: 1.1,
    fiberPer100g: 0,
  },
  {
    id: 'ing-trung-ga',
    name: 'Trứng gà nguyên quả',
    category: 'ingredient',
    servingLabel: '1 quả (50g)',
    servingGrams: 50,
    caloriesPer100g: 143,
    proteinPer100g: 12.6,
    carbsPer100g: 0.7,
    fatsPer100g: 9.5,
    fiberPer100g: 0,
  },
  {
    id: 'ing-long-trang-trung',
    name: 'Lòng trắng trứng gà',
    category: 'ingredient',
    servingLabel: '1 quả (33g)',
    servingGrams: 33,
    caloriesPer100g: 52,
    proteinPer100g: 10.9,
    carbsPer100g: 0.7,
    fatsPer100g: 0.2,
    fiberPer100g: 0,
  },
  {
    id: 'ing-dau-hu-trang',
    name: 'Đậu hũ trắng',
    category: 'ingredient',
    servingLabel: '1 miếng (100g)',
    servingGrams: 100,
    caloriesPer100g: 76,
    proteinPer100g: 8.1,
    carbsPer100g: 1.9,
    fatsPer100g: 4.8,
    fiberPer100g: 0.3,
  },
  {
    id: 'ing-sua-tuoi-ko-duong',
    name: 'Sữa tươi không đường',
    category: 'ingredient',
    servingLabel: '1 ly / hộp (220ml)',
    servingGrams: 220,
    caloriesPer100g: 60,
    proteinPer100g: 3.1,
    carbsPer100g: 4.7,
    fatsPer100g: 3.2,
    fiberPer100g: 0,
  },
  {
    id: 'ing-sua-dau-nanh',
    name: 'Sữa đậu nành không đường',
    category: 'ingredient',
    servingLabel: '1 ly (220ml)',
    servingGrams: 220,
    caloriesPer100g: 33,
    proteinPer100g: 2.9,
    carbsPer100g: 1.8,
    fatsPer100g: 1.6,
    fiberPer100g: 0.4,
  },
  {
    id: 'ing-dau-oliu',
    name: 'Dầu oliu / Dầu ăn',
    category: 'ingredient',
    servingLabel: '1 muỗng canh (14g)',
    servingGrams: 14,
    caloriesPer100g: 884,
    proteinPer100g: 0,
    carbsPer100g: 0,
    fatsPer100g: 100,
    fiberPer100g: 0,
  },
  {
    id: 'ing-bo-lat',
    name: 'Bơ lạt (Unsalted Butter)',
    category: 'ingredient',
    servingLabel: '1 muỗng canh (14g)',
    servingGrams: 14,
    caloriesPer100g: 717,
    proteinPer100g: 0.9,
    carbsPer100g: 0.1,
    fatsPer100g: 81.1,
    fiberPer100g: 0,
  },
  {
    id: 'ing-bo-dau-phong',
    name: 'Bơ đậu phộng nguyên chất',
    category: 'ingredient',
    servingLabel: '1 muỗng canh (16g)',
    servingGrams: 16,
    caloriesPer100g: 588,
    proteinPer100g: 25.1,
    carbsPer100g: 20.0,
    fatsPer100g: 50.4,
    fiberPer100g: 6.0,
  },
  {
    id: 'ing-hanh-nhan',
    name: 'Hạt hạnh nhân (Almonds)',
    category: 'ingredient',
    servingLabel: '1 nắm nhỏ (28g)',
    servingGrams: 28,
    caloriesPer100g: 579,
    proteinPer100g: 21.2,
    carbsPer100g: 21.6,
    fatsPer100g: 49.9,
    fiberPer100g: 12.5,
  },
  {
    id: 'ing-hat-chia',
    name: 'Hạt chia',
    category: 'ingredient',
    servingLabel: '1 muỗng canh (12g)',
    servingGrams: 12,
    caloriesPer100g: 486,
    proteinPer100g: 16.5,
    carbsPer100g: 42.1,
    fatsPer100g: 30.7,
    fiberPer100g: 34.4,
  },
  {
    id: 'ing-duong-cat',
    name: 'Đường cát trắng',
    category: 'ingredient',
    servingLabel: '1 muỗng cà phê (5g)',
    servingGrams: 5,
    caloriesPer100g: 387,
    proteinPer100g: 0,
    carbsPer100g: 99.8,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'ing-mat-ong',
    name: 'Mật ong',
    category: 'ingredient',
    servingLabel: '1 muỗng canh (21g)',
    servingGrams: 21,
    caloriesPer100g: 304,
    proteinPer100g: 0.3,
    carbsPer100g: 82.4,
    fatsPer100g: 0,
    fiberPer100g: 0.2,
  },
  {
    id: 'ing-nuoc-mam',
    name: 'Nước mắm',
    category: 'ingredient',
    servingLabel: '1 muỗng canh (15g)',
    servingGrams: 15,
    caloriesPer100g: 45,
    proteinPer100g: 7.5,
    carbsPer100g: 3.5,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'ing-bong-cai-xanh',
    name: 'Bông cải xanh (Súp lơ xanh)',
    category: 'ingredient',
    servingLabel: '1 chén (100g)',
    servingGrams: 100,
    caloriesPer100g: 34,
    proteinPer100g: 2.8,
    carbsPer100g: 6.6,
    fatsPer100g: 0.4,
    fiberPer100g: 2.6,
  },
  {
    id: 'ing-rau-muong',
    name: 'Rau muống tươi',
    category: 'ingredient',
    servingLabel: '100g',
    servingGrams: 100,
    caloriesPer100g: 19,
    proteinPer100g: 2.6,
    carbsPer100g: 3.1,
    fatsPer100g: 0.2,
    fiberPer100g: 2.1,
  },
  {
    id: 'ing-cai-ngot',
    name: 'Cải ngọt / Cải thìa',
    category: 'ingredient',
    servingLabel: '100g',
    servingGrams: 100,
    caloriesPer100g: 15,
    proteinPer100g: 1.5,
    carbsPer100g: 2.2,
    fatsPer100g: 0.2,
    fiberPer100g: 1.2,
  },
  {
    id: 'ing-ca-chua',
    name: 'Cà chua',
    category: 'ingredient',
    servingLabel: '1 quả vừa (120g)',
    servingGrams: 120,
    caloriesPer100g: 18,
    proteinPer100g: 0.9,
    carbsPer100g: 3.9,
    fatsPer100g: 0.2,
    fiberPer100g: 1.2,
  },
  {
    id: 'ing-ca-rot',
    name: 'Cà rốt',
    category: 'ingredient',
    servingLabel: '1 củ vừa (80g)',
    servingGrams: 80,
    caloriesPer100g: 41,
    proteinPer100g: 0.9,
    carbsPer100g: 9.6,
    fatsPer100g: 0.2,
    fiberPer100g: 2.8,
  },
  {
    id: 'ing-dua-leo',
    name: 'Dưa leo (Dưa chuột)',
    category: 'ingredient',
    servingLabel: '1 quả (120g)',
    servingGrams: 120,
    caloriesPer100g: 15,
    proteinPer100g: 0.7,
    carbsPer100g: 3.6,
    fatsPer100g: 0.1,
    fiberPer100g: 0.5,
  },
  {
    id: 'ing-qua-bo',
    name: 'Quả bơ (phần thịt)',
    category: 'ingredient',
    servingLabel: '1/2 quả (75g)',
    servingGrams: 75,
    caloriesPer100g: 160,
    proteinPer100g: 2.0,
    carbsPer100g: 8.5,
    fatsPer100g: 14.7,
    fiberPer100g: 6.7,
  },
  {
    id: 'ing-chuoi',
    name: 'Chuối chín (bỏ vỏ)',
    category: 'ingredient',
    servingLabel: '1 quả vừa (110g)',
    servingGrams: 110,
    caloriesPer100g: 89,
    proteinPer100g: 1.1,
    carbsPer100g: 22.8,
    fatsPer100g: 0.3,
    fiberPer100g: 2.6,
  },
  {
    id: 'ing-tao',
    name: 'Táo tươi',
    category: 'ingredient',
    servingLabel: '1 quả vừa (160g)',
    servingGrams: 160,
    caloriesPer100g: 52,
    proteinPer100g: 0.3,
    carbsPer100g: 13.8,
    fatsPer100g: 0.2,
    fiberPer100g: 2.4,
  },
  {
    id: 'ing-dua-hau',
    name: 'Dưa hấu (bỏ vỏ)',
    category: 'ingredient',
    servingLabel: '1 miếng (200g)',
    servingGrams: 200,
    caloriesPer100g: 30,
    proteinPer100g: 0.6,
    carbsPer100g: 7.6,
    fatsPer100g: 0.2,
    fiberPer100g: 0.4,
  },
];

export function getCustomFoods(): FoodItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_FOODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setCustomFoods(items: FoodItem[]): void {
  try {
    localStorage.setItem(CUSTOM_FOODS_KEY, JSON.stringify(Array.isArray(items) ? items : []));
  } catch {}
}

export function saveCustomFood(item: Omit<FoodItem, 'id' | 'isCustom'>): FoodItem {
  const existing = getCustomFoods();
  const newItem: FoodItem = {
    ...item,
    id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    isCustom: true,
  };
  setCustomFoods([newItem, ...existing]);
  return newItem;
}

export function extractGramsFromMeal(meal: Pick<MealEntry, 'ingredients' | 'amountLabel'>): number {
  if (Array.isArray(meal.ingredients) && meal.ingredients.length > 0) {
    const sum = meal.ingredients.reduce((acc, it) => acc + (Number(it.grams) || 0), 0);
    if (sum > 0) return Math.round(sum);
  }
  if (meal.amountLabel) {
    const match = meal.amountLabel.match(/~?\s*(\d+(?:[.,]\d+)?)\s*g/i);
    if (match) {
      const parsed = Number(match[1].replace(',', '.'));
      if (parsed > 0) return Math.round(parsed);
    }
  }
  return 100;
}

export function saveMealAsCustomFood(
  meal: Pick<MealEntry, 'name' | 'calories' | 'protein' | 'carbs' | 'fats' | 'fiber' | 'ingredients' | 'amountLabel'>,
  customName?: string,
  customServingGrams?: number,
  customServingLabel?: string
): FoodItem {
  const finalName = (customName || meal.name || 'Món ăn đã lưu').trim();
  const grams = Math.max(1, Math.round(customServingGrams || extractGramsFromMeal(meal) || 100));
  const factor = 100 / grams;
  const round1 = (n: number) => Math.round(Math.max(0, n) * 10) / 10;

  return saveCustomFood({
    name: finalName,
    category: 'dish',
    servingLabel: customServingLabel?.trim() || `1 phần (${grams}g)`,
    servingGrams: grams,
    caloriesPer100g: Math.round(Math.max(0, meal.calories) * factor),
    proteinPer100g: round1(meal.protein * factor),
    carbsPer100g: round1(meal.carbs * factor),
    fatsPer100g: round1(meal.fats * factor),
    fiberPer100g: round1(meal.fiber * factor),
  });
}

export function isMealNameInLibrary(name: string): boolean {
  const target = normalizeVietnameseText(name);
  if (!target) return false;
  return getCustomFoods().some(f => normalizeVietnameseText(f.name) === target);
}

export function mergeCustomFoods(local: FoodItem[] = [], remote: FoodItem[] = []): FoodItem[] {
  const map = new Map<string, FoodItem>();
  [...remote, ...local].forEach(item => {
    if (!item || !item.id || !item.name) return;
    map.set(item.id, { ...item, isCustom: true });
  });
  return Array.from(map.values());
}

export function deleteCustomFood(id: string): FoodItem[] {
  const existing = getCustomFoods().filter(item => item.id !== id);
  setCustomFoods(existing);
  return existing;
}

export function searchFoods(
  query: string,
  categoryFilter: 'all' | 'dish' | 'ingredient' | 'custom' = 'all'
): FoodItem[] {
  const custom = getCustomFoods();
  const all = categoryFilter === 'custom' ? custom : [...custom, ...BUILTIN_FOOD_DATABASE];
  const filteredByCategory =
    categoryFilter === 'all' || categoryFilter === 'custom'
      ? all
      : all.filter(item => item.category === categoryFilter);

  const normQuery = normalizeVietnameseText(query);
  if (!normQuery) return filteredByCategory;

  const tokens = normQuery.split(/\s+/).filter(Boolean);
  return filteredByCategory.filter(item => {
    const normName = normalizeVietnameseText(item.name);
    return tokens.every(tok => normName.includes(tok));
  });
}

/**
 * Optional free online fallback via OpenFoodFacts for packaged/branded foods.
 */
export async function searchOpenFoodFacts(query: string): Promise<FoodItem[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      q
    )}&search_simple=1&action=process&json=1&page_size=8`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = await res.json();
    const products = Array.isArray(json.products) ? json.products : [];
    const results: FoodItem[] = [];
    for (const p of products) {
      const name = String(p.product_name_vi || p.product_name || '').trim();
      const n = p.nutriments || {};
      const kcal = Number(n['energy-kcal_100g'] ?? n['energy-kcal'] ?? 0);
      if (!name || !kcal || isNaN(kcal)) continue;
      results.push({
        id: `off-${p.code || Math.random().toString(36).slice(2, 8)}`,
        name: p.brands ? `${name} (${String(p.brands).split(',')[0].trim()})` : name,
        category: 'dish',
        servingLabel: p.serving_size ? String(p.serving_size) : '100g',
        servingGrams: parseFloat(p.serving_quantity) || 100,
        caloriesPer100g: Math.round(kcal),
        proteinPer100g: Math.round((Number(n.proteins_100g) || 0) * 10) / 10,
        carbsPer100g: Math.round((Number(n.carbohydrates_100g) || 0) * 10) / 10,
        fatsPer100g: Math.round((Number(n.fat_100g) || 0) * 10) / 10,
        fiberPer100g: Math.round((Number(n.fiber_100g) || 0) * 10) / 10,
      });
    }
    return results;
  } catch {
    return [];
  }
}
