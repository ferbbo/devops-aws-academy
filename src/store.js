// Estado del alumno. Vive solo en este navegador; todo acceso a localStorage va protegido.
const Store = (() => {
  const KEY = 'devops-aws-academy.v1';
  const fresh = () => ({ done: {}, quiz: {}, lab: {}, term: {}, audit: null, selector: null, theme: null, labTab: 'local' });
  let s = fresh();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = Object.assign(fresh(), JSON.parse(raw));
  } catch (e) {
    /* sin almacenamiento: el curso funciona igual, sin recordar el progreso */
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {
      /* ignorar */
    }
  };
  return {
    get s() {
      return s;
    },
    save,
  };
})();

const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Índice del curso: lecciones en orden, con referencia a su módulo.
const Course = (() => {
  const c = window.COURSE;
  const lessons = [];
  const byId = {};
  const modById = {};
  const phaseById = {};
  c.phases.forEach((p) => (phaseById[p.id] = p));
  c.modules.forEach((m, mi) => {
    m.index = mi;
    m.label = 'M' + String(mi).padStart(2, '0');
    modById[m.id] = m;
    m.lessons.forEach((l, li) => {
      l.mod = m;
      l.n = li + 1;
      l.pos = lessons.length;
      lessons.push(l);
      byId[l.id] = l;
    });
  });
  const isDone = (id) => !!Store.s.done[id];
  const doneCount = (list) => list.filter((l) => isDone(l.id)).length;
  const nextLesson = () => lessons.find((l) => !isDone(l.id) && !l.pending) || lessons[0];
  const minutes = lessons.reduce((a, l) => a + (l.minutes || 0), 0);
  return { c, lessons, byId, modById, phaseById, isDone, doneCount, nextLesson, minutes };
})();

function toast(msg) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

function copyText(text, okMsg) {
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    ta.remove();
    toast(ok ? okMsg : 'No se pudo copiar. Selecciona el texto y cópialo a mano.');
  };
  try {
    navigator.clipboard.writeText(text).then(() => toast(okMsg), fallback);
  } catch (e) {
    fallback();
  }
}
