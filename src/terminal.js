// Terminal simulada: valida cada comando contra los fragmentos obligatorios del paso.
const Terminal = (() => {
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
  function matches(step, cmd) {
    const c = norm(cmd);
    if (!step.must.every((t) => c.includes(t))) return false;
    if (step.any && step.any.length && !step.any.some((t) => c.includes(t))) return false;
    return true;
  }

  function mount(root, lessonId, ex, onComplete) {
    let step = 0;
    let fails = 0;
    const history = [];
    let hi = -1;
    const inputId = `term-in-${lessonId}`;
    root.innerHTML = `<div class="term">
      <div class="term-head"><span>${esc(ex.title)}</span><span class="term-progress"></span></div>
      <div class="term-task" aria-live="polite"></div>
      <div class="term-screen"><div class="term-out"></div>
        <form class="term-line" autocomplete="off"><label class="term-prompt" for="${inputId}">alumno@lab:~$</label><input id="${inputId}" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Escribe el comando y pulsa Enter"></form>
      </div>
      <div class="term-actions"><button type="button" data-t="hint">Pista</button><button type="button" data-t="solution">Ver solución</button><button type="button" data-t="reset">Reiniciar</button></div>
    </div>`;
    const $ = (s) => root.querySelector(s);
    const out = $('.term-out');
    const screen = $('.term-screen');
    const input = $('input');
    const print = (cls, text) => {
      const pre = document.createElement('pre');
      pre.className = cls;
      pre.textContent = text;
      out.appendChild(pre);
      screen.scrollTop = screen.scrollHeight;
    };
    const printHtml = (cls, html) => {
      const pre = document.createElement('pre');
      pre.className = cls;
      pre.innerHTML = html;
      out.appendChild(pre);
      screen.scrollTop = screen.scrollHeight;
    };
    function showTask() {
      const total = ex.steps.length;
      $('.term-progress').textContent = `${Math.min(step, total)}/${total}`;
      if (step >= total) {
        $('.term-task').innerHTML = `<span class="label">Ejercicio completado</span>Repítelo mañana sin mirar las pistas: la memoria se fija con la repetición espaciada.`;
        input.disabled = true;
        input.placeholder = 'Pulsa Reiniciar para repetir';
        return;
      }
      input.disabled = false;
      input.placeholder = '';
      $('.term-task').innerHTML = `<span class="label">Tarea ${step + 1} de ${total}${ex.steps[step].emu ? ' · este comando funciona igual en el emulador local' : ''}</span>${ex.steps[step].task}`;
    }
    function advance() {
      const s = ex.steps[step];
      if (s.output) print('out', s.output);
      if (s.explain) printHtml('note', s.explain);
      step++;
      fails = 0;
      if (step >= ex.steps.length) {
        print('okmsg', 'Listo. Completaste el ejercicio.');
        Store.s.term[lessonId] = true;
        Store.save();
        if (onComplete) onComplete();
      }
      showTask();
    }
    function run(raw) {
      const cmd = raw.trim();
      if (!cmd) return;
      history.push(cmd);
      hi = history.length;
      print('cmd', cmd);
      const low = norm(cmd);
      if (low === 'clear') {
        out.innerHTML = '';
        return;
      }
      if (low === 'pista' || low === 'hint') return print('errmsg', 'Pista: ' + ex.steps[step].hint);
      if (low === 'solucion' || low === 'solución') return print('errmsg', 'Solución: ' + ex.steps[step].solution);
      if (low === 'help' || low === 'ayuda') return print('out', 'Escribe el comando que resuelve la tarea.\nComandos de ayuda: pista, solucion, clear.');
      if (matches(ex.steps[step], cmd)) return advance();
      fails++;
      print('errmsg', fails >= 2 ? 'Todavía no. Pista: ' + ex.steps[step].hint : 'Ese comando no resuelve la tarea. Escribe "pista" si te atascas.');
    }
    $('form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (step >= ex.steps.length) return;
      const v = input.value;
      input.value = '';
      run(v);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && history.length) {
        e.preventDefault();
        hi = Math.max(0, hi - 1);
        input.value = history[hi];
      } else if (e.key === 'ArrowDown' && history.length) {
        e.preventDefault();
        hi = Math.min(history.length, hi + 1);
        input.value = history[hi] || '';
      }
    });
    screen.addEventListener('click', () => {
      if (!window.getSelection || !String(window.getSelection())) input.focus({ preventScroll: true });
    });
    root.querySelector('.term-actions').addEventListener('click', (e) => {
      const t = e.target.getAttribute('data-t');
      if (!t) return;
      if (t === 'reset') {
        step = 0;
        fails = 0;
        out.innerHTML = '';
        showTask();
        input.focus({ preventScroll: true });
        return;
      }
      if (step >= ex.steps.length) return;
      if (t === 'hint') print('errmsg', 'Pista: ' + ex.steps[step].hint);
      if (t === 'solution') {
        print('errmsg', 'Solución: ' + ex.steps[step].solution);
        input.value = ex.steps[step].solution;
        input.focus({ preventScroll: true });
      }
    });
    showTask();
  }

  // Página "gimnasio": todos los ejercicios del curso.
  function gym() {
    const items = Course.lessons.filter((l) => l.terminal);
    const done = items.filter((l) => Store.s.term[l.id]).length;
    let html = '';
    let lastMod = null;
    for (const l of items) {
      if (l.mod !== lastMod) {
        if (lastMod) html += '</div>';
        lastMod = l.mod;
        html += `<p class="gym-mod">${l.mod.label} · ${esc(l.mod.title)}</p><div class="gym-list">`;
      }
      html += `<div class="gym-item" data-gym="${l.id}"><div class="gym-row"><span class="id mono muted">${l.id.toUpperCase()}</span><span><span class="t">${esc(l.terminal.title)}</span><span class="s">${l.terminal.steps.length} pasos${l.terminal.steps.some((x) => x.emu) ? ` (${l.terminal.steps.filter((x) => x.emu).length} funcionan tal cual en el emulador)` : ''} · de la lección <a href="#${l.id}">${esc(l.title)}</a></span></span><span class="btn-row"><span class="chip${Store.s.term[l.id] ? ' ok' : ''}">${Store.s.term[l.id] ? 'Hecho' : 'Pendiente'}</span><button type="button" class="btn small" data-gym-open="${l.id}" aria-expanded="false">Practicar</button></span></div><div class="gym-slot" hidden></div></div>`;
    }
    if (lastMod) html += '</div>';
    return `<div class="page">
      <header class="lesson-head"><p class="eyebrow">Herramienta</p><h1>Gimnasio de terminal</h1><p class="lead">Los ${items.length} ejercicios de comandos del curso. Nada de lo que escribas aquí toca una cuenta real: úsalo para ganar soltura antes de cada lab.</p>
      <div class="overall"><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${done}" aria-label="Ejercicios completados"><span style="width:${items.length ? Math.round((done / items.length) * 100) : 0}%"></span></div><div class="overall-line"><span>${done} de ${items.length} ejercicios completados</span></div></div></header>
      <div>${html || '<p class="muted">Todavía no hay ejercicios.</p>'}</div>
    </div>`;
  }

  function bindGym(main) {
    main.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gym-open]');
      if (!btn) return;
      const id = btn.getAttribute('data-gym-open');
      const item = btn.closest('.gym-item');
      const slot = item.querySelector('.gym-slot');
      const open = !slot.hidden;
      main.querySelectorAll('.gym-slot').forEach((s) => {
        s.hidden = true;
        s.innerHTML = '';
      });
      main.querySelectorAll('[data-gym-open]').forEach((b) => {
        b.textContent = 'Practicar';
        b.setAttribute('aria-expanded', 'false');
      });
      if (open) return;
      slot.hidden = false;
      btn.textContent = 'Cerrar';
      btn.setAttribute('aria-expanded', 'true');
      mount(slot, id, Course.byId[id].terminal, () => {
        const chip = item.querySelector('.chip');
        chip.classList.add('ok');
        chip.textContent = 'Hecho';
      });
      slot.querySelector('input').focus({ preventScroll: true });
    });
  }

  return { mount, gym, bindGym, matches };
})();
