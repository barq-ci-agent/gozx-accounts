/* GOZX accounts — views */
'use strict';

const $ = s=>document.querySelector(s);
const esc = s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let toastT;
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show');
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'),2600); }
function closeSheet(){ $('#sheet').classList.remove('open'); }
function openSheet(html){ $('#sheetBody').innerHTML=html; $('#sheet').classList.add('open'); }

/* ---------- totals ---------- */
function totals(list){
  const t={count:list.length, sales:0, deposits:0, due:0, delivered:0, deliveredCash:0, fees:0, profit:0, returned:0, shipped:0, newCount:0};
  for(const o of list){
    const c = calc(o);
    t.sales += n(o.price);
    t.deposits += n(o.deposit);
    t.profit += c.profit;
    if(o.status==='تم التسليم'){ t.delivered++; t.deliveredCash += n(o.collected)||c.due; t.fees += n(S.settings.codFee); }
    if(o.status==='اتشحن'){ t.shipped++; t.due += c.due; }
    if(o.status==='مرتجع') t.returned++;
    if(o.status==='جديد'||o.status==='مؤكد'){ t.newCount++; t.due += c.due; }
  }
  t.netCash = t.deliveredCash - t.fees;
  return t;
}

/* ---------- home ---------- */
function vHome(){
  const t = totals(S.orders);
  const recent = [...S.orders].sort((a,b)=>(b.created||'').localeCompare(a.created||'')).slice(0,6);
  const pend = S.pending.length;
  return `
  ${pend?`<div class="card" style="border-color:var(--acc2)">
    <div class="row" style="justify-content:space-between">
      <div><b>${pend}</b> رسالة جديدة من البوت محتاجة مراجعة</div>
      <button class="btn-sm btn-acc" onclick="go('orders')">راجعها</button>
    </div></div>`:''}
  <div class="grid g2">
    <div class="kpi"><div class="mbig"><span class="ml">الصافي اللي يوصلك</span><span class="mv ok-t">${money(accTotals().net)} ج</span></div></div>
    <div class="kpi"><div class="mbig"><span class="ml">التحصيل من العملاء</span><span class="mv">${money(accTotals().cod)} ج</span></div></div>
    <div class="kpi"><div class="mbig"><span class="ml">خصم البريد (${money(S.settings.codFee)} ج × ${accTotals().n})</span><span class="mv bad-t">${money(accTotals().fee)} ج</span></div></div>
    <div class="kpi"><div class="mbig"><span class="ml">الشحن (عليك)</span><span class="mv">${money(accTotals().ship)} ج</span></div></div>
  </div>
  <div class="grid g3" style="margin-top:10px">
    <div class="kpi"><div class="lbl">طلبات جديدة</div><div class="val">${t.newCount}</div></div>
    <div class="kpi"><div class="lbl">اتشحنت</div><div class="val">${t.shipped}</div></div>
    <div class="kpi"><div class="lbl">تم التسليم</div><div class="val">${t.delivered}</div></div>
  </div>
  <div class="card" style="margin-top:12px">
    <div class="row" style="justify-content:space-between">
      <h3 style="margin:0">آخر الطلبات</h3>
      <button class="btn-sm btn-ghost" onclick="go('orders')">كل الطلبات</button>
    </div>
    <div class="sep"></div>
    ${recent.length? recent.map(o=>`
      <div class="row" style="justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)"
           onclick="openOrder('${o.id}')">
        <div>
          <div style="font-weight:600">#${esc(o.serial)} ${esc(o.name||'بدون اسم')}</div>
          <div class="hint">${esc(o.gov||'')}</div>
          ${moneyLine(o)}
        </div>
        <span class="chip ${ST_CLASS[o.status]||''}">${esc(o.status)}</span>
      </div>`).join('') : `<div class="empty">لسه مفيش طلبات.<br>ابدأ من «طلب جديد» أو من البوت على تيليجرام.</div>`}
  </div>
  <div class="card">
    <h3>الربح التقديري</h3>
    <div class="row" style="justify-content:space-between">
      <span class="hint">على كل الطلبات (بعد تكلفة القطعة ${money(S.settings.costPerPiece)} ج وخصم البريد)</span>
      <b class="ok-t">${money(t.profit)} ج</b>
    </div>
  </div>`;
}

/* ---------- new order ---------- */
function vNew(){
  return `
  <div class="card">
    <h3>طلب جديد</h3>
    <div class="field"><label>اسم العميل</label><input id="f_name" autocomplete="off"></div>
    <div class="grid g2">
      <div class="field"><label>الموبايل</label><input id="f_phone" inputmode="tel" autocomplete="off" placeholder="01xxxxxxxxx"></div>
      <div class="field"><label>المحافظة</label>
        <select id="f_gov" onchange="updShip()">
          <option value="">— اختار —</option>
          ${GOVS.map(g=>`<option value="${g}">${g}</option>`).join('')}
        </select></div>
    </div>
    <div class="field"><label>المركز / القرية</label>
      <input id="f_area" list="areaList" oninput="areaChanged()" placeholder="اكتب اسم المركز أو القرية">
      <datalist id="areaList"></datalist></div>
    <div class="field"><label>العنوان بالتفصيل</label><textarea id="f_addr" placeholder="شارع / علامة مميزة"></textarea></div>
    <div class="grid g2">
      <div class="field"><label>القطع (مقاسات/حروف)</label><input id="f_items" placeholder="L / XL — حروف: ..."></div>
      <div class="field"><label>العدد</label><input id="f_qty" inputmode="numeric" value="1"></div>
    </div>
    <div class="grid g3">
      <div class="field"><label>السعر</label><input id="f_price" inputmode="numeric" value="${S.settings.defaultPrice}" oninput="updShip()"></div>
      <div class="field"><label>العربون</label><input id="f_dep" inputmode="numeric" value="0" oninput="updShip()"></div>
      <div class="field"><label>الشحن</label><input id="f_ship" inputmode="numeric" value="${shippingFor('')}" oninput="updShip()"></div>
    </div>
    <div class="grid g2">
      <div class="field"><label>وزن إضافي فوق 2 كجم</label><input id="f_extra" inputmode="numeric" value="0" oninput="updShip(true)"></div>
      <div></div>
    </div>
    <div class="field"><label>الحالة</label>
      <select id="f_status">${STATUSES.map(s=>`<option>${s}</option>`).join('')}</select></div>
    <div class="field"><label>ملاحظات</label><input id="f_notes"></div>
    <div class="card" style="background:#101012;margin:0 0 12px">
      <div class="row" style="justify-content:space-between"><span class="hint">المتبقي عند البريد</span><b id="f_due">0 ج</b></div>
    </div>
    <button class="btn-acc" style="width:100%" onclick="addOrder()">حفظ الطلب</button>
  </div>
  <div class="card">
    <h3>لصق رسالة طلب</h3>
    <div class="hint" style="margin-bottom:8px">الصق رسالة العميل (واتساب/تيليجرام) وهيسحب الاسم والموبايل والعنوان لوحده.</div>
    <textarea id="pasteBox" placeholder="الاسم: ...&#10;العنوان: ...&#10;01xxxxxxxxx"></textarea>
    <button style="width:100%;margin-top:8px" onclick="parsePaste()">افهم الرسالة واملأ الفورم</button>
  </div>`;
}
function fillArea(gov){
  const dl = document.getElementById('areaList'); if(!dl) return;
  const centers = egForGov(gov);
  const opts = [];
  for(const c of centers){ opts.push(c[0]); for(const v of c[1]) opts.push(v); }
  dl.innerHTML = opts.slice(0,1500).map(o=>'<option value="'+esc(o)+'"></option>').join('');
}
function areaChanged(){
  const el = document.getElementById('f_area'); if(!el) return;
  const m = egLookup(el.value);
  if(m && m.gov){ const g = document.getElementById('f_gov'); if(g && g.value !== m.gov){ g.value = m.gov; updShip(); } }
}
function updShip(){
  const gov = $('#f_gov') ? $('#f_gov').value : '';
  fillArea(gov);
  const shipEl = $('#f_ship'); if(!shipEl) return;
  if(gov && !shipEl.dataset.manual) shipEl.value = shippingFor(gov, $('#f_extra') ? $('#f_extra').value : 0);
  const price=n($('#f_price')?.value), dep=n($('#f_dep')?.value), ship=n(shipEl.value);
  const dueEl=$('#f_due'); if(dueEl) dueEl.textContent = money(price+ship-dep)+' ج';
}
function parsePaste(){
  const txt = $('#pasteBox').value;
  if(!txt.trim()) return toast('الصق الرسالة الأول');
  const p = parseOrder(txt);
  if($('#f_name')) $('#f_name').value = p.name||'';
  if($('#f_phone')) $('#f_phone').value = p.phone||'';
  if($('#f_gov') && p.gov) $('#f_gov').value = p.gov;
  if($('#f_addr')) $('#f_addr').value = p.address||'';
  if($('#f_items')) $('#f_items').value = p.items||'';
  if($('#f_qty') && p.qty) $('#f_qty').value = p.qty;
  if($('#f_price') && p.price) $('#f_price').value = p.price;
  if($('#f_dep') && p.deposit) $('#f_dep').value = p.deposit;
  $('#f_ship').dataset.manual='';
  updShip();
  toast('اتقرأت — راجع البيانات واحفظ');
}
function addOrder(obj){
  const o = Object.assign({
    id:uid(), serial:nextSerial(), created:new Date().toISOString(),
    name:$('#f_name')?.value.trim()||'', phone:$('#f_phone')?.value.trim()||'',
    gov:$('#f_gov')?.value||'', address:$('#f_addr')?.value.trim()||'',
    items:$('#f_items')?.value.trim()||'', qty:n($('#f_qty')?.value)||1,
    price:n($('#f_price')?.value), deposit:n($('#f_dep')?.value),
    shipping:n($('#f_ship')?.value), extraKg:n($('#f_extra')?.value), area:$('#f_area')?.value.trim()||'', status:$('#f_status')?.value||'جديد',
    notes:$('#f_notes')?.value.trim()||'', photos:[], tracking:''
  }, obj||{});
  S.orders.push(o); save();
  toast('اتحفظ طلب #'+o.serial);
  go('orders');
}

/* ---------- orders list ---------- */
function vOrders(){
  const q = S.search.trim().toLowerCase();
  let list = [...S.orders].sort((a,b)=>(b.created||'').localeCompare(a.created||''));
  if(S.filter!=='الكل') list = list.filter(o=>o.status===S.filter);
  if(q) list = list.filter(o=>(o.name+' '+o.phone+' '+o.gov+' '+o.address+' '+(o.tracking||'')).toLowerCase().includes(q));
  const t = totals(list);
  return `
  <div class="stickybar">
    <input id="searchBox" placeholder="ابحث بالاسم أو الموبايل أو كود الشحنة" value="${esc(S.search)}"
      oninput="S.search=this.value;render()" inputmode="search" style="margin-bottom:8px">
    <div class="tabs">
      ${['الكل',...STATUSES].map(s=>`<button class="${S.filter===s?'on':''}" onclick="S.filter='${s}';render()">${s} ${s==='الكل'?'('+S.orders.length+')':'('+S.orders.filter(o=>o.status===s).length+')'}</button>`).join('')}
    </div>
  </div>
  <div class="row" style="justify-content:space-between;padding:0 2px 8px">
    <span class="hint">${list.length} طلب · مبيعات ${money(t.sales)} ج · متبقي ${money(t.due)} ج</span>
    <button class="btn-sm" onclick="exportExcel()">تصدير Excel</button>
  </div>
  ${S.pending.length?`
  <div class="card" style="border-color:var(--acc2)">
    <h3 style="color:var(--acc)">من البوت (${S.pending.length})</h3>
    ${S.pending.map((p,i)=>`
      <div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)">
        <div style="min-width:0">
          <div style="font-weight:700">${esc(p.name||'بدون اسم')} ${p.phone?'· '+esc(p.phone):''}</div>
          <div class="hint">${esc(p.gov||'')} ${p.price?'· '+money(p.price)+' ج':''}</div>
        </div>
        <div class="row" style="gap:6px">
          <button class="btn-sm btn-acc" onclick="reviewPending(${i})">مراجعة</button>
          <button class="btn-sm" onclick="dropPending(${i})">حذف</button>
        </div>
      </div>`).join('')}
  </div>`:''}
  ${list.length? list.map(o=>{const c=calc(o);return `
    <div class="ord" onclick="openOrder('${o.id}')">
      <div class="who">
        <div class="nm">${esc(o.name||'بدون اسم')}</div>
        <div class="meta">
          <span class="mono">${esc(o.phone||'')}${o.phone2?' · '+esc(o.phone2):''}</span>
          ${o.gov?`<span>· ${esc(o.gov)}</span>`:''}
          ${o.tracking?`<span class="badge mono" dir="ltr">${esc(o.tracking)}</span>`:''}
        </div>
        ${moneyLine(o)}
      </div>
      <div class="right">
        <span class="chip ${ST_CLASS[o.status]||''}">${esc(o.status)}</span>
        <span class="chev">›</span>
      </div>
    </div>`}).join('') : `<div class="empty">مفيش طلبات في الفلتر ده</div>`}`;
}
function dropPending(i){ S.pending.splice(i,1); save(); render(); }
function reviewPending(i){
  const p = S.pending[i];
  S.review = {i, data:p};
  openSheet(`
    <h3>مراجعة طلب من البوت</h3>
    <div class="field"><label>الاسم</label><input id="r_name" value="${esc(p.name)}"></div>
    <div class="grid g2">
      <div class="field"><label>الموبايل</label><input id="r_phone" value="${esc(p.phone)}"></div>
      <div class="field"><label>المحافظة</label><select id="r_gov">${['',...GOVS].map(g=>`<option ${g===p.gov?'selected':''}>${g}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>العنوان</label><textarea id="r_addr">${esc(p.address)}</textarea></div>
    <div class="grid g3">
      <div class="field"><label>السعر</label><input id="r_price" value="${esc(p.price)}"></div>
      <div class="field"><label>العربون</label><input id="r_dep" value="${esc(p.deposit||0)}"></div>
      <div class="field"><label>الشحن</label><input id="r_ship" value="${p.gov?shippingFor(p.gov):shippingFor('')}"></div>
    </div>
    <div class="field"><label>القطع</label><input id="r_items" value="${esc(p.items||'')}"></div>
    <div class="field"><label>الرسالة الأصلية</label><div class="hint" style="background:#101012;padding:10px;border-radius:10px;white-space:pre-wrap;max-height:140px;overflow:auto">${esc(p.raw||'')}</div></div>
    <div class="row">
      <button class="btn-acc" style="flex:1" onclick="acceptPending()">أضف للنظام</button>
      <button onclick="closeSheet()">إلغاء</button>
    </div>
  `);
}
function acceptPending(){
  const i = S.review.i; const p = S.pending[i];
  addOrder({name:$('#r_name').value, phone:$('#r_phone').value, gov:$('#r_gov').value,
    address:$('#r_addr').value, price:n($('#r_price').value), deposit:n($('#r_dep').value),
    shipping:n($('#r_ship').value), items:$('#r_items').value, photos:p.photos||[]});
  S.pending.splice(i,1); save(); closeSheet();
}

/* ---------- order detail ---------- */
async function openOrder(id){
  const o = S.orders.find(x=>x.id===id); if(!o) return;
  const c = calc(o);
  openSheet(`
    <div class="row" style="justify-content:space-between;margin-bottom:6px">
      <h3 style="margin:0">طلب #${esc(o.serial)}</h3>
      <span class="chip ${ST_CLASS[o.status]||''}">${esc(o.status)}</span>
    </div>
    <div class="grid g2">
      <div><div class="hint">العميل</div><b>${esc(o.name||'—')}</b></div>
      <div><div class="hint">الموبايل</div><b class="mono">${esc(o.phone||'—')}</b></div>
      ${o.phone2?`<div><div class="hint">موبايل تاني</div><b class="mono">${esc(o.phone2)}</b></div>`:''}
      ${o.paidBefore?`<div><div class="hint">مدفوع مقدماً</div><b>${money(o.paidBefore)} ج</b></div>`:''}
      <div><div class="hint">المحافظة</div><b>${esc(o.gov||'—')}</b></div>
      <div><div class="hint">العنوان</div><b>${esc(o.address||'—')}</b></div>
      <div><div class="hint">السعر</div><b>${money(o.price)} ج</b></div>
      <div><div class="hint">العربون</div><b>${money(o.deposit)} ج</b></div>
      <div><div class="hint">الشحن</div><b>${money(shipOf(o))} ج</b>${shipSub(o)}</div>
      <div><div class="hint">المتبقي</div><b class="ok-t">${money(c.due)} ج</b></div>
    </div>
    <div class="row" style="margin-top:10px;gap:8px">
      ${waBtn(o,'رسالة جاهزة')}
      ${o.phone?`<a class="btn-sm" href="tel:${esc(o.phone)}" style="text-decoration:none;color:var(--txt);display:inline-flex;align-items:center;padding:8px 12px;border:1px solid var(--line);border-radius:11px;font-size:13px">اتصال</a>`:''}
    </div>
    <div class="field" style="margin-top:10px"><label>القطع</label><div>${esc(o.items||'—')}</div></div>
    ${o.notes?`<div class="field"><label>ملاحظات</label><div class="hint">${esc(o.notes)}</div></div>`:''}
    <div class="sep"></div>
    <div class="field"><label>كود الشيبمنت (البريد)</label><input id="d_track" value="${esc(o.tracking||'')}" placeholder="مثال EXP123456789EG"></div>
    <div class="field"><label>تغيير الحالة</label>
      <select id="d_status">${STATUSES.map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}</select></div>
    <div class="field" id="collectedWrap" style="display:${o.status==='تم التسليم'?'block':'none'}">
      <label>المبلغ المحصل من العميل</label><input id="d_collected" value="${esc(o.collected||c.due)}"></div>
    <div class="photos" id="d_photos"></div>
    <div class="row" style="margin-top:12px">
      <button class="btn-acc" style="flex:1" onclick="saveOrder('${o.id}')">حفظ</button>
      <button onclick="delOrder('${o.id}')" style="color:var(--bad)">حذف</button>
    </div>
  `);
  if(o.photos && o.photos.length){
    const box = $('#d_photos');
    for(const fid of o.photos){
      const u = await photoSrc(fid);
      if(u) box.innerHTML += `<img src="${u}" alt="" onclick="window.open(this.src)">`;
    }
  }
  $('#d_status').addEventListener('change', e=>{
    $('#collectedWrap').style.display = e.target.value==='تم التسليم'?'block':'none';
  });
}
function saveOrder(id){
  const o = S.orders.find(x=>x.id===id); if(!o) return;
  o.tracking = $('#d_track').value.trim();
  o.status = $('#d_status').value;
  if($('#d_collected')) o.collected = n($('#d_collected').value);
  save(); closeSheet(); render(); toast('اتحفظ');
}
function delOrder(id){
  if(!confirm('تحذف الطلب نهائي؟')) return;
  S.orders = S.orders.filter(o=>o.id!==id); save(); closeSheet(); render();
}
