import * as M from 'https://cdn.jsdelivr.net/npm/mediabunny@1.25.0/+esm';
let P;
const progress=p=>postMessage({p});
function dims(vw,vh,max){
  let w=P.rot%180?vh:vw, h=P.rot%180?vw:vh; const r=P.ratio;
  if(r){ if(w/h>r) w=h*r; else h=w/r; }
  const k=Math.min(1,max/Math.max(w,h));
  return [Math.round(w*k/2)*2, Math.round(h*k/2)*2];
}
function paint(c,src,vw,vh){
  const x=c.getContext('2d'), W=c.width, H=c.height;
  const rw=P.rot%180?vh:vw, rh=P.rot%180?vw:vh, k=Math.max(W/rw,H/rh);
  x.save(); x.filter=P.filter; x.translate(W/2,H/2); x.rotate(P.rot*Math.PI/180);
  x.drawImage(src,-vw*k/2,-vh*k/2,vw*k,vh*k); x.restore();
  const t=P.text;
  if(t){ let s=H*.06; x.font=`bold ${s}px system-ui`;
    const tw=x.measureText(t).width; if(tw>W*.92){s*=W*.92/tw; x.font=`bold ${s}px system-ui`;}
    x.textAlign='center'; x.lineWidth=s/6; x.strokeStyle='#000'; x.fillStyle='#fff';
    x.strokeText(t,W/2,H*.88); x.fillText(t,W/2,H*.88); }
}
async function fastCut(M,output,vt,at){
  const vp=new M.EncodedPacketSink(vt), start=await vt.getFirstTimestamp();
  const ranges=[];
  for(const [a,b] of P.segs){
    const k=await vp.getKeyPacket(a+start)||await vp.getFirstPacket();
    let n=null;
    if(b<P.duration-.1){const x=await vp.getKeyPacket(b+start);
      if(x)n=x.timestamp>=b+start-.001?x:await vp.getNextKeyPacket(x);}
    const r={k,s:k.timestamp,e:n?n.timestamp:Infinity},last=ranges.at(-1);
    if(last&&r.s<=last.e&&r.s>=last.s)last.e=Math.max(last.e,r.e);else ranges.push(r);
  }
  const end=await vt.computeDuration();
  const total=ranges.reduce((n,r)=>n+Math.min(r.e,end)-r.s,0),t0=Date.now();
  const vs=new M.EncodedVideoPacketSource(vt.codec);output.addVideoTrack(vs,{rotation:vt.rotation});
  let as=null,ap=null;
  if(at){as=new M.EncodedAudioPacketSource(at.codec);output.addAudioTrack(as);ap=new M.EncodedPacketSink(at);}
  await output.start();
  const vmeta={decoderConfig:await vt.getDecoderConfig()}, ameta=at&&{decoderConfig:await at.getDecoderConfig()};
  const video=async()=>{let off=0,n=0;
    for(const r of ranges){
      for(let p=r.k;p;p=await vp.getNextPacket(p)){
        if(p.type==='key'&&p.timestamp>=r.e)break;
        if(p.timestamp<r.s)continue;
        const t=off+p.timestamp-r.s;
        await vs.add(p.clone({timestamp:t}),vmeta);
        if(++n%60===0)progress(Math.min(1,t/total),t0);
      }
      off+=Math.min(r.e,end)-r.s;}
    vs.close();};
  const audio=async()=>{if(!as)return;let off=0,prev=-1;
    for(const r of ranges){
      for(let p=await ap.getPacket(r.s)||await ap.getFirstPacket();p&&p.timestamp<r.e;p=await ap.getNextPacket(p)){
        const t=off+p.timestamp-r.s;
        if(p.timestamp<r.s||t<=prev)continue;
        prev=t;await as.add(p.clone({timestamp:t}),ameta);
      }
      off+=Math.min(r.e,end)-r.s;}
    as.close();};
  await Promise.all([video(),audio()]);
}

async function exactCut(M,output,vt,at){
  const sink=new M.CanvasSink(vt,{poolSize:2});
  const c=new OffscreenCanvas(2,2);[c.width,c.height]=dims(vt.displayWidth,vt.displayHeight,P.res);
  const vs=new M.CanvasSource(c,{codec:'avc',bitrate:M.QUALITY_HIGH});output.addVideoTrack(vs);
  let as=null;
  if(at){const codec=await M.getFirstEncodableAudioCodec(['aac','opus'],{numberOfChannels:at.numberOfChannels,sampleRate:at.sampleRate});
    if(!codec)throw new Error('audio support nahi hai, Awaaz off karke try karo');
    as=new M.AudioSampleSource({codec,bitrate:128000});output.addAudioTrack(as);}
  await output.start();
  const total=P.segs.reduce((n,[a,b])=>n+b-a,0),start=await vt.getFirstTimestamp(),t0=Date.now();
  const video=async()=>{let off=0,n=0;
    for(const [a,b] of P.segs){const s=a+start,e=b+start;
      for await(const f of sink.canvases(s,e)){
        const from=Math.max(f.timestamp,s),dur=Math.min(f.timestamp+f.duration,e)-from;
        if(dur<=0)continue;
        paint(c,f.canvas,f.canvas.width,f.canvas.height);
        await vs.add(off+from-s,dur);
        if(++n%30===0)progress((off+from-s)/total,t0);
      }
      off+=b-a;}
    vs.close();};
  const audio=async()=>{if(!as)return;const snd=new M.AudioSampleSink(at);let off=0;
    for(const [a,b] of P.segs){const s=a+start,e=b+start;
      for await(const x of snd.samples(s,e)){
        const sr=x.sampleRate,ch=x.numberOfChannels,i=Math.max(0,Math.round((s-x.timestamp)*sr)),j=Math.min(x.numberOfFrames,Math.round((e-x.timestamp)*sr));
        if(j>i){const n=j-i,data=new Float32Array(n*ch);
          for(let p=0;p<ch;p++)x.copyTo(data.subarray(p*n,(p+1)*n),{planeIndex:p,format:'f32-planar',frameOffset:i,frameCount:n});
          const part=new M.AudioSample({data,format:'f32-planar',numberOfChannels:ch,sampleRate:sr,timestamp:Math.max(0,off+x.timestamp+i/sr-s)});
          await as.add(part);part.close();}
        x.close();
      }
      off+=b-a;}
    as.close();};
  await Promise.all([video(),audio()]);
}

onmessage=async({data})=>{
  P=data;let writable,output;
  try{
    const input=new M.Input({source:new M.BlobSource(P.file),formats:M.ALL_FORMATS});
    const vt=await input.getPrimaryVideoTrack(),at=P.muted?null:await input.getPrimaryAudioTrack();
    writable=await P.handle.createWritable();
    output=new M.Output({format:new M.Mp4OutputFormat({fastStart:false}),target:new M.StreamTarget(writable,{chunked:true})});
    await (P.fast?fastCut:exactCut)(M,output,vt,at);
    await output.finalize();
    postMessage({done:true});
  }catch(e){await output?.cancel().catch(()=>{});await writable?.abort().catch(()=>{});postMessage({error:e.message});}
};
