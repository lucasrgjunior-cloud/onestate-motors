import { useEffect, useState } from 'react';
import { Car, FileText } from 'lucide-react';
import { isSafeMediaUrl } from '../utils/security';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackKind?: 'car' | 'document';
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackKind = 'car',
  fallbackLabel,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = isSafeMediaUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1C1F27] to-[#12141A] text-[#7D8597] ${className}`}
        role="img"
        aria-label={alt}
      >
        {fallbackKind === 'document' ? (
          <FileText className="h-8 w-8 opacity-60" />
        ) : (
          <Car className="h-9 w-9 opacity-60" />
        )}
        <span className="px-4 text-center text-xs font-medium text-[#9CA3AF]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
