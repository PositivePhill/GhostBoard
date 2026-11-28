import { useId } from "react";

const BODY =
  "M12 2.5c-4.7 0-7.5 3.6-7.5 8.5v10.2l2.5-1.9 2.4 2 2.6-2 2.6 2 2.4-2 2.5 1.9V11c0-4.9-2.800-8.500-7.500-8.500z";

/** Line version for pills and buttons. Colour follows the text. */
export function GhostOutline({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d={BODY} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="9.3" cy="10.5" r="1.3" fill="currentColor" />
      <circle cx="14.7" cy="10.5" r="1.3" fill="currentColor" />
    </svg>
  );
}

/** The friendly glowing ghost beside the title. */
export function GhostMascot({ className }: { className?: string }) {
  // Unique per copy, so two ghosts on a page do not share a gradient id.
  const fill = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9fbff" />
          <stop offset="1" stopColor="#6fd6ee" />
        </linearGradient>
      </defs>
      <path d={BODY} fill={`url(#${fill})`} />
      <g className="gb-eyes">
        <ellipse cx="9.200" cy="10" rx="1.100" ry="1.400" fill="#07202b" />
        <ellipse cx="14.800" cy="10" rx="1.100" ry="1.400" fill="#07202b" />
      </g>
      <path
        d="M10.300 13.200q1.700 1.400 3.400 0"
        fill="none"
        stroke="#07202b"
        strokeWidth="0.900"
        strokeLinecap="round"
      />
    </svg>
  );
}
