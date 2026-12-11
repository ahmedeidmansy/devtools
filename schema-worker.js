'use strict';
importScripts('devtools.js');
self.onmessage = function (e) {
  self.postMessage(self.OrthoDev.jsonSchemaValidate(e.data[0], e.data[1]));
};
