/* Non-destructive, in-browser presentation cleanup for genuine F1 artwork.
 * Removes only an unambiguous, flat background connected to image edges.
 * No made-up logos, recoloring, manual tracing, or source-file replacement.
 * Genuine original image remains displayed if CORS, dimensions or confidence
 * do not permit safe cleanup. Original year/asset attribution is preserved.
 */
(function(root,factory){
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.F1LogoClean=api;
})(typeof window!=="undefined"?window:null,function(){
 "use strict";
 function near(pixel,target,tolerance){
  const r=Math.abs(pixel[0]-target[0]),g=Math.abs(pixel[1]-target[1]),
    b=Math.abs(pixel[2]-target[2]);
  return Math.max(r,g,b)<=tolerance;
 }
 function cleanup(imageData,width,height){
  if(!imageData||!Number.isInteger(width)||!Number.isInteger(height)||
      width<10||height<10||width*height>1100000||
      imageData.length!==width*height*4)return {changed:false,count:0};
  const idx=(x,y)=>4*(y*width+x),corners=[
    idx(0,0),idx(width-1,0),idx(0,height-1),idx(width-1,height-1)
  ];
  const colors=corners.map(i=>Array.from(imageData.slice(i,i+4)));
  // Transparent backgrounds are already correct; preserve antialiased SVG.
  if(colors.some(c=>c[3]<230))return {changed:false,count:0};
  const target=colors[0].slice(0,3);
  if(colors.some(c=>!near(c,target,10)))return {changed:false,count:0};
  const visited=new Uint8Array(width*height),queue=[];
  function canClear(index,tolerance){
    const i=4*index;
    return imageData[i+3]>0 && near([imageData[i],imageData[i+1],imageData[i+2]],target,tolerance);
  }
  function push(index){
    if(visited[index]||!canClear(index,18))return;
    visited[index]=1;
    queue.push(index);
  }
  for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
  for(let y=0;y<height;y++){push(y*width);push(y*width+width-1);}
  // Four-neighbor flood fill avoids erasing isolated interior components of
  // a multi-colored, authentic logo that happen to use the background color.
  for(let q=0;q<queue.length;q++){
    const i=queue[q],x=i%width,y=Math.floor(i/width);
    if(x>0)push(i-1);
    if(x<width-1)push(i+1);
    if(y>0)push(i-width);
    if(y<height-1)push(i+width);
  }
  // Clear only when a genuine backdrop occupies a significant, connected
  // portion of the image. A small border or logo corner must not be removed.
  if(queue.length<width*height*.40)return {changed:false,count:0};
  for(const i of queue)imageData[i*4+3]=0;
  return {changed:true,count:queue.length};
 }
 const cache=new Map();
 function normalizeFrom(image,source){
   const w=image.naturalWidth||0,h=image.naturalHeight||0;
   if(!w||!h||w>8192||h>8192)return null;
   const scale=Math.min(1,650/Math.max(w,h));
   const width=Math.round(w*scale),height=Math.round(h*scale);
   if(width<10||height<10)return null;
   const canvas=document.createElement("canvas");
   canvas.width=width;canvas.height=height;
   const ctx=canvas.getContext("2d",{willReadFrequently:true});
   if(!ctx)return null;
   ctx.drawImage(image,0,0,width,height);
   // A CORS-approved, anonymous image is required. Never bypass cross-origin
   // access control; a SecurityError simply leaves the original artwork.
   const pixels=ctx.getImageData(0,0,width,height);
   const result=cleanup(pixels.data,width,height);
   if(!result.changed)return null;
   ctx.putImageData(pixels,0,0);
   return canvas.toDataURL("image/png");
 }
 function enhance(image){
   if(typeof document==="undefined"||!image||!image.complete||
      image.dataset.logoProcessed)return false;
   const source=image.currentSrc||image.src;
   if(typeof source!=="string"||!/^https:\/\//.test(source))return false;
   image.dataset.logoProcessed="pending";
   if(cache.has(source)){
     const stored=cache.get(source);
     if(stored)image.src=stored;
     image.dataset.logoProcessed="yes";
     return !!stored;
   }
   // Never re-request the *visible* image with crossOrigin: failure would
   // replace the working logo with an error. Instead test a separate CORS
   // approved image; the original continues to render throughout.
   if(typeof Image==="undefined")return false;
   const probe=new Image();
   probe.crossOrigin="anonymous";
   probe.onload=()=>{
     try{
       const normalized=normalizeFrom(probe,source);
       cache.set(source,normalized);
       if(normalized && image.isConnected)image.src=normalized;
     }catch(_){cache.set(source,null);}
     image.dataset.logoProcessed="yes";
   };
   probe.onerror=()=>{
     cache.set(source,null);
     image.dataset.logoProcessed="yes";
   };
   probe.src=source;
   return true;
 }
 return {cleanup,enhance};
});
