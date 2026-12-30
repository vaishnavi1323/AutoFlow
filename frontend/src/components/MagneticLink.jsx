import { useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';

const MAX_PULL_PX = 4;

/**
 * Lightweight 60fps magnetic CTA wrapper that pulls 3–4px toward the cursor
 * with a soft electric amber shadow on hover.
 */
export function MagneticLink({ to, className = '', children, ...props }) {
  const ref = useRef(null);
  const rafRef = useRef(null);

  const handleMouseMove = useCallback((e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const pullX = Math.max(-1, Math.min(1, dx)) * MAX_PULL_PX;
    const pullY = Math.max(-1, Math.min(1, dy)) * MAX_PULL_PX;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.transform = `translate3d(${pullX.toFixed(2)}px, ${pullY.toFixed(2)}px, 0)`;
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.transform = 'translate3d(0px, 0px, 0)';
    });
  }, []);

  return (
    <Link
      ref={ref}
      to={to}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`magnetic-cta ${className}`}
      {...props}
    >
      {children}
    </Link>
  );
}
