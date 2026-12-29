import { useState } from 'react';
import { CheckCircle2, FileDown, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  BANK_ACCOUNTS,
  FREE_SHIPPING_THRESHOLD,
  PAYMENT_METHODS,
  PROMO_CODES,
  computeShippingFee,
  formatRupiah,
  generateSafeId,
} from '../lib/constants';
import { buildOrderReceiptPreview } from '../lib/exports';
import { CartItem, Order, PaymentMethod } from '../types';
import { ExportPreviewData, ExportPreviewModal } from './ExportPreviewModal';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onPlaceOrder: (order: Order) => Promise<void>;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onPlaceOrder,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string>('');
  const [promoFeedback, setPromoFeedback] = useState<string>('');

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [bankAccount, setBankAccount] = useState(BANK_ACCOUNTS[0].id);
  const [courier, setCourier] = useState<'Reguler' | 'Express' | 'Ambil di Toko'>('Reguler');
  const [orderNote, setOrderNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [previewData, setPreviewData] = useState<ExportPreviewData | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  let discount = 0;
  if (appliedPromo && PROMO_CODES[appliedPromo]) {
    const rule = PROMO_CODES[appliedPromo];
    if (subtotal >= rule.minSpend) {
      discount = rule.type === 'percent' ? Math.round((subtotal * rule.value) / 100) : rule.value;
    }
  }
  const baseShippingFee = computeShippingFee(subtotal - discount);
  const shippingFee =
    courier === 'Ambil di Toko'
      ? 0
      : courier === 'Express'
        ? 25000
        : baseShippingFee;
  const total = Math.max(0, subtotal - discount + shippingFee);
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - (subtotal - discount));

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      setPromoFeedback('');
      return;
    }
    const rule = PROMO_CODES[code];
    if (!rule) {
      setAppliedPromo('');
      setPromoFeedback('Kode promo tidak ditemukan. Coba HEMAT10 atau AR2BARU.');
      return;
    }
    if (subtotal < rule.minSpend) {
      setAppliedPromo('');
      setPromoFeedback(`Minimum belanja ${formatRupiah(rule.minSpend)} untuk kode ${code}.`);
      return;
    }
    setAppliedPromo(code);
    setPromoFeedback(`Promo ${code} diterapkan: ${rule.label}`);
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = customerName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();

    if (cleanName.length < 2) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }
    if (cleanPhone.length < 8) {
      setFormError('Nomor WhatsApp/HP tidak valid.');
      return;
    }
    if (cleanAddress.length < 8) {
      setFormError('Alamat pengiriman lengkap wajib diisi.');
      return;
    }
    if (items.length === 0) {
      setFormError('Keranjang belanja masih kosong.');
      return;
    }

    const cleanAddressWithMeta = [
      cleanAddress,
      `[Kurir: ${courier}]`,
      orderNote.trim() ? `[Catatan: ${orderNote.trim()}]` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 600);

    const now = new Date().toISOString();
    const order: Order = {
      id: generateSafeId('ORD'),
      customerName: cleanName.slice(0, 140),
      phone: cleanPhone.slice(0, 40),
      address: cleanAddressWithMeta,
      paymentMethod,
      ...(paymentMethod === 'Transfer Bank' ? { bankAccount: bankAccount.slice(0, 80) } : {}),
      ...(appliedPromo ? { promoCode: appliedPromo.slice(0, 40) } : {}),
      subtotal,
      discount,
      shippingFee,
      total,
      items: items.slice(0, 50).map((item) => ({
        productId: item.productId,
        name: item.name,
        ...(item.variantLabel ? { variantLabel: item.variantLabel } : {}),
        ...(item.selectedOption ? { selectedOption: item.selectedOption } : {}),
        qty: item.qty,
        price: item.price,
        ...(item.costPrice !== undefined ? { costPrice: item.costPrice } : {}),
        subtotal: item.price * item.qty,
      })),
      status: 'Menunggu',
      createdAt: now,
    };

    try {
      setSubmitting(true);
      await onPlaceOrder(order);
      setConfirmedOrder(order);
      onClearCart();
      setAppliedPromo('');
      setPromoInput('');
      setPromoFeedback('');
      setStep('success');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membuat pesanan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    if (step === 'success') {
      setStep('cart');
      setConfirmedOrder(null);
      setCustomerName('');
      setPhone('');
      setAddress('');
      setOrderNote('');
      setCourier('Reguler');
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#191C21]/45 backdrop-blur-[2px]"
      onClick={resetAndClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keranjang belanja"
    >
      <div
        className="animate-slide-right flex h-full w-full max-w-md flex-col bg-[#FFFFFF] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#191C21]/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#191C21]" />
            <h2 className="font-display text-lg font-bold text-[#191C21]">
              {step === 'cart' && `Keranjang (${items.reduce((s, i) => s + i.qty, 0)})`}
              {step === 'checkout' && 'Checkout Pesanan'}
              {step === 'success' && 'Pesanan Diterima'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Tutup keranjang"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#191C21]/70 transition hover:bg-[#F7F6F3] hover:text-[#191C21]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {step === 'cart' && (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                  <ShoppingBag className="h-12 w-12 text-[#191C21]/20" />
                  <p className="font-display text-base font-semibold text-[#191C21]">Keranjang masih kosong</p>
                  <p className="max-w-xs text-sm text-[#191C21]/60">
                    Pilih produk favorit dari katalog AR_2 untuk mulai berbelanja.
                  </p>
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="mt-2 rounded-lg bg-[#191C21] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2A2F38]"
                  >
                    Lihat Katalog
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="rounded-lg bg-[#F7F6F3] px-4 py-3 text-xs text-[#191C21]/75">
                    {remainingForFreeShipping > 0 ? (
                      <span>
                        Tambah <strong className="font-mono text-[#191C21] tabular-nums">{formatRupiah(remainingForFreeShipping)}</strong> lagi untuk gratis ongkir.
                      </span>
                    ) : (
                      <span className="font-medium text-[#191C21]">Pesananmu sudah memenuhi syarat gratis ongkir.</span>
                    )}
                  </div>

                  <ul className="divide-y divide-[#191C21]/10">
                    {items.map((item) => (
                      <li key={item.cartKey} className="flex gap-4 py-4 first:pt-0">
                        <ProductImage
                          src={item.imageUrl}
                          alt={item.name}
                          motif={item.fallbackMotif}
                          className="h-20 w-20 shrink-0 rounded-lg bg-[#ECEAE4]"
                        />
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#191C21]">{item.name}</p>
                              {(item.variantLabel || item.selectedOption) && (
                                <p className="truncate text-xs text-[#191C21]/55">
                                  {[item.variantLabel, item.selectedOption].filter(Boolean).join(' · ')}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.cartKey)}
                              aria-label={`Hapus ${item.name}`}
                              className="shrink-0 p-1 text-[#191C21]/40 transition hover:text-[#E0624F]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-2 flex items-center justify-between">
                            <div className="flex items-center rounded-md border border-[#191C21]/15">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.cartKey, -1)}
                                aria-label="Kurangi jumlah"
                                className="flex h-8 w-8 items-center justify-center text-[#191C21] hover:bg-[#F7F6F3]"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono text-xs font-semibold tabular-nums">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.cartKey, 1)}
                                disabled={item.qty >= item.maxStock}
                                aria-label="Tambah jumlah"
                                className="flex h-8 w-8 items-center justify-center text-[#191C21] hover:bg-[#F7F6F3] disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <span className="font-mono text-sm font-semibold text-[#191C21] tabular-nums">
                              {formatRupiah(item.price * item.qty)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="space-y-2 border-t border-[#191C21]/10 pt-4">
                    <label htmlFor="promo-code" className="block text-xs font-semibold text-[#191C21]">
                      Kode Promo (HEMAT10 / AR2BARU / ONGKIR0)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="promo-code"
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="Masukkan kode"
                        className="h-10 flex-1 rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 text-sm uppercase text-[#191C21] placeholder:normal-case focus:border-[#191C21] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="h-10 rounded-lg border border-[#191C21] px-4 text-xs font-semibold text-[#191C21] transition hover:bg-[#191C21] hover:text-white whitespace-nowrap"
                      >
                        Pakai
                      </button>
                    </div>
                    {promoFeedback && (
                      <p className={`text-xs ${appliedPromo ? 'text-[#191C21]' : 'text-[#C84D3B]'}`}>
                        {promoFeedback}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="space-y-3 border-t border-[#191C21]/10 bg-[#F7F6F3] px-6 py-5">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#191C21]/70">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatRupiah(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[#C84D3B]">
                      <span>Diskon ({appliedPromo})</span>
                      <span className="font-mono tabular-nums">- {formatRupiah(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#191C21]/70">
                    <span>Ongkos kirim</span>
                    <span className="font-mono tabular-nums">
                      {shippingFee === 0 ? 'GRATIS' : formatRupiah(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#191C21]/10 pt-2 text-base font-bold text-[#191C21]">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatRupiah(total)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="h-11 w-full rounded-lg bg-[#191C21] text-sm font-semibold text-white transition hover:bg-[#2A2F38]"
                >
                  Lanjut ke Checkout
                </button>
              </div>
            )}
          </>
        )}

        {step === 'checkout' && (
          <form onSubmit={handleCheckoutSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="space-y-3">
                <div>
                  <label htmlFor="cust-name" className="mb-1.5 block text-xs font-semibold text-[#191C21]">
                    Nama Lengkap
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="h-11 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3.5 text-sm text-[#191C21] focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cust-phone" className="mb-1.5 block text-xs font-semibold text-[#191C21]">
                    No. WhatsApp / Telepon
                  </label>
                  <input
                    id="cust-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="h-11 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3.5 text-sm text-[#191C21] focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cust-address" className="mb-1.5 block text-xs font-semibold text-[#191C21]">
                    Alamat Pengiriman Lengkap
                  </label>
                  <textarea
                    id="cust-address"
                    required
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota, kode pos"
                    className="w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] p-3.5 text-sm text-[#191C21] focus:border-[#191C21] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cust-note" className="mb-1.5 block text-xs font-semibold text-[#191C21]">
                    Catatan Pesanan (Opsional)
                  </label>
                  <input
                    id="cust-note"
                    type="text"
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="Contoh: Packing kado, kirim sore hari"
                    className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3.5 text-sm text-[#191C21] focus:border-[#191C21] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2.5 border-t border-[#191C21]/10 pt-4">
                <p className="text-xs font-semibold text-[#191C21]">Opsi Pengiriman</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'Reguler', label: 'Reguler', sub: baseShippingFee === 0 ? 'Gratis' : 'Rp 15.000' },
                      { id: 'Express', label: 'Express', sub: 'Rp 25.000' },
                      { id: 'Ambil di Toko', label: 'Ambil Toko', sub: 'Gratis' },
                    ] as const
                  ).map((opt) => {
                    const active = courier === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCourier(opt.id)}
                        className={`flex flex-col items-center rounded-lg border px-2 py-2 text-center transition ${
                          active
                            ? 'border-[#191C21] bg-[#191C21] text-white'
                            : 'border-[#191C21]/15 bg-white text-[#191C21] hover:border-[#191C21]/40'
                        }`}
                      >
                        <span className="text-xs font-semibold whitespace-nowrap">{opt.label}</span>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            active ? 'text-white/75' : 'text-[#191C21]/55'
                          }`}
                        >
                          {opt.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 border-t border-[#191C21]/10 pt-4">
                <p className="text-xs font-semibold text-[#191C21]">Metode Pembayaran</p>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map((pm) => {
                    const active = paymentMethod === pm;
                    return (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => setPaymentMethod(pm)}
                        className={`rounded-lg border px-2 py-2.5 text-xs font-semibold transition whitespace-nowrap ${
                          active
                            ? 'border-[#191C21] bg-[#191C21] text-white'
                            : 'border-[#191C21]/15 bg-white text-[#191C21] hover:border-[#191C21]/40'
                        }`}
                      >
                        {pm}
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'Transfer Bank' && (
                  <div className="pt-1">
                    <label htmlFor="bank-select" className="mb-1 block text-xs text-[#191C21]/70">
                      Pilih Rekening Tujuan
                    </label>
                    <select
                      id="bank-select"
                      value={bankAccount}
                      onChange={(e) => setBankAccount(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] px-3 text-xs text-[#191C21] focus:border-[#191C21] focus:outline-none"
                    >
                      {BANK_ACCOUNTS.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.id}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {paymentMethod === 'QRIS' && (
                  <p className="rounded-lg bg-[#F7F6F3] p-3 text-xs leading-relaxed text-[#191C21]/75">
                    Kode QRIS AR_2 akan dikirimkan bersama konfirmasi pesanan melalui WhatsApp setelah kamu menyelesaikan checkout.
                  </p>
                )}

                {paymentMethod === 'COD' && (
                  <p className="rounded-lg bg-[#F7F6F3] p-3 text-xs leading-relaxed text-[#191C21]/75">
                    Bayar tunai langsung ke kurir saat paket tiba. Pastikan nomor WhatsApp aktif untuk konfirmasi pengiriman.
                  </p>
                )}
              </div>

              {formError && (
                <p className="rounded-lg bg-[#E0624F]/10 px-3.5 py-2.5 text-xs font-medium text-[#C84D3B]">
                  {formError}
                </p>
              )}
            </div>

            <div className="space-y-3 border-t border-[#191C21]/10 bg-[#F7F6F3] px-6 py-5">
              <div className="space-y-1 text-xs text-[#191C21]/70">
                <div className="flex justify-between">
                  <span>Subtotal ({items.reduce((s, i) => s + i.qty, 0)} item)</span>
                  <span className="font-mono tabular-nums">{formatRupiah(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#C84D3B]">
                    <span>Diskon ({appliedPromo})</span>
                    <span className="font-mono tabular-nums">- {formatRupiah(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Pengiriman ({courier})</span>
                  <span className="font-mono tabular-nums">
                    {shippingFee === 0 ? 'GRATIS' : formatRupiah(shippingFee)}
                  </span>
                </div>
              </div>
              <div className="flex justify-between border-t border-[#191C21]/10 pt-2 text-sm font-bold text-[#191C21]">
                <span>Total Pembayaran</span>
                <span className="font-mono tabular-nums">{formatRupiah(total)}</span>
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="h-11 rounded-lg border border-[#191C21]/20 bg-white px-4 text-sm font-semibold text-[#191C21] transition hover:bg-[#ECEAE4]"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-11 flex-1 rounded-lg bg-[#E0624F] text-sm font-semibold text-white transition hover:bg-[#C84D3B] disabled:opacity-50"
                >
                  {submitting ? 'Memproses...' : 'Buat Pesanan'}
                </button>
              </div>
            </div>
          </form>
        )}

        {step === 'success' && confirmedOrder && (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto px-6 py-8">
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#191C21] text-white">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-2xl font-bold text-[#191C21]">Terima kasih, {confirmedOrder.customerName}</h3>
                <p className="text-sm text-[#191C21]/65">
                  Pesananmu sudah tercatat dan sedang disiapkan oleh tim AR_2.
                </p>
              </div>

              <div className="rounded-xl border border-[#191C21]/10 bg-[#F7F6F3] p-5 text-left text-sm">
                <div className="flex justify-between pb-2.5">
                  <span className="text-[#191C21]/60">Nomor Pesanan</span>
                  <span className="font-mono font-semibold text-[#191C21]">{confirmedOrder.id}</span>
                </div>
                <div className="flex justify-between border-t border-[#191C21]/10 py-2.5">
                  <span className="text-[#191C21]/60">Status</span>
                  <span className="font-semibold text-[#E0624F]">{confirmedOrder.status}</span>
                </div>
                <div className="flex justify-between border-t border-[#191C21]/10 py-2.5">
                  <span className="text-[#191C21]/60">Pembayaran</span>
                  <span className="font-medium text-[#191C21]">{confirmedOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between border-t border-[#191C21]/10 pt-2.5 text-base font-bold text-[#191C21]">
                  <span>Total Bayar</span>
                  <span className="font-mono tabular-nums">{formatRupiah(confirmedOrder.total)}</span>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#191C21]/60">
                Simpan nomor pesanan di atas untuk melacak status pengiriman kapan saja di menu <strong>Lacak</strong>.
              </p>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => setPreviewData(buildOrderReceiptPreview(confirmedOrder))}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#191C21] bg-white text-sm font-semibold text-[#191C21] transition hover:bg-[#F7F6F3]"
              >
                <FileDown className="h-4 w-4" />
                Unduh Struk PDF
              </button>
              <button
                type="button"
                onClick={resetAndClose}
                className="h-11 w-full rounded-lg bg-[#191C21] text-sm font-semibold text-white transition hover:bg-[#2A2F38]"
              >
                Kembali Belanja
              </button>
            </div>
          </div>
        )}
      </div>

      <ExportPreviewModal data={previewData} onClose={() => setPreviewData(null)} />
    </div>
  );
}
