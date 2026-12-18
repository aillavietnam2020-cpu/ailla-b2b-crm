/* =====================================================================
   THANH BÊN TRANG QUẢN TRỊ: 8 mục theo nhóm chỉ số quản trị (chị Hoa duyệt 25/10/2026).
   Điều hành: Tổng quan · Doanh thu & KPI · Lãi lỗ & Giá thành · Chi phí & Tiền
   Nghiệp vụ: Đơn hàng · Mua hàng · Sản xuất & Kho
   Hệ thống:  Cấu hình
   Mỗi mục lớn một dòng ở thanh bên, các trang con là tab trong trang. Mỗi trang chỉ nằm MỘT chỗ.
   Không tạo trang mới ngoài Sổ chi phí (socp.js): chỉ gom các trang đã có về đúng nhóm, giữ nguyên quyền của từng trang.
   Nút "+ Ghi nhanh" luôn ở đầu thanh bên: ghi chi phí, phiếu chi, đơn mua, chứng từ mà không phải đi tìm trang.
   ===================================================================== */
if(typeof HOST_MODE!=="undefined"&&HOST_MODE==="admin"){
  /* Bỏ các nhóm trang cũ của trang quản trị (Doanh thu, Chi phí, Mua hàng… gom thành tab riêng). */
  for(let i=PAGE_SETS.length-1;i>=0;i--)if(PAGE_SETS[i].adm)PAGE_SETS.splice(i,1);
  const OLD=MODULES.filter(m=>m.adm);
  for(let i=MODULES.length-1;i>=0;i--)if(MODULES[i].adm)MODULES.splice(i,1);
  const pool=()=>{const o={};
    OLD.forEach(m=>{try{m.groups().forEach(([,its])=>its.forEach(i=>{if(!o[i[0]])o[i[0]]=i}))}catch(e){}});
    ["fin","setup","b2blink","exec","b2c","mkt","sx","gc"].forEach(k=>{const mo=MODULES.find(x=>x.k===k);if(!mo)return;try{mo.groups().forEach(([,its])=>its.forEach(i=>{if(!o[i[0]])o[i[0]]=i}))}catch(e){}});
    const mg=()=>mhManage();
    if(!o.mh_hd)o.mh_hd=MI("mh_hd","Chứng từ nhà cung cấp",mg);
    if(!o.mh_chi)o.mh_chi=MI("mh_chi","Phiếu chi nhà cung cấp",mg);
    o.muctieu=MI("muctieu","Kế hoạch doanh thu",u=>can(u,"pl.xem")||mg());
    o.tien_lich=MI("tien_lich","Dòng tiền",u=>can(u,"chiphi.xem")||mg());
    o.ngan_sach=MI("ngan_sach","Ngân sách chi phí",u=>can(u,"chiphi.xem")||mg());
    o.phai_thu=MI("phai_thu","Phải thu khách",u=>can(u,"chiphi.xem")||mg());
    o.nguong=MI("nguong","Ngưỡng cảnh báo & chỉ số",mg);
    o.npp360=MI("npp360","Hồ sơ NPP / đại lý",u=>can(u,"chiphi.xem")||mg());
    o.quytac=MI("quytac","Quy tắc vận hành & luồng việc",mg);
    o.cp_duyet=MI("cp_duyet","Chờ phân bổ",u=>can(u,"chiphi.xem")||can(u,"chiphi.nhap")||mg());
    o.cp_luong=MI("cp_luong","Lương theo phòng ban & kênh",u=>u.role==="admin"||can(u,"luong.quanly"));
    o.cp_thu=MI("cp_thu","Sổ thu",u=>can(u,"chiphi.xem")||can(u,"chiphi.nhap")||mg());
    o.so_cp=MI("so_cp","Sổ chi phí",u=>can(u,"chiphi.xem")||mg());
    {const ts=u=>!!u&&(u.role==="admin"||can(u,"chiphi.xem")||(typeof mhPerm==="function"&&mhPerm("order.accounting.confirm")));/* quyền như taisan.js */
     o.ts_so=MI("ts_so","Tài sản cố định",ts);o.ts_cc=MI("ts_cc","Công cụ dụng cụ",ts);o.ts_kh=MI("ts_kh","Khấu hao & phân bổ tháng",ts)}
    return o};
  const pick=(P,keys,names)=>keys.map((id,i)=>{const it=P[id];return it?[it[0],(names&&names[i])||it[1],it[2],it[3]]:null}).filter(Boolean);
  /* Gom theo KÊNH BÁN: một kênh = một mục, bên trong có kết quả, khách, đơn, công nợ, bảng giá (không tách B2B, đại lý, NPP thành nhiều chỗ). */
  PAGE_SETS.push(
    {adm:true,n:"Giá thành & định mức",ids:["kho_boc","kho_cl","sku","kho_dm"],labels:["Định mức & giá thành","Chênh lệch định mức","Giá vốn SKU","Định mức theo sản phẩm"]});
  const tabMod=(k,ic,n,zone,keys,names)=>({k,adm:true,zone,ic,n,sub:"",groups:()=>[["",pick(pool(),keys,names)]]});
  MODULES.push(
    {k:"q_tq",adm:true,zone:"Điều hành",ic:"home",n:"Tổng quan",sub:"",groups:()=>[["",pick(pool(),["exec"],["Tổng quan"])]]},
    tabMod("q_kb","bag","Kênh bán hàng","",["muctieu","kq_nap","bc_tiktok","bc_shopee","bc_fb","bc_b2b","bc_gc","cskh_cu"],["Kế hoạch doanh thu","Nạp & kiểm báo cáo","TikTok Shop","Shopee","Facebook","Kênh phân phối","Kênh OEM","CSKH cũ"]),
    tabMod("q_ll","spark","Lãi lỗ","",["pl","bc_tong","kho_boc","kho_cl","sku","kho_dm"],["Báo cáo P&L","So sánh kênh","Giá thành & định mức","Chênh lệch định mức","Giá vốn SKU","Định mức theo sản phẩm"]),
    {k:"q_cp",adm:true,zone:"",ic:"fin",n:"Tiền & chi phí",sub:"",groups:()=>{const P=pool(),g=(n,ids,names)=>[n,pick(P,ids,names)];
      return [g("Tiền",["tien_lich"],["Dòng tiền"]),
        g("Thu",["doisoat","phai_thu","cp_thu"],["Đối soát tiền về","Phải thu & tuổi nợ","Sổ thu"]),
        g("Chi",["so_cp"],["Sổ chi phí"]),
        /* 07/12: menu mới bỏ sót Tài sản & CCDC, Thảo không tìm thấy chỗ phân bổ công cụ dụng cụ */
        g("Tài sản & CCDC",["ts_so","ts_cc","ts_kh"],["Tài sản cố định","Công cụ dụng cụ","Khấu hao & phân bổ tháng"]),
        g("Báo cáo & chứng từ",["ngan_sach","cr_bill"],["Ngân sách","Kho bill giao dịch"])].filter(x=>x[1].length)}},
    tabMod("q_mh","cart","Mua hàng","Nghiệp vụ",["mh_po","mh_no","mh_gianvl"],["Mua hàng","Công nợ nhà cung cấp","Giá nguyên vật liệu"]),
    tabMod("q_sx","fac","Sản xuất & Kho","",["sx_nc","kho_gtri","kho_nxt","kho_vo","kho_map","kho_qd"],["Phiếu sản xuất & tiến độ","Tồn kho & giá trị","Nhập – xuất – tồn","Vỏ can, chai & thùng","Đồng bộ mã Kênh phân phối","Đơn sàn & quy đổi mã"]),
    {k:"q_cfg",adm:true,zone:"Hệ thống",ic:"gear",n:"Cấu hình",sub:"",groups:()=>{const P=pool(),g=(n,ids,names)=>[n,pick(P,ids,names)];
      return [g("Tài khoản",["nhansu","phongban"],["Tài khoản & phân quyền","Phòng ban"]),
        g("Danh mục",["sanpham","kenhban","chiphidm","cr_rcv"],["Sản phẩm","Kênh bán & phí","Danh mục chi phí","Tài khoản nhận tiền"]),
        g("Chính sách bán hàng",["cr_gia","cr_km","cr_thuong","cr_giagc"],["Bảng giá","Khuyến mại","Cơ chế thưởng & xếp hạng NPP","Bảng giá riêng gia công"]),
        g("Dữ liệu & AI",["cr_import","caidat","bots","agentchat","agents","quychuan"],["Dữ liệu","Sao lưu dữ liệu","Trợ lý AI","Điều hành agent","Agent AI","Quy chuẩn"]),
        g("Theo dõi",["quytac","nguong","soat_sl","cr_audit"],["Quy tắc vận hành & luồng việc","Ngưỡng cảnh báo & chỉ số","Máy soát số liệu","Nhật ký"])].filter(x=>x[1].length)}});

  /* ---------- Nút "+ Ghi nhanh" ở đầu thanh bên ---------- */
  const gnGo=p=>{PAGE=p;try{localStorage.setItem(SKEY+"_p",PAGE)}catch(e){}render();scrollTo(0,0)};
  const gnReady=async()=>{try{await mhLoad()}catch(e){}for(let i=0;i<40&&!MH.sup;i++)await new Promise(r=>setTimeout(r,150))};
  const gnItems=()=>{const mg=mhManage(),ed=mg||can(ME,"chiphi.nhap");return [
    /* Một phiếu chi cho mọi loại (chi phí, trả nhà cung cấp, vận chuyển): chọn loại ngay trong form (phieuchigop.js). */
    ["Ghi phiếu chi / phiếu thu","Chi phí, trả nhà cung cấp, vận chuyển · kèm ảnh bill",ed,()=>spForm()],
    ["Lập đơn mua hàng","Nguyên vật liệu, vỏ, bao bì",mg,async()=>{await gnReady();mhForm(null)}],
    /* Tài sản cố định, công cụ dụng cụ: nhận hàng không vào tồn kho, chờ ghi tăng ở trang Tài sản & CCDC (taisan.js). */
    ["Lập đơn mua tài sản / công cụ","Máy móc, dụng cụ · nhận hàng là vào sổ Tài sản",mg,async()=>{await gnReady();mhForm(null,{ts:true})}],
    ["Ghi chứng từ nhà cung cấp","Phiếu giao, bill, hóa đơn đỏ",mg,async()=>{await gnReady();await mhLoadInv();mhDocForm()}]].filter(x=>x[2])};
  function gnInject(){
    const nav=document.querySelector(".side nav");if(!nav||document.getElementById("gn"))return;
    const L=gnItems();if(!L.length)return;
    const w=document.createElement("div");w.id="gn";w.className="gnbox";
    w.innerHTML=`<button type="button" class="gnbtn" id="gnb"><span>＋ Ghi nhanh</span><span>▾</span></button><div class="gnpop" id="gnp" hidden>${L.map((x,i)=>`<button type="button" data-gi="${i}"><b>${esc(x[0])}</b><small>${esc(x[1])}</small></button>`).join("")}</div>`;
    nav.before(w);
    const pop=w.querySelector("#gnp");
    w.querySelector("#gnb").onclick=e=>{e.stopPropagation();pop.hidden=!pop.hidden};
    pop.querySelectorAll("[data-gi]").forEach(b=>b.onclick=e=>{e.stopPropagation();pop.hidden=true;document.body.classList.remove("menu-open");try{L[+b.dataset.gi][3]()}catch(err){toast(err.message||"Chưa mở được")}});
    document.addEventListener("click",()=>{pop.hidden=true},{once:true,capture:true});
  }
  {const _r=render;render=function(){const r=_r.apply(this,arguments);try{gnInject()}catch(e){}return r}}
}
