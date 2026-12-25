import type { Picture } from "@/lib/alice";

/** A book illustration. The white paper of black line art takes on whatever color is behind it. */
export const LineArt = ({
  picture: { inColor, ...image },
  className = "",
  ...props
}: {
  picture: Picture;
  /** Empty when nearby text already says what the picture shows. */
  alt: string;
  lang?: string;
  className?: string;
  loading?: "lazy" | "eager";
}) => (
  // Files are already the right size, and must stay cacheable for offline reading.
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  <img {...image} {...props} className={`${inColor ? "" : "mix-blend-multiply"} ${className}`} />
);
