const MiniApp = (() => {
  const tg = window.Telegram?.WebApp;
  const key = 'schoolhelper.v1.' + (tg?.initDataUnsafe?.user?.id || 'browser');
  const store = new Promise((resolve,reject) => {
    const req = indexedDB.open(key,1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  store.catch(()=>{});
  async function fileOp(mode, fn) {
    const db = await store;
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('files',mode), req=fn(tx.objectStore('files'));
      tx.oncomplete=()=>resolve(req.result); tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error);
    });
  }
  function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);}
  let worker;
  async function recognize(file){
    if(!window.Tesseract) throw Error('OCR unavailable');
    if(!worker) worker=Tesseract.createWorker('rus',1,{langPath:new URL('.',location.href).href,gzip:false});
    try{return (await (await worker).recognize(file)).data.text;}catch(e){worker=null;throw e;}
  }
  let queue=Promise.resolve();
  const device={
    load(){try{return localStorage.getItem(key)||'';}catch{return '';}},
    save(value){try{localStorage.setItem(key,value);if(tg?.initData){queue=queue.catch(()=>{}).then(async()=>{const r=await fetch("/api/state",{method:"PUT",headers:{"X-Telegram-Init-Data":tg.initData,"Content-Type":"application/json"},body:value});if(!r.ok)throw Error("sync");}).catch(()=>notice("Синхронизация не выполнена"));}return true;}catch{return false;}},
    journal(){const url='https://edu.rk.gov.ru/authorize/journal';if(tg?.initData)tg.openLink(url);else window.open(url,'_blank','noopener');},
    async copy(value){try{await navigator.clipboard.writeText(value);notice('Скопировано');}catch{prompt('Скопируйте текст:',value);}},
    closeApp(){if(tg?.initData)tg.close();},
    pick(camera){const input=document.createElement('input');input.type='file';input.accept=camera?'image/*':'image/*,application/pdf,text/plain';input.multiple=!camera;if(camera)input.setAttribute('capture','environment');input.onchange=async()=>{
      const selected=Array.from(input.files).slice(0,Math.max(0,8-files.length));busy(1);
      try{for(const file of selected){const ext=file.type.startsWith('image/')?'jpg':file.type==='application/pdf'?'pdf':file.type==='text/plain'||file.name.endsWith('.txt')?'txt':null;if(!ext||file.size>20*1024*1024){notice('Неподдерживаемый файл или размер более 20 МБ');continue;}const id=crypto.randomUUID()+'.'+ext;await fileOp('readwrite',s=>s.put(file,id));let value='';try{if(ext==='txt')value=await file.text();if(ext==='jpg')value=await recognize(file);}catch{notice('OCR недоступен. Введите текст вручную.');}received(id,value);}}catch{notice('Не удалось сохранить файл');}finally{busy(-1);}};input.click();},
    async view(id){try{const blob=await fileOp('readonly',s=>s.get(id));if(!blob)return notice('Вложение не найдено');const dialog=document.createElement('dialog');dialog.style.cssText='max-width:95vw;max-height:90vh;background:#15241b;color:white;border:1px solid #39694f;border-radius:12px';const close=document.createElement('button');close.textContent='Закрыть';close.onclick=()=>dialog.close();dialog.append(close);const url=URL.createObjectURL(blob);if(id.endsWith('.jpg')){const img=document.createElement('img');img.src=url;img.style.cssText='display:block;max-width:100%;max-height:65vh';dialog.append(img);}else if(id.endsWith('.txt')){const pre=document.createElement('pre');pre.style.whiteSpace='pre-wrap';pre.textContent=await blob.text();dialog.append(pre);}else{const a=document.createElement('a');a.href=url;a.download='attachment.pdf';a.textContent='Открыть / сохранить PDF';a.style.display='block';dialog.append(a);}dialog.onclose=()=>{URL.revokeObjectURL(url);dialog.remove();};document.body.append(dialog);dialog.showModal();}catch{notice('Не удалось открыть вложение');}},
    reminder(title,start){const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const safe=title.replace(/\\/g,'\\\\').replace(/[\r\n]/g,' ').replace(/[,;]/g,'\\$&');download(new Blob(['BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//SchoolHelper//RU\r\nBEGIN:VEVENT\r\nUID:'+crypto.randomUUID()+'\r\nDTSTAMP:'+stamp(Date.now())+'\r\nDTSTART:'+stamp(start)+'\r\nDTEND:'+stamp(start+1800000)+'\r\nSUMMARY:'+safe+'\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'],{type:'text/calendar'}),'reminder.ics');notice('Импортируйте файл в календарь');}
  };
  return {device,init(){if(!tg)return;tg.ready();tg.expand();try{tg.setHeaderColor('#0b100e');tg.setBackgroundColor('#0b100e');}catch{}tg.BackButton?.onClick(()=>{if(!back())tg.close();});tg.BackButton?.show();}};
})();
const Device=MiniApp.device;
