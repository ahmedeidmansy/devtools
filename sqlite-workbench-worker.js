'use strict';
importScripts('vendor/sqljs/sql-wasm.js');
const MAX_FILE = 32 * 1024 * 1024;
const MAX_QUERY = 65536;
const MAX_SETS = 12;
const MAX_ROWS = 200;
const MAX_CHARS = 200000;
const MAX_CELL = 4096;
const MAX_COLUMNS = 80;
const SAMPLE = `CREATE TABLE projects (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE tasks (id INTEGER PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES projects, done INTEGER NOT NULL CHECK(done IN (0,1)));
INSERT INTO projects VALUES (1, 'Website'), (2, 'Docs');
INSERT INTO tasks VALUES (1, 1, 1), (2, 1, 0), (3, 2, 1);`;
const HEADER = 'SQLite format 3\0';
let engine, db;

function open(SQL, data, sample) {
  if (data) {
    if (!(data instanceof ArrayBuffer) || data.byteLength < 100 || data.byteLength > MAX_FILE) throw { kind: 'fileSize' };
    const header = new Uint8Array(data, 0, 100);
    if (HEADER.split('').some((c, i) => c.charCodeAt(0) !== header[i])) throw { kind: 'fileFormat' };
    if (header[18] !== 1 || header[19] !== 1) throw { kind: 'fileMode' };
  }
  let candidate;
  try {
    candidate = data ? new SQL.Database(new Uint8Array(data)) : new SQL.Database();
    candidate.run('PRAGMA hard_heap_limit=100663296; PRAGMA trusted_schema=OFF; PRAGMA temp_store=MEMORY; PRAGMA foreign_keys=ON;');
    const pageSize = candidate.exec('PRAGMA page_size')[0].values[0][0];
    candidate.run('PRAGMA max_page_count=' + Math.floor(MAX_FILE / pageSize));
    if (sample) candidate.run(SAMPLE);
    const schema = schemaOf(candidate);
    const version = candidate.exec('SELECT sqlite_version()')[0].values[0][0];
    if (db) db.close();
    db = candidate;
    return { schema, version };
  } catch (e) { if (candidate) candidate.close(); throw e; }
}

function schemaOf(d) {
  return d.exec("SELECT substr(name,1,160), type FROM sqlite_schema WHERE type IN ('table','view') AND name NOT GLOB 'sqlite_*' ORDER BY name LIMIT 51")[0]?.values || [];
}

function cell(v, set) {
  if (v == null) return null;
  if (v instanceof Uint8Array) {
    if (v.length > (MAX_CELL - 3) / 2) { set.cellsCut = true; return '[BLOB: ' + v.length + ' bytes]'; }
    return "X'" + Array.from(v, b => b.toString(16).padStart(2, '0')).join('') + "'";
  }
  if (typeof v !== 'string') return String(v); // Includes exact signed 64-bit integers from sql.js BigInt mode.
  if (v.length > MAX_CELL) { set.cellsCut = true; return v.slice(0, MAX_CELL) + '…'; }
  return v;
}

function run(sql, explain) {
  if (!db) throw { kind: 'noDb' };
  if (typeof sql !== 'string' || !sql.trim()) throw { kind: 'emptySql' };
  if (sql.length > MAX_QUERY) throw { kind: 'sqlSize' };
  if (explain && !/^\s*(?:SELECT|WITH)\b/i.test(sql)) throw { kind: 'planSelect' };
  const statements = db.iterateStatements(explain ? 'EXPLAIN QUERY PLAN ' + sql : sql);
  let count = 0, chars = 0, omitted = 0;
  const sets = [];
  try {
    for (let item = statements.next(); !item.done; item = statements.next()) {
      const stmt = item.value;
      let set;
      count++;
      const names = stmt.getColumnNames();
      if (names.length && sets.length < MAX_SETS && chars < MAX_CHARS) {
        set = { number: count, cols: [], rows: [], texts: [], total: 0, cellsCut: names.length > MAX_COLUMNS };
        set.cols = names.slice(0, MAX_COLUMNS).map(s => cell(s, set));
        chars += set.cols.reduce((n, s) => n + s.length + 10, 0);
        sets.push(set);
      } else if (names.length) omitted++;
      // Step through even after the preview fills, including statements with RETURNING.
      while (stmt.step()) {
        if (!set) continue;
        set.total++;
        if (set.rows.length >= MAX_ROWS || chars >= MAX_CHARS) continue;
        const vals = stmt.get(null, { useBigInt: true }).slice(0, MAX_COLUMNS);
        const row = vals.map(v => cell(v, set));
        const size = row.reduce((n, v) => n + (v === null ? 4 : v.length) + 10, 0);
        if (chars + size > MAX_CHARS) { chars = MAX_CHARS; continue; }
        chars += size;
        set.rows.push(row);
        set.texts.push(vals.map(v => typeof v === 'string'));
      }
      if (explain) break;
    }
    return { count, sets, omitted, schema: schemaOf(db) };
  } catch (e) {
    return { failed: true, count, sets: [], error: String(e?.message || e).slice(0, 300), schema: schemaOf(db) };
  } finally {
    statements.return();
  }
}

function exportDb() {
  if (!db) throw { kind: 'noDb' };
  const bytes = db.export();
  if (bytes.byteLength > MAX_FILE) throw { kind: 'fileSize' };
  // sql.js can reset connection settings during an export. Restore local safety defaults.
  const pageSize = db.exec('PRAGMA page_size')[0].values[0][0];
  db.run('PRAGMA trusted_schema=OFF; PRAGMA temp_store=MEMORY; PRAGMA foreign_keys=ON; PRAGMA max_page_count=' + Math.floor(MAX_FILE / pageSize));
  return bytes;
}

self.onmessage = async ({ data: m }) => {
  let r;
  try {
    if (!engine) engine = await initSqlJs({ locateFile: f => new URL('vendor/sqljs/' + f, self.location.href).href });
    if (m.op === 'open') r = open(engine, m.bytes, m.sample);
    else if (m.op === 'run' || m.op === 'plan') r = run(m.sql, m.op === 'plan');
    else if (m.op === 'export') {
      const bytes = exportDb();
      self.postMessage({ bytes }, [bytes.buffer]);
      return;
    } else throw { kind: 'engine' };
    self.postMessage(r);
  } catch (e) { self.postMessage({ kind: e?.kind || 'sqlite', error: String(e?.message || '').slice(0, 300) }); }
};
