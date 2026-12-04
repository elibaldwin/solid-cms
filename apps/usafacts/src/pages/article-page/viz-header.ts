/**
 * As live's VizBannerHeaderTracker: while a grey viz banner shows, the header is grey too. Going down, the banner counts
 * once 150 px of it is in view; going up, from 150 px before it is. Without script the header stays grey on such a page,
 * as it is at load.
 */
export const VIZ_HEADER_SCRIPT = `(function () {
var banner = document.currentScript && document.currentScript.closest(".uf-viz-banner");
var header = document.querySelector(".uf-header");
if (!banner || !header) return;
var last = scrollY, down = true;
function set(active) { header.toggleAttribute("data-viz-away", !active); }
addEventListener("scroll", function () {
  var moved = scrollY - last;
  if (Math.abs(moved) > 1) down = moved > 0;
  last = scrollY;
  var box = banner.getBoundingClientRect(), view = innerHeight, margin = 150;
  set(down ? box.top < view - margin && box.bottom > margin : box.top < view + margin && box.bottom > -margin);
}, { passive: true });
var start = banner.getBoundingClientRect();
set(start.top < innerHeight && start.bottom > 0);
})();`;
