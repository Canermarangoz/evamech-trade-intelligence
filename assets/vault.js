'use strict';
(() => {
const K='EVAMECH_ENCRYPTED_ACCOUNT_VAULT_V1';
const {$,h,usd,n}=window.TI;
const enc=new TextEncoder(),dec=new TextDecoder();
let data={accounts:[],records:[],schema:1},key=null,salt=null,selected=null,blob=null;
function uid(){return 'V'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);}
function b64(bytes){let s='';bytes.forEach(b=>s+=String.fromCharCode(b));return btoa(s);}
function unb64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function msg(s,type=''){const el=$('status');el.textContent=s;el.className='notice '+type;}
function getSaved(){try{const item=localStorage.getItem(K);return item?JSON.parse(item):null;}catch{return null;}}
function locked(){key=null;salt=null;selected=null;data={accounts:[],records:[],schema:1};$('gate').classList.remove('hide');$('workspace').classList.add('hide');$('pass').value='';$('repeat').value='';setupGate();}
function setupGate(){const has=!!getSaved();$('gate-title').textContent=has?'Kasanızı açın':'Yeni özel kasa oluştur';$('gate-note').textContent=has?'Kasanızı bu cihazda oluştururken belirlediğiniz parolayla açın.':'İlk kasa için en az 12 karakterli güçlü bir parola belirleyin. Tarayıcı verileri silinirse şifreli yedeğiniz gerekecek.';$('repeatbox').classList.toggle('hide',has);msg(has?'Şifreli veri bulundu. Kilitli.':'Henüz bu tarayıcıda özel veri bulunmuyor. Yeni şifreli kasa oluşturun.','warn');}
async function derive(password,saltBytes){
  const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:saltBytes,iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function decrypt(stored,password){
  const s=unb64(stored.salt),k=await derive(password,s);
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(stored.iv)},k,unb64(stored.ciphertext));
  const parsed=JSON.parse(dec.decode(bytes));
  if(!parsed||!Array.isArray(parsed.accounts)||!Array.isArray(parsed.records))throw new Error('Geçersiz kasa içeriği');
  return {parsed,k,s};
}
async function save(){if(!key||!salt)throw new Error('Kasa kilitli');const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(data))));
  blob={version:1,kdf:'PBKDF2-SHA256',rounds:250000,alg:'AES-256-GCM',salt:b64(salt),iv:b64(iv),ciphertext:b64(ciphertext)};
  localStorage.setItem(K,JSON.stringify(blob));
}
function opened(){ $('gate').classList.add('hide');$('workspace').classList.remove('hide');msg('Şifreli yerel kasa açık. Otomatik sunucu eşitlemesi yoktur.','good');render();}
$('unlock').addEventListener('click',async()=>{
  const p=$('pass').value;if(!p){msg('Parola girin.','error');return;}$('unlock').disabled=true;
  try{
    const stored=getSaved();
    if(stored){const x=await decrypt(stored,p);key=x.k;salt=x.s;data=x.parsed;blob=stored;}
    else {if(p.length<12||p!==$('repeat').value)throw Error('En az 12 karakterli ve tekrar alanıyla aynı parola girin.');salt=crypto.getRandomValues(new Uint8Array(16));key=await derive(p,salt);data={schema:1,created_at:new Date().toISOString(),accounts:[],records:[]};await save();}
    $('pass').value='';$('repeat').value='';opened();
  }catch(e){msg('Kasa açılamadı: '+(String(e.message).includes('decrypt')?'Parola yanlış olabilir veya yedek bozulmuştur.':e.message),'error');}
  finally{$('unlock').disabled=false;}
});
$('lock').addEventListener('click',()=>{locked();msg('Kasa kilitlendi.','warn');});
$('exportBackup').addEventListener('click',()=>{
 if(!blob){msg('Yedeklenecek kasa yok.','warn');return;}
 const f=new Blob([JSON.stringify(blob,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(f),a=document.createElement('a');
 a.href=url;a.download='evamech-sifreli-kasa-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 msg('Şifreli yedek indirildi. Dosyayı parolanızdan ayrı, güvenli yerde saklayın.','good');
});
$('backupin').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{const payload=JSON.parse(await file.text());if(payload.version!==1||!payload.salt||!payload.iv||!payload.ciphertext)throw Error('Yedek dosyası şifreli kasa biçiminde değil');
 if(getSaved()&&!confirm('Bu cihazda başka bir kasa var. Mevcut şifreli verinin üzerine yedek yazılsın mı?'))return;
 localStorage.setItem(K,JSON.stringify(payload));locked();msg('Şifreli yedek alındı. Yedeğin orijinal parolasıyla açın.','good');}
 catch(err){msg('Yedek yüklenemedi: '+err.message,'error');}finally{e.target.value='';}
});
$('seedin').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file||!key)return;
 try{const incoming=JSON.parse(await file.text());
 if(!Array.isArray(incoming.accounts))throw Error('JSON içinde accounts dizisi bulunamadı.');
 const old=new Set(data.accounts.map(x=>normalize(x.name)));
 let added=0;
 for(const x of incoming.accounts){if(!x.name||typeof x.name!=='string'||old.has(normalize(x.name)))continue;
 data.accounts.push({id:uid(),name:x.name.trim(),country:String(x.country||''),stage:String(x.stage||'Araştırma'),interest:String(x.interest||''),notes:String(x.notes||''),next_action:String(x.next_action||''),source:String(x.source||'Geçmiş Evamech görüşme notları'),last_reviewed:String(x.last_reviewed||''),updated_at:new Date().toISOString()});
 old.add(normalize(x.name));added++;
 }
 if(Array.isArray(incoming.records))for(const x of incoming.records){if(!x.account_name)continue;const c=data.accounts.find(z=>normalize(z.name)===normalize(x.account_name));if(!c)continue;const duplicate=data.records.some(z=>z.account_id===c.id&&z.date===String(x.date||'')&&normalize(z.product)===normalize(x.product)&&z.kind===String(x.kind||'Önceki görüşme'));if(duplicate)continue;data.records.push({id:uid(),account_id:c.id,date:String(x.date||''),kind:String(x.kind||'Önceki görüşme'),product:String(x.product||''),counterparty:String(x.counterparty||''),quantity:String(x.quantity||''),unit:String(x.unit||''),unit_price:String(x.unit_price||''),total_value:String(x.total_value||''),currency:String(x.currency||''),evidence:String(x.evidence||'Dahili konuşma / belge ile doğrulanmalı'),source_url:String(x.source_url||''),notes:String(x.notes||'')});}
 await save();render();msg(added+' yeni özel firma kaydı içe alındı. Belgelerle doğrulayıp güncelleyin.','good');}
 catch(err){msg('Özel liste içe alınamadı: '+err.message,'error');}
 finally{e.target.value='';}
});
function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('en').replace(/[^a-z0-9]/g,'');}
function option(value,label,selected){return '<option value="'+h(value)+'"'+(selected===value?' selected':'')+'>'+h(label)+'</option>';}
function render(){if(!key)return;
 $('accountCount').textContent=n(data.accounts.length);$('tradeCount').textContent=n(data.records.length);
 $('proofCount').textContent=n(data.records.filter(x=>x.evidence&&/belge|fatura|konşimento|gümrük|sipariş|teklif/i.test(x.evidence)).length);
 const q=$('search').value.toLocaleLowerCase('tr-TR');
 const matches=data.accounts.filter(x=>[x.name,x.country,x.stage,x.interest,x.notes].join(' ').toLocaleLowerCase('tr-TR').includes(q)).sort((a,b)=>a.name.localeCompare(b.name,'tr'));
 $('accounts').innerHTML=matches.length?matches.map(x=>'<button class="item '+(selected===x.id?'active':'')+'" data-id="'+h(x.id)+'"><b>'+h(x.name)+'</b><small>'+h(x.country)+' · '+h(x.stage)+'</small></button>').join(''):'<div class="empty">Henüz hesap yok. Özel JSON listesini içe alabilir veya firma ekleyebilirsiniz.</div>';
 $('accounts').querySelectorAll('.item').forEach(b=>b.addEventListener('click',()=>{selected=b.dataset.id;render();}));
 if(!data.accounts.some(x=>x.id===selected))selected=matches[0]?.id||null;
 renderAccount();renderRecords();
}
function getAccount(){return data.accounts.find(x=>x.id===selected);}
function renderAccount(){
 const x=getAccount();
 if(!x){$('accountDetail').innerHTML='<div class="empty">Düzenlemek için firma seçin.</div>';return;}
 $('accountDetail').innerHTML='<h2>Özel firma kartı</h2><form id="accountForm"><div class="secure-grid">'+
 '<div><label for="cname">Firma adı</label><input class="secure-input" id="cname" required value="'+h(x.name)+'"></div>'+
 '<div><label for="ccountry">Ülke</label><input class="secure-input" id="ccountry" value="'+h(x.country)+'"></div>'+
 '<div><label for="cstage">Satış / iş durumu (özel)</label><select class="secure-input" id="cstage">'+['Araştırma','Potansiyel','Temasta','Teklif','Numune / Test','Sipariş','Mevcut müşteri','Beklemede','Kapanmış','Tedarikçi'].map(s=>option(s,s,x.stage)).join('')+'</select></div>'+
 '<div><label for="cnext">Sonraki aksiyon</label><input class="secure-input" id="cnext" value="'+h(x.next_action||'')+'"></div>'+
 '<div class="full"><label for="cinterest">İlgili ürün / proses</label><textarea class="secure-input" id="cinterest">'+h(x.interest)+'</textarea></div>'+
 '<div class="full"><label for="cnotes">Dahili notlar, görüşme bilgileri, kontrol edilecek veriler</label><textarea class="secure-input" id="cnotes">'+h(x.notes)+'</textarea></div>'+
 '<div class="full"><label for="csource">Notların kaynağı / durum</label><input class="secure-input" id="csource" value="'+h(x.source||'')+'"></div></div>'+
 '<div class="actions"><button class="primary" type="submit">Şifreli olarak kaydet</button><button type="button" id="deleteAccount">Kaydı sil</button></div></form>';
 $('accountForm').addEventListener('submit',async e=>{e.preventDefault();
 Object.assign(x,{name:$('cname').value.trim(),country:$('ccountry').value.trim(),stage:$('cstage').value,interest:$('cinterest').value,notes:$('cnotes').value,next_action:$('cnext').value,source:$('csource').value,updated_at:new Date().toISOString()});
 try{await save();render();msg('Firma bilgisi şifreli kasaya kaydedildi.','good');}catch(err){msg('Kaydetme hatası: '+err.message,'error');}});
 $('deleteAccount').addEventListener('click',async()=>{if(!confirm('Firma ve bağlı tüm işlem kayıtları silinsin mi?'))return;data.accounts=data.accounts.filter(a=>a.id!==x.id);data.records=data.records.filter(r=>r.account_id!==x.id);selected=null;await save();render();});
}
function renderRecords(){
 const rows=data.records.filter(x=>!selected||x.account_id===selected).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 $('records').innerHTML=rows.length?'<table><thead><tr><th>Tarih</th><th>Kayıt türü</th><th>Ürün / taraf</th><th>Miktar / fiyat / tutar</th><th>Kanıt</th><th>İşlem</th></tr></thead><tbody>'+rows.map(x=>{
  const url=/^https?:\/\//.test(x.source_url||'')?'<a target="_blank" rel="noopener noreferrer" href="'+h(x.source_url)+'">Belge / Kaynak</a>':'';
  return '<tr><td>'+h(x.date)+'</td><td>'+h(x.kind)+'</td><td><b>'+h(x.product)+'</b><small>'+h(x.counterparty||'Taraf bilgisi yok')+'</small></td><td>'+h(x.quantity||'—')+' '+h(x.unit||'')+'<small>Fiyat: '+h(x.unit_price||'—')+' '+h(x.currency||'')+' · Toplam: '+h(x.total_value||'—')+' '+h(x.currency||'')+'</small></td><td>'+h(x.evidence||'—')+'<small>'+h(x.notes||'')+'</small>'+url+'</td><td><button data-edit="'+h(x.id)+'">Düzenle</button> <button data-delete="'+h(x.id)+'">Sil</button></td></tr>';
 }).join('')+'</tbody></table>':'<div class="empty">Seçili firma için kayıt yok. “Ticaret / teklif kaydı” ekleyebilirsiniz.</div>';
 $('records').querySelectorAll('[data-edit]').forEach(btn=>btn.addEventListener('click',()=>{const row=data.records.find(x=>x.id===btn.dataset.edit);if(row)tradeEditor(row);}));
 $('records').querySelectorAll('[data-delete]').forEach(btn=>btn.addEventListener('click',async()=>{if(!confirm('Bu ticaret/teklif kaydı silinsin mi?'))return;data.records=data.records.filter(x=>x.id!==btn.dataset.delete);await save();render();}));
}
$('search').addEventListener('input',render);
$('newAccount').addEventListener('click',async()=>{const name=prompt('Yeni özel firma adı:');if(!name||!name.trim())return;const x={id:uid(),name:name.trim(),country:'',stage:'Araştırma',interest:'',notes:'',next_action:'',source:'Kullanıcı tarafından eklendi',updated_at:new Date().toISOString()};data.accounts.push(x);selected=x.id;await save();render();msg('Yeni firma eklendi. Sağdaki karttan düzenleyin.','good');});
let activeTradeEdit=null;
function tradeEditor(record=null){
  if(!data.accounts.length){msg('Önce özel firma kaydı oluşturun.','warn');return;}
  activeTradeEdit=record?.id||null;
  $('tradeTitle').textContent=record?'İşlem veya fiyat kaydını düzenle':'Yeni işlem, sevkiyat veya fiyat kaydı';
  $('taccount').innerHTML=data.accounts.map(a=>option(a.id,a.name,record?.account_id||(getAccount()?.id||data.accounts[0].id))).join('');
  const val=(id,value)=>{const ctl=$(id),v=String(value??'');if(ctl.tagName==='SELECT'&&v&&![...ctl.options].some(o=>o.value===v))ctl.add(new Option(v,v));ctl.value=v;};
  val('tkind',record?.kind||'Tedarikçi teklifi');val('tdate',record?.date||new Date().toISOString().slice(0,10));
  val('tcounterparty',record?.counterparty);val('tproduct',record?.product);val('tquantity',record?.quantity);
  val('tunit',record?.unit);val('tunitprice',record?.unit_price);val('ttotal',record?.total_value);
  val('tcurrency',record?.currency);val('tevidence',record?.evidence||'Belge doğrulaması bekleniyor');
  val('tsource',record?.source_url);val('tnotes',record?.notes);
  $('tradeEditor').classList.remove('hide');
  $('tradeEditor').scrollIntoView({behavior:'smooth',block:'start'});
}
$('newTrade').addEventListener('click',()=>tradeEditor());
$('tradeCancel').addEventListener('click',()=>{$('tradeEditor').classList.add('hide');activeTradeEdit=null;});
$('tradeForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const obj={account_id:$('taccount').value,date:$('tdate').value,kind:$('tkind').value,
    counterparty:$('tcounterparty').value.trim(),product:$('tproduct').value.trim(),
    quantity:$('tquantity').value.trim(),unit:$('tunit').value.trim(),
    unit_price:$('tunitprice').value.trim(),total_value:$('ttotal').value.trim(),
    currency:$('tcurrency').value,evidence:$('tevidence').value,
    source_url:$('tsource').value.trim(),notes:$('tnotes').value.trim()};
  if(!obj.product){msg('Ürün açıklaması gerekli.','warn');return;}
  if(activeTradeEdit){const row=data.records.find(x=>x.id===activeTradeEdit);if(!row){msg('Düzenlenen kayıt bulunamadı.','error');return;}Object.assign(row,obj);}
  else data.records.push({id:uid(),...obj});
  try{await save();selected=obj.account_id;$('tradeEditor').classList.add('hide');activeTradeEdit=null;render();msg('Belge ve fiyat bilgileri şifreli kasaya kaydedildi.','good');}
  catch(err){msg('Kaydetme hatası: '+err.message,'error');}
});
if(!window.crypto?.subtle||!window.localStorage){msg('Tarayıcı Web Crypto veya yerel depolamayı desteklemiyor. HTTPS ve güncel tarayıcı kullanın.','error');$('unlock').disabled=true;}else setupGate();
})();