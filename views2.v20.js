/* GOZX accounts — post (Wassalha), settings, export, router */
'use strict';

/* ---------- Egypt Post / Wassalha ---------- */
const WA_KEYS = [
  ['tracking',['باركود','barcode','تتبع','tracking','رقم الشحنة','رقم الشحنه','شحنة','شحنه','كود']],
  ['phone',['موبايل','هاتف','تليفون','جوال','phone','mobile','رقم الهاتف','رقم الموبايل','رقم العميل']],
  ['name',['اسم','العميل','customer','name','المرسل اليه','المستلم']],
  ['gov',['محافظ','governorate','city','مدينة','مدينه']],
  ['address',['عنوان','address','الشارع']],
  ['amount',['المبلغ','cod','التحصيل','قيمة','قيمه','amount','اجمالي','إجمالي','مطلوب']],
  ['status',['حالة','حاله','status']]
];
function waMapHeader(row){
  const map = {};
  row.forEach((cell,idx)=>{
    const c = norm(String(cell||''));
    if(!c) return;
    for(const [key,words] of WA_KEYS){
      if(map[key]!=null) continue;
      if(words.some(w=>c.includes(norm(w)))){ map[key]=idx; break; }
    }
  });
  return map;
}
function waStatus(s){
  const t = norm(String(s||''));
  if(/مرتجع|رفض|return|refus/.test(t)) return 'مرتجع';
  if(/تسليم|تم التسليم|delivered/.test(t)) return 'تم التسليم';
  if(/توصيل|خارج|out for|شحن|transit|قيد/.test(t)) return 'اتشحن';
  if(/ملغي|cancel/.test(t)) return 'ملغي';
  return '';
}
function digits(s){ return String(s||'').replace(/\D/g,''); }

/* ---------- Wassalha (Egypt Post) packages sheet import ---------- */
const WA_KEYS2 = [
  ['tracking',['barecode','bare code','barcode','tracking','reference number','رقم الشحنة','رقم الشحنه','كود الشحنة','باركود','رقم التحويل']],
  ['phone',['رقم الهاتف','موبايل','هاتف','تليفون','جوال','phone','mobile','رقم الموبايل','رقم العميل']],
  ['name',['customer name','اسم العميل','أسم العميل','المستلم','المرسل اليه','name']],
  ['gov',['city','governorate','المدينة','مدينه','محافظ']],
  ['address',['address','العنوان','عنوان','الشارع']],
  ['amount',['cod value','cod','التحصيل','المبلغ','قيمة','قيمه','amount','اجمالي','إجمالي','مطلوب']],
  ['shipping',['shipping fees','shipping fee','الشحن','مصاريف الشحن']],
  ['status',['status name','status','حالة','حاله']]
];
const WA_GOV = {
  'CAIRO':'القاهرة','GIZA':'الجيزة','QALIUBIA':'القليوبية','QALYUBIA':'القليوبية','SHARKIA':'الشرقية',
  'DAKAHLIA':'الدقهلية','GHARBIA':'الغربية','MONOFIA':'المنوفية','BEHERA':'البحيرة','KFS':'كفر الشيخ',
  'DAMIETTA':'دمياط','PORTSAID':'بورسعيد','ISMAILIA':'الإسماعيلية','SUEZ':'السويس','NORTH SINAI':'شمال سيناء',
  'SOUTH SINAI':'جنوب سيناء','RED SEA':'البحر الأحمر','FAYOUM':'الفيوم','BENI SUEF':'بني سويف','MINIA':'المنيا',
  'ASSIUT':'أسيوط','ASYUT':'أسيوط','SOHAG':'سوهاج','QENA':'قنا','LUXOR':'الأقصر','ASWAN':'أسوان',
  'NEW VALLEY':'الوادي الجديد','MATROUH':'مطروح','ALEXANDRIA':'الإسكندرية','ALEX':'الإسكندرية'
};
function waMapHeader2(row){
  const map = {}, cells = row.map(c=>norm(String(c||'')).toLowerCase().replace(/\s+/g,''));
  // pass 1: exact header match
  for(const [key,words] of WA_KEYS2){
    for(const w of words){ const t = norm(w).toLowerCase().replace(/\s+/g,'');
      const i = cells.findIndex(c=>c===t);
      if(i>=0){ map[key]=i; break; }
    }
  }
  // pass 2: contains
  for(const [key,words] of WA_KEYS2){
    if(map[key]!=null) continue;
    for(const w of words){ const t = norm(w).toLowerCase().replace(/\s+/g,'');
      const i = cells.findIndex(c=>c && c.includes(t));
      if(i>=0){ map[key]=i; break; }
    }
  }
  return map;
}
function waStatus2(s){
  const t = norm(String(s||''));
  if(/مرتجع|رفض|return|refus/.test(t)) return 'مرتجع';
  if(/delivered|تسليم/.test(t)) return 'تم التسليم';
  if(/cancel|ملغي/.test(t)) return 'ملغي';
  if(/picked|out for|transit|شحن|توصيل|قيد/.test(t)) return 'اتشحن';
  if(/ready|picking|created|جديد/.test(t)) return 'مؤكد';
  return '';
}
function waRowsToOrders(rows){
  rows = (rows||[]).filter(r=>r && r.some(c=>String(c==null?'':c).trim()!==''));
  if(!rows.length) return {ok:false, msg:'مفيش صفوف'};
  let hi = 0, best = null;
  for(let i=0;i<Math.min(rows.length,15);i++){
    const m = waMapHeader2(rows[i]);
    if(m.phone!=null || m.tracking!=null){ hi=i; best=m; break; }
  }
  if(!best) return {ok:false, msg:'ماعرفتش ألاقي عمود الموبايل أو الباركود'};
  const map = best;
  const created = [], updated = [], skipped = [];
  for(let i=hi+1;i<rows.length;i++){
    const r = rows[i]||[];
    const g = k => map[k]!=null ? String(r[map[k]]==null?'':r[map[k]]).trim() : '';
    const phone = digits(g('phone')).replace(/^0020/,'').replace(/^20/,'0');
    const tracking = g('tracking');
    const name = g('name');
    if(!phone && !tracking){ continue; }
    if(phone && phone.length<10 && !tracking){ skipped.push(name||phone); continue; }
    const amount = n(g('amount'));
    const ship = n(g('shipping'));
    const stRaw = g('status');
    const st = waStatus2(stRaw);
    const cityRaw = g('gov').toUpperCase();
    let gov = WA_GOV[cityRaw] || '';
    if(!gov){ const c2 = Object.keys(WA_GOV).find(k=>cityRaw.includes(k)); if(c2) gov = WA_GOV[c2]; }
    if(!gov) gov = findGov(g('address')) || '';
    let o = null;
    if(phone) o = S.orders.find(x=>digits(x.phone).slice(-9)===phone.slice(-9));
    if(!o && tracking) o = S.orders.find(x=>String(x.tracking||'')===tracking);
    if(!o && name) o = S.orders.find(x=>norm(x.name)===norm(name) && !x.tracking);
    if(o){
      let ch = false;
      if(tracking && tracking!==o.tracking){ o.tracking = tracking; ch = true; }
      if(ship && n(o.shipping)!==ship){ o.shipping = ship; ch = true; }
      if(amount && n(o.price)!==amount){ o.price = amount; o.codMode = true; ch = true; }
      if(st && st!==o.status){ o.status = st; ch = true; }
      if(gov && !o.gov){ o.gov = gov; ch = true; }
      if(ch) updated.push(o.name||o.serial);
      continue;
    }
    S.orders.push({
      id: uid(), serial: nextSerial(), created: new Date().toISOString(),
      name: name || ('عميل ' + (phone||tracking)), phone, gov,
      address: g('address'), items: '', qty: 1,
      price: amount, deposit: 0, shipping: ship, extraKg: 0, area: '',
      status: st || 'مؤكد', notes: 'مستورد من شيت وصلها', photos: [],
      tracking, codMode: true
    });
    created.push(name||phone);
  }
  save();
  return {ok:true, created, updated, skipped, total: created.length+updated.length};
}
function waImportFile(inp){
  const f = inp.files && inp.files[0]; if(!f) return;
  const rd = new FileReader();
  rd.onload = e=>{
    try{
      if(typeof XLSX==='undefined') return toast('مكتبة الإكسل ماحمّلتش، جرّب تحدّث الصفحة');
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const sh = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sh, {header:1, raw:false, defval:''});
      const res = waRowsToOrders(rows);
      if(!res.ok) return toast(res.msg);
      S.waLast = res;
      render();
      toast('اتضاف '+res.created.length+' جديد واتحدّث '+res.updated.length);
    }catch(err){ toast('مقرتش الملف: '+err.message); }
  };
  rd.readAsArrayBuffer(f);
}
function waPasteImport(){
  const el = $('#waPaste'); if(!el) return;
  const txt = el.value.trim(); if(!txt) return toast('الصق الصفوف الأول');
  const rows = txt.split(/\n/).map(l=>l.split(/\t|,|;|\|/).map(x=>x.trim()));
  const res = waRowsToOrders(rows);
  if(!res.ok) return toast(res.msg);
  S.waLast = res; render();
  toast('اتضاف '+res.created.length+' جديد واتحدّث '+res.updated.length);
}
function waLastBox(){
  const r = S.waLast; if(!r) return '';
  return `<div class="card" style="border-color:var(--acc2)">
    <h3 style="color:var(--acc)">آخر استيراد</h3>
    <div class="grid g3">
      <div class="kpi"><div class="lbl">طلبات جديدة</div><div class="val ok-t">${r.created.length}</div></div>
      <div class="kpi"><div class="lbl">اتحدّثت</div><div class="val">${r.updated.length}</div></div>
      <div class="kpi"><div class="lbl">اتخطّت</div><div class="val">${r.skipped.length}</div></div>
    </div>
    ${r.created.length?`<div class="hint" style="margin-top:8px">جديد: ${r.created.map(esc).join(' · ')}</div>`:''}
  </div>`;
}


function vPost(){
  const r = S.recon;
  return `
  <div class="card">
    <h3>استيراد شيت وصلها (Packages)</h3>
    <div class="hint" style="margin-bottom:10px">
      نزّل <b>Packages (N).xlsx</b> من بوابة وصلها وارفعه هنا. النظام يعمل طلب لكل شحنة جديدة،
      ويحدّث كود الشيبمنت والتحصيل والحالة للطلبات اللي عندك.
    </div>
    <label class="imp" for="waFile">
      <b>اضغط لاختيار الملف من الموبايل</b>
      <div class="hint" style="margin-top:6px">xlsx / xls / csv</div>
    </label>
    <input type="file" id="waFile" accept=".xlsx,.xls,.csv" onchange="waImportFile(this)" style="display:none">
    <div class="sep"></div>
    <div class="hint">أو الصق الصفوف من الإكسل هنا:</div>
    <textarea id="waPaste" style="min-height:90px;margin-top:6px" placeholder="الاسم	الموبايل	المحافظة	المبلغ	الحالة"></textarea>
    <button class="btn-acc" style="width:100%;margin-top:8px" onclick="waPasteImport()">استورد الصفوف الملصوقة</button>
    <button class="btn-ghost" style="width:100%;margin-top:8px" onclick="waPasteParse()">طابق بس من غير ما تضيف</button>
  </div>
  ${waLastBox()}
  ${r?waResult(r):''}
  <div class="card">
    <h3>الملخص</h3>
    ${postSummary()}
  </div>`;
}

function postSummary(){
  const del = S.orders.filter(o=>o.status==='تم التسليم');
  const cash = del.reduce((a,o)=>a+(n(o.collected)||calc(o).due),0);
  const fees = del.length*n(S.settings.codFee);
  const ship = del.reduce((a,o)=>a+shipOf(o),0);
  return `
    <div class="grid g2">
      <div class="kpi"><div class="lbl">شحنات تم تسليمها</div><div class="val">${del.length}</div></div>
      <div class="kpi"><div class="lbl">إجمالي التحصيل</div><div class="val">${money(cash)} <small>ج</small></div></div>
      <div class="kpi"><div class="lbl">خصم البريد (${money(S.settings.codFee)} ج × ${del.length})</div><div class="val bad-t">${money(fees)} <small>ج</small></div></div>
      <div class="kpi"><div class="lbl">الصافي اللي المفروض يوصلك</div><div class="val ok-t">${money(cash-fees)} <small>ج</small></div></div>
    </div>
    <div class="hint" style="margin-top:8px">الشحن (${money(ship)} ج) بيتحسب لوحده ومش بيتخصم من التحصيل — زي ما قلت.</div>`;
}
function waLoad(inp){
  const f = inp.files && inp.files[0]; if(!f) return;
  const rd = new FileReader();
  rd.onload = e=>{
    try{
      if(typeof XLSX==='undefined') return toast('مكتبة الإكسل ماحمّلتش، استخدم اللصق');
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const sh = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sh, {header:1, raw:false, defval:''});
      waRows(rows);
    }catch(err){ toast('مقدرتش أقرأ الملف: '+err.message); }
  };
  rd.readAsArrayBuffer(f);
}
function waPasteParse(){
  const txt = $('#waPaste').value.trim();
  if(!txt) return toast('الصق الصفوف الأول');
  const rows = txt.split(/\n/).map(l=>l.split(/\t|,|;|\|/).map(x=>x.trim()));
  waRows(rows);
}
function waRows(rows){
  rows = rows.filter(r=>r && r.some(c=>String(c).trim()!==''));
  if(!rows.length) return toast('مفيش صفوف');
  let hi = 0;
  for(let i=0;i<Math.min(rows.length,12);i++){
    const m = waMapHeader(rows[i]);
    if(m.name!=null || m.phone!=null){ hi=i; break; }
  }
  const map = waMapHeader(rows[hi]);
  if(map.phone==null && map.name==null) return toast('ماعرفتش ألاقي أعمدة الاسم أو الموبايل');
  const items = [];
  for(let i=hi+1;i<rows.length;i++){
    const r = rows[i];
    const phone = map.phone!=null? digits(r[map.phone]) : '';
    const name = map.name!=null? String(r[map.name]||'').trim() : '';
    const amount = map.amount!=null? n(r[map.amount]) : 0;
    const st = map.status!=null? waStatus(r[map.status]) : '';
    const track = map.tracking!=null? String(r[map.tracking]||'').trim() : '';
    if(!phone && !name) continue;
    let match = null;
    if(phone){ match = S.orders.find(o=>digits(o.phone).slice(-9)===phone.slice(-9)); }
    if(!match && name){ match = S.orders.find(o=>norm(o.name)===norm(name)); }
    items.push({phone,name,amount,status:st,tracking:track,orderId:match?match.id:null,
      curStatus:match?match.status:''});
  }
  S.recon = {items, at:new Date().toISOString()};
  render();
  toast('اتطابق '+items.filter(x=>x.orderId).length+' من '+items.length);
}
function waResult(r){
  const matched = r.items.filter(x=>x.orderId);
  const changes = matched.filter(x=>x.status && x.status!==x.curStatus);
  return `
  <div class="card">
    <h3>نتيجة المطابقة</h3>
    <div class="grid g3">
      <div class="kpi"><div class="lbl">صفوف في الشيت</div><div class="val">${r.items.length}</div></div>
      <div class="kpi"><div class="lbl">اتطابقت مع طلبات</div><div class="val ok-t">${matched.length}</div></div>
      <div class="kpi"><div class="lbl">حالات هتتغير</div><div class="val">${changes.length}</div></div>
    </div>
    <div class="sep"></div>
    <div style="max-height:340px;overflow:auto">
      ${r.items.map(x=>{
        const o = S.orders.find(o=>o.id===x.orderId);
        return `<div class="row" style="justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line);gap:8px">
          <div style="min-width:0;flex:1">
            <div style="font-weight:600;font-size:13.5px">${esc(x.name||'—')}</div>
            <div class="hint mono" style="font-size:11.5px">${esc(x.phone||'')}</div>
            <div class="hint" style="font-size:11.5px">${o?('طلب #'+esc(o.serial)+' · '+esc(o.status)):'<span class="bad-t">مش متطابق</span>'}</div>
          </div>
          <div style="text-align:left">
            <div class="mono" style="font-weight:700">${x.amount?money(x.amount):'—'}</div>
            ${x.status?`<span class="chip ${ST_CLASS[x.status]||''}" style="margin-top:4px">${x.status}</span>`:''}
          </div>
        </div>`}).join('')}
    </div>
    <div class="row" style="margin-top:12px">
      <button class="btn-acc" style="flex:1" onclick="waApply()">طبّق التحديثات</button>
      <button onclick="S.recon=null;render()">إلغاء</button>
    </div>
  </div>`;
}
function waApply(){
  const r = S.recon; if(!r) return;
  let upd=0;
  for(const x of r.items){
    const o = S.orders.find(o=>o.id===x.orderId); if(!o) continue;
    let ch=false;
    if(x.status && x.status!==o.status){ o.status = x.status; ch=true; }
    if(x.tracking && x.tracking!==o.tracking){ o.tracking = x.tracking; ch=true; }
    if(x.status==='تم التسليم' && x.amount){ o.collected = x.amount; ch=true; }
    if(ch) upd++;
  }
  save(); S.recon=null; render();
  toast('اتحدث '+upd+' طلب من شيت البريد');
}

/* ---------- export / backup ---------- */
function exportExcel(){
  const rows = [['#','التاريخ','الاسم','الموبايل','المحافظة','العنوان','القطع','العدد','السعر','العربون','الشحن','المتبقي','الحالة','كود الشيبمنت','المحصل','ملاحظات']];
  for(const o of [...S.orders].sort((a,b)=>n(a.serial)-n(b.serial))){
    const c = calc(o);
    rows.push([o.serial, (o.created||'').slice(0,10), o.name, o.phone, o.gov, o.address, o.items, o.qty,
      n(o.price), n(o.deposit), n(o.shipping), c.due, o.status, o.tracking||'', n(o.collected)||'', o.notes||'']);
  }
  rows.push([]);
  const t = totals(S.orders);
  rows.push(['الإجمالي','','','','','','','',t.sales,t.deposits,'',t.due,'','','','']);
  rows.push(['الصافي بعد خصم البريد','','','','','','','','','','','','','','',t.netCash]);
  rows.push(['الربح التقديري','','','','','','','','','','','','','','',t.profit]);
  try{
    if(typeof XLSX==='undefined') throw new Error('no xlsx');
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{wch:6},{wch:11},{wch:18},{wch:13},{wch:12},{wch:26},{wch:18},{wch:6},{wch:8},{wch:8},{wch:8},{wch:9},{wch:11},{wch:16},{wch:9},{wch:18}];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'الطلبات');
    XLSX.writeFile(wb, 'Gozx_orders_'+new Date().toISOString().slice(0,10)+'.xlsx');
    toast('اتنزل ملف الإكسل');
  }catch(e){
    const csv = rows.map(r=>r.map(c=>'"'+String(c==null?'':c).replace(/"/g,'""')+'"').join(',')).join('\n');
    const blob = new Blob(['\ufeff'+csv], {type:'text/csv;charset=utf-8'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'Gozx_orders.csv'; a.click();
    toast('اتنزل CSV (يفتح في إكسل)');
  }
}
function backup(){
  const blob = new Blob([JSON.stringify({orders:S.orders, settings:S.settings, pending:S.pending}, null, 1)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'gozx-backup-'+new Date().toISOString().slice(0,10)+'.json'; a.click();
}
function restore(inp){
  const f = inp.files && inp.files[0]; if(!f) return;
  const rd = new FileReader();
  rd.onload = e=>{
    try{
      const d = JSON.parse(e.target.result);
      if(Array.isArray(d.orders)) S.orders = d.orders;
      if(d.settings) S.settings = Object.assign(S.settings, d.settings);
      if(Array.isArray(d.pending)) S.pending = d.pending;
      save(); render(); toast('اتسترجع النسخة');
    }catch(err){ toast('ملف غلط'); }
  };
  rd.readAsText(f);
}

/* ---------- settings ---------- */
function vSet(){
  return `
  <div class="card">
    <h3>بوت تيليجرام</h3>
    <div class="hint" style="margin-bottom:10px">
      ١. افتح تيليجرام وكلّم <b>@BotFather</b> وابعت <span class="mono">/newbot</span><br>
      ٢. اختار اسم، وهيديك توكن شكله <span class="mono">123456:AA...</span><br>
      ٣. الصق التوكن هنا واحفظ، وبعدين دوس «زامن دلوقتي».
    </div>
    <div class="field"><label>توكن البوت</label>
      <input id="s_tok" value="${esc(S.settings.botToken)}" placeholder="123456:AAH..." dir="ltr"></div>
    ${S.settings.botUsername?`<div class="hint" style="margin-bottom:8px">البوت المتصل: <b dir="ltr">@${esc(S.settings.botUsername)}</b></div>`:''}
    <div class="row">
      <button class="btn-acc" style="flex:1" onclick="saveTok()">حفظ التوكن</button>
      <button onclick="syncNow()">زامن دلوقتي</button>
    </div>
    <div class="hint" style="margin-top:8px">آخر مزامنة: ${S.settings.lastSync?esc(S.settings.lastSync.slice(0,16).replace('T',' ')):'—'}</div>
  </div>
  <div class="card">
    <h3>الشحن لكل محافظة (قبل الضريبة)</h3>
    <div class="hint" style="margin-bottom:8px">الضريبة ${n(S.settings.vat)}% بتتضاف لوحدها. غيّر أي رقم وانزل تحت واضغط حفظ.</div>
    <div class="grid g2">
      ${GOVS.map(g=>`<div class="field" style="margin:0"><label>${g}</label>
        <input data-gov="${g}" value="${n(S.settings.shippingByGov[g]||70)}" inputmode="numeric" class="govIn"></div>`).join('')}
    </div>
    <button style="width:100%;margin-top:10px" onclick="saveGovs()">حفظ أسعار الشحن</button>
  </div>
  <div class="card">
    <h3>حسابات</h3>
    <div class="grid g2">
      <div class="field"><label>ضريبة الشحن %</label><input id="s_vat" value="${n(S.settings.vat)}" inputmode="numeric"></div>
      <div class="field"><label>خصم البريد لكل تحصيل (ج)</label><input id="s_fee" value="${n(S.settings.codFee)}" inputmode="numeric"></div>
      <div class="field"><label>تكلفة القطعة (ج)</label><input id="s_cost" value="${n(S.settings.costPerPiece)}" inputmode="numeric"></div>
      <div class="field"><label>سعر الطقم الافتراضي (ج)</label><input id="s_price" value="${n(S.settings.defaultPrice)}" inputmode="numeric"></div>
    </div>
    <button class="btn-acc" style="width:100%" onclick="saveCalc()">حفظ</button>
  </div>
  <div class="card">
    <h3>مزامنة سحابية (اختياري)</h3>
    <div class="hint" style="margin-bottom:8px">لو عندك سيرفر البوت شغّال (Worker)، حط اللينك والمفتاح هنا وهتتزامن الطلبات بين الموبايل والكمبيوتر ومع البوت.</div>
    <div class="field"><label>لينك السيرفر</label><input id="s_api" dir="ltr" placeholder="https://xxxx.workers.dev" value="${esc(S.settings.apiUrl||'')}"></div>
    <div class="field"><label>مفتاح التطبيق</label><input id="s_apikey" dir="ltr" value="${esc(S.settings.apiKey||'')}"></div>
    <div class="row">
      <button class="btn-acc" style="flex:1" onclick="saveApi()">حفظ ومزامنة</button>
      <button onclick="testApi()">اختبار</button>
    </div>
  </div>
  <div class="card">
    <h3>النسخ الاحتياطي</h3>
    <div class="hint" style="margin-bottom:8px">البيانات محفوظة على الجهاز ده. اعمل نسخة كل فترة، أو استرجعها على موبايل تاني.</div>
    <div class="row">
      <button style="flex:1" onclick="exportExcel()">تصدير Excel</button>
      <button style="flex:1" onclick="backup()">نسخة JSON</button>
    </div>
    <div style="margin-top:8px"><input type="file" accept=".json" onchange="restore(this)"></div>
  </div>
  <div class="card">
    <h3>معلومات</h3>
    <div class="hint">GOZX Accounts · نسخة 1.0 · البيانات على جهازك مش على سيرفر.</div>
  </div>`;
}
async function saveTok(){
  S.settings.botToken = $('#s_tok').value.trim();
  save();
  try{
    const me = await tg('getMe', {});
    S.settings.botUsername = me.username||me.first_name||'';
    save();
    toast('البوت شغال: @'+(me.username||me.first_name));
    syncNow();
  }catch(e){ toast('اتحفظ، بس التوكن مش مظبوط: '+e.message); }
}
async function syncNow(){
  try{
    const r = await tgSync();
    S.settings.lastSync = new Date().toISOString(); save(); render();
    toast(r.skipped? 'حط التوكن الأول' : (r.added? 'وصل '+r.added+' رسالة جديدة':'مفيش جديد'));
  }catch(e){ toast('مشكلة: '+e.message); }
}
function saveApi(){
  S.settings.apiUrl = $('#s_api').value.trim();
  S.settings.apiKey = $('#s_apikey').value.trim();
  save();
  if(apiOn()){ apiPull().then(r=>{ render(); toast('اتزامن '+r.count+' طلب'); }).catch(e=>toast('مشكلة: '+e.message)); }
  else toast('اتحفظ (المزامنة مقفولة)');
}
async function testApi(){
  S.settings.apiUrl = $('#s_api').value.trim();
  S.settings.apiKey = $('#s_apikey').value.trim();
  try{ const d = await apiCall('GET'); toast('شغال ✅ ('+(d.orders||[]).length+' طلب على السيرفر)'); }
  catch(e){ toast('مش راضي يتصل: '+e.message); }
}
function saveGovs(){
  document.querySelectorAll('.govIn').forEach(i=>{ S.settings.shippingByGov[i.dataset.gov] = n(i.value); });
  save(); toast('اتحفظت أسعار الشحن'); render();
}
function saveCalc(){
  S.settings.vat = n($('#s_vat').value);
  S.settings.codFee = n($('#s_fee').value);
  S.settings.costPerPiece = n($('#s_cost').value);
  S.settings.defaultPrice = n($('#s_price').value);
  save(); toast('اتحفظ'); render();
}

/* ---------- router ---------- */
function go(v){ S.view = v; location.hash = v; render(); window.scrollTo(0,0); }
function render(){
  const map = {home:vHome, new:vNew, orders:vOrders, acc:vAccounts, post:vPost, set:vSet};
  const html = (map[S.view]||vHome)();
  $('#app').innerHTML = html;
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on', a.dataset.v===S.view));
  $('#hdrSub').textContent = S.view==='home'?'حسابات الطلبات':S.view==='new'?'طلب جديد':S.view==='orders'?'الطلبات':S.view==='acc'?'الحسابات':S.view==='post'?'البريد المصري':'الإعدادات';
  if(S.view==='new'){ const g=$('#f_gov'); if(g) g.dataset.x=1; updShip(); }
}
window.addEventListener('hashchange', ()=>{ const v=location.hash.replace('#',''); if(v && v!==S.view){ S.view=v; render(); }});
document.addEventListener('DOMContentLoaded', ()=>{
  load();
  const v = location.hash.replace('#','');
  if(['home','new','orders','acc','post','set'].includes(v)) S.view=v;
  loadEG().then(()=>{ if(S.view==='new') render(); });
  render();
  if(apiOn()){ apiPull().then(()=>render()).catch(()=>{}); }
  if(S.settings.botToken){ tgSync().then(r=>{ if(r.added) render(); }).catch(()=>{}); }
  setInterval(()=>{ if(S.settings.botToken) tgSync().then(r=>{ if(r.added) render(); }).catch(()=>{}); }, 45000);
});


/* ---------- accounts + WhatsApp click-to-send ---------- */
function intlPhone(p){
  let d = String(p||'').replace(/\D/g,'');
  if(d.startsWith('0020')) d = d.slice(4);
  else if(d.startsWith('20')) d = d.slice(2);
  else if(d.startsWith('0')) d = d.slice(1);
  return d.length>=9 ? '20'+d : '';
}
function waMsg(o){
  const c = calc(o);
  const lines = [];
  lines.push('أهلاً ' + (o.name||'') + ' 👋');
  lines.push('معاك Gozx (هوديز الأزواج).');
  lines.push('طلبك #' + (o.serial||'') + (o.tracking ? ' — كود الشحنة ' + o.tracking : ''));
  if(o.items) lines.push('الطلب: ' + o.items);
  if(n(c.due)) lines.push('المطلوب عند الاستلام: ' + money(c.due) + ' ج');
  if(o.address) lines.push('العنوان المسجل: ' + o.address + (o.gov? ' - ' + o.gov : ''));
  lines.push('لو محتاج تعديل في المقاس أو العنوان قولّي قبل ما الشحنة تتحرك 🙏');
  return lines.join('\n');
}
function waHref(o){
  const p = intlPhone(o.phone);
  if(!p) return '';
  return 'https://wa.me/' + p + '?text=' + encodeURIComponent(waMsg(o));
}
function waBtn(o, label){
  const href = waHref(o);
  if(!href) return '';
  return `<a class="btn-sm" href="${href}" target="_blank" rel="noopener"
    style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;background:#25d366;color:#062b16;border:1px solid #25d366;font-weight:800;padding:8px 12px;border-radius:11px;font-size:13px">واتساب ${label||''}</a>`;
}
function codOf(o){ return o.codMode ? n(o.price) : Math.max(0, n(o.price) - n(o.deposit)); }
function feeOf(o){ return codOf(o) > 0 ? n(S.settings.codFee) : 0; }
function netOf(o){ return codOf(o) - feeOf(o); }
function shipOf(o){ return Math.round(n(o.shipping)); }
function shipSub(o){ const r=n(o.shipping); return r!==Math.round(r) ? ` <small style="opacity:.6;font-size:10px">(واصلها ${r})</small>` : ''; }
function moneyLine(o){
  return `<div class="mline">التحصيل ${money(codOf(o))} ج · <span class="f">خصم البريد ${money(feeOf(o))} ج</span> · شحن ${money(shipOf(o))} ج${shipSub(o)} · <b>يصلك ${money(netOf(o))} ج</b></div>`;
}
function moneyGrid(o){
  return `<div class="mrow">
    <div><span class="ml">التحصيل من العميل</span><b>${money(codOf(o))} ج</b></div>
    <div><span class="ml">خصم البريد (${money(S.settings.codFee)} ج)</span><b class="bad-t">${money(feeOf(o))} ج</b></div>
    <div><span class="ml">الشحن (عليك، مش متخصوم)</span><b>${money(shipOf(o))} ج</b>${shipSub(o)}</div>
    <div><span class="ml">الصافي اللي يوصلك</span><b class="ok-t">${money(netOf(o))} ج</b></div>
  </div>`;
}
function accTotals(){
  let cod=0, fee=0, ship=0, n2=0;
  for(const o of S.orders){
    const c = codOf(o); if(c<=0 && !n(o.shipping)) continue;
    cod += c; fee += feeOf(o); ship += shipOf(o); if(c>0) n2++;
  }
  return {cod, fee, ship, net: cod-fee, n: n2};
}
function vAccounts(){
  const f = S.accFilter || 'الكل';
  let list = [...S.orders].sort((a,b)=>n(a.serial)-n(b.serial));
  if(f!=='الكل') list = list.filter(o=>o.status===f);
  let cod=0, fees=0, ship=0, delivered=0, rows=[];
  for(const o of list){
    const c = codOf(o); if(c<=0 && !n(o.shipping)) continue;
    const done = o.status==='تم التسليم' || !!o.collected;
    const fee = feeOf(o);
    cod += c; fees += fee; ship += shipOf(o); if(done) delivered++;
    rows.push({o, c, fee, done});
  }
  const net = cod - fees;
  return `
  <div class="tabs" style="margin-bottom:10px">
    ${['الكل','تم التسليم','اتشحن','مؤكد'].map(s=>`<button class="${f===s?'on':''}" onclick="S.accFilter='${s}';render()">${s}</button>`).join('')}
  </div>
  <div class="grid g2">
    <div class="kpi"><div class="mbig"><span class="ml">التحصيل من العملاء</span><span class="mv">${money(cod)} ج</span></div></div>
    <div class="kpi"><div class="mbig"><span class="ml">خصم البريد (${money(S.settings.codFee)} ج × ${rows.filter(r=>r.c>0).length})</span><span class="mv bad-t">${money(fees)} ج</span></div></div>
    <div class="kpi"><div class="mbig"><span class="ml">الشحن (عليك، مش متخصوم)</span><span class="mv">${money(ship)} ج</span></div></div>
    <div class="kpi"><div class="mbig"><span class="ml">الصافي اللي يوصلك</span><span class="mv ok-t">${money(net)} ج</span></div></div>
  </div>
  <div class="card" style="margin-top:10px;padding:12px 14px">
    <div class="row" style="justify-content:space-between">
      <span class="hint">بعد ما تشيل الشحن كمان</span>
      <b class="${net-ship>=0?'ok-t':'bad-t'}" style="font-size:16px">${money(net-ship)} ج</b>
    </div>
  </div>
  ${dupBox()}
  <div class="card" style="padding:12px">
    <h3>كل طلب على حدة</h3>
    ${rows.length? rows.map(r=>`
      <div style="padding:11px 0;border-bottom:1px solid var(--line)">
        <div class="row" style="justify-content:space-between;gap:8px">
          <div style="min-width:0;flex:1">
            <div style="font-weight:800;font-size:15px">${esc(r.o.name||'—')} <span class="hint">#${esc(r.o.serial)}</span></div>
            <div class="hint mono" dir="ltr" style="font-size:11.5px">${esc(r.o.tracking||'—')}</div>
          </div>
          <span class="chip ${ST_CLASS[r.o.status]||''}">${esc(r.o.status)}</span>
        </div>
        ${moneyGrid(r.o)}
        <div class="row" style="margin-top:8px;gap:6px">${waBtn(r.o)}</div>
      </div>`).join('') : `<div class="empty">مفيش بيانات في الفلتر ده</div>`}
  </div>`;
}
function dupGroups(){
  const g = {};
  for(const o of S.orders){
    const k = String(o.phone||'').replace(/\D/g,'').slice(-9);
    if(k.length<9) continue;
    (g[k] = g[k] || []).push(o);
  }
  return Object.entries(g).filter(([k,v])=>v.length>1).map(([k,v])=>({key:k, orders:v}));
}
function dupBox(){
  const dups = dupGroups();
  if(!dups.length) return '';
  return `<div class="card" style="border-color:var(--warn)">
    <h3 class="warn-t">نفس الرقم على أكتر من طلب (${dups.length})</h3>
    ${dups.map(d=>`
      <div style="padding:9px 0;border-bottom:1px solid var(--line)">
        <div class="mono" style="font-weight:700;font-size:13.5px" dir="ltr">${esc(d.orders[0].phone)}</div>
        <div class="hint" style="margin:3px 0 7px">${d.orders.map(o=>'#'+esc(o.serial)+' '+esc(o.name||'')).join(' · ')}</div>
        <div class="row" style="gap:6px">${d.orders.map(o=>waBtn(o,'#'+esc(o.serial))).join('')}</div>
      </div>`).join('')}
  </div>`;
}

window.APPV="19";
