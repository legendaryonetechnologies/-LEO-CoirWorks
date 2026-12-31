import { useState } from 'react';
import { BRANDING } from '../../domain/constants';
import { cn } from '../../lib/utils';

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: LogoProps) {
  const [src, setSrc] = useState<string>(BRANDING.localLogoPath);
  const [failed, setFailed] = useState(false);

  const handleError = () => {
    if (src === BRANDING.localLogoPath) {
      setSrc(BRANDING.officialLogoUrl);
    } else {
      setFailed(true);
    }
  };

  if (failed) {
    return (
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-coconut-700 font-bold text-cream-50 shadow-sm',
          className
        )}
        aria-label={BRANDING.companyName}
      >
        L1
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${BRANDING.companyName} logo`}
      onError={handleError}
      className={cn(
        'shrink-0 object-contain rounded-md bg-white/95 p-0.5',
        compact ? 'h-8 w-8' : 'h-9 w-9',
        className
      )}
    />
  );
}
