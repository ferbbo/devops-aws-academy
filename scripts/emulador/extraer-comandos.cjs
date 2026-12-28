// Extrae del curso todos los comandos `aws` de los ejercicios de terminal y del kit de auditoría.
const fs = require('fs'), path = require('path'), yaml = require(path.resolve('node_modules/js-yaml'));
const cur = yaml.load(fs.readFileSync('content/curriculum.yml', 'utf8'));
const out = [];
for (const m of cur.modules) for (const l of m.lessons) {
  const src = fs.readFileSync(path.join('content', m.id, l.id + '.md'), 'utf8');
  const fm = yaml.load(src.match(/^---\n([\s\S]*?)\n---\n/)[1]);
  (fm.terminal?.steps || []).forEach((s, i) => { if (/^aws\s/.test(s.solution.trim())) out.push({ src: 'terminal', lesson: l.id, step: i + 1, cmd: s.solution.trim() }); });
}
const td = fs.readFileSync('src/tools-data.js', 'utf8');
const AUDIT = new Function(td + '; return AUDIT;')();
for (const d of AUDIT) for (const c of d.controls) if (/^aws\s/.test(c.cmd)) out.push({ src: 'audit', lesson: c.id, step: 0, cmd: c.cmd });
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
console.log('comandos aws:', out.length, 'terminal:', out.filter(x => x.src === 'terminal').length, 'auditoría:', out.filter(x => x.src === 'audit').length);
