// Selector de arquitectura: de las respuestas a una etapa de la escalera, con componentes y costo.
const Selector = (() => {
  const Q = {
    parts: {
      label: '¿Qué piezas tiene el proyecto?',
      multi: true,
      opts: [
        ['front', 'Frontend estático (SPA, docs)'],
        ['api', 'API siempre encendida'],
        ['ssr', 'Frontend con servidor (Next.js)'],
        ['db', 'PostgreSQL'],
        ['files', 'Archivos de usuarios'],
        ['jobs', 'Tareas programadas'],
        ['webhooks', 'Webhooks entrantes'],
        ['llm', 'LLM o API de pago por uso'],
      ],
    },
    traffic: { label: '¿Cuánto tráfico espera en los próximos 6 meses?', opts: [['t0', 'Menos de 1.000 peticiones al día'], ['t1', '1.000 a 50.000 al día'], ['t2', '50.000 a 1 millón al día'], ['t3', 'Más de 1 millón o picos fuertes']] },
    down: { label: '¿Qué pasa si se cae?', opts: [['d0', 'Unas horas no son problema'], ['d1', 'Minutos: hay clientes que pagan'], ['d2', 'Casi nunca: hay contrato o SLA']] },
    data: { label: '¿Qué datos guarda?', opts: [['s0', 'Nada sensible'], ['s1', 'Datos personales'], ['s2', 'Pagos, salud o financieros']] },
    budget: { label: '¿Cuánto puede pagar al mes en infraestructura?', opts: [['b0', 'Menos de 10 USD'], ['b1', '10 a 25'], ['b2', '25 a 60'], ['b3', '60 a 200'], ['b4', 'Más de 200']] },
    team: { label: '¿Quién la opera?', opts: [['solo', 'Una persona'], ['small', 'Equipo de 2 a 5 devs'], ['ops', 'Hay alguien dedicado a operaciones']] },
  };
  const PRESETS = {
    a: { name: 'Caso A: SaaS de fidelización', v: { parts: ['front', 'api', 'db', 'files'], traffic: 't1', down: 'd1', data: 's1', budget: 'b2', team: 'solo' } },
    b: { name: 'Caso B: bot conversacional', v: { parts: ['api', 'ssr', 'db', 'jobs', 'webhooks', 'llm'], traffic: 't1', down: 'd1', data: 's1', budget: 'b2', team: 'solo' } },
    c: { name: 'Caso C: librería y docs', v: { parts: ['front'], traffic: 't0', down: 'd0', data: 's0', budget: 'b0', team: 'solo' } },
  };
  const idx = (k, v) => Q[k].opts.findIndex((o) => o[0] === v);
  const money = (n) => (n === 0 ? '0' : n < 10 ? n.toFixed(1).replace('.', ',') : String(Math.round(n)));

  function decide(v) {
    const has = (p) => v.parts.includes(p);
    const backend = has('api') || has('ssr') || has('db') || has('jobs') || has('webhooks');
    const notes = [];
    if (!backend) return { stage: -1, need: -1, has, notes };
    const need = Math.max([0, 1, 2, 3][idx('traffic', v.traffic)], [0, 2, 3][idx('down', v.down)], [0, 1, 2][idx('data', v.data)]);
    const afford = idx('budget', v.budget);
    const cap = v.team === 'ops' ? 4 : 3;
    let want = need;
    if (need === 3 && v.traffic === 't3' && v.down === 'd2' && v.team === 'ops') want = 4;
    let stage = Math.min(want, afford, cap);
    if (afford >= 1) stage = Math.max(stage, 1);
    return { stage, need: want, afford, has, notes };
  }

  function items(stage, has) {
    const L = [];
    const add = (name, cost, sub) => L.push({ name, cost, sub });
    if (stage === -1) {
      add('S3 (archivos del sitio)', 0.1, 'Unos pocos GB');
      add('CloudFront', 0, 'Dentro de su capa gratuita permanente con tráfico bajo');
      add('Route 53 (zona del dominio)', 0.5);
      add('Certificado ACM', 0);
      return L;
    }
    if (stage === 0) {
      has('ssr') ? add('Lightsail 2 GB', 12, 'Incluye IPv4, disco y transferencia') : add('Lightsail 1 GB', 7, 'Incluye IPv4, disco y transferencia');
      if (has('db')) add('S3 (respaldos pg_dump)', 0.5);
      if (has('files')) add('S3 (archivos de usuarios)', 0.5, 'Unos 20 GB');
      add('Route 53 (zona del dominio)', 0.5);
      return L;
    }
    if (stage === 1 || stage === 2) {
      add('EC2 t4g.small', 12.3, stage === 1 ? 'API y PostgreSQL con Docker Compose' : 'Solo la aplicación');
      add('EBS gp3', stage === 1 ? 2.4 : 1.6, stage === 1 ? '30 GB' : '20 GB');
      add('IPv4 pública', 3.6);
      if (stage === 2 && has('db')) {
        add('RDS PostgreSQL db.t4g.micro', 12.4, 'Respaldos automáticos y recuperación a un punto en el tiempo');
        add('Almacenamiento RDS gp3', 2.3, '20 GB');
      }
      if (stage === 1 && has('db')) add('S3 (respaldos pg_dump)', 0.5);
      if (has('front')) add('S3 y CloudFront (frontends)', 1);
      if (has('files')) add('S3 (archivos de usuarios)', 0.5, 'Unos 20 GB');
      add('Route 53 (zona del dominio)', 0.5);
      add('CloudWatch (logs y alarmas)', stage === 1 ? 1.5 : 3);
      if (stage === 2) add('Staging encendido unas 40 h al mes', 2);
      add('SSM, Parameter Store, ACM, OIDC', 0);
      return L;
    }
    if (stage === 3) {
      add('Fargate ARM: API, 2 tareas', 29, '0,5 vCPU y 1 GB cada una');
      if (has('ssr')) add('Fargate ARM: frontend con servidor, 2 tareas', 29);
      if (has('jobs') || has('webhooks')) add('Fargate ARM: worker y cola SQS', 8, '0,25 vCPU y 0,5 GB');
      add('Balanceador ALB', 22, 'Cargo base más uso');
      if (has('db')) {
        add('RDS PostgreSQL db.t4g.small Multi-AZ', 47);
        add('Almacenamiento RDS Multi-AZ', 4.6, '20 GB');
      }
      add('IPv4 públicas (ALB y tareas)', 14.4);
      add('WAF con reglas administradas', 8);
      add('CloudWatch (logs, métricas, alarmas)', 8);
      add('Secrets Manager', 1.2, '3 secretos');
      if (has('front')) add('S3 y CloudFront (frontends)', 2);
      if (has('files')) add('S3 (archivos de usuarios)', 1.2, 'Unos 50 GB');
      add('Route 53 y ECR', 1);
      return L;
    }
    add('Fargate con auto scaling, varios servicios', 90);
    add('Balanceadores ALB (producción y staging)', 44);
    add('RDS db.t4g.medium Multi-AZ y réplica de lectura', 152);
    add('ElastiCache, 2 nodos pequeños', 23);
    add('NAT gateways en 2 zonas', 66, 'Más el tráfico procesado');
    add('WAF, GuardDuty, Security Hub, Config', 25);
    add('CloudWatch', 20);
    add('S3, CloudFront, Route 53, ECR, Secrets Manager', 10);
    return L;
  }

  function tiers(stage, has) {
    const edge = ['Route 53'];
    const compute = [];
    const data = [];
    const ops = [];
    if (stage === -1) {
      edge.push('CloudFront con certificado ACM');
      data.push('S3 privado con Origin Access Control');
      ops.push('GitHub Actions con OIDC: build, sync e invalidación');
      return { edge, compute, data, ops };
    }
    if (has('front')) edge.push('CloudFront y S3 para los frontends');
    if (stage <= 2) edge.push("Caddy con Let's Encrypt en la instancia");
    else edge.push('ALB con certificado ACM', 'WAF');
    if (stage === 0) compute.push('Lightsail con Docker Compose: API');
    else if (stage <= 2) compute.push('EC2 t4g.small con Docker Compose: API');
    else compute.push('ECS Fargate: API en 2 zonas' + (stage === 4 ? ' con auto scaling' : ''));
    if (has('ssr')) compute.push(stage <= 2 ? 'Contenedor Next.js en la misma instancia' : 'ECS Fargate: frontend con servidor');
    if (has('jobs')) compute.push(stage <= 2 ? 'Tareas programadas dentro de la app (una sola instancia)' : 'EventBridge Scheduler');
    if (stage >= 3 && (has('jobs') || has('webhooks'))) compute.push('Worker con cola SQS');
    if (has('db')) data.push(stage <= 1 ? 'PostgreSQL en la misma instancia' : stage === 2 ? 'RDS PostgreSQL, una zona' : stage === 3 ? 'RDS PostgreSQL Multi-AZ' : 'RDS Multi-AZ con réplica de lectura');
    if (has('db') && stage <= 1) data.push('pg_dump diario cifrado a S3');
    if (has('files')) data.push('S3 privado con URLs prefirmadas');
    if (stage === 4) data.push('ElastiCache');
    if (stage === 0) ops.push('SSH endurecido', 'Respaldo por cron', 'Monitoreo externo');
    if (stage >= 1) ops.push('Acceso por SSM', 'GitHub Actions con OIDC', stage >= 3 ? 'Secrets Manager' : 'Parameter Store', 'CloudWatch Logs');
    if (stage >= 2) ops.push('Terraform', 'Alarmas');
    if (stage >= 3) ops.push('GuardDuty', 'Auto scaling');
    if (stage === 4) ops.push('Cuentas separadas con Organizations');
    return { edge, compute, data, ops };
  }

  function advice(v, d) {
    const A = [];
    const link = (id, text) => `<a href="#${id}">${text}</a>`;
    const has = d.has;
    if (d.stage === -1) {
      A.push('Para documentación de un proyecto abierto, GitHub Pages cuesta 0 y es suficiente. Usa S3 y CloudFront cuando quieras dominio, caché y cabeceras bajo tu control. ' + link('m06-l03', 'Ver S3 y CloudFront'));
      return A;
    }
    if (has('webhooks')) A.push('Los webhooks exigen un endpoint HTTPS que responda en segundos: verifica la firma, guarda el evento y responde 200; procesa después. ' + link('m12-l03', 'Webhooks seguros'));
    if (has('llm')) A.push('El LLM se factura aparte y es el costo más impredecible del proyecto: pon tope de gasto en el proveedor, límite por usuario y timeout. ' + link('m12-l04', 'Abuso y límites'));
    if (has('jobs') && d.stage <= 2) A.push('Con una sola instancia, el cron dentro de la app es seguro. Al pasar a dos se duplica: muévelo a un programador externo o usa un lock. ' + link('m14-l02', 'Apps sin estado y trabajos'));
    if (has('ssr')) A.push('Next.js necesita un proceso Node encendido. Si el dashboard no usa renderizado en servidor, expórtalo como estático y sírvelo desde CloudFront. ' + link('m08-l04', 'Desplegar frontends'));
    if (has('files')) A.push('El bucket de archivos nunca es público: sube y descarga con URLs prefirmadas de corta duración. ' + link('m05-l03', 'S3 a fondo'));
    if (v.data !== 's0') A.push('Con datos personales: cifrado en reposo, TLS en todas las conexiones, rol de base de datos sin superusuario y respaldos con restauración probada. ' + link('m11-l04', 'Cifrado'));
    if (v.data === 's2') A.push('Con pagos o salud: no guardes datos de tarjeta, delega en la pasarela, y revisa las obligaciones legales de tu país antes de lanzar.');
    if (d.stage === 3 && v.team === 'solo') A.push('Con una sola persona, la etapa 3 solo es sostenible si todo está en Terraform y las alarmas avisan antes que los clientes. ' + link('m09-l01', 'Terraform'));
    if (d.stage >= 3) A.push('El costo no incluye NAT gateway: las tareas van en subnets públicas con security groups estrictos. Con NAT en una zona suma unos 33 USD. ' + link('m03-l03', 'Salida a internet'));
    return A;
  }

  function result(v) {
    const d = decide(v);
    const L = items(d.stage, d.has);
    const total = L.reduce((a, i) => a + i.cost, 0);
    const T = tiers(d.stage, d.has);
    const st = d.stage >= 0 ? STAGES[d.stage] : null;
    const tier = (name, list) => (list.length ? `<div class="tier"><span class="tier-name">${name}</span><div class="tier-items">${list.map((n) => `<span class="node">${esc(n)}</span>`).join('')}</div></div>` : '');
    let gap = '';
    if (d.stage >= 0 && d.need > d.stage) {
      const why = d.afford < d.need ? 'el presupuesto' : 'el tamaño del equipo';
      gap = `<div class="callout callout-warn"><p class="callout-label">Brecha</p><p>Lo que respondiste sobre tráfico, caídas y datos pide la etapa ${d.need} (${esc(STAGES[d.need].name.toLowerCase())}, ${STAGES[d.need].cost} USD al mes), pero ${why} alcanza para la etapa ${d.stage}. Puedes operar así si el dueño del negocio acepta por escrito este riesgo: ${esc(st.risk)}</p></div>`;
    } else if (d.stage >= 0 && d.afford > d.stage + 1) {
      gap = `<div class="callout callout-tip"><p class="callout-label">Te sobra presupuesto</p><p>No subas de etapa solo porque puedes pagarla: cada etapa agrega piezas que operar. Invierte la diferencia en un entorno de staging, respaldos en otra región y monitoreo.</p></div>`;
    }
    const adv = advice(v, d);
    return `<div class="block">
      <div class="verdict">
        <p class="eyebrow">Recomendación</p>
        <h2>${st ? `Etapa ${st.n}: ${esc(st.name)}` : 'Sitio estático en S3 y CloudFront'}</h2>
        <p class="big-cost">≈ ${money(total)} USD/mes</p>
      </div>
      ${gap}
      <div><h3>Arquitectura</h3><div class="tiers">${tier('Borde', T.edge)}${tier('Cómputo', T.compute)}${tier('Datos', T.data)}${tier('Operación', T.ops)}</div></div>
      <div><h3>Costo mensual estimado</h3><div class="table-wrap"><table class="invoice"><thead><tr><th>Componente</th><th>USD/mes</th></tr></thead><tbody>${L.map((i) => `<tr><td>${esc(i.name)}${i.sub ? `<span class="sub">${esc(i.sub)}</span>` : ''}</td><td>${money(i.cost)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total aproximado</td><td>${money(total)}</td></tr></tfoot></table></div>
      <p class="muted" style="font-size:.82rem;margin:.6em 0 0">Precios orientativos en us-east-1, sin impuestos ni créditos, con tráfico de salida dentro de los 100 GB gratuitos. Verifica en la calculadora de AWS antes de cotizar a un cliente.</p></div>
      ${st ? `<div><h3>Riesgo que aceptas</h3><p style="margin:0">${esc(st.risk)}</p></div><div><h3>Sube de etapa cuando</h3><p style="margin:0">${esc(st.up)}</p></div>` : ''}
      ${adv.length ? `<div><h3>Para este proyecto en particular</h3><ul class="plain-list">${adv.map((a) => `<li>${a}</li>`).join('')}</ul></div>` : ''}
      ${st ? `<div><h3>Estudia para construirla</h3><div class="btn-row">${st.study.map((id) => `<a class="btn small" href="#${Course.modById[id].lessons[0].id}">${Course.modById[id].label} · ${esc(Course.modById[id].title)}</a>`).join('')}</div></div>` : ''}
    </div>`;
  }

  const current = () => Store.s.selector || JSON.parse(JSON.stringify(PRESETS.a.v));

  function page() {
    const v = current();
    const field = (k) => {
      const q = Q[k];
      return `<fieldset><legend>${q.label}</legend><div class="choices">${q.opts
        .map(([val, label]) => {
          const checked = q.multi ? v[k].includes(val) : v[k] === val;
          return `<label class="choice"><input type="${q.multi ? 'checkbox' : 'radio'}" name="sel-${k}" id="sel-${k}-${val}" value="${val}"${checked ? ' checked' : ''}><span>${label}</span></label>`;
        })
        .join('')}</div></fieldset>`;
    };
    return `<div class="page">
      <header class="lesson-head"><p class="eyebrow">Herramienta</p><h1>Selector de arquitectura</h1><p class="lead">Responde seis preguntas sobre un proyecto y obtén la etapa de la escalera que le corresponde, con sus componentes y su costo. Empieza con uno de los casos del curso o describe el tuyo.</p>
      <div class="btn-row">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" class="btn small" data-preset="${k}">${esc(p.name)}</button>`).join('')}</div></header>
      <div class="split">
        <form class="form block" id="selector-form">${Object.keys(Q).map(field).join('')}</form>
        <div class="result" id="selector-result" aria-live="polite">${result(v)}</div>
      </div>
    </div>`;
  }

  function bind(main) {
    const read = () => {
      const form = main.querySelector('#selector-form');
      const v = {};
      for (const k of Object.keys(Q)) {
        const els = [...form.querySelectorAll(`[name="sel-${k}"]`)];
        v[k] = Q[k].multi ? els.filter((e) => e.checked).map((e) => e.value) : (els.find((e) => e.checked) || els[0]).value;
      }
      return v;
    };
    main.addEventListener('change', (e) => {
      if (!e.target.closest('#selector-form')) return;
      const v = read();
      Store.s.selector = v;
      Store.save();
      main.querySelector('#selector-result').innerHTML = result(v);
    });
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      Store.s.selector = JSON.parse(JSON.stringify(PRESETS[b.getAttribute('data-preset')].v));
      Store.save();
      main.innerHTML = page();
    });
  }

  return { page, bind, decide, items };
})();
