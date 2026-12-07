const assert = require('assert');
const D = require('../devtools.js');

// JSON format/minify/validate
assert.deepStrictEqual(D.fmtJSON('{"a":1}').out, '{\n  "a": 1\n}');
assert.strictEqual(D.minJSON('{\n  "a": 1\n}').out, '{"a":1}');
assert.strictEqual(D.fmtJSON('{bad').ok, false);
assert.ok(D.fmtJSON('{bad').err.length > 0);
assert.strictEqual(D.fmtJSON('[1,2]').ok, true);

// Base64 UTF-8 round trips
assert.strictEqual(D.b64encode('hello'), 'aGVsbG8=');
assert.strictEqual(D.b64decode('aGVsbG8=').out, 'hello');
assert.strictEqual(D.b64decode(D.b64encode('مرحبا بالعالم')).out, 'مرحبا بالعالم');
assert.strictEqual(D.b64decode(D.b64encode('😀🦴')).out, '😀🦴');
assert.strictEqual(D.b64decode('%%%not-base64%%%').ok, false);
assert.strictEqual(D.b64decode('aGVsbG8').ok, false); // bad length

// URL encode/decode
assert.strictEqual(D.urlEncode('a b&c=د'), 'a%20b%26c%3D%D8%AF');
assert.strictEqual(D.urlDecode('a%20b%26c%3D%D8%AF').out, 'a b&c=د');
assert.strictEqual(D.urlDecode('%zz').ok, false);

// UUID v4: format, version nibble, uniqueness
const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const seen = new Set();
for (let i = 0; i < 2000; i++) { const u = D.uuid4(); assert.ok(re.test(u), u); seen.add(u); }
assert.strictEqual(seen.size, 2000);
// fixed-randomness determinism
assert.strictEqual(D.uuid4(Array(16).fill(0)), '00000000-0000-4000-8000-000000000000');
assert.strictEqual(D.uuid4(Array(16).fill(255)), 'ffffffff-ffff-4fff-bfff-ffffffffffff');

// Unix time, both directions, ms detection
const r = D.tsToDate(1700000000);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.iso, '2023-11-14T22:13:20.000Z');
assert.strictEqual(r.isMs, false);
assert.strictEqual(D.tsToDate(1700000000000).iso, '2023-11-14T22:13:20.000Z');
assert.strictEqual(D.tsToDate(1700000000000).isMs, true);
assert.strictEqual(D.tsToDate('abc').ok, false);
assert.strictEqual(D.dateToTs('2023-11-14T22:13:20Z').s, 1700000000);
assert.strictEqual(D.dateToTs('2023-11-14T22:13:20Z').ms, 1700000000000);
assert.strictEqual(D.dateToTs('not a date').ok, false);

console.log('devtools tests passed');
