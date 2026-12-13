'use strict';
const $=s=>document.querySelector(s),v=$('#v'),tl=$('#tl'),tx=tl.getContext('2d');
let srcs=[],segs=[],hist=[],fut=[],ci=0,curF=-1,sel=null,busy=false,stop=false,saveT=0,ff=null,logs=[],caps=[],music=null,lastBlob=null,lastName='';
const COL=['#e86a10','#2f9e8f','#7b6cf6','#d6a100','#d6457a'],ex=n=>(n.match(/\.\w+$/)||['.mp4'])[0];
const dur=()=>segs.reduce((a,g)=>a+g.e-g.s,0);
const fmt=t=>{t=Math.max(0,t);const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+s.toFixed(3).padStart(6,'0')};
const parse=x=>{const p=x.trim().split(':').map(Number);return p.some(isNaN)?NaN:p.reduce((a,n)=>a*60+n,0)};
const say=(t,bad)=>{$('#msg').textContent=t;$('#msg').style.color=bad?'#ff6b5c':''};
const snap=()=>{hist.push(JSON.stringify(segs));if(hist.length>200)hist.shift();fut=[]};
const changed=()=>{draw();clearTimeout(saveT);saveT=setTimeout(save,800)};
function go(i,t,pl){ci=i;const g=segs[i],S=srcs[g.f];if(!S||!S.file){say('Re-open "'+(S?S.name:'the video')+'" to relink this clip.',1);return}
 const set=()=>{v.currentTime=t;if(pl)v.play()};if(curF!==g.f){curF=g.f;v.addEventListener('loadedmetadata',set,{once:true});v.src=S.url}else set()}
function fixPos(){if(!segs.length){v.pause();return}ci=Math.min(ci,segs.length-1);go(ci,segs[ci].s,false)}
const undo=()=>{if(!hist.length)return;fut.push(JSON.stringify(segs));segs=JSON.parse(hist.pop());fixPos();changed()};
const redo=()=>{if(!fut.length)return;hist.push(JSON.stringify(segs));segs=JSON.parse(fut.pop());fixPos();changed()};
function tlTime(){let a=0;for(let i=0;i<ci&&i<segs.length;i++)a+=segs[i].e-segs[i].s;const g=segs[ci];return g?a+Math.min(Math.max(v.currentTime-g.s,0),g.e-g.s):0}
function seekTL(t){let a=0;for(let i=0;i<segs.length;i++){const l=segs[i].e-segs[i].s;if(t<=a+l||i===segs.length-1){go(i,segs[i].s+Math.min(Math.max(t-a,0),l),!v.paused);return}a+=l}}
function draw(){const dp=devicePixelRatio,z=+$('#tz').value;tl.style.width=z*100+'%';const W=tl.width=tl.clientWidth*dp,H=tl.height=64*dp,d=dur()||1;tx.clearRect(0,0,W,H);tx.font=11*dp+'px sans-serif';let a=0;
 segs.forEach((g,i)=>{const x=a/d*W,w=(g.e-g.s)/d*W;tx.globalAlpha=i===ci?1:.6;tx.fillStyle=COL[g.f%5];tx.fillRect(x+1,12*dp,Math.max(1,w-2),40*dp);tx.globalAlpha=1;
  if(w>50*dp){tx.fillStyle='#fff';tx.fillText((srcs[g.f]?srcs[g.f].name:'').slice(0,Math.floor(w/(7*dp))),x+5*dp,36*dp)}a+=g.e-g.s});
 if(sel){tx.fillStyle='rgba(255,255,255,.3)';tx.fillRect(sel[0]/d*W,6*dp,(sel[1]-sel[0])/d*W,52*dp)}
 tx.fillStyle='#fff';tx.fillRect(tlTime()/d*W-dp,0,2*dp,H);$('#tc').textContent=fmt(tlTime())+' / '+fmt(dur())}
function range(){const a=parse($('#ts').value),b=parse($('#te').value);if(isNaN(a)||isNaN(b)||a<0||b<=a||b>dur()+.0005){say('Enter a valid start and end (hh:mm:ss.mmm) inside the timeline length.',1);return null}return[a,b]}
function cut(a,b,keepIn){snap();let o=0,res=[];for(const g of segs){const l=g.e-g.s,x=o,y=o+l;o=y;const parts=keepIn?[[Math.max(x,a),Math.min(y,b)]]:[[x,Math.min(y,a)],[Math.max(x,b),y]];
 for(const[p,q]of parts)if(q-p>.0005)res.push({s:g.s+p-x,e:g.s+q-x,f:g.f})}segs=res;sel=null;fixPos();changed()}
function split(){const t=tlTime();let o=0;for(let i=0;i<segs.length;i++){const g=segs[i],l=g.e-g.s;if(t>o+.001&&t<o+l-.001){snap();const m=g.s+t-o;segs.splice(i,1,{s:g.s,e:m,f:g.f},{s:m,e:g.e,f:g.f});ci=i+1;changed();say('Split at '+fmt(t));return}o+=l}say('Move the playhead inside a clip to split.',1)}
function clipOp(k){if(!segs.length)return;snap();
 if(k==='l'&&ci>0){[segs[ci-1],segs[ci]]=[segs[ci],segs[ci-1]];ci--}else if(k==='r'&&ci<segs.length-1){[segs[ci+1],segs[ci]]=[segs[ci],segs[ci+1]];ci++}
 else if(k==='d')segs.splice(ci+1,0,{...segs[ci]});else if(k==='x')segs.splice(ci,1);fixPos();changed()}
async function open(f){if(!f)return;if(!f.type.startsWith('video/')){say('That file is not a video.',1);return}
 const u=URL.createObjectURL(f),p=srcs.findIndex(x=>!x.file&&x.name===f.name);
 const d=await new Promise(r=>{const t=document.createElement('video');t.preload='metadata';t.onloadedmetadata=()=>r({d:t.duration,w:t.videoWidth,h:t.videoHeight});t.onerror=()=>r(null);t.src=u});
 if(!d){URL.revokeObjectURL(u);say('This device cannot decode this video. Try an MP4 (H.264) file.',1);return}
 const S={file:f,url:u,name:f.name,dur:d.d,w:d.w,h:d.h};if(p>=0)srcs[p]=S;else{srcs.push(S);snap();segs.push({s:0,e:d.d,f:srcs.length-1})}
 $('#empty').style.display='none';v.style.display='block';$('#pname').textContent=srcs.map(s=>s.name).join(', ');$('#te').value=fmt(dur());
 if(curF<0||p>=0){curF=-1;fixPos()}changed();say(f.size>1.5e9?'Large file ('+(f.size/1e9).toFixed(1)+' GB). Preview may be slow on low-memory devices.':'Video added.')}
function loop(){if(!busy&&!v.paused&&segs.length){const g=segs[ci];if(g&&v.currentTime>=g.e-.03){if(ci+1<segs.length)go(ci+1,segs[ci+1].s,true);else{v.pause();$('#bPlay').textContent='Play'}}}draw();capShow();requestAnimationFrame(loop)}
/* project storage (IndexedDB, metadata only) */
const X=['sp','rot','flip','vol','fi','fo','fps','qual','mode','mvol'];
const xget=()=>({v:X.map(i=>$('#'+i).value),mute:$('#mute').checked,caps});
const xset=o=>{if(!o)return;X.forEach((i,k)=>{if(o.v[k]!==undefined)$('#'+i).value=o.v[k]});$('#mute').checked=o.mute;caps=o.caps||[];capList()};
const idb=()=>new Promise((r,j)=>{const q=indexedDB.open('sparkcut',1);q.onupgradeneeded=()=>q.result.createObjectStore('p');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
async function save(){if(!segs.length)return;try{const d=await idb();d.transaction('p','readwrite').objectStore('p').put({names:srcs.map(s=>s.name),segs,x:xget(),ar:$('#ar').value,q:$('#q').value,title:$('#title').value,f:[$('#fb').value,$('#fc').value,$('#fs').value]},'last')}catch(e){}}
async function load(){try{const d=await idb(),q=d.transaction('p').objectStore('p').get('last');q.onsuccess=()=>{const p=q.result;if(!p||!p.names){say('No saved project found.',1);return}
 srcs=p.names.map(n=>({name:n,file:null}));segs=p.segs;ci=0;curF=-1;$('#ar').value=p.ar;$('#q').value=p.q;$('#title').value=p.title;[$('#fb').value,$('#fc').value,$('#fs').value]=p.f;xset(p.x);
 $('#pname').textContent=p.names.join(', ');draw();say('Project restored. Re-open these videos to relink them: '+p.names.join(', '))}}catch(e){say('Could not read saved projects.',1)}}
/* FFmpeg engine (local, offline) */
const setP=p=>{p=Math.min(1,Math.max(0,p));$('#pg').value=p;say('Rendering '+Math.round(p*100)+'%')};
function dl(n,d,type){const b=d instanceof Blob?d:new Blob([d],{type:type||'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
async function wasmURL(){const r=await fetch('ffmpeg-core.wasm.gz');if(!r.ok)throw Error('Engine file ffmpeg-core.wasm.gz is missing on the server.');let b=new Uint8Array(await r.arrayBuffer());if(b[0]===31&&b[1]===139){b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}return URL.createObjectURL(new Blob([b],{type:'application/wasm'}))}
async function engine(){if(ff)return ff;const F=new FFmpegWASM.FFmpeg();F.on('log',({message})=>{logs.push(message);if(logs.length>120)logs.shift()});F.on('progress',({progress})=>{if(busy)setP(progress)});
 const b=new URL('./',location.href).href,wu=await wasmURL();await F.load({coreURL:b+'ffmpeg-core.js',wasmURL:wu});ff=F;return F}
function size(){const m=$('#ar').value,h=+$('#q').value;if(m==='orig'){const S=srcs[segs[0].f];return[Math.round(S.w/2)*2,Math.round(S.h/2)*2]}
 const r=m.split(':').map(Number),l=r[0]>=r[1];return[Math.round((l?h*r[0]/r[1]:h)/2)*2,Math.round((l?h:h*r[1]/r[0])/2)*2]}
const tempo=s=>{const a=[];while(s<.5){a.push('atempo=0.5');s/=.5}while(s>2){a.push('atempo=2');s/=2}a.push('atempo='+s.toFixed(4));return a.join(',')};
const wrap=(t,n)=>{const w=t.replace(/\s+/g,' ').split(' '),l=[];let c='';for(const x of w){if((c+' '+x).trim().length>n&&c){l.push(c);c=x}else c=(c+' '+x).trim()}if(c)l.push(c);return l.join('\n')};
const AF='aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo';
function build(W,H,ao,files){const sp=+$('#sp').value,n=segs.length,t=x=>x.toFixed(3),mute=$('#mute').checked&&!ao,tot=dur()/sp,fi=+$('#fi').value||0,fo=+$('#fo').value||0,fps=$('#fps').value,mi=srcs.length;let fc='';
 const r=$('#rot').value,fl=$('#flip').value,pre=[];if(r==='90')pre.push('transpose=1');else if(r==='180')pre.push('hflip','vflip');else if(r==='270')pre.push('transpose=2');if(fl==='h')pre.push('hflip');if(fl==='v')pre.push('vflip');
 segs.forEach((g,i)=>{const S=srcs[g.f];if(!ao)fc+=`[${g.f}:v]trim=start=${t(g.s)}:end=${t(g.e)},setpts=PTS-STARTPTS,${pre.concat([`scale=${W}:${H}:force_original_aspect_ratio=increase`,`crop=${W}:${H}`,'setsar=1',`fps=${fps}`,'format=yuv420p']).join(',')}[v${i}];`;
  fc+=S.hasA?`[${g.f}:a]atrim=start=${t(g.s)}:end=${t(g.e)},asetpts=PTS-STARTPTS,${AF}[a${i}];`:`anullsrc=r=44100:cl=stereo,atrim=duration=${t(g.e-g.s)},asetpts=PTS-STARTPTS,${AF}[a${i}];`});
 fc+=segs.map((_,i)=>(ao?'':`[v${i}]`)+`[a${i}]`).join('')+`concat=n=${n}:v=${ao?0:1}:a=1`+(ao?'':'[cv]')+'[ca];';
 if(!ao){const f=[];if(sp!==1)f.push(`setpts=PTS/${sp}`);f.push(`eq=brightness=${(($('#fb').value-100)/100).toFixed(2)}:contrast=${($('#fc').value/100).toFixed(2)}:saturation=${($('#fs').value/100).toFixed(2)}`);
  if(fi>0)f.push(`fade=t=in:st=0:d=${fi}`);if(fo>0)f.push(`fade=t=out:st=${Math.max(0,tot-fo).toFixed(3)}:d=${fo}`);
  const fs=Math.round(H*.045),n2=Math.max(10,Math.floor(W/(fs*.6)));
  caps.forEach((c,i)=>{files.push(['c'+i+'.txt',wrap(c.t,n2)]);f.push(`drawtext=fontfile=/font.ttf:textfile=c${i}.txt:fontsize=${fs}:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=${Math.round(fs/3)}:x=(w-text_w)/2:y=h*0.78:enable='between(t,${t(c.s)},${t(c.e)})'`)});
  const tt=$('#title').value.trim();if(tt){files.push(['ti.txt',tt]);f.push(`drawtext=fontfile=/font.ttf:textfile=ti.txt:fontsize=${Math.round(H*.06)}:fontcolor=white:borderw=3:bordercolor=black:x=(w-text_w)/2:y=h*0.08`)}
  f.push('format=yuv420p');fc+=`[cv]${f.join(',')}[ov];`}
 if(!mute){const a=[];if(sp!==1)a.push(tempo(sp));a.push(`volume=${($('#vol').value/100).toFixed(2)}`);if(fi>0)a.push(`afade=t=in:st=0:d=${fi}`);if(fo>0)a.push(`afade=t=out:st=${Math.max(0,tot-fo).toFixed(3)}:d=${fo}`);fc+=`[ca]${a.join(',')}[cx];`}else fc+='[ca]anullsink;';
 if(music){fc+=`[${mi}:a]volume=${($('#mvol').value/100).toFixed(2)},${AF}[mu];`;fc+=mute?'[mu]anull[oa];':'[cx][mu]amix=inputs=2:duration=first:dropout_transition=0,volume=2[oa];'}else if(!mute)fc+='[cx]anull[oa];';
 return{fc:fc.replace(/;$/,''),audio:!!music||!mute,tot}}
const run=async(F,a)=>{const c=await F.exec(a);if(c!==0)throw Error('FFmpeg stopped (code '+c+'). '+logs.slice(-3).join(' | '))};
function ui(on){$('#bExp').disabled=on;$('#bCancel').hidden=!on;$('#pg').hidden=!on;$('#bShare').hidden=true}
async function exportVideo(){if(busy)return;if(!segs.length||srcs.some(s=>!s.file)){say('Open all videos of this project first.',1);return}
 busy=true;stop=false;ui(true);logs=[];const mode=$('#mode').value,made=[];let F;
 try{say('Starting engine...');F=await engine();try{await F.createDir('/in')}catch(e){}
  const fl=srcs.map((s,i)=>new File([s.file],'s'+i+ex(s.name)));if(music)fl.push(new File([music],'music'+ex(music.name)));
  await F.mount('WORKERFS',{files:fl},'/in');
  for(let i=0;i<srcs.length;i++){logs=[];await F.exec(['-i','/in/'+fl[i].name]);srcs[i].hasA=logs.some(l=>/Stream #.*Audio/.test(l))}
  let out,mime;
  if(mode==='fast'){const parts=[];for(let i=0;i<segs.length;i++){const g=segs[i];await run(F,['-ss',g.s.toFixed(3),'-i','/in/'+fl[g.f].name,'-t',(g.e-g.s).toFixed(3),'-c','copy','-avoid_negative_ts','make_zero','p'+i+'.mp4']);parts.push('p'+i+'.mp4');made.push('p'+i+'.mp4');setP((i+1)/segs.length*.9)}
   await F.writeFile('l.txt',parts.map(p=>`file '${p}'`).join('\n'));made.push('l.txt');await run(F,['-f','concat','-safe','0','-i','l.txt','-c','copy','-movflags','+faststart','out.mp4']);out='out.mp4';mime='video/mp4'}
  else{const ao=mode==='audio';if(!ao&&caps.length&&!F.fontOk){await F.writeFile('/font.ttf',new Uint8Array(await(await fetch('font.ttf')).arrayBuffer()));F.fontOk=true}
   const[W,H]=size(),files=[],B=build(W,H,ao,files);if(ao&&!B.audio)throw Error('Audio is muted and no music is added.');for(const[n,d]of files){await F.writeFile(n,d);made.push(n)}
   const pr={fast:['ultrafast',28],bal:['veryfast',23],high:['medium',19]}[$('#qual').value],a=[];
   srcs.forEach((s,i)=>a.push('-i','/in/'+fl[i].name));if(music)a.push('-stream_loop','-1','-i','/in/'+fl[fl.length-1].name);a.push('-filter_complex',B.fc);
   if(ao){a.push('-map','[oa]','-c:a','aac','-b:a','192k','-t',B.tot.toFixed(3),'out.m4a');out='out.m4a';mime='audio/mp4'}
   else{a.push('-map','[ov]');if(B.audio)a.push('-map','[oa]','-c:a','aac','-b:a','160k');a.push('-c:v','libx264','-preset',pr[0],'-crf',String(pr[1]),'-movflags','+faststart','-t',B.tot.toFixed(3),'out.mp4');out='out.mp4';mime='video/mp4'}
   await run(F,a)}
  const data=await F.readFile(out);if(!data||!data.length)throw Error('The output file is empty.');
  lastBlob=new Blob([data],{type:mime});lastName='SPARKCUT_'+Date.now()+'.'+out.split('.')[1];made.push(out);dl(lastName,lastBlob);
  say('Done: '+lastName+' ('+(lastBlob.size/1e6).toFixed(1)+' MB).');setP(1)}
 catch(e){if(stop)say('Export cancelled. Nothing was saved.');else say('Export failed: '+e.message,1)}
 finally{if(ff&&F===ff){for(const f of made)try{await F.deleteFile(f)}catch(e){}try{await F.unmount('/in')}catch(e){}}busy=false;ui(false);$('#bShare').hidden=!lastBlob||!navigator.canShare||stop}}
/* captions */
const parseSrt=t=>t.replace(/\r/g,'').split(/\n\n+/).map(b=>{const l=b.trim().split('\n'),i=l.findIndex(x=>x.includes('-->'));if(i<0)return null;const[a,c]=l[i].split('-->').map(x=>parse(x.trim().split(/\s+/)[0].replace(',','.')));return{s:a,e:c,t:l.slice(i+1).join('\n')}}).filter(x=>x&&x.t&&!isNaN(x.s)&&!isNaN(x.e)&&x.e>x.s);
function capList(){const L=$('#caps');L.innerHTML='';caps.sort((a,b)=>a.s-b.s).forEach((c,i)=>{const d=document.createElement('div');d.className='cap';d.textContent=fmt(c.s)+' to '+fmt(c.e)+'  '+c.t;const b=document.createElement('button');b.textContent='Remove';b.onclick=()=>{caps.splice(i,1);capList();changed()};d.append(b);L.append(d)})}
function capShow(){const t=tlTime()/(+$('#sp').value||1),c=caps.find(c=>t>=c.s&&t<=c.e);$('#cap').textContent=c?c.t:'';$('#cap').style.fontSize=Math.max(12,v.clientHeight*.045)+'px'}
const cueT=(t,c)=>fmt(t).replace('.',c);
/* wiring */
$('#bNew').onclick=()=>$('#file').click();$('#file').onchange=async e=>{for(const f of e.target.files)await open(f);e.target.value=''};
$('#bPlay').onclick=()=>{if(!segs.length)return;if(v.paused){if(tlTime()>=dur()-.05)seekTL(0);v.play();$('#bPlay').textContent='Pause'}else{v.pause();$('#bPlay').textContent='Play'}};
$('#bUndo').onclick=undo;$('#bRedo').onclick=redo;$('#bSplit').onclick=split;$('#bSave').onclick=()=>save().then(()=>say('Project saved on this device.'));$('#bLoad').onclick=load;
$('#bLeft').onclick=()=>clipOp('l');$('#bRight').onclick=()=>clipOp('r');$('#bDup').onclick=()=>clipOp('d');$('#bRm').onclick=()=>clipOp('x');
$('#bIn').onclick=()=>{$('#ts').value=fmt(tlTime());sel=null};$('#bOut').onclick=()=>{$('#te').value=fmt(tlTime())};
const pv=()=>{const r=range();if(r)sel=r;draw();return r};$('#ts').onchange=$('#te').onchange=pv;
$('#bDel').onclick=()=>{const r=pv();if(r){cut(r[0],r[1],false);say('Range removed, gap closed.')}};
$('#bKeep').onclick=()=>{const r=pv();if(r){cut(r[0],r[1],true);$('#ts').value=fmt(0);say('Only the selected range kept.')}};
$('#bExp').onclick=exportVideo;$('#bCancel').onclick=()=>{stop=true;if(ff){ff.terminate();ff=null}};
$('#bShare').onclick=async()=>{if(!lastBlob)return;const f=new File([lastBlob],lastName,{type:lastBlob.type});if(navigator.canShare({files:[f]}))try{await navigator.share({files:[f],title:'SPARKCUT PRO'})}catch(e){}else say('Sharing is not supported here. Use the saved file.',1)};
$('#bMusic').onclick=()=>$('#mf').click();$('#mf').onchange=e=>{const f=e.target.files[0];if(f){music=f;say('Music added: '+f.name+' (loops to fit the video). Music is not stored in saved projects.')}e.target.value=''};$('#bMusicX').onclick=()=>{music=null;say('Music removed.')};
$('#bCsp').onclick=()=>{const t=tlTime()/(+$('#sp').value||1);$('#cs').value=fmt(t);$('#ce').value=fmt(t+2)};
$('#bCap').onclick=()=>{const s=parse($('#cs').value),e=parse($('#ce').value),t=$('#ctext').value.trim();if(isNaN(s)||isNaN(e)||e<=s||!t){say('Enter caption start, end and text.',1);return}caps.push({s,e,t});$('#ctext').value='';capList();changed()};
$('#bSrtIn').onclick=()=>$('#srtf').click();
$('#srtf').onchange=async e=>{const f=e.target.files[0];if(!f)return;const r=parseSrt((await f.text()).replace(/^WEBVTT[^\n]*\n/,''));if(!r.length){say('No valid captions found in that file.',1);return}caps=caps.concat(r);capList();changed();say(r.length+' captions imported.');e.target.value=''};
$('#bSrtOut').onclick=()=>caps.length?dl('captions.srt',caps.map((c,i)=>`${i+1}\n${cueT(c.s,',')} --> ${cueT(c.e,',')}\n${c.t}\n`).join('\n')):say('No captions to export.',1);
$('#bVttOut').onclick=()=>caps.length?dl('captions.vtt','WEBVTT\n\n'+caps.map(c=>`${cueT(c.s,'.')} --> ${cueT(c.e,'.')}\n${c.t}\n`).join('\n')):say('No captions to export.',1);
$('#sp').onchange=()=>{v.playbackRate=+$('#sp').value;changed()};
['rot','flip','vol','mvol','fi','fo','fps','qual','mode','mute','ar','q','title'].forEach(i=>$('#'+i).addEventListener('change',changed));
['fb','fc','fs'].forEach(id=>$('#'+id).oninput=()=>{v.style.filter=`brightness(${$('#fb').value}%) contrast(${$('#fc').value}%) saturate(${$('#fs').value}%)`;changed()});
$('#tz').oninput=draw;
$('#bThumb').onclick=()=>{if(!v.videoWidth){say('Open a video first.',1);return}const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const x=c.getContext('2d');x.filter=`brightness(${$('#fb').value}%) contrast(${$('#fc').value}%) saturate(${$('#fs').value}%)`;x.drawImage(v,0,0);x.filter='none';const t=$('#title').value.trim();
 if(t){const fs=Math.round(c.height*.09);x.font='800 '+fs+'px sans-serif';x.textAlign='center';x.lineWidth=fs/5;x.strokeStyle='#000';x.fillStyle='#fff';x.strokeText(t,c.width/2,c.height*.88);x.fillText(t,c.width/2,c.height*.88)}c.toBlob(b=>b?dl('thumbnail.jpg',b):say('Could not create the thumbnail.',1),'image/jpeg',.92)};
tl.onpointerdown=e=>{if(!segs.length)return;const r=tl.getBoundingClientRect();seekTL((e.clientX-r.left)/r.width*dur())};
addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if(e.code==='Space'){e.preventDefault();$('#bPlay').click()}else if(e.key==='s'||e.key==='S')split();
 else if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();undo()}else if((e.ctrlKey||e.metaKey)&&e.key==='y'){e.preventDefault();redo()}});
addEventListener('resize',draw);addEventListener('beforeunload',()=>srcs.forEach(s=>s.url&&URL.revokeObjectURL(s.url)));
if('serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js').catch(()=>{});
requestAnimationFrame(loop);
