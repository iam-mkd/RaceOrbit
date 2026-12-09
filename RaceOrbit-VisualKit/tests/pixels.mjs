const url=b=>`data:image/png;base64,${b.toString('base64')}`;
export const over=(page,back,...fronts)=>page.evaluate(async([b,f])=>{
 const load=async u=>createImageBitmap(await (await fetch(u)).blob());
 const bm=await load(b),c=new OffscreenCanvas(bm.width,bm.height),x=c.getContext('2d');
 x.drawImage(bm,0,0);
 for(const u of f)x.drawImage(await load(u),0,0);
 const blob=await c.convertToBlob({type:'image/png'});
 return [...new Uint8Array(await blob.arrayBuffer())].reduce((s,v)=>s+String.fromCharCode(v),'');
},[url(back),fronts.map(url)]).then(s=>Buffer.from(s,'binary'));
export const diff=(page,a,b)=>page.evaluate(async([a,b])=>{
 const px=async u=>{const m=await createImageBitmap(await (await fetch(u)).blob()),c=new OffscreenCanvas(m.width,m.height),x=c.getContext('2d');x.drawImage(m,0,0);return x.getImageData(0,0,m.width,m.height).data;};
 const [p,q]=[await px(a),await px(b)],h=new Uint32Array(256);let sum=0,max=0;
 for(let i=0;i<p.length;i++){const d=Math.abs(p[i]-q[i]);h[d]++;sum+=d;if(d>max)max=d;}
 let acc=0,p999=0;for(let d=0;d<256;d++){acc+=h[d];if(acc>=p.length*0.999){p999=d;break;}}
 return {max,mean:sum/p.length,p999};
},[url(a),url(b)]);
export const gradient=(page,png,box)=>page.evaluate(async([u,{x,y,w,h}])=>{
 const m=await createImageBitmap(await (await fetch(u)).blob()),c=new OffscreenCanvas(m.width,m.height),cx=c.getContext('2d');cx.drawImage(m,0,0);
 const d=cx.getImageData(x,y,w,h).data;let sum=0,n=0;
 for(let j=0;j<h;j++)for(let i=0;i<w-1;i++)for(let k=0;k<3;k++){const a=(j*w+i)*4+k;sum+=Math.abs(d[a+4]-d[a]);n++;}
 return sum/n;
},[url(png),box]);
