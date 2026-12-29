export type ProductCategory =
  | 'Makanan'
  | 'Fashion'
  | 'Minuman'
  | 'Aksesoris'
  | 'Kebutuhan Rumah Tangga'
  | 'Lainnya';

export type FallbackMotif = 'beanie' | 'coffee' | 'totebag' | 'giftbox' | 'generic';

export type PaymentMethod = 'QRIS' | 'Transfer Bank' | 'COD';

export type OrderStatus =
  | 'Menunggu'
  | 'Diterima'
  | 'Preorder'
  | 'Diproses'
  | 'Dikirim'
  | 'Selesai'
  | 'Dibatalkan';

export interface ProductVariant {
  label: string;
  price: number;
  originalPrice?: number;
  costPrice?: number;
  stock?: number;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  originalPrice?: number;
  costPrice?: number;
  stock: number;
  description: string;
  imageUrl: string;
  fallbackMotif?: FallbackMotif;
  customOptions?: string[];
  variants?: ProductVariant[];
  isBestseller?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  variantLabel?: string;
  selectedOption?: string;
  qty: number;
  price: number;
  costPrice?: number;
  subtotal: number;
}

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  paymentMethod: PaymentMethod;
  bankAccount?: string;
  promoCode?: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  items: OrderItem[];
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface StockOpnameItem {
  productId: string;
  name: string;
  category: ProductCategory;
  systemStock: number;
  physicalStock: number;
  diffUnits: number;
  unitCost: number;
  diffValue: number;
  note?: string;
}

export interface StockOpnameRecord {
  id: string;
  opnameDate: string;
  checkerName: string;
  totalSku: number;
  mismatchCount: number;
  totalDiffUnits: number;
  totalDiffValue: number;
  appliedToCatalog: boolean;
  items: StockOpnameItem[];
  createdAt: string;
}

export interface CartItem {
  cartKey: string;
  productId: string;
  name: string;
  category: ProductCategory;
  imageUrl: string;
  fallbackMotif?: FallbackMotif;
  variantLabel?: string;
  selectedOption?: string;
  price: number;
  costPrice?: number;
  maxStock: number;
  qty: number;
}
