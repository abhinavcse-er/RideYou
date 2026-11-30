const MAX_UPLOAD_BYTES=180*1024;
const MAX_EDGE=900;

export async function compressVehiclePhoto(file){
 if(!(file instanceof File))throw new Error('Pehle gaadi ki photo chunein.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Sirf JPG, PNG ya WebP photo upload karein.');
 if(file.size>8*1024*1024)throw new Error('Photo 8 MB se chhoti honi chahiye.');

 const sourceUrl=URL.createObjectURL(file);
 try{
  const image=new Image();
  image.src=sourceUrl;
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Photo open nahi ho paayi. Dusri photo chunein.'));});
  let scale=Math.min(1,MAX_EDGE/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  for(let attempt=0;attempt<6;attempt++){
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const context=canvas.getContext('2d');
   if(!context)throw new Error('Photo compress nahi ho paayi. Dusri photo try karein.');
   context.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [0.72,0.62,0.52,0.42]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
    if(blob&&blob.size<=MAX_UPLOAD_BYTES)return new File([blob],'vehicle.webp',{type:'image/webp',lastModified:Date.now()});
   }
   scale*=0.78;
  }
  throw new Error('Photo abhi bhi badi hai. Kripya chhoti photo chunein.');
 }finally{URL.revokeObjectURL(sourceUrl);}
}
