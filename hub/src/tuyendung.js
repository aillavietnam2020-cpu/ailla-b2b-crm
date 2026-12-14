/* =====================================================================
   TUYỂN DỤNG (Hành chính – Nhân sự › Tuyển dụng). CEO duyệt demo 12/12/2026
   (https://claude.ai/artifact/WVULj3zjgN9GoZp1uYx68g, bản 5).
   Dữ liệu ở máy chủ: /api/hub/tuyendung (routes/tuyenDung.ts, bảng td_vitri, td_ungvien, td_cfg).
   Tab: Tổng quan · Kế hoạch · Vị trí đang tuyển · Ứng viên · Lịch phỏng vấn · Thử việc & onboarding · Tài liệu.
   Bấm tên người: trang riêng (Hồ sơ · Phỏng vấn · Onboarding · Đánh giá thử việc · Tài liệu hồ sơ).
   Giao việc nằm ở Công việc (Việc cần làm bên phải có nút Giao việc chung của web).
   Nhân viên mới: Của tôi › Onboarding của tôi, bấm Xác nhận từng mục HCNS đã làm.
   ===================================================================== */
const TD={v:null,u:[],cfg:{},busy:false,err:"",at:0,tab:"tq",vt:null,vtTab:"uv",ng:null,ngTab:"hs",back:"tq",obAs:"hcns",fPos:"",fSt:"",fQ:"",day:"",thu:"nv",mauPos:"",me:null,meBusy:false};
const TD_ST=[["cv","Đã nộp CV","#8a91a5"],["loc","Đạt sàng lọc","#3b5bdb"],["hen","Hẹn phỏng vấn","#f5a04a"],["pv","Đã phỏng vấn","#7a4fe0"],["offer","Gửi offer","#e8357c"],["nhan","Nhận việc, chờ đi làm","#17915f"],["tv","Đang thử việc","#14a3b8"],["qua","Qua thử việc","#3c9a2e"],["loai","Loại","#c0262d"]];
const TD_STN=Object.fromEntries(TD_ST.map(s=>[s[0],s[1]]));
const TD_TT=["Chưa mở","Đang tuyển","Tạm dừng","Đủ người"];
const TD_SRC=["TopCV","Nhóm việc làm Facebook","Zalo","Fanpage AILLA","Nhân sự giới thiệu","Tuyển dụng thuê ngoài","Khác"];
const TD_PB=["Hành chính – Nhân sự","Kinh doanh","Sản xuất & kho","Sale B2C & CSKH","Vận hành sàn","Marketing","Kế toán"];
const TD_NG=["HCNS","TTS tuyển dụng","Lead Sale","Lead Digital","Lead Content","Quản lý kho","CEO"];
/* Khung onboarding chung: [nhóm, [[mã, việc, người làm, tài liệu gửi?]]] */
const TD_ONB=[["Trước ngày đi làm",[["thu","Gửi thư mời nhận việc, hướng dẫn ngày đầu","HCNS"],["tk","Tạo tài khoản web, email, nhóm Zalo","HCNS"],["tb","Chuẩn bị chỗ ngồi, thiết bị","HCNS"]]],
["Ngày đầu",[["hd","Ký hợp đồng thử việc","HCNS"],["gtct","Giới thiệu công ty","HCNS"],["gtpb","Giới thiệu phòng ban, người kèm","Lead phòng"],["dct","Gửi thông tin công ty","HCNS",["Sổ tay nhân viên","Nội quy lao động","DNA AILLA","Sơ đồ tổ chức"]]]],
["Tuần đầu",[["dvt","Gửi tài liệu vị trí","HCNS",["JD vị trí","Quy trình công việc","Chỉ tiêu thử việc","Lộ trình 30-60-90 ngày"]],["dlq","Gửi tài liệu liên quan","HCNS",["Kiến thức sản phẩm","Hướng dẫn dùng web ABOS","Chính sách lương thưởng"]]]],
["Giữa thử việc",[["gk","Đánh giá giữa kỳ","Người kèm"]]],
["Cuối thử việc",[["pdg","Phiếu đánh giá đầu ra","Người kèm + Lead"],["xet","Xét chính thức, làm hợp đồng","HCNS + CEO"]]]];
const TD_EVAL=["gk","pdg","xet"];
const TD_PHIEU=[["Hoàn thành công việc được giao",25],["Chỉ tiêu thử việc",30],["Kiến thức sản phẩm, quy trình",15],["Thái độ, kỷ luật",15],["Phù hợp văn hóa AILLA",15]];
const TD_PVC=[["Kinh nghiệm đúng việc",25],["Kỹ năng theo JD",25],["Giao tiếp, xử lý tình huống",20],["Thái độ, mong muốn gắn bó",15],["Phù hợp văn hóa AILLA",15]];
const TD_STP=["Nộp CV","Sàng lọc","Phỏng vấn","Offer","Nhận việc","Thử việc","Chính thức"],TD_STI={cv:0,loc:1,hen:2,pv:2,offer:3,nhan:4,tv:5,qua:6};
const TD_DRIVE="https://drive.google.com/drive/folders/1EeN7t3bplJTbCLEDIp2hkYjecttvojBK";
const TD_DRIVE_HCNS="https://drive.google.com/drive/folders/1l_WzM0jsIvHYMqiwHLtzw7tcIPrm2aKl";

/* ---------- dữ liệu ---------- */
const tdToday=()=>iso(new Date());
const tdDmy=s=>s?vnd(String(s).slice(0,10)):"—";
const tdDm=s=>s?vnd(String(s).slice(0,10)).slice(0,5):"—";
const tdLeft=s=>s?Math.round((pdate(String(s).slice(0,10))-pdate(tdToday()))/864e5):null;
const tdAdd=(s,n)=>iso(addD(pdate(s),n));
const tdCnt=(L,f)=>L.filter(f).length;
const tdPos=id=>(TD.v||[]).find(p=>p.id===id)||{id,ten:"(vị trí đã xóa)",pb:"",phu_trach:"",can_sl:0,ob_rieng:[],kpi:[],bai:[]};
const tdUv=id=>TD.u.find(c=>c.id===id);
/* Một vị trí có thể nhiều người phụ trách: lưu "HCNS, TTS tuyển dụng" */
const tdOwn=p=>String((p&&p.phu_trach)||"").split(/\s*,\s*/).filter(Boolean);
const tdOwnAll=()=>[...new Set(TD_NG.concat((TD.v||[]).flatMap(tdOwn)))];
/* bước thật: đã nhận việc mà tới ngày đi làm thì tính Đang thử việc */
const tdSt=c=>c.buoc==="nhan"&&c.tv&&c.tv.bd&&c.tv.bd<=tdToday()?"tv":c.buoc;
const tdHired=c=>["nhan","tv","qua"].includes(tdSt(c));
const tdPassed=c=>!["cv","loai"].includes(c.buoc)||(c.buoc==="loai"&&!!c.pv);
const tdDone=c=>["pv","offer","nhan","tv","qua"].includes(c.buoc)||!!(c.pv_cham&&c.pv_cham.tong!=null);
const tdOk=()=>!!ME&&(ME.role==="admin"||ME.phongBan==="HCNS"||can(ME,"nhansu.quanly")||can(ME,"tuyendung.lam")||(typeof hrOk==="function"&&hrOk()));
async function tdLoad(force){
  if(TD.busy||(!force&&TD.v&&Date.now()-TD.at<60000))return;
  TD.busy=true;
  try{const r=await svApi("/api/hub/tuyendung/all");TD.v=r.vitri||[];TD.u=(r.ungvien||[]).map(c=>c.nguon==="Người quen giới thiệu"?{...c,nguon:"Nhân sự giới thiệu"}:c);TD.cfg=r.cfg||{};TD.err="";TD.at=Date.now()}
  catch(e){TD.err=e.status===403?"Chỉ HCNS, kế toán và CEO xem được phần Tuyển dụng.":"Chưa tải được dữ liệu tuyển dụng, thử tải lại trang."}
  finally{TD.busy=false;if((PAGE==="hr_td"||PAGE==="hr_tailieu")&&!(typeof svTyping==="function"&&svTyping()))renderMain()}
}
async function tdSave(kind,id,patch,msg){
  try{await svApi(`/api/hub/tuyendung/${kind}/${id}`,{method:"PUT",body:JSON.stringify(patch)});
    const o=kind==="vitri"?TD.v.find(x=>x.id===id):tdUv(id);if(o)Object.assign(o,patch);if(msg)toast(msg);return true}
  catch(e){toast(e.message||"Chưa lưu được");return false}
}
function tdLog(c,t){return (c.lich_su||[]).concat([{at:nowISO(),by:ME.name,t}]).slice(-60)}
/* Tải CV lên Drive: máy chủ tự đặt vào thư mục CV › Tháng M/YYYY › tên vị trí */
async function tdCvUp(f,vitri_id,nop,ten){if(!vitri_id)throw new Error("Chọn vị trí trước");if(f.size>25*1024*1024)throw new Error("File CV lớn hơn 25 MB");
  const ext=(/\.[a-z0-9]{1,5}$/i.exec(f.name)||[""])[0],name=ten?`${ten} - CV${ext}`:f.name;
  return svApi("/api/hub/tuyendung/cv-upload?"+new URLSearchParams({vitri_id,thang:String(nop||tdToday()).slice(0,7),name}),{method:"POST",body:f,headers:{"Content-Type":f.type||"application/octet-stream"}})}
/* JD: điền chữ đọc từ file vào ô JD rồi lưu nháp luôn (CEO 14/12: tải JD từ Drive hoặc từ máy). */
async function tdJdFill(p,text,link){$("#td-jdl").value=link;if(text)$("#td-jd").value=text;
  await tdSave("vitri",p.id,{jd:$("#td-jd").value,jd_link:link,jd_tt:p.jd_tt==="Chưa có"&&$("#td-jd").value.trim()?"Nháp":p.jd_tt},text?"Đã lấy JD vào ô nội dung và lưu nháp. Xem lại rồi Gửi CEO duyệt":"Đã lưu file JD lên Drive nhưng chưa đọc được chữ trong file, dán nội dung JD vào ô");renderMain()}
/* Người làm tiếp sau phỏng vấn: phụ trách tuyển dụng của vị trí; chưa gán thì các bạn phòng HCNS (trừ người đang thao tác). */
function tdTdIds(c){const U=(D().users||[]).filter(u=>u.active!==false&&u.id!==(ME&&ME.id)),pt=foldName(tdPos(c.vitri_id).phu_trach||"");
  const a=pt?U.filter(u=>foldName(u.name)===pt||foldName(u.name).endsWith(" "+pt)):[];return (a.length?a:U.filter(u=>u.phongBan==="HCNS"&&u.role!=="admin")).map(u=>u.id)}
async function tdAi(kind,vitri_id,uv_id){return svApi("/api/hub/tuyendung/ai",{method:"POST",body:JSON.stringify({kind,vitri_id,uv_id})})}
function tdBusy(b,fn){if(!b||b.disabled)return;const t=b.textContent;b.disabled=true;b.textContent="Đang làm…";Promise.resolve().then(fn).catch(e=>toast(e.message||"Chưa làm được")).finally(()=>{b.disabled=false;b.textContent=t})}
const tdChip=(t,col)=>`<span class="td-chip" style="color:${col};background:${col}1a">${esc(t)}</span>`;
const tdStChip=c=>{const s=TD_ST.find(x=>x[0]===tdSt(c))||TD_ST[0];return tdChip(s[1],s[2])};
const tdSc=d=>d==null?`<span class="td-sc mu">—</span>`:`<span class="td-sc" style="background:${d>=80?"#17915f":d>=65?"#f5a04a":"#c0262d"}">${d}</span>`;
/* kỳ trước cùng độ dài với kỳ đang chọn ở thanh trên */
function tdPrev(){const n=Math.round((pdate(PERIOD.to)-pdate(PERIOD.from))/864e5)+1;return {from:tdAdd(PERIOD.from,-n),to:tdAdd(PERIOD.from,-1)}}
const tdInPrev=s=>{const p=tdPrev();return s>=p.from&&s<=p.to};

/* ---------- onboarding ---------- */
function tdObItems(c){const p=tdPos(c.vitri_id),R=[],rieng=(p.ob_rieng||[]).filter(Boolean);
  TD_ONB.forEach(g=>g[1].forEach(st=>{if(st[3]){st[3].concat(st[0]==="dvt"?rieng:[]).forEach(d=>R.push({g:g[0],s:st[0],k:"d:"+d,t:"Gửi: "+d,who:st[2],x:st[0]==="dvt"&&rieng.includes(d)}))}else R.push({g:g[0],s:st[0],k:st[0],t:st[1],who:st[2]})}));return R}
const tdOb=c=>c.ob&&typeof c.ob==="object"?{h:c.ob.h||{},n:c.ob.n||{},log:c.ob.log||[]}:{h:{},n:{},log:[]};
function tdObPct(c){const I=tdObItems(c),o=tdOb(c);if(!I.length)return 0;return Math.round((tdCnt(I,i=>o.h[i.k])+tdCnt(I,i=>o.n[i.k]))/(2*I.length)*100)}
const tdObMiss=c=>{const o=tdOb(c);return tdCnt(tdObItems(c),i=>o.h[i.k]&&!o.n[i.k])};
const tdObBar=c=>{const v=tdObPct(c),m=tdObMiss(c);return `<div class="td-pb"><i style="width:${v}%;background:${v>=80?"#17915f":v>=50?"#14a3b8":"#f5a04a"}"></i></div><small class="hint">${v}%${m?` · ${m} chờ xác nhận`:""}</small>`};
const tdHubId=crm=>{const u=(D().users||[]).find(x=>x.crm===crm);return u?u.id:null};

/* ---------- khung trang ---------- */
const TD_TABS=[["tq","Tổng quan"],["kh","Kế hoạch tuyển dụng"],["vt","Vị trí đang tuyển"],["uv","Ứng viên"],["lich","Lịch phỏng vấn"],["thu","Thử việc & onboarding"],["cp","Chi phí"],["fl","Tài liệu (Drive)"]];
function pTuyenDung(m){
  if(!tdOk()){m.innerHTML=H("Tuyển dụng","")+`<section class="card"><p class="hint">Chỉ HCNS, kế toán và CEO xem được phần Tuyển dụng.</p></section>`;return}
  tdGoFromLink();
  if(!TD.v){tdLoad();m.innerHTML=H("Tuyển dụng","")+`<section class="card"><p class="hint">${TD.err||"Đang tải…"}</p></section>`;return}
  tdLoad();
  const f={tq:tdTq,kh:tdKh,vt:TD.vt?tdVtPage:tdVt,uv:tdUvList,lich:tdLich,thu:tdThu,cp:tdCp,fl:tdFiles,ng:tdNg}[TD.tab]||tdTq;
  m.innerHTML=(TD.tab==="tq"?"":KC4_CSS)+TD_CSS+H("Tuyển dụng",pLabel())+`<div class="tabs">${TD_TABS.map(t=>`<button data-tdtab="${t[0]}" class="${(TD.tab===t[0]||TD.tab==="ng"&&TD.back.split(":")[0]===t[0])?"on":""}">${t[1]}</button>`).join("")}</div><div id="td-v">${f()}</div>`;
  tdBind(m);
}
function tdGo(t,id){TD.tab=t;TD.vt=id||null;if(id)TD.vtTab="uv";renderMain();try{scrollTo(0,0)}catch(e){}}
function tdOpen(id,sub){if(TD.tab!=="ng")TD.back=TD.tab==="vt"&&TD.vt?"vt:"+TD.vt:TD.tab;TD.ng=id;TD.ngTab=sub||"hs";TD.obAs="hcns";TD.tab="ng";renderMain();try{scrollTo(0,0)}catch(e){}}
/* Việc cần làm › Xem chi tiết mở tab mới: ghi chỗ cần mở để tab mới đọc (trong 20 giây) */
function tdGoFromLink(){try{const g=JSON.parse(localStorage.getItem("tdGo")||"null");if(!g||Date.now()-g.at>20000)return;localStorage.removeItem("tdGo");const [t,id]=g.to.split(":");if(t==="vt"||t==="vtjd")TD.vt=id,TD.vtTab=t==="vtjd"?"jd":"uv",TD.tab="vt",TD.jdEd=t==="vtjd"?id:TD.jdEd;else if(t==="ng")TD.ng=id,TD.ngTab="hs",TD.tab="ng",TD.back="tq";else TD.tab=t}catch(e){}}
document.addEventListener("click",e=>{const r=e.target.closest&&e.target.closest("[data-td-go]");if(r)try{localStorage.setItem("tdGo",JSON.stringify({to:r.dataset.tdGo,at:Date.now()}))}catch(x){}},true);

/* ---------- Chi phí tuyển dụng (CEO 12/12: gọn — nhập, xem theo tháng, cột ở Tổng quan) ----------
   Lưu D().tdCp; mỗi khoản tự lập phiếu chi chờ duyệt ở Sổ chi phí (D().pcCho, nhóm G18) cùng id,
   kế toán / CEO duyệt như mọi phiếu khác. Trạng thái đọc lại từ pcCho / pcTra. */
const TD_CPL=["Đăng tin tuyển dụng","Thuê tuyển dụng bên ngoài","Thưởng nhân viên giới thiệu","Chi phí khác"];
const tdCpAll=()=>D().tdCp||[];
const tdCpIn=()=>tdCpAll().filter(x=>inP(x.d));
const tdVnd=n=>Math.round(+n||0).toLocaleString("vi-VN");
const tdCpXnOk=u=>!!u&&(u.role==="admin"||(["lead","truongphong"].includes(u.role)&&can(u,"nhansu.quanly")));
const tdCpXnIds=()=>{const L=D().users.filter(u=>u.active!==false&&u.role!=="admin"&&tdCpXnOk(u)).map(u=>u.id);return L.length?L:D().users.filter(u=>u.active!==false&&u.role==="admin").map(u=>u.id)};
function tdCpSt(x){if(x.st==="cho")return ["Chờ quản lý xác nhận","amb",3];if(x.st==="tra")return ["Quản lý trả lại"+(x.tra&&x.tra.ly?": "+x.tra.ly:""),"red",2];const c=(D().pcCho||[]).find(r=>r.id===x.id);if(c)return [c.st||"Chờ duyệt","amb",1];const t=(D().pcTra||[]).find(r=>r.id===x.id);if(t)return ["Bị trả lại"+(t.lyDo?": "+t.lyDo:""),"red",2];return ["Đã vào sổ chi phí","grn",0]}
function tdCp(){const L=tdCpIn().slice().sort((a,b)=>b.d.localeCompare(a.d)),tong=L.reduce((s,x)=>s+(+x.t||0),0);
  const by=TD_CPL.map(l=>[l,L.filter(x=>x.loai===l).reduce((s,x)=>s+(+x.t||0),0)]);
  return `<section class="card"><div class="card-h"><h2>Chi phí tuyển dụng · ${tdVnd(tong)} đ</h2><button class="btn pri" data-tdact="cpadd">+ Thêm chi phí</button></div>
   <p class="hint">${by.map(b=>`${b[0]}: <b>${tdVnd(b[1])}</b> đ`).join(" · ")}</p>
   <div class="td-scroll"><table class="td-t"><thead><tr><th>Ngày</th><th>Loại</th><th>Vị trí</th><th>Nội dung</th><th>Người nhận</th><th class="n">Số tiền</th><th>Phiếu chi</th><th></th></tr></thead><tbody>${L.map(x=>{const st=tdCpSt(x);return `<tr><td>${tdDm(x.d)}</td><td>${esc(x.loai)}</td><td>${x.vitri_id?esc(tdPos(x.vitri_id).ten):"Chung"}</td><td class="tdw">${esc(x.nd||"")}</td><td>${esc(x.nn||"")}</td><td class="n"><b>${tdVnd(x.t)}</b></td><td>${pill(st[0],st[1])}</td><td style="white-space:nowrap">${st[2]===3&&tdCpXnOk(ME)?`<button class="btn sm pri" data-tdact="cpxn" data-id="${esc(x.id)}">Xác nhận</button> <button class="btn sm" data-tdact="cptra" data-id="${esc(x.id)}">Trả lại</button> `:""}${st[2]?`<button class="btn sm" data-tdact="cpdel" data-id="${esc(x.id)}">Xóa</button>`:""}</td></tr>`}).join("")||`<tr><td colspan="8" class="hint">Chưa có khoản chi nào trong kỳ đang chọn.</td></tr>`}</tbody></table></div>
   <p class="hint">HCNS nhập → quản lý xác nhận → web lập phiếu chi ở Sổ chi phí (nhóm G18) → kế toán duyệt, từ 5 triệu CEO duyệt. Lọc theo ô thời gian ở thanh trên.</p></section>`}
function tdCpAdd(pre){pre=pre||{};const P=(TD.v||[]).filter(p=>p.tt===1||tdCpAll().some(x=>x.vitri_id===p.id));
  openPop(`<h2>Thêm chi phí tuyển dụng</h2><form class="frm" id="td-cf"><div class="row4"><label class="field">Loại chi phí<select id="td-cl">${opt(TD_CPL,pre.loai||TD_CPL[0])}</select></label><label class="field">Vị trí<select id="td-cv"><option value="">Chung nhiều vị trí</option>${P.concat(pre.vitri_id&&!P.some(p=>p.id===pre.vitri_id)?[tdPos(pre.vitri_id)]:[]).map(p=>`<option value="${p.id}" ${p.id===pre.vitri_id?"selected":""}>${esc(p.ten)}</option>`).join("")}</select></label></div>
   <div class="row4"><label class="field">Ngày chi<input id="td-cd" type="date" value="${tdToday()}" required></label><label class="field">Số tiền (đ)<input id="td-ct" type="number" min="1" step="any" required></label></div>
   <label class="field">Nội dung<input id="td-cn" placeholder="VD: gói 2 tin trên trang tuyển dụng" value="${esc(pre.nd||"")}" required></label>
   <div class="row4"><label class="field">Người nhận / đơn vị<input id="td-cr" value="${esc(pre.nn||"")}"></label><label class="field">Trả bằng<select id="td-ch">${opt(["Chuyển khoản","Tiền mặt","Nhân viên ứng trước"],"Chuyển khoản")}</select></label></div>
   <div class="acts"><button class="btn pri" id="td-cgo">Lưu</button></div></form>`);
  $("#td-cf").onsubmit=e=>{e.preventDefault();const t=Math.round(+$("#td-ct").value||0);if(t<=0){toast("Nhập số tiền");return}
    const d=$("#td-cd").value,loai=$("#td-cl").value,vid=$("#td-cv").value,ten=vid?tdPos(vid).ten:"nhiều vị trí",ht=$("#td-ch").value,id=uid("pc");
    const x={id,d,loai,vitri_id:vid,uv_id:pre.uv_id||"",nd:$("#td-cn").value.trim(),nn:$("#td-cr").value.trim(),t,ht,by:ME.name,at:Date.now()};
    x.st="cho";const ids=tdCpXnIds();
    DB.mutate(ME.name,"ghi chi phí tuyển dụng "+id,dt=>{(dt.tdCp=dt.tdCp||[]).push(x);if(typeof notifyU==="function")notifyU(dt,ids,`Chi phí tuyển dụng ${tdVnd(t)} đ (${loai}) chờ xác nhận`,"tdcp:"+id)});
    if(ids.includes(ME.id)&&tdCpXnOk(ME)){closePop(true);tdCpXn(id);return}
    closePop(true);toast("Đã lưu, chờ quản lý xác nhận rồi mới sang kế toán");renderMain()}}
function tdCpRow(x){const ten=x.vitri_id?tdPos(x.vitri_id).ten:"nhiều vị trí",ht=x.ht||"Chuyển khoản";let ct="";try{ct=typeof scSoPhieu==="function"?scSoPhieu(x.d):""}catch(er){}
  return {id:x.id,tkc:"",tkn:"",d:x.d,ct:ct||"PC-"+x.d.slice(0,7)+"-TD",lct:"Phiếu chi",dg:`Tuyển dụng – ${x.loai}: ${x.nd} (${ten})`,tk:ht==="Tiền mặt"?"1111":"1121",t:x.t,g:"G18",k:"Chung",gc:ht==="Nhân viên ứng trước"?"hoàn ứng cho người chi":"",dn:"",bp:"Hành chính – Nhân sự",nn:x.nn,ht:ht==="Tiền mặt"?"Tiền mặt":"Chuyển khoản",src:"tuyendung",by:x.by,xn:ME.name,at:Date.now(),st:"Chờ duyệt"}}
function tdCpXn(id){const x=tdCpAll().find(r=>r.id===id);if(!x||x.st!=="cho"||!tdCpXnOk(ME))return;const row=tdCpRow(x);
  DB.mutate(ME.name,"xác nhận chi phí tuyển dụng "+row.ct,dt=>{const r=(dt.tdCp||[]).find(z=>z.id===id);if(!r||r.st!=="cho")return;r.st="";r.xn={by:ME.name,at:Date.now()};(dt.pcCho=dt.pcCho||[]).push(row)});
  toast("Đã xác nhận, phiếu chi "+row.ct+" chờ kế toán duyệt ở Sổ chi phí");renderMain()}
function tdCpTra(id){const x=tdCpAll().find(r=>r.id===id);if(!x||x.st!=="cho"||!tdCpXnOk(ME))return;const ly=(prompt("Lý do trả lại khoản chi này")||"").trim();if(!ly)return;
  const by=(D().users.find(u=>u.name===x.by)||{}).id;
  DB.mutate(ME.name,"trả lại chi phí tuyển dụng "+id,dt=>{const r=(dt.tdCp||[]).find(z=>z.id===id);if(!r)return;r.st="tra";r.tra={ly,by:ME.name,at:Date.now()};if(by&&typeof notifyU==="function")notifyU(dt,[by],`Chi phí tuyển dụng ${tdVnd(x.t)} đ bị trả lại: ${ly}`,"tdcp:"+id)});
  toast("Đã trả lại");renderMain()}
function tdCpDel(id){const x=tdCpAll().find(r=>r.id===id);if(!x)return;const c=(D().pcCho||[]).find(r=>r.id===id);
  if(c&&c.ceoCho){toast("Phiếu đang chờ CEO duyệt, nhờ kế toán trả lại trước");return}
  if(!confirm(`Xóa khoản ${tdVnd(x.t)} đ (${x.loai})?${c?" Phiếu chi chờ duyệt ở Sổ chi phí cũng bị xóa.":""}`))return;
  DB.mutate(ME.name,"xóa chi phí tuyển dụng "+id,dt=>{dt.tdCp=(dt.tdCp||[]).filter(r=>r.id!==id);dt.pcCho=(dt.pcCho||[]).filter(r=>!(r.id===id&&r.src==="tuyendung"&&!r.ceoCho));dt.pcTra=(dt.pcTra||[]).filter(r=>r.id!==id)});
  toast("Đã xóa");renderMain()}
/* ---------- Tổng quan (khuôn dashboard kc4: 6 ô · phễu | 4 ô thử việc | Việc cần làm) ---------- */
function tdTq(){
  const ALL=TD.u,P=(TD.v||[]).filter(p=>p.tt===1),can=P.reduce((s,p)=>s+(+p.can_sl||0),0),pid=new Set(P.map(p=>p.id));
  const A=ALL.filter(c=>inP(c.nop)),B=ALL.filter(c=>tdInPrev(c.nop));
  const pvIn=c=>c.pv&&c.pv.ngay&&inP(c.pv.ngay)&&tdDone(c),pvPrev=c=>c.pv&&c.pv.ngay&&tdInPrev(c.pv.ngay)&&tdDone(c);
  const t=tdToday(),sap=tdCnt(ALL,c=>c.buoc==="hen"&&c.pv&&c.pv.ngay>=t&&c.pv.ngay<=tdAdd(t,7));
  const nhan=tdCnt(ALL,c=>pid.has(c.vitri_id)&&tdHired(c));
  const TV=ALL.filter(c=>tdSt(c)==="tv"),qua=tdCnt(ALL,c=>c.buoc==="qua"),khong=tdCnt(ALL,c=>c.buoc==="loai"&&c.tv);
  const avg=TV.length?Math.round(TV.reduce((s,c)=>s+tdObPct(c),0)/TV.length):null;
  const kp=[{l:"CV nhận được",v:A.length,ch:kc4Chg(A.length,B.length)+" so với kỳ trước"},{l:"Đạt sàng lọc",v:tdCnt(A,tdPassed),ch:kc4Chg(tdCnt(A,tdPassed),tdCnt(B,tdPassed))+" so với kỳ trước"},
    {l:"Đã phỏng vấn",v:tdCnt(ALL,pvIn),ch:kc4Chg(tdCnt(ALL,pvIn),tdCnt(ALL,pvPrev))+" so với kỳ trước"},{l:"Sắp phỏng vấn",v:sap,s:"7 ngày tới"},
    {l:"Đã nhận việc",v:`${nhan} / ${can}`,s:"vị trí đang tuyển"},{l:"Vị trí đang tuyển",v:P.length,s:`quá hạn tuyển: ${tdCnt(P,p=>tdLeft(p.han)<0&&tdCnt(ALL,c=>c.vitri_id===p.id&&tdHired(c))<p.can_sl)}`}];
  const N={cv:A.length,loc:tdCnt(A,tdPassed),pv:tdCnt(A,tdDone),offer:tdCnt(A,c=>["offer","nhan","tv","qua"].includes(c.buoc)),nhan:tdCnt(A,tdHired)};
  const fn=[["Nộp CV",N.cv,"#3b5bdb"],["Đạt sàng lọc",N.loc,"#7a4fe0"],["Đã phỏng vấn",N.pv,"#e8357c"],["Gửi offer",N.offer,"#f5a04a"],["Nhận việc",N.nhan,"#17915f"]];
  const co=`<section class="card"><h2>Phễu ứng viên <small class="hint" style="font-weight:400">CV nộp trong kỳ</small></h2>${fn.map((x,i)=>`<div class="td-fn"><span>${x[0]}</span><span class="td-bar"><i style="width:${fn[0][1]?x[1]/fn[0][1]*100:0}%;background:${x[2]}"></i></span><span><b>${x[1]}</b>${i&&fn[i-1][1]?` · ${Math.round(x[1]/fn[i-1][1]*100)}%`:""}</span></div>`).join("")}<p class="hint">% là tỉ lệ qua từ bước trước</p></section>`;
  const sub=[{l:"Đang thử việc",v:TV.length,s:`${tdCnt(TV,c=>c.tv&&tdLeft(c.tv.kt)<=15)} người hết hạn trong 15 ngày`,o:"thu"},{l:"Qua thử việc",v:qua,s:`${khong} người không qua`,o:"thu"},
    {l:"Onboarding trung bình",v:avg==null?"—":avg+"%",s:`${TV.reduce((s,c)=>s+tdObMiss(c),0)} việc chờ nhân viên xác nhận`,o:"thu"},{l:"Nhận việc, chờ đi làm",v:tdCnt(ALL,c=>tdSt(c)==="nhan"),s:"đã có tài khoản, chưa tới ngày đi làm",o:"thu"},
    (()=>{const L=tdCpIn(),t=L.reduce((s,x)=>s+(+x.t||0),0),cho=tdCnt(L,x=>tdCpSt(x)[2]===1);return {l:"Chi phí tuyển dụng",v:tdVnd(t)+" đ",s:`${L.length} khoản trong kỳ${cho?" · "+cho+" chờ duyệt":""}`,o:"cp"}})(),
    (()=>{const t=tdCpIn().reduce((s,x)=>s+(+x.t||0),0),n=tdCnt(ALL,c=>tdHired(c)&&c.tv&&inP(c.tv.bd));return {l:"Chi phí / người nhận việc",v:n?tdVnd(t/n)+" đ":"—",s:`${n} người đi làm trong kỳ`,o:"cp"}})()];
  const CPI=tdCpIn(),cpOf=id=>CPI.filter(x=>x.vitri_id===id).reduce((s,x)=>s+(+x.t||0),0),cpT=CPI.reduce((s,x)=>s+(+x.t||0),0),cpC=cpT-P.reduce((s,p)=>s+cpOf(p.id),0);
  const rows=P.map(p=>{const L=ALL.filter(c=>c.vitri_id===p.id),n=tdCnt(L,tdHired),l=tdLeft(p.han),cp=cpOf(p.id);return `<tr class="td-ck" data-tdpos="${p.id}"><td>${esc(p.ten)}</td><td class="n">${p.can_sl}</td><td class="n">${L.length}</td><td class="n">${tdCnt(L,tdDone)}</td><td class="n">${tdCnt(L,c=>c.buoc==="hen")}</td><td class="n"><b>${n}</b></td><td><div class="td-pb" style="width:80px"><i style="width:${Math.min(100,p.can_sl?n/p.can_sl*100:0)}%"></i></div></td><td class="n ${l!=null&&l<30&&n<p.can_sl?"td-dn":""}">${l==null?"—":l+" ngày"}</td><td class="n">${cp?tdVnd(cp):"—"}</td></tr>`}).join("")+(cpT?`<tr class="td-ck" data-tdtab="cp"><td class="hint">${cpC?"Chi chung / vị trí khác: "+tdVnd(cpC)+" đ · ":""}Tổng chi phí trong kỳ</td><td colspan="7"></td><td class="n"><b>${tdVnd(cpT)}</b></td></tr>`:"");
  const own=tdOwnAll().map(n=>{const Q=P.filter(p=>tdOwn(p).includes(n)),L=ALL.filter(c=>Q.some(p=>p.id===c.vitri_id));return [n,Q.length,tdCnt(L,c=>c.buoc==="cv"),tdCnt(L,c=>c.buoc==="hen"),tdCnt(L,tdHired)]}).filter(r=>r[1]);
  const noOwn=tdCnt(P,p=>!p.phu_trach);
  const up=ALL.filter(c=>c.buoc==="hen"&&c.pv&&c.pv.ngay>=t).sort((a,b)=>(a.pv.ngay+a.pv.gio).localeCompare(b.pv.ngay+b.pv.gio)).slice(0,8);
  const src=TD_SRC.map(s=>[s,tdCnt(A,c=>(c.nguon||"Khác")===s),tdCnt(A,c=>(c.nguon||"Khác")===s&&tdPassed(c))]).filter(s=>s[1]||s[0]!=="Khác"),mx=Math.max(1,...src.map(s=>s[1]));
  return kc4Lay({kp,co,sub,side:tdSide(),at:"data-tdsub"})+
   `<div class="td-g2"><section class="card"><h2>Tiến độ kế hoạch theo vị trí</h2><div class="td-scroll"><table class="td-t"><thead><tr><th>Vị trí</th><th class="n">Cần</th><th class="n">CV</th><th class="n">Đã PV</th><th class="n">Sắp PV</th><th class="n">Nhận</th><th>Tiến độ</th><th class="n">Hạn còn</th><th class="n">Chi phí (đ)</th></tr></thead><tbody>${rows||`<tr><td colspan="9" class="hint">Chưa có vị trí đang tuyển. Mở vị trí ở Kế hoạch tuyển dụng.</td></tr>`}</tbody></table></div></section>
   <section class="card"><h2>Người phụ trách tuyển dụng</h2><div class="td-scroll"><table class="td-t"><thead><tr><th>Người</th><th class="n">Vị trí</th><th class="n">CV chưa lọc</th><th class="n">Sắp PV</th><th class="n">Đã nhận</th></tr></thead><tbody>${own.map(r=>`<tr><td><b>${esc(r[0])}</b></td><td class="n">${r[1]}</td><td class="n">${r[2]}</td><td class="n">${r[3]}</td><td class="n">${r[4]}</td></tr>`).join("")||`<tr><td colspan="5" class="hint">Chưa gán người phụ trách.</td></tr>`}</tbody></table></div>${noOwn?`<p class="hint">${noOwn} vị trí chưa có người phụ trách, gán ở Kế hoạch tuyển dụng.</p>`:""}</section></div>
   <div class="td-g2"><section class="card"><h2>CV theo kênh</h2>${src.map(s=>`<div class="td-fn"><span>${esc(s[0])}</span><span class="td-bar"><i style="width:${s[1]/mx*100}%;background:#3b5bdb"></i></span><span><b>${s[1]}</b> · ${s[2]} đạt</span></div>`).join("")}</section>
   <section class="card"><div class="card-h"><h2>Phỏng vấn sắp tới</h2><button class="btn sm" data-tdtab="lich">Xem lịch</button></div><div class="td-scroll"><table class="td-t"><tbody>${up.map(c=>`<tr class="td-ck" data-tdc="${c.id}"><td><b>${tdDm(c.pv.ngay)}</b> ${esc(c.pv.gio||"")}</td><td>${esc(c.ten)}</td><td class="hint">${esc(tdPos(c.vitri_id).ten)}</td><td>${c.pv.bao?pill("Đã báo","grn"):pill("Chưa báo","amb")}</td></tr>`).join("")||`<tr><td class="hint">Chưa có lịch phỏng vấn sắp tới.</td></tr>`}</tbody></table></div></section></div>
   <section class="card"><div class="card-h"><h2>Đang thử việc</h2><button class="btn sm" data-tdtab="thu">Xem tất cả</button></div>${tdTvTable(TV.sort((a,b)=>(a.tv.kt||"").localeCompare(b.tv.kt||"")),1)}</section>`;
}
/* Việc cần làm: hàng .tq3-al, nút Giao việc / Xem chi tiết / Bỏ qua do boqua.js gắn chung */
function tdAlerts(){
  const A=[],t=tdToday(),P=(TD.v||[]).filter(p=>p.tt===1);
  P.forEach(p=>{const L=TD.u.filter(c=>c.vitri_id===p.id);const cv=L.filter(c=>c.buoc==="cv");
    if(cv.length)A.push(["amb",`${cv.length} CV ${p.ten} chưa sàng lọc`,`nộp từ ${tdDm(cv.map(c=>c.nop).sort()[0])}`,"vt:"+p.id,"Sàng lọc CV, chuyển người đạt sang hẹn phỏng vấn"]);
    const n=tdCnt(L,tdHired),l=tdLeft(p.han);if(l!=null&&l<=21&&n<p.can_sl&&L.length<p.can_sl*4)A.push(["red",`${p.ten} mới ${L.length} CV, còn ${l} ngày`,`cần ${p.can_sl}, đã nhận ${n}`,"vt:"+p.id,"Đăng thêm kênh hoặc nhờ giới thiệu"]);
    if(p.jd_tt!=="Đã duyệt")A.push([p.jd_tt==="Chờ CEO duyệt"?"amb":"red",`JD ${p.ten} ${p.jd_tt==="Chờ CEO duyệt"?"chờ CEO duyệt":"chưa có"}`,"vị trí đang tuyển","vtjd:"+p.id,p.jd_tt==="Chờ CEO duyệt"?"CEO duyệt JD":"Viết JD theo mẫu AILLA"])});
  TD.u.filter(c=>c.buoc==="qua"&&tdGt(c)&&!tdCpAll().some(r=>r.uv_id===c.id)).forEach(c=>A.push(["amb",`Chưa ghi thưởng giới thiệu cho ${tdGt(c).name}`,`${c.ten} đã qua thử việc`,"ng:"+c.id,"Ghi thưởng ở hồ sơ ứng viên"]));
  if(tdCpXnOk(ME)){const cx=tdCpAll().filter(x=>x.st==="cho");if(cx.length)A.push(["amb",`${cx.length} khoản chi phí tuyển dụng chờ xác nhận`,tdVnd(cx.reduce((s,x)=>s+(+x.t||0),0))+" đ","cp","Xác nhận để chuyển sang kế toán"])}
  {const dd=TD.u.filter(c=>c.buoc==="loc"&&!c.pv&&(tdRv(c)||{}).kq==="duyet");if(dd.length)A.push(["amb",`${dd.length} CV đã duyệt, chưa hẹn phỏng vấn`,dd.slice(0,3).map(c=>c.ten).join(", "),"uv","Liên hệ ứng viên, bấm Hẹn phỏng vấn"]);
   const lau=TD.u.filter(c=>{const r=tdRv(c);return r&&!r.kq&&["cv","loc"].includes(c.buoc)&&Date.now()-new Date(r.at).getTime()>2*864e5});if(lau.length)A.push(["red",`${lau.length} CV chờ duyệt quá 2 ngày`,[...new Set(lau.map(c=>tdRv(c).to.name))].join(", "),"uv","Nhắc người duyệt CV"])}
  const chua=TD.u.filter(c=>c.buoc==="hen"&&c.pv&&!c.pv.bao&&c.pv.ngay>=t);if(chua.length)A.push(["amb",`${chua.length} lịch phỏng vấn chưa báo ứng viên`,chua.map(c=>tdDm(c.pv.ngay)).sort().slice(0,3).join(", "),"lich","Gọi báo ứng viên, xác nhận giờ"]);
  TD.u.filter(c=>c.buoc==="offer"&&!(tdTdOf(c).tl&&tdTdOf(c).tl.v==="ok")).forEach(c=>{const tl=tdTdOf(c).tl,han=tl&&tl.v==="nghi"&&tl.han;A.push([han&&han<t?"red":"amb",`Offer ${c.ten} chưa trả lời`,han?"hẹn trả lời "+tdDm(han):tdPos(c.vitri_id).ten,"ng:"+c.id,"Gọi hỏi ứng viên, chốt ngày đi làm"])});
  TD.u.filter(c=>c.buoc==="pv"&&c.pv_cham&&c.pv_cham.kq==="Đạt"&&!tdTdOf(c).bao).forEach(c=>A.push(["amb",`${c.ten} đạt phỏng vấn, chưa báo kết quả`,tdPos(c.vitri_id).ten,"ng:"+c.id,"Báo ứng viên rồi gửi offer"]));
  TD.u.filter(c=>tdSt(c)==="tv"&&c.tv).forEach(c=>{const l=tdLeft(c.tv.kt),dg=c.dg||{};
    if(l!=null&&l<=15&&!(dg.ck&&dg.ck.at))A.push([l<0?"red":"amb",`${c.ten} hết thử việc ${tdDm(c.tv.kt)}`,"chưa có phiếu đánh giá đầu ra","ng:"+c.id,"Người kèm chấm phiếu đánh giá đầu ra"]);
    const gk=c.tv.bd?tdAdd(c.tv.bd,Math.round((pdate(c.tv.kt)-pdate(c.tv.bd))/864e5/2)):null;if(gk&&gk<=tdAdd(t,3)&&!(dg.gk&&dg.gk.at))A.push(["amb",`${c.ten} đến hạn đánh giá giữa kỳ`,tdDm(gk),"ng:"+c.id,"Người kèm ghi đánh giá giữa kỳ"]);
    const mi=tdObMiss(c);if(mi>=3)A.push(["amb",`${c.ten} chưa xác nhận ${mi} mục onboarding`,"","ng:"+c.id,"Nhắc nhân viên vào Của tôi › Onboarding bấm Xác nhận"])});
  const nx=(TD.v||[]).filter(p=>p.tt===0&&p.jd_tt==="Chưa có"&&p.th<=tdAdd(t,45).slice(0,7));if(nx.length)A.push(["amb",`${nx.length} vị trí sắp mở chưa có JD`,nx.slice(0,3).map(p=>p.ten).join(", "),"kh","Viết JD trước khi đăng tin"]);
  return A;
}
function tdSide(){const A=tdAlerts();
  return `<aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2></div><h3>Cảnh báo · ${A.length}</h3>${A.length?A.map(x=>`<button type="button" class="tq3-al" data-bq-go="hr_td" data-td-go="${x[3]}">${kpIco("Cảnh báo",x[0])}<span class="tq3-at"><b>${esc(x[1])}</b>${x[2]?`<small>${esc(x[2])}</small>`:""}<span class="tq3-dx">Đề xuất: ${esc(x[4])}</span></span></button>`).join(""):`<p class="hint">Không có việc cần làm.</p>`}</aside>`}

/* ---------- Kế hoạch tuyển dụng: sửa thẳng trên bảng ---------- */
/* Giai đoạn đọc từ ghi chú ("Giai đoạn 2 · ..."); vị trí không xếp giai đoạn thì gom theo tháng mở tuyển. */
const tdGd=p=>{const m=/^Giai đoạn\s*(\d+)/.exec(p.ghi||"");return m?+m[1]:0};
const tdGhiRest=p=>String(p.ghi||"").replace(/^Giai đoạn\s*\d+\s*(·\s*)?/,"");
const tdThName=th=>th?`Tháng ${+th.slice(5,7)}/${th.slice(0,4)}`:"—";
function tdKh(){
  const end=p=>{const e=iso(new Date(+p.th.slice(0,4),+p.th.slice(5,7),0));return p.han&&p.han>e?p.han:e};
  const G={};(TD.v||[]).forEach(p=>{const g=tdGd(p),k=g?"g"+g:"t"+p.th;(G[k]=G[k]||{k,g,th:p.th,L:[]}).L.push(p)});
  const S=Object.values(G).map(x=>({...x,a:x.L.map(p=>p.th+"-01").sort()[0],b:x.L.map(end).sort().pop()})).filter(x=>x.a<=PERIOD.to&&x.b>=PERIOD.from)
    .sort((x,y)=>x.a.localeCompare(y.a)||x.k.localeCompare(y.k));
  S.forEach(x=>x.L.sort((a,b)=>a.th.localeCompare(b.th)||String(a.created_at).localeCompare(String(b.created_at))));
  const P=S.flatMap(x=>x.L),nh=id=>tdCnt(TD.u,c=>c.vitri_id===id&&tdHired(c)),qu=id=>tdCnt(TD.u,c=>c.vitri_id===id&&c.buoc==="qua"),sum=(L,f)=>L.reduce((s,p)=>s+f(p),0);
  const tot=sum(P,p=>+p.can_sl||0),ns=sum(P,p=>+p.ngan_sach||0);
  const kp=[{l:"Cần tuyển",v:tot+" người"},{l:"Đã nhận việc",v:sum(P,p=>nh(p.id))+" người"},{l:"Vị trí đang tuyển",v:`${tdCnt(P,p=>p.tt===1)} / ${P.length}`},{l:"Ngân sách đăng tin",v:String(ns).replace(".",",")+" triệu"}];
  const ttc=["gry","vio","amb","grn"],name=x=>x.g?`Giai đoạn ${x.g}`:tdThName(x.th),when=x=>`${tdThName(x.a.slice(0,7))} → đi làm trước ${tdDmy(x.L.map(p=>p.han).filter(Boolean).sort().pop())}`;
  const strip=S.length>1?`<div class="td-ph">${S.map(x=>{const c=sum(x.L,p=>+p.can_sl||0),n=sum(x.L,p=>nh(p.id));return `<div class="card td-phc td-ck" data-tdjump="${x.k}"><b>${name(x)}</b><small class="hint">${when(x)}</small><div class="td-row"><span>${x.L.length} vị trí · cần ${c}</span><span class="sp" style="flex:1"></span><b>${n}/${c}</b></div><div class="td-pb"><i style="width:${c?Math.min(100,n/c*100):0}%"></i></div></div>`}).join("")}</div>`:"";
  return `<div class="kc4-kp td-k4">${kp.map(t=>`<div class="card tq3-k kc4-k"><div class="tq3-hd">${kpIco(t.l)}<small>${esc(t.l)}</small></div><div class="kc4-v">${t.v}</div></div>`).join("")}</div>
  <div class="filters"><b>Kế hoạch tuyển dụng · ${esc(pLabel())}</b><span class="sp" style="flex:1"></span><button class="btn pri" data-tdact="addpos">+ Thêm vị trí</button><a class="btn" href="https://docs.google.com/document/d/1zYZpzN-qVOoO6UFhKzXT-6L7vAMqTMC19utcNwJ-YUE/edit" target="_blank" rel="noopener">File kế hoạch gốc ↗</a></div>
  ${strip}${S.map(x=>{const c=sum(x.L,p=>+p.can_sl||0);return `<section class="card" id="td-gp-${x.k}"><div class="card-h"><h2>${name(x)} <small class="hint" style="font-weight:400">${when(x)} · ${x.L.length} vị trí · cần ${c} · đã nhận ${sum(x.L,p=>nh(p.id))}</small></h2></div>
   <div style="overflow-x:auto"><table class="td-t td-kh"><thead><tr><th>Vị trí</th><th>Phòng ban</th>${x.g?"<th>Mở tuyển</th>":""}<th class="n">Cần</th><th class="n">Nhận</th><th>Đi làm trước</th><th>Thu nhập/tháng</th><th>Phụ trách tuyển dụng</th><th>Trạng thái</th><th></th></tr></thead><tbody>
   ${x.L.map(p=>`<tr><td class="tdw"><b>${esc(p.ten)}</b>${tdGhiRest(p)?`<small class="hint">${esc(tdGhiRest(p))}</small>`:""}</td><td>${esc(p.pb||"—")}</td>${x.g?`<td>${tdThName(p.th)}</td>`:""}<td class="n">${p.can_sl}</td><td class="n"><b>${nh(p.id)}</b></td><td>${tdDmy(p.han)}</td><td class="tdw">${esc(p.thu_nhap||"—")}</td><td>${tdOwn(p).length?tdOwn(p).map(esc).join("<br>"):`<span class="td-dn">Chưa gán</span>`}</td><td>${pill(TD_TT[p.tt]||"",ttc[p.tt]||"gry")}</td><td class="td-ac"><button class="btn sm" data-tdedit="${p.id}">Sửa</button> <button class="btn sm" data-tdpos="${p.id}">Mở</button></td></tr>`).join("")}</tbody></table></div></section>`}).join("")||`<section class="card"><p class="hint">Kỳ đang chọn không có vị trí nào. Đổi ô thời gian ở thanh trên (ví dụ Năm nay) để xem cả kế hoạch.</p></section>`}`;
}
function tdEditPos(p){const ngs=tdOwnAll(),pbs=[...new Set(TD_PB.concat((TD.v||[]).map(x=>x.pb).filter(Boolean)))],g=p?tdGd(p):0;
  const gds=[...new Set([1,2,3].concat((TD.v||[]).map(tdGd).filter(Boolean)))].sort();
  p=p||{ten:"",pb:"",th:(PERIOD.from>tdToday()?PERIOD.from:tdToday()).slice(0,7),can_sl:1,han:"",thu_nhap:"",ngan_sach:0,phu_trach:"HCNS",tt:0,ghi:""};
  openPop(`<h2>${p.id?"Sửa vị trí":"Thêm vị trí"}</h2><form class="frm" id="td-pf"><label class="field">Tên vị trí<input id="td-p-ten" required value="${esc(p.ten)}"></label>
   <div class="row4"><label class="field">Phòng ban<select id="td-p-pb">${opt(pbs,p.pb||"")}</select></label><label class="field">Giai đoạn<select id="td-p-gd"><option value="0">Không theo giai đoạn</option>${gds.concat([gds.length?gds[gds.length-1]+1:1]).map(n=>`<option value="${n}" ${n===g?"selected":""}>Giai đoạn ${n}</option>`).join("")}</select></label><label class="field">Mở tuyển tháng<input id="td-p-th" type="month" required value="${p.th}"></label></div>
   <div class="row4"><label class="field">Cần tuyển (người)<input id="td-p-sl" type="number" min="0" value="${p.can_sl}"></label><label class="field">Đi làm trước<input id="td-p-han" type="date" value="${p.han||""}"></label><label class="field">Thu nhập/tháng<input id="td-p-tn" value="${esc(p.thu_nhap||"")}"></label></div>
   <div class="row4"><label class="field">Ngân sách đăng tin (triệu)<input id="td-p-ns" type="number" step="0.5" min="0" value="${p.ngan_sach||0}"></label><label class="field">Trạng thái<select id="td-p-tt">${TD_TT.map((x,i)=>`<option value="${i}" ${p.tt===i?"selected":""}>${x}</option>`).join("")}</select></label></div>
   <div class="field"><span>Phụ trách tuyển dụng <small class="hint">(chọn được nhiều người)</small></span><div class="td-pts">${ngs.map(x=>`<label class="td-pt"><input type="checkbox" class="td-p-pt" value="${esc(x)}" ${tdOwn(p).includes(x)?"checked":""}> ${esc(x)}</label>`).join("")}</div></div>
   <label class="field">Ghi chú<input id="td-p-gc" value="${esc(tdGhiRest(p))}" placeholder="Ví dụ: cần 2 – 4 người"></label>
   <div class="acts"><button class="btn pri" id="td-p-go">Lưu</button></div></form>`);
  $("#td-pf").onsubmit=e=>{e.preventDefault();tdBusy($("#td-p-go"),async()=>{const gd=+$("#td-p-gd").value,gc=$("#td-p-gc").value.trim();
    const x={ten:$("#td-p-ten").value.trim(),pb:$("#td-p-pb").value,th:$("#td-p-th").value,can_sl:+$("#td-p-sl").value||0,han:$("#td-p-han").value,thu_nhap:$("#td-p-tn").value.trim(),ngan_sach:+$("#td-p-ns").value||0,phu_trach:[...document.querySelectorAll(".td-p-pt:checked")].map(e=>e.value).join(", "),tt:+$("#td-p-tt").value,ghi:gd?`Giai đoạn ${gd}${gc?" · "+gc:""}`:gc};
    if(!x.ten||!/^\d{4}-\d\d$/.test(x.th)){toast("Nhập tên vị trí và tháng mở tuyển");return}
    if(p.id){if(await tdSave("vitri",p.id,x,"Đã lưu")){closePop(true);renderMain()}return}
    const r=await svApi("/api/hub/tuyendung/vitri",{method:"POST",body:JSON.stringify(x)});
    TD.v.push({...x,id:r.id,bh:"",jd_tt:"Chưa có",jd:"",jd_link:"",bai:[],ob_rieng:[],kpi:[],created_at:nowISO()});closePop(true);toast("Đã thêm vị trí");renderMain()})}}

/* ---------- Vị trí đang tuyển ---------- */
function tdVt(){const P=(TD.v||[]).filter(p=>p.tt===1);
  return `<div class="filters"><span class="hint">${P.length} vị trí đang tuyển · vị trí chưa mở nằm ở Kế hoạch tuyển dụng</span><span class="sp" style="flex:1"></span><button class="btn" data-tdtab="kh">Mở thêm vị trí</button></div><div class="td-cards">${P.map(p=>{const L=TD.u.filter(c=>c.vitri_id===p.id),n=tdCnt(L,tdHired),l=tdLeft(p.han);
  return `<div class="card td-pc" data-tdpos="${p.id}"><b style="font-size:14.5px">${esc(p.ten)}</b><div class="hint">${esc(p.pb)} · phụ trách ${esc(p.phu_trach||"chưa gán")}</div>
  <div class="td-mini"><div><b>${L.length}</b><small>CV</small></div><div><b>${tdCnt(L,tdDone)}</b><small>Đã PV</small></div><div><b>${tdCnt(L,c=>c.buoc==="hen")}</b><small>Sắp PV</small></div><div><b>${n}/${p.can_sl}</b><small>Nhận</small></div></div>
  <div class="td-pb"><i style="width:${Math.min(100,p.can_sl?n/p.can_sl*100:0)}%"></i></div><div class="td-row" style="margin-top:8px">${pill("JD: "+p.jd_tt,p.jd_tt==="Đã duyệt"?"grn":p.jd_tt==="Chờ CEO duyệt"?"amb":"red")}<span class="sp" style="flex:1"></span><small class="hint">${l==null?"":l<0?"quá hạn "+(-l)+" ngày":"còn "+l+" ngày"}</small></div></div>`}).join("")||`<p class="hint">Chưa có vị trí đang tuyển. Vào Kế hoạch tuyển dụng, đổi Trạng thái sang Đang tuyển.</p>`}</div>`}
function tdVtPage(){const p=tdPos(TD.vt),L=TD.u.filter(c=>c.vitri_id===p.id),n=tdCnt(L,tdHired);
  const st=[["uv","Ứng viên ("+L.length+")"],["jd","Hồ sơ vị trí ("+(1+(typeof tlcOfPos==="function"?tlcOfPos(p).length:0))+")"],["bd","Bài đăng & kênh"],["pv","Lịch phỏng vấn"],["ob","Onboarding & chỉ tiêu riêng"]];
  const body={uv:tdPosUv,jd:tdPosJd,bd:tdPosBd,pv:tdPosPv,ob:tdPosOb}[TD.vtTab]||tdPosUv;
  const k=[["CV",L.length],["Đạt sàng lọc",tdCnt(L,tdPassed)],["Đã phỏng vấn",tdCnt(L,tdDone)],["Sắp phỏng vấn",tdCnt(L,c=>c.buoc==="hen")],["Gửi offer",tdCnt(L,c=>c.buoc==="offer")],["Nhận việc",n+" / "+p.can_sl]];
  return `<button class="btn sm" data-tdtab="vt">‹ Vị trí đang tuyển</button>
  <section class="card" style="margin-top:10px"><div class="card-h"><h2 style="font-size:18px">${esc(p.ten)} ${pill(TD_TT[p.tt]||"","vio")}</h2><button class="btn" data-tdtab="kh">Sửa ở Kế hoạch</button></div>
  <div class="td-row hint" style="gap:16px;flex-wrap:wrap"><span>${esc(p.pb)}</span><span>Cần ${p.can_sl} người</span><span>Đi làm trước ${tdDmy(p.han)}${p.han?` (còn ${tdLeft(p.han)} ngày)`:""}</span><span>Thu nhập ${esc(p.thu_nhap||"—")}</span><span>Phụ trách tuyển dụng: <b>${esc(p.phu_trach||"chưa gán")}</b></span></div>
  <div class="kc4-kp" style="margin:12px 0 0">${k.map(x=>`<div class="card tq3-k kc4-k"><div class="tq3-hd">${kpIco(x[0])}<small>${x[0]}</small></div><div class="kc4-v">${x[1]}</div></div>`).join("")}</div></section>
  <div class="tabs">${st.map(s=>`<button class="${TD.vtTab===s[0]?"on":""}" data-tdvtab="${s[0]}">${s[1]}</button>`).join("")}</div>${body(p,L)}`}
function tdPosUv(p,L){return `<div class="filters"><button class="btn pri" data-tdact="addc">+ Thêm ứng viên</button>${tdRvBulkBtn(p.id)}<button class="btn" data-tdact="aiscore">Chấm CV chưa chấm bằng AI (${tdCnt(L,c=>c.diem==null&&(c.cv_text||c.cv_link))})</button><span class="sp" style="flex:1"></span><span class="hint">Kéo thẻ sang cột khác để đổi bước, bấm thẻ để mở hồ sơ</span></div>
  <div class="td-kb">${TD_ST.map(s=>{const C=L.filter(c=>tdSt(c)===s[0]);return `<div class="td-col" data-tdcol="${s[0]}"><h4><span style="color:${s[2]}">● ${s[1]}</span><span class="hint">${C.length}</span></h4>${C.map(c=>`<div class="td-cd" draggable="true" data-tdc="${c.id}">${tdSc(c.diem)}<b>${esc(c.ten)}</b><small>${esc(c.nguon||"")} · nộp ${tdDm(c.nop)}</small>${c.buoc==="hen"&&c.pv?`<small style="color:#b45309">PV ${tdDm(c.pv.ngay)} ${esc(c.pv.gio||"")}</small>`:""}${c.pv_cham&&c.pv_cham.kq?`<small>PV: ${esc(c.pv_cham.kq)} (${c.pv_cham.tong})</small>`:""}</div>`).join("")}</div>`}).join("")}</div>`}
function tdJdHtml(t){return `<div class="td-jd">${esc(t).replace(/^(#+\s*)?([A-ZÀ-Ỹ][^\n]{0,60}):?\s*$/gm,"<b>$2</b>").replace(/\n/g,"<br>")}</div>`}
function tdPosJd(p){const ceo=ME.role==="admin",ed=TD.jdEd===p.id,T=typeof tlcOfPos==="function"?tlcOfPos(p):[];
  const jc=p.jd_tt==="Đã duyệt"?"#16a34a":p.jd_tt==="Chờ CEO duyệt"?"#f59e0b":"#9ca3af";
  const jd=`<div class="tl-doc"><span class="tl-ic" style="background:${jc}">JD</span><div class="tl-t"><b>JD ${esc(p.ten)}</b><small>Riêng vị trí · JD đã duyệt thì AI dùng để viết bài đăng, chấm CV, soạn câu hỏi phỏng vấn</small></div>${pill(p.jd_tt,p.jd_tt==="Đã duyệt"?"grn":p.jd_tt==="Chờ CEO duyệt"?"amb":"red")}${ceo&&p.jd_tt==="Chờ CEO duyệt"?`<button class="btn sm pri" data-tdact="okjd">Duyệt JD</button><button class="btn sm" data-tdact="nojd">Trả lại</button>`:""}${p.jd_link?`<a class="btn sm" href="${esc(p.jd_link)}" target="_blank" rel="noopener">Mở ↗</a>`:""}<button class="btn sm" data-tdact="jdtog">${ed?"Đóng JD":p.jd?"Xem / sửa JD":"Viết JD"}</button></div>`;
  const has=k=>T.some(x=>x.nhom===k&&x.st==="chot"),thieu=[];
  if(p.jd_tt!=="Đã duyệt")thieu.push(["JD chưa được duyệt","AI chưa dùng được JD để chấm CV"]);
  const lc=T.filter(x=>x.nhom==="luong"&&x.st==="cho");if(lc.length)thieu.push([lc.map(x=>x.ten).join(", ")+" đang chờ CEO chốt","Chốt trước khi deal lương với ứng viên"]);else if(!has("luong"))thieu.push(["Chưa có cơ chế lương đã chốt","Chốt trước khi deal lương với ứng viên"]);
  if(!has("onb"))thieu.push(["Chưa có tài liệu onboarding của phòng","Thêm ở Tài liệu chính thức, áp dụng cho phòng "+(p.pb||"")]);
  if(!T.some(x=>x.nhom==="test"))thieu.push(["Chưa có bài test ứng viên","Thêm bằng nút + Thêm tài liệu, loại Bài test"]);
  return TLC_CSS+`<div class="td-g2"><section class="card"><div class="card-h"><h2>Tài liệu của vị trí</h2><button class="btn pri sm" data-tl="add" data-ad="vt:${p.id}" data-chinh="0" data-nhom="khac">+ Thêm tài liệu</button></div>
   ${jd}${ed?`<div style="background:#f7f8fd;border-radius:14px;padding:12px 14px;margin:4px 0 10px"><div class="card-h"><h3 style="margin:0">Nội dung JD</h3><button class="btn" data-tdact="aijd">${p.jd?"Viết lại bằng AI":"Viết JD bằng AI theo mẫu AILLA"}</button></div>
   <label class="field">Nội dung JD<textarea id="td-jd" rows="16" placeholder="Dán JD hoặc bấm Viết JD bằng AI">${esc(p.jd||"")}</textarea></label>
   <div class="td-row" style="gap:8px;align-items:flex-end;flex-wrap:wrap"><label class="field" style="flex:1;min-width:240px;margin:0">Link file JD trên Drive<input id="td-jdl" value="${esc(p.jd_link||"")}" placeholder="https://docs.google.com/..."></label><button class="btn" data-tdact="jdread">Lấy JD từ link Drive</button><label class="btn" style="cursor:pointer">Tải file JD từ máy<input type="file" id="td-jdf" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg" hidden></label></div>
   <p class="hint" id="td-jdmsg" style="margin-top:4px">Tải file hoặc dán link Drive: web đọc chữ trong file rồi điền vào ô Nội dung JD.</p>
   <div class="acts"><button class="btn" data-tdact="savejd">Lưu nháp</button>${p.jd_tt!=="Đã duyệt"?`<button class="btn pri" data-tdact="sendjd">Gửi CEO duyệt</button>`:""}${p.jd_link?`<a class="btn" href="${esc(p.jd_link)}" target="_blank" rel="noopener">Mở trên Drive ↗</a>`:""}</div></div>`:""}${T.map(tlcRow).join("")}
   <p class="hint" style="margin-top:8px">Tài liệu chung (lương, xếp bậc, onboarding phòng) lấy từ mục Nhân sự › Tài liệu chính thức, tự hiện theo phòng và vị trí.</p></section>
   <section class="card"><h2>Còn thiếu</h2>${thieu.length?thieu.map(x=>`<div class="tl-doc"><span class="tl-ic" style="background:#ef4444">!</span><div class="tl-t"><b>${x[0]}</b><small>${esc(x[1])}</small></div></div>`).join(""):`<p class="hint">Đủ tài liệu chính cho vị trí này.</p>`}
   <h3 style="margin:16px 0 6px">Khung chung đã có sẵn</h3>${tbl(["Tài liệu","Có chưa"],[["Câu hỏi phỏng vấn và phiếu chấm",true],["Phiếu đánh giá thử việc",true],["Chỉ tiêu thử việc riêng",(p.kpi||[]).length>0],["Tài liệu onboarding riêng",(p.ob_rieng||[]).length>0]].map(x=>`<tr><td>${x[0]}</td><td>${x[1]?pill("Đã có","grn"):pill("Chưa có","gry")}</td></tr>`))}
   <p class="hint">Chỉ tiêu và onboarding riêng sửa ở tab Onboarding & chỉ tiêu riêng.</p></section></div>`}
function tdPosBd(p){const B=p.bai||[];
  return `<section class="card"><div class="card-h"><h2>Bài đăng & kênh</h2><button class="btn" data-tdact="aipost">Viết bài đăng bằng AI từ JD</button><button class="btn pri" data-tdact="addpost">+ Thêm bài đã đăng</button></div>
  ${tbl(["Kênh","Bài","Link","Chi phí (tr)","Trạng thái","Ngày đăng","CV từ kênh",""],B.map((b,i)=>`<tr><td>${esc(b.kenh||"")}</td><td>${esc(b.tieu_de||"")}</td><td>${b.link?`<a href="${esc(b.link)}" target="_blank" rel="noopener">Mở ↗</a>`:"—"}</td><td class="n">${b.chi_phi||0}</td><td>${pill(b.tt||"Đã đăng",b.tt==="Nháp"?"gry":"grn")}</td><td>${tdDmy(b.ngay)}</td><td class="n">${tdCnt(TD.u,c=>c.vitri_id===p.id&&c.nguon===b.kenh)}</td><td><button class="btn sm" data-tddelpost="${i}">Xóa</button></td></tr>`))}
  <p class="hint">Đăng bài ra ngoài do người phụ trách tự đăng, web chỉ lưu bài và link.</p></section>`}
function tdPvRows(L){return tbl(["Ngày","Giờ","Ứng viên","Vị trí","Hình thức","Người phỏng vấn","Báo ứng viên","Kết quả"],L.sort((a,b)=>(a.pv.ngay+a.pv.gio).localeCompare(b.pv.ngay+b.pv.gio)).map(c=>`<tr class="td-ck" data-tdc="${c.id}"><td>${tdDmy(c.pv.ngay)}</td><td>${esc(c.pv.gio||"")}</td><td><b>${esc(c.ten)}</b></td><td>${esc(tdPos(c.vitri_id).ten)}</td><td>${esc(c.pv.ht||"")}</td><td>${esc(c.pv.ng||"")}</td><td>${c.pv.bao?pill("Đã báo","grn"):`<button class="btn sm" data-tdbao="${c.id}">Đánh dấu đã báo</button>`}</td><td>${c.pv_cham&&c.pv_cham.kq?esc(c.pv_cham.kq)+" · "+c.pv_cham.tong:"—"}</td></tr>`))}
function tdPosPv(p,L){return `<section class="card">${tdPvRows(L.filter(c=>c.pv&&c.pv.ngay))}</section>`}
function tdPosOb(p){
  return `<div class="td-g2"><section class="card"><h2>Tài liệu onboarding riêng vị trí</h2><p class="hint">Thêm vào mục "Gửi tài liệu vị trí" của khung chung, HCNS gửi và nhân viên xác nhận như các mục khác.</p>
   ${(p.ob_rieng||[]).map((d,i)=>`<div class="td-row td-li"><span style="flex:1">${esc(d)}</span><button class="btn sm" data-tddelob="${i}">Bỏ</button></div>`).join("")||`<p class="hint">Chưa có.</p>`}
   <div class="td-row" style="margin-top:8px"><input id="td-obn" placeholder="Tên tài liệu, ví dụ: Bảng giá sỉ" style="flex:1"><button class="btn" data-tdact="addob">Thêm</button></div></section>
   <section class="card"><h2>Chỉ tiêu thử việc riêng vị trí</h2><p class="hint">Hiện trong phiếu đánh giá đầu ra, chấm Đạt / Chưa đạt.</p>
   ${(p.kpi||[]).map((d,i)=>`<div class="td-row td-li"><span style="flex:1">${esc(d)}</span><button class="btn sm" data-tddelkpi="${i}">Bỏ</button></div>`).join("")||`<p class="hint">Chưa có.</p>`}
   <div class="td-row" style="margin-top:8px"><input id="td-kpin" placeholder="Ví dụ: Mở mới từ 5 đại lý" style="flex:1"><button class="btn" data-tdact="addkpi">Thêm</button></div></section></div>`}

/* ---------- Ứng viên (toàn bộ) ---------- */
function tdUvList(){
  const q=TD.fQ.trim().toLowerCase(),L=TD.u.filter(c=>inP(c.nop)||!["loai","qua"].includes(c.buoc)).filter(c=>(!TD.fPos||c.vitri_id===TD.fPos)&&(!TD.fSt||tdSt(c)===TD.fSt)&&(!q||c.ten.toLowerCase().includes(q)||(c.sdt||"").includes(q)));
  const A=TD.u.filter(c=>inP(c.nop));
  const k=TD_ST.slice(0,6).map(s=>({l:s[1],v:tdCnt(A,c=>tdSt(c)===s[0])}));
  return `<div class="kc4-kp">${k.map((x,i)=>`<div class="card tq3-k kc4-k td-ck" data-tdust="${TD_ST[i][0]}"><div class="tq3-hd">${kpIco(x.l)}<small>${esc(x.l)}</small></div><div class="kc4-v">${x.v}</div><small class="kc4-l hint">CV nộp trong kỳ</small></div>`).join("")}</div>
  <section class="card"><div class="filters"><select id="td-fpos"><option value="">Tất cả vị trí</option>${(TD.v||[]).filter(p=>p.tt!==0||TD.u.some(c=>c.vitri_id===p.id)).map(p=>`<option value="${p.id}" ${TD.fPos===p.id?"selected":""}>${esc(p.ten)}</option>`).join("")}</select><select id="td-fst"><option value="">Mọi bước</option>${TD_ST.map(s=>`<option value="${s[0]}" ${TD.fSt===s[0]?"selected":""}>${s[1]}</option>`).join("")}</select><input id="td-fq" placeholder="Tìm tên, số điện thoại" value="${esc(TD.fQ)}"><span class="sp" style="flex:1"></span>${tdRvBulkBtn(TD.fPos)}<button class="btn pri" data-tdact="addc">+ Thêm ứng viên</button></div>
  ${tbl(["Ứng viên","Vị trí","Nguồn","Nộp","Điểm CV","Bước","Phỏng vấn","Kết quả PV","Trao đổi"],L.map(c=>`<tr class="td-ck" data-tdc="${c.id}"><td><b>${esc(c.ten)}</b></td><td>${esc(tdPos(c.vitri_id).ten)}</td><td>${esc(c.nguon||"")}</td><td>${tdDm(c.nop)}</td><td>${tdSc(c.diem)}</td><td>${tdStChip(c)}</td><td>${c.pv&&c.pv.ngay?tdDm(c.pv.ngay)+" "+esc(c.pv.gio||""):"—"}</td><td>${c.pv_cham&&c.pv_cham.kq?esc(c.pv_cham.kq)+" · "+c.pv_cham.tong:"—"}</td><td>${(t=>t?pill(t[0],t[1]):"—")(tdTdTxt(c))}</td></tr>`))}
  <p class="hint">Hiện mọi người đang trong quy trình tuyển; người đã loại hoặc đã qua thử việc thì theo ô thời gian ở thanh trên.</p></section>`}

/* ---------- Lịch phỏng vấn ---------- */
function tdLich(){const D0=pDays().slice(0,62),L=TD.u.filter(c=>c.pv&&c.pv.ngay&&inP(c.pv.ngay));
  const day=TD.day&&inP(TD.day)?TD.day:(D0.includes(tdToday())?tdToday():D0[0]),by=d=>L.filter(c=>c.pv.ngay===d);
  return `<div class="td-g2" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)"><section class="card"><h2>Lịch theo ngày</h2><div class="td-days">${D0.map(d=>{const n=by(d).length;return `<button class="td-day ${d===day?"on":""} ${n?"has":""}" data-tdday="${d}"><small>${["CN","T2","T3","T4","T5","T6","T7"][pdate(d).getDay()]}</small><b>${tdDm(d)}</b><span>${n?n+" PV":"—"}</span></button>`}).join("")}</div></section>
  <section class="card"><h2>Ngày ${tdDmy(day)}</h2>${tdPvRows(by(day))}</section></div>
  <section class="card"><h2>Tất cả lịch trong kỳ (${L.length})</h2>${tdPvRows(L)}</section>`}

/* ---------- Thử việc & onboarding ---------- */
function tdTvTable(L,short){return `<div class="td-scroll"><table class="td-t"><thead><tr><th>Nhân viên</th><th>Vị trí</th><th>Đi làm</th><th>Hết thử việc</th><th>Còn</th><th>Onboarding</th>${short?"":"<th>Người kèm</th><th>Giữa kỳ</th><th>Đánh giá đầu ra</th>"}<th></th></tr></thead><tbody>${L.map(c=>{const t=c.tv||{},dg=c.dg||{},l=tdLeft(t.kt);
  return `<tr class="td-ck" data-tdob="${c.id}"><td><b>${esc(c.ten)}</b></td><td>${esc(tdPos(c.vitri_id).ten)}</td><td>${tdDm(t.bd)}</td><td>${tdDm(t.kt)}</td><td class="n ${l!=null&&l<=15&&c.buoc!=="qua"?"td-dn":""}">${c.buoc==="qua"?"—":l==null?"—":l+" ngày"}</td><td style="min-width:150px">${tdObBar(c)}</td>${short?"":`<td>${esc(t.kem||"")}</td><td>${dg.gk&&dg.gk.at?esc(dg.gk.kq||"Đã đánh giá"):"—"}</td><td>${c.buoc==="qua"?pill("Qua thử việc","grn"):c.buoc==="loai"?pill("Không qua","red"):dg.ck&&dg.ck.at?pill("Chờ CEO duyệt","amb"):"—"}</td>`}<td><button class="btn sm">Mở</button></td></tr>`}).join("")||`<tr><td colspan="10" class="hint">Chưa có ai đang thử việc.</td></tr>`}</tbody></table></div>`}
function tdThu(){const L=TD.u.filter(c=>c.tv&&["nhan","tv","qua","loai"].includes(c.buoc));
  return `<div class="tabs td-sub">${[["nv","Theo dõi nhân viên mới"],["mau","Khung onboarding & phiếu đánh giá"]].map(s=>`<button data-tdthu="${s[0]}" class="${TD.thu===s[0]?"on":""}">${s[1]}</button>`).join("")}</div>
  ${TD.thu==="mau"?tdMau():`<section class="card"><h2>Đang thử việc và chờ đi làm</h2>${tdTvTable(L.filter(c=>c.buoc!=="loai"&&c.buoc!=="qua").sort((a,b)=>(a.tv.kt||"").localeCompare(b.tv.kt||"")))}</section>
  <section class="card"><h2>Đã xong thử việc</h2>${tdTvTable(L.filter(c=>c.buoc==="qua"||c.buoc==="loai"))}</section>`}`}
function tdMau(){return `<div class="td-g2"><section class="card"><h2>Khung onboarding chung</h2>${TD_ONB.map(g=>`<h3>${g[0]}</h3>${g[1].map(s=>`<div class="td-li"><b>${esc(s[1])}</b> <span class="hint">· ${esc(s[2])}</span>${s[3]?`<div class="hint">${s[3].map(esc).join(" · ")}</div>`:""}</div>`).join("")}`).join("")}
  <p class="hint">Mỗi tài liệu là một dòng riêng: HCNS bấm Hoàn thành khi đã gửi, nhân viên mới bấm Xác nhận khi đã nhận. Tài liệu và chỉ tiêu riêng từng vị trí thêm ở trang vị trí › Onboarding & chỉ tiêu riêng.</p></section>
  <section class="card"><h2>Phiếu đánh giá đầu ra (chung)</h2>${tbl(["Tiêu chí","Trọng số"],TD_PHIEU.map(x=>`<tr><td>${x[0]}</td><td class="n">${x[1]}%</td></tr>`))}<p class="hint">Chấm 1–5 mỗi tiêu chí, từ 70 điểm đề xuất ký chính thức. Cộng thêm chỉ tiêu riêng của vị trí (Đạt / Chưa đạt).</p>
  <h2 style="margin-top:14px">Phiếu chấm phỏng vấn (chung)</h2>${tbl(["Tiêu chí","Trọng số"],TD_PVC.map(x=>`<tr><td>${x[0]}</td><td class="n">${x[1]}%</td></tr>`))}</section></div>`}

/* ---------- Tài liệu (Drive) ---------- */
function tdFiles(){const P=(TD.v||[]).filter(p=>p.tt===1||p.jd_link);
  return `<section class="card"><div class="card-h"><h2>Thư mục trên Drive</h2></div>${tbl(["Thư mục","Gồm",""],[["Tuyển dụng – CV ứng viên","CV, bài test, phiếu chấm phỏng vấn",TD_DRIVE],["TEAM HCNS","Kế hoạch tuyển dụng, JD, mẫu onboarding, hợp đồng",TD_DRIVE_HCNS]].map(x=>`<tr><td><b>${x[0]}</b></td><td>${x[1]}</td><td><a class="btn sm" href="${x[2]}" target="_blank" rel="noopener">Mở ↗</a></td></tr>`))}</section>
  <section class="card"><h2>JD theo vị trí</h2>${tbl(["Vị trí","JD","File trên Drive",""],P.map(p=>`<tr class="td-ck" data-tdjd="${p.id}"><td>${esc(p.ten)}</td><td>${pill(p.jd_tt,p.jd_tt==="Đã duyệt"?"grn":p.jd_tt==="Chờ CEO duyệt"?"amb":"gry")}</td><td>${p.jd_link?`<a href="${esc(p.jd_link)}" target="_blank" rel="noopener">Mở ↗</a>`:"—"}</td><td><button class="btn sm${ME.role==="admin"&&p.jd_tt==="Chờ CEO duyệt"?" pri":""}">${ME.role==="admin"&&p.jd_tt==="Chờ CEO duyệt"?"Xem và duyệt":"Xem JD"}</button></td></tr>`))}</section>`}

/* ---------- Trang riêng từng người ---------- */
function tdNg(){const c=tdUv(TD.ng);if(!c)return `<p class="hint">Không tìm thấy hồ sơ.</p>`;const p=tdPos(c.vitri_id),st=tdSt(c),si=TD_STI[st];
  const sub=[["hs","Hồ sơ"],["pv","Phỏng vấn"]].concat(c.tv?[["ob","Onboarding"],["dg","Đánh giá thử việc"]]:[]).concat([["tl","Tài liệu hồ sơ"]]);if(!sub.some(x=>x[0]===TD.ngTab))TD.ngTab="hs";
  const act=(["cv","loc"].includes(c.buoc)?`<button class="btn" data-tdact="hen">Hẹn phỏng vấn</button>`:"")+(c.buoc==="hen"?`<button class="btn pri" data-tdact="kqpv">Đã phỏng vấn: ghi kết quả</button>`:"")+(c.buoc==="hen"&&c.pv&&c.pv.ngay?`<button class="btn" data-tdact="hen">Dời lịch / đổi người PV</button><button class="btn" data-tdact="huyhen">Hủy lịch</button>`:"")+(["pv","offer"].includes(c.buoc)?`<button class="btn pri" data-tdact="hire">Nhận việc → chuyển sang Nhân sự</button>`:"")+(["cv","loc","hen","pv","offer"].includes(c.buoc)?`<button class="btn" data-tdact="loai">Loại</button>`:"")+(["nhan","tv","qua"].includes(c.buoc)?"":`<button class="btn" data-tdact="xoa" style="color:#c0262d">Xóa</button>`);
  return `<button class="btn sm" data-tdback>‹ Quay lại</button>
  <section class="card" style="margin-top:10px"><div class="card-h"><h2 style="font-size:19px">${esc(c.ten)} ${tdStChip(c)}</h2><div class="td-row">${act}</div></div>
  <div class="hint">${esc(p.ten)} · ${esc(p.pb)} · nguồn ${esc(c.nguon||"—")} · nộp CV ${tdDmy(c.nop)} · phụ trách tuyển dụng ${esc(p.phu_trach||"chưa gán")}</div>
  <div class="td-stp">${TD_STP.map((x,i)=>`<div class="${si!=null&&i<si?"on":""}${i===si?" cur":""}">${x}</div>`).join("")}</div>
  ${c.tv?`<div class="td-row" style="margin-top:10px"><b>Onboarding</b><div style="flex:1;max-width:420px">${tdObBar(c)}</div></div>`:""}</section>
  <div class="tabs">${sub.map(x=>`<button class="${TD.ngTab===x[0]?"on":""}" data-tdngtab="${x[0]}">${x[1]}</button>`).join("")}</div>${{hs:tdNgHs,pv:tdNgPv,ob:tdNgOb,dg:tdNgDg,tl:tdNgTl}[TD.ngTab](c,p)}`}
const tdGt=c=>c.diem_ct&&!Array.isArray(c.diem_ct)&&c.diem_ct.gt||null;
function tdGtBox(c){const g=tdGt(c),x=tdCpAll().find(r=>r.uv_id===c.id);let st;
  if(!g)st=`<span class="hint">Chọn nhân viên giới thiệu để web nhắc trả thưởng khi ứng viên qua thử việc.</span>`;
  else if(x){const t=tdCpSt(x);st=`Thưởng ${tdVnd(x.t)} đ ${pill(t[0],t[1])}`}
  else if(c.buoc==="qua")st=`${pill("Đã qua thử việc, chưa ghi thưởng","amb")} <button type="button" class="btn sm pri" data-tdact="gtcp">Ghi thưởng giới thiệu</button>`;
  else st=`<span class="hint">Thưởng cho ${esc(g.name)} khi ứng viên qua thử việc.</span>`;
  const NG=(D().users||[]).filter(u=>u.active!==false&&u.crm);
  return `<div class="td-row" style="align-items:flex-end;gap:8px;flex-wrap:wrap;margin-bottom:8px"><label class="field" style="flex:1;min-width:200px">Nhân viên giới thiệu<input id="td-gt" list="td-gtl" value="${esc(g?g.name:"")}" placeholder="Gõ tên để tìm"><datalist id="td-gtl">${NG.map(u=>`<option value="${esc(u.name)}">`).join("")}</datalist></label><button type="button" class="btn" data-tdact="gtsave">Lưu</button></div><p style="margin:0 0 10px">${st}</p>`}
function tdNgHs(c,p){const ct=Array.isArray(c.diem_ct)?c.diem_ct:(c.diem_ct&&c.diem_ct.ct)||[];
  return `<div class="td-g2"><section class="card"><h2>Thông tin</h2><div class="frm">
   <div class="row4"><label class="field">Họ tên<input data-tduf="ten" value="${esc(c.ten)}"></label><label class="field">Điện thoại<input data-tduf="sdt" value="${esc(c.sdt||"")}" inputmode="tel"></label><label class="field">Email<input data-tduf="email" value="${esc(c.email||"")}" type="email"></label></div>
   <div class="row4"><label class="field">Nguồn<select data-tduf="nguon">${opt(TD_SRC,c.nguon||"")}</select></label><label class="field">Vị trí<select data-tduf="vitri_id">${(TD.v||[]).map(x=>`<option value="${x.id}" ${x.id===c.vitri_id?"selected":""}>${esc(x.ten)}</option>`).join("")}</select></label><label class="field">Bước hiện tại<select data-tduf="buoc">${TD_ST.map(s=>`<option value="${s[0]}" ${c.buoc===s[0]?"selected":""}>${s[1]}</option>`).join("")}</select></label></div>
   ${c.nguon==="Nhân sự giới thiệu"?tdGtBox(c):""}
   <label class="field">CV<span class="td-row"><input data-tduf="cv_link" value="${esc(c.cv_link||"")}" placeholder="Bấm + Tải CV lên, hoặc dán link Drive" style="flex:1"><button type="button" class="btn" data-tdact="cvup">+ Tải CV lên</button><input type="file" id="td-nf-cv" hidden accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"></span></label>
   <label class="field">Ghi chú<textarea data-tduf="ghi" rows="3" placeholder="Ghi chú cho người phỏng vấn">${esc(c.ghi||"")}</textarea></label></div>
   ${c.cv_link?`<a class="btn" href="${esc(c.cv_link)}" target="_blank" rel="noopener">Mở CV ↗</a>`:""}</section>
   <section class="card"><div class="card-h"><h2>Điểm sàng lọc CV ${tdSc(c.diem)}</h2><button class="btn sm" data-tdact="aione">${c.diem==null?"Chấm CV bằng AI":"Chấm lại bằng AI"}</button></div>
   ${ct.length?ct.map(x=>`<div class="td-cr"><span>${esc(x[0])}</span><span class="td-pb"><i style="width:${x[1]}%;background:${x[1]>=80?"#17915f":x[1]>=65?"#f5a04a":"#c0262d"}"></i></span><span class="n">${x[1]}</span></div>${x[2]?`<div class="hint" style="margin:-2px 0 6px;font-size:12.5px">${esc(x[2])}</div>`:""}`).join(""):`<p class="hint">Chưa chấm. Bấm Chấm CV bằng AI: AI tự đọc file CV đã tải lên Drive. Cũng có thể ghi điểm tay:</p>`}
   ${c.diem_ct&&c.diem_ct.nx?`<p class="hint"><b>AI nhận xét:</b> ${esc(c.diem_ct.nx)}</p>`:""}${tdAiLists(c.diem_ct)}<label class="field">Điểm (0–100)<input data-tduf="diem" type="number" min="0" max="100" value="${c.diem??""}" style="width:110px"></label>
   ${tdHrBox(c)}${tdRvBox(c)}
   <h3>Lịch sử</h3><div class="td-tl">${(c.lich_su||[]).slice().reverse().map(x=>`<div>${esc(x.t)} <span class="hint">· ${esc(x.by||"")} ${tdDm(x.at)}</span></div>`).join("")||`<div class="hint">Nộp CV ${tdDmy(c.nop)}</div>`}</div></section></div>`}
function tdNgPv(c,p){const qs=Array.isArray(c.cau_hoi)?c.cau_hoi:[],pc=c.pv_cham||null;
  return `<div class="td-g2"><section class="card"><div class="card-h"><h2>Lịch phỏng vấn</h2><button class="btn sm" data-tdact="hen">${c.pv?"Đổi lịch":"Hẹn phỏng vấn"}</button></div>
   ${c.pv&&c.pv.ngay?`<div><b>${tdDmy(c.pv.ngay)} lúc ${esc(c.pv.gio||"")}</b> · ${esc(c.pv.ht||"")} · người phỏng vấn ${esc(c.pv.ng||"")}</div><div style="margin-top:6px">${c.pv.bao?pill("Đã báo ứng viên","grn"):`<button class="btn sm" data-tdbao="${c.id}">Đánh dấu đã báo ứng viên</button>`} ${c.pv.hen?pill("Có cuộc hẹn ở Công việc","vio"):""}</div>`:`<p class="hint">Chưa hẹn.</p>`}
   <div class="card-h" style="margin-top:14px"><h2>Câu hỏi soạn trước</h2><button class="btn sm ${qs.length?"":"pri"}" data-tdact="aiqs">${qs.length?"Soạn lại bằng AI":"Soạn câu hỏi bằng AI theo JD và CV"}</button></div>
   ${qs.length?`<ol class="td-qs">${qs.map((q,i)=>`<li><span class="td-chip" style="color:${q[0]==="Từ CV"?"#b45309":"#4b54d1"};background:${q[0]==="Từ CV"?"#fff4e5":"#ecebfd"}">${esc(q[0])}</span> <input data-tdq="${i}" value="${esc(q[1])}"></li>`).join("")}</ol>`:`<p class="hint">Chưa soạn. AI dựa vào JD vị trí và nội dung CV của chính ứng viên này.</p>`}
   <div class="td-row"><input id="td-qn" placeholder="Thêm câu hỏi của người phỏng vấn" style="flex:1"><button class="btn sm" data-tdact="addq">Thêm</button></div></section>
   <div><section class="card"><h2>Phiếu chấm phỏng vấn</h2>${pc&&pc.kq?`<table class="td-t"><tbody>${TD_PVC.map((x,i)=>`<tr><td>${x[0]}</td><td class="n hint">${x[1]}%</td><td class="n"><b>${(pc.ct||[])[i]??"—"}/5</b></td></tr>`).join("")}<tr><td>Bài test</td><td></td><td class="n"><b>${pc.test??"—"}/100</b></td></tr></tbody></table><div class="note" style="margin-top:10px">Tổng điểm <b>${pc.tong}/100</b> · Kết luận: <b>${esc(pc.kq)}</b> · người chấm ${esc(pc.by||"")} ${tdDm(pc.at)}</div>${pc.nx?`<p>${esc(pc.nx)}</p>`:""}<button class="btn sm" data-tdact="pvredo">Chấm lại</button>`:
   `<table class="td-t"><tbody>${TD_PVC.map((x,i)=>`<tr><td>${x[0]}</td><td class="n hint">${x[1]}%</td><td class="n"><select data-tdpvs="${x[1]}" data-i="${i}">${[4,5,3,2,1].map(v=>`<option>${v}</option>`).join("")}</select></td></tr>`).join("")}<tr><td>Bài test (0–100)</td><td></td><td class="n"><input id="td-pvt" type="number" min="0" max="100" style="width:80px"></td></tr></tbody></table>
   <div class="note" style="margin:10px 0">Tổng điểm: <b id="td-pvtong">80</b>/100</div><label class="field">Nhận xét<textarea id="td-pvnx" rows="2"></textarea></label><label class="field">Kết luận<select id="td-pvkq"><option>Đạt</option><option>Cân nhắc</option><option>Cần phỏng vấn vòng 2</option><option>Không đạt</option></select></label><button class="btn pri" data-tdact="pvsave">Lưu phiếu chấm</button>`}</section>${tdTdBox(c)}</div></div>`}
function tdNgOb(c,p){const I=tdObItems(c),o=tdOb(c),h=tdCnt(I,i=>o.h[i.k]),n=tdCnt(I,i=>o.n[i.k]);let g="";const hr=TD.obAs==="hcns";
  const c1=i=>o.h[i.k]?`<span class="td-ok">✓ Hoàn thành</span>`:TD_EVAL.includes(i.k)?`<button class="btn sm" data-tdngtab="dg">Mở phiếu</button>`:hr?`<button class="btn sm pri" data-tdhd="${esc(i.k)}">Hoàn thành</button>`:`<span class="hint">Chưa làm</span>`;
  const c2=i=>o.n[i.k]?`<span class="td-ok">✓ Đã xác nhận</span>`:!o.h[i.k]?`<span class="hint">—</span>`:hr?pill("Chờ xác nhận","amb"):`<span class="hint">Nhân viên bấm ở Của tôi</span>`;
  return `<section class="card"><div class="card-h"><h2>Danh sách onboarding</h2><span class="sp" style="flex:1"></span>${o.h&&tdObMiss(c)?`<button class="btn sm" data-tdact="nhac">Nhắc xác nhận</button>`:""}</div>
   <div class="td-g2" style="margin-bottom:8px"><div><div class="td-row"><span>HCNS hoàn thành</span><span class="sp" style="flex:1"></span><b>${h}/${I.length}</b></div><div class="td-pb"><i style="width:${h/I.length*100}%"></i></div></div><div><div class="td-row"><span>Nhân viên xác nhận</span><span class="sp" style="flex:1"></span><b>${n}/${I.length}</b></div><div class="td-pb"><i style="width:${n/I.length*100}%;background:#17915f"></i></div></div></div>
   <div class="td-scroll" style="max-height:none"><table class="td-t"><thead><tr><th>Việc</th><th>Người làm</th><th>HCNS</th><th>Nhân viên mới</th></tr></thead><tbody>${I.map(i=>{const hd=i.g!==g?`<tr class="td-gp"><td colspan="4">${i.g}</td></tr>`:"";g=i.g;return hd+`<tr><td>${esc(i.t)}${i.x?" "+pill("riêng vị trí","vio"):""}</td><td class="hint">${esc(i.who)}</td><td>${c1(i)}${o.h[i.k]&&o.h[i.k].length>8?` <small class="hint">${tdDm(o.h[i.k])}</small>`:""}</td><td>${c2(i)}${o.n[i.k]&&o.n[i.k].length>8?` <small class="hint">${tdDm(o.n[i.k])}</small>`:""}</td></tr>`}).join("")}</tbody></table></div>
   ${c.user_id?"":`<p class="note warn">Hồ sơ này chưa gắn tài khoản web nên nhân viên chưa tự xác nhận được.</p>`}</section>
   <section class="card"><h2>Báo cáo đã gửi</h2><div class="td-tl">${o.log.slice().reverse().map(x=>`<div>${esc(x)}</div>`).join("")||`<div class="hint">Chưa gửi tài liệu nào</div>`}</div></section>`}
function tdNgDg(c,p){const t=c.tv||{},dg=c.dg||{},P=TD_PHIEU,K=p.kpi||[],ck=dg.ck||null,gk=dg.gk||null,ceo=ME.role==="admin";
  return `<div class="td-g2"><section class="card"><h2>Thử việc</h2><div class="frm"><div class="row4"><label class="field">Đi làm<input data-tdtv="bd" type="date" value="${t.bd||""}"></label><label class="field">Hết thử việc<input data-tdtv="kt" type="date" value="${t.kt||""}"></label><label class="field">Người kèm<input data-tdtv="kem" value="${esc(t.kem||"")}"></label></div></div>
   <h3>Đánh giá giữa kỳ</h3>${gk&&gk.at?`<div><b>${esc(gk.kq)}</b> · ${esc(gk.by||"")} ${tdDm(gk.at)}</div>${gk.nx?`<p>${esc(gk.nx)}</p>`:""}`:`<div class="frm"><div class="row4"><label class="field">Kết quả<select id="td-gkk"><option>Đạt</option><option>Cần cố gắng</option><option>Chưa đạt</option></select></label></div><label class="field">Nhận xét người kèm<textarea id="td-gkn" rows="2"></textarea></label><button class="btn" data-tdact="gk">Lưu đánh giá giữa kỳ</button></div>`}</section>
   <section class="card"><h2>Phiếu đánh giá đầu ra</h2>${ck&&ck.at?`<div class="note">Tổng điểm <b>${ck.tong}/100</b> · Đề xuất: <b>${esc(ck.de)}</b> · ${esc(ck.by||"")} ${tdDm(ck.at)}${ck.duyet?` · CEO ${esc(ck.duyet)} ${tdDm(ck.duyet_at)}`:" · chờ CEO duyệt"}</div>
    <table class="td-t"><tbody>${P.map((x,i)=>`<tr><td>${x[0]}</td><td class="n hint">${x[1]}%</td><td class="n"><b>${(ck.ct||[])[i]??"—"}/5</b></td></tr>`).join("")}${K.map((x,i)=>`<tr><td>· ${esc(x)}</td><td></td><td class="n">${esc((ck.kpi||[])[i]||"—")}</td></tr>`).join("")}</tbody></table>${ck.kem?`<p><b>Người kèm:</b> ${esc(ck.kem)}</p>`:""}${ck.lead?`<p><b>Lead phòng:</b> ${esc(ck.lead)}</p>`:""}
    ${ceo&&!ck.duyet?`<div class="acts"><button class="btn pri" data-tdact="ckok">Duyệt: ${esc(ck.de)}</button><button class="btn" data-tdact="ckredo">Trả lại chấm lại</button></div>`:""}`:
   c.buoc==="tv"||tdSt(c)==="tv"?`<table class="td-t"><tbody>${P.map((x,i)=>`<tr><td>${x[0]}</td><td class="n hint">${x[1]}%</td><td class="n"><select data-tdsc="${x[1]}" data-i="${i}">${[4,5,3,2,1].map(v=>`<option>${v}</option>`).join("")}</select></td></tr>`).join("")}${K.map((x,i)=>`<tr><td>· ${esc(x)}</td><td></td><td class="n"><select data-tdkpi="${i}"><option>Đạt</option><option>Chưa đạt</option></select></td></tr>`).join("")}</tbody></table>
    <div class="note" style="margin:10px 0">Tổng điểm: <b id="td-sct">80</b>/100 · từ 70 điểm đề xuất ký chính thức</div><label class="field">Nhận xét người kèm<textarea id="td-ckk" rows="2"></textarea></label><label class="field">Ý kiến Lead phòng<textarea id="td-ckl" rows="2"></textarea></label><label class="field">Đề xuất<select id="td-ckd"><option>Qua thử việc</option><option>Không qua</option><option>Kéo dài thử việc</option></select></label><button class="btn pri" data-tdact="cksave">Gửi CEO duyệt</button>`:`<p class="hint">Chưa đến kỳ đánh giá.</p>`}</section></div>`}
function tdNgTl(c,p){const nv="Hồ sơ nhân viên",td=`Tuyển dụng › ${p.ten}`,dg=c.dg||{};
  const F=[["CV",td+" › CV ứng viên",!!c.cv_link,c.cv_link],["Câu hỏi phỏng vấn","Lưu trên web (tab Phỏng vấn)",Array.isArray(c.cau_hoi)&&c.cau_hoi.length>0],["Phiếu chấm phỏng vấn","Lưu trên web (tab Phỏng vấn)",!!(c.pv_cham&&c.pv_cham.kq)]];
  if(c.tv)F.push(["Hợp đồng thử việc",nv,!!tdOb(c).h.hd],["Phiếu đánh giá giữa kỳ","Lưu trên web (tab Đánh giá thử việc)",!!(dg.gk&&dg.gk.at)],["Phiếu đánh giá đầu ra","Lưu trên web (tab Đánh giá thử việc)",!!(dg.ck&&dg.ck.at)],["Hợp đồng lao động",nv,c.buoc==="qua"]);
  return `<section class="card"><div class="card-h"><h2>Tài liệu hồ sơ</h2><a class="btn" href="${TD_DRIVE}" target="_blank" rel="noopener">Thư mục CV trên Drive ↗</a></div>${tbl(["Tài liệu","Nằm ở đâu","Tình trạng",""],F.map(f=>`<tr><td>${esc(f[0])}</td><td class="hint">${esc(f[1])}</td><td>${f[2]?pill("Đã có","grn"):pill("Chưa có","gry")}</td><td>${f[3]?`<a href="${esc(f[3])}" target="_blank" rel="noopener">Mở ↗</a>`:""}</td></tr>`))}
   <p class="hint">File hợp đồng, CCCD sau khi nhận việc lưu ở Hồ sơ nhân sự.</p></section>`}

/* ---------- hộp nhập ---------- */
function tdAddC(){const pid=TD.tab==="vt"?TD.vt:"";let cvF=null;
  openPop(`<h2>Thêm ứng viên</h2><form class="frm" id="td-acf">
   <label class="field">Ứng tuyển vị trí<select id="td-av" required><option value="">— Chọn vị trí trước —</option>${(TD.v||[]).filter(p=>p.tt===1||p.id===pid).map(p=>`<option value="${p.id}" ${p.id===pid?"selected":""}>${esc(p.ten)}</option>`).join("")}</select></label>
   <div class="row4"><label class="field">Họ tên<input id="td-an" required autocomplete="off"></label><label class="field">Số điện thoại<input id="td-ap" inputmode="tel"></label></div>
   <div class="row4"><label class="field">Nguồn<select id="td-as">${opt(TD_SRC,"TopCV")}</select></label><label class="field">Ngày nộp<input id="td-ad" type="date" value="${tdToday()}"></label></div>
   <label class="field">CV<span class="td-row"><input id="td-al" placeholder="Bấm + Tải CV lên, hoặc dán link Drive" style="flex:1"><button type="button" class="btn" id="td-aup">+ Tải CV lên</button><input type="file" id="td-af" hidden accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"></span><small class="hint" id="td-aupm"></small></label>
   <div class="acts"><button class="btn pri" id="td-ago">Thêm</button></div></form>`);
  const where=()=>{const v=$("#td-av").value,p=v&&tdPos(v),m=+String($("#td-ad").value||tdToday()).slice(5,7);    $("#td-aupm").textContent=!v?"Chọn vị trí ứng tuyển trước, rồi bấm + Tải CV lên":`CV sẽ lưu vào Drive: CV ứng viên › Tháng ${m} › ${p.ten}`};
  where();$("#td-av").onchange=()=>{if(!/drive\.google\.com/.test($("#td-al").value))where()};$("#td-ad").onchange=$("#td-av").onchange;
  $("#td-aup").onclick=()=>{const sv=$("#td-av");if(!sv.value){toast("Chọn vị trí ứng tuyển ở ô trên cùng trước");sv.focus();sv.style.outline="2px solid #e8357c";setTimeout(()=>sv.style.outline="",2500);return}$("#td-af").click()};
  $("#td-af").onchange=async e=>{const f=e.target.files[0]||null;e.target.value="";if(!f)return;if(f.size>25*1024*1024){toast("File CV lớn hơn 25 MB");return}
    const bt=$("#td-aup"),m=$("#td-aupm");bt.disabled=true;bt.textContent="Đang tải lên…";m.textContent="Đang tải "+f.name+" lên Drive…";
    try{const up=await tdCvUp(f,$("#td-av").value,$("#td-ad").value,$("#td-an").value.trim());$("#td-al").value=up.link;cvF=null;m.innerHTML=`✓ Đã lưu CV vào Drive: CV ứng viên › ${esc(up.folder)} · <a href="${esc(up.link)}" target="_blank" rel="noopener">Mở CV ↗</a>`;toast("Đã tải CV lên Drive")}
    catch(er){m.textContent="Chưa tải được: "+(er.message||"lỗi")+". Bấm + Tải CV lên để thử lại.";toast(er.message||"Chưa tải được CV")}
    finally{bt.disabled=false;bt.textContent="+ Tải CV lên"}};
  $("#td-acf").onsubmit=e=>{e.preventDefault();if(!$("#td-av").value){toast("Chọn vị trí ứng tuyển");return}tdBusy($("#td-ago"),async()=>{
    const x={ten:$("#td-an").value.trim(),sdt:$("#td-ap").value.trim(),vitri_id:$("#td-av").value,nguon:$("#td-as").value,nop:$("#td-ad").value,cv_link:$("#td-al").value.trim(),buoc:"cv",lich_su:[{at:nowISO(),by:ME.name,t:"Thêm ứng viên, nguồn "+$("#td-as").value}]};
    let msg="";if(cvF){const up=await tdCvUp(cvF,x.vitri_id,x.nop,x.ten);x.cv_link=up.link;msg=" · CV đã vào Drive: "+up.folder}
    const r=await svApi("/api/hub/tuyendung/uv",{method:"POST",body:JSON.stringify(x)});TD.u.unshift({...x,id:r.id,diem:null,created_at:nowISO()});closePop(true);toast("Đã thêm ứng viên"+msg);renderMain()})}}
function tdHen(c){const pv=c.pv||{},doi=!!pv.ngay,NG=(D().users||[]).filter(u=>u.active!==false&&u.crm).map(u=>[u.id,u.name]),n0=(NG.find(x=>x[0]===(pv.ngId||ME.id))||[])[1]||"";
  const mt=pv.hen?(D().meetings||[]).find(z=>z.id===pv.hen&&!z.huy):null;
  openPop(`<h2>${doi?"Dời lịch / đổi người phỏng vấn":"Hẹn phỏng vấn"}: ${esc(c.ten)}</h2>${doi?`<p class="hint">Lịch hiện tại: ${tdDm(pv.ngay)} ${esc(pv.gio||"")} · ${esc(pv.ng||"")}</p>`:""}<form class="frm" id="td-hf"><div class="row4"><label class="field">Ngày<input id="td-hd" type="date" value="${pv.ngay||tdAdd(tdToday(),2)}" required></label><label class="field">Giờ<input id="td-hg" type="time" value="${pv.gio||"09:30"}" required></label></div>
   <div class="row4">${ddPickHtml("td-hn","Người phỏng vấn","Gõ tên để tìm",n0,n0?(pv.ngId||ME.id):"")}<label class="field">Hình thức<select id="td-hh">${opt(["Tại văn phòng","Tại nhà máy","Gọi video","Gọi điện"],pv.ht||"Tại văn phòng")}</select></label></div>
   <label class="row4" style="align-items:center;gap:8px"><input type="checkbox" id="td-hc" ${mt||!pv.hen?"checked":""}> ${mt?"Sửa cuộc hẹn trong Công việc và báo người phỏng vấn":"Tạo cuộc hẹn trong Công việc cho người phỏng vấn"}</label>
   <div class="acts"><button class="btn pri" id="td-hgo">Lưu lịch</button></div></form>`);
  ddPickWire("td-hn",NG);
  $("#td-hf").onsubmit=e=>{e.preventDefault();const pk=ddPickVal("td-hn",NG);if(!pk||!pk.id){toast("Gõ tên rồi chọn người phỏng vấn trong danh sách");$("#td-hn").focus();return}
    tdBusy($("#td-hgo"),async()=>{const ngId=pk.id,u=(D().users||[]).find(x=>x.id===ngId);
    const x={ngay:$("#td-hd").value,gio:$("#td-hg").value,ht:$("#td-hh").value,ng:u?u.name:"",ngId,bao:false,hen:mt?mt.id:""};
    const kt=x.gio.replace(/^(\d\d)/,h=>String(Math.min(23,+h+1)).padStart(2,"0")),doiGio=doi&&(pv.ngay!==x.ngay||pv.gio!==x.gio),doiNg=doi&&pv.ngId&&pv.ngId!==ngId;
    if($("#td-hc").checked&&mt){DB.mutate(ME.name,"sửa cuộc hẹn "+mt.ten,dt=>{const z=(dt.meetings||[]).find(q=>q.id===mt.id);if(!z)return;Object.assign(z,{ngay:x.ngay,bd:x.gio,kt,noi:x.ht,nguoi:[ngId],rsvp:{},td:tdSnap(c)});
        if(typeof notifyU==="function"){notifyU(dt,[ngId],doiNg?`${ME.name} chuyển cho bạn phỏng vấn ${c.ten} lúc ${x.gio} ${tdDm(x.ngay)}`:`${ME.name} dời lịch phỏng vấn ${c.ten} sang ${x.gio} ${tdDm(x.ngay)}`,"hen:"+z.id);if(doiNg)notifyU(dt,[pv.ngId],`${ME.name} đã chuyển buổi phỏng vấn ${c.ten} cho ${x.ng}, bạn không cần phỏng vấn nữa`,"hen:"+z.id)}})}
    else if($("#td-hc").checked){if(pv.hen)DB.mutate(ME.name,"hủy cuộc hẹn cũ",dt=>{const z=(dt.meetings||[]).find(q=>q.id===pv.hen);if(z)z.huy=true});
      const h={id:uid("mt"),ten:`Phỏng vấn ${c.ten} · ${tdPos(c.vitri_id).ten}`,ngay:x.ngay,bd:x.gio,kt,noi:x.ht,gc:"Hồ sơ ở Nhân sự › Tuyển dụng",tao:ME.id,nguoi:[ngId],rsvp:{},at:nowISO(),td:tdSnap(c)};
      DB.mutate(ME.name,"tạo cuộc hẹn "+h.ten,dt=>{dt.meetings=dt.meetings||[];dt.meetings.push(h);if(typeof notifyU==="function")notifyU(dt,h.nguoi,`${ME.name} mời bạn phỏng vấn ${c.ten} lúc ${x.gio} ${tdDm(x.ngay)}`,"hen:"+h.id)});x.hen=h.id}
    const ghi=!doi?`Hẹn phỏng vấn ${tdDm(x.ngay)} ${x.gio}`:[doiGio?`Dời lịch phỏng vấn ${tdDm(pv.ngay)} ${pv.gio} → ${tdDm(x.ngay)} ${x.gio}`:"",doiNg?`Đổi người phỏng vấn ${pv.ng} → ${x.ng}`:""].filter(Boolean).join("; ")||"Sửa lịch phỏng vấn";
    const patch={pv:x,buoc:["cv","loc"].includes(c.buoc)?"hen":c.buoc,lich_su:tdLog(c,ghi)};
    if(await tdSave("uv",c.id,patch,doi?ghi:x.hen?"Đã hẹn lịch, có cuộc hẹn ở Công việc của người phỏng vấn":"Đã hẹn lịch")){closePop(true);renderMain()}})}}
/* Hủy lịch phỏng vấn: hủy cuộc hẹn ở Công việc, báo người phỏng vấn, ứng viên về bước Đạt sàng lọc */
function tdHuyHen(c){const pv=c.pv||{};if(!pv.ngay)return;
  openPop(`<h2>Hủy lịch phỏng vấn: ${esc(c.ten)}</h2><p class="hint">Lịch ${tdDm(pv.ngay)} ${esc(pv.gio||"")} · ${esc(pv.ng||"")}. Hủy xong ứng viên về bước Đạt sàng lọc, hẹn lại được bất cứ lúc nào.</p><form class="frm" id="td-yf"><label class="field">Lý do<input id="td-yl" placeholder="VD: ứng viên bận, xin dời" required></label><div class="acts"><button class="btn pri" id="td-ygo">Hủy lịch</button></div></form>`);
  $("#td-yf").onsubmit=e=>{e.preventDefault();const ly=$("#td-yl").value.trim();tdBusy($("#td-ygo"),async()=>{
    if(pv.hen)DB.mutate(ME.name,"hủy cuộc hẹn phỏng vấn "+c.ten,dt=>{const z=(dt.meetings||[]).find(q=>q.id===pv.hen);if(!z)return;z.huy=true;if(typeof notifyU==="function")notifyU(dt,z.nguoi||[],`${ME.name} đã hủy buổi phỏng vấn ${c.ten} (${tdDm(pv.ngay)} ${pv.gio||""}): ${ly}`,"hen:"+z.id)});
    if(await tdSave("uv",c.id,{pv:null,buoc:c.buoc==="hen"?"loc":c.buoc,lich_su:tdLog(c,`Hủy lịch phỏng vấn ${tdDm(pv.ngay)} ${pv.gio||""}: ${ly}`)},"Đã hủy lịch, đã báo người phỏng vấn")){closePop(true);renderMain()}})}}
function tdHire(c){const p=tdPos(c.vitri_id),pbs=(D().departments||[]).filter(x=>ME.role==="admin"||x.k!=="HCNS");
  openPop(`<h2>Nhận việc: ${esc(c.ten)}</h2><p class="hint">Web tạo tài khoản và hồ sơ nhân viên (Thử việc) như Thêm người mới ở Nhân sự các phòng; Lead phòng nhận thông báo để set quyền.</p>
   <form class="frm" id="td-nf"><div class="row4"><label class="field">Email (dùng đăng nhập)<input id="td-ne" type="email" required value="${esc(c.email||"")}"></label><label class="field">Phòng<select id="td-np">${opt(pbs.map(x=>[x.k,x.n]),"")}</select></label></div>
   <div class="row4"><label class="field">Chức vụ<select id="td-nt" required>${opt(typeof qpTitleOpts==="function"?qpTitleOpts():[["",""]],"")}</select></label><label class="field">Cấp<select id="td-nc">${opt(typeof QP_CAP!=="undefined"?QP_CAP:["Nhân viên"],"Nhân viên")}</select></label></div>
   <div class="row4"><label class="field">Ngày đi làm<input id="td-nd" type="date" required value="${(tdTdOf(c).offer||{}).ngay||(p.han&&p.han>tdToday()?p.han:tdToday())}"></label><label class="field">Thời gian thử việc<select id="td-nk"><option value="60">2 tháng</option><option value="30">1 tháng</option><option value="180">6 tháng (quản lý)</option></select></label><label class="field">Người kèm<input id="td-nm" placeholder="Ví dụ: Lead Sale"></label></div>
   <div class="note">Web sẽ: tạo tài khoản + hồ sơ Thử việc ở Nhân viên · mở theo dõi ở Đào tạo › Theo dõi nhân viên mới · mở danh sách onboarding · nhắc đánh giá giữa kỳ và cuối kỳ.</div>
   <div class="acts"><button class="btn pri" id="td-ngo">Chuyển sang Nhân sự</button></div></form>`);
  $("#td-nf").onsubmit=e=>{e.preventDefault();tdBusy($("#td-ngo"),async()=>{
    const bd=$("#td-nd").value,kt=tdAdd(bd,+$("#td-nk").value-1);
    const x={name:c.ten,email:$("#td-ne").value.trim(),dept:$("#td-np").value,title:$("#td-nt").value,cap:$("#td-nc").value,start_date:bd,kind:"Thử việc",note:"Từ Tuyển dụng: "+p.ten};
    const res=await svApi("/api/hub/qtpb/hr-add",{method:"POST",body:JSON.stringify(x)});
    if(typeof qpAddHub==="function")qpAddHub(x,res.crm_id);
    try{await svApi("/api/hub/daotao/newbie/"+encodeURIComponent(res.crm_id),{method:"PUT",body:JSON.stringify({start_date:bd})})}catch(e){}
    const ob=tdOb(c);await tdSave("uv",c.id,{buoc:"nhan",email:x.email,user_id:res.crm_id,tv:{bd,kt,kem:$("#td-nm").value.trim()},ob,lich_su:tdLog(c,"Nhận việc, chuyển sang Nhân sự, đi làm "+tdDm(bd))});
    c.user_id=res.crm_id;closePop(true);if(typeof qpShowPw==="function")qpShowPw(res,c.ten);renderMain()})}}

/* ---------- sự kiện ---------- */
const TD_CSS=`<style>.td-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:10px;align-items:stretch}.td-g2>.card,.td-g2>section{margin:0;min-width:0}
.td-scroll{max-height:380px;overflow:auto}.td-scroll .td-t th,.td-scroll .td-t td{white-space:nowrap}.td-scroll thead th{position:sticky;top:0;z-index:1;background:#f8f9fc}
.td-t{width:100%;border-collapse:collapse;font-size:13px}.td-t th{font-size:12px;color:#6b7280;font-weight:500;text-align:left;padding:7px 8px;background:#f8f9fc}.td-t td{padding:8px;border-top:1px solid #f0f1f6}.td-t .n{text-align:right}
.td-ck{cursor:pointer}.td-ck:hover td{background:#f7f7ff}.td-dn{color:#d92d20}.td-gp td{background:#f3f2ff;font-weight:600;color:#4b54d1}.td-ed input,.td-ed select{border:1px solid transparent;background:transparent;border-radius:8px;padding:5px 6px;font:inherit}.td-ed input:hover,.td-ed select:hover,.td-ed input:focus{border-color:#d9dcf0;background:#fff}.td-num{width:72px;text-align:right}.td-ed td small{display:block;padding-left:6px}
.td-pb{height:8px;border-radius:5px;background:#eef0f6;overflow:hidden}.td-pb i{display:block;height:100%;border-radius:5px;background:#4b54d1}
.td-fn{display:grid;grid-template-columns:120px minmax(0,1fr) 110px;gap:10px;align-items:center;margin:9px 0;font-size:13px}.td-bar{height:12px;border-radius:6px;background:#eef0f6;overflow:hidden}.td-bar i{display:block;height:100%;border-radius:6px}
.td-row{display:flex;align-items:center;gap:8px}.td-li{padding:6px 0;border-top:1px solid #f0f1f6}.td-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px}.td-pc{cursor:pointer;margin:0}.td-pc:hover{border-color:#4b54d1}
.td-mini{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0}.td-mini div{background:#f6f7fb;border-radius:10px;padding:6px;text-align:center}.td-mini b{display:block;font-size:16px}.td-mini small{color:#6b7280;font-size:11px}
.td-kb{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(200px,1fr);gap:8px;overflow-x:auto;padding-bottom:6px}.td-col{background:#f6f7fb;border-radius:14px;padding:8px;min-height:160px}.td-col.over{outline:2px dashed #4b54d1}.td-col h4{display:flex;justify-content:space-between;margin:2px 4px 8px;font-size:12.5px}
.td-cd{background:#fff;border:1px solid #eceef4;border-radius:12px;padding:8px 10px;margin-bottom:6px;cursor:grab;position:relative}.td-cd b{display:block;font-size:13px;padding-right:34px}.td-cd small{display:block;color:#6b7280;font-size:11.5px}.td-cd .td-sc{position:absolute;right:8px;top:8px}
.td-sc{display:inline-block;min-width:28px;text-align:center;border-radius:8px;color:#fff;font-size:11.5px;font-weight:700;padding:2px 5px}.td-sc.mu{background:#eef0f6;color:#8a91a5}
.td-chip{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:600;white-space:nowrap}.td-ok{color:#17915f;font-weight:600;white-space:nowrap}
.td-stp{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:12px}.td-stp div{text-align:center;font-size:12px;padding:6px 2px;border-radius:8px;background:#eef0f6;color:#6b7280}.td-stp .on{background:#ecebfd;color:#4b54d1}.td-stp .cur{background:#4b54d1;color:#fff;font-weight:600}
.td-cr{display:grid;grid-template-columns:170px minmax(0,1fr) 36px;gap:8px;align-items:center;margin:7px 0;font-size:13px}.td-cr .n{text-align:right}
.td-tl>div{padding:5px 0 5px 14px;border-left:2px solid #e3e5f2;font-size:13px}.td-qs{padding-left:20px;margin:8px 0}.td-qs li{margin:6px 0}.td-qs input{width:calc(100% - 110px);border:1px solid transparent;border-radius:8px;padding:4px 6px;font:inherit}.td-qs input:hover,.td-qs input:focus{border-color:#d9dcf0}
.td-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}.td-day{border:1px solid #eceef4;background:#fff;border-radius:10px;padding:6px 2px;text-align:center;cursor:pointer;font:inherit}.td-day small,.td-day span{display:block;font-size:11px;color:#8a91a5}.td-day.has{background:#f3f2ff}.td-day.on{background:#4b54d1;color:#fff}.td-day.on small,.td-day.on span{color:#e0e0ff}
.td-jd{white-space:normal;line-height:1.55}.td-tl2{list-style:none;margin:0;padding:0}.td-tl2>li{display:grid;grid-template-columns:30px minmax(0,1fr);gap:8px;padding:10px 0;border-top:1px solid #eceef6}.td-tl2>li:first-child{border-top:0}.td-dot{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:13px;background:#eceef6;color:#8a8fb0}.td-dot.ok{background:#17915f;color:#fff}.td-dot.c{background:#4b54d1;color:#fff}.td-hr{border-top:1px solid #eceef6;margin:10px 0;padding-top:10px}.td-mtc{background:#f6f7fc;border-radius:12px;padding:12px 14px;margin-top:12px}.td-mtc a{color:#4b54d1;font-weight:600}.ddpk{position:relative}.ddpk-l{position:absolute;left:0;right:0;top:100%;z-index:60;background:#fff;border:1px solid #e6e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(30,30,60,.12);max-height:260px;overflow:auto}.ddpk-l div{padding:9px 12px;cursor:pointer;font-weight:500}.ddpk-l div:hover{background:#f3f2fe}.td-pts{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.td-pt{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex:0 0 auto;width:auto;margin:0;border:1px solid #d9dcf0;border-radius:999px;padding:6px 12px;cursor:pointer;font-weight:500}.td-pt input{width:auto!important;margin:0;flex:0 0 auto}.td-pt:has(input:checked){background:#ecebfd;border-color:#4b54d1;color:#4b54d1}.td-ph{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:10px}.td-phc{display:block;margin:0;color:inherit;text-decoration:none}.td-phc:hover{border-color:#4b54d1}.td-phc small{display:block;margin:2px 0 8px}.td-kh td{vertical-align:top}.td-kh td small{display:block}#main .td-kh td,#main .khb>table.td-kh>tbody>tr>td{overflow:visible;text-overflow:clip;vertical-align:top}#main .td-kh td.tdw,#main .khb>table.td-kh>tbody>tr>td.tdw{white-space:normal;min-width:150px;max-width:260px}.td-ac{white-space:nowrap;text-align:right}.td-k4{grid-template-columns:repeat(4,minmax(0,1fr))}
@media(max-width:1000px){.td-g2{grid-template-columns:minmax(0,1fr)}.td-k4{grid-template-columns:repeat(2,minmax(0,1fr))}.td-stp{grid-template-columns:repeat(4,minmax(0,1fr))}.td-fn{grid-template-columns:96px minmax(0,1fr) 90px}}</style>`;
function tdScore(sel,out){const S=[...document.querySelectorAll(sel)];const t=Math.round(S.reduce((a,e)=>a+e.value/5*e.dataset[out],0));return t}
function tdBind(m){
  m.onclick=e=>{if(PAGE!=="hr_td")return;const t=e.target,q=s=>t.closest(s);let x;
    if(x=q("[data-tdtab]")){TD.tab=x.dataset.tdtab;TD.vt=null;renderMain();if(Date.now()-TD.at>10000)tdLoad(true);return}
    if(x=q("[data-tdsub]")){TD.tab=x.dataset.tdsub;renderMain();return}
    if(x=q("[data-tdvtab]")){TD.vtTab=x.dataset.tdvtab;renderMain();return}
    if(x=q("[data-tdngtab]")){TD.ngTab=x.dataset.tdngtab;renderMain();return}
    if(x=q("[data-tdthu]")){TD.thu=x.dataset.tdthu;renderMain();return}
    if(x=q("[data-tdday]")){TD.day=x.dataset.tdday;renderMain();return}
    if(x=q("[data-tdust]")){TD.fSt=TD.fSt===x.dataset.tdust?"":x.dataset.tdust;renderMain();return}
    if(q("[data-tdback]")){const [b,id]=TD.back.split(":");TD.tab=b;TD.vt=id||null;renderMain();return}
    if((x=q("[data-tdjd]"))&&t.tagName!=="A"){TD.tab="vt";TD.vt=x.dataset.tdjd;TD.vtTab="jd";TD.jdEd=x.dataset.tdjd;renderMain();try{scrollTo(0,0)}catch(e){}return}
    if((x=q("[data-tdpos]"))&&!(q("[data-tdrow]")&&t.tagName!=="BUTTON")){tdGo("vt",x.dataset.tdpos);return}
    if(x=q("[data-tdjump]")){const el=document.getElementById("td-gp-"+x.dataset.tdjump);if(el)el.scrollIntoView({behavior:"smooth",block:"start"});return}
    if(x=q("[data-tdedit]")){tdEditPos(tdPos(x.dataset.tdedit));return}
    if(x=q("[data-tdob]")){tdOpen(x.dataset.tdob,"ob");return}
    if(x=q("[data-tdbao]")){const c=tdUv(x.dataset.tdbao);tdSave("uv",c.id,{pv:{...c.pv,bao:true},lich_su:tdLog(c,"Đã báo ứng viên lịch phỏng vấn")},"Đã ghi đã báo ứng viên").then(()=>renderMain());return}
    if(x=q("[data-tdc]")){tdOpen(x.dataset.tdc);return}
    if(x=q("[data-tdhd]")){const c=tdUv(TD.ng),k=x.dataset.tdhd,ob=tdOb(c);ob.h={...ob.h,[k]:nowISO()};if(k.startsWith("d:"))ob.log=ob.log.concat([`${ME.name} gửi ${k.slice(2)} · ${tdDm(nowISO())}`]);
      tdSave("uv",c.id,{ob},"Đã ghi hoàn thành, nhân viên nhận thông báo để xác nhận").then(ok=>{if(!ok)return;const hid=tdHubId(c.user_id);if(hid)DB.mutate(ME.name,"onboarding "+c.ten,dt=>notifyU(dt,[hid],`HCNS đã ${k.startsWith("d:")?"gửi "+k.slice(2):"làm: "+((tdObItems(c).find(i=>i.k===k)||{}).t||"")} · vào Của tôi › Onboarding của tôi để xác nhận`,"td_ob"));renderMain()});return}
    if(x=q("[data-tddelpost]")){const p=tdPos(TD.vt),B=(p.bai||[]).filter((_,i)=>i!==+x.dataset.tddelpost);tdSave("vitri",p.id,{bai:B},"Đã xóa").then(()=>renderMain());return}
    if(x=q("[data-tddelob]")){const p=tdPos(TD.vt);tdSave("vitri",p.id,{ob_rieng:(p.ob_rieng||[]).filter((_,i)=>i!==+x.dataset.tddelob)},"Đã bỏ").then(()=>renderMain());return}
    if(x=q("[data-tddelkpi]")){const p=tdPos(TD.vt);tdSave("vitri",p.id,{kpi:(p.kpi||[]).filter((_,i)=>i!==+x.dataset.tddelkpi)},"Đã bỏ").then(()=>renderMain());return}
    if(x=q("[data-tdact]")){e.preventDefault();tdAct(x.dataset.tdact,x)}
  };
  m.onchange=e=>{if(PAGE!=="hr_td")return;const t=e.target,r=t.closest("[data-tdrow]");
    if(t.id==="td-jdf"){const f=t.files[0];t.value="";if(!f)return;if(f.size>25*1024*1024){toast("File JD lớn hơn 25 MB");return}const p=tdPos(TD.vt),msg=$("#td-jdmsg");if(msg)msg.textContent="Đang tải file lên Drive và đọc nội dung…";
      svApi("/api/hub/tuyendung/jd-upload?"+new URLSearchParams({name:`JD ${p.ten}${(/\.[a-z0-9]{1,5}$/i.exec(f.name)||[""])[0]}`}),{method:"POST",body:f,headers:{"Content-Type":f.type||"application/octet-stream"}})
        .then(r=>tdJdFill(p,r.text,r.link)).catch(er=>{if(msg)msg.textContent="";toast(er.message||"Chưa tải được file JD")});return}
    if(r&&t.dataset.f){const f=t.dataset.f;let v=t.value;if(["can_sl","ngan_sach","tt"].includes(f))v=+v||0;if(f==="ten"&&!v.trim()){toast("Nhập tên vị trí");return}if(f==="th"&&!/^\d{4}-\d\d$/.test(v))return;
      tdSave("vitri",r.dataset.tdrow,{[f]:v},"Đã lưu").then(ok=>{if(ok&&["can_sl","tt","th"].includes(f))renderMain()});return}
    if(t.dataset.tduf){const c=tdUv(TD.ng),f=t.dataset.tduf;let v=t.value;if(f==="diem")v=v===""?null:Math.max(0,Math.min(100,+v));
      const patch={[f]:v};if(f==="cv_link")patch.cv_text="";if(f==="buoc")patch.lich_su=tdLog(c,"Chuyển bước: "+TD_STN[v]);tdSave("uv",c.id,patch,"Đã lưu").then(ok=>{if(ok&&["buoc","vitri_id","diem","ten","nguon"].includes(f))renderMain();if(ok&&f==="vitri_id"&&/drive\.google\.com/.test(c.cv_link||""))svApi("/api/hub/tuyendung/cv-move/"+c.id,{method:"POST"}).then(r=>{if(r&&r.moved)toast("Đã chuyển CV trên Drive sang "+r.folder)}).catch(e=>toast(e.message||"Chưa chuyển được CV trên Drive"))});return}
    if(t.dataset.tdtv){const c=tdUv(TD.ng);tdSave("uv",c.id,{tv:{...(c.tv||{}),[t.dataset.tdtv]:t.value}},"Đã lưu").then(()=>renderMain());return}
    if(t.dataset.tdq!=null){const c=tdUv(TD.ng),Q=(c.cau_hoi||[]).map(x=>x.slice());Q[+t.dataset.tdq][1]=t.value;tdSave("uv",c.id,{cau_hoi:Q},"Đã lưu câu hỏi");return}
    if(t.dataset.tdpvs){$("#td-pvtong").textContent=tdScore("[data-tdpvs]","tdpvs");return}
    if(t.dataset.tdsc){$("#td-sct").textContent=tdScore("[data-tdsc]","tdsc");return}
    if(t.id==="td-fpos"){TD.fPos=t.value;renderMain();return}if(t.id==="td-fst"){TD.fSt=t.value;renderMain();return}if(t.id==="td-fq"){TD.fQ=t.value;renderMain();return}
  };
  /* kéo thẻ ứng viên sang cột khác */
  m.querySelectorAll(".td-cd").forEach(d=>d.ondragstart=e=>e.dataTransfer.setData("text",d.dataset.tdc));
  m.querySelectorAll(".td-col").forEach(col=>{col.ondragover=e=>{e.preventDefault();col.classList.add("over")};col.ondragleave=()=>col.classList.remove("over");
    col.ondrop=e=>{e.preventDefault();col.classList.remove("over");const c=tdUv(e.dataTransfer.getData("text")),to=col.dataset.tdcol;if(!c||tdSt(c)===to)return;
      if(["nhan","tv"].includes(to)){tdHire(c);return}if(to==="qua"){toast("Qua thử việc xét ở phiếu đánh giá đầu ra");return}if(to==="hen"&&!c.pv){tdHen(c);return}
      tdSave("uv",c.id,{buoc:to,lich_su:tdLog(c,"Chuyển bước: "+TD_STN[to])},c.ten+" → "+TD_STN[to]).then(()=>renderMain())}});
}
async function tdAct(a,b){const c=TD.ng?tdUv(TD.ng):null,p=TD.vt?tdPos(TD.vt):c?tdPos(c.vitri_id):null;
  if(a==="addpos")return tdEditPos();
  if(a==="addc")return tdAddC();if(a==="rvbulk")return tdRvSend(TD.u.filter(x=>tdRvNeed(x)&&(!b.dataset.vt||x.vitri_id===b.dataset.vt)));
  if(a==="cpadd")return tdCpAdd();
  if(a==="cpdel")return tdCpDel(b.dataset.id);if(a==="cpxn")return tdCpXn(b.dataset.id);if(a==="cptra")return tdCpTra(b.dataset.id);
  if(a==="cvup"){const inp=$("#td-nf-cv");inp.onchange=e=>{const f=e.target.files[0];if(!f)return;tdBusy(b,async()=>{const r=await tdCvUp(f,c.vitri_id,c.nop,c.ten);await tdSave("uv",c.id,{cv_link:r.link,cv_text:"",lich_su:tdLog(c,"Tải CV lên Drive: "+r.folder)},"Đã tải CV lên Drive: "+r.folder);renderMain()})};inp.click();return}
  if(a==="hen")return tdHen(c);
  if(a==="huyhen")return tdHuyHen(c);
  if(a==="kqpv"){TD.ngTab="pv";renderMain();setTimeout(()=>{const e=document.getElementById("td-pvkq");if(e){e.scrollIntoView({block:"center"});e.focus()}},60);return}
  if(/^td(bao|cn|mau|offer|ok|nghi|no)$/.test(a))return tdTdAct(a,c,b);
  if(a==="gtsave"){const v=$("#td-gt").value.trim(),u=v?(D().users||[]).find(z=>foldName(z.name)===foldName(v)):null;if(v&&!u){toast("Gõ tên rồi chọn nhân viên trong danh sách");return}
    return tdBusy(b,async()=>{const dc={...(c.diem_ct&&!Array.isArray(c.diem_ct)?c.diem_ct:{ct:c.diem_ct||[]})};if(u)dc.gt={id:u.id,name:u.name};else delete dc.gt;
      if(await tdSave("uv",c.id,{diem_ct:dc,lich_su:tdLog(c,u?"Nhân viên giới thiệu: "+u.name:"Bỏ nhân viên giới thiệu")},"Đã lưu"))renderMain()})}
  if(a==="gtcp"){const g=tdGt(c);if(!g)return;return tdCpAdd({loai:"Thưởng nhân viên giới thiệu",vitri_id:c.vitri_id,nn:g.name,nd:"Thưởng giới thiệu ứng viên "+c.ten+" (đã qua thử việc)",uv_id:c.id})}
  if(a==="rvsend")return tdRvSend([c]);
  if(a==="rvnhac"){const r=tdRv(c);DB.mutate(ME.name,"nhắc duyệt CV "+c.ten,dt=>notifyU(dt,[r.to.uid],`Nhắc: CV ${c.ten} (${tdPos(c.vitri_id).ten}) đang chờ bạn duyệt`,"td_rv"));toast("Đã nhắc "+r.to.name);return}
  if(a==="rvok"||a==="rvno")return tdBusy(b,async()=>{const nx=($("#td-rvnx")||{}).value||"";if(await tdRvDo(c.id,a==="rvok"?"duyet":"loai",nx.trim(),c))renderMain()});
  if(a==="hrsave")return tdBusy(b,async()=>{const hr={kq:$("#td-hrk").value,nx:$("#td-hrn").value.trim(),by:ME.name,at:nowISO()};if(!hr.kq&&!hr.nx){toast("Chọn kết luận hoặc ghi nhận xét");return}
    if(await tdSave("uv",c.id,{diem_ct:{...(c.diem_ct||{}),hr},lich_su:tdLog(c,"HR đánh giá CV: "+(hr.kq||"")+(hr.nx?" · "+hr.nx.slice(0,80):""))},"Đã lưu đánh giá của HR")){tdMeetSnap(c);renderMain()}});
  if(a==="xoa"){const dr=/drive\.google\.com/.test(c.cv_link||"");if(!confirm(`Xóa ứng viên ${c.ten}?${dr?"\n\nFile CV trên Drive sẽ vào thùng rác Drive (lấy lại được trong 30 ngày).":""}`))return;
    return tdBusy(b,async()=>{const r=await svApi("/api/hub/tuyendung/uv/"+c.id,{method:"DELETE"});TD.u=TD.u.filter(x=>x.id!==c.id);const [bk,id]=TD.back.split(":");TD.tab=bk;TD.vt=id||null;toast("Đã xóa "+c.ten+(r&&r.cvTrashed?", CV đã vào thùng rác Drive":""));renderMain()})}
  if(a==="hire")return tdHire(c);
  if(a==="loai"){const why=prompt("Lý do loại (ghi vào hồ sơ):","");if(why===null)return;return tdSave("uv",c.id,{buoc:"loai",lich_su:tdLog(c,"Loại"+(why?": "+why:""))},c.ten+" → Loại").then(()=>renderMain())}
  if(a==="aione")return tdBusy(b,async()=>{if(!c.cv_text&&!c.cv_link){toast("Tải CV lên trước");return}if(!c.cv_text)toast("AI đang đọc file CV trên Drive…");const r=await tdAi("cv",c.vitri_id,c.id),j=r.data||{};if(r.cv_text&&!c.cv_text)c.cv_text=r.cv_text;const d=Math.max(0,Math.min(100,+j.diem||0));
    await tdSave("uv",c.id,{diem:d,diem_ct:{...(c.diem_ct||{}),...tdAiOut(j)},lich_su:tdLog(c,"AI chấm CV "+d+" điểm")},"AI đã chấm CV: "+d+" điểm");renderMain()});
  if(a==="aiscore")return tdBusy(b,async()=>{const L=TD.u.filter(x=>x.vitri_id===p.id&&x.diem==null&&(x.cv_text||x.cv_link));let n=0;for(const x of L){try{const r=await tdAi("cv",p.id,x.id),j=r.data||{};const d=Math.max(0,Math.min(100,+j.diem||0));await tdSave("uv",x.id,{diem:d,diem_ct:{...(x.diem_ct||{}),...tdAiOut(j)}});n++}catch(e){}}
    toast(L.length?`AI đã chấm ${n}/${L.length} CV theo JD`:"Không có CV nào có nội dung để chấm");renderMain()});
  if(a==="aiqs")return tdBusy(b,async()=>{const r=await tdAi("pv",c.vitri_id,c.id),Q=(Array.isArray(r.data)?r.data:[]).filter(x=>Array.isArray(x)&&x[1]).map(x=>[String(x[0]),String(x[1])]);
    if(!Q.length){toast("AI trả lời sai dạng, thử lại");return}await tdSave("uv",c.id,{cau_hoi:Q,lich_su:tdLog(c,"AI soạn câu hỏi phỏng vấn")},"Đã soạn câu hỏi theo JD và CV");renderMain()});
  if(a==="addq"){const v=$("#td-qn").value.trim();if(!v)return;return tdSave("uv",c.id,{cau_hoi:(c.cau_hoi||[]).concat([["Người phỏng vấn",v]])},"Đã thêm câu hỏi").then(()=>renderMain())}
  if(a==="pvsave"){const ct=[...document.querySelectorAll("[data-tdpvs]")].map(e=>+e.value),tong=tdScore("[data-tdpvs]","tdpvs"),kq=$("#td-pvkq").value;
    const pc={ct,test:$("#td-pvt").value===""?null:+$("#td-pvt").value,tong,kq,nx:$("#td-pvnx").value.trim(),by:ME.name,at:nowISO(),...((c.pv_cham||{}).td?{td:c.pv_cham.td}:{})};
    return tdSave("uv",c.id,{pv_cham:pc,buoc:kq==="Không đạt"?"loai":c.buoc==="hen"||c.buoc==="loc"||c.buoc==="cv"?"pv":c.buoc,lich_su:tdLog(c,`Phỏng vấn: ${kq} · ${tong} điểm`+(kq==="Không đạt"?" → Loại":""))},kq==="Không đạt"?c.ten+" không đạt → Loại":"Đã lưu phiếu chấm phỏng vấn").then(ok=>{if(ok!==false){const ids=tdTdIds(c);const vc={"Đạt":"báo đạt cho ứng viên rồi gửi offer","Cân nhắc":"chờ quyết định, báo ứng viên khi có kết quả","Cần phỏng vấn vòng 2":"hẹn lịch phỏng vấn vòng 2","Không đạt":"báo ứng viên không đạt (đã chuyển Loại)"}[kq]||"làm bước tiếp theo";
      if(ids.length)DB.mutate(ME.name,"báo kết quả phỏng vấn "+c.ten,dt=>notifyU(dt,ids,`Phỏng vấn ${c.ten} (${tdPos(c.vitri_id).ten}): ${kq}, ${tong} điểm. Việc tiếp: ${vc} · Nhân sự › Tuyển dụng`,"hr_td"));if(ids.length)toast("Đã báo "+ids.map(i=>((D().users||[]).find(u=>u.id===i)||{}).name).filter(Boolean).join(", ")+" làm tiếp")}renderMain()})}
  if(a==="pvredo")return tdSave("uv",c.id,{pv_cham:(c.pv_cham||{}).td?{td:c.pv_cham.td}:null}).then(()=>renderMain());
  if(a==="nhac"){const hid=tdHubId(c.user_id);if(!hid){toast("Hồ sơ chưa gắn tài khoản web");return}DB.mutate(ME.name,"nhắc onboarding "+c.ten,dt=>notifyU(dt,[hid],`Bạn còn ${tdObMiss(c)} mục onboarding chưa xác nhận · vào Của tôi › Onboarding của tôi`,"td_ob"));toast("Đã nhắc nhân viên");return}
  if(a==="gk"){const dg={...(c.dg||{}),gk:{kq:$("#td-gkk").value,nx:$("#td-gkn").value.trim(),by:ME.name,at:nowISO()}},ob=tdOb(c);ob.h={...ob.h,gk:nowISO()};ob.n={...ob.n,gk:nowISO()};
    return tdSave("uv",c.id,{dg,ob,lich_su:tdLog(c,"Đánh giá giữa kỳ: "+dg.gk.kq)},"Đã lưu đánh giá giữa kỳ").then(()=>renderMain())}
  if(a==="cksave"){const ct=[...document.querySelectorAll("[data-tdsc]")].map(e=>+e.value),kpi=[...document.querySelectorAll("[data-tdkpi]")].map(e=>e.value);
    const ck={ct,kpi,tong:tdScore("[data-tdsc]","tdsc"),kem:$("#td-ckk").value.trim(),lead:$("#td-ckl").value.trim(),de:$("#td-ckd").value,by:ME.name,at:nowISO()},ob=tdOb(c);ob.h={...ob.h,pdg:nowISO()};ob.n={...ob.n,pdg:nowISO()};
    return tdSave("uv",c.id,{dg:{...(c.dg||{}),ck},ob,lich_su:tdLog(c,`Phiếu đánh giá đầu ra ${ck.tong} điểm, đề xuất ${ck.de}`)},"Đã gửi CEO duyệt").then(ok=>{if(ok)DB.mutate(ME.name,"phiếu đánh giá "+c.ten,dt=>notifyU(dt,(dt.users||[]).filter(u=>u.role==="admin").map(u=>u.id),`Phiếu đánh giá thử việc ${c.ten}: ${ck.tong} điểm, đề xuất ${ck.de} · chờ CEO duyệt ở Tuyển dụng`,"td_dg"));renderMain()})}
  if(a==="ckok"){const ck={...c.dg.ck,duyet:"đã duyệt",duyet_at:nowISO()},ob=tdOb(c),patch={dg:{...c.dg,ck}};
    if(ck.de==="Qua thử việc"){ob.h={...ob.h,xet:nowISO()};ob.n={...ob.n,xet:nowISO()};patch.buoc="qua";patch.ob=ob;patch.lich_su=tdLog(c,"CEO duyệt Qua thử việc")}
    else if(ck.de==="Không qua"){patch.buoc="loai";patch.lich_su=tdLog(c,"CEO duyệt Không qua thử việc")}else patch.lich_su=tdLog(c,"CEO duyệt kéo dài thử việc");
    return tdSave("uv",c.id,patch,ck.de==="Qua thử việc"?"Đã duyệt. HCNS làm hợp đồng chính thức ở Nhân sự › Hợp đồng & thử việc":"Đã duyệt").then(()=>renderMain())}
  if(a==="ckredo")return tdSave("uv",c.id,{dg:{...c.dg,ck:null}},"Đã trả lại để chấm lại").then(()=>renderMain());
  if(a==="aijd")return tdBusy(b,async()=>{const r=await tdAi("jd",p.id);$("#td-jd").value=r.text||"";toast("AI đã viết JD nháp. Sửa rồi bấm Lưu nháp hoặc Gửi CEO duyệt")});
  if(a==="jdread")return tdBusy(b,async()=>{const l=$("#td-jdl").value.trim();if(!l)throw new Error("Dán link file JD trên Drive trước");const r=await svApi("/api/hub/tuyendung/jd-read",{method:"POST",body:JSON.stringify({link:l})});await tdJdFill(p,r.text,l)});
  if(a==="savejd")return tdSave("vitri",p.id,{jd:$("#td-jd").value,jd_link:$("#td-jdl").value.trim(),jd_tt:p.jd_tt==="Chưa có"&&$("#td-jd").value.trim()?"Nháp":p.jd_tt},"Đã lưu JD").then(()=>renderMain());
  if(a==="sendjd"){if(!$("#td-jd").value.trim()){toast("JD đang trống");return}return tdSave("vitri",p.id,{jd:$("#td-jd").value,jd_link:$("#td-jdl").value.trim(),jd_tt:"Chờ CEO duyệt"},"Đã gửi CEO duyệt JD").then(ok=>{if(ok)DB.mutate(ME.name,"gửi duyệt JD "+p.ten,dt=>notifyU(dt,(dt.users||[]).filter(u=>u.role==="admin").map(u=>u.id),`JD ${p.ten} chờ CEO duyệt · Nhân sự › Tuyển dụng`,"td_jd"));renderMain()})}
  if(a==="jdtog"){TD.jdEd=TD.jdEd===p.id?null:p.id;renderMain();return}
  if(a==="okjd")return tdSave("vitri",p.id,{jd:$("#td-jd")?$("#td-jd").value:p.jd,jd_tt:"Đã duyệt"},"Đã duyệt JD").then(()=>renderMain());
  if(a==="nojd")return tdSave("vitri",p.id,{jd_tt:"Nháp"},"Đã trả lại JD để sửa").then(()=>renderMain());
  if(a==="aipost")return tdBusy(b,async()=>{const r=await tdAi("bai",p.id);openPop(`<h2>Bài đăng do AI viết từ JD</h2><label class="field">Nội dung (sửa được, chép đi đăng)<textarea id="td-pt" rows="12">${esc(r.text||"")}</textarea></label><div class="acts"><button class="btn" id="td-pcp">Chép nội dung</button><button class="btn pri" id="td-psv">Lưu thành bài nháp</button></div>`);
    $("#td-pcp").onclick=()=>{try{navigator.clipboard.writeText($("#td-pt").value).then(()=>toast("Đã chép"))}catch(e){toast("Chọn nội dung để chép")}};
    $("#td-psv").onclick=()=>tdSave("vitri",p.id,{bai:(p.bai||[]).concat([{kenh:"",tieu_de:$("#td-pt").value.split("\n")[0].slice(0,120),noi_dung:$("#td-pt").value,tt:"Nháp",ngay:""}])},"Đã lưu bài nháp").then(()=>{closePop(true);renderMain()})});
  if(a==="addpost"){openPop(`<h2>Thêm bài đã đăng</h2><form class="frm" id="td-bf"><div class="row4"><label class="field">Kênh<select id="td-bk">${opt(TD_SRC,"TopCV")}</select></label><label class="field">Ngày đăng<input id="td-bn" type="date" value="${tdToday()}"></label><label class="field">Chi phí (triệu)<input id="td-bc" type="number" step="0.1" min="0" value="0"></label></div><label class="field">Tên bài<input id="td-bt" required></label><label class="field">Link bài đăng<input id="td-bl" placeholder="https://"></label><div class="acts"><button class="btn pri">Lưu</button></div></form>`);
    $("#td-bf").onsubmit=e=>{e.preventDefault();tdSave("vitri",p.id,{bai:(p.bai||[]).concat([{kenh:$("#td-bk").value,tieu_de:$("#td-bt").value.trim(),link:$("#td-bl").value.trim(),chi_phi:+$("#td-bc").value||0,tt:"Đã đăng",ngay:$("#td-bn").value}])},"Đã lưu").then(()=>{closePop(true);renderMain()})};return}
  if(a==="addob"){const v=$("#td-obn").value.trim();if(!v)return;return tdSave("vitri",p.id,{ob_rieng:(p.ob_rieng||[]).concat([v])},"Đã thêm").then(()=>renderMain())}
  if(a==="addkpi"){const v=$("#td-kpin").value.trim();if(!v)return;return tdSave("vitri",p.id,{kpi:(p.kpi||[]).concat([v])},"Đã thêm").then(()=>renderMain())}
}

/* ---------- Nhân viên mới: Của tôi › Onboarding của tôi ---------- */
async function tdMeLoad(){if(TD.meBusy)return;TD.meBusy=true;try{TD.me=await svApi("/api/hub/tuyendung/me")}catch(e){TD.me={rows:[],err:1}}finally{TD.meBusy=false;if(PAGE==="td_me"&&!(typeof svTyping==="function"&&svTyping()))renderMain()}}
function pTdMe(m){
  if(!TD.me){tdMeLoad();m.innerHTML=H("Onboarding của tôi","")+`<section class="card"><p class="hint">Đang tải…</p></section>`;return}
  const R=TD.me.rows||[];
  m.innerHTML=TD_CSS+H("Onboarding của tôi","Việc HCNS đã làm cho bạn trong những ngày đầu. Nhận được rồi thì bấm Xác nhận.")+(R.length?R.map(r=>{
    const c={...r,vitri_id:r.vitri_id,ob:r.ob};const pos={id:r.vitri_id,ob_rieng:r.ob_rieng||[]};const save=TD.v;TD.v=[pos];const I=tdObItems(c);TD.v=save;const o=tdOb(c),n=tdCnt(I,i=>o.n[i.k]),h=tdCnt(I,i=>o.h[i.k]);let g="";
    return `<section class="card"><div class="card-h"><h2>${esc(r.vitri)}</h2><span class="hint">Đi làm ${tdDmy(r.tv&&r.tv.bd)} · hết thử việc ${tdDmy(r.tv&&r.tv.kt)}</span></div>
     <div class="td-row"><span>Đã xác nhận</span><span class="sp" style="flex:1"></span><b>${n}/${I.length}</b></div><div class="td-pb" style="margin-bottom:10px"><i style="width:${n/I.length*100}%;background:#17915f"></i></div>
     <div class="td-scroll" style="max-height:none"><table class="td-t"><thead><tr><th>Việc</th><th>HCNS</th><th>Bạn</th></tr></thead><tbody>${I.map(i=>{const hd=i.g!==g?`<tr class="td-gp"><td colspan="3">${i.g}</td></tr>`:"";g=i.g;
      return hd+`<tr><td>${esc(i.t)}</td><td>${o.h[i.k]?`<span class="td-ok">✓ Đã làm</span>`:`<span class="hint">Chưa</span>`}</td><td>${o.n[i.k]?`<span class="td-ok">✓ Đã xác nhận</span>`:o.h[i.k]&&!TD_EVAL.includes(i.k)?`<button class="btn sm pri" data-tdxn="${esc(i.k)}" data-id="${r.id}">Xác nhận</button>`:`<span class="hint">—</span>`}</td></tr>`}).join("")}</tbody></table></div>
     <p class="hint">HCNS đã làm ${h}/${I.length} mục. Tài liệu được gửi qua Tin nhắn, Zalo hoặc Đào tạo › Thư viện.</p></section>`}).join(""):`<section class="card"><p class="hint">Bạn không có lộ trình onboarding nào.</p></section>`);
  m.onclick=e=>{if(PAGE!=="td_me")return;const b=e.target.closest("[data-tdxn]");if(!b)return;tdBusy(b,async()=>{await svApi(`/api/hub/tuyendung/me/${b.dataset.id}/xac-nhan`,{method:"POST",body:JSON.stringify({key:b.dataset.tdxn})});
    const r=(TD.me.rows||[]).find(x=>x.id===b.dataset.id);if(r){r.ob=r.ob||{};r.ob.n={...(r.ob.n||{}),[b.dataset.tdxn]:nowISO()}}toast("Đã xác nhận");renderMain()})};
}

/* ---------- Duyệt CV (CEO 14/12): HCNS tải CV → gửi người duyệt (CEO, lead…) → Duyệt (mời phỏng vấn) / Loại → báo lại người gửi.
   Lưu diem_ct.rv {to,by,at,gc,kq,nx,kqAt}. Người duyệt xem ở Của tôi › Duyệt CV (máy chủ /review chỉ trả CV gửi cho người đó). ---------- */
const tdRv=c=>c&&c.diem_ct&&!Array.isArray(c.diem_ct)&&c.diem_ct.rv||null;
const tdDc=c=>c.diem_ct&&!Array.isArray(c.diem_ct)?{...c.diem_ct}:{ct:c.diem_ct||[]};
const tdRvNeed=c=>c.buoc==="cv"&&!tdRv(c);
const tdRvUsers=()=>(D().users||[]).filter(u=>u.active!==false&&u.crm&&(u.role==="admin"||["lead","truongphong"].includes(u.role)));
function tdRvDef(vid){const L=TD.u.filter(c=>c.vitri_id===vid&&tdRv(c)&&tdRv(c).to).sort((a,b)=>String(tdRv(b).at).localeCompare(String(tdRv(a).at)));if(L.length)return tdRv(L[0]).to.name;const a=(D().users||[]).find(u=>u.role==="admin"&&u.active!==false);return a?a.name:""}
function tdRvBulkBtn(vid){const n=tdCnt(TD.u,c=>tdRvNeed(c)&&(!vid||c.vitri_id===vid));return n?`<button class="btn" data-tdact="rvbulk" data-vt="${esc(vid||"")}">Gửi duyệt CV (${n})</button>`:""}
function tdRvBox(c){const r=tdRv(c);let h;
  if(!r&&!["cv","loc"].includes(c.buoc))return c.buoc==="hen"?`<div class="td-hr" style="margin-top:10px"><b>Bước tiếp theo</b><div style="margin-top:6px"><span class="hint">Phỏng vấn xong thì ghi kết quả: Đạt, Cân nhắc, vòng 2 hay Không đạt (Không đạt là loại luôn).</span> <button type="button" class="btn sm pri" data-tdact="kqpv">Ghi kết quả phỏng vấn</button></div></div>`:"";
  if(!r)h=["cv","loc"].includes(c.buoc)?`<span class="hint">Chưa gửi ai duyệt CV.</span> <button type="button" class="btn sm pri" data-tdact="rvsend">Gửi duyệt CV</button>`:"";
  else if(!r.kq){const me=r.to&&r.to.id===ME.crm;h=`${pill("Chờ "+esc(r.to.name)+" duyệt","amb")} <span class="hint">gửi ${tdDm(r.at)} bởi ${esc(r.by&&r.by.name||"")}${r.gc?" · "+esc(r.gc):""}</span>`+
    (me?`<label class="field" style="margin-top:6px">Nhận xét (bắt buộc khi loại)<textarea id="td-rvnx" rows="2"></textarea></label><div class="td-row" style="gap:6px"><button type="button" class="btn sm pri" data-tdact="rvok">Duyệt, mời phỏng vấn</button><button type="button" class="btn sm" data-tdact="rvno" style="color:var(--red)">Loại</button></div>`
      :` <button type="button" class="btn sm" data-tdact="rvnhac">Nhắc</button> <button type="button" class="btn sm" data-tdact="rvsend">Đổi người duyệt</button>`)}
  else h=(r.kq==="duyet"?pill(esc(r.to.name)+" đã duyệt: mời phỏng vấn","grn"):pill(esc(r.to.name)+" đã loại","red"))+` <span class="hint">${tdDm(r.kqAt)}</span>${r.nx?`<p style="margin:6px 0 0">${esc(r.nx)}</p>`:""}`+
    (r.kq==="duyet"&&c.buoc==="loc"&&!c.pv?`<p class="hint" style="margin:6px 0 0">HCNS liên hệ ứng viên rồi bấm Hẹn phỏng vấn ở tab Phỏng vấn.</p>`:"");
  return `<div class="td-hr" style="margin-top:10px"><b>Duyệt CV</b><div style="margin-top:6px">${h}</div></div>`}
function tdRvSend(L){if(!L.length){toast("Không có CV nào cần gửi duyệt");return}const U=tdRvUsers(),many=L.length>1;
  openPop(`<h2>Gửi duyệt CV${many?" ("+L.length+")":": "+esc(L[0].ten)}</h2><form class="frm" id="td-rvf">
   <label class="field">Người duyệt<input id="td-rvto" list="td-rvl" value="${esc(tdRvDef(L[0].vitri_id))}" placeholder="Gõ tên để tìm" required><datalist id="td-rvl">${U.map(u=>`<option value="${esc(u.name)}">`).join("")}</datalist></label>
   ${many?`<div class="td-scroll" style="max-height:260px"><table class="td-t"><tbody>${L.map(c=>`<tr><td><label><input type="checkbox" class="td-rvc" value="${c.id}" checked> <b>${esc(c.ten)}</b></label></td><td>${esc(tdPos(c.vitri_id).ten)}</td><td>${tdSc(c.diem)}</td></tr>`).join("")}</tbody></table></div>`:""}
   <label class="field">Ghi chú cho người duyệt<input id="td-rvgc" placeholder="VD: cần gấp trong tuần"></label>
   <div class="acts"><button class="btn pri" id="td-rvgo">Gửi duyệt</button></div></form>`);
  $("#td-rvf").onsubmit=e=>{e.preventDefault();const v=$("#td-rvto").value.trim(),u=U.find(z=>foldName(z.name)===foldName(v));if(!u){toast("Gõ tên rồi chọn người duyệt trong danh sách");return}
    const ids=many?[...document.querySelectorAll(".td-rvc:checked")].map(x=>x.value):[L[0].id];if(!ids.length){toast("Chọn ít nhất một CV");return}const gc=$("#td-rvgc").value.trim();
    tdBusy($("#td-rvgo"),async()=>{let n=0;for(const id of ids){const c=tdUv(id);if(!c)continue;const dc=tdDc(c),old=tdRv(c);dc.rv={to:{id:u.crm,uid:u.id,name:u.name},by:{id:ME.crm||"",uid:ME.id,name:ME.name},at:nowISO(),gc};
        if(await tdSave("uv",c.id,{diem_ct:dc,lich_su:tdLog(c,old&&!old.kq?`Đổi người duyệt CV: ${old.to.name} → ${u.name}`:"Gửi "+u.name+" duyệt CV")},""))n++}
      const vt=[...new Set(ids.map(id=>tdPos((tdUv(id)||{}).vitri_id).ten))].join(", ");
      DB.mutate(ME.name,"gửi duyệt CV",dt=>notifyU(dt,[u.id],`${n} CV chờ bạn duyệt (${vt}). Xem ở Của tôi › Duyệt CV`,"td_rv"));
      closePop(true);toast(`Đã gửi ${n} CV cho ${u.name} duyệt`);renderMain()})}}
/** Người duyệt chọn Duyệt / Loại. c: hồ sơ trong TD.u nếu có (để cập nhật tại chỗ). */
async function tdRvDo(id,kq,nx,c){if(kq==="loai"&&!nx){toast("Ghi lý do loại để HCNS báo ứng viên");return false}
  const r=await svApi("/api/hub/tuyendung/review/"+id,{method:"POST",body:JSON.stringify({kq,nx,name:ME.name})});
  const row=c||((TD.rv&&TD.rv.rows)||[]).find(x=>x.id===id)||{},by=(r.rv&&r.rv.by)||{},ten=row.ten||"";
  if(by.uid)DB.mutate(ME.name,"kết quả duyệt CV "+ten,dt=>notifyU(dt,[by.uid],kq==="duyet"?`${ME.name} đã duyệt CV ${ten}: mời phỏng vấn, liên hệ ứng viên để hẹn lịch`:`${ME.name} đã loại CV ${ten}: ${nx}`,"hr_td"));
  if(c){c.diem_ct={...tdDc(c),rv:r.rv};c.buoc=r.buoc}const tr=((TD.rv&&TD.rv.rows)||[]).find(x=>x.id===id);if(tr){tr.diem_ct={...(tr.diem_ct||{}),rv:r.rv};tr.buoc=r.buoc}
  toast(kq==="duyet"?"Đã duyệt, đã báo HCNS liên hệ ứng viên":"Đã loại, đã báo HCNS");return true}
async function tdRvLoad(){if(TD.rvBusy)return;TD.rvBusy=true;try{TD.rv=await svApi("/api/hub/tuyendung/review")}catch(e){TD.rv={rows:[],err:e.message}}finally{TD.rvBusy=false;if(PAGE==="td_rv"&&!(typeof svTyping==="function"&&svTyping()))renderMain()}}
function pTdRv(m){
  if(!TD.rv){tdRvLoad();m.innerHTML=H("Duyệt CV","")+`<section class="card"><p class="hint">Đang tải…</p></section>`;return}
  const R=TD.rv.rows||[],cho=R.filter(r=>!(r.diem_ct&&r.diem_ct.rv&&r.diem_ct.rv.kq)),xong=R.filter(r=>r.diem_ct&&r.diem_ct.rv&&r.diem_ct.rv.kq).slice(0,50);
  const card=r=>{const dc=r.diem_ct||{},rv=dc.rv||{},hr=dc.hr||{};
    return `<section class="card"><div class="card-h"><h2>${esc(r.ten)}</h2>${r.cv_link?`<a class="btn" href="${esc(r.cv_link)}" target="_blank" rel="noopener">Mở CV ↗</a>`:""}</div>
     <p class="hint" style="margin:0 0 6px">${esc(r.vitri)} · nguồn ${esc(r.nguon||"—")} · nộp ${tdDm(r.nop)} · HCNS ${esc(rv.by&&rv.by.name||"")} gửi ${tdDm(rv.at)}${rv.gc?" · "+esc(rv.gc):""}</p>
     <p style="margin:0 0 4px"><b>Điểm CV (AI):</b> ${tdSc(r.diem)}${dc.nx?` · ${esc(dc.nx)}`:""}</p>${tdAiLists(dc)}
     <p style="margin:0 0 8px"><b>Đánh giá HCNS:</b> ${hr.kq?esc(hr.kq):"chưa có"}${hr.nx?` · ${esc(hr.nx)}`:""}</p>
     <label class="field">Nhận xét (bắt buộc khi loại)<textarea id="td-rn-${r.id}" rows="2"></textarea></label>
     <div class="td-row" style="gap:8px"><button class="btn pri" data-tdrv="duyet" data-id="${r.id}">Duyệt, mời phỏng vấn</button><button class="btn" data-tdrv="loai" data-id="${r.id}" style="color:var(--red)">Loại</button></div></section>`};
  m.innerHTML=TD_CSS+H("Duyệt CV","CV do HCNS gửi. Duyệt thì HCNS liên hệ hẹn phỏng vấn; loại thì ghi lý do để HCNS báo ứng viên.")+
   (TD.rv.err?`<section class="card"><p class="hint">Chưa tải được: ${esc(TD.rv.err)}</p></section>`:"")+
   (cho.length?cho.map(card).join(""):`<section class="card"><p class="hint">Không có CV nào chờ bạn duyệt.</p></section>`)+
   (xong.length?`<section class="card"><h2>Đã duyệt gần đây</h2>${tbl(["Ứng viên","Vị trí","Kết quả","Nhận xét","Ngày"],xong.map(r=>{const v=r.diem_ct.rv;return `<tr><td><b>${esc(r.ten)}</b></td><td>${esc(r.vitri)}</td><td>${v.kq==="duyet"?pill("Mời phỏng vấn","grn"):pill("Loại","red")}</td><td class="tdw">${esc(v.nx||"")}</td><td>${tdDm(v.kqAt)}</td></tr>`}))}</section>`:"");
  m.onclick=e=>{if(PAGE!=="td_rv")return;const b=e.target.closest("[data-tdrv]");if(!b)return;const id=b.dataset.id,nx=($("#td-rn-"+id)||{}).value||"";
    tdBusy(b,async()=>{if(await tdRvDo(id,b.dataset.tdrv,nx.trim(),null))renderMain()})};
}

Object.assign(PAGES,{hr_td:pTuyenDung,td_me:pTdMe,td_rv:pTdRv});
try{if(window.NO_PP)window.NO_PP.delete("hr_td");window.NO_PP&&window.NO_PP.add("td_me");window.NO_PP&&window.NO_PP.add("td_rv")}catch(e){}

/* ---------- Đánh giá CV của HR + thẻ ứng viên trong cuộc hẹn phỏng vấn (CEO 12/12) ----------
   Đánh giá HR lưu trong diem_ct.hr {kq,nx,by,at}. Cuộc hẹn ở Công việc giữ bản chụp td (link CV, điểm,
   nhận xét AI, đánh giá HR) để người phỏng vấn không có quyền Tuyển dụng vẫn xem được. */
const TD_HRK=["Phù hợp","Cân nhắc","Không phù hợp"];
function tdHrBox(c){const h=(c.diem_ct||{}).hr||{};
  return `<div class="td-hr"><b>Đánh giá của HR</b>${h.at?` <span class="hint">· ${esc(h.by||"")} ${tdDm(h.at)}</span>`:""}
   <div class="row4" style="margin-top:6px"><label class="field">Kết luận<select id="td-hrk"><option value="">— Chọn —</option>${TD_HRK.map(x=>`<option ${h.kq===x?"selected":""}>${x}</option>`).join("")}</select></label></div>
   <label class="field">Nhận xét<textarea id="td-hrn" rows="3" placeholder="VD: 2 năm sale đại lý, nhà Hà Đông, mong lương 10 triệu">${esc(h.nx||"")}</textarea></label>
   <button class="btn sm pri" data-tdact="hrsave">Lưu đánh giá</button></div>`}
/* AI chấm CV chi tiết (CEO 14/12): lý do từng tiêu chí, điểm mạnh, yếu, nghi vấn, câu cần hỏi, lưu ý. */
const tdArr=a=>(Array.isArray(a)?a:[]).map(x=>String(x||"").trim()).filter(Boolean).slice(0,8);
function tdAiOut(j){return {ct:(Array.isArray(j.ct)?j.ct:[]).slice(0,6).map(x=>[String(x[0]||""),Math.max(0,Math.min(100,+x[1]||0)),String(x[2]||"")]),nx:j.nhan_xet||"",manh:tdArr(j.manh),yeu:tdArr(j.yeu),nv:tdArr(j.nghi_van),hoi:tdArr(j.can_hoi),luu:tdArr(j.luu_y)}}
function tdAiLists(d){d=d&&!Array.isArray(d)?d:{};const S=[["manh","Điểm mạnh","#17915f"],["yeu","Điểm yếu, còn thiếu","#c0262d"],["nv","Nghi vấn cần làm rõ","#b35c00"],["hoi","Câu cần hỏi khi phỏng vấn","#4b54d1"],["luu","Lưu ý cho HCNS","#6b7090"]].filter(x=>(d[x[0]]||[]).length);
  return S.length?`<div style="display:grid;gap:8px;margin:8px 0">${S.map(x=>`<div style="border-left:3px solid ${x[2]};padding:2px 0 2px 10px"><b style="color:${x[2]}">${x[1]}</b><ul style="margin:4px 0 0;padding-left:18px">${d[x[0]].map(t=>`<li>${esc(t)}</li>`).join("")}</ul></div>`).join("")}</div>`:""}
function tdSnap(c){const d=c.diem_ct||{},h=d.hr||{};return {id:c.id,ten:c.ten,vt:tdPos(c.vitri_id).ten,cv:c.cv_link||"",diem:c.diem??null,ai:d.nx||"",nv:d.nv||[],hoi:d.hoi||[],hrk:h.kq||"",hrn:h.nx||"",hrby:h.by||""}}
function tdMeetSnap(c){const pv=c.pv||{};if(!pv.hen)return;DB.mutate(ME.name,"cập nhật hồ sơ trong cuộc hẹn "+c.ten,dt=>{const z=(dt.meetings||[]).find(q=>q.id===pv.hen);if(z)z.td=tdSnap(c)})}
function tdMeetHtml(t){const tone=t.hrk==="Phù hợp"?"grn":t.hrk==="Không phù hợp"?"red":"amb";
  return `<div class="td-mtc" style="background:#f6f7fc;border-radius:12px;padding:12px 14px;margin-top:12px"><div style="font-weight:600;margin-bottom:6px">Hồ sơ ứng viên</div>
   ${t.cv?`<div><a href="${esc(t.cv)}" target="_blank" rel="noopener" style="color:#4b54d1;font-weight:600">Mở CV ↗</a></div>`:`<div class="hint">Chưa có CV đính kèm</div>`}
   <div style="margin-top:6px">Điểm CV: <b>${t.diem==null?"chưa chấm":t.diem+"/100"}</b></div>
   ${t.ai?`<div class="hint" style="margin-top:4px">AI: ${esc(t.ai)}</div>`:""}${(t.nv||[]).length?`<div style="margin-top:6px"><b style="color:#b35c00">Nghi vấn cần làm rõ</b><ul style="margin:2px 0 0;padding-left:18px">${t.nv.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:""}${(t.hoi||[]).length?`<div style="margin-top:6px"><b style="color:#4b54d1">Câu cần hỏi</b><ul style="margin:2px 0 0;padding-left:18px">${t.hoi.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:""}
   <div style="margin-top:6px">Đánh giá HR: ${t.hrk?pill(t.hrk,tone):`<span class="hint">chưa có</span>`}${t.hrby?` <span class="hint">· ${esc(t.hrby)}</span>`:""}</div>
   ${t.hrn?`<div style="margin-top:4px;white-space:pre-wrap">${esc(t.hrn)}</div>`:""}
   ${tdOk()?`<div style="margin-top:8px"><a href="#" data-tdmt="${esc(t.id)}" style="color:#4b54d1;font-weight:600">Mở hồ sơ ở Tuyển dụng</a></div>`:""}</div>`}
if(typeof cwMeetOpen==="function"){const _mo=cwMeetOpen;cwMeetOpen=function(id){const r=_mo.apply(this,arguments);
  try{const x=(D().meetings||[]).find(z=>z.id===id);if(!x)return r;
    const live=(TD.u||[]).find(c=>(x.td&&c.id===x.td.id)||(c.pv&&c.pv.hen===id)),t=live?tdSnap(live):x.td;
    const put=t=>{const di=$("#drawerIn");if(!di||!t)return;const o=di.querySelector(".td-mtc");if(o)o.remove();const box=di.querySelector('div[style*="margin-top:16px"]');box?box.insertAdjacentHTML("beforebegin",tdMeetHtml(t)):di.insertAdjacentHTML("beforeend",tdMeetHtml(t));
      const a=di.querySelector("[data-tdmt]");if(a)a.onclick=e=>{e.preventDefault();closeDrawer();MOD="";PAGE="hr_td";TD.back="lich";TD.ng=a.dataset.tdmt;TD.ngTab="hs";TD.tab="ng";renderMain()}};
    if(t)put(t);else if(/^Phỏng vấn /.test(x.ten||"")&&tdOk())tdLoad(true).then(()=>{const c=(TD.u||[]).find(c=>c.pv&&c.pv.hen===id);if(c)put(tdSnap(c))}).catch(()=>{})}catch(e){console.error("hồ sơ trong cuộc hẹn",e)}
  return r}}

/* ---------- Trao đổi với ứng viên sau phỏng vấn (CEO duyệt demo 12/12) ----------
   Lưu trong pv_cham.td: {bao:{at,by}, cn, offer:{l,c,ngay,t,g,link,at,by}, tl:{v:ok|nghi|no,han,ly,at,by}}.
   Mẫu thư offer: td_cfg.offer_mau (mặc định file chị gửi). */
const TD_OFFER_MAU="https://docs.google.com/document/d/1J245GqKe52if8yIIYRf1qJxQ4n6rB6hI/edit";
const tdTdOf=c=>(c.pv_cham&&c.pv_cham.td)||{};
function tdTdTxt(c){const t=tdTdOf(c),kq=c.pv_cham&&c.pv_cham.kq,rv=tdRv(c);
  if(rv&&!rv.kq&&["cv","loc"].includes(c.buoc))return ["Chờ "+(rv.to&&rv.to.name||"")+" duyệt CV","amb"];
  if(rv&&rv.kq==="duyet"&&c.buoc==="loc"&&!c.pv)return ["Đã duyệt CV · cần liên hệ","vio"];
  if(rv&&rv.kq==="loai"&&c.buoc==="loai"&&!c.pv)return ["Loại khi duyệt CV","red"];
  if(c.buoc==="loai")return t.tl&&t.tl.v==="no"?["Từ chối offer","red"]:kq==="Không đạt"?["Không đạt phỏng vấn","red"]:null;
  if(["nhan","tv","qua"].includes(c.buoc))return t.offer?["Đồng ý offer · đi làm "+tdDm(t.offer.ngay),"grn"]:null;
  if(t.tl&&t.tl.v==="ok")return ["Đồng ý offer · đi làm "+tdDm(t.offer.ngay),"grn"];
  if(t.tl&&t.tl.v==="nghi")return ["Đã gửi offer · đang suy nghĩ","amb"];
  if(t.offer)return ["Đã gửi offer · chờ trả lời","vio"];
  if(t.bao)return ["Đã báo kết quả đạt","vio"];
  if(kq)return [kq==="Đạt"?"Chưa báo kết quả":"Chưa báo · "+kq.toLowerCase()+(t.cn?" · "+t.cn:""),"amb"];
  return null}
function tdTdBox(c){const pc=c.pv_cham||{},t=tdTdOf(c),kq=pc.kq,mau=(TD.cfg&&TD.cfg.offer_mau)||TD_OFFER_MAU;
  const dot=(s,n)=>`<span class="td-dot ${s}">${s==="ok"?"✓":n}</span>`;
  const row=(s,n,tt,body)=>`<li>${dot(s,n)}<div><b${s==="w"?' style="color:#9a9fbd"':""}>${tt}</b>${body?`<div style="margin-top:4px">${body}</div>`:""}</div></li>`;
  const who=x=>x&&x.at?`<span class="hint">${esc(x.by||"")} · ${tdDm(x.at)}</span>`:"";
  const L=[];
  if(!kq)L.push(row("w",1,"Báo kết quả cho ứng viên",`<span class="hint">Lưu phiếu chấm trước</span>`),row("w",2,"Gửi offer",`<span class="hint">lương, ngày đi làm, thư offer</span>`),row("w",3,"Ứng viên trả lời",""),row("w",4,"Nhận việc",""));
  else if(c.buoc==="loai")L.push(row("ok",1,"Đã kết thúc",`<span class="hint">Ứng viên ở bước Loại. Lịch sử trao đổi vẫn giữ trong hồ sơ.</span>`));
  else{
    if(!t.bao){L.push(row("c",1,"Báo kết quả cho ứng viên",kq==="Đạt"?`<p class="hint">Gọi hoặc nhắn ứng viên báo đạt phỏng vấn rồi tích.</p><button class="btn sm pri" data-tdact="tdbao">Đã báo đạt</button>`
        :`<p class="hint">Kết luận ${esc(kq)}: chưa báo ứng viên. Ghi lý do chờ; khi chốt thì bấm Chấm lại ở phiếu chấm.</p><div class="td-row"><input id="td-tdcn" value="${esc(t.cn||"")}" placeholder="VD: chờ Lead Sale gặp lần 2" style="flex:1"><button class="btn sm" data-tdact="tdcn">Lưu ghi chú</button></div>`));
      L.push(row("w",2,"Gửi offer",""),row("w",3,"Ứng viên trả lời",""),row("w",4,"Nhận việc",""))}
    else{L.push(row("ok",1,"Đã báo kết quả: đạt",who(t.bao)));
      if(!t.offer){L.push(row("c",2,"Gửi offer",`<div class="row4"><label class="field">Lương thử việc<input id="td-ol"></label><label class="field">Lương chính thức<input id="td-oc" placeholder="VD: 9.700.000 + hoa hồng 2%"></label></div>
         <div class="row4"><label class="field">Ngày đi làm<input id="td-on" type="date" value="${tdPos(c.vitri_id).han||""}"></label><label class="field">Thử việc<select id="td-ot">${opt(["2 tháng","1 tháng","6 tháng (quản lý)"],"2 tháng")}</select></label></div>
         <div class="note" style="margin:6px 0">Mẫu thư offer: <a href="${esc(mau)}" target="_blank" rel="noopener" style="color:#4b54d1;font-weight:600">Mở mẫu ↗</a> <button class="btn sm" data-tdact="tdmau" style="margin-left:6px">Đổi mẫu</button><div class="hint">Làm bản thư cho ứng viên từ mẫu, rồi dán link vào ô dưới.</div></div>
         <label class="field">Link thư offer / deal chi tiết gửi ứng viên<input id="td-olink" placeholder="Dán link Google Doc hoặc file trên Drive"></label>
         <label class="field">Gửi qua<select id="td-og">${opt(["Zalo","Email","Gọi điện","Gặp trực tiếp"],"Zalo")}</select></label>
         <button class="btn sm pri" data-tdact="tdoffer">Đã gửi offer</button> <span class="hint">Bấm xong ứng viên chuyển sang bước Gửi offer.</span>`));L.push(row("w",3,"Ứng viên trả lời",""),row("w",4,"Nhận việc",""))}
      else{const o=t.offer;L.push(row("ok",2,"Đã gửi offer",`<span class="hint">Thử việc ${esc(o.l||"—")} · chính thức ${esc(o.c||"—")} · đi làm ${o.ngay?tdDmy(o.ngay):"—"} · thử việc ${esc(o.t||"")} · qua ${esc(o.g||"")} · ${esc(o.by||"")} ${tdDm(o.at)}</span>${o.link?`<div><a href="${esc(o.link)}" target="_blank" rel="noopener" style="color:#4b54d1;font-weight:600">Xem thư offer đã gửi ↗</a></div>`:""}`));
        if(!(t.tl&&t.tl.v==="ok")){L.push(row("c",3,"Ứng viên trả lời",`${t.tl&&t.tl.v==="nghi"?`<div class="note">Đang suy nghĩ${t.tl.han?" · hẹn trả lời trước "+tdDm(t.tl.han):""}. Quá hạn web nhắc ở Việc cần làm.</div>`:""}
           <div class="td-row"><button class="btn sm" data-tdact="tdok" style="background:#17915f;color:#fff;border:0">Đồng ý</button><button class="btn sm" data-tdact="tdnghi">Đang suy nghĩ</button><button class="btn sm" data-tdact="tdno" style="color:#c0262d">Từ chối</button></div>`));L.push(row("w",4,"Nhận việc",""))}
        else{L.push(row("ok",3,"Ứng viên đồng ý",who(t.tl)));
          L.push(["nhan","tv","qua"].includes(c.buoc)?row("ok",4,"Đã nhận việc",`<span class="hint">Đã tạo tài khoản, hồ sơ thử việc. Xem tab Onboarding.</span>`):row("c",4,"Nhận việc",`<p class="hint">Mở hộp Nhận việc: email, phòng, chức vụ. Ngày đi làm điền sẵn từ offer.</p><button class="btn sm pri" data-tdact="hire">Nhận việc → chuyển sang Nhân sự</button>`))}}}}
  return `<section class="card"><h2>Trao đổi với ứng viên</h2><ol class="td-tl2">${L.join("")}</ol></section>`}
async function tdTdSave(c,patch,log,msg){const td={...tdTdOf(c),...patch},pc={...(c.pv_cham||{}),td},x={pv_cham:pc,lich_su:tdLog(c,log)};
  if(patch.offer&&["pv","hen","loc"].includes(c.buoc))x.buoc="offer";
  if(await tdSave("uv",c.id,x,msg))renderMain()}
function tdTdAct(a,c,b){const by={by:ME.name,at:nowISO()};
  if(a==="tdbao")return tdTdSave(c,{bao:by},"Đã báo ứng viên đạt phỏng vấn","Đã ghi: báo đạt");
  if(a==="tdcn")return tdTdSave(c,{cn:$("#td-tdcn").value.trim()},"Ghi chú chờ: "+$("#td-tdcn").value.trim(),"Đã lưu ghi chú");
  if(a==="tdmau"){const v=prompt("Link mẫu thư offer (Google Doc):",(TD.cfg&&TD.cfg.offer_mau)||TD_OFFER_MAU);if(!v||!/^https?:\/\//.test(v.trim()))return;
    return svApi("/api/hub/tuyendung/cfg/offer_mau",{method:"PUT",body:JSON.stringify({data:v.trim()})}).then(()=>{TD.cfg=TD.cfg||{};TD.cfg.offer_mau=v.trim();toast("Đã đổi mẫu thư offer");renderMain()}).catch(e=>toast(e.message))}
  if(a==="tdoffer"){const o={l:$("#td-ol").value.trim(),c:$("#td-oc").value.trim(),ngay:$("#td-on").value,t:$("#td-ot").value,link:$("#td-olink").value.trim(),g:$("#td-og").value,...by};
    if(!o.ngay){toast("Chọn ngày đi làm");return}if(!o.l&&!o.c){toast("Ghi lương trong offer");return}
    return tdTdSave(c,{offer:o,tl:null},`Gửi offer qua ${o.g}: thử việc ${o.l||"—"}, chính thức ${o.c||"—"}, đi làm ${tdDm(o.ngay)}`,"Đã ghi gửi offer")}
  if(a==="tdok")return tdTdSave(c,{tl:{v:"ok",...by}},"Ứng viên đồng ý offer","Ứng viên đồng ý, bấm Nhận việc để chuyển sang Nhân sự");
  if(a==="tdnghi"){const h=prompt("Hẹn trả lời trước ngày (dd/mm), để trống nếu chưa hẹn:","");if(h===null)return;const m=/^(\d{1,2})\/(\d{1,2})$/.exec(h.trim());let han="";
    if(m){const y=+tdToday().slice(0,4),d=`${y}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;han=d<tdToday()?`${y+1}${d.slice(4)}`:d}
    return tdTdSave(c,{tl:{v:"nghi",han,...by}},"Ứng viên đang suy nghĩ"+(han?", hẹn trả lời "+tdDm(han):""),"Đã ghi")}
  if(a==="tdno"){const ly=prompt("Lý do ứng viên từ chối (VD: nhận việc chỗ khác, lương chưa phù hợp, xa nhà):","");if(ly===null)return;
    return tdBusy(b,async()=>{const td={...tdTdOf(c),tl:{v:"no",ly,...by}};if(await tdSave("uv",c.id,{pv_cham:{...(c.pv_cham||{}),td},buoc:"loai",lich_su:tdLog(c,"Ứng viên từ chối offer"+(ly?": "+ly:""))},c.ten+" → Loại"))renderMain()})}}
