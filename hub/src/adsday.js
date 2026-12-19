/* =====================================================================
   BÁO CÁO ADS THEO NGÀY (Marketing › Quảng cáo › Chi theo ngày)
   Lấy thẳng file "BÁO CÁO DIGITAL MKT 2026 FINAL" của team Digital: VPS đọc 3 tab
   Ads Việt Anh / Thảo / Duẩn mỗi sáng 8h và đẩy lên máy chủ (blob ads_live).
   Mỗi tab: các khối sản phẩm (SYS_ID, ví dụ RUOI_CD, MUOI_MESS) × chỉ số × ngày 1–31.
   ===================================================================== */
const ADL={raw:null,at:0,busy:false,who:"",day:"",open:""};
async function adlLoad(force){
  if(typeof svApi!=="function"||ADL.busy||(!force&&Date.now()-ADL.at<1800000))return;ADL.busy=true;
  try{const r=await svApi("/api/hub/blob/ads_live");const ch=JSON.stringify(r)!==JSON.stringify(ADL.raw);ADL.raw=r;ADL.at=Date.now();if(ch&&(PAGE==="fb_ads"||PAGE==="fb_gd"||PAGE==="dg_tq"||PAGE==="adshieuqua"||PAGE==="adssp")&&!svTyping())renderMain()}catch(e){}finally{ADL.busy=false}
}


const adlNum=v=>{const n=parseFloat(String(v==null?"":v).replace(/[^\d.,-]/g,"").replace(/,/g,""));return Number.isFinite(n)?n:0};
/* Một tab → các khối sản phẩm. */
function adlParse(rows){
  const out=[];let cur=null;
  const metric=l=>{l=String(l||"").toLowerCase();if(l.includes("%"))return "";if(l.includes("chi phí ads"))return "spend";if(l.includes("số data")||l.includes("số tin nhắn"))return "data";if(l.includes("số đơn"))return "orders";if(l.includes("doanh số"))return "rev";if(l.includes("cpqc"))return "cpqc";return ""};
  (rows||[]).forEach(r=>{
    if(r[0]==="SYS_ID"&&/^Chiến dịch/.test(r[1]||"")){cur={ids:{},name:"",m:{}};out.push(cur);return}
    if(!cur)return;
    if(r[0]&&r[0]!=="SYS_ID")cur.ids[r[0]]=(cur.ids[r[0]]||0)+1;
    if(!cur.name&&r[1])cur.name=String(r[1]);
    const k=metric(r[2]);if(k&&!cur.m[k])cur.m[k]=Array.from({length:31},(_,i)=>adlNum(r[4+i]));
  });
  return out.map(b=>{const id=Object.entries(b.ids).sort((a,c)=>c[1]-a[1])[0];const nm=b.name.split("\n");
    return {id:id?id[0]:nm[0],name:nm[0].trim(),fun:/mess/i.test(nm[1]||"")||/_MESS$/.test(id?id[0]:"")?"Tin nhắn":"Chuyển đổi",m:b.m}}).filter(b=>b.m.spend);
}
function adlData(){
  const r=ADL.raw;if(!r||!r.tabs)return null;
  const B=[];Object.entries(r.tabs).forEach(([who,rows])=>adlParse(rows).forEach(b=>B.push(Object.assign(b,{who}))));
  let last=0;B.forEach(b=>b.m.spend.forEach((v,i)=>{if(v>0&&i+1>last)last=i+1}));
  // File làm theo tháng: ngày có số lớn hơn hôm nay thì file đang là tháng trước.
  const t=new Date();let mo=t.getMonth()+1,yr=t.getFullYear();if(last>t.getDate()+1){mo--;if(!mo){mo=12;yr--}}
  return {B,last,mo,yr,at:r.at,who:Object.keys(r.tabs)};
}
const adlSum=(B,k,days)=>B.reduce((a,b)=>a+days.reduce((s,d)=>s+((b.m[k]||[])[d-1]||0),0),0);
function adlStats(B,days){
  const spend=adlSum(B,"spend",days),data=adlSum(B,"data",days),orders=adlSum(B,"orders",days),rev=adlSum(B,"rev",days),cp=B.reduce((a,b)=>a+days.reduce((t,d)=>{const sp=b.m.spend[d-1]||0,q=(b.m.cpqc||[])[d-1]||0;return t+(q>=sp&&q>0?q:sp*1.1)},0),0);
  return {spend,data,orders,rev,cp,giaData:data?spend/data:0,cpo:orders?spend/orders:0,pct:rev?cp/rev:0,chot:data?orders/data:0,roas:spend?rev/spend:0,tbDon:orders?rev/orders:0};
}
const adlPct=v=>(v*100).toFixed(1).replace(".",",")+"%";
const adlR=v=>v?v.toFixed(2).replace(".",","):"—";

function pAdsDaySheet(m){
  adlLoad();const D_=adlData();
  if(!D_){m.innerHTML=H("Báo cáo Ads theo ngày","Lấy từ file BÁO CÁO DIGITAL MKT 2026 FINAL")+`<section class="card"><p class="empty">${ADL.at?"Chưa có số liệu từ file báo cáo Digital.":"Đang tải số liệu…"}</p></section>`;return}
  const {B,last,mo,yr}=D_;
  if(!ADL.day)ADL.day=String(last||1);
  const days=ADL.day==="all"?Array.from({length:last},(_,i)=>i+1):[+ADL.day];
  const S=adlStats(B.filter(b=>!ADL.who||b.who===ADL.who),days);
  const at=new Date(D_.at),atS=at.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})+" "+at.toLocaleDateString("vi-VN");
  // Tách theo người chạy: mỗi người một bảng, ai chạy mã nào thì có mã đó (mã có số trong tháng).
  const MON=Array.from({length:last},(_,i)=>i+1),dayLbl=ADL.day==="all"?`cả tháng ${mo}/${yr} (1–${last})`:`ngày ${ADL.day}/${mo}/${yr}`;
  const cells=s=>`<td class="n">${s.spend?money(s.spend):"—"}</td><td class="n">${s.data?nf(s.data):"—"}</td><td class="n">${s.data?money(s.giaData):"—"}</td><td class="n">${s.orders?nf(s.orders):"—"}</td><td class="n">${s.rev?money(s.rev):"—"}</td><td class="n">${s.orders?money(s.cpo):"—"}</td><td class="n">${s.rev?adlPct(s.pct):"—"}</td><td class="n">${s.data?adlPct(s.chot):"—"}</td><td class="n"><b>${s.spend&&s.rev?adlR(s.roas):"—"}</b></td>`;
  const HEAD=`<thead><tr><th>Mã · sản phẩm</th><th class="n">Chi Ads</th><th class="n">Data</th><th class="n">Giá data</th><th class="n">Đơn</th><th class="n">Doanh số</th><th class="n">Chi/đơn</th><th class="n">% CP/DS</th><th class="n">Tỷ lệ chốt</th><th class="n">ROAS</th></tr></thead>`;
  const section=w=>{const L=B.filter(b=>b.who===w).map(b=>({b,key:w+"|"+b.id,s:adlStats([b],days),mon:adlStats([b],MON)})).filter(x=>x.mon.spend||x.mon.orders||x.mon.rev).sort((a,c)=>c.s.spend-a.s.spend||c.mon.spend-a.mon.spend),T=adlStats(L.map(x=>x.b),days);
    return `<section class="card flush"><div class="card-h pad"><h2>${esc(w)}</h2><span class="hint">${L.length} mã đang chạy trong tháng · ${dayLbl}</span></div><div class="tbl"><table>${HEAD}<tbody>${L.map(x=>`<tr class="clk${ADL.open===x.key?" on":""}${x.s.spend||x.s.orders?"":" dim"}" data-adlo="${esc(x.key)}"><td><b class="mono">${esc(x.b.id)}</b><small>${esc(x.b.name)} · ${x.b.fun}</small></td>${cells(x.s)}</tr>${ADL.open===x.key?`<tr class="sub"><td colspan="10">${adlDaily([x.b],last)}</td></tr>`:""}`).join("")||`<tr><td colspan="10" class="empty">Chưa có mã nào có số trong tháng.</td></tr>`}<tr class="tot"><td><b>Tổng ${esc(w)}</b></td>${cells(T)}</tr></tbody></table></div></section>`};
  const people=D_.who.map(w=>{const s=adlStats(B.filter(b=>b.who===w),days);return `<tr><td><b>${esc(w)}</b></td>${cells(s)}</tr>`}).join("");
  m.innerHTML=H("Báo cáo Ads theo ngày",`Theo file BÁO CÁO DIGITAL của team · cập nhật mỗi sáng 8h · lần cuối ${atS}`)+`
  <div class="filters"><select id="adl-w">${opt([["","Tất cả người chạy"]].concat(D_.who.map(w=>[w,w])),ADL.who)}</select>
  <select id="adl-d">${opt([["all","Cả tháng "+mo]].concat(Array.from({length:last},(_,i)=>[String(last-i),`Ngày ${last-i}/${mo}`+(i===0?" (mới nhất)":"")])),ADL.day)}</select>
  <span class="hint">Số liệu lấy từ file báo cáo Digital lúc 8h sáng mỗi ngày. Thêm mã mới: thêm khối mã đó vào tab Ads của người chạy trong file, hôm sau web tự hiện.</span></div>
  <div class="grid kpis">${kpi("Chi Ads",money(S.spend),dayLbl)}${kpi("Data / tin nhắn",nf(S.data),S.data?"giá data "+money(S.giaData):"")}${kpi("Đơn chốt",nf(S.orders),S.data?"tỷ lệ chốt "+adlPct(S.chot):"")}${kpi("Doanh số",money(S.rev),S.orders?"TB đơn "+money(S.tbDon):"")}${kpi("ROAS",adlR(S.roas),"doanh số / chi ads")}${kpi("% CPQC / doanh số",S.rev?adlPct(S.pct):"—","chi phí gồm thuế")}${kpi("Chi / đơn",S.orders?money(S.cpo):"—","")}</div>
  ${ADL.who?"":`<section class="card flush"><div class="card-h pad"><h2>So sánh người chạy · ${dayLbl}</h2></div><div class="tbl"><table><thead><tr><th>Người chạy</th>${HEAD.replace(/^.*?<th>Mã · sản phẩm<\/th>/,"").replace("</tr></thead>","")}</tr></thead><tbody>${people}</tbody></table></div></section>`}
  <p class="hint">Bấm một mã để xem từng ngày như trong file báo cáo.</p>
  ${D_.who.filter(w=>!ADL.who||w===ADL.who).map(section).join("")}`;
  $("#adl-w").onchange=e=>{ADL.who=e.target.value;renderMain()};
  $("#adl-d").onchange=e=>{ADL.day=e.target.value;renderMain()};
  m.querySelectorAll("[data-adlo]").forEach(r=>r.onclick=()=>{ADL.open=ADL.open===r.dataset.adlo?"":r.dataset.adlo;renderMain()});
}
/* Bảng từng ngày của một sản phẩm: giống khối trong file báo cáo. */
function adlDaily(L,last){
  const D=Array.from({length:last},(_,i)=>i+1),st=D.map(d=>adlStats(L,[d]));
  const R=[["Chi Ads",s=>s.spend?nf(Math.round(s.spend)):""],["Data",s=>s.data?nf(s.data):""],["Giá data",s=>s.data?nf(Math.round(s.giaData)):""],["Đơn chốt",s=>s.orders?nf(s.orders):""],["Doanh số",s=>s.rev?nf(Math.round(s.rev)):""],["Chi/đơn",s=>s.orders?nf(Math.round(s.cpo)):""],["% CP/DS",s=>s.rev?adlPct(s.pct):""],["Tỷ lệ chốt",s=>s.data?adlPct(s.chot):""],["ROAS",s=>s.spend&&s.rev?adlR(s.roas):""]];
  const mon=adlStats(L,D);
  return `<div class="tbl adl-days"><table><thead><tr><th>Chỉ số</th><th class="n">Tổng</th>${D.map(d=>`<th class="n">${d}</th>`).join("")}</tr></thead><tbody>${R.map(([n,f])=>`<tr><td><b>${n}</b></td><td class="n"><b>${f(mon)}</b></td>${st.map(s=>`<td class="n">${f(s)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
/* =====================================================================
   SỐ LIỆU TỰ ĐỘNG: chi phí + tin nhắn từ Facebook, đơn + doanh số từ Pancake.
   VPS (ads-fb.py) đẩy mỗi sáng vào blob ads_fb: days[ngày] = {fb:[chiến dịch], pos:[doanh số theo mã chiến dịch], link:[theo trang bán hàng]}.
   Doanh số Pancake ghép vào chiến dịch theo mã chiến dịch trên đơn (utm_campaign); người, sản phẩm, loại đọc từ tên chiến dịch.
   ===================================================================== */
const ADF={raw:null,at:0,busy:false,who:"",per:"m0",open:""};
/* Tài khoản không còn là tiền công ty, bỏ khỏi web từ ngày ghi ở đây (CEO chốt 08/12: "BI 3 PAGE" bỏ từ 01/12). Tiền, tin nhắn, data và giao dịch trừ
   của tài khoản đó không tính ở đâu nữa; đơn hàng vẫn là của công ty nên giữ nguyên. Tháng 11 trở về trước không đổi. */
const ADF_BO={"1056409566271847":"2026-12-01"};
const adfBo=(acc,day)=>!!ADF_BO[acc]&&day>=ADF_BO[acc];
function adfBoTk(r){
  if(!r||!r.days)return r;
  Object.keys(r.days).forEach(k=>(r.days[k].fb||[]).forEach(c=>{if(adfBo(c.account,k)){c.spend=0;c.messages=0;if(c.leads!=null)c.leads=0}}));
  if(r.billing)r.billing=r.billing.filter(b=>!adfBo(b.account,adfDt(b.time)));
  if(r.acc_info)r.acc_info=r.acc_info.filter(i=>!ADF_BO[i.account]);
  return r;
}
/* ngày đầu cần số: đầu kỳ đang xem lùi 62 ngày (để so kỳ trước); ngày cũ hơn khối đang dùng máy chủ lấy thêm từ kho tháng (chị Hoa 19/12/2026) */
const adfTu=()=>{try{return typeof PERIOD!=="undefined"&&PERIOD&&PERIOD.from?iso(addD(pdate(PERIOD.from),-62)):""}catch(e){return ""}};
async function adfLoad(force){
  const tu=adfTu(),older=!!(tu&&ADF.tu&&tu<ADF.tu);
  if(typeof svApi!=="function"||ADF.busy||(!force&&!older&&Date.now()-ADF.at<1800000))return;ADF.busy=true;
  try{const r=adfBoTk(await svApi("/api/hub/blob/ads_fb"+(tu?"?tu="+tu:"")));ADF.tu=tu;const ch=JSON.stringify(r)!==JSON.stringify(ADF.raw);ADF.raw=r;ADF.at=Date.now();if(ch&&(PAGE==="fb_ads"||PAGE==="dg_tq"||PAGE==="adshieuqua"||PAGE==="adssp"||PAGE==="bc_fb"||PAGE==="fb_sale"||PAGE==="dg_sale"||PAGE==="kq_kenh")&&!svTyping())renderMain()}catch(e){}finally{ADF.busy=false}
}
/* Trang Facebook (Doanh thu, Hoạt động team Sale): Sheet Pancake chỉ có đến 29/9, nên ngày nào Sheet không có thì dựng từ số tự động (ads_fb).
   Đơn tạo = đơn; hủy = đơn hủy; chốt = đơn − hủy; Pancake chỉ trả doanh số hoàn nên số đơn hoàn là ước lượng (250 nghìn/đơn hoàn, hiệu chỉnh theo 8/8–29/9);
   giá vốn ước tính 15,6% doanh thu giao xong. Đối chiếu 8/8–29/9 với Sheet: đơn lệch 0,2%, doanh thu chốt lệch 0,4%. Chi phí QC theo chiến dịch Facebook, gộp theo người chạy. */
const ADF_RET_AVG=250000,ADF_GV=0.156;
function adfMergeDays(){
  const R=ADF.raw;if(!(R&&R.days)||typeof DAYD==="undefined"||!DAYD)return;
  DAYD.fb=DAYD.fb||{};DAYD.ads=DAYD.ads||{};
  if(ADF.mgFor!==DAYD){ADF.mgFor=DAYD;ADF.mgAt="";ADF.mgFb=new Set();ADF.mgAds=[]}
  const sig=R.at+"|"+((typeof FBS!=="undefined"&&FBS.raw)?FBS.raw.at:"");if(ADF.mgAt===sig)return;ADF.mgAt=sig;
  ADF.mgFb.forEach(k=>delete DAYD.fb[k]);ADF.mgFb.clear();ADF.mgEst=new Set();ADF.mgAds.forEach(([o,k])=>{if(DAYD.ads[o])delete DAYD.ads[o][k]});ADF.mgAds=[];
  const sheetAds=new Set();Object.values(DAYD.ads).forEach(o=>Object.keys(o).forEach(k=>sheetAds.add(k)));
  const names={};Object.values(R.days).forEach(d=>(d.fb||[]).forEach(c=>{names[c.campaign_id]={name:c.campaign,account:c.account}}));
  Object.keys(R.days).sort().forEach(k=>{const d=R.days[k],pos=d.pos||[];
    if(pos.length&&!DAYD.fb[k]){let o=0,can=0,del=0,rev=0,dr=0,rt=0;pos.forEach(p=>{o+=p.orders||0;can+=p.canceled||0;del+=p.delivered||0;rev+=p.revenue||0;dr+=p.delivered_rev||0;rt+=p.returned_rev||0});
      const fs=(typeof FBS!=="undefined"&&FBS.raw&&FBS.raw.days||{})[k],hoan=fs?Math.min(del,sum(fs,r=>r.hoan)):Math.min(del,Math.round(rt/ADF_RET_AVG)),dtG=Math.max(0,dr-rt);if(!fs)ADF.mgEst=(ADF.mgEst||new Set()).add(k);
      DAYD.fb[k]=[o,Math.max(0,o-can),can,hoan,Math.max(0,del-hoan),dtG,rev,Math.round(dtG*ADF_GV),0,0];ADF.mgFb.add(k)}
    if(!sheetAds.has(k)&&(d.fb||[]).length){const by={};
      (d.fb||[]).forEach(c=>{const p=adfParse(c.campaign,c.account),ck=adfCkChia(c.account,k),sp=(c.spend||0)*adfCkTl(c.account,k),ms=p.typ==="Tin nhắn"?(c.messages||0):(c.leads!=null?c.leads:(c.messages||0));
        (ck||[[adfGiao("tk:"+c.account,k)||p.owner,1]]).forEach(([w,f])=>{const a=by[w]||(by[w]=[0,0,0,0]);a[0]+=sp*f;a[1]+=ms*f})});
      pos.forEach(p=>{const n=names[p.campaign_id];if(!n)return;const w=adfGiao("tk:"+n.account,k)||adfParse(n.name,n.account).owner,a=by[w]||(by[w]=[0,0,0,0]);a[2]+=p.orders||0;a[3]+=p.revenue||0});
      Object.entries(by).forEach(([w,a])=>{(DAYD.ads[w]=DAYD.ads[w]||{})[k]=a;ADF.mgAds.push([w,k])})}
  });
}
/* Tài khoản chiết khấu "BI 3 PAGE" (Ailla mua chung, Duẩn + Việt Anh chạy, chị Hoa 14/11): Ailla trả 70% số tiêu (tiêu 38tr trả 26,6tr).
   Tên chiến dịch là "MESS - …" (không ghi người); người chạy nằm ở tên quảng cáo (DUAN-…, VA-…). Chia theo số đối chiếu từng kỳ
   (báo cáo nhân sự + Trình quản lý quảng cáo, cột Tên trang). Kỳ chưa đối chiếu: ghi "chờ đối chiếu", không đoán tỷ lệ.
   Bên bán dùng chung tài khoản cho khách khác: quảng cáo "10KM + TAYNINH" chạy page bất động sản Nam Á, La home bình chánh (từ 26/10)
   không phải của Ailla → phần "__NGOAI" bỏ khỏi chi phí (chị Hoa 14/11). */
const ADF_CK={"1056409566271847":{tl:0.7,chia:[["2026-09-01","2026-09-24",{"Duẩn":18610000,"Việt Anh":11910000}],["2026-09-25","2026-10-25",{"Duẩn":35970000,"Việt Anh":2730000}],
  ["2026-10-26","2026-11-13",{"Duẩn":9232678,"Việt Anh":4297989,"__NGOAI":8537122}],
  /* 14–30/11: lọc theo tên quảng cáo trên Facebook (DUAN-…, VA-…; "10KM + TAYNINH", "TP.HCM" là khách ngoài), chị Hoa 02/12 */
  ["2026-11-14","2026-11-30",{"Duẩn":280709,"__NGOAI":13650357}]]}};
const ADF_CK_CHUNG="Duẩn + Việt Anh (TK chiết khấu, chờ đối chiếu)";
const adfCkKy=(acc,day)=>{const C=ADF_CK[acc];return C&&day?C.chia.find(x=>day>=x[0]&&day<=x[1]):null};
/* Hệ số tiền Ailla trả trên tiền Facebook ghi: 70% × phần của Ailla trong kỳ đã đối chiếu. */
const adfCkTl=(acc,day)=>{const C=ADF_CK[acc];if(!C)return 1;const r=adfCkKy(acc,day);if(!r)return C.tl;const t=Object.values(r[2]).reduce((a,b)=>a+b,0);return C.tl*(t?(t-(r[2].__NGOAI||0))/t:1)};
/* Chia phần của Ailla (đã nhân adfCkTl) cho người chạy: [[người, tỷ lệ]]. */
function adfCkChia(acc,day){const C=ADF_CK[acc];if(!C||adfBo(acc,day))return null;const r=adfCkKy(acc,day);if(!r)return [[ADF_CK_CHUNG,1]];
  const E=Object.entries(r[2]).filter(([w])=>w!=="__NGOAI"),t=E.reduce((a,[,v])=>a+v,0);return E.map(([w,v])=>[w,t?v/t:0])}
const ADF_ACC={"2438831049860777":"Việt Anh","1721213761771236":"Việt Anh","1340771911416054":"Thảo","187878951968758":"Thảo","1354614543145294":"Thảo"};
const ADF_PROD={LANDING:"Đơn trang bán hàng chưa gắn chiến dịch",INBOX:"Đơn chốt qua inbox (chưa chia sản phẩm)",AIBIO:"Tẩy lồng Aibio",TLG:"Tẩy lồng Ailla",TINHDAU:"Tinh dầu giặt sấy",LS:"Nước lau sàn",MUOI:"Xịt muỗi",RUOI:"Xịt ruồi",BTVN:"Bột tẩy vạn năng"};
/* Đọc tên chiến dịch: VA-TLAi-CD-… | DUAN-TD-CD-… | TĐ - TLAi - 23.9 - … | MESS - … (không ghi người: lấy theo tài khoản). */
function adfParse(name,account){
  const raw=String(name||""),n=raw.toUpperCase().replace(/Đ/g,"D"),tk=n.split(/[^A-Z0-9]+/).filter(Boolean);
  let owner="",rest=tk;
  if(tk[0]==="VA"||tk[0]==="VIETANH"){owner="Việt Anh";rest=tk.slice(1)}
  else if(tk[0]==="DUAN"||tk[0]==="DUAN1"){owner="Duẩn";rest=tk.slice(1)}
  else if(tk[0]==="TD"&&/^T[ĐD]\s*-\s/i.test(raw)){owner="Thảo";rest=tk.slice(1)}
  else if(tk[0]==="THAO"){owner="Thảo";rest=tk.slice(1)}
  else if(tk.includes("DUAN"))owner="Duẩn";
  if(!owner)owner=ADF_ACC[account]||"Chưa rõ người";
  const has=f=>rest.some(f);let prod="";
  /* TLAi gộp vào Aibio (chị Hoa 08/12): đơn của các chiến dịch này đến từ trang bán tẩy lồng Aibio */
  if(has(t=>t==="TLAI"||t.includes("AIBIO")))prod="AIBIO";else if(has(t=>t==="TLG"||t.startsWith("TLG")))prod="TLG";
  else if(has(t=>t==="TD"||t==="TINHDAU"))prod="TINHDAU";else if(has(t=>t==="LS"||t==="LAUSAN"))prod="LS";
  else if(has(t=>t==="XM"||t==="MUOI"))prod="MUOI";else if(has(t=>t==="XR"||t==="RUOI"))prod="RUOI";
  else if(has(t=>t==="BT"||t==="BTVN"))prod="BTVN";
  const typ=tk.includes("MESS")||/(^|[^A-Z])MESS([^A-Z]|$)/.test(n)?"Tin nhắn":"Chuyển đổi";
  return {owner,prod,typ};
}
function adfData(){
  const r=ADF.raw;if(!r||!r.days)return null;
  const keys=Object.keys(r.days).sort(),names={};
  keys.forEach(k=>(r.days[k].fb||[]).forEach(c=>{names[c.campaign_id]={name:c.campaign,account:c.account}}));
  const last=keys.filter(k=>(r.days[k].fb||[]).length||(r.days[k].pos||[]).length).pop()||keys[keys.length-1];
  return {days:r.days,keys,names,last,at:r.at,campPage:r.camp_page||{}};
}
const adfPeriod=(D,per)=>{
  const mo=D.last.slice(0,7);
  if(per==="m0")return D.keys.filter(k=>k.slice(0,7)===mo);
  if(per==="m1"){const t=new Date(+mo.slice(0,4),+mo.slice(5,7)-2,1),p=t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0");return D.keys.filter(k=>k.slice(0,7)===p)}
  if(per==="d7")return D.keys.filter(k=>k<=D.last).slice(-7);
  return D.keys.filter(k=>k===per);
};
/* Doanh số, đơn của quảng cáo TIN NHẮN: lấy theo số sale nhập trong file BÁO CÁO DIGITAL (web đọc lại mỗi sáng). Tin nhắn chốt qua inbox không mang mã chiến dịch nên Pancake không tách được. */
const adfSheetProd=id=>{id=String(id||"").toUpperCase();return id.startsWith("RUOI")?"RUOI":id.startsWith("MUOI")?"MUOI":id.startsWith("AIBIO")?"AIBIO":id.startsWith("TLG")?"TLG":/^(TD|TINH)/.test(id)?"TINHDAU":/^(LS|LAU)/.test(id)?"LS":""};
const ADF_PAGE_OWNER={"105017945992971":"Việt Anh","61585541043585":"Việt Anh","100089661122548":"Thảo","111142935203280":"Thảo","61592606507215":"Duẩn","61566319940808":"Duẩn","61577468900810":"Duẩn",
  /* chị Hoa 02/12: Gia dụng Aibio - Việt Anh; Dọn Nhà Hông Quạu, Tiệm giặt sấy Cô Bông - Duẩn; AiBio Xịt Muỗi Sinh Học - Thảo */
  "925493810657259":"Việt Anh","449533791571038":"Duẩn","1244792332050425":"Duẩn","1000268653179069":"Thảo"};
/* Tên nguồn đơn Pancake (ví dụ "Thảo-TLG-Aibio", "Việt Anh-Muỗi", "TLG Aibio Duẩn") -> người chạy */
/* Trang bán hàng mà tên nguồn đơn không ghi người (chị Hoa 02/12: "HOA test TLAi" là của Thảo) */
const ADF_LINK_OWNER={"giadungailla.online/bottaylonggiat_ailla":"Thảo"};
const adfLinkWho=n=>{n=String(n||"").toLowerCase();return /vi[eệ]t anh/.test(n)?"Việt Anh":/th[aả]o/.test(n)?"Thảo":/du[aẩ]n/.test(n)?"Duẩn":""};
/* page AILLA VIỆT NAM (111142935203280) là của Thảo; Ailla Việt Nam Store (105017945992971) là của Việt Anh (chị Hoa 09/11) */
/* Mã hàng trên POSCake -> sản phẩm, để chia doanh số đơn inbox (chị Hoa 08/12: quy về theo sản phẩm; tẩy lồng Ailla và Aibio khác nhau). Mã không có ở đây là "chưa chia sản phẩm". */
const ADF_MESS_PROD=Object.fromEntries(Object.entries({AIBIO:"TLG125",TLG:"TLG",TINHDAU:"TD TDSH TDST TDSX TDSXL TDSD TDSĐ TDGSH500 TDGST500 TDGSX500 TDGS1L",
  LS:"LSCD5KG LSCD2KG LS5CDSC LS5CDHH LSCDSC2KG LSCDHH2KG LS1LCDSC LS1LCDHH LS1SC",MUOI:"M300 XM530ML",RUOI:"R300 XR",BTVN:"BTVN BTVN250"}).flatMap(([p,L])=>L.split(" ").map(c=>[c,p])));
const adfMessProd=c=>ADF_MESS_PROD[String(c||"").toUpperCase().replace(/ /g,"")]||"INBOX";
const adfWho=n=>{n=String(n||"").toLowerCase();return /vi[eệ]t anh/.test(n)?"Việt Anh":/th[aả]o/.test(n)?"Thảo":/du[aẩ]n/.test(n)?"Duẩn":"Chưa rõ người"};
/* Người giữ TKQC, page chọn ở Marketing › Quản lý Kênh & TKQC (CEO duyệt 08/12): d.adsPT["tk:<tài khoản>" | "pg:<page>" | "tt:<TKQC TikTok>" | "ch:<kênh>" | "shop:<shop>"]=[{ai,tu,den}] (từng đợt quản lý).
   Trong đợt (có ghi ngày tiếp nhận "tu", tới "den" nếu đã dừng) số tính cho người Digital đó; ngoài đợt, đợt chưa ghi ngày, hoặc người được giao không thuộc Digital, giữ cách tính cũ (tên chiến dịch, ADF_ACC, ADF_PAGE_OWNER). */
const ADF_UID={u_va:"Việt Anh",u_thao:"Thảo",u_duan:"Duẩn"};
const adfPT=()=>{try{return D().adsPT||{}}catch(e){return {}}};
const adfNguoi=uid=>{if(ADF_UID[uid])return ADF_UID[uid];if(!uid||uid==="u_digital")return "";const u=(D().users||[]).find(x=>x.id===uid);return u&&u.role==="digital"?u.name:""};
const adfGiao=(key,day)=>{const e=(adfPT()[key]||[]).filter(x=>x.tu&&x.tu<=day&&(!x.den||day<=x.den)).sort((a,b)=>a.tu.localeCompare(b.tu)).pop();return e?adfNguoi(e.ai):""};
const adfPageWho=(page,day)=>adfGiao("pg:"+page,day)||ADF_PAGE_OWNER[page];
/* Người chạy quảng cáo trên các bảng: ba bạn đang chạy + ai được giao TKQC, page */
const adfPeople=()=>[...new Set(["Việt Anh","Thảo","Duẩn"].concat(Object.entries(adfPT()).filter(([k])=>/^(tk|pg):/.test(k)).flatMap(([,L])=>L.filter(e=>e.tu).map(e=>adfNguoi(e.ai)).filter(Boolean))))];
function adfSheetMess(){
  if(typeof adlLoad!=="function")return null;adlLoad();const S=adlData();if(!S)return null;
  return {mo:S.yr+"-"+String(S.mo).padStart(2,"0"),rows:S.B.filter(b=>b.fun==="Tin nhắn"&&b.m).map(b=>({who:b.who,prod:adfSheetProd(b.id),orders:b.m.orders||[],rev:b.m.rev||[]}))};
}
function adfAgg(D,days){
  /* MW, MO: doanh số, đơn đã gắn chiến dịch mà đi qua trang bán hàng (kể cả chiến dịch tên MESS), để phần "trang bán hàng chưa gắn chiến dịch" không cộng trùng (sửa 02/12) */
  const C={},US={},MW={},MO={};let unmatched=0,unOrders=0;
  const get=(id,w)=>{const key=w?id+"|"+w:id;return C[key]||(C[key]=Object.assign({id:key,spend:0,msgs:0,orders:0,rev:0},(()=>{const nm=D.names[id]||{};const p=adfParse(nm.name,nm.account);const pgo=ADF_PAGE_OWNER[(D.campPage||{})[id]];return {name:nm.name||"",account:nm.account||"",owner:w||(p.owner==="Chưa rõ người"&&pgo?pgo:p.owner),prod:p.prod,typ:p.typ}})()))};
  /* Tài khoản chiết khấu: tên chiến dịch không ghi người, chia theo số đối chiếu từng kỳ (adfCkChia); kỳ chưa đối chiếu để dòng "chờ đối chiếu" */
  const parts=(id,k)=>{const nm=D.names[id];if(!nm)return [["",1]];return adfCkChia(nm.account,k)||[[adfGiao("tk:"+nm.account,k),1]]};
  days.forEach(k=>{const d=D.days[k];if(!d)return;
    (d.fb||[]).forEach(c=>parts(c.campaign_id,k).forEach(([w,f])=>{const x=get(c.campaign_id,w);x.spend+=(c.spend||0)*adfCkTl(c.account,k)*f;/* tài khoản chiết khấu: tiền Ailla trả *//* Data: quảng cáo tin nhắn = số tin nhắn; quảng cáo chuyển đổi = số khách để lại thông tin (đăng ký hoàn tất) */x.msgs+=(x.typ==="Tin nhắn"?(c.messages||0):(c.leads!=null?c.leads:(c.messages||0)))*f}));
    (d.pos||[]).filter(p=>p.source!=="CSKH"/* đơn chăm sóc khách lẻ thuộc CRM, không tính doanh số Digital (chị Hoa 19/12) */).forEach(p=>{const od=(p.orders||0)-(p.canceled||0);/* don chot = tru don huy, giong Pancake */if(p.campaign_id&&D.names[p.campaign_id]){parts(p.campaign_id,k).forEach(([w,f])=>{const x=get(p.campaign_id,w);x.orders+=od*f;x.rev+=(p.revenue||0)*f;if(p.source==="Webcake Landing"){MW[x.owner]=(MW[x.owner]||0)+(p.revenue||0)*f;MO[x.owner]=(MO[x.owner]||0)+od*f}})}else{unmatched+=p.revenue||0;unOrders+=od;const sn=p.source||"(chưa rõ nguồn)";const u=US[sn]||(US[sn]={name:sn,orders:0,rev:0});u.orders+=od;u.rev+=p.revenue||0}});
  });
  const SH=adfSheetMess();
  /* Đơn inbox: đơn nguồn Facebook không mang mã chiến dịch tính cho người phụ trách page đó (ADF_PAGE_OWNER, chị Hoa chốt 02/12, mọi sản phẩm).
     Số đơn, doanh số lấy theo đơn (pos); chia sản phẩm theo tỷ lệ doanh số từng sản phẩm của page đó (fbp, một đơn nhiều sản phẩm nên không đếm đơn theo fbp). */
  let attRev=0,attOrd=0;
  days.forEach(k=>{const d=D.days[k]||{};if(!Array.isArray(d.fbp))return;const P={};
    (d.pos||[]).forEach(p=>{if(p.source!=="Facebook"||(p.campaign_id&&D.names[p.campaign_id]))return;const w=adfPageWho(p.page,k);if(!w)return;const t=P[w]||(P[w]={rev:0,od:0,pr:{}});t.rev+=p.revenue||0;t.od+=(p.orders||0)-(p.canceled||0)});
    d.fbp.forEach(r=>{const t=P[adfPageWho(r.page,k)];if(!t)return;const prod=adfMessProd(r.code);t.pr[prod]=(t.pr[prod]||0)+(r.revenue||0)});
    Object.entries(P).forEach(([w,t])=>{const tot=Object.values(t.pr).reduce((a,b)=>a+b,0),E=tot?Object.entries(t.pr):[["INBOX",1]];
      E.forEach(([prod,v])=>{const f=v/(tot||1),id="__mess_"+w+"_"+prod,x=C[id]||(C[id]={id,name:"Đơn inbox từ page của "+w+" (Pancake: nguồn Facebook, không mang mã chiến dịch)",account:"",owner:w,prod,typ:"Tin nhắn",spend:0,msgs:0,orders:0,rev:0});x.orders+=t.od*f;x.rev+=t.rev*f});
      attRev+=t.rev;attOrd+=t.od})});
  if(attRev||attOrd){unmatched=Math.max(0,unmatched-attRev);unOrders=Math.max(0,unOrders-attOrd);if(US.Facebook){US.Facebook.rev=Math.max(0,US.Facebook.rev-attRev);US.Facebook.orders=Math.max(0,US.Facebook.orders-attOrd);if(!US.Facebook.rev&&!US.Facebook.orders)delete US.Facebook}}
  if(SH)days.forEach(k=>{if(Array.isArray((D.days[k]||{}).fbp))return;if(k.slice(0,7)!==SH.mo)return;const di=+k.slice(8)-1;SH.rows.forEach(r=>{const o=r.orders[di]||0,v=r.rev[di]||0;if(!o&&!v)return;const id="__sheet_"+r.who+"_"+r.prod;const x=C[id]||(C[id]={id,name:"Doanh số tin nhắn theo báo cáo Sheet ("+(ADF_PROD[r.prod]||"chưa rõ sản phẩm")+")",account:"",owner:r.who,prod:r.prod,typ:"Tin nhắn",spend:0,msgs:0,orders:0,rev:0});x.orders+=o;x.rev+=v})});
  /* Đơn từ trang bán hàng không mang mã chiến dịch: Pancake vẫn biết trang đó của ai (tên nguồn đơn). Phần chênh giữa doanh số theo trang và doanh số đã gắn chiến dịch của người đó được tính cho người đó. */
  const LW={},LO={};days.forEach(k=>((D.days[k]||{}).link||[]).forEach(l=>{const w=ADF_LINK_OWNER[l.link]||adfLinkWho(l.name);if(!w)return;LW[w]=(LW[w]||0)+(l.revenue||0);LO[w]=(LO[w]||0)+Math.max(0,(l.orders||0)-(l.canceled||0))}));
  let landRev=0,landOrd=0;
  Object.keys(LW).forEach(w=>{const rv=Math.max(0,LW[w]-(MW[w]||0)),od=Math.max(0,LO[w]-(MO[w]||0));if(!rv&&!od)return;const id="__land_"+w;C[id]={id,name:"Đơn trang bán hàng chưa gắn chiến dịch (theo tên nguồn đơn của "+w+")",account:"",owner:w,prod:"LANDING",typ:"Chuyển đổi",spend:0,msgs:0,orders:od,rev:rv};landRev+=rv;landOrd+=od});
  if(landRev||landOrd){unmatched=Math.max(0,unmatched-landRev);unOrders=Math.max(0,unOrders-landOrd);const W=US["Webcake Landing"];if(W){W.rev=Math.max(0,W.rev-landRev);W.orders=Math.max(0,W.orders-landOrd);if(!W.rev&&!W.orders)delete US["Webcake Landing"]}}
  const links={};days.forEach(k=>((D.days[k]||{}).link||[]).forEach(l=>{const key=l.name||"(trang chưa có tên)";const t=links[key]||(links[key]={name:key,orders:0,rev:0});t.orders+=l.orders||0;t.rev+=l.revenue||0}));
  return {C:Object.values(C),unmatched,unOrders,unSrc:Object.values(US).sort((a,b)=>b.rev-a.rev),links:Object.values(links).sort((a,b)=>b.rev-a.rev)};
}
/* Doanh số từng người theo NGUỒN ĐƠN (chị Hoa chốt 09/12, khớp Pancake): đơn trang bán hàng tính cho người có tên trên trang (tên nguồn đơn);
   đơn nguồn Facebook (đơn mess) tính cho người phụ trách page (adsPT theo đợt tiếp nhận, rồi ADF_PAGE_OWNER). Nguồn khác, chưa gán được ai: "Chưa rõ người".
   rev = doanh số xác nhận; real = doanh số thực (delivered_rev, đã không gồm hoàn, không trừ thêm). Chi QC, chỉ số chiến dịch giữ theo adfAgg.
   tam = true khi có ngày chưa tới mùng 10 tháng sau (đơn chưa phát hết, hoàn chưa lên trạng thái). */
function adfNguon(D,days){
  const P={},td=iso(new Date());let tam=false,tR=0,tO=0,tD=0,aR=0,aO=0,aD=0;
  const add=(w,r,o,d)=>{const x=P[w]||(P[w]={rev:0,orders:0,real:0});x.rev+=r;x.orders+=o;x.real+=d;aR+=r;aO+=o;aD+=d};
  days.forEach(k=>{const d=D.days[k]||{};
    const y=+k.slice(0,4),m=+k.slice(5,7),fin=iso(new Date(m===12?y+1:y,m===12?0:m,10));if(td<fin)tam=true;
    (d.link||[]).forEach(l=>{const w=ADF_LINK_OWNER[l.link]||adfLinkWho(l.name);if(w)add(w,l.revenue||0,Math.max(0,(l.orders||0)-(l.canceled||0)),l.delivered_rev||0)});
    (d.pos||[]).forEach(p=>{tR+=p.revenue||0;tO+=Math.max(0,(p.orders||0)-(p.canceled||0));tD+=p.delivered_rev||0;
      if(p.source!=="Facebook")return;const w=adfPageWho(p.page,k);if(w)add(w,p.revenue||0,Math.max(0,(p.orders||0)-(p.canceled||0)),p.delivered_rev||0)})});
  P["Chưa rõ người"]={rev:Math.max(0,tR-aR),orders:Math.max(0,tO-aO),real:Math.max(0,tD-aD)};
  return {by:P,tam,tot:{rev:tR,orders:tO,real:tD}}}
const adfSum=L=>{const s=L.reduce((a,x)=>({spend:a.spend+x.spend,msgs:a.msgs+x.msgs,orders:a.orders+x.orders,rev:a.rev+x.rev}),{spend:0,msgs:0,orders:0,rev:0});
  return Object.assign(s,{giaMsg:s.msgs?s.spend/s.msgs:0,cpo:s.orders?s.spend/s.orders:0,pct:s.rev?s.spend*1.1/s.rev:0,roas:s.spend?s.rev/s.spend:0})};
/* Tổng quan Digital: số tự động theo kỳ chị chọn ở thanh trên (PERIOD). Trả về null nếu chưa có số tự động. */
const adfPartial=(D,from,to)=>from<D.keys[0]?`<div class="note">Số tự động mới có từ ngày ${vnd(D.keys[0])}, nên kỳ này chưa đủ từ ${vnd(from)}. Phần trước ngày đó chưa có.</div>`:"";
/* =====================================================================
   NHẬN ĐỊNH ĐẦU TRANG TỔNG QUAN DIGITAL (học cách báo cáo tuần 3 kênh Facebook trình bày)
   Tự sinh từ số liệu, không dùng AI: tiến độ so mục tiêu tháng và thời gian đã qua, dự báo cả tháng,
   chi phí và đơn tuần này so tuần trước, tỷ lệ hủy, cảnh báo khi số chưa đáng tin.
   ===================================================================== */
/* KẾ HOẠCH DIGITAL ADS T10 (+10%) - chị Hoa gửi 24/10: chỉ tiêu doanh thu, hạn mức ngân sách, trần % CP sau thuế (10%), CPO, ROAS từng người */
const ADF_PLAN={"2026-10":{"Việt Anh":{rev:910e6,budget:315e6,cap:0.346,cpo:56000,roas:2.9},"Thảo":{rev:365e6,budget:125e6,cap:0.342,cpo:54000,roas:2.92},"Duẩn":{rev:200e6,budget:68e6,cap:0.34,cpo:52000,roas:2.95},"Tổng":{rev:1512e6,budget:525e6,cap:0.347,cpo:54600,roas:2.9}}};
const adfPlan=mo=>{let d=null;try{d=(D().adsPlan||{})[mo]}catch(e){}return d||ADF_PLAN[mo]||null};
/* Trần % chi phí quảng cáo (CEO chốt 08/12: bỏ số đặt cứng, nhập ở "Đặt mục tiêu tháng"; lưu d.qcTran[tháng]={fb,tts,spe}).
   Facebook: từng bạn theo trần Digital nhập cho bạn đó, rồi tới trần Facebook của tháng; dòng cả kênh theo trần Facebook, rồi dòng Tổng của Digital. Chưa nhập: 35%, riêng TikTok 30% (CEO 08/12).
   TikTok chưa nhập tháng này thì theo tháng gần nhất (như trang Mục tiêu chi phí TikTok). Kênh khác theo ngưỡng chung. */
const ADS_TRAN=0.35,ADS_TRAN_TTS=0.3,adsTranThang=mo=>{try{return (D().qcTran||{})[mo]||{}}catch(e){return {}}},adsCapTxt=c=>String(+(c*100).toFixed(1)).replace(".",",")+"%";
const adsCap=(mo,who)=>{const P=adfPlan(mo)||{},fb=adsTranThang(mo).fb;return who&&who!=="Tổng"?((P[who]||{}).cap||fb||ADS_TRAN):(fb||(P["Tổng"]||{}).cap||ADS_TRAN)};
function adsTranKenh(k,mo){
  mo=mo||PERIOD.to.slice(0,7);
  if(k==="fb")return adsCap(mo);
  if(k==="tts"){let A={};try{A=D().qcTran||{}}catch(e){}const m=Object.keys(A).filter(x=>x<=mo&&A[x].tts).sort().pop();return m?A[m].tts:ADS_TRAN_TTS}
  if(k==="spe")return adsTranThang(mo).spe||ADS_TRAN;
  return typeof scQcMax==="function"?scQcMax():0.38}
/* CEO 08/12: trần TikTok tính trên tiền quảng cáo TRƯỚC thuế (số ads trên web là sau thuế). Facebook, Shopee giữ như cũ. */
const adsSo=(k,ads)=>k==="tts"?(+ads||0)/(1+TT_ADS_VAT):ads,adsThue=k=>k==="tts"?" (trước thuế)":"";
const adfCanPlan=()=>{try{if(typeof ktXem==="function"&&ktXem(ME))return false;return ME.role==="admin"||can(ME,"kehoach.duyet")||can(ME,"viec.giao")}catch(e){return false}};
/* 08/12 CEO: CEO và Lead nhập mục tiêu tháng (adfCanPlan); nhân sự mở cùng bảng đó để xem */
const ADP={modal:null};
const adfHasPlan=mo=>{try{return !!((D().adsPlan||{})[mo]||(D().adsTargets||{})[mo])}catch(e){return false}};
const ADF_TARGET_DEFAULT=Object.fromEntries(Object.entries(ADF_PLAN).map(([m,p])=>[m,{"Việt Anh":p["Việt Anh"].rev,"Thảo":p["Thảo"].rev,"Duẩn":p["Duẩn"].rev}]));
function adfCampOwner(D,id,day){const nm=D.names[id];if(!nm)return "";const g=adfGiao("tk:"+nm.account,day);if(g)return g;const p=adfParse(nm.name,nm.account),pg=ADF_PAGE_OWNER[(D.campPage||{})[id]];return p.owner==="Chưa rõ người"&&pg?pg:p.owner}
/* Mục tiêu khác trong tháng (đẩy sản phẩm, hạng mục mới…), lưu ở adsPlan[tháng].other để cuối tháng làm báo cáo */
const ADP_K={sp:"Đẩy sản phẩm",moi:"Hạng mục mới",khac:"Khác"},ADP_ST=["Đang làm","Đạt","Chưa đạt"];
const adpSps=()=>Object.entries(ADF_PROD).filter(([k])=>k!=="LANDING"&&k!=="INBOX");
const adpNum=x=>{const n=parseFloat(String(x).replace(",","."));return isFinite(n)?n:null};
/* Ô tiền: nhập và hiện đủ số đồng, có dấu chấm ngăn hàng nghìn */
const ADP_TIEN=["rev","budget","cpo"],adpFmt=v=>String(v==null?"":v).replace(/\D/g,"").replace(/^0+(?=\d)/,"").replace(/\B(?=(\d{3})+(?!\d))/g,"."),adpDong=x=>{const s=String(x).replace(/\D/g,"");return s?+s:null},adpVnd=v=>(adpFmt(Math.round(v))||"0")+"đ";
function adpGo(t){const dau=t.value.slice(0,t.selectionStart==null?t.value.length:t.selectionStart).replace(/\D/g,"").length,v=adpFmt(t.value);if(v===t.value)return;t.value=v;let i=0,n=0;while(i<v.length&&n<dau){if(v[i]!==".")n++;i++}try{t.setSelectionRange(i,i)}catch(e){}}
const adpOpt=(L,v)=>L.map(([k,t])=>`<option value="${esc(k)}"${k===v?" selected":""}>${esc(t)}</option>`).join("");
function adfPlanModal(mo){const M=ADP.modal;if(!M||M.mo!==mo)return "";const P=M.v,OWn=adfPeople().concat("Tổng"),set=adfCanPlan();
  const val=(w,f)=>{const t=M.typed[w+"|"+f];if(t!=null)return t;const x=(P[w]||{})[f];if(x==null||x===""||x===0)return "";return ADP_TIEN.includes(f)?adpFmt(Math.round(x)):f==="cap"?Math.round(x*1000)/10:x};
  const inp=(w,f)=>!set?(val(w,f)===""?"—":esc(ADP_TIEN.includes(f)?val(w,f):String(val(w,f)).replace(".",",")+(f==="cap"?"%":""))):`<input class="adp-in" data-adpf="${w}|${f}" value="${esc(val(w,f))}" inputmode="decimal">`;
  const fld=(i,f,v,ph)=>!set?esc(v||"—"):`<input class="adp-tx" data-adpo="${i}|${f}" value="${esc(v||"")}" placeholder="${ph}">`,sel=(i,f,L,v)=>!set?esc((L.find(x=>x[0]===v)||[v,v])[1]||"—"):`<select class="adp-tx" data-adpo="${i}|${f}">${adpOpt(L,v)}</select>`;
  const rows=P.other.map((o,i)=>`<tr><td>${ADP_K[o.k]}</td><td>${sel(i,"who",["Cả nhóm"].concat(adfPeople()).map(w=>[w,w]),o.who)}</td><td>${o.k==="sp"?sel(i,"sp",adpSps(),o.sp):fld(i,"name",o.name,o.k==="moi"?"hạng mục cần triển khai":"nội dung mục tiêu")}</td><td>${fld(i,"num",o.num,o.k==="sp"?"doanh số, VNĐ":"nếu có")}</td><td>${fld(i,"note",o.note,"hạn, cách làm…")}</td>${set?`<td><button class="btn" data-adp-act="del" data-i="${i}" title="Xóa dòng">×</button></td>`:""}</tr>`).join("");
  return `<style>.adp-ov .adp-md{max-width:980px;width:calc(100% - 24px);max-height:92vh;overflow:auto}.adp-sc{overflow-x:auto}.adp-md h4{margin:14px 0 6px}.adp-o{width:100%;min-width:720px}.adp-o td{padding:4px}.adp-add{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}</style>
  <div class="adp-ov"><div class="adp-md" id="adp-md"><h3>Mục tiêu tháng ${mo.slice(5)}/${mo.slice(0,4)}</h3>
  ${set||adfHasPlan(mo)?"":`<div class="note">Tháng này chưa nhập mục tiêu, số đang hiện (nếu có) là số tạm.</div>`}
  <h4>1. Doanh số và chi phí quảng cáo</h4>
  <div class="adp-sc"><table class="adp-t"><thead><tr><th>Người</th><th>Doanh số mục tiêu<br><small>(VNĐ)</small></th><th>Chi quảng cáo mục tiêu<br><small>(VNĐ)</small></th><th>Trần % chi phí sau thuế<br><small>(%)</small></th><th>Chi phí mỗi đơn tối đa<br><small>(VNĐ)</small></th><th>ROAS tối thiểu</th></tr></thead><tbody>${OWn.map(w=>`<tr><td><b>${w==="Tổng"?"Cả nhóm":w}</b></td><td>${inp(w,"rev")}</td><td>${inp(w,"budget")}</td><td>${inp(w,"cap")}</td><td>${inp(w,"cpo")}</td><td>${inp(w,"roas")}</td></tr>`).join("")}</tbody></table></div>
  <p class="hint">Doanh số tính theo đơn đã xác nhận trong tháng. ${set?"Dòng Cả nhóm để trống thì web tự cộng.":""}</p>
  <h4>2. Mục tiêu khác</h4>
  ${rows?`<div class="adp-sc"><table class="adp-o"><thead><tr><th>Loại</th><th>Phụ trách</th><th>Nội dung</th><th>Con số cần đạt</th><th>Yêu cầu thêm</th>${set?"<th></th>":""}</tr></thead><tbody>${rows}</tbody></table></div>`:set?"":`<p class="hint">Chưa có.</p>`}
  ${set?`<div class="adp-add"><button class="btn" data-adp-act="add" data-k="sp">+ Đẩy sản phẩm</button><button class="btn" data-adp-act="add" data-k="moi">+ Triển khai hạng mục mới</button><button class="btn" data-adp-act="add" data-k="khac">+ Mục tiêu khác</button></div>`:""}
  <div class="adp-bt">${set?`<button class="btn pri" data-adp-act="save">Lưu</button>`:""}<button class="btn" data-adp-act="close">${set?"Hủy":"Đóng"}</button></div></div></div>`}
/* Bảng theo dõi mục tiêu khác trên Tổng quan: tiến độ đẩy sản phẩm tự tính theo doanh số cả tháng của sản phẩm đó */
function adpOtherCard(D,mo,days){const L=((adfPlan(mo)||{}).other)||[];if(!L.length)return "";const ed=adfCanPlan();
  const C=adfAgg(D,days).C,got=sp=>C.filter(x=>x.prod===sp).reduce((a,x)=>a+x.rev,0);
  const tien=o=>{if(!(o.k==="sp"&&o.target))return o.num?esc(o.num):"—";const g=got(o.sp),r=g/o.target;return `<div class="adq-gl"><div class="adq-bar"><i style="width:${Math.min(100,r*100)}%;background:#12a174"></i></div></div><div class="adq-sub">${Math.round(r*100)}% · ${adpVnd(g)} / ${adpVnd(o.target)}</div>`};
  return `<section class="card flush"><div class="card-h pad"><div><h2>Mục tiêu khác tháng ${mo.slice(5)}/${mo.slice(0,4)}</h2><span class="hint">đẩy sản phẩm: tính theo doanh số cả nhóm của sản phẩm đó</span></div></div><div class="tbl"><table><thead><tr><th>Loại</th><th>Phụ trách</th><th>Nội dung</th><th>Tiến độ</th><th>Tình trạng</th><th>Kết quả, lý do</th></tr></thead><tbody>${L.map(o=>`<tr><td>${ADP_K[o.k]||""}</td><td>${esc(o.who)}</td><td style="white-space:normal"><b>${esc(o.name)}</b>${o.note?`<div class="adq-sub">${esc(o.note)}</div>`:""}</td><td class="adq-prg">${tien(o)}</td><td>${ed?`<select class="adp-tx" data-adpr="${mo}|${o.id}|st">${adpOpt(ADP_ST.map(x=>[x,x]),o.st)}</select>`:esc(o.st)}</td><td style="min-width:200px;white-space:normal">${ed?`<input class="adp-tx" data-adpr="${mo}|${o.id}|kq" value="${esc(o.kq||"")}" placeholder="ghi khi chốt tháng">`:esc(o.kq||"—")}</td></tr>`).join("")}</tbody></table></div></section>`}
if(!window.__adpBound){window.__adpBound=1;
  const keep=e=>{const t=e.target,M=ADP.modal;if(!M||!t||!t.dataset)return;
    if((t.dataset.adpf&&ADP_TIEN.includes(t.dataset.adpf.split("|")[1]))||(t.dataset.adpo&&t.dataset.adpo.endsWith("|num")&&(M.v.other[+t.dataset.adpo.split("|")[0]]||{}).k==="sp"))adpGo(t);if(t.dataset.adpf)M.typed[t.dataset.adpf]=t.value;if(t.dataset.adpo){const [i,f]=t.dataset.adpo.split("|");if(M.v.other[i])M.v.other[i][f]=t.value}};
  document.addEventListener("input",keep);
  document.addEventListener("change",e=>{keep(e);const t=e.target;if(!t||!t.dataset||!t.dataset.adpr||!adfCanPlan())return;const [mo,id,f]=t.dataset.adpr.split("|"),v=t.value;
    DB.mutate(ME.name,`cập nhật mục tiêu khác tháng ${mo}`,d=>{const o=((((d.adsPlan||{})[mo]||{}).other)||[]).find(x=>x.id===id);if(o)o[f]=v});toast("Đã lưu")});
  document.addEventListener("click",e=>{const b=e.target&&e.target.closest?e.target.closest("[data-adp-act]"):null;if(!b)return;const act=b.dataset.adpAct;if(act!=="open"&&act!=="close"&&!adfCanPlan())return;
  if(act==="open"){const mo=b.dataset.adpmo,v=JSON.parse(JSON.stringify(adfPlan(mo)||{})),tg=((D().adsTargets||{})[mo])||{};Object.keys(tg).forEach(w=>{(v[w]=v[w]||{}).rev=tg[w]});if(Object.keys(tg).length&&v["Tổng"])delete v["Tổng"].rev;v.other=v.other||[];v.other.forEach(o=>{if(o.k==="sp")o.num=o.target?adpFmt(o.target):""});ADP.modal={mo,v,typed:{}};renderMain()}
  else if(act==="close"){ADP.modal=null;renderMain()}
  else if(act==="add"){if(!ADP.modal)return;const k=b.dataset.k;ADP.modal.v.other.push({id:"m"+Date.now().toString(36),k,who:"Cả nhóm",sp:k==="sp"?adpSps()[0][0]:"",name:"",num:"",note:"",st:"Đang làm",kq:""});renderMain()}
  else if(act==="del"){if(!ADP.modal)return;ADP.modal.v.other.splice(+b.dataset.i,1);renderMain()}
  else if(act==="save"){const M=ADP.modal;if(!M)return;const root=document.getElementById("adp-md"),P={};
    root.querySelectorAll("[data-adpf]").forEach(i=>{const [w,f]=i.dataset.adpf.split("|"),tien=ADP_TIEN.includes(f),n=tien?adpDong(i.value):adpNum(i.value);if(n==null)return;(P[w]=P[w]||{})[f]=f==="cap"?n/100:n});
    if(Object.values(P).some(x=>["rev","budget"].some(f=>x[f]>0&&x[f]<1e5)||(x.cpo>0&&x.cpo<1000))){toast("Số tiền nhỏ bất thường: nhập đủ số đồng, ví dụ 750.000.000");return}
    const PL=adfPeople();if(!PL.some(w=>P[w]&&P[w].rev)){toast("Nhập doanh số mục tiêu của ít nhất một người");return}
    const other=[];for(const o of M.v.other){const x=Object.assign({},o);if(x.k==="sp"){x.name=ADF_PROD[x.sp]||x.sp;const s=String(x.num||"").trim(),n=adpDong(s);if(s&&(n==null||n<1e5)){toast("Con số cần đạt của "+x.name+" phải là số tiền đủ số đồng");return}x.target=n||0;x.num=n?adpFmt(n):""}else if(!String(x.name||"").trim()){toast("Có dòng mục tiêu khác chưa ghi nội dung");return}other.push(x)}
    const T=P["Tổng"]=P["Tổng"]||{};const sm=f=>PL.reduce((a,w)=>a+((P[w]||{})[f]||0),0);if(!T.rev)T.rev=sm("rev");if(!T.budget)T.budget=sm("budget");
    PL.forEach(w=>{P[w]=Object.assign({rev:0,budget:0,cpo:0,roas:0},P[w]);if(!P[w].cap)P[w].cap=adsTranThang(M.mo).fb||ADS_TRAN});
    const wavg=f=>{const L=PL.filter(w=>P[w][f]),r=L.reduce((a,w)=>a+P[w].rev,0);return r?L.reduce((a,w)=>a+P[w][f]*P[w].rev,0)/r:0};if(!T.cap)T.cap=wavg("cap")||adsTranThang(M.mo).fb||ADS_TRAN;if(!T.cpo)T.cpo=Math.round(wavg("cpo"));if(!T.roas)T.roas=Math.round(wavg("roas")*100)/100;
    P.other=other;
    /* trang Hiệu quả Ads cũng giữ mục tiêu doanh số (adsTargets): ghi cùng một số để hai nơi không lệch */
    DB.mutate(ME.name,`đặt mục tiêu tháng ${M.mo}`,d=>{d.adsPlan=d.adsPlan||{};d.adsPlan[M.mo]=P;d.adsTargets=d.adsTargets||{};const t=d.adsTargets[M.mo]=d.adsTargets[M.mo]||{};PL.forEach(w=>{if(P[w].rev)t[w]=P[w].rev;else delete t[w]})});toast("Đã lưu mục tiêu tháng");ADP.modal=null;renderMain()}})}
function adfInsights(D){
  adfInsights.items=[];adfInsights.head=null;/* Tổng quan Digital (CEO 07/12) đọc lại các ý dạng danh sách */
  const OW=adfPeople(),cur=PERIOD.to.slice(0,7),mo=D.keys.some(k=>k.slice(0,7)===cur)&&cur<=D.last.slice(0,7)?cur:D.last.slice(0,7);
  const N=new Date(+mo.slice(0,4),+mo.slice(5,7),0).getDate(),isLast=mo===D.last.slice(0,7);
  const keys=D.keys.filter(k=>k.slice(0,7)===mo&&k<=D.last),lastDay=keys.length?+keys[keys.length-1].slice(8):0,done=isLast?lastDay-1:N;
  const early=keys.length<4||done<3;
  const full=keys.filter(k=>+k.slice(8)<=done),per={};
  keys.forEach(k=>{const g=adfAgg(D,[k]),o={spend:0,rev:0,ord:0,unm:g.unmatched,unmO:g.unOrders,by:{}};OW.forEach(w=>o.by[w]={spend:0,rev:0,ord:0});g.C.forEach(x=>{o.spend+=x.spend;o.rev+=x.rev;o.ord+=x.orders;const b=o.by[x.owner];if(b){b.spend+=x.spend;b.rev+=x.rev;b.ord+=x.orders}});per[k]=o});
  const sm=(L,f)=>L.reduce((a,k)=>a+f(per[k]),0),av=(L,f)=>L.length?sm(L,f)/L.length:0,win=full.slice(-7),prev=full.slice(-14,-7),left=Math.max(0,N-done);
  const timePct=done/N,fmt=v=>money(Math.round(v)),pc1=v=>(v*100).toFixed(0)+"%",day=k=>+k.slice(8)+"/"+(+k.slice(5,7));
  const rows=OW.concat(["Tổng"]).map(w=>{const tg=w==="Tổng"?((adfPlan(mo)||{})["Tổng"]||{}).rev||OW.reduce((a,x)=>a+adfTarget(x,mo),0):adfTarget(w,mo),f=w==="Tổng"?(p=>p.rev):(p=>p.by[w].rev),rev=sm(keys,f),revFull=sm(full,f),pace=av(win,f),fc=revFull+pace*left,need=left?Math.max(0,tg-rev)/left:0;return {w,tg,rev,pace,fc,need,pct:tg?rev/tg:0,fpct:tg?fc/tg:0}});
  const T=rows[rows.length-1],items=[];
  const it=(lv,t,b,todo)=>{adfInsights.items.push({lv,t,b,todo});return `<div class="adf-it ${lv}"><b>${t}</b><div>${b}</div>${todo?`<div class="adf-todo"><b>Việc cần làm:</b> ${todo}</div>`:""}</div>`};
  /* Đầu tháng chưa đủ ngày để nhận định: vẫn hiện nút nhập mục tiêu và tiến độ từng người so mục tiêu (chị Hoa 02/12). */
  if(early){const mm=mo.slice(5)+"/"+mo.slice(0,4),has=adfHasPlan(mo),pt=lastDay/N;
    return `<section class="card adf-ins"><div class="card-h"><h2>Tiến độ mục tiêu tháng ${mm}</h2><button class="btn pri" data-adp-act="open" data-adpmo="${mo}" style="margin-left:auto">${adfCanPlan()?"Nhập":"Xem"} mục tiêu tháng</button><span class="hint">số tới ngày ${day(keys[keys.length-1])} · đã qua ${pc1(pt)} thời gian</span></div>
    ${has?"":`<div class="note">Chưa nhập mục tiêu tháng ${mm}. Cột Mục tiêu đang tạm lấy số gần nhất.</div>`}
    <div class="tbl"><table><thead><tr><th>Nhân sự</th><th class="n">Doanh số</th><th class="n">Mục tiêu</th><th class="n">% đạt</th><th class="n">Còn thiếu</th><th class="n">Cần mỗi ngày</th></tr></thead><tbody>${rows.map(r=>`<tr${r.w==="Tổng"?' class="tot"':""}><td><b>${esc(r.w)}</b></td><td class="n">${fmt(r.rev)}</td><td class="n">${r.tg?fmt(r.tg):"—"}</td><td class="n">${r.tg?pc1(r.pct):"—"}</td><td class="n">${r.tg?fmt(Math.max(0,r.tg-r.rev)):"—"}</td><td class="n">${r.tg?fmt(Math.max(0,r.tg-r.rev)/Math.max(1,N-lastDay)):"—"}</td></tr>`).join("")}</tbody></table></div>
    <p class="hint">Dự báo và cảnh báo hiện sau khi tháng có đủ 4 ngày số.</p>${adfPlanModal(mo)}</section>`}
  /* 1b) chi phí so với kế hoạch: hạn mức ngân sách, trần % CP sau thuế, CPO, ROAS */
  const PL=adfPlan(mo),planRows=PL?OW.concat(["Tổng"]).map(w=>{const pl=PL[w],f=w==="Tổng"?(p=>p.spend):(p=>p.by[w].spend),r=w==="Tổng"?(p=>p.rev):(p=>p.by[w].rev),o=w==="Tổng"?(p=>p.ord):(p=>p.by[w].ord),sp=sm(keys,f),spF=sm(full,f),spFc=spF+av(win,f)*left,rv=sm(keys,r),od=sm(keys,o);return {w,pl:Object.assign({},pl,{cap:adsCap(mo,w)}),sp,spFc,rv,cp:rv?sp*1.1/rv:0,cpo:od?sp/od:0,roas:sp?rv/sp:0}}):[];
  planRows.slice(0,OW.length).forEach(q=>{const bad=[];if(q.cp>q.pl.cap+0.005)bad.push(`% chi phí sau thuế <b>${(q.cp*100).toFixed(1).replace(".",",")}%</b> (trần ${(q.pl.cap*100).toFixed(1).replace(".",",")}%)`);if(q.pl.cpo&&q.cpo>q.pl.cpo*1.03)bad.push(`chi phí mỗi đơn <b>${Math.round(q.cpo/1000)}k</b> (mục tiêu ≤${Math.round(q.pl.cpo/1000)}k)`);if(q.roas&&q.pl.roas&&q.roas<q.pl.roas-0.1)bad.push(`ROAS <b>${q.roas.toFixed(2).replace(".",",")}</b> (mục tiêu ≥${q.pl.roas.toFixed(2).replace(".",",")})`);
    if(bad.length)items.push(it(q.cp>q.pl.cap+0.05?"r":"a",`${esc(q.w)}: chỉ tiêu hiệu quả chưa đạt kế hoạch`,"So với kế hoạch tháng: "+bad.join("; ")+". (Doanh số chỉ tính phần gắn được vào chiến dịch nên tỷ lệ có thể cao hơn thực tế vài điểm.)",`${esc(q.w)} rà lại các chiến dịch chi nhiều mà ít đơn, tắt chiến dịch kém trước khi tăng ngân sách.`));
    if(q.pl.budget&&q.spFc>q.pl.budget*1.05)items.push(it("a",`${esc(q.w)}: đang chi vượt hạn mức`,`Đã chi ${fmt(q.sp)}, dự báo cả tháng ${fmt(q.spFc)} trên hạn mức ${fmt(q.pl.budget)}.`,"CEO duyệt có tăng hạn mức không, hoặc giảm ngân sách ngày. Không tự ý tăng tiền trên tài khoản quảng cáo."))});
  /* 1c) cắt lỗ: chiến dịch chi từ 150k trong ngày mà không ra data/đơn (nguyên tắc trong kế hoạch tháng 10) */
  const lastFull=full[full.length-1],cl=[];
  if(lastFull)((D.days[lastFull]||{}).fb||[]).forEach(c=>{if((c.spend||0)<150000)return;const nm=(D.names[c.campaign_id]||{}).name||c.campaign||c.campaign_id,pr=adfParse(nm,c.account),ords=((D.days[lastFull]||{}).pos||[]).filter(p=>p.campaign_id===c.campaign_id).reduce((a,p)=>a+(p.orders||0),0),res=pr.typ==="Tin nhắn"?(c.messages||0):(c.leads!=null?c.leads:(c.messages||0));if(!res&&!ords)cl.push({nm,owner:adfCampOwner(D,c.campaign_id,lastFull)||pr.owner,sp:c.spend})});
  cl.sort((a,b)=>b.sp-a.sp);
  if(cl.length)items.push(it("r",`${cl.length} chiến dịch chi từ 150k mà không ra data hoặc đơn (ngày ${day(lastFull)})`,cl.slice(0,8).map(x=>`<div>• <span class="mono">${esc(x.nm)}</span> (${esc(x.owner)}) chi ${fmt(x.sp)}</div>`).join("")+(cl.length>8?`<div>… và ${cl.length-8} chiến dịch nữa</div>`:""),"Đưa vào danh sách tắt, CEO duyệt lúc 8h30 theo nguyên tắc cắt lỗ của kế hoạch tháng."));
  /* 1) chi phí và đơn tuần này so tuần trước */
  if(win.length>=5&&prev.length>=5){
    const s1=av(win,p=>p.spend),s0=av(prev,p=>p.spend),o1=av(win,p=>p.ord),o0=av(prev,p=>p.ord),sc=s0?s1/s0-1:0,oc=o0?o1/o0-1:0,r1=sm(win,p=>p.spend)?sm(win,p=>p.rev)/sm(win,p=>p.spend):0,r0=sm(prev,p=>p.spend)?sm(prev,p=>p.rev)/sm(prev,p=>p.spend):0;
    const txt=`Mỗi ngày chi <b>${fmt(s1)}</b> (tuần trước ${fmt(s0)}, ${sc>=0?"tăng":"giảm"} ${Math.abs(sc*100).toFixed(0)}%), đơn <b>${Math.round(o1)}</b>/ngày (tuần trước ${Math.round(o0)}, ${oc>=0?"tăng":"giảm"} ${Math.abs(oc*100).toFixed(0)}%), doanh số trên mỗi đồng chi ${r1.toFixed(2).replace(".",",")} (tuần trước ${r0.toFixed(2).replace(".",",")}).`;
    if(sc<=-0.1&&oc<0&&Math.abs(oc-sc)<=0.08)items.push(it("r","Chi quảng cáo giảm, đơn giảm theo",txt+" Hai số giảm gần bằng nhau nên <b>không phải quảng cáo kém đi, mà là chi ít đi</b>.","Quyết định có nâng ngân sách ngày lại không, hoặc chốt mục tiêu thực tế cho phần còn lại của tháng."));
    else if(sc>=0.1&&oc<sc-0.1)items.push(it("a","Chi tăng nhưng đơn tăng ít hơn",txt+" Chi tăng nhiều hơn đơn nên hiệu quả đang giảm.","Người chạy rà lại chiến dịch mới tăng ngân sách, tắt chiến dịch chi nhiều mà ít đơn."));
    else if(sc>=0.1&&oc>=sc-0.1)items.push(it("g","Chi tăng và đơn tăng theo",txt,""));
    else items.push(it("g","Chi quảng cáo và đơn ổn định so tuần trước",txt,""));
  }
  /* 2) từng người so mục tiêu */
  rows.slice(0,OW.length).forEach(r=>{if(!r.tg)return;const k=r.pace?r.need/r.pace:0;
    if(r.fpct<0.85)items.push(it(r.fpct<0.6?"r":"a",`${esc(r.w)}: dự báo chỉ đạt ${pc1(r.fpct)} mục tiêu`,`Đã được ${fmt(r.rev)} trên mục tiêu ${fmt(r.tg)} (${pc1(r.pct)}), trong khi đã qua ${pc1(timePct)} thời gian. Nhịp 7 ngày qua ${fmt(r.pace)}/ngày, còn thiếu ${fmt(Math.max(0,r.tg-r.rev))} trong ${left} ngày, cần ${fmt(r.need)}/ngày${k?` (gấp ${k.toFixed(1).replace(".",",")} lần nhịp hiện tại)`:""}.`,`${esc(r.w)} và quản lý chốt lại mục tiêu thực tế cho phần còn lại của tháng.`));
    else if(r.fpct>=1)items.push(it("g",`${esc(r.w)}: đang đi đúng nhịp, dự báo đạt ${pc1(r.fpct)} mục tiêu`,`Đã được ${fmt(r.rev)} trên mục tiêu ${fmt(r.tg)} (${pc1(r.pct)}). Nhịp 7 ngày qua ${fmt(r.pace)}/ngày, đủ vượt mục tiêu.`,""))});
  /* 3) tỷ lệ hủy (bỏ 2 ngày cuối vì sale chưa gọi hết đơn mới) */
  const cx=full.slice(0,Math.max(0,full.length-2)),cw=cx.slice(-7),cp=cx.slice(-14,-7);
  const cancel=L=>{let o=0,c=0;const by={};L.forEach(k=>((D.days[k]||{}).pos||[]).forEach(p=>{o+=p.orders||0;c+=p.canceled||0;const w=p.campaign_id?adfCampOwner(D,p.campaign_id,k):"";if(OW.includes(w)){const b=by[w]||(by[w]={o:0,c:0});b.o+=p.orders||0;b.c+=p.canceled||0}}));return {o,c,r:o?c/o:0,by}};
  if(cw.length>=4){const a=cancel(cw),b=cp.length>=4?cancel(cp):null,bad=OW.filter(w=>a.by[w]&&a.by[w].o>=40&&a.by[w].c/a.by[w].o>0.2).map(w=>`${esc(w)} ${pc1(a.by[w].c/a.by[w].o)}`);
    const txt=`${day(cw[0])}–${day(cw[cw.length-1])}: hủy <b>${(a.r*100).toFixed(1).replace(".",",")}%</b> (${a.c} hủy / ${a.o} đơn tạo)${b?`, tuần trước ${(b.r*100).toFixed(1).replace(".",",")}%`:""}. Mục tiêu ≤15%. Đã bỏ 2 ngày cuối vì sale chưa gọi hết đơn mới nên tỷ lệ hủy ngày gần nhất thấp giả.`;
    if(a.r>0.15)items.push(it(a.r>0.2?"r":"a","Tỷ lệ hủy đang vượt mục tiêu 15%",txt+(bad.length?" Người chạy có tỷ lệ hủy trên 20%: "+bad.join(", ")+".":""),"Team Sale rà lại khâu xác nhận đơn, nhất là các chiến dịch hủy nhiều."));
    else items.push(it("g","Tỷ lệ hủy đạt mục tiêu",txt+(bad.length?" Chỉ có "+bad.join(", ")+" vượt 20%.":""),""))}
  /* 4) số chưa đáng tin */
  const allSp=sm(keys,p=>p.spend),unm=sm(keys,p=>p.unm),rv=sm(keys,p=>p.rev),unS=allSp?(allSp-sm(keys,p=>OW.reduce((a,w)=>a+p.by[w].spend,0)))/allSp:0;
  if(rv+unm>0&&unm/(rv+unm)>0.12)items.push(it("a","Một phần doanh số chưa gắn được vào chiến dịch",`Tháng này có <b>${fmt(unm)}</b> (${pc1(unm/(rv+unm))} tổng doanh số Pancake) là đơn khách tự vào, chăm sóc hoặc đơn không mang mã chiến dịch. Không chia cho người nào nên doanh số từng người và ROAS có thể thấp hơn thực tế.`,"Nhắc sale chọn đúng nguồn đơn và Marketer khi chốt đơn."));
  if(unS>0.03)items.push(it("a","Có chiến dịch chưa biết của ai",`${pc1(unS)} chi phí tháng này nằm ở dòng "Chưa rõ người" (tên chiến dịch không ghi người, page chưa khai báo).`,"Mọi người đặt tên chiến dịch theo quy ước: VA-, DUAN-, TĐ - đứng đầu."));
  const gap=[];for(let d=1;d<=lastDay;d++){const k=mo+"-"+String(d).padStart(2,"0");if(!D.days[k]||!(D.days[k].fb||[]).length)gap.push(d)}
  if(gap.length)items.push(it("a","Có ngày chưa có số quảng cáo",`Thiếu số chi phí các ngày: ${gap.slice(0,8).join(", ")}${gap.length>8?"…":""}.`,"Kiểm tra lệnh kéo số mỗi sáng 8h trên máy chủ."));
  const age=(Date.now()-new Date(D.at).getTime())/3600000;if(age>36)items.push(it("r","Số liệu đã cũ",`Lần kéo số gần nhất cách đây ${Math.round(age)} giờ.`,"Kiểm tra lệnh kéo số mỗi sáng 8h trên máy chủ."));
  if(!PL)items.push(it("a","Chưa nhập mục tiêu tháng này","Chưa có hạn mức ngân sách, trần % chi phí, chi phí mỗi đơn và ROAS mục tiêu cho tháng này, nên chưa so được chi phí với kế hoạch.",adfCanPlan()?"Bấm Nhập mục tiêu tháng ở đầu khối này.":"Chờ người phụ trách nhập mục tiêu tháng."));
  const order={r:0,a:1,g:2};items.sort((x,y)=>order[(x.match(/adf-it (\w)/)||[])[1]]-order[(y.match(/adf-it (\w)/)||[])[1]]);
  /* kết luận một dòng */
  const lv=T.fpct>=1?"g":T.fpct>=0.85?"a":"r",head=T.fpct>=1?`Đang đi đúng nhịp: dự báo cả tháng đạt ${pc1(T.fpct)} mục tiêu`:T.fpct>=0.85?`Còn kịp nhưng phải tăng nhịp: dự báo đạt ${pc1(T.fpct)} mục tiêu`:`Đang chậm so mục tiêu: dự báo chỉ đạt ${pc1(T.fpct)}`;
  const mon=mo.slice(5)+"/"+mo.slice(0,4);
  adfInsights.head={lv,t:head,b:`Đã được ${fmt(T.rev)} / ${fmt(T.tg)} (${pc1(T.pct)}) sau ${done}/${N} ngày${left?` · cần ${fmt(T.need)} mỗi ngày còn lại`:""}`};
  return `<section class="card adf-ins"><div class="card-h"><h2>Nhận định tháng ${mon}</h2><button class="btn" data-adp-act="open" data-adpmo="${mo}" style="margin-left:auto">${adfCanPlan()?"Nhập":"Xem"} mục tiêu tháng</button><span class="hint">tự tính từ số liệu · số tới ngày ${day(keys[keys.length-1])}${isLast?" (ngày cuối chưa trọn nên chưa tính vào nhịp)":""}</span></div>
  <div class="adf-it ${lv} adf-head"><b>${head}</b><div>Doanh số Pancake gắn được vào chiến dịch <b>${fmt(T.rev)}</b> trên mục tiêu <b>${fmt(T.tg)}</b> (${pc1(T.pct)}), trong khi đã qua <b>${pc1(timePct)}</b> thời gian (${done}/${N} ngày). Giữ nhịp 7 ngày qua (${fmt(T.pace)}/ngày) thì cả tháng về khoảng <b>${fmt(T.fc)}</b>; để đủ mục tiêu cần <b>${fmt(T.need)}/ngày</b> trong ${left} ngày còn lại.</div></div>
  <div class="tbl"><table><thead><tr><th>Tiến độ tháng ${mon}</th><th class="n">Doanh số</th><th class="n">Mục tiêu</th><th class="n">% đạt</th><th class="n">Nhịp 7 ngày qua (mỗi ngày)</th><th class="n">Cần mỗi ngày</th><th class="n">Dự báo cả tháng</th><th class="n">% mục tiêu (dự báo)</th></tr></thead><tbody>${rows.map(r=>`<tr${r.w==="Tổng"?' class="tot"':""}><td><b>${esc(r.w)}</b></td><td class="n">${fmt(r.rev)}</td><td class="n">${r.tg?fmt(r.tg):"—"}</td><td class="n">${r.tg?pc1(r.pct):"—"}</td><td class="n">${fmt(r.pace)}</td><td class="n">${r.tg?fmt(r.need):"—"}</td><td class="n">${fmt(r.fc)}</td><td class="n"><b>${r.tg?pc1(r.fpct):"—"}</b></td></tr>`).join("")}</tbody></table></div>
  ${planRows.length?`<div class="tbl"><table><thead><tr><th>Chi phí so kế hoạch</th><th class="n">Đã chi</th><th class="n">Hạn mức tháng</th><th class="n">Dự báo chi cả tháng</th><th class="n">% chi phí sau thuế (trần)</th><th class="n">Chi phí mỗi đơn (mục tiêu)</th><th class="n">ROAS (mục tiêu)</th></tr></thead><tbody>${planRows.map(q=>{const bad=c=>c?' style="color:var(--red);font-weight:600"':"";return `<tr${q.w==="Tổng"?' class="tot"':""}><td><b>${esc(q.w)}</b></td><td class="n">${fmt(q.sp)}</td><td class="n">${q.pl.budget?fmt(q.pl.budget):"—"}</td><td class="n"${bad(q.pl.budget&&q.spFc>q.pl.budget*1.05)}>${fmt(q.spFc)}</td><td class="n"${bad(q.cp>q.pl.cap+0.005)}>${(q.cp*100).toFixed(1).replace(".",",")}% (≤${(q.pl.cap*100).toFixed(1).replace(".",",")}%)</td><td class="n"${bad(q.pl.cpo&&q.cpo>q.pl.cpo*1.03)}>${Math.round(q.cpo/1000)}k ${q.pl.cpo?`(≤${Math.round(q.pl.cpo/1000)}k)`:""}</td><td class="n"${bad(q.roas&&q.pl.roas&&q.roas<q.pl.roas-0.1)}>${q.roas.toFixed(2).replace(".",",")} ${q.pl.roas?`(≥${q.pl.roas.toFixed(2).replace(".",",")})`:""}</td></tr>`}).join("")}</tbody></table></div>`:""}
  <div class="card-h" style="margin-top:12px"><h2>Cảnh báo và việc cần làm</h2><span class="hint">xếp theo mức độ</span></div>${items.join("")||`<p class="empty">Chưa có cảnh báo nào.</p>`}
  <p class="hint">Mục tiêu tháng ${mon} ${adfHasPlan(mo)?"nhập trên web":(ADF_PLAN[mo]?"lấy theo Kế hoạch Digital Ads tháng 10 (+10%)":"chưa nhập")}; ${adfCanPlan()?"chỉnh bằng nút Nhập":"xem bằng nút Xem"} mục tiêu tháng. Doanh số là phần Pancake gắn được vào chiến dịch của từng người, nên thấp hơn tổng doanh số công ty.</p>${adfPlanModal(mo)}</section>`;
}
/* Thanh toán Facebook: từng lần trừ tiền / nạp tiền của tài khoản quảng cáo, cho kế toán đối soát. Lấy từ nhật ký tài khoản, máy dồn lại mỗi sáng. */
const adfVn=t=>{const d=new Date(String(t||"").replace(/\+0000$/,"Z"));return isNaN(d)?null:new Date(d.getTime()+7*3600000)};
const adfDt=t=>{const d=adfVn(t);return d?d.toISOString().slice(0,10):""};
const adfDtm=t=>{const d=adfVn(t);return d?d.toISOString().slice(0,16).replace("T"," "):""};
function adfBills(D,days){
  const all=(ADF.raw&&ADF.raw.billing)||[],lo=days.length?days[0]:PERIOD.from,hi=days.length?days[days.length-1]:PERIOD.to;
  const L=all.filter(b=>{const d=adfDt(b.time);return d>=PERIOD.from&&d<=PERIOD.to});
  return {L,all,earliest:all.length?adfDt(all[all.length-1].time):""};
}
function adfBillHtml(D,days){
  const {L,all,earliest}=adfBills(D,days);
  if(!all.length)return `<section class="card"><div class="card-h"><h2>Đối soát thanh toán Facebook</h2></div><p class="empty">Chưa có lịch sử trừ tiền. Máy sẽ ghi lại từ lần kéo số kế tiếp (mỗi sáng 8h).</p></section>`;
  const spend={};days.forEach(k=>((D.days[k]||{}).fb||[]).forEach(c=>{spend[c.account]=(spend[c.account]||0)+(c.spend||0)}));
  const by={};L.forEach(b=>{const t=by[b.account]||(by[b.account]={name:b.name||b.account,tru:0,nTru:0,nap:0,nNap:0});if(b.kind==="tru"){t.tru+=b.amount;t.nTru++}else{t.nap+=b.amount;t.nNap++}});
  Object.keys(spend).forEach(a=>{if(!by[a])by[a]={name:(all.find(b=>b.account===a)||{}).name||a,tru:0,nTru:0,nap:0,nNap:0}});
  const rows=Object.entries(by).sort((a,b)=>b[1].tru-a[1].tru),T=rows.reduce((a,[,v])=>({tru:a.tru+v.tru,nap:a.nap+v.nap,sp:a.sp+0}),{tru:0,nap:0,sp:0}),spT=sum(Object.values(spend),v=>v);
  return `<section class="card flush"><div class="card-h pad"><h2>Đối soát thanh toán Facebook</h2><span class="hint">${esc(pLabel())} · lịch sử máy ghi lại từ ${earliest?vnd(earliest):"—"} (Facebook chỉ giữ khoảng 7 ngày; khoản cũ hơn tải tay file giao dịch từ Facebook)</span><button title="Tải Excel (CSV)" class="btn io" id="adf-csv" style="margin-left:auto">Xuất</button></div>
  <div class="tbl"><table><thead><tr><th>Tài khoản quảng cáo</th><th class="n">Số lần trừ</th><th class="n">Tổng tiền bị trừ</th><th class="n">Số lần nạp</th><th class="n">Tổng nạp</th><th class="n">Chi phí quảng cáo cùng kỳ</th></tr></thead><tbody>${rows.map(([a,v])=>`<tr><td><b>${esc(v.name)}</b><small class="mono">${esc(a)}</small></td><td class="n">${nf(v.nTru)}</td><td class="n">${nf(v.tru)}</td><td class="n">${nf(v.nNap)}</td><td class="n">${nf(v.nap)}</td><td class="n">${nf(Math.round(spend[a]||0))}</td></tr>`).join("")||`<tr><td colspan="6" class="empty">Chưa có giao dịch trong kỳ này.</td></tr>`}<tr class="tot"><td><b>Tổng</b></td><td class="n"></td><td class="n">${nf(T.tru)}</td><td class="n"></td><td class="n">${nf(T.nap)}</td><td class="n">${nf(Math.round(spT))}</td></tr></tbody></table></div>
  <div class="tbl"><table><thead><tr><th>Giờ (VN)</th><th>Tài khoản</th><th>Loại</th><th class="n">Số tiền (đ)</th><th>Mã giao dịch</th></tr></thead><tbody>${L.slice(0,300).map(b=>`<tr><td>${adfDtm(b.time)}</td><td>${esc(b.name||b.account)}</td><td>${b.kind==="tru"?"Trừ tiền":"Nạp tiền"}</td><td class="n">${nf(b.amount)}</td><td class="mono">${esc(b.tx||"")}</td></tr>`).join("")||`<tr><td colspan="5" class="empty">Chưa có.</td></tr>`}</tbody></table></div></section>`;
}
function adfBillCsv(D,days){
  const {L}=adfBills(D,days),q=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"';
  const NL=String.fromCharCode(10),txt=String.fromCharCode(65279)+["Giờ (VN)","Tài khoản","Mã tài khoản","Loại","Số tiền","Tiền tệ","Mã giao dịch"].map(q).join(",")+NL+L.map(b=>[adfDtm(b.time),b.name,b.account,b.kind==="tru"?"Trừ tiền":"Nạp tiền",b.amount,b.currency,b.tx].map(q).join(",")).join(NL);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/csv;charset=utf-8"}));a.download=`thanh-toan-facebook-${PERIOD.from}-${PERIOD.to}.csv`;document.body.appendChild(a);a.click();a.remove();
}
/* Bảng từng ngày như file Excel, co gọn cho vừa một màn hình: tiền tính bằng nghìn đồng, mỗi ngày một cột hẹp. */
function adfDaily(D,keys,ids,dl){
  dl=dl||"Data";
  const pick=k=>adfSum(adfAgg(D,k).C.filter(c=>ids.has(c.id))),per=keys.map(k=>pick([k])),tot=pick(keys),kk=v=>nf(Math.round(v/1000));
  const R=[["Doanh số",s=>s.rev?kk(s.rev):""],["Chi Ads",s=>s.spend?kk(s.spend):""],["% CP/DS",s=>s.rev?Math.round(s.pct*100)+"%":""],["ROAS",s=>s.spend&&s.rev?adlR(s.roas):""],["Đơn",s=>s.orders?nf(s.orders):""],["Chi/đơn",s=>s.orders?kk(s.cpo):""],[dl,s=>s.msgs?nf(s.msgs):""],["Giá "+dl.toLowerCase(),s=>s.msgs?kk(s.giaMsg):""]];
  const mo=keys.length?keys[0].slice(5,7)+"/"+keys[0].slice(0,4):"";
  return `<div class="adf-days"><div class="hint">Từng ngày · tháng ${mo} · tiền tính bằng nghìn đồng</div><table><thead><tr><th>Chỉ số</th><th>Tổng</th>${keys.map(k=>`<th>${+k.slice(8)}</th>`).join("")}</tr></thead><tbody>${R.map(([n,f])=>`<tr><td><b>${n}</b></td><td><b>${f(tot)}</b></td>${per.map(s=>`<td>${f(s)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
const ADF_CSS=`<style>.adf-days{padding:2px 10px 10px;overflow-x:auto}.adf-days .hint{margin:2px 0 6px;font-size:12px}.adf-days table{width:max-content;min-width:100%;border-collapse:separate;border-spacing:0;font-size:12px}.adf-days th,.adf-days td{padding:4px 9px;text-align:right;white-space:nowrap;border-bottom:1px solid var(--line)}.adf-days th{font-weight:600;color:var(--muted);background:var(--surface)}.adf-days td:first-child,.adf-days th:first-child{position:sticky;left:0;z-index:2;background:var(--surface);text-align:left;min-width:92px}.adf-days td:nth-child(2),.adf-days th:nth-child(2){position:sticky;left:92px;z-index:2;background:var(--surface);min-width:74px;border-right:1px solid var(--line);font-weight:700}.adf-days td:nth-child(n+3){min-width:52px}.adf-camps{padding:0 10px 8px}.adf-camps table{table-layout:fixed;width:100%;font-size:12px}.adf-camps td,.adf-camps th{padding:4px 8px}.adf-camps td:first-child,.adf-camps th:first-child{width:30%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.adf-it{border-left:4px solid var(--line);border-radius:8px;padding:9px 14px;margin:8px 0;background:var(--surface)}.adf-it.r{border-color:var(--red);background:var(--red-soft)}.adf-it.a{border-color:var(--orange);background:var(--orange-soft)}.adf-it.g{border-color:var(--green);background:var(--green-soft)}.adf-it b{font-weight:600}.adf-todo{margin-top:4px}.adf-head{font-size:14px}.adf-ins .card-h h2{margin:0}.adp-ov{position:fixed;inset:0;background:rgba(15,20,40,.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:36px 12px;overflow:auto}.adp-md{background:var(--surface);color:var(--ink);border-radius:12px;padding:18px 20px;max-width:880px;width:100%;box-shadow:0 12px 40px rgba(0,0,0,.3)}.adp-md h3{margin:0 0 8px}.adp-t{width:100%;border-collapse:collapse;font-size:13px}.adp-t th,.adp-t td{padding:4px 6px;text-align:left;vertical-align:bottom}.adp-in{width:100%;padding:5px 8px;font-size:13px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--ink);text-align:right}.adp-bt{display:flex;gap:8px;margin-top:14px}</style>`;
function pAdsFb(m){
  const D=adfData(),days=D.keys.filter(k=>k>=PERIOD.from&&k<=PERIOD.to),{C,unSrc,links}=adfAgg(D,days);
  const L=C.filter(x=>x.spend||x.rev),owners=adfPeople().concat(ADF_CK_CHUNG,"Chưa rõ người").filter(w=>L.some(x=>x.owner===w)&&(!ADF.who||ADF.who===w));
  const T=adfSum(ADF.who?L.filter(x=>x.owner===ADF.who):L),at=new Date(D.at),atS=at.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})+" "+at.toLocaleDateString("vi-VN");
  const lbl=days.length?(days.length===1?"ngày "+days[0].slice(8)+"/"+days[0].slice(5,7):`${days[0].slice(8)}/${days[0].slice(5,7)} – ${days[days.length-1].slice(8)}/${days[days.length-1].slice(5,7)}`):"";
  const cells=s=>`<td class="n"><b>${s.rev?money(s.rev):"—"}</b></td><td class="n">${s.spend?money(s.spend):"—"}</td><td class="n">${s.rev?adlPct(s.pct):"—"}</td><td class="n"><b>${s.spend&&s.rev?adlR(s.roas):"—"}</b></td><td class="n">${s.orders?nf(s.orders):"—"}</td><td class="n">${s.orders?money(s.cpo):"—"}</td><td class="n">${s.msgs?nf(s.msgs):"—"}</td><td class="n">${s.msgs?money(s.giaMsg):"—"}</td>`;
  const HEAD=`<thead><tr><th>Mã · sản phẩm</th><th class="n">Doanh số</th><th class="n">Chi Ads</th><th class="n">% CP/DS</th><th class="n">ROAS</th><th class="n">Đơn</th><th class="n">Chi/đơn</th><th class="n">Data</th><th class="n">Giá data</th></tr></thead>`;
  const section=w=>{const mine=L.filter(x=>x.owner===w),G={};mine.forEach(x=>{const k=(x.prod||"?")+"|"+x.typ;(G[k]||(G[k]=[])).push(x)});
    const rows=Object.entries(G).map(([k,a])=>({k:w+"|"+k,prod:a[0].prod,typ:a[0].typ,list:a,s:adfSum(a)})).sort((a,b)=>b.s.spend-a.s.spend);
    const ids=l=>new Set(l.map(c=>c.id)),allKey=w+"|ALL";
    return `<section class="card flush">${ADF.who?"":`<div class="card-h pad"><h2>${esc(w)}</h2></div>`}<div class="tbl"><table>${HEAD}<tbody>${rows.map(r=>`<tr class="clk${ADF.open===r.k?" on":""}" data-adfo="${esc(r.k)}"><td><b>${esc(ADF_PROD[r.prod]||"Chưa rõ sản phẩm")}</b><small>${r.typ} · ${r.list.length} chiến dịch</small></td>${cells(r.s)}</tr>${ADF.open===r.k?`<tr class="sub"><td colspan="9">${adfDaily(D,days,ids(r.list),r.typ==="Tin nhắn"?"Tin nhắn":"Data")}<div class="adf-camps"><table>${HEAD.replace("Mã · sản phẩm","Chiến dịch")}<tbody>${r.list.slice().sort((a,b)=>b.spend-a.spend).map(c=>`<tr><td title="${esc(c.name||c.id)}"><span class="mono">${esc(c.name||c.id)}</span></td>${cells(adfSum([c]))}</tr>`).join("")}</tbody></table></div></td></tr>`:""}`).join("")}<tr class="tot clk${ADF.open===allKey?" on":""}" data-adfo="${esc(allKey)}"><td><b>Tổng ${esc(w)}</b></td>${cells(adfSum(mine))}</tr>${ADF.open===allKey?`<tr class="sub"><td colspan="9">${adfDaily(D,days,ids(mine))}</td></tr>`:""}</tbody></table></div></section>`};
  const part=adfPartial(D,PERIOD.from,PERIOD.to);
  m.innerHTML=ADF_CSS+H("Báo cáo Ads theo ngày",`Tự lấy từ Facebook (chi phí, tin nhắn) và Pancake (đơn, doanh số) mỗi sáng · lần cuối ${atS}`)+`
  ${part}<div class="grid kpis">${kpi("Chi Ads",money(T.spend),lbl)}${kpi("Data / tin nhắn",nf(T.msgs),T.msgs?"giá "+money(T.giaMsg):"")}${kpi("Đơn (Pancake)",nf(T.orders),"gắn được vào chiến dịch")}${kpi("Doanh số (Pancake)",money(T.rev),T.orders?"TB đơn "+money(T.rev/T.orders):"")}${kpi("ROAS",adlR(T.roas),"doanh số / chi ads")}${kpi("% CP / doanh số",T.rev?adlPct(T.pct):"—","chi phí gồm thuế 10%")}</div>
  <div class="tabs">${[["","Tất cả"]].concat(adfPeople().map(w=>[w,w])).map(([k,t])=>`<button data-adfw="${k}" class="${k===ADF.who?"on":""}">${t}</button>`).join("")}</div>
  ${owners.map(section).join("")||`<section class="card"><p class="empty">Chưa có số liệu trong kỳ này.</p></section>`}
  ${ADF.who||!unSrc.length?"":`<section class="card flush"><div class="card-h pad"><h2>Doanh số chưa gắn chiến dịch, theo nguồn đơn</h2><span class="hint">${lbl} · đơn không mang mã chiến dịch Facebook, ví dụ khách nhắn tin rồi chốt, khách tự vào, chăm sóc</span></div><div class="tbl"><table><thead><tr><th>Nguồn đơn</th><th class="n">Đơn</th><th class="n">Doanh số</th></tr></thead><tbody>${unSrc.map(x=>`<tr><td>${esc(x.name)}</td><td class="n">${nf(x.orders)}</td><td class="n">${money(x.rev)}</td></tr>`).join("")}</tbody></table></div></section>`}
  ${ADF.who?"":adfBillHtml(D,days)}
  <section class="card flush"><div class="card-h pad"><h2>Doanh số theo trang bán hàng (Pancake)</h2><span class="hint">đúng tên "Nguồn đơn" trên Pancake · ${lbl}</span></div><div class="tbl"><table><thead><tr><th>Nguồn đơn</th><th class="n">Đơn</th><th class="n">Doanh số</th></tr></thead><tbody>${links.filter(x=>!ADF.who||x.name.toLowerCase().includes(ADF.who.toLowerCase())).map(x=>`<tr><td>${esc(x.name)}</td><td class="n">${nf(x.orders)}</td><td class="n">${money(x.rev)}</td></tr>`).join("")||`<tr><td colspan="3" class="empty">Chưa có.</td></tr>`}</tbody></table></div></section>`;
  m.querySelectorAll("[data-adfw]").forEach(b=>b.onclick=()=>{ADF.who=b.dataset.adfw;renderMain()});
  if($("#adf-csv"))$("#adf-csv").onclick=()=>adfBillCsv(D,days);
  m.querySelectorAll("[data-adfo]").forEach(r=>r.onclick=()=>{ADF.open=ADF.open===r.dataset.adfo?"":r.dataset.adfo;renderMain()});
}
/* Có số liệu tự động thì dùng; chưa có thì dùng bản đọc từ file báo cáo Digital. */
function pAdsDay(m){
  adfLoad();
  if(ADF.raw&&ADF.raw.days&&adfData().keys.length)return pAdsFb(m);
  if(!ADF.at){m.innerHTML=H("Báo cáo Ads theo ngày","Đang tải…")+`<section class="card"><p class="empty">Đang tải số liệu…</p></section>`;return}
  return pAdsDaySheet(m);
}

/* ---- Hiệu quả Ads và Ads theo sản phẩm: dùng số tự động theo kỳ chọn ở thanh trên; chưa có số thì giữ bản cũ ---- */
const _adsHQ_old=PAGES.adshieuqua,_adsSP_old=PAGES.adssp;
const adfLive=()=>{adfLoad();return ADF.raw&&ADF.raw.days&&adfData().keys.length?adfData():null};
const adfTarget=(n,mo)=>{const t=D().adsTargets||{},v=(t[mo]||{})[n];if(v!=null)return v;const apl=((D().adsPlan||{})[mo]||{})[n];if(apl&&apl.rev!=null)return apl.rev;const dv=(ADF_TARGET_DEFAULT[mo]||{})[n];if(dv!=null)return dv;const pv=Object.keys(t).sort().filter(k=>k<=mo).pop();if(pv&&t[pv][n]!=null)return t[pv][n];const p=(KDX.adsPeople||[]).find(x=>String(x.n).includes(n.split(" ").pop()));return p?p.kpi:0};
PAGES.adshieuqua=function(m){
  const D_=adfLive();if(!D_)return _adsHQ_old(m);
  const days=D_.keys.filter(k=>k>=PERIOD.from&&k<=PERIOD.to),{C,unmatched,unOrders}=adfAgg(D_,days),L=C.filter(x=>x.spend||x.rev),T=adfSum(L),mo=PERIOD.to.slice(0,7);
  const whole=PERIOD.from.slice(8)==="01"&&PERIOD.from.slice(0,7)===mo&&new Date(+mo.slice(0,4),+mo.slice(5,7),0).getDate()===+PERIOD.to.slice(8);
  const ed=can(ME,"kehoach.duyet")||can(ME,"viec.giao"),ppl=adfPeople().map(w=>{const s=adfSum(L.filter(x=>x.owner===w));return Object.assign(s,{n:w,kpi:adfTarget(w,mo)})});
  const other=adfSum(L.filter(x=>!adfPeople().includes(x.owner))),KPI=sum(ppl,p=>p.kpi);
  const months=[...new Set(D_.keys.map(k=>k.slice(0,7)))].map(mm=>{const g=adfAgg(D_,D_.keys.filter(k=>k.slice(0,7)===mm)).C.filter(x=>x.spend||x.rev),by=w=>adfSum(g.filter(x=>x.owner===w)).rev,t=adfSum(g),first=D_.keys.find(k=>k.slice(0,7)===mm);return {m:mm,p:adfPeople().map(by),tong:t.rev,cpo:t.cpo,roas:t.roas,part:first&&first.slice(8)!=="01"?first:""}});
  const at=new Date(D_.at);
  m.innerHTML=H("Hiệu quả Ads Facebook",esc(pLabel())+" · 3 bạn chạy Ads: Việt Anh, Thảo, Duẩn")+adfPartial(D_,PERIOD.from,PERIOD.to)+`<div class="grid kpis">${kpi("Chi Ads",tr(T.spend),days.length+" ngày có số")}${kpi("Doanh số mang về",tr(T.rev),whole&&KPI?"mục tiêu "+tr(KPI)+" · đạt "+pc(T.rev,KPI):"Pancake, gắn vào chiến dịch")}${kpi("ROAS",T.spend?(T.rev/T.spend).toFixed(2):"—","trên doanh số chốt")}${kpi("Đơn chốt",nf(T.orders),"chi / đơn "+(T.orders?nf(Math.round(T.spend/T.orders))+"đ":"—"))}${kpi("Chi Ads / doanh số",T.rev?adlPct(T.spend*1.1/T.rev):"—","gồm thuế 10% · mục tiêu ≤ "+adsCapTxt(adsCap(PERIOD.to.slice(0,7))),T.rev&&T.spend*1.1/T.rev>adsCap(PERIOD.to.slice(0,7))?"var(--orange)":"var(--green)")}${kpi("Doanh số chưa gắn chiến dịch",tr(unmatched),nf(unOrders)+" đơn")}</div>
  ${adfDoiChieu(days,L)}
  <div class="note">Tự lấy từ Facebook và Pancake mỗi sáng 8h (lần cuối ${at.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})} ${at.toLocaleDateString("vi-VN")}). Số có tới ngày ${vnd(D_.last)}.</div>
  <section class="card"><div class="card-h"><h2>Bảng xếp hạng nhân sự</h2><span class="hint">xếp theo doanh số mang về${whole?"":" · mục tiêu và % đạt chỉ hiện khi chọn cả tháng"}</span></div>${tbl(["Nhân sự","Mục tiêu doanh số","Doanh số mang về","% đạt mục tiêu","Chi Ads","Chi / doanh số","Đơn chốt","Chi / đơn","ROAS"],ppl.slice().sort((a,b)=>b.rev-a.rev).map((p,i)=>`<tr><td><b>${i+1}. ${esc(p.n)}</b></td><td class="n">${ed?`<input class="num" data-adt="${esc(p.n)}" value="${adpFmt(Math.round(p.kpi))}" inputmode="numeric" title="VNĐ, mục tiêu tháng ${mo.slice(5)}" style="width:130px"> đ`:adpVnd(p.kpi)}</td><td class="n">${tr(p.rev)}</td><td class="n">${whole&&p.kpi?pill(pc(p.rev,p.kpi),p.rev>=p.kpi?"grn":"amb"):"—"}</td><td class="n">${tr(p.spend)}</td><td class="n">${p.rev?adlPct(p.spend*1.1/p.rev):"—"}</td><td class="n">${nf(p.orders)}</td><td class="n">${p.orders?nf(Math.round(p.cpo))+"đ":"—"}</td><td class="n">${p.spend?(p.rev/p.spend).toFixed(2):"—"}</td></tr>`).concat(other.spend||other.rev?[`<tr><td>Chưa rõ người (chiến dịch cũ không ghi tên)</td><td class="n">—</td><td class="n">${tr(other.rev)}</td><td class="n">—</td><td class="n">${tr(other.spend)}</td><td class="n">${other.rev?adlPct(other.spend*1.1/other.rev):"—"}</td><td class="n">${nf(other.orders)}</td><td class="n">—</td><td class="n">${other.spend?(other.rev/other.spend).toFixed(2):"—"}</td></tr>`]:[]))}</section>
  <section class="card"><div class="card-h"><h2>Theo tháng</h2><span class="hint">doanh số Pancake gắn vào chiến dịch của từng người</span></div>${tbl(["Tháng",...adfPeople(),"Tổng","Chi / đơn","ROAS"],months.map(r=>`<tr><td><b>${r.m.slice(5)}/${r.m.slice(0,4)}</b>${r.part?`<small>có từ ${vnd(r.part)}</small>`:""}</td>${r.p.map(v=>`<td class="n">${tr(v)}</td>`).join("")}<td class="n"><b>${tr(r.tong)}</b></td><td class="n">${nf(Math.round(r.cpo))}</td><td class="n">${(+r.roas).toFixed(2)}</td></tr>`))}</section>
  ${srcNote("Facebook Marketing API (chi phí) và Pancake POS (đơn, doanh số), kéo mỗi sáng 8h.")}`;
  m.querySelectorAll("[data-adt]").forEach(i=>i.onchange=()=>{const n=i.dataset.adt,v=adpDong(i.value)||0;if(v>0&&v<1e5){toast("Nhập đủ số đồng, ví dụ 750.000.000");renderMain();return}DB.mutate(ME.name,`giao mục tiêu Ads tháng ${mo.slice(5)} cho ${n}: ${tr(v)}`,d=>{d.adsTargets=d.adsTargets||{};(d.adsTargets[mo]=d.adsTargets[mo]||{})[n]=v});toast("Đã giao mục tiêu");renderMain()});
};
PAGES.adssp=function(m){
  const D_=adfLive();if(!D_)return _adsSP_old(m);
  const days=D_.keys.filter(k=>k>=PERIOD.from&&k<=PERIOD.to),{C}=adfAgg(D_,days),L=C.filter(x=>x.spend||x.rev),G={};
  L.forEach(x=>{const k=(x.prod||"?")+"|"+x.owner;(G[k]=G[k]||[]).push(x)});
  const rows=Object.values(G).map(a=>({prod:a[0].prod,who:a[0].owner,s:adfSum(a)})).sort((a,b)=>b.s.rev-a.s.rev),T=adfSum(L);
  const old=document.createElement("div");try{_adsSP_old(old)}catch(e){}
  const tran=[...old.querySelectorAll("section.card")].find(s=>/trần/i.test((s.querySelector(".card-h h2")||{}).textContent||""));
  m.innerHTML=H("Ads theo sản phẩm & trần KPI",esc(pLabel()))+adfPartial(D_,PERIOD.from,PERIOD.to)+`<div class="note">Mọi chiến dịch đều được xếp vào sản phẩm theo tên chiến dịch. Chiến dịch tin nhắn cũ không ghi sản phẩm nằm ở dòng "Chưa rõ sản phẩm". Doanh số lấy từ Pancake theo mã chiến dịch.</div>
  <section class="card">${tbl(["Sản phẩm","Người chạy","Chi Ads","Tin nhắn","Đơn","Doanh số","Chi / đơn","ROAS"],rows.map(r=>`<tr><td><b>${esc(ADF_PROD[r.prod]||"Chưa rõ sản phẩm")}</b></td><td>${esc(r.who)}</td><td class="n">${tr(r.s.spend)}</td><td class="n">${nf(r.s.msgs)}</td><td class="n">${nf(r.s.orders)}</td><td class="n">${tr(r.s.rev)}</td><td class="n">${r.s.orders?nf(Math.round(r.s.cpo)):"—"}</td><td class="n">${r.s.spend&&r.s.rev?pill((r.s.rev/r.s.spend).toFixed(2),r.s.rev/r.s.spend>=2.5?"grn":"amb"):"—"}</td></tr>`).concat([`<tr class="tot"><td><b>Tổng</b></td><td></td><td class="n">${tr(T.spend)}</td><td class="n">${nf(T.msgs)}</td><td class="n">${nf(T.orders)}</td><td class="n">${tr(T.rev)}</td><td class="n">${T.orders?nf(Math.round(T.cpo)):"—"}</td><td class="n">${T.spend&&T.rev?(T.rev/T.spend).toFixed(2):"—"}</td></tr>`]))}</section>`;
  if(tran)m.appendChild(tran);
};
PAGES.fb_ads=pAdsDay;
/* =====================================================================
   GIAO DỊCH THANH TOÁN FACEBOOK (Digital Marketing › Giao dịch thanh toán)
   Từng lần Facebook trừ tiền / nạp tiền của tài khoản quảng cáo trong BM, cho kế toán đối soát.
   Nguồn: nhật ký tài khoản quảng cáo; Facebook chỉ giữ khoảng 7 ngày nên máy chủ ghi dồn lại mỗi sáng 8h.
   ===================================================================== */
const ADG={acc:"",kind:""};
/* Facebook ghi số tiền trừ trước VAT; BM hiện số gồm VAT 10% (ví dụ 23.502.990 -> 25.853.289). Nạp tiền không có VAT. */
const vatAmt=b=>b.kind==="tru"?Math.round((b.amount||0)*1.1):(b.amount||0);
function adgCsv(L){
  const NL=String.fromCharCode(10),q=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"';
  const txt=String.fromCharCode(65279)+["Giờ (VN)","Tài khoản","Mã tài khoản","Loại","Số tiền gồm VAT 10%","Số tiền trước VAT","Tiền tệ","Mã giao dịch"].map(q).join(",")+NL+L.map(b=>[adfDtm(b.time),b.name,b.account,b.kind==="tru"?"Trừ tiền":"Nạp tiền",vatAmt(b),b.amount,b.currency,b.tx].map(q).join(",")).join(NL);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/csv;charset=utf-8"}));a.download="giao-dich-facebook-"+PERIOD.from+"-"+PERIOD.to+".csv";document.body.appendChild(a);a.click();a.remove();
}
/* Theo tháng: tháng chưa có lịch sử giao dịch thì ước tính = chi phí quảng cáo x 1,1 (VAT 10%). Tháng 9 lấy từ báo cáo Digital, các tháng sau lấy từ Facebook. */
function adgMonths(D,bills){
  const P=adfPeople(),out=[],dig={};
  Object.entries(DAYD.ads||{}).forEach(([nv,days])=>Object.keys(days).forEach(k=>{const m=k.slice(0,7),w=adfWho(nv),w2=w==="Chưa rõ người"?nv:w,o=dig[m]||(dig[m]={});o[w2]=(o[w2]||0)+(+days[k][0]||0)}));
  Object.keys(dig).sort().forEach(m=>{const o=dig[m];out.push({m,src:"báo cáo Digital",p:P.map(w=>o[w]||0),other:Object.entries(o).filter(([w])=>!P.includes(w)).reduce((x,[,v])=>x+v,0)})});
  const last=Object.keys(dig).sort().pop()||"";
  if(D)[...new Set(D.keys.map(k=>k.slice(0,7)))].filter(m=>m>last).sort().forEach(m=>{const g=adfAgg(D,D.keys.filter(k=>k.slice(0,7)===m)).C.filter(x=>x.spend),by=w=>g.filter(x=>x.owner===w).reduce((a,x)=>a+x.spend,0);out.push({m,src:"Facebook",p:P.map(by),other:g.filter(x=>!P.includes(x.owner)).reduce((a,x)=>a+x.spend,0)})});
  out.forEach(r=>{r.tot=r.p.reduce((a,b)=>a+b,0)+r.other;r.est=Math.round(r.tot*1.1);const bm=bills.filter(b=>b.kind==="tru"&&adfDt(b.time).slice(0,7)===r.m);r.real=bm.length?bm.reduce((a,b)=>a+vatAmt(b),0):null});
  return out;
}
/* Báo cáo cuối tháng cho kế toán: (1) chi phí quảng cáo theo người, VAT 10%, so với giao dịch thực tế trong BM; (2) chi phí theo sản phẩm (từ Facebook) để tính lãi lỗ. */
function adgMonthCsv(D,bills){
  const NL=String.fromCharCode(10),q=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"',line=a=>a.map(q).join(",");
  const rows=[line(["BÁO CÁO CHI PHÍ QUẢNG CÁO FACEBOOK THEO THÁNG"]),line(["Tháng","Nguồn chi phí",...adfPeople(),"Chưa rõ người","Tổng chi phí quảng cáo","VAT 10%","Tiền Facebook trừ ước tính (gồm VAT)","Giao dịch thực tế trong BM (gồm VAT)","Chênh lệch (thực tế trừ ước tính)"])];
  adgMonths(D,bills).forEach(r=>{const vat=Math.round(r.tot*0.1);rows.push(line([r.m,r.src,...r.p.map(Math.round),Math.round(r.other),Math.round(r.tot),vat,r.est,r.real==null?"":r.real,r.real==null?"":r.real-r.est]))});
  rows.push("",line(["CHI PHÍ QUẢNG CÁO THEO SẢN PHẨM (theo Facebook)"]),line(["Tháng","Sản phẩm","Chi phí quảng cáo","VAT 10%","Gồm VAT","Doanh số Pancake gắn chiến dịch","Đơn"]));
  [...new Set(D.keys.map(k=>k.slice(0,7)))].sort().forEach(m=>{const ks=D.keys.filter(k=>k.slice(0,7)===m);if(!ks.length||ks[0].slice(8)!=="01")return;const by={};adfAgg(D,ks).C.forEach(x=>{if(!x.spend&&!x.rev)return;const n=ADF_PROD[x.prod]||"Chưa rõ sản phẩm",t=by[n]||(by[n]={sp:0,ds:0,don:0});t.sp+=x.spend;t.ds+=x.rev;t.don+=x.orders});Object.entries(by).sort((a,b)=>b[1].sp-a[1].sp).forEach(([n,t])=>rows.push(line([m,n,Math.round(t.sp),Math.round(t.sp*0.1),Math.round(t.sp*1.1),Math.round(t.ds),t.don])))});
  const txt=String.fromCharCode(65279)+rows.join(NL),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/csv;charset=utf-8"}));a.download="bao-cao-thang-quang-cao-facebook.csv";document.body.appendChild(a);a.click();a.remove();
}
function pFbGd(m){
  adfLoad();const R=ADF.raw;
  if(!R){m.innerHTML=H("Giao dịch thanh toán Facebook","Đang tải…")+`<section class="card"><p class="empty">Đang tải số liệu…</p></section>`;return}
  const bills=R.billing||[],info=R.acc_info||[],D=adfData(),days=D?D.keys.filter(k=>k>=PERIOD.from&&k<=PERIOD.to):[];
  const inP=bills.filter(b=>{const d=adfDt(b.time);return d>=PERIOD.from&&d<=PERIOD.to});
  const names={};bills.forEach(b=>{if(b.name)names[b.account]=b.name});info.forEach(i=>{if(i.name)names[i.account]=i.name});
  const accIds=[...new Set(bills.map(b=>b.account).concat(info.map(i=>i.account)))];
  const L=inP.filter(b=>(!ADG.acc||b.account===ADG.acc)&&(!ADG.kind||b.kind===ADG.kind));
  const first=bills.length?adfDt(bills[bills.length-1].time):"";
  const spend={};days.filter(k=>!first||k>=first).forEach(k=>((D.days[k]||{}).fb||[]).forEach(c=>{spend[c.account]=(spend[c.account]||0)+(c.spend||0)}));
  const tru=inP.filter(b=>b.kind==="tru"),nap=inP.filter(b=>b.kind==="nap"),sm=a=>a.reduce((x,b)=>x+vatAmt(b),0);
  const rows=accIds.map(a=>{const t=inP.filter(b=>b.account===a&&b.kind==="tru"),n=inP.filter(b=>b.account===a&&b.kind==="nap"),i=info.find(x=>x.account===a)||{};return {a,name:names[a]||a,nTru:t.length,tru:sm(t),nNap:n.length,nap:sm(n),sp:spend[a]||0,spent:i.amount_spent,bal:i.balance}}).filter(r=>r.nTru||r.nNap||r.sp).sort((x,y)=>y.tru-x.tru);
  const T=rows.reduce((o,r)=>({tru:o.tru+r.tru,nap:o.nap+r.nap,sp:o.sp+r.sp,spent:o.spent+(r.spent||0),bal:o.bal+(r.bal||0)}),{tru:0,nap:0,sp:0,spent:0,bal:0});
  const at=new Date(R.at);
  m.innerHTML=ADF_CSS+H("Giao dịch thanh toán Facebook","Lấy từ Business Manager · lần cuối "+at.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})+" "+at.toLocaleDateString("vi-VN"))+`
  <div class="filters"><select id="adg-a">${opt([["","Tất cả tài khoản"]].concat(accIds.map(a=>[a,names[a]||a])),ADG.acc)}</select>
  <select id="adg-k">${opt([["","Trừ tiền và nạp tiền"],["tru","Chỉ trừ tiền"],["nap","Chỉ nạp tiền"]],ADG.kind)}</select>
  <span class="hint">Chọn kỳ ở thanh thời gian phía trên. Facebook chỉ giữ nhật ký khoảng 7 ngày, máy chủ ghi lại từ ${first?vnd(first):"—"}; khoản cũ hơn tải tay file giao dịch từ Facebook.</span>
  <button class="btn" id="adg-mcsv" style="margin-left:auto">Tải báo cáo tháng (Excel)</button><button class="btn" id="adg-csv">Tải giao dịch (Excel)</button></div>
  <div class="grid kpis">${kpi("Tiền Facebook đã trừ (gồm VAT 10%)",nf(T.tru)+"đ",tru.length+" lần · "+esc(pLabel()))}${kpi("Tiền đã nạp",nf(T.nap)+"đ",nap.length+" lần")}${kpi("Chi phí quảng cáo cùng giai đoạn",nf(Math.round(T.sp))+"đ",first?"từ "+vnd(first)+", theo báo cáo chiến dịch":"theo báo cáo chiến dịch")}${kpi("Dư nợ hiện tại",info.length?nf(T.bal)+"đ":"—","Facebook chưa trừ")}${kpi("Tổng đã chi từ trước tới nay",info.length?nf(T.spent)+"đ":"—","cộng các tài khoản")}</div>
  <section class="card flush"><div class="card-h pad"><h2>Theo tháng</h2><span class="hint">tiền Facebook trừ ước tính = chi phí quảng cáo × 1,1 (VAT 10%); có giao dịch BM thì hiện thêm số thực tế</span></div><div class="tbl"><table><thead><tr><th>Tháng</th>${adfPeople().map(w=>`<th class="n">${esc(w)}</th>`).join("")}<th class="n">Chưa rõ người</th><th class="n">Tổng chi phí quảng cáo</th><th class="n">Tiền Facebook trừ ước tính (× 1,1)</th><th class="n">Giao dịch thực tế trong BM (gồm VAT)</th></tr></thead><tbody>${adgMonths(D,bills).map(r=>`<tr><td><b>${r.m.slice(5)}/${r.m.slice(0,4)}</b><small>nguồn: ${r.src}</small></td>${r.p.map(v=>`<td class="n">${v?nf(Math.round(v)):"—"}</td>`).join("")}<td class="n">${r.other?nf(Math.round(r.other)):"—"}</td><td class="n">${nf(Math.round(r.tot))}</td><td class="n"><b>${nf(r.est)}</b></td><td class="n">${r.real==null?"chưa có (máy ghi từ "+(first?vnd(first):"—")+")":nf(r.real)}</td></tr>`).join("")||`<tr><td colspan="8" class="empty">Chưa có số.</td></tr>`}</tbody></table></div></section>
  <section class="card flush"><div class="card-h pad"><h2>Theo từng tài khoản quảng cáo</h2><span class="hint">${esc(pLabel())}</span></div><div class="tbl"><table><thead><tr><th>Tài khoản</th><th class="n">Số lần trừ</th><th class="n">Tiền bị trừ (gồm VAT)</th><th class="n">Số lần nạp</th><th class="n">Tiền nạp</th><th class="n">Chi phí quảng cáo cùng giai đoạn</th><th class="n">Dư nợ hiện tại</th><th class="n">Tổng đã chi từ trước</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r.name)}</b><small class="mono">${esc(r.a)}</small></td><td class="n">${nf(r.nTru)}</td><td class="n">${nf(r.tru)}</td><td class="n">${nf(r.nNap)}</td><td class="n">${nf(r.nap)}</td><td class="n">${nf(Math.round(r.sp))}</td><td class="n">${r.bal==null?"—":nf(r.bal)}</td><td class="n">${r.spent==null?"—":nf(r.spent)}</td></tr>`).join("")||`<tr><td colspan="8" class="empty">Chưa có giao dịch trong kỳ này.</td></tr>`}<tr class="tot"><td><b>Tổng</b></td><td class="n"></td><td class="n">${nf(T.tru)}</td><td class="n"></td><td class="n">${nf(T.nap)}</td><td class="n">${nf(Math.round(T.sp))}</td><td class="n">${nf(T.bal)}</td><td class="n">${nf(T.spent)}</td></tr></tbody></table></div></section>
  <section class="card flush"><div class="card-h pad"><h2>Từng lần trừ tiền, nạp tiền</h2><span class="hint">${L.length} giao dịch${L.length>400?" · hiện 400 dòng đầu, tải Excel để lấy đủ":""}</span></div><div class="tbl"><table><thead><tr><th>Giờ (VN)</th><th>Tài khoản</th><th>Loại</th><th class="n">Số tiền gồm VAT 10% (đ)</th><th class="n">Trước VAT (đ)</th><th>Mã giao dịch</th></tr></thead><tbody>${L.slice(0,400).map(b=>`<tr><td>${adfDtm(b.time)}</td><td>${esc(b.name||b.account)}</td><td>${b.kind==="tru"?"Trừ tiền":"Nạp tiền"}</td><td class="n"><b>${nf(vatAmt(b))}</b></td><td class="n">${b.kind==="tru"?nf(b.amount):"—"}</td><td class="mono">${esc(b.tx||"")}</td></tr>`).join("")||`<tr><td colspan="6" class="empty">Chưa có giao dịch nào trong kỳ và bộ lọc này.</td></tr>`}</tbody></table></div></section>
  ${srcNote("Nhật ký tài khoản quảng cáo của Facebook (Marketing API), máy chủ ghi lại mỗi sáng 8h. Dư nợ và tổng đã chi lấy trực tiếp từ từng tài khoản.")}`;
  $("#adg-a").onchange=e=>{ADG.acc=e.target.value;renderMain()};
  $("#adg-k").onchange=e=>{ADG.kind=e.target.value;renderMain()};
  $("#adg-csv").onclick=()=>adgCsv(L);
  $("#adg-mcsv").onclick=()=>adgMonthCsv(D,bills);
}
PAGES.fb_gd=pFbGd;
/* Thêm tab "Giao dịch thanh toán" vào nhóm Digital Marketing (không sửa file menu chung). */
(function(){try{
  const st=PAGE_SETS.find(x=>x.n==="Digital Marketing");
  if(st&&!st.ids.includes("fb_gd")){const i=st.ids.indexOf("fb_ads")+1;st.ids.splice(i,0,"fb_gd");st.labels.splice(i,0,"Giao dịch thanh toán")}
  const mk=MODULES.find(x=>x.k==="mkt");
  if(mk&&!mk._gd){mk._gd=1;const g0=mk.groups;mk.groups=function(){const r=g0.apply(this,arguments);r.forEach(gr=>{const arr=gr[1],j=arr.findIndex(it=>it&&it[0]==="fb_ads");if(j>=0&&!arr.some(it=>it&&it[0]==="fb_gd"))arr.splice(j+1,0,MI("fb_gd","Giao dịch thanh toán",dgXem))});return r}}
}catch(e){console.warn("menu giao dịch",e)}})();

