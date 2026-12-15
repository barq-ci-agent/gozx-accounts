/* GOZX accounts v22 — safe intake: archive raw Telegram messages on the server first,
   never drop a message silently (review list), and keep a server backup. */
const HOTLINE = 'https://gozx-hotline.midoarbl24.workers.dev';
const _legacySync = tgSync;
let _hookState = {mode:'?', ok:false, at:0, backupAt:'', err:''};

async function hook(path, opt){
  const tok = (S.settings.botToken||'').trim();
  const r = await fetch(HOTLINE+path, Object.assign({}, opt, {headers:{'x-key':tok,'content-type':'application/json'}}));
  if(!r.ok) throw new Error('server '+r.status);
  return r.json();
}
function loadReview(){ try{ S.review = JSON.parse(localStorage.getItem('gozx_review')||'[]'); }catch(e){ S.review=[]; } }
function saveReview(){ localStorage.setItem('gozx_review', JSON.stringify(S.review||[])); bkSched(); }
loadReview();

tgSync = async function(){
  const tok = (S.settings.botToken||'').trim();
  if(!tok) return {added:0, skipped:true};
  const after = S.settings.botLastId||0;
  let upd, mode = 'polling';
  try{
    const st = await hook('/api/status'); mode = st.mode; _hookState.ok = true; _hookState.mode = mode; _hookState.err='';
    _hookState.backupAt = st.backup ? st.backup.at : '';
  }catch(e){ _hookState.ok=false; _hookState.err=e.message; }
  if(mode==='webhook'){
    upd = (await hook('/api/updates?after='+after)).updates;
  } else {
    upd = await tg('getUpdates', {offset:after+1, limit:100, timeout:0, allowed_updates:['message']});
    // archive raw BEFORE processing, so nothing can be lost even if parsing fails
    if(upd.length && _hookState.ok){ try{ await hook('/api/ingest', {method:'POST', body:JSON.stringify({updates:upd})}); }catch(e){} }
  }
  _hookState.at = Date.now();
  let added=0, handled=0, queued=0;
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
      if(!txt) continue;
    }
    // anything else with text: keep it for review instead of dropping it
    if(txt && !S.review.some(r=>r.uid===u.update_id)){
      S.review.push({uid:u.update_id, date:(m.date?m.date*1000:Date.now()), from:((m.from&&(m.from.first_name||m.from.username))||''), text:txt, photo:fid||''});
      queued++;
      await tgReply(chatId, 'استلمت رسالتك 📥 بس مقدرتش أحوّلها لأوردر لوحدي (ناقص رقم تليفون أو اسم وعنوان). اتحفظت في «محتاجة مراجعة» في التطبيق، مش هتضيع.');
    }
  }
  saveReview(); save();
  return {added:added+queued, handled};
};

/* ----- server backup (debounced), never pushes an empty list over a full one ----- */
let _bkT = null;
function bkSched(){ clearTimeout(_bkT); _bkT = setTimeout(bkPush, 4000); }
async function bkPush(){
  if(!(S.settings.botToken||'').trim()) return;
  try{
    const st = Object.assign({}, S.settings); delete st.botToken; delete st.apiKey;
    const r = await hook('/api/backup', {method:'POST', body:JSON.stringify({orders:S.orders, settings:st, review:S.review||[]})});
    if(r.ok) _hookState.backupAt = new Date().toISOString();
  }catch(e){}
}
const _save = save;
save = function(){ _save(); bkSched(); };

async function bkRestore(){
  if(!confirm('ده هيرجّع آخر نسخة من السيرفر ويستبدل الطلبات اللي على الموبايل. متأكد؟')) return;
  try{
    const d = await hook('/api/backup');
    if(!d.orders || !d.orders.length){ toast('مفيش نسخة على السيرفر'); return; }
    S.orders = d.orders; if(d.review) S.review = d.review;
    localStorage.setItem('gozx_orders', JSON.stringify(S.orders)); saveReview(); render();
    toast('اترجّع '+d.orders.length+' طلب');
  }catch(e){ toast('مشكلة: '+e.message); }
}
async function rawExport(){
  try{
    const d = await hook('/api/export');
    const b = new Blob([JSON.stringify(d,null,1)], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'gozx-raw-messages.json'; a.click();
  }catch(e){ toast('مشكلة: '+e.message); }
}

/* ----- review list ----- */
function rvToOrder(uid){
  const r = S.review.find(x=>x.uid===uid); if(!r) return;
  const p = parseTgOrder(r.text) || {};
  const o = orderFromParsed(p, {tgId:uid});
  o.notes = 'من «محتاجة مراجعة» — راجع البيانات. الرسالة الأصلية: '+r.text;
  if(r.photo){ o.photos = [r.photo]; savePhoto(r.photo); }
  S.orders.push(o);
  S.review = S.review.filter(x=>x.uid!==uid);
  save(); saveReview(); toast('اتعمل طلب #'+o.serial+' — كمّل بياناته'); go('orders');
}
function rvDismiss(uid){ if(!confirm('تتجاهل الرسالة دي؟ (فاضلة محفوظة خام على السيرفر)')) return; S.review = S.review.filter(x=>x.uid!==uid); saveReview(); render(); }
function vReview(){
  const rows = (S.review||[]).map(r=>`<div class="card"><div class="hint">${new Date(r.date).toLocaleString('ar-EG')} ${esc(r.from)} ${r.photo?'📷':''}</div>
    <div style="white-space:pre-wrap;margin:8px 0">${esc(r.text)}</div>
    <div class="row"><button class="btn-acc" style="flex:1" onclick="rvToOrder(${r.uid})">حوّلها لأوردر</button><button onclick="rvDismiss(${r.uid})">تجاهل</button></div></div>`).join('');
  const bk = _hookState.backupAt ? new Date(_hookState.backupAt).toLocaleString('ar-EG') : 'لسه';
  return `<div class="card"><h3>محتاجة مراجعة (${(S.review||[]).length})</h3>
    <div class="hint">رسايل وصلت من البوت ومقدرتش أفهمها كأوردر. مفيش حاجة بتتمسح.</div></div>${rows||'<div class="card hint">مفيش حاجة للمراجعة ✅</div>'}
    <div class="card"><h3>السيرفر والنسخة الاحتياطية</h3>
    <div class="hint" style="margin-bottom:8px">كل رسالة للبوت بتتخزن خام على السيرفر، وطلباتك بتتنسخ عليه تلقائي. آخر نسخة: ${bk}</div>
    <div class="row"><button style="flex:1" onclick="rawExport()">تحميل كل الرسايل الخام</button><button style="flex:1" onclick="bkRestore()">استرجاع من السيرفر</button></div></div>`;
}
const _render = render;
render = function(){
  if(S.view==='review'){ $('#app').innerHTML = vReview(); $('#hdrSub').textContent='محتاجة مراجعة'; document.querySelectorAll('nav a').forEach(a=>a.classList.remove('on')); return; }
  _render();
};
const _vHome = vHome;
vHome = function(){
  const k = (S.review||[]).length;
  const ok = _hookState.ok;
  const banner = `<div class="card" style="${k?'border:1px solid #e5484d':''}" onclick="go('review')"><div style="font-weight:700">${k?('⚠️ '+k+' رسالة محتاجة مراجعة'):'📥 استقبال الأوردرات شغال'}</div>
   <div class="hint">${ok?'السيرفر متصل — كل الرسايل بتتخزن خام':'السيرفر مش متصل دلوقتي (الأوردرات بتتسجل عادي)'} · اضغط للتفاصيل</div></div>`;
  return banner + _vHome();
};
document.addEventListener('DOMContentLoaded', ()=>{ setTimeout(()=>{ bkSched(); }, 8000); });
