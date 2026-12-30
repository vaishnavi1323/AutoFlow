import { useCallback, useRef } from 'react';

const MAX_TILT_DEG = 6;

/**
 * Pure CSS + rAF 60fps 3D perspective card with:
 * - max 6deg rotateX/rotateY tilt tracking the cursor
 * - strictly 1px cursor-tracking radial teal-to-amber border spotlight
 * - preserve-3d context so child elements with `translateZ(35px)` visibly float
 */
export function TiltSpotlightCard({ className = '', children }) {
  const cardRef = useRef(null);
  const rafRef = useRef(null);

  const handleMouseMove = useCallback((e) => {
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = (x / rect.width) * 2 - 1; // -1 .. 1
    const ny = (y / rect.height) * 2 - 1; // -1 .. 1

    const rotateY = nx * MAX_TILT_DEG;
    const rotateX = -ny * MAX_TILT_DEG;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.setProperty('--mx', `${x}px`);
      el.style.setProperty('--my', `${y}px`);
      el.style.setProperty('--spot-opacity', '1');
      el.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    const el = cardRef.current;
    if (!el) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.setProperty('--spot-opacity', '0');
      el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)';
    });
  }, []);

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`tilt-spotlight-card ${className}`}
    >
      <div className="tilt-spotlight-border" aria-hidden="true" />
      <div className="tilt-spotlight-inner">{children}</div>
    </div>
  );
}
