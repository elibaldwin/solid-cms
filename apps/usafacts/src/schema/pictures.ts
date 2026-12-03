/**
 * What a card needs of a page to draw its picture (THUMB-1): its card image, else its banner's icon, else its share
 * image. Every list that draws a page's picture reads these, so none can leave one out (THUMB-2).
 */
export const CARD_PICTURE = { articleCardImage: true, seoImage: true } as const;
/** The banner, whose icon stands in for a missing card image, in its theme's color (THUMB-4), on the page types that have one. */
export const BANNER_PICTURE = { pageBanner: true } as const;
