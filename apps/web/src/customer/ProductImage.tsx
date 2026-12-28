import { useState } from 'react';
import { cn } from '../components/ui/cn';

export function ProductImage({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  const [err, setErr] = useState(false);
  if (!src || err) return <div className={cn('bg-gradient-to-br from-sand-200 to-sand-300 grid place-items-center text-sand-900/40 text-3xl', className)} aria-hidden>🍽️</div>;
  return <img src={src} alt={alt} loading="lazy" onError={() => setErr(true)} className={cn('object-cover', className)} />;
}
