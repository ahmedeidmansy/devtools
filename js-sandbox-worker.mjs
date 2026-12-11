import { newQuickJSWASMModuleFromVariant, variant } from './vendor/quickjs/quickjs.mjs';

// Only string inputs and capped string outputs cross this boundary. No host APIs,
// module loader, guest callbacks into the host, or persistence between runs.
const setup = `(() => {
  const str = String, stringify = JSON.stringify;
  const slice = Function.prototype.call.bind(String.prototype.slice);
  const isArray = Array.isArray, keys = Object.keys;
  const own = Object.getOwnPropertyDescriptor, proto = Object.getPrototypeOf;
  const objectProto = Object.prototype;
  const promiseProto = Promise.prototype;
  const dateProto = Date.prototype, dateIso = Function.prototype.call.bind(Date.prototype.toISOString);
  const join = Function.prototype.call.bind(Array.prototype.join);
  const is = Object.is, define = Object.defineProperty;
  let lines = [], count = 0, size = 0;
  function fmt(value, depth = 0) {
    switch (typeof value) {
      case 'string': return slice(value, 0, 2048) + (value.length > 2048 ? '…' : '');
      case 'undefined': return 'undefined';
      case 'bigint': return str(value) + 'n';
      case 'number': return is(value, -0) ? '-0' : str(value);
      case 'function': return '[Function]';
      case 'symbol': case 'boolean': return str(value);
    }
    if (value === null) return 'null';
    const arr = isArray(value);
    if (depth >= 3) return arr ? '[…]' : '{…}';
    const p = proto(value);
    if (p === promiseProto) return '[Promise: async jobs are not run]';
    if (p === dateProto) { try { return dateIso(value); } catch (_) { return '[Invalid Date]'; } }
    const names = arr ? null : keys(value), parts = [];
    if (!arr && p !== null && p !== objectProto && names.length === 0) return '[Object]';
    const len = arr ? (own(value, 'length') || {}).value : names.length;
    let chars = 0;
    for (let i = 0; i < len && i < 20 && chars < 2048; i++) {
      const k = arr ? str(i) : names[i], d = own(value, k);
      const item = (arr ? '' : stringify(slice(k, 0, 100)) + ': ') +
        (d && 'value' in d ? (typeof d.value === 'string' ? stringify(fmt(d.value)) : fmt(d.value, depth + 1)) : d ? '[Accessor]' : '[Empty]');
      define(parts, i, { value: slice(item, 0, 2048), configurable: true, enumerable: true });
      chars += item.length;
    }
    return (arr ? '[' : '{') + join(parts, ', ') + (len > parts.length ? ', …' : '') + (arr ? ']' : '}');
  }
  const log = (...args) => {
    if (count >= 100 || size >= 16384) return;
    let out = '';
    for (let i = 0; i < args.length && i < 20 && out.length < 2048; i++) out += (i ? ' ' : '') + fmt(args[i]);
    if (out.length > 2048) out = slice(out, 0, 2047) + "…";
    define(lines, count++, { value: out, configurable: true, enumerable: true });
    size += out.length + 1;
  };
  define(globalThis, 'console', { value: { log, info: log, warn: log, error: log, debug: log }, configurable: true });
  return [(value, error) => {
    if (error && value && typeof value === 'object') {
      const detail = own(value, 'message'), stack = own(value, 'stack');
      if (detail && typeof detail.value === 'string') return slice(detail.value +
        (stack && typeof stack.value === 'string' && stack.value ? '\\n' + stack.value : ''), 0, 4096);
    }
    return slice(typeof value === 'string' ? stringify(fmt(value)) : fmt(value), 0, 4096);
  }, () => slice(join(lines, '\\n'), 0, 16384) + (count >= 100 || size >= 16384 ? '\\n…' : '')];
})()`;

self.onmessage = async ({ data }) => {
  if (typeof data !== 'string' || data.length > 32768) return;
  let vm, runtime, fmt, drain, outcome;
  let timedOut = false;
  try {
    const engine = await newQuickJSWASMModuleFromVariant(variant);
    runtime = engine.newRuntime();
    runtime.setMemoryLimit(16 * 1024 * 1024);
    runtime.setMaxStackSize(256 * 1024);
    const deadline = performance.now() + 750;
    runtime.setInterruptHandler(() => timedOut = performance.now() >= deadline);
    vm = runtime.newContext();
    const helpers = vm.unwrapResult(vm.evalCode(setup, 'scratchpad-setup.js'));
    fmt = vm.getProp(helpers, 0);
    drain = vm.getProp(helpers, 1);
    helpers.dispose();
    const result = vm.evalCode(data, 'scratchpad.js', { type: 'global' });
    outcome = result.error || result.value;
    if (timedOut) { self.postMessage({ status: 'timeout' }); return; }
    function call(fn, ...args) {
      const r = vm.callFunction(fn, vm.undefined, args);
      if (r.error) { r.error.dispose(); return null; }
      try { return vm.getString(r.value); } finally { r.value.dispose(); }
    }
    const logs = call(drain) || '';
    if (result.error) {
      const summary = call(fmt, result.error, vm.true);
      self.postMessage(timedOut ? { status: 'timeout' } : { status: 'guest', logs, text: summary || '' });
    } else {
      const value = vm.typeof(result.value) === 'undefined' ? '' : call(fmt, result.value);
      self.postMessage(timedOut ? { status: 'timeout' } : { status: value === null ? 'format' : 'ok', logs, text: value || '' });
    }
  } catch (_) {
    self.postMessage({ status: timedOut ? 'timeout' : 'engine' });
  } finally {
    if (outcome) outcome.dispose();
    if (drain) drain.dispose();
    if (fmt) fmt.dispose();
    if (vm) vm.dispose();
    if (runtime) runtime.dispose();
    self.close();
  }
};
