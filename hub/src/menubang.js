/* =====================================================================
   SẮP MENU HAI WEB THEO BẢNG PHÂN VÙNG (chị Hoa duyệt 26/10/2026, docs/PHAN-VUNG-HAI-WEB.html, "Hai menu bản 3").
   Chạy sau cùng: gom mọi trang đang có trong menu (sau khi các file khác đã thêm/sửa) rồi xếp lại thành:
     Quản trị: Điều hành CEO · Tài chính – Kế toán · Ngân sách & chi phí · Phê duyệt (pheduyet.js) · Cấu hình
     Vận hành: Tổng quan vận hành · Kinh doanh · Marketing · Kho – Sản xuất · Nhân sự · Công việc · AI Agent (+ Của tôi ở chỗ bấm tên)
   Chỉ đổi chỗ và đổi tên hiện trên menu; không làm trang mới. Quyền xem của từng trang giữ nguyên (lấy đúng điều kiện cũ).
   Trang nào trong các mục nguồn mà bảng không nhắc tới thì không bỏ: tự nối vào cuối mục mới tương ứng (nhóm "Khác").
   ===================================================================== */
{
  const SRC=MODULES.slice();
  const ADMH=typeof HOST_MODE!=="undefined"&&HOST_MODE==="admin";
  let C=null;
  /* Kho trang: id → [id, tên, điều kiện xem, số đếm]. Web nào ưu tiên điều kiện của menu web đó (giống trước khi sắp). */
  const pool=()=>{if(C)return C;const o={},src={};
    const L=ADMH?SRC.filter(m=>m.adm).concat(SRC.filter(m=>!m.adm)):SRC.filter(m=>!m.adm).concat(SRC.filter(m=>m.adm));
    L.forEach(m=>{try{m.groups().forEach(([,its])=>its.forEach(i=>{if(!i)return;if(!o[i[0]])o[i[0]]=i;(src[m.k]=src[m.k]||[]).push(i[0])}))}catch(e){}});
    if(!o.nhaplieu&&typeof PAGES!=="undefined"&&PAGES.nhaplieu)o.nhaplieu=MI("nhaplieu","Nhập dữ liệu MKT",u=>u.role==="admin"||can(u,"baocao.tiktok")||can(u,"baocao.ads")||u.role==="lead");
    if(!o.qt_kt&&typeof PAGES!=="undefined"&&PAGES.qt_kt)o.qt_kt=MI("qt_kt","Quy tắc kế toán",u=>u.role==="admin"||can(u,"chiphi.xem")||(typeof mhManage==="function"&&mhManage()));
    /* Hóa đơn VAT (chị Hoa duyệt 18/12/2026): chỉ ghi phần thuế, hoadonvat.js */
    if(!o.kt_hdbr&&typeof PAGES!=="undefined"&&PAGES.kt_hdbr)o.kt_hdbr=MI("kt_hdbr","Hóa đơn bán ra",u=>u.role==="admin"||(typeof mhManage==="function"&&mhManage()));
    if(!o.kt_hdmv&&typeof PAGES!=="undefined"&&PAGES.kt_hdmv)o.kt_hdmv=MI("kt_hdmv","Hóa đơn VAT mua vào",u=>u.role==="admin"||(typeof mhManage==="function"&&mhManage()));
    if(!o.quytac&&typeof PAGES!=="undefined"&&PAGES.quytac)o.quytac=MI("quytac","Quy tắc vận hành & luồng việc",()=>typeof mhManage==="function"&&mhManage());
    C={o,src};Promise.resolve().then(()=>{C=null});return C};
  /* sx_mh (Đơn mua hàng bản kho, không giá) chỉ cho người KHÔNG quản lý mua hàng; người quản lý (Thảo, kế toán, CEO) dùng mh_po. Tránh hiện hai dòng "Đơn mua hàng" (05/11). */
  const MHX=u=>!(typeof mhManage==="function"&&mhManage());
  const it=(P,x)=>{const[id,nm]=Array.isArray(x)?x:[x];const i=P[id];if(!i)return null;if(typeof svKhoHoanOnly==="function"&&svKhoHoanOnly()&&/^(kho_|sx_|mh_)/.test(id)&&!KHO_HOAN_PAGES.includes(id))return null;if(typeof svCongNhan==="function"&&svCongNhan()&&!CN_PAGES.includes(id)&&!/^(cv_|cc_toi$|np_toi$|tu_toi$|pl_toi$|hr_kpime$|anhdaidien$|thongbao$|matkhau$)/.test(id))return null;const p=id==="sx_mh"?(u=>MHX(u)&&i[2](u)):id==="mh_po"?(u=>!MHX(u)&&i[2](u)):i[2];return [i[0],nm||i[1],p,i[3]]};
  /* spec: [[tên nhóm, [id | [id, tên mới]]]]; from: mục cũ để vét trang bảng chưa nhắc; drop: trang cố ý chuyển sang web kia. */
  const mod=(k,ic,n,zone,spec,from,drop,extra)=>Object.assign({k,ic,n,zone,sub:"",adm:ADMH||undefined,groups:()=>{const{o,src}=pool();
    const G=spec.map(([g,ids])=>[g,ids.map(x=>it(o,x)).filter(Boolean)]);
    const used=new Set(USED),left=[];(from||[]).forEach(f=>(src[f]||[]).forEach(id=>{if(!used.has(id)&&!(drop||[]).includes(id)&&!left.some(i=>i[0]===id)&&o[id])left.push(o[id])}));
    if(left.length)G.push(["Khác",left]);
    return G.filter(g=>g[1].length)}},extra||{});
  const ids=spec=>spec.flatMap(([,L])=>L.map(x=>Array.isArray(x)?x[0]:x));
  const keep=k=>SRC.find(m=>m.k===k);
  let USED=[],NEW=[];

  if(ADMH){
    const S={
      tq:[["",[["exec","Tổng quan công ty"]]],
        ["Kênh bán hàng",[["kq_nap","Nạp & kiểm báo cáo"],["bc_tiktok","TikTok Shop"],["bc_shopee","Shopee"],["bc_fb","Facebook"],["cskh_cu","CSKH cũ"],["bc_b2b","Kênh phân phối"],["bc_gc","Kênh OEM"],["bc_tong","So sánh kênh"],["dt_dc","Đối chiếu doanh thu"]]], /* chị Hoa 10/12: nạp và kiểm báo cáo sàn một chỗ, đầu nhóm */
        /* chị Hoa 10/12: bỏ nhóm Kế hoạch & KPI (Kế hoạch doanh thu) khỏi menu; mục tiêu tháng đặt ở Tổng quan vận hành */
        ["Cảnh báo",[["soat_sl","Máy soát số liệu"]]]], /* chị Hoa 18/11: Ngưỡng cảnh báo là cấu hình, chuyển sang Cấu hình › Quy tắc */
      tc:[["Lãi lỗ",[["pl","Báo cáo P&L"],["dutru","Dự trù giá bán"]]],
        /* Chị Hoa 28/10: Mua hàng về lại kế toán, trong Thu chi. Trang mh_po gồm đơn mua, nhận hàng, chứng từ, trả tiền NCC (bấm vào từng đơn). */
        /* Chị Hoa 18/11: nhóm "Báo cáo dòng tiền" gồm hai dòng: Dòng tiền và Thu chi (Thu chi có tab bên trong). */
        ["Báo cáo dòng tiền",[["tien_lich","Dòng tiền"],["cp_thu","Sổ thu"],["so_cp","Sổ chi phí"],["mh_po","Mua hàng"],["cr_bill","Kho bill giao dịch"],["cr_s_bill","Kho bill giao dịch"],["doisoat","Đối soát tiền về"]]],
        ["Công nợ",[["phai_thu","Công nợ khách hàng"],["mh_no","Công nợ nhà cung cấp"],["tcn_dc","Đối chiếu công nợ & tiền"]]],
        ["Hóa đơn VAT",[["kt_hdbr","Hóa đơn bán ra"],["kt_hdmv","Hóa đơn VAT mua vào"]]],
        /* chị Hoa 03/12: Sản phẩm & combo (giá vốn món, giá vốn combo làm cơ sở P&L) chuyển từ Cấu hình về Giá thành */
        ["Giá thành",[["gt_boc","Giá thành sản xuất"],["sku","Giá vốn SKU"],["spcombo","Sản phẩm & combo"],["kho_boc","Định mức & giá thành"],["kho_cl","Chênh lệch định mức"],["mh_gianvl","Giá nguyên vật liệu"]]],
        /* Quy đổi mã các sàn đã chuyển sang Cấu hình › Sản phẩm & combo (28/10). Đồng bộ mã Kênh phân phối: bảng xếp vào Kho › Danh mục bên vận hành, nhưng web vận hành đang che hai trang này (opsview.js) nên tạm giữ ở đây. */
        /* Tài sản & CCDC (taisan.js, chị Hoa duyệt 28/10): khấu hao, phân bổ theo ngày, đổ vào Sổ chi phí và giá thành. */
        ["Tài sản & CCDC",[["ts_so","Tài sản cố định"],["ts_cc","Công cụ dụng cụ"],["ts_kh","Khấu hao & phân bổ tháng"]]],
        ["Tồn kho",[["kho_gtri","Tồn kho & giá trị"],["kho_dc","Đối chiếu tồn kho"],["kho_kk","Kiểm kê tồn"],["kho_map","Đồng bộ mã Kênh phân phối"]]]],
      ns:[["",[["ngan_sach","Ngân sách"]]]],
      pd:[["",[["pheduyet","Phê duyệt"]]]],
      cfg:[["Quy tắc",[["qt_kt","Quy tắc kế toán"],["nguong","Ngưỡng cảnh báo & chỉ số"]]], /* chị Hoa 07/11: luật kế toán đặt một chỗ (quytacketoan.js) */
        ["Tài khoản",[["nhansu","Tài khoản & phân quyền"]]], /* 03/12: Phòng ban thành nút trên trang Tài khoản (phanquyen.js) */
        /* chị Hoa 03/12: bỏ nhóm Danh mục (Sản phẩm có ở vận hành, giá vốn ở Giá thành, Danh mục chi phí ở Sổ chi phí › Phân bổ, Tài khoản nhận tiền ở Kho bill giao dịch); Kênh bán & phí bỏ hẳn */
        /* chị Hoa 03/12: Chính sách bán hàng (bảng giá, giá điều chỉnh, thưởng NPP, giá OEM) chuyển sang web vận hành › Kinh doanh */
        ["Dữ liệu & sao lưu",[/* chị Hoa 03/12: bỏ Nhập dữ liệu MKT (đã có ở vận hành › Digital › Nhập báo cáo Ads) và Nhập dữ liệu CRM */["caidat","Sao lưu dữ liệu"],["kho_luu_tru","Kho lưu trữ"],["cr_audit","Nhật ký"]]] /* chị Hoa 19/12: Kho lưu trữ (kholuutru.js) */,
        /* Bot phòng ban là cấu hình (ai duyệt đề xuất, bot làm được gì): chị Hoa 28/10 chuyển từ vận hành về đây. */
        ["Agent & bot AI",[["bots","Bot AI phòng ban"],["agents","Quyền agent"]]]],
      /* Chị Hoa 30/10: mục AI Agent giống bên vận hành (Điều hành agent, hội thoại, huấn luyện, Trợ lý AI). */
      agt:[["",["agentchat","hoithoaiagent","huanluyenagent",["ai","Trợ lý AI"]]]]};
    /* Chuyển hẳn sang web vận hành (đã có ở đó): sản xuất, kho, quy chuẩn, agent điều hành, bot. */
    const DROP=["muctieu","phongban","kenhban","ngan_sach","pheduyet","sanpham","chiphidm","cr_rcv","cr_gia","cr_dc","cr_thuong","cr_giagc","nhaplieu","cr_import","sx_nc","kho_nxt","kho_vo","kho_dm","quychuan","quytac","kho_qd","cr_vc","cr_s_vc"]; // cr_vc: chị Hoa 28/10 bỏ Phiếu chi vận chuyển khỏi menu quản trị (xem ở Sổ chi phí › Nhật ký chi) // kho_qd: nay là Cấu hình › Sản phẩm & combo
    const Q=SRC.filter(m=>m.adm).map(m=>m.k);
    USED=Object.values(S).flatMap(ids);
    NEW=[mod("q_tq","home","Điều hành CEO","",S.tq,[],DROP),
      mod("q_tc","fin","Tài chính – Kế toán","",S.tc,[],DROP),
      /* chị Hoa 03/12: bỏ Ngân sách & chi phí (tạm chưa dùng) */
      /* chị Hoa 03/12: bỏ Phê duyệt khỏi menu (trùng Công việc › Chờ duyệt bên vận hành); bấm từ chuông vẫn mở được */
      mod("q_agt","spark","AI Agent","",S.agt,[],DROP),
      mod("q_cfg","gear","Cấu hình","Hệ thống",S.cfg,Q,DROP)];
    /* Bảng tách Giá thành thành từng trang riêng, nên bỏ nhóm gộp "Giá thành & định mức". */
    for(let i=PAGE_SETS.length-1;i>=0;i--)if(PAGE_SETS[i].adm)PAGE_SETS.splice(i,1);
    /* Chị Hoa 18/11: nhóm Thu chi gọn một dòng trên menu, các trang thành tab bên trong. */
    PAGE_SETS.push({adm:true,n:"Thu chi",ids:["cp_thu","so_cp","mh_po","cr_bill","cr_s_bill","doisoat"],labels:["Sổ thu","Sổ chi phí","Mua hàng","Kho bill giao dịch","Kho bill giao dịch","Đối soát tiền về"]});
  }else{
    const S={
      exec:[["",[["exec","Tổng quan vận hành"]]]],
      /* Chị Hoa 16/11: Cấu hình › Sản phẩm và combo gộp một chỗ cho Ads, TikTok, CSKH, Kênh phân phối, Khuyến mại (spcfg.js) */
      vcfg:[["",["sp_cfg","sp_cb","sp_gia","sp_km"]]],
      kd:[["Kênh bán lẻ",[["bc_tiktok","TikTok Shop"],"bc_shopee","bc_fb","fb_sale","fb_cskh"]],
        /* Chị Hoa duyệt bản mẫu 06/12: một nhóm chung hai kênh, mỗi trang có ô tích Kênh phân phối / Kênh OEM.
           Bỏ các trang Kênh OEM riêng (Tổng quan, Khách hàng, Đơn, Sản xuất, Công nợ, Bảng giá): đã gộp vào trang chung. */
        ["Kênh phân phối & Kênh OEM",[["cr_rp","Dashboard quản trị"],"cr_kh","cr_tn","cr_dn","cr_cn","cr_ret",["cr_gia","Bảng giá"],["cr_km","Khuyến mại"],"cr_luong",
          "cr_s_kq","cr_s_hn","cr_s_kh","cr_s_tn","cr_s_dn",["cr_s_gia","Bảng giá"],"cr_s_cn","cr_s_ret"]],
        ["Riêng Kênh phân phối",[["cr_thuong","Thưởng & xếp hạng NPP"]]]], /* chị Hoa 03/12: giá OEM, giá điều chỉnh, thưởng NPP chuyển từ quản trị sang */
      /* Chị Hoa duyệt 04/11 (phương án C): chia theo đường đi của hàng, mỗi việc một chỗ, không còn hàng tab trong trang.
         Mua hàng → Kho nguyên vật liệu → Sản xuất → Kho thành phẩm; Kiểm kê & đối chiếu soát cả hai kho. Lô, thùng, vị trí (sx_kho) mở từ Tồn kho thành phẩm. */
      sx:[["",["sx_tq"]],
        ["Mua hàng",[["mh_po","Đơn mua hàng"],["sx_mh","Đơn mua hàng"],"mh_hd"]],
        ["Kho nguyên vật liệu",[["kho_ton","Tồn kho nguyên vật liệu"],["kho_nhap","Nhập nguyên vật liệu"],["kho_xuat","Phiếu xuất kho"]]],
        ["Sản xuất",[["sx_hn","Điều phối sản xuất"],"sx_nc","sx_td",["kho_pc","Pha chế"],["sx_lo","Đóng gói & kiểm kê"],["sx_bc","Báo cáo sản xuất"]]],
        ["Kho thành phẩm",[["kho_ton_tp","Tồn kho thành phẩm"],["kho_nhap_tp","Nhập hàng mua ngoài"],"kho_xuat_b2b","kho_online","kho_hoan",["kho_xuat_tp","Phiếu xuất kho"]]],
        ["Kiểm kê & đối chiếu",[["kho_kk","Kiểm kê tồn"],"kho_nxt","kho_cl"]],
        ["Danh mục",["kho_dm","kho_vo","kho_map","kho_combo","kho_boc"]]],
      cv:[["",["cv_ov","cv_v","cv_hs","cv_pbv","cv_da","cv_mt","cv_pb","cv_nk","hq"]]], /* chị Hoa 02/11: bỏ Quy chuẩn (bảng cũ từ Sheet); Quy tắc vận hành chỉ để ở quản trị › Cấu hình › Theo dõi */
      agt:[["",["agentchat","hoithoaiagent","huanluyenagent",["ai","Trợ lý AI"]]]]};
    /* Chuyển sang web quản trị (kế toán, chính sách): đã có sẵn ở đó.
       Kho bill, Phiếu chi vận chuyển ở CẢ hai web (chị Hoa chốt 26/10): sale nhập bill, chị Thảo lập phiếu chi bên vận hành;
       kế toán xác nhận, xem ở quản trị › Thu chi. Web quản trị chỉ mở cho CEO và tài khoản có quyền kế toán (serve.ts). */
    /* Chị Hoa 29/10: bỏ Kho bill giao dịch, Phiếu chi vận chuyển, Nhập dữ liệu CRM khỏi menu vận hành (bill gửi ngay trong đơn,
       phiếu chi ghi ở quản trị › Sổ chi phí, nhập CRM chỉ làm một lần). */
    const DROP=["gc_tq","gc_kh","gc_don","gc_sx","gc_cn","cr_giagc","quytac","quychuan","bc_tong","mh_no","mh_gianvl","bots","kho_qd","cr_bill","cr_s_bill","cr_vc","cr_s_vc","cr_im","cr_import","sx_kho","kho_ks"];
    USED=Object.values(S).flatMap(ids);
    const mkt=keep("mkt"),hr=keep("hr"),dt=keep("dt"),aiq=keep("aiq"),me=keep("me");
    if(mkt)mkt.zone="";if(hr)hr.zone="";
    /* Chị Hoa 29/10: Công việc đưa lên ngay dưới Tổng quan vận hành. */
    NEW=[mod("exec","home","Tổng quan vận hành","",S.exec,["exec"],DROP),
      mod("cv","task","Công việc","",S.cv,["cv","hq"],DROP), /* 04/11: các mục con hiện ở thanh bên như phân hệ khác (bỏ thanh tab trong trang) */
      mod("kd","bag","Kinh doanh","",S.kd,["b2c","b2blink","gc"],DROP),
      mkt,
      mod("sx","fac","Kho – Sản xuất","",S.sx,["sx","mhop"],DROP),
      hr,
      dt, // Đào tạo & onboarding (daotao.js, chị Hoa duyệt 02/11)
      mod("agt","spark","AI Agent","",S.agt,["agt"],DROP),
      mod("vcfg","gear","Cấu hình","",S.vcfg,[],DROP),
      aiq,me].filter(Boolean);
    /* Hai nhóm "Kho vật tư", "Sản xuất" đang gộp nhiều trang thành một dòng; bảng muốn thấy từng trang theo đường đi của hàng. */
    for(let i=PAGE_SETS.length-1;i>=0;i--)if(!PAGE_SETS[i].adm&&(PAGE_SETS[i].n==="Kho vật tư"||PAGE_SETS[i].n==="Sản xuất"))PAGE_SETS.splice(i,1);
  }
  /* Giữ lại (không hiện) các mục của web kia để chỗ khác còn tìm theo tên: modGroups tự ẩn mục không thuộc web đang mở. */
  MODULES.splice(0,MODULES.length,...NEW,...SRC.filter(m=>ADMH?!m.adm:m.adm));
}
/* Chị Hoa 14/12: Nhân sự xếp theo luồng (tuyển → hồ sơ → chấm công → phép, tạm ứng → hiệu suất → lương → thiết bị); Tổng quan nhân sự thành dòng riêng đầu tiên.
   Gọi trong modGroups (setup.js) vì nhiều file nạp sau vẫn thêm nhóm vào Nhân sự. Nhóm chưa có trong danh sách giữ ở cuối. */
function hrOrder(G){const ORD=["Tuyển dụng","Hồ sơ","Chấm công","Nghỉ phép & tạm ứng","Hiệu suất","Lương","Thiết bị – đồ dùng"],rk=g=>{const i=ORD.indexOf(g);return i<0?ORD.length:i};
  let top=[];G=G.map(([g,its])=>{if(g==="Hồ sơ"){top=its.filter(i=>i&&i[0]==="hr_tq");its=its.filter(i=>!(i&&i[0]==="hr_tq"))}return [g,its]}).filter(x=>x[1].length);
  G.sort((x,y)=>rk(x[0])-rk(y[0]));return top.length?[["",top]].concat(G):G}
