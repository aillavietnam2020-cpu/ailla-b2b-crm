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
const FBM_FROM="2026-10-22";
const FBM_P_FROM="2026-10-21";/* số theo sản phẩm Sheet Pancake có tới 20/10; từ 21/10 lấy từ dòng đơn web (chị Hoa 16/11/2026) */
async function fbmLoad(){if(FBM.busy||(FBM.raw&&Date.now()-FBM.at<600000)||typeof svApi!=="function")return;FBM.busy=1;
  try{const t=iso(new Date()),k=FBM_P_FROM+"|"+t;
    const [raw,sh]=await Promise.all([svApi("/api/hub/dieuhanh/doanhthu/fb-money").catch(()=>null),FBM.lk===k&&FBM.lines?FBM.lines:kApi(`/online/sheet?channel=FACEBOOK&from=${FBM_P_FROM}&to=${t}`).then(r=>r.lines||[]).catch(()=>null)]);
    if(!FBM.cost){const [map,cat,costs,on]=await Promise.all([kApi("/online/map?channel=FACEBOOK").catch(()=>[]),kApi("/catalog").catch(()=>null),kApi("/costs").catch(()=>[]),kApi("/online").catch(()=>null)]);
      const items=new Map(((cat&&cat.items)||[]).map(i=>[String(i.code).toLowerCase(),i])),isPack=code=>{const it=items.get(String(code).toLowerCase());return !!it&&/đóng gói|hộp|thùng|bao bì/i.test((it.grp||"")+" "+(it.name||""))&&it.cls==="NVL"};
      FBM.cost={map:Array.isArray(map)?map:[],kho:Object.fromEntries((costs||[]).map(c=>[c.item,c.avg])),alias:(on&&on.aliases)||[],isPack}}
    FBM.raw=raw;FBM.lines=sh;FBM.lk=k;FBM.at=Date.now();fbmCalc()}catch(e){console.warn("giá vốn Facebook",e)}finally{FBM.busy=0}
  if(["bc_fb","pl","exec","bc_tong"].includes(PAGE)&&!(typeof svTyping==="function"&&svTyping()))renderMain()}
function fbmCalc(){const R=FBM.raw,L=FBM.lines,C=FBM.cost;if(!R||!R.o||!L||!C)return;
  const ky=iso(new Date()).slice(0,7),cf=ttMakeCostOf({ky,mapRows:C.map,skus:D().skus||[],khoCost:C.kho,isPack:C.isPack,alias:C.alias}),by={};
  L.forEach(l=>{(by[l.order_id]=by[l.order_id]||[]).push(l)});
  const days={},miss={};
  Object.entries(R.o).forEach(([id,[d,dt,ship]])=>{if(d<FBM_FROM)return;if((by[id]||[]).some(l=>l.shop==="CSKH"))return;/* đơn CSKH tính ở Lãi lỗ CSKH, không vào Facebook Ads (chị Hoa 16/11) */const ls=by[id]||[],o=days[d]||(days[d]={n:0,dt:0,gv:0,ship:0,nAll:0,nMiss:0,dtMiss:0});o.nAll++;
    let gv=0,ok=ls.length>0;ls.forEach(l=>{const c=cf(l.sku,null,l.variant);if(c.u==null){ok=false;const k=l.sku+(l.variant?" · "+l.variant:"");const m=miss[k]||(miss[k]={n:k,q:0,why:c.why});m.q+=+l.qty||0}else gv+=c.u*(+l.qty||0)});
    if(!ok){o.nMiss++;o.dtMiss+=dt;return}o.n++;o.dt+=dt;o.gv+=gv;o.ship+=ship});
  FBM.days=days;FBM.miss=Object.values(miss).sort((a,b)=>b.q-a.q);FBM.pd=fbmProdDays(R,by,cf);FBM.ver++;fbmMerge()}
/* Số theo sản phẩm từ dòng đơn web (đơn đã gửi, từ 21/10). Dòng đơn không có tiền riêng: đơn một sản phẩm lấy đúng tiền đơn;
   đơn nhiều sản phẩm chia tiền đơn theo giá bán thực trung bình của sản phẩm trong Sheet Pancake (quà tặng giá 0 thì không nhận tiền),
   sản phẩm chưa có giá trong Sheet thì chia theo giá vốn, chưa có cả hai thì theo số lượng (chị Hoa duyệt 16/11/2026).
   Giá vốn = số lượng × giá thành trên web; mã chưa có giá thành thì để 0. Đơn chưa có dòng sản phẩm thì không vào bảng sản phẩm. */
function fbmProdDays(R,by,cf){const F=typeof FBC!=="undefined"&&FBC.raw,nm=x=>String(x||"").toLowerCase().replace(/\s+/g," ").trim(),pr={};
  if(F&&F.p&&F.sk){const a={};Object.entries(F.p).forEach(([d,r])=>{if(F._pweb&&F._pweb[d])return;r.forEach(([i,q,dt])=>{const t=a[i]||(a[i]={q:0,dt:0});t.q+=q;t.dt+=dt})});Object.entries(a).forEach(([i,t])=>{const s=F.sk[i];if(s&&t.q>0)pr[nm(s[1])]=t.dt*1000/t.q})}
  const out={};Object.entries(R.o).forEach(([id,[d,dt]])=>{if(d<FBM_P_FROM)return;const ls=by[id]||[];if(!ls.length)return;
    const it=ls.map(l=>{const q=+l.qty||0,c=cf(l.sku,null,l.variant);return {n:String(l.sku||l.name||"").trim(),q,p:pr[nm(l.sku)],u:c.u}});
    const w=it.every(x=>x.p!=null)?it.map(x=>x.p*x.q):it.every(x=>x.u!=null)?it.map(x=>x.u*x.q):it.map(x=>x.q),W=w.reduce((a,b)=>a+b,0);
    const D=out[d]||(out[d]={});it.forEach((x,j)=>{const t=D[x.n]||(D[x.n]={q:0,dt:0,gv:0});t.q+=x.q;t.dt+=it.length===1?dt:W>0?dt*w[j]/W:dt/it.length;t.gv+=(x.u||0)*x.q})});
  return out}
/* Ghép số web vào FBC.raw.days (thay ngày cùng tên của bản nạp tay cũ): g = [số đơn, tiền hàng, giá vốn, ship], h (ship hoàn) chưa có = 0. */
function fbmMerge(){if(typeof FBC==="undefined"||!FBM.days)return;if(!FBC.raw)FBC.raw={days:{}};if(!FBC.raw.days)FBC.raw.days={};if(FBC.raw._web===FBM.ver)return;
  Object.entries(FBM.days).forEach(([d,o])=>{if(o.n)FBC.raw.days[d]={g:[o.n,o.dt,o.gv,o.ship],h:[0,0],web:1};else delete FBC.raw.days[d]});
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
  const adsMax=typeof scQcMax==="function"?scQcMax():0.38;
  return {W,last2,P,src,camps,adsMax,AW:fbbcAlerts({last2,adsMax}),AM:fbbcAlerts({M,L,people:P?P.list:[],src,kpi:typeof FBS_KPI!=="undefined"?FBS_KPI:[],adsMax})};
}

/* ---------- Quản trị ---------- */
function fbvAdm(m){
  adfLoad();fbsLoad();fbcLoad();adfMergeDays();
  const X0=fbvData(),X=X0.tam?{...X0,gv:X0.tam.gv,ship:X0.tam.ship,shipRet:X0.tam.shipRet,lai:X0.tam.lai}:X0,dt=X0.tam?X0.tam.base:X0.dt,cs=X0.tam?"doanh thu dự kiến":"doanh thu thực",ky=PERIOD.from.slice(0,7),oneMonth=ky===PERIOD.to.slice(0,7)&&PERIOD.from.slice(8)==="01"&&PERIOD.to===tbKyEnd(ky);
  const head=H("Kênh Facebook",`Báo cáo quản trị · ${esc(pLabel())}${X.nhan?" · "+esc(X.nhan.replace(/ · dự kiến.*$/,"")):""}`)+fbvTabs();
  if(!X.days.length||!dt){m.innerHTML=head+`<section class="card"><p class="empty">Kỳ này chưa có số Facebook.</p></section>`;fbvBind(m);return}
  const L=fbvLines(X),AL=fbvAlerts(X,L),so=oneMonth?bcSoCP(ky,["Facebook"],"Facebook"):{rieng:null,chung:null,whyR:"Chọn đủ một tháng để lấy Sổ chi phí",whyC:"Chọn đủ một tháng để lấy Sổ chi phí"};
  const OP=typeof fbdOpex==="function"?fbdOpex(X.days):{has:false};if(OP.has)so.rieng=(so.rieng||[]).concat([{n:"Chi phí vận hành nhập ở tab Nhập chi phí",t:OP.amt}]);
  const sumL=a=>(a||[]).reduce((s,x)=>s+(+x.t||0),0),Rr=so.rieng?sumL(so.rieng):null,Cc=so.chung?sumL(so.chung):null,ln=Rr!=null&&Cc!=null?X.lai-Rr-Cc:null,adsMax=AL.adsMax,uoc=fbmNote();
  /* CEO 06/12: trình bày theo chuẩn báo cáo kênh (giống TikTok Shop) */
  const qcHi=X.qcT/(X.dk||dt)>adsMax;
  const kp=tb2K([X.dk!=null?tb2C("Doanh thu dự kiến",tr(X.dk),`đã giao ${tr(X.dt)} · đang giao ${tr(X.dang.v)} · − hoàn dự kiến ${tbP(X.RT.r,1)}: ${tr(X.dang.v*X.RT.r)}`,"main"):tb2C("Doanh thu thực",tr(dt),nf(X.A.giao)+" đơn giao · TB "+tr(X.A.giao?dt/X.A.giao:0)+"/đơn","main"),
    tb2C("Giá vốn",tr(X.gv),tbP(X.gv,dt)+" "+cs+(X0.tam?" · "+X0.tam.gvSrc:"")),tb2C("Vận chuyển",tr(X.ship+X.shipRet),tbP(X.ship+X.shipRet,dt)+" · gồm ship hoàn "+tr(X.shipRet)),
    tb2C("Quảng cáo (gồm thuế)",qcHi?`<span class="t-red">${tr(X.qcT)}</span>`:tr(X.qcT),tbP(X.qcT,X.dk||dt)+(X.dk!=null?" doanh thu dự kiến":"")+" · ngưỡng "+tbP(adsMax,1)),
    tb2C("Lãi đóng góp kênh",`<span class="${X.lai<0?"t-red":"up"}">${tr(X.lai)}</span>`,tbP(X.lai,dt)+(X0.tam?" · tạm tính trên doanh thu dự kiến":" · trước chi chung")),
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
  m.innerHTML=H("Facebook · Hiệu quả Marketing & Sale",`${esc(pLabel())} · số tự cập nhật mỗi sáng từ Pancake, Facebook Ads`)+kp+td+cards+topP
   +`<details class="card"><summary><b>Số chi tiết: chỉ số theo ngày, nguồn đơn, nhân viên, nhóm sản phẩm</b></summary>${old.innerHTML.replace(/^<div class="ph">[\s\S]*?<\/div><\/div>/,"")}</details>`
   +srcNote("Pancake (đơn, doanh thu theo ngày tạo đơn), Facebook Ads (chi phí), Sheet Pancake (sản phẩm).");
  fbvBind(m);
}
PAGES.bc_fb=m=>{if(fbdFull())return FBD.tab==="pl"?fbvAdm(m):pFbPL(m);fbvOps(m)};
