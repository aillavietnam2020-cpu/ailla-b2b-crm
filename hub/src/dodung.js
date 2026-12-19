/* =====================================================================
   ĐỒ DÙNG VĂN PHÒNG & NHÀ MÁY (chị Hoa duyệt demo 11/11/2026): thiết bị quay, công cụ dụng cụ, hàng mẫu, đồ tiêu hao. HCNS quản lý.
   - Máy chủ: /api/hub/dodung (src/server/routes/doDung.ts). Xem theo nơi: Văn phòng / Nhà máy (nút chọn trên đầu mỗi trang).
   - Lấy – trả đồ: ký mượn / trả bằng bấm trên web (HCNS giao, người lấy bấm "Đã nhận"; người lấy khai trả, HCNS nhận lại).
   - Hàng mẫu: Lead phòng duyệt → kho thành phẩm lập Phiếu xuất kho thật (XK, lý do "Hàng mẫu Marketing", số tham chiếu = mã yêu cầu)
     → HCNS nhận về. Hàng thừa để lại kệ văn phòng.
   - Đề nghị mua: Lead phòng → Quản lý mua hàng duyệt → mua về: nhập tồn + phiếu chi nháp ở Sổ chi phí (D().pcCho, kế toán xác nhận,
     từ ngưỡng CEO duyệt như mọi phiếu chi). Thiết bị / công cụ từ 2 triệu một cái: nhóm G28 để kế toán ghi tăng ở Tài sản & CCDC.
   - Đồ tiêu hao không ghi từng lần lấy: HCNS kiểm kê, chênh lệch là đã dùng.
   - Chị Hoa duyệt demo 02/12/2026: tài sản cố định, công cụ dụng cụ là MỘT bản ghi với sổ Tài sản & CCDC của Kế toán (cột kt).
     Kế toán giữ giá trị, phân bổ (taisan.js); HCNS giữ số lượng, nơi để, người giữ (trang này, không thấy giá trị). Đồ tiêu hao chỉ HCNS.
     Mua qua Ghi phiếu chi (ddPcBlock trong form sochi.js) hoặc đơn mua tài sản / công cụ (kho nhận hàng) là tự vào đây.
   Tên toàn cục bắt đầu bằng "dd".
   ===================================================================== */
const ddApi=(p,o)=>svApi("/api/hub/dodung"+p,o);
const ddPost=(p,b)=>ddApi(p,{method:"POST",body:JSON.stringify(b||{})});
const DD_LOAI={tb:"Thiết bị quay",cc:"Công cụ dụng cụ",mau:"Hàng mẫu",th:"Đồ tiêu hao"};
const DD_NOI={vp:"Văn phòng",nm:"Nhà máy"};
/* Loại hiện cho người xem: tài sản cố định nằm ở loại cc với kt = "TS". */
const ddLoaiTxt=i=>i.kt==="TS"?"Tài sản cố định":DD_LOAI[i.loai]||"";
const DD_LOC=[["","Tất cả"],["kt","Tài sản, công cụ"],["th","Đồ tiêu hao"],["mau","Hàng mẫu"]];
const ddLoc=(i,k)=>!k||(k==="kt"?!!i.kt:i.loai===k);
const DDS={d:null,at:0,busy:null,err:"",cho:null,choAt:0,loai:"",q:"",tab:{lay:"dang",mau:"cho",mua:"cho"}};
try{DDS.noi=localStorage.getItem("dd_noi")||"vp"}catch(e){DDS.noi="vp"}
if(typeof PERMS!=="undefined"&&!PERMS.some(g=>g[0]==="Đồ dùng văn phòng"))PERMS.push(["Đồ dùng văn phòng",[["dodung.quanly","Quản lý đồ dùng, thiết bị, hàng mẫu (như HCNS), ví dụ người giữ kho đồ ở nhà máy"]]]);

const ddToday=()=>new Date(Date.now()+7*3600e3).toISOString().slice(0,10);
const ddN=v=>(Math.round((+v||0)*1000)/1000).toLocaleString("vi-VN");
const ddDmy=s=>s?String(s).slice(0,10).split("-").reverse().join("/"):"";
const ddHan=s=>s?ddDmy(s)+(String(s).length>10?" "+String(s).slice(11,16):""):"—";
const ddMe=()=>(DDS.d&&DDS.d.me)||{};
const ddHrU=u=>!!u&&(u.role==="admin"||u.phongBan==="HCNS"||can(u,"nhansu.quanly")||can(u,"dodung.quanly"));
function ddRerender(){if(typeof svTyping==="function"&&svTyping())return;if(document.querySelector("#drawer:not([hidden])"))return;if(typeof renderMain==="function")renderMain()}
function ddLoad(force){
  if(!force&&DDS.d&&Date.now()-DDS.at<45000)return Promise.resolve(DDS.d);
  if(DDS.busy&&!force)return DDS.busy;
  DDS.busy=ddApi("/all").then(d=>{DDS.d=d;DDS.at=Date.now();DDS.err="";DDS.busy=null;return d}).catch(e=>{DDS.busy=null;DDS.err=e.message;throw e});
  return DDS.busy;
}
function ddCho(){if(Date.now()-DDS.choAt<180000)return DDS.cho;DDS.choAt=Date.now();ddApi("/cho").then(x=>{DDS.cho=x}).catch(()=>{});return DDS.cho}
const ddRe=async(t)=>{await ddLoad(true).catch(()=>{});DDS.choAt=0;ddCho();if(t)toast(t);renderMain()};
const ddErr=e=>{toast(e&&e.message||"Có lỗi");};
const ddIt=id=>(DDS.d&&DDS.d.items.find(i=>i.id===id))||{ten:"(đã xóa)",dvt:"",loai:"",ton:{vp:0,nm:0}};
const ddMuonTra=l=>l==="tb"||l==="cc";
const ddMuon=(id,noi)=>((DDS.d&&DDS.d.lay)||[]).filter(p=>p.noi===noi&&["dang","tra_cho"].includes(p.st)).flatMap(p=>p.lines.filter(l=>l.item_id===id).map(l=>({sl:l.sl,p})));
const ddDangMuon=(id,noi)=>ddMuon(id,noi).reduce((t,x)=>t+x.sl,0);
const ddSt=(i,noi)=>{const ton=i.ton[noi]||0,min=i["min_"+noi]||0;
  if(ddMuonTra(i.loai)){const m=ddDangMuon(i.id,noi);return m?(ton<=0?pill("Đang mượn hết","amb"):pill(m+" đang mượn","blu")):ton>0?pill("Sẵn","grn"):pill("Không có","gry")}
  return ton<=0?pill("Hết","red"):min&&ton<min?pill("Sắp hết","amb"):pill("Đủ","grn")};
const ddShootTxt=s=>`${typeof dayLbl==="function"?dayLbl(s.day):"Ngày "+s.day}${s.gio?" · "+s.gio:""}${s.diaDiem?" · "+s.diaDiem:""}`;
function ddShoots(){const t=(D().settings||{}).today||0;
  return (D().shoots||[]).filter(s=>s.trangThai!=="Đã hủy"&&s.day>=t-1).sort((a,b)=>a.day-b.day||(a.gio||"").localeCompare(b.gio||""))
    .map(s=>({id:s.id,txt:ddShootTxt(s)+((s.nguoi||[]).length?" · "+(s.nguoi||[]).map(id=>(D().users.find(u=>u.id===id)||{}).name||"").filter(Boolean).join(", "):""),mine:(s.nguoi||[]).includes(ME.id)}))
    .sort((a,b)=>(b.mine?1:0)-(a.mine?1:0))}
const ddCrm=()=>D().users.filter(u=>u.active!==false&&u.crm).map(u=>[u.crm,u.name]);
/* Ô chọn người: gõ vài chữ thì hiện tên khớp (không dấu cũng được), không bung cả danh sách. */
const ddPickHtml=(id,label,ph,val,u)=>`<label class="field ddpk">${label}<input id="${id}" autocomplete="off" placeholder="${esc(ph)}" value="${esc(val||"")}" data-u="${esc(u||"")}"><div class="ddpk-l" hidden></div></label>`;
function ddPickWire(id,L){const i=$("#"+id),box=i.nextElementSibling;
  const show=()=>{const q=foldName(i.value.trim()),M=q?L.filter(([,n])=>foldName(n).includes(q)).slice(0,8):[];box.innerHTML=M.map(([u,n,g])=>`<div data-u="${esc(u)}" data-n="${esc(n)}">${esc(n)}${g?`<small>${esc(g)}</small>`:""}</div>`).join("");box.hidden=!M.length};
  i.oninput=()=>{i.dataset.u="";show()};i.onfocus=show;i.onblur=()=>setTimeout(()=>{box.hidden=true},150);
  box.onmousedown=e=>{const d=e.target.closest("[data-u]");if(!d)return;e.preventDefault();i.value=d.dataset.n;i.dataset.u=d.dataset.u;box.hidden=true}}
function ddPickVal(id,L){const i=$("#"+id),v=i.value.trim();if(!v)return null;const u=i.dataset.u||(L.find(([,n])=>foldName(n)===foldName(v))||[])[0]||"";return {id:u,name:v}}

/* ---------- khung chung ---------- */
function ddFrame(m,title,sub,body,moiNoi){
  if(!DDS.d){m.innerHTML=(m.id==="dd-sub"?"":H(title,sub))+(DDS.err?`<div class="note red">${esc(DDS.err)}</div>`:`<p class="hint">Đang tải…</p>`);ddLoad().then(ddRerender).catch(()=>ddRerender());return false}
  const emb=m.id==="dd-sub";
  m.innerHTML=emb?body():moiNoi?H(title,sub)+body():H(title,sub)+`<div class="filters" style="gap:6px;margin-bottom:12px">${Object.entries(DD_NOI).map(([k,t])=>`<button class="btn sm${DDS.noi===k?" pri":""}" data-ddnoi="${k}">${t}</button>`).join("")}<span class="hint" style="margin:0 0 0 6px">Đang xem đồ ở ${DD_NOI[DDS.noi]}</span></div>`+body();
  m.querySelectorAll("[data-ddnoi]").forEach(b=>b.onclick=()=>{DDS.noi=b.dataset.ddnoi;try{localStorage.setItem("dd_noi",DDS.noi)}catch(e){}renderMain()});
  m.querySelectorAll("[data-ddtab]").forEach(b=>b.onclick=()=>{const[k,v]=b.dataset.ddtab.split(":");DDS.tab[k]=v;renderMain()});
  m.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{PAGE=b.dataset.go;render();scrollTo(0,0)});
  if(!document.getElementById("dd-css")){const s=document.createElement("style");s.id="dd-css";s.textContent=DD_CSS;document.head.appendChild(s)}
  return true;
}
const DD_CSS=`.ddview{overflow-x:auto;white-space:nowrap;min-width:0}
.ddbar{display:flex;gap:10px;align-items:flex-end;margin-bottom:14px;border-bottom:1px solid var(--line,#e6e8f0)}.ddbar .ddview{flex:1;flex-wrap:nowrap;margin:0;border-bottom:0;overflow-y:hidden;scrollbar-width:none}.ddbar .ddact{padding-bottom:6px}.ddact{display:flex;gap:6px;flex:none}
.ddseg{display:inline-flex;border:1px solid var(--line,#e6e8f0);border-radius:10px;overflow:hidden;background:var(--surface,#fff)}.ddseg button{border:0;background:transparent;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;color:inherit}.ddseg button+button{border-left:1px solid var(--line,#e6e8f0)}.ddseg button.on{background:#ece9fd;color:#4b3fd1;font-weight:600}.ddsep{width:1px;align-self:stretch;background:var(--line,#e6e8f0);margin:0 4px}
@media(max-width:760px){.ddbar{flex-wrap:wrap}.ddact{width:100%;justify-content:flex-end}}
.ddpk{position:relative}.ddbuoc{display:flex!important;flex-wrap:wrap!important;gap:4px;overflow:visible!important;white-space:normal!important;max-width:none!important}table.ddt td:has(>.ddbuoc){white-space:normal!important;overflow:visible!important;text-overflow:clip!important;min-width:240px}.ddbuoc span{font-size:11.5px;padding:2px 8px;border-radius:99px;background:#f1f2f6;color:#8a8fa3;white-space:nowrap}.ddbuoc .ok{background:#e7f6ec;color:#1f8a4c}.ddbuoc .cur{background:#ece9fd;color:#4b3fd1;font-weight:600}.ddbuoc .tl{background:#fde8ec;color:#c2264b;font-weight:600}.ddtag{display:inline-block;font-size:11px;padding:1px 7px;border-radius:6px;background:#f1f2f6;color:#555b70;margin-top:3px}.tbtq{cursor:pointer}.tbtq>.kpi{height:100%}.ddpk-l small{color:var(--muted);margin-left:6px;font-weight:400}.ddpk-l{position:absolute;left:0;right:0;top:100%;z-index:60;background:var(--surface,#fff);border:1px solid var(--line,#e6e8f0);border-radius:10px;box-shadow:0 8px 24px rgba(30,30,60,.12);max-height:260px;overflow:auto}.ddpk-l div{padding:9px 12px;cursor:pointer;font-weight:500}.ddpk-l div:hover{background:#f1eefe}
.tbclk{cursor:pointer}.tbdot{width:9px;height:9px;border-radius:50%;flex:none!important;padding:0!important}
.tbld{display:grid;grid-template-columns:330px minmax(0,1fr);gap:14px;align-items:start}.tblist{background:var(--surface,#fff);border:1px solid var(--line,#e6e8f0);border-radius:18px;overflow:auto;max-height:70vh}
.tbli{display:flex;gap:10px;align-items:center;padding:9px 12px;border-top:1px solid var(--line,#eef0f5);cursor:pointer}.tbli:first-child{border-top:0}.tbli.on{background:#f0f1ff;box-shadow:inset 3px 0 #4b54d1}
.tbic{width:34px;height:34px;border-radius:10px;background:#eef0ff;display:grid;place-items:center;font-weight:700;color:#4b54d1;font-size:11px;flex:none}.tbic.big{width:48px;height:48px;border-radius:14px;font-size:14px}
.tbtx{flex:1;min-width:0}.tbtx b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tbtx .hint{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tbh{display:flex;gap:12px;align-items:flex-start}.tbma{color:#4b54d1;font-weight:600}.tbback{display:none;margin-bottom:8px}
.tbtabs{display:flex;gap:16px;border-bottom:1px solid var(--line,#e6e8f0);margin:14px 0 10px}.tbtabs button{border:0;background:none;padding:8px 0;cursor:pointer;color:var(--muted,#6b7390);font:inherit}.tbtabs button.on{color:#4b54d1;font-weight:600;box-shadow:inset 0 -2px #4b54d1}
.tbkv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:24px}.tbkv div{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid var(--line,#eef0f5)}.tbkv span{color:var(--muted,#6b7390)}.tbkv b{text-align:right;font-weight:500}
.tbqr{display:flex;gap:14px;align-items:center;border:1px solid var(--line,#e6e8f0);border-radius:14px;padding:12px;margin-top:12px}.tbqr svg{width:96px;height:96px;flex:none}
.tbtl{border-left:2px solid #e3e6f3;margin-left:6px;padding-left:14px}.tbtl>div{position:relative;padding:6px 0}.tbtl>div::before{content:"";position:absolute;left:-20px;top:12px;width:10px;height:10px;border-radius:50%;background:#4b54d1}
.tbcam{background:#1c1f33;color:#fff;border-radius:14px;padding:10px;text-align:center;margin-bottom:10px}.tbcam video{width:100%;max-height:260px;border-radius:10px;background:#000}.tbcam p{margin:6px 0 0;font-size:13px}
@media(max-width:760px){.tbld{grid-template-columns:1fr}.tbld .tbthe{display:none}.tbld.open .tbthe{display:block}.tbld.open .tblist{display:none}.tbback{display:inline-flex}.tbkv{grid-template-columns:1fr}}
.ddrow{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line,#ece9f7)}.ddrow>div{flex:1;font-size:13.5px}
@media(max-width:760px){table.ddt{min-width:0!important;width:100%}table.ddt thead{display:none}table.ddt tr{display:block;border-bottom:1px solid #ece9f7;padding:10px 12px}table.ddt td{display:inline-block;border:0!important;padding:2px 8px 2px 0!important;text-align:left!important;font-size:13px;vertical-align:top}table.ddt td:first-child{display:block;font-weight:700}table.ddt td.ddact{display:block;padding-top:6px!important}}`;
const ddTabs=(k,L)=>L.map(([v,t,n])=>`<button class="btn sm${DDS.tab[k]===v?" pri":""}" data-ddtab="${k}:${v}">${t}${n?` <b>${n}</b>`:""}</button>`).join("");
const ddOpen=html=>{$("#drawerIn").innerHTML=html;$("#drawer").hidden=false};
const ddBtns=L=>L.map(([t,a,cls])=>`<button class="btn sm${cls?" "+cls:""}" data-dda="${a}">${t}</button>`).join(" ");
/* ---------- Các bước của phiếu (chị Hoa duyệt demo 19/12/2026) ---------- */
const ddCeoCan=x=>Math.round((+x.sl||0)*(+x.gia||0))>=((DDS.d&&DDS.d.nguong)||5e6);
const ddChoCeo=x=>x.st==="ql"&&!!x.ql_at&&!x.ceo_at;
const ddGiaoXong=x=>x.st==="huy"||(x.st==="xong"&&!!x.giao&&x.giao.nhan);
function ddBuoc(k,x){let L,i;
  if(k==="mau"){L=["Gửi","Lead duyệt","Kho xuất","HCNS nhận về","HCNS giao","Người xin nhận"];
    i=x.st==="tl"?0:x.st==="lead"?1:x.st==="kho"?(x.xk?3:2):x.st==="xong"?(!x.giao?4:x.giao.nhan?6:5):-1}
  else if(k==="mua"){const c=ddCeoCan(x)||!!x.ceo_at&&x.ceo_by!==x.user_id?1:0;L=["Gửi","Lead duyệt","Mua hàng duyệt"].concat(c?["CEO duyệt"]:[],["Mua về","HCNS giao","Người dùng nhận"]);
    i=x.st==="tl"?0:x.st==="lead"?1:ddChoCeo(x)?3:x.st==="ql"?2:x.st==="mua"?3+c:x.st==="xong"?(!x.giao?4+c:x.giao.nhan?6+c:5+c):-1}
  else{L=["Gửi","HCNS giao","Người mượn nhận","Trả đồ","HCNS nhận lại"];
    i=x.st==="cho"?1:x.st==="dang"?(x.ky_nhan_at?3:2):x.st==="tra_cho"?4:x.st==="tra"?5:-1}
  if(i<0)return `<div class="ddbuoc"><span class="tl">Đã hủy</span></div>`;
  return `<div class="ddbuoc">${L.map((t,j)=>`<span class="${j<i?"ok":j===i?(x.st==="tl"?"tl":"cur"):""}">${j<i?"✓ ":""}${j===i&&x.st==="tl"?"Bị trả lại, sửa và gửi lại":t}</span>`).join("")}</div>`}
/* Phiếu mới khi đang xem "Tất cả": hỏi lấy / nhận ở Văn phòng hay Nhà máy trước. */
const ddNoiF=()=>DDS.noi||DDS.noiF||"vp";
function ddNoiChon(fn){if(DDS.noi){fn();return}
  ddOpen(`<h2>Văn phòng hay Nhà máy?</h2><div class="filters" style="gap:8px;margin-top:12px">${Object.entries(DD_NOI).map(([k,t])=>`<button class="btn pri" data-ddnf="${k}">${t}</button>`).join("")}<button class="btn" onclick="closeDrawer()">Đóng</button></div>`);
  $$("[data-ddnf]").forEach(b=>b.onclick=()=>{DDS.noiF=b.dataset.ddnf;fn()})}
function ddWireActs(m,fn){m.querySelectorAll("[data-dda]").forEach(b=>b.onclick=e=>{e.stopPropagation();fn(b.dataset.dda,b)})}

/* ---------- 2. Danh mục & tồn ---------- */
function pDdTon(m){
  const ok=ddFrame(m,"Đồ dùng & thiết bị","Số lượng tồn, vị trí, người đang giữ",()=>{
    const d=DDS.d,n=DDS.noi,q=foldName(DDS.q),hr=ddMe().hr;
    /* Máy đã có mã riêng ở phần Thiết bị thì không hiện lại ở đây. */
    const coMa=new Set(TBS.d?TBS.d.tb.map(t=>t.item_id).filter(Boolean):[]);
    const lop=DDS.view==="th"?(DDS.thl||"th"):DDS.view;
    const L=d.items.filter(i=>i.active&&!coMa.has(i.id)&&(["ts","cc","th"].includes(DDS.view)?ddLop(i)===lop:ddLoc(i,DDS.loai))&&(!q||foldName(i.ten+" "+i.ma).includes(q))&&(i.ton[n]||ddDangMuon(i.id,n)||i["min_"+n]||i["cho_"+n]||DDS.q||DDS.all));
    return `<div class="filters" style="gap:6px">${DDS.view==="th"?[["th","Đồ tiêu hao"],["mau","Hàng mẫu"]].map(([k,t])=>`<button class="btn sm${lop===k?" pri":""}" data-ddthl="${k}">${t}</button>`).join(""):["ts","cc"].includes(DDS.view)?"":DD_LOC.map(([k,t])=>`<button class="btn sm${DDS.loai===k?" pri":""}" data-ddloai="${k}">${t}</button>`).join("")}
     <input id="dd-q" placeholder="Tìm tên, mã" value="${esc(DDS.q)}" style="max-width:200px;margin-left:auto"><label class="inl"><input type="checkbox" id="dd-all"${DDS.all?" checked":""}> Cả đồ chưa có ở ${DD_NOI[n]}</label>${hr?`<button class="btn pri" id="dd-them">＋ Thêm đồ</button><button class="btn" id="dd-kk">Kiểm kê</button>`:""}</div>
    <section class="card flush"><div class="tbl"><table class="ddt"><thead><tr><th>Mã</th><th>Tên</th><th>Loại</th><th class="n">Trên kệ</th><th class="n">Đang mượn</th><th>Ai đang giữ</th><th>Để ở đâu</th><th class="n">Mức tối thiểu</th><th>Trạng thái</th></tr></thead><tbody>
    ${L.map(i=>{const mu=ddMuon(i.id,n);return `<tr data-ddi="${i.id}" style="cursor:pointer"><td class="mono">${esc(i.ma)}</td><td><b>${esc(i.ten)}</b>${i.kt?`<div class="hint" style="margin:0">Kế toán quản lý giá trị${i.ts_ma?" · "+esc(i.ts_ma):""}</div>`:""}${i.loai==="mau"?`<div class="hint" style="margin:0">Mã kho thành phẩm ${esc(i.kho_code||"")}</div>`:""}</td><td>${ddLoaiTxt(i)}</td><td class="n">${ddN(i.ton[n])} ${esc(i.dvt)}</td><td class="n">${ddMuonTra(i.loai)?ddN(ddDangMuon(i.id,n)):"—"}</td><td>${mu.map(x=>`${esc(x.p.user_name)} ${ddN(x.sl)}`).join(", ")||'<span class="hint">—</span>'}</td><td>${esc(i["cho_"+n]||"")}</td><td class="n">${i["min_"+n]?ddN(i["min_"+n]):"—"}</td><td>${ddSt(i,n)}</td></tr>`}).join("")||`<tr><td colspan="9" class="hint">Chưa có đồ nào ở ${DD_NOI[n]}.${hr?" Bấm ＋ Thêm đồ để khai báo.":""}</td></tr>`}</tbody></table></div></section>
    ${["ts","cc","th"].includes(DDS.view)?"":`<p class="hint">Tài sản, công cụ: cùng các món ở Tài sản & CCDC của Kế toán (Kế toán giữ giá trị, phân bổ; ở đây theo dõi số lượng, để đâu, ai giữ). Mua qua phiếu chi hoặc đơn mua là tự vào đây. Đồ tiêu hao (giấy ăn, giấy in, nước…) không ghi từng lần lấy: HCNS kiểm kê, số chênh coi là đã dùng. Hàng mẫu lấy từ kho thành phẩm qua Yêu cầu hàng mẫu.</p>`}`});
  if(!ok)return;
  m.querySelectorAll("[data-ddloai]").forEach(b=>b.onclick=()=>{DDS.loai=b.dataset.ddloai;renderMain()});
  m.querySelectorAll("[data-ddthl]").forEach(b=>b.onclick=()=>{DDS.thl=b.dataset.ddthl;renderMain()});
  const q=$("#dd-q");if(q)q.oninput=()=>{DDS.q=q.value;const p=q.selectionStart;renderMain();const x=$("#dd-q");if(x){x.focus();x.setSelectionRange(p,p)}};
  $("#dd-all").onchange=e=>{DDS.all=e.target.checked;renderMain()};
  m.querySelectorAll("[data-ddi]").forEach(r=>r.onclick=()=>ddThe(r.dataset.ddi));
  if($("#dd-them"))$("#dd-them").onclick=()=>ddFormItem();
  if($("#dd-kk"))$("#dd-kk").onclick=()=>ddKiemKe();
}
function ddFormItem(it){if(typeof khoLoad==="function"&&!(KHO.items&&KHO.items.size)&&!DDS.khoTry){DDS.khoTry=1;khoLoad().catch(()=>{})}
  const n=DDS.noi,e=!!it;it=it||{loai:DDS.loai||"tb",dvt:"cái",gia:0,min_vp:0,min_nm:0,cho_vp:"",cho_nm:""};
  ddOpen(`<h2>${e?"Sửa "+esc(it.ten):"Thêm đồ vào danh mục"}</h2><form class="frm" id="ddf" onsubmit="return false">
   <div class="row4"><label class="field">Loại<select id="ddf-loai"${e&&it.loai==="mau"?" disabled":""}>${opt(Object.entries(DD_LOAI).filter(([k])=>!e||k!=="mau"||it.loai==="mau"),it.loai)}</select></label>
   <label class="field" style="grid-column:span 2" id="ddf-tenw">Tên<input id="ddf-ten" value="${esc(it.ten||"")}" placeholder="VD: Đèn LED 60W"></label>
   <label class="field" id="ddf-khow" hidden>Mã kho thành phẩm<input id="ddf-kho" list="ddf-khol" placeholder="Gõ mã hoặc tên"><datalist id="ddf-khol">${typeof KHO!=="undefined"&&KHO.items?[...KHO.items.values()].filter(x=>["TP","HH","COMBO"].includes(x.cls)&&x.active!==0).map(x=>`<option value="${esc(x.code)}">${esc(x.name)}</option>`).join(""):""}</datalist></label>
   <label class="field">Đơn vị<input id="ddf-dvt" value="${esc(it.dvt)}"></label></div>
   <div class="row4"><label class="field">Giá mua 1 cái (đ)<input id="ddf-gia" type="number" value="${it.gia||0}"></label><label class="field">Mã ở Sổ CCDC kế toán (nếu có)<input id="ddf-ts" value="${esc(it.ts_ma||"")}"></label></div>
   ${Object.entries(DD_NOI).map(([k,t])=>`<div class="row4"><label class="field">${e?"":"Đang có ở "+t}${e?`<span>${t}</span>`:`<input id="ddf-ton-${k}" type="number" value="0">`}</label><label class="field">Mức tối thiểu (${t})<input id="ddf-min-${k}" type="number" value="${it["min_"+k]||0}"></label><label class="field" style="grid-column:span 2">Để ở đâu (${t})<input id="ddf-cho-${k}" value="${esc(it["cho_"+k]||"")}" placeholder="VD: Tủ thiết bị P.Marketing"></label></div>`).join("")}
   <p class="hint">Mức tối thiểu chỉ dùng cho hàng mẫu và đồ tiêu hao: dưới mức thì Tổng quan nhắc lập đề nghị mua. Đồ mua qua Đề nghị mua thì web tự thêm vào danh mục.</p>
   <div id="ddf-e"></div><div class="filters" style="justify-content:flex-end">${e?`<button class="btn danger" id="ddf-an">Ngừng theo dõi</button>`:""}<button class="btn" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="ddf-ok">Lưu</button></div></form>`);
  const sw=()=>{const mau=$("#ddf-loai").value==="mau"&&!e;$("#ddf-khow").hidden=!mau;$("#ddf-tenw").hidden=mau};$("#ddf-loai").onchange=sw;sw();
  if($("#ddf-an"))$("#ddf-an").onclick=async()=>{try{await ddApi("/item/"+it.id,{method:"PATCH",body:JSON.stringify({active:false})});closeDrawer();ddRe("Đã ngừng theo dõi "+it.ten)}catch(er){ddErr(er)}};
  $("#ddf-ok").onclick=async()=>{const b={ten:$("#ddf-ten").value,dvt:$("#ddf-dvt").value,gia:+$("#ddf-gia").value||0,ts_ma:$("#ddf-ts").value,min_vp:+$("#ddf-min-vp").value||0,min_nm:+$("#ddf-min-nm").value||0,cho_vp:$("#ddf-cho-vp").value,cho_nm:$("#ddf-cho-nm").value};
    try{if(e)await ddApi("/item/"+it.id,{method:"PATCH",body:JSON.stringify(it.loai==="mau"?b:{...b,loai:$("#ddf-loai").value})});
      else await ddPost("/item",{...b,loai:$("#ddf-loai").value,kho_code:$("#ddf-kho").value.trim(),ton_vp:+$("#ddf-ton-vp").value||0,ton_nm:+$("#ddf-ton-nm").value||0});
      closeDrawer();ddRe("Đã lưu")}catch(er){$("#ddf-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
}
function ddKiemKe(){const n=DDS.noi,coMa=new Set(TBS.d?TBS.d.tb.map(t=>t.item_id).filter(Boolean):[]),L=DDS.d.items.filter(i=>i.active&&!coMa.has(i.id)&&(i.ton[n]||i["min_"+n]||i["cho_"+n]));
  ddOpen(`<h2>Kiểm kê đồ dùng · ${DD_NOI[n]}</h2><p class="hint">Đếm thực tế trên kệ (không tính đồ đang cho mượn). Đồ tiêu hao: số chênh coi là đã dùng. Thiết bị thiếu thì ghi lý do.</p>
   <label class="field" style="max-width:200px">Ngày kiểm<input type="date" id="ddk-d" value="${ddToday()}" max="${ddToday()}"></label>
   <div class="tbl"><table><thead><tr><th>Đồ</th><th class="n">Sổ</th><th class="n">Đếm được</th><th class="n">Chênh</th><th>Ghi chú</th></tr></thead><tbody>${L.map(i=>`<tr data-kid="${i.id}"><td>${esc(i.ten)}<div class="hint" style="margin:0">${DD_LOAI[i.loai]}</div></td><td class="n">${ddN(i.ton[n])}</td><td class="n"><input type="number" class="ddk-dem" value="${i.ton[n]}" data-so="${i.ton[n]}" style="width:76px;text-align:right"></td><td class="n ddk-c">0</td><td><input class="ddk-n" placeholder="${ddMuonTra(i.loai)?"VD: hỏng 1":""}"></td></tr>`).join("")}</tbody></table></div>
   <div id="ddk-e"></div><div class="filters" style="justify-content:flex-end;margin-top:12px"><button class="btn" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="ddk-ok">Lưu kiểm kê</button></div>`);
  $$("#drawerIn .ddk-dem").forEach(x=>x.oninput=()=>{x.closest("tr").querySelector(".ddk-c").textContent=ddN(+x.value-+x.dataset.so)});
  $("#ddk-ok").onclick=async()=>{const lines=$$("#drawerIn tr[data-kid]").map(r=>({item_id:r.dataset.kid,dem:+r.querySelector(".ddk-dem").value,note:r.querySelector(".ddk-n").value}));
    try{const r=await ddPost("/kk",{noi:n,ngay:$("#ddk-d").value,lines});closeDrawer();ddRe(r.chenh?`Đã lưu, ${r.chenh} món có chênh lệch`:"Đã lưu, khớp sổ")}catch(er){$("#ddk-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
}
async function ddThe(id){const i=ddIt(id),n=DDS.noi,hr=ddMe().hr,mu=ddMuon(id,n);
  const K={dau:"Khai báo",kk:"Kiểm kê",giao:"Giao đi",tra:"Trả lại",hong:"Hỏng / mất",mau:"Kho xuất mẫu về",mua:"Mua về"},rf=r=>!r||/^(pc|ts)/i.test(r)?"":String(r).replace(/^PMR:.*/,"");
  const draw=ls=>ddOpen(`<h2>${esc(i.ten)}</h2><p class="hint">${esc(i.ma)} · ${ddLoaiTxt(i)}${i["cho_"+n]?" · để ở "+esc(i["cho_"+n]):""}</p>
   <div class="grid kpis">${Object.entries(DD_NOI).map(([k,t])=>kpi("Trên kệ "+t,ddN(i.ton[k])+" "+esc(i.dvt),ddMuonTra(i.loai)?ddN(ddDangMuon(id,k))+" đang mượn":"")).join("")}${i.gia?kpi("Giá mua",ddN(i.gia)+" đ"):""}</div>
   ${mu.length?`<h3>Ai đang giữ</h3>${mu.map(x=>`<div class="ddrow"><div>${esc(x.p.user_name)} · ${ddN(x.sl)} ${esc(i.dvt)} <span class="hint">(${x.p.id}, hạn ${ddHan(x.p.han)})</span></div>${hr?`<button class="btn sm" data-ddthu="${x.p.id}">Thu hồi</button>`:""}</div>`).join("")}`:""}
   ${i.kt?`<p class="hint">Có ở sổ ${i.kt==="TS"?"Tài sản cố định":"Công cụ dụng cụ"} của Kế toán${i.ts_ma?" ("+esc(i.ts_ma)+")":""}: giá trị và phân bổ tính ở đó; ở đây theo dõi số lượng, để đâu, ai giữ.</p>`:""}
   <h3>Lịch sử</h3><div class="tbl"><table><tbody>${ls?ls.map(r=>`<tr><td>${ddDmy(r.ngay)}</td><td>${DD_NOI[r.noi]}</td><td>${K[r.kind]||r.kind}${rf(r.ref)?" · "+esc(rf(r.ref)):""}<div class="hint" style="margin:0">${esc(r.note||"")} · ${esc(r.by_name||"")}</div></td><td class="n">${r.qty>0?"+":""}${ddN(r.qty)}</td></tr>`).join("")||'<tr><td class="hint">Chưa có</td></tr>':'<tr><td class="hint">Đang tải…</td></tr>'}</tbody></table></div>
   ${hr?`<div id="ddh" hidden><div class="row4"><label class="field">Số lượng<input type="number" id="ddh-sl" value="1"></label><label class="field" style="grid-column:span 3">Lý do<input id="ddh-ly" placeholder="Hỏng gì / mất ở đâu"></label></div><div id="ddh-e"></div><p><button class="btn pri" id="ddh-ok">Ghi hỏng / mất (${DD_NOI[n]})</button></p></div>`:""}
   <div class="filters" style="justify-content:flex-end;margin-top:12px">${hr?`<button class="btn" id="ddt-h">Báo hỏng / mất</button><button class="btn" id="ddt-s">Sửa</button>${mu.length===1?`<button class="btn" data-ddthu="${mu[0].p.id}">Thu hồi</button>`:""}${(i.ton[n]||0)>0?`<button class="btn pri" id="ddt-cap">Cấp phát</button>`:""}`:""}<button class="btn" onclick="closeDrawer()">Đóng</button></div>`);
  const wire=()=>{if(!hr)return;$("#ddt-s").onclick=()=>ddFormItem(i);if($("#ddt-cap"))$("#ddt-cap").onclick=()=>ddPhieu(id);$$("#drawerIn [data-ddthu]").forEach(b=>b.onclick=()=>{const p=mu.find(x=>x.p.id===b.dataset.ddthu);if(p)ddTra(p.p)});$("#ddt-h").onclick=()=>{$("#ddh").hidden=false};
    $("#ddh-ok").onclick=async()=>{try{await ddPost("/hong",{item_id:id,noi:n,sl:+$("#ddh-sl").value,ly_do:$("#ddh-ly").value});closeDrawer();ddRe("Đã ghi")}catch(er){$("#ddh-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}}};
  draw(null);wire();try{const ls=await ddApi("/item/"+id);if(!$("#drawer").hidden){draw(ls);wire()}}catch(e){}
}

/* ---------- 3. Lấy – trả đồ ---------- */
const DD_LAY_ST={cho:["Chờ HCNS giao","amb"],dang:["Đang mượn","blu"],tra_cho:["Đã khai trả, chờ nhận lại","vio"],tra:["Đã trả","grn"],huy:["Đã hủy","gry"]};
function pDdLay(m){
  const ok=ddFrame(m,"Lấy – trả đồ","Ai lấy, buổi quay nào, trả lại khi nào · ký nhận và trả trên web",()=>{
    const d=DDS.d,n=DDS.noi,me=ddMe(),A=d.lay.filter(p=>(!n||p.noi===n)&&(me.hr||p.user_id===me.id));
    const T={cho:A.filter(p=>p.st==="cho"),dang:A.filter(p=>["dang","tra_cho"].includes(p.st)),tra:A.filter(p=>["tra","huy"].includes(p.st))},L=T[DDS.tab.lay]||T.dang;
    return `<div class="filters" style="gap:6px">${DDS.phBar||""}${ddTabs("lay",[["cho","Chờ giao",T.cho.length],["dang","Đang mượn",T.dang.length],["tra","Đã trả",T.tra.length]])}<span style="margin-left:auto"></span><button class="btn pri" id="dd-new">＋ Phiếu lấy đồ</button></div>
    <section class="card flush"><div class="tbl"><table class="ddt"><thead><tr><th>Phiếu</th><th>Người lấy</th><th>Buổi quay / việc</th><th>Đồ lấy</th><th>Hạn trả</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${L.map(p=>{const chu=p.user_id===me.id,acts=[];
      if(p.st==="cho"){if(me.hr)acts.push(["Giao đồ","giao:"+p.id,"pri"]);if(me.hr||chu)acts.push(["Hủy","huy:"+p.id])}
      if(p.st==="dang"){if(chu&&!p.ky_nhan_at)acts.push(["Đã nhận đủ","ky:"+p.id,"pri"]);if(chu||me.hr)acts.push([me.hr?"Nhận lại đồ":"Trả đồ","tra:"+p.id,me.hr?"pri":""])}
      if(p.st==="tra_cho"&&me.hr)acts.push(["Nhận lại đồ","tra:"+p.id,"pri"]);
      acts.push(["In","in:"+p.id]);
      return `<tr><td class="mono">${p.id}${n?"":`<div class="hint" style="margin:0">${DD_NOI[p.noi]}</div>`}</td><td>${esc(p.user_name)}</td><td>${esc(p.shoot_txt||p.muc_dich||"")}</td><td style="font-size:13px">${p.lines.map(l=>`${ddN(l.sl)} ${esc(ddIt(l.item_id).ten)}${l.tra!=null&&p.st==="tra"?` <span class="hint">(trả ${ddN(l.tra)}${l.dung?", dùng hết "+ddN(l.dung):""}${l.tinh&&l.tinh!=="Tốt"?", "+esc(l.tinh.toLowerCase()):""})</span>`:""}`).join("<br>")}</td><td>${ddHan(p.han)}</td><td>${p.qua_han?pill("Quá hạn","red"):pill(...DD_LAY_ST[p.st])}${p.giao_name?`<div class="hint" style="margin:0">Giao: ${esc(p.giao_name)} ${ddHan(p.giao_at&&new Date(new Date(p.giao_at).getTime()+7*3600e3).toISOString())}</div>`:""}${p.st!=="cho"&&p.st!=="huy"?`<div class="hint" style="margin:0">${p.ky_nhan_at?"Người lấy đã ký nhận":"Người lấy chưa ký nhận"}</div>`:""}</td><td class="ddact" style="white-space:nowrap">${ddBtns(acts)}</td></tr>`}).join("")||`<tr><td colspan="7" class="hint">Không có phiếu</td></tr>`}</tbody></table></div></section>`});
  if(!ok)return;
  $("#dd-new").onclick=()=>ddNoiChon(()=>ddPhieu());
  ddWireActs(m,async(a)=>{const[k,id]=a.split(":");const p=DDS.d.lay.find(x=>x.id===id);
    try{if(k==="giao"){await ddPost("/lay/"+id+"/giao");DDS.tab.lay="dang";ddRe("Đã giao, chờ người lấy ký nhận")}
      else if(k==="ky"){await ddPost("/lay/"+id+"/ky");ddRe("Đã ký nhận")}
      else if(k==="huy"){if(!confirm("Hủy phiếu "+id+"?"))return;await ddPost("/lay/"+id+"/huy",{ly_do:"Hủy"});ddRe("Đã hủy")}
      else if(k==="tra")ddTra(p);else if(k==="in")ddIn(p)}catch(er){ddErr(er)}});
}
function ddPhieu(pre){
  const n=ddNoiF(),me=ddMe(),S=ddShoots(),I=DDS.d.items.filter(i=>i.active&&(i.ton[n]||0)>0);
  if(!I.length){toast("Chưa có đồ nào trên kệ "+DD_NOI[n]);return}
  const row=(id,sl)=>`<tr><td><select class="ddp-i">${opt(I.map(i=>[i.id,`${i.ten} (còn ${ddN(i.ton[n])} ${i.dvt})`]),id)}</select></td><td class="n"><input type="number" class="ddp-s" value="${sl}" min="1" style="width:64px;text-align:right"></td><td><button class="btn sm" type="button" onclick="this.closest('tr').remove()">✕</button></td></tr>`;
  const han=ddToday()+"T18:00";
  ddOpen(`<h2>${pre?"Cấp phát":"Phiếu lấy đồ"} · ${DD_NOI[n]}</h2><form class="frm" onsubmit="return false">
   <div class="row4">${me.hr?ddPickHtml("ddp-u","Người nhận","Gõ tên để tìm",me.name,me.id):`<label class="field">Người lấy<input value="${esc(me.name)}" disabled></label>`}
   <label class="field" style="grid-column:span 2">Buổi quay (từ Lịch quay)<select id="ddp-sq">${opt([["","Không thuộc buổi quay"]].concat(S.map(s=>[s.id,s.txt])),S[0]&&S[0].mine?S[0].id:"")}</select></label>
   <label class="field">Hạn trả<input type="datetime-local" id="ddp-han" value="${han}"></label></div>
   <label class="field" id="ddp-mdw">Lấy để làm gì<input id="ddp-md" placeholder="VD: quay livestream, chụp ảnh sản phẩm"></label>
   <div class="tbl"><table><thead><tr><th>Đồ</th><th class="n">Số lượng</th><th></th></tr></thead><tbody id="ddp-rows">${row(pre&&I.some(i=>i.id===pre)?pre:I[0].id,1)}</tbody></table></div>
   <p><button class="btn sm" type="button" id="ddp-add">＋ Thêm dòng</button></p>
   ${me.hr?`<label class="inl"><input type="checkbox" id="ddp-giao" checked> HCNS giao luôn (trừ kệ ngay)</label>`:`<p class="hint">Gửi xong: HCNS bấm "Giao đồ" khi đưa đồ; người lấy bấm "Đã nhận đủ" để ký nhận.</p>`}
   <div id="ddp-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" type="button" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="ddp-ok">Gửi phiếu</button></div></form>`);
  if(me.hr)ddPickWire("ddp-u",ddCrm());
  const md=()=>{$("#ddp-mdw").hidden=!!$("#ddp-sq").value};$("#ddp-sq").onchange=md;md();
  $("#ddp-add").onclick=()=>$("#ddp-rows").insertAdjacentHTML("beforeend",row(I[Math.min(I.length-1,$$("#ddp-rows tr").length)].id,1));
  $("#ddp-ok").onclick=async e=>{e.target.disabled=true;const sq=$("#ddp-sq").value,s=S.find(x=>x.id===sq);
    const b={noi:n,shoot_id:sq,shoot_txt:s?s.txt:"",muc_dich:$("#ddp-md").value,han:$("#ddp-han").value,lines:$$("#ddp-rows tr").map(r=>({item_id:r.querySelector(".ddp-i").value,sl:+r.querySelector(".ddp-s").value}))};
    if(me.hr){const u=ddPickVal("ddp-u",ddCrm());if(!u||!u.id){e.target.disabled=false;$("#ddp-e").innerHTML=`<div class="note red">Gõ tên rồi chọn người trong danh sách hiện ra</div>`;return}b.user_id=u.id;b.giao=$("#ddp-giao").checked}
    try{const r=await ddPost("/lay",b);closeDrawer();DDS.tab.lay=r.st==="cho"?"cho":"dang";ddRe(r.st==="cho"?"Đã gửi, chờ HCNS giao":"Đã giao "+r.id)}catch(er){e.target.disabled=false;$("#ddp-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
}
function ddTra(p){const me=ddMe(),voN=l=>+((/Còn vỏ ([\d.]+)/.exec(l.note||"")||[])[1]||0);
  ddOpen(`<h2>${me.hr?"Nhận lại đồ":"Trả đồ"} · ${p.id}</h2><p class="hint">${esc(p.user_name)} · ${esc(p.shoot_txt||p.muc_dich||"")}</p><div class="tbl"><table><thead><tr><th>Đồ</th><th class="n">Đã lấy</th><th class="n">Trả lại</th><th>Phần không trả</th><th>Ghi chú</th></tr></thead><tbody>
   ${p.lines.map(l=>{const i=ddIt(l.item_id),tb=ddMuonTra(i.loai),tra=l.tra!=null?l.tra:tb?l.sl:0;return `<tr data-lid="${l.id}" data-sl="${l.sl}" data-tb="${tb?1:0}"><td>${esc(i.ten)}</td><td class="n">${ddN(l.sl)}</td><td class="n"><input type="number" class="ddt-t" value="${tra}" min="0" max="${l.sl}" style="width:64px;text-align:right">${i.loai==="mau"?`<div class="hint" style="margin:4px 0 0">còn vỏ <input type="number" class="ddt-v" value="${voN(l)}" min="0" max="${l.sl}" style="width:56px;text-align:right"></div>`:""}</td><td>${tb?`<select class="ddt-s">${opt([["","—"],["Hỏng","Hỏng"],["Mất","Mất"]],l.tinh&&l.tinh!=="Tốt"?l.tinh:"")}</select>`:`<span class="hint ddt-d">dùng hết ${ddN(l.sl-tra)}</span>`}</td><td><input class="ddt-n" value="${esc(l.note||"")}"></td></tr>`}).join("")}</tbody></table></div>
   <p class="hint">${me.hr?"Bấm xác nhận = HCNS đã nhận lại đồ, đồ trả về kệ.":"Gửi xong, HCNS kiểm và bấm nhận lại."} Thiết bị trả thiếu phải chọn Hỏng hoặc Mất. Hàng mẫu chỉ còn vỏ: ghi ở "còn vỏ".</p>
   <div id="ddt-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="ddt-ok">${me.hr?"Xác nhận đã nhận lại":"Gửi trả đồ"}</button></div>`);
  const dh=r=>{const d=r.querySelector(".ddt-d"),v=r.querySelector(".ddt-v"),t=+r.querySelector(".ddt-t").value||0,vo=v?+v.value||0:0;if(d)d.textContent="hết "+ddN(Math.max(0,+r.dataset.sl-t-vo))+(vo?", còn vỏ "+ddN(vo):"")};
  $$("#drawerIn .ddt-t,#drawerIn .ddt-v").forEach(x=>x.oninput=()=>dh(x.closest("tr")));$$("#drawerIn tr[data-lid]").forEach(dh);
  $("#ddt-ok").onclick=async e=>{e.target.disabled=true;const lines=$$("#drawerIn tr[data-lid]").map(r=>({id:+r.dataset.lid,tra:+r.querySelector(".ddt-t").value||0,tinh:r.querySelector(".ddt-s")?r.querySelector(".ddt-s").value:"",note:r.querySelector(".ddt-n").value,...(r.querySelector(".ddt-v")?{vo:+r.querySelector(".ddt-v").value||0}:{})}));
    try{const r=await ddPost("/lay/"+p.id+"/tra",{lines});closeDrawer();DDS.tab.lay=r.st==="tra"?"tra":"dang";ddRe(r.st==="tra"?"Đã nhận lại đồ":"Đã gửi, chờ HCNS nhận lại")}catch(er){e.target.disabled=false;$("#ddt-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
}
/* Biên bản mượn – trả để in / lưu (ký trên web: giờ HCNS giao, giờ người lấy bấm nhận, giờ HCNS nhận lại). */
function ddIn(p){const t=s=>s?new Date(s).toLocaleString("vi-VN"):"—";
  const w=window.open("","_blank");if(!w){toast("Trình duyệt chặn cửa sổ in");return}
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${p.id}</title><style>body{font-family:Arial,sans-serif;padding:24px;font-size:14px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:6px}h2{margin:0 0 4px}</style>
   <h2>BIÊN BẢN MƯỢN – TRẢ ĐỒ ${p.id}</h2><p>Nơi: ${DD_NOI[p.noi]} · Người lấy: <b>${esc(p.user_name)}</b> · ${esc(p.shoot_txt||p.muc_dich||"")} · Hạn trả: ${ddHan(p.han)}</p>
   <table><tr><th>Đồ</th><th>Số lấy</th><th>Trả lại</th><th>Dùng hết / hỏng / mất</th><th>Ghi chú</th></tr>${p.lines.map(l=>`<tr><td>${esc(ddIt(l.item_id).ten)}</td><td>${ddN(l.sl)}</td><td>${l.tra!=null?ddN(l.tra):""}</td><td>${l.dung?"dùng hết "+ddN(l.dung):l.tinh&&l.tinh!=="Tốt"?esc(l.tinh):""}</td><td>${esc(l.note||"")}</td></tr>`).join("")}</table>
   <p>HCNS giao: ${esc(p.giao_name||"—")} lúc ${t(p.giao_at)} · Người lấy ký nhận trên web lúc ${t(p.ky_nhan_at)}</p><p>Người lấy khai trả lúc ${t(p.tra_khai_at)} · HCNS nhận lại: ${esc(p.tra_name||"—")} lúc ${t(p.tra_at)}</p><script>print()<\/script>`);w.document.close();
}

/* ---------- 4. Yêu cầu hàng mẫu từ xưởng ---------- */
const DD_MAU_ST={lead:["Chờ Lead phòng duyệt","amb"],kho:["Chờ kho xuất","blu"],nhan:["Kho đã xuất, chờ HCNS nhận","vio"],xong:["Đã về, chờ HCNS giao","blu"],giao:["Đã giao, chờ người xin nhận","vio"],danhan:["Người xin đã nhận","grn"],tl:["Trả lại","red"],huy:["Đã hủy","gry"]};
const ddMauSt=x=>x.st==="kho"&&x.xk?"nhan":x.st==="xong"&&x.giao?(x.giao.nhan?"danhan":"giao"):x.st;
function pDdMau(m){
  const ok=ddFrame(m,"Yêu cầu hàng mẫu","Xin mẫu → Lead phòng duyệt → kho thành phẩm xuất (phiếu xuất kho thật) → HCNS nhận về",()=>{
    const d=DDS.d,n=DDS.noi,me=ddMe();
    const mine=x=>me.hr||me.kho||x.user_id===me.id||(me.lead&&x.pb===me.pb)||me.ceo;
    const A=d.mau.filter(x=>(!n||x.noi===n)&&mine(x)),T={cho:A.filter(x=>!ddGiaoXong(x)),xong:A.filter(ddGiaoXong)},L=T[DDS.tab.mau]||T.cho;
    const acts=x=>{const s=ddMauSt(x),a=[];
      if(s==="lead"&&(me.ceo||(me.lead&&me.pb===x.pb&&x.user_id!==me.id)))a.push(["Duyệt","ok:"+x.id,"pri"],["Trả lại","tl:"+x.id]);
      if(s==="kho"&&me.kho)a.push(["Xuất kho","xk:"+x.id,"pri"]);
      if(s==="nhan"&&me.hr)a.push(["Đã nhận về","nh:"+x.id,"pri"]);
      if(s==="xong"&&me.hr)a.push(["Giao cho người xin","gx:"+x.id,"pri"]);
      if(s==="tl"&&x.user_id===me.id)a.push(["Sửa và gửi lại","gl:"+x.id,"pri"]);
      if(["lead","kho","tl"].includes(s)&&(x.user_id===me.id||me.hr))a.push(["Hủy","huy:"+x.id]);return a};
    return `<div class="filters" style="gap:6px">${DDS.phBar||""}${ddTabs("mau",[["cho","Đang chạy",T.cho.length],["xong","Đã xong",T.xong.length]])}<span style="margin-left:auto"></span><button class="btn pri" id="dd-ym">＋ Yêu cầu hàng mẫu</button></div>
    <section class="card flush"><div class="tbl"><table class="ddt"><thead><tr><th>Mã</th><th>Người xin</th><th>Hàng mẫu</th><th class="n">Số lượng</th><th>Dùng cho</th><th>Cần trước</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${L.map(x=>`<tr><td class="mono">${x.id}${n?"":`<div class="hint" style="margin:0">${DD_NOI[x.noi]}</div>`}</td><td>${esc(x.user_name)}</td><td><b>${esc(x.kho_ten||x.kho_code)}</b><div class="hint" style="margin:0">${esc(x.kho_code)}${x.xk?" · phiếu xuất "+esc(x.xk.doc_no):""}</div>${String(x.ghi_chu||"").startsWith(DD_VO)?`<span class="ddtag">${DD_VO}</span>`:""}</td><td class="n">${ddN(x.sl)} ${esc(x.kho_dvt)}${x.xk&&x.xk.sl!==x.sl?`<div class="hint" style="margin:0">kho xuất ${ddN(x.xk.sl)}</div>`:""}</td><td>${esc(x.shoot_txt||x.ghi_chu||"")}</td><td>${ddDmy(x.can_ngay)}</td><td>${pill(...DD_MAU_ST[ddMauSt(x)])}${x.lead_name&&x.st!=="lead"?`<div class="hint" style="margin:0">${x.st==="tl"?"Trả lại":"Duyệt"}: ${esc(x.lead_name)}</div>`:""}${x.ly_do?`<div class="hint" style="margin:0">${esc(x.ly_do)}</div>`:""}</td><td class="ddact" style="white-space:nowrap">${ddBtns(acts(x))}</td></tr>`).join("")||`<tr><td colspan="8" class="hint">Không có</td></tr>`}</tbody></table></div></section>`});
  if(!ok)return;
  $("#dd-ym").onclick=()=>ddNoiChon(()=>ddFormMau());
  ddWireActs(m,async a=>{const[k,id]=a.split(":"),x=DDS.d.mau.find(y=>y.id===id);
    try{if(k==="ok"){await ddPost("/mau/"+id+"/duyet",{});ddRe("Đã duyệt, chuyển kho xuất")}
      else if(k==="tl"){const ly=prompt("Lý do trả lại?");if(!ly)return;await ddPost("/mau/"+id+"/duyet",{ok:false,ly_do:ly});ddRe("Đã trả lại")}
      else if(k==="huy"){const ly=prompt("Lý do hủy?");if(ly===null)return;await ddPost("/mau/"+id+"/huy",{ly_do:ly});ddRe("Đã hủy")}
      else if(k==="nh"){await ddPost("/mau/"+id+"/nhan");ddRe("Đã nhận về "+DD_NOI[x.noi])}
      else if(k==="gx"){if(!confirm(`Giao ${ddN(x.nhan_sl||x.sl)} ${x.kho_ten||x.kho_code} cho ${x.user_name}?`))return;await ddPost("/mau/"+id+"/giao");ddRe("Đã giao, chờ "+x.user_name+" bấm Đã nhận")}
      else if(k==="gl")ddFormMau(x)
      else if(k==="xk")ddXuat(x)}catch(er){ddErr(er)}});
}
function ddFormMau(x){if(x){ddFormMauLai(x);return}const n=ddNoiF(),S=ddShoots(),I=typeof KHO!=="undefined"&&KHO.items?[...KHO.items.values()].filter(x=>["TP","HH","COMBO"].includes(x.cls)&&x.active!==0):[];
  const coSan=DDS.d.items.filter(i=>i.loai==="mau"&&i.ton[n]>0);
  ddOpen(`<h2>Yêu cầu hàng mẫu từ xưởng · về ${DD_NOI[n]}</h2><form class="frm" onsubmit="return false">
   <label class="field">Sản phẩm (mã kho thành phẩm)<input id="ym-ma" list="ym-l" placeholder="Gõ mã hoặc tên sản phẩm"><datalist id="ym-l">${I.map(x=>`<option value="${esc(x.code)}">${esc(x.name)}</option>`).join("")}</datalist></label>
   <div class="row4"><label class="field">Số lượng<input id="ym-sl" type="number" value="1" min="1"></label><label class="field">Cần trước ngày<input type="date" id="ym-can" value="${ddToday()}"></label>
   <label class="field" style="grid-column:span 2">Dùng cho buổi quay<select id="ym-sq">${opt([["","Không thuộc buổi quay"]].concat(S.map(s=>[s.id,s.txt])),S[0]&&S[0].mine?S[0].id:"")}</select></label></div>
   <label class="field">Lấy để<select id="ym-kieu"><option value="">Dùng cả chai</option><option value="vo">Chỉ dùng vỏ chai + tem (không dùng ruột)</option></select></label>
   <label class="field">Ghi chú / dùng làm gì<input id="ym-gc" placeholder="VD: lấy loại vỏ mới"></label>
   ${coSan.length?`<p class="hint">${DD_NOI[n]} đang còn: ${coSan.map(i=>`${esc(i.ten)} ${ddN(i.ton[n])}`).join(" · ")}. Nếu còn đủ, lấy tại kệ bằng Phiếu lấy đồ, không cần đề nghị xuất kho.</p>`:""}
   <div id="ym-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" type="button" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="ym-ok">Gửi yêu cầu</button></div></form>`);
  if(typeof khoLoad==="function"&&!I.length&&!DDS.khoTry){DDS.khoTry=1;khoLoad().then(()=>{if(!$("#drawer").hidden&&$("#ym-l"))ddFormMau()}).catch(()=>{})}
  $("#ym-ok").onclick=async e=>{e.target.disabled=true;const sq=$("#ym-sq").value,s=S.find(x=>x.id===sq);
    try{const r=await ddPost("/mau",{noi:n,kho_code:$("#ym-ma").value.trim(),sl:+$("#ym-sl").value,can_ngay:$("#ym-can").value,shoot_id:sq,shoot_txt:s?s.txt:"",ghi_chu:[$("#ym-kieu").value==="vo"?DD_VO:"",$("#ym-gc").value.trim()].filter(Boolean).join(" · ")});
      closeDrawer();DDS.tab.mau="cho";ddRe(r.st==="lead"?"Đã gửi, chờ Lead phòng duyệt":"Đã gửi kho xuất")}catch(er){e.target.disabled=false;$("#ym-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
}
const DD_VO="Chỉ dùng vỏ chai + tem";
function ddFormMauLai(x){
  ddOpen(`<h2>Sửa và gửi lại · ${x.id}</h2><p><b>${esc(x.kho_ten||x.kho_code)}</b> · ${DD_NOI[x.noi]}</p>${x.ly_do?`<div class="note amb">Lý do trả lại: ${esc(x.ly_do)}</div>`:""}<form class="frm" onsubmit="return false">
   <div class="row4"><label class="field">Số lượng<input id="yl-sl" type="number" value="${x.sl}" min="1"></label></div>
   <label class="field">Ghi chú / dùng làm gì<input id="yl-gc" value="${esc(x.ghi_chu||"")}"></label>
   <div id="yl-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" type="button" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="yl-ok">Gửi lại</button></div></form>`);
  $("#yl-ok").onclick=async e=>{e.target.disabled=true;
    try{const r=await ddPost("/mau/"+x.id+"/gui-lai",{sl:+$("#yl-sl").value,ghi_chu:$("#yl-gc").value});closeDrawer();ddRe(r.st==="lead"?"Đã gửi lại, chờ Lead phòng duyệt":"Đã gửi lại, chờ kho xuất")}catch(er){e.target.disabled=false;$("#yl-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}}}
function ddXuat(x){
  ddOpen(`<h2>Xuất kho hàng mẫu · ${x.id}</h2><p>Web lập <b>Phiếu xuất kho</b> ở Kho thành phẩm:</p><div class="tbl"><table><tbody><tr><td>Lý do</td><td><b>Hàng mẫu Marketing</b></td></tr><tr><td>Sản phẩm</td><td>${esc(x.kho_code)} · ${esc(x.kho_ten)}</td></tr>
   <tr><td>Số lượng</td><td><input type="number" id="xk-sl" value="${x.sl}" style="width:80px"> ${esc(x.kho_dvt)} <span class="hint">(xin ${ddN(x.sl)})</span></td></tr><tr><td>Ngày xuất</td><td><input type="date" id="xk-d" value="${ddToday()}"></td></tr><tr><td>Nơi nhận</td><td>HCNS · ${DD_NOI[x.noi]} (${esc(x.user_name)} xin)</td></tr></tbody></table></div>
   <label class="field">Ghi chú (xuất ít hơn số xin thì ghi lý do)<input id="xk-gc"></label>
   <p class="hint">Phiếu này giống mọi phiếu xuất kho khác: xem, hủy ở Kho thành phẩm › Phiếu xuất kho.</p>
   <div id="xk-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="xk-ok">Xuất kho</button></div>`);
  $("#xk-ok").onclick=async e=>{const sl=+$("#xk-sl").value;if(!(sl>0)){$("#xk-e").innerHTML=`<div class="note red">Số lượng phải lớn hơn 0</div>`;return}
    if(sl<x.sl&&!$("#xk-gc").value.trim()){$("#xk-e").innerHTML=`<div class="note red">Xuất ít hơn số xin: ghi lý do</div>`;return}
    e.target.disabled=true;
    try{const r=await svApi("/api/hub/kho/docs",{method:"POST",body:JSON.stringify({type:"XK",date:$("#xk-d").value,partner:"HCNS · "+DD_NOI[x.noi],ref_no:x.id,kind:"Hàng mẫu Marketing",note:[x.id,x.user_name,x.shoot_txt,x.ghi_chu,$("#xk-gc").value.trim()].filter(Boolean).join(" · "),lines:[{item:x.kho_code,qty:sl}]})});
      closeDrawer();if(typeof KHO!=="undefined"&&KHO)KHO.at=0;ddRe("Đã lập phiếu xuất kho "+r.no+((r.warnings||[]).length?" · "+r.warnings.join(" "):""))}catch(er){e.target.disabled=false;$("#xk-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
}

/* ---------- 5. Đề nghị mua đồ dùng ---------- */
const DD_MUA_ST={lead:["Chờ Lead phòng duyệt","amb"],ql:["Chờ Quản lý mua hàng duyệt","amb"],ceo:["Chờ CEO duyệt","amb"],mua:["Đã duyệt, chờ mua","blu"],xong:["Đã mua về, chờ HCNS giao","blu"],giao:["Đã giao, chờ người dùng nhận","vio"],danhan:["Người dùng đã nhận","grn"],tl:["Cần sửa","red"],huy:["Đã hủy","gry"]};
const ddMuaSt=x=>ddChoCeo(x)?"ceo":x.st==="xong"&&x.giao?(x.giao.nhan?"danhan":"giao"):x.st;
function pDdMua(m){
  const ok=ddFrame(m,"Đề nghị mua đồ dùng","Gửi → Lead phòng duyệt → Quản lý mua hàng duyệt → mua về nhập tồn, phiếu chi vào Sổ chi phí",()=>{
    const d=DDS.d,n=DDS.noi,me=ddMe();
    const mine=x=>me.hr||me.ql||me.ceo||x.user_id===me.id||(me.lead&&x.pb===me.pb);
    const A=d.mua.filter(x=>(!n||x.noi===n)&&mine(x)),T={cho:A.filter(x=>!ddGiaoXong(x)),xong:A.filter(ddGiaoXong)},L=T[DDS.tab.mua]||T.cho;
    const acts=x=>{const a=[];
      if(x.st==="lead"&&(me.ceo||(me.lead&&me.pb===x.pb&&x.user_id!==me.id)))a.push(["Duyệt","ok:"+x.id,"pri"],["Cần sửa","tl:"+x.id]);
      if(x.st==="ql"&&!ddChoCeo(x)&&me.ql)a.push(["Duyệt","ok:"+x.id,"pri"],["Cần sửa","tl:"+x.id]);
      if(ddChoCeo(x)&&me.ceo)a.push(["Duyệt","ok:"+x.id,"pri"],["Cần sửa","tl:"+x.id]);
      if(x.st==="mua"&&(me.hr||me.ql))a.push(["Đã mua về","nh:"+x.id,"pri"]);
      if(x.st==="xong"&&!x.giao&&(me.hr||me.ql))a.push(["Giao cho người dùng","gx:"+x.id,"pri"]);
      if(x.st==="tl"&&x.user_id===me.id)a.push(["Sửa, gửi lại","gl:"+x.id,"pri"]);
      if(["lead","ql","mua","tl"].includes(x.st)&&(x.user_id===me.id||me.hr))a.push(["Hủy","huy:"+x.id]);return a};
    return `<div class="filters" style="gap:6px">${DDS.phBar||""}${ddTabs("mua",[["cho","Đang chạy",T.cho.length],["xong","Đã xong",T.xong.length]])}<span style="margin-left:auto"></span><button class="btn pri" id="dd-dm">＋ Đề nghị mua</button></div>
    <section class="card flush"><div class="tbl"><table class="ddt"><thead><tr><th>Mã</th><th>Người đề nghị</th><th>Đồ cần mua</th><th class="n">Số lượng</th><th class="n">Thành tiền</th><th>Lý do</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${L.map(x=>`<tr><td class="mono">${x.id}${n?"":`<div class="hint" style="margin:0">${DD_NOI[x.noi]}</div>`}</td><td>${esc(x.user_name)}</td><td><b>${esc(x.ten)}</b>${x.link?`<div class="hint" style="margin:0">${/^https?:\/\//.test(x.link)?`<a href="${esc(x.link)}" target="_blank" rel="noopener">Link / báo giá</a>`:esc(x.link)}</div>`:""}</td><td class="n">${ddN(x.st==="xong"?x.thuc_sl:x.sl)} ${esc(x.dvt)}</td><td class="n">${ddN(x.st==="xong"?x.thuc_tien:x.sl*x.gia)}</td><td>${esc(x.ly_do)}</td><td>${pill(...DD_MUA_ST[ddMuaSt(x)])}${x.lead_name?`<div class="hint" style="margin:0">Lead: ${esc(x.lead_name)}</div>`:""}${x.ql_name?`<div class="hint" style="margin:0">Mua hàng: ${esc(x.ql_name)}</div>`:""}${x.ceo_name&&x.ceo_by!==x.user_id?`<div class="hint" style="margin:0">CEO: ${esc(x.ceo_name)}</div>`:""}${x.giao&&x.giao.kind==="tb"?`<div class="hint" style="margin:0">Mã máy: ${esc(x.giao.ma)}</div>`:""}${x.ly_do_tl?`<div class="hint" style="margin:0">${esc(x.ly_do_tl)}</div>`:""}${x.pc_id?`<div class="hint" style="margin:0">Có phiếu chi ở Sổ chi phí</div>`:""}</td><td class="ddact" style="white-space:nowrap">${ddBtns(acts(x))}</td></tr>`).join("")||`<tr><td colspan="8" class="hint">Không có</td></tr>`}</tbody></table></div></section>`});
  if(!ok)return;
  $("#dd-dm").onclick=()=>ddNoiChon(()=>ddFormMua());
  ddWireActs(m,async a=>{const[k,id]=a.split(":"),x=DDS.d.mua.find(y=>y.id===id);
    try{if(k==="ok"){const r=await ddPost("/mua/"+id+"/duyet",{});ddRe(r.st==="ql"?"Đã duyệt, chuyển Quản lý mua hàng":r.st==="ceo"?"Đã duyệt, chuyển CEO duyệt":"Đã duyệt, chờ mua")}
      else if(k==="gx")ddMuaGiao(x)
      else if(k==="tl"){const ly=prompt("Cần sửa gì?");if(!ly)return;await ddPost("/mua/"+id+"/duyet",{ok:false,ly_do:ly});ddRe("Đã trả lại")}
      else if(k==="huy"){const ly=prompt("Lý do hủy?");if(ly===null)return;await ddPost("/mua/"+id+"/huy",{ly_do:ly});ddRe("Đã hủy")}
      else if(k==="gl")ddFormMua(x);else if(k==="nh")ddMuaVe(x)}catch(er){ddErr(er)}});
}
function ddFormMua(x){const n=x?x.noi:ddNoiF(),I=DDS.d.items.filter(i=>i.active&&i.loai!=="mau");
  ddOpen(`<h2>${x?"Sửa, gửi lại "+x.id:"Đề nghị mua đồ dùng · "+DD_NOI[n]}</h2><form class="frm" onsubmit="return false">
   ${x?`<p><b>${esc(x.ten)}</b> · cần sửa: ${esc(x.ly_do_tl||"")}</p>`:`<div class="row4"><label class="field" style="grid-column:span 2">Đồ cần mua<select id="dm-i">${opt([["","Đồ mới (chưa có trong danh mục)"]].concat(I.map(i=>[i.id,i.ten+" (còn "+ddN(i.ton[n])+" "+i.dvt+")"])),"")}</select></label>
   <label class="field" id="dm-tw" style="grid-column:span 2">Tên đồ mới<input id="dm-ten" placeholder="VD: Micro không dây cài áo"></label></div>
   <div class="row4" id="dm-lw"><label class="field">Loại<select id="dm-loai">${opt(Object.entries(DD_LOAI).filter(([k])=>k!=="mau"),"th")}</select></label><label class="field">Đơn vị<input id="dm-dvt" value="cái"></label></div>`}
   <div class="row4"><label class="field">Số lượng<input id="dm-sl" type="number" value="${x?x.sl:1}" min="1"></label><label class="field">Đơn giá dự kiến (đ)<input id="dm-g" type="number" value="${x?x.gia:0}"></label></div>
   <label class="field">Lý do<input id="dm-ly" value="${esc(x?x.ly_do:"")}" placeholder="VD: quay 2 người cùng lúc thiếu micro"></label>${x?"":`<label class="field">Link / báo giá (nếu có)<input id="dm-link" placeholder="Dán link sản phẩm"></label>`}
   <p class="hint" id="dm-h"></p><div id="dm-e"></div>
   <div class="filters" style="justify-content:flex-end"><button class="btn" type="button" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="dm-ok">${x?"Gửi lại":"Gửi đề nghị"}</button></div></form>`);
  const up=()=>{const t=(+$("#dm-sl").value||0)*(+$("#dm-g").value||0);$("#dm-h").innerHTML=`Thành tiền dự kiến <b>${ddN(t)} đ</b>. Lead phòng duyệt, rồi Quản lý mua hàng duyệt${t>=((DDS.d&&DDS.d.nguong)||5e6)?", rồi CEO duyệt":""}.`};
  ["#dm-sl","#dm-g"].forEach(s=>$(s).oninput=up);up();
  if(!x){const sw=()=>{const moi=!$("#dm-i").value;$("#dm-tw").hidden=!moi;$("#dm-lw").hidden=!moi};$("#dm-i").onchange=()=>{sw();const it=DDS.d.items.find(i=>i.id===$("#dm-i").value);if(it&&it.gia){$("#dm-g").value=it.gia;up()}};sw()}
  $("#dm-ok").onclick=async e=>{e.target.disabled=true;
    try{const r=x?await ddPost("/mua/"+x.id+"/gui-lai",{sl:+$("#dm-sl").value,gia:+$("#dm-g").value,ly_do:$("#dm-ly").value})
      :await ddPost("/mua",{noi:n,item_id:$("#dm-i").value,ten:$("#dm-ten").value,loai:$("#dm-loai").value,dvt:$("#dm-dvt").value,sl:+$("#dm-sl").value,gia:+$("#dm-g").value,ly_do:$("#dm-ly").value,link:$("#dm-link").value});
      closeDrawer();DDS.tab.mua="cho";ddRe({lead:"Đã gửi, chờ Lead phòng duyệt",ql:"Đã gửi, chờ duyệt",mua:"Đã gửi, chờ mua"}[r.st]||"Đã gửi")}catch(er){e.target.disabled=false;$("#dm-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
}
/* Nhóm chi phí cho phiếu chi nháp: nhà máy → G16 (vật tư, đồ dùng xưởng); thiết bị / công cụ từ 2 triệu một cái → G28 (kế toán ghi tăng CCDC);
   thiết bị quay → G11 (công cụ Marketing); còn lại → G21 (văn phòng). */
const ddNhomChi=(x,sl,tien)=>{const loai=x.item_id?ddIt(x.item_id).loai:x.loai,mot=sl>0?tien/sl:0;
  if(ddMuonTra(loai)&&mot>=2e6)return ["G28","Không tính"];if(x.noi==="nm")return ["G16","Sản xuất"];if(loai==="tb")return ["G11","Chung"];return ["G21","Chung"]};
function ddMuaVe(x){
  ddOpen(`<h2>Đã mua về · ${x.id}</h2><p><b>${esc(x.ten)}</b> · ${DD_NOI[x.noi]}</p><form class="frm" onsubmit="return false"><div class="row4"><label class="field">Số thực nhận<input type="number" id="mv-sl" value="${x.sl}"></label><label class="field">Tiền thực trả (đ)<input type="number" id="mv-t" value="${Math.round(x.sl*x.gia)}"></label><label class="field">Trả bằng<select id="mv-ht">${opt(["Chuyển khoản","Tiền mặt","Nhân viên ứng trước"],"Chuyển khoản")}</select></label><label class="field">Ngày mua<input type="date" id="mv-d" value="${ddToday()}" max="${ddToday()}"></label></div>
   <div class="row4"><label class="field" style="grid-column:span 2">Người nhận tiền / nơi mua<input id="mv-nn" placeholder="VD: Shopee, cửa hàng…"></label>${x.item_id?"":`<label class="field" style="grid-column:span 2">Để ở đâu<input id="mv-cho" placeholder="VD: Tủ hành chính"></label>`}</div>
   ${typeof mhManage==="function"&&mhManage()?`<label class="field">Ảnh hóa đơn<input type="file" id="mv-f" accept="image/*,application/pdf" multiple></label>`:`<p class="hint">Ảnh hóa đơn: gửi kế toán gắn vào phiếu chi.</p>`}
   <p class="hint" id="mv-h"></p><div id="mv-e"></div>
   <div class="filters" style="justify-content:flex-end"><button class="btn" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="mv-ok">Lưu</button></div></form>`);
  const up=()=>{const sl=+$("#mv-sl").value||0,t=+$("#mv-t").value||0,[g]=ddNhomChi(x,sl,t),dm=(typeof scDM==="function"?scDM():[]).find(r=>r[0]===g);
    $("#mv-h").innerHTML=`Lưu xong: tồn tăng ${ddN(sl)} ${esc(x.dvt)} ở ${DD_NOI[x.noi]}; web lập phiếu chi ${ddN(t)} đ chờ kế toán xác nhận (nhóm ${g}${dm?" "+esc(dm[1]):""}).${g==="G28"?" Thiết bị từ 2 triệu: kế toán ghi tăng ở Tài sản & CCDC.":""}`};
  ["#mv-sl","#mv-t"].forEach(s=>$(s).oninput=up);up();
  $("#mv-ok").onclick=async e=>{const sl=+$("#mv-sl").value,t=+$("#mv-t").value,ngay=$("#mv-d").value,ht=$("#mv-ht").value;e.target.disabled=true;
    const pcId=t>0?uid("pc"):"";
    try{await ddPost("/mua/"+x.id+"/xong",{thuc_sl:sl,thuc_tien:t,tra_bang:ht,ngay_mua:ngay,pc_id:pcId,cho:$("#mv-cho")?$("#mv-cho").value:""});
      if(pcId){const[g,k]=ddNhomChi(x,sl,t);let ct="";try{ct=typeof scSoPhieu==="function"?scSoPhieu(ngay):""}catch(er){}
        const row={id:pcId,tkc:"",tkn:"",d:ngay,ct:ct||"PC-"+ngay.slice(0,7)+"-DD",lct:"Phiếu chi",dg:`Mua ${x.ten} (${x.id}, ${DD_NOI[x.noi]})`,tk:ht==="Tiền mặt"?"1111":"1121",t,g,k,gc:x.ly_do+(ht==="Nhân viên ứng trước"?" · hoàn ứng cho người mua":""),dn:"",bp:x.noi==="nm"?"Sản xuất":"Văn phòng",nn:$("#mv-nn").value.trim(),ht:ht==="Tiền mặt"?"Tiền mặt":"Chuyển khoản",src:"dodung",dd:x.id,by:ME.name,at:Date.now(),st:"Chờ duyệt"};
        DB.mutate(ME.name,"ghi phiếu chi mua đồ dùng "+x.id,dt=>{(dt.pcCho=dt.pcCho||[]).push(row)});
        for(const f of [...($("#mv-f")?$("#mv-f").files:[])]){try{const fx=await mhPrepFile(f);await svApi("/api/hub/kho/mh/costs/"+pcId+"/files",{method:"POST",body:JSON.stringify(fx)})}catch(er){toast("Ảnh hóa đơn chưa gửi được: "+er.message+". Gửi lại ở phiếu chi.")}}}
      closeDrawer();DDS.tab.mua="xong";ddRe(pcId?"Đã nhập tồn, phiếu chi chờ kế toán xác nhận":"Đã nhập tồn")}catch(er){e.target.disabled=false;$("#mv-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
}

/* Giao đồ mua về cho người dùng: máy có mã riêng (mỗi cái một mã, dán tem) thêm ở Thiết bị và cấp phát luôn; đồ đếm số lượng lập phiếu lấy đồ đã giao. */
function ddMuaGiao(x){const it=ddIt(x.item_id),sl=x.thuc_sl||x.sl,nh=TBS.d?TBS.d.nhom:["Khác"],maR=it.loai==="tb"||it.loai==="cc";
  ddOpen(`<h2>Giao cho người dùng · ${x.id}</h2><p><b>${esc(x.ten)}</b> · ${ddN(sl)} ${esc(x.dvt)} · ${DD_NOI[x.noi]}</p><form class="frm" onsubmit="return false">
   ${ddPickHtml("mg-u","Giao cho","Gõ tên để tìm",x.user_name,x.user_id)}
   <label class="inl"><input type="checkbox" id="mg-ma"${maR?" checked":""}> Máy có mã riêng, dán tem QR (mỗi cái một mã)</label>
   <div class="row4" id="mg-mw"><label class="field">Loại máy<select id="mg-nh">${nh.map(k=>`<option${k===(nh.includes("Thiết bị quay")?"Thiết bị quay":"Khác")?" selected":""}>${esc(k)}</option>`).join("")}</select></label></div>
   <div class="row4" id="mg-sw"><label class="field">Số lượng giao<input type="number" id="mg-sl" value="${sl}" min="1"></label></div>
   <div id="mg-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" type="button" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="mg-ok">Giao</button></div></form>`);
  ddPickWire("mg-u",ddCrm());
  const sw=()=>{const m=$("#mg-ma").checked;$("#mg-mw").hidden=!m;$("#mg-sw").hidden=m};$("#mg-ma").onchange=sw;sw();
  $("#mg-ok").onclick=async e=>{const u=ddPickVal("mg-u",ddCrm());if(!u||!u.id){$("#mg-e").innerHTML=`<div class="note red">Gõ tên rồi chọn người trong danh sách hiện ra</div>`;return}
    e.target.disabled=true;
    try{if($("#mg-ma").checked){const n=Math.min(Math.round(sl),50),ids=[];
        for(let i=0;i<n;i++){const r=await tbPost("",{ten:x.ten,nhom:$("#mg-nh").value,noi:x.noi,item_id:x.item_id,ghi_chu:"Mua theo "+x.id});await tbPost("/"+r.id+"/cap",{giu_id:u.id});ids.push(r.id)}
        await ddPost("/mua/"+x.id+"/giao",{tb_ids:ids});if(TBS)TBS.at=0;closeDrawer();ddRe(`Đã thêm ${ids.length} máy và cấp phát cho ${u.name}. In tem QR ở Thiết bị.`)}
      else{await ddPost("/mua/"+x.id+"/giao",{user_id:u.id,sl:+$("#mg-sl").value});closeDrawer();ddRe("Đã giao, chờ "+u.name+" bấm Đã nhận")}}
    catch(er){e.target.disabled=false;$("#mg-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}}}

/* ---------- Phiếu chờ tôi duyệt (Lead, Quản lý mua hàng, CEO) ---------- */
function ddChoToiDuyet(){const d=DDS.d,me=ddMe(),laLead=x=>me.ceo||(me.lead&&x.pb===me.pb&&x.user_id!==me.id);
  return [...d.mau.filter(x=>x.st==="lead"&&laLead(x)).map(x=>({k:"mau",x})),
    ...d.mua.filter(x=>(x.st==="lead"&&laLead(x))||(x.st==="ql"&&!ddChoCeo(x)&&me.ql)||(ddChoCeo(x)&&me.ceo)).map(x=>({k:"mua",x}))]}
const ddNd=(k,x)=>k==="mau"?`<b>${ddN(x.sl)} ${esc(x.kho_ten||x.kho_code)}</b><div class="hint" style="margin:0">${esc(x.shoot_txt||x.ghi_chu||"")}</div>`
  :k==="mua"?`<b>${esc(x.ten)}</b> · ${ddN(x.sl)} ${esc(x.dvt)}<div class="hint" style="margin:0">${ddN(Math.round(x.sl*x.gia))} đ · ${esc(x.ly_do||"")}</div>`
  :`<b>${x.lines.map(l=>ddN(l.sl)+" "+esc(ddIt(l.item_id).ten)).join(", ")}</b><div class="hint" style="margin:0">${esc(x.shoot_txt||x.muc_dich||"")}${x.han?" · hạn trả "+ddHan(x.han):""}</div>`;
const DD_KIND={mau:"Xin hàng mẫu",mua:"Đề nghị mua",lay:"Mượn đồ"};
function pDdDuyet(m){
  const ok=ddFrame(m,"Phiếu chờ tôi duyệt","Hàng mẫu, đề nghị mua đồ dùng, thiết bị",()=>{const L=ddChoToiDuyet();
    return `<section class="card flush"><div class="tbl"><table class="ddt"><thead><tr><th>Phiếu</th><th>Người gửi</th><th>Nội dung</th><th>Đang đến bước nào</th><th></th></tr></thead><tbody>
    ${L.map(({k,x})=>`<tr><td class="mono">${x.id}<div><span class="ddtag">${DD_KIND[k]}</span></div></td><td>${esc(x.user_name)}<div class="hint" style="margin:0">${DD_NOI[x.noi]}</div></td><td>${ddNd(k,x)}</td><td>${ddBuoc(k,x)}</td><td class="ddact" style="white-space:nowrap">${ddBtns([["Duyệt","ok:"+k+":"+x.id,"pri"],[k==="mua"?"Cần sửa":"Trả lại","tl:"+k+":"+x.id]])}</td></tr>`).join("")||`<tr><td colspan="5" class="hint">Không có phiếu chờ duyệt.</td></tr>`}</tbody></table></div></section>`},1);
  if(!ok)return;
  ddWireActs(m,async a=>{const[t,k,id]=a.split(":");
    try{if(t==="ok"){const r=await ddPost(`/${k}/${id}/duyet`,{});ddRe({kho:"Đã duyệt, chuyển kho xuất",ql:"Đã duyệt, chuyển Quản lý mua hàng",ceo:"Đã duyệt, chuyển CEO duyệt",mua:"Đã duyệt, chờ mua"}[r.st]||"Đã duyệt")}
      else{const ly=prompt(k==="mua"?"Cần sửa gì?":"Lý do trả lại?");if(!ly)return;await ddPost(`/${k}/${id}/duyet`,{ok:false,ly_do:ly});ddRe("Đã trả lại người gửi")}}catch(er){ddErr(er)}});
}

/* ---------- 6. Của tôi ---------- */
function pDdToi(m){
  if(!TBS.d&&!TBS.busy&&!TBS.err)tbLoad().then(ddRerender).catch(()=>{});
  const ok=ddFrame(m,"Phiếu đồ dùng, hàng mẫu của tôi","Xin hàng mẫu, đề nghị mua thiết bị, mượn đồ đi quay · thiết bị được giao",()=>{
    const TB=TBS.d?TBS.d.tb.filter(t=>t.giu_id===ddMe().id):[];
    const d=DDS.d,me=ddMe(),mine=d.lay.filter(p=>p.user_id===me.id&&["cho","dang","tra_cho"].includes(p.st));
    const ym=d.mau.filter(x=>x.user_id===me.id&&["lead","kho"].includes(x.st)),dm=d.mua.filter(x=>x.user_id===me.id&&["lead","ql","mua","tl"].includes(x.st));
    const duyet=[...d.mau.filter(x=>x.st==="lead"&&(me.ceo||(me.lead&&x.pb===me.pb&&x.user_id!==me.id))).map(x=>[`<b>${x.id}</b> ${esc(x.user_name)} xin ${ddN(x.sl)} ${esc(x.kho_ten)}`,"vp_duyet"]),
      ...d.mau.filter(x=>x.st==="kho"&&!x.xk&&me.kho).map(x=>[`<b>${x.id}</b> chờ kho xuất ${ddN(x.sl)} ${esc(x.kho_ten)}`,"vp_mau"]),
      ...d.mua.filter(x=>(x.st==="lead"&&(me.ceo||(me.lead&&x.pb===me.pb&&x.user_id!==me.id)))||(x.st==="ql"&&!ddChoCeo(x)&&me.ql)||(ddChoCeo(x)&&me.ceo)).map(x=>[`<b>${x.id}</b> ${esc(x.user_name)} đề nghị mua ${esc(x.ten)} · ${ddN(x.sl*x.gia)} đ`,"vp_duyet"])];
    const lk=new Set([...d.mau,...d.mua].filter(x=>x.giao&&x.giao.kind==="lay").map(x=>x.giao.ids[0]));
    const P=[...d.mau.filter(x=>x.user_id===me.id).map(x=>({k:"mau",x})),...d.mua.filter(x=>x.user_id===me.id).map(x=>({k:"mua",x})),...d.lay.filter(p=>p.user_id===me.id&&!lk.has(p.id)).map(x=>({k:"lay",x}))]
      .sort((a,b)=>String(b.x.updated_at||b.x.created_at).localeCompare(String(a.x.updated_at||a.x.created_at)));
    const xong=({k,x})=>k==="lay"?["tra","huy"].includes(x.st):ddGiaoXong(x);
    const T={cho:P.filter(o=>!xong(o)),xong:P.filter(xong)},L=T[DDS.tab.toi]||T.cho;
    const acts=({k,x})=>{const a=[];
      if(x.st==="tl")a.push(["Sửa và gửi lại","gl:"+k+":"+x.id,"pri"]);
      if(k!=="lay"&&x.st==="xong"&&x.giao&&!x.giao.nhan)a.push(["Đã nhận",(x.giao.kind==="tb"?"tbn:":"ky:")+x.giao.ids.join(","),"pri"]);
      if(k==="lay"&&x.st==="dang"&&!x.ky_nhan_at)a.push(["Đã nhận đủ","ky:"+x.id,"pri"]);
      if(k==="lay"&&x.st==="dang")a.push(["Trả đồ","tra:"+x.id]);
      return a};
    return `<div class="grid kpis">${kpi("Đang xử lý",T.cho.length)}${kpi("Cần tôi bấm",T.cho.filter(o=>acts(o).length).length,"","var(--orange)")}${kpi("Đã xong",T.xong.length)}${duyet.length?kpi("Cần tôi duyệt / xuất",duyet.length,"","var(--orange)"):""}</div>
    ${duyet.length?`<section class="card"><div class="card-h"><h2>Cần duyệt / xuất</h2></div>${duyet.map(([t,g])=>`<div class="ddrow"><div>${t}</div><button class="btn sm pri" data-go="${g}">Mở</button></div>`).join("")}</section>`:""}
    ${TB.length?`<section class="card"><div class="card-h"><h2>Thiết bị được giao</h2></div>${TB.map(t=>`<div class="ddrow"><div><b>${esc(t.ma)}</b> · ${esc(t.ten)}<div class="hint" style="margin:0">Giao ${ddDmy(t.giu_tu)}${t.nhan_at?" · đã xác nhận":""}</div></div>${t.nhan_at?"":`<button class="btn sm pri" data-dda="tbnhan:${t.id}">Đã nhận</button>`}</div>`).join("")}</section>`:""}
    <div class="filters" style="gap:6px">${ddTabs("toi",[["cho","Đang xử lý",T.cho.length],["xong","Đã xong",T.xong.length]])}<span style="margin-left:auto"></span><button class="btn pri" data-ddmoi="mau">＋ Xin hàng mẫu</button><button class="btn pri" data-ddmoi="mua">＋ Đề nghị mua thiết bị</button><button class="btn pri" data-ddmoi="lay">＋ Mượn đồ đi quay</button></div>
    <section class="card flush"><div class="tbl"><table class="ddt"><thead><tr><th>Phiếu</th><th>Nội dung</th><th>Đang đến bước nào</th><th></th></tr></thead><tbody>
    ${L.map(o=>`<tr><td class="mono">${o.x.id}<div><span class="ddtag">${DD_KIND[o.k]}</span></div><div class="hint" style="margin:0">${DD_NOI[o.x.noi]}</div></td><td>${ddNd(o.k,o.x)}</td><td>${ddBuoc(o.k,o.x)}${o.x.st==="tl"&&(o.x.ly_do_tl||o.x.ly_do)?`<div class="hint" style="margin:4px 0 0">${esc(o.x.ly_do_tl||o.x.ly_do)}</div>`:""}</td><td class="ddact" style="white-space:nowrap">${ddBtns(acts(o))}</td></tr>`).join("")||`<tr><td colspan="4" class="hint">Chưa có phiếu.</td></tr>`}</tbody></table></div></section>`},1);
  if(!ok)return;
  m.querySelectorAll("[data-ddmoi]").forEach(b=>b.onclick=()=>ddNoiChon(()=>({mau:()=>ddFormMau(),mua:()=>ddFormMua(),lay:()=>ddPhieu()})[b.dataset.ddmoi]()));
  ddWireActs(m,async a=>{const[k,id,id2]=a.split(":");try{if(k==="tbnhan"){await tbPost("/"+id+"/nhan");tbRe("Đã xác nhận nhận máy")}
    else if(k==="tbn"){for(const t of id.split(","))await tbPost("/"+t+"/nhan").catch(()=>{});TBS.at=0;ddRe("Đã xác nhận nhận máy")}
    else if(k==="ky"){await ddPost("/lay/"+id+"/ky");ddRe("Đã ký nhận")}else if(k==="tra")ddTra(DDS.d.lay.find(p=>p.id===id))
    else if(k==="gl"){const x=(id==="mau"?DDS.d.mau:id==="mua"?DDS.d.mua:[]).find(y=>y.id===id2);if(id==="mau")ddFormMau(x);else if(id==="mua")ddFormMua(x)}}catch(er){ddErr(er)}});
}

/* ---------- Thiết bị theo từng máy (chị Hoa duyệt demo 11/12/2026) ----------
   Mỗi máy một mã, tem QR mở thẳng thẻ máy (#tb=MÃ). Ai giữ, để ở đâu, tình trạng, lịch sử, sửa chữa, kiểm kê quét mã.
   Máy chủ: /api/hub/dodung/tb (src/server/routes/thietBi.ts). HCNS quản lý cả hai nơi, Kho quản lý Nhà máy.
   Chọn nơi ở menu dọc (Tất cả / Văn phòng / Nhà máy, chị Hoa 11/12). Phần cũ (đồ đếm số lượng, lấy đồ, mẫu, mua) cần chọn một nơi. */
const TB_TT={tot:["Tốt","grn"],cu:["Cũ, trầy","amb"],sua:["Đang sửa","amb"],hong:["Hỏng","red"],mat:["Mất","red"],tl:["Đã thanh lý","gry"]};
const TB_KQ={khop:["Khớp","grn"],hong:["Hỏng","red"],sai:["Sai chỗ","amb"],khong:["Không thấy","red"]};
const TBS={d:null,at:0,busy:null,err:"",sel:"",tab:"tt",ng:"",kk:"",q:"",nhom:"",open:false,ph:"lay"};
{const m=/^#tb=([A-Za-z0-9-]+)/.exec(location.hash);if(m){TBS.qr=m[1].toUpperCase();DDS.view="tb"}}
const tbApi=(p,o)=>ddApi("/tb"+p,o);
const tbPost=(p,b)=>tbApi(p,{method:"POST",body:JSON.stringify(b||{})});
function tbLoad(force){
  if(!force&&TBS.d&&Date.now()-TBS.at<45000)return Promise.resolve(TBS.d);
  if(TBS.busy&&!force)return TBS.busy;
  TBS.busy=tbApi("").then(d=>{TBS.d=d;TBS.at=Date.now();TBS.err="";TBS.busy=null;return d}).catch(e=>{TBS.busy=null;TBS.err=e.message;throw e});
  return TBS.busy}
const tbRe=async t=>{await tbLoad(true).catch(()=>{});if(t)toast(t);renderMain()};
const tbNoiOk=t=>!DDS.noi||t.noi===DDS.noi;
const tbQl=noi=>{const me=(TBS.d||{}).me||{};return !!(me.hr||(me.kho&&noi==="nm"))};
const tbBy=k=>((TBS.d||{}).tb||[]).find(t=>t.id===k||t.ma===k);
const tbTag=t=>t.tt==="tot"?(t.giu_name?pill("Đang dùng","grn"):pill("Để chung","blu")):pill(...TB_TT[t.tt]);
const tbYm=s=>s?String(s).slice(0,7).split("-").reverse().join("/"):"—";
const tbAt=s=>s?ddDmy(s)+(String(s).length>10?" "+String(s).slice(11,16):""):"";
const tbUrl=t=>`${location.origin}/hub/#tb=${encodeURIComponent(t.ma)}`;
const tbQr=(t,px)=>typeof sxQr==="function"?sxQr(tbUrl(t),px):"";
const tbKkDang=noi=>((TBS.d||{}).kk||[]).find(k=>k.st==="dang"&&k.noi===noi);
/* Gửi sửa lâu chưa về: lần gửi sửa cuối quá 14 ngày. */
const tbSuaLau=t=>{if(t.tt!=="sua")return false;const l=[...t.ls].reverse().find(x=>x.kind==="gui_sua");return !!l&&(Date.now()-new Date(l.at+":00+07:00").getTime())>14*864e5};
function tbChuY(){const d=TBS.d,A=d.tb.filter(tbNoiOk),L=[];
  const nghi={};A.filter(t=>t.nghi).forEach(t=>{(nghi[t.giu_id]=nghi[t.giu_id]||[]).push(t)});
  Object.values(nghi).forEach(M=>L.push(["red",`${esc(M[0].giu_name)} đã nghỉ việc, còn giữ ${M.length} máy`,M.map(t=>t.ma).join(", "),()=>{DDS.view="ng";TBS.ng="id:"+M[0].giu_id}]));
  const cho=A.filter(t=>t.giu_id&&!t.nhan_at&&!t.nghi);if(cho.length)L.push(["blu",`${cho.length} máy chờ người nhận bấm "Đã nhận"`,cho.map(t=>t.ma+" "+esc(t.giu_name)).join(", "),()=>{DDS.view="tb";TBS.sel=cho[0].id}]);
  const sua=A.filter(tbSuaLau);if(sua.length)L.push(["amb","Gửi sửa quá 14 ngày chưa về",sua.map(t=>t.ma).join(", "),()=>{DDS.view="tb";TBS.sel=sua[0].id}]);
  const hm=A.filter(t=>t.tt==="hong"||t.tt==="mat");if(hm.length)L.push(["red",`${hm.length} máy hỏng hoặc mất, chờ xử lý`,"Sửa, thanh lý, Kế toán ghi giảm",()=>{DDS.view="tb";TBS.sel=hm[0].id}]);
  (DDS.noi?[DDS.noi]:["vp","nm"]).forEach(n=>{const k=tbKkDang(n);if(k){const tong=d.tb.filter(t=>t.noi===n&&t.tt!=="tl").length,da=Object.keys(k.kq).length;L.push(["vio",`Đang kiểm kê: ${esc(k.ten)}`,`Đã quét ${da}/${tong} máy`,()=>{DDS.view="kk";TBS.kk=k.id}])}});
  return L}
/* Việc của phần cũ (phiếu lấy đồ, hàng mẫu, đề nghị mua, đồ sắp hết) theo nơi đang xem. */
function tbViecCu(){const d=DDS.d;if(!d)return [];const L=[];
  (DDS.noi?[DDS.noi]:["vp","nm"]).forEach(n=>{const nm=DDS.noi?"":" · "+DD_NOI[n];
    d.lay.filter(p=>p.noi===n&&p.st==="cho").forEach(p=>L.push(["blu",`<b>${p.id}</b> ${esc(p.user_name)} xin lấy đồ${nm}`,"",n,"lay"]));
    d.lay.filter(p=>p.noi===n&&p.st==="tra_cho").forEach(p=>L.push(["blu",`<b>${p.id}</b> ${esc(p.user_name)} đã khai trả, chờ nhận lại${nm}`,"",n,"lay"]));
    d.lay.filter(p=>p.noi===n&&p.qua_han).forEach(p=>L.push(["red",`<b>${p.id}</b> quá hạn trả · ${esc(p.user_name)}${nm}`,"",n,"lay"]));
    d.mau.filter(x=>x.noi===n&&x.st==="kho"&&x.xk).forEach(x=>L.push(["vio",`<b>${x.id}</b> kho đã xuất hàng mẫu, chưa nhận về${nm}`,"",n,"mau"]));
    d.mua.filter(x=>x.noi===n&&x.st==="mua").forEach(x=>L.push(["amb",`<b>${x.id}</b> ${esc(x.ten)} đã duyệt, chờ mua${nm}`,"",n,"mua"]));
    d.items.filter(i=>i.active&&!ddMuonTra(i.loai)&&i["min_"+n]&&i.ton[n]<i["min_"+n]).forEach(i=>L.push(["amb",`<b>${esc(i.ten)}</b> còn ${ddN(i.ton[n])} ${esc(i.dvt)}, dưới mức tối thiểu${nm}`,"",n,"ton"]))});
  return L}
const tbDot=c=>`<span class="tbdot p-${c}"></span>`;

/* ---- Cần làm ---- */
function tbVTq(el){const d=TBS.d,A=d.tb.filter(t=>tbNoiOk(t)&&t.tt!=="tl"),g=A.filter(t=>t.giu_name).length,chung=A.filter(t=>!t.giu_name&&["tot","cu"].includes(t.tt)).length,x=A.filter(t=>["sua","hong","mat"].includes(t.tt)).length;
  const L=tbChuY(),C=tbViecCu(),gd=[];A.forEach(t=>t.ls.filter(l=>["cap","thu","nhan","gui_sua","ve"].includes(l.kind)).forEach(l=>gd.push({...l,t})));gd.sort((a,b)=>String(b.at).localeCompare(String(a.at))||b.id-a.id);
  const coMa=new Set(d.tb.map(t=>t.item_id).filter(Boolean)),DI=DDS.d?DDS.d.items.filter(i=>i.active&&!coMa.has(i.id)):[],nn=DDS.noi?[DDS.noi]:["vp","nm"];
  const dem=l=>DI.filter(i=>ddLop(i)===l&&nn.some(n=>(i.ton[n]||0)>0)).length,may=l=>A.filter(t=>tbLop(t)===l).length,het=DI.filter(i=>ddLop(i)==="th"&&nn.some(n=>i["min_"+n]&&i.ton[n]<i["min_"+n])).length;
  const nhom=(k,l,v,h)=>`<div class="tbtq" data-ddgo="${k}">${kpi(l,v,h)}</div>`;
  el.innerHTML=`<div class="grid kpis">${nhom("ts","Tài sản cố định",may("ts")+dem("ts"),"món, từ 30 triệu")}${nhom("cc","Công cụ dụng cụ",may("cc")+dem("cc"),`${may("cc")} máy có mã · ${dem("cc")} loại đếm số lượng`)}${nhom("th","Đồ tiêu hao",dem("th"),het?het+" loại dưới mức tối thiểu":"loại đang có")}</div>
  <div class="grid kpis" style="margin-top:12px">${kpi("Đã giao người, phòng",g,A.length?Math.round(g/A.length*100)+"% số máy":"")}${kpi("Để ở chỗ chung",chung,"không giao riêng ai")}${kpi("Sửa, hỏng, mất",x,"cần xử lý",x?"var(--red)":"")}</div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px">
  <section class="card"><div class="card-h"><h2>Cần chú ý</h2><span class="hint">${L.length+C.length} việc</span></div>
   ${L.map((x,i)=>`<div class="ddrow tbclk" data-tbcy="${i}">${tbDot(x[0])}<div><b>${x[1]}</b><div class="hint" style="margin:0">${esc(x[2])}</div></div></div>`).join("")}
   ${C.map(x=>`<div class="ddrow tbclk" data-tbcu="${x[3]}:${x[4]}">${tbDot(x[0])}<div>${x[1]}</div></div>`).join("")}
   ${L.length+C.length?"":'<p class="hint">Không có việc cần chú ý.</p>'}</section>
  <section class="card"><div class="card-h"><h2>Bàn giao gần đây</h2></div>${gd.slice(0,8).map(x=>`<div class="ddrow tbclk" data-tbsel="${x.t.id}"><div><b>${esc(x.t.ma)} · ${esc(x.t.ten)}</b><div class="hint" style="margin:0">${esc(x.txt)} · ${tbAt(x.at)}</div></div></div>`).join("")||`<p class="hint">Chưa có lần bàn giao nào.${tbQl(DDS.noi||"vp")?" Bấm ＋ Thêm thiết bị để khai báo máy.":""}</p>`}</section></div>`;
  el.querySelectorAll("[data-tbcy]").forEach(b=>b.onclick=()=>{L[+b.dataset.tbcy][3]();renderMain()});
  el.querySelectorAll("[data-tbcu]").forEach(b=>b.onclick=()=>{const[n,v]=b.dataset.tbcu.split(":");tbNoi(n);if(v==="ton")DDS.view="ton";else{DDS.view="ph";TBS.ph=v}renderMain()});
}

/* ---- Thiết bị: danh sách + thẻ ---- */
function tbVList(el){const d=TBS.d,q=foldName(TBS.q),L=d.tb.filter(t=>tbNoiOk(t)&&(!TBS.lop||tbLop(t)===TBS.lop)&&(!TBS.nhom||t.nhom===TBS.nhom)&&(!q||foldName(t.ma+" "+t.ten+" "+t.giu_name+" "+t.cho).includes(q)));
  if(!L.find(t=>t.id===TBS.sel))TBS.sel=(L[0]||{}).id||"";const t=tbBy(TBS.sel);
  el.innerHTML=`<div class="filters" style="gap:6px"><input id="tb-q" placeholder="Tìm mã, tên, người giữ" value="${esc(TBS.q)}" style="max-width:240px"><select id="tb-nhom"><option value="">Mọi loại</option>${d.nhom.map(n=>`<option${TBS.nhom===n?" selected":""}>${esc(n)}</option>`).join("")}</select><span class="hint">${L.length} máy</span><span style="margin-left:auto"></span>${L.length?`<button class="btn" id="tb-tem">In tem QR (${L.length})</button>`:""}</div>
  <div class="tbld${TBS.open?" open":""}"><div class="tblist">${L.map(x=>`<div class="tbli${x.id===TBS.sel?" on":""}" data-tbsel="${x.id}"><div class="tbic">${esc(x.ma.slice(0,2))}</div><div class="tbtx"><b>${esc(x.ten)}</b><div class="hint" style="margin:0">${esc(x.ma)} · ${esc(x.giu_name||x.cho||DD_NOI[x.noi])}</div></div>${tbTag(x)}</div>`).join("")||`<p class="hint" style="padding:12px">Chưa có thiết bị nào${DDS.noi?" ở "+DD_NOI[DDS.noi]:""}.</p>`}</div>
  <div class="tbthe">${t?tbThe(t):""}</div></div>`;
  const q0=$("#tb-q");q0.oninput=()=>{TBS.q=q0.value;const p=q0.selectionStart;renderMain();const x=$("#tb-q");if(x){x.focus();x.setSelectionRange(p,p)}};
  $("#tb-nhom").onchange=e=>{TBS.nhom=e.target.value;renderMain()};
  if($("#tb-tem"))$("#tb-tem").onclick=()=>tbIn(L);
  tbWire(el,t);
}
function tbThe(t){const kk=tbKkDang(t.noi),ql=tbQl(t.noi),it=t.item_id&&DDS.d?DDS.d.items.find(i=>i.id===t.item_id):null,sua=t.ls.filter(l=>l.kind==="gui_sua"||l.kind==="ve");
  return `<section class="card"><button class="btn sm tbback" data-tbback="1">‹ Danh sách</button>
  <div class="tbh"><div class="tbic big">${esc(t.ma.slice(0,2))}</div><div style="flex:1"><div class="tbma">${esc(t.ma)}</div><h2 style="margin:0">${esc(t.ten)}</h2><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${tbTag(t)}${pill(t.nhom||"Khác","gry")}${pill(DD_NOI[t.noi],"gry")}${t.nghi?pill("Người giữ đã nghỉ","red"):""}</div></div></div>
  ${kk&&ql&&t.tt!=="tl"?`<div class="note" style="margin:10px 0 0">Kiểm kê ${esc(kk.id)}: ${kk.kq[t.id]?"đã ghi "+TB_KQ[kk.kq[t.id]][0]+" · ":""}<span style="display:inline-flex;gap:6px;flex-wrap:wrap">${Object.entries(TB_KQ).filter(([k])=>k!=="khong").map(([k,v])=>`<button class="btn sm${kk.kq[t.id]===k?" pri":""}" data-tbkq="${kk.id}:${k}">${v[0]}</button>`).join("")}</span></div>`:""}
  ${ql&&t.tt!=="tl"?`<div class="filters" style="gap:6px;margin:12px 0 0">${t.giu_name?`<button class="btn pri" data-tba="thu">Thu hồi</button><button class="btn" data-tba="cap">Chuyển người khác</button>`:["sua","hong","mat"].includes(t.tt)?"":`<button class="btn pri" data-tba="cap">Cấp phát</button>`}${t.tt==="sua"?`<button class="btn" data-tba="ve">Nhận về từ sửa</button>`:t.tt!=="mat"?`<button class="btn" data-tba="sua">Gửi sửa</button>`:""}<button class="btn" data-tba="bao">Báo hỏng, mất</button><button class="btn" data-tba="edit">Sửa thông tin</button></div>`:""}
  <div class="tbtabs">${[["tt","Thông tin"],["ls","Lịch sử "+t.ls.length],["sc","Sửa chữa "+sua.filter(l=>l.kind==="gui_sua").length]].map(([k,x])=>`<button class="${TBS.tab===k?"on":""}" data-tbtab="${k}">${x}</button>`).join("")}</div>
  ${TBS.tab==="tt"?`<div class="tbkv"><div><span>Người đang giữ</span><b>${t.giu_name?esc(t.giu_name)+(t.giu_id?t.nhan_at?"":" · chờ xác nhận":""):"Không ai, để chung"}</b></div><div><span>Để ở</span><b>${DD_NOI[t.noi]}${t.cho?" · "+esc(t.cho):""}</b></div><div><span>Ngày mua</span><b>${tbYm(t.ngay_mua)}</b></div><div><span>Bảo hành đến</span><b>${tbYm(t.bh_den)}</b></div>${it?`<div><span>Món ở danh mục</span><b>${esc(it.ma)} · ${esc(it.ten)}${it.kt?" · trong sổ Kế toán":""}</b></div>`:""}${t.ghi_chu?`<div><span>Ghi chú</span><b>${esc(t.ghi_chu)}</b></div>`:""}</div>
   <div class="tbqr">${tbQr(t,96)}<div><b class="tbma">${esc(t.ma)}</b><div class="hint" style="margin:2px 0 8px">Dán tem lên máy. Quét bằng camera điện thoại là mở thẻ này.</div><button class="btn sm" data-tba="tem">In tem</button></div></div>`
  :TBS.tab==="ls"?`<div class="tbtl">${[...t.ls].reverse().map(l=>`<div><b>${esc(l.txt)}</b><div class="hint" style="margin:0">${tbAt(l.at)} · ${esc(l.by_name)}</div></div>`).join("")}</div>`
  :sua.length?`<div class="tbl"><table class="ddt"><thead><tr><th>Ngày</th><th>Việc</th><th class="n">Chi phí</th></tr></thead><tbody>${sua.map(l=>`<tr><td>${tbAt(l.at)}</td><td>${esc(l.txt)}</td><td class="n">${l.chi_phi?ddN(l.chi_phi)+" đ":"—"}</td></tr>`).join("")}</tbody></table></div>`:'<p class="hint">Chưa sửa lần nào.</p>'}</section>`}
function tbWire(el,t){
  el.querySelectorAll("[data-tbsel]").forEach(b=>b.onclick=()=>{TBS.sel=b.dataset.tbsel;TBS.tab="tt";TBS.open=true;DDS.view="tb";renderMain()});
  el.querySelectorAll("[data-tbback]").forEach(b=>b.onclick=()=>{TBS.open=false;renderMain()});
  el.querySelectorAll("[data-tbtab]").forEach(b=>b.onclick=()=>{TBS.tab=b.dataset.tbtab;renderMain()});
  el.querySelectorAll("[data-tbkq]").forEach(b=>b.onclick=async()=>{const[k,kq]=b.dataset.tbkq.split(":");try{await tbPost("/kk/"+k+"/quet",{tb:t.id,kq});tbRe(t.ma+": "+TB_KQ[kq][0])}catch(e){ddErr(e)}});
  el.querySelectorAll("[data-tba]").forEach(b=>b.onclick=()=>tbAct(b.dataset.tba,t));
}

/* ---- Ai đang giữ ---- */
function tbVNg(el){const d=TBS.d,A=d.tb.filter(t=>tbNoiOk(t)&&t.giu_name),G={};
  A.forEach(t=>{const k=t.giu_id?"id:"+t.giu_id:"ten:"+t.giu_name;(G[k]=G[k]||{k,ten:t.giu_name,nghi:t.nghi,id:t.giu_id,L:[]}).L.push(t)});
  const P=Object.values(G).sort((a,b)=>(b.nghi?1:0)-(a.nghi?1:0)||b.L.length-a.L.length||a.ten.localeCompare(b.ten));
  if(!G[TBS.ng])TBS.ng=(P[0]||{}).k||"";const p=G[TBS.ng],ql=p&&p.L.every(t=>tbQl(t.noi));
  el.innerHTML=P.length?`<div class="tbld${TBS.open?" open":""}"><div class="tblist">${P.map(x=>`<div class="tbli${x.k===TBS.ng?" on":""}" data-tbng="${esc(x.k)}"><div class="tbic" style="border-radius:50%">${esc(x.ten.split(/\s+/).map(w=>w[0]||"").join("").slice(-2).toUpperCase())}</div><div class="tbtx"><b>${esc(x.ten)}</b><div class="hint" style="margin:0">${x.id?"":"không có tài khoản web"}</div></div>${x.nghi?pill("Đã nghỉ","red"):""}${pill(String(x.L.length),"gry")}</div>`).join("")}</div>
  <div class="tbthe"><section class="card"><button class="btn sm tbback" data-tbback="1">‹ Danh sách</button><h2 style="margin:0">${esc(p.ten)} ${p.nghi?pill("Đã nghỉ việc","red"):""}</h2>
   ${p.nghi?`<div class="note amb" style="margin-top:10px">Người này đã nghỉ mà còn giữ ${p.L.length} máy. Thu hồi trước khi chốt lương cuối.</div>`:""}
   ${ql?`<div class="filters" style="gap:6px;margin:12px 0"><button class="btn pri" data-tbng-a="thuhet">Thu hồi tất cả (${p.L.length})</button><button class="btn" data-tbng-a="in">In biên bản bàn giao</button></div>`:""}
   <div class="tbl"><table class="ddt"><thead><tr><th>Mã</th><th>Thiết bị</th><th>Tình trạng</th><th>Nhận ngày</th><th>Xác nhận</th></tr></thead><tbody>${p.L.map(t=>`<tr class="tbclk" data-tbsel="${t.id}"><td class="mono">${esc(t.ma)}</td><td>${esc(t.ten)}</td><td>${pill(...TB_TT[t.tt])}</td><td>${ddDmy(t.giu_tu)}</td><td>${t.giu_id?t.nhan_at?tbAt(t.nhan_at):pill("Chưa bấm","amb"):"—"}</td></tr>`).join("")}</tbody></table></div></section></div></div>`
  :'<section class="card"><p class="hint">Chưa có ai giữ máy nào.</p></section>';
  el.querySelectorAll("[data-tbng]").forEach(b=>b.onclick=()=>{TBS.ng=b.dataset.tbng;TBS.open=true;renderMain()});
  tbWire(el,null);
  el.querySelectorAll("[data-tbng-a]").forEach(b=>b.onclick=()=>b.dataset.tbngA==="in"?tbBienBan(p):tbThuHet(p));
}

/* ---- Kiểm kê ---- */
function tbVKk(el){const d=TBS.d,K=d.kk.filter(k=>!DDS.noi||k.noi===DDS.noi);if(!K.find(k=>k.id===TBS.kk))TBS.kk=(K[0]||{}).id||"";const k=K.find(x=>x.id===TBS.kk);
  const ql=tbQl(DDS.noi||"vp")||tbQl("nm");
  const A=k?d.tb.filter(t=>t.noi===k.noi&&t.tt!=="tl"):[],da=k?A.filter(t=>k.kq[t.id]).length:0,xau=k?Object.values(k.kq).filter(v=>v!=="khop").length:0;
  el.innerHTML=`<div class="filters"><span style="margin-left:auto"></span>${ql?`<button class="btn pri" id="tb-kknew">＋ Tạo đợt kiểm kê</button>`:""}</div>
  ${K.length?`<div class="tbld${TBS.open?" open":""}"><div class="tblist">${K.map(x=>`<div class="tbli${x.id===TBS.kk?" on":""}" data-tbkk="${x.id}"><div class="tbtx"><b>${esc(x.ten)}</b><div class="hint" style="margin:0">${esc(x.id)} · ${tbAt(x.created_at)}</div></div>${x.st==="dang"?pill("Đang kiểm","blu"):pill("Đã chốt","grn")}</div>`).join("")}</div>
  <div class="tbthe"><section class="card"><button class="btn sm tbback" data-tbback="1">‹ Danh sách</button><div class="tbma">${esc(k.id)}</div><h2 style="margin:0">${esc(k.ten)}</h2><div class="hint">${DD_NOI[k.noi]} · ${esc(k.by_name)} tạo ${tbAt(k.created_at)}${k.chot_at?" · "+esc(k.chot_name||"")+" chốt "+tbAt(k.chot_at):""}</div>
   ${k.st==="dang"&&tbQl(k.noi)?`<div class="filters" style="gap:6px;margin:10px 0"><button class="btn pri" data-tbquet="${k.id}">Quét QR kiểm kê</button><button class="btn" id="tb-chot">Chốt đợt</button></div><p class="hint">Quét tem bằng camera điện thoại: thẻ máy mở ra, bấm Khớp / Hỏng / Sai chỗ.</p>`:""}
   <div class="grid kpis">${kpi("Phải kiểm",A.length)}${kpi(k.st==="dang"?"Đã quét":"Khớp",k.st==="dang"?da:A.filter(t=>k.kq[t.id]==="khop").length)}${kpi("Hỏng, sai chỗ, không thấy",xau,"",xau?"var(--orange)":"")}${k.st==="dang"?kpi("Chưa quét",A.length-da):""}</div>
   <div class="tbl"><table class="ddt"><thead><tr><th>Mã</th><th>Thiết bị</th><th>Người giữ, chỗ để</th><th>Kết quả</th></tr></thead><tbody>${A.map(t=>{const r=k.kq[t.id];return `<tr class="tbclk" data-tbsel="${t.id}"><td class="mono">${esc(t.ma)}</td><td>${esc(t.ten)}</td><td>${esc(t.giu_name||t.cho||"")}</td><td>${r?pill(...TB_KQ[r]):t.tt==="sua"?pill("Đang sửa","amb"):pill("Chưa quét","gry")}</td></tr>`}).join("")}</tbody></table></div></section></div></div>`
  :'<section class="card"><p class="hint">Chưa có đợt kiểm kê nào.</p></section>'}`;
  el.querySelectorAll("[data-tbkk]").forEach(b=>b.onclick=()=>{TBS.kk=b.dataset.tbkk;TBS.open=true;renderMain()});
  tbWire(el,null);
  el.querySelectorAll("[data-tbquet]").forEach(b=>b.onclick=()=>tbQuet(b.dataset.tbquet));
  if($("#tb-kknew"))$("#tb-kknew").onclick=tbKkNew;
  if($("#tb-chot"))$("#tb-chot").onclick=()=>{const chua=A.filter(t=>!k.kq[t.id]&&!["sua","mat"].includes(t.tt)).length;
    ddOpen(`<h2>Chốt ${esc(k.id)}</h2><p>${chua?`${chua} máy chưa quét sẽ ghi "Không thấy". `:""}Máy ghi Hỏng sẽ đổi tình trạng thành Hỏng. Chốt rồi không quét thêm được.</p><div id="tb-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="tb-ok">Chốt đợt</button></div>`);
    $("#tb-ok").onclick=async e=>{e.target.disabled=true;try{await tbPost("/kk/"+k.id+"/chot");closeDrawer();tbRe("Đã chốt "+k.id)}catch(er){e.target.disabled=false;$("#tb-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}}};
}
function tbKkNew(){const me=TBS.d.me,N=Object.keys(DD_NOI).filter(n=>tbQl(n)),n0=N.includes(DDS.noi)?DDS.noi:N[0];
  ddOpen(`<h2>Tạo đợt kiểm kê</h2><form class="frm" onsubmit="return false"><label class="field">Nơi<select id="tb-n">${N.map(n=>`<option value="${n}"${n===n0?" selected":""}>${DD_NOI[n]}</option>`).join("")}</select></label><label class="field">Tên đợt<input id="tb-t" value="Kiểm kê quý ${Math.floor(new Date().getMonth()/3)+1} ${DD_NOI[n0].toLowerCase()}"></label><div id="tb-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="tb-ok">Tạo</button></div></form>`);
  $("#tb-n").onchange=e=>{$("#tb-t").value=`Kiểm kê quý ${Math.floor(new Date().getMonth()/3)+1} ${DD_NOI[e.target.value].toLowerCase()}`};
  $("#tb-ok").onclick=async e=>{e.target.disabled=true;try{const r=await tbPost("/kk",{noi:$("#tb-n").value,ten:$("#tb-t").value});TBS.kk=r.id;closeDrawer();tbRe("Đã tạo "+r.id)}catch(er){e.target.disabled=false;$("#tb-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}};
  void me}

/* ---- Hộp thoại ---- */
const tbForm=(title,body,okTxt)=>ddOpen(`<h2>${title}</h2><form class="frm" onsubmit="return false">${body}<div id="tb-e"></div><div class="filters" style="justify-content:flex-end"><button class="btn" onclick="closeDrawer()">Đóng</button><button class="btn pri" id="tb-ok">${okTxt}</button></div></form>`);
const tbSend=(fn,msg)=>{$("#tb-ok").onclick=async e=>{e.target.disabled=true;try{const r=await fn();closeDrawer();tbRe(typeof msg==="function"?msg(r):msg)}catch(er){e.target.disabled=false;$("#tb-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}}};
const tbNguoiL=cur=>[...ddCrm().filter(([id])=>id!==cur),...(D().departments||[]).map(p=>["pb:"+p.k,p.n,"Phòng ban"])];
function tbNguoi(cur,label,ph){TBS.ngL=tbNguoiL(cur);return ddPickHtml("tb-g",label||"Giao cho (người hoặc phòng)",ph||"Gõ tên để tìm")+`<p class="hint" style="margin-top:-6px">Gõ tên người hoặc tên phòng ban. Người chưa có tài khoản web thì gõ đủ tên.</p>`}
const tbNguoiWire=()=>ddPickWire("tb-g",TBS.ngL||[]);
const tbNguoiVal=()=>{const p=ddPickVal("tb-g",TBS.ngL||[]);return !p?{}:p.id&&!p.id.startsWith("pb:")?{giu_id:p.id}:{giu_name:p.name}};
function tbAct(a,t){
  if(a==="tem")return tbIn([t]);
  if(a==="edit")return tbFormTb(t);
  if(a==="cap"){tbForm(t.giu_name?`Chuyển ${esc(t.ma)} cho người khác`:`Cấp phát ${esc(t.ma)}`,`<p><b>${esc(t.ten)}</b>${t.giu_name?" · đang ở "+esc(t.giu_name):""}</p>${tbNguoi(t.giu_id)}<label class="field">Ghi chú<input id="tb-n" placeholder="VD: kèm sạc, túi chống sốc"></label><p class="hint">Người nhận thấy ở Đồ dùng của tôi và bấm "Đã nhận".</p>`,"Cấp phát");tbNguoiWire();
    return tbSend(()=>tbPost("/"+t.id+"/cap",{...tbNguoiVal(),note:$("#tb-n").value}),"Đã cấp phát "+t.ma)}
  if(a==="thu"){tbForm(`Thu hồi ${esc(t.ma)}`,`<p><b>${esc(t.ten)}</b> · đang ở ${esc(t.giu_name)}</p><label class="field">Tình trạng khi nhận lại<select id="tb-tt"><option value="tot">Tốt</option><option value="cu">Cũ, trầy</option><option value="hong">Hỏng</option><option value="mat">Không trả, mất</option></select></label><label class="field">Cất ở<input id="tb-c" value="${esc(t.cho)}"></label><label class="field">Ghi chú<input id="tb-n"></label>`,"Thu hồi");
    return tbSend(()=>tbPost("/"+t.id+"/thu",{tt:$("#tb-tt").value,cho:$("#tb-c").value,note:$("#tb-n").value}),"Đã thu hồi "+t.ma)}
  if(a==="sua"){tbForm(`Gửi sửa ${esc(t.ma)}`,`<p><b>${esc(t.ten)}</b></p><label class="field">Lỗi<input id="tb-l" placeholder="VD: không lên nguồn"></label><label class="field">Gửi đi đâu<input id="tb-s" placeholder="Tên cửa hàng, hãng bảo hành"></label>`,"Gửi sửa");
    return tbSend(()=>tbPost("/"+t.id+"/sua",{loi:$("#tb-l").value,noi_sua:$("#tb-s").value}),"Đã ghi gửi sửa "+t.ma)}
  if(a==="bao"){tbForm(`Báo hỏng, mất ${esc(t.ma)}`,`<p><b>${esc(t.ten)}</b></p><label class="field">Chuyện gì<select id="tb-tt"><option value="hong">Hỏng, không sửa được</option><option value="mat">Mất</option><option value="tl">Đã thanh lý, bỏ đi</option></select></label><label class="field">Ghi chú<input id="tb-n"></label><p class="hint">Hỏng, mất: Kế toán nhận thông báo để ghi giảm nếu máy có trong sổ của Kế toán.</p>`,"Báo");
    return tbSend(()=>tbPost("/"+t.id+"/bao",{tt:$("#tb-tt").value,note:$("#tb-n").value}),"Đã báo")}
  if(a==="ve"){tbForm(`Nhận về từ sửa ${esc(t.ma)}`,`<p><b>${esc(t.ten)}</b></p><label class="field">Kết quả<select id="tb-tt"><option value="tot">Sửa xong, dùng được</option><option value="hong">Không sửa được</option></select></label><div class="row4"><label class="field">Chi phí sửa (đ)<input type="number" id="tb-t" min="0" placeholder="0 nếu bảo hành"></label><label class="field">Trả bằng<select id="tb-ht"><option>Chuyển khoản</option><option>Tiền mặt</option><option>Nhân viên ứng trước</option></select></label><label class="field" style="grid-column:span 2">Trả cho ai<input id="tb-nn" placeholder="Tên cửa hàng sửa"></label></div><p class="hint">Có chi phí: web lập phiếu chi nháp, Kế toán xác nhận như mọi phiếu chi.</p>`,"Nhận về");
    return tbSend(async()=>{const tien=Math.max(0,Math.round(+$("#tb-t").value||0)),ht=$("#tb-ht").value;await tbPost("/"+t.id+"/ve",{tt:$("#tb-tt").value,chi_phi:tien});if(tien)tbPhieuChiSua(t,tien,ht,$("#tb-nn").value.trim());return tien},r=>r?"Đã nhận về, phiếu chi chờ Kế toán xác nhận":"Đã nhận về")}
}
/* Chi phí sửa máy: phiếu chi nháp ở Sổ chi phí (cùng cách phần Đề nghị mua đang làm). Nhà máy G16, Văn phòng G21. */
function tbPhieuChiSua(t,tien,ht,nn){const ngay=ddToday(),g=t.noi==="nm"?["G16","Sản xuất"]:["G21","Chung"];let ct="";try{ct=typeof scSoPhieu==="function"?scSoPhieu(ngay):""}catch(e){}
  const row={id:uid("pc"),tkc:"",tkn:"",d:ngay,ct:ct||"PC-"+ngay.slice(0,7)+"-TB",lct:"Phiếu chi",dg:`Sửa ${t.ten} (${t.ma}, ${DD_NOI[t.noi]})`,tk:ht==="Tiền mặt"?"1111":"1121",t:tien,g:g[0],k:g[1],gc:ht==="Nhân viên ứng trước"?"Hoàn ứng cho người trả tiền sửa":"",dn:"",bp:t.noi==="nm"?"Sản xuất":"Văn phòng",nn,ht:ht==="Tiền mặt"?"Tiền mặt":"Chuyển khoản",src:"thietbi",dd:t.ma,by:ME.name,at:Date.now(),st:"Chờ duyệt"};
  DB.mutate(ME.name,"ghi phiếu chi sửa thiết bị "+t.ma,dt=>{(dt.pcCho=dt.pcCho||[]).push(row)})}
function tbFormTb(t){const N=Object.keys(DD_NOI).filter(n=>tbQl(n)),n0=t?t.noi:N.includes(DDS.noi)?DDS.noi:N[0],I=(DDS.d?DDS.d.items:[]).filter(i=>i.active&&i.loai!=="mau"&&i.loai!=="th");
  tbForm(t?`Sửa ${esc(t.ma)}`:"Thêm thiết bị",`<label class="field">Tên<input id="tb-ten" value="${esc(t?t.ten:"")}" placeholder="VD: Laptop Dell Vostro 3520"></label>
   <div class="row4"><label class="field">Loại<select id="tb-nh">${TBS.d.nhom.map(n=>`<option${(t?t.nhom:"Laptop")===n?" selected":""}>${esc(n)}</option>`).join("")}</select></label><label class="field">Nơi<select id="tb-noi">${N.map(n=>`<option value="${n}"${n===n0?" selected":""}>${DD_NOI[n]}</option>`).join("")}</select></label><label class="field" style="grid-column:span 2">Để ở<input id="tb-cho" value="${esc(t?t.cho:"")}" placeholder="VD: Tầng 2, Khu đóng gói"></label></div>
   <div class="row4"><label class="field">Tháng mua<input type="month" id="tb-mua" value="${esc(t&&t.ngay_mua?t.ngay_mua.slice(0,7):"")}"></label><label class="field">Bảo hành đến<input type="month" id="tb-bh" value="${esc(t&&t.bh_den?t.bh_den.slice(0,7):"")}"></label><label class="field" style="grid-column:span 2">Món ở danh mục đồ dùng (nếu có)<select id="tb-it"><option value="">Không</option>${I.map(i=>`<option value="${i.id}"${t&&t.item_id===i.id?" selected":""}>${esc(i.ma)} · ${esc(i.ten)}</option>`).join("")}</select></label></div>
   <label class="field">Ghi chú<input id="tb-gc" value="${esc(t?t.ghi_chu:"")}" placeholder="VD: số serial, cấu hình"></label>${t?"":tbNguoi("","Giao cho","Để trống = để chung, chưa giao ai")+`<p class="hint">Web tự cấp mã theo loại. In tem QR dán lên máy.</p>`}`,"Lưu");
  if(!t)tbNguoiWire();
  tbSend(()=>{const b={ten:$("#tb-ten").value,nhom:$("#tb-nh").value,noi:$("#tb-noi").value,cho:$("#tb-cho").value,ngay_mua:$("#tb-mua").value,bh_den:$("#tb-bh").value,item_id:$("#tb-it").value,ghi_chu:$("#tb-gc").value};
    return t?tbApi("/"+t.id,{method:"PUT",body:JSON.stringify(b)}):tbPost("",b).then(async r=>{const g=tbNguoiVal();TBS.sel=r.id;DDS.view="tb";TBS.open=true;if(g.giu_id||g.giu_name){try{await tbPost("/"+r.id+"/cap",g);r.cap=1}catch(e){toast("Đã thêm "+r.ma+", chưa cấp phát được: "+e.message)}}return r})},r=>t?"Đã lưu":"Đã thêm "+r.ma+(r.cap?", đã cấp phát":""))
  /* Máy chưa có việc gì (chưa cấp phát, chưa kiểm kê): xóa được nếu khai nhầm. */
  if(t&&!t.giu_name&&!t.ls.some(l=>l.kind!=="them")){const x=document.createElement("button");x.className="btn danger";x.textContent="Xóa (khai nhầm)";$("#tb-ok").before(x);
    x.onclick=async()=>{if(!confirm("Xóa "+t.ma+" · "+t.ten+"?"))return;try{await tbApi("/"+t.id,{method:"DELETE"});TBS.sel="";closeDrawer();tbRe("Đã xóa "+t.ma)}catch(er){$("#tb-e").innerHTML=`<div class="note red">${esc(er.message)}</div>`}}}}
async function tbThuHet(p){
  tbForm(`Thu hồi tất cả của ${esc(p.ten)}`,p.L.map(t=>`<div class="ddrow"><div><b>${esc(t.ma)}</b> · ${esc(t.ten)}</div><select data-tbtt="${t.id}"><option value="tot">Tốt</option><option value="cu">Cũ, trầy</option><option value="hong">Hỏng</option><option value="mat">Không trả, mất</option></select></div>`).join("")+`<label class="field">Cất ở<input id="tb-c" value="Tủ HCNS"></label>`,`Thu hồi ${p.L.length} máy`);
  tbSend(async()=>{for(const s of document.querySelectorAll("[data-tbtt]"))await tbPost("/"+s.dataset.tbtt+"/thu",{tt:s.value,cho:$("#tb-c").value,note:p.nghi?"nghỉ việc":""})},`Đã thu hồi ${p.L.length} máy`)}
function tbBienBan(p){const w=window.open("","_blank");if(!w){toast("Trình duyệt chặn cửa sổ in");return}
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Biên bản bàn giao</title><style>body{font-family:Arial,sans-serif;padding:24px;font-size:14px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:6px}.k{display:flex;justify-content:space-around;margin-top:40px;text-align:center}</style>
   <h2>BIÊN BẢN BÀN GIAO THIẾT BỊ</h2><p>Người giữ: <b>${esc(p.ten)}</b> · Ngày in: ${ddDmy(ddToday())}</p><table><tr><th>Mã</th><th>Thiết bị</th><th>Nơi</th><th>Nhận ngày</th><th>Tình trạng</th><th>Ghi chú khi trả</th></tr>${p.L.map(t=>`<tr><td>${esc(t.ma)}</td><td>${esc(t.ten)}</td><td>${DD_NOI[t.noi]}</td><td>${ddDmy(t.giu_tu)}</td><td>${TB_TT[t.tt][0]}</td><td></td></tr>`).join("")}</table>
   <div class="k"><div>Người giữ<br><br><br><br>${esc(p.ten)}</div><div>HCNS<br><br><br><br></div></div><script>print()<\/script>`);w.document.close()}
function tbIn(L){if(typeof sxQr!=="function"){toast("Chưa tải được bộ tạo mã QR");return}const w=window.open("","_blank");if(!w){toast("Trình duyệt chặn cửa sổ in");return}
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Tem thiết bị</title><style>@page{size:A4;margin:8mm}body{font-family:Arial,sans-serif;margin:0}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm}.t{border:1px dashed #999;border-radius:2mm;padding:2mm;display:flex;gap:2mm;align-items:center;height:30mm;break-inside:avoid;font-size:9pt}.t svg{width:26mm;height:26mm;flex:none}.m{font-size:12pt;font-weight:700}</style>
   <div class="g">${L.map(t=>`<div class="t">${tbQr(t,100)}<div><div class="m">${esc(t.ma)}</div><div>${esc(t.ten)}</div><div>AILLA · ${DD_NOI[t.noi]}</div></div></div>`).join("")}</div><script>print()<\/script>`);w.document.close()}
/* Quét QR: máy có BarcodeDetector (Android Chrome) quét trong web; mọi máy gõ được mã. iPhone: mở Camera quét tem là mở thẻ máy. */
function tbQuet(kkId){const kk=kkId?TBS.d.kk.find(k=>k.id===kkId):null;let stream=null,stop=false;
  tbForm(kk?`Quét QR kiểm kê ${esc(kk.id)}`:"Quét QR",`<div class="tbcam"><video id="tb-v" playsinline muted></video><p id="tb-vh">${"BarcodeDetector" in window?"Đang mở camera…":"Máy này không quét trong web được. iPhone: mở app Camera, quét tem là mở thẻ máy."}</p></div>
   <label class="field">Hoặc gõ mã<input id="tb-ma" placeholder="VD: LT-001" autocomplete="off"></label>${kk?`<label class="field">Kết quả<select id="tb-kq">${Object.entries(TB_KQ).filter(([k])=>k!=="khong").map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join("")}</select></label><div id="tb-log" class="hint"></div>`:""}`,kk?"Ghi kết quả":"Mở thẻ máy");
  const off=()=>{stop=true;if(stream)stream.getTracks().forEach(x=>x.stop())};
  const dr=$("#drawer"),mo=new MutationObserver(()=>{if(dr.hidden){off();mo.disconnect()}});mo.observe(dr,{attributes:true});
  const ma=s=>{const m=/#tb=([A-Za-z0-9-]+)/.exec(s);return (m?decodeURIComponent(m[1]):s).trim().toUpperCase()};
  const go=async raw=>{const m=ma(raw);if(!m)return;if(kk){try{const r=await tbPost("/kk/"+kk.id+"/quet",{tb:m,kq:$("#tb-kq").value});$("#tb-log").innerHTML=`<b>${esc(r.tb)}</b> ${esc(r.ten)}: ${esc(r.kq_txt)}<br>`+$("#tb-log").innerHTML;$("#tb-ma").value="";tbLoad(true).catch(()=>{})}catch(e){$("#tb-e").innerHTML=`<div class="note red">${esc(e.message)}</div>`}return}
    const t=tbBy(m);if(!t){$("#tb-e").innerHTML=`<div class="note red">Không thấy máy ${esc(m)}</div>`;return}off();closeDrawer();TBS.sel=t.id;TBS.tab="tt";TBS.open=true;DDS.view="tb";if(DDS.noi&&t.noi!==DDS.noi)tbNoi("");renderMain()};
  $("#tb-ok").onclick=()=>go($("#tb-ma").value);$("#tb-ma").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();go($("#tb-ma").value)}};
  if("BarcodeDetector" in window&&navigator.mediaDevices){navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}}).then(async s=>{stream=s;if(stop){off();return}const v=$("#tb-v");v.srcObject=s;await v.play();$("#tb-vh").textContent="Đưa tem vào khung hình";
    const det=new BarcodeDetector({formats:["qr_code"]});let last="",lastAt=0;
    const loop=async()=>{if(stop)return;try{const r=await det.detect(v);if(r[0]){const x=r[0].rawValue;if(x!==last||Date.now()-lastAt>3000){last=x;lastAt=Date.now();await go(x);if(!kk)return}}}catch(e){}setTimeout(loop,300)};loop()})
    .catch(()=>{$("#tb-vh").textContent="Không mở được camera. Gõ mã bên dưới."})}}

/* ---- Khung trang chung: menu dọc chọn nơi (Tất cả / Văn phòng / Nhà máy) ---- */
const DD_VIEW=[["tq","Tổng quan"],["ts","Tài sản cố định"],["cc","Công cụ dụng cụ"],["th","Đồ tiêu hao"],["ng","Ai đang giữ"],["kk","Kiểm kê"],["ph","Lấy đồ, mẫu, mua"]];
/* Quy định ở Tài sản & CCDC (quản trị): tài sản cố định từ 30 triệu, công cụ dưới 30 triệu dùng nhiều lần, tiêu hao dùng là hết.
   Máy có mã: theo món ở sổ Kế toán (kt TS là tài sản cố định, còn lại công cụ). Đồ đếm: kt TS / loại th / mau / còn lại công cụ. */
const ddLop=i=>i.kt==="TS"?"ts":i.loai==="th"?"th":i.loai==="mau"?"mau":"cc";
const tbLop=t=>{const i=t&&t.item_id&&DDS.d?DDS.d.items.find(x=>x.id===t.item_id):null;return i&&i.kt==="TS"?"ts":"cc"};
const DD_PH=[["lay","Phiếu lấy – trả"],["mau","Hàng mẫu"],["mua","Đề nghị mua"]];
const DD_VIEW_FN={tq:tbVTq,ng:tbVNg,kk:tbVKk};
try{DDS.view=DDS.view||localStorage.getItem("dd_view")||"tq";if(!DD_VIEW.some(v=>v[0]===DDS.view)){DDS.ph=DDS.view;DDS.view=["lay","mau","mua"].includes(DDS.view)?"ph":"tq"}}catch(e){DDS.view=DDS.view||"tq"}
const tbNoi=n=>{DDS.noi=n;try{localStorage.setItem("dd_noi",n)}catch(e){}PAGE=n==="vp"?"vp_dvp":n==="nm"?"vp_dnm":"vp_tq"};
function pDdHub(m){
  if(!document.getElementById("dd-css")){const s=document.createElement("style");s.id="dd-css";s.textContent=DD_CSS;document.head.appendChild(s)}
  const t=DDS.noi?DD_NOI[DDS.noi]:"Tất cả";
  /* Phần thiết bị chưa sẵn sàng (máy chủ chưa có bảng mới): phần cũ vẫn dùng được, thử lại lần sau. */
  if(!TBS.d&&TBS.err&&DDS.d)TBS.d={me:DDS.d.me,nhom:[],tb:[],kk:[],loi:TBS.err};
  if(TBS.d&&TBS.d.loi&&!TBS.busy&&Date.now()-TBS.at>60000){TBS.at=Date.now();TBS.busy=tbApi("").then(d=>{TBS.d=d;TBS.err="";TBS.busy=null;ddRerender()}).catch(()=>{TBS.busy=null})}
  if(!TBS.d||!DDS.d){m.innerHTML=H("Thiết bị – đồ dùng",t)+(TBS.err||DDS.err?`<div class="note red">${esc(TBS.err||DDS.err)}</div>`:`<p class="hint">Đang tải…</p>`);Promise.allSettled([tbLoad(),ddLoad()]).then(ddRerender);return}
  if(TBS.qr){const x=tbBy(TBS.qr);TBS.qr="";try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}if(x){TBS.sel=x.id;TBS.tab="tt";TBS.open=true;DDS.view="tb";if(DDS.noi&&x.noi!==DDS.noi)tbNoi("")}}
  if(DDS.view==="tb")DDS.view=tbLop(tbBy(TBS.sel))==="ts"?"ts":"cc";if(DDS.view==="ton")DDS.view="cc";
  const me=TBS.d.me,c=ddCho()||{},v=DD_VIEW.some(x=>x[0]===DDS.view)?DDS.view:"tq",ql=tbQl("vp")||tbQl("nm"),ch=tbChuY().length+tbViecCu().length;
  m.innerHTML=H("Thiết bị – đồ dùng",t)+`
   <div class="ddbar"><div class="tabs ddview">${DD_VIEW.map(([k,x])=>`<button class="${v===k?"on":""}" data-ddv="${k}">${x}${k==="tq"&&ch?`<span class="cnt">${ch}</span>`:k==="ph"&&(c.lay+c.mau+c.mua)?`<span class="cnt">${c.lay+c.mau+c.mua}</span>`:""}</button>`).join("")}</div><div class="ddact"><button class="btn sm" data-tbh="quet">Quét QR</button>${ql?`<button class="btn sm pri" data-tbh="them">＋ Thêm thiết bị</button>`:""}</div></div>${TBS.d.loi?`<div class="note amb">Phần thiết bị chưa mở được (${esc(TBS.d.loi)}). Phần đồ đếm số lượng, lấy đồ, mẫu, mua vẫn dùng bình thường.</div>`:""}<div id="dd-sub"></div>`;
  m.querySelectorAll("[data-ddgo]").forEach(b=>b.onclick=()=>{DDS.view=b.dataset.ddgo;renderMain()});
  m.querySelectorAll("[data-ddv]").forEach(b=>b.onclick=()=>{DDS.view=b.dataset.ddv;TBS.open=false;try{localStorage.setItem("dd_view",DDS.view)}catch(e){}renderMain()});
  const H2={quet:()=>tbQuet(""),them:()=>tbFormTb(null)};
  m.querySelectorAll("[data-tbh]").forEach(b=>b.onclick=()=>H2[b.dataset.tbh]());
  const sub=m.querySelector("#dd-sub");
  if(DD_VIEW_FN[v])return DD_VIEW_FN[v](sub);
  if(v==="ts"||v==="cc"||v==="th")return ddVLop(sub,v);
  const p=DD_PH.some(x=>x[0]===DDS.ph)?DDS.ph:"lay",cnt={lay:c.lay,mau:c.mau,mua:c.mua};
  DDS.phBar=`<span class="ddseg">${DD_PH.map(([k,x])=>`<button type="button" class="${p===k?"on":""}" data-ddph="${k}">${x}${cnt[k]?` <b>${cnt[k]}</b>`:""}</button>`).join("")}</span><span class="ddsep"></span>`;
  sub.innerHTML=`<div id="dd-sub2"></div>`;
  const s2=sub.querySelector("#dd-sub2");s2.id="dd-sub";sub.id="dd-sub0";({lay:pDdLay,mau:pDdMau,mua:pDdMua})[p](s2);DDS.phBar="";
  sub.querySelectorAll("[data-ddph]").forEach(b=>b.onclick=()=>{DDS.ph=b.dataset.ddph;renderMain()});
}
/* Một nhóm: máy có mã riêng (dán tem) ở trên, đồ đếm số lượng ở dưới. */
function ddVLop(sub,v){TBS.lop=v;const coMa=new Set(TBS.d.tb.map(t=>t.item_id).filter(Boolean)),n=DDS.noi;
  const dem=DDS.d.items.some(i=>i.active&&!coMa.has(i.id)&&(v==="th"?["th","mau"].includes(ddLop(i)):ddLop(i)===v));
  const may=v!=="th"&&TBS.d.tb.some(t=>tbLop(t)===v);
  sub.innerHTML=(may||v==="cc"?`<h3 style="margin:4px 0 8px">Máy có mã riêng, dán tem</h3><div id="tb-part"></div>`:"")+(v==="ts"&&!dem?"":`${v==="th"?"":`<h3 style="margin:18px 0 8px">Đếm số lượng</h3>`}${n?`<div id="dd-ton"></div>`:`<section class="card"><p class="hint">Chọn Văn phòng hoặc Nhà máy ở menu để xem số lượng.</p></section>`}`);
  if(!may&&v==="ts"&&!dem)sub.innerHTML=`<section class="card"><p class="hint">Chưa có tài sản cố định nào.</p></section>`;
  const tp=sub.querySelector("#tb-part");if(tp)tbVList(tp);
  const tn=sub.querySelector("#dd-ton");if(tn){sub.id="dd-sub0";tn.id="dd-sub";pDdTon(tn)}}
/* Chuông, nút cũ trỏ tới vp_lay / vp_mau / vp_mua / vp_ton: mở trang chung ở đúng phần, theo nơi đang chọn (mặc định Văn phòng). */
const ddGo=v=>m=>{if(["lay","mau","mua"].includes(v)){DDS.view="ph";DDS.ph=v}else DDS.view=v;tbNoi(DDS.noi||"vp");pDdHub(m)};
const ddPageNoi=n=>m=>{if(DDS.noi!==n){DDS.noi=n;try{localStorage.setItem("dd_noi",n)}catch(e){}}pDdHub(m)};
Object.assign(PAGES,{vp_tq:ddPageNoi(""),vp_dvp:ddPageNoi("vp"),vp_dnm:ddPageNoi("nm"),vp_ton:ddGo("ton"),vp_lay:ddGo("lay"),vp_mau:ddGo("mau"),vp_mua:ddGo("mua"),vp_toi:pDdToi,vp_duyet:pDdDuyet});
{
  const n=k=>()=>{const c=ddCho();return c&&c[k]||""};
  const tong=()=>{const c=ddCho();return c&&(c.lay+c.mau+c.mua)||""};
  /* Kho (quyền sx.kiemke) quản lý máy ở Nhà máy nên cũng thấy mục này. */
  const vis=u=>ddHrU(u)||(!!u&&can(u,"sx.kiemke"));
  const hr=MODULES.find(x=>x.k==="hr");
  if(hr){const g0=hr.groups;hr.groups=()=>{const G=g0();if(G.some(g=>g[1].some(i=>i[0]==="vp_tq")))return G;
    return G.concat([["Thiết bị – đồ dùng",[MI("vp_tq","Tất cả",vis,tong),MI("vp_dvp","Văn phòng",vis),MI("vp_dnm","Nhà máy",vis)]]])}}
  /* Chị Hoa 08/12: bỏ mục "Đồ đi quay › Thiết bị – đồ dùng" khỏi menu Marketing. */
  /* Kho thành phẩm: yêu cầu hàng mẫu chờ xuất (kế toán kho). */
  const sx=MODULES.find(x=>x.k==="sx");
  if(sx){const g0=sx.groups;sx.groups=function(){const r=g0.apply(this,arguments)||[];const g=r.find(x=>x[0]==="Kho thành phẩm");
    const it=MI("vp_mau","Hàng mẫu cho Marketing",u=>u.role==="admin"||can(u,"sx.kiemke"),n("mau"));if(g&&!g[1].some(i=>i[0]==="vp_mau"))g[1]=g[1].concat([it]);return r}}
  /* Phiếu chờ tôi duyệt: Lead, Quản lý mua hàng, CEO (chị Hoa duyệt demo 19/12/2026). */
  const duyetVis=u=>!!u&&(u.role==="admin"||u.role==="lead"||can(u,"order.approve.normal")||!!(ddCho()||{}).duyet);
  const me=MODULES.find(x=>x.k==="me");
  if(me){const g0=me.groups;me.groups=()=>{const G=g0();if(G[0]&&!G[0][1].some(i=>i[0]==="vp_toi"))G[0][1].push(MI("vp_toi","Đồ dùng của tôi",()=>true,n("toi")),MI("vp_duyet","Phiếu đồ dùng chờ tôi duyệt",duyetVis,n("duyet")));return G}}
  /* Marketing tạo phiếu (hàng mẫu, mua thiết bị, mượn đồ đi quay), Hành chính nhân sự quản lý. */
  const mk=MODULES.find(x=>x.k==="mkt");
  if(mk){const g0=mk.groups;mk.groups=function(){const r=g0.apply(this,arguments)||[];if(r.some(g=>g[1].some(i=>i[0]==="vp_toi")))return r;
    return r.concat([["Đồ dùng, hàng mẫu",[MI("vp_toi","Phiếu đồ dùng, hàng mẫu",()=>true,n("toi")),MI("vp_duyet","Phiếu chờ tôi duyệt",duyetVis,n("duyet"))]]])}}
}

/* ---------- Ghi phiếu chi có món đồ (chị Hoa duyệt demo 02/12/2026) ----------
   Form Ghi phiếu chi (sochi.js scForm) gọi ddPcBlock() sau khi vẽ, ddPcRead() lúc lưu (row.dd), ddNhapPhieu(row) khi phiếu vào sổ
   (kế toán ghi thẳng hoặc duyệt). Máy chủ /nhap-mua cộng vào Thiết bị – đồ dùng; gọi lại cùng phiếu không cộng hai lần.
   Nhóm G15, G16, G28 là mua đồ nên tích sẵn; G11, G21 có cả khoản khác nên người ghi tự tích. Loại gợi ý theo giá 1 cái. */
const DD_MUA={ts:"Tài sản cố định",cc:"Công cụ dụng cụ",tb:"Thiết bị quay chụp",th:"Đồ tiêu hao"};
const DD_PC_TICH=["G15","G16","G28"],DD_PC_HOI=["G11","G21"];
const ddGoiY=g=>g>=30e6?"ts":g>=500e3?"cc":"th";
const DDPC={on:false,g:"",L:[]};
function ddPcBlock(){
  const g=document.getElementById("scf-g");if(!g)return;
  if(!DDS.d&&!DDS.busy)ddLoad().then(()=>{const dl=document.getElementById("ddpc-ten");if(dl)dl.innerHTML=ddPcTen()}).catch(()=>{});
  DDPC.g="";DDPC.L=[{ten:"",mua:"cc",noi:DDS.noi||"vp",sl:1,gia:"",tay:0}];
  g.closest(".row4").insertAdjacentHTML("afterend",`<div id="ddpc"></div>`);
  const draw=()=>{const box=document.getElementById("ddpc");if(!box)return;const grp=g.value;
    if(grp!==DDPC.g){DDPC.g=grp;DDPC.on=DD_PC_TICH.includes(grp)}
    if(!DD_PC_TICH.includes(grp)&&!DD_PC_HOI.includes(grp)){box.innerHTML="";return}
    const t=DDPC.L.reduce((s,l)=>s+(+l.sl||0)*(+l.gia||0),0),tien=+(document.getElementById("scf-t")||{}).value||0;
    box.innerHTML=`<div style="border:2px solid #c9ccf5;background:#f4f5ff;border-radius:12px;padding:10px 12px;margin:0 0 12px">
     <label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" id="ddpc-on" style="width:auto"${DDPC.on?" checked":""}> Khoản này là mua đồ (tài sản, công cụ, đồ tiêu hao)</label>
     <p class="hint" style="margin:4px 0 8px">${DD_PC_TICH.includes(grp)?"Nhóm này là mua đồ nên web tích sẵn.":"Nhóm này có cả khoản không phải đồ: tích khi mua đồ."} Phiếu vào sổ là món tự vào Thiết bị – đồ dùng; tài sản, công cụ hiện luôn ở Tài sản & CCDC để Kế toán ghi tăng.</p>
     ${DDPC.on?`<div class="tbl edit"><table><thead><tr><th>Món</th><th>Loại</th><th>Để ở</th><th>Số lượng</th><th>Giá 1 cái (đ)</th><th></th></tr></thead><tbody>${DDPC.L.map((l,i)=>`<tr>
      <td><input data-dk="ten" data-i="${i}" list="ddpc-ten" value="${esc(l.ten)}" placeholder="VD: Đèn live 100W"></td>
      <td><select data-dk="mua" data-i="${i}">${opt(Object.entries(DD_MUA),l.mua)}</select></td>
      <td><select data-dk="noi" data-i="${i}">${opt(Object.entries(DD_NOI),l.noi)}</select></td>
      <td><input data-dk="sl" data-i="${i}" type="number" min="0" step="any" value="${l.sl}" style="width:80px"></td>
      <td><input data-dk="gia" data-i="${i}" type="number" min="0" value="${l.gia}" style="width:120px"></td>
      <td><button type="button" class="lnk" data-dkx="${i}">✕</button></td></tr>`).join("")}</tbody></table></div>
      <datalist id="ddpc-ten">${ddPcTen()}</datalist>
      <div class="row7"><button type="button" class="btn sm" id="ddpc-add">+ Thêm món</button><span class="hint">${t?"Cộng các món "+ddN(t)+" đ"+(tien&&Math.round(t)!==Math.round(tien)?" · lệch số tiền phiếu "+ddN(tien-t)+" đ":tien?" · khớp số tiền phiếu":""):""}</span></div>
      <p class="hint" style="margin:6px 0 0">Loại web gợi ý theo giá 1 cái: dưới 500 nghìn là đồ tiêu hao, từ 500 nghìn là công cụ dụng cụ, từ 30 triệu là tài sản cố định; đổi được. Văn phòng không vào giá thành, Nhà máy vào giá thành.</p>`:""}</div>`;
    const on=document.getElementById("ddpc-on");on.onchange=()=>{DDPC.on=on.checked;draw()};
    box.querySelectorAll("[data-dk]").forEach(x=>{const k=x.dataset.dk,l=DDPC.L[+x.dataset.i];
      x.oninput=()=>{l[k]=x.value;if(k==="mua")l.tay=1};
      x.onchange=()=>{l[k]=x.value;if(k==="mua")l.tay=1;
        if(k==="ten"){const it=DDS.d&&DDS.d.items.find(z=>z.active&&z.ten===x.value);if(it&&!l.tay){l.mua=it.kt==="TS"?"ts":it.loai==="mau"?"th":it.loai}}
        if(k==="gia"&&!l.tay&&+x.value>0)l.mua=ddGoiY(+x.value);
        if(k!=="ten"||(DDS.d&&DDS.d.items.some(z=>z.ten===x.value)))draw()}});
    box.querySelectorAll("[data-dkx]").forEach(b=>b.onclick=()=>{DDPC.L.splice(+b.dataset.dkx,1);if(!DDPC.L.length)DDPC.L.push({ten:"",mua:"cc",noi:DDS.noi||"vp",sl:1,gia:"",tay:0});draw()});
    const add=document.getElementById("ddpc-add");if(add)add.onclick=()=>{DDPC.L.push({ten:"",mua:"th",noi:DDPC.L[DDPC.L.length-1].noi,sl:1,gia:"",tay:0});draw()};
    /* Một món: giá 1 cái tự chia từ số tiền phiếu nếu chưa ghi. */
    if(DDPC.on&&DDPC.L.length===1&&!DDPC.L[0].gia&&tien&&+DDPC.L[0].sl>0){const gi=box.querySelector('[data-dk="gia"]');if(gi)gi.placeholder=ddN(Math.round(tien/+DDPC.L[0].sl))}};
  g.addEventListener("change",draw);const t=document.getElementById("scf-t");if(t)t.addEventListener("change",draw);draw();
}
const ddPcTen=()=>((DDS.d&&DDS.d.items)||[]).filter(i=>i.active&&i.loai!=="mau").map(i=>`<option value="${esc(i.ten)}">`).join("");
/* Lúc lưu phiếu: trả danh sách món (hoặc null); thiếu tên / số lượng thì báo lỗi để người ghi sửa. */
function ddPcRead(){const box=document.getElementById("ddpc");if(!box||!box.innerHTML||!DDPC.on)return null;
  const tien=+(document.getElementById("scf-t")||{}).value||0;
  const L=DDPC.L.filter(l=>String(l.ten).trim()||+l.gia);
  if(!L.length)throw new Error("Đã tích \"Khoản này là mua đồ\": ghi ít nhất một món, hoặc bỏ tích.");
  const sai=L.find(l=>!String(l.ten).trim()||!(+l.sl>0));if(sai)throw new Error("Mỗi món cần tên và số lượng.");
  return L.map(l=>({ten:String(l.ten).trim(),mua:l.mua,noi:l.noi,sl:+l.sl,gia:+l.gia||(L.length===1&&tien?Math.round(tien/+l.sl):0)}))}
/* Phiếu chi có món vừa vào sổ: đưa món vào Thiết bị – đồ dùng (gọi lại an toàn). */
function ddNhapPhieu(row){if(!row||!row.dd||!row.dd.length)return Promise.resolve();
  return ddPost("/nhap-mua",{ref:row.id,ct:row.ct,ngay:row.d,lines:row.dd}).then(r=>{if(r&&r.n){toast(`${r.n} món của ${row.ct||"phiếu"} đã vào Thiết bị – đồ dùng`);DDS.at=0}})
    .catch(e=>toast("Chưa đưa được món của "+(row.ct||"phiếu")+" vào Thiết bị – đồ dùng ("+e.message+"). Mở Tài sản & CCDC, web sẽ thử lại."))}
