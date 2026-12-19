/* =====================================================================
   TRANG FACEBOOK BẢN MỚI (chị Hoa duyệt demo 28/10/2026, cùng khung TikTok tiktokv2.js / Shopee spev2.js).
   Đè lên PAGES.bc_fb của fbpl.js. Các tab cũ (Quảng cáo · Digital, Team Sale, Sản phẩm, Nhập chi phí) giữ nguyên ở fbpl.js.
   - Quản trị: một số doanh thu thực = đơn giao thành công (cùng số Tổng quan, Lãi lỗ, Đối chiếu doanh thu); giữa tháng hiện
     "Doanh thu dự kiến" = giao thành công + đơn đang giao × (1 − tỷ lệ hoàn thật tháng gần nhất đã chốt). 6 ô số, cơ cấu doanh thu
     theo nguồn đơn, cơ cấu chi phí bấm xổ, lãi sau quảng cáo theo nhóm hàng, top sản phẩm, cảnh báo & đề xuất tuần / tháng.
   - Vận hành: doanh thu thực + doanh thu chốt, đơn, quảng cáo, ROAS, hoàn; việc tuần này; 4 thẻ (Digital, Team Sale,
     CSKH & giao hàng, Nguồn đơn); top sản phẩm kèm ưu tiên quảng cáo (không lộ lãi); số chi tiết cũ để trong mục xổ.
   Hàm tính ở fbbc.js. Giá vốn, vận chuyển thật từ Sheet Pancake (fb_cost_days); ngày Sheet chưa có thì ước theo tỷ lệ.
   ===================================================================== */
const FBV={al:"tuan"};
/* Tỷ lệ hoàn dự kiến = tỷ lệ hoàn thật của tháng gần nhất đã chốt (ngày 10 tháng sau); chưa đủ số thì giữ 8%. */
function fbvRate(){
  const t=typeof dtToday==="function"?dtToday():iso(new Date());let y=+t.slice(0,4),m=+t.slice(5,7);
  for(let i=0;i<4;i++){m--;if(m<1){m=12;y--}const ym=y+"-"+String(m).padStart(2,"0");
    if(typeof dtTrangThai==="function"&&dtTrangThai(ym,t)!=="chot")continue;const r=fbbcHoan(DAYD.fb,ym);if(r!=null)return {r,ym}}
  return {r:0.08,ym:""};
}
{const _t=tqRevB2C;tqRevB2C=function(){try{if(typeof DT_HOAN_FB!=="undefined")DT_HOAN_FB=fbvRate().r}catch(e){}return _t.apply(this,arguments)}}

/* ---------- Giá vốn, ship Facebook do web tự tính (chị Hoa duyệt 06/11/2026, không ước tỷ lệ) ----------
   Máy chủ kéo tiền đơn đã gửi hàng mỗi sáng 7 giờ (services/fbCost.ts → /api/hub/dieuhanh/doanhthu/fb-money: tiền hàng, phí hãng vận chuyển).
   Dòng đơn (channel_order_lines FACEBOOK, /online/sheet) × giá thành trên web (Quy đổi mã các sàn kênh Facebook + giá vốn SKU / giá kho, như Shopee).
   Đơn có mã chưa có giá thành: không tính vào rổ giá vốn, liệt kê ở FBM.miss. Ngày có số web thì thay ngày cùng tên của bản nạp tay cũ (fb_cost_days).
   Giá vốn, ship trên trang = doanh thu × (giá vốn / tiền hàng) của các đơn đã gửi trong kỳ (cùng rổ đơn, số thật). */
const FBM={raw:null,at:0,busy:0,lines:null,lk:"",cost:null,days:null,miss:[],ver:0};
const FBM_FROM="2026-10-01";/* CEO 13/12: giá vốn Facebook = giá thành web (Giá vốn SKU) cho mọi đơn từ 01/10, bỏ giá vốn Sheet Pancake */
const FBM_P_FROM="2026-10-21";/* số theo sản phẩm Sheet Pancake có tới 20/10; từ 21/10 lấy từ dòng đơn web (chị Hoa 16/11/2026) */
async function fbmLoad(){const tu=typeof adfTu==="function"?adfTu():"",older=!!(tu&&FBM.tu&&tu<FBM.tu);if(FBM.busy||(FBM.raw&&!older&&Date.now()-FBM.at<600000)||typeof svApi!=="function")return;FBM.busy=1;
  try{const t=iso(new Date()),k=FBM_FROM+"|"+t;FBM.tu=tu;/* kỳ cũ hơn 160 ngày: máy chủ lấy thêm từ kho tháng */
    const [raw,sh]=await Promise.all([svApi("/api/hub/dieuhanh/doanhthu/fb-money"+(tu?"?tu="+tu:"")).catch(()=>null),FBM.lk===k&&FBM.lines?FBM.lines:kApi(`/online/sheet?channel=FACEBOOK&from=${FBM_FROM}&to=${t}`).then(r=>r.lines||[]).catch(()=>null)]);
    if(!FBM.cost){const [map,cat,costs,on]=await Promise.all([kApi("/online/map?channel=FACEBOOK").catch(()=>[]),kApi("/catalog").catch(()=>null),kApi("/costs").catch(()=>[]),kApi("/online").catch(()=>null)]);
      const items=new Map(((cat&&cat.items)||[]).map(i=>[String(i.code).toLowerCase(),i])),isPack=code=>{const it=items.get(String(code).toLowerCase());return !!it&&/đóng gói|hộp|thùng|bao bì/i.test((it.grp||"")+" "+(it.name||""))&&it.cls==="NVL"};
      FBM.cost={map:Array.isArray(map)?map:[],kho:Object.fromEntries((costs||[]).map(c=>[c.item,c.avg])),alias:(on&&on.aliases)||[],isPack}}
    FBM.raw=raw;FBM.lines=sh;FBM.lk=k;FBM.at=Date.now();fbmCalc()}catch(e){console.warn("giá vốn Facebook",e)}finally{FBM.busy=0}
  if(["bc_fb","pl","exec","bc_tong"].includes(PAGE)&&!(typeof svTyping==="function"&&svTyping()))renderMain()}
function fbmCalc(){const R=FBM.raw,L=FBM.lines,C=FBM.cost;if(!R||!R.o||!L||!C)return;
  /* giá vốn theo tháng của đơn (Giá vốn SKU tháng đó, chưa có thì tháng gần nhất trước) */
  const CF={},cfOf=ky=>CF[ky]||(CF[ky]=ttMakeCostOf({ky,mapRows:C.map,skus:D().skus||[],khoCost:C.kho,isPack:C.isPack,alias:C.alias})),by={};
  L.forEach(l=>{(by[l.order_id]=by[l.order_id]||[]).push(l)});
  const days={},miss={};
  Object.entries(R.o).forEach(([id,[d,dt,ship]])=>{if(d<FBM_FROM)return;if((by[id]||[]).some(l=>l.shop==="CSKH"))return;/* đơn CSKH tính ở Lãi lỗ CSKH, không vào Facebook Ads (chị Hoa 16/11) */const ls=by[id]||[],o=days[d]||(days[d]={n:0,dt:0,gv:0,ship:0,nAll:0,nMiss:0,dtMiss:0});o.nAll++;
    let gv=0,ok=ls.length>0;const cfm=cfOf(d.slice(0,7));ls.forEach(l=>{const c=cfm(l.sku,null,l.variant);if(c.u==null){ok=false;const k=l.sku+(l.variant?" · "+l.variant:"");const m=miss[k]||(miss[k]={n:k,q:0,why:c.why});m.q+=+l.qty||0}else gv+=c.u*(+l.qty||0)});
    if(!ok){o.nMiss++;o.dtMiss+=dt;return}o.n++;o.dt+=dt;o.gv+=gv;o.ship+=ship});
  FBM.days=days;FBM.miss=Object.values(miss).sort((a,b)=>b.q-a.q);FBM.pd=fbmProdDays(R,by,cfOf);FBM.ver++;fbmMerge()}
/* Số theo sản phẩm từ dòng đơn web (đơn đã gửi, từ 21/10). Dòng đơn không có tiền riêng: đơn một sản phẩm lấy đúng tiền đơn;
   đơn nhiều sản phẩm chia tiền đơn theo giá bán thực trung bình của sản phẩm trong Sheet Pancake (quà tặng giá 0 thì không nhận tiền),
   sản phẩm chưa có giá trong Sheet thì chia theo giá vốn, chưa có cả hai thì theo số lượng (chị Hoa duyệt 16/11/2026).
   Giá vốn = số lượng × giá thành trên web; mã chưa có giá thành thì để 0. Đơn chưa có dòng sản phẩm thì không vào bảng sản phẩm. */
function fbmProdDays(R,by,cfOf){const F=typeof FBC!=="undefined"&&FBC.raw,nm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim(),pr={};
  if(F&&F.p&&F.sk){const a={};Object.entries(F.p).forEach(([d,r])=>{if(F._pweb&&F._pweb[d])return;r.forEach(([i,q,dt])=>{const t=a[i]||(a[i]={q:0,dt:0});t.q+=q;t.dt+=dt})});Object.entries(a).forEach(([i,t])=>{const s=F.sk[i];if(s&&t.q>0)pr[nm(s[1])]=t.dt*1000/t.q})}
  const out={};Object.entries(R.o).forEach(([id,[d,dt]])=>{if(d<FBM_P_FROM)return;const ls=by[id]||[];if(!ls.length)return;
    const cf=cfOf(d.slice(0,7)),it=ls.map(l=>{const q=+l.qty||0,c=cf(l.sku,null,l.variant);return {n:String(l.sku||l.name||"").trim(),q,p:pr[nm(l.sku)],u:c.u}});
    const w=it.every(x=>x.p!=null)?it.map(x=>x.p*x.q):it.every(x=>x.u!=null)?it.map(x=>x.u*x.q):it.map(x=>x.q),W=w.reduce((a,b)=>a+b,0);
    const D=out[d]||(out[d]={});it.forEach((x,j)=>{const t=D[x.n]||(D[x.n]={q:0,dt:0,gv:0});t.q+=x.q;t.dt+=it.length===1?dt:W>0?dt*w[j]/W:dt/it.length;t.gv+=(x.u||0)*x.q})});
  return out}
/* Ghép số web vào FBC.raw.days (thay ngày cùng tên của bản nạp tay cũ): g = [số đơn, tiền hàng, giá vốn, ship], h (ship hoàn) chưa có = 0. */
function fbmMerge(){if(typeof FBC==="undefined"||!FBM.days)return;if(!FBC.raw)FBC.raw={days:{}};if(!FBC.raw.days)FBC.raw.days={};if(FBC.raw._web===FBM.ver)return;
  /* giữ ship hoàn của bản Sheet cũ (web chưa có số này) */
  const H=FBC.raw._h||(FBC.raw._h={});Object.entries(FBM.days).forEach(([d,o])=>{const old=FBC.raw.days[d];if(old&&!old.web&&old.h)H[d]=old.h;if(o.n)FBC.raw.days[d]={g:[o.n,o.dt,o.gv,o.ship],h:H[d]||[0,0],web:1};else delete FBC.raw.days[d]});
  /* Số theo sản phẩm: chỉ điền ngày Sheet chưa có; tên chưa có trong Sheet thì thêm vào danh mục (nhóm do bảng nhóm đoán theo tên) */
  if(FBM.pd){const F=FBC.raw;if(!F.p)F.p={};if(!F.sk)F.sk=[];const nm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim(),ix=new Map(F.sk.map((s,i)=>[nm(s[1]),i])),old=F._pweb||{};
    Object.entries(FBM.pd).forEach(([d,D])=>{if(F.p[d]&&!old[d])return;old[d]=1;F.p[d]=Object.entries(D).map(([n,t])=>{let i=ix.get(nm(n));if(i==null){i=F.sk.length;F.sk.push(["",n,""]);ix.set(nm(n),i)}return [i,t.q,t.dt/1000,t.gv/1000]})});F._pweb=old}
  FBC.raw._web=FBM.ver}
{const _l=fbcLoad;fbcLoad=async function(){const r=await _l.apply(this,arguments);try{FBC.raw&&delete FBC.raw._web;fbmCalc();fbmMerge()}catch(e){}return r}}
/* Giá vốn, ship cùng rổ: tỷ lệ trên tiền hàng các ngày có số trong khoảng (đơn đã gửi). Không có ngày nào có số thì null (không ước). */
function fbvTyLe(from,to){fbmLoad();fbmMerge();const R=FBC.raw&&FBC.raw.days;if(!R)return null;const ks=Object.keys(R).filter(k=>k>=from&&k<=to).sort();if(!ks.length)return null;const C=fbdCost(ks);
  return C.dt>0?{gv:C.gv/C.dt,ship:C.ship/C.dt,ret:C.shipRet/C.dt,n:ks.length,den:ks[ks.length-1],C}:null}
/* Giá vốn đơn giao của một khoảng ngày cho Lãi lỗ / Tổng quan (tqgop.js): doanh thu giao × tỷ lệ thật trong khoảng; chưa có số thì null. */
/* Giá vốn + ship Facebook của các đơn đã gửi trong khoảng ngày (số thật, cho ô Tổng chi phí tháng). */
function fbmSum(from,to){fbmLoad();const o={gv:0,ship:0,n:0,days:0};Object.entries(FBM.days||{}).forEach(([d,x])=>{if(d<from||d>to)return;o.gv+=x.gv;o.ship+=x.ship;o.n+=x.n;o.days++});return o}
/* Ghi chú nguồn + mã chưa có giá thành (để trống, không ước). */
function fbmNote(){const M=FBM.miss||[],D2=FBM.days||{},nm=Object.values(D2).reduce((a,o)=>a+o.nMiss,0);return (FBM.raw&&FBM.raw.at?` · số đơn đã gửi kéo lúc ${FBM.raw.at.slice(11,16)} ${FBM.raw.at.slice(8,10)}/${FBM.raw.at.slice(5,7)}`:" · đang tải số đơn Facebook")+(nm?` · ${nf(nm)} đơn có mã chưa có giá thành, chưa tính: ${M.slice(0,5).map(x=>x.n).join("; ")}${M.length>5?"…":""}`:"")}
function fbvGvCa(from,to){if(typeof FBC==="undefined")return null;const T=fbvTyLe(from,to),dtG=Object.keys(DAYD.fb||{}).filter(k=>k>=from&&k<=to).reduce((a,k)=>a+(+DAYD.fb[k][5]||0),0);
  return T?{gv:dtG*T.gv,ship:dtG*(T.ship+T.ret),r:T.gv,den:T.den}:{gv:null,ship:null}}
/* Số kỳ đang chọn: doanh thu cùng nguồn các trang khác; chi phí thật theo Sheet, ngày Sheet chưa có thì ước. */
function fbvData(){
  const all=fbdRange(PERIOD.from,PERIOD.to),lastK=all.filter(k=>(DAYD.fb||{})[k]).pop()||PERIOD.to,days=all.filter(k=>k<=lastK),A=fbdAgg(days);
  let R=null;try{R=tqRevB2C({},PERIOD.from,PERIOD.to).fb}catch(e){}
  const sumD=i=>days.reduce((a,k)=>a+(+((DAYD.fb||{})[k]||[])[i]||0),0);
  const dt=R&&R.dt!=null?R.dt:sumD(5),FR=(FBC.raw&&FBC.raw.days)||{},cov=days.filter(k=>FR[k]),unc=days.filter(k=>!FR[k]);
  const TL=fbvTyLe(PERIOD.from,PERIOD.to),C=TL?TL.C:fbdCost([]),dtCov=C.dt,dtUnc=unc.reduce((a,k)=>a+(+((DAYD.fb||{})[k]||[])[5]||0),0);
  const gv=TL?dt*TL.gv:null,ship=TL?dt*TL.ship:null,shipRet=TL?dt*TL.ret:0,GR=TL?{r:TL.gv,den:TL.den}:null;
  const qcRaw=days.reduce((a,k)=>a+fbdQcRaw(k),0),qcT=days.reduce((a,k)=>a+fbdQc(k),0),lai=gv==null?null:dt-gv-ship-shipRet-qcT;
  const RT=fbvRate(),dang=R&&R.dang!=null?{n:R.dang,v:R.dangDt||0}:(typeof dtFbDang==="function"?dtFbDang(PERIOD.from,PERIOD.to):{n:0,v:0});
  const ym=PERIOD.to.slice(0,7),chua=typeof dtTrangThai==="function"&&dtTrangThai(ym,dtToday())!=="chot",dk=chua&&dang.v>0?dt+dang.v*(1-RT.r):null;
  /* Tháng đang chạy (có doanh thu dự kiến): giá vốn, ship tính trên cùng rổ đơn dự kiến, không lấy riêng phần đã giao rồi trừ quảng cáo
     cả tháng (chị Hoa 06/11: lãi −320%). Giá vốn theo đơn đã lên (đơn chốt Pancake: giá vốn chốt / doanh thu chốt) nếu có, không thì
     tỷ lệ thật của phần đã giao; ship theo tỷ lệ thật phần đã giao. Quảng cáo giữ nguyên. Hết tháng về doanh thu thực. */
  let tam=null;if(dk!=null&&dt>0&&TL){/* tỷ lệ thật trên tiền hàng các đơn đã gửi trong kỳ (giá thành web), không ước */
    tam={base:dk,gv:dk*TL.gv,ship:dk*TL.ship,shipRet:dk*TL.ret,gvSrc:`theo đơn đã gửi, giá thành trên web (số tới ${TL.den.slice(8)}/${TL.den.slice(5,7)})`};tam.lai=dk-tam.gv-tam.ship-tam.shipRet-qcT}
  return {days,A,R,dt,dk,dang,RT,gv,ship,shipRet,qcRaw,qcT,tam,tax:qcRaw?qcT/qcRaw:1+(typeof FB_ADS_TAX!=="undefined"?FB_ADS_TAX:0.1),lai,cov,unc,dtUnc,C,shipAll:TL?TL.ship+TL.ret:0,
    lastCov:cov[cov.length-1]||"",lastK,chua,nhan:R&&R.nhan?R.nhan:""};
}
function fbvProds(days){const F=FBC.raw;if(!F||!F.p||!F.sk)return [];const m={};
  days.forEach(k=>(F.p[k]||[]).forEach(([i,q,dt,gv])=>{const t=m[i]||(m[i]={i,q:0,dt:0,gv:0});t.q+=q;t.dt+=dt*1000;t.gv+=gv*1000}));
  return Object.values(m).map(x=>{const s=F.sk[x.i]||["?","?",""];return {...x,c:s[0],n:s[1],g:s[2]||""}}).sort((a,b)=>b.dt-a.dt)}
function fbvCamps(days){try{const D=typeof adfLive==="function"?adfLive():null;return D?adfAgg(D,days).C:[]}catch(e){return []}}
/* Ngày có số theo sản phẩm (Sheet Pancake cũ, tới 21/10): doanh thu nhóm hàng và quảng cáo chỉ tính trên đúng các ngày này để cùng rổ
   (14/11: doanh thu 01–21/10 mà quảng cáo cả tháng làm Tinh dầu giặt sấy −130%). Số web tự tính từ 22/10 chưa có theo sản phẩm. */
const fbvPDays=X=>{const P=FBC.raw&&FBC.raw.p;return P?X.days.filter(k=>P[k]&&P[k].length):[]};
function fbvLines(X){const days=fbvPDays(X);return fbbcLines({prods:fbvProds(days),camps:fbvCamps(days),tax:X.tax,ship:X.shipAll})}
/* Cách ra doanh thu dự kiến, mỗi bước một dòng (chị Hoa 28/10: ghi dễ hiểu). */
const fbvDkTxt=X=>`Đã giao ${tr(X.dt)}<br>+ Đang giao ${tr(X.dang.v)}<br>− Hoàn dự kiến ${tbP(X.RT.r,1)}: ${tr(X.dang.v*X.RT.r)}`;
const fbvVn=k=>k?k.slice(8)+"/"+k.slice(5,7):"";
const fbvTabs=()=>`<nav class="fbd-tabs">${[["pl","Tổng quan"],["bh","Quảng cáo · Digital"],["sale","Team Sale"],["sp","Sản phẩm"]].map(([k,t])=>`<button type="button" data-fbdtab="${k}" class="${FBD.tab===k?"on":""}">${t}</button>`).join("")}</nav>`;
function fbvAlerts(X,L){
  const ky=X.lastK.slice(0,7),W=fbbcWeeks(DAYD.fb,ky,k=>fbdQc(k)),last2=fbbcLast2(W),P=typeof fbsPeople==="function"?fbsPeople(X.days):null,src=fbdSources(X.days);
  const camps=fbvCamps(X.days),web=camps.filter(c=>c.typ!=="Tin nhắn"),ib=camps.filter(c=>c.typ==="Tin nhắn"),s=(L2,f)=>L2.reduce((a,c)=>a+(+c[f]||0),0);
  const M={dt:X.dk!=null?X.dk:X.dt,qcT:X.qcT,tao:X.A.tao,huy:X.A.huy,hoan:X.A.hoan,giao:X.A.giao,inboxQc:s(ib,"spend"),webQc:s(web,"spend"),webRev:(src.find(x=>/webcake|trang/i.test(x.n))||{}).rev||0};
  const adsMax=adsCap(ky);
  return {W,last2,P,src,camps,adsMax,AW:fbbcAlerts({last2,adsMax}),AM:fbbcAlerts({M,L,people:P?P.list:[],src,kpi:typeof FBS_KPI!=="undefined"?FBS_KPI:[],adsMax})};
}

/* ---------- Quản trị ---------- */
function fbvAdm(m){
  adfLoad();fbsLoad();fbcLoad();adfMergeDays();
  const X0=fbvData(),X=X0.tam?{...X0,gv:X0.tam.gv,ship:X0.tam.ship,shipRet:X0.tam.shipRet,lai:X0.tam.lai}:X0,dt=X0.tam?X0.tam.base:X0.dt,cs=X0.tam?"doanh thu tính cả đơn đang giao":"doanh thu thực",ky=PERIOD.from.slice(0,7),oneMonth=ky===PERIOD.to.slice(0,7)&&PERIOD.from.slice(8)==="01"&&PERIOD.to===tbKyEnd(ky);
  const head=H("Kênh Facebook",`Báo cáo quản trị · ${esc(pLabel())}${X.nhan?" · "+esc(X.nhan.replace(/ · dự kiến.*$/,"")):""}`)+fbvTabs();
  if(!X.days.length||!dt){m.innerHTML=head+`<section class="card"><p class="empty">Kỳ này chưa có số Facebook.</p></section>`;fbvBind(m);return}
  const L=fbvLines(X),AL=fbvAlerts(X,L),so=oneMonth?bcSoCP(ky,["Facebook"],"Facebook"):{rieng:null,chung:null,whyR:"Chọn đủ một tháng để lấy Sổ chi phí",whyC:"Chọn đủ một tháng để lấy Sổ chi phí"};
  const OP=typeof fbdOpex==="function"?fbdOpex(X.days):{has:false};if(OP.has)so.rieng=(so.rieng||[]).concat([{n:"Chi phí vận hành nhập ở tab Nhập chi phí",t:OP.amt}]);
  const sumL=a=>(a||[]).reduce((s,x)=>s+(+x.t||0),0),Rr=so.rieng?sumL(so.rieng):null,Cc=so.chung?sumL(so.chung):null,ln=Rr!=null&&Cc!=null?X.lai-Rr-Cc:null,adsMax=AL.adsMax,uoc=fbmNote();
  /* CEO 06/12: trình bày theo chuẩn báo cáo kênh (giống TikTok Shop) */
  const qcHi=X.qcT/(X.dk||dt)>adsMax;
  const kp=tb2K([X.dk!=null?tb2C("Doanh thu dự kiến",tr(X.dk),`đã giao ${tr(X.dt)} · đang giao ${tr(X.dang.v)} · − hoàn dự kiến ${tbP(X.RT.r,1)}: ${tr(X.dang.v*X.RT.r)}`,"main"):tb2C("Doanh thu thực",tr(dt),nf(X.A.giao)+" đơn giao · TB "+tr(X.A.giao?dt/X.A.giao:0)+"/đơn","main"),
    tb2C("Giá vốn",tr(X.gv),tbP(X.gv,dt)+" "+cs+(X0.tam?" · "+X0.tam.gvSrc:"")),tb2C("Vận chuyển",tr(X.ship+X.shipRet),tbP(X.ship+X.shipRet,dt)+" · gồm ship hoàn "+tr(X.shipRet)),
    tb2C("Quảng cáo (gồm thuế)",qcHi?`<span class="t-red">${tr(X.qcT)}</span>`:tr(X.qcT),tbP(X.qcT,X.dk||dt)+(X.dk!=null?" doanh thu gồm đơn đang giao":"")+" · ngưỡng "+tbP(adsMax,1)),
    tb2C("Lãi đóng góp kênh",`<span class="${X.lai<0?"t-red":"up"}">${tr(X.lai)}</span>`,tbP(X.lai,dt)+(X0.tam?" · tạm tính, gồm đơn đang giao":" · trước chi chung")),
    tb2C("Lợi nhuận ròng kênh",ln==null?"chưa có số":`<span class="up">${tr(ln)}</span>`,ln==null?"chờ Sổ chi phí đủ số":tbP(ln,dt)+" · sau chi riêng, chi chung",ln==null?"na":"")]);
  /* Cơ cấu doanh thu theo nguồn đơn (Pancake): quảng cáo chuyển đổi gán cho trang bán hàng, quảng cáo tin nhắn gán cho inbox. */
  const S=AL.src,sTot=S.reduce((a,x)=>a+x.rev,0),cw=AL.camps.filter(c=>c.typ!=="Tin nhắn").reduce((a,c)=>a+c.spend,0)*X.tax,ci=AL.camps.filter(c=>c.typ==="Tin nhắn").reduce((a,c)=>a+c.spend,0)*X.tax;
  const qcOf=x=>/webcake|trang b[áa]n/i.test(x.n)?{v:cw,n:"chuyển đổi"}:/inbox|tin nh[ắa]n|messenger/i.test(x.n)?{v:ci,n:"tin nhắn"}:null;
  let acc=0;const cg=S.map(x=>{const a=acc;acc+=sTot?x.rev/sTot*100:0;return `${x.c} ${a}% ${acc}%`}).join(","),mx=Math.max(1,...S.map(x=>x.rev));
  const co=S.length?`<section class="card">${tb2H("Cơ cấu doanh thu",`<span title="tỷ trọng theo doanh số đơn chốt · quảng cáo chuyển đổi tính cho trang bán hàng, tin nhắn cho inbox">theo nơi tạo đơn trên Pancake ⓘ</span>`)}
   <div class="tb2-rev"><div class="tb-donut" style="background:conic-gradient(${cg})"><div class="ct" title="Doanh số đơn chốt">Doanh số<b>${tr(sTot)}</b></div></div>
   <table class="tb2-t"><thead><tr><th>Nguồn</th><th class="n">Doanh số</th><th class="n">Tỷ trọng</th><th class="n">Quảng cáo · /100đ</th></tr></thead><tbody>
   ${S.filter(x=>x.rev>0).slice(0,5).map(x=>{const q=qcOf(x);return `<tr><td><span class="tb-dot" style="background:${x.c}"></span>${tb2Nm(x.n)}</td><td class="n">${tr(x.rev)}</td><td class="n">${tbP(x.rev,sTot)}</td><td class="n">${q?tr(q.v)+" "+q.n+" · "+(x.rev?(q.v/x.rev*100).toFixed(1).replace(".",","):"0")+"đ":`<span class="hint">không có</span>`}</td></tr>`}).join("")}</tbody></table></div></section>`:"";
  /* Cơ cấu chi phí */
  const row=(k,c,n,t,h,sub)=>{const has=sub&&sub.length;
    return `<tr class="${has?"tb-tg":""}" ${has?`data-tbtg="${k}"`:""}><td>${has?`<span class="tb-car" data-car="${k}">▸</span>`:`<span class="tb-car"></span>`}<span class="tb-dot" style="background:${c}"></span>${has?`<b>${esc(n)}</b>`:esc(n)}${h?` <span class="tb2-i" title="${esc(h)}">ⓘ</span>`:""}</td><td class="n">${t==null?`<span class="hint">chưa có số</span>`:tbF(t)}</td><td class="n">${t==null?"":tbP(t,dt)}</td></tr>`
     +(has?sub.map(x=>`<tr class="tb-sub" data-tbs="${k}" style="display:none"><td>${esc(x.n)}${x.h?` <span class="tb2-i" title="${esc(x.h)}">ⓘ</span>`:""}</td><td class="n">${tbF(x.t)}</td><td class="n">${tbP(x.t,dt)}</td></tr>`).join(""):"")};
  const qcT=L.lines.reduce((a,x)=>a+x.qcT,0)+L.unk.qcT,ciT=ci,cwT=cw;
  const bar=[["Giá vốn",X.gv,"#8a8799"],["Ship",X.ship+X.shipRet,"#e07a3f"],["Quảng cáo",X.qcT,"#e2494a"]].concat(Rr?[["Chi riêng",Rr,"#b06ab3"]]:[]).concat(Cc?[["Chi chung",Cc,"#5d6d8e"]]:[]).concat([[ln!=null?"Lợi nhuận ròng":"Lãi đóng góp",ln!=null?ln:X.lai,"#17804a"]]);
  const cost=`<section class="card">${tb2H("Cơ cấu chi phí",`trên ${cs} ${tr(dt)}${X0.tam?" (tạm tính, cùng rổ đơn)":""}${uoc}`)}
   <div class="tb-bar tb2-bar">${bar.filter(b=>b[1]>0).map(([n,t,c])=>{const ty=t/dt;return `<div style="width:${(ty*100).toFixed(2)}%;background:${c}" title="${esc(n)} ${tbF(t)}">${ty>=0.12?esc(n)+" "+tbP(t,dt):ty>=0.05?tbP(t,dt):""}</div>`}).join("")}</div>
   ${tb2T(["Khoản","n:Số tiền (đ)","n:% DT"],[
     row("gv","#8a8799","Giá vốn hàng bán",X.gv,"số lượng từng đơn đã gửi × giá thành trên web, theo tỷ lệ trên tiền hàng"||"giá vốn thật từng đơn (Sheet Pancake)"),
     row("vc","#e07a3f","Vận chuyển",X.ship+X.shipRet,"bấm để xem",[{n:"Phí ship đơn giao",t:X.ship},{n:`Ship đơn hoàn hai chiều (${nf(X.A.hoan)} đơn)`,t:X.shipRet,h:"mất thêm vì hoàn"}]),
     row("qc","#e2494a","Quảng cáo Facebook (gồm thuế)",X.qcT,"bấm để xem theo loại",[{n:"Chiến dịch chuyển đổi (trang bán hàng)",t:cwT},{n:"Chiến dịch tin nhắn (inbox)",t:ciT},...(L.unk.qcT?[{n:"Trong đó chưa gán được nhóm hàng (tên chiến dịch không theo mã)",t:L.unk.qcT}]:[])].filter(x=>Math.round(x.t))),
     `<tr class="tb-sum"><td><span class="tb-car"></span>Lãi đóng góp kênh</td><td class="n">${tbF(X.lai)}</td><td class="n">${tbP(X.lai,dt)}</td></tr>`,
     row("rieng","#b06ab3","Chi phí riêng khác của kênh",Rr,so.rieng?"bấm để xem từng khoản · Sổ chi phí":so.whyR,so.rieng),
     row("chung","#5d6d8e","Chi phí chung phân bổ",Cc,so.chung?"bấm để xem · theo Quy tắc phân bổ ở Sổ chi phí":so.whyC,so.chung),
     `<tr class="tb-sum"><td><span class="tb-car"></span>Lợi nhuận ròng kênh</td><td class="n">${ln==null?`<span class="hint">chưa có số</span>`:tbF(ln)}</td><td class="n">${ln==null?"":tbP(ln,dt)}</td></tr>`],"tb2-cost")}</section>`;
  /* Lãi sau quảng cáo theo nhóm hàng (riêng Facebook: chiến dịch đặt tên theo mã sản phẩm) */
  const dgP=s=>s?pill(s,/Lỗ|Dưới/.test(s)?"red":/mỏng/.test(s)?"amb":"grn"):"";
  const lines=`<section class="card">${tb2H("Lãi sau quảng cáo theo nhóm hàng")}<div class="hint" style="font-size:12px;margin:-4px 0 6px">quảng cáo gán theo mã trong tên chiến dịch · ROAS (doanh số Pancake / chi chưa thuế) hòa vốn ${String(FBBC_ROAS_HV).replace(".",",")} · "còn lại" = lãi gộp − quảng cáo − ship ${tbP(X.shipAll,1)}${(()=>{const pd=fbvPDays(X);return !pd.length?" · kỳ này chưa có số theo sản phẩm":pd.length<X.days.length?` · doanh thu và quảng cáo cùng tính ${fbvVn(pd[0])}–${fbvVn(pd[pd.length-1])} (ngày có số theo sản phẩm; từ 22/10 chưa có)`:""})()}${X.chua?" · tháng chưa chốt: đơn mới chưa giao hết nên \"còn lại\" đang thấp hơn thực tế, xem ROAS là chính":""}</div>
   ${tb2T(["Nhóm hàng","n:SL","n:Doanh thu","n:% kênh","n:Lãi gộp","n:Quảng cáo · ROAS","n:Còn lại","Đánh giá"],L.lines.map(x=>`<tr${/Lỗ|Dưới/.test(x.dg)?' style="background:rgba(240,160,32,.08)"':""}><td>${esc(x.n)}</td><td class="n">${nf(x.q)}</td><td class="n">${tr(x.dt)}</td><td class="n">${tbP(x.dt,L.dtAll)}</td><td class="n">${tr(x.lg)}</td><td class="n">${x.spend?tr(x.qcT)+" · "+tbX(x.roas):`<span class="hint">${x.k==="KH"?"không gán":"—"}</span>`}</td><td class="n${x.conPct!=null&&x.conPct<0?" t-red":""}">${x.k==="KH"?"—":x.conPct==null?"—":tbP(x.conPct,1)}</td><td>${dgP(x.dg)}</td></tr>`)
     .concat(L.unk.qcT?[`<tr><td class="hint">Quảng cáo chưa gán được nhóm hàng</td><td></td><td></td><td></td><td></td><td class="n">${tr(L.unk.qcT)}</td><td></td><td></td></tr>`]:[]))}</section>`;
  const P=fbvProds(fbvPDays(X)),pT=P.reduce((a,x)=>a+x.dt,0);
  const loG=P.filter(x=>x.dt>=3e6&&x.dt-x.gv<0),spt=FBV.spt==="lo"&&loG.length?"lo":"sp";
  const pRow=(x,i)=>`<tr><td>${i+1}</td><td>${tb2Nm(x.n)}</td><td class="n">${nf(x.q)}</td><td class="n">${tr(x.dt)}</td><td class="n">${tbP(x.dt,pT)}</td><td class="n${x.gv&&x.dt-x.gv<0?" t-red":""}">${x.gv?tr(x.dt-x.gv):`<span class="hint">chưa có giá vốn</span>`}</td><td class="n">${x.gv&&x.dt>0?(x.dt-x.gv<0?`<span class="t-red">âm</span>`:tbP(x.dt-x.gv,x.dt)):"—"}</td><td>${x.gv&&x.dt-x.gv<0?pill("Lỗ ở giá vốn","red"):`<span class="hint">${esc((FBBC_LINES.find(Lz=>Lz[0]===fbbcLineOf(x.n,x.g))||[0,"Nhóm khác"])[1])}</span>`}</td></tr>`;
  const top=P.length?`<section class="card">${tb2H("Top sản phẩm theo doanh thu","",tb2Tabs([["sp","Sản phẩm"],["lo","Lỗ ở giá vốn ("+loG.length+")"]],spt,"data-fbvspt")+`<span style="flex:1"></span><span class="hint">đơn giao thành công, giá vốn thật · lãi gộp chưa trừ ship, quảng cáo</span>`)}
   ${tb2T(["#","Sản phẩm","n:SL","n:Doanh thu","n:% kênh","n:Lãi gộp","n:Biên","Nhóm"],(spt==="sp"?P.slice(0,8):loG.slice(0,8)).map(pRow))}
   <div style="text-align:right;margin-top:6px"><button class="btn sm" data-fbdtab="sp">Xem tất cả sản phẩm →</button></div></section>`:"";
  const lw=AL.last2?AL.last2[1]:null,A0=FBV.al==="tuan"?AL.AW:AL.AM;
  const side=tb2Side(tb2Tabs([["tuan",lw?`Tuần ${lw.a}–${lw.b}/${X.lastK.slice(5,7)}`:"Tuần"],["thang","Cả kỳ"]],FBV.al,"data-fbval"),A0,FBV.al==="tuan"&&!lw?"Chưa đủ 2 tuần số theo ngày để so.":"Các chỉ số trong ngưỡng.",
    [["📦","Doanh thu: đơn giao thành công trên Pancake"],X0.tam?["⏳","Kỳ chưa chốt: lãi tạm tính trên doanh thu dự kiến"]:X.dk!=null?["⏳","Còn đơn đang giao: doanh thu là số dự kiến"]:["✅","Đơn trong kỳ đã giao xong"],["📒",oneMonth?(Rr!=null&&Cc!=null?"Sổ chi phí: đã có chi riêng và chi chung":"Sổ chi phí: chưa đủ chi riêng, chi chung"):"Chọn đủ một tháng để lấy Sổ chi phí"],oneMonth?["📅","Chốt sổ ngày "+tb2Chot(ky)]:null,["🔗","Cùng số với Tổng quan công ty, P&L, So sánh kênh"]]);
  /* 11/12 CEO duyệt demo "Giữ tab, gộp trùng": trang dựng lại theo bố cục dashboard (fbv3 bên dưới). Các khối cũ ở trên (kp, co, cost, lines, top, side)
     giữ lại làm dự phòng: fbv3 lỗi thì vẫn hiện như cũ. */
  try{fbv3(m,{head,X0,X,dt,cs,ky,oneMonth,L,AL,so,Rr,Cc,ln,adsMax,uoc,qcHi,cw,ci,P,loG,A0,lw});return}catch(e){console.error("Facebook bố cục mới lỗi, giữ bản cũ:",e)}
  m.innerHTML=head+kp+tb2Lay(co+cost,lines+top,side)
   +srcNote("Doanh thu: đơn giao thành công trên Pancake (cùng số các trang khác). Giá vốn, phí ship: Sheet Pancake theo từng đơn. Quảng cáo: Facebook Ads cộng thuế. Chi riêng, chi chung: Sổ chi phí. Tỷ lệ hoàn dự kiến: tỷ lệ hoàn thật tháng gần nhất đã chốt.");
  fbvBind(m);
}
function fbvBind(m){
  m.querySelectorAll("[data-fbdtab]").forEach(b=>b.onclick=()=>{FBD.tab=b.dataset.fbdtab;renderMain()});
  m.querySelectorAll("[data-fbval]").forEach(b=>b.onclick=()=>{FBV.al=b.dataset.fbval;renderMain()});
  m.querySelectorAll("[data-fbvspt]").forEach(b=>b.onclick=()=>{FBV.spt=b.dataset.fbvspt;renderMain()});
  m.querySelectorAll("[data-tbtg]").forEach(tr=>tr.onclick=()=>{const k=tr.dataset.tbtg,L=m.querySelectorAll(`[data-tbs="${k}"]`),open=L.length&&L[0].style.display==="none";L.forEach(r=>r.style.display=open?"":"none");const c=m.querySelector(`[data-car="${k}"]`);if(c)c.textContent=open?"▾":"▸"});
  if(typeof fbdBindMet==="function")fbdBindMet(m);
}

/* ---------- 11/12 CEO duyệt bản "Giữ tab, gộp trùng" (demo-facebook-dashboard-11-12.html, theo mẫu TikTok Shop và Tổng quan công ty) ----------
   Tổng quan: 5 ô số có so kỳ trước (cùng ngày tháng trước theo ô thời gian) → hàng "Phân tích chuyên sâu" (mỗi ô tóm tắt một tab, bấm mở tab)
   → cơ cấu doanh thu (gộp bảng Nguồn đơn của tab Digital) + 4 ô bấm mở chi tiết → doanh số, quảng cáo theo ngày + doanh thu, chi phí, lợi nhuận (gọn)
   → bảng nhóm hàng và sản phẩm (gộp 3 bảng: Lãi sau quảng cáo, Top sản phẩm, Theo nhóm sản phẩm). Cột phải "Việc cần làm": cảnh báo cũ giữ nguyên
   + việc đọc từ số của cả 5 tab, bấm mở cửa sổ có đề xuất, nút mở tab xử lý, nút Giao việc (ccGive, canchi.js). Quy tắc CEO 11/12: không bỏ, chỉ thêm, dời. */
const FBV3={mang:"",hideAl:0,V:[],pn:{}};
const fbvPv=d=>{if(!d)return "";const y=+d.slice(0,4),mm=+d.slice(5,7)-1,dd=+d.slice(8,10),x=new Date(Date.UTC(y,mm-1,dd));return x.getUTCDate()===dd?x.toISOString().slice(0,10):""};
function fbv3Prev(days,lastK){
  if(!days.length||days.length>31)return null;const pf=fbvPv(days[0]);if(!pf)return null;
  const pt=fbvPv(lastK)||(()=>{const x=new Date(Date.UTC(+lastK.slice(0,4),+lastK.slice(5,7)-1,0));return x.toISOString().slice(0,10)})();
  const P0=PERIOD;let y=null;try{PERIOD=Object.assign({},P0,{from:pf,to:pt});y=fbvData()}catch(e){y=null}finally{PERIOD=P0}
  const XP=y&&y.tam?Object.assign({},y,{gv:y.tam.gv,ship:y.tam.ship,shipRet:y.tam.shipRet,lai:y.tam.lai}):y,pdays=fbdRange(pf,pt);
  return {pf,pt,X:XP,A:fbdAgg(pdays),days:pdays,src:fbdSources(pdays)}}
/* số tab Sản phẩm (cấu hình sản phẩm chạy quảng cáo) và Báo cáo các tháng, để tóm tắt ở Tổng quan */
function fbv3Sp(){try{const cat=spcCat(),cb=spcCombosAll().filter(c=>spcTT(c)==="ok"&&spcSt(c)[0]!=="Đã hết");
  return {run:cat.filter(p=>p.loai===SPC_RUN&&(p.bt||[]).some(v=>v.on!==false)).length,gift:cat.filter(p=>p.loai===SPC_GIFT).length,cb:cb.length,noTu:cb.filter(c=>!c.tu)}}catch(e){return null}}
function fbv3Tbc(){try{if(typeof FDS==="undefined"||!fdsCan())return null;fdsLoad();const M=FDS.m||{},ks=Object.keys(M).filter(k=>M[k]&&M[k].dt>0).sort();const k=ks[ks.length-1];return {k,x:k?M[k]:null,cur:iso(new Date()).slice(0,7),has:k2=>!!(M[k2]&&M[k2].dt>0)}}catch(e){return null}}
function fbv3(m,c){
  const {head,X0,X,dt,cs,ky,oneMonth,L,AL,so,Rr,Cc,ln,adsMax,uoc,qcHi,cw,ci,P,loG,A0,lw}=c,A=X.A,days=X.days;
  const PV=fbv3Prev(days,X.lastK),XP=PV&&PV.X,AP=PV&&PV.A,pm=PV?+PV.pf.slice(5,7):0;
  const chg=(a,b,low,bare)=>{if(!PV||!b||a==null)return "";const v=(a-b)/b,up=v>=0;return `<b class="${up!==!!low?"tq3-up":"tq3-dn"}">${up?"↑":"↓"} ${(Math.abs(v)*100).toFixed(1).replace(".",",")}%</b>${bare?"":" so kỳ trước"}`};
  const SD={grn:"#17915f",amb:"#f5a524",red:"#d92d20",gry:"#b8bfd0"};
  const kt=(l,v,ch,sub,st)=>`<div class="card tq3-k"><div class="tq3-hd">${kpIco(l)}<small>${esc(l)}</small>${st?`<i class="tq3-sd" style="background:${SD[st]}"></i>`:""}</div><div class="tq3-v">${v}</div>${ch?`<small>${ch}</small>`:""}${tq3Ln(sub)}</div>`;
  /* 1. năm ô số chính */
  const pDt=XP?(XP.dk!=null?XP.dk:XP.dt):0;
  /* CEO 11/12: ô đầu luôn là Doanh thu thực (đơn khách đã nhận); tháng đang chạy không đổi thành "Doanh thu dự kiến".
     Lãi đóng góp kênh tháng đang chạy vẫn tạm tính theo công thức cũ (tính cả đơn đang giao trừ hoàn theo tỷ lệ các tháng trước). */
  const kp=`<div class="tq3-kp">${kt("Doanh thu thực",tr(X.dt),X.dk!=null?"":chg(X.dt,XP&&XP.dt),nf(A.giao)+" đơn giao"+(X.dk!=null?" · đang giao "+tr(X.dang.v):" · TB "+tr(A.giao?X.dt/A.giao:0)+"/đơn"))}
   ${kt("Giá vốn",tr(X.gv),chg(X.gv,XP&&XP.gv,1),tbP(X.gv,dt)+" doanh thu"+(X0.tam?" · tính cả đơn đang giao":"")+(X0.tam?" · "+esc(X0.tam.gvSrc):""))}
   ${kt("Vận chuyển",tr(X.ship+X.shipRet),chg(X.ship+X.shipRet,XP&&XP.ship+XP.shipRet,1),tbP(X.ship+X.shipRet,dt)+" doanh thu"+(X.shipRet>0?" · gồm ship hoàn "+tr(X.shipRet):""))}
   ${kt("Quảng cáo",qcHi?`<span class="tq3-dn">${tr(X.qcT)}</span>`:tr(X.qcT),chg(X.qcT,XP&&XP.qcT,1),tbP(X.qcT,X.dk||dt)+" doanh thu"+(X.dk!=null?" · tính cả đơn đang giao":"")+" · ngưỡng "+tbP(adsMax,1)+" · đã gồm thuế",qcHi?"red":"")}
   ${kt("Lãi đóng góp kênh",`<span class="${X.lai<0?"tq3-dn":""}">${tr(X.lai)}</span>`,chg(X.lai,XP&&XP.lai),tbP(X.lai,dt)+" doanh thu"+(X0.tam?" · tạm tính, gồm đơn đang giao":" · trước chi chung"),X.lai<0?"red":"grn")}</div>`;
  /* 2. Phân tích chuyên sâu: mỗi ô tóm tắt một tab */
  const Pp=AL.P,fold=t=>String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").toLowerCase().trim(),isK=x=>(typeof FBS_KPI!=="undefined"?FBS_KPI:[]).some(n=>fold(n)===fold(x.n));
  const K=Pp?Pp.list.filter(isK).sort((a,b)=>b.dt-a.dt):[],cg=Pp?Pp.list.find(x=>x.n==="(chưa gán)"):null,huyK=K.filter(x=>x.tao>=20&&x.huy/x.tao>FBBC_HUY);
  const SPx=fbv3Sp(),TB=fbv3Tbc();
  const mt=(k,l,v,s)=>`<div class="card tq3-tile fbv3-tab" data-fbdtab="${k}"><div class="tq3-hd">${kpIco(l)}<small class="tq3-tl">${esc(l)}</small></div><div class="tq3-v" style="font-size:19px">${v}</div><small>${s}</small><span class="tq3-go">Mở tab ›</span></div>`;
  const tabs4=[mt("bh","Quảng cáo · Digital","ROAS "+tbX(A.qcT?A.dtChot/A.qcT:null),"CPO "+(A.chot?nf(Math.round(A.qcT/A.chot))+"đ":"—")+" · hủy "+tbP(A.huy,A.tao)),
    mt("sale","Team Sale",K.length?esc(K[0].n)+" "+tr(K[0].dt):"chưa có số",[cg&&cg.tao?nf(cg.tao)+" đơn chưa gán người":"",huyK.map(x=>esc(x.n)+" hủy "+tbP(x.huy,x.tao)).join(" · ")].filter(Boolean).join(" · ")||"không có người vượt ngưỡng"),
    mt("sp","Sản phẩm",SPx?nf(SPx.run)+" đang chạy":"—",SPx?nf(SPx.gift)+" quà tặng · "+nf(SPx.cb)+" combo"+(SPx.noTu.length?" · "+nf(SPx.noTu.length)+" combo chưa có ngày":""):"")]
    .concat(TB?[mt("tbc","Báo cáo các tháng",TB.k?"T"+(+TB.k.slice(5))+" đã nạp":"chưa nạp",TB.x?tr(TB.x.dt)+" tiền về"+(TB.has(TB.cur)?"":" · T"+(+TB.cur.slice(5))+" chưa nạp"):"")]:[]);
  const deep=`<section class="card"><h2>Phân tích chuyên sâu</h2><div class="fbv3-tq" style="grid-template-columns:repeat(${tabs4.length},minmax(0,1fr))">${tabs4.join("")}</div></section>`;
  /* 3. Cơ cấu doanh thu theo nguồn đơn (gộp bảng Nguồn đơn của tab Digital: thêm đơn tạo, tỷ lệ hủy) */
  /* CEO 11/12: bỏ dòng Chăm sóc khách hàng ở đây (đã có trang CSKH riêng) */
  const S=AL.src.filter(x=>!/chăm sóc khách hàng|cskh/i.test(x.n)),sTot=S.reduce((a,x)=>a+x.rev,0),SPv={};(PV?PV.src:[]).forEach(x=>SPv[x.n]=x);
  const qcOf=x=>/webcake|trang b[áa]n/i.test(x.n)?{v:cw,n:"chuyển đổi"}:/inbox|tin nh[ắa]n|messenger/i.test(x.n)?{v:ci,n:"tin nhắn"}:null;
  let off=25;const SS=S.filter(x=>x.rev>0).slice(0,5);
  const donut=SS.length?`<div class="tq3-donut"><svg viewBox="0 0 42 42">${SS.map(x=>{const p=x.rev/sTot*100,h=`<circle cx="21" cy="21" r="15.915" fill="none" stroke="${x.c}" stroke-width="5.5" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${off}"><title>${esc(x.n)} ${tr(x.rev)}</title></circle>`;off-=p;return h}).join("")}<text x="21" y="21" text-anchor="middle" font-size="5" font-weight="700">${tr(sTot)}</text><text x="21" y="26" text-anchor="middle" font-size="3" fill="#8a91a5">doanh số</text></svg>
   <table class="tq3-t"><thead><tr><th>Nguồn</th><th class="n">Doanh số</th><th class="n">Tỷ trọng</th><th class="n">Đơn tạo</th><th class="n">Tỷ lệ hủy</th><th class="n">Quảng cáo · /100đ</th></tr></thead><tbody>${SS.map(x=>{const q=qcOf(x),o=SPv[x.n]||{};return `<tr><td class="w"><i class="tq3-dot" style="background:${x.c}"></i>${esc(x.n)}</td><td class="n"><b>${tr(x.rev)}</b><br><small>${chg(x.rev,o.rev,0,1)}</small></td><td class="n">${tbP(x.rev,sTot)}</td><td class="n">${nf(x.o)}<br><small>${chg(x.o,o.o,0,1)}</small></td><td class="n">${tbP(x.can,x.o)}<br><small>${o.o&&x.o?chg(x.can/x.o,o.can/o.o,1,1):""}</small></td><td class="n">${q?tr(q.v)+" "+q.n+"<br><small>"+(x.rev?(q.v/x.rev*100).toFixed(1).replace(".",","):"0")+"đ / 100đ</small>":`<span class="hint">không có</span>`}</td></tr>`}).join("")}</tbody></table></div>`:`<p class="hint">Kỳ này chưa có số theo nguồn đơn.</p>`;
  /* 4. bốn ô bấm mở chi tiết */
  const dS=k=>((DAYD.fb||{})[k]||[]),ser=(L2,i)=>L2.map(k=>+dS(k)[i]||0),pD=days.map(fbvPv);
  const dsD=ser(days,6),dnD=ser(days,1),qcD=days.map(k=>fbdQc(k)),dsP=ser(pD,6),dnP=ser(pD,1);
  const spark=(a,col)=>{if(a.length<2)return "";const mx=Math.max(...a,1e-9),pts=a.map((q,i)=>`${i*100/(a.length-1)},${38-q/mx*34}`).join(" ");return `<svg class="tq3-sp" viewBox="0 0 100 40" preserveAspectRatio="none"><polygon points="0,40 ${pts} 100,40" fill="${col}" opacity=".12"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`};
  /* CEO 11/12: ô Giá trị đơn TB (doanh số chốt / đơn chốt) thay ô Quảng cáo / doanh số (quảng cáo đã có ở hàng 5 ô chính) */
  const tbD=days.map((k,i)=>dnD[i]?dsD[i]/dnD[i]:0),tbPv=pD.map((k,i)=>dnP[i]?dsP[i]/dnP[i]:0),aov=A.chot?A.dtChot/A.chot:0,aovP=AP&&AP.chot?AP.dtChot/AP.chot:0;
  const q4=[["ds","Doanh số chốt",tr(A.dtChot),chg(A.dtChot,AP&&AP.dtChot),spark(dsD,"#4b54d1")],["don","Đơn hàng",nf(A.chot),chg(A.chot,AP&&AP.chot),spark(dnD,"#1e5bb8")],
    ["tb","Giá trị đơn TB",aov?tr(aov):"—",chg(aov,aovP),spark(tbD,"#7a5af8")],
    ["ln","Lợi nhuận ròng kênh",ln==null?"chưa có số":tr(ln),ln==null?"chờ Sổ chi phí đủ số":tbP(ln,dt)+" · sau chi riêng, chi chung",tq3Ft(Rr==null||Cc==null?"":"sau mọi chi phí")]];
  const qH=`<div class="tq3-q">${q4.map(([k,l,v,s2,ft])=>`<div class="card tq3-tile${FBV3.mang===k?" sel":""}" data-fbv3o="${k}"><div class="tq3-hd">${kpIco(l)}<small class="tq3-tl">${esc(l)}</small></div><div class="tq3-v">${v}</div><small>${s2||"&nbsp;"}</small>${ft}<span class="tq3-go">Xem chi tiết ▾</span></div>`).join("")}</div>`;
  const lineCh=(v,o,col,lb,fm)=>{fm=fm||tr;const n=days.length;if(n<2)return "";const W=1100,H=200,Lf=56,B=22,T0=12,co=PV&&o.some(Boolean),mx=Math.max(...v,...(co?o:[]),1e-9)*1.1,x=i=>Lf+i*(W-Lf-16)/(n-1),y=q=>H-B-q/mx*(H-B-T0),lnp=Ar=>Ar.map((q,i)=>x(i)+","+y(q)).join(" ");
    return `<div class="tq3-lg"><span><i style="background:${col}"></i>${lb}</span>${co?`<span><i style="background:#b8bfd0"></i>cùng ngày tháng ${pm}</span>`:""}</div><svg class="tq3-svg" viewBox="0 0 ${W} ${H}">${[0,1,2,3].map(i=>`<line x1="${Lf}" x2="${W}" y1="${y(mx*i/3.3)}" y2="${y(mx*i/3.3)}" stroke="#eef0f5"/><text x="${Lf-8}" y="${y(mx*i/3.3)+4}" text-anchor="end">${i?fm(mx*i/3.3):0}</text>`).join("")}${days.map((d,i)=>n<=16||i%Math.ceil(n/12)===0?`<text x="${x(i)}" y="${H-5}" text-anchor="middle">${fbvVn(d)}</text>`:"").join("")}${co?`<polyline fill="none" stroke="#b8bfd0" stroke-width="2" stroke-dasharray="5 4" points="${lnp(o)}"/>`:""}<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${lnp(v)}"/></svg>`};
  const kv=(l,v,s2)=>`<div class="tq2-kv"><span>${l}</span><b>${v}</b>${s2?`<small class="hint">${s2}</small>`:""}</div>`;
  FBV3.pn={ds:["Doanh số chốt",()=>kv("Doanh số chốt",tr(A.dtChot),chg(A.dtChot,AP&&AP.dtChot))+kv("Doanh thu thực đã giao",tr(X.dt),nf(A.giao)+" đơn giao · TB "+tr(A.giao?X.dt/A.giao:0)+"/đơn")+(X.dk!=null?kv("Đang giao",tr(X.dang.v),"− hoàn dự kiến "+tbP(X.RT.r,1)):"")+lineCh(dsD,dsP,"#4b54d1","Doanh số chốt")],
    don:["Đơn hàng",()=>kv("Đơn chốt",nf(A.chot),chg(A.chot,AP&&AP.chot))+kv("Đơn tạo",nf(A.tao),chg(A.tao,AP&&AP.tao))+kv("Giá trị TB / đơn chốt",A.chot?nf(Math.round(A.dtChot/A.chot))+"đ":"—",AP&&AP.chot&&A.chot?chg(A.dtChot/A.chot,AP.dtChot/AP.chot):"")+kv("Đơn đã giao",nf(A.giao),"")+lineCh(dnD,dnP,"#1e5bb8","Đơn chốt",nf)],
    tb:["Giá trị đơn TB",()=>kv("Giá trị đơn TB",aov?nf(Math.round(aov))+"đ":"—",chg(aov,aovP))+kv("Doanh số chốt",tr(A.dtChot),"")+kv("Đơn chốt",nf(A.chot),"")+(aovP?kv("Tháng trước",nf(Math.round(aovP))+"đ",""):"")+lineCh(tbD,tbPv,"#7a5af8","Giá trị đơn TB theo ngày")],
    ln:["Lợi nhuận ròng kênh",()=>kv("Lãi đóng góp kênh",tr(X.lai),tbP(X.lai,dt))+kv("Chi phí riêng khác",Rr==null?"chưa có số":tr(Rr),Rr==null?so.whyR:"Sổ chi phí")+kv("Chi phí chung phân bổ",Cc==null?"chưa có số":tr(Cc),Cc==null?so.whyC:"Sổ chi phí")+kv("Lợi nhuận ròng kênh",ln==null?"chưa có số":tr(ln),ln==null?"chờ Sổ chi phí đủ số":tbP(ln,dt))]};
  if(FBV3.mang&&!FBV3.pn[FBV3.mang])FBV3.mang="";
  /* 5. doanh số theo đơn chốt và quảng cáo theo ngày */
  let chart=`<p class="hint">Kỳ này chưa có số theo ngày.</p>`;
  /* CEO 11/12: biểu đồ thoáng hơn — doanh số cột nhạt, quảng cáo đường cam, tháng trước nét đứt; khung rộng theo trang nên chữ không phình */
  if(days.length){const W=typeof kc4Lay==="function"?1200:640,H=typeof kc4Lay==="function"?250:215,Lf=44,B=24,T0=12,n=days.length,st=(W-Lf)/n,bw=Math.max(3,Math.min(22,st*.52)),mx=Math.max(1,...dsD,...qcD,...(PV?dsP:[]))*1.08,y=v=>H-B-v/mx*(H-B-T0),cx=i=>Lf+(i+.5)*st;
    const pts=PV&&dsP.some(Boolean)?dsP.map((v,i)=>pD[i]?cx(i)+","+y(v):"").filter(Boolean).join(" "):"",qp=days.map((d,i)=>cx(i)+","+y(qcD[i])).join(" ");
    chart=`<div class="tq3-lg"><span><i style="background:#8f96ea"></i>Doanh số chốt</span><span><i style="background:#f58a1f"></i>Quảng cáo (gồm thuế)</span>${pts?`<span><i style="background:#9aa1b5"></i>Doanh số tháng ${pm}</span>`:""}</div><svg class="tq3-svg" viewBox="0 0 ${W} ${H}" style="font-size:11px">${[0,1,2,3].map(i=>`<line x1="${Lf}" x2="${W}" y1="${y(mx*i/3.2)}" y2="${y(mx*i/3.2)}" stroke="#eef0f5"/><text x="${Lf-6}" y="${y(mx*i/3.2)+4}" text-anchor="end" fill="#8a91a5">${Math.round(mx*i/3.2/1e6)}tr</text>`).join("")}${days.map((d,i)=>`<rect x="${cx(i)-bw/2}" y="${y(dsD[i])}" width="${bw}" height="${H-B-y(dsD[i])}" rx="3" fill="#8f96ea" fill-opacity=".75"><title>${fbvVn(d)} · doanh số ${tr(dsD[i])} · quảng cáo ${tr(qcD[i])}</title></rect>${n<=16||i%Math.ceil(n/10)===0?`<text x="${cx(i)}" y="${H-6}" text-anchor="middle" fill="#8a91a5">${fbvVn(d)}</text>`:""}`).join("")}${pts?`<polyline fill="none" stroke="#9aa1b5" stroke-width="1.5" stroke-dasharray="5 4" points="${pts}"/>`:""}<polyline fill="none" stroke="#f58a1f" stroke-width="2.2" stroke-linejoin="round" points="${qp}"/>${days.map((d,i)=>`<circle cx="${cx(i)}" cy="${y(qcD[i])}" r="2.6" fill="#fff" stroke="#f58a1f" stroke-width="1.6"><title>${fbvVn(d)} · quảng cáo ${tr(qcD[i])}</title></circle>`).join("")}</svg>`}
  /* 6. doanh thu, chi phí, lợi nhuận: một dải gọn + từng khoản (bấm khoản có ▸ để xem chi tiết) — đủ các dòng của bảng Cơ cấu chi phí cũ */
  const CP=X.gv+X.ship+X.shipRet+X.qcT,dkT=X.dk!=null?`Doanh thu dự kiến ${tr(X.dk)} = đã giao ${tr(X.dt)} + đang giao ${tr(X.dang.v)} − hoàn dự kiến ${tbP(X.RT.r,1)}`:"Doanh thu thực: đơn giao thành công trên Pancake";
  const pb=(l,v,sub,col,tip)=>`<div class="fbv3-pb"><small>${l}${tip?` <span class="tb2-i" title="${esc(tip)}">ⓘ</span>`:""}</small><b style="color:${col}">${v}</b><em>${sub}</em></div>`;
  const it=(k,l,v,col,h,sub)=>{const has=sub&&sub.length;return `<div class="fbv3-pi${has?" tg":""}"${has?` data-fbv3t="${k}"`:""}><span>${has?`<u data-car="${k}">▸</u>`:"<u></u>"}<i style="background:${col}"></i>${esc(l)}${h?` <span class="tb2-i" title="${esc(h)}">ⓘ</span>`:""}</span><b>${v==null?'<span class="hint">chưa có số</span>':tr(v)}</b><em>${v==null?"":tbP(v,dt)}</em></div>`
    +(has?sub.map(x=>`<div class="fbv3-pi sub" data-fbv3s="${k}" hidden><span><u></u>${esc(x.n)}${x.h?` <span class="tb2-i" title="${esc(x.h)}">ⓘ</span>`:""}</span><b>${tr(x.t)}</b><em>${tbP(x.t,dt)}</em></div>`).join(""):"")};
  const plH=`<div class="fbv3-pr">${pb(X0.tam?"Doanh thu dự kiến":"Doanh thu",tr(dt),"",`#1f2433`,dkT+(uoc?" "+uoc.replace(/<[^>]+>/g,""):""))}<span class="fbv3-op">−</span>${pb("Chi phí",tr(CP),tbP(CP,dt),"#e5383b")}<span class="fbv3-op">=</span>${pb("Lãi đóng góp",tr(X.lai),tbP(X.lai,dt),X.lai<0?"#d92d20":"#17915f")}</div>
   ${it("gv","Giá vốn hàng bán",X.gv,"#1e5bb8","số lượng từng đơn đã gửi × giá thành trên web, theo tỷ lệ trên tiền hàng")}
   ${it("vc","Vận chuyển",X.ship+X.shipRet,"#0e9384","",[{n:"Phí ship đơn giao",t:X.ship},{n:`Ship đơn hoàn hai chiều (${nf(A.hoan)} đơn)`,t:X.shipRet,h:"mất thêm vì hoàn"}])}
   ${it("qc","Quảng cáo Facebook (gồm thuế)",X.qcT,"#e5383b","",[{n:"Chiến dịch chuyển đổi (trang bán hàng)",t:cw},{n:"Chiến dịch tin nhắn (inbox)",t:ci},...(L.unk.qcT?[{n:"Trong đó chưa gán được nhóm hàng",t:L.unk.qcT}]:[])].filter(x=>Math.round(x.t)))}
   ${it("rieng","Chi phí riêng khác của kênh",Rr,"#b06ab3",so.rieng?"Sổ chi phí":so.whyR,so.rieng)}
   ${it("chung","Chi phí chung phân bổ",Cc,"#5d6d8e",so.chung?"theo Quy tắc phân bổ ở Sổ chi phí":so.whyC,so.chung)}
   <div class="fbv3-pi fbv3-pn"><span><u></u>Lợi nhuận ròng kênh</span><b>${ln==null?'<span class="hint">chưa có số</span>':tr(ln)}</b><em>${ln==null?"":tbP(ln,dt)}</em></div>`;
  /* 7. nhóm hàng và sản phẩm (gộp Lãi sau quảng cáo theo nhóm hàng + Top sản phẩm + Theo nhóm sản phẩm): bấm nhóm để xem từng sản phẩm */
  const pdx=fbvPDays(X),nhTip=`Quảng cáo gán theo mã trong tên chiến dịch · ROAS (doanh số Pancake / chi chưa thuế) hòa vốn ${String(FBBC_ROAS_HV).replace(".",",")} · "còn lại" = lãi gộp − quảng cáo − ship ${tbP(X.shipAll,1)}${!pdx.length?" · kỳ này chưa có số theo sản phẩm":pdx.length<days.length?` · doanh thu và quảng cáo cùng tính ${fbvVn(pdx[0])}–${fbvVn(pdx[pdx.length-1])}`:""}${X.chua?" · tháng chưa chốt: đơn mới chưa giao hết nên \"còn lại\" đang thấp hơn thực tế, xem ROAS là chính":""} · lãi gộp sản phẩm chưa trừ ship, quảng cáo`;
  const dgC=s=>s?`<span class="${/Lỗ|Dưới/.test(s)?"tq3-dn":/mỏng/.test(s)?"t-amb":"tq3-up"}">${esc(s)}</span>`:"";
  const nhRows=L.lines.map((x,gi)=>{const sp=(x.sp||[]).slice().sort((a,b)=>b.dt-a.dt),more=sp.length>15?sp.length-15:0;
    return `<tr${sp.length?` data-fbv3g="${gi}" style="cursor:pointer"`:""}${/Lỗ|Dưới/.test(x.dg)?' class="fbv3-bad"':""}><td class="w">${sp.length?"▸ ":""}${esc(x.n)}</td><td class="n">${nf(x.q)}</td><td class="n">${tr(x.dt)}</td><td class="n">${tbP(x.dt,L.dtAll)}</td><td class="n">${x.gv?tr(x.gv):"—"}</td><td class="n">${tr(x.lg)}</td><td class="n">${x.dt?tbP(x.lg,x.dt):"—"}</td><td class="n">${x.spend?tr(x.qcT)+" · "+tbX(x.roas):`<span class="hint">${x.k==="KH"?"không gán":"—"}</span>`}</td><td class="n${x.conPct!=null&&x.conPct<0?" tq3-dn":""}">${x.k==="KH"||x.conPct==null?"—":tbP(x.conPct,1)}</td><td>${dgC(x.dg)}</td></tr>`
      +sp.slice(0,15).map(p=>`<tr class="fbv3-kid" data-fbv3k="${gi}" hidden><td class="w">${esc(p.n)}</td><td class="n">${nf(p.q)}</td><td class="n">${tr(p.dt)}</td><td class="n">${tbP(p.dt,L.dtAll)}</td><td class="n">${p.gv?tr(p.gv):'<span class="hint">chưa có giá vốn</span>'}</td><td class="n${p.gv&&p.dt-p.gv<0?" tq3-dn":""}">${p.gv?tr(p.dt-p.gv):"—"}</td><td class="n">${p.gv&&p.dt>0?(p.dt-p.gv<0?'<span class="tq3-dn">âm</span>':tbP(p.dt-p.gv,p.dt)):"—"}</td><td></td><td></td><td>${p.gv&&p.dt-p.gv<0?'<span class="tq3-dn">Lỗ ở giá vốn</span>':""}</td></tr>`).join("")
      +(more?`<tr class="fbv3-kid" data-fbv3k="${gi}" hidden><td class="w hint" colspan="10">… còn ${more} sản phẩm, xem đủ ở tab Sản phẩm</td></tr>`:"")}).join("")
    +(L.unk.qcT?`<tr><td class="w hint">Quảng cáo chưa gán được nhóm hàng</td><td></td><td></td><td></td><td></td><td></td><td></td><td class="n">${tr(L.unk.qcT)}</td><td></td><td></td></tr>`:"");
  const nh=`<section class="card"><div class="tq3-ph"><h2>Nhóm hàng và sản phẩm <span class="tb2-i" title="${esc(nhTip)}">ⓘ</span></h2><a data-fbdtab="sp">Xem tất cả sản phẩm ở tab Sản phẩm ›</a></div>${L.lines.length?`<div class="tq3-tw"><table class="tq3-t"><thead><tr><th>Nhóm hàng</th><th class="n">SL</th><th class="n">Doanh thu</th><th class="n">% kênh</th><th class="n">Giá vốn</th><th class="n">Lãi gộp</th><th class="n">Biên gộp</th><th class="n">Quảng cáo · ROAS</th><th class="n">Còn lại</th><th>Đánh giá</th></tr></thead><tbody>${nhRows}</tbody></table></div>`:`<p class="hint">Kỳ này chưa có số theo sản phẩm.</p>`}</section>`;
  /* 8. cột phải: cảnh báo cũ (tuần / cả kỳ) + việc đọc từ số của cả 5 tab + tình trạng số liệu */
  const V=[],camps=AL.camps||[],tax=X.tax,dkB=X.dk||dt;
  if(qcHi)V.push({c:"red",t:`Quảng cáo ${tbP(X.qcT,dkB)} ${X.dk!=null?"doanh thu gồm đơn đang giao":"doanh thu"}`,s:`${A.dtChot?"= "+tbP(A.qcT,A.dtChot)+" doanh số chốt (tab Digital) · ":""}ngưỡng ${tbP(adsMax,1)} · chi ${tr(X.qcT)} gồm thuế`,de:`Đặt trần quảng cáo ≤ ${tbP(adsMax,1)} doanh thu, tắt chiến dịch nhóm dưới hòa vốn.`,tab:"bh",who:/digital|ads/i,
    hd:["Nhóm hàng","Quảng cáo · ROAS","Đánh giá"],rows:L.lines.filter(x=>x.spend).map(x=>[x.n,tr(x.qcT)+" · "+tbX(x.roas),x.dg||"—"])});
  L.lines.filter(x=>/Lỗ|Dưới/.test(x.dg)).forEach(x=>V.push({c:"amb",t:`${x.n} ${x.dg.toLowerCase()}`,s:`ROAS ${tbX(x.roas)} · hòa vốn ${String(FBBC_ROAS_HV).replace(".",",")} · quảng cáo ${tr(x.qcT)}`,de:`Giảm hoặc tắt quảng cáo nhóm ${x.n}, dồn ngân sách sang nhóm gánh được ads.`,tab:"bh",who:/digital|ads/i,
    hd:["Nhóm hàng","Doanh thu","Quảng cáo · ROAS","Còn lại"],rows:[[x.n,tr(x.dt),tr(x.qcT)+" · "+tbX(x.roas),x.conPct==null?"—":tbP(x.conPct,1)]]}));
  {const D2=FBM.days||{},nm=days.reduce((a,k)=>a+((D2[k]||{}).nMiss||0),0),M=FBM.miss||[];if(nm&&M.length)V.push({c:"amb",t:`${nf(nm)} đơn có mã chưa có giá thành`,s:`Giá vốn đang thiếu ${nf(M.length)} mã`,de:`Kế toán nhập giá thành ${nf(M.length)} mã còn thiếu để giá vốn đủ.`,tab:"sp",who:/kế toán/i,hd:["Mã chưa có giá thành","Số lượng"],rows:M.slice(0,40).map(x=>[x.n,nf(x.q)])})}
  if(L.unk.qcT){const un=camps.filter(cp=>!FBBC_LINES.some(Lz=>Lz[2].includes(cp.prod))).sort((a,b)=>b.spend-a.spend);
    V.push({c:"amb",t:`${tr(L.unk.qcT)} quảng cáo chưa gán nhóm hàng`,s:"Tên chiến dịch chưa có mã nhóm hàng",de:"Digital đặt lại tên chiến dịch theo mã nhóm hàng.",tab:"bh",who:/digital|ads/i,hd:["Chiến dịch","Quảng cáo (gồm thuế)"],rows:un.slice(0,40).map(cp=>[cp.name||cp.campaign||"—",tr((+cp.spend||0)*tax)])})}
  huyK.forEach(x=>V.push({c:x.huy/x.tao>.3?"red":"amb",t:`${x.n}: tỷ lệ hủy ${tbP(x.huy,x.tao)}`,s:`Team Sale · ${nf(x.tao)} đơn tạo, ${nf(x.huy)} hủy · ngưỡng ${tbP(FBBC_HUY,1)}`,de:"Soát lý do hủy từng đơn, kèm cặp kịch bản chốt đơn.",tab:"sale",who:/sale|bán hàng|cskh/i,
    hd:["Người","Đơn tạo","Chốt","Hủy","Tỷ lệ hủy"],rows:K.map(y=>[y.n,nf(y.tao),nf(y.tao-y.huy),nf(y.huy),tbP(y.huy,y.tao)])}));
  if(cg&&cg.tao){const oth=Pp.list.filter(x=>!isK(x)),od=oth.reduce((a,x)=>a+x.dt,0),pd=Pp.list.reduce((a,x)=>a+x.dt,0);
    V.push({c:"amb",t:`${nf(cg.tao)} đơn chưa gán người xử lý`,s:`Team Sale · "Khác, chưa gán người" chiếm ${tbP(od,pd)} doanh số (${tr(od)})`,de:"Gán người xử lý trên Pancake để tính đúng doanh số, tỷ lệ hủy từng người.",tab:"sale",who:/sale|bán hàng|cskh/i,hd:["Người xử lý","Doanh số","Đơn tạo"],rows:Pp.list.slice().sort((a,b)=>b.dt-a.dt).map(x=>[x.n,tr(x.dt),nf(x.tao)])})}
  if(SPx&&SPx.noTu.length)V.push({c:"amb",t:`${nf(SPx.noTu.length)} combo đang chạy chưa có ngày bắt đầu`,s:`Sản phẩm · ${nf(SPx.cb)} combo`,de:"Digital điền ngày bắt đầu cho từng combo.",tab:"sp",who:/digital|ads/i,hd:["Combo"],rows:SPx.noTu.slice(0,40).map(cb=>[(()=>{try{return spcDesc(cb)}catch(e){return cb.combo||"—"}})()])});
  {const gift=(P||[]).filter(p=>{try{return spcCls(p.c)===SPC_GIFT&&p.gv&&p.dt-p.gv<0}catch(e){return false}});if(gift.length)V.push({c:"amb",t:`${nf(gift.length)} quà tặng bán dưới giá vốn`,s:"Sản phẩm · "+gift.map(p=>p.n+" "+tr(p.dt-p.gv)).join(", "),de:"Xem lại giá quà tặng hoặc combo kèm quà.",tab:"sp",who:/digital|ads/i,hd:["Quà tặng","SL","Doanh thu","Giá vốn","Lãi gộp"],rows:gift.map(p=>[p.n,nf(p.q),tr(p.dt),tr(p.gv),tr(p.dt-p.gv)])})}
  {const lo=(loG||[]).filter(p=>{try{return spcCls(p.c)!==SPC_GIFT}catch(e){return true}});if(lo.length)V.push({c:"red",t:`${nf(lo.length)} sản phẩm lỗ ở giá vốn`,s:"doanh thu từ 3tr, bán dưới giá vốn",de:"Xem lại giá bán hoặc dừng bán lẻ mã này.",tab:"sp",who:/digital|ads|kế toán/i,hd:["Sản phẩm","SL","Doanh thu","Lãi gộp"],rows:lo.map(p=>[p.n,nf(p.q),tr(p.dt),tr(p.dt-p.gv)])})}
  {const Cs=fbdCost(days);if(Cs.n&&X.dt&&Math.abs(Cs.dt-X.dt)>X.dt*0.1)V.push({c:"blu",t:'Hai số "đã giao" chưa khớp',s:`Tổng quan ${tr(X.dt)} (${nf(A.giao)} đơn) · Digital ${tr(Cs.dt)} (Sheet Pancake, ${Cs.n} ngày)`,de:"Kế toán đối chiếu hai cách tính, ghi rõ tên từng số.",tab:"bh",who:/kế toán/i,hd:["Chỗ","Số","Cách tính"],rows:[["Tổng quan · Doanh thu thực",tr(X.dt),nf(A.giao)+" đơn giao thành công trong kỳ"],["Digital · Doanh thu đơn giao thành công",tr(Cs.dt),"Sheet Pancake, "+Cs.n+" ngày có số"]]})}
  const AA=(A0.canh||[]).concat(A0.de||[]).map(a=>({c:a.lv==="r"?"red":a.lv==="a"?"amb":a.lv==="g"?"grn":"blu",t:a.t,s:[a.d,a.ai].filter(Boolean).join(" · "),de:"",tab:/digital|quảng cáo/i.test(a.ai||a.t)?"bh":/sale/i.test(a.ai||"")?"sale":"",who:/digital/i.test(a.ai||"")?/digital|ads/i:/sale|cskh/i.test(a.ai||"")?/sale|cskh/i:null,old:1}));
  tq3BoCut("fb",AA);tq3BoCut("fb",V);
  FBV3.V=AA.concat(V);
  const al=(x,i)=>`<button type="button" class="tq3-al" data-fbv3v="${i}">${kpIco("Cảnh báo",{red:"red",amb:"amb",grn:"grn"}[x.c]||"")}<span class="tq3-at"><b>${esc(x.t)}</b>${x.s?`<small>${esc(x.s)}</small>`:""}${x.de?`<span class="tq3-dx">Đề xuất: ${esc(x.de.replace(/^./,ch=>ch.toLowerCase()))}</span>`:""}</span></button>`;
  const alTabs=`<div class="fbv3-at">${[["tuan",lw?`Tuần ${lw.a}–${lw.b}/${X.lastK.slice(5,7)}`:"Tuần"],["thang","Cả kỳ"]].map(([k,t])=>`<button type="button" data-fbval="${k}" class="${FBV.al===k?"on":""}">${t}</button>`).join("")}</div>`;
  const chk=[["📦","Doanh thu: đơn giao thành công trên Pancake"],X0.tam?["⏳","Kỳ chưa chốt: lãi tạm tính trên doanh thu dự kiến"]:X.dk!=null?["⏳","Còn đơn đang giao: doanh thu là số dự kiến"]:["✅","Đơn trong kỳ đã giao xong"],["📒",oneMonth?(Rr!=null&&Cc!=null?"Sổ chi phí: đã có chi riêng và chi chung":"Sổ chi phí: chưa đủ chi riêng, chi chung"):"Chọn đủ một tháng để lấy Sổ chi phí"],oneMonth?["📅","Chốt sổ ngày "+tb2Chot(ky)]:null,["🔗","Cùng số với Tổng quan công ty, P&L, So sánh kênh"]].filter(Boolean);
  const nAl=V.length+AA.filter(x=>x.c!=="grn").length;
  const side=`<aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2><button type="button" class="tq3-x" data-fbv3hide>Ẩn</button></div>
   <h3>Cảnh báo & đề xuất · ${AA.length}</h3>${alTabs}${AA.length?AA.map((x,i)=>al(x,i)).join(""):`<p class="hint">${FBV.al==="tuan"&&!lw?"Chưa đủ 2 tuần số theo ngày để so.":"Các chỉ số trong ngưỡng."}</p>`}
   <h3>Việc cần xử lý · ${V.length}</h3><div class="tq3-sub">đọc từ số của cả 5 tab</div>${V.length?V.map((x,i)=>al(x,AA.length+i)).join(""):`<p class="hint">Không có việc nào.</p>`}${tq3BoLine("fb")}
   <h3>Tình trạng số liệu</h3>${chk.map(([i,t])=>`<div class="fbv3-ck"><i>${i}</i><span>${esc(t)}</span></div>`).join("")}</aside>`;
  /* CEO 11/12 duyệt demo nhóm chỉ số trang kênh (kenhcs.js): 6 ô chính → cơ cấu | 5 chỉ số phụ | Việc cần làm → cơ cấu chi phí | dòng lợi nhuận.
     Số đơn: tháng đã giao xong = đơn khách đã nhận; còn đơn đang giao = "Số đơn (tạm chốt)" là đơn chốt đã trừ hủy. Biểu đồ theo ngày, nhóm hàng giữ ở dưới. */
  if(typeof kc4Lay==="function"){
    const run=X.dk!=null,CPa=X.gv+X.ship+X.shipRet+X.qcT,CPk=CPa+(Rr||0),laiK=X.lai-(Rr||0),CPp=XP?XP.gv+XP.ship+XP.shipRet+XP.qcT:null,dkB=X.dk||dt,qr=dkB?X.qcT/dkB:0;
    const giD=ser(days,4),hoD=days.map(k=>{const r=dS(k);return +r[1]?(+r[3]||0)/r[1]:0});
    const kpT=[{l:"Doanh số chốt",v:tr(A.dtChot),ch:chg(A.dtChot,AP&&AP.dtChot),s:nf(A.chot)+" đơn · đã trừ hủy",o:"ds"},
      {l:"Doanh thu thực",v:tr(X.dt),ch:run?"":chg(X.dt,XP&&XP.dt),s:nf(A.giao)+" đơn khách đã nhận"+(run?" · đang giao "+tr(X.dang.v):""),o:"ds"},
      {l:"Chi phí kênh",v:tr(CPk),ch:chg(CPa,CPp,1),s:kc4P(CPk,dt)+" doanh thu"+(run?" · tạm tính":" thực")},
      {l:"Chi phí chung phân bổ",v:Cc==null?"":tr(Cc),na:Cc==null?"chưa phân bổ":"",s:Cc==null?"chưa chia cho kênh":kc4P(Cc,dt)+" doanh thu thực"},
      {l:"Lãi đóng góp kênh",v:`<span class="${laiK<0?"tq3-dn":""}">${tr(laiK)}</span>`,ch:chg(X.lai,XP&&XP.lai),s:kc4P(laiK,dt)+(X0.tam?" · tạm tính, gồm đơn đang giao":" doanh thu thực"),st:laiK<0?"red":"grn",o:"ln"},
      {l:"Lợi nhuận ròng kênh",v:ln==null?"":tr(ln),na:ln==null?"chưa có số":"",s:ln==null?"chờ chi phí chung":kc4P(ln,dt)+" doanh thu thực",o:"ln"}];
    const subT=[run?{l:"Số đơn (tạm chốt)",v:nf(A.chot),s:"đơn chốt, đã trừ hủy · "+nf(A.giao)+" đã nhận",sp:spark(dnD,"#1e5bb8"),o:"don"}
        :{l:"Số đơn",v:nf(A.giao),s:"khách đã nhận · "+nf(A.chot)+" đơn chốt",sp:spark(giD,"#1e5bb8"),o:"don"},
      {l:"Tỷ lệ hoàn",v:kc4P(A.hoan,A.chot),s:nf(A.hoan)+" đơn hoàn / "+nf(A.chot)+" đơn chốt",sp:spark(hoD,"#d92d20"),o:"don"},
      {l:"Giá trị đơn TB",v:aov?tr(aov):"—",s:"doanh số chốt / đơn"+(aovP?" · "+chg(aov,aovP,0,1):""),sp:spark(tbD,"#7a5af8"),o:"tb"},
      {l:"ROI quảng cáo",v:X.qcT?tbX(dkB/X.qcT):"—",s:"theo doanh số chốt: "+(X.qcT?tbX(A.dtChot/X.qcT):"—"),sp:spark(days.map((k,i)=>qcD[i]?dsD[i]/qcD[i]:0),"#f58a1f"),o:"ds"},
      {l:"Quảng cáo sau thuế / doanh thu thực",v:kc4P(X.qcT,dkB),red:!!(adsMax&&qr>adsMax),s:tr(X.qcT)+" quảng cáo (đã gồm thuế)"+(run?" · gồm đơn đang giao":"")+(adsMax?" · ngưỡng "+tbP(adsMax,1):""),ng:[qr,adsMax||null],wide:1,o:"ds"}];
    const costR=[{l:"Giá vốn hàng bán",v:X.gv,col:"#3c9a2e",h:"số lượng từng đơn đã gửi × giá thành trên web, theo tỷ lệ trên tiền hàng"+(X0.tam?" · tính cả đơn đang giao":"")},
      {l:"Vận chuyển (gồm ship hoàn)",v:X.ship+X.shipRet,col:"#1e5bb8",sub:[{n:"Phí ship đơn giao",t:X.ship},{n:`Ship đơn hoàn hai chiều (${nf(A.hoan)} đơn)`,t:X.shipRet}]},
      {l:"Quảng cáo Facebook (gồm thuế)",v:X.qcT,col:"#f58a1f",sub:[{n:"Chiến dịch chuyển đổi (trang bán hàng)",t:cw},{n:"Chiến dịch tin nhắn (inbox)",t:ci},...(L.unk.qcT?[{n:"Trong đó chưa gán được nhóm hàng",t:L.unk.qcT}]:[])].filter(x=>Math.round(x.t))},
      {l:"Chi phí riêng khác của kênh",v:Rr,col:"#8a6fb0",h:so.rieng?"Sổ chi phí":so.whyR,sub:so.rieng}];
    const co4=`<section class="card"><h2>Cơ cấu doanh số <span class="tb2-i" title="theo nơi tạo đơn trên Pancake · tỷ trọng theo doanh số đơn chốt · quảng cáo chuyển đổi tính cho trang bán hàng, tin nhắn cho inbox · gộp bảng Nguồn đơn của tab Digital">ⓘ</span></h2>${donut}</section>`;
    m.innerHTML=FBV3_CSS+head+`<div class="tq3x kc4x${FBV3.hideAl?" closed":""}"><div class="tq2-head"><button type="button" class="tq3-open" data-fbv3al>Việc cần làm (${nAl})</button></div>
     ${kc4Lay({kp:kpT,co:co4,sub:subT,side,cost:kc4Cost(costR,dt,CPk,"fb4"),flow:kc4Flow(dt,CPk,laiK,Cc,ln,run?"Doanh thu thực + đơn đang giao":""),on:FBV3.mang,at:"data-fbv3o"})}
     <div class="tq3-bot"><section class="card tq3-pn" id="fbv3-pn"${FBV3.mang?"":" hidden"}></section><section class="card"><h2>Doanh số chốt và quảng cáo theo ngày</h2>${chart}</section>${nh}</div></div>`
     +srcNote("Doanh thu: đơn giao thành công trên Pancake (cùng số các trang khác). Giá vốn, phí ship: Sheet Pancake theo từng đơn. Quảng cáo: Facebook Ads cộng thuế. Chi riêng, chi chung: Sổ chi phí. Tỷ lệ hoàn dự kiến: tỷ lệ hoàn thật tháng gần nhất đã chốt."+(PV?` So kỳ trước: cùng ngày tháng trước (${fbvVn(PV.pf)}–${fbvVn(PV.pt)}).`:""));
    fbvBind(m);fbv3Bind(m);return}
  const html=head+`<div class="tq3x${FBV3.hideAl?" closed":""}">
   <div class="tq2-head"><button type="button" class="tq3-open" data-fbv3al>Việc cần làm (${nAl})</button></div>
   <div>${kp}<!-- CEO 11/12: bỏ hàng "Phân tích chuyên sâu" (trùng các nút tab trên cùng) --><div class="tq3-g tq3-src"><section class="card"><h2>Cơ cấu doanh thu <span class="tb2-i" title="theo nơi tạo đơn trên Pancake · tỷ trọng theo doanh số đơn chốt · quảng cáo chuyển đổi tính cho trang bán hàng, tin nhắn cho inbox · gộp bảng Nguồn đơn của tab Digital">ⓘ</span></h2>${donut}</section>${qH}</div></div>
   ${side}
   <div class="tq3-bot"><section class="card tq3-pn" id="fbv3-pn"${FBV3.mang?"":" hidden"}></section>
   <div class="tq3-g"><section class="card"><h2>Doanh số chốt và quảng cáo theo ngày</h2>${chart}</section><section class="card"><h2>Doanh thu, chi phí, lợi nhuận</h2>${plH}</section></div>
   ${nh}</div></div>`
   +srcNote("Doanh thu: đơn giao thành công trên Pancake (cùng số các trang khác). Giá vốn, phí ship: Sheet Pancake theo từng đơn. Quảng cáo: Facebook Ads cộng thuế. Chi riêng, chi chung: Sổ chi phí. Tỷ lệ hoàn dự kiến: tỷ lệ hoàn thật tháng gần nhất đã chốt."+(PV?` So kỳ trước: cùng ngày tháng trước (${fbvVn(PV.pf)}–${fbvVn(PV.pt)}).`:""));
  m.innerHTML=FBV3_CSS+html;
  fbvBind(m);fbv3Bind(m);
}
function fbv3Md(i){
  const x=FBV3.V[i];if(!x)return;const TABN={bh:"Quảng cáo · Digital",sale:"Team Sale",sp:"Sản phẩm",tbc:"Báo cáo các tháng",pl:"Tổng quan"};
  openPop(`<div class="tq3-md"><div class="tq3-mh">${kpIco("Cảnh báo",{red:"red",amb:"amb",grn:"grn"}[x.c]||"")}<div><h2>${esc(x.t)}</h2><p>${esc(x.s||"")}</p></div></div>${x.de?`<div class="tq3-mde">Đề xuất: ${esc(x.de.replace(/^./,ch=>ch.toLowerCase()))}</div>`:""}
   <div class="tq3-mact">${x.tab?`<button type="button" class="btn pri" data-fbv3go>Mở tab ${esc(TABN[x.tab]||"")} ↗</button>`:""}<button type="button" class="btn" data-fbv3give>Giao việc</button><button type="button" class="btn" data-fbv3bo>Bỏ qua</button></div>
   ${x.rows&&x.rows.length?`<div class="tq3-tw"><table class="tq3-t"><thead><tr>${x.hd.map((h,j)=>`<th${j?' class="n"':""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${x.rows.map(r=>`<tr>${r.map((v,j)=>`<td class="${j?"n":"w"}">${esc(String(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:""}</div>`);
  const p=document.getElementById("popIn");if(!p)return;
  const g=p.querySelector("[data-fbv3go]");if(g)g.onclick=()=>{closePop(true);FBD.tab=x.tab;renderMain();scrollTo(0,0)};
  p.querySelector("[data-fbv3bo]").onclick=()=>tq3BoSet("fb",x.t);
  p.querySelector("[data-fbv3give]").onclick=()=>{closePop(true);ccGive({k:"fb3:"+PERIOD.to.slice(0,7)+":"+x.t,t:x.t,s:x.s,de:x.de||x.t,who:x.who})}}
function fbv3Bind(m){tq3BoBind(m);
  const box=m.querySelector(".tq3x");if(!box)return;const pn=box.querySelector("#fbv3-pn");
  const draw=()=>{box.querySelectorAll("[data-fbv3o]").forEach(x=>x.classList.toggle("sel",x.dataset.fbv3o===FBV3.mang));const p=FBV3.pn[FBV3.mang];pn.hidden=!p;
    pn.innerHTML=p?`<div class="tq3-ph"><h2>Chi tiết · ${p[0]}</h2><button type="button" class="tq3-x" data-fbv3x>Đóng ✕</button></div><div class="tq3-mets">${p[1]()}</div>`:""};
  draw();
  box.addEventListener("click",e=>{const el=s=>e.target.closest(s);let x;
    if((x=el("[data-fbv3o]"))){FBV3.mang=FBV3.mang===x.dataset.fbv3o?"":x.dataset.fbv3o;draw();if(FBV3.mang)pn.scrollIntoView({behavior:"smooth",block:"nearest"})}
    else if(el("[data-fbv3x]")){FBV3.mang="";draw()}
    else if((x=el("[data-fbv3v]")))fbv3Md(+x.dataset.fbv3v);
    else if((x=el("[data-fbv3g]")))box.querySelectorAll(`[data-fbv3k="${x.dataset.fbv3g}"]`).forEach(r=>r.hidden=!r.hidden);
    else if((x=el("[data-fbv3t]"))){const k=x.dataset.fbv3t,R=box.querySelectorAll(`[data-fbv3s="${k}"]`),open=R.length&&R[0].hidden;R.forEach(r=>r.hidden=!open);const u=box.querySelector(`[data-car="${k}"]`);if(u)u.textContent=open?"▾":"▸"}
    else if(el("[data-fbv3hide]")){if(innerWidth>1380){FBV3.hideAl=1;box.classList.add("closed")}else box.classList.remove("drawer")}
    else if(el("[data-fbv3al]")){if(innerWidth>1380){FBV3.hideAl=0;box.classList.remove("closed")}else box.classList.toggle("drawer")}})}
const FBV3_CSS=`<style>.fbv3-tq{display:grid;gap:10px}.fbv3-tq .card{margin:0}.fbv3-tab .tq3-go{text-align:right}
.fbv3-pr{display:flex;align-items:center;gap:10px;padding:8px 12px;background:#f8f9fc;border-radius:10px;margin-bottom:6px}.fbv3-pb{flex:1;min-width:0}.fbv3-pb small{display:block;color:#6b7280;font-size:11.5px}.fbv3-pb b{font-size:16px;font-weight:700}.fbv3-pb em{font-style:normal;color:#6b7280;font-size:11.5px;margin-left:5px}.fbv3-op{font-size:14px;color:#9aa1b5;font-weight:600}
.fbv3-pi{display:grid;grid-template-columns:minmax(0,1fr) auto 56px;gap:8px;padding:7px 2px;border-top:1px solid #eef0f5;font-size:13px;align-items:center}.fbv3-pi.tg{cursor:pointer}.fbv3-pi.tg:hover{background:#f6f6fe}.fbv3-pi u{display:inline-block;width:14px;text-decoration:none;color:#8a91a5}.fbv3-pi i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:7px}.fbv3-pi em{font-style:normal;color:#6b7280;text-align:right}.fbv3-pi.sub{font-size:12.5px;color:#4b5563;padding-left:24px}.fbv3-pn{font-weight:700;border-top:2px solid #e3e6ee}
.fbv3-bad td{background:rgba(240,160,32,.07)}.fbv3-kid td{background:#fafbfe;font-size:12.5px;color:#4b5563}.fbv3-kid td:first-child{padding-left:24px}
.fbv3-at{display:flex;gap:6px;margin:6px 0 2px}.fbv3-at button{border:1px solid #e3e6ee;background:#fff;border-radius:7px;padding:3px 9px;font:inherit;font-size:12px;cursor:pointer}.fbv3-at button.on{background:#4b54d1;color:#fff;border-color:#4b54d1}
.fbv3-ck{display:flex;gap:8px;padding:6px 2px;border-top:1px solid #eef0f5;font-size:12.5px}.fbv3-ck i{font-style:normal}
@media(max-width:1100px){.fbv3-tq{grid-template-columns:repeat(2,minmax(0,1fr))!important}}</style>`;

/* 11/12 CEO: tab Sản phẩm, Báo cáo các tháng thêm hàng ô số trên cùng (kiểu Tổng quan); bảng bên dưới giữ nguyên */
function fbv3Kp(list){return `<div class="tq3-kp">${list.map(([l,v,ch,sub,st])=>`<div class="card tq3-k"><div class="tq3-hd">${kpIco(l,st||"")}<small>${esc(l)}</small></div><div class="tq3-v">${v}</div>${ch?`<small>${ch}</small>`:""}${sub?`<small class="tq3-s2">${sub}</small>`:""}</div>`).join("")}</div>`}
const fbv3Chg=(a,b,low)=>{if(!b||a==null)return "";const v=(a-b)/b,up=v>=0;return `<b class="${up!==!!low?"tq3-up":"tq3-dn"}">${up?"↑":"↓"} ${(Math.abs(v)*100).toFixed(1).replace(".",",")}%</b> so kỳ trước`};
function fbv3SpKp(){try{
  const X0=fbvData(),X=X0.tam?{...X0,gv:X0.tam.gv,ship:X0.tam.ship,shipRet:X0.tam.shipRet,lai:X0.tam.lai}:X0;if(!X.days.length)return "";
  const L=fbvLines(X),S=a=>a.reduce((s,x)=>s+x.q,0),dt=L.dtAll,q=S(L.lines),lg=L.lines.reduce((s,x)=>s+x.lg,0),ok=L.lines.filter(x=>x.spend&&!/Lỗ|Dưới/.test(x.dg)).length,ads=L.lines.filter(x=>x.spend).length;
  /* không so kỳ trước: số theo sản phẩm tháng 11 lấy cách khác (thấp hơn doanh số chốt cùng kỳ), so sẽ ra mức tăng ảo */
  const LP=null,lgP=0,SPx=fbv3Sp(),miss=(FBM.miss||[]).length;
  return fbv3Kp([["Doanh thu theo sản phẩm",tr(dt),LP?fbv3Chg(dt,LP.dtAll):"",nf(L.lines.length)+" nhóm hàng"],["Số lượng bán",nf(q),LP?fbv3Chg(q,S(LP.lines)):"","sản phẩm"],
    ["Lãi gộp sản phẩm",tr(lg),LP?fbv3Chg(lg,lgP):"",(dt?tbP(lg,dt):"—")+" biên gộp · chưa trừ ship, quảng cáo"],
    ["Nhóm gánh được quảng cáo",ads?nf(ok)+"/"+nf(ads):"—","",ads-ok?nf(ads-ok)+" nhóm dưới hòa vốn hoặc lỗ":"không nhóm nào dưới hòa vốn",ads-ok?"amb":"grn"],
    ["Sản phẩm đang chạy",SPx?nf(SPx.run):"—","",(SPx?nf(SPx.gift)+" quà tặng · "+nf(SPx.cb)+" combo":"")+(miss?" · "+nf(miss)+" mã chưa có giá thành":""),miss?"amb":""]])}catch(e){console.error("Ô số tab Sản phẩm lỗi:",e);return ""}}
/* ---------- Vận hành ---------- */
function fbvOps(m){
  adfLoad();fbsLoad();fbcLoad();adfMergeDays();
  const X=fbvData(),A=X.A,dt=X.dt;
  if(!X.days.length){m.innerHTML=H("Facebook · Hiệu quả Marketing & Sale","Kỳ này chưa có số.");return}
  const L=fbvLines(X),AL=fbvAlerts(X,L),todo=fbbcTodo({canh:AL.AW.canh.concat(AL.AM.canh)}),hr=A.giao+A.hoan?A.hoan/(A.giao+A.hoan):0,adsMax=AL.adsMax;
  const kp=`<div class="grid kpis">${kpi(X.dk!=null?"Doanh thu dự kiến":"Doanh thu thực",tr(X.dk!=null?X.dk:dt),X.dk!=null?fbvDkTxt(X):"đơn giao thành công · cùng số trang quản trị")}${kpi("Doanh thu chốt",tr(A.dtChot),nf(A.chot)+" đơn chốt · gồm đơn đang giao, sẽ hoàn")}${kpi("Đơn tạo",nf(A.tao),"chốt "+tbP(A.chot,A.tao)+" · hủy "+tbP(A.huy,A.tao))}${kpi("Chi phí quảng cáo",tr(X.qcRaw),"trước thuế · "+tbP(X.qcRaw,X.dk||dt)+(X.dk!=null?" doanh thu dự kiến":" doanh thu thực")+" · ngưỡng "+tbP(adsMax,1))}${kpi("ROAS · chi / đơn chốt",tbX(X.qcRaw?A.dtChot/X.qcRaw:null),A.chot?nf(Math.round(X.qcRaw/A.chot))+"đ / đơn chốt":"")}${kpi("Hoàn",tbP(hr,1),nf(A.hoan)+" đơn · ngưỡng "+tbP(FBBC_HOAN,1),hr>FBBC_HOAN?"var(--red)":"")}</div>`;
  const td=`<section class="card" style="padding:10px 14px"><div class="tb-todo"><b>Việc cần làm (${todo.length}):</b>${todo.length?todo.map(x=>`<span class="pill ${x.lv==="r"?"red":"amb"}">${x.team?esc(x.team)+": ":""}${esc(x.t)}</span>`).join(""):`<span class="hint">không có việc gấp</span>`}</div></section>`;
  const row=(l,v)=>`<div class="row"><span>${l}</span><b>${v}</b></div>`,al=a=>`<div class="tb-al tb-${a.lv}" style="margin:8px 0 0"><b>${a.lv==="g"?"✓ ":""}${esc(a.t)}</b>${a.d?esc(a.d):""}</div>`;
  const card=(ic,bg,n,st,rows,als)=>`<div class="tb-team"><h3><span class="tb-ico" style="background:${bg}">${ic}</span>${n}<span style="margin-left:auto">${tbPill(st)}</span></h3>${rows}${als||""}</div>`;
  const C=AL.camps,sp=(f,t)=>C.filter(c=>t?c.typ===t:c.typ!=="Tin nhắn").reduce((a,c)=>a+(+c[f]||0),0),rw=sp("spend")?sp("rev")/sp("spend"):null,ri=sp("spend","Tin nhắn")?sp("rev","Tin nhắn")/sp("spend","Tin nhắn"):null;
  const bad=L.lines.filter(x=>/Lỗ|Dưới/.test(x.dg)),good=L.lines.filter(x=>x.pri==="Đẩy mạnh");
  const P=AL.P,kpiN=typeof FBS_KPI!=="undefined"?FBS_KPI:[],K=P?P.list.filter(x=>kpiN.includes(x.n)).sort((a,b)=>b.dt-a.dt):[],O=P?P.list.filter(x=>!kpiN.includes(x.n)):[],oS=f=>O.reduce((a,x)=>a+(+x[f]||0),0);
  const hd=P?P.list.reduce((a,x)=>a+(x.hd||0),0):0,mgr=P?P.list.find(x=>/quản lý/.test(x.n)):null,src=AL.src,sT=src.reduce((a,x)=>a+x.rev,0),lw=AL.last2;
  const cards=`<h3 style="margin:4px 0 8px">Hiệu quả từng team</h3><div class="tb-teams tb-2">
   ${card("📣","rgba(24,119,242,.12)","Digital (quảng cáo)",bad.length||X.qcRaw/(X.dk||dt)>adsMax?"Theo dõi":"Tốt",
     row("Chi quảng cáo (trước thuế)",tr(X.qcRaw)+" · "+tbP(X.qcRaw,X.dk||dt))+row("ROAS chuyển đổi · tin nhắn",tbX(rw)+" · "+(ri!=null&&ri<FBBC_ROAS_HV?`<span class="t-red">${tbX(ri)}</span>`:tbX(ri)))
     +L.lines.filter(x=>x.spend).slice(0,3).map(x=>row("ROAS "+esc(x.n),x.roas<FBBC_ROAS_HV?`<span class="t-red">${tbX(x.roas)}</span>`:tbX(x.roas))).join("")+(L.unk.qcT?row("Chiến dịch chưa gán mã",tr(L.unk.qcT)):""),
     bad.length?al({lv:"a",t:bad.map(x=>x.n).join(", ")+" dưới hòa vốn / lỗ sau quảng cáo",d:good.length?"Đề xuất: chuyển sang "+good.map(x=>x.n).join(", ")+".":""}):good.length?al({lv:"b",t:"Chuyển ngân sách quảng cáo sang "+good.map(x=>x.n).join(", "),d:""}):"")}
   ${card("☎️","rgba(91,75,219,.12)","Team Sale (chốt đơn)",K.some(x=>x.tao>=50&&x.huy/x.tao>FBBC_HUY)?"Theo dõi":"Tốt",
     (K.map(x=>row(esc(x.n),tr(x.dt)+" · "+(x.tao&&x.huy/x.tao>FBBC_HUY?`<span class="t-red">hủy ${tbP(x.huy,x.tao)}</span>`:"hủy "+tbP(x.huy,x.tao)))).join("")||row("Bán hàng theo người",`<span class="hint">chưa có số</span>`))
     +(O.length?row("Tài khoản quản lý, chưa gán",tr(oS("dt"))+" · "+nf(oS("tao"))+" đơn"):"")+row("TB / đơn chốt",A.chot?nf(Math.round(A.dtChot/A.chot))+"đ":"—"),
     K.filter(x=>x.tao>=50&&x.huy/x.tao>FBBC_HUY).slice(0,1).map(x=>al({lv:"r",t:`${x.n} hủy ${tbP(x.huy,x.tao)} (ngưỡng ${tbP(FBBC_HUY,1)})`,d:"Đề xuất: nghe lại cuộc gọi, sửa kịch bản chốt."})).join(""))}
   ${card("📦","rgba(224,49,49,.1)","CSKH & giao hàng",hr>FBBC_HOAN+0.02?"Kém":hr>FBBC_HOAN?"Theo dõi":"Tốt",
     row("Đơn hoàn · tỷ lệ",`<span${hr>FBBC_HOAN?' class="t-red"':""}>${nf(A.hoan)} · ${tbP(hr,1)}</span>`)+(hd?row("Doanh thu bị hoàn",tr(hd)):"")+row("Ship hoàn hai chiều",tr(X.shipRet))
     +(mgr&&mgr.giao+mgr.hoan?row("Hoàn ở tài khoản quản lý",nf(mgr.hoan)+" · "+tbP(mgr.hoan,mgr.giao+mgr.hoan)):"")+row("Tỷ lệ hoàn dự kiến cho đơn đang giao",tbP(X.RT.r,1)+(X.RT.ym?" (thật T"+X.RT.ym.slice(5)+")":"")),
     lw&&lw[0].hoan>=20&&lw[1].hoan>lw[0].hoan*1.3?al({lv:"r",t:`Tuần ${lw[1].a}–${lw[1].b} hoàn tăng ${tbP(lw[1].hoan-lw[0].hoan,lw[0].hoan)}`,d:"Đề xuất: gọi xác nhận trước giao, ghi lý do hoàn từng đơn."}):hr>FBBC_HOAN?al({lv:"a",t:"Hoàn vượt ngưỡng",d:"Đề xuất: gọi xác nhận trước giao, ghi lý do hoàn từng đơn."}):"")}
   ${card("🛒","rgba(23,128,74,.12)","Nguồn đơn & trang bán hàng",lw&&lw[1].dtChot<lw[0].dtChot*0.85?"Theo dõi":"Tốt",
     src.filter(x=>x.rev>0).slice(0,3).map(x=>row(esc(x.n),tr(x.rev)+" · "+tbP(x.rev,sT)+(x.o?" · hủy "+tbP(x.can,x.o):""))).join("")
     +(lw?row(`Doanh thu chốt tuần ${lw[0].a}–${lw[0].b} → ${lw[1].a}–${lw[1].b}`,tr(lw[0].dtChot)+" → "+tr(lw[1].dtChot))+row(`Đơn tạo tuần ${lw[1].a}–${lw[1].b}`,nf(lw[1].tao)+(lw[0].tao?" · "+(lw[1].tao>=lw[0].tao?"+":"−")+tbP(Math.abs(lw[1].tao-lw[0].tao),lw[0].tao):"")):""),"")}</div>`;
  const PR=fbvProds(fbvPDays(X)),pT=PR.reduce((a,x)=>a+x.dt,0),lineOf=x=>L.lines.find(l=>l.k===fbbcLineOf(x.n,x.g));
  const topP=PR.length?`<section class="card"><div class="card-h"><h2>Top sản phẩm bán chạy</h2><span class="hint">team thấy số bán và ROAS nhóm hàng, không thấy lãi · "Ưu tiên quảng cáo" do web tính từ lãi sau quảng cáo bên quản trị</span></div>
   ${tbl(["#","Sản phẩm","Số bán","Doanh thu","% kênh","ROAS nhóm","Ưu tiên quảng cáo"],PR.slice(0,8).map((x,i)=>{const l=lineOf(x);return `<tr><td><span class="tb-rk">${i+1}</span></td><td>${esc(x.n)}</td><td class="n">${nf(x.q)}</td><td class="n">${tr(x.dt)}</td><td class="n">${tbP(x.dt,pT)}</td><td class="n">${l&&l.roas!=null?tbX(l.roas):"—"}</td><td>${l&&l.pri?tbPill(l.pri):""}</td></tr>`}))}</section>`:"";
  const old=document.createElement("div");try{pFbdash(old,true)}catch(e){}
  /* CEO 12/12: Facebook web vận hành theo khuôn dashboard các kênh (kenhcs.js): giữ đúng chỉ số đang có, chỉ bày lại */
  if(typeof kc4Lay==="function"&&typeof FBV3_CSS==="string"){
    const st4=(rw,ls)=>`<div class="kc4-li spb4-li">${rw.map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join("")}</div>${ls||""}`;
    const al4=a=>a?`<div class="spb4-al"><i class="tb-dot" style="background:${a.lv==="r"?"#d92d20":a.lv==="a"?"#f5a524":a.lv==="g"?"#17915f":"#4b54d1"}"></i><span><b>${esc(a.t)}</b>${a.d?" · "+esc(a.d):""}</span></div>`:"";
    const kpT=[{l:X.dk!=null?"Doanh thu dự kiến":"Doanh thu thực",v:tr(X.dk!=null?X.dk:dt),s:X.dk!=null?fbvDkTxt(X):"đơn giao thành công · cùng số trang quản trị"},
      {l:"Doanh thu chốt",v:tr(A.dtChot),s:nf(A.chot)+" đơn chốt · gồm đơn đang giao, sẽ hoàn"},
      {l:"Đơn tạo",v:nf(A.tao),s:"chốt "+tbP(A.chot,A.tao)+" · hủy "+tbP(A.huy,A.tao)},
      {l:"Chi phí quảng cáo",v:tr(X.qcRaw),s:"trước thuế · "+tbP(X.qcRaw,X.dk||dt)+(X.dk!=null?" doanh thu dự kiến":" doanh thu thực")+" · ngưỡng "+tbP(adsMax,1)},
      {l:"ROAS · chi / đơn chốt",v:tbX(X.qcRaw?A.dtChot/X.qcRaw:null),s:A.chot?nf(Math.round(X.qcRaw/A.chot))+"đ / đơn chốt":""},
      {l:"Hoàn",v:`<span class="${hr>FBBC_HOAN?"tq3-dn":""}">${tbP(hr,1)}</span>`,s:nf(A.hoan)+" đơn · ngưỡng "+tbP(FBBC_HOAN,1)}];
    const TC=["#e8357c","#3b5bdb","#7a4fe0","#f5a04a","#9aa1b5"],sR=src.filter(x=>x.rev>0);let ac=0;
    const cg=sR.length&&sT?sR.map((x,i)=>{const a=ac/sT*100;ac+=x.rev;return `${TC[i%TC.length]} ${a.toFixed(2)}% ${(ac/sT*100).toFixed(2)}%`}).join(","):"#eef0f5 0 100%";
    const co=`<section class="card spb4-co"><h2>Nguồn đơn &amp; trang bán hàng</h2><div class="tb2-rev"><div class="tb-donut" style="background:conic-gradient(${cg})"><div class="ct">Doanh thu chốt<b>${tr(sT)}</b></div></div>
      <table class="tb2-t"><thead><tr><th>Nguồn</th><th class="n">Doanh thu</th><th class="n">Tỷ trọng</th></tr></thead><tbody>${sR.map((x,i)=>`<tr><td><span class="tb-dot" style="background:${TC[i%TC.length]}"></span>${esc(x.n)}${x.o?`<br><small class="hint">hủy ${tbP(x.can,x.o)}</small>`:""}</td><td class="n"><b>${tr(x.rev)}</b></td><td class="n">${tbP(x.rev,sT)}</td></tr>`).join("")||`<tr><td colspan="3" class="hint">Chưa có số.</td></tr>`}</tbody></table></div></section>`;
    const sDg=bad.length||X.qcRaw/(X.dk||dt)>adsMax?"Theo dõi":"Tốt",sSl=K.some(x=>x.tao>=50&&x.huy/x.tao>FBBC_HUY)?"Theo dõi":"Tốt",sCs=hr>FBBC_HOAN+0.02?"Kém":hr>FBBC_HOAN?"Theo dõi":"Tốt",sNg=lw&&lw[1].dtChot<lw[0].dtChot*0.85?"Theo dõi":"Tốt";
    const subT=[{l:"Digital (quảng cáo)",v:tr(X.qcRaw),s:tbPill(sDg)+" chi quảng cáo trước thuế · "+tbP(X.qcRaw,X.dk||dt),
        sp:st4([["ROAS chuyển đổi · tin nhắn",tbX(rw)+" · "+(ri!=null&&ri<FBBC_ROAS_HV?`<span class="t-red">${tbX(ri)}</span>`:tbX(ri))]].concat(L.lines.filter(x=>x.spend).slice(0,3).map(x=>["ROAS "+esc(x.n),x.roas<FBBC_ROAS_HV?`<span class="t-red">${tbX(x.roas)}</span>`:tbX(x.roas)]),L.unk.qcT?[["Chiến dịch chưa gán mã",tr(L.unk.qcT)]]:[]))},
      {l:"Team Sale (chốt đơn)",v:A.chot?nf(Math.round(A.dtChot/A.chot))+"đ":"—",s:tbPill(sSl)+" TB / đơn chốt",
        sp:st4((K.length?K.map(x=>[esc(x.n),tr(x.dt)+" · "+(x.tao&&x.huy/x.tao>FBBC_HUY?`<span class="t-red">hủy ${tbP(x.huy,x.tao)}</span>`:"hủy "+tbP(x.huy,x.tao))]):[["Bán hàng theo người",`<span class="hint">chưa có số</span>`]]).concat(O.length?[["Tài khoản quản lý, chưa gán",tr(oS("dt"))+" · "+nf(oS("tao"))+" đơn"]]:[]))},
      {l:"CSKH & giao hàng",v:tbP(hr,1),red:hr>FBBC_HOAN,s:tbPill(sCs)+" "+nf(A.hoan)+" đơn hoàn",
        sp:st4((hd?[["Doanh thu bị hoàn",tr(hd)]]:[]).concat([["Ship hoàn hai chiều",tr(X.shipRet)]],mgr&&mgr.giao+mgr.hoan?[["Hoàn ở tài khoản quản lý",nf(mgr.hoan)+" · "+tbP(mgr.hoan,mgr.giao+mgr.hoan)]]:[],[["Tỷ lệ hoàn dự kiến cho đơn đang giao",tbP(X.RT.r,1)+(X.RT.ym?" (thật T"+X.RT.ym.slice(5)+")":"")]]),
        lw&&lw[0].hoan>=20&&lw[1].hoan>lw[0].hoan*1.3?al4({lv:"r",t:`Tuần ${lw[1].a}–${lw[1].b} hoàn tăng ${tbP(lw[1].hoan-lw[0].hoan,lw[0].hoan)}`,d:"Đề xuất: gọi xác nhận trước giao, ghi lý do hoàn từng đơn."}):hr>FBBC_HOAN?al4({lv:"a",t:"Hoàn vượt ngưỡng",d:"Đề xuất: gọi xác nhận trước giao, ghi lý do hoàn từng đơn."}):"")},
      {l:"Doanh thu chốt theo tuần",v:lw?tr(lw[1].dtChot):"—",s:tbPill(sNg)+(lw?` tuần ${lw[1].a}–${lw[1].b}`:""),
        sp:lw?st4([[`Doanh thu chốt tuần ${lw[0].a}–${lw[0].b} → ${lw[1].a}–${lw[1].b}`,tr(lw[0].dtChot)+" → "+tr(lw[1].dtChot)],[`Đơn tạo tuần ${lw[1].a}–${lw[1].b}`,nf(lw[1].tao)+(lw[0].tao?" · "+(lw[1].tao>=lw[0].tao?"+":"−")+tbP(Math.abs(lw[1].tao-lw[0].tao),lw[0].tao):"")]]):`<div class="kc4-sp"></div>`}];
    /* CEO 12/12 chọn phương án B (demo-facebook-van-hanh-B-12-12.html): bỏ 3 nút Doanh thu / team Sale / team Digital (setup.js),
       dưới trang có sẵn 2 báo cáo chuyên sâu = đủ số 2 trang team. Ô CSKH & giao hàng, Doanh thu chốt theo tuần đổi thành Mục tiêu tháng,
       Top 3 sản phẩm; số 2 ô cũ chuyển vào Báo cáo Sale chuyên sâu. Bảng sản phẩm của Digital thêm Biên sau quảng cáo (fbbcLines, cùng số quản trị),
       Đánh giá & đề xuất, nút Top doanh thu / Top biên lợi nhuận (bỏ bảng Top sản phẩm riêng). Bảng xếp hạng người có huy hiệu hạng 1-2-3. */
    const fb4See=pg=>{try{return visibleMods().some(mo=>modGroups(mo).some(g=>g[1].some(i=>i&&i[0]===pg)))}catch(e){return false}};
    const fb4Grab=pg=>{if(!fb4See(pg)||!PAGES[pg])return null;const t=document.createElement("div");try{PAGES[pg](t)}catch(e){console.warn("Facebook: bỏ khối "+pg,e);return null}const ph=t.querySelector(":scope > .ph");if(ph)ph.remove();return t};
    const fb4Md=i=>i<3?`<span class="fb4-md fb4-m${i+1}">${i+1}</span>`:"",fb4Hd=t=>[...t.querySelectorAll("thead tr:last-child th")].map(x=>x.textContent.trim()),fb4C=(r,i)=>r&&i>=0&&r.children[i]?r.children[i].textContent.replace(/[▸▾]/g,"").trim():"",fb4N=x=>+(String(x).match(/-?[\d.,]+/)||["0"])[0].replace(/\./g,"").replace(",",".");
    const fb4Pl=x=>pill(x,/Lỗ|Dưới/.test(x)?"red":/mỏng|Sát/.test(x)?"amb":"grn");
    const dgD=fb4Grab("dg_tq"),slD=fb4Grab("fb_sale"),old4=subT.slice(2,4);if(dgD)dgD.querySelectorAll(".adq-dc").forEach(x=>x.remove());/* CEO 12/12: bỏ dải 5 ô chi quảng cáo sau thuế, đơn xác nhận, giá data, giá tin nhắn ở trang Facebook */
    /* CEO 12/12: ô Digital / Team Sale bỏ dòng cảnh báo (đã có ở Việc cần làm), thay bằng nút Xem chi tiết mở báo cáo chuyên sâu bên dưới */
    if(dgD)subT[0].o="dg";if(slD)subT[1].o="sl";
    const dgT=dgD?[...dgD.querySelectorAll("table")]:[],pT4=dgT.find(t=>fb4Hd(t).includes("Nhân sự")),sT4=dgT.find(t=>{const h=fb4Hd(t);return h.includes("Sản phẩm")&&h.includes("Tỷ trọng")});
    if(dgD){const t4=[];
      if(pT4){const h=fb4Hd(pT4),iM=h.indexOf("Mục tiêu"),iD=h.indexOf("Đạt"),iR=h.indexOf("Doanh số"),R=[...pT4.querySelectorAll("tbody tr")],tot=R.find(r=>r.classList.contains("tot")),pc=r=>fb4N(fb4C(r,iD));
        if(iM>=0&&tot&&/\d/.test(fb4C(tot,iM))){const P=R.filter(r=>!r.classList.contains("tot")&&!r.classList.contains("phu")&&/\d/.test(fb4C(r,iM))).sort((a,b)=>pc(b)-pc(a));
          t4.push({l:"Mục tiêu tháng",v:fb4C(tot,iD)||"—",s:fb4Pl(pc(tot)>=100?"Đạt":"Theo dõi")+" "+esc(fb4C(tot,iR))+" / "+esc(fb4C(tot,iM))+" mục tiêu",
            sp:st4(P.slice(0,4).map((r,i)=>[fb4Md(i)+esc(fb4C(r,1)),`<span class="fb4-bar"><i style="width:${Math.min(100,pc(r))}%"></i></span>${pc(r)}%`]))})}
        else t4.push({l:"Mục tiêu tháng",v:"—",s:"chọn cả tháng và nhập mục tiêu để xem tiến độ",sp:`<div class="kc4-sp"></div>`})}
      if(sT4){const h=fb4Hd(sT4),iN=h.indexOf("Sản phẩm"),iT=h.indexOf("Tỷ trọng"),iR=h.indexOf("Doanh số"),iO=h.indexOf("ROAS"),R=[...sT4.querySelectorAll("tbody tr")].filter(r=>!r.classList.contains("adq-con")&&!r.classList.contains("tot")).slice(0,3);
        if(R.length)t4.push({l:"Top 3 sản phẩm bán chạy",v:(Math.round(R.reduce((a,r)=>a+fb4N(fb4C(r,iT)),0)*10)/10).toString().replace(".",",")+"%",s:R.length+" sản phẩm chiếm doanh số quảng cáo",
          sp:st4(R.map((r,i)=>[(i+1)+". "+esc(fb4C(r,iN)),esc(fb4C(r,iR))+" · ROAS "+esc(fb4C(r,iO))]))})}
      if(t4.length===2)subT.splice(2,2,...t4)}
    /* web vận hành có lớp che lãi / biên (opsview.js): CEO chốt 12/12 chỉ tài khoản CEO thấy cột biên và nút Top biên (bảng gắn data-opsv-ceo) */
    const fb4Ops=typeof OPSV==="function"&&OPSV(),fb4B=!fb4Ops||(typeof execFull==="function"&&execFull());
    if(sT4){const h=fb4Hd(sT4),iN=h.indexOf("Sản phẩm"),iC=h.indexOf("% CP sau thuế"),tb=sT4.querySelector("tbody"),G=[];
      sT4.querySelector("thead tr:last-child").insertAdjacentHTML("beforeend",(fb4B?`<th class="n">Biên sau quảng cáo</th>`:"")+`<th>Đánh giá &amp; đề xuất</th>`);
      [...tb.children].forEach(r=>{if(r.classList.contains("adq-con")){r.insertAdjacentHTML("beforeend",fb4B?"<td></td><td></td>":"<td></td>");if(G.length)G[G.length-1].push(r);return}
        const l=L.lines.find(x=>x.k!=="KH"&&x.k===fbbcLineOf(fb4C(r,iN))),cp=r.children[iC],ov=cp&&fb4N(cp.textContent)/100>adsMax,ev=[];G.push([r]);r._b=l&&l.conPct!=null?l.conPct:null;
        if(ov)ev.push("% CP vượt "+tbP(adsMax,1));if(l&&l.pri)ev.push("QC: "+l.pri.toLowerCase());
        r.insertAdjacentHTML("beforeend",(fb4B?`<td class="n"><b>${r._b==null?"—":tbP(r._b,1)}</b></td>`:"")+`<td class="wrap fb4-ev">${l&&l.dg?fb4Pl(l.dg):ov?pill("Cảnh báo","red"):""}${ev.length?`<small>${esc(ev.join(" · "))}</small>`:""}</td>`)});
      if(fb4B&&FB4S==="bien"){G.sort((a,b)=>(b[0]._b==null?-1e9:b[0]._b)-(a[0]._b==null?-1e9:a[0]._b));G.forEach(g=>g.forEach(r=>tb.appendChild(r)))}
      G.forEach((g,i)=>{const c=g[0].querySelector(".adq-rk");if(c)c.textContent=i+1});
      const sec=sT4.closest("section"),seg=sec&&sec.querySelector(".card-h .adq-seg");if(sec&&fb4Ops&&fb4B)sec.dataset.opsvCeo="1";
      if(seg&&fb4B)seg.insertAdjacentHTML("afterbegin",`<span class="fb4-tg"><button type="button" class="${FB4S!=="bien"?"on":""}" data-fb4sort="dt">Top doanh thu</button><button type="button" class="${FB4S==="bien"?"on":""}" data-fb4sort="bien">Top biên lợi nhuận</button></span>`)}
    [dgD,slD].forEach(x=>{if(!x)return;x.querySelectorAll("table").forEach(t=>{const h=fb4Hd(t);if(!(h.includes("Nhân sự")||h.includes("Người xử lý đơn")))return;
      let i=0;t.querySelectorAll("tbody tr").forEach(r=>{const c=r.children[0];if(!c)return;const k=c.querySelector(".pc-rk")||c;const n=+k.textContent.trim();if(n>=1&&n<=3&&!r.classList.contains("tot")){if(k===c)c.innerHTML=fb4Md(n-1);else k.outerHTML=fb4Md(n-1)}i++})})});
    const side=`<aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2></div>${todo.length?todo.map(x=>`<div class="tq3-al" style="cursor:default">${kpIco("Cảnh báo",x.lv==="r"?"red":"amb")}<span class="tq3-at"><b>${x.team?esc(x.team)+": ":""}${esc(x.t)}</b></span></div>`).join(""):`<p class="hint">Không có việc gấp.</p>`}</aside>`;
    const css=`<style>.spb4 .kc4-r1{grid-template-columns:minmax(0,.9fr) minmax(0,1.3fr) 260px}.spb4 .kc4-q{grid-template-columns:repeat(2,minmax(0,1fr))}.spb4 .kc4-q .tq3-tile{padding:12px 16px}.spb4 .kc4-q .kc4-l{min-height:0;height:auto}
.spb4 .spb4-li{margin-top:6px}.spb4 .spb4-li div{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:2px 0}.spb4 .spb4-li span{color:#6b7280;white-space:normal}.spb4 .spb4-li b{font-weight:500;text-align:right}
.spb4 .spb4-al{margin-top:8px;padding-top:6px;border-top:1px solid #eef0f5;font-size:12px;color:#4b5263;display:flex;gap:6px;align-items:baseline}.spb4 .spb4-al .tb-dot{flex:none}
.spb4 .spb4-co .tb-donut{width:180px;height:180px}.spb4 .spb4-co .tb-donut::after{inset:30px}.spb4 .spb4-co .tb-donut .ct b{font-size:20px}
@media(max-width:1100px){.spb4 .kc4-r1{grid-template-columns:minmax(0,1fr)}}</style>`;
    const c4=dgD?`<div class="tq3x kc4x spb4 fb4-2"><div class="kc4-q">${kc4Sub(old4,null,"data-fb4x")}</div></div>`:"",sec4=(k,t,hint,id,extra)=>`<details class="card fb4-sec" data-fb4sec="${k}"${FB4O[k]===false?"":" open"}><summary><b>${t}</b> <span class="hint">· ${hint}</span></summary><div id="${id}"></div>${extra||""}</details>`;
    const deep=(dgD?sec4("dg","Báo cáo quảng cáo chuyên sâu","chỉ số, xếp hạng nhân sự, nhận định, sản phẩm theo quảng cáo, video","fb4-dg"):"")+(slD||c4?sec4("sl","Báo cáo Sale chuyên sâu","chỉ số, xếp hạng sale, chất lượng đơn, thất thoát, cảnh báo, hoàn, theo tuần","fb4-sl",c4):"");
    const css4=`<style>.spb4 .kc4-r1>.kc4-q{grid-auto-rows:auto}/* CEO 12/12: ô cao theo chữ, không kéo dãn để trống */#fb4-sl .pc-t tbody tr:not(.pc-tot) .pv{font-weight:400}/* CEO 12/12: số bảng xếp hạng sale không đậm, cho bằng các bảng trên */.fb4-sec{margin-top:12px}.fb4-sec>summary{cursor:pointer;font-size:16px;padding:2px 0}.fb4-sec[open]>summary{margin-bottom:10px}.fb4-2 .kc4-q{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
.fb4-md{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;font-size:11px;font-weight:700;color:#fff;margin-right:6px;vertical-align:middle}.fb4-m1{background:linear-gradient(135deg,#f7c948,#e0a800)}.fb4-m2{background:linear-gradient(135deg,#cfd5df,#9aa3b2)}.fb4-m3{background:linear-gradient(135deg,#e7a46b,#c1733a)}
.fb4-bar{display:inline-block;width:70px;height:6px;border-radius:4px;background:#eef0f5;margin-right:6px;vertical-align:middle}.fb4-bar i{display:block;height:6px;border-radius:4px;background:#17915f}
.fb4-ev{white-space:nowrap}.fb4-ev small{display:block;color:#6b7280;font-size:11.5px;white-space:normal}
.fb4-tg{display:inline-flex;gap:3px;background:#f2f3f8;border-radius:9px;padding:3px;margin-right:8px}.fb4-tg button{border:0;background:none;font:inherit;font-size:12.5px;font-weight:600;padding:4px 10px;border-radius:7px;cursor:pointer;color:#555b6e}.fb4-tg button.on{background:#fff;color:#4b54d1;box-shadow:0 1px 3px rgba(0,0,0,.08)}</style>`;
    m.innerHTML=H("Facebook",`${esc(pLabel())} · số tự cập nhật mỗi sáng từ Pancake, Facebook Ads`)+FBV3_CSS+css+css4+`<div class="tq3x kc4x spb4">`+kc4Lay({kp:kpT,co,sub:subT,side,at:"data-fb4o"})+`</div>`+(sT4?"":topP)+deep
     +`<details class="card"><summary><b>Số chi tiết: chỉ số theo ngày, nguồn đơn, nhân viên, nhóm sản phẩm</b></summary>${old.innerHTML.replace(/^<div class="ph">[\s\S]*?<\/div><\/div>/,"")}</details>`
     +srcNote("Pancake (đơn, doanh thu theo ngày tạo đơn), Facebook Ads (chi phí), Sheet Pancake (sản phẩm).");
    fbvBind(m);
    [["fb4-dg",dgD],["fb4-sl",slD]].forEach(([id,x])=>{const a=x&&m.querySelector("#"+id);if(a)a.append(...x.childNodes)});
    m.querySelectorAll("[data-fb4sec]").forEach(d=>d.addEventListener("toggle",()=>{FB4O[d.dataset.fb4sec]=d.open}));
    m.querySelectorAll("[data-fb4o]").forEach(t=>t.onclick=()=>{const d=m.querySelector(`[data-fb4sec="${t.dataset.fb4o}"]`);if(!d)return;d.open=true;FB4O[t.dataset.fb4o]=true;d.scrollIntoView({behavior:"smooth",block:"start"})});
    m.querySelectorAll("[data-fb4sort]").forEach(b=>b.onclick=e=>{e.stopPropagation();FB4S=b.dataset.fb4sort;renderMain()});
    /* số quảng cáo tải chậm hơn trang: chưa có bảng nhân sự / sản phẩm thì vẽ lại vài lần (không vẽ khi đang gõ) */
    if(dgD&&!(sT4&&pT4)){if(FB4R<6){FB4R++;setTimeout(()=>{const a=document.activeElement;if(PAGE==="bc_fb"&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))renderMain()},2000)}}else FB4R=0;
    return}
  m.innerHTML=H("Facebook · Hiệu quả Marketing & Sale",`${esc(pLabel())} · số tự cập nhật mỗi sáng từ Pancake, Facebook Ads`)+kp+td+cards+topP
   +`<details class="card"><summary><b>Số chi tiết: chỉ số theo ngày, nguồn đơn, nhân viên, nhóm sản phẩm</b></summary>${old.innerHTML.replace(/^<div class="ph">[\s\S]*?<\/div><\/div>/,"")}</details>`
   +srcNote("Pancake (đơn, doanh thu theo ngày tạo đơn), Facebook Ads (chi phí), Sheet Pancake (sản phẩm).");
  fbvBind(m);
}
var FB4S="dt",FB4O={},FB4R=0;/* chọn Top doanh thu / biên, khối chuyên sâu đóng-mở trên trang Facebook vận hành */
PAGES.bc_fb=m=>{if(fbdFull())return FBD.tab==="pl"?fbvAdm(m):pFbPL(m);fbvOps(m)};
