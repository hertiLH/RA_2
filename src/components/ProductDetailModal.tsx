import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { formatRupiah } from '../lib/constants';
import { Product } from '../types';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (params: {
    product: Product;
    variantLabel?: string;
    selectedOption?: string;
    price: number;
    costPrice?: number;
    maxStock: number;
    qty: number;
  }) => void;
}

export function ProductDetailModal({ product, onClose, onAddToCart }: ProductDetailModalProps) {
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | undefined>(undefined);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!product) return;
    setSelectedVariantIdx(0);
    setSelectedOption(product.customOptions?.[0]);
    setQty(1);
  }, [product]);

  if (!product) return null;

  const hasVariants = Boolean(product.variants && product.variants.length > 0);
  const activeVariant = hasVariants ? product.variants![selectedVariantIdx] ?? product.variants![0] : undefined;

  const displayPrice = activeVariant ? activeVariant.price : product.price;
  const displayOriginalPrice = activeVariant?.originalPrice ?? product.originalPrice;
  const displayCostPrice = activeVariant?.costPrice ?? product.costPrice;
  const availableStock = activeVariant?.stock ?? product.stock;
  const outOfStock = availableStock <= 0;

  const handleSubmit = () => {
    if (outOfStock) return;
    onAddToCart({
      product,
      variantLabel: activeVariant?.label,
      selectedOption,
      price: displayPrice,
      costPrice: displayCostPrice,
      maxStock: availableStock,
      qty: Math.min(qty, availableStock),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#191C21]/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div
        className="animate-fade-in relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-xl bg-[#FFFFFF] shadow-xl md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Tutup detail produk"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#FFFFFF]/90 text-[#191C21] shadow-sm transition hover:bg-[#F7F6F3] focus-visible:outline-2 focus-visible:outline-[#191C21]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="aspect-[4/3] w-full bg-[#ECEAE4] md:aspect-auto md:min-h-[460px]">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            motif={product.fallbackMotif}
            className="h-full w-full"
          />
        </div>

        <div className="flex flex-col justify-between gap-6 p-6 md:p-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#191C21]/60">
              <span>{product.category}</span>
              {product.isBestseller && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E0624F]">Terlaris</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {outOfStock ? 'Stok habis' : `Tersedia ${availableStock}`}
              </span>
            </div>

            <h2 id="pdp-title" className="font-display text-2xl font-bold leading-tight text-[#191C21] md:text-3xl">
              {product.name}
            </h2>

            <div className="flex items-baseline gap-3">
              <span className="font-mono text-2xl font-semibold text-[#191C21] tabular-nums">
                {formatRupiah(displayPrice)}
              </span>
              {displayOriginalPrice && displayOriginalPrice > displayPrice && (
                <span className="font-mono text-sm text-[#191C21]/45 line-through tabular-nums">
                  {formatRupiah(displayOriginalPrice)}
                </span>
              )}
            </div>

            <p className="text-sm leading-relaxed text-[#191C21]/75">{product.description}</p>

            {hasVariants && product.variants && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-[#191C21]">Pilih Ukuran / Kemasan</p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant, idx) => {
                    const active = idx === selectedVariantIdx;
                    return (
                      <button
                        key={variant.label}
                        type="button"
                        onClick={() => {
                          setSelectedVariantIdx(idx);
                          setQty(1);
                        }}
                        className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition whitespace-nowrap ${
                          active
                            ? 'border-[#191C21] bg-[#191C21] text-white'
                            : 'border-[#191C21]/15 bg-[#F7F6F3] text-[#191C21] hover:border-[#191C21]/40'
                        }`}
                      >
                        {variant.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {product.customOptions && product.customOptions.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold text-[#191C21]">Pilih Varian / Rasa / Warna</p>
                <div className="flex flex-wrap gap-2">
                  {product.customOptions.map((opt) => {
                    const active = selectedOption === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedOption(opt)}
                        className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition whitespace-nowrap ${
                          active
                            ? 'border-[#E0624F] bg-[#E0624F]/10 text-[#C84D3B]'
                            : 'border-[#191C21]/15 bg-white text-[#191C21] hover:border-[#191C21]/40'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4 border-t border-[#191C21]/10 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center rounded-lg border border-[#191C21]/15 bg-[#F7F6F3]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={qty <= 1 || outOfStock}
                  aria-label="Kurangi jumlah"
                  className="flex h-11 w-11 items-center justify-center text-[#191C21] transition hover:bg-[#ECEAE4] disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(availableStock, q + 1))}
                  disabled={qty >= availableStock || outOfStock}
                  aria-label="Tambah jumlah"
                  className="flex h-11 w-11 items-center justify-center text-[#191C21] transition hover:bg-[#ECEAE4] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={outOfStock}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#191C21] px-5 text-sm font-semibold text-white transition hover:bg-[#2A2F38] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="whitespace-nowrap">
                  {outOfStock ? 'Stok Habis' : `Tambah · ${formatRupiah(displayPrice * qty)}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
