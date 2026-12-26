// Runs in the page before any app script. A string, because tsx wraps a nested
// named function in a `__name` helper that exists only in Node. It wraps
// `getCurrentTexture` rather than reading a mark back so that a build without
// marks measures the same way. Each mark lands on `window.__loadMarks` and, for
// the phone (where `Runtime.evaluate` hangs), on `console.debug('[loadmark]', key, ms)`.
export const LOAD_MARKS_SCRIPT = `
  const marks = (window.__loadMarks = {});
  const mark = (key, ms = performance.now()) => {
    if (marks[key] !== undefined) return;
    marks[key] = ms;
    console.debug('[loadmark]', key, ms);
  };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.name === 'first-contentful-paint') mark('fcp', entry.startTime);
    }
  }).observe({ type: 'paint', buffered: true });
  new MutationObserver(() => {
    if (document.getElementById('root')?.firstElementChild) mark('mounted');
    if (document.querySelector('[data-splash-primary]:not([disabled])')) mark('ctaReady');
  }).observe(document, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'],
  });
  if (typeof GPUCanvasContext !== 'undefined') {
    const original = GPUCanvasContext.prototype.getCurrentTexture;
    GPUCanvasContext.prototype.getCurrentTexture = function () {
      mark('firstFrame');
      return original.call(this);
    };
  }
  const poll = setInterval(() => {
    if (window.__cosmomap === undefined) return;
    clearInterval(poll);
    window.__cosmomap.ready.then(() => mark('loaded'));
  }, 50);
`;
