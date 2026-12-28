// Enrutador por hash (solo nombres planos: inicio, arquitectura, terminal, auditoria, m03-l02) y eventos.
(() => {
  const main = document.getElementById('main');
  const side = document.getElementById('sidebar');
  const app = document.getElementById('app');
  const navToggle = document.getElementById('nav-toggle');
  const ui = { stage: 1, lesson: null, filter: 'todo' };
  const TITLE = Course.c.title;

  function setNav(open) {
    app.classList.toggle('nav-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
  }

  function chrome(route) {
    const done = Course.doneCount(Course.lessons);
    document.getElementById('progress-pill').textContent = `${done}/${Course.lessons.length}`;
    side.innerHTML = Views.sidebar(route);
    const top = Course.byId[route] ? 'inicio' : route;
    document.querySelectorAll('.topnav a').forEach((a) => {
      if (a.getAttribute('data-nav') === top && !Course.byId[route]) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const cur = side.querySelector('[aria-current="page"]');
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }

  function render() {
    let route = (location.hash || '').replace(/^#/, '') || 'inicio';
    if (Course.modById[route]) route = Course.modById[route].lessons[0].id;
    ui.lesson = null;
    if (Course.byId[route]) {
      const l = Course.byId[route];
      ui.lesson = l;
      main.innerHTML = Views.lesson(l);
      const slot = main.querySelector('#term-slot');
      if (slot) Terminal.mount(slot, l.id, l.terminal);
      document.title = `${l.title} · ${TITLE}`;
    } else if (route === 'arquitectura') {
      main.innerHTML = Selector.page();
      document.title = `Selector de arquitectura · ${TITLE}`;
    } else if (route === 'terminal') {
      main.innerHTML = Terminal.gym();
      document.title = `Gimnasio de terminal · ${TITLE}`;
    } else if (route === 'auditoria') {
      main.innerHTML = Audit.page();
      document.title = `Kit de auditoría · ${TITLE}`;
    } else {
      route = 'inicio';
      main.innerHTML = Views.home(ui);
      document.title = TITLE;
    }
    chrome(route);
    setNav(false);
    window.scrollTo(0, 0);
  }

  function markDone(l, value) {
    if (value) Store.s.done[l.id] = true;
    else delete Store.s.done[l.id];
    Store.save();
    chrome(l.id);
    const chip = main.querySelector('#done-chip');
    if (chip) {
      chip.classList.toggle('ok', value);
      chip.textContent = value ? 'Completada' : 'Pendiente';
    }
    const btn = main.querySelector('[data-act="toggle-done"]');
    if (btn) {
      btn.classList.toggle('primary', !value);
      btn.textContent = value ? 'Marcar como pendiente' : 'Marcar lección como completada';
    }
  }

  main.addEventListener('click', (e) => {
    const cmd = e.target.closest('code.cmd');
    if (cmd) {
      e.preventDefault(); // el comando vive dentro de la etiqueta de la casilla: copiar no debe marcarla
      return copyText(cmd.textContent, 'Comando copiado');
    }
    const copy = e.target.closest('.copy');
    if (copy) return copyText(copy.parentElement.querySelector('pre').innerText, 'Código copiado');

    const step = e.target.closest('[data-stage]');
    if (step) {
      ui.stage = Number(step.getAttribute('data-stage'));
      main.querySelector('#ladder-slot').innerHTML = Views.ladder(ui.stage);
      const again = main.querySelector(`[data-stage="${ui.stage}"]`);
      if (again) again.focus({ preventScroll: true });
      return;
    }

    const filt = e.target.closest('[data-filter]');
    if (filt) {
      ui.filter = filt.getAttribute('data-filter');
      const y = window.scrollY;
      main.innerHTML = Views.home(ui);
      window.scrollTo(0, y);
      const again = main.querySelector(`[data-filter="${ui.filter}"]`);
      if (again) again.focus({ preventScroll: true });
      return;
    }

    const l = ui.lesson;
    if (!l) return;
    const labTab = e.target.closest('[data-labtab]');
    if (labTab) {
      Store.s.labTab = labTab.getAttribute('data-labtab');
      Store.save();
      main.querySelector('#lab-slot').innerHTML = Views.labHtml(l);
      const sel = main.querySelector(`[data-labtab="${Store.s.labTab}"]`);
      if (sel) sel.focus({ preventScroll: true });
      return;
    }
    const opt = e.target.closest('.opt');
    if (opt && !opt.disabled) {
      const st = Store.s.quiz[l.id] || (Store.s.quiz[l.id] = { a: [] });
      st.a[Number(opt.getAttribute('data-q'))] = Number(opt.getAttribute('data-o'));
      Store.save();
      main.querySelector('#quiz-slot').innerHTML = Views.quizHtml(l);
      const answered = l.quiz.every((_, i) => st.a[i] != null);
      const right = l.quiz.filter((q, i) => st.a[i] === q.answer).length;
      if (answered && right / l.quiz.length >= 0.7 && !Course.isDone(l.id)) {
        markDone(l, true);
        toast('Lección completada');
      }
      return;
    }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const name = act.getAttribute('data-act');
    if (name === 'quiz-reset') {
      delete Store.s.quiz[l.id];
      Store.save();
      main.querySelector('#quiz-slot').innerHTML = Views.quizHtml(l);
    }
    if (name === 'toggle-done') markDone(l, !Course.isDone(l.id));
  });

  main.addEventListener('change', (e) => {
    const t = e.target;
    if (ui.lesson && t.hasAttribute && t.hasAttribute('data-lab')) {
      const st = Store.s.lab[ui.lesson.id] || (Store.s.lab[ui.lesson.id] = {});
      st[t.getAttribute('data-lab')] = t.checked;
      Store.save();
    }
  });

  Selector.bind(main);
  Terminal.bindGym(main);
  Audit.bind(main);

  navToggle.addEventListener('click', () => setNav(!app.classList.contains('nav-open')));
  document.getElementById('scrim').addEventListener('click', () => setNav(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setNav(false);
  });

  // Tema: sigue al sistema hasta que el alumno elige uno.
  const root = document.documentElement;
  if (Store.s.theme) root.setAttribute('data-theme', Store.s.theme);
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const attr = root.getAttribute('data-theme');
    const dark = attr ? attr === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    Store.s.theme = dark ? 'light' : 'dark';
    root.setAttribute('data-theme', Store.s.theme);
    Store.save();
  });

  window.addEventListener('hashchange', render);
  render();
})();
