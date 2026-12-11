/* Local-only, one job per worker. The caller can terminate expensive files. */
'use strict';
importScripts('devtools.js');
self.onmessage = async function (e) {
  var op = e.data.op, buffers = e.data.buffers, extra = e.data.extra, r;
  try {
    if (op === 'pdf') {
      importScripts('vendor/pdf-lib/pdf-lib.min.js');
      r = await OrthoDev.fileToolPdf(PDFLib, buffers, extra);
    } else {
      importScripts('vendor/fflate/fflate.js');
      if (op === 'zip') r = { bytes: OrthoDev.fileToolZip(fflate, buffers.map(function (b, i) { return { name: extra[i], bytes: b }; })) };
      else if (op === 'list') r = { list: OrthoDev.fileToolZipList(fflate, buffers[0]) };
      else if (op === 'extract') r = { bytes: OrthoDev.fileToolZipExtract(fflate, buffers[0], extra) };
      else throw Error('Unsupported operation');
    }
    self.postMessage(r, r.bytes ? [r.bytes.buffer] : []);
  } catch (err) { self.postMessage({ error: String(err.message || err) }); }
};
