(() => {
  const panel=document.querySelector('#pow');
  const get=key=>panel.querySelector('[data-pow="'+key+'"]');
  const es=document.documentElement.lang==='es';
  const t=(a,b)=>es?b:a;
  const fmt=(v,d=0)=>v.toLocaleString(es?'es-UY':'en-US',{maximumFractionDigits:d});
  const usd=v=>'USD '+fmt(v,Math.abs(v)<0.01?5:2);
  const workerURL=new URL('ticket-work.js',document.currentScript.src);
  function createSequence(){
    const view=document.createElement('div');
    view.className='pow-flow';
    view.innerHTML=`
      <div class="pow-lanes">
        <div class="pow-actors"><b>${t('Client','Cliente')}</b><b>${t('Simulated server','Servidor simulado')}</b></div>
        <div class="pow-steps"></div>
      </div>
      <div class="pow-guide">
        <small>${t('Message sequence','Secuencia de mensajes')}</small>
        <h3></h3><p></p>
        <div class="pow-tools">
          <button type="button" aria-label="${t('Previous step','Paso anterior')}">←</button>
          <button type="button"></button>
          <button type="button" aria-label="${t('Next step','Paso siguiente')}">→</button>
        </div>
        <div class="pow-progress"><progress></progress><span></span></div>
        <p class="pow-caption"></p>
      </div>`;
    panel.querySelector('.pow-live').after(view);
    const rows=view.querySelector('.pow-steps');
    const [prev,play,next]=view.querySelectorAll('button');
    const progress=view.querySelector('progress');
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const duration=1900;
    let steps=[],index=0,frame=null,elapsed=0,start=0;
    function pause(){
      cancelAnimationFrame(frame);
      frame=null;
      play.textContent=elapsed>=duration*steps.length?t('↻ Replay','↻ Repetir'):
        elapsed?t('▶ Resume','▶ Continuar'):t('▶ Play','▶ Reproducir');
    }
    function display(i){
      index=i;
      const [,title,detail]=steps[i];
      view.querySelector('h3').textContent=title;
      view.querySelector('.pow-guide p').textContent=detail;
      view.querySelector('.pow-progress span').textContent=(i+1)+' / '+steps.length;
      prev.disabled=i===0;
      next.disabled=i===steps.length-1;
      Array.from(rows.children).forEach((row,j)=>row.setAttribute('aria-pressed',j===i));
    }
    function paint(){
      const position=elapsed/duration;
      const i=Math.min(steps.length-1,Math.floor(position));
      if(index!==i)display(i);
      progress.value=position;
      const part=Math.min(1,(position-i)*1.2);
      rows.children[i].style.setProperty('--travel',(steps[i][0]==='back'?1-part:part)*100+'%');
    }
    function tick(now){
      elapsed=Math.min(duration*steps.length,Math.max(0,now-start));
      paint();
      if(elapsed===duration*steps.length)pause();
      else frame=requestAnimationFrame(tick);
    }
    function run(){
      if(elapsed>=duration*steps.length)elapsed=0;
      start=performance.now()-elapsed;
      play.textContent=t('Ⅱ Pause','Ⅱ Pausar');
      paint();
      frame=requestAnimationFrame(tick);
    }
    function seek(i){
      elapsed=i*duration;
      pause();
      paint();
    }
    play.onclick=()=>frame===null?run():pause();
    prev.onclick=()=>seek(index-1);
    next.onclick=()=>seek(index+1);
    function load(proof=null,reused=false){
      const id=proof?get('seed').textContent:'…';
      const bits=proof?.bits ?? get('bits').value;
      const n=proof?String(proof.n):'…';
      steps=[
        ['out',t('Request a ticket','Solicitar entrada'),t('The client requests a reservation. No ticket has been issued yet.','El cliente pide una reserva. Todavía no se emitió ninguna entrada.')],
        ['server',t('Generate challenge','Generar desafío'),t('The server generates a random challenge valid for 10 seconds.','El servidor genera un desafío aleatorio válido durante 10 segundos.')+' · '+id],
        ['back',t('Send challenge','Enviar desafío'),t('The server sends the challenge and difficulty to the browser.','El servidor envía el desafío y la dificultad al navegador.')+' · '+bits+' bits'],
        ['client',t('Solve locally','Resolver en el cliente'),proof?
          fmt(proof.n)+t(' candidates tested in ',' candidatos probados en ')+get('time').textContent+'.':
          t('A background task tries numbers until the score starts with the required number of zero bits.','El navegador prueba números en segundo plano hasta que el resultado empieza con la cantidad de bits en cero requerida.')],
        ['out',t('Submit proof','Enviar prueba'),t('Only the winning number is submitted for this challenge.','El cliente presenta el número que resolvió este desafío.')+' · n = '+n],
        ['server',t('Verify once','Verificar la prueba'),t('The server checks expiration and prior use, recalculates the score once and marks the challenge as spent.','El servidor revisa el vencimiento y el uso previo, recalcula el resultado una vez y marca el desafío como usado.')],
        ['back',t('Issue ticket','Emitir entrada'),t('One proof authorizes one simulated reservation.','Una prueba autoriza una sola reserva simulada.')]
      ];
      if(reused)steps.push(
        ['out',t('Resubmit proof','Reenviar prueba'),'n = '+n+' · '+t('The client repeats the same proof.','El cliente repite la misma prueba.')],
        ['server',t('Detect reuse','Detectar reutilización'),t('The server recognizes a spent challenge before doing any more work.','El servidor detecta que el desafío ya se usó antes de volver a calcular el resultado.')],
        ['back',t('Reject replay','Rechazar duplicado'),t('No second ticket is issued.','No se emite una segunda entrada.')]
      );
      rows.replaceChildren();
      steps.forEach(([direction,title],i)=>{
        const row=document.createElement('button');
        row.type='button';
        row.className='pow-step '+direction+(i>=7?' repeat':'');
        row.textContent=title;
        row.setAttribute('aria-label',(i+1)+'. '+title+' · '+({out:t('Client to server','Cliente a servidor'),back:t('Server to client','Servidor a cliente'),server:t('Server','Servidor'),client:t('Client','Cliente')})[direction]);
        row.onclick=()=>seek(i);
        rows.append(row);
      });
      view.querySelector('.pow-caption').textContent=proof?
        t('Replay of your reservation at a slower pace. Playback does not run the work again.','Reproducción en cámara lenta de tu reserva. La animación no repite el cálculo.'):
        t('Preview. Request a ticket above to see your own results.','Vista previa. Solicitá una entrada arriba para ver tus resultados.');
      progress.max=steps.length;
      const first=reused?7:0;
      display(first);
      seek(first);
      if(proof&&!motion.matches)run();
    }
    return {load,pause};
  }
  const sequence=createSequence();
  let worker, challenge;
  function verify(n) {
    if (!challenge || challenge.used || performance.now()>challenge.deadline) return false;
    if (!Number.isSafeInteger(n) || n<1 || n>2**30 ||
        ticketScore(challenge.seed,n)>=2**(32-challenge.bits)) return false;
    challenge.used=true;
    return true;
  }
  function reset(message) {
    worker?.terminate();
    worker=null;
    challenge=null;
    get('status').textContent=message;
    get('run').textContent=t('Request a ticket','Solicitar entrada');
    get('bits').disabled=false;
    get('again').disabled=true;
    for(const k of ['checks','time','verify','seed']) get(k).textContent='—';
    panel.dataset.phase='ready';
    sequence.load();
  }
  function model(){
    const requests=+get('volume').value;
    const rate=+get('rate').value;
    const hourly=+get('price').value;
    const revenue=+get('margin').value * +get('wins').value;
    const seconds=2**(+get('bits').value)/(rate*1e6);
    const hours=seconds*requests/3600;
    const cost=hours*hourly;
    const max=Math.max(revenue,cost,0.001);
    get('expected').textContent=fmt(2**(+get('bits').value));
    get('seconds').textContent=fmt(seconds,4)+' s';
    get('hours').textContent=fmt(hours,2)+' h';
    get('before').textContent=usd(revenue);
    get('cost').textContent=usd(cost);
    get('after').textContent=usd(revenue-cost);
    get('after').classList.toggle('negative',cost>revenue);
    get('bar1').style.width=100*revenue/max+'%';
    get('bar2').style.width=100*cost/max+'%';
    get('analysis').textContent=cost>revenue?
      t('Compute costs exceed the expected resale margin.','El costo de cómputo supera el margen de reventa estimado.'):
      t('The resale margin still covers the work.','El margen de reventa todavía cubre el costo del trabajo.');
    const minimum=Math.ceil(cost/Number(get('margin').value));
    get('analysis').textContent+=' '+t('Tickets needed to cover compute costs','Entradas que hay que revender para cubrir el cómputo')+' · '+fmt(minimum)+'.';
    for (const input of panel.querySelectorAll('input')) get(input.dataset.pow+'Value').textContent=fmt(+input.value,2);
  }
  panel.querySelectorAll('input').forEach(input=>input.oninput=model);
  get('bits').onchange=()=>{reset(t('Difficulty changed. Request a new ticket.','Cambió la dificultad. Solicitá otra entrada.'));model();};
  get('again').onclick=()=>{
    if(!verify(challenge.n)){
      get('status').textContent=t('Replay rejected. The ticket count stays at one.','Reutilización rechazada. Sigue habiendo una sola entrada.');
      get('again').disabled=true;
      sequence.load(challenge,true);
    }
  };
  get('run').onclick=()=>{
    if(worker){reset(t('Canceled. No ticket issued.','Cancelado. No se emitió ninguna entrada.'));return;}
    reset(t('Testing candidate numbers…','Probando números candidatos…'));
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    const bits=+get('bits').value;
    challenge={seed,bits,deadline:performance.now()+10000,used:false};
    panel.dataset.phase='working';
    get('bits').disabled=true;
    get('run').textContent=t('Cancel','Cancelar');
    get('seed').textContent=seed.toString(16).padStart(8,'0').toUpperCase();
    const fail=()=>reset(t('Could not complete the challenge. Try again.','No se pudo completar el desafío. Probá de nuevo.'));
    try {
      const active=worker=new Worker(workerURL);
      active.onerror=()=>{if(active===worker)fail();};
      active.onmessage=({data:{n,ms,done,expired}})=>{
        if(active!==worker)return;
        if(expired){reset(t('Time limit reached. Try a lower difficulty.','Se agotó el tiempo. Probá con menor dificultad.'));return;}
        get('checks').textContent=fmt(n);
        get('time').textContent=ms<0.1?'< 0.1 ms':fmt(ms,1)+' ms';
        if(!done)return;
        active.terminate();
        worker=null;
        if(!verify(n)){fail();return;}
        challenge.n=n;
        get('verify').textContent='1';
        get('bits').disabled=false;
        get('again').disabled=false;
        panel.dataset.phase='accepted';
        sequence.load(challenge);
        get('status').textContent=t('Proof accepted. One simulated ticket issued.','Prueba aceptada. Se emitió una entrada ficticia.');
        get('run').textContent=t('New challenge','Nuevo desafío');
      };
      active.postMessage({seed,bits});
    } catch {fail();}
  };
  reset(t('Ready for a new challenge.','Listo para un nuevo desafío.'));
  model();
})();
