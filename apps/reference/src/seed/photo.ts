/**
 * The demo's one photograph is drawn here and rendered to a JPEG when the database is seeded, so the repository
 * holds no binary and the picture is the project's own.
 */
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f4e5f"/><stop offset="0.55" stop-color="#e8a87c"/><stop offset="0.62" stop-color="#f6d6ad"/></linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98a6a"/><stop offset="1" stop-color="#16323d"/></linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff4d6" stop-opacity="0.9"/><stop offset="1" stop-color="#fff4d6" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1600" height="620" fill="url(#sky)"/>
  <circle cx="480" cy="600" r="260" fill="url(#glow)"/>
  <circle cx="480" cy="600" r="70" fill="#fff1c9"/>
  <path d="M0 620 L260 470 L420 560 L640 430 L900 590 L1180 500 L1600 610 L1600 620 Z" fill="#274653"/>
  <rect y="620" width="1600" height="380" fill="url(#sea)"/>
  <rect x="440" y="640" width="80" height="330" fill="#fff1c9" opacity="0.35"/>
  <path d="M1180 700 l150 0 l-22 46 l-106 0 Z" fill="#12252d"/>
  <path d="M1252 700 l0 -150 l70 150 Z" fill="#f3f0e8"/>
  <path d="M250 780 l110 0 l-16 34 l-78 0 Z" fill="#12252d"/>
  <path d="M302 780 l0 -100 l46 100 Z" fill="#f3f0e8"/>
</svg>`;

export async function demoPhoto(): Promise<Uint8Array> {
  const sharp = (await import("sharp")).default;
  return new Uint8Array(await sharp(Buffer.from(svg)).resize(1600, 1000).jpeg({ quality: 82 }).toBuffer());
}
