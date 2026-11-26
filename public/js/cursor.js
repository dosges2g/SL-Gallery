/* =========================================================
   Custom hand cursor (desktop only).
   The image lives in /img/cursor.svg — replace that file to change it.
   On anything clickable the hand grows a little; on text fields the
   normal text cursor comes back so people can see where they type.
   ========================================================= */
(function () {
  "use strict";
  if (!window.matchMedia || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  const SRC = "/img/cursor.svg";        // normal hand
  const GRAB_SRC = "/img/grabbing.svg";  // while dragging a folder or a photo
  const OPEN_SRC = "/img/grab.svg";      // over a photo in the grid (it can be dragged)
  const DRAGGABLE_PHOTO = ".masonry .tile";
  const CLICKABLE = 'a[href], button, [role="button"], label, select, summary, .tile, .drop, [data-act], [data-view]';
  const TEXT = 'input:not([type="file"]):not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]';

  const hand = document.createElement("div");
  hand.className = "hand";
  hand.setAttribute("aria-hidden", "true");
  const img = new Image();
  img.alt = "";
  img.decoding = "async";
  img.className = "hand__pointer";
  hand.appendChild(img);

  const grab = new Image();
  grab.alt = "";
  grab.decoding = "async";
  grab.className = "hand__grab";
  grab.onerror = () => grab.remove();     // no grabbing file → keep the normal hand
  grab.src = GRAB_SRC;
  hand.appendChild(grab);

  const open = new Image();
  open.alt = "";
  open.decoding = "async";
  open.className = "hand__open";
  open.onerror = () => open.remove();     // no grab file → keep the normal hand
  open.src = OPEN_SRC;
  hand.appendChild(open);

  // app.js puts .is-dragging on <body> while something is being dragged
  new MutationObserver(() => {
    hand.classList.toggle("is-grabbing", document.body.classList.contains("is-dragging") && grab.isConnected && grab.naturalWidth > 0);
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  let x = -100, y = -100, frame = 0;
  const place = () => { frame = 0; hand.style.transform = `translate3d(${x}px, ${y}px, 0)`; };

  // pointer events (not mouse events): they keep firing while something is
  // being dragged, so the hand follows the pointer the whole time
  function onMove(e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    x = e.clientX;
    y = e.clientY;
    if (!frame) frame = requestAnimationFrame(place);
    hand.classList.add("is-on");
    const t = e.target instanceof Element ? e.target : null;
    const overText = !!(t && t.closest(TEXT));
    const clickable = t && !overText && t.closest(CLICKABLE);
    hand.classList.toggle("is-text", overText);
    // over a photo (but not its heart / download buttons): open hand
    const overPhoto = !!(t && t.closest(DRAGGABLE_PHOTO) && !t.closest("button"));
    hand.classList.toggle("is-grab", overPhoto && open.isConnected && open.naturalWidth > 0);
    hand.classList.toggle("is-hover", !!clickable && !clickable.disabled && clickable.getAttribute("aria-disabled") !== "true");
  }

  // start only once the image is ready, so the cursor never disappears
  img.onload = () => {
    document.body.appendChild(hand);
    document.documentElement.classList.add("has-hand");
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") hand.classList.add("is-down"); });
    document.addEventListener("pointerup", () => hand.classList.remove("is-down"));
    document.addEventListener("pointercancel", () => hand.classList.remove("is-down"));
    document.addEventListener("mouseout", (e) => { if (!e.relatedTarget) hand.classList.remove("is-on"); });
    window.addEventListener("blur", () => hand.classList.remove("is-on"));
  };
  img.src = SRC;
})();