const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2] || 'rec/m1';
fs.rmSync(OUT,{recursive:true,force:true}); fs.mkdirSync(OUT+'/frames',{recursive:true});
const U='https://mohannadba.github.io/daily-tasks-demo';
const T='فحص الأنظمة الكهربائية – المبنى أ';
const DESC='إجراء فحص شامل للأنظمة الكهربائية في الطابق الأول، ورفع تقرير بأي ملاحظات أو أعطال يتم رصدها.';
const COMMENT='تم الانتهاء من فحص الأنظمة الكهربائية بنجاح. جميع الأنظمة تعمل بشكل طبيعي، ولم يتم رصد أي مشكلات جوهرية.';
const W=432,H=768, TOP=70, BOTTOM=690; // safe area between app header and bottom tab bar
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

const TOUCH = `(() => {
  const install = () => {
    if (document.getElementById('__t')) return;
    const st=document.createElement('style');
    st.textContent='#__t{position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;z-index:2147483647;pointer-events:none;background:rgba(40,40,40,.28);border:2px solid rgba(255,255,255,.85);box-shadow:0 2px 8px rgba(0,0,0,.25);opacity:0;transition:opacity .25s, transform .12s}'+
    '#__t.down{transform:scale(.8);background:rgba(143,107,45,.45)}'+
    '.__r{position:fixed;z-index:2147483646;pointer-events:none;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;background:rgba(143,107,45,.25);border:2px solid rgba(143,107,45,.6);animation:__rr .55s ease-out forwards}'+
    '@keyframes __rr{from{transform:scale(.3);opacity:1}to{transform:scale(1.25);opacity:0}}';
    document.documentElement.appendChild(st);
    const c=document.createElement('div'); c.id='__t'; document.documentElement.appendChild(c);
    const s=JSON.parse(sessionStorage.getItem('__t')||'[216,500,0]');
    c.style.left=s[0]+'px'; c.style.top=s[1]+'px'; c.style.opacity=s[2];
    window.__t=(x,y,o)=>{c.style.left=x+'px';c.style.top=y+'px'; if(o!==undefined)c.style.opacity=o; sessionStorage.setItem('__t',JSON.stringify([x,y,c.style.opacity||0]));};
    window.__tap=(x,y)=>{c.classList.add('down');setTimeout(()=>c.classList.remove('down'),160);const r=document.createElement('div');r.className='__r';r.style.left=x+'px';r.style.top=y+'px';document.documentElement.appendChild(r);setTimeout(()=>r.remove(),650);};
  };
  if (document.documentElement) install();
  document.addEventListener('DOMContentLoaded', install);
})();`;

(async () => {
  const browser = await chromium.launch({args:['--force-device-scale-factor=2.5']});
  const ctx = await browser.newContext({ viewport:{width:W,height:H}, isMobile:true, hasTouch:true, locale:'ar-SA', timezoneId:'Asia/Riyadh' });
  await ctx.addInitScript(TOUCH);
  const page = await ctx.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  let cur=[300,520];
  const marks=[]; const mark=n=>{marks.push({n,t:Date.now()/1000}); console.log('mark',n);};
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const ind=(x,y,o)=>page.evaluate(([x,y,o])=>window.__t&&window.__t(x,y,o),[x,y,o]);
  async function show(){ await ind(cur[0],cur[1],1); await sleep(200); }
  async function hide(){ await ind(cur[0],cur[1],0); }
  async function moveTo(x,y,ms){
    const [x0,y0]=cur; const d=Math.hypot(x-x0,y-y0);
    ms = ms ?? Math.min(900, Math.max(380, d*1.6));
    const n=Math.max(8,Math.round(ms/16));
    const mx=(x0+x)/2+(y-y0)*0.08, my=(y0+y)/2-(x-x0)*0.08;
    for(let i=1;i<=n;i++){const t=ease(i/n);
      const px=(1-t)*(1-t)*x0+2*(1-t)*t*mx+t*t*x, py=(1-t)*(1-t)*y0+2*(1-t)*t*my+t*t*y;
      await ind(px,py,1); await sleep(12);} cur=[x,y];
  }
  async function scrollBy(dy,ms=900){ // visible finger swipe + smooth scroll
    const sx=cur[0], sy=dy>0?560:240; await moveTo(sx,sy,350);
    const y0=await page.evaluate(()=>scrollY); const n=Math.round(ms/16);
    for(let i=1;i<=n;i++){const t=ease(i/n); await page.evaluate(y=>scrollTo(0,y), y0+dy*t);
      await ind(sx, sy - Math.max(-220,Math.min(220,dy))*t*0.9, 1); await sleep(10);}
    cur=[sx, sy-Math.max(-220,Math.min(220,dy))*0.9]; await sleep(250);
  }
  async function ensure(loc,{pos=0.45}={}){ await loc.waitFor({state:'visible'});
    let b=await loc.boundingBox();
    if(b.y<TOP || b.y+b.height>BOTTOM){ const target=TOP+(BOTTOM-TOP)*pos - b.height/2; await scrollBy(b.y-target); b=await loc.boundingBox(); }
    return b; }
  async function point(loc,o={}){ const b=await ensure(loc,o); return [b.x+b.width*(o.dx??0.5), b.y+b.height*(o.dy??0.5)]; }
  async function hover(loc,pause=500,o={}){ const [x,y]=await point(loc,o); await moveTo(x,y); await sleep(pause); }
  async function tap(loc,o={}){ const [x,y]=await point(loc,o); await moveTo(x,y); await sleep(160);
    await page.evaluate(([x,y])=>window.__tap(x,y),[x,y]); await page.mouse.click(x,y); await sleep(o.after??400); }
  async function tapNoScroll(loc,o={}){ await loc.waitFor({state:'visible'}); const b=await loc.boundingBox(); const x=b.x+b.width/2,y=b.y+b.height/2;
    await moveTo(x,y); await sleep(160); await page.evaluate(([x,y])=>window.__tap(x,y),[x,y]); await page.mouse.click(x,y); await sleep(o.after??400); }
  async function choose(loc,val){ const [x,y]=await point(loc); await moveTo(x,y); await sleep(160);
    await page.evaluate(([x,y])=>window.__tap(x,y),[x,y]); await loc.focus(); await sleep(350); await loc.selectOption(val); await sleep(550); }
  async function type(loc,text,delay){ await tap(loc,{after:250}); await page.keyboard.type(text,{delay}); await sleep(350); }
  async function top(ms=700){ const y=await page.evaluate(()=>scrollY); if(y>0) await scrollBy(-y,ms); }
  async function switchTo(role){
    await tap(page.getByRole('button',{name:'المزيد'}).first(),{after:800});
    const sw=page.getByRole('button',{name:'تبديل الحساب'}); await sw.waitFor({state:'attached'}); await sleep(300);
    await moveTo(300,560,350);
    const swipe=(async()=>{for(let i=1;i<=50;i++){const t=ease(i/50); await ind(300,560-200*t,1); await sleep(14);} cur=[300,360];})();
    await sw.evaluate(el=>new Promise(res=>{let p=el.parentElement; while(p&&!(p.scrollHeight>p.clientHeight+2&&/(auto|scroll)/.test(getComputedStyle(p).overflowY)))p=p.parentElement;
      if(!p){el.scrollIntoView({block:'center'});return res();}
      const r=el.getBoundingClientRect(), pr=p.getBoundingClientRect(); const d=r.bottom-(pr.bottom-24); const y0=p.scrollTop; const t0=performance.now();
      const f=now=>{const k=Math.min(1,(now-t0)/800); const e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2; p.scrollTop=y0+Math.max(0,d)*e; k<1?requestAnimationFrame(f):res();}; requestAnimationFrame(f);}));
    await swipe; await sleep(300);
    await tapNoScroll(sw,{after:900});
    const r=page.getByRole('button',{name:role}); await r.waitFor(); await sleep(400); mark('login_shown');
    await tap(r,{after:250}); mark('login_tap'); await page.waitForURL(/demo\/$/);
    await page.getByRole('link',{name:/^مكتملة/}).waitFor(); await page.waitForLoadState('networkidle').catch(()=>{}); await sleep(700); mark('dash_ready');
  }

  // ---------- setup (not recorded) ----------
  await page.goto(U+'/login/'); await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();localStorage.setItem('dt_locale','ar');});
  await page.reload(); await page.getByRole('button',{name:/^مدير مشروع/}).click();
  await page.waitForURL(/demo\/$/); await page.getByText('مرحباً، نورة').waitFor();
  await page.evaluate(()=>document.fonts.ready); await sleep(2500);

  const cdp = await ctx.newCDPSession(page); const frames=[]; let idx=0;
  cdp.on('Page.screencastFrame', async f=>{ const fn=`f${String(idx++).padStart(6,'0')}.jpg`;
    fs.writeFileSync(`${OUT}/frames/${fn}`, Buffer.from(f.data,'base64')); frames.push({fn,t:f.metadata.timestamp});
    cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{}); });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:100,maxWidth:1080,maxHeight:1920,everyNthFrame:1});
  await sleep(500); await ind(cur[0],cur[1],0); await sleep(300);

  // ===== Scene 1 – Dashboard =====
  mark('s1_start'); await sleep(1600); await show();
  await hover(page.getByRole('link',{name:/^المهام المسندة/}),500);
  await hover(page.getByRole('link',{name:/^بانتظار مراجعتي/}),500);
  await hover(page.getByRole('link',{name:/^مكتملة/}),600);
  await scrollBy(560,1300); await sleep(900);
  await hover(page.getByText('أداء الموظفين'),300);
  await scrollBy(420,1000); await sleep(1100);
  await top(1100);
  mark('s1_end');

  // ===== Scene 2 – Create task =====
  mark('s2_start');
  await tap(page.getByRole('link',{name:'مهمة جديدة'}).first(),{after:900});
  await page.waitForFunction(()=>document.querySelector('select')?.options.length>1); await sleep(400);
  mark('s2_form');
  await choose(page.getByLabel('المشروع'),{label:'برج الأعمال التجاري'});
  await choose(page.getByLabel('الإدارة'),{label:'الإدارة الهندسية'});
  await page.waitForFunction(()=>[...document.querySelectorAll('select option')].some(o=>o.value==='u_abdullah'));
  await choose(page.getByLabel('إسناد إلى'),'u_abdullah');
  mark('s2_title');
  await type(page.getByLabel('العنوان'),T,55);
  mark('s2_desc');
  await type(page.getByLabel('الوصف'),DESC,28);
  mark('s2_desc_end');
  await tap(page.getByLabel('الموعد النهائي'),{after:250});
  await page.getByLabel('الموعد النهائي').fill('2026-12-08T14:00'); await sleep(600);
  await choose(page.getByLabel('الأولوية'),{label:'عالية'});
  mark('s2_submit');
  await tap(page.getByRole('button',{name:'إنشاء المهمة'}),{after:300});
  await page.getByRole('heading',{name:T}).waitFor(); await sleep(1600);
  mark('s2_created');
  await hover(page.getByText('عالية',{exact:true}).first(),500);
  await hover(page.getByText('عبدالله الحربي').first(),500);
  await hover(page.getByText('الموعد النهائي',{exact:true}).first(),1100);
  mark('s2_end');

  // ===== Scene 3 – Employee =====
  mark('s3_start');
  await switchTo(/^موظف/);
  await page.getByText('مرحباً، عبدالله').waitFor(); await sleep(1500);
  mark('s3_empdash');
  await hover(page.getByRole('link',{name:/التنبيهات/}).last(),500);
  await tap(page.getByRole('link',{name:/التنبيهات/}).last(),{after:300});
  await page.waitForURL(/notifications/); await sleep(1400);
  mark('s3_notif');
  const notif=page.getByRole('button',{name:new RegExp(esc(T))}).first();
  await hover(notif,900);
  await tap(notif,{after:300});
  await page.getByRole('heading',{name:T}).waitFor(); await page.getByRole('button',{name:'بدء المهمة'}).waitFor(); await sleep(1400);
  mark('s3_task');
  await hover(page.getByText('عالية',{exact:true}).first(),600);
  await hover(page.getByText('الموعد النهائي',{exact:true}).first(),700);
  await hover(page.getByText(DESC).first(),1000);
  mark('s3_end');

  // ===== Scene 4 – Complete =====
  mark('s4_start');
  await tap(page.getByRole('button',{name:'بدء المهمة'}),{after:300});
  await page.getByText('بدأ العمل').first().waitFor(); await sleep(1400);
  mark('s4_started');
  await tap(page.getByRole('tab',{name:'تسليم العمل'}),{after:500});
  mark('s4_type');
  await type(page.getByLabel('تعليق الإنجاز'),COMMENT,26);
  mark('s4_type_end');
  await tap(page.getByRole('button',{name:'إرسال للاعتماد'}),{after:300});
  await page.getByText('تم الإرسال للاعتماد').first().waitFor(); await sleep(1500);
  mark('s4_submitted');
  await top(800);
  await hover(page.getByText('بانتظار الاعتماد').first(),1000);
  mark('s4_end');

  // ===== Scene 5 – Manager review =====
  mark('s5_start');
  await switchTo(/^مدير مشروع/);
  await page.getByText('مرحباً، نورة').waitFor(); await sleep(1300);
  mark('s5_mgrdash');
  await hover(page.getByRole('link',{name:/^بانتظار مراجعتي/}),800);
  await tap(page.getByRole('link',{name:/المراجعات/}).last(),{after:300});
  await page.waitForURL(/reviews/); await sleep(1300);
  mark('s5_inbox');
  const card=page.locator('article, li, section').filter({hasText:T}).first();
  await hover(card.getByText(COMMENT),1300,{pos:0.35});
  await tap(card.getByRole('link',{name:'فتح المهمة'}),{after:300});
  await page.getByRole('heading',{name:T}).waitFor(); await sleep(1300);
  mark('s5_task');
  await hover(page.getByText('التسليمات والقرارات'),400,{pos:0.2});
  await hover(page.getByText(COMMENT).first(),1100);
  mark('s5_approve');
  await tap(page.getByRole('button',{name:'اعتماد',exact:true}),{after:300});
  await page.getByText('تم اعتماد المهمة').first().waitFor(); await sleep(1500);
  mark('s5_approved');
  await top(800);
  await hover(page.getByText('مكتملة',{exact:true}).first(),900);
  mark('s5_end');

  // ===== Scene 6 – Performance =====
  mark('s6_start');
  await hover(page.getByText('تقييم الأداء',{exact:true}),500,{pos:0.3});
  await tap(page.getByRole('radio',{name:'5 stars'}),{after:500});
  await tap(page.getByRole('button',{name:'حفظ التقييم'}),{after:300});
  await page.getByText('تم حفظ التقييم').first().waitFor(); await sleep(1400);
  mark('s6_rated');
  await tap(page.getByRole('link',{name:'الرئيسية'}).last(),{after:300});
  await page.getByText('مرحباً، نورة').waitFor(); await sleep(1500);
  mark('s6_dash');
  await hover(page.getByRole('link',{name:/^مكتملة/}),1300);
  await tap(page.getByRole('link',{name:/^مكتملة/}),{after:300});
  await page.getByRole('link',{name:new RegExp(esc(T))}).first().waitFor(); await sleep(1300);
  mark('s6_list');
  await hover(page.getByRole('link',{name:new RegExp(esc(T))}).first(),1200,{dy:0.3});
  await hide(); await sleep(2500);
  mark('end');

  await cdp.send('Page.stopScreencast'); await sleep(300);
  fs.writeFileSync(`${OUT}/frames.json`, JSON.stringify({frames,marks}));
  console.log('frames',frames.length,'dur',(frames.at(-1).t-frames[0].t).toFixed(1),'errors',errors);
  await browser.close();
})().catch(e=>{console.error(e); process.exit(1);});
