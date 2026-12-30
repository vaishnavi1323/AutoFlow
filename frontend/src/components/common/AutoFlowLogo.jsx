import { motion } from 'framer-motion';

export function AutoFlowLogo({ size = 'md', showBadge = false, className = '' }) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-[15px]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <motion.span
        whileHover={{ rotate: 12, scale: 1.06 }}
        transition={{ type: 'spring', stiffness: 360, damping: 20 }}
        className={`relative flex ${iconSize} shrink-0 items-center justify-center rounded-lg border border-af-border-strong bg-af-petroleum text-af-accent`}
      >
        <svg viewBox="0 0 28 28" className="h-[62%] w-[62%]" fill="none" aria-hidden="true">
          <path
            d="M14 4L23.5 23h-4l-2-4.2h-7L8.5 23h-4L14 4Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="14" cy="14" r="2.2" fill="var(--af-copper)" />
        </svg>
      </motion.span>
      <span className="inline-flex items-baseline gap-1.5">
        <span className={`font-display font-bold tracking-tight text-af-text ${textSize}`}>
          AutoFlow
        </span>
        {showBadge && (
          <span className="rounded border border-af-border bg-af-elevated px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-af-accent">
            OS 1.1
          </span>
        )}
      </span>
    </span>
  );
}
