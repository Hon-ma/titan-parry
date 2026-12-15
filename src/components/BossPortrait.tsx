import { useEffect, useRef, useState } from 'react';

interface BossPortraitProps {
  src?: string;
  alt: string;
  accentColor: string;
  revealed: boolean;
}

export function BossPortrait({ src, alt, accentColor, revealed }: BossPortraitProps) {
  const silhouetteCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [silhouetteReady, setSilhouetteReady] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setSilhouetteReady(false);
  }, [src]);

  useEffect(() => {
    if (!src || revealed) return;
    let cancelled = false;
    const img = new Image();
    img.src = src;

    img.onload = () => {
      if (cancelled) return;
      const canvas = silhouetteCanvasRef.current;
      if (!canvas) return;
      const size = 200;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);

      const imageData = ctx.getImageData(0, 0, size, size);
      const data = imageData.data;

      // Sample 4 corners to detect the dark void background floor accurately
      const cornerOffsets = [
        0,
        (size - 1) * 4,
        (size - 1) * size * 4,
        ((size - 1) * size + (size - 1)) * 4,
      ];
      let cornerLum = 0;
      for (const idx of cornerOffsets) {
        const lum = Math.max(data[idx], data[idx + 1], data[idx + 2]);
        if (lum > cornerLum) cornerLum = lum;
      }
      const threshold = Math.max(30, cornerLum + 18);

      for (let y = 0; y < size; y++) {
        const ny = (y / (size - 1)) * 2 - 1;
        for (let x = 0; x < size; x++) {
          const nx = (x / (size - 1)) * 2 - 1;
          const dist = Math.hypot(nx, ny);
          const idx = (y * size + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          const peak = Math.max(r, g, b);
          const avg = (r + g + b) / 3;
          const lum = peak * 0.65 + avg * 0.35;

          // Trim faint atmospheric haze near the outermost edges
          const localThreshold = dist > 0.88 ? threshold + (dist - 0.88) * 160 : threshold;

          if (lum <= localThreshold) {
            data[idx + 3] = 0;
          } else {
            const alpha = Math.min(255, Math.round(((lum - localThreshold) / 28) * 255));
            data[idx] = 5;
            data[idx + 1] = 8;
            data[idx + 2] = 15;
            data[idx + 3] = alpha;
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      setSilhouetteReady(true);
    };

    img.onerror = () => {
      if (!cancelled) setImgFailed(true);
    };

    return () => {
      cancelled = true;
    };
  }, [src, revealed]);

  return (
    <div
      className="relative w-[140px] h-[140px] mx-auto rounded-sm overflow-hidden border border-white/15 bg-[#050811] flex items-center justify-center shrink-0"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 54%, ${accentColor}26 0%, #050811 74%)`,
      }}
    >
      {!src || imgFailed ? (
        <svg viewBox="0 0 80 80" className="w-16 h-16 opacity-60" aria-hidden="true">
          <polygon
            points="40,10 66,30 56,66 24,66 14,30"
            fill="#070b14"
            stroke={accentColor}
            strokeWidth="2"
          />
          <circle cx="40" cy="40" r="9" fill={accentColor} fillOpacity="0.35" />
        </svg>
      ) : revealed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-opacity duration-300"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <>
          <canvas
            ref={silhouetteCanvasRef}
            aria-label={`${alt}（未確認シルエット）`}
            className={`w-full h-full object-contain transition-opacity duration-200 ${
              silhouetteReady ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              filter: `drop-shadow(0 0 8px ${accentColor}70)`,
            }}
          />
          {!silhouetteReady && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className="w-16 h-20 rounded-sm opacity-45"
                style={{
                  background: `radial-gradient(circle, ${accentColor}40, transparent 70%)`,
                }}
              />
            </div>
          )}
        </>
      )}

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          boxShadow: 'inset 0 0 22px rgba(4, 6, 12, 0.78)',
        }}
      />
    </div>
  );
}
