#!/usr/bin/env node
// Compila content/**/*.md + src/* en dist/ (GitHub Pages) y dist/artifact.html.
// Uso:
//   node scripts/build.mjs            compila todo
//   node scripts/build.mjs --check    solo valida el contenido (no escribe dist)
//   node scripts/build.mjs --check m03 m04   valida solo esos módulos
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { Marked } from 'marked';
import hljs from 'highlight.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const LENIENT = args.includes('--lenient'); // compila aunque haya lecciones con errores (quedan como pendientes)
const ONLY = args.filter((a) => /^m\d\d$/.test(a));

hljs.registerLanguage('hcl', (h) => ({
  name: 'HCL',
  aliases: ['terraform', 'tf'],
  keywords: {
    keyword:
      'resource data variable output locals module provider terraform backend required_providers for_each count depends_on lifecycle dynamic content import moved removed check',
    literal: 'true false null',
  },
  contains: [
    h.HASH_COMMENT_MODE,
    h.C_LINE_COMMENT_MODE,
    h.C_BLOCK_COMMENT_MODE,
    h.QUOTE_STRING_MODE,
    h.NUMBER_MODE,
    { className: 'attr', begin: /^\s*[A-Za-z_][\w-]*(?=\s*=)/m },
  ],
}));

const LANG_ALIAS = { sh: 'bash', shell: 'bash', console: 'bash', yml: 'yaml', ts: 'typescript', js: 'javascript', tf: 'hcl', terraform: 'hcl', conf: 'nginx', env: 'ini', toml: 'ini', caddy: 'nginx', caddyfile: 'nginx' };
const CALLOUTS = {
  NOTE: ['note', 'Nota'],
  TIP: ['tip', 'Consejo'],
  IMPORTANT: ['important', 'Importante'],
  WARNING: ['warn', 'Cuidado'],
  CAUTION: ['danger', 'Peligro'],
  COSTO: ['cost', 'Costo'],
  CONSULTOR: ['consult', 'Ojo de consultor'],
  CASO: ['case', 'En tus casos'],
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function makeMarked() {
  const m = new Marked({ gfm: true, breaks: false });
  m.use({
    renderer: {
      code(code, info) {
        const raw = (info || '').trim().split(/\s+/)[0].toLowerCase();
        if (raw === 'diagram') return `<figure class="diagram"><pre>${esc(code)}</pre></figure>`;
        const lang = LANG_ALIAS[raw] || raw;
        let html;
        if (lang && hljs.getLanguage(lang)) html = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
        else html = esc(code);
        const label = raw && raw !== 'text' ? `<span class="code-lang">${esc(raw)}</span>` : '';
        return `<div class="code">${label}<button class="copy" type="button" aria-label="Copiar código">Copiar</button><pre><code>${html}</code></pre></div>`;
      },
      blockquote(quote) {
        const mt = quote.match(/^\s*<p>\[!([A-ZÁÉÍÓÚ]+)\]\s*(?:<br\s*\/?>)?\s*/);
        if (mt && CALLOUTS[mt[1]]) {
          const [cls, label] = CALLOUTS[mt[1]];
          const body = quote.replace(mt[0], '<p>');
          return `<aside class="callout callout-${cls}"><p class="callout-label">${label}</p>${body.replace(/^<p>\s*<\/p>/, '')}</aside>`;
        }
        return `<blockquote>${quote}</blockquote>`;
      },
      table(header, body) {
        return `<div class="table-wrap"><table><thead>${header}</thead><tbody>${body}</tbody></table></div>`;
      },
      link(href, title, text) {
        const ext = /^https?:/.test(href || '');
        return `<a href="${esc(href || '')}"${ext ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
      },
      html(h) {
        return esc(h); // sin HTML crudo en las lecciones
      },
    },
  });
  return m;
}
const md = makeMarked();
const inline = (s) => md.parseInline(String(s));

const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);

function isStr(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function parseLesson(file, expectedId) {
  const rel = path.relative(ROOT, file);
  const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return err(rel, 'falta el front matter (--- ... ---) al inicio');
  let fm;
  try {
    fm = yaml.load(m[1]);
  } catch (e) {
    return err(rel, `YAML inválido: ${e.message.split('\n')[0]}`);
  }
  const body = m[2].trim();
  if (fm.id !== expectedId) err(rel, `id "${fm.id}" no coincide con el nombre de archivo "${expectedId}"`);
  for (const k of ['title', 'summary']) if (!isStr(fm[k])) err(rel, `falta "${k}"`);
  if (!Number.isInteger(fm.minutes) || fm.minutes < 5 || fm.minutes > 90) err(rel, '"minutes" debe ser un entero entre 5 y 90');
  if (!Array.isArray(fm.objectives) || fm.objectives.length < 2 || !fm.objectives.every(isStr)) err(rel, '"objectives" debe tener al menos 2 textos');
  if (/^#\s/m.test(body.replace(/```[\s\S]*?```/g, ''))) err(rel, 'no uses títulos de nivel 1 (#) en el cuerpo; empieza en ##');
  const words = body.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
  if (words < 350) err(rel, `cuerpo demasiado corto (${words} palabras; mínimo 350)`);

  if (!Array.isArray(fm.quiz) || fm.quiz.length < 3) err(rel, '"quiz" necesita al menos 3 preguntas');
  const quiz = (fm.quiz || []).map((q, i) => {
    const w = `quiz[${i}]`;
    if (!isStr(q?.q)) err(rel, `${w}: falta "q"`);
    if (!Array.isArray(q?.options) || q.options.length < 3 || q.options.length > 5 || !q.options.every(isStr)) err(rel, `${w}: "options" debe tener de 3 a 5 textos`);
    if (!Number.isInteger(q?.answer) || q.answer < 0 || q.answer >= (q?.options?.length || 0)) err(rel, `${w}: "answer" debe ser el índice (desde 0) de la opción correcta`);
    if (!isStr(q?.why)) err(rel, `${w}: falta "why"`);
    return { q: inline(q?.q || ''), options: (q?.options || []).map((o) => inline(o)), answer: q?.answer, why: inline(q?.why || '') };
  });

  let terminal = null;
  if (fm.terminal) {
    const t = fm.terminal;
    if (!isStr(t.title)) err(rel, 'terminal: falta "title"');
    if (!Array.isArray(t.steps) || t.steps.length < 2) err(rel, 'terminal: necesita al menos 2 pasos');
    terminal = {
      title: t.title || '',
      intro: t.intro ? inline(t.intro) : '',
      steps: (t.steps || []).map((s, i) => {
        const w = `terminal.steps[${i}]`;
        if (!isStr(s?.task)) err(rel, `${w}: falta "task"`);
        if (!Array.isArray(s?.must) || !s.must.length || !s.must.every(isStr)) err(rel, `${w}: "must" debe ser una lista de textos`);
        if (s?.any && (!Array.isArray(s.any) || !s.any.every(isStr))) err(rel, `${w}: "any" debe ser una lista de textos`);
        if (!isStr(s?.solution)) err(rel, `${w}: falta "solution"`);
        if (!isStr(s?.hint)) err(rel, `${w}: falta "hint"`);
        // La solución debe pasar su propia validación.
        const norm = String(s?.solution || '').toLowerCase().replace(/\s+/g, ' ').trim();
        for (const tok of s?.must || []) if (!norm.includes(String(tok).toLowerCase())) err(rel, `${w}: la "solution" no contiene el token obligatorio "${tok}"`);
        if (s?.any?.length && !s.any.some((tok) => norm.includes(String(tok).toLowerCase()))) err(rel, `${w}: la "solution" no contiene ninguno de los tokens de "any"`);
        return { task: inline(s?.task || ''), must: (s?.must || []).map((x) => String(x).toLowerCase()), any: (s?.any || []).map((x) => String(x).toLowerCase()), hint: s?.hint || '', solution: s?.solution || '', output: String(s?.output ?? '').replace(/\n$/, ''), explain: s?.explain ? inline(s.explain) : '' };
      }),
    };
  }

  let lab = null;
  if (fm.lab) {
    const l = fm.lab;
    if (!isStr(l.title)) err(rel, 'lab: falta "title"');
    if (!Array.isArray(l.steps) || l.steps.length < 2 || !l.steps.every(isStr)) err(rel, 'lab: "steps" necesita al menos 2 textos');
    if (l.cleanup && (!Array.isArray(l.cleanup) || !l.cleanup.every(isStr))) err(rel, 'lab: "cleanup" debe ser una lista de textos');
    lab = { title: l.title || '', cost: l.cost || '', time: l.time || '', intro: l.intro ? inline(l.intro) : '', steps: (l.steps || []).map((s) => inline(s)), cleanup: (l.cleanup || []).map((s) => inline(s)) };
  }

  let html = '';
  try {
    html = md.parse(body);
  } catch (e) {
    err(rel, `Markdown inválido: ${e.message}`);
  }
  return { id: fm.id, title: fm.title, minutes: fm.minutes, summary: fm.summary, objectives: (fm.objectives || []).map((o) => inline(o)), html, quiz, terminal, lab, words };
}

// ---------- emulador: variantes locales y medición ----------
const EMU_LEVELS = ['completo', 'parcial', 'no'];
// La misma regla que usa scripts/emulador/probar-labs.py para decidir qué es un comando.
const EMU_CMD = /^(aws|psql|pg_dump|curl|terraform|bash|cd|mkdir|echo|printf|python3|cp|rm|cat|sleep|export|unset|PGPASSWORD=|[A-Z_][A-Z0-9_]*=|[a-z_]+\(\) \{)/;
function loadEmulator(lessonIds) {
  const file = path.join(ROOT, 'content/emulador.yml');
  const out = {};
  if (!fs.existsSync(file)) return out;
  let raw;
  try {
    raw = yaml.load(fs.readFileSync(file, 'utf8')) || {};
  } catch (e) {
    err('content/emulador.yml', `YAML inválido: ${e.message.split('\n')[0]}`);
    return out;
  }
  for (const [id, e] of Object.entries(raw)) {
    const w = `content/emulador.yml [${id}]`;
    if (!lessonIds.has(id)) err(w, 'la lección no existe en curriculum.yml');
    if (!EMU_LEVELS.includes(e?.nivel)) err(w, `"nivel" debe ser uno de: ${EMU_LEVELS.join(', ')}`);
    if (!isStr(e?.nota)) err(w, 'falta "nota"');
    let lab = null;
    if (e?.lab) {
      if (e.nivel === 'no') err(w, 'una lección con nivel "no" no puede tener lab local');
      if (!isStr(e.lab.title)) err(w, 'lab: falta "title"');
      if (!Array.isArray(e.lab.steps) || e.lab.steps.length < 3 || !e.lab.steps.every(isStr)) err(w, 'lab: "steps" necesita al menos 3 textos');
      for (const st of e.lab.steps || []) if ((String(st).match(/`/g) || []).length % 2) err(w, `lab: comillas invertidas sin cerrar en "${String(st).slice(0, 50)}…"`);
      // Los fragmentos de código que son comandos se marcan para poder copiarlos con un clic.
      const funcs = new Set((e.lab.steps || []).flatMap((x) => [...String(x).matchAll(/`([a-z_]+)\(\) \{/g)].map((m) => m[1])));
      const isCmd = (t) => EMU_CMD.test(t) || funcs.has(t.split(/\s+/)[0]);
      const mark = (h) => h.replace(/<code>([\s\S]*?)<\/code>/g, (all, c) => (isCmd(c.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) ? `<code class="cmd" title="Clic para copiar">${c}</code>` : all));
      lab = { title: e.lab.title || '', time: e.lab.time || '', intro: e.lab.intro ? inline(e.lab.intro) : '', steps: (e.lab.steps || []).map((x) => mark(inline(String(x).trim()))) };
    } else if (e?.nivel !== 'no') err(w, 'una lección con nivel "completo" o "parcial" necesita un lab local');
    out[id] = { nivel: e?.nivel, nota: inline(e?.nota || ''), lab };
  }
  return out;
}
// Resultado de ejecutar contra el emulador cada comando `aws` del curso (scripts/emulador).
function loadMeasurement() {
  const m = { steps: {}, audit: {}, pass: null, limit: null, total: 0, ok: 0 };
  const f = path.join(ROOT, 'docs/emulador/resultados-comandos.json');
  if (fs.existsSync(f)) {
    for (const r of JSON.parse(fs.readFileSync(f, 'utf8'))) {
      m.total++;
      if (r.result === 'ok') m.ok++;
      if (r.src === 'terminal' && r.result === 'ok') m.steps[`${r.lesson}#${r.step}`] = true;
      if (r.src === 'audit') m.audit[r.lesson] = r.result === 'ok';
    }
  }
  const e = path.join(ROOT, 'docs/emulador/escenarios.txt');
  if (fs.existsSync(e)) {
    const t = fs.readFileSync(e, 'utf8').match(/PASS=(\d+) FAIL=(\d+) LIMIT=(\d+)/);
    if (t) Object.assign(m, { pass: Number(t[1]), limit: Number(t[3]) });
  }
  return m;
}

// ---------- cargar currículo ----------
const cur = yaml.load(fs.readFileSync(path.join(ROOT, 'content/curriculum.yml'), 'utf8'));
const course = { ...cur.course, phases: cur.phases, modules: [] };
const EMU = loadEmulator(new Set(cur.modules.flatMap((m) => m.lessons.map((l) => l.id))));
const MEASURE = loadMeasurement();
let total = 0;
let done = 0;
let totalWords = 0;
for (const mod of cur.modules) {
  const outMod = { id: mod.id, phase: mod.phase, title: mod.title, summary: mod.summary, lessons: [] };
  for (const l of mod.lessons) {
    total++;
    const file = path.join(ROOT, 'content', mod.id, `${l.id}.md`);
    if (!fs.existsSync(file)) {
      if (!ONLY.length || ONLY.includes(mod.id)) warnings.push(`falta ${path.relative(ROOT, file)}`);
      outMod.lessons.push({ id: l.id, title: l.title, pending: true, minutes: 0, summary: l.scope });
      continue;
    }
    if (ONLY.length && !ONLY.includes(mod.id) && CHECK) continue;
    const before = errors.length;
    let parsed = parseLesson(file, l.id);
    if (LENIENT && errors.length > before) {
      warnings.push(...errors.splice(before).map((e) => `con errores, omitida: ${e}`));
      outMod.lessons.push({ id: l.id, title: l.title, pending: true, minutes: 0, summary: l.scope });
      parsed = null;
    } else if (!parsed) {
      outMod.lessons.push({ id: l.id, title: l.title, pending: true, minutes: 0, summary: l.scope });
    }
    if (parsed) {
      done++;
      totalWords += parsed.words;
      delete parsed.words;
      if (EMU[l.id]) parsed.emu = EMU[l.id];
      if (parsed.terminal) parsed.terminal.steps.forEach((st, i) => { if (MEASURE.steps[`${l.id}#${i + 1}`]) st.emu = true; });
      outMod.lessons.push(parsed);
    }
  }
  course.modules.push(outMod);
  // archivos que no están en el currículo
  const dir = path.join(ROOT, 'content', mod.id);
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.md') && !mod.lessons.some((l) => `${l.id}.md` === f)) err(`content/${mod.id}/${f}`, 'este archivo no está en curriculum.yml');
}

for (const w of warnings) console.warn(`  pendiente: ${w}`);
if (errors.length) {
  console.error(`\n${errors.length} error(es) de contenido:\n` + errors.map((e) => `  ✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`Contenido válido: ${done}/${total} lecciones${ONLY.length ? ` (revisados: ${ONLY.join(', ')})` : ''}, ~${totalWords} palabras.`);
if (CHECK) process.exit(0);

// ---------- escribir dist ----------
const dist = path.join(ROOT, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
const read = (f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
const css = read('app.css');
const js = ['store.js', 'tools-data.js', 'views.js', 'terminal.js', 'selector.js', 'audit.js', 'app.js'].map((f) => `// ---- ${f}\n${read(f)}`).join('\n');
const shell = read('shell.html');
const emuMeta = { audit: MEASURE.audit, pass: MEASURE.pass, limit: MEASURE.limit, comandos: MEASURE.total, comandosOk: MEASURE.ok };
const contentJs = `window.COURSE = ${JSON.stringify(course)};\nwindow.EMU = ${JSON.stringify(emuMeta)};\n`;
const TITLE = cur.course.title;
const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&display=swap">';

fs.writeFileSync(path.join(dist, 'content.js'), contentJs);
fs.writeFileSync(path.join(dist, 'app.css'), css);
fs.writeFileSync(path.join(dist, 'app.js'), js);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
fs.writeFileSync(
  path.join(dist, 'index.html'),
  `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${esc(cur.course.tagline)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${FONTS}
<link rel="stylesheet" href="app.css">
</head>
<body>
${shell}
<script src="content.js"></script>
<script src="app.js"></script>
</body>
</html>
`,
);
// Variante para publicar como Artifact: sin doctype/html/head/body, CSS y JS en línea, contenido en archivo aparte.
fs.writeFileSync(
  path.join(dist, 'artifact.html'),
  `<title>${TITLE}</title>
<meta name="claude:viewport-fit-sides" content="cover">
${FONTS}
<style>
${css}
</style>
${shell}
<script src="content.js"></script>
<script>
${js}
</script>
`,
);
const kb = (f) => (fs.statSync(path.join(dist, f)).size / 1024).toFixed(0) + ' KB';
console.log(`dist/ listo: index.html, app.css ${kb('app.css')}, app.js ${kb('app.js')}, content.js ${kb('content.js')}`);
