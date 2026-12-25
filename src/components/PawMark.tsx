// The sage "checked" paw (docs/04 §1): 14px custom SVG.
export function PawMark({ className = "", title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="14"
      height="14"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <g fill="currentColor">
        <ellipse cx="16" cy="21" rx="7" ry="6" />
        <ellipse cx="7.5" cy="13.5" rx="3" ry="3.8" />
        <ellipse cx="13" cy="8.5" rx="3" ry="3.8" />
        <ellipse cx="19" cy="8.5" rx="3" ry="3.8" />
        <ellipse cx="24.5" cy="13.5" rx="3" ry="3.8" />
      </g>
    </svg>
  );
}
