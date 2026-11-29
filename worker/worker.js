/**
 * Sha7nai bot — GOZX accounts backend (Cloudflare Worker, free plan)
 * Telegram webhook + order ledger + API for the web app.
 * Secrets come from env: BOT_TOKEN, WEBHOOK_SECRET, APP_KEY. Nothing is stored in code.
 */
const STATUSES = ['جديد','مؤكد','اتشحن','تم التسليم','مرتجع','ملغي'];
const COD_FEE = 5;

const GOVS = ['القاهرة','الجيزة','القليوبية','الشرقية','الدقهلية','الغربية','المنوفية','البحيرة','كفر الشيخ','دمياط','بورسعيد','الإسماعيلية','السويس','شمال سيناء','جنوب سيناء','البحر الأحمر','الفيوم','بني سويف','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','الوادي الجديد','مطروح','الإسكندرية'];
const CITY2GOV = {'طنطا':'الغربية','المحلة':'الغربية','المنصورة':'الدقهلية','الزقازيق':'الشرقية','بلبيس':'الشرقية','بنها':'القليوبية','شبرا الخيمة':'القليوبية','شبين الكوم':'المنوفية','دمنهور':'البحيرة','كفر الدوار':'البحيرة','كفر الشيخ':'كفر الشيخ','دسوق':'كفر الشيخ','دمياط':'دمياط','بورسعيد':'بورسعيد','الإسماعيلية':'الإسماعيلية','السويس':'السويس','الفيوم':'الفيوم','بني سويف':'بني سويف','المنيا':'المنيا','ملوي':'المنيا','أسيوط':'أسيوط','سوهاج':'سوهاج','قنا':'قنا','الأقصر':'الأقصر','أسوان':'أسوان','الغردقة':'البحر الأحمر','مرسى مطروح':'مطروح','العريش':'شمال سيناء','شرم الشيخ':'جنوب سيناء','الخارجة':'الوادي الجديد','المعادي':'القاهرة','مدينة نصر':'القاهرة','حلوان':'القاهرة','6 أكتوبر':'الجيزة','الشيخ زايد':'الجيزة','الهرم':'الجيزة'};

const norm = s => String(s||'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
const n = v => { const x = parseFloat(String(v==null?'':v).replace(/[^\d.\-]/g,'')); return isFinite(x)?x:0; };
const money = v => n(v).toLocaleString('en-US',{maximumFractionDigits:2});

function findGov(text){
  const t = norm(text);
  for(const g of GOVS) if(t.includes(norm(g))) return g;
  let best='', len=0;
  for(const [city,g] of Object.entries(CITY2GOV)){
    const c = norm(city);
    if(c.length>len && t.includes(c)){ best=g; len=c.length; }
  }
  return best;
}

function parseOrder(text){
  const raw = String(text||'');
  const lines = raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const o = {name:'', phone:'', gov:'', address:'', items:'', price:0, deposit:0, raw};
  const ph = raw.match(/(?:\+?20|0020)?\s*0?1[0125][\s\-]?\d{4}[\s\-]?\d{4}/);
  if(ph) o.phone = ph[0].replace(/[^\d]/g,'').replace(/^0020/,'0').replace(/^20/,'0').replace(/^1/,'01');
  o.gov = findGov(raw);
  const named = raw.match(/(?:الاسم|اسم العميل|اسم)\s*[:：\-]?\s*([^\n|]+)/);
  if(named) o.name = named[1].trim();
  if(!o.name) for(const l of lines){
    const c = l.replace(/[:：\-]/g,' ').trim();
    if(!c || /\d/.test(c)) continue;
    if(/^(اسم|العنوان|المحافظه|المحافظة|مقاس)/.test(norm(c))) continue;
    if(findGov(c) && norm(c).length<20) continue;
    if(c.split(' ').length<=5){ o.name = c; break; }
  }
  const addr = raw.match(/(?:العنوان|عنوان)\s*[:：\-]?\s*([^\n]+)/);
  if(addr) o.address = addr[1].trim();
  if(!o.address){
    const l = lines.find(x=>/(شارع|عمار|بجوار|امام|أمام|خلف|ميدان|قرية|قريه|مركز|عزبة|عزبه|برج)/.test(x));
    if(l) o.address = l.trim();
  }
  const sizes = (raw.match(/\b(XXL|XL|L|M|S)\b/gi)||[]).map(x=>x.toUpperCase());
  if(sizes.length) o.items = 'مقاسات: '+[...new Set(sizes)].join(' / ');
  const pm = raw.match(/(\d[\d,\.]{2,6})\s*(?:جنيه|ج\.م|EGP|ج)/i);
  if(pm) o.price = n(pm[1]);
  const dep = raw.match(/(?:عربون|مقدم|مدفوع)\s*[:：\-]?\s*(\d[\d,\.]{0,6})/);
  if(dep) o.deposit = n(dep[1]);
  if(!o.price){
    const big = (raw.match(/\b\d{3,5}\b/g)||[]).map(Number).filter(x=>x>=100);
    if(big.length) o.price = Math.max(...big);
  }
  return o;
}

/* ---------- ledger ---------- */
async function getOrders(env){
  const raw = await env.ORDERS.get('orders');
  return raw? JSON.parse(raw) : [];
}
async function putOrders(env, list){
  await env.ORDERS.put('orders', JSON.stringify(list));
}
function shippingFor(gov, cfg){
  const base = n((cfg.shipping||{})[gov] ?? cfg.defaultShipping ?? 70);
  return Math.round(base*(1+n(cfg.vat??14)/100)*100)/100;
}
function dueOf(o){ return n(o.price)+n(o.shipping)-n(o.deposit); }
function totalsOf(list){
  let sales=0, deposits=0, due=0, cash=0, fees=0, delivered=0;
  for(const o of list){
    sales += n(o.price); deposits += n(o.deposit);
    if(o.status==='تم التسليم'){ delivered++; cash += n(o.collected)||dueOf(o); fees += COD_FEE; }
    else if(o.status!=='ملغي' && o.status!=='مرتجع') due += dueOf(o);
  }
  return {count:list.length, sales, deposits, due, cash, fees, net:cash-fees, delivered};
}

/* ---------- telegram ---------- */
async function tg(env, method, body){
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body||{})
  });
  return r.json();
}
const reply = (env, chatId, text) => tg(env, 'sendMessage', {chat_id:chatId, text, disable_web_page_preview:true});

const HELP = 'أهلاً 👋\nابعت الطلب في رسالة واحدة:\n\nالاسم: ...\nالموبايل: 01xxxxxxxxx\nالعنوان: ...\nالمحافظة: ...\nالمقاس/الحروف: ...\nالسعر: ...\nعربون: ...\n\nوتقدر تبعت صور مع الرسالة.\n\nأوامر:\n/today ملخص اليوم\n/list آخر الطلبات\n«تم التسليم 12» لتحديث طلب\n«حالة 12 اتشحن» لتغيير الحالة';

async function handleTelegram(req, env){
  const update = await req.json();
  const m = update.message || update.edited_message;
  if(!m) return new Response('ok');
  const chatId = m.chat && m.chat.id;
  const txt = (m.text||m.caption||'').trim();
  const low = txt.toLowerCase();
  const list = await getOrders(env);
  const cfg = JSON.parse(await env.ORDERS.get('cfg') || '{}');

  if(/^\/(start|help)/.test(low) || /^ابدأ/.test(low)){ await reply(env, chatId, HELP); return new Response('ok'); }

  if(/^\/(today|summary)/.test(low) || /^اليوم$/.test(low)){
    const d = new Date().toISOString().slice(0,10);
    const t = totalsOf(list.filter(o=>(o.created||'').slice(0,10)===d));
    await reply(env, chatId, `📊 النهارده: ${t.count} طلب\nمبيعات: ${money(t.sales)} ج\nعربون: ${money(t.deposits)} ج\nمستحق عند البريد: ${money(t.due)} ج\nصافي محصل: ${money(t.net)} ج (بعد ${COD_FEE} ج لكل تحصيل)`);
    return new Response('ok');
  }

  if(/^\/(list|orders)/.test(low) || /^الطلبات$/.test(low)){
    const l = [...list].sort((a,b)=>n(b.serial)-n(a.serial)).slice(0,10);
    await reply(env, chatId, l.length? 'آخر الطلبات:\n'+l.map(o=>`#${o.serial} ${o.name} — ${o.status} — ${money(dueOf(o))} ج`).join('\n') : 'مفيش طلبات لسه.');
    return new Response('ok');
  }

  const delivered = txt.match(/^(?:تم التسليم|اتسلم|تسليم|delivered)\s*#?(\d+)/i);
  if(delivered){
    const o = list.find(x=>String(x.serial)===delivered[1]);
    if(o){ o.status='تم التسليم'; if(!o.collected) o.collected = dueOf(o); o.updated = new Date().toISOString();
      await putOrders(env, list);
      await reply(env, chatId, `تم ✅ طلب #${o.serial} بقى «تم التسليم» — المحصل ${money(o.collected)} ج، وصافي بعد خصم ${COD_FEE} ج = ${money(n(o.collected)-COD_FEE)} ج`);
    } else await reply(env, chatId, `مفيش طلب رقم ${delivered[1]}`);
    return new Response('ok');
  }

  const statusCmd = txt.match(/^(?:حاله|حالة|status)\s*#?(\d+)\s+(.+)$/i);
  if(statusCmd){
    const o = list.find(x=>String(x.serial)===statusCmd[1]);
    const st = STATUSES.find(s=>norm(s)===norm(statusCmd[2]));
    if(o && st){ o.status = st; o.updated = new Date().toISOString(); await putOrders(env, list);
      await reply(env, chatId, `تم تحديث طلب #${o.serial} إلى «${st}»`); }
    else await reply(env, chatId, 'مش لاقي الطلب أو الحالة. الحالات: '+STATUSES.join(' / '));
    return new Response('ok');
  }

  if(m.photo && m.photo.length && !txt){
    const fid = m.photo[m.photo.length-1].file_id;
    const buf = JSON.parse(await env.ORDERS.get('photo:'+chatId) || '[]');
    buf.push(fid); await env.ORDERS.put('photo:'+chatId, JSON.stringify(buf), {expirationTtl: 86400});
    await reply(env, chatId, `وصلت الصورة (${buf.length}) — ابعت بيانات الطلب في رسالة.`);
    return new Response('ok');
  }

  const o = parseOrder(txt);
  if(!o.phone && !o.name && !(m.photo&&m.photo.length)) { await reply(env, chatId, HELP); return new Response('ok'); }
  const serial = list.reduce((a,x)=>Math.max(a, n(x.serial)), 0) + 1;
  const photos = JSON.parse(await env.ORDERS.get('photo:'+chatId) || '[]');
  if(m.photo && m.photo.length) photos.push(m.photo[m.photo.length-1].file_id);
  const order = {
    id:'w'+Date.now().toString(36), serial, created:new Date().toISOString(),
    name:o.name, phone:o.phone, gov:o.gov, address:o.address, items:o.items,
    price:o.price, deposit:o.deposit, shipping: shippingFor(o.gov, cfg),
    status:'جديد', collected:0, tracking:'', photos, notes:'', source:'telegram'
  };
  list.push(order); await putOrders(env, list);
  await env.ORDERS.delete('photo:'+chatId);
  await reply(env, chatId, `تم تسجيل طلب #${serial} ✅\n`+
    (o.name?`الاسم: ${o.name}\n`:'')+(o.phone?`الموبايل: ${o.phone}\n`:'')+(o.gov?`المحافظة: ${o.gov}\n`:'')+
    (o.price?`السعر: ${money(o.price)} ج\n`:'')+`الشحن: ${money(order.shipping)} ج\nالمتبقي عند البريد: ${money(dueOf(order))} ج\n\nافتح التطبيق تشوفه في الطلبات.`);
  return new Response('ok');
}

/* ---------- API for the web app ---------- */
async function handleOrders(req, env){
  if(req.headers.get('x-key') !== env.APP_KEY) return new Response('unauthorized', {status:401});
  const url = new URL(req.url);
  if(req.method === 'GET'){
    return Response.json({orders: await getOrders(env), cfg: JSON.parse(await env.ORDERS.get('cfg')||'{}')});
  }
  if(req.method === 'POST'){
    const body = await req.json();
    let list = await getOrders(env);
    if(body.action === 'upsert' && body.order){
      const i = list.findIndex(o=>o.id===body.order.id || (body.order.serial && String(o.serial)===String(body.order.serial)));
      if(i>=0) list[i] = Object.assign(list[i], body.order); else list.push(body.order);
    } else if(body.action === 'delete' && body.id){
      list = list.filter(o=>o.id!==body.id);
    } else if(body.action === 'replace' && Array.isArray(body.orders)){
      list = body.orders;
    } else if(body.action === 'cfg' && body.cfg){
      await env.ORDERS.put('cfg', JSON.stringify(body.cfg));
    }
    await putOrders(env, list);
    return Response.json({ok:true, count:list.length});
  }
  return new Response('method', {status:405});
}

export default {
  async fetch(req, env){
    const url = new URL(req.url);
    try{
      if(req.method==='POST' && url.pathname === '/tg/'+(env.WEBHOOK_SECRET||'hook')) return await handleTelegram(req, env);
      if(url.pathname === '/api/orders') return await handleOrders(req, env);
      if(url.pathname === '/health') return Response.json({ok:true});
      return new Response('Sha7nai bot', {status:200});
    }catch(e){
      return new Response('error: '+e.message, {status:500});
    }
  }
};
