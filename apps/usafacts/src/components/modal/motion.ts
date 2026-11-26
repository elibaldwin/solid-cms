/**
 * ANIM-3: where the browser can't keep a closing dialog drawn (no `overlay` transition: Safari and Firefox today), a
 * dialog's close (its close command, Escape or a press outside, a form with method "dialog") is held while the surface
 * takes its closed pose (data-closing, motion.css), then done. It does nothing where `overlay` is supported, holds no
 * values of its own (the time is the surface's computed transition), and without script the close is at once. A
 * popover's hiding can't be held, so a popover closes at once there. `window.ufMotionPolyfill` forces it on or off,
 * for the tests.
 */
export const MOTION_SCRIPT = `(function () {
var forced = window.ufMotionPolyfill;
if (forced === false || (forced !== true && window.CSS && CSS.supports("overlay", "auto"))) return;
var SURFACES = ".uf-modal, .uf-video-float, .uf-video-lightbox, .uf-search-dialog";
function seconds(list) {
  return list.split(",").map(function (each) { return parseFloat(each) * (each.trim().slice(-2) === "ms" ? 0.001 : 1) || 0; });
}
function holdFor(dialog) {
  var style = getComputedStyle(dialog), times = seconds(style.transitionDuration), delays = seconds(style.transitionDelay), most = 0;
  times.forEach(function (time, at) { most = Math.max(most, time + (delays[at % delays.length] || 0)); });
  return most * 1000;
}
function hold(event, dialog, value) {
  if (!dialog || !dialog.open || !dialog.matches(SURFACES)) return;
  event.preventDefault();
  if (dialog.hasAttribute("data-closing")) return;
  var wait = holdFor(dialog);
  if (!wait) return dialog.close(value);
  dialog.setAttribute("data-closing", "");
  setTimeout(function () {
    dialog.removeAttribute("data-closing");
    dialog.close(value);
  }, wait);
}
document.addEventListener("cancel", function (event) { hold(event, event.target); }, true);
document.addEventListener("command", function (event) { if (event.command === "close") hold(event, event.target); }, true);
document.addEventListener("submit", function (event) {
  var form = event.target;
  if (form.method === "dialog") hold(event, form.closest("dialog"), event.submitter ? event.submitter.value : undefined);
}, true);
})();`;
