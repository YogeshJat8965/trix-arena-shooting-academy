import images from "@/content/images.generated.json";

export type PhotoKey = keyof typeof images;

type Props = {
  k: PhotoKey;
  /** `sizes` attribute: how wide the image renders. */
  sizes: string;
  className?: string;
  /** Override the manifest's object-position. */
  focus?: string;
  /** Above-the-fold images: eager load, high fetch priority. */
  priority?: boolean;
  /** Decorative images get an empty alt. */
  decorative?: boolean;
};

const srcset = (key: string, widths: readonly number[], ext: string) =>
  widths.map((w) => `/images/${key}-${w}.${ext} ${w}w`).join(", ");

/**
 * Graded photo from scripts/build-images.mjs: AVIF with WebP fallback, responsive widths,
 * blurred placeholder underneath while it loads. Fills its parent (object-fit: cover), so
 * the parent sets the size and aspect ratio.
 */
export function Photo({ k, sizes, className = "", focus, priority, decorative }: Props) {
  const img = images[k];
  const largest = img.widths[img.widths.length - 1];
  return (
    <picture>
      <source type="image/avif" srcSet={srcset(k, img.widths, "avif")} sizes={sizes} />
      <img
        src={`/images/${k}-${largest}.webp`}
        srcSet={srcset(k, img.widths, "webp")}
        sizes={sizes}
        width={img.width}
        height={img.height}
        alt={decorative ? "" : img.alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className={`h-full w-full object-cover ${className}`}
        style={{
          objectPosition: focus ?? img.focus,
          backgroundImage: `url(${img.lqip})`,
          backgroundSize: "cover",
          backgroundPosition: focus ?? img.focus,
        }}
      />
    </picture>
  );
}
