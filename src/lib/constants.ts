import { FallbackMotif, OrderStatus, PaymentMethod, Product, ProductCategory } from '../types';

export const HERO_IMAGE_URL = '/src/assets/images/ar2_hero_lifestyle_1798515344920.jpg';

export const PRODUCT_IMAGES = {
  beanie: '/src/assets/images/ar2_product_beanie_1798515345785.jpg',
  coffee: '/src/assets/images/ar2_product_coffee_1798515345910.jpg',
  totebag: '/src/assets/images/ar2_product_totebag_1798515347089.jpg',
  giftbox: '/src/assets/images/ar2_product_giftbox_1798515346340.jpg',
};

export const CATEGORIES: ProductCategory[] = [
  'Makanan',
  'Fashion',
  'Minuman',
  'Aksesoris',
  'Kebutuhan Rumah Tangga',
  'Lainnya',
];

export const MOTIF_OPTIONS: { value: FallbackMotif; label: string }[] = [
  { value: 'beanie', label: 'Beanie / Fashion' },
  { value: 'coffee', label: 'Kopi / Minuman' },
  { value: 'totebag', label: 'Totebag / Aksesoris' },
  { value: 'giftbox', label: 'Giftbox / Makanan' },
  { value: 'generic', label: 'Umum' },
];

export const PAYMENT_METHODS: PaymentMethod[] = ['QRIS', 'Transfer Bank', 'COD'];

export const ORDER_STATUSES: OrderStatus[] = [
  'Menunggu',
  'Diterima',
  'Preorder',
  'Diproses',
  'Dikirim',
  'Selesai',
  'Dibatalkan',
];

export const BANK_ACCOUNTS = [
  { id: 'BCA - 1234567890 a.n AR_2 Store', label: 'BCA', number: '1234567890', holder: 'AR_2 Store' },
  { id: 'Mandiri - 1370098765432 a.n AR_2 Store', label: 'Mandiri', number: '1370098765432', holder: 'AR_2 Store' },
  { id: 'BRI - 002101045678509 a.n AR_2 Store', label: 'BRI', number: '002101045678509', holder: 'AR_2 Store' },
  { id: 'BNI - 0887654321 a.n AR_2 Store', label: 'BNI', number: '0887654321', holder: 'AR_2 Store' },
];

export const PROMO_CODES: Record<string, { type: 'percent' | 'fixed'; value: number; minSpend: number; label: string }> = {
  HEMAT10: { type: 'percent', value: 10, minSpend: 50000, label: 'Diskon 10% min. belanja Rp 50.000' },
  AR2BARU: { type: 'fixed', value: 15000, minSpend: 75000, label: 'Potongan Rp 15.000 min. belanja Rp 75.000' },
  ONGKIR0: { type: 'fixed', value: 15000, minSpend: 60000, label: 'Potongan ongkir Rp 15.000 min. Rp 60.000' },
};

export const FREE_SHIPPING_THRESHOLD = 150000;
export const FLAT_SHIPPING_FEE = 15000;

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase();
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function computeShippingFee(subtotalAfterDiscount: number): number {
  if (subtotalAfterDiscount <= 0) return 0;
  return subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
}

export function buildStarterProducts(): Product[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ar2-beanie-ribbed',
      name: 'AR_2 Ribbed Knit Beanie',
      category: 'Fashion',
      price: 59000,
      originalPrice: 79000,
      costPrice: 32000,
      stock: 42,
      description:
        'Beanie rajut rib premium berbahan benang katun lembut yang adem dipakai seharian. Desain minimalis cocok untuk hangout, traveling, dan gaya kasual harian.',
      imageUrl: PRODUCT_IMAGES.beanie,
      fallbackMotif: 'beanie',
      customOptions: ['Charcoal', 'Hitam', 'Olive'],
      isBestseller: true,
      createdAt: now,
    },
    {
      id: 'ar2-cold-brew-house',
      name: 'House Cold Brew Bottle',
      category: 'Minuman',
      price: 35000,
      originalPrice: 42000,
      costPrice: 18000,
      stock: 30,
      description:
        'Kopi cold brew seduh dingin 16 jam dari biji arabika pilihan. Rasa halus, rendah asam, tanpa pengawet. Nikmat langsung dari kulkas atau dengan es batu.',
      imageUrl: PRODUCT_IMAGES.coffee,
      fallbackMotif: 'coffee',
      variants: [
        { label: '250 ml', price: 25000, costPrice: 12000 },
        { label: '500 ml', price: 35000, costPrice: 18000 },
        { label: '1 Liter', price: 65000, costPrice: 34000 },
      ],
      customOptions: ['Original Black', 'Gula Aren', 'Oat Latte'],
      isBestseller: true,
      createdAt: now,
    },
    {
      id: 'ar2-canvas-totebag',
      name: 'Heavy Canvas Structured Tote',
      category: 'Aksesoris',
      price: 89000,
      originalPrice: 115000,
      costPrice: 48000,
      stock: 28,
      description:
        'Totebag kanvas tebal 14oz dengan tali webbing kuat dan jahitan bartack rapi. Muat laptop 14 inci, botol minum, dan keperluan harian tanpa mudah berubah bentuk.',
      imageUrl: PRODUCT_IMAGES.totebag,
      fallbackMotif: 'totebag',
      variants: [
        { label: 'Medium (32×28 cm)', price: 89000, costPrice: 48000 },
        { label: 'Large (40×34 cm)', price: 112000, costPrice: 60000 },
      ],
      customOptions: ['Natural / Charcoal', 'Full Hitam'],
      isBestseller: true,
      createdAt: now,
    },
    {
      id: 'ar2-hamper-cookies',
      name: 'Hampers Cookies & Linen Pouch',
      category: 'Makanan',
      price: 129000,
      originalPrice: 159000,
      costPrice: 72000,
      stock: 18,
      description:
        'Paket kado elegan berisi cookies cokelat panggang dalam stoples kaca kedap udara dan pouch linen serbaguna. Cocok untuk hadiah ulang tahun, rekan kerja, atau sajian di rumah.',
      imageUrl: PRODUCT_IMAGES.giftbox,
      fallbackMotif: 'giftbox',
      customOptions: ['Dark Choco Chip', 'Salted Caramel', 'Matcha Almond'],
      isBestseller: true,
      createdAt: now,
    },
    {
      id: 'ar2-hoodie-essential',
      name: 'Essential Fleece Hoodie 330gsm',
      category: 'Fashion',
      price: 169000,
      originalPrice: 219000,
      costPrice: 98000,
      stock: 24,
      description:
        'Hoodie fleece katun tebal dengan potongan boxy santai dan saku kangguru rapi. Nyaman untuk ruang ber-AC maupun cuaca malam tanpa bikin gerah.',
      imageUrl: HERO_IMAGE_URL,
      fallbackMotif: 'beanie',
      variants: [
        { label: 'M', price: 169000, costPrice: 98000 },
        { label: 'L', price: 169000, costPrice: 98000 },
        { label: 'XL', price: 179000, costPrice: 105000 },
      ],
      customOptions: ['Charcoal', 'Abu Muda'],
      isBestseller: false,
      createdAt: now,
    },
    {
      id: 'ar2-table-organizer',
      name: 'Linen Table Pouch Organizer',
      category: 'Kebutuhan Rumah Tangga',
      price: 45000,
      originalPrice: 55000,
      costPrice: 24000,
      stock: 36,
      description:
        'Wadah serbaguna dari bahan katun-linen untuk merapikan meja kerja, kabel charger, alat tulis, atau perlengkapan kamar mandi agar tampil lebih bersih.',
      imageUrl: '',
      fallbackMotif: 'generic',
      customOptions: ['Krem Natural', 'Abu Gelap'],
      isBestseller: false,
      createdAt: now,
    },
  ];
}
