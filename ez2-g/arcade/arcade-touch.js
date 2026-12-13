/* Shared iPad/iPhone guard. Games still own pointer capture, gestures, and input state. */
(() => {
  'use strict';
  const cfg = document.currentScript?.dataset || {};
  const editable = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[data-arcade-copy]';
  const asElement = t => t?.nodeType === 1 ? t : t?.parentElement;
  const matches = (t, selector) => Boolean(selector && asElement(t)?.closest(selector));
  const isEditable = t => matches(t, editable);
  const drag = cfg.drag || '';
  const strong = cfg.strong || '';
  const marked = [drag, strong].filter(Boolean).join(',');
  if (marked) for (const el of document.querySelectorAll(marked)) el.setAttribute('data-arcade-drag', '');
  document.documentElement.classList.add('arcade-touch-page');

  for (const type of ['selectstart','contextmenu','dragstart']) {
    document.addEventListener(type, event => {
      if (!isEditable(event.target) && event.cancelable) event.preventDefault();
    }, true);
  }

  // A touch sequence keeps the initiating target even when the finger leaves
  // it. Only opt-in, pointer-driven surfaces suppress touchstart: click-based
  // buttons, puzzle tap selection, sliders and text fields must keep working.
  const isControl = (event, selector) => matches(event.target, selector) ||
    Array.from(event.changedTouches || []).some(t => matches(t.target, selector));
  const nonPassive = {capture:true, passive:false};
  for (const type of ['touchstart','touchmove']) {
    document.addEventListener(type, event => {
      if (isEditable(event.target)) return;
      const selector = type === 'touchstart' ? strong : marked;
      if (event.cancelable && isControl(event, selector)) event.preventDefault();
    }, nonPassive);
  }

  // Some WKWebView builds can create a selection after a captured pointer
  // passes over the footer. Never clear selection involving an editable field.
  const removeUnwantedSelection = () => {
    const selection = window.getSelection?.();
    if (selection && !selection.isCollapsed && !isEditable(document.activeElement) &&
        !isEditable(selection.anchorNode) && !isEditable(selection.focusNode)) selection.removeAllRanges();
  };
  document.addEventListener('selectionchange', removeUnwantedSelection);
})();
