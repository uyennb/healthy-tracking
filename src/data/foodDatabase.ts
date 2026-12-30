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
    subCategory: 'drink',
    keywords: 'cafe sua da phin viet nam',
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
    subCategory: 'drink',
    keywords: 'cafe den khong duong',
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
    subCategory: 'drink',
    keywords: 'tra sua tran chau gong cha koi tocotoco mixue',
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
    subCategory: 'drink',
    keywords: 'sinh to bo sua dac',
    servingLabel: '1 ly (300g)',
    servingGrams: 300,
    caloriesPer100g: 118,
    proteinPer100g: 1.8,
    carbsPer100g: 11.0,
    fatsPer100g: 7.5,
    fiberPer100g: 2.5,
  },

  // ================= POPULAR DRINKS & CAFE (ĐỒ UỐNG PHỔ BIẾN) =================
  {
    id: 'drink-ca-phe-latte',
    name: 'Cà phê Latte (nóng / đá)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'latte ca phe sua tuoi starbucks highlands phuc long katinat the coffee house',
    servingLabel: '1 ly vừa (300g)',
    servingGrams: 300,
    caloriesPer100g: 45,
    proteinPer100g: 2.4,
    carbsPer100g: 4.2,
    fatsPer100g: 2.0,
    fiberPer100g: 0,
  },
  {
    id: 'drink-ca-phe-cappuccino',
    name: 'Cà phê Cappuccino',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'cappuccino cafe sua bot y',
    servingLabel: '1 ly (240g)',
    servingGrams: 240,
    caloriesPer100g: 42,
    proteinPer100g: 2.3,
    carbsPer100g: 3.8,
    fatsPer100g: 1.8,
    fiberPer100g: 0,
  },
  {
    id: 'drink-americano',
    name: 'Cà phê Americano (không đường)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'americano espresso cafe den starbucks highlands',
    servingLabel: '1 ly (300g)',
    servingGrams: 300,
    caloriesPer100g: 3,
    proteinPer100g: 0.1,
    carbsPer100g: 0.5,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'drink-bac-xiu',
    name: 'Bạc xỉu đá',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'bac xiu cafe sua tuoi sua dac highlands katinat',
    servingLabel: '1 ly (280g)',
    servingGrams: 280,
    caloriesPer100g: 78,
    proteinPer100g: 1.5,
    carbsPer100g: 12.2,
    fatsPer100g: 2.6,
    fiberPer100g: 0,
  },
  {
    id: 'drink-matcha-latte',
    name: 'Matcha Latte (nóng / đá)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'matcha tra xanh latte sua tuoi starbucks katinat phuc long',
    servingLabel: '1 ly (330g)',
    servingGrams: 330,
    caloriesPer100g: 56,
    proteinPer100g: 2.0,
    carbsPer100g: 8.2,
    fatsPer100g: 1.6,
    fiberPer100g: 0.3,
  },
  {
    id: 'drink-socola-da',
    name: 'Socola / Cacao sữa đá',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'socola chocolate cacao sua da',
    servingLabel: '1 ly (300g)',
    servingGrams: 300,
    caloriesPer100g: 76,
    proteinPer100g: 2.2,
    carbsPer100g: 11.5,
    fatsPer100g: 2.4,
    fiberPer100g: 0.6,
  },
  {
    id: 'drink-tra-dao-cam-sa',
    name: 'Trà đào cam sả',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'tra dao cam sa the coffee house phuc long highlands',
    servingLabel: '1 ly (400g)',
    servingGrams: 400,
    caloriesPer100g: 36,
    proteinPer100g: 0.1,
    carbsPer100g: 8.8,
    fatsPer100g: 0,
    fiberPer100g: 0.2,
  },
  {
    id: 'drink-tra-vai',
    name: 'Trà vải hoa hồng / lài',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'tra vai phuc long katinat',
    servingLabel: '1 ly (400g)',
    servingGrams: 400,
    caloriesPer100g: 38,
    proteinPer100g: 0.1,
    carbsPer100g: 9.2,
    fatsPer100g: 0,
    fiberPer100g: 0.1,
  },
  {
    id: 'drink-tra-sen-vang',
    name: 'Trà sen vàng (kem cheese)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'tra sen vang highlands macchiato kem cheese',
    servingLabel: '1 ly M (400g)',
    servingGrams: 400,
    caloriesPer100g: 62,
    proteinPer100g: 0.9,
    carbsPer100g: 9.8,
    fatsPer100g: 2.1,
    fiberPer100g: 0.2,
  },
  {
    id: 'drink-tra-chanh',
    name: 'Trà chanh / Trà tắc mật ong',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'tra chanh tra tac mat ong mixue',
    servingLabel: '1 ly (400g)',
    servingGrams: 400,
    caloriesPer100g: 30,
    proteinPer100g: 0.1,
    carbsPer100g: 7.5,
    fatsPer100g: 0,
    fiberPer100g: 0.1,
  },
  {
    id: 'drink-tra-sua-it-duong',
    name: 'Trà sữa (50% đường, không topping)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'tra sua it duong 50% o long sua phuc long gong cha',
    servingLabel: '1 ly M (400g)',
    servingGrams: 400,
    caloriesPer100g: 52,
    proteinPer100g: 1.0,
    carbsPer100g: 7.8,
    fatsPer100g: 1.8,
    fiberPer100g: 0,
  },
  {
    id: 'drink-nuoc-ep-cam',
    name: 'Nước cam ép nguyên chất (không đường)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'nuoc cam ep tuoi vitamin c',
    servingLabel: '1 ly (250g)',
    servingGrams: 250,
    caloriesPer100g: 45,
    proteinPer100g: 0.7,
    carbsPer100g: 10.4,
    fatsPer100g: 0.2,
    fiberPer100g: 0.2,
  },
  {
    id: 'drink-nuoc-ep-oi',
    name: 'Nước ép ổi / dứa tươi',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'nuoc ep oi dua thom',
    servingLabel: '1 ly (300g)',
    servingGrams: 300,
    caloriesPer100g: 48,
    proteinPer100g: 0.6,
    carbsPer100g: 11.2,
    fatsPer100g: 0.2,
    fiberPer100g: 0.5,
  },
  {
    id: 'drink-nuoc-dua',
    name: 'Nước dừa tươi',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'nuoc dua tuoi dua xiem',
    servingLabel: '1 trái / ly (330g)',
    servingGrams: 330,
    caloriesPer100g: 19,
    proteinPer100g: 0.7,
    carbsPer100g: 3.7,
    fatsPer100g: 0.2,
    fiberPer100g: 1.1,
  },
  {
    id: 'drink-nuoc-mia',
    name: 'Nước mía tươi',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'nuoc mia tac',
    servingLabel: '1 ly (350g)',
    servingGrams: 350,
    caloriesPer100g: 55,
    proteinPer100g: 0.2,
    carbsPer100g: 13.5,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'drink-coca-cola',
    name: 'Nước ngọt có gas (Coca / Pepsi / Sprite)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'coca cola pepsi sprite fanta 7up nuoc ngot lon',
    servingLabel: '1 lon (330g)',
    servingGrams: 330,
    caloriesPer100g: 42,
    proteinPer100g: 0,
    carbsPer100g: 10.6,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'drink-coca-zero',
    name: 'Coca Zero / Pepsi Không Calo',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'coca zero pepsi black khong calo khong duong diet',
    servingLabel: '1 lon (330g)',
    servingGrams: 330,
    caloriesPer100g: 0,
    proteinPer100g: 0,
    carbsPer100g: 0,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'drink-sting-redbull',
    name: 'Nước tăng lực (Sting / Red Bull)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'sting red bull bo huc monster nuoc tang luc',
    servingLabel: '1 lon/chai (330g)',
    servingGrams: 330,
    caloriesPer100g: 48,
    proteinPer100g: 0,
    carbsPer100g: 12.0,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'drink-tra-xanh-dong-chai',
    name: 'Trà đóng chai (Trà Xanh 0 Độ / C2 / TEA+)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'tra xanh khong do c2 o long tea plus dong chai',
    servingLabel: '1 chai (450g)',
    servingGrams: 450,
    caloriesPer100g: 28,
    proteinPer100g: 0,
    carbsPer100g: 7.0,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'drink-bia',
    name: 'Bia lon (Heineken / Tiger / Sài Gòn)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'bia heineken tiger saigon alcohol',
    servingLabel: '1 lon (330g)',
    servingGrams: 330,
    caloriesPer100g: 43,
    proteinPer100g: 0.5,
    carbsPer100g: 3.6,
    fatsPer100g: 0,
    fiberPer100g: 0,
  },
  {
    id: 'drink-sua-dau-nanh',
    name: 'Sữa đậu nành ít đường (Fami / tự nấu)',
    category: 'dish',
    subCategory: 'drink',
    keywords: 'sua dau nanh fami vinasoy',
    servingLabel: '1 hộp/ly (200g)',
    servingGrams: 200,
    caloriesPer100g: 52,
    proteinPer100g: 3.0,
    carbsPer100g: 6.2,
    fatsPer100g: 1.6,
    fiberPer100g: 0.5,
  },

  // ================= POPULAR STREET FOOD & SNACKS (MÓN ĂN VẶT PHỔ BIẾN) =================
  {
    id: 'snack-banh-trang-tron',
    name: 'Bánh tráng trộn đầy đủ',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'banh trang tron an vat kho bo trung cut',
    servingLabel: '1 bịch (200g)',
    servingGrams: 200,
    caloriesPer100g: 175,
    proteinPer100g: 4.8,
    carbsPer100g: 25.0,
    fatsPer100g: 6.2,
    fiberPer100g: 1.1,
  },
  {
    id: 'snack-banh-trang-nuong',
    name: 'Bánh tráng nướng (trứng + xúc xích)',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'banh trang nuong da lat pizza viet nam',
    servingLabel: '1 cái (120g)',
    servingGrams: 120,
    caloriesPer100g: 245,
    proteinPer100g: 8.5,
    carbsPer100g: 28.0,
    fatsPer100g: 10.8,
    fiberPer100g: 0.9,
  },
  {
    id: 'snack-xien-que-chien',
    name: 'Xiên que chiên (cá viên / bò viên / xúc xích)',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'xien ban ca vien chien bo vien xien que an vat',
    servingLabel: '1 phần 4-5 xiên (150g)',
    servingGrams: 150,
    caloriesPer100g: 240,
    proteinPer100g: 9.5,
    carbsPer100g: 18.0,
    fatsPer100g: 14.5,
    fiberPer100g: 0.5,
  },
  {
    id: 'snack-nem-chua-ran',
    name: 'Nem chua rán Hà Nội',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'nem chua ran ha noi an vat',
    servingLabel: '1 đĩa 5 chiếc (125g)',
    servingGrams: 125,
    caloriesPer100g: 265,
    proteinPer100g: 11.2,
    carbsPer100g: 16.5,
    fatsPer100g: 17.0,
    fiberPer100g: 0.5,
  },
  {
    id: 'snack-pho-mai-que',
    name: 'Phô mai que chiên giòn',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'pho mai que chien',
    servingLabel: '1 chiếc (40g)',
    servingGrams: 40,
    caloriesPer100g: 315,
    proteinPer100g: 11.0,
    carbsPer100g: 24.0,
    fatsPer100g: 19.5,
    fiberPer100g: 0.6,
  },
  {
    id: 'snack-khoai-tay-chien',
    name: 'Khoai tây chiên (French Fries)',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'khoai tay chien french fries kfc lotteria mcdonalds',
    servingLabel: '1 phần vừa (120g)',
    servingGrams: 120,
    caloriesPer100g: 312,
    proteinPer100g: 3.4,
    carbsPer100g: 41.4,
    fatsPer100g: 14.7,
    fiberPer100g: 3.8,
  },
  {
    id: 'snack-bap-xao-bo',
    name: 'Bắp xào bơ tép hành',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'bap xao bo ngo xao an vat',
    servingLabel: '1 hộp (180g)',
    servingGrams: 180,
    caloriesPer100g: 165,
    proteinPer100g: 4.2,
    carbsPer100g: 21.5,
    fatsPer100g: 7.0,
    fiberPer100g: 2.2,
  },
  {
    id: 'snack-banh-bao-thit',
    name: 'Bánh bao nhân thịt trứng cút',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'banh bao thit trung cut tho phat',
    servingLabel: '1 cái (150g)',
    servingGrams: 150,
    caloriesPer100g: 225,
    proteinPer100g: 8.2,
    carbsPer100g: 34.0,
    fatsPer100g: 6.2,
    fiberPer100g: 1.2,
  },
  {
    id: 'snack-banh-gio',
    name: 'Bánh giò nhân thịt',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'banh gio cha lua',
    servingLabel: '1 cái (220g)',
    servingGrams: 220,
    caloriesPer100g: 145,
    proteinPer100g: 5.0,
    carbsPer100g: 19.5,
    fatsPer100g: 5.2,
    fiberPer100g: 0.8,
  },
  {
    id: 'snack-banh-flan',
    name: 'Bánh Flan / Caramen',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'banh flan caramen trang mieng',
    servingLabel: '1 hộp (90g)',
    servingGrams: 90,
    caloriesPer100g: 145,
    proteinPer100g: 4.5,
    carbsPer100g: 21.0,
    fatsPer100g: 4.8,
    fiberPer100g: 0,
  },
  {
    id: 'snack-che-thap-cam',
    name: 'Chè thập cẩm / Chè khúc bạch',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'che thap cam che khuc bach che buoi an vat',
    servingLabel: '1 ly (300g)',
    servingGrams: 300,
    caloriesPer100g: 128,
    proteinPer100g: 2.2,
    carbsPer100g: 24.0,
    fatsPer100g: 2.8,
    fiberPer100g: 1.0,
  },
  {
    id: 'snack-tau-hu',
    name: 'Tào phớ / Tàu hũ nước đường',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'tau hu tao pho nuoc duong',
    servingLabel: '1 chén (200g)',
    servingGrams: 200,
    caloriesPer100g: 72,
    proteinPer100g: 2.8,
    carbsPer100g: 12.5,
    fatsPer100g: 1.2,
    fiberPer100g: 0.4,
  },
  {
    id: 'snack-cha-gio',
    name: 'Chả giò / Nem rán giòn',
    category: 'dish',
    subCategory: 'snack',
    keywords: 'cha gio nem ran ram',
    servingLabel: '3 cuốn (120g)',
    servingGrams: 120,
    caloriesPer100g: 245,
    proteinPer100g: 8.5,
    carbsPer100g: 22.0,
    fatsPer100g: 13.8,
    fiberPer100g: 1.2,
  },

  // ================= RESTAURANT & FAST FOOD (NHÀ HÀNG & CHUỖI F&B) =================
  {
    id: 'rest-ga-ran',
    name: 'Gà rán giòn (KFC / Lotteria / Jollibee)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'ga ran kfc lotteria jollibee popeyes texas chicken fast food',
    servingLabel: '1 miếng vừa (130g)',
    servingGrams: 130,
    caloriesPer100g: 265,
    proteinPer100g: 17.5,
    carbsPer100g: 11.0,
    fatsPer100g: 16.8,
    fiberPer100g: 0.4,
  },
  {
    id: 'rest-burger-bo',
    name: 'Burger bò phô mai (Cheeseburger)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'burger hamburger cheeseburger mcdonalds lotteria kfc',
    servingLabel: '1 cái (160g)',
    servingGrams: 160,
    caloriesPer100g: 265,
    proteinPer100g: 13.5,
    carbsPer100g: 26.0,
    fatsPer100g: 12.0,
    fiberPer100g: 1.4,
  },
  {
    id: 'rest-pizza-mieng',
    name: 'Pizza (Hải sản / Pepperoni / Phô mai)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'pizza 4ps pizza hut dominos the pizza company',
    servingLabel: '1 miếng vừa (115g)',
    servingGrams: 115,
    caloriesPer100g: 266,
    proteinPer100g: 11.4,
    carbsPer100g: 32.0,
    fatsPer100g: 10.2,
    fiberPer100g: 2.0,
  },
  {
    id: 'rest-mi-y-bo-bam',
    name: 'Mì Ý sốt bò bằm (Spaghetti Bolognese)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'mi y spaghetti bo bam jollibee pizza 4ps',
    servingLabel: '1 đĩa (350g)',
    servingGrams: 350,
    caloriesPer100g: 148,
    proteinPer100g: 7.2,
    carbsPer100g: 19.5,
    fatsPer100g: 4.5,
    fiberPer100g: 1.4,
  },
  {
    id: 'rest-mi-y-carbonara',
    name: 'Mì Ý sốt kem Carbonara',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'mi y sot kem carbonara nha hang au',
    servingLabel: '1 đĩa (320g)',
    servingGrams: 320,
    caloriesPer100g: 185,
    proteinPer100g: 7.8,
    carbsPer100g: 18.0,
    fatsPer100g: 9.0,
    fiberPer100g: 0.8,
  },
  {
    id: 'rest-beefsteak',
    name: 'Bít tết bò (Beefsteak)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'bit tet beefsteak bo ap chao el gaucho cowboy jacks',
    servingLabel: '1 phần (300g)',
    servingGrams: 300,
    caloriesPer100g: 175,
    proteinPer100g: 16.5,
    carbsPer100g: 7.5,
    fatsPer100g: 8.8,
    fiberPer100g: 0.8,
  },
  {
    id: 'rest-sushi-ca-hoi',
    name: 'Sushi cá hồi (Nigiri / Maki)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'sushi ca hoi nhat ban maki nigiri isushi hokkaido',
    servingLabel: '1 phần 6 miếng (180g)',
    servingGrams: 180,
    caloriesPer100g: 158,
    proteinPer100g: 7.8,
    carbsPer100g: 24.5,
    fatsPer100g: 3.2,
    fiberPer100g: 0.6,
  },
  {
    id: 'rest-sashimi-ca-hoi',
    name: 'Sashimi cá hồi tươi',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'sashimi ca hoi nhat ban',
    servingLabel: '1 phần (120g)',
    servingGrams: 120,
    caloriesPer100g: 142,
    proteinPer100g: 20.0,
    carbsPer100g: 0,
    fatsPer100g: 6.4,
    fiberPer100g: 0,
  },
  {
    id: 'rest-mi-ramen',
    name: 'Mì Ramen Nhật Bản',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'mi ramen nhat tonkotsu miso',
    servingLabel: '1 tô (550g)',
    servingGrams: 550,
    caloriesPer100g: 108,
    proteinPer100g: 5.4,
    carbsPer100g: 12.8,
    fatsPer100g: 3.9,
    fiberPer100g: 0.6,
  },
  {
    id: 'rest-lau-thai',
    name: 'Lẩu Thái / Lẩu hải sản (1 phần ăn)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'lau thai haidilao kichi manwah hotpot story',
    servingLabel: '1 phần ăn (600g)',
    servingGrams: 600,
    caloriesPer100g: 95,
    proteinPer100g: 7.2,
    carbsPer100g: 8.5,
    fatsPer100g: 3.5,
    fiberPer100g: 1.0,
  },
  {
    id: 'rest-thit-nuong-bbq',
    name: 'Thịt nướng BBQ Hàn Quốc (gồm rau/kimchi)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'thit nuong bbq gogi king bbq han quoc',
    servingLabel: '1 phần ăn (300g)',
    servingGrams: 300,
    caloriesPer100g: 225,
    proteinPer100g: 15.5,
    carbsPer100g: 4.5,
    fatsPer100g: 16.2,
    fiberPer100g: 0.7,
  },
  {
    id: 'rest-tokbokki',
    name: 'Bánh gạo cay Tokbokki + chả cá',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'tokbokki banh gao han quoc dookki spicy box',
    servingLabel: '1 phần (280g)',
    servingGrams: 280,
    caloriesPer100g: 162,
    proteinPer100g: 3.8,
    carbsPer100g: 32.5,
    fatsPer100g: 1.8,
    fiberPer100g: 1.1,
  },
  {
    id: 'rest-com-tron-han',
    name: 'Cơm trộn Hàn Quốc (Bibimbap)',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'bibimbap com tron han quoc',
    servingLabel: '1 thố (420g)',
    servingGrams: 420,
    caloriesPer100g: 138,
    proteinPer100g: 6.5,
    carbsPer100g: 19.2,
    fatsPer100g: 3.8,
    fiberPer100g: 1.4,
  },
  {
    id: 'rest-com-chien-duong-chau',
    name: 'Cơm chiên Dương Châu',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'com chien duong chau com rang nha hang',
    servingLabel: '1 đĩa (350g)',
    servingGrams: 350,
    caloriesPer100g: 185,
    proteinPer100g: 6.0,
    carbsPer100g: 26.5,
    fatsPer100g: 6.2,
    fiberPer100g: 0.8,
  },
  {
    id: 'rest-dimsum-ha-cao',
    name: 'Há cảo / Dimsum hấp',
    category: 'dish',
    subCategory: 'restaurant',
    keywords: 'ha cao xiu mai dimsum trung hoa',
    servingLabel: '1 xửng 4 viên (120g)',
    servingGrams: 120,
    caloriesPer100g: 168,
    proteinPer100g: 8.5,
    carbsPer100g: 22.0,
    fatsPer100g: 5.0,
    fiberPer100g: 0.8,
  },

  // ================= SUPERMARKET PACKAGED FOODS (ĐỒ ĐÓNG GÓI SIÊU THỊ) =================
  {
    id: 'pack-chocopie',
    name: 'Bánh Chocopie Orion',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'chocopie orion banh keo sieu thi',
    servingLabel: '1 cái (33g)',
    servingGrams: 33,
    caloriesPer100g: 424,
    proteinPer100g: 4.5,
    carbsPer100g: 66.7,
    fatsPer100g: 15.2,
    fiberPer100g: 1.2,
  },
  {
    id: 'pack-banh-oreo',
    name: 'Bánh quy Oreo Vani',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'oreo banh quy socola sieu thi',
    servingLabel: '1 gói 3 cái (28.5g)',
    servingGrams: 28.5,
    caloriesPer100g: 484,
    proteinPer100g: 4.6,
    carbsPer100g: 71.2,
    fatsPer100g: 20.0,
    fiberPer100g: 2.5,
  },
  {
    id: 'pack-banh-gao',
    name: 'Bánh gạo (One One / Richy / Ichi)',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'banh gao one one richy ichi',
    servingLabel: '1 gói 2 cái (15g)',
    servingGrams: 15,
    caloriesPer100g: 465,
    proteinPer100g: 5.5,
    carbsPer100g: 78.0,
    fatsPer100g: 14.5,
    fiberPer100g: 1.0,
  },
  {
    id: 'pack-snack-khoai-tay',
    name: "Snack khoai tây (Lay's / Oishi / Poca / Swing)",
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'snack lays oishi poca swing bim bim khoai tay',
    servingLabel: '1 gói vừa (52g)',
    servingGrams: 52,
    caloriesPer100g: 536,
    proteinPer100g: 6.0,
    carbsPer100g: 52.0,
    fatsPer100g: 33.5,
    fiberPer100g: 3.5,
  },
  {
    id: 'pack-mi-hao-hao',
    name: 'Mì ăn liền (Hảo Hảo / Omachi / Kokomi)',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'mi goi mi tom hao hao omachi kokomi acecook',
    servingLabel: '1 gói (75g)',
    servingGrams: 75,
    caloriesPer100g: 466,
    proteinPer100g: 9.2,
    carbsPer100g: 64.5,
    fatsPer100g: 18.8,
    fiberPer100g: 2.5,
  },
  {
    id: 'pack-pho-an-lien',
    name: 'Phở / Hủ tiếu gói ăn liền (Vifon / Đệ Nhất)',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'pho goi hu tieu goi vifon de nhat',
    servingLabel: '1 gói (65g)',
    servingGrams: 65,
    caloriesPer100g: 365,
    proteinPer100g: 6.5,
    carbsPer100g: 74.0,
    fatsPer100g: 4.5,
    fiberPer100g: 1.2,
  },
  {
    id: 'pack-sua-chua-vinamilk',
    name: 'Sữa chua ăn có đường (Vinamilk / TH)',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'sua chua co duong vinamilk th true yogurt',
    servingLabel: '1 hộp (100g)',
    servingGrams: 100,
    caloriesPer100g: 98,
    proteinPer100g: 3.3,
    carbsPer100g: 15.0,
    fatsPer100g: 2.8,
    fiberPer100g: 0,
  },
  {
    id: 'pack-sua-chua-khong-duong',
    name: 'Sữa chua ăn không đường / ít đường',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'sua chua khong duong it duong vinamilk th',
    servingLabel: '1 hộp (100g)',
    servingGrams: 100,
    caloriesPer100g: 68,
    proteinPer100g: 3.6,
    carbsPer100g: 7.0,
    fatsPer100g: 2.8,
    fiberPer100g: 0,
  },
  {
    id: 'pack-sua-tuoi-khong-duong',
    name: 'Sữa tươi không đường (Vinamilk / TH)',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'sua tuoi khong duong vinamilk th true milk hop',
    servingLabel: '1 hộp (180g)',
    servingGrams: 180,
    caloriesPer100g: 60,
    proteinPer100g: 3.1,
    carbsPer100g: 4.6,
    fatsPer100g: 3.3,
    fiberPer100g: 0,
  },
  {
    id: 'pack-sua-tuoi-co-duong',
    name: 'Sữa tươi có đường / Sữa Milo hộp',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'sua tuoi co duong milo ovaltine vinamilk hop',
    servingLabel: '1 hộp (180g)',
    servingGrams: 180,
    caloriesPer100g: 75,
    proteinPer100g: 3.0,
    carbsPer100g: 9.2,
    fatsPer100g: 3.0,
    fiberPer100g: 0.3,
  },
  {
    id: 'pack-xuc-xich-an-lien',
    name: 'Xúc xích tiệt trùng ăn liền (CP / Vissan)',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'xuc xich an lien cp vissan ponnie',
    servingLabel: '1 cây (35g)',
    servingGrams: 35,
    caloriesPer100g: 235,
    proteinPer100g: 11.5,
    carbsPer100g: 9.5,
    fatsPer100g: 16.5,
    fiberPer100g: 0.3,
  },
  {
    id: 'pack-thanh-protein',
    name: 'Thanh Protein Bar / Energy Bar',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'protein bar energy bar thanh nang luong',
    servingLabel: '1 thanh (50g)',
    servingGrams: 50,
    caloriesPer100g: 380,
    proteinPer100g: 32.0,
    carbsPer100g: 38.0,
    fatsPer100g: 11.0,
    fiberPer100g: 7.0,
  },
  {
    id: 'pack-socola-den',
    name: 'Socola đen 70% Cacao',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'socola den dark chocolate lindt marou keo',
    servingLabel: '1 phần (25g)',
    servingGrams: 25,
    caloriesPer100g: 598,
    proteinPer100g: 7.8,
    carbsPer100g: 45.9,
    fatsPer100g: 42.6,
    fiberPer100g: 10.9,
  },
  {
    id: 'pack-banh-bong-lan',
    name: 'Bánh bông lan đóng gói (Solite / Custard)',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'banh bong lan solite custard orion kinh do',
    servingLabel: '1 cái (22g)',
    servingGrams: 22,
    caloriesPer100g: 410,
    proteinPer100g: 6.5,
    carbsPer100g: 54.0,
    fatsPer100g: 18.5,
    fiberPer100g: 0.8,
  },
  {
    id: 'pack-rong-bien',
    name: 'Rong biển ăn liền (Bibigo / Tao Kae Noi)',
    category: 'dish',
    subCategory: 'packaged',
    keywords: 'rong bien an lien bibigo tao kae noi',
    servingLabel: '1 gói nhỏ (5g)',
    servingGrams: 5,
    caloriesPer100g: 560,
    proteinPer100g: 20.0,
    carbsPer100g: 30.0,
    fatsPer100g: 40.0,
    fiberPer100g: 12.0,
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
  meal: Pick<
    MealEntry,
    'name' | 'calories' | 'protein' | 'carbs' | 'fats' | 'fiber' | 'ingredients' | 'amountLabel'
  > & Partial<Pick<MealEntry, 'isHomeCooked' | 'method'>>,
  customName?: string,
  customServingGrams?: number,
  customServingLabel?: string
): FoodItem {
  const finalName = (customName || meal.name || 'Món ăn đã lưu').trim();
  const grams = Math.max(1, Math.round(customServingGrams || extractGramsFromMeal(meal) || 100));
  const factor = 100 / grams;
  const round1 = (n: number) => Math.round(Math.max(0, n) * 10) / 10;
  const explicitHomeCooked = meal.isHomeCooked === true;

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
    ...(explicitHomeCooked ? { isHomeCooked: true } : {}),
    ...(meal.method === 'recipe' && explicitHomeCooked ? { isRecipe: true } : {}),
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

const FAVORITE_FOODS_KEY = 'nutrifit_favorite_foods_v1';
const FOOD_USAGE_KEY = 'nutrifit_food_usage_v1';

export function getFavoriteFoodIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_FOODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function isFoodFavorite(id: string): boolean {
  return getFavoriteFoodIds().includes(id);
}

export function toggleFavoriteFood(id: string): string[] {
  const current = getFavoriteFoodIds();
  const next = current.includes(id)
    ? current.filter(x => x !== id)
    : [id, ...current];
  try {
    localStorage.setItem(FAVORITE_FOODS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getFoodFrequencyMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(FOOD_USAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordFoodUsage(foodId?: string): void {
  if (!foodId) return;
  try {
    const map = getFoodFrequencyMap();
    map[foodId] = (Number(map[foodId]) || 0) + 1;
    localStorage.setItem(FOOD_USAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function updateCustomFood(updated: FoodItem): FoodItem[] {
  const existing = getCustomFoods();
  const exists = existing.some(item => item.id === updated.id);
  const normalized: FoodItem = { ...updated, isCustom: true };
  const next = exists
    ? existing.map(item => (item.id === updated.id ? normalized : item))
    : [normalized, ...existing];
  setCustomFoods(next);
  return next;
}

export function getFoodDataSourceLabel(
  food: Pick<FoodItem, 'id' | 'isCustom' | 'source' | 'isRecipe'>,
  language: 'vi' | 'en' = 'vi'
): string {
  const isVI = language === 'vi';
  if (food.source === 'label') return isVI ? 'Nhãn SP' : 'Label';
  if (food.source === 'ai') return 'AI';
  if (food.source === 'online' || food.id.startsWith('off-')) return 'Online';
  if (food.source === 'manual' || food.isCustom) {
    if (food.isRecipe) return isVI ? 'Công thức' : 'Recipe';
    return isVI ? 'Cá nhân' : 'Custom';
  }
  return isVI ? 'Kho chuẩn' : 'Library';
}

export function deleteCustomFood(id: string): FoodItem[] {
  const existing = getCustomFoods().filter(item => item.id !== id);
  setCustomFoods(existing);
  return existing;
}

export type FoodCategoryFilter =
  | 'all'
  | 'favorite'
  | 'frequent'
  | 'custom'
  | 'dish'
  | 'drink'
  | 'snack'
  | 'restaurant'
  | 'packaged'
  | 'ingredient';

export function searchFoods(
  query: string,
  categoryFilter: FoodCategoryFilter = 'all'
): FoodItem[] {
  const custom = getCustomFoods();
  const all = categoryFilter === 'custom' ? custom : [...custom, ...BUILTIN_FOOD_DATABASE];
  const favSet = new Set(getFavoriteFoodIds());
  const usageMap = getFoodFrequencyMap();

  const filteredByCategory = (() => {
    switch (categoryFilter) {
      case 'all':
      case 'custom':
        return all;
      case 'favorite':
        return all.filter(item => favSet.has(item.id));
      case 'frequent':
        return all
          .filter(item => (Number(usageMap[item.id]) || 0) > 0)
          .sort((a, b) => (Number(usageMap[b.id]) || 0) - (Number(usageMap[a.id]) || 0));
      case 'dish':
      case 'ingredient':
        return all.filter(item => item.category === categoryFilter);
      case 'drink':
      case 'snack':
      case 'restaurant':
      case 'packaged':
        return all.filter(item => item.subCategory === categoryFilter);
      default:
        return all;
    }
  })();

  const normQuery = normalizeVietnameseText(query);
  if (!normQuery) return filteredByCategory;

  const tokens = normQuery.split(/\s+/).filter(Boolean);
  const scored: { item: FoodItem; score: number }[] = [];

  for (const item of filteredByCategory) {
    const normName = normalizeVietnameseText(item.name);
    const normKeywords = normalizeVietnameseText(item.keywords || '');
    const searchable = `${normName} ${normKeywords}`;

    if (!tokens.every(tok => searchable.includes(tok))) continue;

    let score = 100;
    if (normName === normQuery) {
      score = 1000;
    } else if (normName.startsWith(normQuery)) {
      score = 800;
    } else if (normName.includes(normQuery)) {
      score = 650;
    } else if (tokens.every(tok => normName.includes(tok))) {
      score = 500;
    } else {
      // Partial name + keyword or keyword-only match
      const nameTokenHits = tokens.filter(tok => normName.includes(tok)).length;
      score = 150 + nameTokenHits * 60;
    }

    if (favSet.has(item.id)) score += 30;
    if (item.isCustom) score += 20;
    score += Math.min(25, (Number(usageMap[item.id]) || 0) * 2);

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map(entry => entry.item);
}

function mapOpenFoodFactsProduct(p: any): FoodItem | null {
  if (!p) return null;
  const name = String(p.product_name_vi || p.product_name || '').trim();
  const n = p.nutriments || {};

  const servingQuantityRaw = parseFloat(p.serving_quantity);
  const servingGrams = !isNaN(servingQuantityRaw) && servingQuantityRaw > 0 ? servingQuantityRaw : 100;

  let kcal100 = Number(n['energy-kcal_100g']);
  if ((!kcal100 || isNaN(kcal100)) && Number(n['energy-kj_100g']) > 0) {
    kcal100 = Number(n['energy-kj_100g']) / 4.184;
  }
  if ((!kcal100 || isNaN(kcal100)) && Number(n['energy-kcal_serving']) > 0) {
    kcal100 = (Number(n['energy-kcal_serving']) * 100) / servingGrams;
  }
  if (!name || !kcal100 || isNaN(kcal100)) return null;

  const scaleFromServing = (servingVal: unknown) => {
    const num = Number(servingVal);
    return !isNaN(num) && num >= 0 ? (num * 100) / servingGrams : 0;
  };

  const p100 = Number(n.proteins_100g ?? scaleFromServing(n.proteins_serving)) || 0;
  const c100 = Number(n.carbohydrates_100g ?? scaleFromServing(n.carbohydrates_serving)) || 0;
  const f100 = Number(n.fat_100g ?? scaleFromServing(n.fat_serving)) || 0;
  const fib100 = Number(n.fiber_100g ?? scaleFromServing(n.fiber_serving)) || 0;
  const round1 = (x: number) => Math.round(Math.max(0, x) * 10) / 10;

  const brand = p.brands ? String(p.brands).split(',')[0].trim() : '';
  const code = String(p.code || Math.random().toString(36).slice(2, 8));

  return {
    id: `off-${code}`,
    name: brand ? `${name} (${brand})` : name,
    category: 'dish',
    subCategory: 'packaged',
    source: 'label',
    servingLabel: p.serving_size ? String(p.serving_size) : `${servingGrams}g`,
    servingGrams,
    caloriesPer100g: Math.round(kcal100),
    proteinPer100g: round1(p100),
    carbsPer100g: round1(c100),
    fatsPer100g: round1(f100),
    fiberPer100g: round1(fib100),
  };
}

/**
 * Free online fallback via OpenFoodFacts for packaged/branded foods (prioritizes Vietnam products).
 */
export async function searchOpenFoodFacts(query: string): Promise<FoodItem[]> {
  const q = query.trim();
  if (!q) return [];

  const fetchBatch = async (countryVietnam: boolean): Promise<FoodItem[]> => {
    const countryParam = countryVietnam ? '&countries_tags_en=vietnam' : '';
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      q
    )}${countryParam}&search_simple=1&action=process&json=1&page_size=10&fields=code,product_name,product_name_vi,brands,serving_size,serving_quantity,nutriments`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return [];
      const json = await res.json();
      const products = Array.isArray(json.products) ? json.products : [];
      return products
        .map(mapOpenFoodFactsProduct)
        .filter((x: FoodItem | null): x is FoodItem => Boolean(x));
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const vnResults = await fetchBatch(true);
    if (vnResults.length >= 6) return vnResults;
    const globalResults = await fetchBatch(false);
    const seen = new Set(vnResults.map(r => r.id));
    const merged = [...vnResults];
    for (const item of globalResults) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged.slice(0, 12);
  } catch {
    return [];
  }
}

/**
 * Look up a packaged supermarket product directly by EAN/UPC barcode via OpenFoodFacts v2 API.
 */
export async function lookupOpenFoodFactsBarcode(barcode: string): Promise<{
  product: FoodItem | null;
  error?: string;
}> {
  const cleanCode = String(barcode || '').replace(/\D/g, '');
  if (cleanCode.length < 8) {
    return {
      product: null,
      error: 'Mã vạch không hợp lệ (cần tối thiểu 8 chữ số).',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      cleanCode
    )}.json?fields=code,product_name,product_name_vi,brands,serving_size,serving_quantity,nutriments`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      return {
        product: null,
        error: `Không tìm thấy mã vạch ${cleanCode} trên Open Food Facts.`,
      };
    }
    const json = await res.json();
    if (json?.status !== 1 || !json?.product) {
      return {
        product: null,
        error: `Sản phẩm mã ${cleanCode} chưa có trên Open Food Facts. Bạn có thể dùng "Chụp ảnh" để AI đọc bảng dinh dưỡng trên bao bì!`,
      };
    }
    const mapped = mapOpenFoodFactsProduct({ ...json.product, code: cleanCode });
    if (!mapped) {
      return {
        product: null,
        error: `Sản phẩm mã ${cleanCode} có trên hệ thống nhưng thiếu thông số Calo/Nutrition Facts.`,
      };
    }
    return { product: mapped };
  } catch {
    return {
      product: null,
      error: 'Không thể kết nối Open Food Facts. Vui lòng kiểm tra mạng.',
    };
  } finally {
    clearTimeout(timer);
  }
}
