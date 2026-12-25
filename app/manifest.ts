import type { MetadataRoute } from "next";
import { SITE } from "@/lib/config/site";

export default function manifest(): MetadataRoute.Manifest {
  const icon = (size: number, purpose: "any" | "maskable") => ({
    src: `/icons/icon-${size}.png`,
    sizes: `${size}x${size}`,
    type: "image/png",
    purpose,
  });
  return {
    id: "/",
    name: SITE.name,
    short_name: SITE.name,
    description: SITE.tagline.en,
    start_url: "/",
    display: "standalone",
    background_color: SITE.color,
    theme_color: SITE.color,
    // The ears stay inside the circle that phones may cut the icon to.
    icons: [192, 512].flatMap((size) => [icon(size, "any"), icon(size, "maskable")]),
  };
}
