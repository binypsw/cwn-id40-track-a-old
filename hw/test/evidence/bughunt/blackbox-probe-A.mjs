const BASE='http://127.0.0.1:3440', KEY='hw-test-key', PW='Hw-test-pass';
const JPEG=Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=','base64');
const post=(p,h,d)=>fetch(BASE+p,{method:'POST',headers:{'content-type':'application/json',...h},body:JSON.stringify(d)});
const reset=()=>post('/api/test/reset',{'X-Test-Key':KEY});
const pause=(b)=>post('/api/test/dispatcher',{'X-Test-Key':KEY},{paused:b});
async function login(u){const r=await post('/api/auth/login',{},{username:u,password:PW});return r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');}
async function submit(c,names,urgent){const fd=new FormData();for(const n of names)fd.append('files',new Blob([JPEG]),n);fd.append('urgent',urgent?'true':'false');const r=await fetch(BASE+'/api/batches',{method:'POST',headers:{Cookie:c},body:fd});let j=null;try{j=await r.json()}catch{}return {s:r.status,ra:r.headers.get('retry-after'),j}}
const nm=(p,n)=>Array.from({length:n},(_,i)=>`${p}_${String(i+1).padStart(3,'0')}.jpg`);
const items=async(c)=>(await (await fetch(BASE+'/api/results',{headers:{Cookie:c}})).json()).items||[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const c=await login('staff1'), rv=await login('reviewer1');
// G3 urgent sizes
await reset();
for(const n of [1,2,3,4,5,6,7,8]){const r=await submit(c,nm(`p5_nh0_nm0_nv0_g3n${n}`,n),true);console.log('urgent batch',n,r.s,JSON.stringify(r.j).slice(0,100));}
// normal sizes
await reset();
for(const n of [29,30,31]){const r=await submit(c,nm(`p5_nh0_nm0_nv0_n${n}`,n),false);console.log('normal batch',n,r.s);}
// R3 probes
await reset();
const R3=['p2_nv1','p6_nv3','p6_nv2','p6_nv4','p10_nv5','p10_nv4','p10_nv6','p8_nv4','p3_nv1','p4_nv2'];
for(const k of R3){const r=await submit(c,[`${k.split('_')[0]}_nh0_nm0_${k.split('_')[1]}_probe.jpg`],false);}
await sleep(6000);
for(const i of await items(rv)) console.log('R3',i.file||i.filename||i.name,i.status);
// G6 boundary
await reset(); await pause(true);
let tot=0;
for(let k=0;k<6;k++){const r=await submit(c,nm(`p5_nh0_nm0_nv0_f${k}`,30),false);tot+=r.s===201?30:0;}
console.log('queued',tot);
for(let k=0;k<4;k++){const n=Math.min(10,0);}
let q=tot;
for(let k=0;k<8;k++){const r=await submit(c,[`p5_nh0_nm0_nv0_s${k}.jpg`],false);q+=r.s===201?1:0;console.log('single after',q-(r.s===201?1:0),'->',r.s,r.ra,'P+n=',q-(r.s===201?1:0)+1);if(r.s!==201)break;}
// G4 with <=4 urgent batches
await reset(); await pause(true);
await submit(c,nm('p5_nh0_nm0_nv0_n',8),false);
await submit(c,nm('p5_nh0_nm0_nv0_ua',4),true);
await submit(c,nm('p5_nh0_nm0_nv0_ub',4),true);
await pause(false);
for(let i=0;i<60;i++){const it=await items(rv);if(it.length>=16&&it.every(x=>!['QUEUED','PROCESSING'].includes(x.status)))break;await sleep(1000);}
const it=await items(rv);console.log('G4 pattern',it.sort((a,b)=>a.seq-b.seq).map(x=>x.urgent==='true'||x.urgent===true?'U':'N').join(''),'n=',it.length);
await reset(); await pause(false);
