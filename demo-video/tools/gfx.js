const { chromium } = require('playwright');
const CSS='https://mohannadba.github.io/daily-tasks-demo/_next/static/css/3ee9e2604777dd57.css';
const base=`<style>${require('fs').readFileSync('fonts/plex.css','utf8')}html,body{margin:0;padding:0;background:transparent}*{font-family:'PlexAr',sans-serif!important;box-sizing:border-box}</style>`;
const logo=`<div style="width:220px;height:220px;border-radius:52px;background:linear-gradient(145deg,#c9a063,#8f6b2d);display:flex;align-items:center;justify-content:center;box-shadow:0 20px 50px rgba(143,107,45,.35)">
<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg></div>`;
const card=(main,sub)=>`${base}<div dir="rtl" style="width:1080px;height:1920px;background:radial-gradient(circle at 50% 38%,#fffdf8,#f3ede2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;text-align:center;padding:0 90px">
${logo}<div style="height:90px"></div>
<div style="font-size:88px;font-weight:700;color:#2a2117;line-height:1.35">${main}</div>
<div style="width:120px;height:6px;border-radius:3px;background:#8f6b2d;margin:48px 0 40px"></div>
<div style="font-size:44px;font-weight:500;color:#7a6a55;line-height:1.6">${sub}</div></div>`;
const caps=['لوحة متابعة المهام','إنشاء المهام وإسنادها','تنفيذ الموظف للمهام','إنجاز المهمة ومراجعتها','متابعة الأداء'];
const cap=(i,t)=>`${base}<div style="width:1080px;height:1920px;position:relative"><div dir="rtl" style="position:absolute;left:50%;top:1545px;transform:translateX(-50%);display:flex;align-items:center;gap:26px;padding:26px 46px 26px 54px;border-radius:999px;background:rgba(30,24,16,.86);box-shadow:0 14px 40px rgba(0,0,0,.25);white-space:nowrap">
<span style="width:64px;height:64px;border-radius:50%;background:#c9a063;color:#1e1810;font-size:38px;font-weight:700;display:flex;align-items:center;justify-content:center">${'١٢٣٤٥'[i]}</span>
<span style="font-size:50px;font-weight:600;color:#fff">${t}</span></div></div>`;
(async()=>{
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
  const r=async(html,f,omit)=>{await p.setContent(html,{waitUntil:'networkidle'}); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({path:'gfx/'+f,omitBackground:!!omit});};
  await r(card('نظام إدارة المهام اليومية','إسناد المهام · متابعة التنفيذ · الاعتماد · قياس الأداء'),'open.png');
  await r(card('تحويل التحديات الواقعية<br>إلى حلول برمجية عملية','المهام اليومية'),'close.png');
  for(let i=0;i<5;i++) await r(cap(i,caps[i]),`cap${i+1}.png`,true);
  console.log(await p.evaluate(()=>document.fonts.check('50px PlexAr','مهام')));
  await b.close();
})();
