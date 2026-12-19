import assert from 'node:assert/strict';
import { Bench } from 'tinybench';
import { withCodSpeed } from '@codspeed/tinybench-plugin';
import tools from '../devtools.js';

const rows = Array.from({ length: 1000 }, (_, i) => ({
  id: i,
  label: `item ${i}`,
  price: (i % 1000) / 100,
  enabled: i % 2 === 0,
}));
const json = JSON.stringify(rows);
const csv = ['id,label,price,enabled', ...rows.map(({ id, label, price, enabled }) =>
  `${id},"${label}, extra",${price},${enabled}`)].join('\n');
const before = rows.map(({ label }) => label).join('\n');
const after = rows.map(({ id, label }) => id % 50 === 0 ? `changed ${id}` : label).join('\n');

// Fail before benchmarking if a workload is no longer exercising a successful path.
assert.equal(JSON.parse(tools.fmtJSON(json).out).length, 1000);
assert.equal(tools.csvToJSON(csv).json[999].label, 'item 999, extra');
const diff = tools.diffRows(before, after);
assert.equal(diff.ok, true);
assert.equal(diff.adds, 20);
assert.equal(diff.dels, 20);

const bench = withCodSpeed(new Bench({ time: 250 }));
bench
  .add('format JSON with 1000 records', () => { tools.fmtJSON(json); })
  .add('parse CSV with 1000 quoted records', () => { tools.csvToJSON(csv); })
  .add('diff 1000 lines with 20 replacements', () => { tools.diffRows(before, after); });

await bench.run();
console.table(bench.table());
