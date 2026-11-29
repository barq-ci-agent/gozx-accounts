/* GOZX — Telegram auto-parse: message -> order (name, address, phone, phone2, COD, items, photos) */
function a2d(s){ return String(s||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); }
const PHONE_RE = /(?:\+?20|0020)?0?1[0125]\d{8}/g;
const PROD_RE = /هودي|هوديه|هودية|تيشرت|التيشرت|تشيرت|مقاس|حرف|حروف|اسود|ابيض|لارج|اكس|ظنط|الكم|ضهر|القلب|فونت|ليحتضنك|الميلاد|[A-Za-z]{2,}|\+|\.{3,}|برجندي|ديناصور|استيتش|البنت|الولد|الرجالي|البناتي|الاربعه|بدلا عن|ستيتش/;
const ADDR_RE = /شارع|ش\s|عماره|عمارة|بجوار|امام|خلف|ميدان|حي |قريه|قرية|مركز|كفر|عزبه|عزبة|برج|الدور|شقه|شقة|مدينه|مدينة|محافظه|محافظة|عمارة|بوابه|بوابة|حدائق|منطقه|منطقة/;
function parseTgOrder(text){
  const raw = a2d(text||'');
  const lines = raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const out = {name:'', phone:'', phone2:'', address:'', gov:'', items:'', qty:'', cod:'', paid:'', total:'', raw:String(text||'')};
  // phones
  const phones = [];
  for(const m of raw.matchAll(PHONE_RE)){
    const p = m[0].replace(/\D/g,'').replace(/^0020/,'0').replace(/^20/,'0').replace(/^1/,'01');
    if(!phones.includes(p)) phones.push(p);
  }
  out.phone = phones[0]||''; out.phone2 = phones[1]||'';
  // money
  const pm = raw.match(/(?:دفعت|دفع|وصل|وصلني|عربون|مقدم|مدفوع)\s*[:：\-]?\s*(\d[\d,\.]{0,6})/);
  const cm = raw.match(/(?:فاضل|باقي|الباقي|المتبقي|متبقي|تحصيل|كاش)\s*[:：\-]?\s*(\d[\d,\.]{0,6})/);
  if(pm) out.paid = String(n(pm[1]));
  if(cm) out.cod = String(n(cm[1]));
  if(out.paid!=='' && out.cod!=='') out.total = String(n(out.paid)+n(out.cod));
  const isPhoneLine = l => (l.match(PHONE_RE)||[]).length>0 && l.replace(PHONE_RE,'').replace(/[\s\-:+]/g,'').replace(/[^\d]/g,'').length===0 || /^\D{0,12}(?:\+?20|0)?1[0125]\d{8}\D{0,5}$/.test(l);
  const isMoney = l => /(?:دفعت|دفع|وصل|وصلني|عربون|مقدم|فاضل|باقي|المتبقي)\s*\d/.test(l);
  // explicit labels
  const lab = (re)=>{ const m = raw.match(re); return m? m[1].trim() : ''; };
  let name = lab(/(?:الاسم|اسم العميل|اسم)\s*[:：\-]?\s*([^\n|]+)/);
  let addr = lab(/(?:العنوان|عنوان)\s*[:：\-]?\s*([^\n]+)/);
  // find last product line before the first phone line
  let firstPh = lines.findIndex(isPhoneLine); if(firstPh<0) firstPh = lines.length;
  let lastProd = -1;
  lines.forEach((l,i)=>{
    if(isPhoneLine(l)||isMoney(l)) return;
    const prod = PROD_RE.test(l) || /^\d+\s*(?:هودي|اسود|ابيض|طقم|قطع)/.test(l);
    if(prod && !/^(?:الاسم|العنوان)/.test(norm(l)) && !(ADDR_RE.test(l) && !/هودي|مقاس|حرف/.test(l) && !/[A-Za-z]{2,}/.test(l))) lastProd = i;
  });
  const region = lines.map((l,i)=>({l,i})).filter(x=>x.i>lastProd && !isPhoneLine(x.l) && !isMoney(x.l));
  const prodLines = lines.filter((l,i)=>i<=lastProd && !isPhoneLine(l) && !isMoney(l));
  const plain = l => !/\d/.test(l) && !ADDR_RE.test(l) && l.split(/\s+/).length<=4 && !/[A-Za-z]/.test(l) && !/^(?:الاسم|العنوان)/.test(norm(l));
  if(name){ name = name.replace(/^[:：\-\s]+/,''); }
  if(!name){
    const nm = region.find(x=>plain(x.l) && !/محافظ/.test(x.l));
    if(nm) name = nm.l;
  }
  const rest = region.filter(x=>x.l!==name && !/^(?:الاسم|اسم العميل)/.test(norm(x.l)));
  if(!addr) addr = rest.map(x=>x.l.replace(/^(?:العنوان|عنوان)\s*[:：\-]?\s*/,'')).join(' - ');
  out.name = name; out.address = addr;
  out.gov = findGov(addr) || findGov(raw) || (/اهرام|الهرم|فيصل|اكتوبر|الشيخ زايد/.test(norm(raw))?'الجيزة':'');
  out.items = prodLines.join(' / ');
  const q = lines[0] && lines[0].match(/^(\d+)\s*(?:هودي|اسود|ابيض|طقم|قطع)/);
  out.qty = q? q[1] : (prodLines.length? '2' : '');
  return out;
}

/* ----- photos in IndexedDB (kept in the app, not only on Telegram) ----- */
let _idb;
function idb(){
  if(_idb) return _idb;
  _idb = new Promise((res,rej)=>{
    const r = indexedDB.open('gozx_photos',1);
    r.onupgradeneeded = ()=>r.result.createObjectStore('p');
    r.onsuccess = ()=>res(r.result); r.onerror = ()=>rej(r.error);
  });
  return _idb;
}
async function idbPut(k,v){ const d=await idb(); return new Promise((res,rej)=>{ const t=d.transaction('p','readwrite'); t.objectStore('p').put(v,k); t.oncomplete=res; t.onerror=()=>rej(t.error); }); }
async function idbGet(k){ const d=await idb(); return new Promise((res)=>{ const q=d.transaction('p').objectStore('p').get(k); q.onsuccess=()=>res(q.result); q.onerror=()=>res(null); }); }
async function savePhoto(fileId){
  try{
    if(await idbGet(fileId)) return true;
    const u = await tgFileUrl(fileId); if(!u) return false;
    const blob = await (await fetch(u)).blob();
    const bmp = await createImageBitmap(blob);
    const sc = Math.min(1, 1000/Math.max(bmp.width,bmp.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width*sc); cv.height = Math.round(bmp.height*sc);
    cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
    await idbPut(fileId, cv.toDataURL('image/jpeg',0.72));
    return true;
  }catch(e){ return false; }
}
async function photoSrc(fileId){ const d = await idbGet(fileId); return d || await tgFileUrl(fileId); }

/* ----- create / merge order from a parsed message ----- */
function orderFromParsed(p, extra){
  const shipRaw = p.gov ? shippingFor(p.gov) : 0;
  const cod = n(p.cod);
  return Object.assign({
    id:uid(), serial:nextSerial(), created:new Date().toISOString(),
    name:p.name, phone:p.phone, phone2:p.phone2, gov:p.gov, address:p.address,
    items:p.items, qty:n(p.qty)||2, price:cod, deposit:0, paidBefore:n(p.paid), codMode:true,
    shipping:shipRaw, extraKg:0, area:'', status:'جديد', notes:'من بوت تليجرام', photos:[], tracking:'', source:'telegram'
  }, extra||{});
}
function lastDigits(p){ return String(p||'').replace(/\D/g,'').slice(-9); }
function applyTgOrder(p, meta){
  // merge into an existing order with the same phone that has no telegram info yet (e.g. imported from Wassalha)
  const k = lastDigits(p.phone);
  let o = k ? S.orders.find(x=>!x.tgId && x.status!=='ملغي' && lastDigits(x.phone)===k && (!p.name || norm(x.name).split(' ')[0]===norm(p.name).split(' ')[0] || true) && (!x.address || x.source!=='telegram')) : null;
  let merged = false;
  if(o && o.source!=='telegram' && o.notes && /وصلها/.test(o.notes)){
    merged = true;
    if(!o.phone2 && p.phone2) o.phone2 = p.phone2;
    if(p.items) o.items = p.items;
    if(p.qty) o.qty = n(p.qty);
    if(p.paid!=='') o.paidBefore = n(p.paid);
    o.notes = (o.notes?o.notes+' · ':'')+'اتربط برسالة تليجرام';
    o.tgSrc = meta.tgId;
  } else {
    o = orderFromParsed(p, {tgId: meta.tgId});
    S.orders.push(o);
  }
  o.tgId = meta.tgId; o.lastTgOrder = true;
  return {o, merged};
}
function lastBotOrder(){ return [...S.orders].reverse().find(o=>o.source==='telegram' || o.tgId); }

async function tgSync(){
  const tok = (S.settings.botToken||'').trim();
  if(!tok) return {added:0, skipped:true};
  const upd = await tg('getUpdates', {offset:(S.settings.botLastId||0)+1, limit:100, timeout:0, allowed_updates:['message']});
  let added=0, handled=0;
  S.settings.tgSeen = S.settings.tgSeen || {};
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
    const fid = (m.photo && m.photo.length) ? m.photo[m.photo.length-1].file_id : (m.document && /^image\//.test(m.document.mime_type||'') ? m.document.file_id : '');
    const parsed = txt ? parseTgOrder(txt) : null;
    const isOrder = parsed && (parsed.phone || (parsed.name && parsed.address));
    if(isOrder){
      if(S.settings.tgSeen[u.update_id]) continue;
      S.settings.tgSeen[u.update_id] = 1;
      const {o, merged} = applyTgOrder(parsed, {tgId:m.message_id});
      if(fid){ o.photos = (o.photos||[]).concat([fid]); await savePhoto(fid); }
      if(S.photoBuf && S.photoBuf.length){ for(const f of S.photoBuf){ o.photos.push(f); await savePhoto(f); } S.photoBuf = []; }
      save(); added++;
      await tgReply(chatId, (merged?'اتحدّث طلب #':'تم تسجيل طلب #')+o.serial+' ✅\nالاسم: '+(o.name||'—')+'\nموبايل: '+(o.phone||'—')+(o.phone2?' / '+o.phone2:'')+'\nالمحافظة: '+(o.gov||'—')+'\nالعنوان: '+(o.address||'—')+'\nالتحصيل: '+money(o.price)+' ج'+(o.paidBefore?' (مدفوع '+money(o.paidBefore)+')':'')+'\nالشحن: '+money(Math.round(n(o.shipping)))+' ج');
      continue;
    }
    if(fid){
      const lo = lastBotOrder();
      if(lo && lo.created && (Date.now()-new Date(lo.created).getTime() < 15*60*1000 || (m.date && m.date*1000 - new Date(lo.created).getTime() < 15*60*1000))){
        lo.photos = (lo.photos||[]).concat([fid]); await savePhoto(fid); save(); handled++;
        await tgReply(chatId, 'الصورة اتحفظت على طلب #'+lo.serial+' 📷');
      } else {
        S.photoBuf = S.photoBuf||[]; S.photoBuf.push(fid); await savePhoto(fid); save(); handled++;
        await tgReply(chatId, 'الصورة اتحفظت 📷 هتتضاف على الطلب الجاي.');
      }
      continue;
    }
  }
  save();
  return {added, handled};
}
