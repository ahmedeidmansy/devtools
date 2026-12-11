const assert = require('node:assert/strict');
const { audit } = require('../rag-evidence.js');
const source = '14 days. unopened only. no vouchers. proof of purchase.';
const chunks = '["14 days unopened only proof of","purchase","14 days"]';
const context = '14\n days, no vouchers';
const pins = '14 days\nunopened only\nno vouchers\nproof of purchase\nnot in source';
const measured = audit(source, chunks, context, pins).rows;
assert.deepEqual(measured.map(r => r.status), ['present','lost','finalOnly','notRetrieved','source']);
assert.deepEqual(measured[0].ranks, [1, 3]);
assert.deepEqual(measured[3].ranks, []); // never join adjacent retrieved chunks
assert.equal(audit(source, '[]', 'NOTHING', '14 days').rows[0].status, 'notRetrieved');
assert.equal(audit(source, '[1]', context, pins).error, 'chunks');
assert.equal(audit(source, '{"chunks":[]}', context, pins).error, 'chunks');
assert.equal(audit(source, chunks, context, '14 days\n14\t days').error, 'duplicates');
assert.equal(audit(source, chunks, context, 'NO VOUCHERS').rows[0].status, 'source');
assert.equal(audit(source, chunks, '', pins).error, 'required');
assert.equal(audit(source, chunks, context, 'x'.repeat(301)).error, 'size');
console.log('RAG evidence: stage classification, whitespace, case, rank attribution, separate chunk boundaries and validation passed.');
