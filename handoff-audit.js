/* Literal evidence audit for copied handoffs. No storage or network. */
(function (root) {
  'use strict';
  const MAX_TEXT = 250000, MAX_PINS = 40, MAX_PIN = 300;
  function lines(text) { return text.split(/\r\n|\n|\r/); }
  function inspect(haystack, pin) {
    let exact = 0, inline = 0, exactLines = [], inlineLines = [];
    for (let i = 0; i < haystack.length; i++) {
      const line = haystack[i];
      if (line === pin) { exact++; if (exactLines.length < 5) exactLines.push(i + 1); }
      else if (line.includes(pin)) { inline++; if (inlineLines.length < 5) inlineLines.push(i + 1); }
    }
    return { exact, inline, exactLines, inlineLines };
  }
  function audit(original, handoff, pinText) {
    if ([original, handoff, pinText].some(s => typeof s !== 'string' || s.length > MAX_TEXT)) return { error: 'size' };
    if (!original.trim() || !handoff.trim() || !pinText.trim()) return { error: 'required' };
    const pins = lines(pinText).map(s => s.trim()).filter(Boolean);
    if (pins.length > MAX_PINS || pins.some(s => s.length > MAX_PIN)) return { error: 'pinLimit' };
    if (new Set(pins).size !== pins.length) return { error: 'duplicates' };
    const src = lines(original).map(s => s.trim()), dst = lines(handoff).map(s => s.trim());
    const counts = { exact: 0, inline: 0, missing: 0, unverified: 0 };
    const rows = pins.map(pin => {
      const source = inspect(src, pin), target = inspect(dst, pin);
      const status = !source.exact && !source.inline ? 'unverified' : target.exact ? 'exact' : target.inline ? 'inline' : 'missing';
      counts[status]++;
      return { pin, status, source, target };
    });
    return { counts, rows };
  }
  function report(result) {
    return {
      format: 'handoff-audit/1',
      counts: result.counts,
      pins: result.rows.map(({ status, source, target }, i) => ({ pin: i + 1, status, source, handoff: target }))
    };
  }
  const api = { audit, report, MAX_TEXT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DevHandoff = api;
})(typeof window === 'undefined' ? globalThis : window);
