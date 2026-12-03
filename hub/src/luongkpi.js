/* =====================================================================
   SỐ KPI THÁNG (CEO duyệt demo 03/12). Web kéo số / trưởng phòng gửi theo báo cáo → HCNS xác nhận → chốt số →
   thưởng tự vào Bảng lương. Chỉ số cần có lấy từ công thức của người đã được duyệt bậc. Không qua bước kế toán.
   Quỹ thưởng chung (doanh thu công ty, hệ số đánh giá) chưa chốt cách làm nên chưa hỏi số ở đây.
   ===================================================================== */
const LCK={nhap:{}};
const LCK_TEN={dtg:"Doanh thu đã gửi hàng (trước hoàn, không tính đơn hủy)",dth:"Doanh thu hoàn",cpqc:"Chi phí quảng cáo trước thuế",ds:"Doanh số thực (đã trừ hoàn, hủy)"};
const lcKpiThang=thang=>{const d=LC.d;if(!d)return null;return ((d.full?d.kpi:d.nhom&&d.nhom.kpi)||{})[thang]||null};
const lcKpiChot=thang=>!!(lcKpiThang(thang)||{}).chot;
function lcKpiNguoi(thang){
  if(lcSan())return D().staff.filter(x=>x.tt!=="Đã nghỉ").map(x=>{const ap=lcAp(x.ma,thang);return ap?{ma:x.ma,ten:x.ten,vt:ap.g.vt,cfg:ap.cfg}:null}).filter(Boolean);
  const n=LC.d&&LC.d.nhom;if(!n)return [];const b=LC_hieuLuc(n.ban,thang);if(!b)return [];
  return n.staff.map(x=>{const g=n.gan.filter(g=>g.ma===x.ma&&g.tu<=thang).sort((a,c)=>a.tu.localeCompare(c.tu)).pop();return g&&g.vt&&LC_vt(b.cfg,g.vt)?{ma:x.ma,ten:x.ten,vt:g.vt,cfg:b.cfg}:null}).filter(Boolean)}
function lcKpiCan(thang){
  return lcKpiNguoi(thang).flatMap(p=>{const v=LC_vtNguoi(p.cfg,p.vt,p.ma);let m=lcCanVT(p.cfg,v).filter(k=>k!=="dg"&&k!=="dtct"&&(LC_NHAP.includes(k)||k.startsWith("okr_")||(p.cfg.CS||[]).some(c=>c.ma===k)));
    if(m.includes("qc"))m=["dtg","dth","cpqc"].concat(m.filter(k=>k!=="ds"&&k!=="qc"));
    return m.map(k=>({ma:p.ma,ten:p.ten,vt:p.vt,k,key:p.ma+"|"+k,nhan:LCK_TEN[k]||lcNhanO(p.cfg,k),web:k==="video"}))})}
function lcKpiNote(thang){
  if((HRD().payroll||{})[thang])return "";const L=lcKpiCan(thang);if(!L.length)return "";const t=lcKpiThang(thang),ok=L.filter(r=>t&&t.o[r.key]&&t.o[r.key].st==="ok").length;
  return `<p class="note${lcKpiChot(thang)?"":" warn"}">Số KPI tháng: ${lcKpiChot(thang)?"đã chốt, thưởng KPI đã vào lương.":`chưa chốt (đã xác nhận ${ok}/${L.length}), thưởng KPI chưa vào lương.`} <button class="btn sm" data-go="lc_kpi">Mở Số KPI tháng</button></p>`}
function pLcKpi(m){
  HRM=hrmFromPeriod();const thang=HRM,tieu=H("Số KPI tháng",`Kỳ ${lcTh(thang)} · HCNS xác nhận rồi chốt, thưởng tự vào Bảng lương`);
  if(!LC.d&&!LC.err){m.innerHTML=tieu+`<section class="card"><p class="empty">Đang tải…</p></section>`;lcLoad().then(()=>{if(PAGE==="lc_kpi")renderMain()});return}
  if(!LC.d){m.innerHTML=tieu+`<section class="card"><p class="empty">${esc(LC.err)}</p></section>`;return}
  if(Date.now()-LC.at>30000)lcLoad(true).then(()=>{if(PAGE==="lc_kpi"&&!svTyping())renderMain()});
  const hr=lcSan(),t=lcKpiThang(thang),o=k=>t&&t.o[k],chot=lcKpiChot(thang),kyChot=hr&&!!(HRD().payroll||{})[thang],khoa=chot||kyChot,L=lcKpiCan(thang);
  if(!L.length){m.innerHTML=tieu+`<section class="card"><p class="empty">Chưa có ai cần số KPI trong kỳ này.</p><p class="hint">Danh sách tự hiện khi bộ cài đặt lương được CEO duyệt và từng người được duyệt bậc, vị trí có thưởng theo chỉ số.</p>${hr?`<div class="acts"><button class="btn" data-go="hr_cdl">Cài đặt lương</button><button class="btn" data-go="hr_nv">Xếp bậc</button></div>`:""}</section>`;return}
  const cho=L.filter(r=>o(r.key)&&o(r.key).st==="cho"),du=L.every(r=>o(r.key)&&o(r.key).st==="ok"),coWeb=L.some(r=>r.web&&!(o(r.key)&&o(r.key).st==="ok"));
  const nut=kyChot?pill("Kỳ lương đã chốt","gry"):chot?pill("Đã chốt số","grn")+(hr?` <button class="btn" id="lck-mo">Mở lại số</button>`:""):`${hr&&coWeb?`<button class="btn" id="lck-keo">Kéo số video win</button>`:""}<button class="btn${hr?"":" pri"}" id="lck-gui">${hr?"Lưu số đã nhập":"Gửi HCNS"}</button>${hr?`<button class="btn" id="lck-all" ${cho.length?"":"disabled"}>Xác nhận ${cho.length} số đang chờ</button><button class="btn${du?" pri":""}" id="lck-chot" ${du?"":"disabled title=\"Còn số chưa có hoặc chưa xác nhận\""}>Chốt số tháng</button>`:""}`;
  const ST={cho:["Chờ HCNS xác nhận","amb"],tra:["Bị trả lại","red"],ok:["Đã xác nhận","grn"]},so=v=>String(v).includes(".")?String(v).replace(".",","):nf(v);
  let truoc="";const rows=L.map(r=>{const x=o(r.key),dau=r.ma!==truoc;truoc=r.ma;const nhap=!khoa&&!(x&&x.st==="ok")&&!(x&&x.st==="cho"),v=LCK.nhap[thang+"|"+r.key];
    const o1=nhap?`<input type="number" step="any" min="0" class="num" data-lck-so="${thang}|${r.key}" value="${v??(x?x.v:"")}" placeholder="nhập số">`:x?`<b>${so(x.v)}</b>`:"—";
    const phu=x?[x.goc!=null?`trước khi sửa: ${so(x.goc)}`:"",x.ghi?esc(x.ghi):"",x.byName?esc(x.byName):""].filter(Boolean).join(" · "):"";
    const act=!hr||khoa||!x?"":x.st==="cho"?`<button class="btn sm pri" data-lck-v="ok" data-k="${r.key}">Xác nhận</button> <button class="btn sm" data-lck-v="sua" data-k="${r.key}">Sửa số</button> <button class="btn sm" data-lck-v="tra" data-k="${r.key}">Trả lại</button>`:x.st==="ok"?`<button class="btn sm" data-lck-v="bo" data-k="${r.key}">Bỏ xác nhận</button>`:"";
    return `<tr><td>${dau?`<b>${esc(r.ten)}</b><small>${esc(r.vt)}</small>`:""}</td><td>${esc(r.nhan)}<small>${r.web?"web kéo từ video của người làm":"nhập theo báo cáo"}</small></td><td class="n">${o1}${phu?`<div class="hint">${phu}</div>`:""}</td><td>${chot?pill("Đã chốt","grn"):x?pill(ST[x.st][0],ST[x.st][1]):pill("Chưa có số","gry")}</td><td>${act}</td></tr>`});
  const tinh=lcKpiNguoi(thang).map(p=>{const a=o(p.ma+"|dtg"),b=o(p.ma+"|dth"),c=o(p.ma+"|cpqc");return a&&b&&c&&a.v>0?`<li><b>${esc(p.ten)}</b>: doanh số thực ${nf(Math.max(0,a.v-b.v))} đ · chi phí quảng cáo ${String(Math.round(c.v/a.v*10000)/100).replace(".",",")}% trên doanh thu đã gửi</li>`:""}).join("");
  m.innerHTML=tieu+`<div class="filters"><span class="sp"></span>${nut}</div><section class="card flush"><div class="tbl"><table><thead><tr><th>Người</th><th>Chỉ số</th><th class="n">Số</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table></div></section>${tinh?`<section class="card"><div class="card-h"><h2>Web tính từ số đã nhập</h2></div><ul class="lc-ds">${tinh}</ul></section>`:""}${hr&&t&&t.nk.length?`<details class="hint"><summary>Nhật ký</summary>${t.nk.slice().reverse().map(x=>`<div>${esc(x)}</div>`).join("")}</details>`:""}`;
  const goi=(p,b,ok)=>lcViec(()=>lcGoi(p,b),ok),on=(id,f)=>{const e=$(id);if(e)e.onclick=f};
  m.querySelectorAll("[data-lck-so]").forEach(i=>i.oninput=()=>{LCK.nhap[i.dataset.lckSo]=i.value});
  on("#lck-keo",()=>{if(thang!==MONTH.key){toast("Web chỉ có số video của tháng đang chạy. Tháng khác nhập tay theo báo cáo.");return}
    const dong=L.filter(r=>r.web&&!(o(r.key)&&o(r.key).st==="ok")).map(r=>({ma:r.ma,k:r.k,v:lcVideoWin(r.ma,thang)}));goi("/kpi/gui",{thang,src:"web",dong},"Đã kéo số video win")});
  on("#lck-gui",()=>{const dong=[];L.forEach(r=>{const v=LCK.nhap[thang+"|"+r.key];if(v!=null&&v!==""&&!(o(r.key)&&o(r.key).st==="ok"))dong.push({ma:r.ma,k:r.k,v:Math.max(0,+v||0)})});
    if(!dong.length){toast("Chưa nhập số nào");return}
    lcAsk(`Gửi ${dong.length} số`,`<label class="field lc-rong">Số lấy theo báo cáo nào (tên báo cáo hoặc dán link)<input name="ghi" required maxlength="500"></label>`,async f=>{await lcGoi("/kpi/gui",{thang,src:"tay",ghi:f.ghi.trim(),dong});dong.forEach(r=>delete LCK.nhap[thang+"|"+r.ma+"|"+r.k])},"Gửi")});
  on("#lck-all",()=>goi("/kpi/xu-ly",{thang,viec:"ok",khoa:cho.map(r=>r.key)},"Đã xác nhận"));
  on("#lck-chot",()=>goi("/kpi/chot",{thang,can:L.map(r=>r.key)},"Đã chốt số tháng"));
  on("#lck-mo",()=>lcAsk("Mở lại số đã chốt",`<label class="field lc-rong">Vì sao mở lại<input name="ly" required></label>`,async f=>{await lcGoi("/kpi/chot",{thang,mo:true,ly:f.ly.trim()})},"Mở lại"));
  m.querySelectorAll("[data-lck-v]").forEach(b=>b.onclick=()=>{const viec=b.dataset.lckV,k=b.dataset.k;if(viec==="ok"||viec==="bo"){goi("/kpi/xu-ly",{thang,viec,khoa:[k]},"Đã lưu");return}
    lcAsk(viec==="sua"?"Sửa số":"Trả lại số",`${viec==="sua"?`<label class="field">Số đúng<input name="v" type="number" step="any" min="0" required></label>`:""}<label class="field lc-rong">Lý do<input name="ly" required></label>`,async f=>{await lcGoi("/kpi/xu-ly",{thang,viec,khoa:[k],ly:f.ly.trim(),v:viec==="sua"?+f.v:undefined})})})}
PAGES.lc_kpi=pLcKpi;
{const hr=MODULES.find(x=>x.k==="hr");if(hr){const g0=hr.groups;hr.groups=()=>g0().map(([g,its])=>{
  if(g==="Nhóm của tôi")return [g,its.concat([MI("lc_kpi","Số KPI tháng",u=>["lead","truongphong"].includes(u.role)&&!ccHr(u))])];
  const i=its.findIndex(x=>x[0]==="hr_bl");if(i<0)return [g,its];const a=its.slice();a.splice(i,0,MI("lc_kpi","Số KPI tháng",()=>hrOk()));return [g,a]})}}
