(() => {
  const root = document.querySelector('#zones');
  const es = document.documentElement.lang === 'es';
  const t = (en,sp) => es ? sp : en;
  const maps = root.querySelectorAll('.zone-demo svg');
  const result = root.querySelector('[role=status]');
  const zones = [];
  let seed = 47;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let id=1; id<=1000; id++) {
    const x = 16 + random()*688, y = 16 + random()*368;
    // Ordered points on an ellipse keep the fan valid from any vertex.
    const rx=10+random()*16, ry=10+random()*16;
    const points = Array.from({length:6}, (_,i) => {
      const angle = i*Math.PI/3 + id + (random()-0.5)*0.5;
      return [x+rx*Math.cos(angle),y+ry*Math.sin(angle)];
    });
    const xs = points.map(p=>p[0]), ys = points.map(p=>p[1]);
    const minX=Math.min(...xs), maxX=Math.max(...xs);
    const minY=Math.min(...ys), maxY=Math.max(...ys);
    // Fan triangles (v0, vi, vi+1), for i = 1 through n-2.
    const [originX,originY]=points[0];
    const triangles=points.slice(1,-1).map(([a,b],i)=>{
      const [c,d]=points[i+2];
      const ux=a-originX, uy=b-originY, vx=c-originX, vy=d-originY;
      const det=ux*vy-uy*vx;
      return {ax:vy/det, ay:-vx/det, bx:-uy/det, by:ux/det};
    });
    const zone = {id,points,originX,originY,triangles,minX,minY,maxX,maxY};
    zones.push(zone);
  }
  function contains(zone,x,y) {
    const dx=x-zone.originX, dy=y-zone.originY;
    for(const tri of zone.triangles) {
      const a=tri.ax*dx+tri.ay*dy;
      const b=tri.bx*dx+tri.by*dy;
      const c=1-a-b;
      if(a>=-1e-12 && b>=-1e-12 && c>=-1e-12) return true;
    }
    return false;
  }
  const paths = items => items.map(z=>'M'+z.points.join(' ')+'Z').join('');
  const background = paths(zones);
  for (const map of maps) map.querySelector('.all').setAttribute('d',background);
  const timeFormat = new Intl.NumberFormat(es ? 'es-UY' : 'en-US', {maximumSignificantDigits:3});
  function search(method,x,y) {
    let candidates = zones;
    if (method === 'box') {
      candidates = zones.filter(z=>x>=z.minX && x<=z.maxX && y>=z.minY && y<=z.maxY);
    }
    return {candidates, matches:candidates.filter(z=>contains(z,x,y))};
  }
  // Batch short queries so timer granularity doesn't turn fast lookups into zeroes.
  function measure(method,x,y) {
    let sample = search(method,x,y);
    let runs=0, elapsed=0;
    const batch = 8;
    const start=performance.now();
    do {
      for(let i=0;i<batch;i++) sample=search(method,x,y);
      runs+=batch;
      elapsed=performance.now()-start;
    } while(elapsed<4 && runs<batch*256);
    return {...sample, us:elapsed*1000/runs};
  }
  let x=340,y=180;
  function locate(px,py) {
    x=Math.max(0,Math.min(719,Math.round(px)));
    y=Math.max(0,Math.min(399,Math.round(py)));
    const samples=['all','box'].map(method=>measure(method,x,y));
    maps.forEach((map,i)=>{
      const {candidates,matches,us}=samples[i];
      const card=map.parentElement;
      card.querySelector('.count').textContent=candidates.length;
      card.querySelector('.duration').textContent=us ? timeFormat.format(us)+' µs' : t('Below resolution','Sin precisión');
      map.querySelector('.pin').setAttribute('transform','translate('+x+' '+y+')');
      if(i===1){
        const rectangles=candidates.map(z=>'M'+z.minX+' '+z.minY+'H'+z.maxX+'V'+z.maxY+'H'+z.minX+'Z');
        map.querySelector('.boxes').setAttribute('d',rectangles.join(''));
        map.querySelector('.candidates').setAttribute('d',paths(candidates));
      }
      map.querySelector('.matches').setAttribute('d',paths(matches));
    });
    const matches=samples[0].matches;
    root.querySelector('.remaining').textContent=samples[1].candidates.length;
    root.querySelector('.found').textContent=matches.length;
    const same=samples.every(s=>matches.length===s.matches.length && matches.every((zone,i)=>zone===s.matches[i]));
    result.textContent=same ? t('Both found','Ambas búsquedas encontraron')+' '+matches.length+' '+(matches.length===1?t('zone','zona'):t('zones','zonas'))+
      (matches.length?' · '+matches.map(z=>'#'+z.id).join(', '):'') : t('Results differ','Los resultados difieren');
    root.querySelector('.saved').textContent=timeFormat.format(100*(1-samples[1].candidates.length/zones.length))+'%';
  }
  for(const map of maps){
    map.onpointerdown = e => {
      const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
      locate(p.x,p.y);
    };
    map.onkeydown = e => {
      const delta={ArrowUp:[0,-8],ArrowDown:[0,8],ArrowRight:[8,0],ArrowLeft:[-8,0]}[e.key];
      if(delta){ e.preventDefault();locate(x+delta[0],y+delta[1]); }
    };
  }
  root.querySelector('.zone-summary button').onclick=()=>locate(random()*720,random()*400);
  locate(x,y);

  // Illustrative samples only. The historical means are 200 and 2 ms.
  const series = [
    [100,260,80,420,140,180,60,480,110,170],
    [1.9,2.1,2,2.2,1.8,2,2.1,1.9,2,2]
  ];
  const run = root.querySelector('.latency-run');
  const caption = root.querySelector('.latency-actions span');
  const cards = [...root.querySelectorAll('.latency-card')];
  const bars = cards.map((card,k) => {
    const samples=series[k];
    const chart=card.querySelector('.latency-chart');
    return samples.map((ms,i)=>{
      const bar=document.createElement('i');
      bar.style.height=ms/5+'%';
      bar.title='#'+(i+1)+' · '+timeFormat.format(ms)+' ms';
      chart.append(bar);
      return bar;
    });
  });
  const count=series[0].length;
  const initial=run.textContent;
  let frame=null;
  function finish() {
    cancelAnimationFrame(frame);
    frame=null;
    cards.forEach((card,k)=>{
      const samples=series[k];
      bars[k].forEach(bar=>bar.className='');
      card.querySelector('.latency-values').textContent=t('Range','Rango')+' · '+
        timeFormat.format(Math.min(...samples))+' – '+timeFormat.format(Math.max(...samples))+' ms';
    });
    caption.textContent=t('One bar per query','Una barra por consulta');
    run.textContent=initial;
  }
  run.onclick=()=>{
    if(frame!==null){finish();return;}
    run.textContent=t('Stop','Detener');
    const start=performance.now();
    let last=-1;
    function tick(now){
      let ms=Math.max(0,now-start)/4;
      let i=0;
      while(i<count && ms>=series[0][i]) ms-=series[0][i++];
      if(i===count){finish();return;}
      if(i!==last){
        caption.textContent=t('Query','Consulta')+' '+(i+1)+' / '+count;
        last=i;
      }
      cards.forEach((card,k)=>{
        const done=ms>=series[k][i];
        bars[k].forEach((bar,j)=>{
          bar.className=j>i?'pending':j===i?'current':'';
        });
        const readout=card.querySelector('.latency-values');
        const value=done?'✓ '+timeFormat.format(series[k][i])+' ms':t('Waiting','Esperando')+' · '+Math.floor(ms)+' ms';
        if(readout.textContent!==value) readout.textContent=value;
      });
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  };
  finish();
  // Magnify zone #1. Map pointer positions back to the original coordinates.
  const lab = root.querySelector('#triangles');
  const plot = lab.querySelector('svg');
  const zone = zones[0];
  const sx = 360/(zone.maxX-zone.minX), sy = 260/(zone.maxY-zone.minY);
  const vertices = zone.points.map(([x,y])=>[60+(x-zone.minX)*sx,50+(y-zone.minY)*sy]);
  const ids = zone.triangles.map((_,i)=>[0,i+1,i+2]);
  const center = indexes => [0,1].map(k=>indexes.reduce((sum,j)=>sum+vertices[j][k],0)/indexes.length);
  const svg = (name,attrs,text='')=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    node.textContent=text;
    plot.append(node);
    return node;
  };
  const faces=ids.map(group=>svg('polygon',{points:group.map(j=>vertices[j]).join(' ')}));
  const spokes=svg('path',{class:'spokes'});
  ids.forEach((group,i)=>{
    const [x,y]=center(group);
    svg('text',{x,y,class:'triangle-id'},'T'+(i+1));
  });
  vertices.forEach(([x,y],i)=>{
    svg('circle',{cx:x,cy:y,r:i===0?9:5,class:i===0?'origin':'corner'});
    const d=Math.hypot(x-240,y-180);
    svg('text',{x:x+27*(x-240)/d,y:y+27*(y-180)/d},'V'+i);
  });
  const pin=svg('circle',{class:'pin',r:9});
  const rows=ids.map((group,i)=>{
    const row=document.createElement('button');
    row.type='button';
    row.innerHTML='<b>T'+(i+1)+'</b>'+group.map(j=>'<span>V'+j+'<em></em></span>').join('')+'<b></b>';
    row.onclick=()=>draw(i);
    lab.querySelector('.weights').append(row);
    return row;
  });
  const number=new Intl.NumberFormat(es?'es-UY':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  let point=[260,150];
  function draw(selected){
    const [x,y]=point;
    const dx=zone.minX+(x-60)/sx-zone.originX;
    const dy=zone.minY+(y-50)/sy-zone.originY;
    const weights=zone.triangles.map(tri=>{
      const a=tri.ax*dx+tri.ay*dy, b=tri.bx*dx+tri.by*dy;
      return [1-a-b,a,b].map(v=>Math.abs(v)<1e-12?0:v);
    });
    const hits=weights.map(w=>w.every(v=>v>=0));
    const first=hits.indexOf(true);
    const active=selected ?? (first<0?0:first);
    pin.setAttribute('cx',x);
    pin.setAttribute('cy',y);
    spokes.setAttribute('d',ids[active].map(j=>'M'+point+'L'+vertices[j]).join(''));
    rows.forEach((row,i)=>{
      faces[i].classList.toggle('hit',hits[i]);
      faces[i].classList.toggle('chosen',i===active);
      row.setAttribute('aria-pressed',i===active);
      row.querySelectorAll('em').forEach((el,j)=>{
        const v=weights[i][j];
        el.textContent=v!==0 && Math.abs(v)<0.005 ? (v<0?'−':'')+Math.abs(v).toExponential(1) : number.format(v);
        el.classList.toggle('negative',v<0);
      });
      row.lastChild.textContent=hits[i]?'✓':'×';
    });
    lab.querySelector('.verdict').textContent=first<0?t('Outside the polygon','Fuera del polígono'):
      t('Inside the polygon','Dentro del polígono')+' · '+hits.flatMap((ok,i)=>ok?['T'+(i+1)]:[]).join(' + ');
    lab.querySelector('.reason').textContent='T'+(active+1)+' · '+(!hits[active]?
      t('A negative weight places the point outside this triangle.','Un peso negativo deja el punto fuera de este triángulo.'):
      weights[active].includes(0)?t('A zero weight places the point on the opposite edge.','Un peso cero sitúa el punto en el borde opuesto a ese vértice.'):
      t('All three weights are positive. The point is inside this triangle.','Los tres pesos son positivos. El punto está dentro de este triángulo.'));
  }
  function move(e){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse());
    point=[Math.max(9,Math.min(471,p.x)),Math.max(9,Math.min(351,p.y))];
    draw();
  }
  plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);move(e);};
  plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))move(e);};
  plot.onkeydown=e=>{
    const delta={ArrowUp:[0,-5],ArrowDown:[0,5],ArrowLeft:[-5,0],ArrowRight:[5,0]}[e.key];
    if(!delta)return;
    e.preventDefault();
    point=point.map((v,i)=>Math.max(9,Math.min(i?351:471,v+delta[i])));
    draw();
  };
  const presets=[[245,160],center([0,2]),[42,85]];
  lab.querySelectorAll('.geo-presets button').forEach((btn,i)=>btn.onclick=()=>{point=presets[i];draw();});
  point=presets[0];
  draw();
})();
