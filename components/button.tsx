import Link from "next/link";
import type { ComponentProps } from "react";

// Anek sits high in its line, so a little top padding centers the label.
const base =
  "inline-flex min-h-tap items-center justify-center gap-2 rounded-control px-4 pt-1 text-center text-body font-semibold transition-colors [&>svg]:-mt-1";

const looks = {
  solid: "bg-ink text-white hover:bg-ink/85 active:bg-ink/75",
  // Mixed with white, not see-through: on a dark sheet the label would vanish into what is behind it.
  outline:
    "border-[1.5px] border-ink bg-white text-ink enabled:hover:bg-[color-mix(in_srgb,var(--color-ink)_8%,var(--color-white))] enabled:active:bg-[color-mix(in_srgb,var(--color-ink)_16%,var(--color-white))] disabled:border-muted disabled:text-muted",
};

export const LinkButton = ({ className = "", ...props }: ComponentProps<typeof Link>) => (
  <Link className={`${base} ${looks.solid} ${className}`} {...props} />
);

export const SolidButton = ({ className = "", ...props }: ComponentProps<"button">) => (
  <button type="button" className={`${base} ${looks.solid} ${className}`} {...props} />
);

export const OutlineButton = ({ className = "", ...props }: ComponentProps<"button">) => (
  <button type="button" className={`${base} ${looks.outline} ${className}`} {...props} />
);
