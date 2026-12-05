/* =====================================================================
   GIẢI TRÌNH & PHIẾU ĐIỀU CHỈNH CÔNG, KPI (CEO duyệt demo 05/12).
   Nhân viên xác nhận hoặc giải trình phiếu lương → HCNS trả lời hoặc lập phiếu → CEO / người được giao duyệt
   → chấm công chốt, KPI, phiếu lương tự đổi (máy chủ làm, routes/luongPhieu.ts). Đã trả lương thì khóa.
   ===================================================================== */
const PC={tab:"",loc:"",toi:null,toiAt:0,f:null};
const pcNgay=s=>s?s.slice(8,10)+"/"+s.slice(5,7):"";
const pcThang=k=>k.slice(5)+"/"+k.slice(0,4);
const pcSo=v=>{const n=Math.round((+v||0)*100)/100;return Number.isInteger(n)?nf(n):String(n).replace(".",",")};
const pcTen=ma=>(staffBy(ma)||{}).ten||ma;
const pcGt=()=>(lcSan()&&LC.d.gt)||[];
const pcDs=()=>(lcSan()&&LC.d.pdc)||[];
const pcDaChi=(ky,ma)=>((((HRD().payroll||{})[ky]||{}).chi||{}).list||{})[ma]?.st==="da";
const pcCho=(ky,ma)=>pcGt().some(g=>g.ky===ky&&g.ma===ma&&(g.st==="moi"||g.st==="lap"))||pcDs().some(p=>p.ky===ky&&p.st==="cho"&&p.dong.some(d=>d.ma===ma));
const pcDuocGiao=()=>lcSan()&&!!LC.d.duyetBac;
const pcDuyetDuoc=p=>lcCeo()||(pcDuocGiao()&&!p.dong.some(d=>d.ma===LC.d.maToi));
/* CEO chỉ bị nhắc phiếu cần chính CEO: chưa giao ai, hoặc phiếu có dòng lương của người được giao. */
const pcCanToi=p=>p.st==="cho"&&(lcCeo()?(!(LC.d.bacGiao||[]).length||p.dong.some(d=>LC.d.bacGiao.includes(d.ma))):pcDuyetDuoc(p));
const pcNhanChiSo=k=>{const cfg=lcGoc();return LCK_TEN[k]||lcNhanO(cfg,k)||k};
function pcDongChu(d){
  if(d.kieu==="them")return `Thêm ${pcSo(d.so)} công ngày ${pcNgay(d.ngay)}`;
  if(d.kieu==="bot")return `Bớt ${pcSo(d.so)} công ngày ${pcNgay(d.ngay)}`;
  if(d.kieu==="muon")return `Bỏ 1 lần đi muộn / về sớm ngày ${pcNgay(d.ngay)}`;
  if(d.kieu==="kpi")return `Tiền KPI nhập tay: ${d.cu!=null?nf(d.cu)+" → ":""}${nf(d.moi)}`;
  return `${pcNhanChiSo(d.code)}: ${d.cu!=null?pcSo(d.cu)+" → ":""}${pcSo(d.moi)}`}
const PC_COT=[["Ngày công","cong"],["Bữa ăn","bua"],["Lương theo công","lCong"],["Phụ cấp","pcT"],["Tăng ca","ot"],["KPI, thưởng","_kpi"],["Tổng thu nhập","tong"],["BHXH","bh"],["Thuế TNCN","thue"],["Thực lĩnh","thucLinh"]];
const pcGt1=(r,k)=>k==="_kpi"?(+r.kpi||0)+(+r.khac||0)+(+r.wb||0):+r[k]||0;
/* Số trước → sau. Phiếu lương đã chốt: lấy số đang ghi trên phiếu làm gốc, cộng đúng phần phiếu điều chỉnh làm đổi. */
function pcSau(h,k){const goc=h.goc!=null&&k==="thucLinh"?h.goc:pcGt1(h.truoc,k);return [goc,goc+pcGt1(h.sau,k)-pcGt1(h.truoc,k)]}
function pcBang(hang){
  if(!hang||!hang.length)return "";
  if(hang.length===1){const h=hang[0];const R=PC_COT.map(([t,k])=>{const [a,b]=pcSau(h,k);return {t,k,a,b}}).filter(x=>x.a!==x.b||x.k==="cong"||x.k==="thucLinh");
    return tbl(["Khoản","Trước","Sau"],R.map(x=>`<tr><td>${x.t}</td><td class="n">${pcSo(x.a)}</td><td class="n">${x.a!==x.b?`<b>${pcSo(x.b)}</b>`:pcSo(x.b)}</td></tr>`))}
  return tbl(["Nhân viên","Công trước","Công sau","Thực lĩnh trước","Thực lĩnh sau"],hang.map(h=>{const c=pcSau(h,"cong"),t=pcSau(h,"thucLinh");return `<tr><td><b>${esc(pcTen(h.ma))}</b></td><td class="n">${pcSo(c[0])}</td><td class="n"><b>${pcSo(c[1])}</b></td><td class="n">${nf(t[0])}</td><td class="n"><b>${nf(t[1])}</b></td></tr>`}))}

/* ---------- Tính thử: cho bảng lương tính lại một người như khi chưa chốt, trước và sau phiếu. Trả dữ liệu về như cũ. ---------- */
function pcTinhMoi(ky,ma,L){
  const h=HRD(),cu={p:h.payroll[ky],cc:h.cc[ky],th:h.thuong[ky],so:LC.d.so[ky]};
  const tra=(o,v)=>{if(v===undefined)delete o[ky];else o[ky]=v};
  try{
    delete h.payroll[ky];
    L.forEach(d=>{
      if(d.kieu==="kpi"){const t=(h.thuong[ky]||{})[ma];h.thuong[ky]=Object.assign({},h.thuong[ky],{[ma]:Object.assign({kpi:0,khac:0},t,{kpi:d.moi})})}
      else if(d.kieu==="kpiso"){const o=Object.assign({},(LC.d.so[ky]||{})[ma]);o[d.code]=d.moi;if(o.dtg!==undefined){o.ds=Math.max(0,o.dtg-(o.dth||0));if(o.dtg>0&&o.cpqc!==undefined)o.qc=Math.round(o.cpqc/o.dtg*10000)/100}LC.d.so[ky]=Object.assign({},LC.d.so[ky],{[ma]:o})}
      else{const c=Object.assign({},(h.cc[ky]||{})[ma]);if(d.kieu==="muon")c.muon=Math.max(0,(+c.muon||0)-1);else c.cong=Math.max(0,Math.round(((+c.cong||0)+(d.kieu==="them"?d.so:-d.so))*100)/100);h.cc[ky]=Object.assign({},h.cc[ky],{[ma]:c})}});
    return JSON.parse(JSON.stringify(calcRow(ma,ky)));
  }finally{tra(h.payroll,cu.p);tra(h.cc,cu.cc);tra(h.thuong,cu.th);tra(LC.d.so,cu.so)}}
function pcHang(ky,dong){
  return [...new Set(dong.map(d=>d.ma))].map(ma=>{const r=(((HRD().payroll||{})[ky]||{}).rows||[]).find(x=>x.ma===ma);
    return {ma,goc:r?+r.thucLinh||0:null,truoc:pcTinhMoi(ky,ma,[]),sau:pcTinhMoi(ky,ma,dong.filter(d=>d.ma===ma))}})}
async function pcChuanBi(ky){await lcLoad(true);if(!lcSan())throw new Error(LC.err||"Chưa tải được dữ liệu lương");if(typeof ccLuongLoad==="function")await ccLuongLoad(ky);if(typeof ntsLoad==="function"&&typeof NTS!=="undefined"&&!NTS.d)await ntsLoad()}
/* Máy chủ vừa đổi số: tải lại bản mới cho màn hình đang mở. */
async function pcTaiLai(){try{if(!SV.busy&&!SV.pending.length){const st=await svApi("/api/hub/state");DB.data=ensureShape(st.data);if(DB.data.sx)delete DB.data.sx;SV.version=st.version;SV.hrOk=!!st.hr_ok}}catch(e){}renderMain()}

/* ---------- Lập phiếu ---------- */
async function pcLap(ky,o){
  try{await pcChuanBi(ky)}catch(e){toast(e.message);return}
  const C=HRD().cc[ky]||{},P=(HRD().payroll||{})[ky];
  const nguoi=D().staff.filter(x=>x.tt!=="Đã nghỉ"&&(C[x.ma]||((P&&P.rows)||[]).some(r=>r.ma===x.ma))&&!pcDaChi(ky,x.ma));
  if(!nguoi.length){toast(`Tháng ${pcThang(ky)} chưa có ai chốt công, hoặc tất cả đã trả lương`);return}
  const g=o.gt?pcGt().find(x=>x.id===o.gt):null,ma=o.ma||(g&&g.ma)||nguoi[0].ma;
  if(!nguoi.some(x=>x.ma===ma)){toast(`${pcTen(ma)}: tháng ${pcThang(ky)} đã trả lương hoặc chưa chốt công`);return}
  const loai=g&&g.loai==="kpi"?"kpi":"cong";
  PC.f={ky,nhieu:!!o.nhieu,nguoi,ma,loai,gt:o.gt||"",dong:[pcDongMoi(loai,ky,g&&g.ngay)],ly:g?"Theo giải trình: "+g.noi:"",ngay:[],so:1,chon:{}};
  crmModal(o.nhieu?`Máy hỏng: chỉnh công nhiều người, tháng ${pcThang(ky)}`:`Lập phiếu điều chỉnh, tháng ${pcThang(ky)}`,`<div id="pc-f"></div>`,true);pcVe()}
const pcDongMoi=(loai,ky,ngay)=>loai==="kpi"?{kieu:"kpi",code:"",ngay:"",so:1,moi:""}:{kieu:"them",code:"",ngay:ngay||"",so:1,moi:0};
function pcChiSo(ky,ma){const o=((LC.d.so||{})[ky]||{})[ma]||{};return Object.keys(o).filter(k=>!(o.dtg!==undefined&&(k==="ds"||k==="qc")))}
function pcDongGui(){
  const F=PC.f;
  if(F.nhieu){const L=[];Object.keys(F.chon).filter(m=>F.chon[m]).forEach(ma=>F.ngay.forEach(n=>L.push({ma,kieu:"them",ngay:n,so:F.so,code:"",moi:0})));return L}
  return F.dong.filter(d=>d.kieu==="kpi"||d.kieu==="kpiso"?d.moi!==""&&(d.kieu==="kpi"||d.code):d.ngay).map(d=>({ma:F.ma,kieu:d.kieu,ngay:d.ngay,so:d.so,code:d.code,moi:+d.moi||0}))}
function pcVe(){
  const F=PC.f,el=$("#pc-f");if(!el)return;
  const dMin=F.ky+"-01",dMax=F.ky+"-"+String(new Date(+F.ky.slice(0,4),+F.ky.slice(5),0).getDate()).padStart(2,"0");
  const C=HRD().cc[F.ky]||{};
  let than="";
  if(F.nhieu){
    const co=F.nguoi.filter(x=>C[x.ma]);
    than=`<div class="lc-row"><label class="field">Ngày máy hỏng<input type="date" id="pc-n" min="${dMin}" max="${dMax}"></label><button type="button" class="btn sm" id="pc-nthem">+ Thêm ngày</button><label class="field">Cộng mỗi ngày<select id="pc-so"><option value="1"${F.so===1?" selected":""}>1 công</option><option value="0.5"${F.so===0.5?" selected":""}>0,5 công</option></select></label></div>
    <div class="lc-row">${F.ngay.map(n=>`<button type="button" class="btn sm" data-pcxng="${n}">${pcNgay(n)} ✕</button>`).join("")||`<span class="hint">Chưa chọn ngày nào</span>`}</div>
    <div class="lc-row"><b>Cộng cho</b><button type="button" class="btn sm" id="pc-all">Chọn tất cả</button></div>
    ${tbl(["Chọn","Nhân viên","Công đang chốt"],co.map(x=>`<tr><td><input type="checkbox" class="lc-o" data-pcc="${x.ma}"${F.chon[x.ma]?" checked":""}${pcDs().some(p=>p.ky===F.ky&&p.st==="cho"&&p.dong.some(d=>d.ma===x.ma))?" disabled":""}></td><td><b>${esc(x.ten)}</b></td><td class="n">${pcSo(C[x.ma].cong)}</td></tr>`))}
    <p class="hint">Chỉ tick người thật sự đi làm các ngày đó mà bảng chốt công chưa tính.</p>`}
  else{
    const kpi=F.loai==="kpi",cs=pcChiSo(F.ky,F.ma);
    than=`<div class="lc-row"><label class="field">Nhân viên<select id="pc-ma"${F.gt?" disabled":""}>${F.nguoi.map(x=>`<option value="${x.ma}"${x.ma===F.ma?" selected":""}>${esc(x.ten)}</option>`).join("")}</select></label><label class="field">Chỉnh<select id="pc-loai"><option value="cong"${kpi?"":" selected"}>Công</option><option value="kpi"${kpi?" selected":""}>KPI</option></select></label></div>
    ${!kpi&&!C[F.ma]?`<p class="note warn">${esc(pcTen(F.ma))} chưa có dòng chốt công tháng này.</p>`:""}
    ${F.dong.map((d,i)=>`<div class="lc-ctc"><div class="lc-row">${kpi?`<label class="field">Sửa số nào<select data-pcd="${i}" data-f="kieu"><option value="kpi"${d.kieu==="kpi"?" selected":""}>Tiền KPI nhập tay</option>${cs.length?`<option value="kpiso"${d.kieu==="kpiso"?" selected":""}>Chỉ số KPI đã chốt</option>`:""}</select></label>${d.kieu==="kpiso"?`<label class="field">Chỉ số<select data-pcd="${i}" data-f="code"><option value="">Chọn chỉ số</option>${cs.map(k=>`<option value="${k}"${d.code===k?" selected":""}>${esc(pcNhanChiSo(k))} (đang ${pcSo(LC.d.so[F.ky][F.ma][k])})</option>`).join("")}</select></label>`:`<span class="hint">đang ${nf(((HRD().thuong[F.ky]||{})[F.ma]||{}).kpi||0)}</span>`}<label class="field">Số đúng<input type="number" min="0" step="any" data-pcd="${i}" data-f="moi" value="${d.moi}"></label>`
      :`<label class="field">Việc<select data-pcd="${i}" data-f="kieu"><option value="them"${d.kieu==="them"?" selected":""}>Thêm công</option><option value="bot"${d.kieu==="bot"?" selected":""}>Bớt công</option><option value="muon"${d.kieu==="muon"?" selected":""}>Bỏ 1 lần đi muộn / về sớm</option></select></label><label class="field">Ngày<input type="date" min="${dMin}" max="${dMax}" data-pcd="${i}" data-f="ngay" value="${d.ngay}"></label>${d.kieu==="muon"?"":`<label class="field">Số công<select data-pcd="${i}" data-f="so"><option value="1"${d.so===1?" selected":""}>1</option><option value="0.5"${d.so===0.5?" selected":""}>0,5</option></select></label>`}`}${F.dong.length>1?`<button type="button" class="btn sm" data-pcxd="${i}">Bỏ dòng</button>`:""}</div></div>`).join("")}
    <div><button type="button" class="btn sm" id="pc-them">+ Thêm dòng</button></div>`}
  el.innerHTML=`<form class="lc-f" id="pc-form">${than}<label class="field">Lý do<textarea id="pc-ly" rows="2" maxlength="600" required>${esc(F.ly)}</textarea></label><div id="pc-xem"></div><div class="lc-err" id="pc-err" role="alert"></div><div class="acts"><button type="button" class="btn" id="pc-huy">Hủy</button><button class="btn pri" id="pc-ok">Gửi duyệt</button></div></form>`;
  const on=(q,ev,f)=>el.querySelectorAll(q).forEach(x=>x[ev]=()=>f(x));
  on("#pc-ma","onchange",x=>{F.ma=x.value;F.dong=[pcDongMoi(F.loai,F.ky)];pcVe()});
  on("#pc-loai","onchange",x=>{F.loai=x.value;F.dong=[pcDongMoi(F.loai,F.ky)];pcVe()});
  on("[data-pcd]","onchange",x=>{const d=F.dong[+x.dataset.pcd],f=x.dataset.f;d[f]=f==="so"?+x.value:x.value;if(f==="kieu"){d.code="";if(F.loai==="kpi")d.moi=""}if(f==="kieu"||f==="code")pcVe();else pcXem()});
  on("[data-pcxd]","onclick",x=>{F.dong.splice(+x.dataset.pcxd,1);pcVe()});
  on("#pc-them","onclick",()=>{F.dong.push(pcDongMoi(F.loai,F.ky));pcVe()});
  on("#pc-nthem","onclick",()=>{const v=$("#pc-n").value;if(v&&v.startsWith(F.ky)&&!F.ngay.includes(v))F.ngay.push(v);F.ngay.sort();pcVe()});
  on("#pc-n","onchange",x=>{if(x.value&&x.value.startsWith(F.ky)&&!F.ngay.includes(x.value)){F.ngay.push(x.value);F.ngay.sort();pcVe()}});
  on("[data-pcxng]","onclick",x=>{F.ngay=F.ngay.filter(n=>n!==x.dataset.pcxng);pcVe()});
  on("#pc-so","onchange",x=>{F.so=+x.value;pcXem()});
  on("[data-pcc]","onchange",x=>{F.chon[x.dataset.pcc]=x.checked;pcXem()});
  on("#pc-all","onclick",()=>{el.querySelectorAll("[data-pcc]:not(:disabled)").forEach(x=>F.chon[x.dataset.pcc]=true);pcVe()});
  $("#pc-ly").oninput=e=>{F.ly=e.target.value};
  $("#pc-huy").onclick=closeCM;
  $("#pc-form").onsubmit=async e=>{e.preventDefault();const dong=pcDongGui();
    if(!dong.length){$("#pc-err").textContent=F.nhieu?"Chọn ngày và tick người cần cộng":"Điền đủ dòng điều chỉnh (ngày hoặc số đúng)";return}
    if(!F.ly.trim()){$("#pc-err").textContent="Ghi lý do điều chỉnh";return}
    const b=$("#pc-ok");b.disabled=true;
    try{await lcGoi("/pdc",{ky:F.ky,ly:F.ly.trim(),gt:F.gt,dong,hang:pcHang(F.ky,dong)});closeCM();toast("Đã lập phiếu, chờ duyệt");PC.tab="pdc";renderMain()}catch(x){$("#pc-err").textContent=x.message;b.disabled=false}};
  pcXem()}
function pcXem(){const el=$("#pc-xem");if(!el)return;const L=pcDongGui();if(!L.length){el.innerHTML="";return}
  try{el.innerHTML=`<b>Số sẽ đổi khi được duyệt</b>${pcBang(pcHang(PC.f.ky,L))}`}catch(e){el.innerHTML=`<p class="note warn">Chưa tính thử được: ${esc(e.message)}</p>`}}

/* ---------- Xử lý ---------- */
async function pcXuLy(id,viec,ly){await lcGoi("/pdc/xu-ly",{id,viec,ly:ly||""});if(viec==="duyet"){toast("Đã duyệt, số công / KPI / phiếu lương đã đổi theo phiếu");await pcTaiLai()}else{toast(viec==="tra"?"Đã trả lại phiếu":"Đã rút phiếu");renderMain()}}
const PC_ST={cho:["Chờ duyệt","amb"],ok:["Đã duyệt, số đã đổi","grn"],tra:["Bị trả lại","red"],rut:["Đã rút","gry"]};
const PC_GT={moi:["Chờ xử lý","amb"],lap:["Đã lập phiếu, chờ duyệt","blu"],xong:["Đã chỉnh","grn"],khong:["Không chỉnh","gry"]};
function pcThe(p){
  const mas=[...new Set(p.dong.map(d=>d.ma))],cho=p.st==="cho";
  const nut=!cho?"":`${p.by===LC.d.me||lcCeo()?`<button class="btn sm" data-pcv="${p.id}|rut">Rút phiếu</button>`:""}${pcDuyetDuoc(p)?`<button class="btn sm" data-pcv="${p.id}|tra">Trả lại</button><button class="btn sm pri" data-pcv="${p.id}|duyet">Duyệt</button>`:""}`;
  return `<div class="lc-ctc"><div class="lc-row"><b>Phiếu số ${p.so} · ${esc(p.loai)} · tháng ${pcThang(p.ky)}</b>${pill(PC_ST[p.st][0],PC_ST[p.st][1])}<span class="sp"></span>${nut}</div>
  <div class="hint">Lập: ${esc(p.byName)} · ${npDm(p.at.slice(0,10))}${p.duyetName?` · ${p.st==="ok"?"Duyệt":p.st==="tra"?"Trả lại":"Rút"}: ${esc(p.duyetName)} · ${npDm(p.duyetAt.slice(0,10))}`:""}</div>
  <div>Lý do: ${esc(p.ly)}</div>${p.st==="tra"&&p.tra?`<div class="t-red">Vì sao trả lại: ${esc(p.tra)}</div>`:""}
  <details${cho?" open":""}><summary>${mas.length===1?esc(pcTen(mas[0])):mas.length+" người"}: ${p.dong.length} dòng điều chỉnh</summary>${tbl(["Nhân viên","Nội dung chỉnh"],p.dong.map(d=>`<tr><td>${esc(pcTen(d.ma))}</td><td>${esc(pcDongChu(d))}</td></tr>`))}${pcBang(p.hang)}</details>
  ${cho&&pcDuocGiao()&&!pcDuyetDuoc(p)?`<div class="hint">Phiếu có dòng lương của bạn, CEO duyệt.</div>`:""}</div>`}
function pcBind(m){
  m.querySelectorAll("[data-pcv]").forEach(b=>b.onclick=async()=>{const [id,viec]=b.dataset.pcv.split("|"),p=pcDs().find(x=>x.id===id);if(!p)return;
    if(viec==="tra"){lcAsk(`Trả lại phiếu số ${p.so}`,`<label class="field lc-rong">Vì sao trả lại<input name="ly" required></label>`,async f=>{await pcXuLy(id,viec,f.ly.trim())},"Trả lại");return}
    if(!confirm(viec==="duyet"?`Duyệt phiếu số ${p.so}? Số công / KPI và phiếu lương tháng ${pcThang(p.ky)} đổi ngay theo phiếu.`:`Rút phiếu số ${p.so}?`))return;
    b.disabled=true;try{await pcXuLy(id,viec)}catch(e){toast(e.message);b.disabled=false}});
  m.querySelectorAll("[data-pclap]").forEach(b=>b.onclick=()=>{const [ky,ma,gt]=b.dataset.pclap.split("|");pcLap(ky,{ma,gt})});
  m.querySelectorAll("[data-pcnhieu]").forEach(b=>b.onclick=()=>pcLap(b.dataset.pcnhieu,{nhieu:true}));
  m.querySelectorAll("[data-pckhong]").forEach(b=>b.onclick=()=>{const g=pcGt().find(x=>x.id===b.dataset.pckhong);lcAsk("Không chỉnh, trả lời nhân viên",`<p class="lc-rong">${esc(pcTen(g.ma))}: ${esc(g.noi)}</p><label class="field lc-rong">Trả lời<input name="tl" required maxlength="600"></label>`,async f=>{await lcGoi("/pl/gt-khong",{id:g.id,tl:f.tl.trim()});toast("Đã trả lời nhân viên")},"Gửi trả lời")})}

/* ---------- Trang HCNS, người duyệt: Giải trình & phiếu chỉnh (nơi lưu trữ) ---------- */
function pPcHr(m){
  HRM=hrmFromPeriod();const tieu=H("Giải trình & phiếu chỉnh","Công và KPI sau khi phát phiếu lương: giải trình, phiếu điều chỉnh, lưu trữ");
  if(!HRD().loaded){m.innerHTML=tieu+hrEmpty();return}
  if(!lcSan()){m.innerHTML=tieu+`<section class="card"><p class="empty">${esc(LC.err||"Đang tải…")}</p></section>`;lcLoad(!!LC.err&&Date.now()-LC.at>5000).then(()=>{if(PAGE==="hr_pdc"&&lcSan())renderMain()});return}
  if(Date.now()-LC.at>30000)lcLoad(true).then(()=>{if(PAGE==="hr_pdc"&&!svTyping())renderMain()});
  const G=pcGt().slice().reverse(),Ds=pcDs().slice().reverse(),moi=G.filter(g=>g.st==="moi").length,cho=Ds.filter(p=>p.st==="cho").length,tab=PC.tab||(!moi&&cho?"pdc":"gt");
  const tabs=`<div class="filters"><button class="btn sm${tab==="gt"?" pri":""}" data-pct="gt">Giải trình <b>${moi}</b></button><button class="btn sm${tab==="pdc"?" pri":""}" data-pct="pdc">Phiếu điều chỉnh <b>${cho}</b></button><span class="sp"></span><button class="btn" data-pclap="${HRM}||">+ Lập phiếu chỉnh tháng ${pcThang(HRM)}</button><button class="btn" data-pcnhieu="${HRM}">Máy hỏng: chỉnh công nhiều người</button></div>`;
  let than;
  if(tab==="gt")than=`<section class="card flush">${G.length?tbl(["Nhân viên","Tháng","Về","Nội dung","Trạng thái",""],G.map(g=>`<tr><td><b>${esc(pcTen(g.ma))}</b></td><td>${pcThang(g.ky)}</td><td>${g.loai==="kpi"?"KPI":"Công"}${g.ngay?" · "+pcNgay(g.ngay):""}</td><td>${esc(g.noi)}${g.tl?`<div class="hint">Trả lời: ${esc(g.tl)}</div>`:""}</td><td>${pill(PC_GT[g.st][0],PC_GT[g.st][1])}</td><td class="nowrap">${g.st==="moi"?`<button class="btn sm pri" data-pclap="${g.ky}|${g.ma}|${g.id}">Đồng ý, lập phiếu</button> <button class="btn sm" data-pckhong="${g.id}">Không chỉnh</button>`:""}</td></tr>`)):`<p class="empty pad">Chưa có giải trình nào.</p>`}</section>`;
  else{const L=Ds.filter(p=>!PC.loc||p.loai===PC.loc);
    than=`<div class="filters"><select id="pc-loc"><option value="">Tất cả phiếu</option><option value="Công"${PC.loc==="Công"?" selected":""}>Phiếu công</option><option value="KPI"${PC.loc==="KPI"?" selected":""}>Phiếu KPI</option></select></div><section class="card">${L.length?L.map(pcThe).join(""):`<p class="empty">Chưa có phiếu điều chỉnh nào.</p>`}</section>`}
  m.innerHTML=tieu+tabs+than+`<p class="hint">Chỉ CEO hoặc người được giao quyền duyệt phiếu lương mới duyệt được; dòng lương của chính người duyệt do CEO duyệt. Đã trả lương cho ai thì tháng đó của người đó khóa.</p>`;
  m.querySelectorAll("[data-pct]").forEach(b=>b.onclick=()=>{PC.tab=b.dataset.pct;renderMain()});
  const loc=$("#pc-loc");if(loc)loc.onchange=()=>{PC.loc=loc.value;renderMain()};
  pcBind(m)}
PAGES.hr_pdc=pPcHr;
{const hr=MODULES.find(x=>x.k==="hr");if(hr){const g0=hr.groups;hr.groups=()=>g0().map(([g,its])=>[g,g==="Lương"?its.concat([MI("hr_pdc","Giải trình & phiếu chỉnh",()=>hrOk(),()=>lcSan()?(pcGt().filter(x=>x.st==="moi").length+pcDs().filter(x=>x.st==="cho").length||""):"")]):its])}}

/* ---------- Bảng lương: lập phiếu theo người; đã phát hành thì sửa qua phiếu; đã trả lương thì khóa ---------- */
{const _p=PAGES.hr_bl;if(_p)PAGES.hr_bl=m=>{_p(m);if(!HRD().loaded||!lcSan())return;const ky=HRM,P=(HRD().payroll||{})[ky];if(!P||P.st==="nhap")return;
  const paid=Object.keys(((P.chi||{}).list)||{}).filter(ma=>pcDaChi(ky,ma)).length;
  m.querySelectorAll("[data-pl]").forEach(b=>{const ma=b.dataset.pl;b.insertAdjacentHTML("afterend",pcDaChi(ky,ma)?` ${pill("Đã trả lương, khóa","gry")}`:` <button class="btn sm" data-pclap="${ky}|${ma}|">Lập phiếu chỉnh</button>${pcCho(ky,ma)?`<div class="hint">còn giải trình / phiếu chờ</div>`:""}`)});
  const mo=$("#bl-mo");if(mo&&(paid||(P.st==="phathanh"&&!lcCeo()))){if(paid)mo.insertAdjacentHTML("afterend",pill(paid>=(P.rows||[]).length?"Đã trả lương, tháng đã khóa":`Đã trả lương ${paid} người, không mở lại`,"gry"));mo.remove()}
  const ph=$("#bl-ph");if(ph){const f=ph.onclick;ph.onclick=()=>{const t=(P.rows||[]).filter(r=>r.tamTinh);if(t.length){toast(`Chưa phát hành được: ${t.length} người chưa có dòng chốt công (${t.slice(0,3).map(r=>r.ten).join(", ")}${t.length>3?"…":""}). Mở lại, vào Chốt công điền rồi chốt lại.`);return}f()}}
  pcBind(m)}}

/* ---------- Chốt công: bảng lương đã chốt thì số công chỉ đổi qua phiếu; hiện phiếu của tháng ---------- */
{const _p=PAGES.hr_cc;if(_p)PAGES.hr_cc=m=>{_p(m);if(!HRD().loaded||!hrOk())return;
  if(!lcSan()){if(!LC.err)lcLoad().then(()=>{if(PAGE==="hr_cc"&&lcSan())renderMain()});return}
  const ky=HRM,P=(HRD().payroll||{})[ky],L=pcDs().filter(p=>p.ky===ky).reverse();if(!P&&!L.length)return;
  m.insertAdjacentHTML("beforeend",`${P?`<p class="note">Bảng lương tháng ${pcThang(ky)} đã chốt: số công, KPI chỉ đổi qua phiếu điều chỉnh. <button class="btn sm" data-pclap="${ky}||">Lập phiếu chỉnh</button> <button class="btn sm" data-pcnhieu="${ky}">Máy hỏng: chỉnh công nhiều người</button></p>`:""}<section class="card"><div class="card-h"><h2>Phiếu điều chỉnh tháng ${pcThang(ky)}</h2></div>${L.length?L.map(pcThe).join(""):`<p class="empty">Chưa có phiếu nào.</p>`}</section>`);
  pcBind(m)}}

/* ---------- Của tôi › Chờ duyệt ---------- */
if(typeof pdBuild==="function"){const _pb=pdBuild;pdBuild=function(S,w){const L=_pb(S,w);
  pcDs().filter(pcCanToi).forEach(p=>{const mas=[...new Set(p.dong.map(d=>d.ma))];L.push({k:"ns",id:"pdc:"+p.id,ref:p.id,src:"luongPdc",loai:"Phiếu điều chỉnh "+(p.loai==="KPI"?"KPI":"công"),nd:mas.length===1?pcTen(mas[0]):mas.length+" người",sub:`Phiếu số ${p.so}, tháng ${pcThang(p.ky)}: ${p.ly}`,tien:null,by:p.byName,at:Date.parse(p.at)||0,act:"",open:{page:"hr_pdc"}})});
  return L}}

/* ---------- Nhân viên: Phiếu lương (nghiphep.js gọi) ---------- */
function pcToiNap(){PC.toiAt=Date.now();return svApi("/api/hub/luong/pl/cua-toi").then(r=>{PC.toi=r}).catch(e=>{PC.toi={err:e.message||"Không tải được",xn:{},gt:[],pdc:[]}}).then(()=>{if(PAGE==="pl_toi")renderMain()})}
function pcToiNut(x){
  const T=PC.toi;if(!T)return `<span class="hint">đang tải…</span>`;
  if(x.daNhan)return pill("Đã trả lương, tháng đã khóa","gry");
  const cho=T.gt.some(g=>g.ky===x.ky&&(g.st==="moi"||g.st==="lap")),xn=T.xn[x.ky];
  return `${cho?pill("Giải trình đang xử lý","amb"):xn?pill("Đã xác nhận "+npDm(xn.at.slice(0,10)),"grn"):`<button class="btn sm pri" data-pcxn="${x.ky}">Xác nhận</button>`} <button class="btn sm" data-pcgt="${x.ky}">Giải trình / báo sai</button>`}
function pcToiDuoi(){
  const T=PC.toi;if(!T)return "";if(T.err)return `<p class="note warn">${esc(T.err)}</p>`;
  const G=T.gt.slice().reverse(),Ds=T.pdc.slice().reverse();
  return `${G.length?`<section class="card flush"><div class="card-h"><h2>Giải trình của tôi</h2></div>${tbl(["Tháng","Về","Nội dung","Trạng thái","Trả lời"],G.map(g=>`<tr><td>${pcThang(g.ky)}</td><td>${g.loai==="kpi"?"KPI":"Công"}${g.ngay?" · "+pcNgay(g.ngay):""}</td><td>${esc(g.noi)}</td><td>${pill(PC_GT[g.st][0],PC_GT[g.st][1])}</td><td>${esc(g.tl||"")}</td></tr>`))}</section>`:""}
  ${Ds.length?`<section class="card"><div class="card-h"><h2>Phiếu điều chỉnh của tôi</h2></div>${Ds.map(p=>`<div class="lc-ctc"><div class="lc-row"><b>Phiếu số ${p.so} · ${esc(p.loai)} · tháng ${pcThang(p.ky)}</b>${pill("Đã duyệt","grn")}</div><div>Lý do: ${esc(p.ly)}</div>${tbl(["Nội dung chỉnh"],p.dong.map(d=>`<tr><td>${esc(d.kieu==="kpiso"?`Chỉ số KPI: ${pcSo(d.cu)} → ${pcSo(d.moi)}`:pcDongChu(d))}</td></tr>`))}${p.hang.length?pcBang(p.hang):""}</div>`).join("")}</section>`:""}`}
function pcToiBind(m){
  m.querySelectorAll("[data-pcxn]").forEach(b=>b.onclick=async()=>{b.disabled=true;try{await svApi("/api/hub/luong/pl/xac-nhan",{method:"POST",body:JSON.stringify({ky:b.dataset.pcxn})});toast("Đã xác nhận phiếu lương");await pcToiNap()}catch(e){toast(e.message);b.disabled=false}});
  m.querySelectorAll("[data-pcgt]").forEach(b=>b.onclick=()=>{const ky=b.dataset.pcgt,het=new Date(+ky.slice(0,4),+ky.slice(5),0).getDate();
    lcAsk(`Giải trình / báo sai, phiếu lương tháng ${pcThang(ky)}`,`<label class="field">Sai về<select name="loai"><option value="cong">Công</option><option value="kpi">KPI</option></select></label><label class="field">Ngày (nếu có)<input type="date" name="ngay" min="${ky}-01" max="${ky}-${het}"></label><label class="field lc-rong">Điều bạn thấy sai<textarea name="noi" rows="3" maxlength="600" required placeholder="Ví dụ: thiếu 1 công ngày 12, hôm đó máy chấm công hỏng"></textarea></label>`,async f=>{await svApi("/api/hub/luong/pl/giai-trinh",{method:"POST",body:JSON.stringify({ky,loai:f.loai,ngay:f.ngay||"",noi:f.noi.trim()})});toast("Đã gửi giải trình cho Hành chính nhân sự");await pcToiNap()},"Gửi")})}
