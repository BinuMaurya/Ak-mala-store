import React, { useState } from 'react';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  placeholderSrc?: string;
  className?: string;
}

export const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt,
  placeholderSrc,
  className = '',
  ...props
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-black/40 ${className}`}>
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 bg-gradient-to-r from-white/[0.03] via-amber-500/[0.08] to-white/[0.03] animate-pulse" />
      )}
      {!hasError && (
        <img
          src={src || placeholderSrc}
          alt={alt}
          onLoad={() => setIsLoaded(true)}
          onError={() => setHasError(true)}
          loading="lazy"
          decoding="async"
          className={`w-full h-full object-cover transition-all duration-500 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          {...props}
        />
      )}
      {hasError && placeholderSrc && (
        <img src={placeholderSrc} alt={alt} className="absolute inset-0 w-full h-full object-cover" />
      )}
      {hasError && !placeholderSrc && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center bg-gray-900 text-gray-500">
          <span className="text-xl mb-1">🌸</span>
          <span className="text-[10px] text-amber-300/80 font-medium">Image unavailable</span>
        </div>
      )}
    </div>
  );
};
