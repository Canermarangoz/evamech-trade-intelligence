'use strict';
window.TI = (() => {
  const $ = id => document.getElementById(id);
  const h = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const n = value => typeof value==='number' && Number.isFinite(value) ? new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2}).format(value) : '—';
  const usd = value => typeof value==='number' && Number.isFinite(value) ? '$'+n(value) : '—';
  const date = value => { if(!value)return 'Henüz yok'; let d=new Date(value); return isNaN(d.getTime())?String(value):d.toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'}); };
  function selectOptions(id,items) {
    const box=$(id), old=box.value;
    box.innerHTML=items.map(([v,label])=>'<option value="'+h(v)+'">'+h(label)+'</option>').join('');
    if(items.some(([v])=>String(v)===old))box.value=old;
  }
  async function json(path){const resp=await fetch(path+'?v='+Date.now(),{cache:'no-store'});if(!resp.ok)throw new Error('HTTP '+resp.status+': '+path);return await resp.json();}
  function csv(filename,columns,rows){
    if(!rows.length){alert('Dışa aktarılacak kayıt bulunmuyor.');return;}
    const field=value=>{let x=String(value??'');if(/^[\s]*[=+\-@]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"';};
    const text='\ufeff'+[columns,...rows].map(row=>row.map(field).join(',')).join('\r\n');
    const blob=new Blob([text],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function status(message,level=''){const x=$('status');if(x){x.className='notice '+level;x.textContent=message;}}
  function nav(){
    const pages=[['cockpit.html','Günlük Satış'],['global.html','Küresel Müşteri Bul'],['index.html','Pazar İstatistikleri'],['radar.html','Firma Radar'],['bilateral.html','Ticaret Ortakları'],['monthly.html','Aylık Pazar'],['companies.html','Firmalar'],['shipments.html','Gerçek Sevkiyatlar'],['catalog.html','Ürün Kataloğu'],['vault.html','Özel CRM Kasası']];
    const active=location.pathname.split('/').pop()||'index.html';
    const el=document.getElementById('global-nav');
    if(el)el.innerHTML='<div class="items">'+pages.map(([url,label])=>'<a class="'+(active===url?'active':'')+'" href="./'+url+'">'+label+'</a>').join('')+'</div>';
  }
  function barList(parent,rows,value,name) {
    if(!rows.length){parent.innerHTML='<div class="empty">Bu filtrede kayıt bulunamadı.</div>';return;}
    const mx=Math.max(1,...rows.map(value));
    parent.innerHTML=rows.slice(0,16).map(x=>'<div class="statline"><span class="label" title="'+h(name(x))+'">'+h(name(x))+'</span><span class="track"><span class="fill" style="width:'+Math.max(0,Math.min(100,(100*value(x)/mx))).toFixed(1)+'%;display:block"></span></span><span class="number">'+usd(value(x))+'</span></div>').join('');
  }
  document.addEventListener('DOMContentLoaded',nav);
  return {$,h,n,usd,date,selectOptions,json,csv,status,barList};
})();