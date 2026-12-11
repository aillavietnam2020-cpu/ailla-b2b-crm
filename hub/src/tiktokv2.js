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
  /* CEO 11/12: bố cục dashboard bản CEO (tiktokceo.js); lỗi thì giữ bản cũ bên dưới */
  if(typeof tb3==="function")try{return tb3(ky,{P,K,S,C,so,AL,DK,cur,den,co,top,side,cmp,adsMax})}catch(e){console.error("TikTok bản CEO bố cục mới lỗi, giữ bản cũ:",e)}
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
   ${(()=>{if(typeof tb3Don==="function")try{return tb3Don(ky,D)}catch(e){console.error("TikTok tháng đang chạy bố cục mới lỗi, giữ bản cũ:",e)}return ""})()||`<div class="grid kpis">${kpi("Doanh số theo đơn (GMV)",tr(D.gmv),D.n?`${nf(D.n)} ngày, đến ${tbDdmm(D.last)} · chưa phải doanh thu thực`:"chưa có số ngày nào")}${kpi("Số đơn",nf(D.don),D.don?"TB "+tr(D.gmv/D.don)+"/đơn":"")}${kpi("Quảng cáo (đã VAT)",tr(D.ads),D.gmv?tbP(D.ads,D.gmv)+" GMV":"")}${wait("Phí sàn")}${wait("Giá vốn")}${wait("Lãi đóng góp kênh")}</div>`}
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
  if(typeof tb3Bind==="function")tb3Bind(m);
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
  const nap=tsbCanUp()?`<a class="btn sm pri" href="${esc(location.pathname+"#go=kq_nap")}" target="_blank" rel="noopener" style="margin-left:auto;text-decoration:none">⬆ Nạp báo cáo</a>`:"";
  m.innerHTML=H("TikTok Shop","")+`<div class="tbd-loc" style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:0 0 12px">${nap}</div>`+tbDash({from,to,T,adsV,OM,vl,kvM});
  tsbOpsBind(m);
  tbdBind(m);
}
/* CEO 11/12 duyệt bản "dashboard ghép": 5 ô số, GMV theo nguồn + 4 ô nhỏ (bấm mở chi tiết ngay bên dưới), biểu đồ ngày, tỷ lệ có đơn,
   video, sản phẩm, so sánh shop, cột "Việc cần làm" thu gọn được. Trang vận hành KHÔNG hiện giá vốn, phí sàn, lãi.
   Bảng đặt thẳng trong khung (khung có từ 2 phần tử) để khuonbang.js không gập cột; không dùng .kpi/.card-h để lớp che vận hành không xoá. */
const TBD_CSS=`<style>.tbx{display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:0 12px;align-items:stretch}.tbx>.tbd-bot{grid-column:1/-1}.tbx>aside.card{margin:0 0 10px}.tbx.closed{grid-template-columns:minmax(0,1fr)}.tbx.closed>aside{display:none}.tbx>div{min-width:0}.tbx .card{margin:0;min-width:0;overflow-x:auto}.tbx h3{font-size:14px;margin:0 0 8px}
.tbd-k{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:10px}.tbd-k small,.tbd-q small{display:block;color:var(--muted,#6b7280);font-size:12px}.tbd-v{font-size:23px;font-weight:700;margin:4px 0 2px;white-space:nowrap}.tbd-hd{display:flex;gap:9px;align-items:center}.tbd-ic{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none}.tbd-ic svg{width:16px;height:16px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.tbd-up{color:#17915f}.tbd-dn{color:#d92d20}
.tbd-g{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:10px;margin-bottom:10px}.tbd-src{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}.tbd-q{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.tbd-q svg{width:100%;height:42px;display:block;margin-top:4px}.tbd-tile{cursor:pointer;position:relative}.tbd-tile:hover{border-color:#4b54d1}.tbd-tile.sel{outline:2px solid #4b54d1;background:#f6f6fe}.tbd-go{position:absolute;right:10px;top:8px;font-size:11px;color:#4b54d1;font-weight:600}
.tbd-donut{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:center}.tbd-donut>svg{width:170px;flex:none}.tbx .tbd-donut>table{flex:1 1 380px}.tbd-dot{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:7px}.tbd-svg{width:100%;height:auto}.tbd-svg text{font-size:11px;fill:#8a91a5}.tbd-lg{font-size:12px;color:#6b7280;display:inline-flex;gap:6px;align-items:center;margin-right:12px}.tbd-lg i{width:10px;height:10px;border-radius:3px}
.tbx .tbd-t{width:100%;min-width:0;border-collapse:collapse}.tbx .tbd-t th{text-align:left;font-size:11.5px;font-weight:500;color:#6b7280;padding:6px 5px;white-space:nowrap}.tbx .tbd-t td{font-size:13px;padding:8px 5px;border-top:1px solid #eef0f5;white-space:nowrap;text-align:left}.tbx .tbd-t .n{text-align:right}.tbx .tbd-t td.t{max-width:0;width:100%;overflow:hidden;text-overflow:ellipsis}.tbx .tbd-t td.w{white-space:normal}.tbd-t a{color:inherit;text-decoration:none}.tbd-t a:hover{color:#4b54d1;text-decoration:underline}
.tbd-rate{display:grid;grid-template-columns:90px minmax(0,1fr) auto;gap:10px;align-items:center;padding:11px 0;border-top:1px solid #eef0f5}.tbd-bar{height:8px;border-radius:5px;background:#eef0f6}.tbd-bar i{display:block;height:8px;border-radius:5px}
#tbd-pn{margin-bottom:10px;border:2px solid #4b54d1}.tbd-ph{display:flex;align-items:center;margin-bottom:10px}.tbd-ph h3{margin:0 auto 0 0}.tbd-mets{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:9px;margin-bottom:10px}.tbd-met{border:1px solid #e8eaf1;border-radius:10px;padding:9px 12px;background:#fff;text-align:left;font:inherit;color:inherit}.tbd-met[data-mi]{cursor:pointer}.tbd-met.on{background:#f3faf9;border-color:#0e9384;box-shadow:inset 3px 0 0 #0e9384}.tbd-met small{display:block;color:#6b7280;font-size:12px}.tbd-met>b{display:block;font-size:19px}
.tbd-x{border:0;background:#f2f3f8;border-radius:8px;padding:5px 11px;cursor:pointer;font:inherit}.tbd-al{display:flex;gap:10px;padding:10px 0;border-top:1px solid #eef0f5}.tbd-al b{display:block;font-size:13px}.tbd-al span.s{color:#6b7280;font-size:12px}.tbd-open{display:none;margin:0 0 10px auto;background:#4b54d1;color:#fff;border:0;border-radius:9px;padding:7px 13px;cursor:pointer;font:inherit}.tbx.closed .tbd-open{display:block}
@media(max-width:1380px){.tbx,.tbx.closed{grid-template-columns:minmax(0,1fr)}.tbx>aside{display:none;position:fixed;right:0;top:0;bottom:0;width:290px;z-index:60;overflow:auto;box-shadow:-10px 0 30px rgba(20,24,50,.18)}.tbx.drawer>aside{display:block}.tbd-open{display:block}}
@media(max-width:900px){.tbd-g{grid-template-columns:minmax(0,1fr)}.tbd-k{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>`;
const tbdIco=(i,c)=>`<span class="tbd-ic" style="background:${c}"><svg viewBox="0 0 24 24">${typeof KPI_SVG!=="undefined"?KPI_SVG[i]||"":""}</svg></span>`;
/* cùng ngày của tháng trước; ngày không có ở tháng trước (31/11…) trả "" */
const tbdPrev=d=>{const y=+d.slice(0,4),mm=+d.slice(5,7)-1,dd=+d.slice(8,10),x=new Date(Date.UTC(y,mm-1,dd));return x.getUTCDate()===dd?x.toISOString().slice(0,10):""};
const tbdDm=d=>d.slice(8,10)+"/"+d.slice(5,7),tbdPc=(a,b)=>b?(a/b*100).toFixed(1).replace(".",",")+"%":"—",tbdX2=v=>v==null?"—":v.toFixed(2).replace(".",",");
const tbdTbl=(head,rows,empty)=>rows.length?`<table class="tbd-t"><thead><tr>${head.map(h=>/^n:/.test(h)?`<th class="n">${h.slice(2)}</th>`:`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`:`<p class="hint">${empty||"Kỳ này chưa có số."}</p>`;
const tbdLink=x=>{const t=esc(x.t||"(không có tiêu đề)");return x.id&&x.u?`<a href="https://www.tiktok.com/@${encodeURIComponent(x.u)}/video/${encodeURIComponent(x.id)}" target="_blank" rel="noopener" title="Xem video trên TikTok">▶ ${t}</a>`:t};
const tbdVid=(top,koc,n)=>{const day=n>5;return tbdTbl(["Video"].concat(day?[koc?"KOC":"Ngày đăng","n:Lượt xem"]:koc?[]:["n:Lượt xem"],["n:Đơn","n:GMV"]),(top||[]).slice(0,n).map(x=>`<tr><td class="t">${tbdLink(x)}</td>${day?`<td>${koc?esc(x.u||"—"):x.post?tbdDm(x.post):"—"}</td>`:""}${day||!koc?`<td class="n">${nf(x.vv)}</td>`:""}<td class="n">${nf(x.don)}</td><td class="n"><b>${tr(x.gmv)}</b></td></tr>`),"Kỳ này chưa có file video.")};
/* Số của kỳ đang chọn và cùng ngày tháng trước. Chụp lại D lúc vẽ: sau khi vẽ xong, bộ chọn shop trả TSB về "Tất cả". */
function tbdData(from,to){
  const D=(TSB.all&&TSB.all.days)||{},V=1+TT_ADS_VAT;
  const has=Object.keys(D).filter(d=>d>=from&&d<=to&&(D[d].km||D[d].ads)).sort(),last=has[has.length-1]||"";
  const days=[];if(last)for(let t=Date.parse(has[0]);t<=Date.parse(last)&&days.length<62;t+=864e5)days.push(new Date(t).toISOString().slice(0,10));
  const at=d=>{const x=D[d]||{},k=x.km||{},a=x.ads||{},l=x.live||{};return {nKm:x.km?1:0,nLive:x.live?1:0,gmv:+k.gmv||0,don:+k.don||0,vInh:+k.vInh||0,vKoc:+k.vKoc||0,the:+k.the||0,lShop:+k.lShop||0,
    ads:Math.round((+a.chi||0)*V),adsDon:+a.don||0,adsGmv:+a.gmv||0,phien:+l.phien||0,phienGmv:+l.phienGmv||0,liveGmv:+l.gmv||0,liveDon:+l.don||0,xem:+l.xem||0}};
  const cur=days.map(at),old=days.map(d=>at(tbdPrev(d))),sum=(A,k)=>A.reduce((s,x)=>s+x[k],0);
  const cmpOk=days.length&&days.length<=31,pm=last?+tbdPrev(last.slice(0,8)+"01").slice(5,7):0;
  /* mũi tên so cùng ngày tháng trước; low = số giảm là tốt */
  const chg=(a,b,low)=>{if(!cmpOk||!b||a==null)return "&nbsp;";const v=(a-b)/b,up=v>=0;return `<b class="${up!==!!low?"tbd-up":"tbd-dn"}">${up?"↑":"↓"} ${(Math.abs(v)*100).toFixed(1).replace(".",",")}%</b> so tháng ${pm}`};
  return {days,cur,old,sum,chg,pm,last,cmpOk};
}
/* Khung chi tiết của một mảng (mở dưới ô vừa bấm). */
function tbdPane(P,tab,mi){
  const {days,cur,old,sum,chg}=P.D;
  const M=(l,k,fm,low)=>({l,fm:fm||tr,low,get:x=>x[k],agg:A=>sum(A,k)});
  const R=(l,a,b,fm,low)=>({l,fm,low,get:x=>x[b]?x[a]/x[b]:0,agg:A=>sum(A,b)?sum(A,a)/sum(A,b):0});
  const v=P.vl,kv=P.kv,nL=sum(cur,"nLive"),pill=(l,val,s)=>`<div class="tbd-met"><small>${l}</small><b>${val}</b><small>${s||"&nbsp;"}</small></div>`;
  const T={ads:["Quảng cáo",[M("Chi quảng cáo (đã VAT)","ads",tr,1),R("GMV / quảng cáo","gmv","ads",tbdX2),M("GMV do quảng cáo","adsGmv"),M("Đơn từ quảng cáo","adsDon",nf),R("Chi / đơn","ads","adsDon",x=>nf(Math.round(x))+"đ",1)]],
    video:["Video inhouse",[M("GMV video inhouse","vInh"),R("Tỷ trọng GMV cả shop","vInh","gmv",x=>tbdPc(x,1))],v?pill("Video mới đăng",nf(v.nDang),nf(v.nDangCoDon)+" video ra đơn")+pill("Video có đơn",nf(v.nCoDon),"trên "+nf(v.n)+" video")+pill("Lượt xem",nf(v.vv)):"",v&&["Video bán tốt nhất",tbdVid(v.top,false,10)]],
    koc:["Booking KOC",[M("GMV video KOC","vKoc"),R("Tỷ trọng GMV cả shop","vKoc","gmv",x=>tbdPc(x,1))],kv?pill("Video KOC",nf(kv.n),nf(kv.nCoDon)+" video ra đơn")+pill("Tỷ lệ video có đơn",tbdPc(kv.nCoDon,kv.n))+pill("Lượt xem",nf(kv.vv)):"",kv&&["Video KOC bán tốt nhất",tbdVid(kv.top,true,10)]],
    the:["Thẻ sản phẩm",[M("GMV thẻ sản phẩm","the"),R("Tỷ trọng GMV cả shop","the","gmv",x=>tbdPc(x,1))]],
    live:["Livestream",nL?[M("GMV theo file buổi LIVE","liveGmv"),M("Đơn từ LIVE","liveDon",nf),M("Buổi LIVE","phien",nf),M("Buổi có đơn","phienGmv",nf),M("Lượt xem","xem",nf)]:[M("GMV LIVE của shop","lShop")]]}[tab];
  const [ten,mets,them,list]=T,m=mets[mi]||mets[0];
  const o=old.map(m.get),c=cur.map(m.get),coOld=P.D.cmpOk&&o.some(x=>x);
  let chart=`<p class="hint">Kỳ này chưa có số theo ngày.</p>`;
  if(days.length){const W=1100,H=210,L=56,B=22,T0=12,n=days.length,mx=Math.max(...c,...(coOld?o:[]),1e-9)*1.1,x=i=>n>1?L+i*(W-L-18)/(n-1):(W+L)/2,y=q=>H-B-q/mx*(H-B-T0),pts=a=>a.map((q,i)=>x(i)+","+y(q)).join(" ");
    chart=`<div><span class="tbd-lg"><i style="background:#0e9384"></i>${m.l}</span>${coOld?`<span class="tbd-lg"><i style="background:#b8bfd0"></i>cùng ngày tháng ${P.D.pm}</span>`:""}</div><svg class="tbd-svg" viewBox="0 0 ${W} ${H}">${[0,1,2,3].map(i=>`<line x1="${L}" x2="${W}" y1="${y(mx*i/3.3)}" y2="${y(mx*i/3.3)}" stroke="#eef0f5"/><text x="${L-8}" y="${y(mx*i/3.3)+4}" text-anchor="end">${i?m.fm(mx*i/3.3):0}</text>`).join("")}${days.map((d,i)=>n<=16||i%Math.ceil(n/12)===0?`<text x="${x(i)}" y="${H-5}" text-anchor="middle">${tbdDm(d)}</text>`:"").join("")}${coOld?`<polyline fill="none" stroke="#b8bfd0" stroke-width="2" stroke-dasharray="5 4" points="${pts(o)}"/>`:""}<polyline fill="none" stroke="#0e9384" stroke-width="2.5" points="${pts(c)}"/>${c.map((q,i)=>`<circle cx="${x(i)}" cy="${y(q)}" r="3.5" fill="#0e9384"><title>${tbdDm(days[i])} · ${m.fm(q)}</title></circle>`).join("")}</svg>`}
  const kocNote=tab==="koc"&&P.kocTo?` · số theo ngày có đến ${tbdDm(P.kocTo)}`:"";
  return `<div class="tbd-ph"><h3>Chi tiết · ${ten}${kocNote}</h3><button type="button" class="tbd-x" data-dong>Đóng ✕</button></div><div class="tbd-mets">${mets.map((z,i)=>{const val=z.agg(cur),pv=coOld||z!==m?z.agg(old):0;return `<button type="button" class="tbd-met ${z===m?"on":""}" data-mi="${i}"><small>${z.l}</small><b>${z.fm(val)}</b><small>${pv?chg(val,pv,z.low):"&nbsp;"}</small></button>`}).join("")}${them||""}</div>${chart}${list?`<h3 style="margin-top:12px">${list[0]}</h3>${list[1]}`:""}`;
}
function tbDash(I){
  const D=tbdData(I.from,I.to),{days,cur,old,sum,chg}=D,T=I.T;
  const g=sum(cur,"gmv"),go=sum(old,"gmv"),don=sum(cur,"don"),donO=sum(old,"don"),ads=sum(cur,"ads"),adsO=sum(old,"ads"),coGmv=sum(cur,"nKm")>0;
  const roas=coGmv&&ads?g/ads:null,roasO=go&&adsO?go/adsO:null,aov=coGmv&&don?g/don:null;
  /* GMV KOC theo ngày có thể về chậm hơn các nguồn khác: ghi rõ có đến ngày nào */
  const kocLast=days.filter((d,i)=>cur[i].vKoc).pop()||"",kocTo=kocLast&&kocLast<D.last?kocLast:"";
  const vl=I.vl&&I.vl.data,kv=I.kvM&&I.kvM.data,P={D,vl,kv,kocTo};
  const k=(i,c,l,v,s,open)=>`<div class="card${open?` tbd-tile" data-open="${open}`:""}">${open?'<span class="tbd-go">Xem ▾</span>':""}<div class="tbd-hd">${tbdIco(i,c)}<small>${l}</small></div><div class="tbd-v">${v}</div><small>${s}</small></div>`;
  const kp=`<div class="tbd-k">${k("money","#3c9a2e","GMV"+(D.last?" đến "+tbdDm(D.last):""),coGmv?tr(g):"Chưa cập nhật",chg(coGmv?g:null,go))}${k("cart","#1e5bb8","Đơn hàng",coGmv?nf(don):"—",chg(coGmv?don:null,donO))}${k("dollar","#0e9384","Giá trị đơn trung bình",aov?nf(Math.round(aov))+"đ":"—",chg(aov,donO?go/donO:0))}${k("wallet","#f58a1f","Chi quảng cáo",tr(I.adsV||ads),chg(ads,adsO,1),"ads")}${k("up","#7253e0","GMV / quảng cáo",tbdX2(roas),chg(roas,roasO))}</div>`;
  /* vòng tròn GMV theo nguồn (quảng cáo trùng các nguồn nên không nằm trong vòng) */
  const S=[["Video KOC"+(kocTo?" (đến "+tbdDm(kocTo)+")":""),"vKoc","#f58a1f"],["Video inhouse","vInh","#7253e0"],["Thẻ sản phẩm","the","#0e9384"],["Livestream","lShop","#e5383b"]].map(([n,key,c])=>[n,sum(cur,key),sum(old,key),c,key]);
  const khac=g-S.reduce((a,x)=>a+x[1],0);if(khac>0)S.push(["Khác, chưa tách nguồn",khac,0,"#c3c9d8"]);
  let off=25;
  const donut=g?`<div class="tbd-donut"><svg viewBox="0 0 42 42">${S.map(x=>{const p=x[1]/g*100,h=`<circle cx="21" cy="21" r="15.915" fill="none" stroke="${x[3]}" stroke-width="5.5" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${off}"><title>${x[0]} ${tr(x[1])}</title></circle>`;off-=p;return h}).join("")}<text x="21" y="21" text-anchor="middle" font-size="5.2" font-weight="700">${tr(g)}</text><text x="21" y="26" text-anchor="middle" font-size="3" fill="#8a91a5">GMV</text></svg>${tbdTbl(["Nguồn","n:GMV","n:Tỷ trọng","n:So kỳ trước"],S.map(x=>`<tr><td><i class="tbd-dot" style="background:${x[3]}"></i>${x[0]}</td><td class="n"><b>${tr(x[1])}</b></td><td class="n">${tbdPc(x[1],g)}</td><td class="n">${x[2]&&!(x[4]==="vKoc"&&kocTo)?chg(x[1],x[2]).replace(/ so tháng \d+/,""):"—"}</td></tr>`))}</div>`:`<p class="hint">Kỳ này chưa có số GMV theo ngày.</p>`;
  const spark=(key,col,upto)=>{const a=cur.map(x=>x[key]).slice(0,upto||cur.length);if(a.length<2)return "";const mx=Math.max(...a,1),pts=a.map((q,i)=>`${i*100/(a.length-1)},${38-q/mx*34}`).join(" ");return `<svg viewBox="0 0 100 40" preserveAspectRatio="none"><polygon points="0,40 ${pts} 100,40" fill="${col}" opacity=".12"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`};
  const tile=(open,i,c,l,key,sub,upto)=>`<div class="card tbd-tile" data-open="${open}"><span class="tbd-go">Xem ▾</span><div class="tbd-hd">${tbdIco(i,c)}<small>${l}</small></div><div class="tbd-v">${coGmv?tr(sum(cur,key)):"—"}</div><small>${sub}</small>${spark(key,c,upto)}</div>`;
  const q=`<div class="tbd-q">${tile("video","film","#7253e0","Video inhouse","vInh",chg(sum(cur,"vInh"),sum(old,"vInh")))}${tile("koc","users","#f58a1f","Booking KOC","vKoc",kocTo?"đến "+tbdDm(kocTo):chg(sum(cur,"vKoc"),sum(old,"vKoc")),kocTo?days.indexOf(kocTo)+1:0)}${tile("live","bell","#e5383b","Livestream","lShop",chg(sum(cur,"lShop"),sum(old,"lShop")))}${tile("the","box","#0e9384","Thẻ sản phẩm","the",chg(sum(cur,"the"),sum(old,"the")))}</div>`;
  /* biểu đồ theo ngày */
  let chart=`<p class="hint">Kỳ này chưa có số theo ngày.</p>`;
  if(days.length){const W=640,H=215,L=40,B=22,T0=10,n=days.length,st=(W-L)/n,bw=Math.max(2,Math.min(18,st/2-3));
    const mx=Math.max(1,...cur.map(x=>Math.max(x.gmv,x.ads)),...(D.cmpOk?old.map(x=>x.gmv):[]))*1.08,y=v=>H-B-v/mx*(H-B-T0),cx=i=>L+(i+.5)*st;
    const pts=D.cmpOk?old.map((x,i)=>x.nKm?cx(i)+","+y(x.gmv):"").filter(Boolean).join(" "):"";
    chart=`<svg class="tbd-svg" viewBox="0 0 ${W} ${H}">${[0,1,2,3].map(i=>`<line x1="${L}" x2="${W}" y1="${y(mx*i/3.2)}" y2="${y(mx*i/3.2)}" stroke="#eef0f5"/><text x="${L-6}" y="${y(mx*i/3.2)+4}" text-anchor="end">${Math.round(mx*i/3.2/1e6)}tr</text>`).join("")}${cur.map((x,i)=>`<rect x="${cx(i)-bw-1}" y="${y(x.gmv)}" width="${bw}" height="${H-B-y(x.gmv)}" rx="2" fill="#4b54d1"><title>${tbdDm(days[i])} · GMV ${tr(x.gmv)}</title></rect><rect x="${cx(i)+1}" y="${y(x.ads)}" width="${bw}" height="${H-B-y(x.ads)}" rx="2" fill="#f58a1f"><title>${tbdDm(days[i])} · quảng cáo ${tr(x.ads)}</title></rect>${n<=16||i%Math.ceil(n/10)===0?`<text x="${cx(i)}" y="${H-6}" text-anchor="middle">${tbdDm(days[i])}</text>`:""}`).join("")}${pts?`<polyline fill="none" stroke="#9aa1b5" stroke-width="2" stroke-dasharray="5 4" points="${pts}"/>`:""}</svg>`}
  const lg=(c,t)=>`<span class="tbd-lg"><i style="background:${c}"></i>${t}</span>`;
  const rate=(l,a,b,col)=>`<div class="tbd-rate"><span>${l}</span><span class="tbd-bar"><i style="width:${b?Math.min(100,a/b*100):0}%;background:${col}"></i></span><span>${b?`<b>${tbdPc(a,b)}</b> · ${nf(a)}/${nf(b)}`:`<span class="hint">chưa có file</span>`}</span></div>`;
  const cpo=coGmv&&sum(cur,"adsDon")?nf(Math.round(ads/sum(cur,"adsDon")))+"đ":"—";
  const rates=rate("Video KOC",T.has.koc?T.koc.videoDon:0,T.has.koc?T.koc.video:0,"#f58a1f")+rate("Video mới",T.has.videos?T.content.nDangCoDon:0,T.has.videos?T.content.nDang:0,"#7253e0")+rate("Livestream",T.has.live?T.live.phienGmv:0,T.has.live?T.live.phien:0,"#e5383b")+`<div class="tbd-rate"><span>Quảng cáo</span><span></span><span><b>${cpo}</b> / đơn</span></div>`;
  /* việc cần làm */
  const ten={Live:"Live",Ads:"Ads (GMV Max)",Booking:"Booking KOC",Content:"Video inhouse"},col={Live:"#e5383b",Ads:"#f58a1f",Booking:"#f58a1f",Content:"#7253e0"};
  const tit=x=>/buổi live có đơn/.test(x.t)?"Live ít có đơn":/video KOC chưa ra đơn/.test(x.t)?"Video KOC chưa ra đơn":/video mới đăng chưa ra đơn/.test(x.t)?"Video mới chưa ra đơn":ten[x.team]||x.team;
  const al=T.todo.map(x=>[col[x.team]||"#f58a1f",tit(x),x.t]);
  /* so sánh shop + shop có quảng cáo mà chưa có GMV */
  let cmp="";
  if(TSB.vshop==="all"&&TSB.raw&&typeof bcShops==="function"){const L=bcShops("tts").map(s=>{const o={gmv:0,don:0,chi:0,n:0};Object.entries((TSB.raw.byShop||{})[s.id]||{}).forEach(([d,x])=>{if(d<I.from||d>I.to)return;if(x.km){o.gmv+=+x.km.gmv||0;o.don+=+x.km.don||0;o.n++}if(x.ads)o.chi+=+x.ads.chi||0});o.chi=Math.round(o.chi*(1+TT_ADS_VAT));return {s,o}});
    L.forEach(({s,o})=>{if(o.chi&&!o.n)al.push(["#e5383b",s.ten+" có quảng cáo, chưa có GMV","Chi "+tr(o.chi)])});
    if(L.length>1)cmp=`<div class="card"><h3>So sánh ${L.length} shop</h3>${tbdTbl(["Shop","n:GMV","n:Đơn","n:Quảng cáo","n:GMV/QC"],L.map(({s,o})=>`<tr><td class="w">${esc(s.ten)}</td><td class="n"><b>${o.n?tr(o.gmv):"—"}</b></td><td class="n">${o.n?nf(o.don):"—"}</td><td class="n">${tr(o.chi)}</td><td class="n">${o.n&&o.chi?tbdX2(o.gmv/o.chi):"—"}</td></tr>`))}</div>`}
  /* sản phẩm bán chạy: tháng trong kỳ nếu đã có báo cáo, chưa có thì tháng liền trước */
  let MS=I.OM;
  if(!MS.length){const y=+I.to.slice(0,4),mm=+I.to.slice(5,7),a=new Date(Date.UTC(y,mm-2,1)).toISOString().slice(0,10),b=new Date(Date.UTC(y,mm-1,0)).toISOString().slice(0,10);tbOpsLoad(a,b);const R=TB.ops[a+"|"+b+"|"+(TSB.vshop||"all")];MS=(R&&R.months)||[]}
  const ky=MS.map(x=>x.ky).sort().pop(),gop={};MS.filter(x=>x.ky===ky).forEach(x=>(x.goc&&x.goc.length?x.goc:x.sp||[]).forEach(p=>{const z=gop[p.n]||(gop[p.n]={n:p.n,q:0,dt:0});z.q+=+p.q||0;z.dt+=+p.dt||0}));
  const sp=Object.values(gop).sort((a,b)=>b.dt-a.dt).slice(0,6);
  const spc=`<div class="card"><h3>Sản phẩm bán chạy${ky?" · tháng "+(+ky.slice(5,7)):""}</h3>${tbdTbl(["Sản phẩm","n:Số bán","n:Doanh thu"],sp.map(p=>`<tr><td class="t" title="${esc(p.n)}">${esc(p.n)}</td><td class="n">${nf(p.q)}</td><td class="n"><b>${tr(p.dt)}</b></td></tr>`),"Chưa có báo cáo bán hàng của tháng.")}</div>`;
  const alerts=al.map(([c,t,s])=>`<div class="tbd-al">${tbdIco("alert",c)}<div><b>${esc(t)}</b><span class="s">${esc(s)}</span></div></div>`).join("")||`<p class="hint">Không có việc gấp.</p>`;
  TB.pane=P;
  return TBD_CSS+`<div class="tbx${TB.hideAl?" closed":""}"><div><button type="button" class="tbd-open" data-alopen>Việc cần làm (${al.length})</button>${kp}
<div class="tbd-g tbd-src"><div class="card"><h3>GMV theo nguồn</h3>${donut}</div>${q}</div></div>
<aside class="card"><div class="tbd-ph"><h3>Việc cần làm</h3><button type="button" class="tbd-x" data-alclose>Ẩn</button></div>${alerts}</aside>
<div class="tbd-bot"><div class="card" id="tbd-pn"${TB.mang?"":" hidden"}>${TB.mang?tbdPane(P,TB.mang,TB.mi||0):""}</div>
<div class="tbd-g"><div class="card"><h3>GMV và chi quảng cáo theo ngày</h3><div>${lg("#4b54d1","GMV")}${lg("#f58a1f","Quảng cáo")}${D.cmpOk?lg("#9aa1b5","GMV tháng trước"):""}</div>${chart}</div><div class="card"><h3>Tỷ lệ có đơn</h3>${rates}</div></div>
<div class="tbd-g"><div class="card"><h3>Video inhouse bán tốt</h3>${tbdVid(vl&&vl.top,false,5)}</div><div class="card"><h3>Video KOC bán tốt</h3>${tbdVid(kv&&kv.top,true,5)}</div></div>
<div class="tbd-g">${spc}${cmp}</div></div></div>`;
}
/* Bấm trong trang: mở / đóng chi tiết, đổi chỉ số trên biểu đồ, ẩn / hiện cột việc cần làm. */
function tbdBind(m){
  const box=m.querySelector(".tbx");if(!box)return;const P=TB.pane,pn=box.querySelector("#tbd-pn");
  const mark=()=>box.querySelectorAll("[data-open]").forEach(x=>x.classList.toggle("sel",x.dataset.open===TB.mang));
  const draw=()=>{pn.hidden=!TB.mang;pn.innerHTML=TB.mang?tbdPane(P,TB.mang,TB.mi||0):"";mark()};
  mark();
  box.onclick=e=>{const el=s=>e.target.closest(s);let x;
    if((x=el("[data-open]"))){TB.mang=TB.mang===x.dataset.open?"":x.dataset.open;TB.mi=0;draw();if(TB.mang)pn.scrollIntoView({behavior:"smooth",block:"nearest"})}
    else if(el("[data-dong]")){TB.mang="";draw()}
    else if((x=el("[data-mi]"))){TB.mi=+x.dataset.mi;draw()}
    else if(el("[data-alclose]")){if(innerWidth>1380){TB.hideAl=1;box.classList.add("closed")}else box.classList.remove("drawer")}
    else if(el("[data-alopen]")){if(innerWidth>1380){TB.hideAl=0;box.classList.remove("closed")}else box.classList.toggle("drawer")}};
}
PAGES.bc_tiktok=m=>{if(tsbAdm())return tbAdmPage(m);tbOpsPage(m)};
