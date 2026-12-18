/* =====================================================================
   CHI PHÍ CHUNG CHO P&L CÔNG TY từ Sổ chi phí (fin.nkc), luật thuần để test được (tests/unit/chicalc.test.ts).
   Lấy: dòng của tháng, bổ vào "Chung", nhóm loại B (phòng ban) hoặc C (chi chung).
   Không lấy (P&L đã trừ ở lãi đóng góp từng kênh, lấy nữa là trừ hai lần): quảng cáo G01–G03, phí sàn G04,
   vận chuyển đơn G05, hoa hồng TikTok G06, cước xe NPP G09; dòng tự động ở Nhật ký chi (quảng cáo, lương nháp, vận chuyển) không nằm trong fin.nkc.
   Lương ghi thật trong sổ (G07, bổ "Chung") thì lấy: P&L không trừ lương ở chỗ nào khác.
   ===================================================================== */
const SC_PL_TRU=["G01","G02","G03","G04","G05","G06","G09"];
function scChungNkc(nkc,ym,loOf){
  return (nkc||[]).filter(x=>String(x.d||"").slice(0,7)===ym&&x.k==="Chung"&&!SC_PL_TRU.includes(x.g)&&/^[BC] - /.test(String(loOf(x.g)||""))&&x.st!=="Chờ duyệt")
    .reduce((t,x)=>t+(+x.t||0),0)}
/* =====================================================================
   QUY TẮC PHÂN BỔ CHI CHUNG (chị Huệ đặt ở Sổ chi phí › Quy tắc phân bổ, lưu fin.pbqt; tháng đã chốt dùng bản chốt fin.pbchot[tháng]).
   Mỗi quy tắc: {g: mã nhóm hoặc "*" (mặc định), cach: "giu" để ở chi chung | "dt" theo doanh thu thực các kênh ks | "tl" tỷ lệ tay tl{kênh:%}}.
   Kiểm soát (Kế toán trưởng 27/10): tổng sau chia = tổng trước chia; khoản chưa "Ổn" (cần rà, chờ duyệt) không đem chia;
   tỷ lệ cộng quá 100% thì không chia; tỷ lệ dưới 100% thì phần còn lại để ở chi chung; thiếu doanh thu kênh nào thì không chia theo doanh thu.
   ===================================================================== */
/* Nhiều shop (chị Hoa duyệt 10/12): Sổ chi phí ghi theo kênh, Shopee một cột, ô "Shop" (để trống = web chia theo doanh thu shop).
   Khoản cũ "Shopee Mall" / "Shopee thường" giữ nguyên trong sổ, khi đọc hiểu là kênh Shopee + shop Mall (aillavn) / VN1 (aillavn1). */
const SC_SHOP_CU={"Shopee Mall":"aillavn","Shopee thường":"aillavn1"};
const scKc=k=>SC_SHOP_CU[k]?"Shopee":k;
const scShopOf=x=>x?(x.shop||SC_SHOP_CU[x.k]||""):"";
const scKcRow=x=>x&&SC_SHOP_CU[x.k]?{...x,k:"Shopee",shop:x.shop||SC_SHOP_CU[x.k]}:x;
const SC_KCOT=["TikTok","Shopee","Facebook","NPP","Gia công","Sản xuất","Chung","Chờ xác định","Không tính"];
const SC_KMAP=[[/tiktok/i,"TikTok"],[/shopee|aillavn/i,"Shopee"],[/facebook|pancake/i,"Facebook"],[/b2b|đại lý|npp|phân phối/i,"NPP"],[/gia công|oem/i,"Gia công"]];
/* Tên kênh ở bảng lương / Kênh bán & phí ("TikTok Shop", "Facebook / Pancake"…) → cột kênh của Sổ chi phí; không nhận ra thì "". */
function scKenhChuan(k){const s=String(k||"");if(SC_SHOP_CU[s])return "Shopee";if(SC_KCOT.includes(s))return s;const m=SC_KMAP.find(x=>x[0].test(s));return m?m[1]:""}
function scChiaChung(rows,rules,DT){
  const out={kenh:{},con:[],truoc:0,sau:0,loi:[]},R=(rules||[]).filter(z=>z&&z.on!==false),dt=DT||{};
  const add=(k,g,v)=>{if(!v)return;const o=out.kenh[k]||(out.kenh[k]={});o[g]=(o[g]||0)+v};
  const by={};(rows||[]).forEach(x=>{const t=+x.t||0;out.truoc+=t;if(x.st&&x.st!=="Ổn"){out.con.push({g:x.g,t,why:"chưa đủ căn cứ ("+x.st+")"});return}by[x.g]=(by[x.g]||0)+t});
  Object.keys(by).sort().forEach(g=>{const t=by[g],r=R.find(z=>z.g===g)||R.find(z=>z.g==="*");
    if(!r||!r.cach||r.cach==="giu"){out.con.push({g,t,why:"giữ ở chi chung"});return}
    const w={};
    if(r.cach==="tl"){const tl={};Object.entries(r.tl||{}).forEach(([k,p])=>{const c=scKc(k);tl[c]=(tl[c]||0)+(+p||0)});const E=Object.entries(tl).filter(e=>+e[1]>0),s=E.reduce((a,e)=>a+ +e[1],0);
      if(s>100.0001){out.loi.push(g+": tỷ lệ cộng "+s+"%, quá 100%");out.con.push({g,t,why:"tỷ lệ cộng quá 100%"});return}
      if(!E.length){out.con.push({g,t,why:"chưa đặt tỷ lệ"});return}E.forEach(([k,p])=>w[k]=+p/100)}
    else if(r.cach==="dt"){const ks=[...new Set((r.ks||[]).map(scKc))],miss=ks.filter(k=>dt[k]==null),s=ks.reduce((a,k)=>a+(+dt[k]||0),0);
      if(!ks.length||miss.length||!s){out.loi.push(g+": chưa có doanh thu thực "+(miss.join(", ")||"các kênh nhận"));out.con.push({g,t,why:"thiếu doanh thu "+(miss.join(", ")||"")});return}
      ks.forEach(k=>{if(+dt[k]>0)w[k]=+dt[k]/s})}
    else{out.con.push({g,t,why:"cách chia không rõ"});return}
    const ks=Object.keys(w),sw=ks.reduce((a,k)=>a+w[k],0);let used=0;
    ks.forEach(k=>{const v=Math.round(t*w[k]);add(k,g,v);used+=v});
    const du=t-used;
    if(Math.abs(sw-1)<1e-9){if(du){const big=ks.slice().sort((a,b)=>w[b]-w[a])[0];add(big,g,du)}}
    else if(du)out.con.push({g,t:du,why:"phần để lại chi chung"})});
  out.sau=Object.values(out.kenh).reduce((a,o)=>a+Object.values(o).reduce((b,v)=>b+v,0),0)+out.con.reduce((a,x)=>a+x.t,0);
  return out}
/* =====================================================================
   PHÍ VẬN HÀNH TIKTOK (bên Nguyễn Thế Hoàng) THEO HỢP ĐỒNG (chị Hoa 28/10), tính trên doanh thu đối soát của tháng:
   - Phí cố định luôn là 12,5 triệu/tháng.
   - Thưởng trên doanh thu khi (quảng cáo + hoa hồng affiliate) dưới 30% doanh thu: doanh thu 800 triệu – 2 tỷ thưởng 2%,
     trên 2 tỷ thưởng 3%; dưới 800 triệu không thưởng.
   ===================================================================== */
const SC_HD_TT={coDinh:12500000,nguong:800000000,tran:2000000000,ptTren:0.03,thuong:0.02,max:0.30};
function scPhiVanHanhTT(dt,ads,aff,H){H=H||SC_HD_TT;dt=+dt||0;const tl=dt?((+ads||0)+(+aff||0))/dt:null;
  const muc=dt>H.tran?H.ptTren:dt>=H.nguong?H.thuong:0,du=muc>0&&tl!=null&&tl<H.max,thuong=du?Math.round(dt*muc):0;
  return {dt,tl,phi:H.coDinh,muc,thuong,duThuong:du,tong:H.coDinh+thuong}}
