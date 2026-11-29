/* GOZX accounts — core: storage, settings, math, parsing, telegram */
'use strict';

const GOVS = ['القاهرة','الجيزة','القليوبية','الشرقية','الدقهلية','الغربية','المنوفية','البحيرة','كفر الشيخ','دمياط','بورسعيد','الإسماعيلية','السويس','شمال سيناء','جنوب سيناء','البحر الأحمر','الفيوم','بني سويف','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','الوادي الجديد','مطروح','الإسكندرية'];
const CITY2GOV = {
  'طنطا':'الغربية','المحلة':'الغربية','كفر الزيات':'الغربية','زفتى':'الغربية','السنطة':'الغربية','بسيون':'الغربية','قطور':'الغربية','سمنود':'الغربية',
  'المنصورة':'الدقهلية','طلخا':'الدقهلية','ميت غمر':'الدقهلية','دكرنس':'الدقهلية','بلقاس':'الدقهلية','شربين':'الدقهلية','المنزلة':'الدقهلية','أجا':'الدقهلية','منية النصر':'الدقهلية',
  'الزقازيق':'الشرقية','بلبيس':'الشرقية','منيا القمح':'الشرقية','أبو حماد':'الشرقية','فاقوس':'الشرقية','ههيا':'الشرقية','ديرب نجم':'الشرقية','كفر صقر':'الشرقية','الحسينية':'الشرقية','العاشر':'الشرقية','الصالحية':'الشرقية','أولاد صقر':'الشرقية','مشتول':'الشرقية','الإبراهيمية':'الشرقية','أبو كبير':'الشرقية',
  'بنها':'القليوبية','شبرا الخيمة':'القليوبية','القناطر':'القليوبية','قليوب':'القليوبية','طوخ':'القليوبية','الخصوص':'القليوبية','كفر شكر':'القليوبية','شبين القناطر':'القليوبية',
  'شبين الكوم':'المنوفية','منوف':'المنوفية','أشمون':'المنوفية','الباجور':'المنوفية','قويسنا':'المنوفية','تلا':'المنوفية','بركة السبع':'المنوفية','السادات':'المنوفية','سرس الليان':'المنوفية','الشهداء':'المنوفية',
  'دمنهور':'البحيرة','كفر الدوار':'البحيرة','إيتاي البارود':'البحيرة','أبو المطامير':'البحيرة','رشيد':'البحيرة','إدكو':'البحيرة','المحمودية':'البحيرة','حوش عيسى':'البحيرة','الدلنجات':'البحيرة','وادي النطرون':'البحيرة','النوبارية':'البحيرة',
  'كفر الشيخ':'كفر الشيخ','دسوق':'كفر الشيخ','فوه':'كفر الشيخ','مطوبس':'كفر الشيخ','بلطيم':'كفر الشيخ','سيدي سالم':'كفر الشيخ','قلين':'كفر الشيخ','الحامول':'كفر الشيخ','بيلا':'كفر الشيخ','الرياض':'كفر الشيخ','سيدي غازي':'كفر الشيخ',
  'دمياط':'دمياط','رأس البر':'دمياط','فارسكور':'دمياط','كفر سعد':'دمياط','الزرقا':'دمياط','ميت أبو غالب':'دمياط',
  'بورسعيد':'بورسعيد','بور فؤاد':'بورسعيد',
  'الإسماعيلية':'الإسماعيلية','فايد':'الإسماعيلية','القنطرة':'الإسماعيلية','أبو صوير':'الإسماعيلية','التل الكبير':'الإسماعيلية',
  'السويس':'السويس','الأربعين':'السويس','عتاقة':'السويس','فيصل':'السويس',
  'الفيوم':'الفيوم','سنورس':'الفيوم','إطسا':'الفيوم','طامية':'الفيوم','أبشواي':'الفيوم','يوسف الصديق':'الفيوم','سنهور':'الفيوم',
  'بني سويف':'بني سويف','الواسطى':'بني سويف','ناصر':'بني سويف','إهناسيا':'بني سويف','ببا':'بني سويف','الفشن':'بني سويف','سمسطا':'بني سويف',
  'المنيا':'المنيا','ملوي':'المنيا','سمالوط':'المنيا','بني مزار':'المنيا','مطاي':'المنيا','أبو قرقاص':'المنيا','دير مواس':'المنيا','العدوة':'المنيا','مغاغة':'المنيا',
  'أسيوط':'أسيوط','أبنوب':'أسيوط','الفتح':'أسيوط','منفلوط':'أسيوط','القوصية':'أسيوط','ديروط':'أسيوط','أبو تيج':'أسيوط','الغنايم':'أسيوط','ساحل سليم':'أسيوط','صدفا':'أسيوط',
  'سوهاج':'سوهاج','طهطا':'سوهاج','طما':'سوهاج','المراغة':'سوهاج','المنشاة':'سوهاج','جرجا':'سوهاج','أخميم':'سوهاج','البلينا':'سوهاج','دار السلام':'سوهاج','ساقلتة':'سوهاج','جهينة':'سوهاج',
  'قنا':'قنا','نجع حمادي':'قنا','دشنا':'قنا','قفط':'قنا','أبو تشت':'قنا','فرشوط':'قنا','الوقف':'قنا','قنا الجديدة':'قنا',
  'الأقصر':'الأقصر','إسنا':'الأقصر','أرمنت':'الأقصر','البياضية':'الأقصر','الطود':'الأقصر','القرنة':'الأقصر','أرمنت الجديدة':'الأقصر',
  'أسوان':'أسوان','كوم أمبو':'أسوان','إدفو':'أسوان','دراو':'أسوان','نصر النوبة':'أسوان','أبو سمبل':'أسوان',
  'الغردقة':'البحر الأحمر','سفاجا':'البحر الأحمر','القصير':'البحر الأحمر','مرسى علم':'البحر الأحمر','رأس غارب':'البحر الأحمر','الشلاتين':'البحر الأحمر','حلايب':'البحر الأحمر',
  'مرسى مطروح':'مطروح','الحمام':'مطروح','العلمين':'مطروح','الضبعة':'مطروح','سيوة':'مطروح','سيدي براني':'مطروح','السلوم':'مطروح','النخيلة':'مطروح',
  'العريش':'شمال سيناء','بئر العبد':'شمال سيناء','الشيخ زويد':'شمال سيناء','رفح':'شمال سيناء','الحسنة':'شمال سيناء','نخل':'شمال سيناء',
  'شرم الشيخ':'جنوب سيناء','دهب':'جنوب سيناء','نويبع':'جنوب سيناء','طور سيناء':'جنوب سيناء','سانت كاترين':'جنوب سيناء','أبو رديس':'جنوب سيناء',
  'الخارجة':'الوادي الجديد','الداخلة':'الوادي الجديد','فرافرة':'الوادي الجديد','باريس':'الوادي الجديد','بلاط':'الوادي الجديد',
  'مدينة نصر':'القاهرة','المعادي':'القاهرة','حلوان':'القاهرة','مصر الجديدة':'القاهرة','شبرا':'القاهرة','العبور':'القليوبية','بدر':'القاهرة','الشيخ زايد':'الجيزة','6 أكتوبر':'الجيزة','حدائق أكتوبر':'الجيزة','أكتوبر':'الجيزة','الهرم':'الجيزة','فيصل الجيزة':'الجيزة','إمبابة':'الجيزة','العياط':'الجيزة','البدرشين':'الجيزة','الصف':'الجيزة','أطفيح':'الجيزة','كرداسة':'الجيزة','أوسيم':'الجيزة','منشأة القناطر':'الجيزة'
};
const STATUSES = ['جديد','مؤكد','اتشحن','تم التسليم','مرتجع','ملغي'];
const ST_CLASS = {'جديد':'st-new','مؤكد':'st-new','اتشحن':'st-ship','تم التسليم':'st-done','مرتجع':'st-back','ملغي':'st-cancel'};

const ZONES = {
  A:['القاهرة','الجيزة','القليوبية'],
  B:['الإسكندرية','الغربية','الدقهلية','الشرقية','المنوفية','البحيرة','كفر الشيخ','دمياط'],
  C:['بورسعيد','الإسماعيلية','السويس'],
  D:['الفيوم','بني سويف','المنيا'],
  E:['أسيوط','سوهاج','قنا','الأقصر','أسوان'],
  F:['البحر الأحمر','مطروح','شمال سيناء','جنوب سيناء','الوادي الجديد']
};
// أسعار وصلها (أفراد/تعاقدات) من طنطا (الغربية - الدلتا)، الوزنة الأولى 2 كجم، قبل الضريبة
const ORIGIN_ROW = {A:65, B:65, C:75, D:90, E:105, F:110};
const SAME_GOV = 55;
function buildShipping(){
  const out = {};
  for(const g of GOVS) out[g] = 70;
  for(const [z, list] of Object.entries(ZONES)) for(const g of list) out[g] = ORIGIN_ROW[z];
  return out;
}

const DEFAULTS = {
  shippingByGov: buildShipping(),
  vat: 14,            // % on shipping (0 = off)
  codFee: 5,          // EGP deducted per collected COD
  extraKgFee: 7,      // EGP per extra kg beyond the first 2 kg
  costPerPiece: 0,    // wholesale cost per hoodie
  defaultPrice: 1200, // pair price
  botToken: '',
  botLastId: 0,
  shopName: 'GOZX'
};

const S = {
  orders: [],
  settings: JSON.parse(JSON.stringify(DEFAULTS)),
  view: 'home',
  filter: 'الكل',
  search: '',
  pending: [],      // telegram msgs waiting for review
  photoBuf: [],     // photos waiting for an order message
  review: null
};

/* ---------- storage ---------- */
function load(){
  try{
    const o = JSON.parse(localStorage.getItem('gozx_orders')||'[]');
    if(Array.isArray(o)) S.orders = o;
  }catch(e){}
  try{
    const st = JSON.parse(localStorage.getItem('gozx_settings')||'{}');
    S.settings = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), st);
    S.settings.shippingByGov = Object.assign({}, DEFAULTS.shippingByGov, st.shippingByGov||{});
  }catch(e){}
  try{ S.pending = JSON.parse(localStorage.getItem('gozx_pending')||'[]'); }catch(e){}
  try{ S.photoBuf = JSON.parse(localStorage.getItem('gozx_photobuf')||'[]'); }catch(e){}
}
function save(){
  localStorage.setItem('gozx_orders', JSON.stringify(S.orders));
  localStorage.setItem('gozx_settings', JSON.stringify(S.settings));
  localStorage.setItem('gozx_pending', JSON.stringify(S.pending));
  localStorage.setItem('gozx_photobuf', JSON.stringify(S.photoBuf||[]));
  if(typeof apiOn === 'function' && apiOn()) apiPush();
}
function uid(){ return 'o'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function nextSerial(){
  const nums = S.orders.map(o=>parseInt(String(o.serial||'').replace(/\D/g,''))||0);
  return (nums.length?Math.max(...nums):0)+1;
}

/* ---------- money ---------- */
function n(v){ const x = parseFloat(String(v==null?'':v).replace(/[^\d.\-]/g,'')); return isFinite(x)?x:0; }
function money(v){ return n(v).toLocaleString('en-US',{maximumFractionDigits:2}); }
function shippingFor(gov, extraKg){
  const base = norm(gov)===norm('الغربية') ? SAME_GOV : n(S.settings.shippingByGov[gov] ?? 70);
  const extra = Math.max(0, n(extraKg)) * n(S.settings.extraKgFee ?? 7);
  const vat = n(S.settings.vat);
  return Math.round((base+extra)*(1+vat/100)*100)/100;
}
function calc(o){
  const price = n(o.price), dep = n(o.deposit), ship = n(o.shipping);
  const due = price + (o.codMode?0:ship) - dep;
  const cost = n(S.settings.costPerPiece) * (n(o.qty)||1);
  const fee = (o.status==='تم التسليم' || o.collected)? n(S.settings.codFee) : 0;
  const profit = price - cost - fee;
  return {due, profit, cost, fee};
}


/* ---------- Egypt divisions (gov → centers → villages) ---------- */
let EG = null, EGIDX = null;
function egStrip(s){
  return norm(s).replace(/^(مركز|قسم|مدينه|حي|شياخه|وحده محليه)\s+/, '');
}
function buildEgIdx(){
  EGIDX = [];
  for(const [g, centers] of (EG||[])){
    for(const [c, vs] of centers){
      const cn = egStrip(c);
      if(cn.length > 2) EGIDX.push({n:cn, gov:g, center:c, kind:'c'});
      for(const v of vs){
        const vn = egStrip(v);
        if(vn.length > 2) EGIDX.push({n:vn, gov:g, center:c, kind:'v'});
      }
    }
  }
}
async function loadEG(){
  if(EG) return EG;
  try{ const r = await fetch('data/eg-divisions.min.json', {cache:'force-cache'}); EG = await r.json(); buildEgIdx(); }
  catch(e){ EG = []; }
  return EG;
}
function egForGov(gov){
  if(!EG) return [];
  const g = EG.find(x=>norm(x[0])===norm(gov));
  return g ? g[1] : [];
}
function egLookup(text){
  if(!EG || !EG.length) return null;
  if(!EGIDX) buildEgIdx();
  const t = ' ' + norm(text) + ' ';
  let bc = null, lc = 0, bv = null, lv = 0;
  for(const e of EGIDX){
    if(e.n.length < 3) continue;
    if(!t.includes(' ' + e.n + ' ')) continue;
    if(e.kind === 'c'){ if(e.n.length > lc){ bc = e; lc = e.n.length; } }
    else if(e.n.length > lv){ bv = e; lv = e.n.length; }
  }
  if(bv && lv > lc + 3) return bv;
  return bc || bv;
}

/* ---------- parsing an order message ---------- */
function norm(s){ return (s||'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ـ/g,'').replace(/\s+/g,' ').trim(); }
function findGov(text){
  const t = norm(text);
  for(const g of GOVS){ if(t.includes(norm(g))) return g; }
  let best=null, bestLen=0;
  for(const [city,g] of Object.entries(CITY2GOV)){
    const c = norm(city);
    if(c.length>bestLen && t.includes(c)){ best=g; bestLen=c.length; }
  }
  const eg = egLookup(text);
  if(eg && eg.gov && norm(eg.center||'').length > bestLen) return eg.gov;
  return best;
}
function parseOrder(text){
  const raw = String(text||'');
  const lines = raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const flat = raw.replace(/\n/g,' | ');
  const out = {name:'', phone:'', gov:'', address:'', qty:'', items:'', price:'', deposit:'', notes:'', raw};

  const ph = raw.match(/(?:\+?20|0020)?\s*0?1[0125][\s\-]?\d{4}[\s\-]?\d{4}/);
  if(ph) out.phone = ph[0].replace(/[^\d]/g,'').replace(/^0020/,'0').replace(/^20/,'0').replace(/^1/,'01');

  out.gov = findGov(raw) || '';

  const named = raw.match(/(?:الاسم|اسم العميل|اسم)\s*[:：\-]?\s*([^\n|]+)/);
  if(named && named[1] && named[1].trim().length>1) out.name = named[1].trim();
  if(!out.name){
    for(const l of lines){
      const c = l.replace(/[:：\-]/g,' ').trim();
      if(!c || /\d/.test(c)) continue;
      if(norm(c).startsWith('اسم')||norm(c).startsWith('العنوان')||norm(c).startsWith('المحافظه')||norm(c).startsWith('مقاس')) continue;
      if(findGov(c) && norm(c).length<20) continue;
      if(c.split(' ').length<=5){ out.name = c; break; }
    }
  }
  const addr = raw.match(/(?:العنوان|عنوان)\s*[:：\-]?\s*([^\n]+)/);
  if(addr) out.address = addr[1].trim();
  if(!out.address){
    const l = lines.find(x=>/(شارع|عماره|عمارة|بجوار|امام|أمام|خلف|ميدان|حي |قرية|قريه|مركز|كفر|عزبة|عزبه|برج|الدور|شقه|شقة)/.test(x));
    if(l) out.address = l.trim();
  }
  const sizes = (raw.match(/\b(XXL|XL|L|M|S)\b/gi)||[]).map(x=>x.toUpperCase());
  const qty = raw.match(/(\d+)\s*(?:قطعه|قطعة|قطع|هودي|هوديه|هودية|طقم|اطقم|أطقم)/);
  if(qty) out.qty = qty[1];
  if(sizes.length) out.items = 'مقاسات: '+[...new Set(sizes)].join(' / ');
  const letters = raw.match(/(?:حروف|الحروف|اسم مطبوع|الكتابه|الكتابة)\s*[:：\-]?\s*([^\n|]+)/);
  if(letters) out.items = (out.items?out.items+' — ':'')+'حروف: '+letters[1].trim();

  const pm = raw.match(/(\d[\d,\.]{2,6})\s*(?:جنيه|ج\.م|ج\.م\.|EGP|egp|ج)/);
  if(pm) out.price = String(n(pm[1]));
  const dep = raw.match(/(?:عربون|مقدم|دفع|مدفوع)\s*[:：\-]?\s*(\d[\d,\.]{0,6})/);
  if(dep) out.deposit = String(n(dep[1]));
  if(!out.price){
    const big = (raw.match(/\b\d{3,5}\b/g)||[]).map(Number).filter(x=>x>=100);
    if(big.length) out.price = String(Math.max(...big));
  }
  return out;
}

/* ---------- telegram ---------- */
async function tg(method, params){
  const tok = (S.settings.botToken||'').trim();
  if(!tok) throw new Error('مفيش توكن بوت');
  const r = await fetch('https://api.telegram.org/bot'+tok+'/'+method, {
    method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(params||{})
  });
  const j = await r.json();
  if(!j.ok) throw new Error(j.description||'خطأ من تيليجرام');
  return j.result;
}
async function tgReply(chatId, text){
  if(!chatId) return;
  try{ await tg('sendMessage', {chat_id:chatId, text, disable_web_page_preview:true}); }catch(e){}
}
function botHelp(){
  return 'أهلاً 👋\nابعتلي الطلب في رسالة واحدة كده:\n\nالاسم: ...\nالموبايل: 01xxxxxxxxx\nالعنوان: ...\nالمحافظة: ...\nالمقاس/الحروف: ...\nالسعر: ...\nعربون: ...\n\nوتقدر تبعت صور مع الرسالة.\nأوامر: /today ملخص اليوم · /list آخر الطلبات · «تم التسليم 12» لتحديث طلب';
}
function botToday(){
  const d = new Date().toISOString().slice(0,10);
  const t = S.orders.filter(o=>(o.created||'').slice(0,10)===d);
  const tt = totals(t);
  return '📊 النهارده: '+t.length+' طلب\nمبيعات: '+money(tt.sales)+' ج\nعربون: '+money(tt.deposits)+' ج\nمستحق عند البريد: '+money(tt.due)+' ج';
}
function botList(){
  const l = [...S.orders].sort((a,b)=>n(b.serial)-n(a.serial)).slice(0,8);
  if(!l.length) return 'مفيش طلبات لسه.';
  return 'آخر الطلبات:\n'+l.map(o=>'#'+o.serial+' '+o.name+' — '+o.status+' — '+money(calc(o).due)+' ج').join('\n');
}
async function tgSync(){
  const tok = (S.settings.botToken||'').trim();
  if(!tok) return {added:0, skipped:true};
  const upd = await tg('getUpdates', {offset: (S.settings.botLastId||0)+1, limit:100, timeout:0, allowed_updates:['message']});
  let added = 0, handled = 0;
  for(const u of upd){
    S.settings.botLastId = Math.max(S.settings.botLastId||0, u.update_id);
    const m = u.message; if(!m) continue;
    const chatId = m.chat && m.chat.id;
    const txt = (m.text||m.caption||'').trim();
    const low = txt.toLowerCase();
    if(/^\/(start|help)|^ابدأ|^مساعده/.test(low)){ await tgReply(chatId, botHelp()); handled++; continue; }
    if(/^\/(today|summary)|^اليوم$/.test(low)){ await tgReply(chatId, botToday()); handled++; continue; }
    if(/^\/(list|orders)|^الطلبات$/.test(low)){ await tgReply(chatId, botList()); handled++; continue; }
    const st = txt.match(/^(?:تم التسليم|اتسلم|تسليم|delivered)\s*#?(\d+)/i);
    if(st){
      const o = S.orders.find(x=>String(x.serial)===st[1]);
      if(o){ o.status='تم التسليم'; if(!o.collected) o.collected = calc(o).due; save();
        await tgReply(chatId, 'تم ✅ طلب #'+o.serial+' بقى «تم التسليم» — المحصل '+money(o.collected)+' ج'); }
      else await tgReply(chatId, 'مفيش طلب رقم '+st[1]);
      handled++; continue;
    }
    if(m.photo && m.photo.length){
      const fid = m.photo[m.photo.length-1].file_id;
      if(!txt){ S.photoBuf = S.photoBuf||[]; S.photoBuf.push(fid); save();
        await tgReply(chatId, 'وصلت الصورة ('+S.photoBuf.length+') — ابعت بيانات الطلب (اسم/موبايل/عنوان) في رسالة.');
        handled++; continue; }
    }
    const parsed = parseOrder(txt);
    parsed.photos = [];
    if(m.photo && m.photo.length) parsed.photos.push(m.photo[m.photo.length-1].file_id);
    if(S.photoBuf && S.photoBuf.length){ parsed.photos = parsed.photos.concat(S.photoBuf); S.photoBuf = []; }
    parsed.tgDate = m.date? new Date(m.date*1000).toISOString() : new Date().toISOString();
    parsed.chatId = chatId;
    if(!parsed.phone && !parsed.name && !parsed.photos.length) continue;
    S.pending.unshift(parsed); added++;
    await tgReply(chatId, 'وصلني طلب جديد ✅\n'+(parsed.name?'الاسم: '+parsed.name+'\n':'')+(parsed.phone?'الموبايل: '+parsed.phone+'\n':'')+(parsed.gov?'المحافظة: '+parsed.gov+'\n':'')+(parsed.price?'السعر: '+parsed.price+' ج':'')+'\nافتح تطبيق حسابات GOZX وراجعه.');
  }
  if(added || handled) save();
  return {added, handled};
}
function tgPhotoUrl(fileId){ return 'https://api.telegram.org/file/bot'+(S.settings.botToken||'')+'/'+fileId; }
async function tgFileUrl(fileId){
  try{
    const f = await tg('getFile', {file_id:fileId});
    return 'https://api.telegram.org/file/bot'+(S.settings.botToken||'')+'/'+f.file_path;
  }catch(e){ return ''; }
}

/* ---------- optional cloud backend (Cloudflare Worker) ---------- */
function apiOn(){ return !!(S.settings.apiUrl && S.settings.apiKey); }
async function apiCall(method, body){
  const base = String(S.settings.apiUrl||'').replace(/\/+$/,'');
  const r = await fetch(base+'/api/orders', {
    method, headers:{'Content-Type':'application/json','x-key':S.settings.apiKey},
    body: body? JSON.stringify(body) : undefined
  });
  if(!r.ok) throw new Error('API '+r.status);
  return r.json();
}
let apiPushing = false;
async function apiPush(){
  if(!apiOn() || apiPushing) return;
  apiPushing = true;
  try{ await apiCall('POST', {action:'replace', orders:S.orders}); }catch(e){}
  apiPushing = false;
}
async function apiPull(){
  if(!apiOn()) return {ok:false};
  const d = await apiCall('GET');
  if(Array.isArray(d.orders) && d.orders.length) S.orders = d.orders;
  if(d.cfg) S.settings = Object.assign(S.settings, d.cfg);
  localStorage.setItem('gozx_orders', JSON.stringify(S.orders));
  return {ok:true, count:S.orders.length};
}
