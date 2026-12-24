import { SYMBOLS } from "@/lib/hamburg-design";
import type { Category } from "@/lib/hamburg";

// The same symbol the map draws, for use in the interface.
export default function Zeichen({ category, size = 18 }: { category: Category; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ color: `var(--cat-${category})`, flexShrink: 0 }}>
      <path d={SYMBOLS[category]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
