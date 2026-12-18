/* ---------- 11/12 CEO duyệt demo "Nhóm chỉ số trang kênh" (demo-chi-so-kenh-11-12.html) ----------
   Khuôn chung cho TikTok, Shopee, Facebook, Kênh phân phối, CSKH cũ:
   hàng 6 ô chính (Doanh số · Doanh thu thực · Chi phí kênh · Chi phí chung phân bổ · Lãi đóng góp kênh · Lợi nhuận ròng kênh)
   → hàng cơ cấu doanh thu | 5 chỉ số phụ (Số đơn, Tỷ lệ hoàn, Giá trị đơn TB, ROI, Quảng cáo sau thuế / doanh thu thực) | Việc cần làm
   → hàng Cơ cấu chi phí kênh | Từ doanh thu đến lợi nhuận (trải hết bề ngang). Phần dưới mỗi trang giữ như cũ.
   Số đơn: tháng đã chốt = đơn khách đã nhận; tháng đang chạy tên "Số đơn (tạm chốt)" (CEO 11/12). */
const KC4_CSS=`<style>.kc4-r1 .tq3-donut .tq3-t{width:100%}.kc4-r1 .tq3-donut .tq3-t th:nth-child(n+4),.kc4-r1 .tq3-donut .tq3-t td:nth-child(n+4){display:none}.kc4-r1 .tq3-donut .tq3-t td:nth-child(2) br{display:none}.kc4-r1 .tq3-donut .tq3-t td:nth-child(2) small{margin-left:5px}.kc4-r1 .tq3-donut .tq3-t td{white-space:nowrap}
.kc4-li{margin-top:auto;padding-top:6px;display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:#56607a}.kc4-li>div{display:flex;gap:6px;min-width:0}.kc4-li span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.kc4-li b{font-weight:600;color:#1f2433;white-space:nowrap}
.kc4-q .wide3{grid-column:1/-1}.kc4-ag{display:flex;height:9px;border-radius:5px;overflow:hidden;margin-top:auto;background:#eef0f5}.kc4-ag i{display:block}
.kc4-r1 .kp3-dn{grid-template-columns:minmax(0,1fr);justify-items:center}.kc4-5l,.kc4-5l thead,.kc4-5l tbody{display:block;width:100%}.kc4-5l colgroup{display:none}
.kc4-5l tr{display:grid;grid-template-columns:minmax(0,1fr) 128px 60px;column-gap:8px;align-items:baseline;padding:7px 2px;border-bottom:1px solid #f1f2f6}.kc4-5l thead tr{padding:5px 2px;background:#f6f7fb;border-radius:6px;border:0}
.kc4-5l td,.kc4-5l th{padding:0!important;border:0!important;background:none!important;white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;text-align:right}.kc4-5l td:first-child,.kc4-5l th:first-child{text-align:left}
.kc4-5l th:nth-child(n+4){display:none}.kc4-5l .tb-mini{display:none}.kc4-5l td:nth-child(2) .kp3-cg{display:inline;margin-left:5px}.kc4-5l td{line-height:1.35!important;height:auto!important}.kc4-r1 .kp3-dn .tb-donut{width:132px;height:132px}
.kc4-5l td:nth-child(4),.kc4-5l td:nth-child(5){font-size:11.5px;color:#8a91a5;padding-top:2px!important}.kc4-5l td:nth-child(4){grid-column:1/2;text-align:left;padding-left:30px!important}.kc4-5l td:nth-child(5){grid-column:2/4}
.kc4-5l td:nth-child(4):not(:empty)::after{content:" khách"}.kc4-5l td:nth-child(5):not(:empty)::before{content:var(--l5)}.kc4-5l tr.tb-sub td:nth-child(n+3){display:none}.kc4-5l tr.tb-sub td:first-child{padding-left:30px!important;font-size:12px}
.kc4-2l,.kc4-2l thead,.kc4-2l tbody{display:block;width:100%}.kc4-2l tr{display:grid;grid-template-columns:minmax(0,1fr) 72px 62px;column-gap:8px;align-items:baseline;padding:7px 2px;border-bottom:1px solid #f1f2f6}.kc4-2l thead tr{padding:5px 2px;background:#f6f7fb;border-radius:6px;border:0}
.kc4-2l td,.kc4-2l th{padding:0!important;border:0!important;background:none!important;white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis}.kc4-2l th:nth-child(4){display:none}
.kc4-2l td:nth-child(4),.kc4-2l tr.dim{display:none!important}.kc4-2l td:nth-child(4){grid-column:1/-1;text-align:left!important;font-size:11.5px;color:#8a91a5;padding:2px 0 0 15px!important}.kc4-2l td:nth-child(4)::before{content:var(--l)}.kc4-2l td:nth-child(4).t-red{color:#d92d20}
.kc4-2l td[colspan]{grid-column:1/-1;white-space:normal!important;font-size:11.5px;color:#8a91a5}.kc4-2l tr.dim td[colspan]{padding-left:15px!important}.kc4-2l td[colspan="3"]{grid-column:1/3}.kc4-2l tr:last-child{border-bottom:0}
.tq3x.kc4x{display:block}.tq3x.kc4x>.tq2-head{display:none}.tq3x.kc4x.closed>.tq2-head{display:flex}
.kc4-kp{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-bottom:10px}.kc4-kp .card{margin:0}
.kc4-k .kc4-v{font-size:22px;font-weight:700;margin:6px 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;height:30px;line-height:30px}.kc4-k .kc4-v.na{font-size:16px;color:#9aa0b4;font-weight:600}
.tq3x .kc4-k small.kc4-l,.kc4-t small.kc4-l{display:block;white-space:nowrap;color:#6b7280;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kc4-r1{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 260px;gap:10px;margin-bottom:10px;align-items:stretch}.kc4-r1>.card,.kc4-r1>.kc4-q>.card{margin:0}
.tq3x.closed .kc4-r1{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.kc4-r1>section{overflow:hidden}.kc4-r1 .tb2-t td,.kc4-r1 .tb2-t th{white-space:normal}.kc4-r1 .tb2-t{font-size:12.5px}.tq3x.closed .kc4-r1>aside{display:none}.kc4-r1.nco{grid-template-columns:minmax(0,1fr)}
.kc4-r1 .tb2-rev{flex-direction:column;align-items:center;gap:14px}.kc4-r1 .tb2-rev>table,.kc4-r1 .tb2-rev>div:not(.tb-donut){width:100%}.kc4-r1>aside.tq3-side{position:static;display:block;width:auto;box-shadow:none;max-height:none;overflow:auto;contain:size}
.kc4-q{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:1fr;gap:10px}.kc4-q .wide{grid-column:span 2}.kc4-q.c5{grid-template-columns:repeat(5,minmax(0,1fr))}.kc4-q.c5 .wide{grid-column:auto}
.kc4-t{display:flex;flex-direction:column}.kc4-t{cursor:pointer}.kc4-t:hover{border-color:#4b54d1}.kc4-k:not(.kc4-t),.kc4-t.nogo{cursor:default}.kc4-t.nogo:hover{border-color:#eceef4}.kc4-t .tq3-hd small{white-space:normal;-webkit-line-clamp:2}
.kc4-t .kc4-v{font-size:22px;font-weight:700;margin:4px 0 2px;white-space:nowrap}.kc4-t .kc4-v.red{color:#d92d20}.kc4-t small.kc4-l{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:2.6em;line-height:1.3}
.kc4-t .tq3-sp,.kc4-t .tq3-ft{flex:1 1 40px;min-height:40px}.kc4-ng{position:relative;height:10px;border-radius:6px;background:#eef0f6;margin:10px 0 4px}.kc4-ng i{position:absolute;left:0;top:0;bottom:0;border-radius:6px}
.kc4-lg{font-size:11.5px;color:#6b7280;display:flex;justify-content:space-between}.kc4-sp{flex:1}
.kc4-r2{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:10px;margin-bottom:10px}.kc4-r2>.card{margin:0}
.kc4-cr{display:grid;grid-template-columns:minmax(150px,250px) minmax(0,1fr) 82px 48px;gap:10px;align-items:center;padding:7px 0;border-top:1px solid #f0f1f6;font-size:13px}
.kc4-cr .n{text-align:right;font-variant-numeric:tabular-nums}.kc4-cr .p{text-align:right;color:#6b7280;font-size:12px}.kc4-cr.sub{font-size:12px;color:#6b7280;padding:4px 0 4px 18px}
.kc4-cr.tot{font-weight:700;border-top:1px solid #e3e5ee}.kc4-bar{height:8px;border-radius:5px;background:#eef0f6;overflow:hidden}.kc4-bar i{display:block;height:100%;border-radius:5px}
.kc4-sq{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:7px}.kc4-tg{color:#4b54d1;font-size:11.5px;margin-left:6px;cursor:pointer;white-space:nowrap}
.kc4-fl{display:grid;grid-template-columns:1fr auto;font-size:13.5px}.kc4-fl>div{padding:9px 0;border-top:1px solid #f0f1f6}.kc4-fl .r{text-align:right;font-weight:600;padding-right:8px}
.kc4-fl .h{background:#f5f6ff;font-weight:700;padding-left:8px}.kc4-fl .na{color:#9aa0b4;font-weight:500}
@media(max-width:1380px){.kc4-kp{grid-template-columns:repeat(3,minmax(0,1fr))}.kc4-r1{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.kc4-r1>aside.tq3-side{grid-column:1/-1;contain:none;max-height:360px}}
@media(max-width:900px){.kc4-kp{grid-template-columns:repeat(2,minmax(0,1fr))}.kc4-r1,.kc4-r2{grid-template-columns:minmax(0,1fr)}.kc4-q,.kc4-q.c5{grid-template-columns:repeat(2,minmax(0,1fr))}.kc4-cr{grid-template-columns:minmax(110px,1fr) 60px 70px 44px}}</style>`;
const kc4P=(a,b)=>a==null||!b?"—":(a/b*100).toFixed(1).replace(".",",")+"%";
const KC4_SD={grn:"#17915f",amb:"#f5a524",red:"#d92d20"};
/* ô chính: {l, v, na (chữ khi chưa có số), ch (so kỳ trước), s (dòng phụ), st (chấm màu), o (khoá chi tiết)} */
function kc4Kp(T,on,at){at=at||"data-kc4o";return `<div class="kc4-kp">${T.map(t=>`<div class="card tq3-k kc4-k${t.o?" kc4-t":""}${t.o&&on===t.o?" sel":""}"${t.o?` ${at}="${t.o}"`:""} title="${esc(t.tt||"")}"><div class="tq3-hd">${kpIco(t.l)}<small>${esc(t.l)}</small>${t.st?`<i class="tq3-sd" style="background:${KC4_SD[t.st]}"></i>`:""}</div>`
  +`<div class="kc4-v${t.na?" na":""}">${t.na||t.v}</div><small class="kc4-l">${t.ch||"&nbsp;"}</small><small class="kc4-l">${t.s||"&nbsp;"}</small></div>`).join("")}</div>`}
/* chỉ số phụ: {l, v, s, sp (biểu đồ nhỏ), ng [tỷ lệ, ngưỡng], red, wide, o} */
function kc4Sub(S,on,at){at=at||"data-kc4o";return S.map(s=>{const body=s.ng?`<div class="kc4-ng"><i style="width:${Math.min(100,Math.max(0,s.ng[0])/0.6*100).toFixed(1)}%;background:${s.ng[1]!=null&&s.ng[0]>s.ng[1]?"#d92d20":"#3c9a2e"}"></i></div><div class="kc4-lg"><span>0%</span><span>${s.ng[1]!=null?"ngưỡng "+kc4P(s.ng[1],1):""}</span><span>60%</span></div><div class="kc4-sp"></div>`:(s.sp||`<div class="kc4-sp"></div>`);
  return `<div class="card tq3-tile kc4-t${s.o?"":" nogo"}${s.wide?(s.wide===3?" wide3":" wide"):""}${s.o&&on===s.o?" sel":""}"${s.o?` ${at}="${s.o}"`:""} title="${esc(s.tt||"")}"><div class="tq3-hd"><small>${esc(s.l)}</small></div><div class="kc4-v${s.red?" red":""}">${s.v}</div><small class="kc4-l">${s.s||"&nbsp;"}</small>${body}${s.o?`<span class="tq3-go">Xem chi tiết ▾</span>`:""}</div>`}).join("")}
/* cơ cấu chi phí kênh: R = [{l, v (null = chưa có số), col, h, sub:[{n,t}]}] */
function kc4Cost(R,dt,tot,id,note){const mx=Math.max(1,...R.map(x=>+x.v||0));id=id||"kc4";
  return `<section class="card"><h2>Cơ cấu chi phí kênh <small class="hint" style="font-weight:400">so với doanh thu thực ${tr(dt)}</small></h2>${R.map((x,i)=>{const has=x.sub&&x.sub.length;
    return `<div class="kc4-cr"><span><i class="kc4-sq" style="background:${x.col}"></i>${esc(x.l)}${x.h?` <span class="tb2-i" title="${esc(x.h)}">ⓘ</span>`:""}${has?`<span class="kc4-tg" data-kc4t="${id}${i}">▸ chi tiết</span>`:""}</span><span class="kc4-bar">${x.v==null?"":`<i style="width:${Math.max(0,x.v)/mx*100}%;background:${x.col}"></i>`}</span><b class="n">${x.v==null?'<span class="hint">chưa có số</span>':tr(x.v)}</b><span class="p">${x.v==null?"":kc4P(x.v,dt)}</span></div>`
     +(has?x.sub.map(c=>`<div class="kc4-cr sub" data-kc4s="${id}${i}" hidden><span>${esc(c.n)}</span><span class="kc4-bar"><i style="width:${Math.max(0,+c.t||0)/mx*100}%;background:${x.col};opacity:.55"></i></span><span class="n">${tr(+c.t||0)}</span><span class="p">${kc4P(+c.t||0,dt)}</span></div>`).join(""):"")}).join("")}
   ${note?`<div class="kc4-cr"><span style="color:#6b7280"><i class="kc4-sq" style="background:#d6d9e6"></i>${esc(note[0])}</span><span class="hint">${esc(note[2]||"")}</span><span class="n" style="color:#6b7280">${tr(note[1])}</span><span></span></div>`:""}
   <div class="kc4-cr tot"><span>Tổng chi phí kênh</span><span></span><span class="n">${tr(tot)}</span><span class="p">${kc4P(tot,dt)}</span></div></section>`}
/* từ doanh thu đến lợi nhuận: chung = chi phí chung phân bổ (null = chưa phân bổ), ln = lợi nhuận ròng kênh */
function kc4Flow(dt,cp,lai,chung,ln,lbl){const r=(v,na)=>v==null?`<div class="r na">${na}</div>`:`<div class="r">${tr(v)}</div>`;
  return `<section class="card"><h2>Từ doanh thu đến lợi nhuận</h2><div class="kc4-fl"><div>${lbl||"Doanh thu thực"}</div>${r(dt,"chưa có số")}<div>− Chi phí kênh</div>${r(cp,"chưa có số")}
   <div class="h">= Lãi đóng góp kênh</div><div class="r h${lai==null?" na":""}">${lai==null?"chưa có số":`<span class="${lai<0?"tq3-dn":""}">${tr(lai)}</span> · ${kc4P(lai,dt)}`}</div>
   <div>− Chi phí chung phân bổ</div>${r(chung,"chưa phân bổ")}<div class="h">= Lợi nhuận ròng kênh</div><div class="r h${ln==null?" na":""}">${ln==null?"chưa có số":`<span class="${ln<0?"tq3-dn":""}">${tr(ln)}</span> · ${kc4P(ln,dt)}`}</div></div></section>`}
/* ghép: kp (6 ô) + hàng 1 (cơ cấu | chỉ số phụ | việc cần làm) + hàng 2 (chi phí | dòng lợi nhuận) */
function kc4Lay(o){const r1=o.co?`<div class="kc4-r1">${o.co}<div class="kc4-q">${kc4Sub(o.sub,o.on,o.at)}</div>${o.side||""}</div>`:`<div class="kc4-r1 nco"><div class="kc4-q c5">${kc4Sub(o.sub,o.on,o.at)}</div></div>`;
  return KC4_CSS+kc4Kp(o.kp,o.on,o.at)+r1+(o.cost||o.flow?`<div class="kc4-r2">${o.cost||""}${o.flow||""}</div>`:"")}
/* so kỳ trước dạng "↑ 3,1%" (low = giảm là tốt) */
/* CEO 11/12: bảng cơ cấu doanh thu gọn — mỗi nguồn một dòng (tên | số | tỷ trọng), cột thứ tư xuống dòng nhỏ có nhãn */
function kc4Co2(h,lb){return h.replace('<table class="tb2-t">',`<table class="tb2-t kc4-2l" style="--l:'${lb}: '">`).replace(/<td class="n">—<\/td><td class="n">—<\/td>/g,"<td></td><td></td>")}
function kc4Chg(a,b,low){if(a==null||!b)return "";const v=(a-b)/b,up=v>=0;return `<b class="${up!==!!low?"tq3-up":"tq3-dn"}">${up?"↑":"↓"} ${(Math.abs(v)*100).toFixed(1).replace(".",",")}%</b>`}
/* bấm "▸ chi tiết" trong cơ cấu chi phí */
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-kc4t]");if(!t)return;const k=t.dataset.kc4t,R=document.querySelectorAll(`[data-kc4s="${k}"]`),o=R.length&&R[0].hidden;R.forEach(r=>r.hidden=!o);t.textContent=o?"▾ thu gọn":"▸ chi tiết"});
/* CEO 12/12: tháng đang chạy (chưa có báo cáo) cũng đủ các khối như tháng đã chốt; phần chưa có số ghi "chờ báo cáo", không ước */
function kc4CoWait(t,h){return `<section class="card"><h2>${t}</h2><div class="tb2-rev"><div class="tb-donut" style="background:#eef0f5"><div class="ct">Doanh thu<b style="color:#9aa0b4">chờ báo cáo</b></div></div><p class="hint" style="text-align:center;margin:0">${h}</p></div></section>`}
function kc4CostWait(R,id){const tot=R.reduce((a,x)=>a+(x.v==null?0:+x.v||0),0);return kc4Cost(R,0,tot,id).replace(/so với doanh thu thực [^<]*/,"doanh thu thực chờ báo cáo")}
function kc4SideWait(L){return `<aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2></div>${L.map(x=>`<div class="tq3-al" style="cursor:default">${kpIco("Cảnh báo",x[0])}<span class="tq3-at"><b>${x[1]}</b></span></div>`).join("")}</aside>`}
/* CEO 11/12: Tổng quan công ty (web vận hành) theo khuôn dashboard các kênh (kenhcs.js): giữ đúng chỉ số đang có, chỉ bày lại.
   Số đọc từ các khối đã vẽ (dải 6 ô, bảng kênh, 4 khối phòng ban); khung Cần chị quan tâm và Mục tiêu tháng giữ nguyên, chỉ chuyển chỗ. */
function cqtKc4(m){
  if(typeof kc4Lay!=="function")return;
  const st=m.querySelector(".xkstrip.cqtks"),row=m.querySelector(".xrow2.cqtrow"),kenh=m.querySelector(".xkenh"),att=m.querySelector(".cqtbox"),blk=[...m.querySelectorAll(".xrow3 .xblk")];
  if(!st||!row||!kenh||!att||m.querySelector(".cqt4"))return;
  const tx=e=>e?e.textContent.trim():"";
  /* 6 ô chính */
  const kp=[...st.querySelectorAll(".cqtk")].map(k=>{const sm=k.querySelector("small");return {l:tx(k.querySelector(".kpl")||k.querySelector("span")).replace(/\s+/g," "),v:esc(tx(k.querySelector("b"))),ch:sm?sm.innerHTML:""}});
  /* bảng kênh → vòng tròn + bảng */
  const TC=["#3b5bdb","#e8357c","#f5a04a","#7a4fe0","#ee5a2f","#9aa1b5"];
  const body=[...kenh.querySelectorAll("tbody tr")],rows=body.filter(r=>!r.classList.contains("tot")),tots=body.filter(r=>r.classList.contains("tot"));
  const cell=(r,i)=>r.children[i]?r.children[i].innerHTML:"",val=r=>typeof cqtNum==="function"?cqtNum(tx(r.children[2])):0;
  const T=rows.reduce((a,r)=>a+val(r),0);let acc=0;
  const cg=rows.map((r,i)=>{const a0=acc;acc+=T?val(r)/T*100:0;return `${TC[i%TC.length]} ${a0.toFixed(2)}% ${acc.toFixed(2)}%`}).join(",")||"#e5e7ef 0 100%";
  const all=tots[tots.length-1];
  const co=`<section class="card cqt4-co"><h2>Doanh số theo kênh</h2><div class="tb2-rev"><div class="tb-donut" style="background:conic-gradient(${cg})"><div class="ct">Doanh số<b>${all?esc(tx(all.children[2])):""}</b></div></div>
    <table class="tb2-t cqt4-t"><thead><tr><th>Kênh</th><th class="n">Doanh số</th><th class="n">Kỳ trước</th></tr></thead><tbody>
    ${rows.map(r=>{const i=rows.indexOf(r),tt=i<0,nm=tx(r.children[0].querySelector("b")||r.children[0]),mt=tx(r.children[4]);
      return `<tr class="${tt?"tot":"clk"}"${tt?"":` data-cqt4k="${i}"`}><td>${tt?"":`<span class="tb-dot" style="background:${TC[i%TC.length]}"></span>`}${esc(nm)}${tt?"":" "+cell(r,1)}<small>${cell(r,3)} đơn${mt&&!/^[—–-]$/.test(mt)?" · "+cell(r,4)+" mục tiêu":""}</small></td><td class="n"><b>${cell(r,2)}</b></td><td class="n">${cell(r,5)}</td></tr>`}).join("")}</tbody></table></div></section>`;
  /* 4 khối phòng ban → 4 ô phụ: dòng đầu là số chính, các dòng còn lại giữ nguyên bên dưới */
  const sub=blk.map((b,i)=>{const dt=[...b.querySelectorAll("dt")],dd=[...b.querySelectorAll("dd")],al=b.querySelector(".xal1");
    const li=dt.slice(1).map((d,j)=>`<div><span>${esc(tx(d))}</span><b class="${dd[j+1]&&dd[j+1].className.match(/t-(red|amb)/)?"t-"+RegExp.$1:""}">${esc(tx(dd[j+1]))}</b></div>`).join("");
    return {l:tx(b.querySelector("h2")),v:esc(tx(dd[0])),red:!!(dd[0]&&/t-red/.test(dd[0].className)),s:esc(tx(dt[0])),sp:`<div class="kc4-li cqt4-li">${li}</div>${al?`<div class="cqt4-al">${al.innerHTML}</div>`:""}`,o:"b"+i}});
  const lay=kc4Lay({kp,co,sub,side:`<div class="cqt4-side"></div>`,at:"data-cqt4o"});
  const box=document.createElement("div");box.className="cqt4 tq3x kc4x";
  box.innerHTML=(typeof FBV3_CSS==="string"?FBV3_CSS:"")+`<style>
.cqt4 .kc4-r1{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr) 290px}.cqt4 .kc4-q{grid-template-columns:repeat(2,minmax(0,1fr))}
.cqt4 .kc4-r1>.cqtbox{margin:0;min-height:0;max-height:none}.cqt4 .kc4-r1>.cqtbox .card-h h2{font-size:14px}
.cqt4 .cqt4-t td small{display:block;font-size:11.5px;color:#6b7280;margin-top:1px}.cqt4 .cqt4-t td small .pill{display:none}
.cqt4 .cqt4-t td,.cqt4 .cqt4-t th{padding:6px 6px;font-size:13px;white-space:nowrap;vertical-align:top}.cqt4 .cqt4-t td:first-child{white-space:normal}.cqt4 .cqt4-t tr.tot td{font-weight:600;border-top:1px solid #eef0f5}
.cqt4 .cqt4-t .pill{font-size:11px;padding:0 7px;line-height:18px}.cqt4 .cqt4-t tr.clk{cursor:pointer}.cqt4 .cqt4-t tr.clk:hover td{background:#f6f6fe}
.cqt4 .cqt4-li{margin-top:6px}.cqt4 .kc4-q .tq3-tile{padding:12px 16px}.cqt4 .kc4-q .tq3-hd .kpic{width:26px;height:26px}.cqt4 .kc4-q .tq3-go{padding-top:6px}.cqt4 .kc4-q .kc4-l{min-height:0;height:auto}.cqt4 .cqt4-li div{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:2px 0}.cqt4 .cqt4-li span{color:#6b7280;white-space:normal}.cqt4 .cqt4-li b{font-weight:500}
.cqt4 .cqt4-al{margin-top:8px;padding-top:6px;border-top:1px solid #eef0f5;font-size:12px;color:#4b5263;display:flex;gap:6px;align-items:baseline}
.cqt4 .cqt4-co .tb-donut{width:180px;height:180px}.cqt4 .cqt4-co .tb-donut::after{inset:30px}.cqt4 .cqt4-co .tb-donut .ct b{font-size:20px}
@media(max-width:1100px){.cqt4{grid-template-columns:1fr}.cqt4 .kc4-r1{grid-template-columns:1fr!important}}
</style>${lay}`;
  /* giữ nguyên khối cũ (ẩn) để các nút Chi tiết, bấm dòng kênh vẫn chạy đúng như trước */
  const keep=document.createElement("div");keep.hidden=true;keep.className="cqt4-old";
  st.replaceWith(box);box.querySelector(".cqt4-side").replaceWith(att);
  /* CEO 11/12: ô phòng ban có biểu tượng như bên quản trị */
  if(typeof kpIco==="function")box.querySelectorAll(".kc4-q .tq3-hd").forEach(h=>h.insertAdjacentHTML("afterbegin",kpIco(tx(h))));row.replaceWith(keep);keep.appendChild(row);keep.appendChild(st);
  const r3=m.querySelector(".xrow3");if(r3)keep.appendChild(r3);
  box.querySelectorAll("[data-cqt4o]").forEach(t=>t.onclick=()=>{const b=blk[+t.dataset.cqt4o.slice(1)],l=b&&b.querySelector(".card-h .lnk");if(l)l.click()});
  box.querySelectorAll("[data-cqt4k]").forEach(t=>t.onclick=()=>{const r=rows[+t.dataset.cqt4k];if(r)r.click()});
}
{const _ex=PAGES.exec;if(_ex)PAGES.exec=function(m){
  const r=_ex.apply(this,arguments);
  try{if(typeof IS_ADMIN_HOST==="function"&&IS_ADMIN_HOST())return r;if(typeof execFull==="function"&&execFull())cqtKc4(m)}catch(e){console.error(e)}
  return r}}
