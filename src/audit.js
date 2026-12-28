// Kit de auditoría: puntúa una infraestructura contra los controles y genera el borrador del informe.
const Audit = (() => {
  const STATUS = { ok: ['Cumple', 1], partial: ['Parcial', 0.5], fail: ['No cumple', 0], na: ['No aplica', null] };
  const ALL = AUDIT.flatMap((d) => d.controls.map((c) => Object.assign(c, { domain: d })));
  const EMU_AUDIT = (window.EMU && window.EMU.audit) || {};
  const today = () => new Date().toISOString().slice(0, 10);
  const blank = () => ({ client: '', date: today(), example: false, st: {}, notes: {} });
  const state = () => {
    if (!Store.s.audit) Store.s.audit = Object.assign(JSON.parse(JSON.stringify(AUDIT_EXAMPLE)), { date: today() });
    return Store.s.audit;
  };

  function score(controls, a) {
    let got = 0;
    let max = 0;
    let seen = 0;
    for (const c of controls) {
      const v = a.st[c.id];
      if (!v) continue;
      seen++;
      if (v === 'na') continue;
      const w = SEVERITY[c.sev].weight;
      max += w;
      got += w * STATUS[v][1];
    }
    return { pct: max ? Math.round((got / max) * 100) : null, seen, total: controls.length };
  }
  const findings = (a) =>
    ALL.filter((c) => a.st[c.id] === 'fail' || a.st[c.id] === 'partial').sort((x, y) => SEVERITY[y.sev].weight - SEVERITY[x.sev].weight || (a.st[x.id] === 'fail' ? -1 : 1));
  const level = (p) => (p == null ? ['', 'Sin evaluar'] : p >= 80 ? ['good', 'Sólida'] : p >= 55 ? ['mid', 'Con brechas'] : ['bad', 'Débil']);

  function report(a) {
    const total = score(ALL, a);
    const f = findings(a);
    const bySev = (s) => f.filter((c) => c.sev === s);
    const name = a.client || 'Proyecto';
    const line = (c) => `| ${c.id} | ${SEVERITY[c.sev].label} | ${STATUS[a.st[c.id]][0]} | ${c.domain.name} | ${c.text} |`;
    const detail = (c, i) =>
      `### ${i + 1}. ${c.text}\n\n- **Severidad:** ${SEVERITY[c.sev].label}\n- **Estado:** ${STATUS[a.st[c.id]][0]}\n- **Dominio:** ${c.domain.name}\n- **Evidencia:** ${a.notes[c.id] || '_(agrega aquí la salida del comando o la captura)_'}\n${c.cmd ? `- **Cómo se verificó:** \`${c.cmd}\`\n` : ''}- **Recomendación:** ${c.rec}\n`;
    const road = (days, list) => `### Primeros ${days} días\n\n${list.length ? list.map((c) => `- [ ] ${c.rec} _(${c.id})_`).join('\n') : '- Sin acciones en este plazo.'}\n`;
    return `# Informe de auditoría de infraestructura y seguridad

**Cliente:** ${name}
**Fecha:** ${a.date || today()}
**Alcance:** cuenta de AWS, repositorios y pipeline de despliegue, con acceso de solo lectura autorizado por escrito.

## Resumen ejecutivo

La postura general es **${level(total.pct)[1].toLowerCase()}**, con un puntaje de **${total.pct == null ? 'n/d' : total.pct + '/100'}** sobre ${total.seen} controles evaluados de ${total.total}.

Se encontraron ${f.length} hallazgos: ${bySev('critica').length} críticos, ${bySev('alta').length} altos, ${bySev('media').length} medios y ${bySev('baja').length} bajos.
${bySev('critica').length ? `\nLos hallazgos críticos exponen al negocio a pérdida de datos o a la toma de control de la cuenta y deben resolverse antes que cualquier otra mejora.\n` : ''}
## Puntaje por dominio

| Dominio | Puntaje | Evaluados |
|---|---|---|
${AUDIT.map((d) => {
  const s = score(d.controls, a);
  return `| ${d.name} | ${s.pct == null ? 'n/d' : s.pct + '/100'} | ${s.seen}/${s.total} |`;
}).join('\n')}

## Tabla de hallazgos

| Id | Severidad | Estado | Dominio | Control |
|---|---|---|---|---|
${f.map(line).join('\n') || '| | | | | Sin hallazgos |'}

## Detalle de hallazgos

${f.map(detail).join('\n') || 'Sin hallazgos.'}
## Hoja de ruta

${road(30, f.filter((c) => SEVERITY[c.sev].days === 30))}
${road(60, f.filter((c) => SEVERITY[c.sev].days === 60))}
${road(90, f.filter((c) => SEVERITY[c.sev].days === 90))}
## Método

Revisión contra ${total.total} controles en ${AUDIT.length} dominios, con verificación por línea de comandos y revisión manual de configuración y código. Los puntajes ponderan cada control por su severidad. Este informe refleja el estado en la fecha indicada.
`;
  }

  function board(a) {
    const total = score(ALL, a);
    const f = findings(a);
    const [cls, word] = level(total.pct);
    const count = (s) => f.filter((c) => c.sev === s).length;
    return `<div class="block"><div class="scoreboard">
      <div class="gauge"><span class="eyebrow">Puntaje</span><b>${total.pct == null ? '–' : total.pct}</b><span class="lvl ${cls}">${word}</span><span class="muted" style="font-size:.82rem">${total.seen} de ${total.total} controles evaluados</span></div>
      <div class="dom-bars">${AUDIT.map((d) => {
        const s = score(d.controls, a);
        return `<div class="dom-bar"><span>${esc(d.name)}</span><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.pct || 0}" aria-label="${esc(d.name)}"><span style="width:${s.pct || 0}%"></span></div><span class="v">${s.pct == null ? '–' : s.pct}</span></div>`;
      }).join('')}</div>
    </div>
    <div class="sev-counts">${Object.keys(SEVERITY).map((s) => `<span class="sev sev-${s}">${count(s)} ${SEVERITY[s].label.toLowerCase()}${count(s) === 1 ? '' : 's'}</span>`).join('')}</div></div>`;
  }

  function page() {
    const a = state();
    const seg = (c) => `<div class="seg" role="group" aria-label="Estado del control">${Object.entries(STATUS).map(([k, [label]]) => `<button type="button" data-ctl="${c.id}" data-v="${k}" aria-pressed="${a.st[c.id] === k}">${label}</button>`).join('')}</div>`;
    const ctl = (c) => `<div class="ctl"><div class="ctl-main"><p class="ctl-text"><span class="sev sev-${c.sev}">${SEVERITY[c.sev].label}</span>${esc(c.text)}${EMU_AUDIT[c.id] ? ' <span class="tag tag-emu-completo">emulador</span>' : ''}</p>${seg(c)}</div>
      <details><summary>Cómo verificarlo y evidencia</summary><div>
        ${c.cmd ? `<code class="cmdline">${esc(c.cmd)}</code>` : '<span class="muted">Revisión manual: entrevista, código o documentación.</span>'}
        <span><b>Recomendación:</b> ${esc(c.rec)} <a href="#${c.lesson}">Ver la lección</a></span>
        <div class="field"><label for="note-${c.id}">Evidencia encontrada</label><input type="text" id="note-${c.id}" data-note="${c.id}" value="${esc(a.notes[c.id] || '')}" placeholder="Qué viste: recurso, salida del comando, archivo"></div>
      </div></details></div>`;
    return `<div class="page audit">
      <header class="lesson-head"><p class="eyebrow">Herramienta</p><h1>Kit de auditoría</h1><p class="lead">${ALL.length} controles en ${AUDIT.length} dominios. Marca cada uno, anota la evidencia y obtén el puntaje y el borrador del informe. Úsalo primero con tus proyectos y después con cada cliente.</p></header>
      ${a.example ? `<div class="banner"><span>Estás viendo una auditoría de ejemplo con datos de muestra.</span><button type="button" class="btn small" data-act="audit-new">Empezar una auditoría en blanco</button></div>` : ''}
      <div class="callout callout-danger"><p class="callout-label">Antes de auditar a un tercero</p><p>Ejecuta estos comandos solo con autorización escrita del dueño de la cuenta y con un rol de solo lectura. El módulo 16 explica el alcance, la carta de autorización y el rol. <a href="#m16-l02">Alcance, autorización y ética</a></p></div>
      <div class="callout callout-tip"><p class="callout-label">Practica sin riesgo</p><p>Con el emulador local puedes sembrar una cuenta con 17 fallos, auditarla con este kit y corregirla. Los controles con la etiqueta <span class="tag tag-emu-completo">emulador</span> tienen un comando que funciona tal cual contra ella. <a href="#m16-l03">Ir al lab de la cuenta sembrada</a></p></div>
      <div class="audit-top"><div class="field"><label for="audit-client">Cliente o proyecto</label><input type="text" id="audit-client" value="${esc(a.client)}" placeholder="Nombre del proyecto"></div><div class="field"><label for="audit-date">Fecha</label><input type="date" id="audit-date" value="${esc(a.date)}"></div></div>
      <div id="audit-board">${board(a)}</div>
      ${AUDIT.map((d) => `<section class="domain"><h3>${esc(d.name)}<small>${d.controls.length} controles</small></h3><div class="controls">${d.controls.map(ctl).join('')}</div></section>`).join('')}
      <section class="block report"><div class="block-head"><h2>Borrador del informe</h2><span class="block-kind">Markdown</span></div>
        <p style="margin:0" class="muted">Se actualiza con cada cambio. Cópialo a tu editor, completa la evidencia y redacta el impacto para el negocio de cada hallazgo antes de entregarlo.</p>
        <label class="visually-hidden" for="audit-report">Informe en Markdown</label>
        <textarea id="audit-report" readonly spellcheck="false">${esc(report(a))}</textarea>
        <div class="btn-row"><button type="button" class="btn primary" data-act="audit-copy">Copiar informe</button>${a.example ? '' : '<button type="button" class="btn" data-act="audit-new">Borrar y empezar de nuevo</button>'}</div>
      </section>
    </div>`;
  }

  function refresh(main) {
    const a = state();
    main.querySelector('#audit-board').innerHTML = board(a);
    main.querySelector('#audit-report').value = report(a);
  }

  function bind(main) {
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ctl]');
      if (b) {
        const a = state();
        const id = b.getAttribute('data-ctl');
        const v = b.getAttribute('data-v');
        if (a.st[id] === v) delete a.st[id];
        else a.st[id] = v;
        Store.save();
        b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(a.st[id] === x.getAttribute('data-v'))));
        refresh(main);
        return;
      }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.getAttribute('data-act');
      if (name === 'audit-new') {
        Store.s.audit = blank();
        Store.save();
        main.innerHTML = page();
        window.scrollTo(0, 0);
        toast('Auditoría en blanco lista');
      }
      if (name === 'audit-copy') copyText(main.querySelector('#audit-report').value, 'Informe copiado');
    });
    main.addEventListener('input', (e) => {
      const t = e.target;
      if (!t.closest('.audit')) return;
      const a = state();
      if (t.id === 'audit-client') a.client = t.value;
      else if (t.id === 'audit-date') a.date = t.value;
      else if (t.hasAttribute('data-note')) a.notes[t.getAttribute('data-note')] = t.value;
      else return;
      Store.save();
      main.querySelector('#audit-report').value = report(a);
    });
  }

  return { page, bind, score, report, ALL };
})();
