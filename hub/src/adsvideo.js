/* ================= VIDEO ĐANG RA ĐƠN (Digital Marketing; chị Hoa duyệt bản mẫu 14/12, sửa gọn + xem theo ngày 15/12) =================
   Mỗi video quảng cáo: đơn, doanh thu, chạy ở mấy chiến dịch, tiền quảng cáo (đã chạy x1,1 = gồm thuế 10%), tiền / đơn, ROAS, theo từng ngày.
   Số do VPS (ads-video.py) đọc từ Facebook + Pancake mỗi sáng, chỉ đọc; lưu ở blob ads_video (days: ngày -> [mã QC, chi phí, đơn, doanh thu]).
   Lần lấy lỗi thì giữ số tốt gần nhất và báo rõ ở đầu trang, không để trống, không hiện số sai. Tên toàn cục bắt đầu bằng "av". */
const AV={tab:"lib",raw:null,at:0,busy:false,who:"",open:"",err:"",rg:"7",from:"",to:"",nw:"",rmin:"",rmax:"",sk:"don",sd:-1};
const AV_THUE=1.1;
const AV_TEN={VA:"Việt Anh","TĐ":"Ngọc Thảo",TD:"Ngọc Thảo",DUAN:"Duẩn"};
const avGr=c=>{const g=String(c||"").normalize("NFC").split("-")[0].trim().split(/\s+/)[0].toUpperCase()||"?";return AV_TEN[g]||g};
async function avLoad(force){
  /* chọn ngày cũ hơn số đang có: máy chủ lấy thêm từ kho tháng ads_video@YYYY-MM (chị Hoa 19/12, không xóa số cũ) */
  const tu=AV.rg==="c"&&AV.from?AV.from:"",older=!!(tu&&(!AV.tu||tu<AV.tu));
  if(typeof svApi!=="function"||AV.busy||(!force&&!older&&Date.now()-AV.at<600000))return;AV.busy=true;
  try{const r=await svApi("/api/hub/blob/ads_video"+(tu?"?tu="+tu:""));AV.tu=tu;const ch=JSON.stringify(r)!==JSON.stringify(AV.raw);AV.raw=r;AV.at=Date.now();AV.err="";if(ch&&PAGE==="dg_lib"&&!svTyping())renderMain()}
  catch(e){AV.err="Không tải được số từ máy chủ";if(PAGE==="dg_lib"&&!svTyping())renderMain()}finally{AV.busy=false}
}
/* sản phẩm đọc từ tên chiến dịch, dùng chung cách đọc của Báo cáo Ads theo ngày (adsday.js) */
const avSp=c=>{try{const p=adfParse(c,"").prod;return (ADF_PROD[p]||"").replace(/^Đơn .*/,"")||"Chưa rõ"}catch(e){return "Chưa rõ"}};
const avN=x=>Math.round(x).toLocaleString("vi-VN");
const avDM=s=>s?s.slice(8,10)+"/"+s.slice(5,7):"";
const avWhen=iso=>{const t=new Date(iso);if(isNaN(t))return "";const v=new Date(t.getTime()+7*36e5),p=n=>String(n).padStart(2,"0");return p(v.getUTCHours())+":"+p(v.getUTCMinutes())+" ngày "+p(v.getUTCDate())+"/"+p(v.getUTCMonth()+1)};
const avAdd=(d,k)=>new Date(new Date(d+"T00:00:00Z").getTime()+k*864e5).toISOString().slice(0,10);
/* khoảng ngày đang chọn, trong phạm vi có số */
function avRange(R){
  const ds=Object.keys(R.days||{}).sort();if(!ds.length)return null;const end=ds[ds.length-1],first=ds[0];
  let a=end,b=end;
  if(AV.rg==="7")a=avAdd(end,-6);else if(AV.rg==="30")a=avAdd(end,-29);
  else if(AV.rg==="c"){a=AV.from||avAdd(end,-6);b=AV.to||end}
  if(a<first)a=first;if(b>end)b=end;if(a>b)a=b;return {a,b,first,end}
}
/* gom theo video trong khoảng ngày; mỗi video giữ từng quảng cáo và từng ngày */
function avGroup(R,rg,who){
  const meta=new Map((R.ads||[]).map(x=>[x.ad_id,x])),by=new Map(),day=new Map(),noOrder=[];
  Object.keys(R.days||{}).sort().forEach(d=>{if(d<rg.a||d>rg.b)return;
    (R.days[d]||[]).forEach(([id,sp,od,rv])=>{const m=meta.get(id);if(!m)return;const g=avGr(m.camp);if(who&&g!==who)return;
      let v=by.get(m.video_id);if(!v){v={id:m.video_id,ads:new Map(),days:new Map(),name:"",img:"",url:"",top:-1,don:0,tien:0,dt:0};by.set(m.video_id,v)}
      let r=v.ads.get(id);if(!r){r={c:m.camp,a:m.ad,g,d:0,t:0,v:0};v.ads.set(id,r)}
      r.d+=od;r.t+=sp*AV_THUE;r.v+=rv;v.don+=od;v.tien+=sp*AV_THUE;v.dt+=rv;
      let x=v.days.get(d);if(!x){x={d,o:0,t:0};v.days.set(d,x)}x.o+=od;x.t+=sp*AV_THUE;
      let y=day.get(d);if(!y){y={d,o:0,t:0};day.set(d,y)}y.o+=od;y.t+=sp*AV_THUE})});
  const L=[...by.values()].map(v=>{v.rows=[...v.ads.values()].sort((x,y)=>y.d-x.d||y.t-x.t);v.dl=[...v.days.values()].sort((x,y)=>x.d<y.d?-1:1);
    const best=(R.ads||[]).filter(a=>a.video_id===v.id).map(a=>({a,o:(v.ads.get(a.ad_id)||{d:-1}).d})).sort((p,q)=>q.o-p.o)[0];
    if(best){v.name=best.a.camp;v.url=best.a.story?"https://www.facebook.com/"+best.a.story:""}
    v.img=((R.ads||[]).find(a=>a.video_id===v.id&&a.thumb)||{}).thumb||"";
    v.camp=new Set(v.rows.filter(x=>x.d||x.t).map(x=>x.c)).size;v.who=[...new Set(v.rows.map(x=>x.g))];return v});
  const ok=L.filter(v=>v.don>0).sort((a,b)=>b.don-a.don);
  return {L:ok,noOrder:L.filter(v=>!v.don).reduce((s,v)=>s+v.tien,0),days:[...day.values()].sort((x,y)=>x.d<y.d?-1:1)}}
/* ngày video bắt đầu có chi phí (trong toàn bộ số đã lưu); chỉ biết "mới" khi số lưu có ngày trước đó mà video chưa chạy */
function avFirst(R){
  const meta=new Map((R.ads||[]).map(x=>[x.ad_id,x.video_id])),f={};
  Object.keys(R.days||{}).sort().forEach(d=>(R.days[d]||[]).forEach(([id,sp,od])=>{const v=meta.get(id);if(v&&(sp>0||od>0)&&!f[v])f[v]=d}));return f}
function avStatus(R){
  const st=R&&R.status,old=R&&R.at&&(Date.now()-new Date(R.at).getTime())>36*36e5;
  if(AV.err&&!R)return `<div class="note" style="border-left:4px solid #dc2626">⚠ ${esc(AV.err)}. Thử tải lại trang sau ít phút.</div>`;
  if(!R||!R.days||!Object.keys(R.days).length)return `<div class="note" style="border-left:4px solid #dc2626">⚠ Chưa có số quảng cáo theo video. ${st&&!st.ok?"Lần lấy gần nhất lúc "+avWhen(st.at)+" bị lỗi: "+esc((st.errors||[]).join("; ")):"Máy chủ lấy số mỗi sáng sau 9h15."}</div>`;
  if(st&&!st.ok)return `<div class="note" style="border-left:4px solid #dc2626">⚠ Lần lấy số lúc <b>${avWhen(st.at)}</b> bị lỗi, đang hiện số của lần lấy tốt gần nhất. ${esc((st.errors||[]).join("; "))}</div>`;
  if(old)return `<div class="note" style="border-left:4px solid #dc2626">⚠ Đã hơn một ngày chưa có số mới, đang hiện số cũ.</div>`;
  return ""}
/* bên phải hàng tab: cập nhật lúc + nạp file (chỉ CEO) */
const avRight=R=>`<span class="sp" style="flex:1"></span>${R&&R.at?`<span class="hint" style="margin:0">Cập nhật lúc ${avWhen(R.at)}</span>`:""}${ME&&ME.role==="admin"?`<label class="btn sm" style="cursor:pointer" title="Nạp file số quảng cáo theo video (cùng dạng máy chủ gửi mỗi sáng)">⬆ Nạp file<input type="file" accept=".json,application/json" data-avf="1" hidden></label>`:""}`;
function pAdsVideo(m){
  avLoad();const R=AV.raw,hasD=R&&R.days&&Object.keys(R.days).length,rg=hasD?avRange(R):null,who=AV.who;
  const all=hasD?avGroup(R,rg,""):null,G=hasD?avGroup(R,rg,who):null,FS=hasD?avFirst(R):{},d0=hasD?rg.first:"",dE=hasD?rg.end:"";
  const isNew=v=>{const f=FS[v.id];return !!f&&f>d0&&(AV.nw==="w"?f>=avAdd(dE,-6):AV.nw==="m"?f.slice(0,7)===dE.slice(0,7):f>=avAdd(dE,-6))};
  const rOf=v=>v.tien?v.dt/v.tien:0,mn=AV.rmin===""?null:+AV.rmin,mx2=AV.rmax===""?null:+AV.rmax;
  const SK={don:v=>v.don,camp:v=>v.camp,tien:v=>v.tien,tpd:v=>v.tien/(v.don||1),dt:v=>v.dt,ro:rOf,from:v=>FS[v.id]||""};
  const L=(G?G.L:[]).filter(v=>!AV.nw||isNew(v)).filter(v=>(mn===null||rOf(v)>=mn)&&(mx2===null||rOf(v)<mx2)).sort((a,b)=>{const f=SK[AV.sk]||SK.don,x=f(a),y=f(b);return (x<y?-1:x>y?1:0)*AV.sd||b.don-a.don})
  const th=(k,t,n)=>`<th${n?' class="n"':""} data-avs="${k}" style="cursor:pointer;user-select:none" title="Bấm để sắp xếp">${t} <span style="color:${AV.sk===k?"#4a3fc4":"#b5b2cf"}">${AV.sk===k?(AV.sd<0?"▼":"▲"):"⇅"}</span></th>`,gs=all?[...new Set(all.L.flatMap(v=>v.who))].sort():[];
  const box=(l,v,c)=>`<div class="kpi"><div class="kb"><div class="l">${l}</div><div class="v"${c?` style="color:${c}"`:""}>${v}</div></div></div>`,don=L.reduce((s,v)=>s+v.don,0),tien=L.reduce((s,v)=>s+v.tien,0),dt=L.reduce((s,v)=>s+v.dt,0),roas=tien?dt/tien:0;
  const RG=[["1","Hôm qua"],["7","7 ngày"],["30","30 ngày"],["c","Chọn ngày"]];
  const mx=G?Math.max(1,...G.days.map(x=>x.o)):1,mt=G?Math.max(1,...G.days.map(x=>x.t)):1;
  const roasC=r=>r&&r<4?"#c0392b":"#18864b";
  m.innerHTML=avStatus(R)+(hasD?`
  <div class="filters" style="margin:6px 0 10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sm${who?"":" pri"}" data-avw="">Tất cả</button>${gs.map(g=>`<button class="btn sm${who===g?" pri":""}" data-avw="${esc(g)}">${esc(g)}</button>`).join(" ")}<span style="flex:1"></span>
   <button class="btn sm${AV.nw==="w"?" pri":""}" data-avn="w" title="Video bắt đầu chạy trong 7 ngày gần nhất">Video mới tuần này</button><button class="btn sm${AV.nw==="m"?" pri":""}" data-avn="m" title="Video bắt đầu chạy trong tháng này">Video mới tháng này</button><span style="width:10px"></span>
   ${RG.map(([k,t])=>`<button class="btn sm${AV.rg===k?" pri":""}" data-avr="${k}">${t}</button>`).join("")}${AV.rg==="c"?` <input type="date" data-avd="from" value="${rg.a}" max="${rg.end}"> – <input type="date" data-avd="to" value="${rg.b}" min="${rg.first}" max="${rg.end}">`:""}</div>
  <div class="filters" style="margin:0 0 10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><b style="font-size:13px">Lọc ROAS</b> từ <input type="number" step="0.1" min="0" data-avrr="rmin" value="${esc(AV.rmin)}" style="width:70px"> đến <input type="number" step="0.1" min="0" data-avrr="rmax" value="${esc(AV.rmax)}" style="width:70px">
   ${[["Trên 2","2",""],["Trên 3","3",""],["Dưới 2","","2"],["Dưới 1","","1"]].map(([t,a,b])=>`<button class="btn sm${AV.rmin===a&&AV.rmax===b?" pri":""}" data-avrp="${a}|${b}">${t}</button>`).join("")}${AV.rmin!==""||AV.rmax!==""?`<button class="btn sm ghost" data-avrp="|">Bỏ lọc</button>`:""}</div>
  <div class="grid kpis">${box("Video ra đơn",L.length)}${box("Đơn",avN(don))}${box("Tiền quảng cáo (gồm thuế)",avN(tien))}${box("Tiền / đơn",avN(tien/(don||1)))}${box("Doanh thu",avN(dt))}${box("ROAS",roas?roas.toFixed(1).replace(".",","):"—",roas?roasC(roas):"")}</div>
  <section class="card"><div class="pad"><b>Đơn theo ngày (cột tím) và tiền quảng cáo (cột hồng)</b>
   <div style="display:flex;align-items:flex-end;gap:8px;height:110px;margin-top:8px">${G.days.map(x=>`<div style="flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;font-size:11px;color:#6b6f8c" title="${avDM(x.d)}: ${x.o} đơn, ${avN(x.t)}đ"><div style="display:flex;align-items:flex-end;gap:2px;width:70%;max-width:46px;height:calc(100% - 16px)"><i style="flex:1;background:#8b7cf0;border-radius:4px 4px 0 0;height:${Math.max(2,x.o/mx*100)}%"></i><i style="flex:1;background:#ffb3d1;border-radius:4px 4px 0 0;height:${Math.max(2,x.t/mt*100)}%"></i></div>${avDM(x.d)}</div>`).join("")}</div></div></section>
  <section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>Video (chiến dịch nhiều đơn nhất)</th><th>Người chạy</th><th>Sản phẩm</th>${th("from","Chạy từ")}${th("don","Đơn",1)}${th("camp","Chiến dịch",1)}${th("tien","Tiền quảng cáo",1)}${th("tpd","Tiền / đơn",1)}${th("dt","Doanh thu",1)}${th("ro","ROAS",1)}<th></th></tr></thead><tbody>
  ${L.map(v=>{const ro=v.tien?v.dt/v.tien:0;return `<tr class="clk" data-avo="${esc(v.id)}"><td>${v.img?`<img src="${esc(v.img)}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:8px;display:block">`:""}</td><td>${esc(v.name)}</td><td>${esc(v.who.join(", "))}</td><td>${esc(avSp(v.name))}</td><td>${FS[v.id]?avDM(FS[v.id]):""}${FS[v.id]&&FS[v.id]>d0&&FS[v.id]>=avAdd(dE,-6)?' <span class="pill pnk">Mới</span>':""}</td><td class="n"><b>${v.don}</b></td><td class="n">${v.camp}</td><td class="n">${avN(v.tien)}</td><td class="n"><b>${avN(v.tien/v.don)}</b></td><td class="n">${avN(v.dt)}</td><td class="n" style="color:${roasC(ro)};font-weight:700">${ro?ro.toFixed(1).replace(".",","):"—"}</td><td>${v.url?`<a href="${esc(v.url)}" target="_blank" rel="noopener">Xem video</a>`:""}</td></tr>`+(AV.open===v.id?`<tr style="background:#f6f4ff"><td colspan="12"><div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:6px 4px;font-size:13px"><div><b>Theo ngày của video này</b><table class="tbl"><thead><tr><th>Ngày</th><th class="n">Đơn</th><th class="n">Tiền</th><th class="n">Tiền / đơn</th></tr></thead><tbody>${v.dl.map(x=>`<tr><td>${avDM(x.d)}</td><td class="n">${x.o}</td><td class="n">${avN(x.t)}</td><td class="n">${x.o?avN(x.t/x.o):""}</td></tr>`).join("")}</tbody></table></div><div><b>Theo chiến dịch</b><table class="tbl"><thead><tr><th>Chiến dịch · quảng cáo</th><th>Người</th><th class="n">Đơn</th><th class="n">Tiền</th></tr></thead><tbody>${v.rows.map(r=>`<tr><td>${esc(r.c)} · ${esc(r.a)}</td><td>${esc(r.g)}</td><td class="n">${r.d}</td><td class="n">${avN(r.t)}</td></tr>`).join("")}</tbody></table></div></div></td></tr>`:"")}).join("")||`<tr><td colspan="12" class="empty">Không có video nào theo bộ lọc này.</td></tr>`}</tbody></table></div>
  <p class="hint pad">Bấm một dòng để xem từng ngày và từng chiến dịch của video. Tiền quảng cáo = đã chạy x1,1 (gồm thuế 10%); ROAS = doanh thu ÷ tiền quảng cáo, dưới 4 tô đỏ. Doanh thu tính đơn chưa hủy, đơn đếm theo mã quảng cáo ghi trên đơn Pancake. "Chạy từ" là ngày video bắt đầu có chi phí trong số đã lưu (từ ${avDM(d0)}); "Mới" = bắt đầu chạy trong 7 ngày gần nhất. Video có chi phí nhưng chưa ra đơn không tính${G.noOrder?` (khoảng ${avN(G.noOrder)} gồm thuế)`:""}.</p></section>`:"");
  m.querySelectorAll("[data-avw]").forEach(b=>b.onclick=()=>{AV.who=b.dataset.avw;AV.open="";renderMain()});
  m.querySelectorAll("[data-avn]").forEach(b=>b.onclick=()=>{AV.nw=AV.nw===b.dataset.avn?"":b.dataset.avn;AV.open="";renderMain()});
  m.querySelectorAll("[data-avs]").forEach(h=>h.onclick=()=>{const k=h.dataset.avs;if(AV.sk===k)AV.sd=-AV.sd;else{AV.sk=k;AV.sd=-1}AV.open="";renderMain()});
  m.querySelectorAll("[data-avrp]").forEach(b=>b.onclick=()=>{const [a,c]=b.dataset.avrp.split("|");AV.rmin=a;AV.rmax=c;AV.open="";renderMain()});
  m.querySelectorAll("[data-avrr]").forEach(i=>i.onchange=()=>{AV[i.dataset.avrr]=i.value;AV.open="";renderMain()});
  m.querySelectorAll("[data-avr]").forEach(b=>b.onclick=()=>{AV.rg=b.dataset.avr;AV.open="";renderMain()});
  m.querySelectorAll("[data-avd]").forEach(i=>i.onchange=()=>{AV[i.dataset.avd]=i.value;renderMain()});
  m.querySelectorAll("[data-avo]").forEach(r=>r.onclick=e=>{if(e.target.closest("a"))return;AV.open=AV.open===r.dataset.avo?"":r.dataset.avo;renderMain()});
}
/* Gộp 15/12 (chị Hoa duyệt): một mục "Video quảng cáo" trong menu Digital, hai tab: Thư viện (trang cũ, giữ nguyên) và Đang ra đơn trên Facebook. */
const avLib=PAGES.dg_lib;
PAGES.dg_lib=m=>{
  const t=AV.tab==="fb"?"fb":"lib";
  m.innerHTML=`<div class="filters" style="margin:0 0 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn sm${t==="lib"?" pri":""}" data-avt="lib">Thư viện video</button> <button class="btn sm${t==="fb"?" pri":""}" data-avt="fb">Đang ra đơn trên Facebook</button>${t==="fb"?avRight(AV.raw):""}</div><div id="avbody"></div>`;
  const fi=m.querySelector("[data-avf]");if(fi)fi.onchange=async()=>{const f=fi.files&&fi.files[0];if(!f)return;try{const r=await svApi("/api/hub/ads-video-upload",{method:"POST",body:await f.text()});toast(r.good?"Đã nạp "+r.ads+" dòng quảng cáo":"File chưa đủ số liệu, trang vẫn giữ số cũ");AV.at=0;avLoad(true)}catch(e){toast("Không nạp được: "+(e.message||"file sai dạng"))}fi.value=""};
  m.querySelectorAll("[data-avt]").forEach(b=>b.onclick=()=>{AV.tab=b.dataset.avt;renderMain()});
  (t==="fb"?pAdsVideo:avLib)(m.querySelector("#avbody"));
};
PAGES.dg_vid=m=>{AV.tab="fb";PAGES.dg_lib(m)};
/* menu Digital: một mục "Video quảng cáo"; Kho video và Video win chỉ ẩn ở đây (vẫn có ở menu Content) */
(function(){try{
  const st=PAGE_SETS.find(x=>x.n==="Digital Marketing");
  if(st){const k=st.ids.indexOf("dg_lib");if(k>=0)st.labels[k]="Video quảng cáo";
    ["dg_kho","dg_win"].forEach(id=>{const i=st.ids.indexOf(id);if(i>=0){st.ids.splice(i,1);st.labels.splice(i,1)}})}
  const mk=MODULES.find(x=>x.k==="mkt");
  if(mk&&!mk._vid){mk._vid=1;const g0=mk.groups;mk.groups=function(){const r=g0.apply(this,arguments);r.forEach(gr=>{const arr=gr[1];
    arr.forEach(it=>{if(it&&it[0]==="dg_lib")it[1]="Video quảng cáo"});
    for(let i=arr.length-1;i>=0;i--)if(arr[i]&&(arr[i][0]==="dg_kho"||arr[i][0]==="dg_win"))arr.splice(i,1)});return r}}
}catch(e){console.warn("menu video quảng cáo",e)}})();
