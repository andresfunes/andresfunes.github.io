(() => {
  const panel = document.querySelector('#payments');
  const find = selector => panel.querySelector(selector);
  const es = document.documentElement.lang === 'es';
  const t = (a,b) => es ? b : a;
  const currency = new Intl.NumberFormat(es ? 'es-UY' : 'en-US', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const money = cents => '$' + currency.format(cents / 100);
  const form = find('form');
  const amount = find('input');
  const scenario = find('select');
  const states = {
    ready: [t('Ready','Listo'),t('Start by asking the bank to reserve the purchase amount.','Empezá pidiendo al banco que reserve el importe de la compra.')],
    declined: [t('Declined','Rechazado'),t('The bank declined the payment for insufficient funds. No money was reserved.','El banco rechazó el pago por fondos insuficientes. No se reservó dinero.')],
    authorized: [t('Authorized','Autorizado'),t('Funds are on hold. Capture the payment to charge the customer or void it to release the hold.','El dinero está reservado. Capturá el pago para cobrar o anulá la autorización para liberar los fondos.')],
    voided: [t('Voided','Anulado'),t('The hold was released. No charge or refund was needed.','La reserva se liberó sin cobrar al cliente. No hizo falta un reembolso.')],
    uncertain: [t('Response lost','Sin respuesta'),t('The gateway timed out after the bank processed the charge. Retry with the original key to recover the result or omit it to simulate a double charge.','La pasarela perdió la respuesta después del cobro. Reintentá con la misma clave para recuperar el resultado o sin clave para simular un doble cobro.')],
    captured: [t('Captured','Capturado'),t('The customer was charged. Replay the request to test duplicate protection or issue a refund.','Se cobró la compra. Repetí la solicitud para probar la protección contra duplicados o hacé un reembolso.')],
    duplicate: [t('Retry confirmed','Reintento confirmado'),t('The gateway only saw the second confirmation. Without a key, the bank processed the retry as another charge.', 'La pasarela solo recibió la segunda confirmación. Sin clave, el banco procesó el reintento como otro cobro.')],
    corrected: [t('Duplicate refunded','Duplicado devuelto'),t('Only the extra charge was refunded. The original purchase remains paid.', 'Se devolvió solo el cobro extra. La compra original sigue paga.')],
    refunded: [t('Refunded','Reembolsado'),t('The full charge was returned to the customer. The net amount is zero.','El cliente recuperó el importe completo. El cobro neto es cero.')]
  };
  const primary = {
    ready:t('Authorize','Autorizar'), authorized:t('Capture payment','Capturar pago'),
    uncertain:t('Retry with idempotency','Reintentar con idempotencia'), captured:t('Refund payment','Reembolsar'),
    duplicate:t('Refund duplicate','Devolver cobro extra'), corrected:t('Refund original','Devolver cobro original'),
    declined:t('New payment','Nuevo pago'),voided:t('New payment','Nuevo pago'),refunded:t('New payment','Nuevo pago')
  };
  let state, total, serial = 0, captureKey, refunded;
  // The ledger includes unkeyed charges that the idempotency cache cannot match.
  const ledger = [];
  const captures = new Map();
  const log = find('ol');
  function record(label,detail,target = log) {
    const entry = document.createElement('li');
    const code = document.createElement('code');
    code.textContent = detail;
    entry.append(label,code);
    target.prepend(entry);
  }
  // Each exchange contains the four messages in chronological order.
  const actors = [t('Merchant','Comercio'), t('Gateway','Pasarela'), t('Bank','Banco')];
  const routes = [[0,1],[1,2],[2,1],[1,0]];
  const diagrams = document.createElement('div');
  diagrams.className = 'pay-diagrams';
  form.after(diagrams);
  const player = document.createElement('div');
  player.className = 'trace-player';
  player.hidden = true;
  player.innerHTML = `<button type="button"></button><progress max="4" value="0" aria-label="${t('Playback','Reproducción')}"></progress><span></span>`;
  diagrams.before(player);
  const play = player.querySelector('button');
  const progress = player.querySelector('progress');
  const counter = player.querySelector('span');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const stepMs = 1550;
  const timelines = new WeakMap();
  function refreshDuration() {
    progress.max = routes.length * Math.max(1, ...Array.from(diagrams.children, view => timelines.get(view).length));
    counter.textContent = '0 / ' + progress.max;
  }
  let frame = null, elapsed = 0, startTime, currentStep = -1;
  function clearStep() {
    diagrams.querySelectorAll('.trace-active').forEach(row => row.classList.remove('trace-active'));
    diagrams.querySelectorAll('.trace-packet').forEach(dot => dot.remove());
  }
  function stopPlayback() {
    cancelAnimationFrame(frame);
    frame = null;
    elapsed = 0;
    currentStep = -1;
    clearStep();
    progress.value = 0;
    refreshDuration();
    play.textContent = t('▶ Play all','▶ Reproducir todo');
  }
  function tick(now) {
    elapsed = Math.max(0, now - startTime);
    progress.value = elapsed / stepMs;
    const step = Math.floor(elapsed / stepMs);
    if (step !== currentStep) {
      clearStep();
      currentStep = step;
      const finished = step >= progress.max;
      const phaseIndex = Math.floor(step / routes.length);
      const message = step % routes.length;
      counter.textContent = Math.min(step + 1, progress.max) + ' / ' + progress.max;
      for (const view of diagrams.children) {
        const track = timelines.get(view);
        // A shorter branch stays on its final exchange while the other finishes.
        track.show(Math.min(phaseIndex, track.length - 1));
        if (phaseIndex >= track.length) continue;
        const row = track.lines.children[message];
        row.classList.add('trace-active');
        const dot = document.createElement('span');
        dot.className = 'trace-packet';
        row.append(dot);
      }
      if (finished) {
        frame = null;
        elapsed = 0;
        play.textContent = t('↻ Replay','↻ Repetir');
        return;
      }
    }
    const fraction = Math.min(1, (elapsed / stepMs - step) / 0.8);
    for (const dot of diagrams.querySelectorAll('.trace-packet')) {
      const row = dot.parentElement;
      const lost = row.classList.contains('lost');
      const origin = row.classList.contains('reply') ? 100 : 0;
      const destination = lost ? 19 : 100 - origin;
      dot.style.left = (origin + (destination - origin) * fraction) + '%';
      dot.hidden = reducedMotion.matches || (lost && fraction === 1);
    }
    frame = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
      play.textContent = t('▶ Resume','▶ Continuar');
      return;
    }
    if (!elapsed) {
      diagrams.querySelectorAll('.trace-msg[aria-pressed=true]').forEach(row => row.setAttribute('aria-pressed','false'));
      diagrams.querySelectorAll('.pay-trace p').forEach(note => note.textContent = note.dataset.summary);
    }
    startTime = performance.now() - elapsed;
    play.textContent = t('Ⅱ Pause','Ⅱ Pausar');
    frame = requestAnimationFrame(tick);
  };
  function exchange(kind) {
    const value = money(total);
    const key = captureKey;
    const lost = kind === 'uncertain';
    const data = {
      authorized: [primary.ready,primary.ready,t('Hold','Reservar'),'00 · OK',states.authorized[0],t('The bank reserves','El banco reserva')+' '+value],
      declined: [primary.ready,primary.ready,t('Hold','Reservar'),'51',states.declined[0],states.declined[1]],
      voided: [t('Void','Anular'),t('Void','Anular'),t('Release','Liberar'),t('Released','Liberado'),states.voided[0],states.voided[1]],
      captured: [primary.authorized,t('Capture','Capturar'),key,'201',t('Confirmed','Confirmado'),t('The bank stores the charge under','El banco registra el cobro con la clave')+' '+key+' · '+value],
      uncertain: [primary.authorized,t('Capture','Capturar'),key,'201 ×','504',states.uncertain[1]],
      replay: [t('Retry with key','Reintento con clave'),t('Retry','Reintentar'),key,'200',t('Confirmed','Confirmado'),t('The bank recognizes the key and returns the saved result.','El banco reconoce la clave y devuelve el resultado guardado.')],
      duplicate: [t('Retry without key','Reintento sin clave'),t('Retry','Reintentar'),t('No key','Sin clave'),'201',t('Confirmed','Confirmado'),states.duplicate[1]],
      corrected: [primary.duplicate,t('Refund','Devolver'),t('Extra','Extra'),t('Returned','Devuelto'),t('Confirmed','Confirmado'),states.corrected[1]],
      refunded: [primary.captured,t('Refund','Devolver'),t('Original','Original'),t('Returned','Devuelto'),t('Confirmed','Confirmado'),states.refunded[1]]
    };
    const [title,...messages] = data[kind];
    const summary = messages.pop();
    return {title,messages,summary,lost,value};
  }
  function diagram(title, phases) {
    const view = document.createElement('div');
    view.className = 'pay-trace';
    view.innerHTML = `
      <small>${title}</small>
      <div class="trace-nav">
        <button type="button" aria-label="${t('Previous exchange','Etapa anterior')}">←</button>
        <strong aria-live="polite"></strong>
        <button type="button" aria-label="${t('Next exchange','Etapa siguiente')}">→</button>
      </div>
      <div class="trace-actors">${actors.map(name=>'<b>'+name+'</b>').join('')}</div>
      <div class="trace-lines"></div>
      <p aria-live="polite"></p>`;
    const [prev,next] = view.querySelectorAll('button');
    const lines = view.querySelector('.trace-lines');
    const note = view.querySelector('p');
    let index;
    function show(i) {
      if (index === i) return;
      index = i;
      prev.disabled = !i;
      next.disabled = i === phases.length-1;
      const phase = phases[i];
      view.querySelector('strong').textContent = (i+1)+' / '+phases.length+' · '+phase.title;
      note.textContent = phase.summary + ' ' + t('Select an arrow for details.', 'Tocá una flecha para ver el detalle.');
      note.dataset.summary = note.textContent;
      lines.replaceChildren();
      routes.forEach(([from,to],n) => {
        const lost = phase.lost && n === 2;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'trace-msg '+(n===1 || n===2 ? 'right ' : '')+(n>1?'reply ':'')+(lost?'lost':'');
        const route = actors[from]+' → '+actors[to];
        const details = [
          phase.title+' · '+phase.value,
          phase.messages[1]+' · '+phase.value,
          lost ? t('The bank charged the card, but its response never reached the gateway.','El banco cobró, pero su respuesta nunca llegó a la pasarela.') : phase.summary,
          phase.lost ? t('504 · The merchant cannot tell whether the payment went through.','504 · El comercio todavía no sabe si se cobró.') : phase.messages[3]+' · '+phase.summary
        ];
        btn.textContent = phase.messages[n];
        btn.setAttribute('aria-label',route+' · '+details[n]);
        btn.setAttribute('aria-pressed','false');
        btn.onclick = () => {
          stopPlayback();
          for (const row of lines.children) row.setAttribute('aria-pressed',String(row===btn));
          note.textContent = route+' · '+details[n];
        };
        lines.append(btn);
      });
    }
    timelines.set(view, {length: phases.length, lines, show});
    prev.onclick = () => { stopPlayback(); show(index-1); };
    next.onclick = () => { stopPlayback(); show(index+1); };
    show(phases.length-1);
    return view;
  }
  const phases = [];
  function showSingle() {
    player.hidden = phases.length === 0;
    diagrams.replaceChildren();
    if (phases.length) diagrams.append(diagram(t('Message sequence','Secuencia de mensajes'),phases));
    stopPlayback();
  }

  function render(next) {
    if (next === 'ready') phases.length = 0;
    else phases.push(exchange(next === 'captured' && state !== 'authorized' ? 'replay' : next));
    showSingle();
    find('.pay-compare').hidden = next !== 'uncertain';
    state = next;
    panel.dataset.state = state;
    const [label,hint] = states[state];
    const bank = {
      duplicate: t('Double charge','Doble cobro'),
      corrected: t('One charge left','Un cobro neto'),
      ready: t('No activity','Sin movimientos'),
      authorized: t('Funds on hold','Fondos reservados'),
      uncertain: t('Charged','Cobrado'),
      captured: t('Charged','Cobrado'),
      voided: t('Hold released','Reserva liberada')
    };
    find('.pay-ledger').textContent = bank[state] || label;
    find('.pay-status').textContent = state === 'captured' ? t('Confirmed','Confirmado') : label;
    find('.pay-hint').textContent = state === 'captured' && scenario.value === 'timeout'
      ? t('Retry successful. The gateway recovered the original result. The bank charged only once.',
          'Al reintentar, la pasarela recuperó la confirmación original. El banco cobró una sola vez.')
      : hint;
    const charged = ledger.reduce((sum, cents) => sum + cents, 0);
    if (state === 'duplicate') {
      find('.pay-hint').prepend('2 × ' + money(total) + ' = ' + money(charged) + '. ');
    }
    const values = [state === 'authorized' ? total : 0, charged, refunded, charged-refunded];
    panel.querySelectorAll('output').forEach((el,i) => el.textContent = money(values[i]));
    amount.disabled = scenario.disabled = state !== 'ready';
    find('.pay-main').textContent = primary[state];
    const secondary = find('.pay-alt');
    secondary.hidden = !['authorized','captured','uncertain'].includes(state);
    secondary.textContent = state === 'uncertain'
      ? t('Retry without idempotency','Reintentar sin idempotencia')
      : state === 'authorized' ? t('Void','Anular') : t('Replay capture','Repetir captura');
    find('.pay-empty').hidden = !!log.children.length;
  }
  function reset() {
    ledger.length = 0;
    captures.clear();
    total = refunded = 0;
    captureKey = 'cap_' + String(++serial).padStart(3,'0');
    log.replaceChildren();
    amount.setCustomValidity('');
    render('ready');
  }
  function retry(useKey, charges, history) {
    if (useKey && captures.has(captureKey)) {
      record(t('Saved result reused. No new charge.','Resultado recuperado sin otro cobro.'),captureKey+' · 200',history);
      return 'captured';
    }
    charges.push(total);
    record(t('Second charge','Segundo cobro')+' '+money(total),t('No key','Sin clave')+' · 201',history);
    return 'duplicate';
  }
  function capture(useKey = true) {
    if (state !== 'authorized') {
      render(retry(useKey, ledger, log));
      find('.pay-main').focus();
      return;
    }
    ledger.push(total);
    captures.set(captureKey,total);
    record(t('Bank charged','El banco cobró')+' '+money(total),captureKey+' · 201');
    if (scenario.value === 'timeout') {
      record(t('Gateway timeout','Tiempo de espera agotado'),captureKey+' · 504');
      render('uncertain');
      showComparison();
    } else render('captured');
  }

  const comparison = find('.pay-comparison');
  function closeComparison() {
    comparison.hidden = true;
    comparison.replaceChildren();
    find('.pay-controls').hidden = find('.pay-bank').hidden = false;
    showSingle();
    find('.pay-compare').focus();
  }
  function branch(useKey) {
    // Both retries start from the same bank snapshot, with independent refunds.
    const charges = [...ledger];
    const history = log.cloneNode(true);
    const result = retry(useKey, charges, history);
    const path = [...phases, exchange(useKey ? 'replay' : 'duplicate')];
    const title = useKey ? t('With idempotency','Con idempotencia') : t('Without idempotency','Sin idempotencia');
    let trace = diagram(title,path);
    diagrams.append(trace);
    const charged = charges.reduce((sum, cents) => sum + cents, 0);
    const card = document.createElement('div');
    card.className = 'pay-branch';
    card.dataset.result = result;
    card.innerHTML = `
      <h3>${useKey ? t('With idempotency','Con idempotencia') : t('Without idempotency','Sin idempotencia')}</h3>
      <code>${useKey ? captureKey : t('No key','Sin clave')}</code>
      <div class="pay-outcome" role="status">
        <b>${charges.length} × ${money(total)}</b>
        <strong>${money(charged)}</strong>
        <span>${useKey ? t('One charge','Un solo cobro') : t('Double charge','Doble cobro')}</span>
      </div>
      <p>${useKey ? t('The gateway recovered the first confirmation.','La pasarela recuperó la primera confirmación.') : t('The bank treated the retry as a new payment.','El banco procesó el reintento como un pago nuevo.')}</p>
      <div class="pay-net" aria-live="polite">${t('Net','Neto')} <b>${money(charged)}</b></div>
      <button type="button"></button>
      <small>${t('Transaction log','Movimientos')}</small>`;
    card.append(history);
    const button = card.querySelector('button');
    let returned = 0;
    button.textContent = primary[result];
    button.onclick = () => {
      returned += total;
      path.push(exchange(returned < charged ? 'corrected' : 'refunded'));
      const updated = diagram(title,path);
      trace.replaceWith(updated);
      trace = updated;
      stopPlayback();
      record(returned < charged ? t('Extra charge refunded','Cobro extra devuelto') : t('Refund issued','Reembolso emitido'),money(total),history);
      history.scrollTop = 0;
      card.querySelector('.pay-net b').textContent = money(charged - returned);
      button.disabled = returned === charged;
      button.textContent = button.disabled ? states.refunded[0] : primary.corrected;
    };
    return card;
  }
  function showComparison() {
    find('.pay-controls').hidden = find('.pay-bank').hidden = true;
    comparison.innerHTML = `
      <div class="pay-head"><h3 tabindex="-1">${t('One purchase, two retries','Una compra, dos reintentos')}</h3>
      <div class="pay-actions">
        <button type="button" class="pay-individual">${t('Individual retry','Reintento individual')}</button>
        <button type="button" class="pay-reset">↺ ${t('Reset','Reiniciar')}</button>
      </div></div>
      <p>${t('The gateway lost the response. The bank already charged','La pasarela perdió la respuesta. El banco ya cobró')} ${money(total)}. ${t('Each column starts from that same lost response.','Cada columna parte de la misma respuesta perdida.')}</p>`;
    comparison.querySelector('.pay-individual').onclick = closeComparison;
    comparison.querySelector('.pay-reset').onclick = restart;
    diagrams.replaceChildren();
    comparison.append(branch(true),branch(false));
    stopPlayback();
    comparison.hidden = false;
    comparison.querySelector('h3').focus({preventScroll:true});
    comparison.scrollIntoView({block:'start'});
  }
  find('.pay-compare').onclick = showComparison;
  amount.oninput = () => amount.setCustomValidity('');
  form.onsubmit = event => {
    event.preventDefault();
    if (!comparison.hidden) return;
    switch (state) {
      case 'ready': {
        const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(amount.value.trim());
        total = match ? Number(match[1])*100 + Number((match[2]||'').padEnd(2,'0')) : 0;
        if (!total) {
          amount.setCustomValidity(t('Enter 0.01 to 99999.99 without thousands separators.','Ingresá entre 0,01 y 99999,99 sin separadores de miles.'));
          amount.reportValidity();
          return;
        }
        record(t('Authorization requested','Autorización solicitada'),money(total));
        const declined = scenario.value === 'decline';
        record(declined ? t('Insufficient funds','Fondos insuficientes') : t('Funds reserved','Fondos reservados'),declined ? 'ISO 8583 · 51' : 'ISO 8583 · 00');
        render(declined ? 'declined' : 'authorized');
        break;
      }
      case 'authorized': case 'uncertain': capture(); break;
      case 'duplicate':
        refunded += total;
        record(t('Extra charge refunded','Cobro extra devuelto'),money(total));
        render('corrected');
        break;
      case 'corrected': case 'captured':
        refunded += total;
        record(t('Refund issued','Reembolso emitido'),money(total));
        render('refunded');
        break;
      default: reset(); amount.focus();
    }
  };
  find('.pay-alt').onclick = () => {
    if (state === 'uncertain') capture(false);
    else if (state === 'captured') capture();
    else if (state === 'authorized') {
      record(t('Hold released','Reserva liberada'),money(total));
      render('voided');
      find('.pay-main').focus();
    }
  };
  function restart() {
    if (!comparison.hidden) closeComparison();
    form.reset();
    reset();
    amount.focus();
  }
  find('.pay-reset').onclick = restart;
  reset();
  form.hidden = false;
})();
