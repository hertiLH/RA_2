import { useState } from 'react';
import { FileDown, Search, X } from 'lucide-react';
import { formatDateTime, formatRupiah } from '../lib/constants';
import { buildOrderReceiptPreview } from '../lib/exports';
import { Order } from '../types';
import { ExportPreviewData, ExportPreviewModal } from './ExportPreviewModal';

interface OrderTrackerModalProps {
  open: boolean;
  orders: Order[];
  onClose: () => void;
}

export function OrderTrackerModal({ open, orders, onClose }: OrderTrackerModalProps) {
  const [query, setQuery] = useState('');
  const [previewData, setPreviewData] = useState<ExportPreviewData | null>(null);

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const matches = trimmed
    ? orders.filter(
        (o) =>
          o.id.toLowerCase().includes(trimmed) ||
          o.phone.toLowerCase().includes(trimmed) ||
          o.customerName.toLowerCase().includes(trimmed)
      )
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#191C21]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Lacak pesanan"
    >
      <div
        className="animate-fade-in flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#191C21]/10 px-6 py-4">
          <h2 className="font-display text-xl font-bold text-[#191C21]">Lacak Pesanan</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pelacakan pesanan"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#191C21]/70 transition hover:bg-[#F7F6F3]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[#191C21]/10 px-6 py-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#191C21]/45" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nomor pesanan (ORD-...), nama, atau no. WhatsApp"
              autoFocus
              className="h-11 w-full rounded-lg border border-[#191C21]/15 bg-[#F7F6F3] pl-10 pr-4 text-sm text-[#191C21] focus:border-[#191C21] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!trimmed ? (
            <div className="space-y-4 py-6">
              <p className="text-center text-sm text-[#191C21]/60">
                Masukkan nomor pesanan atau nomor WhatsApp yang kamu gunakan saat checkout.
              </p>
              {orders.length > 0 && (
                <div className="space-y-2 border-t border-[#191C21]/10 pt-4">
                  <p className="text-xs font-semibold text-[#191C21]/60">Pesanan Terbaru</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {orders.slice(0, 4).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setQuery(o.id)}
                        className="flex flex-col items-start rounded-lg border border-[#191C21]/12 bg-[#F7F6F3] px-3.5 py-2.5 text-left transition hover:border-[#191C21]/40"
                      >
                        <span className="font-mono text-xs font-semibold text-[#191C21]">{o.id}</span>
                        <span className="mt-0.5 text-[11px] text-[#191C21]/60">
                          {o.customerName} · {o.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : matches.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#191C21]/55">
              Pesanan dengan kata kunci "{query}" belum ditemukan.
            </p>
          ) : (
            <div className="space-y-4">
              {matches.map((order) => (
                <article
                  key={order.id}
                  className="rounded-xl border border-[#191C21]/10 bg-[#F7F6F3] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#191C21]">{order.id}</p>
                      <p className="mt-0.5 text-xs text-[#191C21]/60">
                        {order.customerName} · {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        order.status === 'Selesai'
                          ? 'text-emerald-700'
                          : order.status === 'Dikirim'
                            ? 'text-sky-700'
                            : order.status === 'Dibatalkan'
                              ? 'text-red-700'
                              : order.status === 'Preorder'
                                ? 'text-amber-700'
                                : order.status === 'Diterima'
                                  ? 'text-emerald-700'
                                  : 'text-[#C84D3B]'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  {order.status === 'Dibatalkan' ? (
                    <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      Pesanan ini telah dibatalkan oleh admin.
                    </p>
                  ) : order.status === 'Preorder' ? (
                    <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                      Pesanan masuk daftar Preorder dan akan segera diproses setelah stok tersedia.
                    </p>
                  ) : (
                    <div className="mt-4 flex items-center gap-2 text-xs">
                      {(['Menunggu', 'Diterima', 'Diproses', 'Dikirim', 'Selesai'] as const).map((step, idx) => {
                        const steps = ['Menunggu', 'Diterima', 'Diproses', 'Dikirim', 'Selesai'] as const;
                        const currentIdx = steps.indexOf(order.status as (typeof steps)[number]);
                        const reached = currentIdx >= 0 && idx <= currentIdx;
                        return (
                          <div key={step} className="flex flex-1 flex-col gap-1.5">
                            <div
                              className={`h-1.5 w-full rounded-full ${
                                reached ? 'bg-[#191C21]' : 'bg-[#191C21]/15'
                              }`}
                            />
                            <span
                              className={`truncate ${
                                reached ? 'font-semibold text-[#191C21]' : 'text-[#191C21]/45'
                              }`}
                            >
                              {step}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 space-y-1 border-t border-[#191C21]/10 pt-3 text-xs text-[#191C21]/75">
                    {order.items.map((item, i) => (
                      <div key={i} className="flex justify-between gap-2">
                        <span className="truncate">
                          {item.name}
                          {item.variantLabel ? ` (${item.variantLabel})` : ''} ×{item.qty}
                        </span>
                        <span className="shrink-0 font-mono tabular-nums">{formatRupiah(item.subtotal)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#191C21]/10 pt-3">
                    <span className="font-mono text-sm font-bold text-[#191C21] tabular-nums">
                      Total: {formatRupiah(order.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewData(buildOrderReceiptPreview(order))}
                      className="flex items-center gap-1.5 text-xs font-semibold text-[#191C21] hover:text-[#E0624F]"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Struk PDF
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      <ExportPreviewModal data={previewData} onClose={() => setPreviewData(null)} />
    </div>
  );
}
