'use strict';
(() => {
const {$,h,n,usd,json,csv,selectOptions,status}=window.TI;
const SEG={
 copper_cable:'Bakır tel / kablo üretimi',power_cable:'Enerji ve endüstriyel kablo',data_cable:'Data / haberleşme kablosu',
 specialty_cable:'Özel amaçlı kablo',metal_wire:'Metal tel / iletken',automotive_wire:'Otomotiv kablosu',
 fiber_cable:'Fiber optik kablo',submarine_cable:'Denizaltı enerji kablosu',technical_supplier:'Tedarikçi (müşteri değil)'
};
const FAMILY=[
 ['dies','ND / PCD / CVD / TC tel çekme haddeleri',/die|hadde|çekme|drawing|PCD|ND|CVD|TC|compacting/i],
 ['bows','Voge karbon fiber bow ve büküm parçaları',/bow|bunch|büküm|stranding|twist/i],
 ['filters','PES / PP emülsiyon filtreleri',/emulsion|filtr|PES|PP|media/i],
 ['extrusion','Ekstrüzyon ayna ve nipelleri',/extrusion|ekstrüzyon|nipp|tip|kafa/i],
 ['machinery','Tel/kablo üretim makineleri',/machine|hat|line|drawing machines|strander|buncher machines/i],
 ['guides','Seramik / karbür tel kılavuzları',/guide|kılavuz|zirconia|ceramic|karbür/i]
];
const COUNTRY_REGION={
 'Türkiye':'Avrupa ve Türkiye','Azerbaycan':'Orta Asya / Kafkasya','Cezayir':'Afrika','Meksika':'Latin Amerika','Finlandiya':'Avrupa',
 'Fransa':'Avrupa','Polonya':'Avrupa','İtalya':'Avrupa','ABD':'Kuzey Amerika','Almanya':'Avrupa','Hollanda':'Avrupa',
 'Danimarka':'Avrupa','İsviçre':'Avrupa','Çin':'Doğu Asya','Güney Afrika':'Afrika','Mısır':'Afrika','BAE':'Orta Doğu',
 'Rusya':'Avrupa / Asya','Birleşik Krallık':'Avrupa','İspanya':'Avrupa','İsveç':'Avrupa','Brezilya':'Latin Amerika',
 'Hindistan':'Güney Asya','Kenya':'Afrika','Nijerya':'Afrika','Avustralya':'Okyanusya','Malezya':'Güneydoğu Asya',
 'Kolombiya':'Latin Amerika','Ekvador':'Latin Amerika','Kanada':'Kuzey Amerika','Güney Kore':'Doğu Asya','Japonya':'Doğu Asya'
};
const PROCESS_TO_FAMILY={
 copper_aluminium_drawing:['dies','filters','machinery','guides'],
 fine_wire_drawing:['dies','filters','guides'],
 power_cable:['dies','bows','extrusion','machinery','filters'],
 conductor_stranding:['bows','guides','dies','machinery'],
 cable_extrusion:['extrusion','machinery','guides'],
 automotive_wire_drawing:['dies','filters','guides','extrusion'],
 steel_drawing:['dies','guides','filters','machinery'],
 metal_wire:['dies','filters','guides','machinery'],
 fiber_stranding:['machinery'],fiber_extrusion:['machinery','extrusion'],
 specialty_cable:['dies','bows','extrusion','machinery','guides'],
 data_cable:['dies','bows','extrusion','guides','filters'],
 power_cable_mfg:['dies','bows','extrusion','machinery','filters'],
 welding_wire:['dies','filters','guides'],
 cable:['dies','bows','extrusion','machinery','filters'],
 copper_drawing:['dies','filters','guides','machinery'],
 steel_wire:['dies','filters','guides']
};
const SEG_TO_FAMILY={
 copper_cable:['dies','filters','bows','extrusion','machinery'],power_cable:['dies','bows','extrusion','machinery','filters'],
 data_cable:['dies','bows','extrusion','filters','guides'],specialty_cable:['dies','bows','extrusion','guides','machinery'],
 metal_wire:['dies','filters','guides','machinery'],automotive_wire:['dies','filters','extrusion','guides'],
 fiber_cable:['extrusion','machinery'],submarine_cable:['bows','dies','extrusion','machinery']
};
const STAGE_PRIORITY={'Sipariş':5,'Mevcut müşteri':5,'Teklif':4,'Numune / Test':4,'Temasta':3,'Potansiyel':2,'Araştırma':1,'Beklemede':0,'Tedarikçi':-5};
const DETAILS_HINT={
 dies:'Tel çekme hattı ve hadde tüketimi; ND, PCD, CVD, TC seçiminde tel malzemesi ve çap teyidi gerekir.',
 bows:'Buncher / double-twist makine bulunması koşuluyla Voge karbon fiber bow, zirkonya ve wear plate uygundur.',
 filters:'Yağ/emülsiyon kullanılan çekme makinesi bulunuyorsa PET/PES ve hidrofilik PP filtre medyası araştırılabilir.',
 extrusion:'Plastik izolasyon/kaplama ekstrüzyon hattı varsa ayna, nipel ve kafa takımları araştırılabilir.',
 machinery:'Mevcut kapasite, makine parkı ve yatırım programına göre yeni hat veya yenileme görüşülebilir.',
 guides:'Aşınma ve tel yoluna göre seramik, zirkonya ve tungsten karbür kılavuzlar değerlendirilebilir.'
};
let leads=[],publicCompanies=[],shipments=[],relations=[],personal=[],chosen=null,view=[],privateLoaded=false,routeApplied=false;
function norm(s){return String(s||'').toLowerCase().replace(/ı/g,'i').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function sameName(a,b){let x=norm(a),y=norm(b);if(!x||!y)return false;return x===y||(Math.min(x.length,y.length)>=6&&(x.startsWith(y)||y.startsWith(x))&&(Math.min(x.length,y.length)/Math.max(x.length,y.length)>.20));}
function isSupplier(c){return /tedarikçi|supplier|solution partner/i.test(c.relationship||'')||c.segment==='technical_supplier';}
function interests(c){
 const out=new Set();
 for(const p of c.processes||[])for(const x of PROCESS_TO_FAMILY[p]||[])out.add(x);
 for(const p of SEG_TO_FAMILY[c.segment]||[])out.add(p);
 for(const [code,,rx] of FAMILY)if((c.evamech_matches||[]).some(x=>rx.test(x)))out.add(code);
 if(c.private_interest){const t=c.private_interest;for(const [code,,rx] of FAMILY)if(rx.test(t))out.add(code);}
 if(c.country==='Almanya'){out.delete('dies');out.delete('bows');}
 return [...out];
}
function fit(c){
 if(isSupplier(c))return 0;
 const count=interests(c).length;
 const core=['metal_wire','copper_cable','automotive_wire'].includes(c.segment);
 const score=Math.min(96,38+count*9+(core?10:0)+(c.source_class==='manufacturer_official_site'?6:0));
 return count?score:20;
}
function addCompany(entry){
 const match=leads.find(c=>sameName(c.name,entry.name)&&(!c.country||!entry.country||c.country===entry.country));
 if(match){
  match.source_url=match.source_url||entry.source_url||null;
  match.website=match.website||entry.website||null;
  match.processes=[...new Set([...(match.processes||[]),...(entry.processes||[])])];
  match.evamech_matches=[...new Set([...(match.evamech_matches||[]),...(entry.evamech_matches||[])])];
  if(entry.segment&&(!match.segment||match.segment==='unknown'))match.segment=entry.segment;
 }else leads.push(entry);
}
function mapPublic(c){
 const p=c.process_tags||c.tags||[];
 let seg='unknown';
 if(p.includes('steel_drawing')||p.includes('steel_wire'))seg='metal_wire';
 else if(p.includes('fine_wire'))seg='copper_cable';
 else if(p.includes('copper_drawing')||p.includes('copper_rod'))seg='copper_cable';
 else if(p.includes('data_cable'))seg='data_cable';
 else if(p.includes('cable')||p.includes('extrusion'))seg='power_cable';
 else if(/Tedarikçi|Çözüm ortağı/.test(c.role))seg='technical_supplier';
 return {id:'A'+c.id,name:c.name,country:c.country,region:COUNTRY_REGION[c.country]||'Diğer',segment:seg,
  processes:p,evamech_matches:[],source_url:c.source_url,website:null,source_class:c.shipment_proven?'documented_shipper_consigne':'public_company_profile',
  confidence:c.shipment_proven?'shipment_party':'business_activity',record_type:'public_company_profile',purchase_proof:false};
}
function overlayPrivate(p){
 const match=leads.find(c=>sameName(c.name,p.name)&&(!c.country||!p.country||c.country===p.country));
 if(match){
   match.relationship=p.stage||p.status||'Araştırma';match.private_interest=p.interest||'';
   match.private_notes=p.notes||'';match.private_next=p.next_action||'';
   match.private_record=true;
   match.private_source=p.source||'Özel çalışma dosyası';
 }else{
   const c={id:'L'+norm(p.name),name:p.name,country:p.country||'Bilinmiyor',
     region:COUNTRY_REGION[p.country]||'Diğer',segment:p.stage==='Tedarikçi'?'technical_supplier':'unknown',
     processes:[],evamech_matches:[],source_class:'private_local_entry',source_url:null,website:null,confidence:'private_record',
     relationship:p.stage||'Araştırma',private_interest:p.interest||'',private_notes:p.notes||'',
     private_next:p.next_action||'',private_source:p.source||'Özel çalışma dosyası',private_record:true};
   leads.push(c);
 }
}
function getRelations(c){
 const linked=shipments.filter(s=>sameName(s.importer,c.name)||sameName(s.supplier,c.name));
 return linked.sort((a,b)=>(b.arrival_date||'').localeCompare(a.arrival_date||''));
}
function safeUrl(url){return typeof url==='string'&&/^https:\/\//i.test(url)?url:null;}
function linkSearch(c,extra,site){
 const q='"'+c.name+'"'+(extra?' '+extra:'')+(site?' site:'+site:'');
 return 'https://www.google.com/search?q='+encodeURIComponent(q);
}
function htmlLink(url,label){
 const u=safeUrl(url);return u?'<a class="btn" target="_blank" rel="noopener noreferrer" href="'+h(u)+'">'+h(label)+'</a>':'';
}
function stagePill(c){return c.private_record?'<span class="tag good">Özel: '+h(c.relationship||'Araştırma')+'</span>':'';}
function dossier(c){
 if(!c){$('dossier').innerHTML='<div class="empty">Firma seçin.</div>';return;}
 const vals=interests(c),related=getRelations(c),received=related.filter(s=>sameName(s.importer,c.name)),sent=related.filter(s=>sameName(s.supplier,c.name));
 const tradeLinks=relations.filter(r=>sameName(r.target_company,c.name));
 const publicAvailable=!!c.source_url;
 let out='<div class="dossier-line"><span class="score-chip">Teknik uyum '+fit(c)+'/100</span>'+stagePill(c)+'</div>';
 out+='<h2 style="margin:14px 0 6px">'+h(c.name)+'</h2><p class="muted">'+h(c.country)+' · '+h(c.region)+' · '+h(SEG[c.segment]||'Üretim prosesi kontrol edilecek')+'</p>';
 out+='<div class="dossier-line"><a class="btn primary" href="./cockpit.html?lead='+encodeURIComponent(c.name)+'">Satış aksiyonuna ekle</a>'+htmlLink(c.website,'Resmî web sitesi')+htmlLink(c.source_url,'Firma kaynağı')+htmlLink(linkSearch(c,'manufacturing plant wire drawing cable production'),'Üretim tesisi ara')+htmlLink(linkSearch(c,'wire drawing dies customs import shipment','importgenius.com'),'Konşimento ara')+'</div>';
 out+='<div class="mini-note"><b>Kaynak düzeyi:</b> '+h(c.source_class||'Bilinmiyor')+'. Teknik ürün eşleşmesi üretim türünden türetilmiştir. Satın alma veya tedarikçi kanıtı değildir.</div>';
 if(c.country==='Almanya'){out+='<div class="notice warn"><b>Almanya pazar kısıtı:</b> Voge bow ve DeMa haddeleri için mevcut distribütör/satış bölgesi kısıtları dikkate alınmalı. Bu ekranda bu iki ürün grubu Almanya adayları için filtrelenmiştir; filtre ve diğer uygun ürünler ayrıca değerlendirilir.</div>';}
 if(c.private_record){
   out+='<div class="notice privacy-box"><b>Yalnız bu oturumda görünen özel portföy bilgisi</b><div><b>Durum:</b> '+h(c.relationship||'—')+'</div><div><b>İlgili ürün:</b> '+h(c.private_interest||'—')+'</div><div><b>Sonraki adım:</b> '+h(c.private_next||'—')+'</div><div><b>Not:</b> '+h(c.private_notes||'—')+'</div></div>';
 }
 out+='<h3 style="margin:21px 0 9px">Evamech ile olası ürün eşleşmesi</h3>';
 out+='<div class="tablewrap"><table><thead><tr><th>Ürün ailesi</th><th>Uygunluk gerekçesi</th></tr></thead><tbody>'+
 (vals.length?vals.map(code=>{const f=FAMILY.find(x=>x[0]===code);return '<tr><td><b>'+h(f?.[1]||code)+'</b></td><td>'+h(DETAILS_HINT[code]||'Teknik uygunluk incelenmeli.')+'</td></tr>';}).join(''):'<tr><td colspan="2">Üretim prosesinin doğrulanması gerekiyor; henüz ürün önerisi yok.</td></tr>')+'</tbody></table></div>';
 out+='<h3 style="margin:22px 0 8px">Alıcı / satıcı ve işlem kanıtları</h3>';
 out+='<p class="muted">Kaynaklı ithalatçı olarak '+received.length+' kayıt, kaynaklı gönderici olarak '+sent.length+' kayıt bulunuyor. Bu sayı tam ithalat geçmişi değildir.</p>';
 if(related.length)out+='<div class="tablewrap"><table><thead><tr><th>Tarih / belge</th><th>İşlem yönü</th><th>Ürün ve malzeme</th><th>Karşı firma</th><th>Miktar / ağırlık</th><th>Açıklanan değer</th><th>Kaynak</th></tr></thead><tbody>'+related.slice(0,20).map(x=>
 '<tr><td>'+h(x.arrival_date)+'<small>'+h(x.bill_of_lading||'Belge numarası açıklanmıyor')+'</small></td>'+
 '<td>'+h(sameName(x.importer,c.name)?'Alıcı / ithalatçı':'Gönderici / ihracatçı')+'</td>'+
 '<td>'+h(x.product_description)+'<small>'+h(x.hs_code?'HS '+x.hs_code:'HS açıklanmıyor')+'</small></td>'+
 '<td>'+h(sameName(x.importer,c.name)?(x.supplier||'Açıklanmıyor'):(x.importer||'Açıklanmıyor'))+'</td>'+
 '<td>'+h(x.quantity_text||'—')+(typeof x.gross_weight_kg==='number'?'<small>Brüt '+n(x.gross_weight_kg)+' kg</small>':'')+'</td>'+
 '<td>'+(typeof x.trade_value_usd==='number'?usd(x.trade_value_usd)+'<small>Önizleme toplamı; fatura fiyatı değil</small>':'<span class="tag warn">Fiyat açıklanmıyor</span>')+'</td>'+
 '<td>'+(safeUrl(x.source_url)?'<a target="_blank" rel="noopener noreferrer" href="'+h(x.source_url)+'">Belge kaynağı</a>':'—')+'</td></tr>'
 ).join('')+'</tbody></table></div>';
 else out+='<div class="notice warn">Bu firmaya ait doğrulanmış alıcı/satıcı adı taşıyan açık sevkiyat kaydı henüz veri tabanımızda bulunamadı. Fiyat ve tedarikçi uydurulmuyor.</div>';
 if(tradeLinks.length)out+='<h3 style="margin:17px 0 8px">Açık ticaret profillerinde adı geçen firmalar</h3><div class="tablewrap"><table><tbody>'+tradeLinks.map(l=>'<tr><td>'+h(l.other_company)+'</td><td>'+h(l.role)+'</td><td><a target="_blank" rel="noopener" href="'+h(l.source_url)+'">Kaynak</a></td></tr>').join('')+'</tbody></table></div><p class="muted">Bunlar tekil sevkiyat veya fatura kanıtı değildir.</p>';
 out+='<h3 style="margin:22px 0 7px">Firma özelinde açık kaynak araştırması</h3><div class="dossier-line">'+
 htmlLink(linkSearch(c,'("drawing dies" OR "die supplier" OR "PCD dies")'),'Hadde tedarikçilerini ara')+
 htmlLink(linkSearch(c,'("buncher bow" OR "Niehoff" OR "SAMP")'),'Buncher makine parkını ara')+
 htmlLink(linkSearch(c,'("filtration" OR "emulsion filter" OR "drawing lubricant")'),'Filtrasyon ihtiyacını ara')+
 htmlLink(linkSearch(c,'("import" OR "bill of lading")','importyeti.com'),'İthalat kaydı ara')+'</div>';
 out+='<p class="muted">İlgili tedarikçi, birim fiyat ve miktarlar açık belgelerde yoksa bilinmiyor olarak kalır. İhtiyaç doğrulaması için üretim müdürü/satınalma birimiyle teknik değerlendirme gerekir.</p>';
 $('dossier').innerHTML=out;
}
function render(){
 if(!leads.length)return;
 const q=$('query').value.toLocaleLowerCase('tr-TR').trim(),r=$('region').value,co=$('country').value,
 se=$('segment').value,it=$('interest').value,src=$('source').value,rel=$('relstatus').value,order=$('order').value;
 view=leads.filter(c=>{
   if(['wikimedia_category_lead','gleif_legal_name_research'].includes(c.source_class)&&src!=='research')return false;
   if(isSupplier(c)&&rel!=='suppliers')return false;
   if(rel==='suppliers'&&!isSupplier(c))return false;
   const text=[c.name,c.country,c.region,c.segment,c.private_interest,...(c.processes||[]),...(c.evamech_matches||[])].join(' ').toLocaleLowerCase('tr-TR');
   return (!q||text.includes(q))&&(r==='all'||c.region===r)&&(co==='all'||c.country===co)&&
    (se==='all'||c.segment===se)&&(it==='all'||interests(c).includes(it))&&
    (src==='all'||(src==='private'&&c.private_record)||(src==='public'&&c.source_class!=='private_local_entry')||(src==='manufacturer'&&c.source_class==='manufacturer_official_site')||(src==='association'&&c.source_class==='industry_association_membership')||(src==='research'&&['wikimedia_category_lead','gleif_legal_name_research'].includes(c.source_class)))&&
    (rel==='all'||rel==='suppliers'||(rel==='known'&&c.private_record)||(rel==='new'&&!c.private_record)||(rel===c.relationship));
 });
 view.sort((a,b)=>order==='name'?a.name.localeCompare(b.name,'tr'):order==='country'?a.country.localeCompare(b.country,'tr'):order==='relation'?(STAGE_PRIORITY[b.relationship]||0)-(STAGE_PRIORITY[a.relationship]||0):fit(b)-fit(a)||a.name.localeCompare(b.name,'tr'));
 $('visibleCompanies').textContent=n(view.length);$('resultLabel').textContent=n(view.length)+' firma';
 $('leadList').innerHTML=view.length?view.map(c=>'<button data-id="'+h(c.id)+'" class="lead-option'+(chosen===c.id?' selected':'')+'"><span style="float:right" class="match-pill">'+fit(c)+'/100</span><b>'+h(c.name)+'</b><small>'+h(c.country)+' · '+h(SEG[c.segment]||'Proses araştırılacak')+' '+(c.private_record?' · Özel: '+h(c.relationship||'Araştırma'):'')+'</small></button>').join(''):'<div class="empty">Bu filtrede firma bulunamadı. Ülke veya ürün filtresini genişletin.</div>';
 $('leadList').querySelectorAll('[data-id]').forEach(x=>x.addEventListener('click',()=>{chosen=x.dataset.id;render();}));
 if(!view.find(c=>c.id===chosen)){chosen=view[0]?.id||null;const first=$('leadList').querySelector('[data-id]');if(first)first.classList.add('selected');}
 dossier(view.find(c=>c.id===chosen)||null);
}
function configure(){
 $('totalCompanies').textContent=n(leads.filter(x=>!isSupplier(x)&&!['wikimedia_category_lead','gleif_legal_name_research'].includes(x.source_class)).length);
 $('totalCountries').textContent=n(new Set(leads.filter(x=>!isSupplier(x)&&!['wikimedia_category_lead','gleif_legal_name_research'].includes(x.source_class)).map(x=>x.country)).size);
 selectOptions('region',[['all','Tüm bölgeler'],...[...new Set(leads.map(x=>x.region))].sort().map(x=>[x,x])]);
 selectOptions('country',[['all','Tüm ülkeler'],...[...new Set(leads.map(x=>x.country))].sort().map(x=>[x,x])]);
 selectOptions('segment',[['all','Tüm üretim alanları'],...[...new Set(leads.map(x=>x.segment))].sort().map(x=>[x,SEG[x]||x])]);
 selectOptions('interest',[['all','Tüm Evamech ürünleri'],...FAMILY.map(x=>[x[0],x[1]])]);
 selectOptions('source',[['all','Tüm kaynaklar'],['association','Sektör birliği'],['manufacturer','Üreticinin resmî sitesi'],['public','Kamuya açık firma profili'],['private','Benim özel listem'],['research','Doğrulanmamış araştırma (Wiki / GLEIF)']]);
 const stages=[...new Set(leads.filter(x=>x.private_record).map(x=>x.relationship).filter(Boolean))].sort();
 selectOptions('relstatus',[['all','Tüm müşteri adayları'],['known','Özel listemde olanlar'],['new','Özel listemde olmayanlar'],['suppliers','Sadece tedarikçiler'],...stages.filter(x=>x!=='Tedarikçi').map(x=>[x,x])]);
 if(!routeApplied){
   const params=new URLSearchParams(window.location?.search||'');
   const q=params.get('q');if(q&&q.length<=160)$('query').value=q;
   if(params.get('source')==='research')$('source').value='research';
   routeApplied=true;
 }
 render();
}
async function load(){
 try{
  const [g,p,s,rl]=await Promise.all([json('./data/global_leads.json'),json('./data/companies.json'),json('./data/shipments.json'),json('./data/relations.json')]);
  leads=[];publicCompanies=p.companies||[];shipments=s.records||[];relations=rl.links||[];
  for(const c of (g.candidates||[]))addCompany({...c,relationship:null,private_record:false});
  for(const c of publicCompanies)addCompany(mapPublic(c));
  try{const w=await json('./data/discovery_queue.json');for(const x of w.candidates||[])addCompany(x);}catch(err){/* Discovery is optional */}
  try{const research=await json('./data/lei_discovery.json');for(const x of research.candidates||[])addCompany(x);}catch(err){/* GLEIF name search research is optional */}
  for(const p of personal)overlayPrivate(p);
  configure();
  status(leads.filter(x=>!isSupplier(x)&&x.source_class!=='wikimedia_category_lead').length+' kaynaklı müşteri adayı / profil · '+new Set(leads.filter(x=>!isSupplier(x)&&x.source_class!=='wikimedia_category_lead').map(x=>x.country)).size+' ülke · '+shipments.length+' açık sevkiyat örneği. '+(privateLoaded?'Özel listeniz geçici olarak eşleştirildi.':'Özel müşteri listeniz henüz bu sayfaya eklenmedi.'),'good');
 }catch(e){status('Firma havuzu açılamadı: '+e.message,'error');}
}
$('loadVault').addEventListener('click',async()=>{
 try {
  const stored=localStorage.getItem('EVAMECH_ENCRYPTED_ACCOUNT_VAULT_V1');
  if(!stored){status('Bu tarayıcıda şifreli CRM kasası bulunamadı. Önce Özel CRM Kasası sayfasında oluşturup müşteri listenizi içe alın.','warn');return;}
  const pass=prompt('Bu cihazdaki Evamech CRM kasa parolanız (yalnızca tarayıcı içinde çözülür):');
  if(pass===null)return;
  if(!pass){status('Kasa parolası girilmedi.','warn');return;}
  const item=JSON.parse(stored);
  const b64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(item.salt),iterations:item.rounds||250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
  const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(item.iv)},key,b64(item.ciphertext));
  const data=JSON.parse(new TextDecoder().decode(decoded));
  if(!Array.isArray(data.accounts))throw Error('Kasa biçimi beklenenden farklı.');
  personal=data.accounts.filter(a=>a&&typeof a.name==='string');privateLoaded=true;
  $('clearPrivate').style.display='inline-flex';
  await load();
  status(personal.length+' özel müşteri/tedarikçi kaydı şifreli kasadan yalnızca bu sekmenin belleğine yüklendi. Parola ve bilgiler sunucuya gönderilmedi.','good');
 } catch(e){status('Şifreli kasa açılamadı. Parola veya kasa biçimini kontrol edin.','error');}
});
$('privateInput').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{const x=JSON.parse(await file.text());if(!Array.isArray(x.accounts))throw Error('Seçilen dosyada accounts listesi yok.');
 personal=x.accounts.filter(a=>a&&typeof a.name==='string').map(a=>({...a}));privateLoaded=true;
 $('clearPrivate').style.display='inline-flex';
 await load();status(personal.length+' özel firma yalnızca tarayıcı belleğine alındı. Hiçbir sunucuya gönderilmedi.','good');
 }catch(e){status('Özel müşteri dosyası okunamadı: '+e.message,'error');}finally{e.target.value='';}
});
$('clearPrivate').addEventListener('click',async()=>{personal=[];privateLoaded=false;$('clearPrivate').style.display='none';await load();});
$('reset').addEventListener('click',()=>{$('query').value='';for(const id of ['region','country','segment','interest','source','relstatus'])$(id).value='all';$('order').value='fit';render();});
$('download').addEventListener('click',()=>csv('evamech-kuresel-hedef-musteriler.csv',
 ['Firma','Ülke','Bölge','Üretim grubu','Uyum skoru (satınalma olasılığı değil)','Önerilen Evamech ürünleri','Özel ilişki','Resmi web sitesi','Doğrulama kaynağı','Kaynak tipi','Açık sevkiyat kayıt sayısı'],
 view.map(c=>[c.name,c.country,c.region,SEG[c.segment]||c.segment,fit(c),interests(c).map(k=>FAMILY.find(x=>x[0]===k)?.[1]||k).join(' | '),c.private_record?c.relationship:'',c.website||'',c.source_url||'',c.source_class,getRelations(c).length])));
for(const id of ['region','country','segment','interest','source','relstatus','order'])$(id).addEventListener('change',render);
$('query').addEventListener('input',render);
load();
})();