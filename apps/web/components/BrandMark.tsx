import Image from "next/image";
import { brandPublic } from "@/lib/brand";

type BrandMarkProps = {
  /** Rendered size of the circular mark in px. */
  size?: number;
  /** Show the "ReWorth" wordmark next to the mark. */
  withName?: boolean;
  /** Classes for the wordmark text; defaults to the page-header style. */
  nameClassName?: string;
  className?: string;
  /** Load eagerly — set for above-the-fold headers. */
  priority?: boolean;
  /** Sit the mark on a white disc so the navy reads on dark backgrounds. */
  onDark?: boolean;
};

/**
 * ReWorth logo lockup (mark + optional wordmark) used in every header.
 * Change the asset in `brandPublic.mark` to rebrand everywhere at once.
 */
export function BrandMark({
  size = 32,
  withName = true,
  nameClassName = "text-xl font-semibold tracking-tight",
  className = "",
  priority = false,
  onDark = false,
}: BrandMarkProps) {
  const inset = onDark ? Math.round(size * 0.12) : 0;
  const mark = (
    <Image
      src={brandPublic.mark}
      alt={withName ? "" : "ReWorth"}
      width={size - inset * 2}
      height={size - inset * 2}
      priority={priority}
      style={{ width: size - inset * 2, height: size - inset * 2, flexShrink: 0 }}
    />
  );
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 ${className}`.trim()}>
      {onDark ? (
        <span
          style={{
            display: "inline-grid",
            placeItems: "center",
            width: size,
            height: size,
            borderRadius: 999,
            background: "#fff",
            flexShrink: 0,
          }}
        >
          {mark}
        </span>
      ) : (
        mark
      )}
      {withName ? <span className={nameClassName}>ReWorth</span> : null}
    </span>
  );
}
