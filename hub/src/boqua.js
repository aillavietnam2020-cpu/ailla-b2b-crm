/* =====================================================================
   NÚT CHUNG CHO MỖI DÒNG "CẦN CHỊ QUAN TÂM" / "VIỆC CẦN LÀM" (CEO chốt 12/12/2026, áp mọi dashboard)
   Mỗi dòng một nút "Xem ▾" → Giao việc (hộp Giao xử lý điền sẵn) · Xem chi tiết (tab mới, đúng trang, giữ ô thời gian) · Bỏ qua.
   Bỏ qua: lưu theo người (dt.boQua[ME.id]), khóa = trang + kỳ + chữ của dòng → số đổi hoặc sang kỳ mới thì dòng hiện lại.
   Dòng đã bỏ qua xem lại ở chữ "Đã bỏ qua N dòng · Xem lại" cuối khung, bấm Hiện lại để bỏ chọn.
   Chỉ lưu trạng thái giao diện, không đổi số liệu. Chạy sau cùng: tự gắn vào mọi dòng .cqtit / .tq3-al / .tbd-al trong khung cảnh báo.
   ===================================================================== */
const BQ_ROW=".cqtbox .cqtit,.tq3-side .tq3-al,aside .tbd-al";
const bqTx=e=>e?e.textContent.replace(/\s+/g," ").trim():"";
const bqKy=()=>PERIOD.from+"~"+PERIOD.to;
const bqSig=w=>(PAGE||"")+"|"+bqKy()+"|"+(w.t+" · "+(w.s||"")).slice(0,180);
function bqMine(){const B=(D()||{}).boQua||{};return (ME&&B[ME.id])||{}}
function bqInfo(el){
  if(el.classList.contains("cqtit")){
    const bw=el.querySelector("[data-ccw]"),ba=el.querySelector("[data-cca]");
    if(bw){const w=CCQ.W[+bw.dataset.ccw];if(w)return {w,go:w.go}}
    if(ba){const a=CCQ.A[+ba.dataset.cca];if(a)return {w:{k:"ap-"+bqTx(el.querySelector(".cqtt b")),t:a.t,s:a.dep||""},a,go:a.go}}
    const t=bqTx(el.querySelector(".cqtt b"));const w=(CCQ.W||[]).find(x=>x.t===t);return w?{w,go:w.go}:null}
  const t=bqTx(el.querySelector(".tq3-at b,b"));if(!t)return null;
  const s=bqTx(el.querySelector(".tq3-at small,small,.s")),de=bqTx(el.querySelector(".tq3-dx")).replace(/^Đề xuất:\s*/,"");
  return {w:{k:"bq:"+(PAGE||"")+":"+t.replace(/[\d.,%]+/g,"#"),t,s,de},go:el.dataset.bqGo||PAGE}}
/* CEO 14/12: "Xem chi tiết" mặc định mở cửa sổ ngay trên trang đang xem. Chỉ việc phải vào trang khác mới làm được (chủ yếu kế toán: nạp báo cáo, giá thành, sổ chi phí, lương, công nợ, hàng hoàn, nhập giá/mã) mới mở trang đó ở tab mới. */
const BQ_GUESS=[[/chưa có báo cáo|chờ báo cáo/i,"kq_nap"],[/giá thành|giá vốn/i,"gt_boc"],[/sổ chi phí|chi phí chung|chưa phân bổ/i,"so_cp"],[/lương/i,"hr_bl"],[/phải thu|công nợ|nợ quá|tuổi nợ|nhắc nợ|khách nợ/i,"phai_thu"],[/hàng hoàn|đơn hoàn/i,"kho_hoan"],[/thiếu giá|nhập giá|chưa có giá|thiếu mã|thêm mã|chưa có mã/i,"sp_gia"]];
function bqGuess(el,info){const g=el.dataset.bqGo;if(g)return g;const tx=(info.w.t||"")+" "+(info.w.s||"");
  const r=BQ_GUESS.find(([re,pg])=>re.test(tx)&&pg!==PAGE&&typeof PAGES!=="undefined"&&PAGES[pg]);return r?r[1]:null}
function bqPop(el,info){const w=info.w;
  openPop(`<h2 style="margin:0 0 6px">${esc(w.t)}</h2>${w.s?`<p style="margin:0 0 6px">${esc(w.s)}</p>`:""}${w.de?`<p class="hint" style="margin:0 0 6px">Đề xuất: ${esc(w.de)}</p>`:""}
   <div class="acts" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn" id="bq-px">Đóng</button><button type="button" class="btn pri" id="bq-pg">Giao việc</button></div>`);
  document.getElementById("bq-px").onclick=()=>closePop(true);
  document.getElementById("bq-pg").onclick=()=>{closePop(true);ccGive(info.go&&!w.go?Object.assign({},w,{go:info.go}):w)}}
function bqOpen(pg){
  if(!pg)return;if(typeof ccTab==="function")ccTab(pg);else window.open(location.pathname+"#go="+encodeURIComponent(pg),"_blank","noopener")}
function bqCloseMenu(){const m=document.getElementById("bq-m");if(m)m.remove()}
function bqMenu(btn,el,info){
  const was=document.getElementById("bq-m");bqCloseMenu();if(was&&was._for===btn)return;
  const r=btn.getBoundingClientRect(),m=document.createElement("div");m.id="bq-m";m.className="bq-m";m._for=btn;
  m.innerHTML=`<button type="button" data-bqa="g">Giao việc</button><button type="button" data-bqa="x">Xem chi tiết <small>tab mới</small></button><button type="button" data-bqa="b">Bỏ qua</button>`;
  document.body.appendChild(m);
  const top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8);m.style.top=Math.max(8,top)+"px";m.style.left=Math.max(8,r.right-m.offsetWidth)+"px";
  m.onclick=e=>{const b=e.target.closest("[data-bqa]");if(!b)return;e.stopPropagation();bqCloseMenu();const k=b.dataset.bqa;
    if(k==="g"){ccGive(info.go&&!info.w.go?Object.assign({},info.w,{go:info.go}):info.w);return}
    if(k==="x"){const a=info.a;if(a&&!a.go){if(a.fn)a.fn();else if(typeof vcAtGo==="function")vcAtGo(a);return}
      /* dòng có cửa sổ chi tiết riêng (nút .tq3-al của TikTok, Shopee, Facebook, Kênh phân phối, Tổng quan): mở cửa sổ đó, trong có nút mở trang xử lý */
      if(!el.dataset.bqGo&&el.tagName==="BUTTON"&&!el.classList.contains("cqtit")){el.click();return}
      if(el.classList.contains("cqtit")){bqOpen(info.go);return}
      const pg=bqGuess(el,info);if(pg)bqOpen(pg);else bqPop(el,info);return}
    const sg=bqSig(info.w),td=D().settings.today;
    DB.mutate(ME.name,"bỏ qua cảnh báo: "+info.w.t,dt=>{const B=dt.boQua=dt.boQua||{},u=B[ME.id]=B[ME.id]||{};
      Object.keys(u).forEach(x=>{if(td-(u[x].at||0)>62)delete u[x]});u[sg]={t:info.w.t,p:PAGE||"",ky:bqKy(),at:td}});
    el.style.display="none";el.dataset.bqHid="1";bqFoot(el.closest(".cqtsc,.tq3-side,aside"))}}
function bqFoot(box){
  if(!box)return;const n=box.querySelectorAll("[data-bq-hid]").length;let f=box.querySelector(":scope > .bq-foot");
  if(!n){if(f)f.remove();return}
  const h=`Đã bỏ qua ${n} dòng · <button type="button" class="lnk" data-bqlist>Xem lại</button>`;
  if(!f){f=document.createElement("p");f.className="bq-foot";box.appendChild(f)}
  if(f.innerHTML!==h)f.innerHTML=h;
  f.querySelector("[data-bqlist]").onclick=()=>bqList()}
function bqList(){
  const U=bqMine(),ky=bqKy(),L=Object.entries(U).filter(([,v])=>v.p===(PAGE||"")&&v.ky===ky);
  openPop(`<h2 style="margin:0 0 2px">Dòng đã bỏ qua</h2><p class="hint" style="margin:0 0 8px">Trang này, kỳ đang xem. Bấm Hiện lại để dòng quay về khung.</p>
   ${L.length?L.map(([k,v],i)=>`<div class="bq-li"><span>${esc(v.t)}</span><button type="button" class="btn sm" data-bqre="${i}">Hiện lại</button></div>`).join(""):`<p class="hint">Không còn dòng nào.</p>`}
   <div class="acts" style="justify-content:flex-end;margin-top:10px"><button type="button" class="btn" id="bq-x">Đóng</button></div>`);
  document.getElementById("bq-x").onclick=()=>closePop(true);
  document.querySelectorAll("[data-bqre]").forEach(b=>b.onclick=()=>{const k=L[+b.dataset.bqre][0];
    DB.mutate(ME.name,"hiện lại cảnh báo đã bỏ qua",dt=>{const u=((dt.boQua||{})[ME.id])||{};delete u[k]});closePop(true);renderMain()})}
function bqRow(el,U){
  if(el.dataset.bq)return;el.dataset.bq="1";
  const info=bqInfo(el);if(!info)return;
  if(U[bqSig(info.w)]){el.style.display="none";el.dataset.bqHid="1"}
  el.querySelectorAll("button[data-ccw],button[data-cca]").forEach(b=>b.remove());
  let g=null;try{g=!el.querySelector(".cqtdone")&&info.w.k&&typeof ccGiven==="function"?ccGiven(info.w):null}catch(e){}
  if(g)el.insertAdjacentHTML("beforeend",`<span class="cqtdone">Đã giao · ${esc(g.who)} · hạn ${dd(g.han)}</span>`);
  const b=document.createElement("span");b.className="bq-b";b.setAttribute("role","button");b.tabIndex=0;b.textContent="Xem ▾";
  const go=e=>{e.stopPropagation();e.preventDefault();bqMenu(b,el,info)};
  b.addEventListener("click",go);b.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")go(e)});
  /* cột Việc cần làm hẹp: nút nằm dưới chữ để chữ không bị ép; khung Cần chị quan tâm: nút bên phải */
  const inner=el.classList.contains("cqtit")?null:el.querySelector(".tq3-at")||el.querySelector(":scope > div");
  if(inner){b.classList.add("bq-in");inner.appendChild(b)}else el.appendChild(b)}
function bqScan(){
  if(typeof ME==="undefined"||!ME||typeof D!=="function"||!D()){if((bqScan.n=(bqScan.n||0)+1)<40)setTimeout(bqScan,500);return}
  const R=document.querySelectorAll(BQ_ROW);if(!R.length)return;
  const U={},M=bqMine();Object.keys(M).forEach(k=>U[k]=1);const box=new Set();
  R.forEach(el=>{if(!el.dataset.bq){try{bqRow(el,U)}catch(e){console.error(e)}}box.add(el.closest(".cqtsc,.tq3-side,aside"))});
  box.forEach(bqFoot)}
/* Cầu nối cho trang CRM nhúng trong khung (Kênh phân phối, Kênh OEM: React chạy trong iframe cùng tên miền) dùng chung Giao việc / Bỏ qua của web. */
if(typeof window!=="undefined")window.bqBridge={
  give:w=>{if(typeof ccGive==="function")ccGive(w)},
  hid:(t,s)=>{try{return !!bqMine()[bqSig({t,s})]}catch(e){return false}},
  skip:(t,s)=>{const sg=bqSig({t,s}),td=D().settings.today;DB.mutate(ME.name,"bỏ qua cảnh báo: "+t,dt=>{const B=dt.boQua=dt.boQua||{},u=B[ME.id]=B[ME.id]||{};
    Object.keys(u).forEach(x=>{if(td-(u[x].at||0)>62)delete u[x]});u[sg]={t,p:PAGE||"",ky:bqKy(),at:td}})},
  list:()=>bqList()};
(function(){if(typeof document==="undefined")return;
  const s=document.createElement("style");s.id="bq-css";s.textContent=`
.bq-b{flex:none;align-self:center;margin-left:auto;border:1px solid #dfe2ea;background:#fff;border-radius:8px;padding:3px 10px;font-size:12px;font-weight:600;color:#1f2433;cursor:pointer;white-space:nowrap;line-height:18px}.bq-b:hover{border-color:#4b54d1;color:#4b54d1}
.bq-b.bq-in{display:inline-block;margin:5px 0 0;padding:2px 9px;font-size:11.5px}
.bq-m{position:fixed;z-index:9999;background:#fff;border:1px solid #e3e6ee;border-radius:10px;box-shadow:0 8px 24px rgba(20,24,40,.14);padding:4px;min-width:170px}
.bq-m button{display:flex;align-items:baseline;gap:6px;width:100%;text-align:left;border:0;background:none;font:inherit;font-size:13px;padding:8px 10px;border-radius:7px;cursor:pointer;color:#1f2433;white-space:nowrap}.bq-m button:hover{background:#f2f3fb}.bq-m small{color:#8a90a0;font-size:11px}
.bq-foot{margin:6px 0 0;padding:6px 4px 2px;font-size:12px;color:#7a8190;border-top:1px dashed #e6e8ee}.cqtsc>.bq-foot{padding:6px 18px}
.bq-li{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #f1f2f6;font-size:13px}.bq-li span{flex:1}`;
  document.head.appendChild(s);
  /* trang đầu đã vẽ trước khi file này chạy (không còn thay đổi nào để bắt) nên quét luôn một lần */
  setTimeout(bqScan,0);
  let t=0;new MutationObserver(()=>{clearTimeout(t);t=setTimeout(bqScan,80)}).observe(document.documentElement,{childList:true,subtree:true});
  /* web vận hành lúc tải đầu có lúc không báo thay đổi: quét nhẹ mỗi 1,5 giây cho chắc (chỉ đọc, dòng đã gắn thì bỏ qua) */
  setInterval(()=>{if(!document.hidden)bqScan()},1500);
  document.addEventListener("click",e=>{if(!e.target.closest("#bq-m,.bq-b"))bqCloseMenu()});
  addEventListener("scroll",bqCloseMenu,true)})();
