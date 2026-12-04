import { bannerIconUrl, bannerTheme } from "../../design/theme";
import { imageOf } from "../../shared/anchor";

/** What a page in a list has to show for itself. */
export interface PagePictures {
  articleCardImage?: unknown;
  /** An answer's, an explainer's or an article's banner, whose icon stands in for a missing card image (THUMB-1). */
  pageBanner?: { pageBannerIcon?: unknown; pageBannerTheme?: unknown } | null;
  /** The share image, the last stand-in, as live's manual related cards use it. */
  seoImage?: unknown;
}

/**
 * What a card shows of its page (THUMB-1): its card image, else its banner's icon, drawn whole and in the color its
 * banner gives it (THUMB-4), else its share image.
 */
export function pictureOf(card: PagePictures) {
  const own = imageOf(card.articleCardImage);
  if (own) return { image: own, icon: false };
  const icon = imageOf(card.pageBanner?.pageBannerIcon);
  if (icon) return { image: { ...icon, url: bannerIconUrl(bannerTheme(card.pageBanner?.pageBannerTheme), icon.url) }, icon: true };
  const shared = imageOf(card.seoImage);
  return shared ? { image: shared, icon: false } : undefined;
}
