import { useState } from 'react';
import { Package } from 'lucide-react';

export default function ImageWithFallback({ src, alt, fallbackTitle, className = '', style = {} }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={`ck-img-fallback ${className}`} style={style} role="img" aria-label={alt || fallbackTitle || 'CampusKit item'}>
        <Package size={28} strokeWidth={1.6} />
        <span>{fallbackTitle || alt || 'CampusKit'}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || 'CampusKit item'}
      referrerPolicy="no-referrer"
      className={className}
      style={style}
      onError={() => setFailed(true)}
    />
  );
}
