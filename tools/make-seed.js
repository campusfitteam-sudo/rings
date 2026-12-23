// Builds supabase/seed.sql from app/data.js.
// Run from the project folder: node tools/make-seed.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'app/data.js'), 'utf8');
const RINGS_TEMPLATES = new Function(src + '; return RINGS_TEMPLATES;')();

let sql = '-- Loads the tournaments. Run after schema.sql (SQL Editor > New query > Run).\n' +
  '-- Running it again resets team lists to these values but keeps results and locks.\n\n';
RINGS_TEMPLATES.forEach((t, i) => {
  const data = Object.assign({}, t);
  delete data.id; delete data.results; delete data.locked;
  const json = JSON.stringify(data);
  if (json.includes('$rings$')) throw new Error('unexpected delimiter in data');
  sql += `insert into public.tournaments (id, sort, data) values ('${t.id}', ${i}, $rings$${json}$rings$::jsonb)\n` +
    `on conflict (id) do update set data = excluded.data, sort = excluded.sort, updated_at = now();\n\n`;
});
fs.writeFileSync(path.join(root, 'supabase/seed.sql'), sql);
console.log('Wrote supabase/seed.sql with', RINGS_TEMPLATES.length, 'tournaments');
