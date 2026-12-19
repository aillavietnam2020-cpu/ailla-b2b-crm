/* =====================================================================
   PHÂN QUYỀN THEO PHÒNG (CEO duyệt bản thử 03/12/2026, artifact "Phân quyền gộp một chỗ").
   - Mỗi phòng có danh sách quyền riêng, chia Quyền xem / Quyền làm việc / Quyền agent; quyền "chỉ trưởng phòng"
     thì nhân viên không được tick sẵn. Lưu ở d.departments[].quyen [{k,tp}] và .agents [id agent]; chưa đặt thì lấy mặc định PQ_CAT.
   - Cửa sổ Phân quyền của một người: chỉ hiện quyền của phòng người đó; kiêm nhiệm thì "+ Thêm quyền" lấy từng quyền của phòng khác.
     Quyền thật vẫn lưu ở chỗ cũ: u.perms (quyền trên web), gói Kế toán / Kho / CRM (máy chủ), agent_chat_access (agent).
     Quyền kiêm nhiệm ghi thêm vào u.kiem để menu mở thêm khu của phòng kia (svAllowedMods).
   - Nút "Phòng ban" trên trang Tài khoản thay cho trang Phòng ban riêng; mỗi phòng có nút Set quyền.
   ===================================================================== */
/* [mã, tên, x = xem / l = làm, phòng mặc định, chỉ trưởng phòng, khu menu]. Mã g.* là gói trên máy chủ. */
const PQ_CAT=[
 ["cv.xem","Việc cần xử lý của mình","x","CM",0,"mkt"],["kehoach.xem","Kế hoạch tháng","x","CM",0,"mkt"],["research.xem","Kho research","x","CM",0,"mkt"],
 ["lich.xem","Lịch content mọi kênh","x","CM",0,"mkt"],["win.xem","Video win","x","CM",0,"mkt"],["kho.xem","Kho video cũ","x","CM",0,"mkt"],
 ["tongquan.xem","Hiệu quả tháng của cả team","x","CM",1,"mkt"],["ketqua.xem_tat_ca","Doanh thu của mọi người","x","CM",1,"mkt"],
 ["lich.sua_cua_minh","Cập nhật việc được giao cho mình","l","CM",0,"mkt"],["research.sua","Thêm research, insight","l","CM",0,"mkt"],["baocao.tiktok","Nhập báo cáo TikTok","l","CM",0,"mkt"],
 ["lich.sua_tat_ca","Sửa mọi thẻ, thêm / xóa thẻ","l","CM",1,"mkt"],["viec.giao","Giao việc","l","CM",1,"mkt"],["viec.duyet","Duyệt kịch bản, video","l","CM",1,"mkt"],
 ["kehoach.sua","Sửa kế hoạch, tuyến nội dung","l","CM",1,"mkt"],["kehoach.duyet","Duyệt mục tiêu, chiến lược","l","CM",1,"mkt"],["research.duyet","Duyệt research, insight","l","CM",1,"mkt"],
 ["win.sua","Lập kế hoạch nhân bản video win","l","CM",1,"mkt"],["kho.gan","Gán video cũ sang kênh","l","CM",1,"mkt"],["quychuan.sua","Sửa quy chuẩn","l","CM",1,"mkt"],
 ["order.xem","Order Digital","x","ADS",0,"mkt"],["order.tao","Gửi order video cho Content","l","ADS",0,"mkt"],["order.sua","Sửa order, nhập số Ads của order","l","ADS",0,"mkt"],["baocao.ads","Nhập báo cáo Ads Facebook","l","ADS",0,"mkt"],
 ["g.kt","Số tài chính: thu chi, công nợ (gói Kế toán)","x","KT",0,"fin"],["gia.xem_von","Giá vốn sản phẩm","x","KT",0,"fin"],["chiphi.xem","Chi phí theo tháng","x","KT",0,"fin"],["pl.xem","Báo cáo lãi lỗ (P&L)","x","KT",0,"fin"],
 ["chiphi.nhap","Nhập chi phí","l","KT",0,"fin"],["thietlap.quanly","Sửa danh mục gốc: phòng ban, chi phí, SKU","l","KT",1,"fin"],["sanpham.quanly","Quản lý danh mục sản phẩm","l","KT",1,"fin"],
 ["nhansu.duyet","Duyệt nghỉ phép, tăng ca, tạm ứng, KPI","l","HCNS",0,"hr"],["luong.quanly","Làm bảng lương, phiếu lương","l","HCNS",1,"hr"],["luong.duyetbac","Duyệt phiếu điều chỉnh bậc","l","HCNS",1,"hr"],["tuyendung.lam","Làm tuyển dụng (chỉ phần Tuyển dụng, không xem lương, hồ sơ)","l","HCNS",0,"hr"],
 ["sx.kythuat","Nhập số liệu pha chế (phiếu pha)","l","SX",0,"sx"],["sx.xuong","Báo bắt đầu / hoàn thành việc ở xưởng","l","SX",0,"sx"],
 ["sx.dieuphoi","Điều phối sản xuất, đề nghị mua hàng","l","SX",1,"sx"],["sx.congthuc","Duyệt công thức pha chế","l","SX",1,"sx"],
 ["g.kho","Phiếu kho, kiểm kê, đơn chờ kho (gói Kho)","l","KTK",0,"sx"],["sx.kiemke","Kiểm kê, tạo lô, in tem, nhập kho","l","KTK",0,"sx"],
 ["g.b2b","Vào CRM Kênh phân phối","x","B2B",0,"b2b"],
 ["nhansu.quanly","Quản lý tài khoản, mật khẩu, phân quyền","l","BDH",1,""],["caidat.quanly","Cài đặt, sao lưu dữ liệu","l","BDH",1,""]];
const pqItem=k=>PQ_CAT.find(x=>x[0]===k);
const pqMod=k=>{const i=pqItem(k);return i?i[5]:""};
/* Phòng mặc định theo mã; phòng Kế toán kho thêm trên web có mã khác thì nhận theo tên */
const pqKey=p=>p.k==="KTK"||/kế toán kho/i.test(p.n||"")?"KTK":p.k;
function pqDeptQ(p){if(!p)return [];if(Array.isArray(p.quyen))return p.quyen;const k=pqKey(p);return PQ_CAT.filter(x=>x[3]===k).map(x=>({k:x[0],tp:!!x[4]}))}
const pqBDH=p=>p&&p.k==="BDH";
const pqTp=u=>["truongphong","lead"].includes(u.role)||/^(Trưởng|Kế toán trưởng|Quản đốc|Quản lý)/.test(u.title||"");
/* Quyền mặc định của một người (CEO chốt 19/12, theo bản duyệt 03/12): chỉ quyền của PHÒNG MÌNH; quyền "chỉ trưởng phòng" khi là trưởng nhóm,
   trưởng phòng; cộng phần giao thoa phòng (PQ_GIAO). Không còn bộ "Trưởng nhóm có mọi quyền". CEO (admin): mọi quyền.
   Quyền riêng từng người (kiêm nhiệm, giao thoa thêm) thì tick ở Phân quyền › + Thêm quyền. */
const PQ_GIAO={ADS:["win.xem","kho.xem","lich.xem"]};
function pqMacDinh(u){if(!u)return ["cv.xem"];if(u.role==="admin")return ALL_PERMS.slice();const p=((typeof D==="function"&&D()&&D().departments)||[]).find(x=>x.k===u.phongBan),tp=pqTp(u);
  return [...new Set(["cv.xem",...pqDeptQ(p).filter(q=>tp||!q.tp).map(q=>q.k).filter(k=>!/^g\./.test(k)),...(p?PQ_GIAO[pqKey(p)]||[]:[])])]}
const PQ_CSS=`<style>
.pq-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin:12px 0}
.pq-tabs button{font:inherit;font-size:14px;border:0;background:none;padding:9px 12px;color:var(--mut,#667);cursor:pointer;border-bottom:3px solid transparent;min-height:42px}
.pq-tabs button.on{color:var(--pri,#5b4bdb);border-bottom-color:var(--pri,#5b4bdb);font-weight:600}
.pq-tabs b{font-weight:600;background:var(--soft,#efecff);border-radius:99px;padding:0 7px;margin-left:4px;font-size:12px}
.pq-sec{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 12px}.pq-sec h3{margin:0 0 6px!important;font-size:14px}
.pq-ck{display:flex;gap:10px;align-items:center;padding:7px 10px;border:1px solid var(--line);border-radius:9px;margin:0 0 6px;cursor:pointer}
.pq-ck input{width:18px;height:18px;flex:none}.pq-ck span{flex:1}.pq-ck small,.pq-kn small{color:var(--mut,#667)}
.pq-kn{display:flex;gap:8px;align-items:center;padding:6px 10px;border-radius:9px;background:var(--soft,#f2f0ff);margin:0 0 6px}
.pq-kn span{flex:1}.pq-kn button.x2{border:0;background:none;font-size:18px;cursor:pointer;min-width:34px;min-height:34px;color:var(--mut,#667)}
.pq-pick{border:1px dashed var(--pri,#5b4bdb);border-radius:10px;padding:10px;margin:0 0 12px}
.pq-row{display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:0 0 8px}.pq-row label{display:flex;flex-direction:column;font-size:12px;gap:3px}
.pq-menu{display:flex;flex-wrap:wrap;gap:6px 18px;margin:4px 0 0}
#drawerIn .pq-menu label,#drawerIn .pq-kn label,#drawerIn .pq-ck{display:flex!important;flex-direction:row!important;gap:6px;align-items:center;width:auto!important;white-space:nowrap;font-size:14px;margin-bottom:0}
#drawerIn .pq-ck{white-space:normal;margin:0 0 6px}
#drawerIn .pq-menu input,#drawerIn .pq-kn input,#drawerIn .pq-ck input{width:18px!important;height:18px;min-height:0;flex:none;margin:0;padding:0}
#drawerIn .pq-add{width:auto!important;display:inline-flex}
</style>`;
let PQ={u:null,d:null,tab:"x",pk:"",agents:null,acc:null,pi:-1,pd:null,ptab:"x"};
function pqAgents(){if(PQ.agents)return Promise.resolve();return Promise.all([svApi("/api/agent-chat/agents").catch(()=>({agents:[]})),svApi("/api/agent-chat/access").catch(()=>[])]).then(([a,c])=>{PQ.agents=(a&&a.agents)||[];PQ.acc=c||[]})}
const pqAgName=id=>(PQ.agents||[]).find(a=>a.id===id)?.name||id;
/* ---------- Cửa sổ Phân quyền một người ---------- */
function pqOpen(uid){
  const u=userBy(uid);if(!u)return;const a=(SV_CRMUSERS||[]).find(x=>x.id===u.crm);
  const has=k=>k==="g.kt"?!!(a&&(a.is_accountant||a.role==="CEO")):k==="g.kho"?!!(a&&(a.is_warehouse||a.role==="CEO")):k==="g.b2b"?!!(a&&(!a.is_hub_only||a.role!=="EMPLOYEE"||a.is_accountant)):(u.perms||[]).includes(k);
  const on=PQ_CAT.map(x=>x[0]).filter(has);
  PQ.u=u;PQ.a=a;PQ.tab="x";PQ.pk="";PQ.d={on,on0:on.slice(),kiem:(u.kiem||[]).slice(),ag:null,ag0:null};
  pqDraw();pqAgents().then(()=>{const r=a&&(PQ.acc||[]).find(x=>x.id===a.id);PQ.d.ag=r?r.agents.slice():[];PQ.d.ag0=PQ.d.ag.slice();if(PQ.u===u)pqDraw()});
}
function pqDraw(){
  const u=PQ.u,d=PQ.d,D_=D(),p=D_.departments.find(x=>x.k===u.phongBan),admin=u.role==="admin",mine=pqDeptQ(p).map(x=>x.k),tab=PQ.tab;
  const A=PQ.a,lk=k=>!k.startsWith("g.")?"":!A?"cần gắn tài khoản đăng nhập trước":A.role==="CEO"?"CEO luôn có":k==="g.b2b"&&(A.role!=="EMPLOYEE"||A.is_accountant)?"tài khoản này luôn có":"";
  const ckl=(k,attr)=>{const i=pqItem(k);if(!i)return "";const g=lk(k);return `<label class="pq-ck"><input type="checkbox" ${attr}="${k}" ${d.on.includes(k)?"checked":""} ${g||admin?"disabled":""}><span>${esc(i[1])}${i[4]?" <small>· trưởng phòng</small>":""}${g?` <small>· ${g}</small>`:""}</span></label>`};
  const kn=d.on.filter(k=>!mine.includes(k)&&pqItem(k)&&pqItem(k)[2]===tab);
  const cnt=t=>d.on.filter(k=>pqItem(k)&&pqItem(k)[2]===t).length;
  const others=D_.departments.filter(x=>x.k!==u.phongBan&&pqDeptQ(x).some(q=>pqItem(q.k)&&pqItem(q.k)[2]===tab));
  let body;
  if(admin)body=`<p class="hint">Quản trị (CEO) có mọi quyền, không cần chỉnh.</p>`;
  else if(tab==="a"){
    if(!PQ.a)body=`<p class="hint">Chưa gắn tài khoản đăng nhập nên chưa cấp được quyền nhắn agent.</p>`;
    else if(d.ag===null)body=`<p class="hint">Đang tải danh sách agent…</p>`;
    else{const pa=(p&&p.agents)||[],show=(PQ.agents||[]).filter(g=>pa.includes(g.id)||d.ag.includes(g.id)),rest=(PQ.agents||[]).filter(g=>!show.includes(g));
      body=`${rest.length?`<select id="pq-agadd" style="margin-bottom:10px"><option value="">+ Thêm quyền agent khác…</option>${rest.map(g=>`<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select>`:""}
      <p class="hint">Người này chỉ thấy cuộc trò chuyện của chính mình. Agent được xem gì, làm gì chỉnh ở Cấu hình › Quyền agent.</p>
      ${show.map(g=>`<label class="pq-ck"><input type="checkbox" data-pqa="${esc(g.id)}" ${d.ag.includes(g.id)?"checked":""}><span>${esc(g.name)}${pa.includes(g.id)?"":" <small>· ngoài phòng</small>"}</span></label>`).join("")||`<p class="hint">Phòng chưa có agent nào.</p>`}`}}
  else{
    const pick=PQ.pk?`<div class="pq-pick"><div class="pq-row"><label>Lấy quyền của phòng<select id="pq-pkp">${others.map(x=>`<option value="${x.k}" ${x.k===PQ.pk?"selected":""}>${esc(x.n)}</option>`).join("")}</select></label><button class="btn sm" id="pq-pkx">Xong</button></div>${pqDeptQ(D_.departments.find(x=>x.k===PQ.pk)).map(q=>q.k).filter(k=>pqItem(k)&&pqItem(k)[2]===tab).map(k=>ckl(k,"data-pqk")).join("")}</div>`:"";
    body=`${PQ.pk?pick:others.length?`<button class="btn sm pri pq-add" id="pq-pk" style="margin-bottom:10px">+ Thêm quyền</button>`:""}
    <div class="pq-sec"><h3>Quyền của phòng ${esc(p?p.n:"(chưa chọn phòng)")}</h3>${pqBDH(p)?`<p class="hint">Ban điều hành: tick các quyền cần cho người này.</p>${PQ_CAT.filter(x=>x[2]===tab).map(x=>ckl(x[0],"data-pqq")).join("")}`:mine.filter(k=>pqItem(k)&&pqItem(k)[2]===tab).map(k=>ckl(k,"data-pqq")).join("")||`<p class="hint">Phòng chưa có quyền loại này. Thêm ở nút Phòng ban › Set quyền.</p>`}</div>
    ${pqBDH(p)?"":`<div class="pq-sec"><h3>Kiêm nhiệm</h3>${kn.length?kn.map(k=>{const i=pqItem(k),o=D_.departments.find(x=>pqDeptQ(x).some(q=>q.k===k));return `<div class="pq-kn"><span>${esc(i[1])}${o?` <small>· ${esc(o.n)}</small>`:""}</span><button class="x2" data-pqrm="${k}" aria-label="Bỏ quyền">×</button></div>`}).join(""):`<p class="hint" style="margin:0">Chưa kiêm quyền nào.</p>`}</div>`}`}
  openDrawerHTML(PQ_CSS+`<h2>Phân quyền: ${esc(u.name)}</h2><p class="hint">${esc(u.title||"")}${p?" · "+esc(p.n):""}${!admin&&!pqBDH(p)?` · <button class="btn sm" id="pq-def">Về mặc định theo chức vụ</button>`:""}</p>
   <div class="pq-tabs"><button class="${tab==="x"?"on":""}" data-pqt="x">Quyền xem<b>${admin?"tất cả":cnt("x")}</b></button><button class="${tab==="l"?"on":""}" data-pqt="l">Quyền làm việc<b>${admin?"tất cả":cnt("l")}</b></button><button class="${tab==="a"?"on":""}" data-pqt="a">Quyền agent<b>${admin?"tất cả":d.ag?d.ag.length:"…"}</b></button></div>
   ${body}${admin?"":`<div class="acts"><button class="btn pri" id="pq-save">Lưu quyền</button></div>`}`);
  const R=$("#drawerIn"),tg=(arr,k,v)=>{const i=arr.indexOf(k);if(v&&i<0)arr.push(k);if(!v&&i>=0)arr.splice(i,1)};
  R.querySelectorAll("[data-pqt]").forEach(b=>b.onclick=()=>{PQ.tab=b.dataset.pqt;PQ.pk="";pqDraw()});
  R.querySelectorAll("[data-pqq]").forEach(c=>c.onchange=()=>{tg(d.on,c.dataset.pqq,c.checked);pqDraw()});
  R.querySelectorAll("[data-pqk]").forEach(c=>c.onchange=()=>{tg(d.on,c.dataset.pqk,c.checked);tg(d.kiem,c.dataset.pqk,c.checked);pqDraw()});
  R.querySelectorAll("[data-pqrm]").forEach(b=>b.onclick=()=>{tg(d.on,b.dataset.pqrm,false);tg(d.kiem,b.dataset.pqrm,false);pqDraw()});
  R.querySelectorAll("[data-pqa]").forEach(c=>c.onchange=()=>{tg(d.ag,c.dataset.pqa,c.checked);pqDraw()});
  if($("#pq-agadd"))$("#pq-agadd").onchange=e=>{if(e.target.value){tg(d.ag,e.target.value,true);pqDraw()}};
  if($("#pq-pk"))$("#pq-pk").onclick=()=>{PQ.pk=(others.find(x=>x.k==="SX")||others[0]).k;pqDraw()};
  if($("#pq-pkp"))$("#pq-pkp").onchange=e=>{PQ.pk=e.target.value;pqDraw()};
  if($("#pq-pkx"))$("#pq-pkx").onclick=()=>{PQ.pk="";pqDraw()};
  if($("#pq-def"))$("#pq-def").onclick=()=>{const tp=pqTp(u),keep=d.on.filter(k=>!mine.includes(k));d.on=keep.concat(pqDeptQ(p).filter(q=>tp||!q.tp).map(q=>q.k));if(p&&p.agents&&d.ag!==null)d.ag=[...new Set(d.ag.concat(p.agents))];toast("Đã tick lại quyền của phòng theo chức vụ");pqDraw()};
  if($("#pq-save"))$("#pq-save").onclick=e=>pqSave(e.target);
}
async function pqSave(btn){
  const u=PQ.u,d=PQ.d,a=PQ.a,cat=new Set(PQ_CAT.map(x=>x[0]));btn.disabled=true;
  try{
    const hub=d.on.filter(k=>!k.startsWith("g.")),perms=(u.perms||[]).filter(k=>!cat.has(k)).concat(hub);
    const kiem=d.kiem.filter(k=>d.on.includes(k));
    DB.mutate(ME.name,"phân quyền "+u.name,dt=>{const x=dt.users.find(y=>y.id===u.id);x.perms=perms;x.kiem=kiem});
    const chg=k=>d.on.includes(k)!==d.on0.includes(k);
    if(a&&a.role!=="CEO"){
      if(chg("g.kt"))await svApi(`/api/admin/users/${a.id}/accountant`,{method:"POST",body:JSON.stringify({enabled:d.on.includes("g.kt")})});
      if(chg("g.kho"))await svApi(`/api/admin/users/${a.id}/warehouse`,{method:"POST",body:JSON.stringify({enabled:d.on.includes("g.kho")})});
      const needB2b=d.on.includes("g.b2b")||((chg("g.kt")&&d.on.includes("g.kt"))||(chg("g.kho")&&d.on.includes("g.kho")))&&a.is_hub_only;
      if(a.role==="EMPLOYEE"&&!a.is_accountant&&(chg("g.b2b")||needB2b&&a.is_hub_only))await svApi(`/api/admin/users/${a.id}/marketing`,{method:"POST",body:JSON.stringify({mode:needB2b?"with_b2b":"only"})});
      if(d.ag&&d.ag0&&(d.ag.length!==d.ag0.length||d.ag.some(x=>!d.ag0.includes(x)))){await svApi("/api/agent-chat/access/"+a.id,{method:"PUT",body:JSON.stringify({agents:d.ag})});PQ.agents=null}
      if(["g.kt","g.kho","g.b2b"].some(chg))await svLoadUsers();
    }
    closeDrawer();toast("Đã lưu quyền "+u.name+" (người đó tải lại trang là thấy)");renderMain();
  }catch(e){toast("Chưa lưu được: "+e.message);btn.disabled=false}
}
/* ---------- Phòng ban: bảng gọn + Set quyền từng phòng ---------- */
function pqPbList(){
  const D_=D(),U=D_.users.filter(u=>u.active!==false);
  openDrawerHTML(PQ_CSS+`<h2>Phòng ban</h2><p class="hint">Bấm <b>Set quyền</b> ở từng phòng để chọn trưởng phòng, khu trên menu và quyền của phòng. Người mới vào phòng được tick sẵn quyền của phòng theo chức vụ.</p>
   ${tbl(["Phòng ban","Trưởng phòng","Khu trên menu","Quyền","Người",""],D_.departments.map((p,i)=>`<tr><td><b>${esc(p.n)}</b></td><td>${esc(userName(p.truong)||"—")}</td><td>${pqBDH(p)?"Tất cả":(p.phanHe||[]).map(k=>PHANHE_N[k]||k).join(", ")||"—"}</td><td>${pqBDH(p)?"Tất cả":pqDeptQ(p).length}</td><td>${U.filter(u=>u.phongBan===p.k).length}</td><td><button class="btn sm" data-pqp="${i}">Set quyền</button></td></tr>`))}
   <form class="pq-row" id="pq-npb" style="margin-top:12px"><label>Mã<input id="pq-npk" required maxlength="6" style="width:6em"></label><label>Tên phòng mới<input id="pq-npn" required></label><button class="btn">Thêm phòng</button></form>`);
  $("#drawerIn").querySelectorAll("[data-pqp]").forEach(b=>b.onclick=()=>pqPbOpen(+b.dataset.pqp));
  $("#pq-npb").onsubmit=e=>{e.preventDefault();const k=$("#pq-npk").value.trim().toUpperCase(),n=$("#pq-npn").value.trim();if(D().departments.some(p=>p.k===k)){toast("Mã phòng đã có");return}
    DB.mutate(ME.name,"thêm phòng ban "+n,dt=>dt.departments.push({k,n,khoi:"Văn phòng",truong:"",moTa:"",phanHe:[],quyen:[],agents:[]}));pqPbOpen(D().departments.length-1)};
}
function pqPbOpen(i){const p=D().departments[i];PQ.pi=i;PQ.ptab="x";PQ.pd={n:p.n,truong:p.truong||"",phanHe:(p.phanHe||[]).slice(),quyen:pqDeptQ(p).map(q=>({...q})),agents:(p.agents||[]).slice()};pqPbDraw();pqAgents().then(()=>{if(PQ.pi===i)pqPbDraw()})}
function pqPbDraw(){
  const p0=D().departments[PQ.pi],pd=PQ.pd,bdh=pqBDH(p0),t=PQ.ptab,L=pd.quyen.map((q,j)=>[q,j]).filter(([q])=>pqItem(q.k)&&pqItem(q.k)[2]===t);
  const free=PQ_CAT.filter(x=>x[2]===t&&!pd.quyen.some(q=>q.k===x[0]));
  const users=D().users.filter(u=>u.active!==false);
  let body;
  if(bdh)body=`<p class="hint">Ban điều hành thấy mọi khu; quyền từng người chỉnh ở nút Phân quyền.</p>`;
  else if(t==="a")body=`<p class="hint">Người trong phòng được tick sẵn quyền nhắn các agent này khi bấm "Về mặc định theo chức vụ".</p>${PQ.agents===null?`<p class="hint">Đang tải…</p>`:(PQ.agents||[]).map(g=>`<label class="pq-ck"><input type="checkbox" data-pqpa="${esc(g.id)}" ${pd.agents.includes(g.id)?"checked":""}><span>${esc(g.name)}</span></label>`).join("")||`<p class="hint">Chưa có agent nào.</p>`}`;
  else body=`<p class="hint">Người trong phòng chỉ thấy các quyền này. Tích "chỉ trưởng phòng" thì nhân viên không được tick sẵn.</p>
    ${L.map(([q,j])=>`<div class="pq-kn"><span>${esc(pqItem(q.k)[1])}</span><label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" data-pqtp="${j}" ${q.tp?"checked":""}> chỉ trưởng phòng</label><button class="x2" data-pqdq="${j}" aria-label="Bỏ quyền">×</button></div>`).join("")||`<p class="hint">Chưa có quyền nào.</p>`}
    ${free.length?`<div class="pq-row" style="margin-top:10px"><select id="pq-addq"><option value="">Chọn quyền…</option>${free.map(x=>`<option value="${x[0]}">${esc(x[1])}</option>`).join("")}</select><button class="btn sm pri pq-add" id="pq-addqb">+ Thêm quyền</button></div>`:""}`;
  openDrawerHTML(PQ_CSS+`<p><button class="btn sm" id="pq-back">‹ Danh sách phòng ban</button></p><h2>Set quyền phòng: ${esc(pd.n)}</h2>
   <div class="pq-row"><label>Tên phòng<input id="pq-pn" value="${esc(pd.n)}"></label><label>Trưởng phòng<select id="pq-ptp">${opt([["","—"]].concat(pd.truong&&!users.some(u=>u.id===pd.truong)?[[pd.truong,(userName(pd.truong)||pd.truong)+" (cũ)"]]:[]).concat(users.map(u=>[u.id,u.name+(u.title?" · "+u.title:"")])),pd.truong)}</select></label></div>
   ${bdh?"":`<div class="hint" style="margin-top:6px"><b>Khu trên menu</b></div><div class="pq-menu">${Object.entries(PHANHE_N).map(([k,n])=>`<label><input type="checkbox" data-pqm="${k}" ${pd.phanHe.includes(k)?"checked":""}> ${esc(n)}</label>`).join("")}</div>`}
   <div class="pq-tabs"><button class="${t==="x"?"on":""}" data-pqpt="x">Quyền xem<b>${pd.quyen.filter(q=>pqItem(q.k)&&pqItem(q.k)[2]==="x").length}</b></button><button class="${t==="l"?"on":""}" data-pqpt="l">Quyền làm việc<b>${pd.quyen.filter(q=>pqItem(q.k)&&pqItem(q.k)[2]==="l").length}</b></button><button class="${t==="a"?"on":""}" data-pqpt="a">Quyền agent<b>${pd.agents.length}</b></button></div>
   ${body}<div class="acts"><button class="btn pri" id="pq-psave">Lưu</button></div>`);
  const R=$("#drawerIn");
  $("#pq-back").onclick=pqPbList;
  $("#pq-pn").onchange=e=>{pd.n=e.target.value.trim()||pd.n};$("#pq-ptp").onchange=e=>{pd.truong=e.target.value};
  R.querySelectorAll("[data-pqm]").forEach(c=>c.onchange=()=>{const k=c.dataset.pqm,j=pd.phanHe.indexOf(k);if(c.checked&&j<0)pd.phanHe.push(k);if(!c.checked&&j>=0)pd.phanHe.splice(j,1)});
  R.querySelectorAll("[data-pqpt]").forEach(b=>b.onclick=()=>{PQ.ptab=b.dataset.pqpt;pqPbDraw()});
  R.querySelectorAll("[data-pqtp]").forEach(c=>c.onchange=()=>{pd.quyen[+c.dataset.pqtp].tp=c.checked});
  R.querySelectorAll("[data-pqdq]").forEach(b=>b.onclick=()=>{pd.quyen.splice(+b.dataset.pqdq,1);pqPbDraw()});
  R.querySelectorAll("[data-pqpa]").forEach(c=>c.onchange=()=>{const k=c.dataset.pqpa,j=pd.agents.indexOf(k);if(c.checked&&j<0)pd.agents.push(k);if(!c.checked&&j>=0)pd.agents.splice(j,1);pqPbDraw()});
  if($("#pq-addqb"))$("#pq-addqb").onclick=()=>{const k=$("#pq-addq").value;if(!k){toast("Chọn quyền trước");return}pd.quyen.push({k,tp:false});pqPbDraw()};
  $("#pq-psave").onclick=()=>{const i=PQ.pi;DB.mutate(ME.name,"set quyền phòng "+pd.n,dt=>{const x=dt.departments[i];x.n=pd.n;x.truong=pd.truong;x.phanHe=pd.phanHe;x.quyen=pd.quyen;x.agents=pd.agents});toast("Đã lưu phòng "+pd.n);pqPbList();if(PAGE==="nhansu")renderMain()};
}
/* Gắn vào trang Tài khoản & phân quyền: nút Phân quyền mở cửa sổ mới, thêm nút Phòng ban */
{const _p=PAGES.nhansu;if(_p)PAGES.nhansu=function(m){_p(m);if(!can(ME,"nhansu.quanly"))return;
  m.querySelectorAll("[data-pp]").forEach(b=>b.onclick=()=>pqOpen(b.dataset.pp));
  const f=m.querySelector(".nsf");if(f&&!m.querySelector("#pq-pb")){const b=document.createElement("button");b.className="btn";b.id="pq-pb";b.textContent="Phòng ban";b.onclick=pqPbList;const add=f.querySelector("#ns-add");if(add)add.after(b);else f.prepend(b)}}}
