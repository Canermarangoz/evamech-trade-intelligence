'use strict';
(() => {
const {$,h,n,usd,json,csv,status}=window.TI;
const STORAGE_KEY='EVAMECH_ENCRYPTED_ACCOUNT_VAULT_V1';
const encoder=new TextEncoder(),decoder=new TextDecoder();
const TR_TODAY=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
let vault=null,cryptokey=null,salt=null,selectedTask=null,revision=null;
let publicData={operations:null,markets:[],companies:[],wikimedia:[],lei:[]};
const eventStatus=document.getElementById('status');
function message(s,type=''){if(eventStatus){eventStatus.className='notice '+type;eventStatus.textContent=s;}}
const b64=a=>{let s='';for(const v of a)s+=String.fromCharCode(v);return btoa(s)};
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function readEncrypted(){try{const s=localStorage.getItem(STORAGE_KEY);return s?JSON.parse(s):null;}catch{return null;}}
async function derive(pass,s){const k=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey']);return await crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:250000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function save(){
 if(!cryptokey||!vault||!salt)throw Error('Kasa kilitli.');
 const existing=localStorage.getItem(STORAGE_KEY);
 if(revision!==existing){throw Error('Başka sekmede kasa değişmiş. Veri kaybını önlemek için bu sayfayı yenileyip tekrar açın.');}
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},cryptokey,encoder.encode(JSON.stringify(vault)));
 const obj={version:1,kdf:'PBKDF2-SHA256',rounds:250000,alg:'AES-256-GCM',salt:b64(salt),iv:b64(iv),ciphertext:b64(new Uint8Array(ct))};
 const content=JSON.stringify(obj);
 localStorage.setItem(STORAGE_KEY,content);
 revision=content;
}
function normalized(s){return String(s||'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');}
function id(){return 'ACT-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);}
function actionDate(x){return /^\d{4}-\d{2}-\d{2}$/.test(String(x||''))?x:null;}
function daysUntil(d){if(!actionDate(d))return null;return Math.round((Date.parse(d+'T12:00:00Z')-Date.parse(TR_TODAY()+'T12:00:00Z'))/86400000);}
function badgeFor(task){
 if(task.status==='Tamamlandı')return '<span class="mini-badge">Tamamlandı</span>';
 const diff=daysUntil(task.due_date);
 if(diff===null)return '<span class="mini-badge">Tarih belirtilmedi</span>';
 if(diff<0)return '<span class="mini-badge overdue">'+Math.abs(diff)+' gün gecikmiş</span>';
 if(diff===0)return '<span class="mini-badge today">Bugün</span>';
 return '<span class="mini-badge">'+diff+' gün kaldı</span>';
}
function safeLink(url,label){return /^https:\/\//.test(String(url||''))?'<a target="_blank" rel="noopener noreferrer" href="'+h(url)+'">'+h(label)+'</a>':'';}
function sourceLabel(key){
 return ({
 comtrade_countries:'UN Comtrade · ülke/HS',
 comtrade_partners:'UN Comtrade · ticaret ortakları',
 comtrade_monthly:'UN Comtrade · aylık HS pazarı',
 company_registry:'GLEIF · tüzel kişi kontrolü',
 sector_directory:'Üretici kaynak havuzu',
 company_profiles:'Şirket faaliyet profilleri',
 public_shipment_samples:'Açık sevkiyat örnekleri',
 wikimedia_research:'Wikipedia · doğrulanmamış araştırma',
 lei_research:'GLEIF · doğrulanmamış firma adı adayları'
 })[key]||key;
}
function labelStatus(s){return s==='checked_recently'?'<span class="tag good">Son kontrol güncel</span>':s==='needs_check'?'<span class="tag warn">Kontrol tarihi eski</span>':'<span class="tag warn">Başarılı kontrol yok</span>';}
function renderPublic(){
 const op=publicData.operations||{};
 const counts=op.counts||{};
 $('leadCount').textContent=n(counts.curated_public_firms??publicData.markets.length);
 $('bilatCount').textContent=n(counts.official_bilateral_aggregates);
 $('shipCount').textContent=n(counts.open_shipment_previews);
 const when=op.generated_at?new Date(op.generated_at):null;
 $('checkDate').textContent=when&&!isNaN(when)?new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'2-digit',month:'short'}).format(when):'—';
 $('checkDetail').textContent=when&&!isNaN(when)?new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit'}).format(when)+' TSİ':'İlk kontrol henüz yok';
 $('healthList').innerHTML=(op.sources||[]).length?
 '<div class="tablewrap"><table><thead><tr><th>Kaynak</th><th>Kayıt</th><th>Durum / son kontrol</th></tr></thead><tbody>'+
 op.sources.map(s=>'<tr><td><b>'+h(sourceLabel(s.id))+'</b></td><td>'+n(s.records)+'</td><td>'+labelStatus(s.status)+'<small>'+h(s.checked_at?new Date(s.checked_at).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'}):'Henüz yok')+(s.error_count?' · '+n(s.error_count)+' sorgu hatası':'')+'</small></td></tr>').join('')+
 '</tbody></table></div>':'<p class="muted">İlk günlük veri denetimi henüz yayımlanmadı. Önceki kayıtlar geçerli olabilir; yeni kontrol bekleniyor.</p>';
 $('alertList').innerHTML=(op.alerts||[]).map(a=>'<div class="alert">'+h(sourceLabel(a.source_id||''))+' · '+h(a.message)+'</div>').join('');
 const newly=op.new_since_previous_snapshot||{};
 const labels={
  curated:'Yeni kaynaklı üretici',
  company_profiles:'Yeni şirket profili',
  shipments:'Kaynaklı sevkiyat önizlemesi',
  wikimedia:'Doğrulanmamış sektör adı',
  lei:'Doğrulanmamış GLEIF tüzel kişi'
 };
 const todayEntries=Object.entries(newly).filter(([k,v])=>v&&v.count>0);
 const entries=(op.change_history||[]).slice().reverse();
 const recent=entries.length?entries:todayEntries.map(([group,v])=>({date:op.generated_date_tr,group,count:v.count,sample:v.sample||[]}));
 const info=recent.length?recent.slice(0,20).map(e=>{
   const group=e.group,label=labels[group]||group;
   const sample=(e.sample||[]).slice(0,7);
   const rows=sample.map(x=>{
      const name=typeof x==='string'?x:(x.name||x.id||'Firma');
      const url=group==='shipments'?'./shipments.html':'./global.html?'+(group==='wikimedia'||group==='lei'?'source=research&':'')+'q='+encodeURIComponent(name);
      return '<a href="'+h(url)+'" style="display:inline-block;margin:4px 7px 4px 0">'+h(name)+'</a>';
   }).join('');
   return '<div style="margin:12px 0 16px"><b>'+h(e.date||'')+' · '+h(label)+' ('+n(e.count)+')</b><div class="muted">'+rows+'</div></div>';
 }).join(''):'<div class="notice">Önceki rapora göre yeni kaynaklı ad tespit edilmedi veya ilk başlangıç raporu oluşturuluyor. Otomatik kontroller çalışsa bile her gün yeni firma veya işlem verisi gelmeyebilir.</div>';
 $('newLeads').innerHTML=info;
}
async function loadPublic(){
 const errors=[];
 for(const [key,path] of [['operations','./data/operations.json'],['markets','./data/global_leads.json'],['companies','./data/companies.json']]){
  try{const d=await json(path);publicData[key]=key==='operations'?d:(d.candidates||d.companies||[]);}catch(e){errors.push(key);}
 }
 renderPublic();
 message(errors.length?'Bazı genel veri dosyaları yüklenemedi: '+errors.join(', '):'Satış Komuta Merkezi açıldı. Kamuya açık veriler ile şifreli özel müşteri kayıtları ayrı tutuluyor.',errors.length?'warn':'good');
}
function accounts(){return Array.isArray(vault?.accounts)?vault.accounts:[];}
function tasks(){return Array.isArray(vault?.tasks)?vault.tasks:[];}
function getTasks(){
 return tasks().slice().sort((a,b)=>{
  const aClosed=a.status==='Tamamlandı',bClosed=b.status==='Tamamlandı';
  if(aClosed!==bClosed)return aClosed?1:-1;
  const da=actionDate(a.due_date)||'9999-12-31',db=actionDate(b.due_date)||'9999-12-31';
  if(da!==db)return da.localeCompare(db);
  const pr={Yüksek:0,Normal:1,Düşük:2};
  return (pr[a.priority]??1)-(pr[b.priority]??1);
 });
}
function renderPrivate(){
 if(!vault)return;
 $('myAccounts').textContent=n(accounts().length);
 const open=tasks().filter(t=>t.status!=='Tamamlandı');
 $('myOpen').textContent=n(open.length);
 $('myOverdue').textContent=n(open.filter(x=>daysUntil(x.due_date)<0).length);
 $('myWeek').textContent=n(open.filter(x=>{let days=daysUntil(x.due_date);return days!==null&&days>=0&&days<=7}).length);
 $('companyOptions').innerHTML=accounts().map(x=>'<option value="'+h(x.name)+'"></option>').join('');
 const ordered=getTasks();
 $('taskList').innerHTML=ordered.length?ordered.map(t=>
  '<button data-id="'+h(t.id)+'" type="button"><b>'+h(t.company_name||'Firma belirsiz')+'</b> · '+h(t.action||'')+
  '<small>'+h(t.due_date||'—')+' · '+h(t.product||'Ürün belirtilmedi')+' · '+h(t.priority||'Normal')+' · '+h(t.stage||'')+'</small>'+badgeFor(t)+'</button>'
 ).join(''):'<p class="muted">Henüz satış aksiyonu yok. “+ Satış aksiyonu oluştur” düğmesinden ilk takibi açın.</p>';
 $('taskList').querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',()=>editTask(tasks().find(t=>t.id===b.dataset.id))));
}
function addCompanyIfNeeded(name){
 if(!name||accounts().some(x=>normalized(x.name)===normalized(name)))return;
 vault.accounts.push({id:id(),name,country:'',stage:'Potansiyel',interest:'',notes:'Küresel müşteri araştırmasından eklendi',next_action:'',source:'Günlük satış komuta merkezi',updated_at:new Date().toISOString()});
}
function editTask(task=null){
 selectedTask=task?.id||null;
 $('editTitle').textContent=task?'Satış aksiyonunu düzenle':'Yeni satış aksiyonu';
 const fields={tCompany:'company_name',tProduct:'product',tAction:'action',tDue:'due_date',tOwner:'owner',tValue:'estimated_value',tNotes:'notes',tPriority:'priority',tStage:'stage',tStatus:'status'};
 for(const [id,key] of Object.entries(fields)){
   const control=$(id),v=task?String(task[key]??''):'';
   if(control.tagName==='SELECT'){
     if(v&&!Array.from(control.options).some(o=>o.value===v))control.add(new Option(v,v));
     control.value=v||({tPriority:'Normal',tStage:'İlk araştırma',tStatus:'Açık'}[id]||control.options[0]?.value);
   }else control.value=v;
 }
 if(!task)$('tDue').value=TR_TODAY();
 const lead=new URLSearchParams(window.location.search).get('lead');
 if(!task&&lead&&lead.length<=160)$('tCompany').value=lead;
 $('deleteTask').classList.toggle('hidden',!task);
 $('taskEditor').classList.remove('hidden');$('taskHint').classList.add('hidden');
 $('taskEditor').scrollIntoView({behavior:'smooth',block:'start'});
}
function closeEditor(){$('taskEditor').classList.add('hidden');$('taskHint').classList.remove('hidden');selectedTask=null;}
async function saveTask(event){
 event.preventDefault();if(!vault)return;
 const company=$('tCompany').value.trim(),action=$('tAction').value.trim(),due=$('tDue').value;
 if(!company||!action||!actionDate(due)){message('Firma, yapılacak iş ve geçerli son tarih gereklidir.','warn');return;}
 const rec={company_name:company,action,due_date:due,product:$('tProduct').value.trim(),
 priority:$('tPriority').value,stage:$('tStage').value,status:$('tStatus').value,
 owner:$('tOwner').value.trim(),estimated_value:$('tValue').value.trim(),notes:$('tNotes').value.trim(),
 updated_at:new Date().toISOString()};
 if(selectedTask){const target=tasks().find(x=>x.id===selectedTask);if(!target){message('Düzenlenecek iş bulunamadı.','warn');return;}Object.assign(target,rec);}
 else vault.tasks.push({...rec,id:id(),created_at:new Date().toISOString()});
 addCompanyIfNeeded(company);
 try{await save();closeEditor();renderPrivate();message('Aksiyon ve firma bilgisi şifreli yerel kasanıza kaydedildi.','good');}
 catch(e){message('Kaydetme sorunu: '+e.message,'error');}
}
async function unlock(){
 const pass=$('password').value,stored=readEncrypted();
 if(!stored){message('Şifreli CRM henüz oluşturulmamış. Önce Özel CRM Kasası bağlantısını açın.','warn');return;}
 if(!pass){message('CRM kasa parolasını girin.','warn');return;}
 $('unlock').disabled=true;
 try{
  salt=bytes(stored.salt);cryptokey=await derive(pass,salt);
  const ct=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(stored.iv)},cryptokey,bytes(stored.ciphertext));
  vault=JSON.parse(decoder.decode(ct));
  if(!Array.isArray(vault.accounts)||!Array.isArray(vault.records))throw Error('Kasa yapısı beklenenden farklı.');
  if(!Array.isArray(vault.tasks))vault.tasks=[];
  revision=localStorage.getItem(STORAGE_KEY);
  $('locked').classList.add('hidden');$('unlocked').classList.remove('hidden');
  $('password').value='';
  renderPrivate();message('Şifreli CRM açıldı. Veriler yalnızca bu cihazda işleniyor.','good');
  const lead=new URLSearchParams(window.location.search).get('lead');
  if(lead&&lead.length<=160)editTask();
 }catch(e){cryptokey=null;salt=null;vault=null;message('CRM açılamadı: Parolayı ve kasa yedeğini kontrol edin.','error');}
 finally{$('unlock').disabled=false;}
}
function lock(){vault=null;cryptokey=null;salt=null;revision=null;selectedTask=null;$('locked').classList.remove('hidden');$('unlocked').classList.add('hidden');closeEditor();message('Özel kasa kilitlendi.','warn');}
async function importPrivate(ev){
 const file=ev.target.files?.[0];if(!file||!vault)return;
 try{
  const jsonDoc=JSON.parse(await file.text());
  if(!Array.isArray(jsonDoc.accounts))throw Error('JSON dosyasında accounts dizisi bulunamadı.');
  let added=0;const known=new Set(accounts().map(x=>normalized(x.name)));
  for(const a of jsonDoc.accounts){
   if(!a||typeof a.name!=='string'||!a.name.trim())continue;
   const key=normalized(a.name);if(known.has(key))continue;known.add(key);
   vault.accounts.push({id:id(),name:a.name.trim(),country:String(a.country||''),stage:String(a.stage||'Araştırma'),
      interest:String(a.interest||''),notes:String(a.notes||''),next_action:String(a.next_action||''),source:String(a.source||'Kullanıcı portföyü'),
      last_reviewed:String(a.last_reviewed||''),updated_at:new Date().toISOString()});added++;
  }
  let recordsAdded=0;const dedup=new Set(vault.records.map(x=>[x.account_id,x.date,x.product,x.kind].map(normalized).join('|')));
  for(const r of (jsonDoc.records||[])){
   if(!r||!r.account_name)continue;
   const company=accounts().find(x=>normalized(x.name)===normalized(r.account_name));if(!company)continue;
   const row={account_id:company.id,date:String(r.date||''),product:String(r.product||''),kind:String(r.kind||'Önceki görüşme')};
   const mark=[row.account_id,row.date,row.product,row.kind].map(normalized).join('|');if(dedup.has(mark))continue;dedup.add(mark);
   vault.records.push({id:id(),...row,counterparty:String(r.counterparty||''),quantity:String(r.quantity||''),unit:String(r.unit||''),
      unit_price:String(r.unit_price||''),total_value:String(r.total_value||''),currency:String(r.currency||''),
      evidence:String(r.evidence||'Kaynak kontrolü gerekli'),source_url:String(r.source_url||''),notes:String(r.notes||'')});
   recordsAdded++;
  }
  await save();renderPrivate();message(added+' müşteri ve '+recordsAdded+' geçmiş kayıt şifreli kasanıza eklendi.','good');
 }catch(e){message('Portföy aktarımı başarısız: '+e.message,'error');}
 finally{ev.target.value='';}
}
function downloadBackup(){
 const blob=localStorage.getItem(STORAGE_KEY);if(!blob){message('Şifreli kasa yedeği bulunamadı.','warn');return;}
 const url=URL.createObjectURL(new Blob([blob],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='evamech-sifreli-crm-'+TR_TODAY()+'.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 message('Şifreli yedek dosyası indirildi. Parolanızı ayrı ve güvenli yerde saklayın.','good');
}
$('unlock').addEventListener('click',unlock);
$('password').addEventListener('keydown',e=>{if(e.key==='Enter')unlock();});
$('newTask').addEventListener('click',()=>editTask());
$('cancelTask').addEventListener('click',closeEditor);
$('taskForm').addEventListener('submit',saveTask);
$('lock').addEventListener('click',lock);
$('backup').addEventListener('click',downloadBackup);
$('privateFile').addEventListener('change',importPrivate);
$('taskCsv').addEventListener('click',()=>csv('evamech-satis-aksiyonlari-'+TR_TODAY()+'.csv',
['Firma','Ürün','Yapılacak iş','Son tarih','Öncelik','Satış aşaması','Durum','Sorumlu','Fırsat bedeli','Not'],
 getTasks().map(t=>[t.company_name,t.product,t.action,t.due_date,t.priority,t.stage,t.status,t.owner,t.estimated_value,t.notes])));
$('deleteTask').addEventListener('click',async()=>{
 const row=tasks().find(x=>x.id===selectedTask);if(!row||!confirm('Bu satış aksiyonunu silmek istiyor musunuz?'))return;
 vault.tasks=vault.tasks.filter(x=>x.id!==row.id);
 try{await save();closeEditor();renderPrivate();message('Aksiyon silindi.','good');}catch(e){message(e.message,'error');}
});
window.addEventListener('storage',e=>{
 if(e.key===STORAGE_KEY && vault && e.newValue!==revision){
  message('CRM başka sekmede değiştirildi. Veri çakışmasını önlemek için bu sekmeyi yenileyin.','warn');
 }
});
if(!window.crypto?.subtle){$('unlock').disabled=true;message('Bu tarayıcı Web Crypto desteği sağlamıyor. Güvenli HTTPS ve modern tarayıcı kullanın.','error');}
loadPublic();
})();
