'use strict';
importScripts('vendor/jsqr/jsQR.js','devtools.js');
self.onmessage=function(e){
  try { var d=e.data; self.postMessage({text:OrthoDev.localQrImage(d.rgba,d.width,d.height,jsQR)}); }
  catch(err) { self.postMessage({error:String(err.message||err)}); }
};
