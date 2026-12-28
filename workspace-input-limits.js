(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.QovarkInputLimits=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const MiB=1024*1024;
  const normal=Object.freeze({textCharacters:4000,textBytes:16000,fileBytes:10*MiB,imageBytes:5*MiB});
  const beta=Object.freeze({textBytes:1000,fileBytes:4096,imageBytes:0});
  const deep=Object.freeze({files:5,fileBytes:20*MiB,totalBytes:50*MiB});
  const textBytes=text=>new TextEncoder().encode(text).length;
  const characters=text=>Array.from(text).length;
  const imageType=(name='',type='')=>/^image\//i.test(type)||/\.(?:png|jpe?g|webp|gif|bmp|tiff?|heic|heif|avif|svg|ico)$/i.test(name);
  const labelBytes=n=>n>=MiB?(Math.floor(n/MiB*10)/10)+' MB':n>=1024?(Math.floor(n/1024*10)/10)+' KB':n+' B';
  function chatTextIssue(text,metered=false){
    if(typeof text!=='string')return 'Enter valid text.';
    const max=metered?beta:normal;
    if(!metered&&characters(text)>max.textCharacters)return 'Use up to 4,000 characters per message.';
    if(textBytes(text)>max.textBytes)return metered?'Use up to 1,000 UTF-8 bytes per message.':'Use up to 16 KB of text per message.';
    return '';
  }
  function chatFileIssue(file,metered=false,imageLimit=normal.imageBytes,fileLimit=normal.fileBytes){
    if(!file)return '';
    const name=String(file.name||file.originalname||''),type=String(file.type||file.mimetype||''),size=Number(file.size);
    if(!Number.isSafeInteger(size)||size<1)return 'The selected file is empty or unreadable.';
    if(metered){
      if(imageType(name,type)||!/^.{1,176}\.(txt|csv)$/i.test(name)||/[\u0000-\u001f/\\]/.test(name)||!['text/plain','text/csv','application/csv'].includes(type)||size>beta.fileBytes)
        return 'Use one UTF-8 TXT or CSV file up to 4 KB.';
      return '';
    }
    if(imageType(name,type)){
      const limit=Math.max(0,Math.min(normal.imageBytes,imageLimit,fileLimit));
      if(!limit)return 'Images are not available with your current allowance.';
      if(size>limit)return 'Choose an image up to '+labelBytes(limit)+'.';
    }else if(size>Math.min(normal.fileBytes,fileLimit))return 'Choose a document up to '+labelBytes(Math.min(normal.fileBytes,fileLimit))+'.';
    return '';
  }
  function betaTextIssue(bytes){
    try{const value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(!value.trim()||value.includes('\0'))throw Error();}
    catch{return 'Choose a readable, non-empty UTF-8 TXT or CSV file.';}
    return '';
  }
  function deepFileIssue(files,{maxFiles=deep.files,maxBytes=deep.totalBytes,maxFileBytes=deep.fileBytes,allowUnknown=false}={}){
    if(!Array.isArray(files))return 'Choose valid supporting files.';
    if(files.length>Math.min(deep.files,maxFiles))return 'Choose up to '+Math.min(deep.files,maxFiles)+' supporting files.';
    let total=0;
    for(const file of files){
      const size=file?.size;
      if(allowUnknown&&(size==null||typeof size==='string'))continue;
      if(!Number.isSafeInteger(size)||size<1)return 'A supporting file is empty or its size could not be confirmed.';
      if(size>Math.min(deep.fileBytes,maxFileBytes))return 'Each supporting file must be '+labelBytes(Math.min(deep.fileBytes,maxFileBytes))+' or smaller.';
      total+=size;
      if(total>Math.min(deep.totalBytes,maxBytes))return 'Keep supporting files within '+labelBytes(Math.min(deep.totalBytes,maxBytes))+' combined.';
    }
    return '';
  }
  function dataUrlBytes(value){
    if(typeof value!=='string'||!/^data:image\/[\w.+-]+;base64,/i.test(value))return null;
    const raw=value.slice(value.indexOf(',')+1).replace(/\s/g,'');
    return Math.max(0,Math.floor(raw.length*3/4)-(raw.endsWith('==')?2:raw.endsWith('=')?1:0));
  }
  return Object.freeze({normal,beta,deep,textBytes,characters,imageType,labelBytes,chatTextIssue,chatFileIssue,betaTextIssue,deepFileIssue,dataUrlBytes});
});
