// Vistas: índice lateral, inicio y lección (con quiz y lab).
const Views = (() => {
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const bar = (a, b, label) => `<div class="progress bar" role="progressbar" aria-valuemin="0" aria-valuemax="${b}" aria-valuenow="${a}" aria-label="${esc(label)}"><span style="width:${pct(a, b)}%"></span></div>`;
  const EMU_LABEL = { completo: 'Emulador: completo', parcial: 'Emulador: parcial', no: 'Requiere cuenta real' };
  const emuTag = (l) => (l.emu ? `<span class="tag tag-emu-${l.emu.nivel}">${l.emu.nivel === 'no' ? 'cuenta real' : l.emu.nivel === 'completo' ? 'local' : 'local parcial'}</span>` : '');
  const hours = (min) => (min >= 60 ? `${String(Math.round(min / 6) / 10).replace('.', ',')} h` : `${min} min`);

  function sidebar(currentId) {
    const tool = (id, label) => `<a href="#${id}"${currentId === id ? ' aria-current="page"' : ''}>${label}</a>`;
    let html = `<nav class="side-tools" aria-label="Secciones">${tool('inicio', 'Ruta')}${tool('arquitectura', 'Arquitectura')}${tool('terminal', 'Terminal')}${tool('auditoria', 'Auditoría')}</nav>`;
    let lastPhase = null;
    for (const m of Course.c.modules) {
      if (m.phase !== lastPhase) {
        lastPhase = m.phase;
        html += `<p class="side-phase">${esc(Course.phaseById[m.phase].title)}</p>`;
      }
      const done = Course.doneCount(m.lessons);
      const open = m.lessons.some((l) => l.id === currentId);
      html += `<details class="side-mod${done === m.lessons.length ? ' complete' : ''}"${open ? ' open' : ''}>
        <summary><span class="num">${m.label}</span><span>${esc(m.title)}</span><span class="count">${done}/${m.lessons.length}</span></summary>
        <ul class="side-lessons">${m.lessons
          .map((l) => `<li><a href="#${l.id}"${l.id === currentId ? ' aria-current="page"' : ''}><span class="dot${Course.isDone(l.id) ? ' done' : ''}"></span><span>${esc(l.title)}</span></a></li>`)
          .join('')}</ul>
      </details>`;
    }
    return html;
  }

  function ladder(sel) {
    const s = STAGES[sel];
    return `<div class="ladder" role="group" aria-label="Etapas de infraestructura">
      ${STAGES.map((st) => `<button type="button" class="step" style="--n:${st.n}" data-stage="${st.n}" aria-pressed="${st.n === sel}"><span class="step-n">Etapa ${st.n}</span><span class="step-name">${esc(st.name)}</span><span class="step-cost">${st.cost} USD/mes</span></button>`).join('')}
    </div>
    <div class="step-detail" aria-live="polite">
      <div><h3>Qué incluye</h3><ul>${s.what.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>
      <div><h3>Riesgo que aceptas</h3><p>${esc(s.risk)}</p></div>
      <div><h3>Sube de etapa cuando</h3><p>${esc(s.up)}</p></div>
      <div class="wide"><h3>Módulos para dominarla</h3><div class="btn-row">${s.study.map((id) => `<a class="btn small" href="#${Course.modById[id].lessons[0].id}">${Course.modById[id].label} · ${esc(Course.modById[id].title)}</a>`).join('')}</div></div>
    </div>`;
  }

  function home(state) {
    const all = Course.lessons;
    const done = Course.doneCount(all);
    const next = Course.nextLesson();
    const labs = all.filter((l) => l.lab).length;
    const terms = all.filter((l) => l.terminal).length;
    const localLabs = all.filter((l) => l.emu && l.emu.lab).length;
    const quizzes = all.reduce((a, l) => a + (l.quiz ? l.quiz.length : 0), 0);
    let phases = '';
    for (const p of Course.c.phases) {
      const mods = Course.c.modules.filter((m) => m.phase === p.id);
      phases += `<section class="phase"><div class="phase-head"><h3>${esc(p.title)}</h3><p>${esc(p.goal)}</p></div>
        ${mods
          .map((m) => {
            const d = Course.doneCount(m.lessons);
            const min = m.lessons.reduce((a, l) => a + (l.minutes || 0), 0);
            return `<details class="mod"${state.filter === 'local' ? ' open' : ''}><summary><span class="mod-num">${m.label}</span><span><span class="mod-title">${esc(m.title)}</span><span class="mod-sum">${esc(m.summary)}</span></span><span class="mod-meta"><span>${d}/${m.lessons.length}</span>${bar(d, m.lessons.length, 'Progreso del módulo')}<span>${hours(min)}</span></span></summary>
              <ul class="mod-lessons">${m.lessons
                .map((l) => `<li data-emu="${l.emu ? l.emu.nivel : 'na'}"><a href="#${l.id}"><span class="dot${Course.isDone(l.id) ? ' done' : ''}"></span><span>${esc(l.title)}<span class="tags">${l.terminal ? '<span class="tag">terminal</span>' : ''}${l.lab ? '<span class="tag">lab</span>' : ''}${emuTag(l)}${l.pending ? '<span class="tag">en preparación</span>' : ''}</span></span><span class="min">${l.minutes ? l.minutes + ' min' : ''}</span></a></li>`)
                .join('')}</ul></details>`;
          })
          .join('')}</section>`;
    }
    return `<div class="page">
      <section class="hero">
        <p class="eyebrow">${all.length} lecciones · ${hours(Course.minutes)} de lectura · ${labs} labs</p>
        <h1>De un servidor de 5 dólares a producción segura en AWS</h1>
        <p class="lead">Aprende a elegir, desplegar, asegurar y auditar infraestructura por etapas. Primero en tus proyectos; después, como consultoría para otros.</p>
        <div class="btn-row">
          <a class="btn primary" href="#${next.id}">${done ? 'Continuar' : 'Empezar'}: ${esc(next.title)}</a>
          <a class="btn" href="#arquitectura">Elegir arquitectura para un proyecto</a>
        </div>
        <div class="overall">${bar(done, all.length, 'Progreso del curso')}<div class="overall-line"><span>${done} de ${all.length} lecciones completadas</span><span class="mono">${pct(done, all.length)} %</span></div></div>
        <ul class="stats"><li><b>${Course.c.modules.length}</b> módulos</li><li><b>${quizzes}</b> preguntas de escenario</li><li><b>${terms}</b> ejercicios de terminal</li><li><b>${labs}</b> labs</li><li><b>${localLabs}</b> con versión local, sin cuenta</li></ul>
      </section>

      <section>
        <div class="section-head"><h2>La escalera de infraestructura</h2><p>Todo el curso gira en torno a una decisión: en qué etapa debe estar un proyecto hoy y cuándo conviene subirlo. Toca cada etapa para ver qué incluye y qué riesgo aceptas.</p></div>
        <div id="ladder-slot">${ladder(state.stage)}</div>
      </section>

      <section>
        <div class="section-head"><h2>Ruta de aprendizaje</h2><p>Sigue el orden. Cada módulo usa el vocabulario del anterior.</p></div>
        <div class="route-filter" role="group" aria-label="Filtrar la ruta">
          <button type="button" class="btn small" data-filter="todo" aria-pressed="${state.filter !== 'local'}">Todo el curso</button>
          <button type="button" class="btn small" data-filter="local" aria-pressed="${state.filter === 'local'}">Lo que puedo hacer hoy sin cuenta de AWS</button>
          <span class="muted route-filter-note">${state.filter === 'local' ? 'Se ocultan las lecciones cuyo lab exige una cuenta real.' : `${localLabs} labs tienen versión local con el emulador.`} <a href="#m00-l04">Cómo funciona</a></span>
        </div>
        <div id="route" class="${state.filter === 'local' ? 'only-local' : ''}">${phases}</div>
      </section>

      <section>
        <div class="section-head"><h2>Herramientas</h2></div>
        <div class="tool-grid">
          <a class="tool" href="#arquitectura"><h3>Selector de arquitectura</h3><p>Describe un proyecto y obtén la etapa recomendada, sus componentes y el costo mensual desglosado.</p><span class="go">Abrir el selector</span></a>
          <a class="tool" href="#terminal"><h3>Gimnasio de terminal</h3><p>Todos los ejercicios de comandos del curso en un lugar: aws, docker, terraform, git y diagnóstico de Linux.</p><span class="go">Practicar comandos</span></a>
          <a class="tool" href="#auditoria"><h3>Kit de auditoría</h3><p>Lista de 51 controles con severidad, comando de verificación, puntaje por dominio y borrador de informe.</p><span class="go">Auditar un proyecto</span></a>
        </div>
      </section>
    </div>`;
  }

  // ---------- lección ----------
  function quizHtml(l) {
    const st = Store.s.quiz[l.id] || { a: [] };
    const answered = l.quiz.filter((_, i) => st.a[i] != null).length;
    const right = l.quiz.filter((q, i) => st.a[i] === q.answer).length;
    const finished = answered === l.quiz.length;
    const pass = finished && right / l.quiz.length >= 0.7;
    return `<section class="block quiz" id="quiz-block" aria-labelledby="quiz-h">
      <div class="block-head"><h2 id="quiz-h">Comprueba tu criterio</h2><span class="block-kind">Quiz · ${l.quiz.length} preguntas</span></div>
      ${l.quiz
        .map((q, qi) => {
          const chosen = st.a[qi];
          const locked = chosen != null;
          return `<div class="q"><p class="q-text">${qi + 1}. ${q.q}</p><div class="opts">${q.options
            .map((o, oi) => {
              let cls = 'opt';
              if (locked && oi === q.answer) cls += ' correct';
              else if (locked && oi === chosen) cls += ' wrong';
              return `<button type="button" class="${cls}" data-q="${qi}" data-o="${oi}"${locked ? ' disabled' : ''}>${o}</button>`;
            })
            .join('')}</div>${locked ? `<p class="why"><b>${chosen === q.answer ? 'Correcto.' : 'No es esa.'}</b> ${q.why}</p>` : ''}</div>`;
        })
        .join('')}
      <div class="quiz-foot"><span class="score ${finished ? (pass ? 'pass' : 'fail') : ''}">${finished ? `${right} de ${l.quiz.length} correctas${pass ? '. Lección completada.' : '. Repasa y vuelve a intentar.'}` : `${answered} de ${l.quiz.length} respondidas`}</span>${answered ? '<button type="button" class="btn small" data-act="quiz-reset">Reintentar</button>' : ''}</div>
    </section>`;
  }

  function labHtml(l) {
    const st = Store.s.lab[l.id] || {};
    const lab = l.lab;
    const emu = l.emu;
    const item = (text, key) => `<li><label><input type="checkbox" id="lab-${l.id}-${key}" data-lab="${key}"${st[key] ? ' checked' : ''}><span>${text}</span></label></li>`;
    const real = lab
      ? `<div class="lab-meta">${lab.time ? `<span class="chip">${esc(lab.time)}</span>` : ''}${lab.cost ? `<span class="chip cost">${esc(lab.cost)}</span>` : ''}</div>
      ${lab.intro ? `<p style="margin:0">${lab.intro}</p>` : ''}
      ${emu && emu.nivel === 'no' ? `<aside class="callout callout-warn"><p class="callout-label">Requiere cuenta real</p><p>${emu.nota}</p></aside>` : ''}
      <ul class="checks">${lab.steps.map((s, i) => item(s, 's' + i)).join('')}</ul>
      ${lab.cleanup.length ? `<h3>Limpieza: hazla siempre</h3><ul class="checks">${lab.cleanup.map((s, i) => item(s, 'c' + i)).join('')}</ul>` : ''}`
      : '';
    if (!emu || !emu.lab) {
      return `<section class="block lab" aria-labelledby="lab-h">
      <div class="block-head"><h2 id="lab-h">${esc(lab.title)}</h2><span class="block-kind">Lab en tu cuenta</span></div>
      ${real}
    </section>`;
    }
    const tab = Store.s.labTab === 'real' && lab ? 'real' : 'local';
    const local = `<div class="lab-meta">${emu.lab.time ? `<span class="chip">${esc(emu.lab.time)}</span>` : ''}<span class="chip cost">0 USD, sin cuenta</span><span class="chip chip-emu-${emu.nivel}">${EMU_LABEL[emu.nivel]}</span></div>
      <p style="margin:0" class="muted">Antes de empezar: emulador arrancado y variables cargadas en esta terminal. <a href="#m00-l04">Cómo se hace</a>. Ejecuta los pasos en orden y en la misma terminal: cada uno usa las variables del anterior. Haz clic en un comando para copiarlo.</p>
      ${emu.lab.intro ? `<p style="margin:0">${emu.lab.intro}</p>` : ''}
      <ul class="checks">${emu.lab.steps.map((s, i) => item(s, 'e' + i)).join('')}</ul>
      <aside class="callout callout-warn"><p class="callout-label">Lo que el emulador no te enseña aquí</p><p>${emu.nota}</p>${lab ? '<p>Cuando te salga de memoria, repítelo en tu cuenta con la otra pestaña: que funcione en local no prueba que funcione o sea seguro en AWS.</p>' : ''}</aside>`;
    return `<section class="block lab" aria-labelledby="lab-h">
      <div class="block-head"><h2 id="lab-h">${esc(tab === 'local' ? emu.lab.title : lab.title)}</h2><span class="block-kind">Lab</span></div>
      ${lab ? `<div class="tabs" role="tablist" aria-label="Dónde hacer el lab"><button type="button" role="tab" class="tab" data-labtab="local" aria-selected="${tab === 'local'}">En local, sin cuenta</button><button type="button" role="tab" class="tab" data-labtab="real" aria-selected="${tab === 'real'}">En tu cuenta de AWS</button></div>` : ''}
      <div class="lab-pane">${tab === 'local' ? local : real}</div>
    </section>`;
  }

  function lesson(l) {
    const m = l.mod;
    const prev = Course.lessons[l.pos - 1];
    const next = Course.lessons[l.pos + 1];
    const done = Course.isDone(l.id);
    if (l.pending) {
      return `<div class="page narrow"><header class="lesson-head"><div class="crumbs"><span>${esc(Course.phaseById[m.phase].title)}</span><span>/</span><span>${m.label} ${esc(m.title)}</span></div><h1>${esc(l.title)}</h1><p class="lead">Esta lección está en preparación.</p></header></div>`;
    }
    return `<article class="page narrow">
      <header class="lesson-head">
        <div class="crumbs"><span>${esc(Course.phaseById[m.phase].title)}</span><span>/</span><span>${m.label} ${esc(m.title)}</span><span>/</span><span>Lección ${l.n} de ${m.lessons.length}</span></div>
        <h1>${esc(l.title)}</h1>
        <p class="lead">${esc(l.summary)}</p>
        <div class="lesson-meta"><span class="chip">${l.minutes} min</span>${l.terminal ? '<span class="chip">Terminal</span>' : ''}${l.lab ? '<span class="chip">Lab</span>' : ''}${l.emu ? `<span class="chip chip-emu-${l.emu.nivel}">${EMU_LABEL[l.emu.nivel]}</span>` : ''}<span class="chip${done ? ' ok' : ''}" id="done-chip">${done ? 'Completada' : 'Pendiente'}</span></div>
      </header>
      <div class="objectives"><h2>Al terminar podrás</h2><ul>${l.objectives.map((o) => `<li>${o}</li>`).join('')}</ul></div>
      <div class="prose">${l.html}</div>
      ${l.terminal ? `<section class="block" aria-labelledby="term-h"><div class="block-head"><h2 id="term-h">Practica en la terminal</h2><span class="block-kind">Simulada · no gasta en AWS</span></div>${l.terminal.intro ? `<p style="margin:0">${l.terminal.intro}</p>` : ''}<div id="term-slot"></div></section>` : ''}
      <div id="lab-slot">${l.lab || (l.emu && l.emu.lab) ? labHtml(l) : ''}</div>
      <div id="quiz-slot">${quizHtml(l)}</div>
      <footer class="lesson-foot">
        <div class="done-row"><button type="button" class="btn${done ? '' : ' primary'}" data-act="toggle-done">${done ? 'Marcar como pendiente' : 'Marcar lección como completada'}</button><span class="muted" style="font-size:.9rem">Aprobar el quiz con 70 % o más también la completa.</span></div>
        <nav class="pager" aria-label="Lección anterior y siguiente">
          ${prev ? `<a class="prev" href="#${prev.id}"><span class="dir">Anterior</span><span>${esc(prev.title)}</span></a>` : ''}
          ${next ? `<a class="next" href="#${next.id}"><span class="dir">Siguiente</span><span>${esc(next.title)}</span></a>` : `<a class="next" href="#auditoria"><span class="dir">Siguiente</span><span>Audita tu primer proyecto</span></a>`}
        </nav>
      </footer>
    </article>`;
  }

  return { sidebar, home, ladder, lesson, quizHtml, labHtml };
})();
