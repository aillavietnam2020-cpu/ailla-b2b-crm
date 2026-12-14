/* =====================================================================
   MENU VẬN HÀNH GỌN + TAB RIÊNG (chị Hoa duyệt bản mẫu 06/12/2026, https://claude.ai/artifact/9sMzJxP1HCb4Rkdt5qW4iW).
   Chạy SAU CÙNG (sau menubang.js, cskh.js, zalo.js… đã sắp và vá menu). Chỉ web vận hành.
   - Menu chính: Tổng quan vận hành · Công việc · AI Agent · Kết quả kinh doanh (mở tại chỗ: TikTok Shop, Shopee, Facebook,
     Kênh phân phối, Kênh OEM) · CRM ↗ · Marketing ↗ · Kho – Sản xuất ↗ · Nhân sự ↗ · phần còn lại giữ nguyên.
   - Dòng ↗ bấm vào mở tab trình duyệt mới (?tab=crm|mkt|sx|hr), tab đó chỉ có menu của phần đó.
     CRM = Kinh doanh cũ bỏ phần báo cáo kênh bán lẻ (còn CSKH, Kênh phân phối, Zalo, Kênh OEM).
   - Điện thoại (màn hẹp) không mở tab mới: các dòng đó mở như phân hệ thường.
   Quyền xem từng trang giữ nguyên: mục chỉ hiện khi người dùng có ít nhất một trang trong đó.
   ===================================================================== */
{
  const OPS=typeof HOST_MODE==="undefined"||HOST_MODE!=="admin";
  const kd=MODULES.find(m=>m.k==="kd"&&!m.adm);
  if(OPS&&kd){
    const TAB=(new URLSearchParams(location.search).get("tab")||"").toLowerCase();
    const NARROW=typeof matchMedia==="function"&&matchMedia("(max-width:760px)").matches;
    const KQ_ONLY=["bc_tiktok","bc_shopee","bc_fb","fb_sale"];/* fb_sale nằm chung dòng Facebook (PAGE_SETS) ở Kết quả kinh doanh */
    const KQ=[["bc_tiktok","TikTok Shop"],["bc_shopee","Shopee"],["bc_fb","Facebook"],["fb_sale","Hoạt động team Sale"],["cr_rpp","Kênh phân phối","cr_rp"],["cr_rpo","Kênh OEM","cr_rp"]];/* 06/12: hai dòng mở Dashboard quản trị, kênh bật sẵn */
    const get=k=>MODULES.find(m=>m.k===k&&!m.adm);
    /* CRM: Kinh doanh cũ, bỏ 3 trang báo cáo kênh bán lẻ (đã nằm ở Kết quả kinh doanh) */
    const crmG=()=>{let G=[];try{G=kd.groups()}catch(e){}
      return G.map(([g,its])=>[g==="Kênh bán lẻ"?"Sale kênh bán lẻ":g,its.filter(i=>i&&!KQ_ONLY.includes(i[0]))]).filter(g=>g[1].length)};
    const kqG=()=>{let G=[];try{G=kd.groups()}catch(e){}
      const all={};G.forEach(([,its])=>its.forEach(i=>{if(i&&!all[i[0]])all[i[0]]=i}));
      const L=KQ.map(([id,n,src])=>all[src||id]?[id,n].concat(all[src||id].slice(2)):null).filter(Boolean);
      return L.length?[["",L]]:[]};
    const TABN={kd:"CRM",mkt:"Marketing",sx:"Kho – Sản xuất",hr:"Nhân sự"},TABK={crm:"kd",mkt:"mkt",sx:"sx",hr:"hr"};
    const link=(k,extra)=>{const mo=get(k);if(!mo)return null;const q=Object.keys(TABK).find(t=>TABK[t]===k);
      return Object.assign({},mo,{n:TABN[k],zone:""},extra||{},NARROW?{}:{tabLink:location.pathname+"?tab="+q})};
    const rest=MODULES.filter(m=>m.adm||!["exec","cv","agt","kd","mkt","sx","hr"].includes(m.k));
    /* 13/12: điện thoại mở link có ?tab=sx… (từ máy tính, thông báo) thì vẫn đủ menu: điện thoại không dùng tab riêng */
    if(TAB&&TABK[TAB]&&!NARROW){
      /* Tab riêng: chỉ phân hệ đó (+ mục ẩn như Của tôi, Trợ lý AI; mục quản trị tự ẩn ở web vận hành) */
      const k=TABK[TAB],mo=get(k);
      if(mo){const one=Object.assign({},mo,{n:TABN[k],zone:""},k==="kd"?{ic:"users",groups:crmG}:{});
        window.VH_TAB_N=TABN[k];try{document.title=TABN[k]+" · Ailla"}catch(e){}
        MODULES.splice(0,MODULES.length,one,...MODULES.filter(m=>m!==mo&&(m.adm||m.hide)))}
    }else{
      const kq={k:"kq",ic:"chart",n:"Kết quả kinh doanh",zone:"",sub:"",groups:kqG};
      const L=[get("exec"),get("cv"),get("agt"),kq,link("kd",{ic:"users",groups:crmG}),(()=>{const x=link("mkt");if(x)delete x.tabLink;return x})()/* Marketing mở ngay trong tab đang dùng (chị Hoa 07/12) */,link("sx"),link("hr")].filter(Boolean);
      MODULES.splice(0,MODULES.length,...L,...rest);
    }
  }
}
