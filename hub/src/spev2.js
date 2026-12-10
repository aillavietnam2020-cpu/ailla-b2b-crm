/* =====================================================================
   TRANG SHOPEE BẢN MỚI (chị Hoa duyệt demo 28/10/2026, cùng khung trang TikTok bản mới tiktokv2.js).
   Đè lên PAGES.bc_shopee của shopee.js; giữ nguyên cách tải file / lưu (speUpCard, speSumCard ở trang con "Tải file").
   - Quản trị: chọn Cả 2 shop / từng shop; 6 ô số; so sánh 2 shop; cơ cấu doanh thu (theo shop, tiếp thị liên kết);
     cơ cấu chi phí (bấm phí sàn / chi riêng / chi chung để xổ); top sản phẩm gộp 2 shop; cột phải cảnh báo & đề xuất tuần / tháng.
   - Vận hành: doanh thu, đơn, món, quảng cáo, ROI, hủy/hoàn; việc tuần này; 4 thẻ (Quảng cáo, Tiếp thị liên kết,
     Đơn hàng & CSKH, Doanh thu theo tuần); top sản phẩm kèm mức ưu tiên quảng cáo, không có lãi (số từ /api/hub/shopee/ops).
   Hàm tính ở spebc.js. Chi riêng / chi chung đọc từ Sổ chi phí (kênh "Shopee Mall", "Shopee thường"), không sửa ở đây.
   Dùng chung CSS tb-* của tiktokv2.js.
   ===================================================================== */
const SPB={shop:"all",al:"tuan",ky:"",rows:{},busy:{},ops:{},opsBusy:{}};
const spbShops=()=>SPB.shop==="all"?speShopsAll():[SPB.shop];
const spbAdsMax=ky=>adsTranKenh("spe",ky);
/* CEO 06/12: lọc shop là ô chọn xổ danh sách, không bày hàng nút */
const spbChips=()=>speShopsAll().length<2?"":`<select class="tb2-sel tb2-shopsel" data-spbsel title="Chọn shop"><option value="all">Tất cả</option>${speShopsAll().map(s=>`<option value="${esc(s)}"${SPB.shop===s?" selected":""}>${esc(speShopL(s))}</option>`).join("")}</select>`;

async function spbLoadRows(ky,shop){const k=ky+"|"+shop;if(SPB.rows[k]!==undefined||SPB.busy[k])return;SPB.busy[k]=1;
  try{const r=await speApi(`/month/${ky}/${encodeURIComponent(shop)}`);SPB.rows[k]=r&&r.data?r.data.rows||[]:null}catch(e){SPB.rows[k]=null}
  SPB.busy[k]=0;if(PAGE==="bc_shopee")renderMain()}

/* Chi riêng khác (bổ thẳng cho kênh Shopee, trừ quảng cáo / phí sàn / vận chuyển đã có trong báo cáo sàn) và chi chung đã chia. */
/* 10/12 (chị Hoa duyệt): Sổ chi phí ghi kênh Shopee + ô Shop. Xem một shop: khoản ghi shop đó + phần khoản để trống chia theo doanh thu shop trong tháng. */
function spbSoCP(ky,shops){const L=(SPE.sums||[]).filter(s=>s.ky===ky),T=L.reduce((a,s)=>a+(+s.dt||0),0),w=T?L.filter(s=>shops.includes(s.shop)).reduce((a,s)=>a+(+s.dt||0),0)/T:1;
  return bcSoCP(ky,["Shopee"],"Shopee",w>=0.9999?null:{ids:shops,w})}
/* Dùng chung cho trang kênh (Shopee, Facebook): K = tên kênh ở Sổ chi phí, ten = tên hiện trong câu báo thiếu số. */
function bcSoCP(ky,K,ten,sh){
  const out={rieng:null,chung:null,whyR:"",whyC:""};
  if(typeof scPBRows!=="function"){out.whyR=out.whyC="Sổ chi phí chưa nạp";return out}
  const keep={from:PERIOD.from,to:PERIOD.to};
  try{PERIOD.from=ky+"-01";PERIOD.to=tbKyEnd(ky);if(typeof scNap==="function")scNap();
    const rows=scPBRows(),vOf=x=>!sh?(+x.t||0):scShopOf(x)?(sh.ids.includes(scShopOf(x))?+x.t||0:0):(+x.t||0)*sh.w,by=(L,f)=>{const o={};L.forEach(x=>{const n=f(x);o[n]=(o[n]||0)+vOf(x)});return Object.entries(o).filter(e=>Math.round(e[1])).map(([n,t])=>({n,t})).sort((a,b)=>b.t-a.t)};
    const tru=typeof SC_PL_TRU!=="undefined"?SC_PL_TRU:[];
    out.rieng=by(rows.filter(x=>K.includes(x.k)&&x.st!=="Chờ duyệt"&&!tru.includes(x.g)&&!/^H/.test(String(scG(x.g).lo||""))),x=>scG(x.g).n);
    if(!out.rieng.length){out.rieng=null;out.whyR="Sổ chi phí tháng này chưa ghi khoản nào cho "+ten}
    if(typeof scChiaPB==="function"){const CH=scChiaPB(rows);
      if(CH.loi&&CH.loi.length)out.whyC="Chi chung chưa chia: "+CH.loi.join("; ");
      else{const o={};K.forEach(k=>Object.entries((CH.kenh||{})[k]||{}).forEach(([g,t])=>{o[g]=(o[g]||0)+t*(sh?sh.w:1)}));
        out.chung=Object.entries(o).map(([g,t])=>({n:scG(g).n,t})).filter(x=>Math.round(x.t)).sort((a,b)=>b.t-a.t);
        if(!out.chung.length){out.chung=null;out.whyC="Sổ chi phí tháng này chưa có chi chung chia cho "+ten}}}
    else out.whyC="Chưa có quy tắc chia chi chung";
  }catch(e){out.rieng=null;out.chung=null;out.whyR=out.whyC="Không đọc được Sổ chi phí"}
  finally{PERIOD.from=keep.from;PERIOD.to=keep.to}
  return out;
}

/* ---------- Quản trị ---------- */
function spbCost(M,so){
  const dt=M.dt,sum=a=>(a||[]).reduce((s,x)=>s+(+x.t||0),0),R=so.rieng?sum(so.rieng):null,C=so.chung?sum(so.chung):null,ln=R!=null&&C!=null?M.lai-R-C:null;
  const bar=[["Giá vốn",M.gv,"#8a8799"],["Phí sàn",M.phi,"#e07a3f"],["Quảng cáo",M.ads,"#e2494a"]].concat(R?[["Chi riêng",R,"#b06ab3"]]:[]).concat(C?[["Chi chung",C,"#5d6d8e"]]:[]).concat([[ln!=null?"Lợi nhuận ròng":"Lãi đóng góp",ln!=null?ln:M.lai,"#17804a"]]);
  const row=(k,c,n,t,h,sub)=>{const has=sub&&sub.length;
    return `<tr class="${has?"tb-tg":""}" ${has?`data-tbtg="${k}"`:""}><td>${has?`<span class="tb-car" data-car="${k}">▸</span>`:`<span class="tb-car"></span>`}<span class="tb-dot" style="background:${c}"></span>${has?`<b>${esc(n)}</b>`:esc(n)}${h?` <span class="tb2-i" title="${esc(h)}">ⓘ</span>`:""}</td><td class="n">${t==null?`<span class="hint">chưa có số</span>`:tbF(t)}</td><td class="n">${t==null?"":tbP(t,dt)}</td></tr>`
     +(has?sub.map(x=>`<tr class="tb-sub" data-tbs="${k}" style="display:none"><td>${esc(x.n)}</td><td class="n">${tbF(x.t)}</td><td class="n">${tbP(x.t,dt)}</td></tr>`).join(""):"")};
  const sh=M.shops.length>1?" · "+M.shops.map(s=>speShopL(s.shop)+" "+tr(s.ads)).join(" · "):"";
  return {ln,html:`<section class="card">${tb2H("Cơ cấu chi phí","trên doanh thu thực "+tr(dt))}
   <div class="tb-bar tb2-bar">${bar.filter(b=>b[1]>0).map(([n,t,c])=>{const ty=dt?t/dt:0;return `<div style="width:${(ty*100).toFixed(2)}%;background:${c}" title="${esc(n)} ${tbF(t)}">${ty>=0.12?esc(n)+" "+tbP(t,dt):ty>=0.05?tbP(t,dt):""}</div>`}).join("")}</div>
   ${tb2T(["Khoản","n:Số tiền (đ)","n:% DT"],[
     row("gv","#8a8799","Giá vốn hàng bán",M.gv,M.dtUocGv?"chưa tính giá vốn của "+tr(M.dtUocGv)+" doanh thu (chưa khai Quy đổi mã kênh Shopee), không ước":"theo Quy đổi mã các sàn và Giá vốn SKU"),
     row("phi","#e07a3f","Phí sàn Shopee",M.phi,"bấm để xem từng loại phí",M.fees),
     row("ads","#e2494a","Quảng cáo Shopee (Dịch vụ Hiển thị)",M.ads,"đã bỏ tiền nạp ví"+sh),
     `<tr class="tb-sum"><td>Lãi đóng góp kênh</td><td class="n">${tbF(M.lai)}</td><td class="n">${tbP(M.lai,dt)}</td></tr>`,
     row("rieng","#b06ab3","Chi phí riêng khác của kênh",R,so.rieng?"bấm để xem từng khoản · Sổ chi phí":so.whyR,so.rieng),
     row("chung","#5d6d8e","Chi phí chung phân bổ",C,so.chung?"bấm để xem · theo Quy tắc phân bổ ở Sổ chi phí":so.whyC,so.chung),
     `<tr class="tb-sum"><td>Lợi nhuận ròng kênh</td><td class="n">${ln==null?`<span class="hint">chưa có số</span>`:tbF(ln)}</td><td class="n">${ln==null?"":tbP(ln,dt)}</td></tr>`],"tb2-cost")}</section>`};
}

function spbAdmBody(ky){
  const shops=spbShops(),sums=(SPE.sums||[]).filter(s=>s.ky===ky&&shops.includes(s.shop)),miss=shops.filter(s=>!sums.some(x=>x.shop===s));
  sums.forEach(s=>spbLoadRows(ky,s.shop));
  const M=speBcMonth(sums.map(s=>({s,rows:SPB.rows[ky+"|"+s.shop]||null}))),dt=M.dt,adsMax=spbAdsMax(ky),so=spbSoCP(ky,sums.map(s=>s.shop)),CO=spbCost(M,so);
  const W=speBcWeeks(sums,ky),last2=speBcLast2(W),L=speShopL;
  /* chị Hoa 10/12: cảnh báo theo kỳ ở ô thời gian trên cùng, không có nút 7 ngày / Tháng riêng trong trang */
  const AL=speBcAlerts({M,miss,adsMax,label:L});
  /* CEO 06/12: trình bày theo chuẩn báo cáo kênh (giống TikTok Shop) */
  const kp=tb2K([tb2C("Doanh thu thực",tr(dt),nf(M.don)+" đơn · TB "+tr(M.aov)+"/đơn","main"),tb2C("Giá vốn",tr(M.gv),M.dtUocGv?tbP(M.gv,dt-M.dtUocGv)+" doanh thu có giá vốn":tbP(M.gv,dt)+" doanh thu"),tb2C("Phí sàn",tr(M.phi),tbP(M.phi,dt)+" doanh thu"),tb2C("Quảng cáo Shopee",tr(M.ads),tbP(M.ads,dt)+" · ngưỡng "+tbP(adsMax,1)),tb2C("Lãi đóng góp kênh",`<span class="up">${tr(M.lai)}</span>`,tbP(M.lai,dt)+" · trước chi chung"),tb2C("Lợi nhuận ròng kênh",CO.ln==null?"chưa có số":`<span class="up">${tr(CO.ln)}</span>`,CO.ln==null?"chờ Sổ chi phí đủ số":tbP(CO.ln,dt)+" · sau chi chung",CO.ln==null?"na":"")])
   +(M.dtUocGv?`<div class="tb2-note">⚠ Giá vốn chưa tính ${tr(M.dtUocGv)} doanh thu (chưa khai Quy đổi mã kênh Shopee), nên lãi thật có thể thấp hơn.</div>`:"");
  const ss=M.shops.length>1||miss.length?`<section class="card">${tb2H(`So sánh ${shops.length} shop`,"chọn shop ở ô trên để xem riêng")}
   ${tb2T(["Shop","n:Doanh thu thực","n:Đơn","n:Phí sàn","n:Quảng cáo","n:ROI quảng cáo","n:Hủy / hoàn","n:Lãi đóng góp"],M.shops.map(s=>`<tr><td>${esc(L(s.shop))}${s.den?` <small class="hint">· đến ${speVn(s.den).slice(0,5)}</small>`:""}</td><td class="n">${tr(s.dt)}</td><td class="n">${nf(s.don)}</td><td class="n">${tr(s.phi)} · ${tbP(s.phi,s.dt)}</td><td class="n">${tr(s.ads)} · ${tbP(s.ads,s.dt)}</td><td class="n">${tbX(s.roi)}</td><td class="n${s.hhRate>0.15?" t-red":""}">${tbP(s.hhRate,1)}</td><td class="n${s.lai<0?" t-red":""}">${tr(s.lai)} · ${tbP(s.lai,s.dt)}</td></tr>`)
     .concat(miss.map(s=>`<tr><td>${esc(L(s))}</td><td colspan="7" class="hint">Chưa có báo cáo tháng này. Bấm Nhập hoặc chờ agent nạp.</td></tr>`))
     .concat(M.shops.length>1?[`<tr class="tb-sum"><td>Cộng</td><td class="n">${tr(dt)}</td><td class="n">${nf(M.don)}</td><td class="n">${tr(M.phi)} · ${tbP(M.phi,dt)}</td><td class="n">${tr(M.ads)} · ${tbP(M.ads,dt)}</td><td class="n">${tbX(M.roi)}</td><td class="n">${tbP(M.hhRate,1)}</td><td class="n">${tr(M.lai)} · ${tbP(M.lai,dt)}</td></tr>`]:[]))}</section>`:"";
  /* chị Hoa 10/12: cộng các shop lại, chỉ chia 2 nguồn: KOC và Shop tự bán (đơn không qua KOC: quảng cáo, tìm kiếm, tự nhiên) */
  const seg=[];{const koc=M.shops.reduce((a,s)=>a+(+s.koc||0),0),aff=M.shops.reduce((a,s)=>a+(+s.aff||0),0),ads=M.shops.reduce((a,s)=>a+(+s.ads||0),0),sdt=M.shops.reduce((a,s)=>a+(+s.dt||0),0);
    if(koc)seg.push({n:"Tiếp thị liên kết (KOC)",t:"Đơn có hoa hồng KOC, cộng các shop",v:koc,c:"#f6a04d",cp:aff?tr(aff)+" hoa hồng · "+tbP(aff,koc):"không có"});
    seg.push({n:"Shop tự bán",t:"Đơn không qua KOC: từ quảng cáo, tìm kiếm, khách tự vào shop. Cộng các shop",v:sdt-koc,c:"#ee4d2d",cp:tr(ads)+" quảng cáo"})}
  let acc=0;const cg=seg.map(x=>{const a=acc;acc+=dt?x.v/dt*100:0;return `${x.c} ${a}% ${acc}%`}).join(",");
  const co=`<section class="card">${tb2H("Cơ cấu doanh thu",`<span title="Shopee không chia doanh thu theo video / live như TikTok: chia theo shop và tiếp thị liên kết (đơn có hoa hồng KOC)">theo shop và tiếp thị liên kết ⓘ</span>`)}
   <div class="tb2-rev"><div class="tb-donut" style="background:conic-gradient(${cg||"#eee 0 100%"})"><div class="ct">Doanh thu<b>${tr(dt)}</b></div></div>
   <table class="tb2-t"><thead><tr><th>Nguồn</th><th class="n">Doanh thu</th><th class="n">Tỷ trọng</th><th class="n">Chi phí riêng</th></tr></thead><tbody>
   ${seg.map(x=>`<tr><td><span class="tb-dot" style="background:${x.c}"></span><span title="${esc(x.t)}">${esc(x.n)}</span></td><td class="n">${tr(x.v)}</td><td class="n">${tbP(x.v,dt)}</td><td class="n">${x.cp}</td></tr>`).join("")}
   ${M.vou?`<tr class="dim"><td colspan="3">Mã giảm giá người bán chịu (đã trừ vào doanh thu)</td><td class="n">${tr(M.vou)}</td></tr>`:""}</tbody></table></div></section>`;
  const top=M.hasRows?(()=>{const T=M.sp.slice(0,7),flag=M.sp.slice(7).filter(p=>p.dg!=="Gánh được ads"&&p.dg!=="Sát ngưỡng").slice(0,7),two=M.shops.length>1,spt=SPB.spt==="cx"&&flag.length?"cx":"sp";
    const r=(p,i)=>`<tr><td>${i+1}</td><td>${tb2Nm(p.n)}${two?` <span class="tb2-i" title="${esc(Object.entries(p.by).map(([s,v])=>L(s)+" "+tr(v)).join(" · "))}">ⓘ</span>`:""}</td><td class="n">${nf(p.q)}</td><td class="n">${tr(p.dt)}</td><td class="n">${tbP(p.dt,dt)}</td><td class="n">${p.bien==null?pill("chưa tính giá vốn","amb"):tsbRed(Math.round(p.lg))}</td><td class="n">${p.bien==null?"—":tbP(p.lg,p.dtK)}${p.bien!=null&&p.uoc?` <small class="hint">${tr(p.uoc)} chưa tính</small>`:""}</td><td>${tsbDg(p.dg)}</td></tr>`;
    return `<section class="card">${tb2H("Top sản phẩm theo doanh thu thực","",tb2Tabs([["sp","Sản phẩm"],["cx","Cần xem ("+flag.length+")"]],spt,"data-spbspt")+`<span style="flex:1"></span><span class="hint">ngưỡng biên = quảng cáo ${tbP(M.ads,dt)} + 10 điểm = ${tbP(M.ng2,1)}${M.dtUocGv?" · biên chỉ tính trên phần đã có giá vốn":""}</span>`)}
     ${tb2T(["#","Sản phẩm","n:SL","n:Doanh thu","n:% kênh","n:Lãi gộp sau phí sàn","n:Biên","Đánh giá"],(spt==="sp"?T:flag).map((p,i)=>r(p,i)))}
     <div style="text-align:right;margin-top:6px"><button class="btn sm" data-spbv="sp">Xem tất cả sản phẩm →</button></div></section>`})():`<section class="card"><p class="hint">Đang tải sản phẩm…</p></section>`;
  const S0=(SPE.sums||[]).filter(s=>s.ky===ky);
  const nm=typeof nbMiss==="function"?nbMiss("spe"):[],lk=` · <a href="${esc(nbUrl("spe"))}" target="_blank" rel="noopener">Mở Nạp &amp; kiểm báo cáo ↗</a>`;
  const side=tb2Side("",AL,"Các chỉ số trong ngưỡng.",
    shops.map(sh=>{const x=S0.find(z=>z.shop===sh),m=nm.filter(y=>y.s.id===sh).map(y=>y.t);if(m.length)return ["⚠",`${esc(L(sh))}: thiếu file ${esc(m.join(", "))}${lk}`];return x?[x.den?"⏳":"✅",`${esc(L(sh))}: ${x.den?"có số đến "+speVn(x.den).slice(0,5):"đủ file tháng "+tsbKyL(ky)}`]:["⚠",`${esc(L(sh))}: chưa có báo cáo tháng này${lk}`]})
    .concat([M.dtUocGv?["⚠",`Còn ${tr(M.dtUocGv)} doanh thu chưa có giá vốn`]:null,["📅",`Tháng ${tsbKyL(ky)} · chốt sổ ngày ${tb2Chot(ky)}`]]));
  return kp+tb2Lay(co+CO.html,ss+top,side);
}

function spbAllSp(ky){
  const shops=spbShops(),sums=(SPE.sums||[]).filter(s=>s.ky===ky&&shops.includes(s.shop));sums.forEach(s=>spbLoadRows(ky,s.shop));
  const M=speBcMonth(sums.map(s=>({s,rows:SPB.rows[ky+"|"+s.shop]||null})));
  return `<section class="card"><div class="card-h"><h2>Tất cả sản phẩm · ${tsbKyL(ky)}</h2><span class="hint">ngưỡng biên ${tbP(M.ng2,1)}</span></div>
   ${tbl(["#","Sản phẩm","Shop","SL","Doanh thu","Lãi gộp sau phí sàn","Biên","Đánh giá"],M.sp.map((p,i)=>`<tr><td>${i+1}</td><td>${esc(p.n.slice(0,80))}</td><td class="hint">${Object.keys(p.by).map(s=>esc(speShopL(s))).join(", ")}</td><td class="n">${nf(p.q)}</td><td class="n">${tr(p.dt)}</td><td class="n">${p.bien==null?pill("chưa tính giá vốn","amb"):tsbRed(Math.round(p.lg))}</td><td class="n">${p.bien==null?"—":tbP(p.lg,p.dtK)}</td><td>${tsbDg(p.dg)}</td></tr>`))}</section>`;
}

/* Báo cáo Shopee agent tải hằng ngày (chị Hoa 06/11). Shopee chưa có số tiền theo đơn trên web (Poscake chỉ có số đơn xuất kho),
   nên phần chưa có báo cáo chỉ hiện số đơn, doanh thu / phí / giá vốn / lãi để trống, không ước. */
const spbDd=d=>d?d.slice(8,10)+"/"+d.slice(5,7):"",spbAdd=(d,n)=>iso(addD(pdate(d),n));
function spbDenNote(ky,S0){const t=iso(new Date()),end=tbKyEnd(ky)<t?tbKyEnd(ky):t,shops=speShopsAll(),L=[];let tre=false;
  shops.forEach(sh=>{const s=S0.find(x=>x.shop===sh),den=s?(s.den||tbKyEnd(ky)):"";if(den>=end)return;
    if(ky===t.slice(0,7)&&(!den||den<spbAdd(t,-2)))tre=true;L.push(`${speShopL(sh)} ${den?"có số đến ngày "+spbDd(den):"chưa có báo cáo tháng này"}`)});
  if(!L.length)return "";const mn=S0.reduce((a,s)=>!a||(s.den||tbKyEnd(ky))<a?(s.den||tbKyEnd(ky)):a,""),st=mn?spbAdd(mn,1):ky+"-01",co=typeof tqCo==="function"&&st<=end?tqCo(st,end):null,n=co?co.SHOPEE||0:0;
  return `<div class="note${tre?" red":""}">${L.join(" · ")}.${n?` Sau ngày đó tới hôm nay đã có ${nf(n)} đơn xuất kho (Poscake), chưa có số tiền nên chưa cộng.`:""}${tre?" Agent chưa tải báo cáo Shopee những ngày gần đây.":""}</div>`}
function spbAdmDon(ky){const t=iso(new Date()),from=PERIOD.from.slice(0,7)===ky?PERIOD.from:ky+"-01",to0=PERIOD.to.slice(0,7)===ky?PERIOD.to:tbKyEnd(ky),to=to0>t?t:to0;
  const co=typeof tqCo==="function"?tqCo(from,to):null,n=co?co.SHOPEE||0:null,last=(SPE.sums||[]).reduce((a,s)=>{const d=s.den||tbKyEnd(s.ky);return d>a?d:a},"");
  const wait=l=>`<div style="opacity:.45">${kpi(l,"—","chờ tải báo cáo Shopee "+tsbKyL(ky))}</div>`;
  return `<div class="note">Tháng ${tsbKyL(ky)} chưa có báo cáo Shopee${last?` (mới có số đến ${spbDd(last)})`:""}: dưới đây là số đơn xuất kho, <b>chưa phải doanh thu thực</b>.</div>
   <div class="grid kpis">${kpi("Số đơn theo đơn đã lên",n==null?"…":nf(n),"đơn xuất kho Poscake, "+spbDd(from)+"–"+spbDd(to))}${wait("Doanh thu")}${wait("Phí sàn")}${wait("Giá vốn")}${wait("Quảng cáo")}${wait("Lãi đóng góp kênh")}</div>
   <section class="card"><p class="hint">Shopee chưa có số tiền theo đơn trên web, nên doanh thu, phí sàn, giá vốn, quảng cáo, lãi: <span class="hint">chờ tải báo cáo</span>. Web không ước số; có báo cáo (kể cả bản đến ngày X) là tự hiện.</p></section>`}
function spbAdmPage(m){
  if(!SPE.sums){speLoad();m.innerHTML=H("Kênh Shopee","Đang tải…");return}
  const v=SUB.bc_shopee||"tong";
  const kys=[...new Set(SPE.sums.map(s=>s.ky))].sort(),now=plYmNow();
  /* Đi theo bộ lọc ngày (chị Hoa 06/11): đổi kỳ thì về tháng của kỳ; tháng chưa có báo cáo thì xem theo đơn, không tự nhảy về tháng cũ. */
  {const pk=PERIOD.from+"|"+PERIOD.to;if(SPB.pk!==pk){SPB.pk=pk;SPB.noRep=kys.includes(now)?"":now;SPB.ky=kys.includes(now)?now:(kys[kys.length-1]||"")}}
  if(!SPB.ky||!kys.includes(SPB.ky))SPB.ky=kys.includes(now)?now:(kys[kys.length-1]||"");
  const ky=SPB.ky,S0=SPE.sums.filter(s=>s.ky===ky),den=S0.reduce((a,s)=>s.den&&(!a||s.den<a)?s.den:a,null);
  const NR=SPB.noRep&&v!=="up"?SPB.noRep:"";
  const head=H("Kênh Shopee",`Báo cáo quản trị${NR?" · "+tsbKyL(NR)+" · theo đơn, chưa có báo cáo":(ky?" · "+tsbKyL(ky):"")+(den?" · số đến "+speVn(den)+" · tạm tính":"")} · chốt sổ sáng ngày 10 tháng sau`)
   ;
  let body;
  if(v==="up"){m.innerHTML=H("Kênh Shopee","Nạp báo cáo Shopee (kế toán tải lên) · các tháng đã lưu")+`<div class="tb-acts"><button class="btn sm" data-spbv="tong">← Tổng quan</button></div>`+speUpCard()+speSumCard()+bcThangCard("spe","File & link Drive các tháng",["Doanh thu","Phí sàn","Đơn","Cập nhật"],(SPE.sums||[]).slice().sort((a,b)=>a.ky<b.ky?1:a.ky>b.ky?-1:a.shop<b.shop?-1:1).map(x=>({ky:x.ky,nhom:speShopL(x.shop),so:x.den?pill("đến "+speVn(x.den).slice(0,5),"blu"):pill("đủ tháng","grn"),cells:[speN(x.dt),speN(Math.abs(x.phi||0)),x.don?nf(x.don):"—",`<small class="hint">${bcVnAt(x.at)}</small>`]})));spbBind(m);bcLinkBind(m);
    tsbBindFiles("speup",speFiles);const sv=m.querySelector("#spe-save");if(sv)sv.onclick=speSave;const cl=m.querySelector("#spe-clr");if(cl)cl.onclick=()=>{SPE.prev=null;SPE.up={orders:[],fin:[],ads:[]};SPE.err="";renderMain()};return}
  if(NR)body=spbAdmDon(NR);
  else if(!ky)body=`<section class="card"><p class="empty">Chưa có tháng nào. Kế toán nạp file của từng shop ở <a href="${esc(nbUrl("spe"))}" target="_blank" rel="noopener">Nạp &amp; kiểm báo cáo ↗</a>.</p></section>`;
  else body=spbDenNote(ky,S0)+(v==="sp"?`<div class="tb-acts"><button class="btn sm" data-spbv="tong">← Tổng quan</button></div>`+spbAllSp(ky):spbAdmBody(ky));
  m.innerHTML=head+body;
  /* chị Hoa duyệt bản mẫu 10/12: nút chọn shop nằm trên thanh trên cùng, cạnh tên trang */
  {const h1=m.querySelector(".ph h1");if(h1)h1.insertAdjacentHTML("afterend",spbChips())}
  spbBind(m);
}
function spbBind(m){
  m.querySelectorAll("[data-spbv]").forEach(b=>b.onclick=()=>{SUB.bc_shopee=b.dataset.spbv;renderMain()});
  m.querySelectorAll("[data-spbal]").forEach(b=>b.onclick=()=>{SPB.al=b.dataset.spbal;renderMain()});
  document.querySelectorAll("[data-spbsel]").forEach(b=>b.onchange=()=>{SPB.shop=b.value;renderMain()});
  m.querySelectorAll("[data-spbspt]").forEach(b=>b.onclick=()=>{SPB.spt=b.dataset.spbspt;renderMain()});
  m.querySelectorAll("[data-spbky]").forEach(b=>b.onclick=()=>{SPB.ky=b.dataset.spbky;SPB.noRep="";SUB.bc_shopee="tong";renderMain()});
  m.querySelectorAll("[data-tbtg]").forEach(tr=>tr.onclick=()=>{const k=tr.dataset.tbtg,L=m.querySelectorAll(`[data-tbs="${k}"]`),open=L.length&&L[0].style.display==="none";L.forEach(r=>r.style.display=open?"":"none");const c=m.querySelector(`[data-car="${k}"]`);if(c)c.textContent=open?"▾":"▸"});
}

/* ---------- Vận hành ---------- */
async function spbOpsLoad(from,to){const k=from+"|"+to;if(SPB.ops[k]!==undefined||SPB.opsBusy[k])return;SPB.opsBusy[k]=1;
  try{SPB.ops[k]=await speApi(`/ops?from=${from}&to=${to}`)}catch(e){SPB.ops[k]=null}SPB.opsBusy[k]=0;if(PAGE==="bc_shopee")renderMain()}
function spbOpsPage(m){
  const from=PERIOD.from,to=PERIOD.to,key=from+"|"+to;spbOpsLoad(from,to);
  const R=SPB.ops[key];
  if(R===undefined){m.innerHTML=H("Shopee · Hiệu quả Marketing","Đang tải số liệu…");return}
  const shops=spbShops(),OM=((R&&R.months)||[]).filter(x=>shops.includes(x.shop)),ky=to.slice(0,7),L=speShopL;
  const sum=f=>OM.reduce((a,x)=>a+(+x[f]||0),0),dt=sum("dt"),don=sum("don"),mon=sum("mon"),hh=sum("hh"),ads=sum("ads"),koc=sum("koc"),hhAff=sum("hhAff"),vou=sum("vou");
  const byShop=shops.map(s=>{const X=OM.filter(x=>x.shop===s),f=k=>X.reduce((a,x)=>a+(+x[k]||0),0),d=f("dt"),h=f("hh"),a=f("ads");return {shop:s,has:X.length>0,dt:d,don:f("don"),hh:h,hhRate:d+h?h/(d+h):0,ads:a,roi:a?d/a:null,koc:f("koc"),aff:f("hhAff")}});
  const miss=byShop.filter(s=>!s.has).map(s=>s.shop),cur=OM.filter(x=>x.ky===ky);
  const W=speBcWeeks(cur.map(x=>({ky:x.ky,shop:x.shop,den:x.den,days:Object.fromEntries(Object.entries(x.days||{}).map(([d,v])=>[d,[v[0],0,0,0,v[1],v[2]]]))})),ky),last2=speBcLast2(W);
  const g={};OM.forEach(x=>(x.sp||[]).forEach(p=>{const k=speBcKey(p.n),o=g[k]||(g[k]={n:speBcName(p.n),q:0,dt:0,by:{},pri:p.pri,top:0});o.q+=p.q;o.dt+=p.dt;o.by[x.shop]=(o.by[x.shop]||0)+p.dt;if(p.dt>o.top){o.top=p.dt;o.pri=p.pri}}));
  const sp=Object.values(g).sort((a,b)=>b.dt-a.dt);
  const Mo={dt,ads,roi:ads?dt/ads:null,shops:byShop.filter(s=>s.has),sp,dtUocGv:0,hhAff,ng2:0};
  const AW=speBcAlerts({last2,label:L}),AM=speBcAlerts({M:Mo,miss,adsMax:spbAdsMax(),label:L}),todo=speBcTodo({canh:AW.canh.concat(AM.canh)});
  const kp=`<div class="grid kpis">${kpi("Doanh thu thực",OM.length?tr(dt):"—",OM.length?"sau hủy/hoàn, giảm giá shop":"chờ báo cáo tháng")}${kpi("Số đơn hàng",OM.length?nf(don):"—",don?"TB "+tr(dt/don)+"/đơn":"")}${kpi("Số món bán ra",OM.length?nf(mon):"—",don?(mon/don).toFixed(1).replace(".",",")+" món/đơn":"")}${kpi("Chi phí quảng cáo",tr(ads),dt?tbP(ads,dt)+" doanh thu · ngưỡng "+tbP(spbAdsMax(),1):"")}${kpi("ROI quảng cáo",tbX(Mo.roi),"doanh thu thực / chi quảng cáo")}${kpi("Hủy / hoàn",OM.length?tbP(hh,dt+hh):"—",OM.length?tr(hh)+" giá trị":"")}</div>`;
  const td=`<section class="card" style="padding:10px 14px"><div class="tb-todo"><b>Việc cần làm (${todo.length}):</b>${todo.length?todo.map(x=>`<span class="pill ${x.lv==="r"?"red":"amb"}">${x.team?esc(x.team)+": ":""}${esc(x.t)}</span>`).join(""):`<span class="hint">không có việc gấp</span>`}</div></section>`;
  const row=(l,v)=>`<div class="row"><span>${l}</span><b>${v}</b></div>`,al=(lv,t,d)=>`<div class="tb-al tb-${lv}" style="margin:8px 0 0"><b>${lv==="g"?"✓ ":""}${esc(t)}</b>${d?esc(d):""}</div>`;
  const card=(ic,bg,n,st,rows,als)=>`<div class="tb-team"><h3><span class="tb-ico" style="background:${bg}">${ic}</span>${n}<span style="margin-left:auto">${tbPill(st)}</span></h3>${rows}${als||""}</div>`;
  const has=byShop.filter(s=>s.has),lw=last2?last2[1]:null,pw=last2?last2[0]:null,hhMax=has.reduce((a,s)=>Math.max(a,s.hhRate),0),kd=has.filter(s=>s.koc>0);
  const day=sp.filter(p=>p.pri==="Đẩy mạnh").slice(0,2).map(p=>p.n.slice(0,28)).join(", ");
  const cards=`<h3 style="margin:4px 0 8px">Hiệu quả từng mảng</h3><div class="tb-teams tb-2">
   ${card("📣","rgba(224,49,49,.1)","Quảng cáo Shopee",Mo.roi==null?"Theo dõi":Mo.roi>=4?"Tốt":Mo.roi>=2.5?"Theo dõi":"Kém",
     row("Chi quảng cáo",tr(ads))+has.map(s=>row("ROI "+esc(L(s.shop)),tbX(s.roi))).join("")+row("Chi / đơn",don?nf(Math.round(ads/don))+"đ":"—")+(lw?row(`Tuần ${lw.a}–${lw.b}`,tr(lw.ads)+(lw.ads?" · ROI "+tbX(lw.dt/lw.ads):"")):""),
     Mo.roi>=4&&dt&&ads/dt<spbAdsMax()-0.1?al("b","Còn dư địa tăng quảng cáo",day?"Dồn cho "+day+".":""):Mo.roi!=null&&Mo.roi<2.5?al("r","ROI thấp","Rà lại sản phẩm đang chạy, cắt sản phẩm mức Giảm / Dừng."):"")}
   ${card("🤝","rgba(224,96,126,.12)","Tiếp thị liên kết (KOC)",koc?"Tốt":"Theo dõi",
     row("Doanh thu qua KOC",koc?tr(koc)+" · "+tbP(koc,dt):"—")+row("Hoa hồng KOC",hhAff?tr(hhAff)+" · "+tbP(hhAff,koc):"—")+row("ROI (doanh thu / hoa hồng)",hhAff?tbX(koc/hhAff):"—")+has.filter(s=>!s.koc).map(s=>row(esc(L(s.shop)),`<span class="hint">chưa có đơn KOC</span>`)).join(""),
     kd.length&&hhAff?al("b",has.length>kd.length?"Mở tiếp thị liên kết cho shop chưa có KOC":"Mở thêm KOC",`KOC tốn ${tbP(hhAff,koc)} doanh thu, quảng cáo tốn ${tbP(ads,dt)}.`):"")}
   ${card("📦","rgba(240,160,32,.14)","Đơn hàng & CSKH",hhMax>0.15?"Kém":hhMax>0.12?"Theo dõi":"Tốt",
     has.map(s=>row("Hủy / hoàn "+esc(L(s.shop)),`<span${s.hhRate>0.15?' class="t-red"':""}>${tbP(s.hhRate,1)} · ${tr(s.hh)}</span>`)).join("")+row("Mã giảm giá người bán chịu",vou?tr(vou):"—")+row("Món / đơn",don?(mon/don).toFixed(1).replace(".",","):"—"),
     hhMax>0.15?al("r","Hủy/hoàn cao","Gọi xác nhận đơn COD giá trị cao, xem lý do hoàn theo sản phẩm."):"")}
   ${card("📈","rgba(31,95,191,.1)","Doanh thu theo tuần",last2&&lw.dt<pw.dt*0.85?"Theo dõi":"Tốt",
     W.filter(w=>w.dt>0).map(w=>row(`${String(w.a).padStart(2,"0")}–${String(w.b).padStart(2,"0")}/${ky.slice(5)}${w.du?"":" (chưa đủ)"}`,tr(w.dt)+" · "+nf(w.don)+" đơn")).join("")||`<p class="hint">Chưa có số theo ngày tháng ${tsbKyL(ky)}.</p>`,
     AW.canh.slice(0,2).map(a=>al(a.lv,a.t,a.d)).join(""))}</div>`;
  const two=shops.length>1;
  const top=`<section class="card"><div class="card-h"><h2>Top sản phẩm bán chạy</h2><span class="hint">team thấy số bán, không thấy lãi · "Ưu tiên quảng cáo" do web tính từ biên lãi bên quản trị</span></div>
   ${sp.length?tbl(["#","Sản phẩm","Số bán","Doanh thu","% kênh","Ưu tiên quảng cáo"],sp.slice(0,8).map((p,i)=>`<tr><td><span class="tb-rk">${i+1}</span></td><td>${esc(p.n.slice(0,60))}${two?`<br><small class="hint">${Object.entries(p.by).map(([s,v])=>esc(L(s))+" "+tr(v)).join(" · ")}</small>`:""}</td><td class="n">${nf(p.q)}</td><td class="n">${tr(p.dt)}</td><td class="n">${tbP(p.dt,dt)}</td><td>${tbPill(p.pri)}</td></tr>`)):`<p class="empty">Chờ kế toán tải báo cáo Shopee.</p>`}</section>`;
  m.innerHTML=H("Shopee · Hiệu quả Marketing",(miss.length?"chưa có báo cáo "+miss.map(L).join(", ")+" · ":"")+(OM.length?"số đến "+speVn(OM.reduce((a,x)=>x.den&&(!a||x.den<a)?x.den:a,"")||to):""))
   +`<div class="tb-acts">${spbChips()}</div>`+kp+td+cards+top
   +srcNote("Doanh thu thực, đơn, hủy/hoàn, quảng cáo, KOC, top sản phẩm: báo cáo Shopee từng shop do kế toán / agent tải (đơn hàng, Tài chính › Doanh thu, lịch sử giao dịch Dịch vụ Hiển thị).");
  spbBind(m);
}
PAGES.bc_shopee=m=>{if(!speAcct()){m.innerHTML=H("Kênh Shopee","Cần đăng nhập tài khoản web để xem số Shopee.");return}if(tsbAdm())return spbAdmPage(m);spbOpsPage(m)};
