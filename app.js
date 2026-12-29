const {Timer,format,point,wedge}=TimerCore,$=id=>document.getElementById(id);let timer=new Timer(1800000),audio,lock,requesting=false;const status=s=>$('status').textContent=s;for(let i=0;i<12;i++){let l=document.createElementNS('http://www.w3.org/2000/svg','line'),a=point(i/12,118),b=point(i/12,123);['x1','y1','x2','y2'].forEach((k,j)=>l.setAttribute(k,[...a,...b][j]));$('ticks').append(l)}function render(){let ms=timer.remaining(Date.now()),scale=$('face').value==='auto'?timer.total:Math.max(timer.total,Number($('face').value)*60000),f=ms/scale; $('readout').textContent=format(ms);$('wedge').setAttribute('d',wedge(f));let [x,y]=point(f);$('hand').setAttribute('x2',x);$('hand').setAttribute('y2',y);$('toggle').textContent=timer.end!==null?'Pause':ms===0?'Start':ms<timer.total?'Resume':'Start';$('toggle').setAttribute('aria-label',$('toggle').textContent+' timer');$('minutes').disabled=timer.end!==null;document.querySelectorAll('[data-min]').forEach(b=>{b.disabled=timer.end!==null;b.setAttribute('aria-pressed',Number(b.dataset.min)*60000===timer.total)})}function save(){try{localStorage.setItem('visual-timer',JSON.stringify({total:timer.total,left:timer.left,end:timer.end,face:$('face').value,awake:$('awake').checked}))}catch{}}async function wake(){if(!navigator.wakeLock||!$('awake').checked||timer.end===null||document.hidden||lock||requesting)return;requesting=true;try{let l=await navigator.wakeLock.request('screen');if(timer.end===null||!$('awake').checked){await l.release();return}lock=l;l.addEventListener('release',()=>{if(lock===l)lock=null})}catch{}finally{requesting=false}}function release(){if(lock){lock.release().catch(()=>{});lock=null}}function unlock(){try{audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}catch{}}function alarm(){if(!audio)return;try{for(let i=0;i<5;i++){let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.45;o.frequency.value=660;g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.001,t+.32);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.33)}}catch{}}function setDuration(n){if(timer.end!==null)return;n=Math.max(1,Math.min(180,Math.round(n)||1));timer.set(n*60000);$('minutes').value=n;status('Ready');save();render()}$('minutes').addEventListener('change',()=>setDuration(Number($('minutes').value)));document.querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>setDuration(Number(b.dataset.min)));$('toggle').onclick=()=>{unlock();const now=Date.now();
if(timer.end!==null){
  if(!finishIfExpired(now)){
    timer.pause(now);
    release();
    status('Paused');
  }
}else{
  timer.start(now);
  status('Running');
  wake();
}save();render()};$('reset').onclick=()=>{timer.reset();release();status('Ready');save();render()};$('face').onchange=()=>{save();render()};$('awake').onchange=()=>{if($('awake').checked)wake();else release();save()};function finishIfExpired(now){
  if(!timer.tick(now))return false;
  release();
  status('Time is up!');
  alarm();
  return true;
}
function update(){
  if(finishIfExpired(Date.now()))save();
  render();
}document.addEventListener('visibilitychange',()=>{update();wake()});try{let s=JSON.parse(localStorage.getItem('visual-timer'));if(s&&Number.isFinite(s.total)&&s.total>=60000&&s.total<=10800000&&Number.isFinite(s.left)){timer.set(s.total);timer.left=Math.max(0,Math.min(s.left,s.total));timer.end=Number.isFinite(s.end)?s.end:null;$('minutes').value=s.total/60000;$('face').value=['30','60','auto'].includes(s.face)?s.face:'30';$('awake').checked=s.awake!==false;status(timer.end!==null?'Running':timer.left===0?'Time is up!':timer.left===timer.total?'Ready':'Paused')}}catch{}update();wake();setInterval(update,100);if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
