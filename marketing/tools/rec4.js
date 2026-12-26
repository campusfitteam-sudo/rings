// Records stage4.html, renders its sound effects, mixes voice + music + effects.
const {chromium}=require('playwright');const fs=require('fs');const {execSync}=require('child_process');
const [,,fmt,name]=process.argv;
const size=fmt==='h'?{width:1920,height:1080}:{width:1080,height:1920};
const S='/tmp/claude-0/s/545153832554/scratchpad', AV=S+'/av4', LEN=24.6;
const TL=JSON.parse(fs.readFileSync(AV+'/timeline.json'));const ln=Object.fromEntries(TL.lines.map(l=>[l.id,l]));
(async()=>{
 const b=await chromium.launch();
 const dir=`${S}/vid4-${name}`;fs.rmSync(dir,{recursive:true,force:true});
 const ctx=await b.newContext({viewport:size,recordVideo:{dir,size}});
 const p=await ctx.newPage();const t0=Date.now();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(`http://localhost:8767/marketing/stage4.html?f=${fmt}&len=${LEN}`);
 await p.waitForFunction(()=>window.__done,null,{timeout:180000});
 const r=await p.evaluate(()=>({o:performance.timeOrigin,s:window.__start,e:window.__end,err:window.__error,fx:window.__sfx}));
 await p.close();const src=await p.video().path();await ctx.close();await b.close();
 if(r.err||errs.length){console.log('ERROR',r.err,errs);process.exit(1)}
 const ss=((r.o+r.s)-t0)/1000, dur=(r.e-r.s)/1000;
 fs.writeFileSync(`${dir}/sfx.json`,JSON.stringify(r.fx));
 execSync(`${S}/tts/bin/python -I ${S}/sfx.py ${dir}/sfx.json ${dur+1} ${dir}/sfx.wav`,{stdio:'inherit'});
 const silent=`${dir}/silent.mp4`, out=`/home/user/rings-marketing/${name}.mp4`;
 execSync(`ffmpeg -y -loglevel error -ss ${ss.toFixed(3)} -i "${src}" -t ${dur.toFixed(3)} -r 30 -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p "${silent}"`);
 const a=ln.champ.end+0.05, z=ln.zero.end+0.1;
 const fc=[
  `[1:a]aresample=48000,highpass=f=85,lowpass=f=12000,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3200:t=q:w=1.2:g=2,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=120:makeup=2,loudnorm=I=-15:TP=-2:LRA=6,apad[vo]`,
  `[vo]asplit=2[vomix][vokey]`,
  `[2:a]volume=-3.5dB,volume='if(between(t,${a.toFixed(2)},${z.toFixed(2)}),0.08,1)':eval=frame[mus]`,
  `[mus][vokey]sidechaincompress=threshold=0.045:ratio=3:attack=50:release=500:knee=6[duck]`,
  `[3:a]volume=-7dB[fx]`,
  `[vomix][duck][fx]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.89:level=false,loudnorm=I=-14:TP=-1.5:LRA=9[a]`
 ].join(';');
 execSync(`ffmpeg -y -loglevel error -i "${silent}" -i ${AV}/vo.wav -i ${AV}/music.wav -i ${dir}/sfx.wav -filter_complex "${fc}" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 48000 -t ${dur.toFixed(3)} -movflags +faststart "${out}"`);
 console.log(name,'duration',dur.toFixed(2),'s, sfx',r.fx.length,'->',out);
})();
