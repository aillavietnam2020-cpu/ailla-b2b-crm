/* =====================================================================
   PHIẾU CHI TỰ CHIA THEO QUY TẮC + SỬA PHIẾU ĐÃ DUYỆT (CEO duyệt bản xem thử 18/12/2026).
   - Quy tắc chia: fin.cpChia=[{id,ten,g,sx,tu}] — nhóm chi phí g, phần sx% vào "Sản xuất" (giá thành), còn lại "Chung".
     Chỉ CEO sửa. Chưa lưu gì thì dùng bản CEO chốt: G29 Thuê xưởng, điện nước xưởng 60/40 từ tháng 11/2026 (tháng 10 giữ 50/50 đã chốt).
   - Chia lúc phiếu vào sổ (Kế toán ghi thẳng hoặc duyệt): dòng gốc giữ id, thành phần Sản xuất; thêm một dòng phần Chung (chiaTu = id gốc).
     Phiếu có ngày trước tháng áp dụng thì không chia. Đổi quy tắc chỉ áp cho phiếu vào sổ sau đó.
   - Sửa phiếu đã duyệt (Kế toán trưởng 18/12: "sai thì còn sửa được, sửa thì gửi duyệt"): tạo bản sửa ở pcCho, cùng id,
     tình trạng "Chờ duyệt lại", giữ số cũ (cu). Dòng cũ vẫn ở sổ tới khi duyệt lại thì thay; trả lại thì sổ giữ nguyên số cũ.
     Tháng đã chốt phân bổ: chỉ Kế toán sửa được.
   ===================================================================== */
const SCC_MD=[{id:"md-g29",ten:"Thuê xưởng, điện nước xưởng",g:"G29",sx:60,tu:"2026-11"}];
const sccList=()=>{const L=(D().fin||{}).cpChia;return Array.isArray(L)?L:SCC_MD};
const sccOf=(g,d)=>sccList().find(q=>q&&q.g===g&&(!d||String(d).slice(0,7)>=String(q.tu||"")))||null;
const sccTien=(t,sx)=>{const a=Math.round((+t||0)*(+sx||0)/100);return [a,(+t||0)-a]};
const sccNhan=q=>q.sx+"/"+(100-q.sx);
/* Phiếu vào sổ (trong DB.mutate). Bản sửa của phiếu đã duyệt thì thay dòng cũ (và phần tự chia của nó). */
function sccVaoSo(dt,n){dt.fin=dt.fin||{};let L=dt.fin.nkc=dt.fin.nkc||[];
  if(n.suaCua){const old=L.find(x=>x.id===n.id);dt.fin.nkc=L=L.filter(x=>x.id!==n.id&&x.chiaTu!==n.id);
    n={...n,suaLs:((old&&old.suaLs)||[]).concat([{...(n.cu||{}),by:n.suaBy||"",at:n.suaAt||Date.now(),duyet:n.duyet||""}])};delete n.suaCua;delete n.cu}
  L.push(n);const q=sccOf(n.g,n.d);if(!q)return n;
  const [a,b]=sccTien(n.t,q.sx),gc=n.gc||"";n.chia={qt:q.ten,sx:q.sx,t0:+n.t||0,k0:n.k};n.t=a;n.k="Sản xuất";delete n.shop;
  n.gc="Tự chia "+sccNhan(q)+" theo quy tắc "+q.ten+": "+q.sx+"% vào giá thành sản xuất"+(gc?" · "+gc:"");
  if(b>0){const c={...n,id:uid("nk"),t:b,k:"Chung",chiaTu:n.id,gc:"Tự chia "+sccNhan(q)+" theo quy tắc "+q.ten+": "+(100-q.sx)+"% vào chi phí chung"+(gc?" · "+gc:"")};delete c.chia;delete c.suaLs;L.push(c)}
  return n}
/* Ô xem trước trên form Ghi phiếu chi: nhóm có quy tắc thì ẩn "Bổ vào", hiện số chia. */
function sccForm(){const g=document.getElementById("scf-g"),k=document.getElementById("scf-k");if(!g||!k)return;
  const lab=k.closest("label"),box=document.createElement("div");box.id="scf-chia";box.className="note";box.hidden=true;(lab.parentNode).insertAdjacentElement("afterend",box);
  const ve=()=>{const q=sccOf(g.value,(document.getElementById("scf-d")||{}).value),t=+(document.getElementById("scf-t")||{}).value||0;lab.hidden=!!q;box.hidden=!q;if(!q)return;k.value="Chung";
    const [a,b]=sccTien(t,q.sx);box.innerHTML=`Nhóm này <b>web tự chia</b> theo quy tắc "${esc(q.ten)}", không cần chọn nơi chịu: <b>${q.sx}%</b> giá thành sản xuất${t?" = "+scNf(a)+" đ":""} · <b>${100-q.sx}%</b> chi phí chung${t?" = "+scNf(b)+" đ":""}. Chia lúc phiếu vào sổ.`};
  ["scf-g","scf-t","scf-d","scf-dg"].forEach(id=>{const e=document.getElementById(id);if(e){e.addEventListener("change",ve);e.addEventListener("input",ve)}});ve()}
/* Phiếu đã vào sổ: ai được bấm Sửa (gửi duyệt lại). */
function sccGoc(x){const N=(scFin().nkc)||[];return x&&x.chiaTu?N.find(y=>y.id===x.chiaTu)||null:x}
function sccSuaDuoc(p){if(!p||p.src!=="phieu"||p.tachGoc||p.tach)return "";if(!(scCanDuyet()||p.by===ME.name))return "";
  const ym=String(p.d||"").slice(0,7);if(((scFin().pbchot||{})[ym]||[]).length&&!scCanDuyet())return "chot";return "ok"}
function sccSua(id){const p=((scFin().nkc)||[]).find(y=>y.id===id);if(!p)return;const cho=scCho().find(y=>y.id===id);if(cho){closeDrawer();scPhieu(cho,true);return}
  const cu={t:p.chia?p.chia.t0:p.t,dg:p.dg,g:p.g,k:p.chia?p.chia.k0:p.k,d:p.d},bs={...p,t:cu.t,k:cu.k,st:"Chờ duyệt lại",suaCua:1,cu,suaBy:ME.name,suaAt:Date.now()};
  ["chia","duyet","duyetAt","ceoCho","ktDuyet","ktAt"].forEach(f=>delete bs[f]);if(p.chia)bs.gc=String(p.gc||"").replace(/^Tự chia [^·]*(· )?/,"");
  DB.mutate(ME.name,"mở sửa phiếu chi đã duyệt "+(p.ct||""),dt=>{if((dt.pcCho||[]).some(y=>y.id===id))return;(dt.pcCho=dt.pcCho||[]).push(bs)});
  closeDrawer();toast("Đang sửa "+(p.ct||"")+": lưu sửa xong phiếu chờ Kế toán duyệt lại. Số cũ vẫn trong sổ tới khi duyệt.");scPhieu(scCho().find(y=>y.id===id)||bs,true)}
/* Gắn vào cửa sổ phiếu: ghi chú tự chia / số cũ, nút Sửa. */
function sccPhieuHook(x,cho){const cf=document.getElementById("scp-cf");if(!cf)return;const L=[];
  if(cho&&x.suaCua&&x.cu)L.push(`<div class="note">Bản sửa của phiếu đã duyệt, chờ duyệt lại. Trước khi sửa: <s>${scNf(x.cu.t)} đ</s> · ${esc(x.cu.dg||"")} · ${esc(scG(x.cu.g).n)}. Duyệt thì sổ thay bằng số mới; trả lại thì sổ giữ số cũ.</div>`);
  if(cho){const q=sccOf(x.g,x.d);if(q){const [a,b]=sccTien(x.t,q.sx);L.push(`<div class="note">Nhóm này web tự chia khi vào sổ: ${q.sx}% giá thành sản xuất ${scNf(a)} đ · ${100-q.sx}% chi phí chung ${scNf(b)} đ (quy tắc "${esc(q.ten)}").</div>`)}}
  else{const p=sccGoc(x);if(p&&p.chia)L.push(`<div class="note">Phiếu gốc ${scNf(p.chia.t0)} đ, web đã tự chia ${p.chia.sx}/${100-p.chia.sx} theo quy tắc "${esc(p.chia.qt)}".</div>`);
    if(p&&p.suaLs&&p.suaLs.length)L.push(`<div class="hint">Đã sửa ${p.suaLs.length} lần: ${p.suaLs.map(s=>esc(s.by||"")+" "+new Date(s.at).toLocaleDateString("vi-VN")+" (trước: "+scNf(s.t)+" đ)").join("; ")}</div>`);
    const ok=sccSuaDuoc(p);if(ok==="ok")L.push(`<p><button type="button" class="btn" id="scc-sua">${scCho().some(y=>y.id===p.id)?"Mở bản sửa đang chờ duyệt":"Sửa (gửi duyệt lại)"}</button></p>`);
    else if(ok==="chot")L.push(`<div class="hint">Tháng ${esc(String(p.d).slice(5,7))} đã chốt phân bổ: muốn sửa thì nhờ Kế toán.</div>`);
    if(L.length&&p){cf.insertAdjacentHTML("beforebegin",L.join(""));const b=document.getElementById("scc-sua");if(b)b.onclick=()=>sccSua(p.id);return}}
  if(L.length)cf.insertAdjacentHTML("beforebegin",L.join(""))}
/* Người không xem được sổ: thêm danh sách phiếu mình đã được duyệt trong kỳ, bấm mở để Sửa. */
function sccMineDaDuyet(){const L=((scFin().nkc)||[]).filter(x=>x.by===ME.name&&x.src==="phieu"&&!x.chiaTu&&scInP(x)).sort((a,b)=>String(b.d).localeCompare(a.d));if(!L.length)return "";
  return `<section class="card flush" style="margin-top:12px"><div class="sch pad"><h2>Phiếu chi đã duyệt trong kỳ</h2><span class="hint">bấm vào phiếu để xem, nhập sai thì bấm Sửa (gửi duyệt lại)</span></div><div class="tbl"><table><thead><tr><th>Ngày</th><th>Số phiếu</th><th>Nội dung</th><th class="n">Số tiền</th><th>Nhóm</th></tr></thead><tbody>${L.map(x=>`<tr data-sccmo="${esc(x.id)}" style="cursor:pointer"><td>${scDd(x.d)}</td><td class="mono">${esc(x.ct||"")}</td><td>${esc(x.dg)}</td><td class="n">${scNf(x.chia?x.chia.t0:x.t)}</td><td>${esc(scG(x.g).n)}${x.chia?` <span class="hint">· tự chia ${x.chia.sx}/${100-x.chia.sx}</span>`:""}</td></tr>`).join("")}</tbody></table></div></section>`}
/* Bảng quy tắc chia (tab Phân bổ › Quy tắc phân bổ): ai xem sổ cũng thấy, chỉ CEO sửa. */
function sccQTHtml(){const ceo=typeof scIsCeo==="function"&&scIsCeo(),L=sccList(),gOpt=g=>scDM().map(x=>`<option value="${x.g}"${x.g===g?" selected":""}>${x.g} · ${esc(x.n)}</option>`).join("");
  return `<section class="card pad" id="scc-qt" style="margin-top:12px"><div class="sch"><h2>Quy tắc tự chia phiếu chi</h2><span class="hint">${ceo?"chỉ CEO sửa":"chỉ CEO sửa, Kế toán xem"} · phiếu thuộc nhóm có quy tắc thì web tự chia khi vào sổ · đổi tỉ lệ chỉ áp cho phiếu vào sổ sau đó</span></div>
   <div class="tbl"><table><thead><tr><th>Tên quy tắc</th><th>Nhóm chi phí</th><th class="n">% giá thành sản xuất</th><th class="n">% chi phí chung</th><th>Từ tháng</th>${ceo?"<th></th>":""}</tr></thead><tbody>${L.map((q,i)=>ceo?`<tr data-sccq="${i}"><td><input data-f="ten" value="${esc(q.ten)}" style="width:100%"></td><td><select data-f="g">${gOpt(q.g)}</select></td><td class="n"><input data-f="sx" type="number" min="0" max="100" value="${q.sx}" style="width:70px"></td><td class="n">${100-q.sx}</td><td><input data-f="tu" type="month" value="${esc(q.tu)}"></td><td><button type="button" class="lnk" data-sccx="${i}">Bỏ</button></td></tr>`
     :`<tr><td><b>${esc(q.ten)}</b></td><td>${esc(q.g+" · "+scG(q.g).n)}</td><td class="n">${q.sx}%</td><td class="n">${100-q.sx}%</td><td>${esc(String(q.tu).slice(5)+"/"+String(q.tu).slice(0,4))}</td></tr>`).join("")||`<tr><td colspan="6" class="hint">Chưa có quy tắc nào.</td></tr>`}</tbody></table></div>
   ${ceo?`<p style="display:flex;gap:8px;margin-top:10px"><button type="button" class="btn" id="scc-them">＋ Thêm quy tắc chia</button><button type="button" class="btn pri" id="scc-luu">Lưu quy tắc</button></p>`:""}</section>`}
function sccQTLuu(L){DB.mutate(ME.name,"sửa quy tắc tự chia phiếu chi",dt=>{dt.fin=dt.fin||{};dt.fin.cpChia=L.map(q=>({...q,by:ME.name,at:Date.now()}))});toast("Đã lưu quy tắc chia");renderMain()}
function sccQTDoc(){return [...document.querySelectorAll("#scc-qt [data-sccq]")].map(tr=>{const L=sccList()[+tr.dataset.sccq]||{},v=f=>tr.querySelector(`[data-f="${f}"]`).value;return {id:L.id||uid("qc"),ten:v("ten").trim(),g:v("g"),sx:Math.max(0,Math.min(100,Math.round(+v("sx")||0))),tu:v("tu")}})}
document.addEventListener("click",e=>{const t=e.target;if(!t||!t.closest)return;
  const mo=t.closest("[data-sccmo]");if(mo){const r=((scFin().nkc)||[]).find(y=>y.id===mo.dataset.sccmo);if(r)scPhieu(r,false);return}
  if(t.closest("#scc-them")){const L=sccQTDoc();L.push({id:uid("qc"),ten:"Quy tắc mới",g:"G29",sx:60,tu:iso(new Date()).slice(0,7)});sccQTLuu(L);return}
  const x=t.closest("[data-sccx]");if(x){const L=sccQTDoc();const q=L[+x.dataset.sccx];if(q&&confirm("Bỏ quy tắc \""+q.ten+"\"? Phiếu đã vào sổ không đổi."))sccQTLuu(L.filter((_,i)=>i!==+x.dataset.sccx));return}
  if(t.closest("#scc-luu")){const L=sccQTDoc();if(L.some(q=>!q.ten||!q.tu)){toast("Ghi đủ tên quy tắc và tháng áp dụng");return}
    if(new Set(L.map(q=>q.g)).size<L.length){toast("Mỗi nhóm chi phí chỉ một quy tắc");return}
    if(confirm("Lưu quy tắc chia? Chỉ áp cho phiếu vào sổ từ giờ, phiếu cũ giữ nguyên."))sccQTLuu(L)}});
{const _m=scMine;scMine=function(){return _m()+sccMineDaDuyet()}}
{const _q=scQTtab;scQTtab=function(){return _q()+sccQTHtml()}}
