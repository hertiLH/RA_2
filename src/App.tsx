import { useEffect, useMemo, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ArrowRight, Search, ShoppingBag } from 'lucide-react';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminPanel } from './components/AdminPanel';
import { CartDrawer } from './components/CartDrawer';
import { OrderTrackerModal } from './components/OrderTrackerModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductImage } from './components/ProductImage';
import {
  CATEGORIES,
  FREE_SHIPPING_THRESHOLD,
  HERO_IMAGE_URL,
  buildStarterProducts,
  formatRupiah,
} from './lib/constants';
import { OperationType, auth, db, handleFirestoreError, testFirestoreConnection } from './lib/firebase';
import { CartItem, Order, OrderStatus, Product, ProductCategory, StockOpnameRecord } from './types';

const CART_STORAGE_KEY = 'ar2_cart_v1';

export default function App() {
  const [view, setView] = useState<'store' | 'admin'>('store');
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [opnameRecords, setOpnameRecords] = useState<StockOpnameRecord[]>([]);
  const [cloudWarning, setCloudWarning] = useState<string>('');

  const [selectedCategory, setSelectedCategory] = useState<'Semua' | ProductCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'terbaru' | 'harga-asc' | 'harga-desc'>('terbaru');
  const [onlyBestseller, setOnlyBestseller] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as CartItem[];
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  // Real-time Firestore listeners (products, orders, stockOpname)
  useEffect(() => {
    let active = true;
    testFirestoreConnection().then((res) => {
      if (!active) return;
      if (!res.ok && res.error) {
        setCloudWarning('Mode lokal aktif: database cloud belum dapat dihubungi saat ini.');
      }
    });

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(120)),
      (snapshot) => {
        const list: Product[] = snapshot.docs.map((d) => ({
          ...(d.data() as Product),
          id: d.id,
        }));
        setFirestoreProducts(list);
        setProductsLoaded(true);
        setCloudWarning('');
      },
      (error) => {
        console.error('Products listener error:', error);
        setProductsLoaded(true);
        setCloudWarning('Sinkronisasi cloud terbatas — menampilkan katalog lokal AR_2.');
      }
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(150)),
      (snapshot) => {
        const list: Order[] = snapshot.docs.map((d) => ({
          ...(d.data() as Order),
          id: d.id,
        }));
        setOrders(list);
      },
      (error) => {
        console.error('Orders listener error:', error);
      }
    );

    const unsubOpname = onSnapshot(
      query(collection(db, 'stockOpname'), orderBy('createdAt', 'desc'), limit(50)),
      (snapshot) => {
        const list: StockOpnameRecord[] = snapshot.docs.map((d) => ({
          ...(d.data() as StockOpnameRecord),
          id: d.id,
        }));
        setOpnameRecords(list);
      },
      (error) => {
        console.error('Stock opname listener error:', error);
      }
    );

    return () => {
      active = false;
      unsubProducts();
      unsubOrders();
      unsubOpname();
    };
  }, []);

  const starterProducts = useMemo(() => buildStarterProducts(), []);
  const usingPreviewCatalog = productsLoaded && firestoreProducts.length === 0;
  const products = firestoreProducts.length > 0 ? firestoreProducts : starterProducts;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'Semua' && p.category !== selectedCategory) return false;
      if (onlyBestseller && !p.isBestseller) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'harga-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'harga-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [products, selectedCategory, searchQuery, sortBy, onlyBestseller]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const handleAddToCart = ({
    product,
    variantLabel,
    selectedOption,
    price,
    costPrice,
    maxStock,
    qty,
  }: {
    product: Product;
    variantLabel?: string;
    selectedOption?: string;
    price: number;
    costPrice?: number;
    maxStock: number;
    qty: number;
  }) => {
    const cartKey = `${product.id}__${variantLabel ?? ''}__${selectedOption ?? ''}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === cartKey ? { ...i, qty: Math.min(maxStock, i.qty + qty) } : i
        );
      }
      return [
        ...prev,
        {
          cartKey,
          productId: product.id,
          name: product.name,
          category: product.category,
          imageUrl: product.imageUrl,
          fallbackMotif: product.fallbackMotif,
          variantLabel,
          selectedOption,
          price,
          costPrice,
          maxStock,
          qty,
        },
      ];
    });
    showToast(`${product.name} ditambahkan ke keranjang.`);
  };

  const handleUpdateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.cartKey !== cartKey) return item;
          const next = item.qty + delta;
          if (next <= 0) return null;
          return { ...item, qty: Math.min(item.maxStock, next) };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    setCart((prev) => prev.filter((i) => i.cartKey !== cartKey));
  };

  const handlePlaceOrder = async (order: Order) => {
    try {
      await setDoc(doc(db, 'orders', order.id), order);
      // Decrement stock for real Firestore products
      const batch = writeBatch(db);
      let hasUpdates = false;
      for (const item of order.items) {
        const realProduct = firestoreProducts.find((p) => p.id === item.productId);
        if (realProduct) {
          const nextStock = Math.max(0, realProduct.stock - item.qty);
          batch.update(doc(db, 'products', realProduct.id), {
            stock: nextStock,
            updatedAt: new Date().toISOString(),
          });
          hasUpdates = true;
        }
      }
      if (hasUpdates) {
        await batch.commit();
      }
    } catch (error) {
      // Fall back gracefully in local state if Firestore blocks
      setOrders((prev) => [order, ...prev]);
      handleFirestoreError(error, OperationType.CREATE, `orders/${order.id}`);
    }
  };

  const handleSeedCatalog = async () => {
    const batch = writeBatch(db);
    const seedList = buildStarterProducts();
    for (const prod of seedList) {
      batch.set(doc(db, 'products', prod.id), prod);
    }
    batch.set(doc(db, 'meta', 'store_seed'), {
      seeded: true,
      seededAt: new Date().toISOString(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  };

  const handleSaveProduct = async (product: Product, isEdit: boolean) => {
    try {
      await setDoc(doc(db, 'products', product.id), product);
    } catch (error) {
      handleFirestoreError(
        error,
        isEdit ? OperationType.UPDATE : OperationType.CREATE,
        `products/${product.id}`
      );
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await deleteDoc(doc(db, 'orders', orderId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
    }
  };

  const handleSaveOpname = async (record: StockOpnameRecord, applyToCatalog: boolean) => {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'stockOpname', record.id), record);
      if (applyToCatalog) {
        for (const item of record.items) {
          const existsInCloud = firestoreProducts.some((p) => p.id === item.productId);
          if (existsInCloud) {
            batch.update(doc(db, 'products', item.productId), {
              stock: item.physicalStock,
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `stockOpname/${record.id}`);
    }
  };

  const handleDeleteOpname = async (recordId: string) => {
    try {
      await deleteDoc(doc(db, 'stockOpname', recordId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `stockOpname/${recordId}`);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F3] text-[#191C21]">
      {/* Slim 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#191C21]/10 bg-[#F7F6F3]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 md:px-8">
          <button
            type="button"
            onClick={() => {
              setView('store');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-bold tracking-tight text-[#191C21] whitespace-nowrap shrink-0"
          >
            AR_2
          </button>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#191C21]/70 md:flex">
            <a
              href="#katalog"
              onClick={() => setView('store')}
              className="transition hover:text-[#191C21] whitespace-nowrap shrink-0"
            >
              Katalog
            </a>
            <a
              href="#tentang"
              onClick={() => setView('store')}
              className="transition hover:text-[#191C21] whitespace-nowrap shrink-0"
            >
              Tentang
            </a>
            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              className="transition hover:text-[#191C21] whitespace-nowrap shrink-0"
            >
              Lacak Pesanan
            </button>
            <button
              type="button"
              onClick={() => {
                setView(view === 'admin' ? 'store' : 'admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`transition whitespace-nowrap shrink-0 ${
                view === 'admin' ? 'font-semibold text-[#E0624F]' : 'hover:text-[#191C21]'
              }`}
            >
              Admin
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex h-10 items-center gap-2 rounded-lg bg-[#191C21] px-4 text-xs font-semibold text-white transition hover:bg-[#2A2F38] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">Keranjang ({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Mobile secondary navigation bar (compact) */}
        <div className="flex items-center justify-around border-t border-[#191C21]/8 px-3 py-2 text-xs font-medium text-[#191C21]/75 md:hidden">
          <a href="#katalog" onClick={() => setView('store')} className="whitespace-nowrap">
            Katalog
          </a>
          <a href="#tentang" onClick={() => setView('store')} className="whitespace-nowrap">
            Tentang
          </a>
          <button type="button" onClick={() => setTrackerOpen(true)} className="whitespace-nowrap">
            Lacak
          </button>
          <button
            type="button"
            onClick={() => setView(view === 'admin' ? 'store' : 'admin')}
            className={`whitespace-nowrap ${view === 'admin' ? 'font-semibold text-[#E0624F]' : ''}`}
          >
            Admin
          </button>
        </div>
      </header>

      {cloudWarning && (
        <div className="border-b border-[#191C21]/10 bg-[#ECEAE4] px-5 py-2 text-center text-xs text-[#191C21]/75">
          {cloudWarning}
        </div>
      )}

      <main className="flex-1">
        {view === 'admin' ? (
          !adminToken ? (
            <AdminAuthGate
              onAuthenticated={(token, uname) => {
                setAdminToken(token);
                setAdminUsername(uname);
                showToast(`Selamat datang, ${uname}.`);
              }}
              onCancel={() => setView('store')}
            />
          ) : (
            <AdminPanel
              products={products}
              orders={orders}
              opnameRecords={opnameRecords}
              usingPreviewCatalog={usingPreviewCatalog}
              onSeedCatalog={handleSeedCatalog}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onDeleteOrder={handleDeleteOrder}
              onSaveOpname={handleSaveOpname}
              onDeleteOpname={handleDeleteOpname}
              onBackToStore={() => setView('store')}
              adminUsername={adminUsername}
              onLogout={async () => {
                const tok = adminToken;
                setAdminToken(null);
                setAdminUsername('');
                setView('store');
                try {
                  if (tok?.startsWith('firebase:')) {
                    await signOut(auth);
                  } else if (tok) {
                    await fetch('/api/admin/logout', {
                      method: 'POST',
                      headers: { Authorization: `Bearer ${tok}` },
                    });
                  }
                } catch {
                  // ignore logout network errors
                }
                showToast('Berhasil keluar dari akun admin.');
              }}
            />
          )
        ) : (
          <>
            {/* Editorial Storefront Hero */}
            <section className="mx-auto max-w-6xl px-5 pb-12 pt-8 md:px-8 md:pb-16 md:pt-12">
              <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
                <div className="flex flex-col justify-center gap-6 lg:col-span-5">
                  <p className="text-xs font-semibold tracking-wide text-[#E0624F]">
                    Fashion · Makanan · Minuman · Aksesoris
                  </p>
                  <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#191C21] [text-wrap:balance] sm:text-5xl">
                    Upgrade gayamu tanpa harus bayar mahal.
                  </h1>
                  <p className="max-w-md text-base leading-relaxed text-[#191C21]/70">
                    Kurasi barang harian berkualitas dari AR_2 — mulai dari fashion minimalis, kopi seduh dingin, hingga hampers siap kirim dengan harga jujur.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href="#katalog"
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#191C21] px-6 text-sm font-semibold text-white transition hover:bg-[#2A2F38] whitespace-nowrap"
                    >
                      Mulai Belanja
                      <ArrowRight className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setTrackerOpen(true)}
                      className="inline-flex h-11 items-center rounded-lg border border-[#191C21]/20 bg-white px-5 text-sm font-semibold text-[#191C21] transition hover:bg-[#ECEAE4] whitespace-nowrap"
                    >
                      Lacak Pesanan
                    </button>
                  </div>
                  <p className="text-xs text-[#191C21]/55 tabular-nums">
                    Gratis ongkir minimal belanja {formatRupiah(FREE_SHIPPING_THRESHOLD)} · Tersedia QRIS, Transfer Bank &amp; COD
                  </p>
                </div>

                <div className="overflow-hidden rounded-2xl bg-[#ECEAE4] lg:col-span-7">
                  <img
                    src={HERO_IMAGE_URL}
                    alt="Koleksi pilihan AR_2: hoodie, totebag kanvas, cold brew, dan beanie rajut"
                    referrerPolicy="no-referrer"
                    className="aspect-[16/10] h-full w-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Featured Collection Grid */}
            <section id="katalog" className="mx-auto max-w-6xl scroll-mt-20 border-t border-[#191C21]/10 px-5 py-12 md:px-8 md:py-16">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <h2 className="font-display text-3xl font-bold tracking-tight text-[#191C21]">
                    Katalog Pilihan
                  </h2>
                  <p className="mt-1 text-sm text-[#191C21]/60">
                    {filteredProducts.length} produk tersedia · Klik produk untuk pilih ukuran atau varian.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#191C21]/45" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari produk AR_2..."
                      className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-white pl-10 pr-4 text-sm text-[#191C21] focus:border-[#191C21] focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Urutkan produk"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'terbaru' | 'harga-asc' | 'harga-desc')}
                    className="h-10 rounded-lg border border-[#191C21]/15 bg-white px-3 text-xs font-semibold text-[#191C21] focus:border-[#191C21] focus:outline-none"
                  >
                    <option value="terbaru">Terbaru</option>
                    <option value="harga-asc">Harga Terendah</option>
                    <option value="harga-desc">Harga Tertinggi</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setOnlyBestseller((v) => !v)}
                    className={`h-10 rounded-lg border px-3.5 text-xs font-semibold transition whitespace-nowrap ${
                      onlyBestseller
                        ? 'border-[#E0624F] bg-[#E0624F] text-white'
                        : 'border-[#191C21]/15 bg-white text-[#191C21] hover:border-[#191C21]/40'
                    }`}
                  >
                    Terlaris
                  </button>
                </div>
              </div>

              {/* Interactive Category Filter Segmented Controls */}
              <div className="mt-6 flex items-center gap-1 overflow-x-auto rounded-lg bg-[#ECEAE4] p-1">
                {(['Semua', ...CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-md px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                      selectedCategory === cat
                        ? 'bg-white text-[#191C21] shadow-xs'
                        : 'text-[#191C21]/65 hover:text-[#191C21]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="mt-10 rounded-xl bg-white px-6 py-16 text-center shadow-xs">
                  <p className="font-display text-lg font-semibold text-[#191C21]">Produk tidak ditemukan</p>
                  <p className="mt-1 text-sm text-[#191C21]/60">
                    Coba kata kunci lain atau pilih kategori Semua.
                  </p>
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
                  {filteredProducts.map((product) => {
                    const outOfStock = product.stock <= 0;
                    const startingPrice = product.variants?.length
                      ? Math.min(...product.variants.map((v) => v.price))
                      : product.price;
                    return (
                      <article
                        key={product.id}
                        className="group flex flex-col overflow-hidden rounded-xl bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <button
                          type="button"
                          onClick={() => setActiveProduct(product)}
                          className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECEAE4] text-left"
                        >
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            motif={product.fallbackMotif}
                            className="h-full w-full transition duration-300 group-hover:scale-[1.03]"
                          />
                        </button>

                        <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-xs text-[#191C21]/55">
                              <span>{product.category}</span>
                              {product.isBestseller && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-[#E0624F]">Terlaris</span>
                                </>
                              )}
                              {outOfStock && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-[#C84D3B]">Habis</span>
                                </>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveProduct(product)}
                              className="text-left font-display text-lg font-semibold leading-snug text-[#191C21] transition hover:text-[#E0624F]"
                            >
                              {product.name}
                            </button>
                          </div>

                          <div className="flex items-end justify-between gap-3 pt-1">
                            <div>
                              <p className="font-mono text-base font-semibold text-[#191C21] tabular-nums">
                                {product.variants?.length ? `Mulai ${formatRupiah(startingPrice)}` : formatRupiah(startingPrice)}
                              </p>
                              {product.originalPrice && product.originalPrice > startingPrice && (
                                <p className="font-mono text-xs text-[#191C21]/40 line-through tabular-nums">
                                  {formatRupiah(product.originalPrice)}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => {
                                if (product.variants?.length || product.customOptions?.length) {
                                  setActiveProduct(product);
                                } else {
                                  handleAddToCart({
                                    product,
                                    price: product.price,
                                    costPrice: product.costPrice,
                                    maxStock: product.stock,
                                    qty: 1,
                                  });
                                }
                              }}
                              className="h-9 rounded-lg border border-[#191C21]/20 px-3.5 text-xs font-semibold text-[#191C21] transition hover:border-[#191C21] hover:bg-[#191C21] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                            >
                              {outOfStock
                                ? 'Habis'
                                : product.variants?.length || product.customOptions?.length
                                  ? 'Pilih'
                                  : '+ Keranjang'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* About / Value Section */}
            <section id="tentang" className="border-t border-[#191C21]/10 bg-white">
              <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 py-14 md:grid-cols-3 md:px-8 md:py-16">
                <div className="space-y-2">
                  <p className="font-mono text-xs font-semibold text-[#E0624F]">01</p>
                  <h3 className="font-display text-lg font-bold text-[#191C21]">Harga Jujur, Kualitas Terjaga</h3>
                  <p className="text-sm leading-relaxed text-[#191C21]/65">
                    Setiap item di AR_2 dipilih langsung untuk memberi tampilan rapi dan rasa terbaik tanpa markup berlebihan.
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="font-mono text-xs font-semibold text-[#E0624F]">02</p>
                  <h3 className="font-display text-lg font-bold text-[#191C21]">Pembayaran Fleksibel</h3>
                  <p className="text-sm leading-relaxed text-[#191C21]/65">
                    Mendukung QRIS, transfer bank BCA, Mandiri, BRI, BNI, hingga bayar di tempat (COD) sesuai kenyamananmu.
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="font-mono text-xs font-semibold text-[#E0624F]">03</p>
                  <h3 className="font-display text-lg font-bold text-[#191C21]">Struk Digital &amp; Pelacakan</h3>
                  <p className="text-sm leading-relaxed text-[#191C21]/65">
                    Unduh struk PDF instan setelah checkout dan pantau status pengiriman langsung dari menu Lacak Pesanan.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-[#191C21]/10 bg-[#F7F6F3]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-[#191C21]/60 md:px-8">
          <p>
            <span className="font-display font-bold text-[#191C21]">AR_2</span> · Upgrade gayamu tanpa harus bayar mahal.
          </p>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setTrackerOpen(true)} className="hover:text-[#191C21]">
              Lacak Pesanan
            </button>
            <button
              type="button"
              onClick={() => {
                setView(view === 'admin' ? 'store' : 'admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#191C21]"
            >
              {view === 'admin' ? 'Lihat Toko' : 'Panel Admin'}
            </button>
          </div>
        </div>
      </footer>

      {toastMsg && (
        <div className="animate-fade-in fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[#191C21] px-5 py-2.5 text-xs font-medium text-white shadow-lg">
          {toastMsg}
        </div>
      )}

      <ProductDetailModal
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onPlaceOrder={handlePlaceOrder}
      />

      <OrderTrackerModal
        open={trackerOpen}
        orders={orders}
        onClose={() => setTrackerOpen(false)}
      />
    </div>
  );
}
