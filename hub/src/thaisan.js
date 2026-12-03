/* =====================================================================
   NGHỈ THAI SẢN (CEO duyệt demo 03/12). Dữ liệu và quyền ở /api/hub/thaisan.
   Hành chính nhân sự lập → CEO duyệt → theo dõi 6 bước. Công ty không trả lương trong thời gian nghỉ.
   Chấm công do máy chủ ghi "Nghỉ thai sản"; bảng lương, hồ sơ, danh sách đọc dữ liệu ở đây.
   ===================================================================== */
const NTS={d:null,err:"",at:0,p:null,xem:{}};
async function ntsLoad(force){
  if(NTS.p)return NTS.p;if(!force&&(NTS.d||NTS.err)&&Date.now()-NTS.at<60000)return NTS.d;
  NTS.p=(async()=>{try{NTS.d=await svApi("/api/hub/thaisan");NTS.err=""}catch(e){NTS.err=e.message||"Không tải được"}finally{NTS.at=Date.now();NTS.p=null}return NTS.d})();
  return NTS.p}
const ntsList=()=>(NTS.d&&NTS.d.list)||[];
const ntsVe=()=>{if(typeof svTyping!=="function"||!svTyping())renderMain()};
const ntsCan=()=>{if(!NTS.d&&!NTS.err)ntsLoad().then(ntsVe);else if(Date.now()-NTS.at>60000)ntsLoad().then(d=>{if(d&&!(NVF.pop&&NVF.tab==="chedo"))ntsVe()})};
/* Ngày tháng: giống src/server/services/thaiSan.ts. */
function ntsThem(n,thang,ngay=0){const[y,m,d]=n.split("-").map(Number),cuoi=new Date(Date.UTC(y,m+thang,0)).getUTCDate();return new Date(Date.UTC(y,m-1+thang,Math.min(d,cuoi)+ngay)).toISOString().slice(0,10)}
function ntsMoc(d){const thang=6+(+d.thu===2?1:0)+Math.max(0,d.so-1),duKien=ntsThem(d.tu,thang),lai=d.som||duKien,hetDu=ntsThem(duKien,0,-1);
  return {thang,lai,het:ntsThem(lai,0,-1),hanNld:ntsThem(hetDu,0,45),ngayDuongSuc:d.so>1?10:d.mo?7:5,hetNuoi:ntsThem(d.sinh||d.duSinh,12),baoHiem:d.luongBh*thang,motLan:2*d.mucTc*d.so}}
const ntsHieuLuc=x=>x.st==="ok"||x.st==="xong";
const ntsDangNghi=(ma,ngay=hrNow().iso)=>ntsList().find(x=>x.ma===ma&&ntsHieuLuc(x)&&ngay>=x.tu&&ngay<ntsMoc(x).lai)||null;
const ntsMo=x=>x.st==="cho"||x.st==="tra"||x.st==="ok";
const NTS_ST={cho:["Chờ CEO duyệt","amb"],tra:["Bị trả lại","red"],ok:["Đã duyệt","blu"],xong:["Đã kết thúc","gry"],huy:["Đã hủy","gry"]};
const NTS_BUOC=[["Chuẩn bị nghỉ","Trước ngày nghỉ"],["Đang nghỉ","Báo giảm bảo hiểm"],["Đã sinh","Cập nhật ngày sinh"],["Hồ sơ bảo hiểm","Nộp và theo dõi tiền"],["Đi làm lại","Báo tăng bảo hiểm"],["Nuôi con dưới 12 tháng","Chế độ giảm giờ"]];
/* Số việc mỗi bước phải khớp SO_VIEC ở máy chủ. */
function ntsViec(x){const m=ntsMoc(x);return [
 [["Đơn xin nghỉ thai sản và giấy khám thai","Lưu vào File đính kèm"],["Bàn giao công việc"+(x.banGiao?" cho "+x.banGiao:""),"Việc đang giao chuyển sang người nhận"],["Chốt ngày phép còn lại","Thời gian nghỉ thai sản vẫn tính phép năm"],["Rà hạn hợp đồng","Hết hạn trong lúc nghỉ thì được ưu tiên ký mới"]],
 [["Báo giảm bảo hiểm xã hội","Tháng nghỉ từ 14 ngày làm việc trở lên: hai bên không phải đóng, vẫn tính là thời gian đóng"],["Dừng lương công ty từ "+vndate(x.tu),"Người lao động nhận tiền thai sản từ cơ quan bảo hiểm"],["Thăm hỏi theo quy chế công ty","Không bắt buộc, làm xong hoặc không làm thì tích"]],
 [["Nhập ngày sinh con thực tế","Web tính lại chế độ nuôi con"],["Giấy khai sinh hoặc giấy chứng sinh","Sinh mổ thì ghi rõ trên giấy"],["Thêm con vào Người phụ thuộc","Để giảm trừ thuế thu nhập cá nhân"]],
 [["Người lao động nộp hồ sơ cho công ty","Chậm nhất "+vndate(m.hanNld)+" (45 ngày kể từ ngày hết nghỉ)"],["Công ty nộp cơ quan bảo hiểm","Trong 7 ngày làm việc kể từ khi nhận đủ hồ sơ"],["Cơ quan bảo hiểm giải quyết","7 ngày làm việc"],["Đã báo người lao động nhận được tiền","Ghi ngày nhận và số tiền vào File đính kèm"]],
 [["Xác nhận đi làm lại ngày "+vndate(m.lai),"Bố trí đúng việc cũ"],["Báo tăng bảo hiểm xã hội","Từ tháng đi làm lại"],["Xét nghỉ dưỡng sức nếu sức khỏe chưa hồi phục","Tối đa "+m.ngayDuongSuc+" ngày, trong 30 ngày sau khi hết nghỉ; bảo hiểm trả 30% mức tham chiếu mỗi ngày. Công ty lập danh sách trong 7 ngày làm việc"]],
 [["Giảm 60 phút làm việc mỗi ngày, vẫn đủ lương","Đến "+vndate(m.hetNuoi)+" · chấm công tự bỏ 60 phút đi muộn, về sớm"],["Không xếp làm đêm, làm thêm giờ, đi công tác xa nếu người lao động không đồng ý","Đơn tăng ca sẽ có dòng nhắc cho người duyệt"]]]}

/* ---------- Gọi máy chủ ---------- */
async function ntsGoi(path,body,ok){try{NTS.d=await svApi("/api/hub/thaisan"+path,{method:"POST",body:JSON.stringify(body||{})});NTS.at=Date.now();if(typeof CCL!=="undefined")Object.keys(CCL).forEach(k=>delete CCL[k]);if(typeof NVTH!=="undefined")Object.keys(NVTH).forEach(k=>delete NVTH[k]);if(ok)toast(ok);renderMain();return true}catch(e){toast(e.message);renderMain();return false}}
function ntsHoi(title,body,nut,onok){
  crmModal(title,`<form class="frm" id="ntsh">${body}<div class="lc-err" id="ntsh-err" role="alert"></div><div class="acts"><button type="button" class="btn" id="ntsh-huy">Hủy</button><button class="btn pri">${nut}</button></div></form>`);
  $("#ntsh-huy").onclick=closeCM;
  $("#ntsh").onsubmit=async e=>{e.preventDefault();const er=await onok(Object.fromEntries(new FormData(e.target)));if(er){$("#ntsh-err").textContent=er;return}closeCM();renderMain()}}

/* ---------- Phiếu đăng ký ---------- */
function ntsPhieu(ma,cu){
  const st=ma?staffBy(ma):null,n=ma?nvNs(ma):{};
  const f=cu||{duSinh:"",tu:"",thu:1,so:1,mo:false,banGiao:"",luongBh:n.nenBH||0,mucTc:2530000};
  const chon=ma?"":`<label class="field">Nhân viên<select name="ma" required>${opt([["","— chọn —"]].concat(D().staff.filter(x=>x.tt!=="Đã nghỉ").map(x=>[x.ma,x.ma+" · "+x.ten])),"")}</select></label>`;
  crmModal("Đăng ký nghỉ thai sản"+(st?" · "+esc(st.ten):""),`<form class="frm nts-frm" id="ntsf">${chon}
   <label class="field">Ngày dự sinh<input type="date" name="duSinh" required value="${f.duSinh}"></label><label class="field">Ngày bắt đầu nghỉ<input type="date" name="tu" required value="${f.tu}"></label>
   <label class="field">Đây là con thứ<select name="thu">${opt([["1","Thứ nhất"],["2","Thứ hai"],["3","Thứ ba trở lên"]],String(f.thu))}</select></label><label class="field">Số con sinh lần này<select name="so">${opt(["1","2","3"],String(f.so))}</select></label>
   <label class="field">Sinh mổ<select name="mo">${opt([["0","Không / chưa biết"],["1","Có"]],f.mo?"1":"0")}</select></label><label class="field">Người nhận bàn giao<input name="banGiao" value="${esc(f.banGiao)}"></label>
   <label class="field">Lương đóng bảo hiểm bình quân 6 tháng<input name="luongBh" inputmode="numeric" value="${f.luongBh?nf(f.luongBh):""}"></label><label class="field">Mức tham chiếu (Hành chính nhân sự kiểm)<input name="mucTc" inputmode="numeric" value="${nf(f.mucTc)}"></label>
   <div id="ntsf-kq"></div><div class="lc-err" id="ntsf-err" role="alert"></div><div class="acts"><button type="button" class="btn" id="ntsf-huy">Hủy</button><button class="btn pri" id="ntsf-ok">Gửi CEO duyệt</button></div></form>`,true);
  const frm=$("#ntsf"),so=v=>+String(v||"").replace(/[^\d]/g,"")||0;
  const doc=()=>{const v=Object.fromEntries(new FormData(frm));return {id:cu?cu.id:undefined,ma:ma||v.ma,duSinh:v.duSinh,tu:v.tu,thu:+v.thu,so:+v.so,mo:v.mo==="1",banGiao:(v.banGiao||"").trim(),luongBh:so(v.luongBh),mucTc:so(v.mucTc)}};
  const tinh=()=>{const b=doc();let loi="";if(b.duSinh&&b.tu){if(b.tu<ntsThem(b.duSinh,-2))loi="Chỉ được nghỉ trước sinh tối đa 2 tháng: sớm nhất là "+vndate(ntsThem(b.duSinh,-2));else if(b.tu>b.duSinh)loi="Ngày bắt đầu nghỉ đang sau ngày dự sinh"}
    const gt=b.ma&&((nvNs(b.ma).hs||{}).gioi||nvNs(b.ma).gioi)==="Nam"?`<p class="hint">Hồ sơ ghi giới tính Nam: kiểm tra lại người được chọn.</p>`:"";
    const m=b.duSinh&&b.tu?ntsMoc(b):null;
    $("#ntsf-kq").innerHTML=(m?`<div class="grid kpis">${kpi("Được nghỉ",m.thang+" tháng")}${kpi("Đi làm lại dự kiến",vndate(m.lai))}${kpi("Bảo hiểm trả hằng tháng (cả đợt, ước tính)",nf(m.baoHiem))}${kpi("Trợ cấp một lần",nf(m.motLan))}</div>`:"")+gt+`<p class="hint">Điều kiện bảo hiểm trả: đã đóng đủ 6 tháng trong 12 tháng trước khi sinh. Số tiền chỉ là ước tính.</p>`;
    $("#ntsf-err").textContent=loi;$("#ntsf-ok").disabled=!!loi};
  frm.oninput=tinh;tinh();$("#ntsf-huy").onclick=closeCM;
  frm.onsubmit=async e=>{e.preventDefault();const b=doc();if(!b.ma){$("#ntsf-err").textContent="Chọn nhân viên";return}$("#ntsf-ok").disabled=true;
    try{NTS.d=await svApi("/api/hub/thaisan",{method:"POST",body:JSON.stringify(b)});NTS.at=Date.now();closeCM();toast("Đã gửi CEO duyệt");renderMain()}catch(x){$("#ntsf-err").textContent=x.message;$("#ntsf-ok").disabled=false}}}

/* ---------- Một đợt: 6 bước ---------- */
function ntsDotHtml(x){
  const m=ntsMoc(x),d=NTS.d,V=ntsViec(x),buoc=x.st==="xong"?6:x.buoc;let xem=NTS.xem[x.id];if(xem==null)xem=Math.min(x.buoc,5);
  const v=V[xem],n=v.filter((_,i)=>x.viec[xem+"-"+i]).length,sua=d.lam&&x.st==="ok"&&xem<=x.buoc,[t,c]=NTS_ST[x.st];
  const nut=(d.ceo&&x.st==="cho"?`<button class="btn sm pri" data-nts="duyet" data-id="${x.id}">Duyệt</button><button class="btn sm" data-nts="tra" data-id="${x.id}">Trả lại</button>`:"")
    +(d.lam&&(x.st==="cho"||x.st==="tra")?`<button class="btn sm" data-nts="sua" data-id="${x.id}">✎ Sửa${x.st==="tra"?" và gửi lại":""}</button><button class="btn sm" data-nts="huy" data-id="${x.id}">Rút lại</button>`:"")
    +(d.ceo&&ntsHieuLuc(x)?`<button class="btn sm" data-nts="huy" data-id="${x.id}" style="color:var(--red)">Hủy đợt</button>`:"");
  return `<div class="nts-dot"><div class="nts-hd"><h3>Nghỉ thai sản · ${vndate(x.tu)} → ${vndate(m.het)}</h3>${pill(t,c)}<span class="sp"></span>${nut}</div>
   <p class="hint">Dự sinh ${vndate(x.duSinh)}${x.sinh?" · sinh ngày "+vndate(x.sinh):""} · nghỉ ${m.thang} tháng · đi làm lại ${vndate(m.lai)}${x.som?" (xin đi làm sớm)":""} · bảo hiểm trả ước tính ${nf(m.baoHiem)}, trợ cấp một lần ${nf(m.motLan)} · lập bởi ${esc(x.byName)}${x.duyetName?" · duyệt bởi "+esc(x.duyetName):""}</p>
   ${x.st==="tra"?`<div class="note"><b>Trả lại vì:</b> ${esc(x.tra)}</div>`:""}
   <div class="nts-steps">${NTS_BUOC.map((b,i)=>`<button type="button" class="${i<buoc?"done":i===buoc&&x.st==="ok"?"now":""}${i===xem?" sel":""}" data-nts="xem" data-id="${x.id}" data-b="${i}">${i<buoc?"✓":i+1+"."} ${b[0]}<small>${b[1]}</small></button>`).join("")}</div>
   <h4>${NTS_BUOC[xem][0]} · ${n}/${v.length} việc</h4>
   ${v.map((w,i)=>{const k=x.viec[xem+"-"+i];return `<label class="nts-chk"><input type="checkbox" data-ntsv="${x.id}" data-b="${xem}" data-i="${i}" ${k?"checked":""} ${sua?"":"disabled"}><span>${esc(w[0])}<small>${esc(w[1])}${k?` · ${esc(k.by)} tích ngày ${vndate(k.at.slice(0,10))}`:""}</small></span></label>`}).join("")}
   ${xem===2?`<div class="filters"><label class="inl">Ngày sinh con thực tế <input type="date" data-ntsn="sinh" data-id="${x.id}" value="${x.sinh}" max="${hrNow().iso}" ${d.lam&&x.st==="ok"?"":"disabled"}></label></div>`:""}
   ${xem===4?`<div class="filters"><label class="inl">Xin đi làm sớm từ ngày (để trống nếu nghỉ đủ) <input type="date" data-ntsn="som" data-id="${x.id}" value="${x.som}" ${d.lam&&x.st==="ok"?"":"disabled"}></label></div>${x.som?`<p class="hint">Đi làm sớm: nhận lương công ty và vẫn nhận tiền thai sản; hai bên đóng bảo hiểm lại; không còn nghỉ dưỡng sức. Cần xác nhận của cơ sở khám chữa bệnh.</p>`:""}`:""}
   ${d.lam&&x.st==="ok"&&xem===x.buoc?`<div class="nts-xong"><button class="btn pri" data-nts="buoc" data-id="${x.id}" ${n===v.length?"":"disabled"}>Xong bước này</button><span class="hint">Tích đủ việc mới chuyển bước.</span></div>`:""}</div>`}
function ntsBody(ma){
  if(!NTS.d)return `<p class="hint">${NTS.err?esc(NTS.err):"Đang tải…"}</p>`;
  const L=ntsList().filter(x=>x.ma===ma).sort((a,b)=>b.tu.localeCompare(a.tu)),mo=L.filter(ntsMo),cu=L.filter(x=>!ntsMo(x));
  return (mo.map(ntsDotHtml).join("")||`<p class="hint">Chưa có đợt nghỉ chế độ nào đang mở.</p>`)
   +(NTS.d.lam&&!mo.length&&staffBy(ma).tt!=="Đã nghỉ"?`<button class="btn pri" data-nts="moi" data-ma="${ma}">+ Đăng ký nghỉ thai sản</button>`:"")
   +(cu.length?`<h4>Các đợt trước</h4>${tbl(["Loại","Từ","Đến","Trạng thái"],cu.map(x=>`<tr><td>Thai sản</td><td>${vndate(x.tu)}</td><td>${vndate(ntsMoc(x).het)}</td><td>${pill(...NTS_ST[x.st])}</td></tr>`))}`:"")
   +`<p class="hint">Khi đã duyệt: chấm công ghi "Nghỉ thai sản" (không tính vắng), bảng lương không tính lương công ty những ngày nghỉ, tài khoản đăng nhập vẫn giữ.</p>`}
function ntsBind(m){
  const x=id=>ntsList().find(y=>y.id===id);
  m.querySelectorAll("[data-nts]").forEach(b=>b.onclick=()=>{const k=b.dataset.nts,id=b.dataset.id;
    if(k==="xem"){NTS.xem[id]=+b.dataset.b;renderMain()}
    else if(k==="moi")ntsPhieu(b.dataset.ma||"");
    else if(k==="sua")ntsPhieu(x(id).ma,x(id));
    else if(k==="duyet")ntsGoi(`/${id}/xu-ly`,{viec:"duyet"},"Đã duyệt");
    else if(k==="buoc"){delete NTS.xem[id];ntsGoi(`/${id}/buoc`,{},"Đã chuyển bước")}
    else if(k==="tra"||k==="huy"){const can=k==="tra"||ntsHieuLuc(x(id));
      ntsHoi((k==="tra"?"Trả lại · ":"Hủy đợt nghỉ · ")+esc(x(id).ten),`<label class="field">Lý do${can?"":" (không bắt buộc)"}<input name="ghi" ${can?"required":""}></label>`,k==="tra"?"Trả lại":"Hủy đợt này",
        async f=>{try{NTS.d=await svApi(`/api/hub/thaisan/${id}/xu-ly`,{method:"POST",body:JSON.stringify({viec:k,ghi:f.ghi||""})});NTS.at=Date.now();return ""}catch(e){return e.message}})}});
  m.querySelectorAll("[data-ntsv]").forEach(i=>i.onchange=()=>ntsGoi(`/${i.dataset.ntsv}/viec`,{b:+i.dataset.b,i:+i.dataset.i,on:i.checked}));
  m.querySelectorAll("[data-ntsn]").forEach(i=>i.onchange=()=>ntsGoi(`/${i.dataset.id}/ngay`,{[i.dataset.ntsn]:i.value},"Đã lưu ngày"))}

/* ---------- Trong hồ sơ nhân viên: nút, mục "Nghỉ chế độ", nhãn trạng thái, chặn nút Nghỉ việc ---------- */
{const _h=nvHoSo;nvHoSo=function(ma,ed){ntsCan();let s=_h(ma,ed);const x=staffBy(ma),nghi=ntsDangNghi(ma);
  s=s.replace(`<button data-nvt="ls"`,()=>`<button data-nvt="chedo" class="${NVF.tab==="chedo"?"on":""}">Nghỉ chế độ</button><button data-nvt="ls"`);
  const nut=x.tt!=="Đã nghỉ"?`<button class="btn sm pri" data-nvt="chedo">Nghỉ chế độ</button>`:"";
  s=s.includes('<button class="btn sm" id="nv-nghi"')?s.replace('<button class="btn sm" id="nv-nghi"',()=>nut+(nghi?'<button class="btn sm" id="nv-nghi" disabled title="Đang nghỉ thai sản"':'<button class="btn sm" id="nv-nghi"')):s.replace('<button class="btn sm" id="nv-print"',()=>nut+'<button class="btn sm" id="nv-print"');
  if(nghi)s=s.replace(pill(x.tt||"",ttTone(x.tt)),()=>pill("Nghỉ thai sản","blu"));
  if(NVF.tab!=="chedo")return s;
  const body=ntsBody(ma);return s.replace(/<div class="nv-body">[\s\S]*<\/div><\/div><\/section>/,()=>`<div class="nv-body">${body}</div></div></section>`)}}
{const _b=nvBind;nvBind=function(ma,ed){_b(ma,ed);const m=$("#nv-hs");if(m)ntsBind(m)}}

/* ---------- Trang danh sách: Nhân sự › Nghỉ chế độ ---------- */
function ntsViecCan(x){
  const m=ntsMoc(x),nay=hrNow().iso;
  if(x.st==="cho")return {buoc:["Chờ CEO duyệt","amb"],viec:"Duyệt đợt nghỉ",han:x.tu};
  if(x.st==="tra")return {buoc:["Bị trả lại","red"],viec:"Sửa và gửi lại",han:x.tu};
  if(x.st==="xong")return {buoc:["Đã đi làm lại","grn"],viec:"Giảm 60 phút mỗi ngày",han:m.hetNuoi};
  const b=x.buoc,i=ntsViec(x)[b].findIndex((_,i)=>!x.viec[b+"-"+i]),han=[x.tu,x.tu,x.duSinh,m.hanNld,m.lai,m.hetNuoi][b];
  return {buoc:[NTS_BUOC[b][0],nay>=x.tu&&nay<m.lai?"blu":"gry"],viec:i<0?"Bấm Xong bước này":ntsViec(x)[b][i][0],han}}
const ntsConLai=h=>Math.round((Date.parse(h)-Date.parse(hrNow().iso))/864e5);
function pHrCheDo(m){
  if(!hrOk()){m.innerHTML=H("Nghỉ chế độ")+`<section class="card"><p>Trang này chỉ CEO, kế toán và phòng Hành chính nhân sự xem được.</p></section>`;return}
  ntsCan();const nay=hrNow().iso,ed=can(ME,"nhansu.quanly")||ME.role==="admin"||ME.phongBan==="HCNS";
  const L=ntsList().filter(x=>ntsMo(x)||(x.st==="xong"&&nay<ntsMoc(x).hetNuoi)).map(x=>({x,v:ntsViecCan(x)})).sort((a,b)=>a.v.han.localeCompare(b.v.han));
  const hanPill=h=>{const n=ntsConLai(h);return n<0?pill("Quá "+(-n)+" ngày","red"):n<=7?pill(n?"Còn "+n+" ngày":"Hôm nay","amb"):vndate(h)};
  m.innerHTML=H("Nghỉ chế độ","Ai đang nghỉ, sắp nghỉ, việc nào đến hạn · bấm vào một dòng để mở hồ sơ")+`<section class="card flush"><div class="card-h pad"><h2>Đang theo dõi (${L.length})</h2><span class="sp"></span>${NTS.d&&NTS.d.lam?`<button class="btn pri sm" data-nts="moi">+ Đăng ký nghỉ thai sản</button>`:""}</div>${!NTS.d?`<p class="hint pad">${NTS.err?esc(NTS.err):"Đang tải…"}</p>`:L.length?tbl(["Nhân viên","Loại","Từ → đến","Đang ở bước","Việc cần làm","Hạn"],L.map(({x,v})=>`<tr data-cd="${x.ma}" style="cursor:pointer"><td><b>${esc(x.ten)}</b></td><td>Thai sản</td><td>${vndate(x.tu)} → ${vndate(ntsMoc(x).het)}</td><td>${pill(...v.buoc)}</td><td>${esc(v.viec)}</td><td>${x.st==="xong"?vndate(v.han):hanPill(v.han)}</td></tr>`)):`<p class="hint pad">Chưa có ai đang nghỉ chế độ.</p>`}</section>${nvPopHtml(ed)}`;
  m.querySelectorAll("tr[data-cd]").forEach(r=>r.onclick=()=>{NVF.sel=r.dataset.cd;NVF.edit="";NVF.tab="chedo";NVF.pop=true;renderMain()});
  m.querySelectorAll('[data-nts="moi"]').forEach(b=>{if(!b.closest("#nv-hs"))b.onclick=()=>ntsPhieu("")});
  nvPopBind(ed)}
PAGES.hr_cd=pHrCheDo;
const ntsBadge=()=>{if(!NTS.d)return "";const n=NTS.d.ceo?ntsList().filter(x=>x.st==="cho").length:ntsList().filter(x=>x.st==="tra"||(x.st==="ok"&&ntsConLai(ntsViecCan(x).han)<0)).length;return n||""};
{const hr=MODULES.find(m=>m.k==="hr");if(hr){const g0=hr.groups;hr.groups=()=>g0().map(([g,its])=>[g,its.flatMap(i=>i[0]==="hr_tc"?[i,MI("hr_cd","Nghỉ chế độ",()=>hrOk(),ntsBadge)]:[i])])}}

/* Nhãn "Nghỉ thai sản" ở danh sách nhân viên và trang Tra cứu; nạp dữ liệu một lần khi vào web. */
["hr_tq","hr","hr_nv","hr_tc"].forEach(k=>{const p=PAGES[k];if(!p)return;PAGES[k]=m=>{p(m);if(!hrOk())return;ntsCan();
  m.querySelectorAll("tr[data-nv],tr[data-tc]").forEach(r=>{if(ntsDangNghi(r.dataset.nv||r.dataset.tc))r.lastElementChild.innerHTML=pill("Nghỉ thai sản","blu")})}});
{const _rm=renderMain;let done=false;renderMain=function(){_rm.apply(this,arguments);
  if(!done&&DB.data&&ME&&hrOk()){done=true;ntsLoad().then(d=>{if(d)ntsVe()})}}}

/* CEO: đợt chờ duyệt cũng hiện ở trang Phê duyệt. */
if(typeof pdBuild==="function"){const _pb=pdBuild;pdBuild=function(S,w){const L=_pb(S,w);
  if(NTS.d&&NTS.d.ceo&&pdRights(w||{}).ceo())ntsList().filter(x=>x.st==="cho").forEach(x=>L.push({k:"ns",id:"nts:"+x.id,ref:x.id,src:"thaiSan",loai:"Nghỉ thai sản",nd:x.ten,sub:`từ ${vndate(x.tu)}, ${ntsMoc(x).thang} tháng`,tien:null,by:x.byName,at:Date.parse(x.at)||0,act:"",open:{page:"hr_cd"}}));
  return L}}

/* ---------- Bảng lương ---------- */
/* Đợt đã duyệt chạm vào tháng: ca = cả tháng; ngay = số ngày làm việc nghỉ (theo chấm công, chưa có thì đếm thứ Hai đến thứ Bảy). */
function ntsThang(ma,thang){
  const dau=thang+"-01",sau=ntsThem(dau,1),x=ntsList().find(x=>x.ma===ma&&ntsHieuLuc(x)&&x.tu<sau&&ntsMoc(x).lai>dau);if(!x)return null;
  const lai=ntsMoc(x).lai,ca=x.tu<=dau&&lai>=sau,e=typeof CCL!=="undefined"&&((CCL[thang]||{}).by||{})[ma];
  let ngay=e&&e.ntsNgay!=null?e.ntsNgay:0;
  if(!e||e.ntsNgay==null)for(let d=x.tu>dau?x.tu:dau;d<sau&&d<lai;d=ntsThem(d,0,1))if(new Date(d+"T00:00:00Z").getUTCDay())ngay++;
  return {x,ca,ngay}}
{const _cu=calcRow;calcRow=function(ma,thang){
  const P=((HRD().payroll||{})[thang])||null,r=_cu(ma,thang);if(P&&P.rows&&P.rows.includes(r))return r;
  const t=ntsThang(ma,thang);if(!t||(!t.ca&&t.ngay<14))return r;
  const cs=csOf(thang);
  if(t.ca){const th=(HRD().thuong[thang]||{})[ma]||{kpi:0,khac:0},duyet=typeof lcThuongDuyet==="function"?lcThuongDuyet(ma,thang,"le")+lcThuongDuyet(ma,thang,"nong"):0;
    Object.assign(r,{cong:0,bua:0,tamTinh:false,lCong:0,pc:{anTrua:0,xang:0,dt:0,cc:0,docHai:0},pcT:0,ot:0,kpi:th.kpi,khac:th.khac+duyet,thCt:duyet,wb:r.wb||0,chiTiet:[["Thưởng đã duyệt",duyet],["KPI / thưởng nhập tay",th.kpi],["Thưởng khác nhập tay",th.khac]].filter(a=>a[1])});
    r.tong=r.kpi+r.khac+r.wb}
  /* Nghỉ từ 14 ngày làm việc trong tháng: hai bên không đóng bảo hiểm. */
  r.bh=0;r.tnTT=Math.max(0,r.tong-(r.pc.anTrua||0)-cs.gtBan-(r.npt||0)*cs.gtNPT);r.thue=taxOf(r.tnTT,cs.bieu);r.thucLinh=r.tong-r.thue-r.tu-r.mh;r.thaiSan=true;
  return r}}
/* Bảng lương chỉ hiện sau khi đã biết ai nghỉ thai sản, để không chốt nhầm. */
{const _p=PAGES.hr_bl;if(_p)PAGES.hr_bl=m=>{
  if(!NTS.d&&!NTS.err){m.innerHTML=H("Bảng lương")+`<section class="card"><p class="hint">Đang tải dữ liệu nghỉ chế độ…</p></section>`;ntsLoad().then(()=>{if(PAGE==="hr_bl")renderMain()});return}
  ntsCan();_p(m);
  if(NTS.err){m.insertAdjacentHTML("afterbegin",`<div class="note">Chưa tải được dữ liệu nghỉ thai sản (${esc(NTS.err)}). Tải lại trang trước khi chốt lương.</div>`);return}
  const L=D().staff.map(s=>({s,t:ntsThang(s.ma,HRM)})).filter(a=>a.t);
  if(L.length){const h=m.querySelector(".card.flush");if(h)h.insertAdjacentHTML("beforebegin",`<div class="note"><b>Nghỉ thai sản trong kỳ:</b> ${L.map(({s,t})=>esc(s.ten)+(t.ca?" (cả tháng: không lương công ty, không đóng bảo hiểm)":` (${t.ngay} ngày làm việc${t.ngay>=14?": không đóng bảo hiểm":""}; kiểm công đã lấy từ chấm công và phụ cấp cố định trước khi chốt)`)).join("; ")}</div>`)}}}
/* Đánh giá hiệu suất: nhắc người nghỉ cả tháng thì không chấm. */
{const _p=PAGES.hr_kpi;if(_p)PAGES.hr_kpi=m=>{_p(m);if(!hrOk())return;ntsCan();const th=typeof HRM!=="undefined"?HRM:hrNow().thang,L=D().staff.filter(s=>{const t=ntsThang(s.ma,th);return t&&t.ca});
  if(L.length)m.insertAdjacentHTML("afterbegin",`<div class="note">Không chấm hiệu suất tháng ${th.slice(5)}/${th.slice(0,4)} (nghỉ thai sản cả tháng): ${L.map(s=>esc(s.ten)).join(", ")}</div>`)}}
