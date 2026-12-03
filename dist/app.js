const $ = s => document.querySelector(s);
const form = $('form'), input = $('textarea'), status = $('#status'), log = $('#log');
let worker, history = [], busy = false;
function setBusy(value){busy=value; $('.send').disabled=value; input.readOnly=value;}
function add(label, value){
  const row=document.createElement('article'), name=document.createElement('b');
  name.textContent=label; row.append(name,document.createTextNode(value)); log.append(row); row.scrollIntoView({block:'nearest'});
}
function reset(){worker?.terminate();worker=null;history=[];log.replaceChildren();$('#welcome').hidden=false;setBusy(false);status.textContent='Local model · loads on first message';input.value='';input.focus();}
function failure(detail){setBusy(false);history.pop();status.textContent='Model unavailable';add('SYSTEM','Could not run the model. '+detail+' You can resend your message to retry.');input.focus();}
function send(value){
  if(busy||!value.trim())return;
  if(!worker){worker=new Worker(new URL('./model.js?v=2',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{if(data.status){status.textContent=data.status;return;}if(data.error){failure(data.error);return;}
      history.push({role:'assistant',content:data.answer});add('NeoLink',data.answer);input.value='';setBusy(false);status.textContent='Local model online';input.focus();};
    worker.onerror=event=>{worker?.terminate();worker=null;failure(event.message || 'The model worker stopped.');};
  }
  input.value=value;$('#welcome').hidden=true;add('OPERATOR',value);history.push({role:'user',content:value});setBusy(true);status.textContent='Connecting to local model…';worker.postMessage(history.slice(-9));
}
form.onsubmit=e=>{e.preventDefault();send(input.value.trim())};
input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}};
document.querySelectorAll('.choices button').forEach(b=>b.onclick=()=>send(b.textContent));$('#reset').onclick=reset;
const rain=$('#rain'), bunny=$('#rabbit');let moving=!matchMedia('(prefers-reduced-motion: reduce)').matches, frame=0;
function paint(canvas,draw){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const d=Math.min(devicePixelRatio,2);if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);draw(c,w,h);}
const glyphs = '0123456789ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿ';
function drawRain() {
  paint(rain, (ctx, width, height) => {
    const cell = 20;
    ctx.font = 'bold 17px monospace';
    for (let col = 0; col * cell < width; col++) {
      const tail = 9 + (col * 7) % 18;
      const cycle = Math.ceil(height / cell) + tail;
      const head = (col * 97 + Math.floor(frame * (0.45 + col % 5 * 0.12))) % cycle;
      for (let i = 0; i < tail; i++) {
        const y = (head - i) * cell;
        if (y < 0 || y > height + cell) continue;
        ctx.fillStyle = i === 0 ? '#d2ffcc' : 'rgba(65,246,109,' + (0.88 * (1 - i / tail)) + ')';
        const letter = (col * 19 + (head - i + cycle) * 7 + Math.floor(frame / 8)) % glyphs.length;
        ctx.fillText(glyphs[letter], col * cell, y);
      }
    }
  });
}
const points=[[18,91],[12,82],[23,77],[32,62],[43,48],[62,43],[77,44],[86,35],[82,19],[81,1],[88,8],[95,28],[97,32],[98,11],[105,0],[106,19],[103,36],[113,42],[121,52],[114,57],[102,58],[94,68],[85,87],[100,94],[99,98],[71,98],[62,94],[43,99],[21,98],[38,81],[54,65],[66,85],[80,61],[98,46],[110,48],[90,46],[44,57],[62,52],[29,87]];
const tris=[[0,1,2],[0,2,38],[2,3,38],[3,4,36],[3,36,29],[3,29,38],[4,5,36],[5,37,36],[5,6,37],[6,32,37],[6,7,35],[6,35,32],[7,8,11],[8,9,10],[8,10,11],[7,11,12],[7,12,35],[12,13,16],[13,14,15],[13,15,16],[12,16,33],[12,33,35],[16,17,33],[17,34,33],[17,18,34],[34,18,19],[34,19,20],[33,34,20],[33,20,21],[35,33,32],[33,21,32],[32,21,22],[32,22,31],[37,32,30],[30,32,31],[36,37,30],[36,30,29],[29,30,31],[38,29,27],[0,38,28],[28,38,27],[29,31,26],[29,26,27],[31,22,25],[31,25,26],[22,23,25],[23,24,25]];
function drawRabbit(){paint(bunny,(c,w,h)=>{const k=h*.8/100;c.translate(w/2-66*k,h*.10);c.scale(k,k);c.lineWidth=.55;tris.forEach((t,i)=>{c.beginPath();t.forEach((n,j)=>c[j?'lineTo':'moveTo'](...points[n]));c.closePath();c.fillStyle='hsl(108 34% '+(12+i*13%22)+'%)';c.fill();c.strokeStyle='#a1ed87';c.stroke()});c.fillStyle='#d9ffbf';c.fillRect(108,46,2,2);});}
function updateMotion() {
  const button = $('#motion');
  button.setAttribute('aria-pressed', String(moving));
  button.textContent = moving ? 'Pause code rain' : 'Resume code rain';
}
$('#motion').onclick = () => {
  moving = !moving;
  updateMotion();
};
updateMotion();
new ResizeObserver(drawRain).observe(rain);
new ResizeObserver(drawRabbit).observe($('.visual'));
setInterval(() => {
  if (moving && !document.hidden) {
    frame++;
    drawRain();
  }
}, 100);
