/* ---------- 11/12 CEO duyệt demo "TikTok Shop bản CEO" (demo-tiktok-ceo-11-12.html) ----------
   Chỉ bản CEO xem (tbAdmTong / tbAdmDon); bản vận hành của team Digital (tbOpsPage) không đổi.
   8 ô theo luồng doanh thu → chi phí → lợi nhuận: GMV · Doanh thu thực (CEO 11/12: một tên, một số; nhãn chưa chốt/đã chốt cho biết tình trạng) · Giá vốn · Phí sàn
   / Quảng cáo · CP Booking KOC (cast + hàng mẫu, lấy dòng Sổ chi phí của kênh) · Lãi đóng góp · Lợi nhuận ròng.
   Mỗi ô: số + 1 dòng ngắn, chữ dài để ở tooltip và chi tiết; "Chi tiết ▾" ở góc phải ô.
   Dưới: bảng từng shop → cơ cấu doanh thu + doanh thu, chi phí, lợi nhuận → top sản phẩm. Cột phải Việc cần làm.
   Chưa có giá vốn không làm ô riêng, chỉ là dòng cảnh báo bên Việc cần làm (CEO 11/12). Lỗi thì tbAdmTong tự về bản cũ. */
const TB3={mang:"",hideAl:0,V:[],pn:{}};
const TB3_BK=/booking|koc|cast|hàng mẫu|hang mau/i;
const TB3_CSS=`<style>.tb3-kp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px}.tb3-kp .card{margin:0;padding:10px 10px 10px 12px;position:relative}
.tb3-kp .tq3-hd{padding-right:56px;gap:6px}.tb3-kp .tq3-hd small{font-size:12px;color:#5b6275;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tb3-kp .kpic{width:22px;height:22px}.tb3-kp .kpic svg{width:13px;height:13px}
.tb3-kp .tq3-v{font-size:21px;margin:4px 0 1px}.tb3-kp .tb3-l{display:block;font-size:12px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tb3-kp .tq3-go{position:absolute;top:13px;right:10px;margin:0;padding:0;font-size:11px}.tb3-kp .dim{opacity:.5;cursor:default}.tb3-kp .dim:hover{border-color:#eceef4}
@media(max-width:1000px){.tb3-kp{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>`;
function tb3Prev(ky){const d=new Date(Date.UTC(+ky.slice(0,4),+ky.slice(5,7)-2,1));return d.toISOString().slice(0,7)}
function tb3Chg(a,b,low){if(a==null||!b)return "";const v=(a-b)/b,up=v>=0;return `<b class="${up!==!!low?"tq3-up":"tq3-dn"}">${up?"↑":"↓"} ${(Math.abs(v)*100).toFixed(1).replace(".",",")}%</b>`}
/* ô: [khoá, tên, số, % so kỳ trước, dòng ngắn, tooltip, không bấm (1 = mờ, 2 = rõ), chấm màu] */
function tb3Tiles(T){const SD={grn:"#17915f",amb:"#f5a524",red:"#d92d20"};
  return `<div class="tb3-kp">${T.map(([k,l,v,ch,sh,tt,dim,st])=>`<div class="card tq3-tile${dim===1?" dim":""}${!dim&&TB3.mang===k?" sel":""}"${dim?"":` data-tb3o="${k}"`} title="${esc(tt||"")}"><div class="tq3-hd">${kpIco(l)}<small>${esc(l)}</small>${st?`<i class="tq3-sd" style="background:${SD[st]}"></i>`:""}</div><div class="tq3-v">${v}</div><small class="tb3-l">${ch?ch+" · ":""}${sh||"&nbsp;"}</small>${dim?"":`<span class="tq3-go">Chi tiết ▾</span>`}</div>`).join("")}</div>`}
/* CEO 11/12 (tối): bố cục giống trang Tổng quan công ty và Facebook — hàng 5 ô chính (doanh thu → chi phí → lãi đóng góp kênh),
   dưới là khung cơ cấu bên trái + 4 ô phụ 2×2 bên phải (bấm "Xem chi tiết"). Chỉ số riêng của TikTok, khuôn chung. */
const TB3_MAIN=["dt","gv","phi","qc","lai"],TB3_SUB=["gmv","hh","bk","ln"],TB3_PN={hh:"dt"};
function tb3Ft(ky){const dA=(TSB.all&&TSB.all.days)||{},dK=Object.keys(dA).filter(d=>d.slice(0,7)===ky&&dA[d].km).sort(),km=d=>dA[d].km;
  return {gmv:tq3Sp(dK.map(d=>km(d).gmv||0),"#4b54d1"),hh:tq3Sp(dK.map(d=>km(d).gmv?(km(d).hoan||0)/km(d).gmv:0),"#d92d20")}}
function tb3Lay(T,co,FT){FT=FT||{};const SD={grn:"#17915f",amb:"#f5a524",red:"#d92d20"},by={};T.forEach(t=>by[t[0]]=t);
  const main=TB3_MAIN.map(k=>by[k]).filter(Boolean).map(([k,l,v,ch,sh,tt,dim,st])=>`<div class="card tq3-k" title="${esc(tt||"")}"><div class="tq3-hd">${kpIco(l)}<small>${esc(l)}</small>${st?`<i class="tq3-sd" style="background:${SD[st]}"></i>`:""}</div><div class="tq3-v">${v}</div>${ch?`<small>${ch} so kỳ trước</small>`:""}${tq3Ln(sh)}</div>`).join("");
  const sub=TB3_SUB.map(k=>by[k]).filter(Boolean).map(([k,l,v,ch,sh,tt,dim])=>{const o=TB3_PN[k]||k,on=dim!==1;return `<div class="card tq3-tile${on&&TB3.mang===o?" sel":""}"${on?` data-tb3o="${o}"`:` style="opacity:.55;cursor:default"`} title="${esc(tt||"")}"><div class="tq3-hd">${kpIco(l)}<small class="tq3-tl">${esc(l)}</small></div><div class="tq3-v">${v}</div><small>${ch?ch+" so kỳ trước":(sh||"&nbsp;")}</small><small class="hint">${ch&&sh?sh:"&nbsp;"}</small>${on&&FT[k]||tq3Ft("")}${on?`<span class="tq3-go">Xem chi tiết ▾</span>`:""}</div>`}).join("");
  return `<style>.tq3-src .tb2-rev{flex-direction:column;align-items:center;gap:14px}.tq3-src .tb2-rev>table,.tq3-src .tb2-rev>div:not(.tb-donut){width:100%}</style><div class="tq3-kp">${main}</div>`+(co?`<div class="tq3-g tq3-src">${co}<div class="tq3-q">${sub}</div></div>`:`<div class="tq3-q" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:12px">${sub}</div>`)}
const tb3Kv=(l,v,s2)=>`<div class="tq2-kv"><span>${l}</span><b>${v}</b>${s2?`<small class="hint">${s2}</small>`:""}</div>`;
function tb3(ky,c){
  const {P,K,S,C,so,AL,DK,cur,den,co,top,side,cmp,adsMax}=c,dt=P.dt,kv=tb3Kv;
  const pk=tb3Prev(ky),MP=(TSB.sum||{})[pk]||null,pm="T"+(+pk.slice(5)),chg=(a,b,low)=>MP?tb3Chg(a,b,low):"";
  const SPa=tsbOpsAgg(pk+"-01",tbKyEnd(pk)),KP=SPa&&SPa.nKm?SPa.km:null;
  const lock=!!((TSB.months||[]).find(x=>x.ky===ky)||{}).locked_at;
  /* hủy, hoàn theo số tháng từng shop (cùng cách bảng Từng shop) */
  const vs=TSB.vshop&&TSB.vshop!=="all"?TSB.vshop:"",RS=(TSB.rows||[]).filter(r=>r.ky===ky&&r.summary&&(!vs||r.shop===vs)),hh=RS.reduce((a,r)=>a+(+r.summary.hh||0),0),hhD=RS.reduce((a,r)=>a+(+r.summary.dt||0)+(+r.summary.hh||0),0),hhR=hhD?hh/hhD:null;
  const shL=id=>((bcShops("tts")||[]).find(s=>s.id===id)||{}).ten||id;
  const phi=-P.phi,phiP=MP?-MP.phi:null,roi=P.ads?dt/P.ads:null,qcT=P.ads/(1+TT_ADS_VAT),qcHi=adsMax&&qcT/dt>adsMax;
  const hhKoc=-((P.fees||[]).find(f=>/affiliate|KOC/i.test(f[0]))||[0,0])[1];
  const sum=a=>(a||[]).reduce((s,x)=>s+(+x.t||0),0),bkR=(so.rieng||[]).filter(x=>TB3_BK.test(x.n||"")),bk=bkR.length?sum(bkR):null;
  const rieng=so.rieng?(so.rieng||[]).filter(x=>!TB3_BK.test(x.n||"")):null,R=rieng?sum(rieng):null,CH=so.chung&&so.chung.length?sum(so.chung):null,ln=C.ln;
  const dtL="Doanh thu thực",dtV=dt,hoan=lock||DK.dk==null?0:dt-DK.dk;
  const dd=x=>x?x.slice(8,10)+"/"+x.slice(5,7):"";
  const T=[["gmv","GMV",S.nKm?tr(K.gmv||0):"—",S.nKm&&KP?chg(K.gmv,KP.gmv):"",S.nKm?nf(K.don||0)+" đơn":"chưa có Key metrics",`trước hủy, hoàn${S.nKm&&K.don?" · TB "+tr(K.gmv/K.don)+"/đơn":""} · so ${pm}`],
    ["dt",dtL,tr(dtV),chg(dtV,MP&&MP.dt),hhR==null?nf(P.don)+" đơn":"hủy, hoàn "+tbP(hhR,1),(den&&!lock?`có số đến ${dd(den)}: ${tr(dt)}`:`${nf(P.don)} đơn`)+(lock?" · đã chốt sổ":" · chưa chốt sổ, cuối tháng có thể nhích nhẹ vì hoàn về muộn")+` · so ${pm}`],
    ["gv","Giá vốn",tr(P.gv),chg(P.gv,MP&&MP.gv,1),(P.dtUocGv?tbP(P.gv,dt-P.dtUocGv):tbP(P.gv,dt))+" doanh thu",P.dtUocGv?`trên phần doanh thu có giá vốn · còn ${tr(P.dtUocGv)} chưa có giá vốn`:"theo Quy đổi mã kênh TikTok"],
    ["phi","Phí sàn",tr(phi),chg(phi,phiP,1),tbP(phi,dt)+" doanh thu",(MP&&MP.dt?`${pm} ${tbP(phiP,MP.dt)}`:"")+(hhKoc?` · gồm hoa hồng KOC ${tr(hhKoc)}`:"")],
    ["qc","Quảng cáo",qcHi?`<span class="tq3-dn">${tr(P.ads)}</span>`:tr(P.ads),chg(P.ads,MP&&MP.ads,1),"ROI "+tbX(roi),`đã VAT · ${tbP(qcT,dt)} doanh thu trước thuế · ngưỡng ${tbP(adsMax,1)}`,0,qcHi?"red":""],
    ["hh","Hủy / hoàn",hhR==null?"—":tbP(hhR,1),"",hhR==null?"chưa có số":tr(hh)+" giá trị hủy, hoàn","theo số tháng từng shop · bấm xem cùng chi tiết doanh thu",hhR==null?1:0],
    ["bk","CP Booking KOC",bk==null?"—":tr(bk),"",bk==null?"chưa có số":tbP(bk,dt)+" doanh thu","cast KOC + hàng mẫu gửi đi, lấy từ Sổ chi phí của kênh"],
    ["lai","Lãi đóng góp kênh",`<span class="${P.lai<0?"tq3-dn":""}">${tr(P.lai)}</span>`,chg(P.lai,MP&&MP.lai),tbP(P.lai,dt)+" doanh thu","trước booking và chi phí chung · so "+pm,0,P.lai<0?"red":""],
    ["ln","Lợi nhuận ròng kênh",ln==null?"—":tr(ln),"",ln==null?"chờ Sổ chi phí":tbP(ln,dt)+" doanh thu","sau booking và chi phí chung"]];
  /* CEO 11/12: biểu đồ nhỏ theo ngày như Facebook (Key metrics từng ngày của shop đang xem) */
  const FT=tb3Ft(ky);
  /* chi tiết từng ô */
  const RS2=RS.map(r=>({n:shL(r.shop),x:r.summary})),per=f=>RS2.length>1?RS2.map(r=>f(r.n,r.x)).join(""):"";
  TB3.pn={gmv:["GMV và đơn hàng",()=>kv("GMV (doanh số lúc đặt)",S.nKm?tr(K.gmv||0):"chưa có số",S.nKm?nf(K.don||0)+" đơn · trước hủy, hoàn":"chưa nạp Key metrics")+(KP?kv("GMV "+pm,tr(KP.gmv||0),nf(KP.don||0)+" đơn"):"")+kv("Đơn có doanh thu",nf(P.don),chg(P.don,MP&&MP.don))+kv("Giá trị TB / đơn",tr(P.aov),"")+(S.nKm&&K.gmv?kv("Doanh thu / GMV",tbP(dt,K.gmv),"phần còn lại là hủy, hoàn, giảm giá"):"")],
    dt:["Doanh thu",()=>kv(dtL,tr(dtV),lock?"đã chốt sổ":"chưa chốt sổ"+(den?" · có số đến "+tsbVn(den):""))+(hhR==null?"":kv("Hủy, hoàn",tbP(hhR,1),tr(hh)+" giá trị"))+per((n,x)=>kv(n,tbP(+x.hh||0,(+x.dt||0)+(+x.hh||0)),"hủy, hoàn · "+tr(+x.dt||0)+" doanh thu"))],
    gv:["Giá vốn",()=>kv("Giá vốn",tr(P.gv),chg(P.gv,MP&&MP.gv,1))+(P.dtUocGv?kv("Doanh thu chưa có giá vốn",tr(P.dtUocGv),"không ước, lãi chưa trừ giá vốn phần này"):"")+per((n,x)=>kv(n,tr(+x.gv||0),tbP(+x.gv||0,+x.dt||0)+" doanh thu"))],
    phi:["Phí sàn",()=>kv("Phí sàn TikTok",tr(phi),chg(phi,phiP,1))+(P.fees||[]).map(f=>kv(esc(f[0]),tr(-f[1]),tbP(-f[1],dt)+" doanh thu")).join("")],
    qc:["Quảng cáo",()=>kv("Quảng cáo GMV Max (đã VAT)",tr(P.ads),chg(P.ads,MP&&MP.ads,1))+kv("% doanh thu (trước thuế)",tbP(qcT,dt),"ngưỡng "+tbP(adsMax,1))+kv("ROI cả kênh",tbX(roi),"")+per((n,x)=>kv(n,"ROI "+(x.ads?tbX(x.dt/x.ads):"—"),tr(+x.ads||0)+" quảng cáo"))],
    bk:["CP Booking KOC",()=>kv("Booking cast KOC, hàng mẫu",bk==null?"chưa có số":tr(bk),bk==null?"chưa có dòng nào trong Sổ chi phí của kênh":"Sổ chi phí")+bkR.map(x=>kv(esc(x.n),tr(+x.t||0),"")).join("")+(hhKoc?kv("Hoa hồng KOC",tr(hhKoc),"sàn đã trừ, nằm trong phí sàn"):"")],
    lai:["Lãi đóng góp",()=>kv("Lãi đóng góp kênh",tr(P.lai),tbP(P.lai,dt)+" doanh thu")+(MP?kv("Lãi đóng góp "+pm,tr(MP.lai),""):"")+per((n,x)=>kv(n,tr(+x.lai||0),tbP(+x.lai||0,+x.dt||0)))],
    ln:["Lợi nhuận ròng",()=>kv("Lãi đóng góp kênh",tr(P.lai),"")+kv("CP Booking KOC",bk==null?"chưa có số":tr(bk),"cast + hàng mẫu")+kv("Chi phí riêng khác",R==null?"chưa có số":tr(R),R==null?so.whyR||"":"Sổ chi phí")+kv("Chi phí chung phân bổ",CH==null?"chưa có số":tr(CH),CH==null?so.whyC||"":"Sổ chi phí")+kv("Lợi nhuận ròng kênh",ln==null?"chưa có số":tr(ln),"")]};
  if(TB3.mang&&!TB3.pn[TB3.mang])TB3.mang="";
  /* doanh thu, chi phí, lợi nhuận gọn: đủ dòng bảng Cơ cấu chi phí cũ */
  const CP=P.gv+phi+P.ads;
  const pb=(l,v,sub,col)=>`<div class="fbv3-pb"><small>${l}</small><b style="color:${col}">${v}</b><em>${sub}</em></div>`;
  const it=(k,l,v,col,h,sub)=>{const has=sub&&sub.length;return `<div class="fbv3-pi${has?" tg":""}"${has?` data-tb3t="${k}"`:""}><span>${has?`<u data-car="b${k}">▸</u>`:"<u></u>"}<i style="background:${col}"></i>${esc(l)}${h?` <span class="tb2-i" title="${esc(h)}">ⓘ</span>`:""}</span><b>${v==null?'<span class="hint">chưa có số</span>':tr(v)}</b><em>${v==null?"":tbP(v,dt)}</em></div>`
    +(has?sub.map(x=>`<div class="fbv3-pi sub" data-tb3s="${k}" hidden><span><u></u>${esc(x.n)}</span><b>${tr(x.t)}</b><em>${tbP(x.t,dt)}</em></div>`).join(""):"")};
  const plH=`<section class="card"><h2>Doanh thu, chi phí, lợi nhuận</h2><div class="fbv3-pr">${pb(den&&!lock?"Doanh thu có số đến "+dd(den):"Doanh thu",tr(dt),"","#1f2433")}<span class="fbv3-op">−</span>${pb("Chi phí",tr(CP),tbP(CP,dt),"#e5383b")}<span class="fbv3-op">=</span>${pb("Lãi đóng góp",tr(P.lai),tbP(P.lai,dt),P.lai<0?"#d92d20":"#17915f")}</div>
   ${it("gv","Giá vốn hàng bán",P.gv,"#1e5bb8",P.dtUocGv?"chưa tính giá vốn của "+tr(P.dtUocGv)+" doanh thu (không ước)":"theo Quy đổi mã kênh TikTok")}
   ${it("phi","Phí sàn TikTok",phi,"#e8590c","",(P.fees||[]).map(f=>({n:f[0],t:-f[1]})))}
   ${it("ads","Quảng cáo GMV Max (đã VAT)",P.ads,"#e5383b","")}
   ${it("bk","CP Booking KOC (cast, hàng mẫu)",bk,"#b06ab3","lấy từ Sổ chi phí của kênh",bkR)}
   ${it("rieng","Chi phí riêng khác của kênh",R,"#8a6fb0",so.rieng?"Sổ chi phí":so.whyR,rieng)}
   ${it("chung","Chi phí chung phân bổ",CH,"#5d6d8e",so.chung?"theo Quy tắc phân bổ ở Sổ chi phí":so.whyC,so.chung)}
   <div class="fbv3-pi fbv3-pn"><span><u></u>Lợi nhuận ròng kênh</span><b>${ln==null?'<span class="hint">chưa có số</span>':tr(ln)}</b><em>${ln==null?"":tbP(ln,dt)}</em></div></section>`;
  /* việc cần làm: cảnh báo, đề xuất cũ giữ nguyên + việc đọc từ số trang này */
  const go=(l,f)=>({l,f}),toSku=()=>{TB.spt="sku";renderMain();setTimeout(()=>{const t=document.querySelector("[data-tbspt]");if(t)t.scrollIntoView({behavior:"smooth",block:"center"})},50)};
  const AA=(AL.canh||[]).concat(AL.de||[]).map(a=>({c:a.lv==="r"?"red":a.lv==="a"?"amb":a.lv==="g"?"grn":"blu",t:a.t,s:[a.who,a.d,a.ai].filter(Boolean).join(" · "),de:"",
    go:/giá vốn/i.test(a.t)?go("Mở Sản phẩm & combo",()=>tq2Go("spcombo")):/lỗ|biên/i.test(a.t)?go("Mở SKU biên mỏng",toSku):/LIVE|quảng cáo/i.test(a.t)?go("Mở Vận hành TikTok",()=>{if(typeof OPS_URL!=="undefined"&&OPS_URL)window.open(OPS_URL.replace(/\/$/,"")+"/hub/#bc_tiktok","_blank")}):null,
    who:/kế toán/i.test(a.ai||"")?/kế toán/i:/ads|live|kinh doanh/i.test(a.ai||"")?/digital|ads/i:null}));
  const V=[],sku=(P.g1||[]).concat(P.g2||[]);
  if(MP&&MP.lai>0&&P.lai<MP.lai*0.9)V.push({c:"amb",t:`Lãi giảm ${tbP(1-P.lai/MP.lai,1)} so ${pm}`,s:`Doanh thu ${tr(MP.dt)} → ${tr(dt)} · đơn ${nf(MP.don||0)} → ${nf(P.don)}`,de:"Digital xem lại nguồn đơn giảm (video, LIVE, thẻ sản phẩm) và kế hoạch tháng sau.",go:null,who:/digital|ads/i,
    hd:["Khoản",ky.slice(5)+"/"+ky.slice(0,4),pm],rows:[["Doanh thu",tr(dt),tr(MP.dt)],["Giá vốn",tr(P.gv),tr(MP.gv)],["Phí sàn",tr(phi),tr(phiP)],["Quảng cáo",tr(P.ads),tr(MP.ads)],["Lãi đóng góp",tr(P.lai),tr(MP.lai)]]});
  {const d=new Date(Date.UTC(+ky.slice(0,4),+ky.slice(5,7),10)).toISOString().slice(0,10);if(!lock&&iso(new Date())>d)V.push({c:"red",t:`Tháng ${+ky.slice(5)} quá hạn chốt sổ`,s:`Hạn chốt ngày ${d.slice(8)}/${d.slice(5,7)}, đến nay chưa chốt`,de:"Kế toán kiểm đủ file, chốt sổ tháng ở Đối chiếu doanh thu.",go:go("Mở Đối chiếu doanh thu",()=>tq2Go("dt_dc")),who:/kế toán/i})}
  if(P.dtUocGv)V.push({c:"amb",t:`${tr(P.dtUocGv)} doanh thu chưa có giá vốn`,s:`${nf((P.g3||[]).length)} mã chưa khai Quy đổi mã kênh TikTok`,de:"Kế toán khai đủ mã trong Quy đổi mã kênh TikTok.",go:go("Mở Sản phẩm & combo",()=>tq2Go("spcombo")),who:/kế toán/i,hd:["Sản phẩm","Doanh thu chưa có giá vốn"],rows:(P.sp||[]).filter(p=>p.uoc).slice(0,40).map(p=>[String(p.n).slice(0,60),tr(p.uoc)])});
  if(sku.length)V.push({c:sku.some(r=>/Lỗ/.test(r.dg))?"red":"amb",t:`${nf(sku.length)} SKU biên mỏng`,s:`dưới ${tbP(P.ng2,1)} (quảng cáo + 10 điểm)`,de:"Digital xem giá bán, combo; giảm quảng cáo các mã biên mỏng.",go:go("Mở SKU biên mỏng",toSku),who:/digital|ads/i,hd:["SKU","Doanh thu","Lãi gộp","Đánh giá"],rows:sku.slice(0,40).map(r=>[(String(r.pn)+((r.vr||r.ss)?" · "+(r.vr||r.ss):"")).replace(/\s+/g," ").slice(0,70),tr(r.dt),tr(r.lg),r.dg])});
  tq3BoCut("tts",AA);tq3BoCut("tts",V);
  TB3.V=AA.concat(V);
  const al=(x,i)=>`<button type="button" class="tq3-al" data-tb3v="${i}">${kpIco("Cảnh báo",{red:"red",amb:"amb",grn:"grn"}[x.c]||"")}<span class="tq3-at"><b>${esc(x.t)}</b>${x.s?`<small>${esc(x.s)}</small>`:""}${x.de?`<span class="tq3-dx">Đề xuất: ${esc(x.de.replace(/^./,ch=>ch.toLowerCase()))}</span>`:""}</span></button>`;
  const ca=AA.filter(x=>!(AL.de||[]).some(d=>d.t===x.t)),de=AA.filter(x=>(AL.de||[]).some(d=>d.t===x.t));
  const chkH=(side.match(/<ul class="tb2-chk">[\s\S]*?<\/ul>/)||[""])[0];
  const sideH=`<aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2><button type="button" class="tq3-x" data-tb3hide>Ẩn</button></div>
   <h3>Cảnh báo · ${ca.length}</h3>${ca.length?ca.map(x=>al(x,AA.indexOf(x))).join(""):`<p class="hint">Các chỉ số trong ngưỡng.</p>`}
   ${de.length?`<h3>Đề xuất · ${de.length}</h3>${de.map(x=>al(x,AA.indexOf(x))).join("")}`:""}
   <h3>Việc cần xử lý · ${V.length}</h3><div class="tq3-sub">đọc từ số trang này</div>${V.length?V.map((x,i)=>al(x,AA.length+i)).join(""):`<p class="hint">Không có việc nào.</p>`}${tq3BoLine("tts")}
   <h3>Tình trạng số liệu</h3>${chkH}</aside>`;
  const nAl=V.length+AA.filter(x=>x.c!=="grn").length;
  /* CEO 11/12 duyệt demo nhóm chỉ số trang kênh (kenhcs.js): 6 ô chính → cơ cấu | 5 chỉ số phụ | Việc cần làm → cơ cấu chi phí | dòng lợi nhuận.
     Chi phí kênh = giá vốn + phí sàn + quảng cáo + booking KOC + chi riêng khác; lãi đóng góp = doanh thu thực − chi phí kênh. Bảng từng shop, top sản phẩm giữ ở dưới. */
  if(typeof kc4Lay==="function"){
    const CPk=P.gv+phi+P.ads+(bk||0)+(R||0),laiK=dt-CPk,CPp=MP?MP.gv-MP.phi+MP.ads:null,so_=x=>x?x+" so "+pm:"";
    const dA=(TSB.all&&TSB.all.days)||{},dK=Object.keys(dA).filter(d=>d.slice(0,7)===ky&&dA[d].km).sort(),km=d=>dA[d].km,adD=d=>+((dA[d].ads||{}).chi)||0;
    const hoT=dK.reduce((a,d)=>a+(+km(d).hoan||0),0),hoR=S.nKm&&K.gmv?hoT/K.gmv:null,sp=(f,col)=>tq3Sp(dK.map(f),col);
    const kpT=[{l:"Doanh số (GMV)",v:tr(K.gmv||0),na:S.nKm?"":"chưa có số",ch:S.nKm&&KP?so_(chg(K.gmv,KP.gmv)):"",s:S.nKm?nf(K.don||0)+" đơn đặt":"chưa nạp Key metrics",o:"gmv"},
      {l:"Doanh thu thực",v:tr(dt),ch:so_(chg(dt,MP&&MP.dt)),s:nf(P.don)+" đơn thành công"+(lock?"":" · chưa chốt sổ"),o:"dt"},
      {l:"Chi phí kênh",v:tr(CPk),ch:so_(chg(P.gv+phi+P.ads,CPp,1)),s:kc4P(CPk,dt)+" doanh thu thực",o:"phi"},
      {l:"Chi phí chung phân bổ",v:CH==null?"":tr(CH),na:CH==null?"chưa phân bổ":"",s:CH==null?"chưa chia cho kênh":kc4P(CH,dt)+" doanh thu thực"},
      {l:"Lãi đóng góp kênh",v:`<span class="${laiK<0?"tq3-dn":""}">${tr(laiK)}</span>`,ch:so_(chg(P.lai,MP&&MP.lai)),s:kc4P(laiK,dt)+" doanh thu thực",st:laiK<0?"red":"grn",o:"lai"},
      {l:"Lợi nhuận ròng kênh",v:ln==null?"":tr(ln),na:ln==null?"chưa có số":"",s:ln==null?"chờ chi phí chung":kc4P(ln,dt)+" doanh thu thực",o:"ln"}];
    const qr=dt?P.ads/dt:0;
    const subT=[{l:"Số đơn",v:nf(P.don),s:"thành công"+(S.nKm?" · "+nf(K.don||0)+" đơn đặt":""),sp:sp(d=>+km(d).don||0,"#1e5bb8"),o:"gmv"},
      {l:"Tỷ lệ hoàn",v:hoR==null?"—":kc4P(hoR,1),s:hoR==null?"chưa có Key metrics":tr(hoT)+" hoàn tiền / GMV",sp:sp(d=>km(d).gmv?(+km(d).hoan||0)/km(d).gmv:0,"#d92d20"),o:"dt"},
      {l:"Giá trị đơn TB",v:P.don?tr(dt/P.don):"—",s:"doanh thu thực / đơn",sp:sp(d=>km(d).don?(+km(d).gmv||0)/km(d).don:0,"#7a5af8"),o:"gmv"},
      {l:"ROI quảng cáo",v:tbX(roi),s:"doanh thu thực / quảng cáo",sp:sp(d=>adD(d)?(+km(d).gmv||0)/adD(d):0,"#f58a1f"),o:"qc"},
      {l:"Quảng cáo sau thuế / doanh thu thực",v:kc4P(P.ads,dt),red:!!(adsMax&&qr>adsMax),s:tr(P.ads)+" quảng cáo (đã VAT)"+(adsMax?" · ngưỡng "+tbP(adsMax,1):""),ng:[qr,adsMax||null],wide:1,o:"qc"}];
    const costR=[{l:"Giá vốn hàng bán",v:P.gv,col:"#3c9a2e",h:P.dtUocGv?"chưa tính giá vốn của "+tr(P.dtUocGv)+" doanh thu (không ước)":"theo Quy đổi mã kênh TikTok"},
      {l:"Phí sàn TikTok",v:phi,col:"#1e5bb8",sub:(P.fees||[]).map(f=>({n:f[0],t:-f[1]})).filter(x=>Math.round(x.t))},
      {l:"Quảng cáo GMV Max (đã VAT)",v:P.ads,col:"#f58a1f"},
      {l:"CP Booking KOC",v:bk,col:"#b06ab3",h:"cast KOC + hàng mẫu, lấy từ Sổ chi phí của kênh",sub:bkR},
      {l:"Chi phí riêng khác của kênh",v:R,col:"#8a6fb0",h:so.rieng?"Sổ chi phí":so.whyR,sub:rieng}];
    return (typeof FBV3_CSS==="string"?FBV3_CSS:"")+TB3_CSS+`<div class="tq3x kc4x${TB3.hideAl?" closed":""}"><div class="tq2-head"><button type="button" class="tq3-open" data-tb3al>Việc cần làm (${nAl})</button></div>
     ${kc4Lay({kp:kpT,co:kc4Co2(co,"Chi phí riêng · /100đ"),sub:subT,side:sideH,cost:kc4Cost(costR,dt,CPk,"tb4"),flow:kc4Flow(dt,CPk,laiK,CH,ln),on:TB3.mang,at:"data-tb3o"})}
     <div class="tq3-bot"><section class="card tq3-pn" id="tb3-pn"${TB3.mang?"":" hidden"}></section>${cmp}${top}</div></div>`
     +srcNote("Báo cáo quyết toán TikTok (file Đơn hàng + Tài chính) từng shop, giá vốn theo Quy đổi mã kênh TikTok, quảng cáo GMV Max đã cộng VAT, GMV, số đơn đặt, tiền hoàn theo file Key metrics, CP Booking KOC theo Sổ chi phí."+(MP?` So kỳ trước: tháng ${pk.slice(5)}/${pk.slice(0,4)}.`:""))}
  return (typeof FBV3_CSS==="string"?FBV3_CSS:"")+TB3_CSS+`<div class="tq3x${TB3.hideAl?" closed":""}"><div class="tq2-head"><button type="button" class="tq3-open" data-tb3al>Việc cần làm (${nAl})</button></div>
   <div>${tb3Lay(T,co,FT)}</div>${sideH}
   <div class="tq3-bot"><section class="card tq3-pn" id="tb3-pn"${TB3.mang?"":" hidden"}></section>${cmp}${plH}${top}</div></div>`
   +srcNote("Báo cáo quyết toán TikTok (file Đơn hàng + Tài chính) từng shop, giá vốn theo Quy đổi mã kênh TikTok, quảng cáo GMV Max đã cộng VAT, nguồn doanh thu theo file Key metrics, CP Booking KOC theo Sổ chi phí."+(MP?` So kỳ trước: tháng ${pk.slice(5)}/${pk.slice(0,4)}.`:""));
}
/* tháng đang chạy (chưa có báo cáo quyết toán): GMV theo đơn + quảng cáo so cùng ngày tháng trước, ô còn lại mờ chờ báo cáo */
function tb3Don(ky,D){
  const pf=fbdShiftMonth(D.from),pt=fbdShiftMonth(D.last||D.to),O=tbDonSo(pf,pt),pm="T"+(+pf.slice(5,7)),w="chờ báo cáo quyết toán";
  const so=typeof tbSoCP==="function"?tbSoCP(ky):{},bkR=(so.rieng||[]).filter(x=>TB3_BK.test(x.n||"")),bk=bkR.length?bkR.reduce((s,x)=>s+(+x.t||0),0):null;
  const c=(a,b,l)=>D.n&&O.n?tb3Chg(a,b,l):"",tt=`so cùng ngày ${pm} (${tbDdmm(pf)}–${tbDdmm(pt)})`;
  const T=[["gmv","GMV",tr(D.gmv),c(D.gmv,O.gmv),nf(D.don)+" đơn",`doanh số theo đơn ${D.n?"đến "+tbDdmm(D.last):""}, trước hủy, hoàn · ${tt}`,2],
    ["dt","Doanh thu thực","—","",w,"chưa hết tháng nên chưa có doanh thu",1],["gv","Giá vốn","—","",w,"",1],["phi","Phí sàn","—","",w,"",1],
    ["qc","Quảng cáo",tr(D.ads),c(D.ads,O.ads,1),D.gmv?tbP(D.ads,D.gmv)+" GMV":"","đã VAT · "+tt,2],
    ["bk","CP Booking KOC",bk==null?"—":tr(bk),"",bk==null?"chưa có số":"Sổ chi phí","cast KOC + hàng mẫu gửi đi, lấy từ Sổ chi phí của kênh",2],
    ["hh","Hủy / hoàn","—","",w,"",1],["lai","Lãi đóng góp kênh","—","",w,"",1],["ln","Lợi nhuận ròng kênh","—","",w,"",1]];
  /* CEO 11/12: tháng đang chạy theo khuôn nhóm chỉ số kênh; "Số đơn (tạm chốt)" = đơn đặt theo GMV, gồm cả hủy (Key metrics không tách hủy) */
  if(typeof kc4Lay==="function"){
    const dA=(TSB.all&&TSB.all.days)||{},dK=Object.keys(dA).filter(d=>d>=D.from&&d<=D.to&&dA[d].km).sort(),km=d=>dA[d].km,adD=d=>+((dA[d].ads||{}).chi)||0,sp=(f,col)=>tq3Sp(dK.map(f),col);
    const hoT=dK.reduce((a,d)=>a+(+km(d).hoan||0),0),ch=c(D.gmv,O.gmv),adsMax=typeof adsTranKenh==="function"?adsTranKenh("tts",ky):null,qr=D.gmv?D.ads/D.gmv:0;
    const kpT=[{l:"Doanh số (GMV)",v:tr(D.gmv),ch:ch?ch+" so cùng ngày "+pm:"",s:nf(D.don)+" đơn đặt"+(D.n?" · đến "+tbDdmm(D.last):""),tt:"trước hủy, hoàn · "+tt},
      {l:"Doanh thu thực",na:"chờ quyết toán",s:"chưa hết tháng"},{l:"Chi phí kênh",na:"chờ quyết toán",s:bk==null?"phí sàn, giá vốn chưa có":"booking KOC "+tr(bk)},
      {l:"Chi phí chung phân bổ",na:"chưa phân bổ",s:"chưa chia cho kênh"},{l:"Lãi đóng góp kênh",na:"chờ quyết toán",s:"chưa hết tháng"},{l:"Lợi nhuận ròng kênh",na:"chưa có số",s:"chờ chi phí chung"}];
    const subT=[{l:"Số đơn (tạm chốt)",v:nf(D.don),s:"đơn đặt, gồm cả hủy",sp:sp(d=>+km(d).don||0,"#1e5bb8")},
      {l:"Tỷ lệ hoàn",v:D.gmv?kc4P(hoT,D.gmv):"—",s:tr(hoT)+" hoàn tiền / GMV",sp:sp(d=>km(d).gmv?(+km(d).hoan||0)/km(d).gmv:0,"#d92d20")},
      {l:"Giá trị đơn TB",v:D.don?tr(D.gmv/D.don):"—",s:"GMV / đơn đặt",sp:sp(d=>km(d).don?(+km(d).gmv||0)/km(d).don:0,"#7a5af8")},
      {l:"ROI quảng cáo",v:D.ads?tbX(D.gmv/D.ads):"—",s:"GMV / quảng cáo, chờ doanh thu thực",sp:sp(d=>adD(d)?(+km(d).gmv||0)/adD(d):0,"#f58a1f")},
      {l:"Quảng cáo sau thuế / GMV",v:kc4P(D.ads,D.gmv),red:!!(adsMax&&qr>adsMax),s:tr(D.ads)+" quảng cáo (đã VAT) · chờ doanh thu thực",ng:[qr,adsMax||null],wide:1}];
    /* CEO 12/12: thêm vòng GMV theo nguồn (cùng số trang vận hành), Việc cần làm, cơ cấu chi phí, dòng lợi nhuận như tháng đã chốt */
    let co="";try{const Q=tbdData(D.from,D.to),g=Q.sum(Q.cur,"gmv");if(g){const S=[["Video KOC","vKoc","#f58a1f"],["Video inhouse","vInh","#7253e0"],["Thẻ sản phẩm","the","#0e9384"],["Livestream","lShop","#e5383b"]].map(([n,k,cl])=>[n,Q.sum(Q.cur,k),cl]),kh=g-S.reduce((a,x)=>a+x[1],0);if(kh>0)S.push(["Khác, chưa tách nguồn",kh,"#c3c9d8"]);
      let ac=0;const cg=S.map(x=>{const a=ac/g*100;ac+=x[1];return `${x[2]} ${a.toFixed(2)}% ${(ac/g*100).toFixed(2)}%`}).join(",");
      co=`<section class="card"><h2>Cơ cấu GMV <span class="hint" style="font-weight:400;font-size:12px">theo nguồn, theo đơn đã lên</span></h2><div class="tb2-rev"><div class="tb-donut" style="background:conic-gradient(${cg})"><div class="ct">GMV<b>${tr(g)}</b></div></div>
       <table class="tb2-t"><thead><tr><th>Nguồn</th><th class="n">GMV</th><th class="n">Tỷ trọng</th></tr></thead><tbody>${S.map(x=>`<tr><td><span class="tb-dot" style="background:${x[2]}"></span>${x[0]}</td><td class="n"><b>${tr(x[1])}</b></td><td class="n">${kc4P(x[1],g)}</td></tr>`).join("")}</tbody></table></div></section>`}}catch(e){console.error(e)}
    if(!co)co=kc4CoWait("Cơ cấu GMV","chưa có GMV theo nguồn");
    const side=kc4SideWait([["amb",`Chờ báo cáo quyết toán TikTok ${tsbKyL(ky)}: doanh thu thực, phí sàn, giá vốn, lãi`]].concat(D.last?[["",`Số đơn có đến ngày ${tbDdmm(D.last)}`]]:[]));
    const costR=[{l:"Giá vốn hàng bán",v:null,col:"#3c9a2e"},{l:"Phí sàn TikTok",v:null,col:"#1e5bb8"},{l:"Quảng cáo GMV Max (đã VAT)",v:D.ads,col:"#f58a1f"},{l:"CP Booking KOC",v:bk,col:"#b06ab3",h:"cast KOC + hàng mẫu, lấy từ Sổ chi phí của kênh",sub:bkR},{l:"Chi phí riêng khác của kênh",v:null,col:"#8a6fb0"}];
    return (typeof FBV3_CSS==="string"?FBV3_CSS:"")+`<div class="tq3x kc4x">`+kc4Lay({kp:kpT,co,sub:subT,side,cost:kc4CostWait(costR,"tb4w"),flow:kc4Flow(null,null,null,null,null)})+tb3DonTop(ky)+`</div>`}
  return tb3Lay(T,"",tb3Ft(ky))}
/* CEO 12/12: tháng đang chạy chưa có báo cáo bán theo sản phẩm, lấy tháng gần nhất đã có báo cáo (cùng cách trang vận hành), ghi rõ tháng */
function tb3DonTop(ky){const d=new Date(Date.UTC(+ky.slice(0,4),+ky.slice(5,7)-2,1)),a=d.toISOString().slice(0,10),b=new Date(Date.UTC(+ky.slice(0,4),+ky.slice(5,7)-1,0)).toISOString().slice(0,10);
  if(typeof tbOpsLoad!=="function")return "";tbOpsLoad(a,b);const R=TB.ops[a+"|"+b+"|"+(TSB.vshop||"all")];if(R===undefined)return `<section class="card"><h2>Top sản phẩm bán chạy</h2><p class="hint">Đang tải…</p></section>`;
  const MS=(R&&R.months)||[],k=MS.map(x=>x.ky).sort().pop(),g={};MS.filter(x=>x.ky===k).forEach(x=>(x.goc&&x.goc.length?x.goc:x.sp||[]).forEach(p=>{const z=g[p.n]||(g[p.n]={n:p.n,q:0,dt:0});z.q+=+p.q||0;z.dt+=+p.dt||0}));
  const sp=Object.values(g).sort((x,y)=>y.dt-x.dt),T=sp.reduce((s1,x)=>s1+x.dt,0);
  return `<section class="card"><div class="card-h"><h2>Top sản phẩm bán chạy${k?" · tháng "+(+k.slice(5,7)):""}</h2><span class="hint">tháng ${+ky.slice(5,7)} chưa có báo cáo quyết toán theo sản phẩm, đang hiện tháng gần nhất đã có</span></div>
   ${sp.length?tbl(["#","Sản phẩm","Số bán","Doanh thu thực","% kênh"],sp.slice(0,8).map((p,i)=>`<tr><td><span class="tb-rk">${i+1}</span></td><td>${esc(p.n.slice(0,70))}</td><td class="n">${nf(p.q)}</td><td class="n">${tr(p.dt)}</td><td class="n">${kc4P(p.dt,T)}</td></tr>`)):`<p class="empty">Chưa có báo cáo bán hàng theo sản phẩm.</p>`}</section>`}
function tb3Md(i){
  const x=TB3.V[i];if(!x)return;
  openPop(`<div class="tq3-md"><div class="tq3-mh">${kpIco("Cảnh báo",{red:"red",amb:"amb",grn:"grn"}[x.c]||"")}<div><h2>${esc(x.t)}</h2><p>${esc(x.s||"")}</p></div></div>${x.de?`<div class="tq3-mde">Đề xuất: ${esc(x.de.replace(/^./,ch=>ch.toLowerCase()))}</div>`:""}
   <div class="tq3-mact">${x.go?`<button type="button" class="btn pri" data-tb3go>${esc(x.go.l)} ↗</button>`:""}<button type="button" class="btn" data-tb3give>Giao việc</button><button type="button" class="btn" data-tb3bo>Bỏ qua</button></div>
   ${x.rows&&x.rows.length?`<div class="tq3-tw"><table class="tq3-t"><thead><tr>${x.hd.map((h,j)=>`<th${j?' class="n"':""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${x.rows.map(r=>`<tr>${r.map((v,j)=>`<td class="${j?"n":"w"}">${esc(String(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:""}</div>`);
  const p=document.getElementById("popIn");if(!p)return;
  const g=p.querySelector("[data-tb3go]");if(g)g.onclick=()=>{closePop(true);try{x.go.f()}catch(e){console.error(e)}};
  p.querySelector("[data-tb3bo]").onclick=()=>tq3BoSet("tts",x.t);
  p.querySelector("[data-tb3give]").onclick=()=>{closePop(true);ccGive({k:"tts3:"+(TSB.ky||"")+":"+x.t,t:x.t,s:x.s,de:x.de||x.t,who:x.who})}}
function tb3Bind(m){tq3BoBind(m);
  const box=m.querySelector(".tq3x");if(!box||!box.querySelector("[data-tb3al]"))return;const pn=box.querySelector("#tb3-pn");
  const draw=()=>{box.querySelectorAll("[data-tb3o]").forEach(x=>x.classList.toggle("sel",x.dataset.tb3o===TB3.mang));const p=TB3.pn[TB3.mang];pn.hidden=!p;
    pn.innerHTML=p?`<div class="tq3-ph"><h2>Chi tiết · ${p[0]}</h2><button type="button" class="tq3-x" data-tb3x>Đóng ✕</button></div><div class="tq3-mets">${p[1]()}</div>`:""};
  draw();
  box.addEventListener("click",e=>{const el=s=>e.target.closest(s);let x;
    if((x=el("[data-tb3o]"))){TB3.mang=TB3.mang===x.dataset.tb3o?"":x.dataset.tb3o;draw();if(TB3.mang)pn.scrollIntoView({behavior:"smooth",block:"nearest"})}
    else if(el("[data-tb3x]")){TB3.mang="";draw()}
    else if((x=el("[data-tb3v]")))tb3Md(+x.dataset.tb3v);
    else if((x=el("[data-tb3t]"))){const k=x.dataset.tb3t,R=box.querySelectorAll(`[data-tb3s="${k}"]`),o=R.length&&R[0].hidden;R.forEach(r=>r.hidden=!o);const u=box.querySelector(`[data-car="b${k}"]`);if(u)u.textContent=o?"▾":"▸"}
    else if(el("[data-tb3hide]")){if(innerWidth>1380){TB3.hideAl=1;box.classList.add("closed")}else box.classList.remove("drawer")}
    else if(el("[data-tb3al]")){if(innerWidth>1380){TB3.hideAl=0;box.classList.remove("closed")}else box.classList.toggle("drawer")}})}
