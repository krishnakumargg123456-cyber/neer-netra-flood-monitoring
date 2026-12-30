import React, { useEffect, useRef, useState } from 'react';

/**
 * Lightweight IntersectionObserver wrapper for smooth one-shot entrances.
 * Falls back immediately to visible if IntersectionObserver is unavailable
 * or user prefers reduced motion.
 */
export const ScrollReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}> = ({ children, className = '', delayMs = 0 }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return !('IntersectionObserver' in window);
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);

    // Safety fallback so nothing ever stays stuck hidden on tall/fast scrolls
    const fallbackTimer = window.setTimeout(() => setVisible(true), 1200);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [visible]);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: visible && delayMs ? `${delayMs}ms` : undefined }}
      className={`nn-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

/**
 * Smooth ease-out cubic animated numeric counter triggered on viewport entry.
 */
export const AnimatedCounter: React.FC<{
  target: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
  className?: string;
}> = ({ target, prefix = '', suffix = '', decimals = 0, durationMs = 1100, className = '' }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [value, setValue] = useState<number>(target);
  const startedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      setValue(target);
      return;
    }

    const startAnim = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        setValue(target * eased);
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          setValue(target);
        }
      };
      requestAnimationFrame(tick);
    };

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          startAnim();
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, [target, durationMs]);

  const formatted =
    decimals > 0
      ? value.toFixed(decimals)
      : Math.round(value).toLocaleString('en-IN');

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

/**
 * DPR-aware animated topographic hydro-contour canvas for dark command sections.
 * Renders drifting river elevation isolines and pulsing telemetry sensor pings
 * in subtle forest-teal hues matching NeerNetra's design language.
 */
export const HydroContourCanvas: React.FC<{
  className?: string;
  density?: number;
}> = ({ className = '', density = 7 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const pings = [
      { rx: 0.16, ry: 0.34, phase: 0.0, color: '56, 189, 248' },
      { rx: 0.42, ry: 0.62, phase: 0.38, color: '168, 209, 181' },
      { rx: 0.72, ry: 0.28, phase: 0.65, color: '252, 211, 77' },
      { rx: 0.85, ry: 0.68, phase: 0.19, color: '74, 222, 128' },
    ];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(rect.width, 1);
      height = Math.max(rect.height, 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (timeMs: number) => {
      const t = prefersReduced ? 0 : timeMs * 0.00045;
      ctx.clearRect(0, 0, width, height);

      // Gentle flowing river contour lines
      for (let i = 0; i < density; i++) {
        const yBase = (height / (density + 1)) * (i + 1);
        const amp = 14 + (i % 3) * 10;
        const alpha = 0.06 + (i % 2) * 0.04;

        ctx.beginPath();
        ctx.strokeStyle =
          i % 3 === 0
            ? `rgba(56, 189, 248, ${alpha})`
            : `rgba(168, 209, 181, ${alpha + 0.03})`;
        ctx.lineWidth = i % 3 === 0 ? 1.4 : 1;

        for (let x = 0; x <= width; x += 22) {
          const nx = x / width;
          const y =
            yBase +
            Math.sin(nx * 6.2 + t * 1.8 + i * 0.9) * amp +
            Math.cos(nx * 11.4 - t * 1.1 + i * 0.5) * (amp * 0.35);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Subtle glowing sensor beacon nodes
      pings.forEach((p) => {
        const px = p.rx * width;
        const py = p.ry * height;
        const cycle = (t * 0.9 + p.phase) % 1;
        const radius = 5 + cycle * 28;
        const ringAlpha = (1 - cycle) * 0.35;

        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${p.color}, ${ringAlpha})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, 0.72)`;
        ctx.fill();
      });

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [density]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
};
