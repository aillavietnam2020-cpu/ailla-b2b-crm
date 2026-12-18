/* =====================================================================
   DOANH THU THỰC: MỘT CHỖ TÍNH CHO MỌI TRANG (chị Hoa chốt 26/10/2026). Luật ở dtcalc.js.
   - Facebook: đơn giao thành công theo ngày tạo đơn, lấy từ Pancake (blob fb_sale_days, cập nhật mỗi sáng).
     Ghi đè vào DAYD.fb để mọi trang cộng cột [5] ra cùng một số. Trước đây DAYD.fb là Sheet tải lên khoảng 26/9:
     các ngày 26–29/9 còn 0 vì đơn chưa giao xong, ngày 30/9 bù bằng số ước (adsday.js) nên hai web lệch nhau.
   - TikTok, Shopee: như tqRevB2C (tqgop.js). Kênh phân phối, Kênh OEM: đơn đã xuất kho / đã giao trên CRM theo ngày xuất (b2bpl.js).
   - Số đã chốt (từ ngày 10 tháng sau) lưu ở máy chủ (/api/hub/dieuhanh/doanhthu), trang nào cũng lấy số đó cho tháng đã chốt.
   - Trang Đối chiếu doanh thu (dt_dc): số web, số file nguồn, số kế toán nhập tay, chênh lệch, xem từng ngày / từng đơn.
   Nạp sau tqgop.js, b2bpl.js, fbpl.js, tiktok.js và trước menubang.js.
   ===================================================================== */
const DTS={rows:{},rowsAt:0,busy:false,err:"",live:0,fbFor:null,fbAt:"",fbMine:{},fbDay:{},fbGoc:{},mine:new WeakSet(),auto:{},inAuto:false,tsb:false};
const dtToday=()=>iso(new Date());
const dtOk=()=>typeof dhOk==="function"&&!!dhOk();
const DT_PAGES=["exec","pl","bc_tong","muctieu","dt_dc","bc_tiktok","bc_shopee","bc_fb","bc_b2b","bc_gc","so_cp"];
const dtRe=()=>{if(DT_PAGES.includes(PAGE)&&!(typeof svTyping==="function"&&svTyping()))renderMain()};
const dtYmVN=ym=>ym.slice(5,7)+"/"+ym.slice(0,4);
const DT_ROWK={tts:"tts",spe:"spe",fb:"fb",B2B:"b2b",GIA_CONG:"gc"};

/* ---------- Số đã chốt và số kế toán (máy chủ) ---------- */
function dtLoadRows(force){
  if(!dtOk()||DTS.busy||(!force&&DTS.rowsAt&&Date.now()-DTS.rowsAt<600000))return;DTS.busy=true;
  svApi("/api/hub/dieuhanh/doanhthu?from=2026-01&to=2030-12").then(r=>{const o={};(r||[]).forEach(x=>{(o[x.ym]=o[x.ym]||{})[x.channel]=x});DTS.rows=o;DTS.err=""})
    .catch(e=>{DTS.err=e.message}).finally(()=>{DTS.rowsAt=Date.now();DTS.busy=false;dtRe()})}
function dtSnap(ym,ch){const x=DTS.rows[ym]&&DTS.rows[ym][ch];if(!x||!x.closed_at||x.web_amount==null)return null;let d={};try{d=JSON.parse(x.web_json||"null")||{}}catch(e){}
  return {...d,dt:+x.web_amount,don:x.web_orders==null?d.don:+x.web_orders,closedAt:x.closed_at}}
/* Số đã chốt của cả kỳ (chỉ khi kỳ gồm trọn các tháng và tháng nào cũng đã chốt). */
function dtFrozen(ch,from,to){
  const ms=tqMonths(from,to),t=dtToday();if(!ms.length||!ms.every(k=>fullMonth(k,from,to)&&dtTrangThai(k,t)==="chot"))return null;
  const S=ms.map(k=>dtSnap(k,ch));if(S.some(s=>!s))return null;
  const f=k=>S.some(s=>s[k]!=null)?S.reduce((a,s)=>a+(+s[k]||0),0):null;
  return {dt:f("dt"),don:f("don"),gv:f("gv"),phi:f("phi"),ads:f("ads"),khac:f("khac"),lai:f("lai"),src:S.map(s=>s.src).filter(Boolean)[0]||"",frozen:true,closedAt:S[S.length-1].closedAt,ms}}

/* ---------- Facebook: đơn giao thành công từ Pancake ghi đè DAYD.fb ---------- */
function dtSyncFb(){
  if(typeof FBS==="undefined"||typeof DAYD==="undefined"||!DAYD)return;
  if(typeof fbsLoad==="function")fbsLoad();
  const F=FBS.raw&&FBS.raw.days;if(!F)return;DAYD.fb=DAYD.fb||{};
  if(DTS.fbFor!==DAYD){DTS.fbFor=DAYD;DTS.fbGoc={};DTS.fbAt=""}
  if(DTS.fbAt!==FBS.raw.at){DTS.fbAt=FBS.raw.at;DTS.fbMine={};DTS.fbDay={}}
  for(const k in F){const cur=DAYD.fb[k];if(cur&&cur===DTS.fbMine[k])continue;
    const a=DTS.fbDay[k]||(DTS.fbDay[k]=dtFbNgay(F[k],k)),est=typeof ADF!=="undefined"&&ADF.mgFb&&ADF.mgFb.has(k);
    if(cur&&!est&&!DTS.mine.has(cur)&&!DTS.fbGoc[k])DTS.fbGoc[k]=cur.slice();
    const g=DTS.fbGoc[k],ratio=g&&g[5]>0&&g[7]>0?g[7]/g[5]:(typeof ADF_GV!=="undefined"?ADF_GV:0.156);
    const row=[a.tao,Math.max(0,a.tao-a.huy),a.huy,a.hoan,a.giao,a.dtGiao,a.dt,Math.round(a.dtGiao*ratio),cur?+cur[8]||0:0,cur?+cur[9]||0:0];
    DAYD.fb[k]=row;DTS.fbMine[k]=row;DTS.mine.add(row)}}
/* Đơn Facebook đang giao trong khoảng ngày (doanh thu, số đơn). */
function dtFbDang(from,to){dtSyncFb();let v=0,n=0;for(const k in DTS.fbDay)if(k>=from&&k<=to){const a=DTS.fbDay[k];v+=a.dang;n+=Math.max(0,a.tao-a.huy-a.giao-a.hoan)}return {v,n}}
{const _r=rSum;rSum=function(src){if(src==="fb")try{dtSyncFb()}catch(e){}return _r.apply(this,arguments)}}
if(typeof adfMergeDays==="function"){const _m=adfMergeDays;adfMergeDays=function(){const x=_m.apply(this,arguments);try{dtSyncFb()}catch(e){}return x}}
if(typeof fbsLoad==="function"){const _l=fbsLoad;fbsLoad=async function(){const a=FBS.raw&&FBS.raw.at,x=await _l.apply(this,arguments);if((FBS.raw&&FBS.raw.at)!==a){dtSyncFb();dtRe()}return x}}
/* P&L Facebook (quản trị): ô doanh thu cùng số với các trang khác trên cùng các ngày Sheet có chi phí. */
if(typeof fbdCost==="function"){const _c=fbdCost;fbdCost=function(days){const o=_c.apply(this,arguments);try{dtSyncFb();const R=FBC.raw&&FBC.raw.days;if(R&&o.n){let d=0;days.forEach(k=>{if(R[k])d+=R[k].web?+R[k].g[1]||0:+((DAYD.fb||{})[k]||[])[5]||0});/* ngày web tự tính (fbv2.js fbmMerge): tiền hàng đúng rổ đơn đã gửi có giá vốn, giữ nguyên */o.gop+=d-o.dt;o.dt=d}}catch(e){}return o}}

/* ---------- Nhãn chốt + số đã chốt áp vào từng dòng kênh ---------- */
function dtEnsure(){dtLoadRows();
  /* Giá vốn Facebook theo Sheet Pancake (fbvGvCa) cần FBC.raw: tải một lần rồi vẽ lại, để Lãi lỗ / Tổng quan không rơi về cột giá vốn đơn chốt còn thiếu. */
  if(!DTS.fbc&&typeof fbcLoad==="function"&&typeof FBC!=="undefined"&&!FBC.raw){DTS.fbc=true;Promise.resolve(fbcLoad()).then(()=>{if(FBC.raw)dtRe()}).catch(()=>{})}
  /* Quảng cáo Facebook theo ngày (ads_fb) chỉ có khi đã tải và gộp vào DAYD.ads: mở thẳng Lãi lỗ / So sánh kênh mà chưa qua trang Facebook thì quảng cáo bằng 0, lãi bị đội. */
  if(!DTS.adf&&typeof adfLoad==="function"&&typeof ADF!=="undefined"){DTS.adf=true;Promise.resolve(ADF.raw||adfLoad()).then(()=>{try{adfMergeDays()}catch(e){}dtRe()}).catch(()=>{DTS.adf=false})}if(!DTS.tsb&&typeof TSB!=="undefined"&&!TSB.months&&typeof tsbLoadMonths==="function"){DTS.tsb=true;Promise.resolve(tsbLoadMonths()).then(dtRe).catch(()=>{})}}
/* Lý do kênh sàn chưa tự chốt được tháng ym (dtChuaDuThang): Shopee xét từng shop, TikTok một báo cáo. Kênh khác: []. */
function dtChuaDu(ch,ym){try{
  if(ch==="spe"){if(typeof SPE==="undefined"||!SPE.sums)return ["báo cáo Shopee đang tải"];const sh=typeof speShopsAll==="function"?speShopsAll():[...new Set(SPE.sums.map(x=>x.shop))];
    return dtChuaDuThang(sh.map(x=>({ten:typeof speShopL==="function"?speShopL(x):"Shopee "+x,s:SPE.sums.find(z=>z.ky===ym&&z.shop===x)||null})))}
  if(ch==="tts"){if(typeof TSB==="undefined"||!TSB.sum)return ["báo cáo TikTok đang tải"];const s=TSB.sum[ym];return dtChuaDuThang([{ten:"TikTok",s:s&&s.dt?s:null}])}}catch(e){}
  return []}
function dtLabel(r,ch,from,to){
  if(!r||r._dt)return r;r._dt=1;const t=dtToday(),ms=tqMonths(from,to);if(ms.length!==1)return r;
  const ym=ms[0],st=dtTrangThai(ym,t);r.chot=st;r.ym=ym;
  if(st==="chot"&&!fullMonth(ym,from,to))r.nhan="một phần tháng đã chốt, số tính theo ngày";
  else if(st==="chot"){const ly=r.frozen?[]:dtChuaDu(ch,ym);r.nhan=r.frozen?dtNhan(ym,t):ly.length?"dự kiến, chưa chốt: "+ly.join("; "):!DTS.rowsAt?"đã qua ngày chốt, đang tải số chốt":r.dt>0&&!r.tam&&!r.thieu?"đã qua ngày chốt, đang lưu số chốt":"đã qua ngày chốt, chưa đủ số để chốt"}
  else{r.dk=ch==="fb"&&r.dt!=null?dtDuKien(r.dt,r.dangDt||0,DT_HOAN_FB):r.dt;r.nhan=dtNhan(ym,t)+(ch==="fb"&&r.dangDt?` · dự kiến ${tr(r.dk)} khi ${nf(r.dang)} đơn đang giao có kết quả (hoàn dự kiến ${Math.round(DT_HOAN_FB*100)}%)`:"")}
  r.src=r.nhan+(r.src?" · "+r.src:"");return r}
/* Facebook tháng chưa chốt: doanh thu thực chỉ là đơn đã giao, còn quảng cáo là cả tháng (gồm đơn đang giao) → lãi lệch rổ, âm giả (chị Hoa 06/11).
   Quảng cáo trên P&L / Tổng quan lấy phần của rổ đơn đã giao = quảng cáo cả tháng × đã giao / doanh thu dự kiến (cùng tỷ lệ quảng cáo / doanh thu
   dự kiến của trang Facebook), giữ số cả tháng ở adsCa cho Sổ chi phí (execNums C.adsFB). Hết tháng chốt thì về số thật. */
function dtFbCungRo(f){if(!f||f.dk==null||f.chot==="chot"||!(f.dt>0)||!(f.dk>f.dt)||!(f.ads>0)||f.lai==null||f._ro)return;f._ro=1;
  const k=f.dt/f.dk,ad=f.ads*k;f.adsCa=f.ads;f.lai+=f.ads-ad;f.ads=ad;
  f.src=`quảng cáo tạm tính phần của đơn đã giao ${tr(ad)} (cả tháng ${tr(f.adsCa)} gồm đơn đang giao, doanh thu dự kiến ${tr(f.dk)}) · `+(f.src||"")}
{const _t=tqRevB2C;tqRevB2C=function(N,from,to){const out=_t.apply(this,arguments);if(DTS.live||!dtOk())return out;dtEnsure();
  try{if(out.fb&&out.fb.dt!=null){const d=dtFbDang(from,to);out.fb.dang=d.n;out.fb.dangDt=d.v}
    ["tts","fb","spe"].forEach(k=>{let f=dtFrozen(k,from,to);
      /* CEO 13/12: số chốt giữ doanh thu, phí, quảng cáo; giá vốn luôn theo giá thành hiện tại (tỷ lệ giá vốn/doanh thu đang tính × doanh thu chốt) */
      /* chỉ từ T10/2026 (tháng đầu có giá thành web); tháng trước giữ nguyên số chốt */
      const lv=out[k]||{};if(f&&from>="2026-10-01"&&lv.gv!=null&&lv.dt>0&&f.dt!=null){const gv=f.dt*lv.gv/lv.dt;f={...f,gv,lai:f.lai==null?null:f.lai+(+f.gv||0)-gv}}
      if(f)out[k]={...out[k],...f,src:f.src,tam:false,dang:0,dangDt:0};dtLabel(out[k],k,from,to)});
    dtFbCungRo(out.fb)}catch(e){}
  return out}}
if(typeof b2bChannel==="function"){const _b=b2bChannel;b2bChannel=function(ch){const X=_b.apply(this,arguments);if(!X||DTS.live||!dtOk())return X;
  const f=dtFrozen(ch==="GIA_CONG"?"gc":"b2b",PERIOD.from,PERIOD.to);if(!f)return X;const d=f.dt-(+X.net||0);return {...X,has:true,net:f.dt,orders:f.don!=null?f.don:X.orders,gross:(+X.gross||0)+d,frozen:true}}}
/* Chi phí Sổ chi phí bổ thẳng về kênh (luật ở dtcalc.js): trừ vào lãi đóng góp kênh, ghi ở r.cpk. Không áp khi tính số chốt (số chốt chỉ giữ doanh thu, chi phí sổ luôn lấy theo sổ hiện tại). */
const DT_NKC_ROW={tts:"tts",fb:"fb",spe:"spe",B2B:"b2b",GIA_CONG:"gc"};
/* Tháng đã chạy khấu hao / phân bổ trên trang Tài sản: bỏ dòng khấu hao MISA của tháng đó (scChiDoiChieu, chỉ đối chiếu) và cộng dòng
   tsChiPhiThang(ym).dong (không ghi vào fin.nkc) — báo của chat Sổ chi phí 28/10. Ngày của dòng tài sản là cuối tháng, kéo về `to` nếu kỳ dừng giữa tháng. */
/* Các dòng Sổ chi phí của kỳ (đã bỏ dòng đối chiếu, tạm ứng; cộng khấu hao và phiếu vận chuyển). Trang P&L công ty dùng để liệt kê phiếu (11/12). */
function dtSoCpNkc(from,to){const f=typeof D==="function"&&D()&&D().fin;if(!f||!f.nkc)return null;
  let nkc=(typeof scChiDoiChieu==="function"?f.nkc.filter(x=>!scChiDoiChieu(x)):f.nkc).filter(x=>x.src!=="tamung"); /* tạm ứng lương: không phải chi phí thêm */
  if(typeof tsChiPhiThang==="function"){const ts=[];for(let ym=from.slice(0,7);ym<=to.slice(0,7);ym=plYmAdd(ym,1)){try{const r=tsChiPhiThang(ym);if(r&&r.chay)r.dong.forEach(x=>ts.push({...x,d:x.d>to?to:x.d}))}catch(e){}}if(ts.length)nkc=nkc.concat(ts)}
  return nkc.concat(dtVcRows(f.nkc,from,to))}
function dtSoCp(from,to){const nkc=dtSoCpNkc(from,to);if(!nkc)return null;
  return dtNkcKenh(nkc,from,to,g=>typeof scG==="function"?scG(g).lo:"")}
/* Phiếu chi vận chuyển cộng vào kênh như Sổ chi phí (scAuto, chat Sổ chi phí 29/10): kênh theo đơn được chở (scVcKenh) —
   r.skip ("ts" cước đơn tài sản vào nguyên giá, "trung" đã có trong chứng từ đơn mua) thì không tính; đơn mua → Sản xuất, đơn khách OEM → Kênh OEM,
   đơn bán khác → Kênh phân phối, còn lại "Chờ xác định" (không trừ kênh nào). Sổ đã có dòng G09 nạp từ MISA trong kỳ thì bỏ (tránh trừ hai lần), giống scAuto.
   Tự tải phiếu theo từng tháng vào DT_SHIP, không dùng SOCP.ship (đó là của kỳ trang Sổ chi phí, đổi theo PERIOD khi các hàm tạm đổi kỳ).
   Mỗi tháng / đơn OEM chỉ tải một lần, lỗi thì để rỗng: không gọi lại, tránh vẽ lại liên tục (chat P&L 29/10). */
const DT_SHIP={},DT_VCT={gc:0};
function dtShipMonth(ym){if(DT_SHIP[ym]!==undefined)return DT_SHIP[ym];DT_SHIP[ym]=null;const[y,m]=ym.split("-").map(Number),e=ym+"-"+String(new Date(y,m,0).getDate()).padStart(2,"0");
  svApi("/api/shipping-vouchers?from="+ym+"-01&to="+e).then(r=>{DT_SHIP[ym]=Array.isArray(r)?r:[]},()=>{DT_SHIP[ym]=[]}).then(()=>{DT_PBC_CLR();dtRe()});return null}
function dtVcRows(nkc,from,to){if(typeof scVcKenh!=="function"||typeof svApi!=="function")return [];
  if(typeof gcLoad==="function"&&typeof GC!=="undefined"&&!GC.orders&&!GC.busy&&!DT_VCT.gc){DT_VCT.gc=1;gcLoad().then(()=>{DT_PBC_CLR();dtRe()})}
  if((nkc||[]).some(y=>y.g==="G09"&&y.src!=="phieu"&&String(y.d||"").slice(0,10)>=from&&String(y.d||"").slice(0,10)<=to))return [];
  const R=[];for(let ym=from.slice(0,7);ym<=to.slice(0,7);ym=plYmAdd(ym,1))(dtShipMonth(ym)||[]).forEach(v=>{if(v.status!=="OK")return;const d=String(v.voucher_date||"").slice(0,10);if(d<from||d>to)return;
    let r;try{r=scVcKenh({id:v.id,or:v.order_refs||""})}catch(e){return}if(!r||r.skip)return;R.push({d,g:r.g,k:r.k,t:+v.amount||0,src:"vc"})});
  return R}
function dtTruSoCp(rows,from,to){const S=dtSoCp(from,to);if(!S)return;rows.forEach(r=>{const k=DT_NKC_ROW[r.k],v=k?S.v[k]:0;if(!v||r._cpk||r.dt==null)return;r._cpk=1;r.cpk=(r.cpk||0)+v;r.khac=(r.khac||0)+v;if(r.lai!=null)r.lai-=v;
  r.src=(r.src?r.src+" · ":"")+`đã trừ ${tr(v)} chi phí Sổ chi phí bổ về kênh (${S.n[k]} dòng)`})}
/* Lương làm riêng cho kênh (bảng lương đã chốt) trừ ở lãi đóng góp; chi chung được chia theo Quy tắc phân bổ ghi ở r.chia cho dòng Lãi sau phân bổ.
   Hàm scPLKenh (scphanbo.js, chat Sổ chi phí) chỉ tính theo tháng nên chỉ áp khi kỳ nằm trong một tháng. Nó tự gọi lại doanh thu: cờ DTS.inPB chặn vòng lặp. */
const DT_SC_K={tts:["TikTok"],spe:["Shopee","Shopee Mall","Shopee thường"],fb:["Facebook"],B2B:["NPP"],GIA_CONG:["Gia công"]};
/* scPLKenh nặng (tính lại doanh thu, chia chi chung) mà tqKenhRows gọi nhiều lần mỗi lần vẽ trang: nhớ kết quả 20 giây theo tháng (chị báo quản trị lag 28/10). */
const DT_PBC={},DT_PBC_CLR=()=>{for(const k in DT_PBC)delete DT_PBC[k]};
function dtPB(ym){if(DTS.inPB||typeof scPLKenh!=="function")return null;const c=DT_PBC[ym];if(c&&Date.now()-c.t<20000)return c.v;
  DTS.inPB=true;try{const v=scPLKenh(ym);DT_PBC[ym]={t:Date.now(),v};return v}catch(e){return null}finally{DTS.inPB=false}}
function dtTruLuong(rows,from,to){const ym=from.slice(0,7);if(to.slice(0,7)!==ym)return;const L=dtPB(ym);if(!L)return;
  rows.forEach(r=>{const ks=DT_SC_K[r.k];if(!ks||r._lg||r.dt==null)return;r._lg=1;const s=o=>ks.reduce((a,k)=>a+(+(o||{})[k]||0),0),lg=s(L.luong);
    r.chia=s(L.chia);if(lg){r.luong=lg;r.khac=(r.khac||0)+lg;if(r.lai!=null)r.lai-=lg;r.src=(r.src?r.src+" · ":"")+`đã trừ ${tr(lg)} lương làm riêng cho kênh (bảng lương đã chốt)`}})}
{const _k=tqKenhRows;tqKenhRows=function(){const rows=_k.apply(this,arguments);if(DTS.live)return rows;try{dtTruSoCp(rows,PERIOD.from,PERIOD.to)}catch(e){}try{dtTruLuong(rows,PERIOD.from,PERIOD.to)}catch(e){}if(!dtOk())return rows;
  try{rows.forEach(r=>{if(r.k==="B2B"||r.k==="GIA_CONG"){const X=b2bChannel(r.k);if(X&&X.frozen)r.frozen=true;dtLabel(r,DT_ROWK[r.k],PERIOD.from,PERIOD.to)}})}catch(e){}
  try{dtAutoChot()}catch(e){}return rows}}

/* ---------- Số đang tính (chưa áp số chốt) của một tháng, mọi kênh ---------- */
function dtLiveMonth(ym){DTS.live++;try{const R=plRange(ym),rows=plRowsFor(R.from,R.to),o={};rows.forEach(r=>{o[DT_ROWK[r.k]]=r});
    o._loading=rows.some(r=>r.src==="đang tải…");if(o.fb&&o.fb.dt!=null){const d=dtFbDang(R.from,R.to);o.fb={...o.fb,dang:d.n,dangDt:d.v}}return o}
  finally{DTS.live--}}
/* Số trang hiện cho một tháng (đã áp số chốt + nhãn). */
function dtShownMonth(ym){const R=plRange(ym),rows=plRowsFor(R.from,R.to),o={};rows.forEach(r=>{o[DT_ROWK[r.k]]=r});return o}
/* Tới ngày 10 tháng sau: lưu số web các kênh đã đủ số (không lưu số trống, 0, số tạm tính hay báo cáo chưa phủ đủ tháng). */
function dtAutoChot(){
  if(DTS.inAuto||!dtOk()||!DTS.rowsAt||DTS.err)return;const t=dtToday();
  if(typeof TSB!=="undefined"&&!Array.isArray(TSB.months))return;if(typeof FBS!=="undefined"&&!FBS.raw)return;
  DTS.inAuto=true;
  /* Chốt ngày 10 = số hết ngày 9 (chị Hoa 14/11): máy chủ kéo lại số Facebook / Poscake lúc 7h sáng ngày 10, nên ngày 10 chỉ tự chốt từ 8h giờ Việt Nam. */
  const hVn=(new Date().getUTCHours()+7)%24;
  try{for(let ym=DT_TU;dtTrangThai(ym,t)==="chot";ym=plYmAdd(ym,1)){if(DTS.auto[ym])continue;if(typeof dtNgayChot==="function"&&dtNgayChot(ym)===t&&hVn<8)continue;
      const need=["tts","spe","fb","b2b","gc"].filter(ch=>!dtSnap(ym,ch));if(!need.length){DTS.auto[ym]=1;continue}
      const L=dtLiveMonth(ym);if(L._loading||need.some(ch=>dtChuaDu(ch,ym).some(x=>/đang tải/.test(x))))continue;
      const rows=need.map(ch=>{const r=L[ch];return r&&dtCanChot(ym,t,null,r.dt)&&!r.tam&&!r.thieu&&!dtChuaDu(ch,ym).length?{channel:ch,amount:Math.round(r.dt),orders:r.don==null?null:Math.round(+r.don||0),data:{dt:r.dt,don:r.don,gv:r.gv,phi:r.phi,ads:r.ads,khac:r.khac,lai:r.lai,src:r.src}}:null}).filter(Boolean);
      DTS.auto[ym]=1;if(!rows.length)continue;
      svApi("/api/hub/dieuhanh/doanhthu/chot",{method:"POST",body:JSON.stringify({ym,rows})}).then(()=>dtLoadRows(true)).catch(e=>{DTS.auto[ym]=0;console.warn("chốt doanh thu",ym,e.message)})}}
  finally{DTS.inAuto=false}}

/* ---------- Dòng doanh thu thực trên đầu trang từng kênh (hai web) ---------- */
[["bc_tiktok","tts"],["bc_shopee","spe"],["bc_fb","fb"],["bc_b2b","B2B"],["bc_gc","GIA_CONG"]].forEach(([id,k])=>{const _p=PAGES[id];if(typeof _p!=="function")return;
  PAGES[id]=function(m){const x=_p.apply(this,arguments);try{if(dtOk()){if(typeof b2bLoad==="function")b2bLoad();const r=tqKenhRows().find(z=>z.k===k),ph=m.querySelector(".ph");
    if(r&&ph&&!m.querySelector(".dt-ban"))ph.insertAdjacentHTML("afterend",`<div class="note dt-ban" style="margin-bottom:10px"><b>Doanh thu thực ${esc(pLabel())}: ${r.dt==null?"chưa có số":tr(r.dt)}</b>${r.chot?" "+pill(r.chot==="chot"&&r.frozen?"đã chốt":"chưa chốt",r.chot==="chot"&&r.frozen?"grn":"amb"):""}<br><small class="hint">${esc(r.src||"")} · cùng số với Tổng quan công ty, P&L, So sánh kênh và Đối chiếu doanh thu.</small></div>`)}}catch(e){}return x}});

/* ---------- Trang Đối chiếu doanh thu (quản trị › Điều hành CEO) ---------- */
const DTD={ym:"",open:"",orders:{},busy:{}};
function dtFile(ch,ym){
  const days=(o,i)=>{let v=0,n=0;for(const k in o||{})if(k.slice(0,7)===ym){v+=+o[k][i]||0;n++}return n?v:null};
  if(ch==="tts"){const s=(typeof TSB!=="undefined"&&TSB.sum||{})[ym];return s&&s.dt?{v:s.dt,n:"Báo cáo quyết toán TikTok "+(s.den?"đến ngày "+dtVN(s.den):"cả tháng")}:{v:null,n:"chưa tải báo cáo quyết toán TikTok"}}
  if(ch==="fb"){const s=typeof FDS!=="undefined"&&FDS.m&&FDS.m[ym];if(s&&s.dt>0)return {v:s.dt,n:`Đối soát tiền về SPX/Best (${nf(s.don)} đơn đã về tiền)`};const R=typeof FBC!=="undefined"&&FBC.raw&&FBC.raw.days;if(!R)return {v:null,n:"Sheet Pancake đang tải…"};let v=0,n=0,last="";for(const k in R)if(k.slice(0,7)===ym){v+=+R[k].g[1]||0;n++;if(k>last)last=k}
    return n?{v,n:`Sheet Pancake (đơn giao thành công) cập nhật ${FBC.raw.at?dtVN(FBC.raw.at.slice(0,10)):""}, có đến ngày ${dtVN(last)}`}:{v:null,n:"Sheet Pancake chưa có tháng này"}}
  if(ch==="spe"){const v=days(DAYD.spe,0);return v==null?{v:null,n:"chưa tải báo cáo Shopee"}:{v,n:"File Shopee đã tải lên"}}
  if(ch==="cskh")return {v:null,n:"mảng chưa chạy"};
  return {v:null,n:"CRM là nguồn, không có file riêng"}}
function dtKt(ym,ch){const x=DTS.rows[ym]&&DTS.rows[ym][ch];return x&&x.kt_amount!=null?{v:+x.kt_amount,note:x.kt_note||"",at:x.kt_at}:null}
const dtMoney=v=>v==null?`<span class="hint">—</span>`:`<span class="${v<0?"t-red":""}">${nf(v)}</span>`;
const dtDiff=(a,b)=>{const d=dtLech(a,b);if(d==null)return `<span class="hint">—</span>`;const big=Math.abs(d)>Math.max(1e6,Math.abs(b||0)*0.01);return `<b class="${big?"t-red":""}">${d>0?"+":""}${nf(d)}</b>`};
function dtChiTiet(ch,ym){
  const vn=dtVN,end=plYmEnd(ym);
  if(ch==="fb"){dtSyncFb();const R=(typeof FBC!=="undefined"&&FBC.raw&&FBC.raw.days)||{},ks=[];for(let d=pdate(ym+"-01");iso(d)<=end;d=addD(d,1))ks.push(iso(d));
    let s=[0,0,0,0];const body=ks.map(k=>{const w=((DAYD.fb||{})[k]||[])[5],a=DTS.fbDay[k],sh=R[k]?+R[k].g[1]:null,g=DTS.fbGoc[k]?DTS.fbGoc[k][5]:null;if(w==null&&sh==null)return "";s[0]+=+w||0;s[1]+=+sh||0;s[2]+=a?a.dang:0;s[3]+=a?a.giao:0;
      return `<tr><td>${vn(k)}</td><td class="n">${dtMoney(w)}</td><td class="n">${a?nf(a.giao):"—"}</td><td class="n">${a?dtMoney(a.dang):"—"}</td><td class="n">${dtMoney(sh)}</td><td class="n">${dtDiff(w,sh)}</td><td class="n hint">${g==null?"—":nf(g)}</td></tr>`}).join("");
    return `<div class="tbl"><table><thead><tr><th>Ngày tạo đơn</th><th class="n">Số web: giao thành công (Pancake)</th><th class="n">Đơn giao TC</th><th class="n">Đang giao</th><th class="n">Sheet Pancake</th><th class="n">Web − Sheet</th><th class="n">Sheet cũ (tải ~26/9)</th></tr></thead><tbody>${body}
      <tr class="tot"><td>Cộng</td><td class="n">${nf(s[0])}</td><td class="n">${nf(s[3])}</td><td class="n">${nf(s[2])}</td><td class="n">${nf(s[1])}</td><td class="n">${dtDiff(s[0],s[1])}</td><td></td></tr></tbody></table></div>
      <p class="hint pad">Số web = đơn giao thành công theo ngày tạo đơn, Pancake cập nhật mỗi sáng${FBS.raw&&FBS.raw.at?" (lần gần nhất "+vn(FBS.raw.at.slice(0,10))+")":""}. Sheet Pancake chỉ cập nhật khi tải lên nên các ngày gần đây thấp hơn. "Sheet cũ" là số trước đây các trang cộng.</p>`}
  if(ch==="tts"){const s=(typeof TSB!=="undefined"&&TSB.sum||{})[ym];if(!s||!s.days)return `<p class="hint pad">${s?"Báo cáo tháng này không có số theo ngày.":"Chưa tải báo cáo quyết toán TikTok tháng này (Kênh bán hàng › TikTok Shop › Tải file tháng)."}</p>`;
    const ks=Object.keys(s.days).sort();let a=0,b=0;const body=ks.map(k=>{const x=s.days[k];a+=+x[0]||0;b+=+x[1]||0;return `<tr><td>${vn(k)}</td><td class="n">${nf(x[0])}</td><td class="n">${nf(x[1])}</td></tr>`}).join("");
    return `<div class="tbl"><table><thead><tr><th>Ngày</th><th class="n">Doanh thu thuần (báo cáo)</th><th class="n">Đơn</th></tr></thead><tbody>${body}<tr class="tot"><td>Cộng</td><td class="n">${nf(a)}</td><td class="n">${nf(b)}</td></tr></tbody></table></div>`}
  if(ch==="spe"){const D0=DAYD.spe||{},ks=Object.keys(D0).filter(k=>k.slice(0,7)===ym).sort();if(!ks.length)return `<p class="hint pad">Chưa tải báo cáo Shopee tháng này.</p>`;
    return `<div class="tbl"><table><thead><tr><th>Ngày</th><th class="n">Doanh thu (file Shopee)</th><th class="n">Đơn</th></tr></thead><tbody>${ks.map(k=>`<tr><td>${vn(k)}</td><td class="n">${nf(D0[k][0])}</td><td class="n">${nf(D0[k][4])}</td></tr>`).join("")}</tbody></table></div>`}
  if(ch==="b2b"||ch==="gc"){const c=ch==="b2b"?"B2B":"GIA_CONG",key=ym+"|"+c,L=DTD.orders[key];
    if(L===undefined){if(!DTD.busy[key]){DTD.busy[key]=1;svApi(`/api/hub/dieuhanh/doanhthu/b2b-orders?ym=${ym}&channel=${c}`).then(r=>{DTD.orders[key]=r||[]}).catch(e=>{DTD.orders[key]={err:e.message}}).finally(()=>{DTD.busy[key]=0;if(PAGE==="dt_dc")renderMain()})}return `<p class="hint pad">Đang tải đơn…</p>`}
    if(L.err)return `<div class="note red">${esc(L.err)}</div>`;if(!L.length)return `<p class="hint pad">Không có đơn xuất kho trong tháng.</p>`;
    return `<div class="tbl"><table><thead><tr><th>Mã đơn</th><th>Ngày xuất kho</th><th>Ngày đơn</th><th>Khách</th><th class="n">Doanh thu (sau chiết khấu, trừ thưởng)</th></tr></thead><tbody>${L.map(o=>`<tr><td>${esc(o.order_no)}</td><td>${vn(String(o.ship_day||"").slice(0,10))}</td><td>${vn(String(o.order_date).slice(0,10))}</td><td>${esc(o.customer)}</td><td class="n">${nf(o.revenue)}</td></tr>`).join("")}
      <tr class="tot"><td colspan="3">Cộng ${nf(L.length)} đơn</td><td class="n">${nf(L.reduce((a,o)=>a+(+o.revenue||0),0))}</td></tr></tbody></table></div>`}
  return `<p class="hint pad">Mảng CSKH cũ chưa chạy nên chưa có số.</p>`}
/* Nhiều shop (chị Hoa duyệt 10/12): dưới TikTok, Shopee có từ 2 shop thì mỗi shop một dòng để thấy shop nào chưa nạp báo cáo. Số MISA vẫn nhập một số cho cả kênh. */
function dtShopRows(ch,ym,dt,don){if((ch!=="tts"&&ch!=="spe")||dt==null||typeof tqShopSplit!=="function")return "";
  const R=plRange(ym),X=tqShopSplit({k:ch,dt,don},R.from,R.to);if(!X)return "";
  return X.map(x=>`<tr class="kvs"><td class="kvs-n">${esc(x.n)}</td><td style="white-space:nowrap">${x.co?pill("đủ báo cáo","grn"):pill("chưa có báo cáo","gry")}</td><td class="n">${x.co?nf(Math.round(x.dt)):`<span class="hint">—</span>`}</td><td class="n">${x.don?nf(Math.round(x.don)):`<span class="hint">—</span>`}</td><td></td><td></td><td></td></tr>`).join("")}
function pDtDoiChieu(m){
  if(!dtOk()){m.innerHTML=H("Đối chiếu doanh thu","")+`<div class="note">Trang này chỉ dành cho CEO và kế toán.</div>`;return}
  dtEnsure();if(typeof dhLoad==="function")dhLoad();if(typeof fbcLoad==="function")fbcLoad();if(typeof adfLoad==="function"){adfLoad();adfMergeDays()}if(typeof tsbLoadAll==="function")tsbLoadAll();
  const t=dtToday(),cur=t.slice(0,7),pk=PERIOD.from+"|"+PERIOD.to;
  /* Tháng theo ô chọn thời gian (tháng của ngày cuối kỳ); bấm nút tháng trên trang thì giữ tháng đó tới khi đổi kỳ. */
  if(DTD.pk!==pk){DTD.pk=pk;DTD.ym="";DTD.open=""}
  const ym=plYmNow(),st=dtTrangThai(ym,t);if(typeof bcLoad==="function")bcLoad(ym);
  const S=dtShownMonth(ym),L=dtLiveMonth(ym),ceo=typeof isCeo==="function"&&isCeo();
  /* chị Hoa 07/12: tháng theo ô thời gian trên thanh trên cùng, không có nút chọn tháng riêng */
  /* 10/12 CEO: bỏ dòng tab tháng, trùng ô thời gian */
  /* Chị Hoa 18/11 duyệt demo: bảng gọn (Kênh · Doanh thu web · Số đơn · Số kế toán MISA · Lệch), bấm dòng mở cửa sổ chi tiết
     (số web + Chốt lại, so file nguồn, nhập số kế toán, file Drive, từng ngày/từng đơn). */
  const tot={w:0,k:0,hasK:false};
  const body=DT_KENH.map(([ch,n])=>{const K=dtKt(ym,ch),snap=dtSnap(ym,ch),r0=S[ch]||{dt:null},r=r0.dt==null&&snap?{...r0,dt:snap.dt,don:snap.don}:r0,l=L[ch]||{};/* kênh CRM tải chậm: tạm hiện số đã chốt */
    if(r.dt!=null)tot.w+=+r.dt||0;if(K){tot.k+=K.v;tot.hasK=true}
    /* 10/12: so cả quảng cáo, lãi (file nạp lại sau lúc chốt làm đổi quảng cáo mà doanh thu giữ nguyên, như Shopee Mall T11) */
    const lch=(a,b)=>a!=null&&b!=null&&Math.abs(a-b)>=1000,drift=snap&&(lch(l.dt,snap.dt)||lch(l.ads,snap.ads)||lch(l.lai,snap.lai));
    const lab=ch==="cskh"&&r.dt==null?pill("chưa chạy","gry"):st==="chot"?(snap?(drift?pill("số mới khác số chốt","amb"):pill("đã chốt","grn")):pill("chưa lưu số chốt","gry")):pill("dự kiến","amb");
    const don=r.don!=null?r.don:snap&&snap.don!=null?snap.don:null;
    return `<tr class="clk" data-dtopen="${ch}"><td style="white-space:nowrap"><b>${n}</b></td><td style="white-space:nowrap">${lab}</td>
      <td class="n"><b>${r.dt==null?`<span class="hint">chưa có số</span>`:nf(r.dt)}</b></td>
      <td class="n">${don==null?`<span class="hint">—</span>`:nf(don)}</td>
      <td class="n">${ch==="cskh"?`<span class="hint">—</span>`:K?nf(K.v):`<span class="hint">chưa nhập</span>`}</td>
      <td class="n">${dtDiffK(r.dt,K?K.v:null)}</td>
      <td><a class="link" style="white-space:nowrap">Chi tiết ›</a></td></tr>`+dtShopRows(ch,ym,r.dt,don)}).join("");
  m.innerHTML=H("Đối chiếu doanh thu",`Doanh thu thực từng kênh theo tháng · so số web với số kế toán đã chốt sổ MISA · chốt số ngày 10 tháng sau`)+`
  
  <div class="note ${st==="chot"?"":"amb"}">Tháng ${dtYmVN(ym)}: ${st==="chot"?`<b>đã chốt ngày ${dtVN(dtNgayChot(ym))}</b>.`:`<b>chưa chốt, đang là số dự kiến</b>. Số tự lưu (đóng băng) từ ngày ${dtVN(dtNgayChot(ym))}.`} Bấm vào một kênh để xem chi tiết, nhập số kế toán, mở file trên Drive.${DTS.err?` <span class="t-red">Lỗi tải số chốt: ${esc(DTS.err)}</span>`:""}</div>
  <section class="card flush"><div class="tbl"><table><thead><tr><th>Kênh</th><th>Trạng thái</th><th class="n">Doanh thu web</th><th class="n">Số đơn</th><th class="n">Số kế toán (MISA)</th><th class="n">Lệch</th><th></th></tr></thead><tbody>${body}
   <tr class="tot"><td><b>Cộng các kênh</b></td><td></td><td class="n"><b>${nf(tot.w)}</b></td><td></td><td class="n">${tot.hasK?nf(tot.k):"—"}</td><td class="n">${tot.hasK?dtDiffK(tot.w,tot.k):""}</td><td></td></tr></tbody></table></div>
   <p class="hint pad">Số kế toán (MISA): kế toán nhập số doanh thu đã chốt sổ trên MISA của từng kênh (trong cửa sổ chi tiết), web tự so với số web. Lệch tô đỏ khi chênh trên 1% (tối thiểu 1 triệu).</p></section>
  <section class="card"><div class="card-h"><h2>Cách tính doanh thu thực (một cách cho mọi trang)</h2></div><ul class="lessons">
   <li><b>TikTok Shop:</b> cột "Tổng doanh thu" file Tài chính TikTok của đơn tạo trong tháng (cách chị Huệ). GMV chỉ là chỉ số hiệu suất.</li>
   <li><b>Shopee:</b> theo file Tài chính Shopee từng shop (cách chị Huệ); chưa tải thì để trống.</li>
   <li><b>Facebook:</b> tháng đã đối soát tiền về (trang Facebook › Đối soát tiền về SPX, Best): tiền hãng vận chuyển đã trả của đơn tạo trong tháng. Chưa đối soát: tạm theo đơn giao thành công trên Pancake.</li>
   <li><b>Kênh phân phối, Kênh OEM:</b> đơn đã xuất kho hoặc đã giao trên CRM, tính theo ngày xuất kho; đơn chưa xuất chưa tính vào tháng nào (sau chiết khấu, trừ thưởng).</li>
   <li><b>Chốt số:</b> đơn tháng nào tính tháng đó. Từ ngày 10 tháng sau số web được lưu lại, mọi trang hiện đúng số đã lưu; số sai thì CEO bấm "Chốt lại" trong cửa sổ chi tiết.</li></ul></section>`;
  m.querySelectorAll("[data-dtopen]").forEach(tr=>tr.onclick=()=>{DTD.open=tr.dataset.dtopen;dtDlg(ym)});
  /* Đang mở cửa sổ (vd. danh sách đơn vừa tải xong) thì vẽ lại nội dung cửa sổ. */
  if(DTD.open&&$("#drawer")&&!$("#drawer").hidden&&DTD.dlgYm===ym)dtDlg(ym);
}
const dtDiffK=(a,b)=>a==null||b==null?`<span class="hint">—</span>`:Math.abs(a-b)<1?pill("khớp","grn"):dtDiff(a,b);
/* Cửa sổ chi tiết một kênh × tháng. */
function dtDlg(ym){const ch=DTD.open,K0=DT_KENH.find(x=>x[0]===ch);if(!K0)return;DTD.dlgYm=ym;
  const n=K0[1],S=dtShownMonth(ym),L=dtLiveMonth(ym),r=S[ch]||{dt:null},l=L[ch]||{},F=dtFile(ch,ym),K=dtKt(ym,ch),snap=dtSnap(ym,ch),st=dtTrangThai(ym,dtToday()),ceo=typeof isCeo==="function"&&isCeo();
  const drift=snap&&l.dt!=null&&Math.abs(l.dt-snap.dt)>=1000,row=(a,b)=>`<div>${a}</div><div class="n">${b}</div>`;
  const don=r.don!=null?r.don:snap&&snap.don!=null?snap.don:null;
  const h=`<h2>${esc(n)} · tháng ${dtYmVN(ym)}</h2>
   <section class="card"><div class="card-h"><h2>Số web</h2></div><div style="display:grid;grid-template-columns:1fr auto;gap:6px 16px">
     ${row(st==="chot"&&snap?`Doanh thu đã chốt (lưu ${dtVN(String(snap.closedAt).slice(0,10))})`:st==="chot"?"Doanh thu (chưa lưu số chốt)":"Doanh thu dự kiến",`<b>${r.dt==null?"chưa có số":nf(r.dt)}</b>`)}
     ${row("Số đơn",don==null?"—":nf(don))}
     ${st!=="chot"&&r.dk!=null&&r.dk!==r.dt?row("Dự kiến khi đơn đang giao có kết quả",nf(r.dk)):""}
     ${drift?row("Tính lại hôm nay",`<b>${nf(l.dt)}</b> <span class="hint">(${l.dt-snap.dt>0?"+":""}${nf(l.dt-snap.dt)})</span>`):""}</div>
     <p class="hint" style="margin:8px 0 0">${esc(r.src||"")}</p>
     ${ceo&&snap&&ch!=="cskh"?`<div class="acts" style="margin-top:10px"><button class="btn ${drift?"pri":""}" id="dtd-re">Chốt lại bằng số hôm nay</button><span class="hint">chỉ CEO, phải ghi lý do</span></div>`:""}</section>
   <section class="card"><div class="card-h"><h2>So với file nguồn</h2></div>${F.v==null?`<p class="hint">${esc(F.n)}</p>`:`<div style="display:grid;grid-template-columns:1fr auto;gap:6px 16px">${row(esc(F.n),nf(F.v))}${row("Web − file",dtDiffK(r.dt,F.v))}</div>`}</section>
   ${ch==="cskh"?"":`<section class="card"><div class="card-h"><h2>Số kế toán (MISA)</h2></div>
     <div class="filters" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Số đã chốt sổ trên MISA (đ)<br><input type="text" inputmode="numeric" id="dtd-kt" value="${K?nf(K.v):""}" placeholder="nhập số" style="text-align:right;width:180px"></label>
     <label>Ghi chú<br><input type="text" id="dtd-ktn" value="${esc(K?K.note:"")}" placeholder="ví dụ: theo sổ 5111 tháng ${ym.slice(5)}" style="width:220px"></label><button class="btn pri" id="dtd-save">Lưu</button></div>
     <div style="display:grid;grid-template-columns:1fr auto;gap:6px 16px;margin-top:8px">${row("Web − kế toán",dtDiffK(r.dt,K?K.v:null))}</div><p class="hint" style="margin:6px 0 0">Để trống rồi bấm Lưu là xóa số kế toán của kênh này.</p></section>`}
   ${["spe","tts","fb"].includes(ch)&&typeof bcCell==="function"?`<section class="card"><div class="card-h"><h2>File đã lưu trên Drive</h2></div>${bcCell(ch)}</section>`:""}
   <section class="card flush"><div class="card-h pad"><h2>Từng ngày / từng đơn</h2></div><div style="max-height:420px;overflow:auto">${dtChiTiet(ch,ym)}</div></section>`;
  openDrawerHTML(h);
  const dx=$("#dx");if(dx)dx.onclick=()=>{DTD.open="";closeDrawer()};
  const q=s=>$("#drawerIn").querySelector(s),ki=q("#dtd-kt");
  if(ki)ki.onblur=()=>{const v=String(ki.value).replace(/[^\d-]/g,"");ki.value=v?nf(+v):""};
  if(q("#dtd-save"))q("#dtd-save").onclick=async()=>{const raw=String(ki.value).replace(/[^\d-]/g,""),v=raw===""?null:+raw,note=q("#dtd-ktn").value.trim();
    try{await svApi("/api/hub/dieuhanh/doanhthu/ketoan",{method:"PUT",body:JSON.stringify({ym,channel:ch,amount:v,note})});toast("Đã lưu số kế toán");dtLoadRows(true)}catch(e){toast(e.message)}};
  if(q("#dtd-re"))q("#dtd-re").onclick=async()=>{if(!l||l.dt==null){toast("Chưa có số để chốt lại");return}
    const why=prompt(`Chốt lại ${n} tháng ${dtYmVN(ym)} bằng số tính hôm nay ${nf(l.dt)}? Ghi lý do:`);if(!why||why.trim().length<3)return;
    try{await svApi("/api/hub/dieuhanh/doanhthu/chot",{method:"POST",body:JSON.stringify({ym,force:true,reason:why.trim(),rows:[{channel:ch,amount:Math.round(l.dt),orders:l.don==null?null:Math.round(+l.don||0),data:{dt:l.dt,don:l.don,gv:l.gv,phi:l.phi,ads:l.ads,khac:l.khac,lai:l.lai,src:l.src}}]})});toast("Đã chốt lại");dtLoadRows(true)}catch(e){toast(e.message)}};
}
PAGES.dt_dc=pDtDoiChieu;
/* Đưa trang vào kho trang để menubang.js xếp vào Điều hành CEO › Kênh bán hàng. */
MODULES.push({k:"q_dt",adm:true,zone:"Quản trị",ic:"chart",n:"Đối chiếu doanh thu",sub:"",groups:()=>[["",[MI("dt_dc","Đối chiếu doanh thu",()=>dtOk())]]]});

/* ---------- Tổng quan web vận hành: doanh số theo đơn đã lên, thời gian thực (chị Hoa 06/11) ----------
   Doanh thu theo dõi real time, tính theo đơn đã lên; số giao thực tế chốt cuối tháng.
   Chỉ trong lúc vẽ trang Tổng quan bên vận hành (DTS.don): execNums / execOrders trả số theo đơn, cùng nguồn trang Kinh doanh —
   Facebook = doanh thu đơn chốt Pancake (đã trừ hủy), TikTok = GMV theo ngày đã nạp, Shopee = số theo ngày báo cáo đã tải (chưa có thì chỉ đếm đơn Poscake).
   Không áp khi đang tính số chốt / phân bổ (DTS.live, DTS.inPB) và không tự chốt trong lúc đó: lãi lỗ, P&L, báo cáo tháng giữ doanh thu thực (quy tắc 25/10). */
DTS.don=0;
const dtDonOn=()=>DTS.don>0&&!DTS.live&&!DTS.inPB;
/* Theo đơn: kỳ đang chạy tính tới hôm nay (khớp trang Kinh doanh, cập nhật liên tục); kỳ trước lấy đúng bấy nhiêu ngày
   từ ngày 01 tháng trước (01–06/11 so 01–06/10), không lệch ngày khi tháng trước có 31 ngày. */
const dtHomQua=()=>iso(new Date());
{const _pr=prevRange;prevRange=function(){if(!dtDonOn())return _pr.apply(this,arguments);
  const f=PERIOD.from,e=PERIOD.to>dtHomQua()?dtHomQua():PERIOD.to,n=Math.max(1,Math.round((pdate(e)-pdate(f))/864e5)+1);
  let a;if(f.slice(8)==="01"){const d=pdate(f);a=new Date(d.getFullYear(),d.getMonth()-1,1)}else a=addD(pdate(f),-n);
  return {from:iso(a),to:iso(addD(a,n-1)),n}}}
{const _en=execNums;execNums=function(from,to){const N=_en.apply(this,arguments);if(!dtDonOn())return N;
  const r=(s,i)=>rSum(s,i,from,to),tt=r("tts",0).v,fb=r("fb",6).v,sp=r("spe",0).v;
  return {...N,tt,fbDT:fb,fbGiao:fb,spDT:sp,tong:tt+fb+sp,adsDT:N.adsDT,rev:null,L:{fb:null,spe:null,tts:null},don:true,
    n:{tts:r("tts",0).n,spe:r("spe",0).n,fb:r("fb",6).n,ads:(N.n||{}).ads}}}}
{const _eo=execOrders;execOrders=function(from,to){const O=_eo.apply(this,arguments);if(!dtDonOn())return O;
  const r=(s,i)=>rSum(s,i,from,to).v,co=typeof tqCo==="function"?tqCo(from,to)||{}:{};return {tts:r("tts",1),fb:r("fb",1),spe:r("spe",4)||co.SHOPEE||0}}}
{const _ac=dtAutoChot;dtAutoChot=function(){if(DTS.don)return;return _ac.apply(this,arguments)}}
{const _ex=PAGES.exec;PAGES.exec=function(m){if(IS_ADMIN_HOST())return _ex.apply(this,arguments);
  DTS.don++;let r;try{r=_ex.apply(this,arguments)}finally{DTS.don--}
  try{const kl=[...m.querySelectorAll(".xkl")].find(x=>x.textContent.trim()==="Doanh số");if(kl)kl.textContent="Doanh số theo đơn";/* tên dài bị cắt trong ô (chị Hoa 06/11) */
    const h=m.querySelector(".xkenh .card-h .hint")||m.querySelector(".xkenh .card-h");
    const note=`<p class="hint pad dt-don" style="margin:0 0 6px">Theo đơn đã lên, đã trừ đơn hủy, so cùng số ngày từ đầu tháng trước: Facebook là đơn chốt Pancake, TikTok là GMV các ngày đã nạp (chưa trừ hủy, hoàn), Shopee lấy từ báo cáo đã tải (chưa có thì chỉ đếm đơn xuất kho). Doanh thu thực chốt cuối tháng, khi đơn giao xong và có báo cáo sàn.</p>`;
    const card=m.querySelector(".xkenh");if(card&&!card.querySelector(".dt-don")){const ch=card.querySelector(".card-h");if(ch)ch.insertAdjacentHTML("afterend",note);const dn=card.querySelector(".dt-don");if(dn){dn.title="Bấm để xem đủ";dn.onclick=()=>dn.classList.toggle("open")}}
    const th=card&&[...card.querySelectorAll("thead th")].find(x=>x.textContent.trim()==="Doanh thu");if(th)th.textContent="Doanh số theo đơn";void h}catch(e){}
  return r}}
