// Fastest nested JSON flattener to dotted CSV.
// Reads the sole file in /input, writes /output/<id>.out.
// Strategy: one JSON.parse, one recursive walk per row that records
// (column, already-escaped cell) pairs and registers every column in a
// null-prototype map, then a default-order sort of the column names and
// a scatter of each row's pairs into a pre-sized cell array. Escaping a
// cell once, at flatten time, keeps the output pass to pure joins.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const NEEDS_QUOTE = /[",\n\r]/;

function esc(s) {
  if (!NEEDS_QUOTE.test(s)) return s;
  return '"' + (s.indexOf('"') < 0 ? s : s.replaceAll('"', '""')) + '"';
}

const columns = Object.create(null);
const rows = [];

function walk(obj, prefix, out) {
  for (const key in obj) {
    const value = obj[key];
    const name = prefix === '' ? key : prefix + '.' + key;
    if (value === null) {
      columns[name] = 1;
      out.push(name, '');
    } else if (typeof value === 'object') {
      if (Array.isArray(value)) {
        columns[name] = 1;
        out.push(name, esc(JSON.stringify(value)));
      } else {
        walk(value, name, out);
      }
    } else if (typeof value === 'string') {
      columns[name] = 1;
      out.push(name, esc(value));
    } else {
      // number, true, false: String() matches JSON.stringify here.
      columns[name] = 1;
      out.push(name, String(value));
    }
  }
}

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const listing = readdirSync(inputDir);
const file = listing.find((f) => f.endsWith('.in')) ?? listing[0];
const data = JSON.parse(readFileSync(inputDir + '/' + file, 'utf8'));

for (let i = 0; i < data.length; i++) {
  const out = [];
  walk(data[i], '', out);
  rows.push(out);
}

const names = Object.keys(columns).sort();
const index = Object.create(null);
for (let i = 0; i < names.length; i++) index[names[i]] = i;

const parts = new Array(rows.length + 1);
parts[0] = names.map(esc).join(',');
const width = names.length;
for (let r = 0; r < rows.length; r++) {
  const pairs = rows[r];
  const cells = new Array(width).fill('');
  for (let i = 0; i < pairs.length; i += 2) cells[index[pairs[i]]] = pairs[i + 1];
  parts[r + 1] = cells.join(',');
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(outputDir + '/' + file.replace(/\.in$/, '.out'), parts.join('\n') + '\n');
