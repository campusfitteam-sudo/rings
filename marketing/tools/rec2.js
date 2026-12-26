// Records stage2.html, trims to the voiceover clock, and mixes voice + music.
const {chromium}=require('playwright');const fs=require('fs');const {execSync}=require('child_process');
const [,,fmt,name,cta]=process.argv;
const size=fmt==='h'?{width:1920,height:1080}:{width:1080,height:1920};
const AV='/tmp/claude-0/s/545153832554/scratchpad/av';
(async()=>{
 const b=await chromium.launch();
 const dir=`/tmp/claude-0/s/545153832554/scratchpad/vid2-${name}`;fs.rmSync(dir,{recursive:true,force:true});
 const ctx=await b.newContext({viewport:size,recordVideo:{dir,size}});
 const p=await ctx.newPage();const t0=Date.now();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(`http://localhost:8767/marketing/stage2.html?f=${fmt}&len=23.3`+(cta?`&cta=${encodeURIComponent(cta)}`:''));
 await p.waitForFunction(()=>window.__done,null,{timeout:180000});
 const r=await p.evaluate(()=>({o:performance.timeOrigin,s:window.__start,e:window.__end,err:window.__error}));
 await p.close();const src=await p.video().path();await ctx.close();await b.close();
 if(r.err||errs.length){console.log('ERROR',r.err,errs);process.exit(1)}
 const ss=((r.o+r.s)-t0)/1000, dur=(r.e-r.s)/1000;
 const silent=`${dir}/silent.mp4`, out=`/home/user/rings-marketing/${name}.mp4`;
 execSync(`ffmpeg -y -loglevel error -ss ${ss.toFixed(3)} -i "${src}" -t ${dur.toFixed(3)} -r 30 -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p "${silent}"`);
 const fc=[
  // voice: clean up low rumble, add presence, gentle compression, even level
  `[1:a]aresample=48000,highpass=f=85,lowpass=f=11000,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=120:makeup=2,loudnorm=I=-15:TP=-2:LRA=6,apad[vo]`,
  `[vo]asplit=2[vomix][vokey]`,
  // music: sit under the voice and duck smoothly while it speaks
  `[2:a]volume=-3.5dB[mus]`,
  `[mus][vokey]sidechaincompress=threshold=0.045:ratio=3:attack=50:release=500:knee=6[duck]`,
  `[vomix][duck]amix=inputs=2:duration=shortest:normalize=0,alimiter=limit=0.89:level=false,loudnorm=I=-14:TP=-1.5:LRA=9[a]`
 ].join(';');
 execSync(`ffmpeg -y -loglevel error -i "${silent}" -i ${AV}/vo_raw.wav -i ${AV}/music.wav -filter_complex "${fc}" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 48000 -t ${dur.toFixed(3)} -movflags +faststart "${out}"`);
 console.log(name,'duration',dur.toFixed(2),'s ->',out);
})();
