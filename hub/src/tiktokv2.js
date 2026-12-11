/* =====================================================================
   TRANG TIKTOK BẢN MỚI (chị Hoa duyệt demo bản 6, 27/10/2026). Đè lên PAGES.bc_tiktok của tiktok.js, giữ nguyên
   cách tải file, lưu, khoá sổ, các trang con (Sản phẩm & SKU, Kiểm dữ liệu, Các tháng, Tải file).
   - Quản trị: 6 ô số (doanh thu thực, giá vốn, phí sàn, quảng cáo, lãi đóng góp, lợi nhuận ròng kênh), cơ cấu doanh thu,
     cơ cấu chi phí (bấm phí sàn / chi riêng / chi chung để xổ từng khoản), top sản phẩm; cột phải: cảnh báo & đề xuất tuần / tháng.
   - Vận hành: doanh thu thực, đơn, món, chi phí quảng cáo, ROI, hủy/hoàn; việc tuần này; hiệu quả 4 team (Content, Ads,
     Booking KOC, Live) có cảnh báo, đề xuất trong từng thẻ; top sản phẩm (mức ưu tiên quảng cáo, không có lãi).
   Hàm tính ở ttbc.js. Chi phí riêng khác và chi chung phân bổ đọc từ Sổ chi phí (sochi.js, scphanbo.js), không sửa ở đây.
   ===================================================================== */
(function(){if(typeof document==="undefined"||document.getElementById("ttbc-css"))return;const s=document.createElement("style");s.id="ttbc-css";s.textContent=`
.tb-lay{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:14px;align-items:start}@media(max-width:1000px){.tb-lay{grid-template-columns:1fr}}
.tb-side{position:sticky;top:12px}.tb-acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:-4px 0 12px}
.tb-cnt{background:#fdeceb;color:#c0392b;border-radius:10px;padding:0 6px;font-size:11px;font-weight:700;margin-left:4px}
.tb-donut{width:150px;height:150px;border-radius:50%;position:relative;flex:none}.tb-donut:after{content:"";position:absolute;inset:28px;background:var(--card,#fff);border-radius:50%}
.tb-donut .ct{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:1;font-size:12px;color:var(--muted,#6b6880)}.tb-donut .ct b{font-size:17px;color:inherit}
.tb-leg{flex:1;min-width:260px}.tb-leg .it{display:grid;grid-template-columns:14px 1fr auto auto;gap:8px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line,#e8e6f3);font-size:13px}.tb-leg .it:last-child{border-bottom:0}
.tb-co{display:flex;gap:24px;align-items:center;flex-wrap:wrap}.tb-co .tb-src{flex:1;min-width:420px}
.tb-src{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}.tb-src th{font-weight:600;font-size:12px;opacity:.7;text-align:left;padding:6px 8px;border-bottom:1px solid var(--line,#e8e6f3)}
.tb-src td{padding:9px 8px;border-bottom:1px solid var(--line,#e8e6f3);vertical-align:middle}.tb-src .n{text-align:right;white-space:nowrap}
.tb-src .tb-adsrow td{border-top:2px solid var(--line,#e8e6f3);border-bottom:0}
.tb-mini{display:inline-block;width:60%;height:8px;border-radius:4px;background:rgba(0,0,0,.06);overflow:hidden;margin-right:8px;vertical-align:middle}.tb-mini i{display:block;height:100%;border-radius:4px}
.tb-dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.tb-bar{display:flex;height:34px;border-radius:9px;overflow:hidden;margin:6px 0 10px}.tb-bar div{display:flex;align-items:center;justify-content:center;color:#fff;font-size:11.5px;font-weight:600;white-space:nowrap;overflow:hidden}
.tb-tg{cursor:pointer}.tb-tg td:first-child b{color:var(--accent,#5b4bdb)}.tb-car{display:inline-block;width:14px;color:var(--accent,#5b4bdb)}
.tb-sub td{color:var(--muted,#6b6880)}.tb-sub td:first-child{padding-left:30px}.tb-sum td{font-weight:700;background:rgba(23,128,74,.06)}
.tb-al{padding:8px 10px;border-radius:10px;margin-bottom:7px;font-size:12.5px;line-height:1.45}.tb-al b{display:block;font-size:13px}.tb-al i{font-style:normal;opacity:.75}
.tb-r{background:#fdeceb}.tb-a{background:#fff4dc}.tb-g{background:#e6f6ed}.tb-b{background:#e8f0fd}
.tb-side h4{font-size:11.5px;text-transform:uppercase;letter-spacing:.4px;opacity:.65;margin:10px 0 6px}
.tb-teams{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px;margin-bottom:12px}.tb-teams.tb-2{grid-template-columns:repeat(2,minmax(0,1fr))}@media(max-width:900px){.tb-teams.tb-2{grid-template-columns:1fr}}
.tb-team{border:1px solid var(--line,#e8e6f3);border-radius:14px;padding:12px 14px;background:var(--card,#fff);display:flex;flex-direction:column;min-width:0}.tb-team h3{margin:0 0 8px;font-size:15px;display:flex;align-items:center;gap:8px;white-space:nowrap}.tb-team h3 .pill{flex:none}.tb-team .row+.tb-al{margin-top:auto!important}.tb-team .row:has(+.tb-al){margin-bottom:8px}
.tb-team .row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:5px 0;border-bottom:1px dashed var(--line,#e8e6f3);font-size:13px}.tb-team .row>span{min-width:0;color:var(--muted,#6b6880)}.tb-team .row>b{white-space:nowrap;text-align:right;font-weight:600}.tb-team .row:last-of-type{border-bottom:0}
.tb-ico{width:28px;height:28px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font-size:15px}
.tb-todo{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px}
.tb2-k{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:var(--line,#e8e6f3);border:1px solid var(--line,#e8e6f3);border-radius:8px;overflow:hidden;margin-bottom:10px}
.tb2-k>div{background:var(--card,#fff);padding:8px 10px;border-top:3px solid transparent;min-width:0}.tb2-k .main{border-top-color:#2563eb;background:#f7fbff}
.tb2-k.c6{grid-template-columns:repeat(6,minmax(0,1fr))}.tb2-k .l{font-size:12px;color:var(--muted,#667085)}.tb2-k .v{font-size:19px;font-weight:600;white-space:nowrap;margin:1px 0}.tb2-k .v .up{color:#16a34a}.tb2-k .s{font-size:11.5px;color:var(--muted,#667085);line-height:1.35}.tb2-k .na .v{color:#a0a6b1;font-size:15px;font-weight:500;padding:3px 0}
.tb2-note{background:#fff8e6;border:1px solid #f3dca4;border-radius:8px;padding:6px 12px;font-size:13px;margin-bottom:10px;display:flex;gap:10px;align-items:center}.tb2-note a{margin-left:auto;color:var(--accent,#5b4bdb);cursor:pointer;white-space:nowrap}
/* chị Hoa 10/12: Cảnh báo & đề xuất, Tình trạng số liệu xuống cuối trang, mỗi khung trải hết chiều ngang (không chia cột) */
.tb2-lay{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-items:start}.tb2-lay>*,.tb2-g2>*{min-width:0}
.tb2-g2{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:10px}
.tb2-lay .card{padding:12px 16px;margin-bottom:10px;box-shadow:none;border-radius:8px;overflow-x:auto}.tb2-g2 .card{margin-bottom:0}.tb2-g2{margin-bottom:10px}
.tb2-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.tb2-h h2{font-size:14px;margin:0}.tb2-h .hint{font-size:12px}
.tb2-rev{display:flex;gap:10px;align-items:center}.tb2-rev .tb-donut{width:96px;height:96px}.tb2-rev .tb-donut:after{inset:17px}.tb2-rev .tb-donut .ct{font-size:11px}.tb2-rev .tb-donut .ct b{font-size:13px}
.tb2-t{width:100%;border-collapse:collapse;font-size:13px}.tb2-t th{font-size:12px;font-weight:500;color:var(--muted,#667085);text-transform:none;letter-spacing:0;padding:5px 6px;white-space:nowrap;background:#f8f9fb;height:auto}
.tb2-t td{padding:5px 6px;white-space:nowrap;height:auto;vertical-align:middle;border-bottom:1px solid var(--line,#eef0f3)}.tb2-t .n{text-align:right}.tb2-t tr.dim td{color:var(--muted,#667085)}
.tb2-cost .tb-sum td{background:#f3faf5}.tb2-i{color:#98a2b3;cursor:help;font-size:12px}
.tb2-bar{height:22px;border-radius:6px;margin:0 0 8px}.tb2-bar div{font-size:11px}
.tb2-tabs{display:inline-flex;background:#f1f3f7;border-radius:8px;padding:2px}.tb2-tabs button{border:0;background:none;padding:4px 10px;border-radius:6px;font:inherit;font-size:12.5px;color:var(--muted,#667085);cursor:pointer}.tb2-tabs button.on{background:#fff;color:var(--accent,#5b4bdb);font-weight:600;box-shadow:0 1px 2px #0001}
.tb2-sel{font:inherit;font-size:13px;padding:4px 8px;border:1px solid var(--line,#d0d5dd);border-radius:7px;background:#fff;width:auto}.tb2-nm{display:inline-block;max-width:300px;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}.tb2-sc{overflow-x:auto}.tb2-rev .tb2-nm{max-width:190px}
.tb2-pb{display:inline-block;width:70px;height:6px;background:#eef0f5;border-radius:3px;overflow:hidden;margin-right:6px;vertical-align:middle}.tb2-pb i{display:block;height:100%;background:#5b4bdb}
.tb2-side .tb-al{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:4px 10px!important;margin-bottom:4px;line-height:1.5}.tb2-side .tb-al b{display:inline;margin-right:6px}.tb2-side .tb-al .who{font-size:11.5px;color:#5b4bdb;background:#f0eeff;border-radius:6px;padding:0 6px;margin-right:6px}
.tb2-side .tb2-chk li{padding:3px 0}.ph:has(.tb2-shopsel){display:flex;align-items:center;gap:12px}.ph .tb2-shopsel{flex:none;font-size:14px;padding:5px 10px;border-color:#5b4bdb;color:#5b4bdb;font-weight:600}
.tb2-side.tb-side{position:static}.tb2-side .dt-ban{margin-top:0!important;grid-column:1/-1}.tb2-side h4{font-size:12px;color:var(--muted,#667085);margin:8px 0 4px}.tb2-side .tb-al{border-radius:8px;padding:7px 10px}
.tb2-chk{list-style:none;margin:0;padding:0;font-size:13px}.tb2-chk li{display:flex;gap:8px;padding:5px 0;border-bottom:1px dashed var(--line,#eef0f3)}.tb2-chk li:last-child{border-bottom:0}.tb2-chk i{font-style:normal;width:18px;flex:none}

@media(max-width:1180px){.tb2-g2{grid-template-columns:minmax(0,1fr)}.tb2-k{grid-template-columns:repeat(4,minmax(0,1fr))}.tb2-k>div:last-child{grid-column:span 2}.tb2-k.c6{grid-template-columns:repeat(3,minmax(0,1fr))}.tb2-k.c6>div:last-child{grid-column:auto}.tb2-nm{max-width:190px}}
.tb-rk{display:inline-flex;width:22px;height:22px;border-radius:50%;background:rgba(91,75,219,.12);color:#5b4bdb;font-size:12px;font-weight:700;align-items:center;justify-content:center}`;document.head.appendChild(s)})();

const TB={al:"tuan",ops:{},opsBusy:{}};
const tbF=v=>v==null?"—":nf(Math.round(v));
const tbP=(a,b)=>b?(a/b*100).toFixed(1).replace(".",",")+"%":"—";
const tbX=v=>v==null?"—":(Math.round(v*100)/100).toFixed(2).replace(".",",");
const tbKyEnd=ky=>ky+"-"+String(ttKyDays(ky)).padStart(2,"0");
const tbAl=x=>`<div class="tb-al tb-${x.lv}" title="${esc([x.t,x.d,x.ai].filter(Boolean).join(" · "))}">${x.who?`<span class="who">${esc(x.who)}</span>`:""}<b>${x.lv==="g"?"✓ ":""}${esc(x.t)}</b>${esc(x.d||"")}${x.ai?` <i>· ${esc(x.ai)}</i>`:""}</div>`;
const tbPill=s=>pill(s,/Kém|Dừng/.test(s)?"red":/Theo dõi|Giảm|Giữ|Chưa tính/.test(s)?"amb":/Thử/.test(s)?"blu":"grn");

/* Chi phí riêng khác (bổ thẳng cho TikTok, trừ quảng cáo / phí sàn / vận chuyển / hoa hồng đã có trong báo cáo sàn) và chi chung đã chia,
   đọc từ Sổ chi phí của tháng. Thiếu số thì trả lý do. */
function tbSoCP(ky){
  const out={rieng:null,chung:null,why:"",whyR:"",whyC:""};
  if(typeof scPBRows!=="function"){out.why="Sổ chi phí chưa nạp";return out}
  const keep={from:PERIOD.from,to:PERIOD.to};
  try{PERIOD.from=ky+"-01";PERIOD.to=tbKyEnd(ky);if(typeof scNap==="function")scNap();
    const rows=scPBRows(),by=(L,f)=>{const o={};L.forEach(x=>{const n=f(x);o[n]=(o[n]||0)+(+x.t||0)});return Object.entries(o).filter(e=>Math.round(e[1])).map(([n,t])=>({n,t})).sort((a,b)=>b.t-a.t)};
    const tru=typeof SC_PL_TRU!=="undefined"?SC_PL_TRU:[];
    out.rieng=by(rows.filter(x=>x.k==="TikTok"&&x.st!=="Chờ duyệt"&&!tru.includes(x.g)&&!/^H/.test(String(scG(x.g).lo||""))),x=>scG(x.g).n);
    if(!out.rieng.length){out.rieng=null;out.whyR="Sổ chi phí tháng này chưa ghi khoản nào cho TikTok"}
    if(typeof scChiaPB==="function"){const CH=scChiaPB(rows);
      if(CH.loi&&CH.loi.length)out.whyC="Chi chung chưa chia: "+CH.loi.join("; ");
      else{const o=(CH.kenh||{}).TikTok||{};out.chung=Object.entries(o).map(([g,t])=>({n:scG(g).n,t})).filter(x=>Math.round(x.t)).sort((a,b)=>b.t-a.t);if(!out.chung.length&&!CH.truoc){out.chung=null;out.whyC="Sổ chi phí tháng này chưa có chi chung"}}}
    else out.whyC="Chưa có quy tắc chia chi chung";
  }catch(e){out.why="Không đọc được Sổ chi phí";out.rieng=null;out.chung=null}
  finally{PERIOD.from=keep.from;PERIOD.to=keep.to}
  return out;
}

/* Số lưu trước 28/10/2026 có giá vốn ước cho SKU chưa có giá vốn: bỏ phần ước khi hiện (chị Hoa duyệt: không ước), không ghi lại số đã lưu.
   Tổng giá vốn chỉ còn SKU đã có giá; lãi chưa trừ giá vốn phần chưa tính (dtUocGv); biên sản phẩm chỉ trên SKU đã có giá. */
function tbNoUoc(P){
  if(!P||P._nu||!P.rows)return P;const est=P.rows.reduce((a,r)=>a+(r.uoc?+r.gv||0:0),0);if(!est){P._nu=1;return P}
  P.rows.forEach(r=>{if(!r.uoc)return;r.gv=0;r.lg=r.dt+r.phi;r.bien=null;r.dg="Chưa tính giá vốn"});
  P.gv-=est;P.lg+=est;P.lgTruoc=(P.lgTruoc||0)+est;P.lai+=est;
  (P.sp||[]).forEach(p=>{const R=P.rows.filter(r=>r.pn===p.n&&!r.uoc),dtK=R.reduce((a,r)=>a+r.dt,0),lgK=R.reduce((a,r)=>a+r.lg,0);
    p.gv=R.reduce((a,r)=>a+r.gv,0);p.dtK=dtK;p.lg=lgK;p.bien=dtK?lgK/dtK:null;p.dg=p.bien==null?"Chưa tính giá vốn":lgK<0?"Lỗ ngay khi chưa tính ads":p.bien<P.ng2?"Biên mỏng, sát ngưỡng ads":"Gánh được ads"});
  P.g1=(P.g1||[]).filter(r=>!r.uoc);P.g2=(P.g2||[]).filter(r=>!r.uoc);P._nu=1;return P;
}

/* ---------- Quản trị ---------- */
function tbCostTbl(C,dt,so){const whyR=so.whyR||so.why,whyC=so.whyC||so.why;
  const row=(k,c,n,t,h,sub,sample)=>{const has=sub&&sub.length;
    return `<tr class="${has?"tb-tg":""}" ${has?`data-tbtg="${k}"`:""}><td>${has?`<span class="tb-car" data-car="${k}">▸</span>`:`<span class="tb-car"></span>`}<span class="tb-dot" style="background:${c}"></span>${has?`<b>${esc(n)}</b>`:esc(n)}${h?` <span class="tb2-i" title="${esc(h)}">ⓘ</span>`:""}</td><td class="n">${t==null?`<span class="hint">chưa có số</span>`:tbF(t)}</td><td class="n">${t==null?"":tbP(t,dt)}</td></tr>`
     +(has?sub.map(x=>`<tr class="tb-sub" data-tbs="${k}" style="display:none"><td>${esc(x.n)}</td><td class="n">${tbF(x.t)}</td><td class="n">${tbP(x.t,dt)}</td></tr>`).join(""):"")};
  const L=C.lines;
  return `<div class="tb2-sc"><table class="tb2-t tb2-cost"><thead><tr><th>Khoản</th><th class="n">Số tiền (đ)</th><th class="n">% DT</th></tr></thead><tbody>`+[
    row("gv",L[0].c,L[0].n,L[0].t,C.dtUocGv?"chưa tính giá vốn của "+tr(C.dtUocGv)+" doanh thu (mã thiếu giá vốn), không ước":"theo Quy đổi mã các sàn và Giá vốn SKU"),
    row("phi",L[1].c,L[1].n,L[1].t,"bấm để xem từng loại phí",L[1].sub),
    row("ads",L[2].c,L[2].n,L[2].t,"theo kỳ chi tiêu, đã cộng VAT 10%"),
    `<tr class="tb-sum"><td>Lãi đóng góp kênh</td><td class="n">${tbF(C.lai)}</td><td class="n">${tbP(C.lai,dt)}</td></tr>`,
    row("rieng","#b06ab3","Chi phí riêng khác của kênh",C.rieng?C.rieng.t:null,C.rieng?(C.rieng.sub.length?"bấm để xem từng khoản · Sổ chi phí":"Sổ chi phí chưa ghi khoản nào cho TikTok"):whyR,C.rieng&&C.rieng.sub),
    row("chung","#5d6d8e","Chi phí chung phân bổ",C.chung?C.chung.t:null,C.chung?(C.chung.sub.length?"bấm để xem · theo Quy tắc phân bổ ở Sổ chi phí":"Sổ chi phí tháng này chưa có khoản chi chung chia cho TikTok"):whyC,C.chung&&C.chung.sub),
    `<tr class="tb-sum"><td>Lợi nhuận ròng kênh</td><td class="n">${C.ln==null?`<span class="hint">chưa có số</span>`:tbF(C.ln)}</td><td class="n">${C.ln==null?"":tbP(C.ln,dt)}</td></tr>`].join("")+`</tbody></table></div>`}

/* Chuẩn trang báo cáo kênh (CEO 06/12, demo đã duyệt): dùng chung TikTok, Shopee, Facebook */
const tb2C=(l,v,sub,cls)=>`<div class="${cls||""}"><div class="l">${l}</div><div class="v">${v}</div><div class="s" title="${esc(String(sub||"").replace(/<[^>]*>/g,""))}">${sub}</div></div>`;/* chữ phụ một dòng, rê chuột xem đủ (quy tắc một ý một dòng, chị Hoa 10/12) */
const tb2K=cells=>`<div class="tb2-k c${cells.length}">${cells.join("")}</div>`;
const tb2H=(t,hint,extra)=>`<div class="tb2-h"><h2>${t}</h2>${hint?`<span class="hint">${hint}</span>`:""}${extra||""}</div>`;
const tb2T=(head,rows,cls)=>`<div class="tb2-sc"><table class="tb2-t ${cls||""}"><thead><tr>${head.map(h=>/^n:/.test(h)?`<th class="n">${h.slice(2)}</th>`:`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
const tb2Tabs=(list,cur,attr)=>`<div class="tb2-tabs">${list.map(([k,t])=>`<button class="${k===cur?"on":""}" ${attr}="${esc(k)}">${t}</button>`).join("")}</div>`;
const tb2Nm=t=>{t=String(t||"").replace(/\s+/g," ");return `<span class="tb2-nm" title="${esc(t)}">${esc(t)}</span>`};
const tb2Al=(A,empty)=>`${A.canh.length?`<h4>Cảnh báo</h4>${A.canh.map(tbAl).join("")}`:`<div class="tb-al tb-g"><b>Không có cảnh báo</b>${empty}</div>`}${A.de.length?`<h4>Đề xuất</h4>${A.de.map(tbAl).join("")}`:""}`;
const tb2Side=(alTabs,A,empty,chk)=>`<div class="tb2-side tb-side"><section class="card">${tb2H("Cảnh báo & đề xuất")}<div style="margin:0 0 8px">${alTabs}</div>${tb2Al(A,empty)}</section><section class="card">${tb2H("Tình trạng số liệu")}<ul class="tb2-chk">${chk.filter(Boolean).map(([i,t])=>`<li><i>${i}</i><span>${t}</span></li>`).join("")}</ul></section></div>`;
const tb2Lay=(g2,rest,side)=>`<div class="tb2-lay"><div class="tb2-main">${g2?`<div class="tb2-g2">${g2}</div>`:""}${rest}</div>${side}</div>`;
const tb2Chot=ky=>{const mm=+ky.slice(5,7);return "10/"+String(mm===12?1:mm+1).padStart(2,"0")};
function tbAdmTong(ky,P,shops){
  /* Quảng cáo tự kéo đã thay trong số tháng (TSB.sum): đưa vào báo cáo để ô số, bảng shop, cơ cấu chi phí cùng một số (10/12) */
  {const y=(TSB.sum||{})[ky];if(y&&y.adsApi&&y.ads!==P.ads)P={...P,lai:P.lai-(y.ads-P.ads),ads:y.ads}}
  const multi=shops&&shops.length>1,keepAll=TSB.all,byShop=(TSB.raw||{}).byShop||{};
  /* Nhiều shop: số theo ngày (nguồn doanh thu, cảnh báo) tính riêng từng shop rồi ghi tên shop */
  const perShop=multi?shops.map(x=>{TSB.all={days:byShop[x.s.id]||{},ranges:[],last:[]};try{const S=tsbOpsAgg(ky+"-01",tbKyEnd(ky)),hh=-((x.P.fees.find(f=>/affiliate|KOC/i.test(f[0]))||[0,0])[1]);return {...x,S,lanes:S.nKm?ttbcLanes(S.km,hh,x.P.ads):null}}finally{TSB.all=keepAll}}):null;
  const from=ky+"-01",to=tbKyEnd(ky),S=tsbOpsAgg(from,to),K=S.km,dt=P.dt;
  const hoaHong=-((P.fees.find(f=>/affiliate|KOC/i.test(f[0]))||[0,0])[1]);
  const lanes=S.nKm?ttbcLanes(K,hoaHong,P.ads):null,W=ttbcWeeks((TSB.all||{}).days,ky,TT_ADS_VAT),last2=ttbcLast2(W);
  const so=tbSoCP(ky),C=Object.assign(ttbcCost(P,so.rieng,so.chung),{dtUocGv:P.dtUocGv}),adsMax=adsTranKenh("tts",ky);
  const alM=multi?perShop.reduce((A,x)=>{const a=ttbcAlerts({P:x.P,lanes:x.lanes,last2:null,live:x.S.nLive?x.S.live:null,adsMax,adsChia:1+TT_ADS_VAT}),w=y=>({...y,who:x.s.ten});
      A.canh=A.canh.concat(a.canh.filter(y=>y.lv!=="g").map(w));A.de=A.de.concat(a.de.map(w));return A},{canh:[],de:[]})
    :ttbcAlerts({P,lanes,last2:null,live:S.nLive?S.live:null,adsMax,adsChia:1+TT_ADS_VAT});
  let alW={canh:[],de:[]};if(last2){const Sw=tsbOpsAgg(ky+"-"+String(last2[1].a).padStart(2,"0"),ky+"-"+String(last2[1].b).padStart(2,"0"));alW=ttbcAlerts({P:null,lanes,last2,live:Sw.nLive?Sw.live:null,adsMax:0})}
  /* chị Hoa 07/12: cảnh báo theo kỳ ở ô thời gian trên thanh trên cùng, bỏ nút Tuần/Tháng riêng */
  const AL=alM;
  const cur=(TSB.sum||{})[ky]||{},DK=ttbcDuKien({dt,dtUoc:cur.dtUoc!=null?cur.dtUoc:P.dtUoc,den:cur.den||P.den},Object.entries(TSB.sum||{}).filter(([k])=>k!==ky).map(([,v])=>v));
  /* CEO 06/12: trình bày theo chuẩn Quản lý kênh (demo đã duyệt): 1 dải 7 ô số, doanh thu + chi phí cạnh nhau, cột phải cảnh báo + tình trạng số liệu */
  const den=cur.den||P.den,c1=(l,v,sub,cls)=>`<div class="${cls||""}"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${sub}</div></div>`;
  const dtC=den?c1("Doanh thu dự kiến",DK.dk==null?tr(dt):tr(DK.dk),DK.dk==null?`đến ${tsbVn(den)}: ${tr(dt)} · chưa trừ hoàn`:`đến ${tsbVn(den)}: ${tr(dt)} · − hoàn dự kiến ${tr((cur.dtUoc||P.dtUoc||0)*DK.rate)}`,"main"):c1("Doanh thu thực",tr(dt),nf(P.don)+" đơn · TB "+tr(P.aov)+"/đơn","main");
  const kp=`<div class="tb2-k">${dtC}${c1("GMV",S.nKm?tr(K.gmv||0):"—",S.nKm?nf(K.don||0)+" đơn · trước hủy/hoàn":"chưa có Key metrics")}${c1("Giá vốn",tr(P.gv),P.dtUocGv?tbP(P.gv,dt-P.dtUocGv)+" doanh thu có giá vốn":tbP(P.gv,dt)+" doanh thu")}${c1("Phí sàn",tr(-P.phi),tbP(-P.phi,dt)+" doanh thu")}${c1("Quảng cáo (đã VAT)",tr(P.ads),tbP(P.ads/(1+TT_ADS_VAT),dt)+" trước thuế · ngưỡng "+tbP(adsMax,1))}${c1("Lãi đóng góp kênh",`<span class="up">${tr(P.lai)}</span>`,tbP(P.lai,dt)+" · trước chi chung")}${c1("Lợi nhuận ròng kênh",C.ln==null?"chưa có số":`<span class="up">${tr(C.ln)}</span>`,C.ln==null?"chờ Sổ chi phí đủ số":tbP(C.ln,dt)+" · sau chi chung",C.ln==null?"na":"")}</div>`
   ;
  const d1=v=>(v*100).toFixed(1).replace(".",",")+"đ";
  /* Nhiều shop: cộng theo nguồn (10/12; trước đây mỗi nguồn ghi tên shop); shop chưa có số theo ngày (Key metrics) thì ghi một dòng "chưa có số nguồn" */
  const lanesV=multi&&perShop.some(x=>x.lanes)?(()=>{const H=perShop.filter(x=>x.lanes),tot=H.reduce((a,x)=>a+x.lanes.tot,0),rows=[];/* chị Hoa 10/12: cộng các shop theo từng nguồn, không tách dòng theo shop */
      H.forEach(x=>x.lanes.rows.forEach(r=>{if(!r.gmv)return;let o=rows.find(y=>y.key===r.key&&y.n===r.n);if(!o){o={...r,gmv:0,cp:r.cp==null?null:0};rows.push(o)}o.gmv+=r.gmv;if(r.cp!=null)o.cp=(o.cp||0)+r.cp}));rows.forEach(o=>{o.ty=tot?o.gmv/tot:0;o.cp100=o.cp==null?null:o.gmv?o.cp/o.gmv:null});
      const ads=H.reduce((a,x)=>a+x.lanes.ads,0);return {rows,tot,ads,ads100:tot?ads/tot:null,thieu:perShop.filter(x=>!x.lanes).map(x=>x.s.ten)}})():lanes;
  const co=lanesV?(()=>{const lanes=lanesV;let acc=0;const cg=lanes.rows.map(r=>{const a=acc;acc+=r.ty*100;return `${r.c} ${a}% ${acc}%`}).join(",");
    const cpTxt=r=>r.cp==null?`<span class="hint">${r.key==="vInh"?"lương content":"chi phí live"}</span>`:r.cp?tr(r.cp)+" hoa hồng":`<span class="hint">không có</span>`;
    return `<section class="card"><div class="tb2-h"><h2>Cơ cấu doanh thu</h2><span class="hint" title="TikTok chỉ chia nguồn theo GMV">theo GMV (trước hủy/hoàn)</span></div>
     <div class="tb2-rev"><div class="tb-donut" style="background:conic-gradient(${cg})"><div class="ct">GMV<b>${tr(lanes.tot)}</b></div></div>
     <table class="tb2-t"><thead><tr><th>Nguồn</th><th class="n">GMV</th><th class="n">Tỷ trọng</th><th class="n">Chi phí riêng · /100đ</th></tr></thead><tbody>
     ${lanes.rows.map((r,i)=>(r.sh&&r.sh!==(lanes.rows[i-1]||{}).sh?`<tr class="dim"><td colspan="4"><b>${esc(r.sh)}</b></td></tr>`:"")+`<tr><td><span class="tb-dot" style="background:${r.c}"></span>${esc(r.n)}</td><td class="n">${tr(r.gmv)}</td><td class="n">${tbP(r.ty,1)}</td><td class="n">${cpTxt(r)}${r.cp100==null?"":" · "+d1(r.cp100)}</td></tr>`).join("")}
     ${(lanes.thieu||[]).map(n=>`<tr class="dim"><td colspan="4">${esc(n)}: chưa có số theo nguồn (chưa nạp Key metrics)</td></tr>`).join("")}
     <tr class="dim"><td title="đẩy cả shop, không chia theo nguồn"><span class="tb-dot" style="background:#e2494a"></span>GMV Max (cả shop)</td><td class="n">—</td><td class="n">—</td><td class="n t-red">${tr(lanes.ads)} · ${d1(lanes.ads100)}</td></tr></tbody></table></div></section>`})():`<section class="card"><div class="tb2-h"><h2>Cơ cấu doanh thu</h2></div><p class="empty">Tháng này team chưa tải file Key metrics nên chưa chia được doanh thu theo nguồn.</p></section>`;
  const cost=`<section class="card"><div class="tb2-h"><h2>Cơ cấu chi phí</h2><span class="hint">trên doanh thu thực ${tr(dt)}</span></div>
    <div class="tb-bar tb2-bar">${C.bar.filter(b=>b.t>0).map(b=>`<div style="width:${(b.ty*100).toFixed(2)}%;background:${b.c}" title="${esc(b.n)} ${tbF(b.t)}">${b.ty>=0.12?esc(b.n)+" "+tbP(b.t,dt):b.ty>=0.05?tbP(b.t,dt):""}</div>`).join("")}</div>${tbCostTbl(C,dt,so)}</section>`;
  const ng2=P.ng2,sku=(P.g1||[]).concat((P.g2||[]).slice().sort((a,b)=>b.dt-a.dt)),spt=TB.spt==="sku"&&sku.length?"sku":"sp";
  const spRow=(p,i)=>`<tr><td>${i+1}</td><td><span class="tb2-nm" title="${esc(p.n)}">${esc(p.n)}</span></td>${multi?`<td class="hint">${esc((p.shops||[]).join(", "))}</td>`:""}<td class="n">${nf(p.q)}</td><td class="n">${tr(p.dt)}</td><td class="n"><span class="tb2-pb"><i style="width:${Math.min(100,p.dt/(P.sp[0]?P.sp[0].dt:1)*100).toFixed(1)}%"></i></span>${tbP(p.dt,dt)}</td><td class="n">${p.bien==null?"—":tsbRed(p.lg)}</td><td class="n">${p.bien==null?"—":tbP(p.lg,p.dtK||p.dt)}</td><td>${tsbDg(p.dg)}</td></tr>`;
  const skRow=(r,i)=>`<tr><td>${i+1}</td><td>${(()=>{const t=String(r.pn).replace(/\s+/g," ")+((r.vr||r.ss)?" · "+String(r.vr||r.ss).replace(/\s+/g," "):"");return `<span class="tb2-nm" title="${esc(t)}">${esc(t)}</span>`})()}</td>${multi?`<td class="hint">${esc(r.shop||"")}</td>`:""}<td class="n">${nf(r.q)}</td><td class="n">${tr(r.dt)}</td><td class="n">${tbP(r.dt,dt)}</td><td class="n">${tsbRed(r.lg)}</td><td class="n">${tbP(r.lg,r.dt)}</td><td>${tsbDg(r.dg)}</td></tr>`;
  const top=`<section class="card"><div class="tb2-h"><h2>Top sản phẩm theo doanh thu thực</h2><div class="tb2-tabs"><button class="${spt==="sp"?"on":""}" data-tbspt="sp">Sản phẩm</button><button class="${spt==="sku"?"on":""}" data-tbspt="sku">SKU biên mỏng (${sku.length})</button></div><span style="flex:1"></span><span class="hint">biên mỏng = dưới ${tbP(ng2,1)} (quảng cáo ${tbP(P.ads,dt)} + 10 điểm)</span></div>
    <div class="tb2-sc"><table class="tb2-t"><thead><tr><th>#</th><th>Sản phẩm</th>${multi?"<th>Shop</th>":""}<th class="n">SL</th><th class="n">Doanh thu</th><th class="n">% kênh</th><th class="n">Lãi gộp sau phí sàn</th><th class="n">Biên</th><th>Đánh giá</th></tr></thead><tbody>
    ${spt==="sp"?P.sp.slice(0,6).map(spRow).join(""):sku.slice(0,6).map(skRow).join("")||`<tr><td colspan="${multi?9:8}" class="hint">Không có SKU biên mỏng.</td></tr>`}</tbody></table></div>
    <div style="text-align:right;margin-top:6px"><button class="btn sm" data-tbv="sp">Xem tất cả sản phẩm & SKU →</button></div></section>`;
  const dd=x=>x?x.slice(8,10)+"/"+x.slice(5,7):"",nk=(()=>{const [y,mm]=ky.split("-").map(Number);return "10/"+String(mm===12?1:mm+1).padStart(2,"0")})();
  const side=`<div class="tb2-side tb-side"><section class="card"><div class="tb2-h"><h2>Cảnh báo & đề xuất</h2></div>
    ${AL.canh.length?`<h4>Cảnh báo</h4>${AL.canh.map(tbAl).join("")}`:`<div class="tb-al tb-g"><b>Không có cảnh báo</b>Các chỉ số trong ngưỡng.</div>`}
    ${AL.de.length?`<h4>Đề xuất</h4>${AL.de.map(tbAl).join("")}`:""}</section>
    <section class="card"><div class="tb2-h"><h2>Tình trạng số liệu</h2></div><ul class="tb2-chk">${tbTinhTrang(ky,shops&&shops.length?shops:null,P,den)}
     ${P.dtUocGv?`<li><i>⚠</i><span>Còn ${tr(P.dtUocGv)} doanh thu chưa có giá vốn · <a id="tb-dl2">Xem mã thiếu giá vốn →</a></span></li>`:""}
     <li><i>📅</i><span>Tháng ${tsbKyL(ky)} ${((TSB.months||[]).find(x=>x.ky===ky)||{}).locked_at?"đã chốt sổ":"chưa chốt sổ · chốt ngày "+nk}</span></li></ul></section></div>`;
  /* chị Hoa duyệt bản mẫu 10/12: xem cả kênh thì có bảng từng shop ngay dưới các ô số */
  const cmp=TSB.vshop==="all"&&typeof tsbCmpAdm==="function"?tsbCmpAdm(ky):"";
  return kp+cmp+`<div class="tb2-lay"><div class="tb2-main"><div class="tb2-g2">${co}${cost}</div>${top}</div>${side}</div>`;
}

/* Tình trạng số liệu từng shop: đủ file / có số đến ngày / thiếu file tiền (trước là dải đỏ riêng trên trang, chị Hoa duyệt 10/12 gom về đây). */
function tbTinhTrang(ky,shops,P,den){const miss=typeof nbMiss==="function"?nbMiss("tts"):[],dd=x=>x?x.slice(8,10)+"/"+x.slice(5,7):"";
  const L=shops?shops.map(x=>({id:x.s.id,ten:x.s.ten,den:x.P.den})):[{id:TSB.vshop&&TSB.vshop!=="all"?TSB.vshop:null,ten:"Báo cáo quyết toán",den}];
  const one=x=>{if(!x.id)return `<li><i>${x.den?"⏳":"✅"}</i><span>${esc(x.ten)}: ${x.den?"có số đến "+dd(x.den):"đủ tháng "+tsbKyL(ky)}</span></li>`+miss.map(y=>`<li><i>⚠</i><span>${esc(y.s.ten)}: thiếu file ${esc(y.t)} · <a href="${esc(nbUrl("tts"))}" target="_blank" rel="noopener">Mở Nạp &amp; kiểm báo cáo ↗</a></span></li>`).join("");
    const m=miss.filter(y=>y.s.id===x.id).map(y=>y.t);
    return m.length?`<li><i>⚠</i><span>${esc(x.ten)}: thiếu file ${esc(m.join(", "))} · <a href="${esc(nbUrl("tts"))}" target="_blank" rel="noopener">Mở Nạp &amp; kiểm báo cáo ↗</a></span></li>`
      :`<li><i>${x.den?"⏳":"✅"}</i><span>${esc(x.ten)}: ${x.den?"có số đến "+dd(x.den):"đủ file tháng "+tsbKyL(ky)}</span></li>`};
  return L.map(one).join("")}
/* Tháng đang chạy tải hằng ngày (chị Hoa 06/11: agent Kế toán tải báo cáo mỗi ngày, cần số mới nhất).
   tbDonSo: doanh số theo đơn đã lên (Key metrics GMV agent nạp theo ngày, cùng nguồn trang Kinh doanh) của một khoảng ngày. */
function tbDonSo(from,to){const t=iso(new Date());if(to>t)to=t;const S=tsbOpsAgg(from,to),K=S.km||{},ds=Object.keys((TSB.all||{}).days||{}).filter(d=>d>=from&&d<=to&&TSB.all.days[d].km).sort();
  return {gmv:K.gmv||0,don:K.don||0,mon:K.mon||0,ads:Math.round(((S.ads||{}).chi||0)*(1+TT_ADS_VAT)),n:ds.length,last:ds[ds.length-1]||"",from,to}}
const tbDdmm=d=>d?d.slice(8,10)+"/"+d.slice(5,7):"";
const tbAddD=(d,n)=>iso(addD(pdate(d),n));
/* Dòng "có số đến ngày X": phần sau ngày đó tới hôm nay hiện theo đơn; báo cáo trễ quá 2 ngày thì cảnh báo agent. */
function tbDenNote(ky,den){if(!ky||!den)return "";const t=iso(new Date()),end=tbKyEnd(ky)<t?tbKyEnd(ky):t;if(den>=end)return "";
  const D=tbDonSo(tbAddD(den,1),end),tre=den<tbAddD(t,-2)&&ky===t.slice(0,7);
  return `<div class="note${tre?" red":""}">Báo cáo quyết toán có số đến ngày ${tbDdmm(den)}.${D.n?` Từ ${tbDdmm(D.from)} đến ${tbDdmm(D.last)} theo đơn đã lên: <b>${tr(D.gmv)}</b> GMV, ${nf(D.don)} đơn (theo đơn, chưa phải doanh thu thực, chưa cộng vào số bên dưới).`:""}${tre?` Agent chưa tải báo cáo ngày ${tbDdmm(tbAddD(den,1))}–${tbDdmm(tbAddD(t,-1))}.`:""}</div>`}
/* Tháng chưa có báo cáo quyết toán: chỉ số theo đơn, phí sàn / giá vốn / lãi để trống (không ước, quy tắc 27/10). */
function tbAdmDon(ky){const t=iso(new Date()),from=PERIOD.from.slice(0,7)===ky?PERIOD.from:ky+"-01",to=PERIOD.to.slice(0,7)===ky?PERIOD.to:tbKyEnd(ky),D=tbDonSo(from,to);
  if(!TSB.all)tsbLoadAll();
  const prev=(TSB.months||[]).filter(x=>x.ky<ky).pop(),pDen=prev&&prev.summary&&prev.summary.den,tre=D.last?D.last<tbAddD(t,-2):true,cho=`<span class="hint">chờ tải báo cáo</span>`;
  const wait=v=>`<div style="opacity:.45">${kpi(v,"—","chờ tải báo cáo quyết toán "+tsbKyL(ky))}</div>`;
  return `<div class="note">Tháng ${tsbKyL(ky)} chưa có báo cáo quyết toán TikTok trên web${pDen?` (báo cáo mới nhất có số đến ngày ${tbDdmm(pDen)})`:""}. Doanh số dưới đây <b>theo đơn đã lên</b> (GMV agent nạp theo ngày, cùng nguồn trang Kinh doanh), <b>chưa phải doanh thu thực</b>; chưa trừ hủy, hoàn.${tre?` <b>Agent chưa nạp số đơn ngày ${tbDdmm(D.last?tbAddD(D.last,1):from)}–${tbDdmm(tbAddD(t,-1))}.</b>`:""}</div>
   <div class="grid kpis">${kpi("Doanh số theo đơn (GMV)",tr(D.gmv),D.n?`${nf(D.n)} ngày, đến ${tbDdmm(D.last)} · chưa phải doanh thu thực`:"chưa có số ngày nào")}${kpi("Số đơn",nf(D.don),D.don?"TB "+tr(D.gmv/D.don)+"/đơn":"")}${kpi("Quảng cáo (đã VAT)",tr(D.ads),D.gmv?tbP(D.ads,D.gmv)+" GMV":"")}${wait("Phí sàn")}${wait("Giá vốn")}${wait("Lãi đóng góp kênh")}</div>
   <section class="card"><p class="hint">Phí sàn, giá vốn, lãi đóng góp và lợi nhuận: ${cho}. Web không ước số; có báo cáo quyết toán (kể cả bản đến ngày X) là tự hiện.</p></section>`}
function tbAdmPage(m){
  const v=SUB.bc_tiktok;
  if(v&&v!=="tong"&&v!=="pl"){if(TB.pk)TSB.pk=PERIOD.from+"|"+PERIOD.to;tsbAdmPage(m);const tb=m.querySelector(".tabs");if(tb)tb.outerHTML=`<div class="tb-acts"><button class="btn sm" data-tbv="tong">← Tổng quan</button><b>${{sp:"Sản phẩm & SKU",cb:"Cảnh báo SKU",dl:"Kiểm dữ liệu",thang:"Các tháng",up:"Nạp báo cáo TikTok (kế toán tải lên)"}[v]||""}</b></div>`;
    /* chị Hoa 18/11: tháng theo bộ lọc ngày, bỏ hàng nút tháng; khoá sổ bỏ (chốt ở Đối chiếu doanh thu); tính lại giá vốn chỉ để ở trang nạp báo cáo */
    const fl=m.querySelector(".filters");if(fl){const ch=fl.querySelector(".chips");if(ch&&!TSB.prev)ch.remove();fl.querySelectorAll("#tsb-lock,#tsb-unlock").forEach(x=>x.remove());if(v!=="up")fl.querySelectorAll("#tsb-recalc").forEach(x=>x.remove());if(!fl.textContent.trim())fl.remove()}
    tbBind(m);return}
  if(!(typeof SV!=="undefined"&&SV.acct)||!TSB.months){tsbAdmPage(m);return}
  {const pk=PERIOD.from+"|"+PERIOD.to;TSB.pk=pk;TSB.noRep="";if(TB.pk!==pk){TB.pk=pk;const pym=plYmNow(),has=TSB.months.some(x=>x.ky===pym);TSB.ky=has?pym:(TSB.months.length?TSB.months[TSB.months.length-1].ky:"");TB.noRep=has?"":pym}}
  if(TSB.prev){SUB.bc_tiktok="pl";tsbAdmPage(m);const tb=m.querySelector(".tabs");if(tb)tb.remove();tbBind(m);return}
  const ky=TSB.ky;if(ky)tsbLoadMonth(ky);if(!TSB.all)tsbLoadAll();
  const S=ky?TSB.data[ky]:null,P=S?tbNoUoc(S.pl):null,todo=S?(S.data.todo||ttTodo(S.pl)):null;
  const nViec=todo?todo.noMap.length+todo.miss.length+todo.pack.length:0,lock=S&&S.locked_at;
  const head=H("Kênh TikTok Shop",`Báo cáo quản trị${TB.noRep?" · "+tsbKyL(TB.noRep)+" · theo đơn, chưa có báo cáo quyết toán":ky?" · "+tsbKyL(ky):""}${S&&S.data.M&&S.data.M.den?" · số đến "+tsbVn(S.data.M.den):""} · chốt sổ ngày 10 tháng sau`)
   +`<div class="tb-acts">${""/* chị Hoa 18/11: bỏ nút tháng, tháng theo bộ lọc ngày trên cùng */}</div>`
   +(TB.noRep?"":tbDenNote(ky,S&&S.data.M&&S.data.M.den));
  let body;
  if(TB.noRep)body=tbAdmDon(TB.noRep);
  else if(!ky)body=`<section class="card"><p class="empty">Chưa có tháng nào. Kế toán nạp file TikTok ở <a href="${esc(nbUrl("tts"))}" target="_blank" rel="noopener">Nạp &amp; kiểm báo cáo ↗</a>.</p></section>`;
  else if(!P)body=`<section class="card"><p class="hint">Đang tải ${tsbKyL(ky)}…</p></section>`;
  else if(TSB.vshop==="all"&&typeof tsbAllShops==="function"&&tsbShopsOfKy(ky).length>1){const X=tsbAllShops(ky);body=X===null?`<section class="card"><p class="hint">Đang tải số các shop…</p></section>`:X?tbAdmTong(ky,X.P,X.shops):tbAdmTong(ky,P)}
  else body=tbAdmTong(ky,P);
  /* 10/12: đang đọc / lỗi / thiếu file khi kế toán nạp file tháng phải hiện ngay trên trang (trước chỉ hiện ở thẻ Tải file, kế toán thấy như web không ghi nhận). */
  const U=TSB.up||{},upNote=TSB.busy?`<div class="note" style="font-size:15px">${esc(TSB.busy)}</div>`:TSB.err?`<div class="note red" style="font-size:15px">✗ ${esc(TSB.err)}</div>`:(U.orders||U.income)?`<div class="note red" style="font-size:15px">Web đã nhận file ${esc([U.orders&&"Đơn hàng",U.income&&"Tài chính"].filter(Boolean).join(", "))}${TSB.upShop?" của "+esc(tsbShopL(TSB.upShop)):""}, còn thiếu file <b>${U.orders?"Tài chính (income)":"Đơn hàng (OrderSKUList)"}</b> nên chưa tính được. Bấm ⬆ Nạp báo cáo, chọn cả 2 file cùng lúc.</div>`:"";
  m.innerHTML=head+upNote+body;
  tbBind(m);
  const on=(id,f)=>{const b=m.querySelector("#"+id);if(b)b.onclick=f};
  /* Kiểm dữ liệu chuyển về trang Nạp & kiểm báo cáo (chị Hoa 10/12: nạp và kiểm ở một chỗ) */
  on("tb-dl2",()=>window.open(nbUrl("tts"),"_blank"));
}
function tbBind(m){
  m.querySelectorAll("[data-tbv]").forEach(b=>b.onclick=()=>{SUB.bc_tiktok=b.dataset.tbv;if(b.dataset.tbv==="tong")TSB.prev=null;renderMain()});
  m.querySelectorAll("[data-tbspt]").forEach(b=>b.onclick=()=>{TB.spt=b.dataset.tbspt;renderMain()});
  m.querySelectorAll("[data-tsbky]").forEach(b=>b.onclick=()=>{TSB.prev=null;TSB.ky=b.dataset.tsbky;TB.noRep="";SUB.bc_tiktok="tong";renderMain()});
  m.querySelectorAll("[data-tbtg]").forEach(tr=>tr.onclick=()=>{const k=tr.dataset.tbtg,L=m.querySelectorAll(`[data-tbs="${k}"]`),open=L.length&&L[0].style.display==="none";L.forEach(r=>r.style.display=open?"":"none");const c=m.querySelector(`[data-car="${k}"]`);if(c)c.textContent=open?"▾":"▸"});
  m.querySelectorAll('[data-go="bc_tiktok_ops"]').forEach(a=>a.onclick=e=>{e.preventDefault();if(typeof OPS_URL!=="undefined"&&OPS_URL)window.open(OPS_URL.replace(/\/$/,"")+"/hub/#bc_tiktok","_blank")});
}

/* ---------- Vận hành ---------- */
async function tbOpsLoad(from,to){const sh=TSB.vshop||"all",k=from+"|"+to+"|"+sh;if(TB.ops[k]!==undefined||TB.opsBusy[k])return;TB.opsBusy[k]=1;
  try{TB.ops[k]=await tsbApi(`/ops?from=${from}&to=${to}&shop=${encodeURIComponent(sh)}`)}catch(e){TB.ops[k]=null}TB.opsBusy[k]=0;if(PAGE==="bc_tiktok")renderMain()}
function tbOpsPage(m){
  if(!TSB.all){tsbLoadAll();m.innerHTML=H("TikTok Shop","Đang tải số liệu…");return}
  const from=PERIOD.from,to=PERIOD.to,key=from+"|"+to+"|"+(TSB.vshop||"all");tbOpsLoad(from,to);
  const OR=TB.ops[key]||{},OM=OR.months||[],S=tsbOpsAgg(from,to),K=S.km,ky=to.slice(0,7),last=(TSB.all.last||[]).find(r=>r.src==="km");
  const sum=f=>OM.reduce((a,x)=>a+(+x[f]||0),0),dtThat=OM.length?sum("dt"):null,DKs=OM.map(x=>ttbcDuKien(x,OR.closed)),duKien=OM.some(x=>x.den),dkOk=DKs.every(d=>d.dk!=null),dt=dtThat==null?null:duKien&&dkOk?DKs.reduce((a,d)=>a+d.dk,0):dtThat,denMax=OM.reduce((m,x)=>x.den&&x.den>m?x.den:m,""),don=sum("don"),mon=sum("mon"),hh=sum("hh");
  const adsV=OM.length?sum("ads"):Math.round((S.ads.chi||0)*(1+TT_ADS_VAT)),lgRate=OM.length?OM.reduce((a,x)=>a+x.lgRate*x.dt,0)/(dt||1):0;
  const hoaHong=OM.length&&OM.every(x=>x.hoaHong!=null)?sum("hoaHong"):null,partial=OM.length&&(from.slice(8)!=="01"||to!==tbKyEnd(ky)||from.slice(0,7)!==ky);
  const MG=k=>typeof ttsMerge==="function"?ttsMerge(k,from,to):null,kc=MG("koc"),vl=MG("videos"),kvM=MG("kocvideos");/* gộp mọi khoảng trong kỳ (agent nạp từng ngày), inhouse và KOC tách riêng */
  const W=ttbcWeeks(TSB.all.days,ky,TT_ADS_VAT),last2=ttbcLast2(W);
  const T=ttbcTeams({km:K,ads:S.ads,adsV,dt,lgRate,hoaHong,live:S.nLive?S.live:null,koc:kc?kc.data:(()=>{/* chưa có Transaction Analysis: lấy video KOC (Video › Chi tiết › Tài khoản liên kết) agent nạp */const kv=kvM;if(!kv)return null;const x=kv.data||{},T=x.top||[];return {"Nhà sáng tạo đã đăng nội dung":new Set(T.map(v=>v.u).filter(Boolean)).size,"Video":+x.n||T.length,"Video có doanh số":+x.nCoDon||T.filter(v=>v.don>0).length,"GMV nhờ nhà sáng tạo":+x.gmv||0}})(),videos:vl?vl.data:null,last2});
  m.innerHTML=H("TikTok Shop","")+tbDash({from,to,S,K,T,adsV,dt:dtThat,OM})
   +tbMang({from,to,S,K,adsV,vl,kvM,kc})
   +(tsbCanUp()?tsbNapLine():"");
  tsbOpsBind(m);
  m.querySelectorAll("[data-tbmang]").forEach(b=>b.onclick=()=>{TB.mang=b.dataset.tbmang;m.querySelectorAll("[data-tbmang]").forEach(x=>x.classList.toggle("on",x===b));m.querySelectorAll("[data-tbpane]").forEach(x=>x.hidden=x.dataset.tbpane!==TB.mang)});
}
/* CEO 11/12: số chi tiết hiện luôn, chia mục bấm như trang "Số liệu phân tích" của TikTok (không gom vào dòng phải bấm mới mở). */
function tbMang(I){
  const {from,to,S,K}=I,D=(TSB.all&&TSB.all.days)||{},V=1+TT_ADS_VAT,gmv=K.gmv||0,L=S.live,so=v=>v?tsbN(v):"—",x2=(a,b)=>b?(a/b).toFixed(2).replace(".",","):"—";
  const days=pDays().filter(d=>d>=from&&d<=to&&D[d]).reverse(),dd=d=>d.slice(8,10)+"/"+d.slice(5,7);
  const T=(head,rows,empty)=>rows.length?`<div class="tbd-x"><table class="tbd-t"><thead><tr>${head.map((h,i)=>`<th${i?' class="n"':""}>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`:`<p class="hint">${empty||"Kỳ này chưa có số."}</p>`;
  const tr1=c=>`<tr>${c.map((v,i)=>`<td${i?' class="n"':""}>${v}</td>`).join("")}</tr>`,ten=v=>`<div style="white-space:normal;min-width:220px">${esc(v||"(không có tiêu đề)")}</div>`;
  const ks=L2=>`<div class="grid kpis">${L2.map(x=>kpi(x[0],x[1],x[2]||"")).join("")}</div>`,h3=t=>`<h3 style="margin:16px 0 8px">${t}</h3>`;
  const ngay=(head,has,row)=>h3("Theo từng ngày")+T(["Ngày",...head],days.filter(d=>has(D[d])).map(d=>tr1([dd(d),...row(D[d])])));
  const pct=v=>tbP(v||0,gmv);
  const ads=(S.nAds?ks([["Chi phí quảng cáo (đã VAT)",tr(I.adsV)],["GMV / quảng cáo",x2(gmv,I.adsV),"GMV cả shop chia chi phí"],["GMV do quảng cáo",tr(S.ads.gmv),"TikTok tự khai"],["Đơn từ quảng cáo",nf(S.ads.don)],["Chi / đơn",S.ads.don?nf(Math.round(S.ads.chi*V/S.ads.don))+"đ":"—"]]):"")
    +ngay(["Chi quảng cáo (đã VAT)","GMV cả shop","GMV / quảng cáo","Đơn từ quảng cáo"],x=>x.ads,x=>{const a=Math.round((x.ads.chi||0)*V),g=x.km?+x.km.gmv||0:0;return [so(a),so(g),x2(g,a),nf(x.ads.don||0)]});
  const v=I.vl&&I.vl.data,vid=(v?ks([["GMV video inhouse",tr(K.vInh||0),pct(K.vInh)+" GMV cả shop"],["Video mới đăng",nf(v.nDang),nf(v.nDangCoDon)+" video ra đơn"],["Video có đơn",nf(v.nCoDon),"trên "+nf(v.n)+" video có lượt xem"],["Lượt xem",nf(v.vv)]])+h3("Video bán tốt nhất")+T(["Video","Ngày đăng","Lượt xem","Đơn","GMV"],(v.top||[]).slice(0,15).map(x=>tr1([ten(x.t),x.post?dd(x.post):"—",nf(x.vv),nf(x.don),so(x.gmv)]))):`<p class="hint">Kỳ này chưa có file Video inhouse.</p>`)
    +ngay(["GMV video inhouse","% GMV cả shop"],x=>x.km,x=>[so(x.km.vInh),tbP(x.km.vInh||0,x.km.gmv||0)]);
  const M=(I.kc&&I.kc.data)||null,kv=I.kvM&&I.kvM.data,cr=typeof ttsMerge==="function"?ttsMerge("creators",from,to):null,top=cr&&cr.data&&cr.data.top;
  const koc=ks([["GMV video KOC",tr(K.vKoc||0),pct(K.vKoc)+" GMV cả shop"],["GMV LIVE của KOC",tr(K.lKoc||0),pct(K.lKoc)+" GMV cả shop"]].concat(M?[["Nhà sáng tạo có doanh số",nf(M["Nhà sáng tạo có doanh số"]),nf(M["Nhà sáng tạo đã đăng nội dung"])+" người đã đăng"],["Video có doanh số",nf(M["Video có doanh số"]),"trên "+nf(M["Video"])+" video"],["Hàng mẫu đã gửi",nf(M["Hàng mẫu đã vận chuyển"])]]:kv?[["Video có đơn",nf(kv.nCoDon),"trên "+nf(kv.n)+" video"]]:[]))
    +(top?h3("Nhà sáng tạo bán tốt nhất")+T(["Nhà sáng tạo","GMV","Đơn","Hoa hồng ước tính"],top.slice(0,15).map(x=>tr1([esc(x.u),so(x.gmv),nf(x.don),so(x.hh)]))):kv&&(kv.top||[]).length?h3("Video KOC bán tốt nhất")+T(["Video","KOC","Lượt xem","Đơn","GMV"],kv.top.slice(0,15).map(x=>tr1([ten(x.t),esc(x.u||"—"),nf(x.vv),nf(x.don),so(x.gmv)]))):"")
    +ngay(["GMV video KOC","GMV LIVE của KOC"],x=>x.km,x=>[so(x.km.vKoc),so(x.km.lKoc)]);
  const the=ks([["GMV thẻ sản phẩm",tr(K.the||0)],["% GMV cả shop",pct(K.the)]])+ngay(["GMV thẻ sản phẩm","GMV cả shop","% GMV cả shop"],x=>x.km,x=>[so(x.km.the),so(x.km.gmv),tbP(x.km.the||0,x.km.gmv||0)]);
  const live=ks([["GMV LIVE người bán",tr(K.lShop||0),pct(K.lShop)+" GMV cả shop"]].concat(S.nLive?[["Buổi LIVE",nf(L.phien),nf(L.phienGmv)+" buổi có GMV"],["GMV từ buổi LIVE",tr(L.gmv),nf(L.don)+" đơn"],["Lượt xem",nf(L.xem)]]:[]))
    +(S.nLive?ngay(["Buổi","Buổi có GMV","GMV","Đơn","Lượt xem"],x=>x.live,x=>[nf(x.live.phien||0),nf(x.live.phienGmv||0),so(x.live.gmv),nf(x.live.don||0),nf(x.live.xem||0)]):`<p class="hint">Kỳ này chưa có file Livestream.</p>`);
  const tabs=[["ads","Quảng cáo",ads],["video","Video inhouse",vid],["koc","Booking KOC",koc],["the","Thẻ sản phẩm",the],["live","Livestream",live]],cur=TB.mang||"ads";
  return `<div class="card"><div class="tbd-tabs">${tabs.map(([k,t])=>`<button type="button" class="${k===cur?"on":""}" data-tbmang="${k}">${t}</button>`).join("")}</div>${tabs.map(([k,,h])=>`<div data-tbpane="${k}"${k===cur?"":" hidden"}>${h}</div>`).join("")}</div>`;
}
/* CEO 11/12 duyệt bản demo "bảng điều khiển": 4–5 ô số so cùng ngày tháng trước, biểu đồ doanh số và quảng cáo theo ngày,
   vấn đề cần xử lý, phân tích chỉ số từng team, sản phẩm bán chạy. Trang vận hành KHÔNG hiện giá vốn, phí sàn, lãi. */
const TBD_CSS=`<style>.tbd-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:12px}.tbd-k .card{display:flex;gap:14px;align-items:center;margin:0}.tbd-ic{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none}.tbd-ic svg{width:22px;height:22px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.tbd-k small{display:block;color:var(--muted,#6b7280);font-size:12px}.tbd-k .v{font-size:25px;font-weight:700;line-height:1.25;white-space:nowrap}
.tbd-r1{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px;margin-bottom:12px}.tbd-r2{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-bottom:12px}.tbd-r1>.card,.tbd-r2>.card{margin:0;min-width:0}.tbd-h{display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin-bottom:8px}.tbd-lg{font-size:12px;color:#6b7280;display:inline-flex;gap:6px;align-items:center}.tbd-lg i{width:10px;height:10px;border-radius:3px}.tbd-svg{width:100%;height:auto}.tbd-svg text{font-size:11px;fill:#8a91a5}.tbd-svg text.val{fill:#1f2433;font-weight:600}
.tbd-tabs{display:flex;gap:26px;flex-wrap:wrap;border-bottom:1px solid #eef0f5;margin-bottom:14px}.tbd-tabs button{background:none;border:0;border-bottom:3px solid transparent;padding:4px 0 10px;font:inherit;font-weight:600;color:#6b7280;cursor:pointer}.tbd-tabs button.on{color:#1f2433;border-bottom-color:#4b54d1}
.tbd-al{border-radius:12px;padding:9px 12px;margin-bottom:8px;background:#fff4e2}.tbd-al.r{background:#fdecea}.tbd-al span{display:block;font-size:12.5px;color:#5b6275}.tbd-x{overflow-x:auto}.tbd-t{width:100%;border-collapse:collapse;font-size:13.5px}.tbd-t th{text-align:left;font-size:12px;font-weight:500;color:#6b7280;padding:0 8px 6px 0;white-space:nowrap}.tbd-t td{padding:9px 8px 9px 0;border-top:1px solid #eef0f5;white-space:nowrap}.tbd-t .n{text-align:right}.tbd-bar{height:12px;border-radius:6px;background:#f1f2f7;min-width:70px}.tbd-bar i{display:block;height:12px;border-radius:6px}.tbd-ads{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:8px;background:#f7f8fc;border-radius:12px;padding:9px 12px}
@media(max-width:900px){.tbd-r1,.tbd-r2{grid-template-columns:minmax(0,1fr)}}</style>`;
const tbdIco=(i,c)=>`<span class="tbd-ic" style="background:${c}"><svg viewBox="0 0 24 24">${typeof KPI_SVG!=="undefined"?KPI_SVG[i]||"":""}</svg></span>`;
/* cùng ngày của tháng trước; ngày không có ở tháng trước (31/11…) trả "" */
const tbdPrev=d=>{const y=+d.slice(0,4),mm=+d.slice(5,7)-1,dd=+d.slice(8,10),x=new Date(Date.UTC(y,mm-1,dd));return x.getUTCDate()===dd?x.toISOString().slice(0,10):""};
function tbDash(I){
  const D0=(TSB.all&&TSB.all.days)||{},V=1+TT_ADS_VAT;
  const has=Object.keys(D0).filter(d=>d>=I.from&&d<=I.to&&(D0[d].km||D0[d].ads)).sort(),last=has[has.length-1]||"";
  const days=[];if(last)for(let t=Date.parse(has[0]);t<=Date.parse(last)&&days.length<62;t+=864e5)days.push(new Date(t).toISOString().slice(0,10));
  const at=d=>{const x=D0[d]||{};return {km:x.km?1:0,gmv:x.km?+x.km.gmv||0:0,don:x.km?+x.km.don||0:0,ads:x.ads?Math.round((+x.ads.chi||0)*V):0}};
  const sum=L=>L.reduce((o,d)=>{const x=at(d);for(const k in o)o[k]+=x[k];return o},{km:0,gmv:0,don:0,ads:0});
  const cur=sum(days),old=sum(days.map(tbdPrev)),cmpOk=days.length&&days.length<=31;
  const dd=d=>d.slice(8,10)+"/"+d.slice(5,7),pm=last?+tbdPrev(last.slice(0,8)+"01").slice(5,7):0;
  const chg=(a,b,tot,good)=>{if(!cmpOk||!b||!a)return "&nbsp;";const v=tot?a-b:(a-b)/b,up=v>=0,txt=tot?Math.abs(v).toFixed(2).replace(".",","):(Math.abs(v)*100).toFixed(1).replace(".",",")+"%";return `<b style="color:${up===good?"#17915f":"#d92d20"}">${up?"▲":"▼"} ${txt}</b> so tháng ${pm}`};
  const gmv=cur.km?cur.gmv:null,roas=gmv!=null&&cur.ads?gmv/cur.ads:null,roasOld=old.km&&old.ads?old.gmv/old.ads:null,x2=v=>v==null?"—":v.toFixed(2).replace(".",",");
  const k=(i,c,l,v,s)=>`<div class="card">${tbdIco(i,c)}<div><small>${l}</small><div class="v">${v}</div><small>${s}</small></div></div>`;
  const kp=`<div class="tbd-k">${k("money","#3c9a2e","GMV"+(last?" đến "+dd(last):""),gmv==null?"Chưa cập nhật":tr(gmv),chg(gmv,old.km?old.gmv:0,0,true))}${k("cart","#1e5bb8","Đơn hàng",gmv==null?"—":nf(cur.don),chg(cur.don,old.don,0,true))}${k("wallet","#f58a1f","Chi phí quảng cáo",tr(I.adsV||cur.ads),chg(cur.ads,old.ads,0,false))}${k("up","#7253e0","GMV / quảng cáo",x2(roas),roas!=null&&roasOld!=null?chg(roas,roasOld,1,true):"&nbsp;")}${I.dt==null?"":k("dollar","#17915f","Doanh thu thực",tr(I.dt),"theo báo cáo quyết toán")}</div>`;
  /* biểu đồ theo ngày */
  let chart=`<p class="hint">Kỳ này chưa có số theo ngày.</p>`;
  if(days.length){const W=860,Ht=250,L=40,B=26,P=14,n=days.length,step=(W-L)/n,bw=Math.max(2,Math.min(22,step/2-3));
    const V1=days.map(at),O=days.map(d=>{const q=tbdPrev(d);return q&&D0[q]&&D0[q].km?at(q).gmv:null});
    const top=Math.max(1,...V1.map(x=>Math.max(x.gmv,x.ads)),...O.map(v=>v||0)),unit=Math.pow(10,Math.floor(Math.log10(top/3))),st=[1,2,5,10].map(z=>z*unit).find(z=>z*4>=top)||10*unit,max=st*4;
    const y=v=>Ht-B-v/max*(Ht-B-P),cx=i=>L+(i+.5)*step,fm=v=>(v/1e6).toLocaleString("vi-VN",{maximumFractionDigits:1});
    let g=[0,1,2,3,4].map(i=>`<line x1="${L}" x2="${W}" y1="${y(st*i)}" y2="${y(st*i)}" stroke="#eef0f5"/><text x="${L-6}" y="${y(st*i)+4}" text-anchor="end">${fm(st*i)}</text>`).join("");
    V1.forEach((v,i)=>{const t=`<title>${dd(days[i])} · GMV ${tr(v.gmv)} · quảng cáo ${tr(v.ads)}</title>`;
      g+=`<rect x="${cx(i)-bw-1}" y="${y(v.gmv)}" width="${bw}" height="${Ht-B-y(v.gmv)}" rx="2" fill="#4b54d1">${t}</rect><rect x="${cx(i)+1}" y="${y(v.ads)}" width="${bw}" height="${Ht-B-y(v.ads)}" rx="2" fill="#f58a1f">${t}</rect>`;
      if(n<=16&&v.gmv)g+=`<text class="val" x="${cx(i)-bw/2-1}" y="${y(v.gmv)-5}" text-anchor="middle">${Math.round(v.gmv/1e6)}</text>`;
      if(n<=16||i%Math.ceil(n/12)===0)g+=`<text x="${cx(i)}" y="${Ht-8}" text-anchor="middle">${dd(days[i])}</text>`});
    const pts=O.map((v,i)=>v==null?"":`${cx(i)-bw/2-1},${y(v)}`).filter(Boolean).join(" ");
    chart=`<svg class="tbd-svg" viewBox="0 0 ${W} ${Ht}">${g}${pts?`<polyline fill="none" stroke="#9aa1b5" stroke-width="2" stroke-dasharray="5 4" points="${pts}"/>`:""}</svg>`}
  const lg=(c,t)=>`<span class="tbd-lg"><i style="background:${c}"></i>${t}</span>`;
  /* vấn đề cần xử lý: quy tắc cũ của từng team + shop đang chạy quảng cáo mà chưa có GMV */
  const T=I.T,ten={Live:"Live",Ads:"Ads (GMV Max)",Booking:"Booking KOC",Content:"Video inhouse"};
  const tit=x=>/buổi live có đơn/.test(x.t)?"Tỷ lệ buổi live có đơn thấp":/video KOC chưa ra đơn/.test(x.t)?"Tỷ lệ video KOC có đơn thấp":/video mới đăng chưa ra đơn/.test(x.t)?"Video mới chưa phát sinh đơn":ten[x.team]||x.team;
  const al=T.todo.map(x=>`<div class="tbd-al ${x.lv==="r"?"r":""}"><b>${esc(tit(x))}</b><span>${esc(x.t)}</span></div>`);
  if(TSB.vshop==="all"&&TSB.raw&&typeof bcShops==="function")bcShops("tts").forEach(s=>{const A=Object.entries((TSB.raw.byShop||{})[s.id]||{}).filter(([d])=>d>=I.from&&d<=I.to).map(e=>e[1]),chi=A.reduce((a,x)=>a+(x.ads?+x.ads.chi||0:0),0);
    if(chi&&!A.some(x=>x.km))al.push(`<div class="tbd-al"><b>${esc(s.ten)} chưa cập nhật GMV</b><span>Chi phí quảng cáo đã phát sinh ${tr(Math.round(chi*V))}</span></div>`)});
  /* phân tích chỉ số */
  const rows=[["Booking KOC","#f58a1f",T.koc,T.has.koc,T.koc.videoDon,T.koc.video,"video"],["Video inhouse","#7253e0",T.content,!!T.has.videos,T.content.nDangCoDon,T.content.nDang,"video mới"],["Live","#e5383b",T.live,T.has.live,T.live.phienGmv,T.live.phien,"buổi"]];
  const mx=Math.max(1,...rows.map(r=>r[3]||r[0]==="Video inhouse"?+r[2].gmv||0:0));
  const team=rows.map(([nm,c,o,ok,got,all,u])=>{const gv=(ok||nm==="Video inhouse")&&I.S.nKm?+o.gmv||0:null;return `<tr><td><b>${nm}</b></td><td style="width:100%"><div class="tbd-bar"><i style="width:${gv?Math.max(2,gv/mx*100):0}%;background:${c}"></i></div></td><td class="n">${gv==null?"—":`<b>${tr(gv)}</b> · ${tbP(gv,I.K.gmv||0)}`}</td><td class="n">${ok?nf(got)+" / "+nf(all)+" "+u:`<span class="hint">chưa có file</span>`}</td><td class="n">${ok&&all?tbP(got,all):"—"}</td><td>${ok?tbPill(o.st):""}</td></tr>`}).join("");
  const phan=`<div class="card"><div class="tbd-h"><b>Phân tích chỉ số</b></div><div class="tbd-x"><table class="tbd-t"><thead><tr><th>Team</th><th colspan="2">GMV</th><th class="n">Có đơn / Tổng</th><th class="n">Tỷ lệ</th><th>Tình trạng</th></tr></thead><tbody>${team}</tbody></table></div><div class="tbd-ads"><b>Ads (GMV Max)</b><span>Chi / đơn <b>${gmv!=null&&T.ads.cpo?nf(Math.round(T.ads.cpo))+"đ":"—"}</b></span><span>GMV / quảng cáo <b>${x2(roas)}</b></span><span style="margin-left:auto">${gmv!=null&&cur.ads?tbPill(T.ads.st):""}</span></div></div>`;
  /* sản phẩm bán chạy: tháng trong kỳ nếu đã có báo cáo, chưa có thì tháng liền trước */
  let MS=I.OM;
  if(!MS.length){const y=+I.to.slice(0,4),mm=+I.to.slice(5,7),a=new Date(Date.UTC(y,mm-2,1)).toISOString().slice(0,10),b=new Date(Date.UTC(y,mm-1,0)).toISOString().slice(0,10);tbOpsLoad(a,b);const R=TB.ops[a+"|"+b+"|"+(TSB.vshop||"all")];MS=(R&&R.months)||[]}
  /* "Tất cả" trả mỗi shop một dòng tháng: lấy tháng mới nhất rồi cộng sản phẩm của các shop */
  const ky=MS.map(x=>x.ky).sort().pop(),gop={};MS.filter(x=>x.ky===ky).forEach(x=>(x.goc&&x.goc.length?x.goc:x.sp||[]).forEach(p=>{const g=gop[p.n]||(gop[p.n]={n:p.n,q:0,dt:0});g.q+=+p.q||0;g.dt+=+p.dt||0}))
  const sp=Object.values(gop).sort((a,b)=>b.dt-a.dt).slice(0,6);
  const spc=`<div class="card"><div class="tbd-h"><b>Sản phẩm bán chạy${ky?" · tháng "+(+ky.slice(5,7)):""}</b></div>${sp.length?`<div class="tbd-x"><table class="tbd-t"><thead><tr><th>Sản phẩm</th><th class="n">Số bán</th><th class="n">Doanh thu</th></tr></thead><tbody>${sp.map(p=>`<tr><td style="width:100%;white-space:normal;min-width:180px">${esc(p.n)}</td><td class="n">${nf(p.q)}</td><td class="n"><b>${tr(p.dt)}</b></td></tr>`).join("")}</tbody></table></div>`:`<p class="hint">Chưa có báo cáo bán hàng của tháng.</p>`}</div>`;
  return TBD_CSS+kp+`<div class="tbd-r1"><div class="card"><div class="tbd-h"><b>Doanh số và chi phí quảng cáo theo ngày (triệu đồng)</b>${lg("#4b54d1","GMV")}${lg("#f58a1f","Quảng cáo")}${lg("#9aa1b5","GMV cùng ngày tháng trước")}</div>${chart}</div><div class="card"><div class="tbd-h"><b>Vấn đề cần xử lý</b></div>${al.join("")||`<p class="hint">Không có vấn đề gấp.</p>`}</div></div><div class="tbd-r2">${phan}${spc}</div>`;
}
PAGES.bc_tiktok=m=>{if(tsbAdm())return tbAdmPage(m);tbOpsPage(m)};
