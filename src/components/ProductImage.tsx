import { useState } from 'react';
import { Coffee, Gift, Package, ShoppingBag } from 'lucide-react';
import { FallbackMotif } from '../types';

interface ProductImageProps {
  src?: string;
  alt: string;
  motif?: FallbackMotif;
  className?: string;
}

export function ProductImage({ src, alt, motif = 'generic', className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  const showFallback = !src || failed;

  if (showFallback) {
    const iconClass = 'h-12 w-12 text-[#191C21]/45 stroke-[1.5]';
    const renderIcon = () => {
      switch (motif) {
        case 'coffee':
          return <Coffee className={iconClass} />;
        case 'totebag':
          return <ShoppingBag className={iconClass} />;
        case 'giftbox':
          return <Gift className={iconClass} />;
        case 'beanie':
          return (
            <svg
              viewBox="0 0 64 64"
              fill="none"
              className="h-14 w-14 text-[#191C21]/45"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 38C12 24 20 14 32 14C44 14 52 24 52 38" />
              <rect x="8" y="38" width="48" height="12" rx="4" />
              <path d="M22 18L20 38M32 14V38M42 18L44 38" />
              <circle cx="32" cy="10" r="3" />
            </svg>
          );
        default:
          return <Package className={iconClass} />;
      }
    };

    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 bg-[#ECEAE4] text-[#191C21] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        {renderIcon()}
        <span className="max-w-[75%] truncate text-xs font-medium text-[#191C21]/55">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
