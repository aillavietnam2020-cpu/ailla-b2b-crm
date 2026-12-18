/* =====================================================================
   XIN NGHỈ VIỆC (CEO duyệt demo 14/12/2026)
   - Nhân viên (Của tôi › Xin nghỉ việc): gửi đơn, ngày muốn nghỉ, lý do; web nhắc số ngày báo trước theo hợp đồng.
   - Lead phòng duyệt; phòng chưa có Lead (hoặc Lead tự gửi) thì CEO duyệt. Không có bước CEO duyệt lại.
   - Duyệt xong HCNS làm thủ tục (Nhân sự › Nghỉ việc): bàn giao việc (chuyển việc ở Công việc), thu hồi thiết bị,
     quyền, lương tháng cuối (báo Kế toán), bảo hiểm, quyết định thôi việc; bấm Chốt nghỉ việc → hồ sơ "Đã nghỉ",
     khóa tài khoản (dùng chung đường với nút Nghỉ việc trong hồ sơ).
   - Dữ liệu: D().nghiViec [{id,uid,ten,ma,pb,ngay,ly,gc,hd,st:"cho"|"tuchoi"|"tt"|"xong",dv:[uid],dvTen,by,nx,ngayChot,nn,nnTen,ck:{},at,...}]
   ===================================================================== */
const NV_LY=["Chuyển việc khác","Lý do gia đình","Đi học","Không hợp công việc","Thu nhập","Sức khỏe","Khác"];
const NV_HD=[["Thử việc",3],["Hợp đồng có thời hạn",30],["Hợp đồng không thời hạn",45]];
const NV_CK=[["viec","Bàn giao công việc"],["tb","Thu hồi thiết bị, đồ dùng"],["quyen","Thu hồi quyền: Drive, nhóm Zalo, tài khoản quảng cáo, sàn"],["luong","Lương tháng cuối (báo Kế toán)"],["bh","Bảo hiểm: báo giảm, chốt sổ"],["qd","Quyết định thôi việc: làm, ký, lưu hồ sơ"]];
const nvL=()=>D().nghiViec||[];
const nvHr=u=>!!u&&(u.role==="admin"||u.phongBan==="HCNS"||can(u,"nhansu.quanly"));
const nvU=id=>(D().users||[]).find(u=>u.id===id)||{};
const nvOpen=t=>["todo","nhan","doing","review"].includes(t.st);
const nvDm=d=>d?String(d).slice(8,10)+"/"+String(d).slice(5,7)+"/"+String(d).slice(0,4):"";
const nvToday=()=>new Date(Date.now()+7*36e5).toISOString().slice(0,10);
/** Người duyệt: Lead / trưởng phòng cùng phòng (khác người gửi); không có thì CEO. CEO tự gửi thì HCNS. */
function nvDuyet(u){const U=(D().users||[]).filter(x=>x.active!==false&&x.id!==u.id),pb=(D().departments||[]).find(p=>p.k===u.phongBan)||{};
  const L=U.filter(x=>x.phongBan===u.phongBan&&["lead","truongphong"].includes(x.role)).map(x=>x.id);if(pb.truong&&pb.truong!==u.id&&!L.includes(pb.truong)&&U.some(x=>x.id===pb.truong))L.push(pb.truong);
  if(L.length)return {ids:L,vai:"Lead"};const C=U.filter(x=>x.role==="admin").map(x=>x.id);if(C.length)return {ids:C,vai:"CEO"};return {ids:U.filter(nvHr).map(x=>x.id),vai:"HCNS"}}
function nvStaff(u){return u&&u.maNS?(D().staff||[]).find(s=>s.ma===u.maNS)||null:null}
function nvHdOf(u){const s=nvStaff(u);if(!s)return "";if(/thử việc/i.test(s.tt||""))return "Thử việc";if(/không.*thời hạn/i.test(s.hd||""))return "Hợp đồng không thời hạn";return "Hợp đồng có thời hạn"}
const nvBt=hd=>(NV_HD.find(x=>x[0]===hd)||[0,30])[1];
const nvDays=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5);
function nvSt(x){return x.st==="cho"?pill("Chờ "+(x.dvTen||"Lead")+" duyệt","amb"):x.st==="tuchoi"?pill("Chưa đồng ý"+(x.nx?": "+x.nx:""),"red"):x.st==="tt"?pill("Đang làm thủ tục","vio"):x.st==="xong"?pill("Đã nghỉ từ "+nvDm(x.ngayChot),"grn"):pill("Đã rút đơn","gry")}
function nvSteps(x){const g=x.dvTen==="HCNS ghi",L=g?["HCNS ghi nhận","Làm thủ tục","Đã nghỉ"]:["Gửi đơn",(x.dvTen||"Lead")+" duyệt","HCNS làm thủ tục","Đã nghỉ"],i=(g?{tt:1,xong:2}:{cho:1,tuchoi:1,tt:2,xong:3})[x.st]??0;
  return `<div class="nv-steps">${L.map((t,k)=>`<span class="${k<i?"d":k===i?"c":""}">${esc(t)}</span>`).join("")}</div>`}
const NV_CSS=`<style>.nv-steps{display:flex;gap:4px;margin:8px 0;overflow-x:auto}.nv-steps span{flex:1;min-width:90px;text-align:center;font-size:12.5px;padding:6px;border-radius:8px;background:#eceef6;color:var(--muted,#6b7090)}.nv-steps .d{background:#dcd9fb;color:#4b54d1}.nv-steps .c{background:linear-gradient(120deg,#4b54d1,#7253e0);color:#fff;font-weight:600}
.nv-ck{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid var(--line,#e7e9f5)}.nv-ck:first-child{border-top:0}.nv-ck input[type=checkbox]{width:20px;height:20px;flex:0 0 auto;margin-top:2px}.nv-ck b{display:block}
.nv-warn{background:#fff1dc;color:#7a4300;border-radius:10px;padding:8px 10px;font-size:13.5px;margin:8px 0}</style>`;

/* ---------- Nhân viên: đơn của tôi ---------- */
function nvMine(){const x=nvL().filter(r=>r.uid===ME.id&&r.st!=="rut").sort((a,b)=>b.at-a.at)[0];
  if(x&&x.st!=="tuchoi")return `<section class="card"><div class="card-h"><h2>Đơn xin nghỉ việc của tôi</h2>${nvSt(x)}</div>${nvSteps(x)}
   <p>Ngày muốn nghỉ: <b>${nvDm(x.ngay)}</b>${x.ngayChot&&x.ngayChot!==x.ngay?` → ngày nghỉ chính thức: <b>${nvDm(x.ngayChot)}</b>`:""} · Lý do: ${esc(x.ly)}${x.gc?" · "+esc(x.gc):""}</p>
   ${x.nx&&x.st!=="cho"?`<p class="hint">${esc(x.dvTen||"")}: ${esc(x.nx)}</p>`:""}
   ${x.st==="cho"?`<button class="btn" data-nv="rut" data-id="${x.id}">Rút đơn</button>`:""}
   ${x.st==="tt"?`<h3 style="margin:12px 0 4px">Trước khi nghỉ</h3><p class="hint">Bàn giao việc${x.nnTen?" cho "+esc(x.nnTen):""} và trả thiết bị, đồ dùng cho HCNS.</p>${NV_CK.slice(0,2).map(c=>`<div class="nv-ck"><span>${(x.ck||{})[c[0]]?"✅":"⬜"}</span><div><b>${c[1]}</b></div></div>`).join("")}`:""}</section>`;
  const hd0=nvHdOf(ME),dv=nvDuyet(ME),dvTen=dv.ids.map(i=>nvU(i).name).filter(Boolean).join(", ");
  return `<section class="card"><h2>Đơn xin nghỉ việc</h2>${x?`<div class="nv-warn">${esc(x.dvTen||"")} chưa đồng ý đơn trước${x.nx?": "+esc(x.nx):""}. Có thể sửa rồi gửi lại.</div>`:""}
   <form class="frm" id="nv-f"><div class="row4"><label class="field">Loại hợp đồng hiện tại<select id="nv-hd">${NV_HD.map(h=>`<option ${h[0]===(hd0||"Hợp đồng có thời hạn")?"selected":""}>${h[0]}</option>`).join("")}</select></label>
   <label class="field">Ngày muốn nghỉ<input id="nv-ng" type="date" required value="${x?x.ngay:""}"></label></div><p class="hint" id="nv-bt"></p>
   <label class="field">Lý do<select id="nv-ly">${opt(NV_LY,x?x.ly:NV_LY[0])}</select></label>
   <label class="field">Ghi thêm<textarea id="nv-gc" rows="2" placeholder="Không bắt buộc">${esc(x?x.gc||"":"")}</textarea></label>
   <div class="acts"><button class="btn pri">Gửi đơn cho ${esc(dv.vai==="Lead"?dvTen||"Lead":dv.vai)}</button></div></form></section>`}
function nvWireForm(){const f=$("#nv-f");if(!f)return;const upd=()=>{const hd=$("#nv-hd").value,ng=$("#nv-ng").value,bt=nvBt(hd),el=$("#nv-bt");if(!ng){el.textContent=`Cần báo trước ít nhất ${bt} ngày (${hd.toLowerCase()}).`;el.className="hint";return}
    const g=nvDays(nvToday(),ng);if(g<bt){el.textContent=`Mới báo trước ${Math.max(0,g)} ngày, cần ít nhất ${bt} ngày theo ${hd.toLowerCase()}. Vẫn gửi được, người duyệt quyết định.`;el.className="nv-warn"}else{el.textContent=`Báo trước ${g} ngày, đủ ${bt} ngày theo ${hd.toLowerCase()}.`;el.className="hint"}};
  $("#nv-hd").onchange=upd;$("#nv-ng").onchange=upd;upd();
  f.onsubmit=e=>{e.preventDefault();const ng=$("#nv-ng").value;if(!ng){toast("Chọn ngày muốn nghỉ");return}if(ng<nvToday()){toast("Ngày muốn nghỉ phải từ hôm nay trở đi");return}
    const dv=nvDuyet(ME),dvTen=dv.vai==="Lead"?dv.ids.map(i=>nvU(i).name).join(", "):dv.vai,id=uid("nv"),hd=$("#nv-hd").value;
    const x={id,uid:ME.id,ten:ME.name,ma:ME.maNS||"",pb:ME.phongBan||"",ngay:ng,ly:$("#nv-ly").value,gc:$("#nv-gc").value.trim(),hd,bt:nvBt(hd),bao:nvDays(nvToday(),ng),st:"cho",dv:dv.ids,dvTen,ck:{},at:Date.now()};
    const hr=(D().users||[]).filter(u=>u.active!==false&&nvHr(u)&&u.role!=="admin").map(u=>u.id);
    DB.mutate(ME.name,"gửi đơn xin nghỉ việc",dt=>{(dt.nghiViec=dt.nghiViec||[]).push(x);notifyU(dt,dv.ids,`${ME.name} xin nghỉ việc từ ${nvDm(ng)}, chờ bạn duyệt`,"nv_nghi");notifyU(dt,hr,`${ME.name} gửi đơn xin nghỉ việc (chờ ${dvTen} duyệt)`,"hr_nghiviec")});
    toast("Đã gửi đơn cho "+dvTen);renderMain()}}

/* ---------- Lead / CEO: đơn chờ tôi duyệt ---------- */
function nvChoToi(){return nvL().filter(x=>x.st==="cho"&&((x.dv||[]).includes(ME.id)))}
function nvDuyetCard(x){const s=nvStaff(nvU(x.uid)),T=(D().tasks||[]).filter(t=>t.nguoi===x.uid&&nvOpen(t));
  const NN=(D().users||[]).filter(u=>u.active!==false&&u.id!==x.uid&&u.phongBan===x.pb);
  return `<section class="card"><div class="card-h"><h2>${esc(x.ten)} xin nghỉ việc</h2>${nvSt(x)}</div>${nvSteps(x)}
   <p>${s&&s.ngayVao?`Vào làm ${nvDm(s.ngayVao)} · `:""}${esc(x.hd||"")} · Ngày muốn nghỉ <b>${nvDm(x.ngay)}</b> (báo trước ${x.bao} ngày${x.bao<x.bt?`, thiếu so với ${x.bt} ngày`:""}) · Lý do: <b>${esc(x.ly)}</b>${x.gc?" · "+esc(x.gc):""}</p>
   <p class="hint">Đang giữ ${T.length} việc ở Công việc.</p>
   <div class="row4"><label class="field">Ngày nghỉ chính thức<input type="date" id="nv-nc-${x.id}" value="${x.ngay}"></label><label class="field">Người nhận bàn giao việc<select id="nv-nn-${x.id}"><option value="">— Chọn sau —</option>${NN.map(u=>`<option value="${u.id}">${esc(u.name)}</option>`).join("")}</select></label></div>
   <label class="field">Nhận xét (bắt buộc khi chưa đồng ý)<textarea id="nv-nx-${x.id}" rows="2" placeholder="VD: đã nói chuyện, xin giữ đến hết tháng"></textarea></label>
   <div class="acts" style="justify-content:flex-start"><button class="btn pri" data-nv="ok" data-id="${x.id}">Đồng ý cho nghỉ</button><button class="btn" data-nv="no" data-id="${x.id}" style="color:var(--red)">Chưa đồng ý</button></div></section>`}
function nvDo(a,id){const x=nvL().find(r=>r.id===id);if(!x)return;
  if(a==="rut"){if(!confirm("Rút đơn xin nghỉ việc?"))return;DB.mutate(ME.name,"rút đơn nghỉ việc",dt=>{const r=dt.nghiViec.find(z=>z.id===id);if(r&&r.st==="cho"){r.st="rut";notifyU(dt,r.dv||[],`${r.ten} đã rút đơn xin nghỉ việc`,"nv_nghi")}});toast("Đã rút đơn");return renderMain()}
  if(a==="ok"||a==="no"){if(x.st!=="cho"||!(x.dv||[]).includes(ME.id)){toast("Đơn không còn chờ bạn duyệt");return}const nx=$("#nv-nx-"+id).value.trim();
    if(a==="no"&&!nx){toast("Ghi nhận xét để nhân viên biết");return}const nc=$("#nv-nc-"+id).value||x.ngay,nn=$("#nv-nn-"+id).value,nnTen=nn?nvU(nn).name:"";
    const hr=(D().users||[]).filter(u=>u.active!==false&&nvHr(u)&&u.role!=="admin").map(u=>u.id);
    DB.mutate(ME.name,(a==="ok"?"duyệt":"trả lại")+" đơn nghỉ việc "+x.ten,dt=>{const r=dt.nghiViec.find(z=>z.id===id);if(!r||r.st!=="cho")return;r.by=ME.name;r.byAt=Date.now();r.nx=nx;r.dvTen=ME.name;
      if(a==="no"){r.st="tuchoi";notifyU(dt,[r.uid],`${ME.name} chưa đồng ý đơn nghỉ việc: ${nx}`,"nv_nghi");return}
      r.st="tt";r.ngayChot=nc;r.nn=nn;r.nnTen=nnTen;notifyU(dt,[r.uid],`${ME.name} đồng ý cho bạn nghỉ từ ${nvDm(nc)}${nnTen?", bàn giao việc cho "+nnTen:""}`,"nv_nghi");
      notifyU(dt,hr.length?hr:[],`Đơn nghỉ việc ${r.ten} đã duyệt, nghỉ từ ${nvDm(nc)}: làm thủ tục`,"hr_nghiviec")});
    toast(a==="ok"?"Đã đồng ý, HCNS nhận thông báo làm thủ tục":"Đã trả lại đơn");return renderMain()}
}

/* ---------- HCNS: thủ tục ---------- */
function nvTtCard(x){const ck=x.ck||{},T=(D().tasks||[]).filter(t=>t.nguoi===x.uid&&nvOpen(t)),n=NV_CK.filter(c=>ck[c[0]]).length,qua=x.st==="tt"&&x.ngayChot<=nvToday();
  const NN=(D().users||[]).filter(u=>u.active!==false&&u.id!==x.uid);
  const sub={viec:T.length?`Đang giữ ${T.length} việc: ${T.slice(0,4).map(t=>esc(t.ten)).join(", ")}${T.length>4?"…":""}`:"Không còn việc đang làm ở Công việc.",
    tb:`Xem máy, đồ dùng ${esc(x.ten)} đang giữ ở Thiết bị và Đồ dùng; thu đủ rồi tích.`,quyen:"Tài khoản web tự khóa khi chốt nghỉ việc. Drive, Zalo, quảng cáo, sàn: HCNS gỡ tay.",
    luong:`Tính đến ${nvDm(x.ngayChot)}, cộng phép năm còn lại, trừ tạm ứng chưa trả.`,bh:"Báo giảm bảo hiểm, chốt sổ, trả sổ cho nhân viên.",qd:"Làm quyết định thôi việc, ký, lưu vào hồ sơ nhân sự."};
  return `<section class="card"><div class="card-h"><h2>Thủ tục nghỉ việc · ${esc(x.ten)}</h2>${nvSt(x)}</div>${nvSteps(x)}
   <p>Nghỉ từ <b>${nvDm(x.ngayChot)}</b> · ${x.dvTen==="HCNS ghi"?"HCNS ghi"+(x.by?" ("+esc(x.by)+")":""):esc(x.dvTen||"")+" duyệt"}${x.nx?": "+esc(x.nx):""} · Lý do: ${esc(x.ly)}${x.gc?" · "+esc(x.gc):""}${x.nnTen?" · Bàn giao cho "+esc(x.nnTen):""}</p>
   <p><b>${n}/${NV_CK.length}</b> mục xong</p>${NV_CK.map(c=>`<div class="nv-ck"><input type="checkbox" data-nvck="${c[0]}" data-id="${x.id}" ${ck[c[0]]?"checked":""} ${x.st==="xong"?"disabled":""}><div><b>${c[1]}</b><span class="hint">${sub[c[0]]}</span>
     ${c[0]==="viec"&&T.length&&x.st==="tt"?`<div class="td-row" style="gap:6px;margin-top:6px"><select id="nv-tn-${x.id}">${NN.map(u=>`<option value="${u.id}" ${u.id===x.nn?"selected":""}>${esc(u.name)}</option>`).join("")}</select><button class="btn sm" data-nv="chuyen" data-id="${x.id}">Chuyển ${T.length} việc</button></div>`:""}
     ${c[0]==="luong"&&x.st==="tt"&&!x.baoKt?`<div style="margin-top:6px"><button class="btn sm" data-nv="kt" data-id="${x.id}">Báo Kế toán tính lương tháng cuối</button></div>`:c[0]==="luong"&&x.baoKt?`<div class="hint">Đã báo Kế toán ${nvDm(new Date(x.baoKt+7*36e5).toISOString())}</div>`:""}</div></div>`).join("")}
   ${x.st==="tt"?`${qua&&n<NV_CK.length?`<div class="nv-warn">Đã đến ngày nghỉ, còn ${NV_CK.length-n} mục chưa xong.</div>`:""}<div class="acts" style="justify-content:flex-start;margin-top:8px"><button class="btn pri" data-nv="chot" data-id="${x.id}">Chốt nghỉ việc: hồ sơ "Đã nghỉ", khóa tài khoản</button></div>`:""}</section>`}
function nvHrDo(a,id){const x=nvL().find(r=>r.id===id);if(!x||!nvHr(ME))return;
  if(a==="chuyen"){const to=$("#nv-tn-"+id).value,tn=nvU(to).name,T=(D().tasks||[]).filter(t=>t.nguoi===x.uid&&nvOpen(t));if(!to||!T.length)return;if(!confirm(`Chuyển ${T.length} việc của ${x.ten} cho ${tn}?`))return;
    DB.mutate(ME.name,"chuyển việc của "+x.ten+" cho "+tn,dt=>{(dt.tasks||[]).filter(t=>t.nguoi===x.uid&&nvOpen(t)).forEach(t=>{t.nguoi=to;if(typeof tkLog==="function")tkLog(t,`Chuyển từ ${x.ten} (nghỉ việc) sang ${tn}`)});const r=dt.nghiViec.find(z=>z.id===id);r.ck=r.ck||{};r.ck.viec=Date.now();r.nn=to;r.nnTen=tn;notifyU(dt,[to],`Bạn nhận ${T.length} việc bàn giao từ ${x.ten} (nghỉ việc)`,"congviec")});
    toast(`Đã chuyển ${T.length} việc cho ${tn}`);return renderMain()}
  if(a==="kt"){const kt=(D().users||[]).filter(u=>u.active!==false&&(u.phongBan==="KT"||can(u,"luong.quanly"))&&u.role!=="admin").map(u=>u.id);
    DB.mutate(ME.name,"báo kế toán lương nghỉ việc "+x.ten,dt=>{const r=dt.nghiViec.find(z=>z.id===id);r.baoKt=Date.now();notifyU(dt,kt,`${x.ten} nghỉ việc từ ${nvDm(x.ngayChot)}: tính lương tháng cuối, phép còn lại, trừ tạm ứng`,"hr_bl")});toast("Đã báo Kế toán");return renderMain()}
  if(a==="chot"){const u=nvU(x.uid),ma=x.ma||u.maNS;const thieu=NV_CK.filter(c=>!(x.ck||{})[c[0]]).map(c=>c[1]);
    if(!confirm(`Chốt nghỉ việc ${x.ten} từ ${nvDm(x.ngayChot)}?\nHồ sơ chuyển "Đã nghỉ" và tài khoản đăng nhập bị khóa.${thieu.length?"\n\nCòn chưa xong: "+thieu.join("; "):""}`))return;let sy=null;
    DB.mutate(ME.name,"chốt nghỉ việc "+x.ten,dt=>{const r=dt.nghiViec.find(z=>z.id===id);r.st="xong";r.xongAt=Date.now();r.xongBy=ME.name;
      const s=ma&&(dt.staff||[]).find(v=>v.ma===ma);if(s&&dt.hr&&dt.hr.ns){const n=dt.hr.ns[ma]=dt.hr.ns[ma]||{};s.tt="Đã nghỉ";n.hs=n.hs||{};n.hs.ngayNghi=x.ngayChot;if(typeof nvLog==="function")nvLog(dt,ma,`Nghỉ việc từ ${vndate(x.ngayChot)} (đơn xin nghỉ, ${x.dvTen} duyệt): ${x.ly}`);if(typeof nsdbFromStaff==="function")sy=nsdbFromStaff(dt,ma,["tt"],ME.role==="admin")}});
    toast(ma?(typeof nsdbToast==="function"?nsdbToast(sy):"Đã chốt nghỉ việc"):"Đã chốt. Người này chưa nối hồ sơ nhân sự: vào Hồ sơ bấm Nghỉ việc để khóa tài khoản");return renderMain()}}

/* ---------- Trang ---------- */
/* CEO 14/12: nhân viên xin nghỉ ngoài web, HCNS ghi lên đây rồi làm thủ tục. */
function nvGhi(){const S=(D().users||[]).filter(u=>u.active!==false&&u.role!=="admin"&&!nvL().some(x=>x.uid===u.id&&["cho","tt"].includes(x.st))).sort((a,b)=>a.name.localeCompare(b.name,"vi"));
  crmModal("Ghi nhân sự nghỉ việc",`<form class="frm" id="nvg"><label class="field">Nhân sự<input id="nvg-u" list="nvg-ul" required placeholder="Gõ tên"><datalist id="nvg-ul">${S.map(u=>`<option value="${esc(u.name)}">`).join("")}</datalist></label>
   <div class="row4"><label class="field">Ngày nghỉ chính thức<input id="nvg-ng" type="date" required></label><label class="field">Lý do<select id="nvg-ly">${opt(NV_LY,NV_LY[0])}</select></label></div>
   <label class="field">Người nhận bàn giao việc<input id="nvg-nn" list="nvg-ul" placeholder="Không bắt buộc"></label>
   <label class="field">Ghi chú<input id="nvg-gc" placeholder="VD: đã báo Lead phòng, đồng ý"></label>
   <div class="acts"><button type="button" class="btn" id="nvg-huy">Hủy</button><button class="btn pri">Ghi và làm thủ tục</button></div></form>`);
  $("#nvg-huy").onclick=closeCM;
  $("#nvg").onsubmit=e=>{e.preventDefault();const u=S.find(x=>x.name===$("#nvg-u").value.trim());if(!u){toast("Chọn đúng tên nhân sự trong danh sách");return}
    const ng=$("#nvg-ng").value,nnU=(D().users||[]).find(x=>x.name===$("#nvg-nn").value.trim()&&x.id!==u.id),hd=nvHdOf(u)||"Hợp đồng có thời hạn";
    const x={id:uid("nv"),uid:u.id,ten:u.name,ma:u.maNS||"",pb:u.phongBan||"",ngay:ng,ngayChot:ng,ly:$("#nvg-ly").value,gc:$("#nvg-gc").value.trim(),hd,bt:nvBt(hd),bao:nvDays(nvToday(),ng),st:"tt",dv:[],dvTen:"HCNS ghi",by:ME.name,byAt:Date.now(),nn:nnU?nnU.id:"",nnTen:nnU?nnU.name:"",ck:{},at:Date.now()};
    DB.mutate(ME.name,"ghi nghỉ việc "+u.name,dt=>{(dt.nghiViec=dt.nghiViec||[]).push(x)});closeCM();toast("Đã ghi, làm thủ tục bên dưới");renderMain()}}
function pNghiViec(m){const hr=nvHr(ME)&&PAGE==="hr_nghiviec";
  const cho=nvChoToi(),L=nvL(),tt=L.filter(x=>x.st==="tt").sort((a,b)=>String(a.ngayChot).localeCompare(String(b.ngayChot)));
  let h=NV_CSS+H(hr?"Nghỉ việc":"Thủ tục thôi việc",hr?"Nhân sự xin nghỉ thì HCNS ghi vào đây, rồi làm thủ tục bàn giao, thu hồi trước ngày nghỉ.":"");
  if(!hr)h+=nvMine();
  if(cho.length)h+=`<h2 style="margin:14px 0 8px">Đơn chờ bạn duyệt · ${cho.length}</h2>`+cho.map(nvDuyetCard).join("");
  if(hr)h+=`<div class="filters"><button class="btn pri" data-nv="ghi">+ Ghi nhân sự nghỉ việc</button></div>`;
  if(hr){const P=L.filter(x=>x.st==="xong"&&typeof inP==="function"&&inP(x.ngayChot)),dangCho=L.filter(x=>x.st==="cho");
    const ly={};P.forEach(x=>ly[x.ly]=(ly[x.ly]||0)+1);const top=Object.entries(ly).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(", ");
    const tn=P.map(x=>{const s=nvStaff(nvU(x.uid));return s&&s.ngayVao?nvDays(s.ngayVao,x.ngayChot)/30.4:null}).filter(v=>v!=null);
    h+=`<div class="grid kpis">${kpi("Đang làm thủ tục",tt.length,"",tt.some(x=>x.ngayChot<=nvToday())?"var(--red)":"")}${kpi("Nghỉ trong kỳ",P.length,top?"lý do nhiều nhất: "+top:"")}${kpi("Làm trung bình trước khi nghỉ",tn.length?Math.round(tn.reduce((a,b)=>a+b,0)/tn.length)+" tháng":"—")}</div>`;
    h+=tt.length?tt.map(nvTtCard).join(""):`<section class="card"><p class="hint">Không có ai đang làm thủ tục nghỉ việc.</p></section>`;
    const D2=L.filter(x=>x.st==="cho"||x.st==="tuchoi"||inP(x.ngayChot||x.ngay)).sort((a,b)=>b.at-a.at);
    h+=`<section class="card"><h2>Tất cả đơn</h2>${tbl(["Nhân viên","Phòng","Ngày nghỉ","Lý do","Ghi chú","Trạng thái"],D2.map(x=>`<tr><td><b>${esc(x.ten)}</b></td><td>${esc(x.pb)}</td><td>${nvDm(x.ngayChot||x.ngay)}</td><td>${esc(x.ly)}</td><td>${esc(x.gc||"")}</td><td>${nvSt(x)}</td></tr>`))}
     <p class="hint">Công ty cho nghỉ hoặc không đạt thử việc: dùng nút Nghỉ việc trong Hồ sơ nhân sự.</p></section>`}
  m.innerHTML=h;nvWireForm();
  m.onclick=e=>{if(PAGE!=="nv_nghi"&&PAGE!=="hr_nghiviec")return;const b=e.target.closest("[data-nv]");if(!b)return;const a=b.dataset.nv,id=b.dataset.id;
    if(a==="ghi")return nvGhi();if(["chuyen","kt","chot"].includes(a))return nvHrDo(a,id);nvDo(a,id)};
  m.onchange=e=>{const c=e.target.closest("[data-nvck]");if(!c||!nvHr(ME))return;const k=c.dataset.nvck,id=c.dataset.id,v=c.checked;
    DB.mutate(ME.name,"thủ tục nghỉ việc",dt=>{const r=dt.nghiViec.find(z=>z.id===id);if(!r)return;r.ck=r.ck||{};if(v)r.ck[k]=Date.now();else delete r.ck[k]});renderMain()};
}
Object.assign(PAGES,{nv_nghi:pNghiViec,hr_nghiviec:pNghiViec});
try{window.NO_PP&&window.NO_PP.add("nv_nghi")}catch(e){}
