import { useLayoutEffect, useState } from 'react';

// Never squeeze a grid below this - on short screens (or a grid far down a long page) the page
// scrolls to it instead, which beats a grid that only shows two rows.
const MIN_HEIGHT = 260;

/** The area whose scrolling moves this grid: a fixed-height panel marked `data-scroll-root`
 * (e.g. the Masters tab body) while it's actually scrollable, else the page itself. (Not "nearest
 * overflow:auto ancestor" - a content-sized wrapper with only overflow-x:auto also reports
 * overflow-y:auto, and fitting the grid to that would just shrink it to the minimum.) */
function findScrollRoot(el) {
  const marked = el.closest('[data-scroll-root]');
  if (marked) {
    const { overflowY } = getComputedStyle(marked);
    if (overflowY === 'auto' || overflowY === 'scroll') return marked;
  }
  return document.documentElement;
}

const px = (v) => parseFloat(v) || 0;

/** Space taken *below* `el` up to the bottom of `root`: content underneath it at each ancestor
 * level (pagination bar, page footer, ...) plus each ancestor's bottom padding/border. Ignores
 * flex "stretch" space (the layout growing a short page to 100vh) - that's room the grid may use. */
function spaceBelow(el, root) {
  let below = 0;
  for (let node = el; node && node !== root; node = node.parentElement) {
    const parent = node.parentElement;
    if (!parent) break;
    const nodeRect = node.getBoundingClientRect();
    let lowest = nodeRect.bottom + px(getComputedStyle(node).marginBottom);
    for (let sib = node.nextElementSibling; sib; sib = sib.nextElementSibling) {
      const st = getComputedStyle(sib);
      if (st.position === 'fixed' || st.position === 'absolute' || st.display === 'none') continue;
      const r = sib.getBoundingClientRect();
      // Only what's actually underneath - a side-by-side sibling (flex row / grid column) isn't.
      if (r.height === 0 || r.top < nodeRect.bottom - 1) continue;
      lowest = Math.max(lowest, r.bottom + px(st.marginBottom));
    }
    const ps = getComputedStyle(parent);
    below += lowest - nodeRect.bottom + px(ps.paddingBottom) + px(ps.borderBottomWidth);
  }
  return below;
}

function measure(el) {
  // Dialogs / drawers / popovers size to their content and scroll their own body - fitting the
  // grid to them would feed back into their height, so they keep their own scrolling.
  if (el.closest('.MuiDialog-root, .MuiDrawer-modal, .MuiPopover-root, [data-table-autoheight="off"]')) return null;
  const root = findScrollRoot(el);
  const isDoc = root === document.documentElement;
  const rect = el.getBoundingClientRect();
  const viewportHeight = isDoc ? window.innerHeight : root.clientHeight;
  const rootTop = isDoc ? 0 : root.getBoundingClientRect().top + root.clientTop;
  const scrollTop = isDoc ? window.scrollY : root.scrollTop;
  const top = rect.top - rootTop + scrollTop; // grid's offset from the top of the scroll root's content
  const available = viewportHeight - top - spaceBelow(el, root);
  return Math.max(MIN_HEIGHT, Math.floor(available));
}

/**
 * Fits a grid's scroll container to the screen space actually left for it, so a long list
 * scrolls inside the grid (header sticky, pagination + page chrome staying put) instead of
 * stretching the whole page. Returns a pixel max-height, or null when it shouldn't apply (inside
 * a dialog, or `enabled` false). Re-measures on window resize and whenever the page's layout
 * changes size (rows loading, a section collapsing, sidebar toggling, ...).
 */
export default function useAutoTableHeight(ref, enabled = true) {
  const [height, setHeight] = useState(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof ResizeObserver === 'undefined') {
      setHeight(null);
      return undefined;
    }
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setHeight(measure(el)));
    };
    setHeight(measure(el)); // synchronous first pass - no flash of a full-length page

    // What can move or resize the grid: anything beside it at each ancestor level (page header,
    // tabs, a filter bar that wraps/unwraps, an alert appearing, pagination, footer), plus the
    // scroll root and the page. Observing only <body> isn't enough - a page shorter than the
    // screen is held at 100vh by the layout, so <body> doesn't change size when the content above
    // the grid shrinks, and the grid would keep a stale (too short) height.
    const root = findScrollRoot(el);
    const resizeObserver = new ResizeObserver(update);
    const observeAround = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(document.body);
      if (root !== document.documentElement) resizeObserver.observe(root);
      for (let node = el; node && node !== root && node !== document.body; node = node.parentElement) {
        const parent = node.parentElement;
        if (!parent) break;
        for (const sib of parent.children) if (sib !== node) resizeObserver.observe(sib);
      }
    };
    observeAround();
    // Elements added/removed around the grid (an alert, the Clear filters button, a tab switch)
    // change the layout without resizing anything already observed - re-observe and re-measure.
    const mutationObserver = new MutationObserver(() => {
      observeAround();
      update();
    });
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      mutationObserver.observe(node, { childList: true });
    }
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [ref, enabled]);

  return height;
}
