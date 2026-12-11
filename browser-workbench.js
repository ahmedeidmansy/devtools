(function () {
  'use strict';
  var samples = {
    js: "const prices = [12.5, 8, 4.5];\nconsole.log('Items:', prices.length);\n({ count: prices.length, total: prices.reduce((a, b) => a + b, 0) });",
    sql: 'SELECT p.name, COUNT(t.id) AS tasks, SUM(t.done) AS completed\nFROM projects AS p JOIN tasks AS t ON t.project_id = p.id\nGROUP BY p.id, p.name ORDER BY p.id;',
    schema: 'SELECT type, name, sql FROM sqlite_schema\nWHERE sql IS NOT NULL AND name NOT GLOB \'sqlite_*\'\nORDER BY type, name;'
  };
  function addScratch(wrap, el, T) {
    var worker = null, timer;
    var input = el('textarea', { id: 'wb-js-input', class: 'dt wb-code', 'aria-label': T.wbJsInput, maxlength: '32768', dir: 'ltr', spellcheck: 'false' });
    var out = el('div', { id: 'wb-js-result', class: 'dtout wb-output', 'aria-live': 'polite', dir: 'auto' });
    function btn(id, text, fn) { return el('button', { id: id, type: 'button', text: text, onclick: fn }); }
    function show(text, error) { out.textContent = text; out.classList.toggle('err', !!error); }
    function end(text, error) {
      clearTimeout(timer);
      if (worker) worker.terminate();
      worker = null; go.disabled = false; stop.disabled = true;
      show(text, error);
    }
    function execute() {
      if (worker) return;
      var source = input.value;
      if (!source.trim()) { show(T.wbJsEmpty, true); return; }
      if (source.length > 32768) { show(T.wbJsSize, true); return; }
      go.disabled = true; stop.disabled = false;
      show(T.wbRunning);
      try {
        worker = new Worker('js-sandbox-worker.mjs', { type: 'module' });
        worker.onmessage = function (e) {
          var r = e.data, bits = [];
          if (r.status === 'timeout') { end(T.wbJsTimeout, true); return; }
          if (r.status === 'engine') { end(T.wbEngine, true); return; }
          if (r.logs) bits.push(T.wbLog + '\n' + r.logs);
          if (r.status === 'format') bits.push(T.wbFormat);
          else if (r.status === 'guest') bits.push(T.wbError + '\n' + (r.text || T.wbFormat));
          else if (r.text) bits.push(T.wbResult + '\n' + r.text);
          end(bits.join('\n\n') || T.wbNoOutput, r.status !== 'ok');
        };
        worker.onerror = function (e) { e.preventDefault(); end(T.wbEngine, true); };
        timer = setTimeout(function () { end(T.wbJsTimeout, true); }, 5000);
        worker.postMessage(source);
      } catch (_) { end(T.wbEngine, true); }
    }
    input.value = samples.js;
    var go = btn('wb-js-run', T.wbRunJs, execute);
    var stop = btn('wb-js-stop', T.wbStop, function () { end(T.wbStopped); }); stop.disabled = true;
    input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); execute(); } });
    [el('h2', { text: T.wbJs }), el('p', { class: 'muted', text: T.wbJsDesc }), input,
      el('div', { class: 'dtrow' }, [go, stop]), out].forEach(function (n) { wrap.appendChild(n); });
    return function () { if (worker) end(''); };
  }

  function addSql(wrap, el, T) {
    var MAX_FILE = 32 * 1024 * 1024, worker = null, busy = false, ready = false, dirty = false, timer, ticket = 0;
    function btn(id, text, fn) { return el('button', { id: id, type: 'button', text: text, onclick: fn }); }
    var file = el('input', { id: 'wb-sql-file', class: 'wb-pick-input', type: 'file', accept: '.sqlite,.sqlite3,.db,.db3,application/vnd.sqlite3,application/octet-stream', 'aria-label': T.wbOpen });
    var query = el('textarea', { id: 'wb-sql-input', class: 'dt wb-code', 'aria-label': T.wbSqlInput, maxlength: '65536', dir: 'ltr', spellcheck: 'false' });
    query.value = samples.schema;
    var info = el('div', { id: 'wb-sql-info', class: 'muted', 'aria-live': 'polite' });
    var status = el('p', { id: 'wb-sql-status', class: 'muted', role: 'status' });
    var results = el('div', { id: 'wb-sql-results' });
    function say(text, error) { status.textContent = text; status.classList.toggle('wb-error', !!error); }
    function state(active) {
      busy = active;
      file.disabled = empty.disabled = sample.disabled = active;
      go.disabled = plan.disabled = active || !ready;
      download.disabled = active || !ready;
      stop.disabled = !active;
    }
    function halt(text) {
      ++ticket; clearTimeout(timer);
      if (worker) worker.terminate();
      worker = null; ready = false; dirty = false; window.removeEventListener('beforeunload', warnUnload); info.textContent = ''; results.textContent = '';
      state(false); say(text, !!text);
    }
    function warnUnload(e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } }
    function markDirty(value) { dirty = value; if (value) window.addEventListener('beforeunload', warnUnload); else window.removeEventListener('beforeunload', warnUnload); }
    function confirmReplace() { return !dirty || window.confirm(T.wbReplace); }
    function schema(list, version) {
      if (version) info.dataset.sqliteVersion = version;
      var labels = list.slice(0, 50).map(function (r) { return r[0]; });
      info.textContent = 'SQLite ' + (info.dataset.sqliteVersion || '') + ' · ' + T.wbTables + ' ' + (labels.join(', ') || T.wbNoTables) + (list.length > 50 ? ', …' : '');
    }
    function send(m, done, alreadyBusy) {
      if (busy && !alreadyBusy) return;
      state(true); say(T.wbRunning);
      try {
        if (!worker) {
          worker = new Worker('sqlite-workbench-worker.js');
          worker.onerror = function (e) { e.preventDefault(); halt(T.wbSqlEngine); };
        }
        worker.onmessage = function (e) {
          clearTimeout(timer); state(false);
          var r = e.data;
          if (r.kind) {
            var text = { fileSize: T.wbFileSize, fileFormat: T.wbFileFormat, fileMode: T.wbFileMode, noDb: T.wbNoDb, emptySql: T.wbEmptySql, sqlSize: T.wbSqlSize, planSelect: T.wbPlanSelect }[r.kind];
            say(text || (r.error ? T.wbError + ' ' + r.error : T.wbEngine), true);
          } else { done(r); }
        };
        timer = setTimeout(function () { halt(T.wbSqlTimeout); }, 6000);
        worker.postMessage(m, m.bytes ? [m.bytes] : []);
      } catch (_) { halt(T.wbSqlEngine); }
    }
    function opened(r, example) {
      ready = true; markDirty(false); state(false); schema(r.schema, r.version);
      results.textContent = ''; if (example) query.value = samples.sql; else query.value = samples.schema;
      say(T.wbOpened);
    }
    function pick(isSample) {
      if (!confirmReplace()) return;
      send({ op: 'open', sample: isSample }, function (r) { opened(r, isSample); });
    }
    file.addEventListener('change', function () {
      var f = file.files && file.files[0]; file.value = '';
      if (!f || busy || !confirmReplace()) return;
      if (f.size < 100 || f.size > MAX_FILE) { say(T.wbFileSize, true); return; }
      var id = ++ticket; state(true); say(T.wbRunning);
      f.arrayBuffer().then(function (bytes) {
        if (id !== ticket) return;
        send({ op: 'open', bytes: bytes }, function (r) { opened(r, false); }, true);
      }, function () { if (id === ticket) { state(false); say(T.wbFileRead, true); } });
    });
    function save(name, data, mime) {
      var href = URL.createObjectURL(new Blob([data], { type: mime }));
      var a = el('a', { href: href, download: name }); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(href); }, 2000);
    }
    function csvSet(set) {
      function str(s, isText) {
        if (s === null) return '';
        // Spreadsheet formula starts are neutralized only for textual values, not numeric SQLite cells.
        if (isText && /^(?:[\s\uFEFF]*[=+\-@]|[\t\r\n])/u.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return [set.cols.map(function (s) { return str(s, true); }).join(',')].concat(set.rows.map(function (row, i) {
        return row.map(function (s, j) { return str(s, set.texts[i][j]); }).join(',');
      })).join('\r\n') + '\r\n';
    }
    function render(r, op) {
      schema(r.schema);
      if (r.failed) { say(T.wbError + ' ' + r.error + ' ' + T.wbPartial, true); return; }
      say(op === 'plan' ? T.wbPlan : T.wbStatements.replace('{n}', r.count) + (r.omitted ? ' ' + T.wbOmitted.replace('{n}', r.omitted) : ''));
      r.sets.forEach(function (set) {
        var tbl = el('table', { class: 'dtq wb-table', 'aria-label': T.wbSet.replace('{n}', set.number) }), hd = el('tr'), tbody = el('tbody');
        set.cols.forEach(function (c) { hd.appendChild(el('th', { scope: 'col', text: c })); });
        tbl.appendChild(el('thead', {}, [hd]));
        set.rows.forEach(function (row) {
          var tr = el('tr'); row.forEach(function (v) { tr.appendChild(el('td', { text: v === null ? 'NULL' : v })); }); tbody.appendChild(tr);
        });
        tbl.appendChild(tbody);
        results.appendChild(el('div', { class: 'wb-sql-set' }, [
          el('h3', { text: T.wbSet.replace('{n}', set.number) }),
          el('p', { class: 'muted', text: T.wbRows.replace('{n}', set.rows.length).replace('{total}', set.total) + (set.cellsCut ? ' ' + T.wbCellsCut : '') }),
          el('div', { class: 'wb-scroll', dir: 'ltr', tabindex: '0', role: 'region', 'aria-label': T.wbSet.replace('{n}', set.number) }, [tbl]),
          btn('wb-sql-csv-' + set.number, T.wbCsv, function () { save('sqlite-result-' + set.number + '.csv', csvSet(set), 'text/csv;charset=utf-8'); })
        ]));
      });
    }
    function run(op) {
      if (!ready || busy) return;
      if (!query.value.trim()) { say(T.wbEmptySql, true); return; }
      if (query.value.length > 65536) { say(T.wbSqlSize, true); return; }
      if (op === 'run') markDirty(true); // Scripts can include writes and pragmas.
      results.textContent = ''; send({ op: op, sql: query.value }, function (r) { render(r, op); });
    }
    var empty = btn('wb-sql-new', T.wbNew, function () { pick(false); });
    var sample = btn('wb-sql-sample', T.wbSample, function () { pick(true); });
    var go = btn('wb-sql-run', T.wbRunSql, function () { run('run'); });
    var plan = btn('wb-sql-plan', T.wbPlan, function () { run('plan'); });
    var stop = btn('wb-sql-stop', T.wbStop, function () { halt(T.wbSqlStopped); });
    var download = btn('wb-sql-download', T.wbDb, function () {
      send({ op: 'export' }, function (r) { save('database-copy.sqlite', r.bytes, 'application/vnd.sqlite3'); markDirty(false); say(T.wbSaved); });
    });
    query.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run('run'); } });
    state(false);
    [el('h2', { text: T.wbSql }), el('p', { class: 'muted', text: T.wbSqlDesc }),
      el('div', { class: 'dtrow' }, [el('label', { class: 'wb-pick' }, [file, el('span', { text: T.wbOpen })]), empty, sample]), info, query,
      el('div', { class: 'dtrow' }, [go, plan, stop, download]), status, results
    ].forEach(function (n) { wrap.appendChild(n); });
    return { confirmReplace: confirmReplace, dispose: function () { if (worker || busy) halt(''); } };
  }
  window.DevBrowserWorkbench = { addScratch: addScratch, addSql: addSql };
})();
