import { useState } from "react";
import fallback from "@/assets/food/d-fallback.asset.json";

export const FALLBACK_FOOD_IMAGE = fallback.url;

export function FoodImage({ src, alt, className }: { src?: string | null; alt: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <img
      src={!src || broken ? FALLBACK_FOOD_IMAGE : src}
      alt={alt}
      loading="lazy"
      onError={() => setBroken(true)}
      className={`object-cover ${className ?? ""}`}
    />
  );
}
