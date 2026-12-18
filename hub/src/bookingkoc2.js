/* =====================================================================
   BOOKING KOC, PHẦN CÒN LẠI THEO DEMO v8 (chị Hoa duyệt 18/12/2026): Tổng quan kiểu mới (chèn TRÊN các khối cũ, khối cũ giữ nguyên),
   Đội booking, Sản phẩm và dự án, KOC và mẫu, Kênh và bàn giao, KPI tháng, chi phí hàng mẫu theo vai trò.
   Số tính từ d.bookKoc (bookingkoc.js) + báo cáo nhà sáng tạo TikTok đã nạp. Cấu hình: d.bookKocCfg
   {gv: giá vốn một gói mẫu, ship: phí ship một gói (mặc định 13.000đ), kpi:{"YYYY-MM":{book,vid,rate,don,ds,nsMau,nsBook}},
    kenh:{kênh:{doi,tu}}, ls:[lịch sử bàn giao], du:[dự án]}.
   Chưa làm: Apps Script đọc file agency (cần chị chốt chỗ đặt và mã khóa), đẩy đơn mẫu sang Pancake.
   Lead team KHÔNG thấy giá vốn và tiền hàng mẫu (chỉ % ngân sách); CEO và Kế toán thấy đủ.
   ===================================================================== */
const BK_TEAM={ag:"Agency booking thuê ngoài",nb:"Đội booking nội bộ"};
const BK_TEAMSRC={ag:"Google Sheet của agency (Apps Script, chưa nối)",nb:"Nhập trực tiếp trên web (tab Nhập hàng ngày)"};
const bkCfg=()=>D().bookKocCfg||{};
const bkCfgW=d=>{const c=d.bookKocCfg=d.bookKocCfg||{};c.kpi=c.kpi||{};c.kenh=c.kenh||{};c.ls=c.ls||[];c.du=c.du||[];return c};
const bkCost=()=>(typeof fdsCan==="function"&&fdsCan())||(!!ME&&ME.role==="admin");
const bkIsGui=r=>["Đã gửi","Đang vận chuyển","Đã nhận"].includes(r.gui);
const bkGoi=L=>L.filter(bkIsGui).length;
const bkGv=()=>+bkCfg().gv||0;
const bkShip=()=>bkCfg().ship!=null&&bkCfg().ship!==""?+bkCfg().ship:13000;
const bkChiMau=L=>bkGoi(L)*(bkGv()+bkShip());
const bkF1=n=>(Math.round(n*10)/10).toString().replace(".",",");
const bkDm=n=>n>=1e6?bkF1(n/1e6)+" triệu":nf(Math.round(n/1000))+" nghìn";
const bkNote=t=>`<p class="hint" style="margin:6px 0 0">${t}</p>`;
const bkCard=(h,sub,body,extra)=>`<section class="card" style="margin-bottom:10px"><div class="card-h"><h2>${h}</h2>${sub?`<span class="hint">${sub}</span>`:""}<span class="sp"></span>${extra||""}</div>${body}</section>`;
const bkTbl=(th,rows,cls)=>`<div class="tbl"><table><thead><tr>${th.map(t=>`<th${/^[#>]/.test(t)?' class="n"':""}>${esc(String(t).replace(/^[#>]/,""))}</th>`).join("")}</tr></thead><tbody>${rows.join("")||`<tr><td colspan="${th.length}" class="hint" style="text-align:center;padding:12px">Chưa có dữ liệu trong kỳ này</td></tr>`}</tbody></table></div>`;
const bkRate=(dv,due)=>due?Math.round(dv/due*100):null;
function bkDanhGia(due,dv){if(!due)return pill("Đang trong hạn","amb");const r=Math.round(dv/due*100);return r>=BK_MT?pill("Đạt","grn"):pill("Chưa đạt","red")}
/* kênh: đội đang phụ trách */
const bkDoi=k=>((bkCfg().kenh||{})[k]||{}).doi||"";

function bkModal(title,html,bind){
  const old=document.getElementById("bkmdl");if(old)old.remove();
  const md=document.createElement("div");md.className="cm-mdl";md.id="bkmdl";md.style.zIndex=90;
  md.innerHTML=`<div class="cm-box ed"><div class="cm-hd">${title}<span class="sp"></span><button type="button" class="btn sm" data-bkx>✕</button></div><div class="cm-mb">${html}</div></div>`;
  document.body.appendChild(md);const close=()=>md.remove();md.onclick=e=>{if(e.target===md)close()};md.querySelector("[data-bkx]").onclick=close;bind&&bind(md,close);return close}
const bkVal=(md,f)=>{const e=md.querySelector(`[data-f="${f}"]`);return e?e.value.trim():""};

/* ---------- KPI tháng ---------- */
const BK_KPI=[["book","KOC book mới",n=>nf(n),"Book thêm, ưu tiên sản phẩm của dự án đang chậm"],["vid","Số video mới đăng",n=>nf(n),"Nhắc KOC đã nhận mẫu đăng video, ưu tiên KOC cũ có đơn"],
 ["rate","Tỉ lệ có video (hạn "+BK_HAN+" ngày)",n=>n+"%","Nhắc KOC đã nhận mẫu, quá hạn thì báo"],["don","Số đơn từ KOC",n=>nf(n),"Dồn KOC có đơn lên mức Tiềm năng"],
 ["ds","Doanh số từ KOC (triệu)",n=>bkF1(n),"Tăng KOC bán sản phẩm chủ lực"],["nsMau","Ngân sách hàng mẫu (triệu)",n=>bkF1(n),"Không gửi thêm mẫu cho sản phẩm lỗ mẫu"],["nsBook","Ngân sách booking (triệu)",n=>bkF1(n),"Gồm hoa hồng KOC, phí agency, cast KOC (chưa nối số thật)"]];
function bkKpiTarget(mon){const t=(bkCfg().kpi||{})[mon]||{};return Object.assign({rate:BK_MT},t)}
function bkMonthRows(mon){return bkList().filter(r=>String(r.ngay||"").slice(0,7)===mon&&(BKS.kenh==="all"||r.kenh===BKS.kenh))}
function bkKpiHtml(){
  const mon=pMonth(),T=bkKpiTarget(mon),L=bkMonthRows(mon),s=bkStat(L),cost=bkCost(),chi=bkChiMau(L);
  const A={book:s.book,vid:L.reduce((a,r)=>a+(+r.sv||0),0),rate:s.rate,don:s.don,ds:s.ds/1e6,nsMau:cost?chi/1e6:null,nsBook:null};
  const rows=BK_KPI.map(([k,t,f,todo])=>{
    const tg=T[k],a=A[k],hasT=tg!=null&&tg!=="";
    if(k==="nsMau"&&!cost){const used=hasT&&+tg&&chi?Math.round(chi/1e6/ +tg*100):null;return `<tr><td><b>${t}</b></td><td class="n">${hasT?"đã đặt":"Chưa đặt"}</td><td class="n">${used==null?"—":used+"% ngân sách"}</td><td class="n">—</td><td></td><td>${esc(todo)}</td></tr>`}
    if(k==="rate")return `<tr><td><b>${t}</b></td><td class="n">${f(+tg)}</td><td class="n">${a==null?"chưa KOC nào đến hạn":f(a)}</td><td class="n">—</td><td></td><td>${esc(todo)}</td></tr>`;
    if(!hasT)return `<tr><td><b>${t}</b></td><td class="n">Chưa đặt mục tiêu</td><td class="n">${a==null?"—":f(a)}</td><td class="n">—</td><td></td><td>Có mục tiêu mới tính được tiến độ</td></tr>`;
    const pc2=+tg?Math.round((a||0)/ +tg*100):0,th=+tg-(a||0);
    return `<tr><td><b>${t}</b></td><td class="n">${f(+tg)}</td><td class="n">${a==null?"—":f(a)}</td><td class="n">${th>0?f(th):"Đã đủ"}</td><td style="min-width:120px"><div class="kc4-bar"><i style="width:${Math.min(100,pc2)}%;background:${pc2>=100?"#3c9a2e":"#f58a1f"}"></i></div><small>${pc2}%</small></td><td>${esc(todo)}</td></tr>`}).join("");
  return bkCard("KPI tháng của team booking","Tháng "+mon.slice(5)+"/"+mon.slice(0,4)+" · số đơn và doanh số theo kỳ đang chọn",
    `<div class="tbl"><table><thead><tr><th>Chỉ tiêu</th><th class="n">Mục tiêu tháng</th><th class="n">Đã đạt</th><th class="n">Còn thiếu</th><th>Tiến độ</th><th>Team cần làm</th></tr></thead><tbody>${rows}</tbody></table></div>`,
    bkLead()?`<button type="button" class="btn sm" data-bkkpi="${mon}">Đặt KPI tháng</button>`:"");
}
function bkKpiForm(mon){
  const T=bkKpiTarget(mon);
  bkModal("Đặt KPI tháng "+mon.slice(5)+"/"+mon.slice(0,4),BK_KPI.map(([k,t])=>`<label class="cm-pf" style="margin-bottom:8px"><span>${t}</span><input data-f="${k}" inputmode="decimal" value="${T[k]!=null?T[k]:""}"></label>`).join("")+`<p class="hint">Bỏ trống là chưa đặt mục tiêu. Chỉ lead và CEO sửa được, team chỉ xem.</p><button type="button" class="btn pri" data-bksave>Lưu KPI</button>`,(md,close)=>{
    md.querySelector("[data-bksave]").onclick=()=>{const o={};BK_KPI.forEach(([k])=>{const v=bkVal(md,k).replace(",",".");if(v!==""&&!isNaN(+v))o[k]=+v});
      DB.mutate(ME.name,"đặt KPI Booking KOC tháng "+mon,d=>{bkCfgW(d).kpi[mon]=o});close();toast("Đã lưu KPI tháng");renderMain()}})}

/* ---------- Tổng quan ---------- */
function bkOverview(){
  const L=bkScope(),s=bkStat(L),cost=bkCost(),goi=bkGoi(L),gv=bkGv(),sh=bkShip(),chi=goi*(gv+sh),ra=L.filter(r=>bkSale(r).don>0).length,vids=L.reduce((a,r)=>a+(+r.sv||0),0);
  const rate=s.rate,bar=`<div class="kc4-ng"><i style="width:${rate||0}%;background:${rate!=null&&rate<BK_MT?"#f58a1f":"#3c9a2e"}"></i></div><div class="kc4-lg"><span>0%</span><span>mục tiêu ${BK_MT}%</span><span>100%</span></div><div class="kc4-sp"></div>`;
  const tiles=kc4Sub([
    {l:"Số KOC lên video",v:nf(s.vd),s:nf(vids)+" video đã đăng"},
    {l:"KOC quá hạn "+BK_HAN+" ngày",v:nf(s.qh)+" KOC",s:"đã nhận mẫu mà chưa đăng video",red:s.qh>0},
    cost?{l:"Chi phí mẫu / 1 KOC ra đơn",v:ra&&gv?nf(Math.round(chi/ra))+"đ":"—",s:gv?`tổng ${bkDm(chi)} · ${goi} gói`:"chưa nhập giá vốn một gói mẫu"}:{l:"KOC ra đơn",v:nf(ra),s:"KOC có đơn trong báo cáo TikTok"},
    {l:"Số đơn từ KOC",v:nf(s.don),s:"trên video của KOC trong kỳ"},
    {l:"Tỉ lệ lên video so với mục tiêu",v:rate==null?"—":rate+"%",s:s.due?`${s.dv}/${s.due} KOC đã đến hạn · mục tiêu ${BK_MT}% trong ${BK_HAN} ngày sau khi nhận mẫu`:`Chưa KOC nào đến hạn ${BK_HAN} ngày · mục tiêu ${BK_MT}%`,sp:bar,wide:1,red:rate!=null&&rate<70}]);
  /* việc cần làm */
  const T=bkDay(),A=[];
  L.filter(r=>!bkVideo(r)&&(bkDue(r)||r.bs==="Quá hạn chưa đăng video")).slice(0,6).forEach(r=>A.push(["!","#d92d20",`${r.h} quá hạn chưa đăng video`,`${bkKn(r.kenh)}${r.nn?" · nhận mẫu "+bkVd(r.nn):""} · người book ${r.nguoi||""}`]));
  const tk=L.filter(r=>bkIsGui(r)&&!r.mvd).length;if(tk)A.push(["!","#f58a1f",`${tk} KOC đã gửi mẫu nhưng thiếu mã vận đơn`,"Người book bổ sung mã trong bảng Nhập hàng ngày"]);
  const lh=L.filter(r=>r.bs==="Tìm được"&&r.ngay&&iso(addD(pdate(r.ngay),3))<=T).length;if(lh)A.push(["i","#1e5bb8",`${lh} KOC tìm được hơn 3 ngày chưa liên hệ`,"Chuyển trạng thái khi đã liên hệ"]);
  const viec=`<aside class="card" style="margin:0 0 10px"><h3 style="margin:0 0 6px;font-size:14px">Việc cần làm</h3>${A.map(a=>`<div style="display:flex;gap:9px;padding:8px 2px;border-top:1px solid #eef0f5"><i style="width:22px;height:22px;border-radius:50%;background:${a[1]};color:#fff;display:grid;place-items:center;font-style:normal;font-size:12px;flex:none">${a[0]}</i><div><b style="font-size:13px">${esc(a[2])}</b><br><small class="hint">${esc(a[3])}</small></div></div>`).join("")||'<small class="hint">Không có việc.</small>'}</aside>`;
  /* chi phí hàng mẫu */
  const bud=(bkKpiTarget(pMonth()).nsMau||0)*1e6;
  const cr=(n,v,col)=>`<div class="kc4-cr"><span><i class="kc4-sq" style="background:${col}"></i>${n}</span><span class="kc4-bar"><i style="width:${chi?v/chi*100:0}%;background:${col}"></i></span><b class="n">${bkDm(v)}</b><span class="p">${chi?Math.round(v/chi*100)+"%":""}</span></div>`;
  const cfgIn=cost?`<div class="cm-row" style="margin-top:8px"><label style="font-size:12.5px">Giá vốn một gói mẫu (đ) <input data-bkcfg="gv" inputmode="numeric" value="${gv||""}" style="width:110px"></label><label style="font-size:12.5px">Ship một gói (đ) <input data-bkcfg="ship" inputmode="numeric" value="${sh}" style="width:90px"></label></div>`:"";
  const chiPhi=bkCard("Chi phí hàng mẫu","so với doanh số từ KOC",cost?cr(`Giá vốn mẫu (${nf(gv)}đ một gói)`,goi*gv,"#3c9a2e")+cr(`Phí ship (${nf(sh)}đ một gói)`,goi*sh,"#1e5bb8")+`<div class="kc4-cr tot"><span>Tổng chi phí mẫu</span><span></span><span class="n">${bkDm(chi)}</span><span></span></div>${cfgIn}${bkNote("Giá vốn một gói mẫu do CEO hoặc Kế toán nhập (chưa tự lấy từ giá thành). Ship 13.000đ một gói là mức tạm tính. Phí agency, cast KOC đang ở Sổ chi phí kênh TikTok.")}`
    :`<div class="kc4-cr"><span><i class="kc4-sq" style="background:#3c9a2e"></i>Mẫu gửi KOC, đã dùng so với ngân sách hàng mẫu</span><span></span><b class="n">${bud&&chi?Math.round(chi/bud*100)+"% ngân sách":"chưa đặt ngân sách"}</b><span></span></div>${bkNote("Lead team không thấy giá thành và số tiền hàng mẫu, chỉ thấy phần trăm ngân sách hàng mẫu đã dùng.")}`);
  const flow=bkCard("Từ chi phí mẫu đến doanh số","",`<div class="kc4-fl"><div>Số gói mẫu đã gửi</div><div class="r">${goi}</div>${cost?`<div>Tổng chi phí mẫu</div><div class="r">${bkDm(chi)}</div><div class="h">Một KOC lên video tốn</div><div class="r h">${s.vd&&gv?nf(Math.round(chi/s.vd))+"đ":"—"}</div><div>Một KOC ra đơn tốn</div><div class="r">${ra&&gv?nf(Math.round(chi/ra))+"đ":"—"}</div><div class="h">Doanh số / chi phí mẫu</div><div class="r h">${chi&&gv?bkF1(s.ds/chi)+" lần":"—"}</div>`:`<div>KOC lên video</div><div class="r">${s.vd}</div><div>KOC ra đơn</div><div class="r">${ra}</div>`}</div>`);
  /* theo kênh */
  const kRows=cmTT().map(k=>{const R=L.filter(r=>r.kenh===k),st=bkStat(R),d=bkDoi(k);
    return `<tr><td><b>${esc(bkKn(k))}</b></td><td>${d?pill(BK_TEAM[d],"blu"):pill("Chưa giao","amb")}</td><td class="n">${st.book}</td><td class="n">${st.rate==null?"chưa đến hạn":st.rate+"%"}</td><td class="n">${nf(st.don)}</td><td class="n">${tr(st.ds)}</td><td>${st.rate==null?pill(st.book?"Đang chạy":"Chưa có số","amb"):st.rate>=BK_MT?pill("Đạt","grn"):pill("Chưa đạt","red")}</td></tr>`});
  const theoKenh=bkCard("Theo kênh","mỗi kênh một đội phụ trách · đổi đội ở tab Kênh và bàn giao",bkTbl(["Kênh","Đội phụ trách",">KOC book",">Có video (đến hạn)",">Số đơn",">Doanh số","Trạng thái"],kRows));
  return `<div id="bk-strip">${bkStrip(L)}</div><div style="display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:10px;margin-bottom:10px;align-items:start"><div class="kc4-q" style="grid-template-columns:repeat(3,minmax(0,1fr))">${tiles}</div>${viec}</div>`
    +bkCoCau(L)+`<div class="kc4-r2">${chiPhi}${flow}</div>${bkKpiHtml()}${bkDuAn(true)}${theoKenh}<h2 style="margin:18px 0 8px;font-size:15px">Số TikTok và lãi lỗ từ KOC (báo cáo đã có)</h2>`;
}
/* Cơ cấu doanh số từ KOC: KOC mới (chưa có trước kỳ) và KOC cũ, như demo (chị Hoa 18/12) */
function bkCoCau(L){
  const before=new Set(bkList().filter(r=>(r.ngay||"")<PERIOD.from).map(r=>String(r.h).toLowerCase())),mo=L.filter(r=>!before.has(String(r.h).toLowerCase())),cu=L.filter(r=>before.has(String(r.h).toLowerCase()));
  const g=R=>({n:R.length,ds:R.reduce((a,r)=>a+bkSale(r).ds,0)}),A=g(mo),B=g(cu),T=A.ds+B.ds,pa=T?A.ds/T*100:0;
  const ring=T?`conic-gradient(#4b4fd6 0 ${pa}%,#f58a1f ${pa}% 100%)`:"conic-gradient(#e6e8ef 0 100%)";
  const row=(n,c,x)=>`<tr><td><i class="kc4-sq" style="background:${c}"></i> ${n}</td><td class="n">${tr(x.ds)}</td><td class="n">${T?Math.round(x.ds/T*100)+"%":"—"}</td><td class="n">${x.n}</td></tr>`;
  return bkCard("Cơ cấu doanh số từ KOC","KOC mới và KOC cũ trong kỳ",`<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><div style="width:130px;height:130px;border-radius:50%;background:${ring};display:flex;align-items:center;justify-content:center"><div style="width:82px;height:82px;border-radius:50%;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center"><span class="hint" style="font-size:11px">Doanh số KOC</span><b>${T?tr(T):"—"}</b></div></div><div style="flex:1;min-width:260px">${bkTbl(["Nhóm",">Doanh số",">Tỷ trọng",">Số KOC"],[row("KOC mới trong tháng","#4b4fd6",A),row("KOC cũ","#f58a1f",B)])}</div></div>`+bkNote("Doanh số lấy từ báo cáo video TikTok đã nạp, ghép theo tên kênh KOC."));
}
function bkOverviewBind(m){
  m.querySelectorAll("[data-bkkpi]").forEach(b=>b.onclick=()=>bkKpiForm(b.dataset.bkkpi));
  m.querySelectorAll("[data-bkcfg]").forEach(i=>i.onchange=()=>{const k=i.dataset.bkcfg,v=Math.max(0,+String(i.value).replace(/\D/g,"")||0);DB.mutate(ME.name,"đổi định mức mẫu Booking KOC",d=>{bkCfgW(d)[k]=v});toast("Đã lưu");renderMain()});
  bkDuBind(m);
}

/* ---------- dự án ---------- */
const bkDuRows=p=>bkList().filter(r=>(!p.kenh||r.kenh===p.kenh)&&(!p.sp||String(r.sp||"").toLowerCase().includes(String(p.sp).toLowerCase()))&&(!p.tu||r.ngay>=p.tu)&&(!p.den||r.ngay<=p.den));
function bkDuAct(p){const R=bkDuRows(p),s=bkStat(R),goi=bkGoi(R);return {R,s,goi,chi:goi*(bkGv()+bkShip())}}
function bkDuAn(compact){
  const D2=bkCfg().du||[],cost=bkCost(),T=bkDay();
  const rows=D2.map((p,i)=>{const a=bkDuAct(p),g=p.g||{},tot=p.tu&&p.den?Math.max(1,Math.round((pdate(p.den)-pdate(p.tu))/864e5)+1):0,gone=p.tu?Math.max(0,Math.min(tot,Math.round((pdate(T)-pdate(p.tu))/864e5)+1)):0,tp=tot?gone/tot:0,dsP=g.ds?a.s.ds/1e6/ +g.ds:null;
    const late=dsP!=null&&dsP<tp-0.15;
    return compact?`<tr data-bkdu="${i}" style="cursor:pointer"><td><b>${esc(p.n)}</b><div class="hint">${esc(p.sp||"")}</div></td><td>${esc(bkKn(p.kenh))}</td><td style="min-width:130px">${g.ds?`<div class="kc4-bar"><i style="width:${Math.min(100,Math.round((dsP||0)*100))}%;background:${late?"#f58a1f":"#3c9a2e"}"></i></div><small>${Math.round((dsP||0)*100)}%</small>`:'<span class="hint">chưa đặt mục tiêu</span>'}</td><td class="n">${bkF1(a.s.ds/1e6)}${g.ds?" / "+g.ds:""}</td><td>${late?pill("Chậm tiến độ","red"):pill("Đúng kế hoạch","grn")}</td></tr>`
     :`<tr data-bkdu="${i}" style="cursor:pointer"><td><b>${esc(p.n)}</b><div class="hint">${esc(p.sp||"")}</div></td><td>${p.tu?bkVd(p.tu)+" – "+bkVd(p.den):"—"}</td><td class="n">${a.s.book}${g.koc?" / "+g.koc:""}</td><td class="n">${nf(a.s.don)}${g.don?" / "+g.don:""}</td><td class="n">${bkF1(a.s.ds/1e6)}${g.ds?" / "+g.ds:""}</td>${cost?`<td class="n">${bkF1(a.chi/1e6)}${g.cp?" / "+g.cp:""}</td>`:""}<td>${late?pill("Chậm tiến độ","red"):pill("Đúng kế hoạch","grn")}</td></tr>`});
  const th=compact?["Dự án","Kênh","Tiến độ doanh số",">Doanh số (triệu)","Trạng thái"]:["Dự án (sản phẩm)","Thời gian",">KOC book",">Số đơn",">Doanh số (triệu)"].concat(cost?[">Chi phí mẫu (triệu)"]:[]).concat(["Tiến độ"]);
  return bkCard(compact?"Dự án đang chạy":"Dự án booking","mỗi dự án là một sản phẩm · bấm vào dòng để xem chi tiết",bkTbl(th,rows)+(compact?"":bkNote("Bấm Thêm dự án, điền tên, kênh, sản phẩm, link, thời gian, mục tiêu, ngân sách, khuyến mại. Web tự gắn KOC vào dự án theo cột Sản phẩm booking và khoảng ngày book.")),bkLead()?`<button type="button" class="btn sm pri" data-bknewdu="1">＋ Thêm dự án</button>`:"");
}
function bkDuBind(m){
  m.querySelectorAll("[data-bkdu]").forEach(r=>r.onclick=()=>bkDuDetail(+r.dataset.bkdu));
  m.querySelectorAll("[data-bknewdu]").forEach(b=>b.onclick=()=>bkDuForm(-1));
}
function bkDuDetail(i){
  const p=(bkCfg().du||[])[i];if(!p)return;const a=bkDuAct(p),g=p.g||{},cost=bkCost(),gv=bkGv(),sh=bkShip();
  const rows=[["KOC đã book",a.s.book,g.koc],["KOC có video",a.s.vd,g.vid],["Số đơn",a.s.don,g.don],["Doanh số (triệu)",a.s.ds/1e6,g.ds]];
  const costRows=cost?[["Giá vốn mẫu ("+a.goi+" gói)",a.goi*gv],["Ship mẫu ("+a.goi+" gói × "+nf(sh)+"đ)",a.goi*sh]]:[["Mẫu gửi KOC theo định mức (đã gồm ship)",a.goi*(gv+sh)]];
  bkModal(esc(p.n),`<p>Sản phẩm: <b>${esc(p.sp||"—")}</b> · Kênh: ${esc(bkKn(p.kenh))}${p.lk?` · Link: <a href="${esc(cmUrl(p.lk))}" target="_blank" rel="noopener">mở ↗</a>`:""}<br>Thời gian: ${p.tu?bkVd(p.tu)+" – "+bkVd(p.den):"—"}${p.km?" · Khuyến mại: "+esc(p.km):""}</p>
   <h4 style="margin:10px 0 6px">Chỉ tiêu</h4>${bkTbl(["Chỉ tiêu",">Mục tiêu",">Đã đạt",">%"],rows.map(r=>`<tr><td>${r[0]}</td><td class="n">${r[2]||"—"}</td><td class="n">${bkF1(r[1])}</td><td class="n">${r[2]?Math.round(r[1]/ +r[2]*100)+"%":"—"}</td></tr>`))}
   <h4 style="margin:10px 0 6px">Chi phí dự án</h4>${bkTbl(["Khoản",">Số tiền"],costRows.map(x=>`<tr><td>${x[0]}</td><td class="n">${bkDm(x[1])}</td></tr>`).concat(cost?[`<tr><td><b>Tổng chi phí mẫu</b></td><td class="n"><b>${bkDm(a.chi)}</b></td></tr>`,`<tr><td>Ngân sách chi phí dự án</td><td class="n">${g.cp?g.cp+" triệu":"chưa đặt"}</td></tr>`]:[]))}
   ${bkNote("Hoa hồng KOC, phí agency, chi phí khuyến mại chưa nối số thật. "+(cost?"Giá vốn mẫu theo giá vốn một gói do CEO hoặc Kế toán nhập.":"Tiền hàng mẫu chỉ CEO và Kế toán xem."))}
   ${bkLead()?`<div class="cm-row" style="margin-top:10px"><button type="button" class="btn" data-bked>Sửa dự án</button><button type="button" class="btn" data-bkdel style="color:#d92d20">Xóa dự án</button></div>`:""}`,(md,close)=>{
    const e=md.querySelector("[data-bked]");if(e)e.onclick=()=>{close();bkDuForm(i)};
    const d=md.querySelector("[data-bkdel]");if(d)d.onclick=()=>{if(!confirm("Xóa dự án này? KOC trong bảng không bị xóa."))return;DB.mutate(ME.name,"xóa dự án Booking KOC "+p.n,x=>{bkCfgW(x).du.splice(i,1)});close();renderMain()}});
}
function bkDuForm(i){
  const p=i>=0?(bkCfg().du||[])[i]:{},g=p.g||{},f=(k,l,v,t)=>`<label class="cm-pf"><span>${l}</span><input data-f="${k}" type="${t||"text"}" value="${esc(v==null?"":v)}"></label>`;
  bkModal(i>=0?"Sửa dự án booking":"Thêm dự án booking",`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px">${f("n","Tên dự án",p.n)}<label class="cm-pf"><span>Kênh</span><select data-f="kenh">${cmTT().map(k=>`<option value="${esc(k)}" ${p.kenh===k?"selected":""}>${esc(bkKn(k))}</option>`).join("")}</select></label>${f("sp","Sản phẩm hoặc mã mới",p.sp)}${f("lk","Link sản phẩm",p.lk)}${f("tu","Từ ngày",p.tu,"date")}${f("den","Đến ngày",p.den,"date")}${f("km","Chương trình khuyến mại",p.km)}${f("koc","Mục tiêu KOC book",g.koc)}${f("vid","Mục tiêu KOC có video",g.vid)}${f("don","Mục tiêu số đơn",g.don)}${f("ds","Mục tiêu doanh số (triệu)",g.ds)}${f("cp","Ngân sách chi phí (triệu)",g.cp)}</div><div style="margin-top:12px"><button type="button" class="btn pri" data-bksave>Lưu dự án</button></div>`,(md,close)=>{
    md.querySelector("[data-bksave]").onclick=()=>{const n=bkVal(md,"n");if(!n){toast("Nhập tên dự án");return}
      const num=k=>{const v=bkVal(md,k).replace(",",".");return v!==""&&!isNaN(+v)?+v:null},o={id:p.id||"du_"+Date.now().toString(36),n,kenh:bkVal(md,"kenh"),sp:bkVal(md,"sp"),lk:bkVal(md,"lk"),tu:bkVal(md,"tu"),den:bkVal(md,"den"),km:bkVal(md,"km"),g:{koc:num("koc"),vid:num("vid"),don:num("don"),ds:num("ds"),cp:num("cp")}};
      DB.mutate(ME.name,(i>=0?"sửa":"thêm")+" dự án Booking KOC "+n,d=>{const c=bkCfgW(d);if(i>=0)c.du[i]=o;else c.du.push(o)});close();toast("Đã lưu dự án");renderMain()}});
}

/* ---------- các tab còn lại ---------- */
function bkExtraTab(tab){
  const L=bkScope(),cost=bkCost(),gv=bkGv(),sh=bkShip();
  if(tab==="doi"){
    const by={};L.forEach(r=>{(by[r.nguoi||"—"]=by[r.nguoi||"—"]||[]).push(r)});
    const rows=Object.entries(by).sort((a,b)=>b[1].length-a[1].length).map(([n,R])=>{const s=bkStat(R);return `<tr><td><b>${esc(n)}</b></td><td class="n">${s.book}</td><td class="n">${s.due}</td><td class="n">${s.dv}</td><td class="n">${R.reduce((a,r)=>a+(+r.sv||0),0)}</td><td class="n">${s.rate==null?"—":`<b class="${s.rate<BK_MT?"t-red":""}">${s.rate}%</b>`}</td>${cost?`<td class="n">${bkDm(bkChiMau(R))}</td>`:""}<td>${bkDanhGia(s.due,s.dv)}</td></tr>`});
    const before=new Set(bkList().filter(r=>(r.ngay||"")<PERIOD.from).map(r=>String(r.h).toLowerCase())),mo=L.filter(r=>!before.has(String(r.h).toLowerCase())),cu=L.filter(r=>before.has(String(r.h).toLowerCase()));
    const mc=(R,n)=>{const st=bkStat(R);return `<tr><td>${n}</td><td class="n">${R.length}</td><td class="n">${st.vd}</td><td class="n">${nf(st.don)}</td><td class="n">${tr(st.ds)}</td></tr>`};
    return bkCard("Hiệu suất đội booking","theo người phụ trách trong kỳ",bkTbl(["Người phụ trách",">KOC đã book",">Đã đến hạn",">Có video",">Video mới",">Tỉ lệ"].concat(cost?[">Chi phí mẫu"]:[]).concat(["Đánh giá"]),rows)+bkNote(`Đánh giá bằng tỉ lệ KOC có video trên số KOC đã đến hạn: Đạt từ ${BK_MT}%, dưới là Chưa đạt. Chỉ tính KOC đã đến hạn ${BK_HAN} ngày kể từ lúc nhận mẫu, KOC chưa đến hạn ghi "Đang trong hạn".`))
     +bkCard("KOC mới và KOC cũ","KOC cũ là đã có từ trước kỳ đang chọn",bkTbl(["","> KOC","> Có video","> Số đơn","> Doanh số"],[mc(mo,"KOC mới trong kỳ"),mc(cu,"KOC cũ")]))
     +bkCard("Các đội booking","",bkTbl(["Đội","Nguồn số liệu","Kênh đang phụ trách"],Object.keys(BK_TEAM).map(k=>`<tr><td><b>${BK_TEAM[k]}</b></td><td>${BK_TEAMSRC[k]}</td><td>${cmTT().filter(x=>bkDoi(x)===k).map(bkKn).join(", ")||"—"}</td></tr>`)));
  }
  if(tab==="sp"){
    const by={};L.forEach(r=>{const k=String(r.sp||"").trim()||"Chưa ghi sản phẩm";(by[k]=by[k]||[]).push(r)});
    const rows=Object.entries(by).sort((a,b)=>b[1].length-a[1].length).map(([n,R])=>{const s=bkStat(R),chi=bkChiMau(R),x=chi&&gv?s.ds/chi:null;
      const dg=!gv||!s.ds?(s.ds?"—":pill("Chưa có doanh số","amb")):x>=15?pill("Có lãi","grn"):x>=5?pill("Cần theo dõi","amb"):pill("Lỗ mẫu","red");
      return `<tr><td><b>${esc(n)}</b></td><td class="n">${s.book}</td><td class="n">${s.vd}</td><td class="n">${R.reduce((a,r)=>a+(+r.sv||0),0)}</td><td class="n">${s.rate==null?"—":s.rate+"%"}</td><td class="n">${nf(s.don)}</td><td class="n">${tr(s.ds)}</td>${cost?`<td class="n">${bkDm(chi)}</td><td class="n">${x==null?"—":bkF1(x)+" lần"}</td>`:""}<td>${dg}</td></tr>`});
    return bkCard("Hiệu quả theo sản phẩm","mỗi dòng một sản phẩm, trong kỳ đang chọn",bkTbl(["Sản phẩm",">KOC đã book",">Có video",">Video mới",">Tỉ lệ",">Số đơn",">Doanh số"].concat(cost?[">Chi phí mẫu",">Doanh số / chi phí mẫu"]:[]).concat(["Đánh giá"]),rows)+bkNote("Gom theo cột Sản phẩm booking, nên cần gõ tên sản phẩm thống nhất. Nhãn Có lãi / Cần theo dõi / Lỗ mẫu chỉ hiện khi CEO hoặc Kế toán đã nhập định mức mẫu."))+bkDuAn(false);
  }
  if(tab==="mau"){
    const T=bkDay(),J=L.filter(r=>["Duyệt mẫu","Đã gửi","Đang vận chuyển"].includes(r.gui)||(r.gui==="Đã nhận"&&r.nn&&iso(addD(pdate(r.nn),BK_HAN))>T)).sort((a,b)=>String(b.ng||"").localeCompare(String(a.ng||""))).slice(0,60);
    const jr=J.map(r=>{const tre=(r.gui==="Đã gửi"||r.gui==="Đang vận chuyển")&&r.ng&&iso(addD(pdate(r.ng),7))<T;return `<tr><td><b>${esc(r.h)}</b></td><td>${esc(r.sp||"—")}</td><td>${esc(r.mvd||"—")}</td><td>${bkVd(r.ng)||"—"}</td><td>${tre?pill("Quá 7 ngày chưa nhận","red"):r.gui==="Đã nhận"?pill("Đã nhận","grn"):r.gui==="Duyệt mẫu"?pill("Chờ gửi","amb"):pill(r.gui,"blu")}</td></tr>`});
    const ro=L.filter(r=>bkSale(r).don>0).sort((a,b)=>bkSale(b).don-bkSale(a).don).slice(0,30).map(r=>`<tr><td><b>${esc(r.h)}</b></td><td>${esc(bkKn(r.kenh))}</td><td>${esc(r.sp||"—")}</td><td>${esc(r.nguoi||"")}</td><td class="n">${nf(bkSale(r).don)}</td><td class="n">${tr(bkSale(r).ds)}</td></tr>`);
    return bkCard("Hành trình mẫu đang đi","mẫu chờ gửi, đang giao, mới nhận chưa đến hạn đăng video",bkTbl(["KOC","Sản phẩm","Mã vận đơn","Ngày gửi","Tình trạng"],jr)+bkNote("Giai đoạn sau: tạo đơn mẫu trên Pancake POS và đọc trạng thái giao (chưa làm). Hiện đọc theo ô Tình trạng gửi hàng người book nhập."))
     +bkCard("KOC ra đơn","KOC có đơn trong báo cáo TikTok đã nạp của kỳ",bkTbl(["KOC","Kênh","Sản phẩm","Người book",">Số đơn",">Doanh số"],ro));
  }
  if(tab==="kenh"){
    const adm=!!ME&&ME.role==="admin";
    const rows=cmTT().map(k=>{const c=(bkCfg().kenh||{})[k]||{};return `<tr><td><b>${esc(bkKn(k))}</b></td><td><select data-bkdoi="${esc(k)}" ${adm?"":"disabled"}><option value="">Chưa giao</option>${Object.keys(BK_TEAM).map(t=>`<option value="${t}" ${c.doi===t?"selected":""}>${BK_TEAM[t]}</option>`).join("")}</select></td><td>${c.doi?BK_TEAMSRC[c.doi]:"—"}</td><td>${c.doi?bkVd(c.tu)||"—":"—"}</td></tr>`});
    const ls=(bkCfg().ls||[]).slice().reverse().map(h=>`<div class="kc4-cr note" style="grid-template-columns:200px 1fr"><span>${esc(bkVd(h[0]))} · ${esc(bkKn(h[1]))}</span><span class="hint">${esc((h[2]?"Từ "+BK_TEAM[h[2]]:"Chưa có đội")+" sang "+(h[3]?BK_TEAM[h[3]]:"Chưa giao"))}</span></div>`).join("");
    return bkCard("Kênh phụ trách và bàn giao","chọn đội cho từng kênh, không cần sửa code",bkTbl(["Kênh","Đội phụ trách","Nguồn số liệu","Từ ngày"],rows)+bkNote("Cách bàn giao: chọn đội mới, chọn ngày hiệu lực rồi xác nhận. KOC đã book trước ngày đó vẫn tính cho đội cũ. "+(adm?"":"Chỉ CEO đổi được đội phụ trách.")))
     +bkCard("Lịch sử bàn giao","",ls||'<p class="hint">Chưa có lần bàn giao nào.</p>');
  }
  return "";
}
function bkExtraBind(m){
  bkDuBind(m);
  m.querySelectorAll("[data-bkdoi]").forEach(s=>s.onchange=()=>{
    const k=s.dataset.bkdoi,old=((bkCfg().kenh||{})[k]||{}).doi||"",nw=s.value;if(nw===old)return;
    bkModal("Bàn giao kênh "+esc(bkKn(k)),`<p>Từ: <b>${old?BK_TEAM[old]:"Chưa có đội"}</b><br>Sang: <b>${nw?BK_TEAM[nw]:"Chưa giao"}</b></p><label class="cm-pf" style="max-width:240px"><span>Ngày hiệu lực</span><input type="date" data-f="tu" value="${bkDay()}"></label><p class="hint">KOC đã book trước ngày này vẫn tính cho đội cũ. Từ ngày này tính cho đội mới.</p><div class="cm-row"><button type="button" class="btn pri" data-bkok>Xác nhận bàn giao</button><button type="button" class="btn" data-bkno>Hủy</button></div>`,(md,close)=>{
      md.querySelector("[data-bkno]").onclick=()=>{close();renderMain()};md.onclick=e=>{if(e.target===md){close();renderMain()}};
      md.querySelector("[data-bkok]").onclick=()=>{const tu=bkVal(md,"tu")||bkDay();DB.mutate(ME.name,"bàn giao kênh "+k+" sang "+(nw||"chưa giao"),d=>{const c=bkCfgW(d);c.kenh[k]={doi:nw,tu};c.ls.push([tu,k,old,nw])});close();toast("Đã bàn giao");renderMain()}})});
}
