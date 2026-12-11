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
  /* 11/12 CEO duyệt demo Shopee kiểu dashboard: bố cục mới ở spb3 (cuối tệp); lỗi thì giữ bản cũ bên dưới */
  try{return spb3(ky,{M,so,CO,adsMax,AL,miss,shops,co,ss,top,side})}catch(e){console.error("Shopee bố cục mới lỗi, giữ bản cũ:",e)}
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
   ${typeof kc4CostWait==="function"/* CEO 12/12: tháng chưa có báo cáo cũng đủ các khối như tháng đã chốt; doanh thu, phí sàn, giá vốn, quảng cáo nằm trong cơ cấu chi phí, ghi chờ báo cáo */?(typeof FBV3_CSS==="string"?FBV3_CSS:"")+`<div class="tq3x kc4x">`+kc4Lay({kp:[{l:"Số đơn theo đơn đã lên",v:n==null?"…":nf(n),s:"đơn xuất kho Poscake, "+spbDd(from)+"–"+spbDd(to)}].concat([["Doanh thu thực","chờ báo cáo"],["Chi phí kênh","chờ báo cáo"],["Chi phí chung phân bổ","chưa phân bổ"],["Lãi đóng góp kênh","chờ báo cáo"],["Lợi nhuận ròng kênh","chưa có số"]].map(([l,na])=>({l,na,s:"chờ tải báo cáo Shopee "+tsbKyL(ky)}))),
      co:kc4CoWait("Cơ cấu doanh thu","theo shop và tiếp thị liên kết, có khi tải báo cáo"),
      sub:[{l:"Số đơn",v:n==null?"…":nf(n),s:"đơn xuất kho Poscake, chưa trừ hủy, hoàn"}].concat(["Tỷ lệ hoàn","Giá trị đơn TB","ROI quảng cáo"].map(l=>({l,v:"—",s:"chờ báo cáo"})),[{l:"Quảng cáo sau thuế / doanh thu thực",v:"—",s:"chờ báo cáo",wide:1}]),
      side:kc4SideWait([["amb",`Chờ báo cáo Shopee ${tsbKyL(ky)}${last?` (mới có số đến ${spbDd(last)})`:""}: doanh thu, phí sàn, giá vốn, quảng cáo`]]),
      cost:kc4CostWait([{l:"Giá vốn hàng bán",v:null,col:"#3c9a2e"},{l:"Phí sàn Shopee",v:null,col:"#1e5bb8"},{l:"Quảng cáo Shopee",v:null,col:"#f58a1f"},{l:"Chi phí riêng khác của kênh",v:null,col:"#8a6fb0"}],"sp4w"),flow:kc4Flow(null,null,null,null,null)})+`<div id="spb3-pn" hidden></div></div>`:`<div class="grid kpis">${kpi("Số đơn theo đơn đã lên",n==null?"…":nf(n),"đơn xuất kho Poscake, "+spbDd(from)+"–"+spbDd(to))}${wait("Doanh thu")}${wait("Phí sàn")}${wait("Giá vốn")}${wait("Quảng cáo")}${wait("Lãi đóng góp kênh")}</div>`}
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
  if(typeof spb3Bind==="function")spb3Bind(m);
}

/* ---------- 11/12 CEO duyệt demo "Shopee kiểu dashboard" (demo-shopee-dashboard-11-12.html, theo Facebook, TikTok Shop) ----------
   5 ô số so tháng trước → cơ cấu doanh thu + 4 ô bấm mở chi tiết → so sánh shop + doanh thu, chi phí, lợi nhuận (gọn) → top sản phẩm.
   Cột phải "Việc cần làm": cảnh báo, đề xuất cũ giữ nguyên + việc đọc từ số trang này; bấm mở cửa sổ có đề xuất, nút mở trang xử lý, Giao việc.
   Quy tắc CEO 11/12: không bỏ, chỉ thêm, dời. Lỗi thì spbAdmBody tự về bản cũ. */
const SPB3={mang:"",hideAl:0,V:[],pn:{}};
function spb3(ky,c){
  const {M,so,CO,adsMax,AL,miss,shops,co,ss,top,side}=c,dt=M.dt,L=speShopL,ld=L;
  /* tháng trước: cộng đúng các shop đang xem */
  const pk=(()=>{const d=new Date(Date.UTC(+ky.slice(0,4),+ky.slice(5,7)-2,1));return d.toISOString().slice(0,7)})();
  const sumsP=(SPE.sums||[]).filter(s=>s.ky===pk&&shops.includes(s.shop)),MP=sumsP.length===shops.length?speBcMonth(sumsP.map(s=>({s,rows:null}))):null,pm="T"+(+pk.slice(5));
  const chg=(a,b,low)=>{if(!MP||!b||a==null)return "";const v=(a-b)/b,up=v>=0;return `<b class="${up!==!!low?"tq3-up":"tq3-dn"}">${up?"↑":"↓"} ${(Math.abs(v)*100).toFixed(1).replace(".",",")}%</b> so ${pm}`};
  const SD={grn:"#17915f",amb:"#f5a524",red:"#d92d20"};
  const kt=(l,v,ch,sub,st)=>`<div class="card tq3-k"><div class="tq3-hd">${kpIco(l)}<small>${esc(l)}</small>${st?`<i class="tq3-sd" style="background:${SD[st]}"></i>`:""}</div><div class="tq3-v">${v}</div>${ch?`<small>${ch}</small>`:""}${tq3Ln(sub)}</div>`;
  const phiUp=MP&&MP.dt&&M.phi/dt>MP.phi/MP.dt+0.01,qcHi=adsMax&&M.ads/dt>adsMax;
  const kp=`<div class="tq3-kp">${kt("Doanh thu thực",tr(dt),chg(dt,MP&&MP.dt),nf(M.don)+" đơn · TB "+tr(M.aov)+"/đơn")}
   ${kt("Giá vốn",tr(M.gv),chg(M.gv,MP&&MP.gv,1),M.dtUocGv?tbP(M.gv,dt-M.dtUocGv)+" doanh thu · phần có giá vốn":tbP(M.gv,dt)+" doanh thu")}
   ${kt("Phí sàn",tr(M.phi),chg(M.phi,MP&&MP.phi,1),tbP(M.phi,dt)+" doanh thu"+(MP&&MP.dt?" · "+pm+": "+tbP(MP.phi,MP.dt):""),phiUp?"amb":"")}
   ${kt("Quảng cáo",qcHi?`<span class="tq3-dn">${tr(M.ads)}</span>`:tr(M.ads),chg(M.ads,MP&&MP.ads,1),tbP(M.ads,dt)+" doanh thu · ngưỡng "+tbP(adsMax,1),qcHi?"red":"")}
   ${kt("Lãi đóng góp kênh",`<span class="${M.lai<0?"tq3-dn":""}">${tr(M.lai)}</span>`,chg(M.lai,MP&&MP.lai),tbP(M.lai,dt)+" doanh thu · trước chi chung",M.lai<0?"red":"grn")}</div>`
   +(M.dtUocGv?`<div class="tb2-note">⚠ Giá vốn chưa tính ${tr(M.dtUocGv)} doanh thu (chưa khai Quy đổi mã kênh Shopee), nên lãi thật có thể thấp hơn.</div>`:"");
  /* bốn ô bấm mở chi tiết */
  /* CEO 11/12: biểu đồ nhỏ theo ngày như Facebook (số ngày lấy từ báo cáo từng shop đang xem) */
  const dS={};(SPE.sums||[]).filter(s=>s.ky===ky&&shops.includes(s.shop)).forEach(s=>Object.entries(s.days||{}).forEach(([d,x])=>{const o=dS[d]||(dS[d]=[0,0,0,0,0,0]);for(let i=0;i<6;i++)o[i]+=+x[i]||0}));
  const dK=Object.keys(dS).sort(),FT={don:tq3Sp(dK.map(d=>dS[d][4]),"#1e5bb8"),roi:tq3Sp(dK.map(d=>dS[d][5]?dS[d][0]/dS[d][5]:0),"#f58a1f"),
    hh:`<div class="tq3-ft" style="flex-direction:column;align-items:stretch;justify-content:flex-end;gap:5px">${M.shops.map(s=>`<div style="display:flex;gap:6px;align-items:center;font-size:11.5px;color:#6b7280"><span style="width:70px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(L(s.shop))}</span><span class="tq3-bar" style="flex:1"><i style="width:${Math.min(100,(s.hhRate||0)*400)}%;background:#d92d20"></i></span><b>${tbP(s.hhRate,1)}</b></div>`).join("")}</div>`};
  const ln=CO.ln;
  const q4=[["don","Đơn hàng",nf(M.don),chg(M.don,MP&&MP.don),"TB "+tr(M.aov)+"/đơn"],
    ["hh","Hủy / hoàn",tbP(M.hhRate,1),tr(M.hh)+" giá trị hủy, hoàn",""],
    ["roi","ROI quảng cáo",tbX(M.roi),"quảng cáo "+tr(M.ads),""],
    ["ln","Lợi nhuận ròng kênh",ln==null?"chưa có số":tr(ln),ln==null?"chờ Sổ chi phí đủ số":tbP(ln,dt)+" doanh thu",ln==null?"":"sau chi riêng, chi chung"]];
  const qH=`<style>/* CEO 11/12 (tối): 4 ô phụ 2×2 cạnh khung cơ cấu, giống Tổng quan công ty và Facebook */.tq3-src .tb2-rev{flex-direction:column;align-items:center;gap:14px}.tq3-src .tb2-rev>table,.tq3-src .tb2-rev>div:not(.tb-donut){width:100%}.spb3-ss td,.spb3-ss th{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;max-width:none!important}.spb3-ss small{color:#6b7280!important}@media(max-width:1000px){.spb3-q4{grid-template-columns:repeat(2,minmax(0,1fr))}}</style><div class="tq3-q spb3-q4">${q4.map(([k,l,v,s1,s2])=>`<div class="card tq3-tile${SPB3.mang===k?" sel":""}" data-spb3o="${k}"><div class="tq3-hd">${kpIco(l)}<small class="tq3-tl">${esc(l)}</small></div><div class="tq3-v">${v}</div><small>${s1||"&nbsp;"}</small><small class="hint">${s2||"&nbsp;"}</small>${FT[k]||tq3Ft("")}<span class="tq3-go">Xem chi tiết ▾</span></div>`).join("")}</div>`;
  const kv=(l,v,s2)=>`<div class="tq2-kv"><span>${l}</span><b>${v}</b>${s2?`<small class="hint">${s2}</small>`:""}</div>`;
  SPB3.pn={don:["Đơn hàng",()=>kv("Đơn có doanh thu",nf(M.don),chg(M.don,MP&&MP.don))+kv("Giá trị TB / đơn",tr(M.aov),chg(M.aov,MP&&MP.aov))+M.shops.map(s=>kv(L(s.shop),nf(s.don)+" đơn",tr(s.dt))).join("")],
    hh:["Hủy / hoàn",()=>kv("Cả kênh",tbP(M.hhRate,1),tr(M.hh)+" giá trị")+M.shops.map(s=>kv(L(s.shop),tbP(s.hhRate,1),tr(s.hh)+" giá trị")).join("")],
    roi:["Quảng cáo",()=>kv("Quảng cáo Shopee",tr(M.ads),chg(M.ads,MP&&MP.ads,1))+kv("% doanh thu",tbP(M.ads,dt),"ngưỡng "+tbP(adsMax,1)+(MP&&MP.dt?" · "+pm+" "+tbP(MP.ads,MP.dt):""))+kv("ROI cả kênh",tbX(M.roi),"")+M.shops.map(s=>kv(L(s.shop),tbX(s.roi),tr(s.ads)+" quảng cáo")).join("")],
    ln:["Lợi nhuận ròng kênh",()=>kv("Lãi đóng góp kênh",tr(M.lai),tbP(M.lai,dt))+kv("Chi phí riêng khác",so.rieng?tr(so.rieng.reduce((a,x)=>a+(+x.t||0),0)):"chưa có số",so.rieng?"Sổ chi phí":so.whyR)+kv("Chi phí chung phân bổ",so.chung?tr(so.chung.reduce((a,x)=>a+(+x.t||0),0)):"chưa có số",so.chung?"Sổ chi phí":so.whyC)+kv("Lợi nhuận ròng kênh",ln==null?"chưa có số":tr(ln),"")]};
  if(SPB3.mang&&!SPB3.pn[SPB3.mang])SPB3.mang="";
  /* doanh thu, chi phí, lợi nhuận gọn: đủ dòng của bảng Cơ cấu chi phí cũ */
  const sum=a=>(a||[]).reduce((s,x)=>s+(+x.t||0),0),R=so.rieng?sum(so.rieng):null,C=so.chung?sum(so.chung):null,CP=M.gv+M.phi+M.ads;
  const pb=(l,v,sub,col)=>`<div class="fbv3-pb"><small>${l}</small><b style="color:${col}">${v}</b><em>${sub}</em></div>`;
  const it=(k,l,v,col,h,sub)=>{const has=sub&&sub.length;return `<div class="fbv3-pi${has?" tg":""}"${has?` data-spb3t="${k}"`:""}><span>${has?`<u data-car="s${k}">▸</u>`:"<u></u>"}<i style="background:${col}"></i>${esc(l)}${h?` <span class="tb2-i" title="${esc(h)}">ⓘ</span>`:""}</span><b>${v==null?'<span class="hint">chưa có số</span>':tr(v)}</b><em>${v==null?"":tbP(v,dt)}</em></div>`
    +(has?sub.map(x=>`<div class="fbv3-pi sub" data-spb3s="${k}" hidden><span><u></u>${esc(x.n)}</span><b>${tr(x.t)}</b><em>${tbP(x.t,dt)}</em></div>`).join(""):"")};
  const sh=M.shops.length>1?M.shops.map(s=>L(s.shop)+" "+tr(s.ads)).join(" · "):"";
  const plH=`<section class="card"><h2>Doanh thu, chi phí, lợi nhuận</h2><div class="fbv3-pr">${pb("Doanh thu thực",tr(dt),"","#1f2433")}<span class="fbv3-op">−</span>${pb("Chi phí",tr(CP),tbP(CP,dt),"#e5383b")}<span class="fbv3-op">=</span>${pb("Lãi đóng góp",tr(M.lai),tbP(M.lai,dt),M.lai<0?"#d92d20":"#17915f")}</div>
   ${it("gv","Giá vốn hàng bán",M.gv,"#1e5bb8",M.dtUocGv?"chưa tính giá vốn của "+tr(M.dtUocGv)+" doanh thu (chưa khai Quy đổi mã kênh Shopee), không ước":"theo Quy đổi mã các sàn và Giá vốn SKU")}
   ${it("phi","Phí sàn Shopee",M.phi,"#e8590c","",M.fees)}
   ${it("ads","Quảng cáo Shopee (Dịch vụ Hiển thị)",M.ads,"#e5383b","đã bỏ tiền nạp ví"+(sh?" · "+sh:""))}
   ${it("rieng","Chi phí riêng khác của kênh",R,"#b06ab3",so.rieng?"Sổ chi phí":so.whyR,so.rieng)}
   ${it("chung","Chi phí chung phân bổ",C,"#5d6d8e",so.chung?"theo Quy tắc phân bổ ở Sổ chi phí":so.whyC,so.chung)}
   <div class="fbv3-pi fbv3-pn"><span><u></u>Lợi nhuận ròng kênh</span><b>${ln==null?'<span class="hint">chưa có số</span>':tr(ln)}</b><em>${ln==null?"":tbP(ln,dt)}</em></div></section>`;
  /* việc cần làm: cảnh báo, đề xuất cũ + việc đọc từ số */
  const go=(l,f)=>({l,f}),toTop=k=>()=>{SPB.spt=k;renderMain();setTimeout(()=>{const t=document.querySelector("[data-spbspt]");if(t)t.scrollIntoView({behavior:"smooth",block:"center"})},50)};
  const AA=(AL.canh||[]).concat(AL.de||[]).map(a=>({c:a.lv==="r"?"red":a.lv==="a"?"amb":a.lv==="g"?"grn":"blu",t:a.t,s:[a.d,a.ai].filter(Boolean).join(" · "),de:"",
    go:/giá vốn/i.test(a.t)?go("Mở Sản phẩm & combo",()=>tq2Go("spcombo")):/báo cáo/i.test(a.t)?go("Mở Nạp & kiểm báo cáo",()=>open(nbUrl("spe"),"_blank")):/lỗ|biên/i.test(a.t)?go("Mở bảng Cần xem",toTop("cx")):null,
    who:/kế toán/i.test(a.ai||"")?/kế toán/i:/ads|digital/i.test(a.ai||"")?/digital|ads/i:/cskh/i.test(a.ai||"")?/cskh|kho/i:null}));
  const V=[],fl=M.sp.slice(7).filter(p=>p.dg!=="Gánh được ads"&&p.dg!=="Sát ngưỡng");/* cùng danh sách nút "Cần xem" ở bảng Top sản phẩm */
  if(MP&&MP.lai>0&&M.lai<MP.lai*0.9)V.push({c:"amb",t:`Lãi giảm ${tbP(1-M.lai/MP.lai,1)} so ${pm}`,s:`Doanh thu ${chg(dt,MP.dt).replace(/<[^>]+>/g,"")}${phiUp?` · phí sàn tăng từ ${tbP(MP.phi,MP.dt)} lên ${tbP(M.phi,dt)} doanh thu`:""}`,de:phiUp?"Xem lại các khoản phí sàn tăng, cân nhắc rút gói dịch vụ không hiệu quả.":"Xem lại giá bán, quảng cáo các sản phẩm doanh thu lớn.",go:null,who:/kế toán/i,
    hd:["Khoản",ky.slice(5)+"/"+ky.slice(0,4),pm],rows:[["Doanh thu thực",tr(dt),tr(MP.dt)],["Giá vốn",tr(M.gv),tr(MP.gv)],["Phí sàn",tr(M.phi),tr(MP.phi)],["Quảng cáo",tr(M.ads),tr(MP.ads)],["Lãi đóng góp",tr(M.lai),tr(MP.lai)]]});
  if(fl.length){const n=k=>fl.filter(p=>p.dg===k).length;V.push({c:fl.some(p=>p.dg==="Lỗ trước ads")?"red":"amb",t:`${nf(fl.length)} sản phẩm cần xem`,s:[n("Biên mỏng")?n("Biên mỏng")+" biên mỏng":"",n("Chưa tính giá vốn")?n("Chưa tính giá vốn")+" chưa có giá vốn":"",n("Lỗ trước ads")?n("Lỗ trước ads")+" lỗ trước quảng cáo":""].filter(Boolean).join(" · "),
    de:"Digital xem giá bán, combo của các mã biên mỏng; Kế toán bổ sung giá vốn.",go:go("Mở bảng Cần xem",toTop("cx")),who:/digital|ads/i,hd:["Sản phẩm","Doanh thu","Biên","Đánh giá"],rows:fl.slice(0,40).map(p=>[p.n.slice(0,60),tr(p.dt),p.bien==null?"—":tbP(p.bien,1),p.dg])})}
  if(M.dtUocGv)V.push({c:"amb",t:`${tr(M.dtUocGv)} doanh thu chưa có giá vốn`,s:"mã chưa khai Quy đổi mã kênh Shopee",de:"Kế toán khai đủ mã trong Quy đổi mã kênh Shopee.",go:go("Mở Sản phẩm & combo",()=>tq2Go("spcombo")),who:/kế toán/i,hd:["Sản phẩm","Doanh thu chưa có giá vốn"],rows:M.sp.filter(p=>p.uoc).slice(0,40).map(p=>[p.n.slice(0,60),tr(p.uoc)])});
  {const now=plYmNow();if(ky<now&&!(SPE.sums||[]).some(s=>s.ky===now))V.push({c:"blu",t:`Tháng ${+now.slice(5)} chưa có báo cáo Shopee`,s:`Mới có số đến hết tháng ${+ky.slice(5)}`,de:"Tải báo cáo Shopee tháng này khi có (agent tải theo tuần, chốt 7h ngày 10).",go:go("Mở Nạp & kiểm báo cáo",()=>open(nbUrl("spe"),"_blank")),who:/kế toán/i})}
  tq3BoCut("spe",AA);tq3BoCut("spe",V);
  SPB3.V=AA.concat(V);
  const al=(x,i)=>`<button type="button" class="tq3-al" data-spb3v="${i}">${kpIco("Cảnh báo",{red:"red",amb:"amb",grn:"grn"}[x.c]||"")}<span class="tq3-at"><b>${esc(x.t)}</b>${x.s?`<small>${esc(x.s)}</small>`:""}${x.de?`<span class="tq3-dx">Đề xuất: ${esc(x.de.replace(/^./,ch=>ch.toLowerCase()))}</span>`:""}</span></button>`;
  const ca=AA.filter(x=>!(AL.de||[]).some(d=>d.t===x.t)),de=AA.filter(x=>(AL.de||[]).some(d=>d.t===x.t));
  const chkH=(side.match(/<ul class="tb2-chk">[\s\S]*?<\/ul>/)||[""])[0];
  const sideH=`<aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2><button type="button" class="tq3-x" data-spb3hide>Ẩn</button></div>
   <h3>Cảnh báo · ${ca.length}</h3>${ca.length?ca.map(x=>al(x,AA.indexOf(x))).join(""):`<p class="hint">Các chỉ số trong ngưỡng.</p>`}
   ${de.length?`<h3>Đề xuất · ${de.length}</h3>${de.map(x=>al(x,AA.indexOf(x))).join("")}`:""}
   <h3>Việc cần xử lý · ${V.length}</h3><div class="tq3-sub">đọc từ số trang này</div>${V.length?V.map((x,i)=>al(x,AA.length+i)).join(""):`<p class="hint">Không có việc nào.</p>`}${tq3BoLine("spe")}
   <h3>Tình trạng số liệu</h3>${chkH}</aside>`;
  const nAl=V.length+AA.filter(x=>x.c!=="grn").length;
  /* so sánh shop: cùng số bảng cũ, số và % xuống hai dòng cho vừa nửa trang */
  const t2=(v,d)=>`${tr(v)}<br><small class="hint">${tbP(v,d)}</small>`;
  const ss2=ss?`<section class="card"><h2>So sánh ${shops.length} shop <span class="hint" style="font-weight:400;font-size:12px">chọn shop ở ô trên để xem riêng</span></h2><div class="tq3-tw"><table class="tq3-t spb3-ss"><thead><tr><th>Shop</th><th class="n">Doanh thu thực</th><th class="n">Đơn</th><th class="n">Phí sàn</th><th class="n">Quảng cáo</th><th class="n">ROI</th><th class="n">Hủy, hoàn</th><th class="n">Lãi đóng góp</th></tr></thead><tbody>${M.shops.map(x=>`<tr><td class="w">${esc(L(x.shop))}${x.den?` <small class="hint">· đến ${speVn(x.den).slice(0,5)}</small>`:""}</td><td class="n">${tr(x.dt)}</td><td class="n">${nf(x.don)}</td><td class="n">${t2(x.phi,x.dt)}</td><td class="n">${t2(x.ads,x.dt)}</td><td class="n">${tbX(x.roi)}</td><td class="n${x.hhRate>0.15?" tq3-dn":""}">${tbP(x.hhRate,1)}</td><td class="n${x.lai<0?" tq3-dn":""}">${t2(x.lai,x.dt)}</td></tr>`).join("")}${miss.map(x=>`<tr><td class="w">${esc(L(x))}</td><td colspan="7" class="hint">Chưa có báo cáo tháng này. Bấm Nhập hoặc chờ agent nạp.</td></tr>`).join("")}${M.shops.length>1?`<tr class="tot"><td class="w"><b>Cộng</b></td><td class="n"><b>${tr(dt)}</b></td><td class="n"><b>${nf(M.don)}</b></td><td class="n"><b>${t2(M.phi,dt)}</b></td><td class="n"><b>${t2(M.ads,dt)}</b></td><td class="n"><b>${tbX(M.roi)}</b></td><td class="n"><b>${tbP(M.hhRate,1)}</b></td><td class="n"><b>${t2(M.lai,dt)}</b></td></tr>`:""}</tbody></table></div></section>`:"";
  /* CEO 11/12 duyệt demo nhóm chỉ số trang kênh (kenhcs.js): 6 ô chính → cơ cấu | 5 chỉ số phụ | Việc cần làm → cơ cấu chi phí | dòng lợi nhuận.
     Doanh số Shopee chờ báo cáo tuần (báo cáo tháng chỉ có doanh thu thực). Báo cáo tháng gộp hủy và hoàn. So sánh shop, top sản phẩm giữ ở dưới. */
  if(typeof kc4Lay==="function"){
    const Ch=so.chung&&so.chung.length?C:null,CPk=CP+(R||0),laiK=dt-CPk,CPp=MP?MP.gv+MP.phi+MP.ads:null,qr=dt?M.ads/dt:0;
    const kpT=[{l:"Doanh số",na:"chưa có số",s:"chờ báo cáo tuần"},
      {l:"Doanh thu thực",v:tr(dt),ch:chg(dt,MP&&MP.dt),s:nf(M.don)+" đơn thành công"},
      {l:"Chi phí kênh",v:tr(CPk),ch:chg(CP,CPp,1),s:kc4P(CPk,dt)+" doanh thu thực"},
      {l:"Chi phí chung phân bổ",v:Ch==null?"":tr(Ch),na:Ch==null?"chưa phân bổ":"",s:Ch==null?"chưa chia cho kênh":kc4P(Ch,dt)+" doanh thu thực"},
      {l:"Lãi đóng góp kênh",v:`<span class="${laiK<0?"tq3-dn":""}">${tr(laiK)}</span>`,ch:chg(M.lai,MP&&MP.lai),s:kc4P(laiK,dt)+" doanh thu thực",st:laiK<0?"red":"grn",o:"ln"},
      {l:"Lợi nhuận ròng kênh",v:ln==null?"":tr(ln),na:ln==null?"chưa có số":"",s:ln==null?"chờ chi phí chung":kc4P(ln,dt)+" doanh thu thực",o:"ln"}];
    const subT=[{l:"Số đơn",v:nf(M.don),s:"thành công"+(MP?" · "+chg(M.don,MP.don):""),sp:FT.don,o:"don"},
      {l:"Tỷ lệ hoàn",v:tbP(M.hhRate,1),s:tr(M.hh)+" · báo cáo tháng gộp cả hủy",sp:FT.hh,o:"hh"},
      {l:"Giá trị đơn TB",v:tr(M.aov),s:"doanh thu thực / đơn"+(MP?" · "+chg(M.aov,MP.aov):""),sp:tq3Sp(dK.map(d=>dS[d][4]?dS[d][0]/dS[d][4]:0),"#7a5af8"),o:"don"},
      {l:"ROI quảng cáo",v:tbX(M.roi),s:"doanh thu thực / quảng cáo",sp:FT.roi,o:"roi"},
      {l:"Quảng cáo sau thuế / doanh thu thực",v:kc4P(M.ads,dt),red:!!(adsMax&&qr>adsMax),s:tr(M.ads)+" quảng cáo"+(adsMax?" · ngưỡng "+tbP(adsMax,1):""),ng:[qr,adsMax||null],wide:1,o:"roi"}];
    const costR=[{l:"Giá vốn hàng bán",v:M.gv,col:"#3c9a2e",h:M.dtUocGv?"chưa tính giá vốn của "+tr(M.dtUocGv)+" doanh thu (chưa khai Quy đổi mã kênh Shopee), không ước":"theo Quy đổi mã các sàn và Giá vốn SKU"},
      {l:"Phí sàn Shopee",v:M.phi,col:"#1e5bb8",sub:(M.fees||[]).filter(x=>Math.round(x.t))},
      {l:"Quảng cáo Shopee",v:M.ads,col:"#f58a1f",h:"Dịch vụ Hiển thị, đã bỏ tiền nạp ví"+(sh?" · "+sh:"")},
      {l:"Chi phí riêng khác của kênh",v:R,col:"#8a6fb0",h:so.rieng?"Sổ chi phí":so.whyR,sub:so.rieng}];
    return (typeof FBV3_CSS==="string"?FBV3_CSS:"")+`<div class="tq3x kc4x${SPB3.hideAl?" closed":""}"><div class="tq2-head"><button type="button" class="tq3-open" data-spb3al>Việc cần làm (${nAl})</button></div>
     ${kc4Lay({kp:kpT,co:kc4Co2(co,"Chi phí riêng"),sub:subT,side:sideH,cost:kc4Cost(costR,dt,CPk,"sp4",M.vou?["Mã giảm giá người bán chịu",Math.abs(M.vou),"Shopee đã trừ trong doanh thu thực, không cộng thêm vào chi phí"]:null),flow:kc4Flow(dt,CPk,laiK,Ch,ln),on:SPB3.mang,at:"data-spb3o"})}
     <div class="tq3-bot"><section class="card tq3-pn" id="spb3-pn"${SPB3.mang?"":" hidden"}></section>${ss2}${top}</div></div>`
     +srcNote("Báo cáo doanh thu và phí từng đơn của Shopee (tải theo tháng), giá vốn theo Quy đổi mã kênh Shopee, quảng cáo Shopee (Dịch vụ Hiển thị)."+(MP?` So kỳ trước: tháng ${pk.slice(5)}/${pk.slice(0,4)}.`:""))}
  return (typeof FBV3_CSS==="string"?FBV3_CSS:"")+`<div class="tq3x${SPB3.hideAl?" closed":""}"><div class="tq2-head"><button type="button" class="tq3-open" data-spb3al>Việc cần làm (${nAl})</button></div>
   <div>${kp}<div class="tq3-g tq3-src">${co}${qH}</div></div>${sideH}
   <div class="tq3-bot"><section class="card tq3-pn" id="spb3-pn"${SPB3.mang?"":" hidden"}></section><div class="tq3-g">${ss2}${plH}</div>${top}</div></div>`
   +srcNote("Báo cáo doanh thu và phí từng đơn của Shopee (tải theo tháng), giá vốn theo Quy đổi mã kênh Shopee, quảng cáo Shopee (Dịch vụ Hiển thị)."+(MP?` So kỳ trước: tháng ${pk.slice(5)}/${pk.slice(0,4)}.`:"")+" Shopee chỉ có số theo tháng nên trang không có biểu đồ theo ngày.");
}
function spb3Md(i){
  const x=SPB3.V[i];if(!x)return;
  openPop(`<div class="tq3-md"><div class="tq3-mh">${kpIco("Cảnh báo",{red:"red",amb:"amb",grn:"grn"}[x.c]||"")}<div><h2>${esc(x.t)}</h2><p>${esc(x.s||"")}</p></div></div>${x.de?`<div class="tq3-mde">Đề xuất: ${esc(x.de.replace(/^./,ch=>ch.toLowerCase()))}</div>`:""}
   <div class="tq3-mact">${x.go?`<button type="button" class="btn pri" data-spb3go>${esc(x.go.l)} ↗</button>`:""}<button type="button" class="btn" data-spb3give>Giao việc</button><button type="button" class="btn" data-spb3bo>Bỏ qua</button></div>
   ${x.rows&&x.rows.length?`<div class="tq3-tw"><table class="tq3-t"><thead><tr>${x.hd.map((h,j)=>`<th${j?' class="n"':""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${x.rows.map(r=>`<tr>${r.map((v,j)=>`<td class="${j?"n":"w"}">${esc(String(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:""}</div>`);
  const p=document.getElementById("popIn");if(!p)return;
  const g=p.querySelector("[data-spb3go]");if(g)g.onclick=()=>{closePop(true);try{x.go.f()}catch(e){console.error(e)}};
  p.querySelector("[data-spb3bo]").onclick=()=>tq3BoSet("spe",x.t);
  p.querySelector("[data-spb3give]").onclick=()=>{closePop(true);ccGive({k:"spe3:"+(SPB.ky||"")+":"+x.t,t:x.t,s:x.s,de:x.de||x.t,who:x.who})}}
function spb3Bind(m){tq3BoBind(m);
  const box=m.querySelector(".tq3x");if(!box)return;const pn=box.querySelector("#spb3-pn");
  const draw=()=>{box.querySelectorAll("[data-spb3o]").forEach(x=>x.classList.toggle("sel",x.dataset.spb3o===SPB3.mang));const p=SPB3.pn[SPB3.mang];pn.hidden=!p;
    pn.innerHTML=p?`<div class="tq3-ph"><h2>Chi tiết · ${p[0]}</h2><button type="button" class="tq3-x" data-spb3x>Đóng ✕</button></div><div class="tq3-mets">${p[1]()}</div>`:""};
  draw();
  box.addEventListener("click",e=>{const el=s=>e.target.closest(s);let x;
    if((x=el("[data-spb3o]"))){SPB3.mang=SPB3.mang===x.dataset.spb3o?"":x.dataset.spb3o;draw();if(SPB3.mang)pn.scrollIntoView({behavior:"smooth",block:"nearest"})}
    else if(el("[data-spb3x]")){SPB3.mang="";draw()}
    else if((x=el("[data-spb3v]")))spb3Md(+x.dataset.spb3v);
    else if((x=el("[data-spb3t]"))){const k=x.dataset.spb3t,R=box.querySelectorAll(`[data-spb3s="${k}"]`),o=R.length&&R[0].hidden;R.forEach(r=>r.hidden=!o);const u=box.querySelector(`[data-car="s${k}"]`);if(u)u.textContent=o?"▾":"▸"}
    else if(el("[data-spb3hide]")){if(innerWidth>1380){SPB3.hideAl=1;box.classList.add("closed")}else box.classList.remove("drawer")}
    else if(el("[data-spb3al]")){if(innerWidth>1380){SPB3.hideAl=0;box.classList.remove("closed")}else box.classList.toggle("drawer")}})}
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
  /* CEO 11/12: Shopee web vận hành theo khuôn dashboard các kênh (kenhcs.js): giữ đúng chỉ số đang có, chỉ bày lại */
  if(typeof kc4Lay==="function"&&typeof FBV3_CSS==="string"){
    const st4=(rw,ls)=>`<div class="kc4-li spb4-li">${rw.map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join("")}</div>${ls||""}`;
    const al4=(lv,t,d)=>`<div class="spb4-al"><i class="tb-dot" style="background:${lv==="r"?"#d92d20":lv==="g"?"#17915f":"#4b54d1"}"></i><span><b>${esc(t)}</b>${d?" · "+esc(d):""}</span></div>`;
    const kpT=[{l:"Doanh thu thực",v:OM.length?tr(dt):"—",s:OM.length?"sau hủy/hoàn, giảm giá shop":"chờ báo cáo tháng"},
      {l:"Số đơn hàng",v:OM.length?nf(don):"—",s:don?"TB "+tr(dt/don)+"/đơn":""},
      {l:"Số món bán ra",v:OM.length?nf(mon):"—",s:don?(mon/don).toFixed(1).replace(".",",")+" món/đơn":""},
      {l:"Chi phí quảng cáo",v:tr(ads),s:dt?tbP(ads,dt)+" doanh thu · ngưỡng "+tbP(spbAdsMax(),1):""},
      {l:"ROI quảng cáo",v:tbX(Mo.roi),s:"doanh thu thực / chi quảng cáo"},
      {l:"Hủy / hoàn",v:OM.length?`<span class="${hh/(dt+hh)>0.12?"tq3-dn":""}">${tbP(hh,dt+hh)}</span>`:"—",s:OM.length?tr(hh)+" giá trị":""}];
    const TC=["#f5a04a","#ee5a2f"],cR=[["Tiếp thị liên kết (KOC)",koc],["Shop tự bán",dt-koc]].filter(x=>x[1]>0);let ac=0;
    const cg=cR.length?cR.map((x,i)=>{const a=ac/dt*100;ac+=x[1];return `${TC[i]} ${a.toFixed(2)}% ${(ac/dt*100).toFixed(2)}%`}).join(","):"#eef0f5 0 100%";
    const co=`<section class="card spb4-co"><h2>Cơ cấu doanh thu <span class="hint" style="font-weight:400;font-size:12px">theo tiếp thị liên kết</span></h2><div class="tb2-rev"><div class="tb-donut" style="background:conic-gradient(${cg})"><div class="ct">Doanh thu<b>${OM.length?tr(dt):"—"}</b></div></div>
      <table class="tb2-t"><thead><tr><th>Nguồn</th><th class="n">Doanh thu</th><th class="n">Tỷ trọng</th></tr></thead><tbody>${cR.map((x,i)=>`<tr><td><span class="tb-dot" style="background:${TC[i]}"></span>${x[0]}</td><td class="n"><b>${tr(x[1])}</b></td><td class="n">${tbP(x[1],dt)}</td></tr>`).join("")||`<tr><td colspan="3" class="hint">Chờ kế toán tải báo cáo Shopee.</td></tr>`}</tbody></table></div></section>`;
    const sQc=Mo.roi==null?"Theo dõi":Mo.roi>=4?"Tốt":Mo.roi>=2.5?"Theo dõi":"Kém",sHh=hhMax>0.15?"Kém":hhMax>0.12?"Theo dõi":"Tốt",sW=last2&&lw.dt<pw.dt*0.85?"Theo dõi":"Tốt";
    const subT=[{l:"Quảng cáo Shopee",v:tr(ads),s:tbPill(sQc)+" chi quảng cáo",sp:st4(has.map(s=>["ROI "+esc(L(s.shop)),tbX(s.roi)]).concat([["Chi / đơn",don?nf(Math.round(ads/don))+"đ":"—"]],lw?[[`Tuần ${lw.a}–${lw.b}`,tr(lw.ads)+(lw.ads?" · ROI "+tbX(lw.dt/lw.ads):"")]]:[]),
        Mo.roi>=4&&dt&&ads/dt<spbAdsMax()-0.1?al4("b","Còn dư địa tăng quảng cáo",day?"Dồn cho "+day+".":""):Mo.roi!=null&&Mo.roi<2.5?al4("r","ROI thấp","Rà lại sản phẩm đang chạy, cắt sản phẩm mức Giảm / Dừng."):"")},
      {l:"Tiếp thị liên kết (KOC)",v:koc?tr(koc):"—",s:tbPill(koc?"Tốt":"Theo dõi")+" doanh thu qua KOC"+(koc?" · "+tbP(koc,dt):""),sp:st4([["Hoa hồng KOC",hhAff?tr(hhAff)+" · "+tbP(hhAff,koc):"—"],["ROI (doanh thu / hoa hồng)",hhAff?tbX(koc/hhAff):"—"]].concat(has.filter(s=>!s.koc).map(s=>[esc(L(s.shop)),`<span class="hint">chưa có đơn KOC</span>`])),
        kd.length&&hhAff?al4("b",has.length>kd.length?"Mở tiếp thị liên kết cho shop chưa có KOC":"Mở thêm KOC",`KOC tốn ${tbP(hhAff,koc)} doanh thu, quảng cáo tốn ${tbP(ads,dt)}.`):"")},
      {l:"Đơn hàng & CSKH",v:OM.length?tbP(hh,dt+hh):"—",red:hhMax>0.15,s:tbPill(sHh)+" hủy / hoàn",sp:st4(has.map(s=>["Hủy / hoàn "+esc(L(s.shop)),`<span${s.hhRate>0.15?' class="t-red"':""}>${tbP(s.hhRate,1)} · ${tr(s.hh)}</span>`]).concat([["Mã giảm giá người bán chịu",vou?tr(vou):"—"],["Món / đơn",don?(mon/don).toFixed(1).replace(".",","):"—"]]),
        hhMax>0.15?al4("r","Hủy/hoàn cao","Gọi xác nhận đơn COD giá trị cao, xem lý do hoàn theo sản phẩm."):"")},
      {l:"Doanh thu theo tuần",v:lw?tr(lw.dt):"—",s:tbPill(sW)+(lw?` tuần ${lw.a}–${lw.b}`:""),sp:W.some(w=>w.dt>0)?st4(W.filter(w=>w.dt>0).map(w=>[`${String(w.a).padStart(2,"0")}–${String(w.b).padStart(2,"0")}/${ky.slice(5)}${w.du?"":" (chưa đủ)"}`,tr(w.dt)+" · "+nf(w.don)+" đơn"]),AW.canh.slice(0,2).map(a=>al4(a.lv,a.t,a.d)).join("")):`<p class="hint">Chưa có số theo ngày tháng ${tsbKyL(ky)}.</p>`}];
    const side=`<aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2></div>${todo.length?todo.map(x=>`<div class="tq3-al" style="cursor:default">${kpIco("Cảnh báo",x.lv==="r"?"red":"amb")}<span class="tq3-at"><b>${x.team?esc(x.team)+": ":""}${esc(x.t)}</b></span></div>`).join(""):`<p class="hint">Không có việc gấp.</p>`}</aside>`;
    const css=`<style>.spb4 .kc4-r1{grid-template-columns:minmax(0,.9fr) minmax(0,1.3fr) 260px}.spb4 .kc4-q{grid-template-columns:repeat(2,minmax(0,1fr))}.spb4 .kc4-q .tq3-tile{padding:12px 16px}.spb4 .kc4-q .kc4-l{min-height:0;height:auto}
.spb4 .spb4-li{margin-top:6px}.spb4 .spb4-li div{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:2px 0}.spb4 .spb4-li span{color:#6b7280;white-space:normal}.spb4 .spb4-li b{font-weight:500}
.spb4 .spb4-al{margin-top:8px;padding-top:6px;border-top:1px solid #eef0f5;font-size:12px;color:#4b5263;display:flex;gap:6px;align-items:baseline}.spb4 .spb4-al .tb-dot{flex:none}
.spb4 .spb4-co .tb-donut{width:180px;height:180px}.spb4 .spb4-co .tb-donut::after{inset:30px}.spb4 .spb4-co .tb-donut .ct b{font-size:20px}
@media(max-width:1100px){.spb4 .kc4-r1{grid-template-columns:minmax(0,1fr)}}</style>`;
    m.innerHTML=H("Shopee · Hiệu quả Marketing",(miss.length?"chưa có báo cáo "+miss.map(L).join(", ")+" · ":"")+(OM.length?"số đến "+speVn(OM.reduce((a,x)=>x.den&&(!a||x.den<a)?x.den:a,"")||to):""))
     +`<div class="tb-acts">${spbChips()}</div>`+FBV3_CSS+css+`<div class="tq3x kc4x spb4">`+kc4Lay({kp:kpT,co,sub:subT,side,at:"data-spb4o"})+`<div id="spb3-pn" hidden></div></div>`+top
     +srcNote("Doanh thu thực, đơn, hủy/hoàn, quảng cáo, KOC, top sản phẩm: báo cáo Shopee từng shop do kế toán / agent tải (đơn hàng, Tài chính › Doanh thu, lịch sử giao dịch Dịch vụ Hiển thị).");
    spbBind(m);return}
  m.innerHTML=H("Shopee · Hiệu quả Marketing",(miss.length?"chưa có báo cáo "+miss.map(L).join(", ")+" · ":"")+(OM.length?"số đến "+speVn(OM.reduce((a,x)=>x.den&&(!a||x.den<a)?x.den:a,"")||to):""))
   +`<div class="tb-acts">${spbChips()}</div>`+kp+td+cards+top
   +srcNote("Doanh thu thực, đơn, hủy/hoàn, quảng cáo, KOC, top sản phẩm: báo cáo Shopee từng shop do kế toán / agent tải (đơn hàng, Tài chính › Doanh thu, lịch sử giao dịch Dịch vụ Hiển thị).");
  spbBind(m);
}
PAGES.bc_shopee=m=>{if(!speAcct()){m.innerHTML=H("Kênh Shopee","Cần đăng nhập tài khoản web để xem số Shopee.");return}if(tsbAdm())return spbAdmPage(m);spbOpsPage(m)};
