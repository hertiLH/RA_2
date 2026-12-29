import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Eye,
  FileDown,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  CATEGORIES,
  MOTIF_OPTIONS,
  ORDER_STATUSES,
  PROMO_CODES,
  formatDateTime,
  formatRupiah,
  generateSafeId,
} from '../lib/constants';
import {
  buildFinancialPreview,
  buildOpnamePreview,
  buildOrderReceiptPreview,
  buildOrdersReportPreview,
  buildProductsExcelPreview,
} from '../lib/exports';
import {
  FallbackMotif,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  ProductVariant,
  StockOpnameItem,
  StockOpnameRecord,
} from '../types';
import { ExportPreviewData, ExportPreviewModal } from './ExportPreviewModal';
import { ProductImage } from './ProductImage';

interface AdminPanelProps {
  products: Product[];
  orders: Order[];
  opnameRecords: StockOpnameRecord[];
  usingPreviewCatalog: boolean;
  onSeedCatalog: () => Promise<void>;
  onSaveProduct: (product: Product, isEdit: boolean) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onSaveOpname: (record: StockOpnameRecord, applyToCatalog: boolean) => Promise<void>;
  onDeleteOpname: (recordId: string) => Promise<void>;
  onBackToStore: () => void;
  adminUsername?: string;
  onLogout?: () => void;
}

type AdminTab = 'ipo' | 'produk' | 'pesanan' | 'opname' | 'laporan';

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > 580000) {
          resolve(canvas.toDataURL('image/jpeg', 0.58));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('File gambar tidak valid.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export function AdminPanel({
  products,
  orders,
  opnameRecords,
  usingPreviewCatalog,
  onSeedCatalog,
  onSaveProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onDeleteOrder,
  onSaveOpname,
  onDeleteOpname,
  onBackToStore,
  adminUsername,
  onLogout,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('ipo');
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'Semua' | OrderStatus>('Semua');
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [previewData, setPreviewData] = useState<ExportPreviewData | null>(null);
  const [actionMsg, setActionMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Incoming order dropdown state
  const [orderMenuOpen, setOrderMenuOpen] = useState(false);
  const [selectedIncomingId, setSelectedIncomingId] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const orderMenuRef = useRef<HTMLDivElement | null>(null);

  const incomingOrders = useMemo(
    () => orders.filter((o) => o.status === 'Menunggu'),
    [orders]
  );

  const activeIncomingOrder = useMemo(() => {
    if (incomingOrders.length === 0) return null;
    return incomingOrders.find((o) => o.id === selectedIncomingId) ?? incomingOrders[0];
  }, [incomingOrders, selectedIncomingId]);

  useEffect(() => {
    if (!orderMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (orderMenuRef.current && !orderMenuRef.current.contains(e.target as Node)) {
        setOrderMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOrderMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [orderMenuOpen]);

  // Product form modal state
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState<ProductCategory>('Fashion');
  const [pPrice, setPPrice] = useState('');
  const [pOriginalPrice, setPOriginalPrice] = useState('');
  const [pCostPrice, setPCostPrice] = useState('');
  const [pStock, setPStock] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pMotif, setPMotif] = useState<FallbackMotif>('generic');
  const [pCustomOptions, setPCustomOptions] = useState('');
  const [pVariants, setPVariants] = useState<ProductVariant[]>([]);
  const [pIsBestseller, setPIsBestseller] = useState(false);
  const [formError, setFormError] = useState('');

  // Stock opname draft state
  const [opnameChecker, setOpnameChecker] = useState('Admin AR_2');
  const [opnameDate, setOpnameDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [physicalCounts, setPhysicalCounts] = useState<Record<string, string>>({});
  const [opnameNotes, setOpnameNotes] = useState<Record<string, string>>({});
  const [applyToCatalog, setApplyToCatalog] = useState(true);

  const flash = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => {
      setActionMsg((prev) => (prev === msg ? '' : prev));
    }, 3500);
  };

  const handleIncomingDecision = async (nextStatus: 'Diterima' | 'Dibatalkan' | 'Preorder') => {
    if (!activeIncomingOrder) {
      setOrderStatusFilter(nextStatus);
      setTab('pesanan');
      setOrderMenuOpen(false);
      return;
    }

    const label =
      nextStatus === 'Diterima'
        ? 'Terima Orderan'
        : nextStatus === 'Dibatalkan'
          ? 'Batal Orderan'
          : 'Preorder';

    try {
      setDecisionBusy(true);
      await onUpdateOrderStatus(activeIncomingOrder.id, nextStatus);
      flash(`${label}: ${activeIncomingOrder.id} diubah ke ${nextStatus}.`);
      const remaining = incomingOrders.filter((o) => o.id !== activeIncomingOrder.id);
      if (remaining.length === 0) {
        setOrderMenuOpen(false);
        setSelectedIncomingId('');
      } else {
        setSelectedIncomingId(remaining[0].id);
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Gagal memperbarui status pesanan.');
    } finally {
      setDecisionBusy(false);
    }
  };

  const kpis = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const activeSalesOrders = orders.filter((o) => o.status !== 'Dibatalkan');
    const revenue = activeSalesOrders.reduce((s, o) => s + o.total, 0);
    const activeOrders = activeSalesOrders.filter((o) => o.status !== 'Selesai').length;
    let totalHpp = 0;
    let totalNetSales = 0;
    for (const o of activeSalesOrders) {
      totalNetSales += o.subtotal - o.discount;
      for (const item of o.items) {
        const unitCost =
          item.costPrice ?? productMap.get(item.productId)?.costPrice ?? Math.round(item.price * 0.55);
        totalHpp += unitCost * item.qty;
      }
    }
    const grossProfit = totalNetSales - totalHpp;
    const totalDiscount = activeSalesOrders.reduce((s, o) => s + o.discount, 0);
    const totalShipping = activeSalesOrders.reduce((s, o) => s + o.shippingFee, 0);
    return { revenue, activeOrders, grossProfit, totalHpp, totalNetSales, totalDiscount, totalShipping };
  }, [products, orders]);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const o of orders) {
      if (o.status === 'Dibatalkan') continue;
      const prev = map.get(o.paymentMethod) ?? { count: 0, total: 0 };
      map.set(o.paymentMethod, { count: prev.count + 1, total: prev.total + o.total });
    }
    return Array.from(map.entries());
  }, [orders]);

  const categorySales = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const map = new Map<string, { qty: number; revenue: number }>();
    for (const o of orders) {
      if (o.status === 'Dibatalkan') continue;
      for (const item of o.items) {
        const cat = productMap.get(item.productId)?.category ?? 'Lainnya';
        const prev = map.get(cat) ?? { qty: 0, revenue: 0 };
        map.set(cat, { qty: prev.qty + item.qty, revenue: prev.revenue + item.subtotal });
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1].revenue - a[1].revenue);
  }, [products, orders]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'Semua' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const openAddProduct = () => {
    setEditingProduct(null);
    setPName('');
    setPCategory('Fashion');
    setPPrice('');
    setPOriginalPrice('');
    setPCostPrice('');
    setPStock('10');
    setPDescription('');
    setPImageUrl('');
    setPMotif('generic');
    setPCustomOptions('');
    setPVariants([]);
    setPIsBestseller(false);
    setFormError('');
    setShowProductForm(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setPName(product.name);
    setPCategory(product.category);
    setPPrice(String(product.price));
    setPOriginalPrice(product.originalPrice ? String(product.originalPrice) : '');
    setPCostPrice(product.costPrice ? String(product.costPrice) : '');
    setPStock(String(product.stock));
    setPDescription(product.description);
    setPImageUrl(product.imageUrl);
    setPMotif(product.fallbackMotif ?? 'generic');
    setPCustomOptions((product.customOptions ?? []).join(', '));
    setPVariants(product.variants ? [...product.variants] : []);
    setPIsBestseller(Boolean(product.isBestseller));
    setFormError('');
    setShowProductForm(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPImageUrl(dataUrl);
      setFormError('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    }
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const name = pName.trim();
    const price = Number(pPrice);
    const stock = Number(pStock);

    if (!name) {
      setFormError('Nama produk wajib diisi.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setFormError('Harga jual tidak valid.');
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setFormError('Stok tidak valid.');
      return;
    }

    const originalPriceNum = pOriginalPrice.trim() ? Number(pOriginalPrice) : undefined;
    const costPriceNum = pCostPrice.trim() ? Number(pCostPrice) : undefined;
    const customOptions = pCustomOptions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    const cleanVariants = pVariants
      .filter((v) => v.label.trim() && Number.isFinite(v.price) && v.price >= 0)
      .slice(0, 20)
      .map((v) => ({
        label: v.label.trim(),
        price: Number(v.price),
        ...(v.costPrice !== undefined && Number.isFinite(v.costPrice) ? { costPrice: Number(v.costPrice) } : {}),
      }));

    const now = new Date().toISOString();
    const payload: Product = {
      id: editingProduct ? editingProduct.id : generateSafeId('PRD'),
      name: name.slice(0, 140),
      category: pCategory,
      price,
      ...(originalPriceNum !== undefined && Number.isFinite(originalPriceNum) && originalPriceNum > 0
        ? { originalPrice: originalPriceNum }
        : {}),
      ...(costPriceNum !== undefined && Number.isFinite(costPriceNum) && costPriceNum >= 0
        ? { costPrice: costPriceNum }
        : {}),
      stock: Math.round(stock),
      description: pDescription.trim().slice(0, 2000),
      imageUrl: pImageUrl.trim().slice(0, 600000),
      fallbackMotif: pMotif,
      ...(customOptions.length > 0 ? { customOptions } : {}),
      ...(cleanVariants.length > 0 ? { variants: cleanVariants } : {}),
      isBestseller: pIsBestseller,
      createdAt: editingProduct ? editingProduct.createdAt : now,
      updatedAt: now,
    };

    try {
      setBusy(true);
      await onSaveProduct(payload, Boolean(editingProduct));
      setShowProductForm(false);
      flash(editingProduct ? 'Produk berhasil diperbarui.' : 'Produk baru berhasil ditambahkan.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setBusy(false);
    }
  };

  const opnamePreviewItems: StockOpnameItem[] = useMemo(() => {
    return products.map((p) => {
      const raw = physicalCounts[p.id];
      const physicalStock = raw !== undefined && raw !== '' ? Math.max(0, Number(raw)) : p.stock;
      const diffUnits = physicalStock - p.stock;
      const unitCost = p.costPrice ?? Math.round(p.price * 0.55);
      return {
        productId: p.id,
        name: p.name,
        category: p.category,
        systemStock: p.stock,
        physicalStock,
        diffUnits,
        unitCost,
        diffValue: diffUnits * unitCost,
        ...(opnameNotes[p.id]?.trim() ? { note: opnameNotes[p.id].trim() } : {}),
      };
    });
  }, [products, physicalCounts, opnameNotes]);

  const handleSaveOpnameRecord = async () => {
    if (products.length === 0) return;
    if (!opnameChecker.trim()) {
      flash('Nama pemeriksa stok opname wajib diisi.');
      return;
    }

    const mismatchCount = opnamePreviewItems.filter((i) => i.diffUnits !== 0).length;
    const totalDiffUnits = opnamePreviewItems.reduce((s, i) => s + i.diffUnits, 0);
    const totalDiffValue = opnamePreviewItems.reduce((s, i) => s + i.diffValue, 0);

    const record: StockOpnameRecord = {
      id: generateSafeId('OPN'),
      opnameDate: opnameDate || new Date().toISOString().slice(0, 10),
      checkerName: opnameChecker.trim().slice(0, 100),
      totalSku: opnamePreviewItems.length,
      mismatchCount,
      totalDiffUnits,
      totalDiffValue,
      appliedToCatalog: applyToCatalog,
      items: opnamePreviewItems.slice(0, 200),
      createdAt: new Date().toISOString(),
    };

    try {
      setBusy(true);
      await onSaveOpname(record, applyToCatalog);
      setPhysicalCounts({});
      setOpnameNotes({});
      flash(
        applyToCatalog
          ? 'Stok opname tersimpan dan stok katalog telah disesuaikan.'
          : 'Riwayat stok opname berhasil disimpan.'
      );
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Gagal menyimpan stok opname.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-8 md:px-8 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#191C21]/10 pb-6">
        <div>
          <p className="text-xs font-medium text-[#191C21]/55">
            Panel Pengelolaan AR_2{adminUsername ? ` · Masuk sebagai ${adminUsername}` : ''}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#191C21]">
            Dashboard Admin
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {usingPreviewCatalog && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                try {
                  setBusy(true);
                  await onSeedCatalog();
                  flash('Katalog awal AR_2 berhasil disimpan ke database.');
                } catch (err) {
                  flash(err instanceof Error ? err.message : 'Gagal menyimpan katalog awal.');
                } finally {
                  setBusy(false);
                }
              }}
              className="h-10 rounded-lg bg-[#E0624F] px-4 text-xs font-semibold text-white transition hover:bg-[#C84D3B] disabled:opacity-50 whitespace-nowrap"
            >
              Simpan Katalog Awal ke Cloud
            </button>
          )}
          <button
            type="button"
            onClick={onBackToStore}
            className="h-10 rounded-lg border border-[#191C21]/20 bg-white px-4 text-xs font-semibold text-[#191C21] transition hover:bg-[#ECEAE4] whitespace-nowrap"
          >
            Kembali ke Toko
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="h-10 rounded-lg border border-[#E0624F]/30 bg-white px-4 text-xs font-semibold text-[#C84D3B] transition hover:bg-[#E0624F]/10 whitespace-nowrap"
            >
              Keluar
            </button>
          )}
        </div>
      </div>

      {actionMsg && (
        <div className="animate-fade-in mt-4 rounded-lg bg-[#191C21] px-4 py-2.5 text-xs font-medium text-white">
          {actionMsg}
        </div>
      )}

      {/* KPI Summary Row */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#191C21]/55">Total Pendapatan</p>
          <p className="mt-2 font-mono text-xl font-semibold text-[#191C21] tabular-nums md:text-2xl">
            {formatRupiah(kpis.revenue)}
          </p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#191C21]/55">Pesanan Aktif</p>
          <p className="mt-2 font-mono text-xl font-semibold text-[#191C21] tabular-nums md:text-2xl">
            {kpis.activeOrders}
          </p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#191C21]/55">Total Produk</p>
          <p className="mt-2 font-mono text-xl font-semibold text-[#191C21] tabular-nums md:text-2xl">
            {products.length}
          </p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#191C21]/55">Estimasi Laba Kotor</p>
          <p className="mt-2 font-mono text-xl font-semibold text-[#E0624F] tabular-nums md:text-2xl">
            {formatRupiah(kpis.grossProfit)}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="relative mt-8 flex items-center justify-between gap-2 rounded-lg bg-[#ECEAE4] p-1">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'ipo', label: 'Alur IPO' },
              { id: 'produk', label: `Produk (${products.length})` },
              { id: 'pesanan', label: `Pesanan (${orders.length})` },
              { id: 'opname', label: 'Stok Opname' },
              { id: 'laporan', label: 'Laporan Keuangan' },
            ] as { id: AdminTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-4 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white text-[#191C21] shadow-xs'
                  : 'text-[#191C21]/65 hover:text-[#191C21]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Dropdown Tindakan Orderan Masuk */}
        <div ref={orderMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOrderMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={orderMenuOpen}
            className={`flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
              incomingOrders.length > 0
                ? 'animate-order-shake bg-[#E0624F] text-white shadow-sm hover:bg-[#C84D3B]'
                : 'bg-white/75 text-[#191C21] hover:bg-white'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            <span>
              Orderan Masuk
              {incomingOrders.length > 0 ? ` (${incomingOrders.length})` : ''}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${orderMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {orderMenuOpen && (
            <div
              role="menu"
              aria-label="Menu konfirmasi orderan masuk"
              className="animate-fade-in absolute right-0 top-full z-40 mt-2 w-72 overflow-hidden rounded-xl border border-[#191C21]/12 bg-white shadow-xl sm:w-80"
            >
              <div className="border-b border-[#191C21]/10 bg-[#F7F6F3] px-4 py-3">
                {activeIncomingOrder ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#C84D3B]">
                        Menunggu Konfirmasi ({incomingOrders.length})
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#191C21]">
                        {activeIncomingOrder.id}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-[#191C21]">
                        {activeIncomingOrder.customerName}
                      </span>
                      <span className="shrink-0 font-mono font-semibold text-[#191C21] tabular-nums">
                        {formatRupiah(activeIncomingOrder.total)}
                      </span>
                    </div>
                    {incomingOrders.length > 1 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
                        {incomingOrders.slice(0, 5).map((ord, i) => (
                          <button
                            key={ord.id}
                            type="button"
                            onClick={() => setSelectedIncomingId(ord.id)}
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition whitespace-nowrap ${
                              activeIncomingOrder.id === ord.id
                                ? 'bg-[#191C21] text-white'
                                : 'bg-white text-[#191C21]/70 hover:bg-[#ECEAE4]'
                            }`}
                          >
                            #{i + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-semibold text-[#191C21]">Tidak ada orderan baru</p>
                    <p className="mt-0.5 text-[11px] text-[#191C21]/55">
                      Pilih opsi di bawah untuk melihat daftar pesanan terkait.
                    </p>
                  </div>
                )}
              </div>

              <div className="p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  disabled={decisionBusy}
                  onClick={() => handleIncomingDecision('Diterima')}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[#191C21] transition hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <div className="min-w-0 flex-1">
                    <p>Terima Orderan</p>
                    <p className="text-[11px] font-normal text-[#191C21]/55">
                      {activeIncomingOrder
                        ? 'Setujui & hentikan getaran notifikasi'
                        : 'Lihat semua orderan diterima'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={decisionBusy}
                  onClick={() => handleIncomingDecision('Dibatalkan')}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[#191C21] transition hover:bg-red-50 hover:text-red-800 disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                  <div className="min-w-0 flex-1">
                    <p>Batal Orderan</p>
                    <p className="text-[11px] font-normal text-[#191C21]/55">
                      {activeIncomingOrder
                        ? 'Batalkan pesanan & hentikan getaran'
                        : 'Lihat semua orderan dibatalkan'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={decisionBusy}
                  onClick={() => handleIncomingDecision('Preorder')}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-[#191C21] transition hover:bg-amber-50 hover:text-amber-800 disabled:opacity-50"
                >
                  <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                  <div className="min-w-0 flex-1">
                    <p>Preorder</p>
                    <p className="text-[11px] font-normal text-[#191C21]/55">
                      {activeIncomingOrder
                        ? 'Masukkan ke daftar Preorder'
                        : 'Lihat semua orderan Preorder'}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TAB: ALUR IPO (INPUT -> PROSES -> OUTPUT) */}
      {tab === 'ipo' && (
        <div className="mt-6 space-y-6">
          <div className="rounded-xl bg-white p-6 shadow-xs">
            <h2 className="font-display text-xl font-bold text-[#191C21]">
              Alur Sistem E-Commerce (Input · Proses · Output)
            </h2>
            <p className="mt-1 text-sm text-[#191C21]/60">
              Setiap data yang masuk ke toko AR_2 diproses otomatis dan menghasilkan laporan siap cetak serta unduh.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* 01. INPUT */}
              <div className="space-y-4 rounded-xl bg-[#F7F6F3] p-5">
                <div className="flex items-center justify-between border-b border-[#191C21]/10 pb-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#E0624F]">01</p>
                    <h3 className="font-display text-lg font-bold text-[#191C21]">Input</h3>
                  </div>
                  <ArrowRight className="hidden h-4 w-4 text-[#191C21]/30 lg:block" />
                </div>
                <ul className="space-y-3 text-sm">
                  <li className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#191C21]">Data Master Produk</p>
                      <p className="text-xs text-[#191C21]/55 tabular-nums">{products.length} produk terdaftar</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('produk');
                        openAddProduct();
                      }}
                      className="h-8 rounded-md bg-[#191C21] px-3 text-xs font-semibold text-white hover:bg-[#2A2F38] whitespace-nowrap"
                    >
                      + Tambah
                    </button>
                  </li>
                  <li className="flex items-center justify-between gap-2 border-t border-[#191C21]/8 pt-3">
                    <div>
                      <p className="font-semibold text-[#191C21]">Input Pesanan Pelanggan</p>
                      <p className="text-xs text-[#191C21]/55 tabular-nums">{orders.length} transaksi masuk</p>
                    </div>
                    <button
                      type="button"
                      onClick={onBackToStore}
                      className="h-8 rounded-md border border-[#191C21]/20 bg-white px-3 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4] whitespace-nowrap"
                    >
                      Buka Toko
                    </button>
                  </li>
                  <li className="flex items-center justify-between gap-2 border-t border-[#191C21]/8 pt-3">
                    <div>
                      <p className="font-semibold text-[#191C21]">Input Stok Opname Fisik</p>
                      <p className="text-xs text-[#191C21]/55 tabular-nums">{opnameRecords.length} riwayat audit</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('opname')}
                      className="h-8 rounded-md border border-[#191C21]/20 bg-white px-3 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4] whitespace-nowrap"
                    >
                      Isi Audit
                    </button>
                  </li>
                  <li className="border-t border-[#191C21]/8 pt-3">
                    <p className="font-semibold text-[#191C21]">Kode Promo Aktif</p>
                    <p className="mt-1 font-mono text-xs text-[#191C21]/65">
                      {Object.keys(PROMO_CODES).join(' · ')}
                    </p>
                  </li>
                </ul>
              </div>

              {/* 02. PROSES */}
              <div className="space-y-4 rounded-xl bg-[#F7F6F3] p-5">
                <div className="flex items-center justify-between border-b border-[#191C21]/10 pb-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#E0624F]">02</p>
                    <h3 className="font-display text-lg font-bold text-[#191C21]">Proses</h3>
                  </div>
                  <ArrowRight className="hidden h-4 w-4 text-[#191C21]/30 lg:block" />
                </div>
                <ul className="space-y-3 text-sm">
                  <li className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#191C21]">Verifikasi &amp; Packing</p>
                      <p className="text-xs text-[#191C21]/55 tabular-nums">
                        {orders.filter((o) => o.status === 'Diproses').length} pesanan diproses
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderStatusFilter('Diproses');
                        setTab('pesanan');
                      }}
                      className="h-8 rounded-md border border-[#191C21]/20 bg-white px-3 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4] whitespace-nowrap"
                    >
                      Lihat
                    </button>
                  </li>
                  <li className="flex items-center justify-between gap-2 border-t border-[#191C21]/8 pt-3">
                    <div>
                      <p className="font-semibold text-[#191C21]">Dalam Pengiriman Kurir</p>
                      <p className="text-xs text-[#191C21]/55 tabular-nums">
                        {orders.filter((o) => o.status === 'Dikirim').length} pesanan dikirim
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderStatusFilter('Dikirim');
                        setTab('pesanan');
                      }}
                      className="h-8 rounded-md border border-[#191C21]/20 bg-white px-3 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4] whitespace-nowrap"
                    >
                      Lihat
                    </button>
                  </li>
                  <li className="flex items-center justify-between gap-2 border-t border-[#191C21]/8 pt-3">
                    <div>
                      <p className="font-semibold text-[#191C21]">Pesanan Selesai</p>
                      <p className="text-xs text-[#191C21]/55 tabular-nums">
                        {orders.filter((o) => o.status === 'Selesai').length} transaksi tuntas
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderStatusFilter('Selesai');
                        setTab('pesanan');
                      }}
                      className="h-8 rounded-md border border-[#191C21]/20 bg-white px-3 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4] whitespace-nowrap"
                    >
                      Lihat
                    </button>
                  </li>
                  <li className="border-t border-[#191C21]/8 pt-3">
                    <p className="font-semibold text-[#191C21]">Kalkulasi Otomatis</p>
                    <p className="mt-1 text-xs text-[#191C21]/65">
                      Cek stok, potongan promo, ongkir kurir, pengurangan stok &amp; hitung HPP laba kotor.
                    </p>
                  </li>
                </ul>
              </div>

              {/* 03. OUTPUT */}
              <div className="space-y-4 rounded-xl bg-[#F7F6F3] p-5">
                <div className="border-b border-[#191C21]/10 pb-3">
                  <p className="font-mono text-xs font-semibold text-[#E0624F]">03</p>
                  <h3 className="font-display text-lg font-bold text-[#191C21]">Output</h3>
                </div>
                <ul className="space-y-3 text-sm">
                  <li className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#191C21]">Laporan Pesanan</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={orders.length === 0}
                        onClick={() => setPreviewData(buildOrdersReportPreview(orders, 'excel'))}
                        className="h-8 rounded-md border border-[#191C21]/20 bg-white px-2.5 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4] disabled:opacity-40"
                      >
                        Excel
                      </button>
                      <button
                        type="button"
                        disabled={orders.length === 0}
                        onClick={() => setPreviewData(buildOrdersReportPreview(orders, 'pdf'))}
                        className="h-8 rounded-md bg-[#191C21] px-2.5 text-xs font-semibold text-white hover:bg-[#2A2F38] disabled:opacity-40"
                      >
                        PDF
                      </button>
                    </div>
                  </li>
                  <li className="flex items-center justify-between gap-2 border-t border-[#191C21]/8 pt-3">
                    <span className="font-semibold text-[#191C21]">Laporan Keuangan</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewData(buildFinancialPreview(products, orders, 'excel'))}
                        className="h-8 rounded-md border border-[#191C21]/20 bg-white px-2.5 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4]"
                      >
                        Excel
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewData(buildFinancialPreview(products, orders, 'pdf'))}
                        className="h-8 rounded-md bg-[#191C21] px-2.5 text-xs font-semibold text-white hover:bg-[#2A2F38]"
                      >
                        PDF
                      </button>
                    </div>
                  </li>
                  <li className="flex items-center justify-between gap-2 border-t border-[#191C21]/8 pt-3">
                    <span className="font-semibold text-[#191C21]">Master Data Produk</span>
                    <button
                      type="button"
                      disabled={products.length === 0}
                      onClick={() => setPreviewData(buildProductsExcelPreview(products))}
                      className="h-8 rounded-md border border-[#191C21]/20 bg-white px-2.5 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4] disabled:opacity-40"
                    >
                      Excel
                    </button>
                  </li>
                  <li className="flex items-center justify-between gap-2 border-t border-[#191C21]/8 pt-3">
                    <span className="font-semibold text-[#191C21]">Struk Pesanan Terbaru</span>
                    <button
                      type="button"
                      disabled={orders.length === 0}
                      onClick={() => setPreviewData(buildOrderReceiptPreview(orders[0]))}
                      className="h-8 rounded-md bg-[#E0624F] px-2.5 text-xs font-semibold text-white hover:bg-[#C84D3B] disabled:opacity-40"
                    >
                      Struk PDF
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PRODUK */}
      {tab === 'produk' && (
        <div className="mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#191C21]/40" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Cari nama atau kategori produk..."
                className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-white pl-9 pr-3 text-sm focus:border-[#191C21] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={products.length === 0}
                onClick={() => setPreviewData(buildProductsExcelPreview(products))}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-[#191C21]/20 bg-white px-3.5 text-xs font-semibold text-[#191C21] transition hover:bg-[#ECEAE4] disabled:opacity-40 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={openAddProduct}
                className="flex h-10 items-center gap-2 rounded-lg bg-[#191C21] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2F38] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Tambah Produk
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl bg-white shadow-xs">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-[#191C21]/10 bg-[#F7F6F3] text-xs font-semibold text-[#191C21]/65">
                <tr>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Harga Jual</th>
                  <th className="px-4 py-3 text-right">Modal (HPP)</th>
                  <th className="px-4 py-3 text-center">Stok</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#191C21]/8">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F6F3]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProductImage
                          src={p.imageUrl}
                          alt={p.name}
                          motif={p.fallbackMotif}
                          className="h-11 w-11 shrink-0 rounded-md bg-[#ECEAE4]"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#191C21]">{p.name}</p>
                          <p className="truncate text-xs text-[#191C21]/50">
                            {p.isBestseller ? 'Terlaris · ' : ''}
                            {p.variants?.length ? `${p.variants.length} ukuran` : 'Standar'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#191C21]/75">{p.category}</td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-medium tabular-nums">
                      {formatRupiah(p.price)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#191C21]/60 tabular-nums">
                      {p.costPrice !== undefined ? formatRupiah(p.costPrice) : '-'}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-sm font-semibold tabular-nums">
                      <span className={p.stock <= 5 ? 'text-[#C84D3B]' : 'text-[#191C21]'}>{p.stock}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          aria-label={`Edit ${p.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#191C21]/65 hover:bg-[#ECEAE4] hover:text-[#191C21]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onDeleteProduct(p.id);
                              flash(`Produk "${p.name}" dihapus.`);
                            } catch (err) {
                              flash(err instanceof Error ? err.message : 'Gagal menghapus produk.');
                            }
                          }}
                          aria-label={`Hapus ${p.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#191C21]/55 hover:bg-[#E0624F]/10 hover:text-[#C84D3B]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#191C21]/55">
                      Belum ada produk yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: PESANAN */}
      {tab === 'pesanan' && (
        <div className="mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#191C21]/40" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Cari Order ID / nama / HP"
                  className="h-10 w-60 rounded-lg border border-[#191C21]/15 bg-white pl-9 pr-3 text-sm focus:border-[#191C21] focus:outline-none"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as 'Semua' | OrderStatus)}
                className="h-10 rounded-lg border border-[#191C21]/15 bg-white px-3 text-xs font-semibold text-[#191C21] focus:border-[#191C21] focus:outline-none"
              >
                <option value="Semua">Semua Status</option>
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={orders.length === 0}
                onClick={() => setPreviewData(buildOrdersReportPreview(filteredOrders, 'excel'))}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-[#191C21]/20 bg-white px-3.5 text-xs font-semibold text-[#191C21] transition hover:bg-[#ECEAE4] disabled:opacity-40 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Export Excel
              </button>
              <button
                type="button"
                disabled={orders.length === 0}
                onClick={() => setPreviewData(buildOrdersReportPreview(filteredOrders, 'pdf'))}
                className="flex h-10 items-center gap-1.5 rounded-lg bg-[#191C21] px-3.5 text-xs font-semibold text-white transition hover:bg-[#2A2F38] disabled:opacity-40 whitespace-nowrap"
              >
                <FileDown className="h-4 w-4" />
                Export PDF
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl bg-white shadow-xs">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-[#191C21]/10 bg-[#F7F6F3] text-xs font-semibold text-[#191C21]/65">
                <tr>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#191C21]/8">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="align-top hover:bg-[#F7F6F3]/60">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-[#191C21]">{o.id}</p>
                      <p className="mt-0.5 text-[11px] text-[#191C21]/50">{formatDateTime(o.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#191C21]">{o.customerName}</p>
                      <p className="text-xs text-[#191C21]/55">{o.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#191C21]/75">
                      {o.items.map((item, i) => (
                        <div key={i}>
                          {item.name}
                          {item.variantLabel ? ` (${item.variantLabel})` : ''} ×{item.qty}
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#191C21]/75">{o.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums">
                      {formatRupiah(o.total)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={o.status}
                        onChange={async (e) => {
                          const next = e.target.value as OrderStatus;
                          try {
                            await onUpdateOrderStatus(o.id, next);
                            flash(`Status ${o.id} diubah ke ${next}.`);
                          } catch (err) {
                            flash(err instanceof Error ? err.message : 'Gagal mengubah status.');
                          }
                        }}
                        className="h-8 rounded-md border border-[#191C21]/15 bg-[#F7F6F3] px-2 text-xs font-semibold text-[#191C21] focus:border-[#191C21] focus:outline-none"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailOrder(o)}
                          aria-label={`Detail ${o.id}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#191C21]/65 hover:bg-[#ECEAE4] hover:text-[#191C21]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewData(buildOrderReceiptPreview(o))}
                          aria-label={`Unduh struk ${o.id}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#191C21]/65 hover:bg-[#ECEAE4] hover:text-[#191C21]"
                        >
                          <FileDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onDeleteOrder(o.id);
                              flash(`Pesanan ${o.id} dihapus.`);
                            } catch (err) {
                              flash(err instanceof Error ? err.message : 'Gagal menghapus pesanan.');
                            }
                          }}
                          aria-label={`Hapus ${o.id}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#191C21]/55 hover:bg-[#E0624F]/10 hover:text-[#C84D3B]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#191C21]/55">
                      Belum ada pesanan masuk.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: STOK OPNAME */}
      {tab === 'opname' && (
        <div className="mt-6 space-y-8">
          <div className="rounded-xl bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#191C21]/10 pb-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#191C21]">Formulir Stok Opname Baru</h2>
                <p className="mt-0.5 text-xs text-[#191C21]/60">
                  Masukkan jumlah stok fisik hasil hitung gudang untuk dibandingkan dengan stok sistem.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="opn-date" className="mb-1 block text-xs font-medium text-[#191C21]/70">
                    Tanggal Opname
                  </label>
                  <input
                    id="opn-date"
                    type="date"
                    value={opnameDate}
                    onChange={(e) => setOpnameDate(e.target.value)}
                    className="h-10 rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 text-xs focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="opn-checker" className="mb-1 block text-xs font-medium text-[#191C21]/70">
                    Nama Pemeriksa
                  </label>
                  <input
                    id="opn-checker"
                    type="text"
                    value={opnameChecker}
                    onChange={(e) => setOpnameChecker(e.target.value)}
                    placeholder="Nama petugas"
                    className="h-10 w-44 rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 text-xs focus:border-[#191C21] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-[#191C21]/10 text-xs font-semibold text-[#191C21]/60">
                  <tr>
                    <th className="py-2.5 pr-3">Produk</th>
                    <th className="px-3 py-2.5 text-center">Sistem</th>
                    <th className="px-3 py-2.5 text-center">Fisik</th>
                    <th className="px-3 py-2.5 text-center">Selisih</th>
                    <th className="px-3 py-2.5 text-right">Nilai Selisih</th>
                    <th className="py-2.5 pl-3">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#191C21]/8">
                  {opnamePreviewItems.map((item) => (
                    <tr key={item.productId}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#191C21]">{item.name}</p>
                        <p className="text-xs text-[#191C21]/50">{item.category}</p>
                      </td>
                      <td className="px-3 py-3 text-center font-mono tabular-nums">{item.systemStock}</td>
                      <td className="px-3 py-3 text-center">
                        <input
                          type="number"
                          min={0}
                          value={physicalCounts[item.productId] ?? String(item.systemStock)}
                          onChange={(e) =>
                            setPhysicalCounts((prev) => ({ ...prev, [item.productId]: e.target.value }))
                          }
                          className="h-9 w-20 rounded-md border border-[#191C21]/20 bg-[#F7F6F3] px-2 text-center font-mono text-sm tabular-nums focus:border-[#191C21] focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-semibold tabular-nums">
                        <span
                          className={
                            item.diffUnits === 0
                              ? 'text-[#191C21]/45'
                              : item.diffUnits < 0
                                ? 'text-[#C84D3B]'
                                : 'text-emerald-700'
                          }
                        >
                          {item.diffUnits > 0 ? `+${item.diffUnits}` : item.diffUnits}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">
                        {formatRupiah(item.diffValue)}
                      </td>
                      <td className="py-3 pl-3">
                        <input
                          type="text"
                          value={opnameNotes[item.productId] ?? ''}
                          onChange={(e) =>
                            setOpnameNotes((prev) => ({ ...prev, [item.productId]: e.target.value }))
                          }
                          placeholder="Opsional"
                          className="h-9 w-full min-w-[120px] rounded-md border border-[#191C21]/15 bg-[#F7F6F3] px-2.5 text-xs focus:border-[#191C21] focus:outline-none"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#191C21]/10 pt-5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#191C21]">
                <input
                  type="checkbox"
                  checked={applyToCatalog}
                  onChange={(e) => setApplyToCatalog(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#191C21]"
                />
                Otomatis perbarui stok katalog sesuai hasil fisik
              </label>
              <button
                type="button"
                disabled={busy || products.length === 0}
                onClick={handleSaveOpnameRecord}
                className="flex h-10 items-center gap-2 rounded-lg bg-[#191C21] px-5 text-xs font-semibold text-white transition hover:bg-[#2A2F38] disabled:opacity-50"
              >
                <ClipboardCheck className="h-4 w-4" />
                Simpan Stok Opname
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-[#191C21]">Riwayat Stok Opname</h3>
            {opnameRecords.length === 0 ? (
              <p className="rounded-xl bg-white p-8 text-center text-sm text-[#191C21]/55 shadow-xs">
                Belum ada riwayat stok opname tersimpan.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {opnameRecords.map((rec) => (
                  <div key={rec.id} className="rounded-xl bg-white p-5 shadow-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#191C21]">{rec.id}</p>
                        <p className="mt-0.5 text-xs text-[#191C21]/55">
                          {rec.opnameDate} · {rec.checkerName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await onDeleteOpname(rec.id);
                            flash(`Riwayat ${rec.id} dihapus.`);
                          } catch (err) {
                            flash(err instanceof Error ? err.message : 'Gagal menghapus riwayat.');
                          }
                        }}
                        aria-label={`Hapus riwayat ${rec.id}`}
                        className="p-1 text-[#191C21]/45 hover:text-[#C84D3B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#191C21]/8 pt-3 text-xs">
                      <div>
                        <p className="text-[#191C21]/50">SKU</p>
                        <p className="font-mono font-semibold tabular-nums">{rec.totalSku}</p>
                      </div>
                      <div>
                        <p className="text-[#191C21]/50">Selisih Item</p>
                        <p className="font-mono font-semibold tabular-nums">{rec.mismatchCount}</p>
                      </div>
                      <div>
                        <p className="text-[#191C21]/50">Nilai Selisih</p>
                        <p className="font-mono font-semibold tabular-nums">{formatRupiah(rec.totalDiffValue)}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-2 border-t border-[#191C21]/8 pt-3">
                      <button
                        type="button"
                        onClick={() => setPreviewData(buildOpnamePreview(rec, 'excel'))}
                        className="flex items-center gap-1.5 rounded-md border border-[#191C21]/20 px-3 py-1.5 text-xs font-semibold text-[#191C21] hover:bg-[#F7F6F3]"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        Excel
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewData(buildOpnamePreview(rec, 'pdf'))}
                        className="flex items-center gap-1.5 rounded-md bg-[#191C21] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2F38]"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: LAPORAN KEUANGAN */}
      {tab === 'laporan' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#191C21]">Ringkasan Laba & Penjualan</h2>
              <p className="text-xs text-[#191C21]/60">
                Estimasi HPP dihitung dari harga modal produk (default 55% jika belum diisi).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewData(buildFinancialPreview(products, orders, 'excel'))}
                className="flex h-10 items-center gap-2 rounded-lg border border-[#191C21]/20 bg-white px-4 text-xs font-semibold text-[#191C21] transition hover:bg-[#ECEAE4] whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Unduh Excel
              </button>
              <button
                type="button"
                onClick={() => setPreviewData(buildFinancialPreview(products, orders, 'pdf'))}
                className="flex h-10 items-center gap-2 rounded-lg bg-[#191C21] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2F38] whitespace-nowrap"
              >
                <FileDown className="h-4 w-4" />
                Unduh PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-xl bg-white p-6 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#191C21]">Rincian Pendapatan</h3>
              <dl className="mt-4 divide-y divide-[#191C21]/8 text-sm">
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#191C21]/70">Penjualan Bersih (Subtotal - Diskon)</dt>
                  <dd className="font-mono font-semibold tabular-nums">{formatRupiah(kpis.totalNetSales)}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#191C21]/70">Total Diskon Promo</dt>
                  <dd className="font-mono text-[#C84D3B] tabular-nums">- {formatRupiah(kpis.totalDiscount)}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#191C21]/70">Total Ongkos Kirim</dt>
                  <dd className="font-mono tabular-nums">{formatRupiah(kpis.totalShipping)}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#191C21]/70">Estimasi HPP / Modal</dt>
                  <dd className="font-mono text-[#191C21]/75 tabular-nums">{formatRupiah(kpis.totalHpp)}</dd>
                </div>
                <div className="flex justify-between pt-3 text-base font-bold">
                  <dt className="text-[#191C21]">Estimasi Laba Kotor</dt>
                  <dd className="font-mono text-[#E0624F] tabular-nums">{formatRupiah(kpis.grossProfit)}</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-6">
              <div className="rounded-xl bg-white p-6 shadow-xs">
                <h3 className="font-display text-base font-bold text-[#191C21]">Per Metode Pembayaran</h3>
                {paymentBreakdown.length === 0 ? (
                  <p className="mt-3 text-xs text-[#191C21]/55">Belum ada transaksi.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#191C21]/8 text-sm">
                    {paymentBreakdown.map(([method, stats]) => (
                      <li key={method} className="flex justify-between py-2.5">
                        <span className="text-[#191C21]/80">
                          {method} · <span className="text-xs text-[#191C21]/50">{stats.count} pesanan</span>
                        </span>
                        <span className="font-mono font-semibold tabular-nums">{formatRupiah(stats.total)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl bg-white p-6 shadow-xs">
                <h3 className="font-display text-base font-bold text-[#191C21]">Penjualan per Kategori</h3>
                {categorySales.length === 0 ? (
                  <p className="mt-3 text-xs text-[#191C21]/55">Belum ada data penjualan.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#191C21]/8 text-sm">
                    {categorySales.map(([cat, stats]) => (
                      <li key={cat} className="flex justify-between py-2.5">
                        <span className="text-[#191C21]/80">
                          {cat} · <span className="text-xs text-[#191C21]/50">{stats.qty} unit</span>
                        </span>
                        <span className="font-mono font-semibold tabular-nums">{formatRupiah(stats.revenue)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail Pesanan */}
      {detailOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#191C21]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setDetailOrder(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-in flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#191C21]/10 px-6 py-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#191C21]">Detail Pesanan</h3>
                <p className="font-mono text-xs text-[#191C21]/55">{detailOrder.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#191C21]/65 hover:bg-[#F7F6F3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
              <div className="grid grid-cols-1 gap-3 rounded-lg bg-[#F7F6F3] p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-[#191C21]/55">Pelanggan</p>
                  <p className="font-semibold text-[#191C21]">{detailOrder.customerName}</p>
                  <p className="text-xs text-[#191C21]/65">{detailOrder.phone}</p>
                </div>
                <div>
                  <p className="text-xs text-[#191C21]/55">Pembayaran &amp; Status</p>
                  <p className="font-semibold text-[#191C21]">{detailOrder.paymentMethod}</p>
                  <p className="text-xs font-semibold text-[#E0624F]">{detailOrder.status}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-[#191C21]/55">Alamat, Kurir &amp; Catatan</p>
                  <p className="text-xs leading-relaxed text-[#191C21]/85">{detailOrder.address}</p>
                </div>
                {detailOrder.bankAccount && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-[#191C21]/55">Rekening Tujuan</p>
                    <p className="font-mono text-xs text-[#191C21]">{detailOrder.bankAccount}</p>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#191C21]">Daftar Barang</p>
                <ul className="divide-y divide-[#191C21]/8 rounded-lg border border-[#191C21]/10">
                  {detailOrder.items.map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-[#191C21]">{item.name}</p>
                        <p className="text-[#191C21]/55">
                          {[item.variantLabel, item.selectedOption].filter(Boolean).join(' · ') || 'Standar'} · ×{item.qty}
                        </p>
                      </div>
                      <span className="font-mono font-semibold tabular-nums">{formatRupiah(item.subtotal)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <dl className="space-y-1.5 border-t border-[#191C21]/10 pt-3 text-sm">
                <div className="flex justify-between text-[#191C21]/70">
                  <dt>Subtotal</dt>
                  <dd className="font-mono tabular-nums">{formatRupiah(detailOrder.subtotal)}</dd>
                </div>
                {detailOrder.discount > 0 && (
                  <div className="flex justify-between text-[#C84D3B]">
                    <dt>Diskon {detailOrder.promoCode ? `(${detailOrder.promoCode})` : ''}</dt>
                    <dd className="font-mono tabular-nums">- {formatRupiah(detailOrder.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-[#191C21]/70">
                  <dt>Ongkos Kirim</dt>
                  <dd className="font-mono tabular-nums">
                    {detailOrder.shippingFee === 0 ? 'GRATIS' : formatRupiah(detailOrder.shippingFee)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[#191C21]/10 pt-2 text-base font-bold text-[#191C21]">
                  <dt>Total Bayar</dt>
                  <dd className="font-mono tabular-nums">{formatRupiah(detailOrder.total)}</dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#191C21]/10 bg-[#F7F6F3] px-6 py-4">
              <button
                type="button"
                onClick={() => setPreviewData(buildOrderReceiptPreview(detailOrder))}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-[#191C21]/20 bg-white px-4 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4]"
              >
                <FileDown className="h-4 w-4" />
                Struk PDF
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {detailOrder.status === 'Menunggu' && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await onUpdateOrderStatus(detailOrder.id, 'Diterima');
                          setDetailOrder({ ...detailOrder, status: 'Diterima' });
                          flash(`Orderan ${detailOrder.id} diterima.`);
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Gagal memperbarui status.');
                        }
                      }}
                      className="h-10 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Terima Orderan
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await onUpdateOrderStatus(detailOrder.id, 'Preorder');
                          setDetailOrder({ ...detailOrder, status: 'Preorder' });
                          flash(`Orderan ${detailOrder.id} masuk Preorder.`);
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Gagal memperbarui status.');
                        }
                      }}
                      className="h-10 rounded-lg bg-amber-500 px-3.5 text-xs font-semibold text-white hover:bg-amber-600"
                    >
                      Preorder
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await onUpdateOrderStatus(detailOrder.id, 'Dibatalkan');
                          setDetailOrder({ ...detailOrder, status: 'Dibatalkan' });
                          flash(`Orderan ${detailOrder.id} dibatalkan.`);
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Gagal memperbarui status.');
                        }
                      }}
                      className="h-10 rounded-lg bg-red-600 px-3.5 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      Batal Orderan
                    </button>
                  </>
                )}
                {detailOrder.status !== 'Menunggu' &&
                  detailOrder.status !== 'Selesai' &&
                  detailOrder.status !== 'Dibatalkan' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const next: OrderStatus =
                          detailOrder.status === 'Diterima' || detailOrder.status === 'Preorder'
                            ? 'Diproses'
                            : detailOrder.status === 'Diproses'
                              ? 'Dikirim'
                              : 'Selesai';
                        try {
                          await onUpdateOrderStatus(detailOrder.id, next);
                          setDetailOrder({ ...detailOrder, status: next });
                          flash(`Status ${detailOrder.id} diubah ke ${next}.`);
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Gagal memperbarui status.');
                        }
                      }}
                      className="h-10 rounded-lg bg-[#E0624F] px-4 text-xs font-semibold text-white hover:bg-[#C84D3B]"
                    >
                      {detailOrder.status === 'Diterima' || detailOrder.status === 'Preorder'
                        ? 'Tandai Diproses'
                        : detailOrder.status === 'Diproses'
                          ? 'Tandai Dikirim'
                          : 'Tandai Selesai'}
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setDetailOrder(null)}
                  className="h-10 rounded-lg bg-[#191C21] px-4 text-xs font-semibold text-white hover:bg-[#2A2F38]"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Form Tambah / Edit Produk */}
      {showProductForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#191C21]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setShowProductForm(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleProductSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-in flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#191C21]/10 px-6 py-4">
              <h3 className="font-display text-lg font-bold text-[#191C21]">
                {editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowProductForm(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#191C21]/65 hover:bg-[#F7F6F3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#191C21]">Nama Produk</label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Contoh: AR_2 Ribbed Knit Beanie"
                    className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#191C21]">Kategori</label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value as ProductCategory)}
                    className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 focus:border-[#191C21] focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#191C21]">Stok</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 font-mono tabular-nums focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#191C21]">Harga Jual (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 font-mono tabular-nums focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#191C21]">Harga Coret (opsional)</label>
                  <input
                    type="number"
                    min={0}
                    value={pOriginalPrice}
                    onChange={(e) => setPOriginalPrice(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 font-mono tabular-nums focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#191C21]">Harga Modal / HPP (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={pCostPrice}
                    onChange={(e) => setPCostPrice(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 font-mono tabular-nums focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#191C21]">Motif Fallback</label>
                  <select
                    value={pMotif}
                    onChange={(e) => setPMotif(e.target.value as FallbackMotif)}
                    className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 focus:border-[#191C21] focus:outline-none"
                  >
                    {MOTIF_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#191C21]">Deskripsi Produk</label>
                <textarea
                  rows={3}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] p-3 focus:border-[#191C21] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#191C21]">Foto Produk (URL atau Upload)</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={pImageUrl}
                    onChange={(e) => setPImageUrl(e.target.value)}
                    placeholder="URL gambar atau upload file..."
                    className="h-10 flex-1 rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 text-xs focus:border-[#191C21] focus:outline-none"
                  />
                  <label className="flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#191C21]/20 bg-white px-3 text-xs font-semibold text-[#191C21] hover:bg-[#F7F6F3]">
                    <Upload className="h-4 w-4" />
                    Upload
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#191C21]">
                  Opsi Varian / Warna / Rasa (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={pCustomOptions}
                  onChange={(e) => setPCustomOptions(e.target.value)}
                  placeholder="Hitam, Charcoal, Olive"
                  className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 focus:border-[#191C21] focus:outline-none"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-[#191C21]/10 bg-[#F7F6F3] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#191C21]">Ukuran & Harga Berbeda (Opsional)</span>
                  <button
                    type="button"
                    onClick={() => setPVariants((prev) => [...prev, { label: '', price: Number(pPrice) || 0 }])}
                    className="text-xs font-semibold text-[#E0624F] hover:text-[#C84D3B]"
                  >
                    + Tambah Ukuran
                  </button>
                </div>
                {pVariants.map((v, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={v.label}
                      onChange={(e) =>
                        setPVariants((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                        )
                      }
                      placeholder="Misal: 500 ml / L"
                      className="h-9 flex-1 rounded-md border border-[#191C21]/15 bg-white px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={v.price}
                      onChange={(e) =>
                        setPVariants((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, price: Number(e.target.value) } : item))
                        )
                      }
                      placeholder="Harga"
                      className="h-9 w-28 rounded-md border border-[#191C21]/15 bg-white px-2.5 font-mono text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setPVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-[#191C21]/50 hover:text-[#C84D3B]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#191C21]">
                <input
                  type="checkbox"
                  checked={pIsBestseller}
                  onChange={(e) => setPIsBestseller(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#E0624F]"
                />
                Tandai sebagai produk Terlaris
              </label>

              {formError && (
                <p className="rounded-lg bg-[#E0624F]/10 px-3 py-2 text-xs font-medium text-[#C84D3B]">
                  {formError}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#191C21]/10 bg-[#F7F6F3] px-6 py-4">
              <button
                type="button"
                onClick={() => setShowProductForm(false)}
                className="h-10 rounded-lg border border-[#191C21]/20 bg-white px-4 text-xs font-semibold text-[#191C21] hover:bg-[#ECEAE4]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-10 rounded-lg bg-[#191C21] px-5 text-xs font-semibold text-white hover:bg-[#2A2F38] disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ExportPreviewModal data={previewData} onClose={() => setPreviewData(null)} />
    </section>
  );
}
