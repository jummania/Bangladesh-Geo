// Build the SQLite FTS5 search index in ONE command — the SQLite
// equivalent of MySQL's CREATE FULLTEXT INDEX. No hand-made token
// table: FTS5 tokenizes and indexes by itself.
//
//   node api-server/scripts/build-search-fts.js [db-path] [--tokenizer=trigram|unicode61]
//
// Default db-path: api-server/data/geo.sqlite
// Default tokenizer: trigram (substring search, e.g. ধনবাড়ী inside
// a longer name). unicode61 only matches whole words / word prefixes.
//
// What is indexed: every searchable row of the 28 place tables
// (195,440 rows; global search is place-only since plain259, same
// scope as build-search-index.js), using
// lib/handler.js's own searchEntry, so the text can never drift from
// the matching logic: name_bn/name_en plus every other SEARCH_FIELDS
// value (codes, type/status labels, location text, ...), stored
// as Bengali-folded text (পুথাই finds পূথাই), plus the exact text
// only for rows whose fold transforms a word (st. -> saint,
// comilla -> cumilla, ward no. 51 -> ward51, ড় -> র), where an
// exact fragment would not survive folding — the same supplement
// rule as build-search-index.js. One text column, not two: storing
// both for every row measured +317MB, folded+supplement ~+202MB.
// table_name + row_id ride along UNINDEXED so a future runtime can
// take FTS candidate ids and rank them with the existing rules
// (exact first, smallest admin first, tourist, nature, transport).
// Parent-name / generic-table / river-alias matching stays in code,
// exactly as today; this index only replaces the RAM haystack scan.
//
// Re-running is safe: the old search_fts table is dropped and rebuilt.
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const tokArg = args.find(a => a.startsWith('--tokenizer='));
const tokenizer = tokArg ? tokArg.split('=')[1] : 'trigram';
if (!['trigram', 'unicode61'].includes(tokenizer)) {
  console.error('tokenizer must be trigram or unicode61');
  process.exit(1);
}
const dbPath = path.resolve(
  args.find(a => !a.startsWith('--')) ||
  path.join(__dirname, '..', 'data', 'geo.sqlite'));
if (!fs.existsSync(dbPath)) {
  console.error('database not found: ' + dbPath);
  process.exit(1);
}

// Read rows from the target DB itself (handler -> data-store).
process.env.GEO_SQLITE_PATH = dbPath;
const handler = require('../lib/handler');
const load = handler._load, TABLES = handler._TABLES,
  searchEntry = handler._searchEntry, PLACE_TABLES = handler._PLACE_TABLES;

const t0 = Date.now();
// Collect first: the write transaction below would lock the
// handler's separate read connection on the same file.
const entries = [];
let tables = 0;
for (const [table, cfg] of Object.entries(TABLES)) {
  if (!PLACE_TABLES.has(table)) continue;
  tables++;
  for (const row of load(cfg.file)) {
    const e = searchEntry(row);
    entries.push([table, row.id, e.joined, e.fjoined]);
  }
}

const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(dbPath);
const before = fs.statSync(dbPath).size;

db.exec('DROP TABLE IF EXISTS search_fts');
db.exec(`CREATE VIRTUAL TABLE search_fts USING fts5(
  table_name UNINDEXED,
  row_id UNINDEXED,
  text,
  tokenize='${tokenizer}'
)`);
const insert = db.prepare(
  'INSERT INTO search_fts(table_name,row_id,text) VALUES(?,?,?)');
const SUPPLEMENT = /\bst\.?\s|ward|ওয়ার্ড|chittagong|chottogram|comilla|barisal|dacca|cox|jessore|bogra|shylet|বড়ই|ড়|ঢ়/;

db.exec('BEGIN');
for (const [table, id, joined, fjoined] of entries) {
  // trigram: folded text (+ exact supplement) for substring search.
  // unicode61: exact text only — folded text has no spaces, so it
  // would index as one giant token per field and match almost
  // nothing (measured: dhaka 4 rows vs trigram 822).
  const text = tokenizer === 'trigram'
    ? (SUPPLEMENT.test(joined) ? fjoined + '\n' + joined : fjoined)
    : joined;
  insert.run(table, id, text);
}
db.exec('COMMIT');
const rows = entries.length;
db.exec("INSERT INTO search_fts(search_fts) VALUES('optimize')");
db.close();

const after = fs.statSync(dbPath).size;
console.log(
  `search_fts (${tokenizer}): ${tables} tables, ${rows} rows, ` +
  `${Date.now() - t0}ms, db ${before} -> ${after} bytes ` +
  `(+${after - before}) -> ${dbPath}`);
