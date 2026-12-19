/* =====================================================================
   KHO BÁN LẺ – CHẠY THỬ (CEO duyệt demo và lịch chuyển đổi 19/12/2026).
   - Từ nay đến 31/12: kho bán lẻ đặt hàng → Quản đốc xuất → kho bán lẻ nhận, chạy thử trên web thật để xem giao diện.
     Đơn lưu ở D().kbl, KHÔNG ghi phiếu kho, KHÔNG đổi tồn kho, lãi lỗ, giá thành (vẫn một kho chung như cũ).
   - 31/12: kiểm đếm hai kho bằng phiếu Kiểm kê (không dùng phiếu Tồn đầu). 01/01/2027: bật trừ kho bán lẻ thật (làm phần sau).
   - Trang Ngày chuyển đổi: các bước bắt buộc + so số tồn T10, T11 hôm nay với mốc chụp 19/12.
   Đề xuất đầy đủ: Google Docs "Đề xuất tách kho bán lẻ khỏi kho thành phẩm (19/12)".
   ===================================================================== */
const KBL={tao:null,cur:null,back:"kbl_dat",cmp:null,cmpBusy:false};
const KBL_ST={gui:["Chờ xuất","blu"],xuat:["Đã xuất, chờ nhận","amb"],xong:["Đã nhận","grn"],huy:["Đã hủy","gry"]};
const kblAll=()=>((D()||{}).kbl||{});
const kblDon=()=>(kblAll().don||[]);
const kblU=()=>((D()||{}).users||[]).filter(u=>u.active!==false);
const kblCo=(u,L)=>!!u&&(u.role==="admin"||L.some(p=>can(u,p)));
const KBL_XUAT=["sx.dieuphoi","sx.xuong","sx.kiemke"];
const kblVis=u=>!!u&&(u.role==="lead"||kblCo(u,KBL_XUAT.concat(["kho.hoan","order.kho.process"])));
const kblCanXuat=()=>kblCo(ME,KBL_XUAT);
const kblCdVis=u=>!!u&&(u.role==="admin"||u.phongBan==="KT"||can(u,"order.accounting.confirm"));
const kblToday=()=>typeof kToday==="function"?kToday():new Date().toISOString().slice(0,10);
const kblDd=s=>s?s.slice(8,10)+"/"+s.slice(5,7):"";
const kblTen=c=>{const i=(typeof KHO!=="undefined"&&KHO.items&&KHO.items.get(c))||null;return i?i.name:c};
const kblDv=c=>{const i=(typeof KHO!=="undefined"&&KHO.items&&KHO.items.get(c))||null;return i?i.unit||"":""};
const kblTon=c=>{const r=typeof ktonRow==="function"?ktonRow(c):null;return r?r.ton:null};
/* Gõ mã (không phân biệt hoa thường) hoặc đúng tên hàng đều nhận ra mã trong danh mục. */
const kblMa=v=>{const s=String(v||"").trim();if(!s||typeof KHO==="undefined"||!KHO.items)return s;if(KHO.items.has(s))return s;const f=s.toLowerCase();
  const i=[...KHO.items.values()].find(x=>String(x.code).toLowerCase()===f)||[...KHO.items.values()].find(x=>String(x.name||"").trim().toLowerCase()===f);if(i)return i.code;
  const L=kblHang().filter(x=>String(x.name||"").toLowerCase().includes(f));return L.length===1?L[0].code:s};
/* 19/12 CEO: ô chọn mã chỉ hiện hàng của Ailla: thành phẩm, hàng hóa; không combo, không hàng gia công (cùng nhãn gia công với sanxuat.js SX_GIACONG). Tìm theo tên. */
const KBL_GC=/azzen|metis|camila|della|mesy|nitat|dossy|kosha|ecohala|luxi/i;
const kblHang=()=>[...((typeof KHO!=="undefined"&&KHO.items)||new Map()).values()].filter(i=>i.active!==0&&i.active!==false&&(i.cls==="TP"||(i.cls==="HH"&&(/ailla|aibio|tặng/i.test(i.name)||/^QUA-/i.test(i.code))&&!/^túi đóng/i.test(i.name)))&&i.grp!=="Gia công"&&!KBL_GC.test(i.name+" "+i.code));
/* Nhập – xuất – tồn Kho bán lẻ (chạy thử): nhập = số kho bán lẻ đã nhận theo ngày nhận; xuất bán chưa trừ đến 01/01/2027. */
function kblNxt(from,to){const M=new Map(),g=c=>M.get(c)||(M.set(c,{code:c,opening:0,qty_in:0,qty_out:0,closing:0}),M.get(c));
  kblDon().forEach(o=>{if(!o.nhanNgay)return;const n=String(o.nhanNgay).slice(0,10);if(n>to)return;(o.lines||[]).forEach(l=>{const q=+l.nhan||0;if(!q)return;const r=g(l.m);if(n<from)r.opening+=q;else r.qty_in+=q})});
  return [...M.values()].map(r=>(r.closing=r.opening+r.qty_in-r.qty_out,r))}
const kblSum=(o,f)=>(o.lines||[]).reduce((a,l)=>a+(+l[f]||0),0);
const KBL_NOTE=`<div class="note" style="margin-bottom:12px"><b>Đang chạy thử đến hết 31/12/2026.</b> Đơn ở đây chưa cộng trừ tồn kho thật; tồn kho, lãi lỗ, giá thành vẫn tính một kho chung như cũ. Từ 01/01/2027 mới trừ kho bán lẻ thật.</div>`;

/* Báo chuông (tự đẩy lên điện thoại) + tự giao việc, hoàn thành bước thì việc tự xong. */
function kblBao(dt,ids,txt,pg){if(typeof notifyU==="function")notifyU(dt,ids,txt,"page:"+pg)}
function kblViec(dt,o,to,ten,pg){if(!to||!dt.tasks)return;const u=kblU().find(x=>x.id===to);if(!u)return;
  const id=uid("cv"),team=(typeof teamOf==="function"&&typeof TEAMS!=="undefined"&&TEAMS[teamOf(u)])?teamOf(u):"chung";
  const x={id,ten,moTa:"Đơn "+o.id+" (chạy thử kho bán lẻ)",team,da:"",nguoi:to,phoi:[],han:(dt.settings&&dt.settings.today||0)+1,bd:0,uu:"Cao",st:"todo",checklist:[],files:[],loai:"Việc",v2:false,tao:ME.id,log:[],go:pg};
  if(typeof tkLog==="function")tkLog(x,"Web tự giao từ đơn "+o.id);dt.tasks.push(x);o.viec=id}
function kblXongViec(dt,o){if(!o.viec||!dt.tasks)return;const t=dt.tasks.find(x=>x.id===o.viec);if(t&&t.st!=="done"){t.st="done";if(typeof tkLog==="function")tkLog(t,"Xong bước trên đơn "+o.id)}o.viec=""}
/* Chỉ báo người phòng Sản xuất, Kho, Kế toán có quyền xuất (CEO 19/12: không báo người phòng khác dù có quyền kho). */
/* 19/12 CEO chốt: đơn kho bán lẻ báo Quản đốc (hiện kiêm kế toán kho) theo chức vụ, không theo quyền (core.js nbUsers). */
const kblNguoiXuat=()=>nbUsers("kho");
const kblQuanDoc=()=>{const U=kblNguoiXuat();return (U.find(u=>String(u.title||"").trim()==="Quản đốc")||U[0]||{}).id};

/* ---------- Danh sách đơn: một danh sách chung, kho bán lẻ xem ở Đơn đặt hàng, kho thành phẩm xem ở Xuất cho kho bán lẻ ---------- */
function kblList(side){
  const L=kblDon().filter(o=>o.st!=="huy").slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const rows=L.map(o=>{const dat=kblSum(o,"xin"),xu=kblSum(o,"xuat"),nh=kblSum(o,"nhan"),thieu=o.st==="xong"?dat-nh:0;
    const b=side==="tp"&&o.st==="gui"&&kblCanXuat()?["Ghi xuất",1]:side==="bl"&&o.st==="xuat"?["Nhận hàng",1]:["Xem",0];
    return `<tr><td><b>${esc(o.id)}</b><br><small class="muted">${esc(o.byName||"")}</small></td><td>${kblDd(o.ngay)}<br><small class="muted">${nf(dat)} · ${(o.lines||[]).length} mã</small></td>
      <td>${o.xuatNgay?kblDd(o.xuatNgay)+`<br><small class="muted">${nf(xu)}</small>`:'<span class="muted">chưa</span>'}</td>
      <td>${o.nhanNgay?kblDd(o.nhanNgay)+`<br><small class="muted">${nf(nh)}</small>`:'<span class="muted">chưa</span>'}</td>
      <td class="n">${thieu>0?pill("thiếu "+nf(thieu),"amb"):"–"}</td><td>${pill(KBL_ST[o.st][0],KBL_ST[o.st][1])}</td>
      <td class="n"><button class="btn sm${b[1]?" pri":""}" data-kblo="${esc(o.id)}">${b[0]}</button></td></tr>`}).join("");
  return `<section class="card"><div class="tbl"><table><thead><tr><th>Số đơn</th><th>1. Kho bán lẻ gửi đơn</th><th>2. Kho thành phẩm xuất</th><th>3. Kho bán lẻ nhận</th><th class="n">Còn thiếu</th><th>Trạng thái</th><th></th></tr></thead>
    <tbody>${rows||`<tr><td colspan="7" class="muted">Chưa có đơn.</td></tr>`}</tbody></table></div></section>`;
}
function kblBind(m,back){m.querySelectorAll("[data-kblo]").forEach(b=>b.onclick=()=>{KBL.cur=b.dataset.kblo;KBL.back=back;renderMain()})}

/* ---------- Form đặt hàng: chọn mã bất kỳ (thành phẩm, quà tặng, cọ nhám, vòi, vỏ thùng…), không có hàng tự đi kèm ---------- */
function kblForm(){
  const dl=kblHang().map(i=>`<option value="${esc(i.name)}">${esc(i.code)}</option>`).join("");
  const rows=KBL.tao.map((l,i)=>`<tr><td><input list="kbl-dl" data-kc="${i}" value="${esc(l.m?kblTen(l.m):"")}" placeholder="Gõ tên hàng" style="width:100%;min-width:220px"><br><small class="muted">${l.m&&KHO.items.has(l.m)?esc(l.m):""}</small></td>
    <td class="n">${l.m&&kblTon(l.m)!=null?nf(kblTon(l.m)):"–"}</td>
    <td><select data-kdv="${i}"><option value="sp"${l.dv!=="thung"?" selected":""}>Sản phẩm</option><option value="thung"${l.dv==="thung"?" selected":""}>Thùng</option></select>
      ${l.dv==="thung"?`<input type="number" min="1" data-kqc="${i}" value="${l.qc||""}" placeholder="sp/thùng" style="width:80px">`:""}</td>
    <td class="n"><input type="number" min="0" data-ksl="${i}" value="${l.sl||""}" placeholder="0" style="width:90px"></td>
    <td><button class="btn sm" data-kxo="${i}">✕</button></td></tr>`).join("");
  return `<section class="card"><div class="card-h"><h2>Đặt hàng kho thành phẩm</h2></div><datalist id="kbl-dl">${dl}</datalist>
    <div class="tbl"><table><thead><tr><th>Mã hàng</th><th class="n">Tồn kho chung hiện nay</th><th>Đơn vị</th><th class="n">Số đặt</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="pad" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button class="btn sm" id="kbl-them" title="Thêm dòng" aria-label="Thêm dòng">＋</button><input id="kbl-gc" placeholder="Ghi chú" style="flex:1;min-width:200px" value="${esc(KBL.gc||"")}">
      <button class="btn" id="kbl-bo">Bỏ</button><button class="btn pri" id="kbl-gui">Gửi đơn</button></div>
    <p class="hint pad">Gõ tên hàng để tìm. Chỉ hiện thành phẩm, hàng hóa và quà tặng của Ailla; không có combo, hàng gia công.</p></section>`;
}
function kblFormBind(m){
  const keep=()=>{m.querySelectorAll("[data-kc]").forEach(x=>KBL.tao[+x.dataset.kc].m=kblMa(x.value));
    m.querySelectorAll("[data-ksl]").forEach(x=>KBL.tao[+x.dataset.ksl].sl=+x.value||0);
    m.querySelectorAll("[data-kqc]").forEach(x=>KBL.tao[+x.dataset.kqc].qc=+x.value||0);
    const g=m.querySelector("#kbl-gc");if(g)KBL.gc=g.value};
  m.querySelectorAll("[data-kc]").forEach(x=>x.onchange=()=>{keep();renderMain()});
  m.querySelectorAll("[data-kdv]").forEach(x=>x.onchange=()=>{keep();KBL.tao[+x.dataset.kdv].dv=x.value;renderMain()});
  m.querySelectorAll("[data-kxo]").forEach(x=>x.onclick=()=>{keep();KBL.tao.splice(+x.dataset.kxo,1);if(!KBL.tao.length)KBL.tao.push({m:"",sl:0,dv:"sp"});renderMain()});
  const t=m.querySelector("#kbl-them");if(t)t.onclick=()=>{keep();KBL.tao.push({m:"",sl:0,dv:"sp"});renderMain()};
  const bo=m.querySelector("#kbl-bo");if(bo)bo.onclick=()=>{KBL.tao=null;KBL.gc="";renderMain()};
  const g=m.querySelector("#kbl-gui");if(g)g.onclick=()=>{keep();
    const bad=KBL.tao.find(l=>l.m&&!KHO.items.has(l.m));if(bad){toast("Không tìm thấy hàng \""+bad.m+"\", chọn trong danh sách gợi ý");return}
    const thieuQc=KBL.tao.find(l=>l.m&&l.sl>0&&l.dv==="thung"&&!(l.qc>0));if(thieuQc){toast("Ghi số sản phẩm mỗi thùng cho mã "+thieuQc.m);return}
    const lines=KBL.tao.filter(l=>l.m&&l.sl>0).map(l=>({m:l.m,xin:l.dv==="thung"?l.sl*l.qc:l.sl,thung:l.dv==="thung"?l.sl:0,qc:l.dv==="thung"?l.qc:0,xuat:0,nhan:0}));
    if(!lines.length){toast("Chưa nhập số đặt");return}
    const ngay=kblToday(),n=kblDon().filter(o=>String(o.ngay).slice(0,7)===ngay.slice(0,7)).length+1;
    const id="DB"+ngay.slice(2,4)+ngay.slice(5,7)+"-"+String(n).padStart(3,"0");
    DB.mutate(ME.name,"kho bán lẻ gửi đơn "+id+" (chạy thử)",dt=>{const k=dt.kbl=dt.kbl||{};k.don=k.don||[];
      const o={id,ngay,at:nowISO(),by:ME.id,byName:ME.name,st:"gui",ghichu:KBL.gc||"",lines,thu:true};k.don.push(o);
      kblBao(dt,kblNguoiXuat().map(u=>u.id),`Kho bán lẻ gửi đơn ${id} (${lines.length} mã, chạy thử). Vào Kho thành phẩm › Xuất cho kho bán lẻ để xuất.`,"kbl_xuat");
      kblViec(dt,o,kblQuanDoc(),"Xuất đơn "+id+" cho kho bán lẻ","kbl_xuat")});
    KBL.tao=null;KBL.gc="";toast("Đã gửi đơn "+id);renderMain()};
}

/* ---------- Một đơn: tiến trình 3 bước, Quản đốc ghi số xuất, kho bán lẻ ghi số nhận ---------- */
function kblOrder(m){
  const o=kblDon().find(x=>x.id===KBL.cur);if(!o){KBL.cur=null;return false}
  const canX=o.st==="gui"&&kblCanXuat(),canN=o.st==="xuat";
  const B=[["Kho bán lẻ gửi đơn",o.ngay],["Kho thành phẩm xuất",o.xuatNgay],["Kho bán lẻ nhận",o.nhanNgay]],cur={gui:1,xuat:2,xong:3,huy:3}[o.st];
  const steps=B.map((x,i)=>`<span class="pill p-${i<cur?"grn":i===cur?"blu":"gry"}" style="margin-right:6px">${i+1}. ${x[0]}${x[1]?" · "+kblDd(x[1]):i===cur?" · đang chờ":""}</span>`).join("");
  const rows=(o.lines||[]).map((l,i)=>{const t=kblTon(l.m);
    return `<tr><td><b>${esc(l.m)}</b> ${esc(kblTen(l.m))}${l.thung?`<br><small class="muted">${nf(l.thung)} thùng × ${nf(l.qc)}</small>`:""}</td><td>${esc(kblDv(l.m))}</td>
      <td class="n">${nf(l.xin)}</td><td class="n">${t==null?"–":t<0?`<b class="t-red">${nf(t)}</b>`:nf(t)}</td>
      <td class="n">${canX?`<input type="number" min="0" data-kx="${i}" value="${l.xin}" style="width:90px">`:nf(l.xuat)}</td>
      <td class="n">${canN?`<input type="number" min="0" data-kn="${i}" value="${l.xuat}" style="width:90px">`:nf(l.nhan)}</td></tr>`}).join("");
  const btn=[];
  if(canX)btn.push(`<button class="btn pri" id="kbl-x">Ghi xuất</button>`);
  if(canN)btn.push(`<button class="btn pri" id="kbl-n">Xác nhận đã nhận</button>`);
  if(o.st==="xong"&&(o.lines||[]).some(l=>l.nhan<l.xin))btn.push(`<button class="btn" id="kbl-lai">Đặt thêm phần thiếu</button>`);
  if(o.st==="gui"&&(o.by===ME.id||ME.role==="admin"))btn.push(`<button class="btn" id="kbl-huy">Hủy đơn</button>`);
  m.innerHTML=KBL_NOTE+`<section class="card"><div class="card-h"><h2>Đơn ${esc(o.id)}</h2><span class="hint">${esc(o.byName||"")} · ${kblDd(o.ngay)}${o.ghichu?" · "+esc(o.ghichu):""}</span></div>
    <div class="pad">${steps}</div>
    <div class="tbl"><table><thead><tr><th>Mã hàng</th><th>ĐVT</th><th class="n">Đặt</th><th class="n">Tồn kho chung</th><th class="n">Đã xuất</th><th class="n">Đã nhận</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="pad" style="display:flex;gap:10px;flex-wrap:wrap">${btn.join("")}<button class="btn" id="kbl-back">Quay lại</button></div>
    ${canX?`<p class="hint pad">Xuất được nhiều hơn tồn: tồn âm thì báo đỏ để kho kiểm, không chặn.</p>`:""}</section>`;
  const g=(s,f)=>{const b=m.querySelector(s);if(b)b.onclick=f};
  g("#kbl-back",()=>{KBL.cur=null;renderMain()});
  g("#kbl-x",()=>{const v=[...m.querySelectorAll("[data-kx]")].map(x=>Math.max(0,+x.value||0));
    DB.mutate(ME.name,"ghi xuất đơn kho bán lẻ "+o.id+" (chạy thử)",dt=>{const x=((dt.kbl||{}).don||[]).find(y=>y.id===o.id);if(!x||x.st!=="gui")return;
      x.lines.forEach((l,i)=>l.xuat=v[i]||0);x.st="xuat";x.xuatNgay=kblToday();x.xuatBy=ME.name;kblXongViec(dt,x);
      kblBao(dt,[x.by],`Kho thành phẩm đã xuất đơn ${x.id}. Hàng về thì vào Kho bán lẻ › Đơn đặt hàng bấm Nhận hàng.`,"kbl_dat");
      kblViec(dt,x,x.by,"Nhận hàng đơn "+x.id,"kbl_dat")});toast("Đã ghi xuất "+o.id);renderMain()});
  g("#kbl-n",()=>{const v=[...m.querySelectorAll("[data-kn]")].map(x=>Math.max(0,+x.value||0));
    DB.mutate(ME.name,"kho bán lẻ nhận đơn "+o.id+" (chạy thử)",dt=>{const x=((dt.kbl||{}).don||[]).find(y=>y.id===o.id);if(!x||x.st!=="xuat")return;
      x.lines.forEach((l,i)=>l.nhan=v[i]||0);x.st="xong";x.nhanNgay=kblToday();x.nhanBy=ME.name;kblXongViec(dt,x);
      if(x.lines.some(l=>l.nhan!==l.xuat))kblBao(dt,kblNguoiXuat().map(u=>u.id),`Đơn ${x.id}: kho bán lẻ nhận khác số xuất, cần kiểm.`,"kbl_xuat")});toast("Đã nhận "+o.id);renderMain()});
  g("#kbl-lai",()=>{KBL.tao=(o.lines||[]).filter(l=>l.nhan<l.xin).map(l=>({m:l.m,sl:l.xin-l.nhan,dv:"sp"}));KBL.gc="Đặt thêm phần thiếu của "+o.id;KBL.cur=null;PAGE="kbl_dat";renderMain()});
  g("#kbl-huy",()=>{if(!confirm("Hủy đơn "+o.id+"?"))return;DB.mutate(ME.name,"hủy đơn kho bán lẻ "+o.id,dt=>{const x=((dt.kbl||{}).don||[]).find(y=>y.id===o.id);if(x&&x.st==="gui"){x.st="huy";kblXongViec(dt,x)}});renderMain()});
  return true;
}

function pKblDat(m){
  if(typeof khoLoad==="function")khoLoad();if(typeof ktonLoad==="function")ktonLoad();
  if(KBL.cur&&kblOrder(m))return;
  m.innerHTML=KBL_NOTE+(KBL.tao?kblForm():`<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="btn pri" id="kbl-tao">＋ Đặt hàng kho thành phẩm</button></div>`)+kblList("bl");
  const t=m.querySelector("#kbl-tao");if(t)t.onclick=()=>{KBL.tao=[{m:"",sl:0,dv:"sp"}];renderMain()};
  if(KBL.tao)kblFormBind(m);kblBind(m,"kbl_dat");
}
function pKblXuat(m){
  if(typeof khoLoad==="function")khoLoad();if(typeof ktonLoad==="function")ktonLoad();
  if(KBL.cur&&kblOrder(m))return;
  m.innerHTML=KBL_NOTE+kblList("tp");kblBind(m,"kbl_xuat");
}

/* ---------- Ngày chuyển đổi: các bước bắt buộc + giữ số cũ T10, T11 ---------- */
const KBL_CD=[
  ["Khóa sổ kho đến hết 30/11/2026","Kế toán trưởng","Sau khi khóa, không ai ghi, sửa, hủy phiếu ngày tháng 10, 11 được nữa (kể cả nhập từ đơn mua, hàng hoàn, đơn sàn kéo lại)."],
  ["Chụp số cũ T10, T11 làm mốc","Web tự làm","Tồn, nhập, xuất thành phẩm từng mã; lãi lỗ từng kênh; giá thành. Đã chụp 19/12."],
  ["Đánh dấu mã: vỏ thùng, quà tặng, phụ kiện vào kho nào","Kế toán trưởng","Điền file trên Drive (vỏ thùng: Kho bán lẻ hay Kho nguyên vật liệu)."],
  ["Chạy thử đặt hàng, xuất, nhận trên web","Kho + Quản đốc","Đến hết 31/12. Thiếu gì báo để sửa."],
  ["Kiểm đếm thật hai kho cuối ngày 31/12","Kho + Kế toán kho","Ghi bằng phiếu Kiểm kê. Không ghi bằng phiếu Tồn đầu (phiếu Tồn đầu làm đổi số tháng cũ)."],
  ["Lập phiếu chuyển kho mở đầu","Kế toán kho","Đúng bằng số đếm ở kho bán lẻ, ngày 31/12."],
  ["Bật trừ kho bán lẻ từ 01/01/2027","CEO duyệt","Từ ngày này đơn Facebook, CRM CSKH, TikTok, Shopee trừ kho bán lẻ."],
  ["So lại số cũ T10, T11","Web tự làm","Phải khớp từng số với mốc đã chụp. Lệch thì quay về một kho."]];
/* Mốc chụp 19/12/2026 từ sổ kho: thành phẩm + hàng hóa + combo, tổng cả tháng (đầu, nhập, xuất, cuối) và mã kiểm từng dòng. */
const KBL_MOC={T10:{f:"2026-10-01",t:"2026-10-31",dau:0,nhap:104494,xuat:153664,cuoi:-49170,hash:-915281631},
  T11:{f:"2026-11-01",t:"2026-11-30",dau:-49170,nhap:70853,xuat:77194,cuoi:-55511,hash:-1967772862}};
async function kblCmpLoad(){if(KBL.cmpBusy)return;KBL.cmpBusy=true;
  try{if(typeof ktonLoad==="function"&&!KTON.rows){ktonLoad(true);await new Promise(r=>setTimeout(r,4000))}
    const cls=new Map((KTON.rows||[]).map(r=>[r.code,r.cls])),out={};
    for(const k of Object.keys(KBL_MOC)){const M=KBL_MOC[k],n=await svApi(`/api/hub/kho/nxt?from=${M.f}&to=${M.t}`);
      const R=n.filter(x=>["TP","HH","COMBO"].includes(cls.get(x.code))),s=f=>Math.round(R.reduce((a,x)=>a+(+x[f]||0),0));
      const sig=R.filter(x=>x.qty_in||x.qty_out||x.opening||x.closing).map(x=>x.code+":"+(+x.opening)+":"+(+x.qty_in)+":"+(+x.qty_out)+":"+(+x.closing)).sort().join("|");
      let h=0;for(const ch of sig)h=(h*31+ch.charCodeAt(0))|0;
      out[k]={dau:s("opening"),nhap:s("qty_in"),xuat:s("qty_out"),cuoi:s("closing"),hash:h}}
    KBL.cmp={at:new Date(),v:out}}catch(e){KBL.cmp={err:e.message||"Không tải được"}}
  KBL.cmpBusy=false;renderMain()}
function pKblCd(m){
  const cd=Object.assign({1:{by:"Web tự chụp",d:"2026-12-19"}},kblAll().cd||{}),xong=KBL_CD.filter((x,i)=>cd[i]).length,canTick=kblCdVis(ME);
  if(!KBL.cmp&&!KBL.cmpBusy)kblCmpLoad();
  const rows=KBL_CD.map((x,i)=>`<tr><td>${i+1}</td><td><b>${x[0]}</b></td><td>${x[1]}</td><td style="white-space:normal;max-width:420px"><small>${x[2]}</small></td>
    <td>${cd[i]?pill("Xong","grn")+`<br><small class="muted">${esc(cd[i].by||"")} · ${kblDd(cd[i].d)}</small>`:canTick?`<button class="btn sm" data-kcd="${i}">Đánh dấu xong</button>`:pill("Chưa","gry")}</td></tr>`).join("");
  const C=KBL.cmp&&KBL.cmp.v,lbl=[["dau","Thành phẩm: tồn đầu"],["nhap","Thành phẩm: tổng nhập"],["xuat","Thành phẩm: tổng xuất"],["cuoi","Thành phẩm: tồn cuối"],["hash","Từng mã, từng dòng"]];
  const cell=(k,f)=>{if(!C)return `<td class="n muted">${KBL.cmp&&KBL.cmp.err?"lỗi":"đang tải…"}</td>`;const v=C[k][f];return f==="hash"?`<td class="n">${v===KBL_MOC[k].hash?"giống":"<b class='t-red'>khác</b>"}</td>`:`<td class="n">${v===KBL_MOC[k][f]?nf(v):`<b class="t-red">${nf(v)}</b>`}</td>`};
  const ok=k=>C&&["dau","nhap","xuat","cuoi","hash"].every(f=>C[k][f]===KBL_MOC[k][f]);
  const cmpRows=lbl.map(([f,t])=>`<tr><td>${t}</td><td class="n">${f==="hash"?"đã chụp":nf(KBL_MOC.T10[f])}</td>${cell("T10",f)}<td class="n">${f==="hash"?"đã chụp":nf(KBL_MOC.T11[f])}</td>${cell("T11",f)}</tr>`).join("");
  m.innerHTML=`<section class="card"><div class="card-h"><h2>Các bước bắt buộc (${xong}/${KBL_CD.length} xong)</h2></div>
    <div class="tbl"><table><thead><tr><th>#</th><th>Việc</th><th>Ai làm</th><th>Ghi chú</th><th>Trạng thái</th></tr></thead><tbody>${rows}</tbody></table></div></section>
    <section class="card"><div class="card-h"><h2>Giữ số cũ: mốc chụp 19/12 và số hôm nay</h2>${C?(ok("T10")&&ok("T11")?pill("Khớp hết","grn"):pill("Có số lệch","red")):""}</div>
    <div class="tbl"><table><thead><tr><th>Số tồn kho</th><th class="n">T10 mốc</th><th class="n">T10 hôm nay</th><th class="n">T11 mốc</th><th class="n">T11 hôm nay</th></tr></thead><tbody>${cmpRows}</tbody></table></div>
    <p class="hint pad">Mốc lãi lỗ và giá thành chụp cùng ngày (ghi trong file đề xuất): T10 doanh thu thực 3,38 tỷ, lãi đóng góp 710,4 triệu, giá thành 998,5 triệu; T11 doanh thu thực 2,55 tỷ, lãi đóng góp 291 triệu. <button class="btn sm" id="kbl-cmp">Tải lại số hôm nay</button></p></section>`;
  m.querySelectorAll("[data-kcd]").forEach(b=>b.onclick=()=>{const i=+b.dataset.kcd;if(!confirm("Đánh dấu xong: "+KBL_CD[i][0]+"?"))return;
    DB.mutate(ME.name,"ngày chuyển đổi kho: xong bước "+(i+1),dt=>{const k=dt.kbl=dt.kbl||{};k.cd=k.cd||{};k.cd[i]={by:ME.name,d:kblToday()}});renderMain()});
  const r=m.querySelector("#kbl-cmp");if(r)r.onclick=()=>{KBL.cmp=null;renderMain()};
}

Object.assign(PAGES,{kbl_dat:pKblDat,kbl_xuat:pKblXuat,kbl_cd:pKblCd});
/* Menu Kho – Sản xuất (vận hành): thêm "Xuất cho kho bán lẻ" vào Kho thành phẩm, nhóm mới "Kho bán lẻ (chạy thử)". Không bỏ mục nào. */
{
  const n=st=>()=>kblDon().filter(o=>o.st===st).length||"";
  const sx=MODULES.find(x=>x.k==="sx");
  if(sx){const g0=sx.groups;sx.groups=function(){const r=g0.apply(this,arguments)||[];
    const tp=r.find(x=>x[0]==="Kho thành phẩm");
    if(tp&&!tp[1].some(i=>i[0]==="kbl_xuat")){const at=tp[1].findIndex(i=>i[0]==="kho_xuat_b2b");const it=MI("kbl_xuat","Xuất cho kho bán lẻ",kblVis,n("gui"));
      tp[1]=at<0?tp[1].concat([it]):tp[1].slice(0,at+1).concat([it],tp[1].slice(at+1))}
    if(!r.some(x=>x[0]==="Kho bán lẻ (chạy thử)")){const i=r.indexOf(tp);
      const g=["Kho bán lẻ (chạy thử)",[MI("kbl_dat","Đơn đặt hàng",kblVis,n("xuat")),MI("kbl_cd","Ngày chuyển đổi",kblCdVis)]];
      if(i<0)r.push(g);else r.splice(i+1,0,g)}
    return r}}
}
