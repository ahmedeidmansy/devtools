/* Compare exact evidence at three user-supplied snapshots. No network or storage. */
(function (root) {
  'use strict';
  const MAX = 250000, LIMIT = 40;
  function clean(text) { return text.replace(/\s+/g, ' ').trim(); }
  function audit(source, rawChunks, context, rawPins) {
    if ([source, rawChunks, context, rawPins].some(s => typeof s !== 'string' || s.length > MAX)) return { error: 'size' };
    if (!source.trim() || !rawChunks.trim() || !context.trim() || !rawPins.trim()) return { error: 'required' };
    let chunks;
    try { chunks = JSON.parse(rawChunks); } catch (_) { return { error: 'chunks' }; }
    if (!Array.isArray(chunks) || chunks.length > 200 || chunks.some(c => typeof c !== 'string')) return { error: 'chunks' };
    const pins = rawPins.split(/\r\n|\r|\n/).map(clean).filter(Boolean);
    if (pins.length > LIMIT || pins.some(p => p.length > 300)) return { error: 'size' };
    if (new Set(pins).size !== pins.length) return { error: 'duplicates' };
    const original = clean(source), final = clean(context), normalized = chunks.map(clean);
    return { rows: pins.map(pin => {
      const ranks = [];
      normalized.forEach((chunk, i) => { if (chunk.includes(pin)) ranks.push(i + 1); });
      const inSource = original.includes(pin), inFinal = final.includes(pin);
      const status = !inSource ? 'source' : !ranks.length ? (inFinal ? 'finalOnly' : 'notRetrieved') : (inFinal ? 'present' : 'lost');
      return { pin, status, ranks };
    }) };
  }
  // The handoff audit checks each line literally, unlike the whitespace-normalized RAG audit.
  function handoffPins(context, rows) {
    const contextLines = context.split(/\r\n|\r|\n/);
    return rows.map(row => row.pin).filter(pin => contextLines.some(line => line.includes(pin)));
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { audit, handoffPins };
  else root.DevRagEvidence = { audit, handoffPins, MAX };
})(typeof window === 'undefined' ? globalThis : window);
