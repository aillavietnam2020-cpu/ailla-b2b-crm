/* =====================================================================
   KÊNH SHOPEE trên web (2 shop: Mall aillavn + thường aillavn1), làm 27/10/2026 theo cách của TikTok.
   - Quản trị › Kênh bán hàng › Shopee: kế toán (hoặc agent) kéo file đơn + Tài chính + quảng cáo của từng shop,
     xem trước, bấm lưu. Tải giữa tháng mỗi tuần được (số "đến ngày X"); chốt sổ: Tài chính tới 08 tháng sau.
   - Số theo ngày của các shop gộp vào DAYD.spe (đúng chỗ Tổng quan, Lãi lỗ, Sổ chi phí, Đối chiếu doanh thu đang đọc).
     Tháng đã có báo cáo tải lên thì thay số cũ của tháng đó trong DAYD.spe.
   - Kỳ chưa đủ báo cáo của mọi shop thì đánh dấu "thiếu" để không tự chốt doanh thu (giống TikTok).
   Tính toán ở specalc.js; file đơn chỉ đọc trong trình duyệt.
   ===================================================================== */
const SPE={sums:null,busy:"",err:"",up:{orders:[],fin:[],ads:[]},prev:null,cost:null,loading:false};
/* Danh sách shop đọc từ Quản lý Kênh & TKQC (kenhtkqc.js điền lại khi tải xong); đây là giá trị lúc chưa tải. */
const SPE_SHOPS={aillavn:"Ailla VN (Mall)",aillavn1:"Ailla VN1"};
const speApi=(p,o)=>svApi("/api/hub/shopee"+p,o);
const speShopL=s=>SPE_SHOPS[s]||s;
const speAcct=()=>typeof SV!=="undefined"&&SV.acct;
const speRe=()=>{if(typeof svTyping==="function"&&svTyping())return;if(PAGE==="bc_shopee"||(typeof DT_PAGES!=="undefined"&&DT_PAGES.includes(PAGE))||["sochi","socp","bc_tong","exec","pl"].includes(PAGE))renderMain()};
const speShopsAll=()=>[...new Set(Object.keys(SPE_SHOPS).concat((SPE.sums||[]).map(x=>x.shop)))];

/* ---------- Nạp số đã lưu và gộp vào DAYD.spe ---------- */
async function speLoad(force){
  if(!speAcct()||SPE.loading||(SPE.sums&&!force))return;SPE.loading=true;
  try{SPE.sums=(await speApi("/months")).map(r=>({...r.summary,ky:r.ky,shop:r.shop,at:r.updated_at,by:r.updated_by}));speMerge()}catch(e){SPE.sums=SPE.sums||[];SPE.err=e.message}
  SPE.loading=false;speRe();
}
function speMerge(){
  if(typeof DAYD==="undefined"||!DAYD||!SPE.sums||!SPE.sums.length)return;DAYD.spe=DAYD.spe||{};
  const kys=new Set(SPE.sums.map(s=>s.ky));Object.keys(DAYD.spe).forEach(d=>{if(kys.has(d.slice(0,7)))delete DAYD.spe[d]});
  Object.assign(DAYD.spe,speDayd(SPE.sums));
}
{const _l=DB.load;DB.load=async function(){const r=await _l.apply(this,arguments);try{speLoad(true)}catch(e){}return r}}

/* Kỳ có tháng đã tải báo cáo Shopee mà chưa đủ mọi shop / mọi ngày: ghi rõ chờ tải ngày nào và đánh dấu thiếu (không tự chốt). */
{const _r=tqRevB2C;tqRevB2C=function(N,from,to){const out=_r.apply(this,arguments);
  try{const S=SPE.sums,sp=out&&out.spe;if(S&&S.length&&sp&&sp.dt!=null){const min=S.reduce((m,s)=>s.ky<m?s.ky:m,"9999")+"-01",a=from<min?min:from,today=iso(new Date());
    if(a<=to&&a<=today){const C=speCoverage(S,speShopsAll(),a,to,today),vn=s=>s.split("-").reverse().join("/");
      if(C.miss.length){sp.thieu=true;sp.src+=" · chờ tải báo cáo "+C.miss.map(x=>`${speShopL(x.shop)} ngày ${x.from===x.to?vn(x.from):vn(x.from)+"–"+vn(x.to)}`).join("; ")}
      else sp.src+=" · báo cáo Shopee tải lên đủ các shop"}}}catch(e){}
  return out}}

/* ---------- Giá vốn: chỉ theo Quy đổi mã các sàn kênh Shopee trên web (bỏ định mức ước của skill, chị Hoa duyệt 28/10/2026) ---------- */
/* Đơn Shopee đã xuất kho trên Poscake (mã đơn + sku + phân loại), từ ngày 01 của tháng tới 45 ngày sau (đơn đặt cuối tháng xuất đầu tháng sau). */
async function spePosOf(ky){
  SPE.pos=SPE.pos||{};if(SPE.pos[ky])return SPE.pos[ky];
  const a=new Date(ky+"-01T00:00:00Z"),b=new Date(a);b.setUTCDate(b.getUTCDate()+45);
  try{const r=await kApi(`/online/sheet?channel=SHOPEE&from=${ky}-01&to=${b.toISOString().slice(0,10)}`);SPE.pos[ky]=(r.lines||[]).map(l=>({o:l.order_id,sku:l.sku,vr:l.variant,name:l.name}))}catch(e){SPE.pos[ky]=[]}
  return SPE.pos[ky];
}
async function speCostOf(ky){
  if(!SPE.cost){const [map,cat,costs]=await Promise.all([kApi("/online/map?channel=SHOPEE").catch(()=>[]),kApi("/catalog").catch(()=>null),kApi("/costs").catch(()=>[])]);
    const items=new Map(((cat&&cat.items)||[]).map(i=>[String(i.code).toLowerCase(),i]));
    const on=await kApi("/online").catch(()=>null);SPE.cost={web:Array.isArray(map)?map:[],items,kho:Object.fromEntries((costs||[]).map(c=>[c.item,c.avg])),alias:(on&&on.aliases)||[]}}
  const C=SPE.cost,isPack=code=>{const it=C.items.get(String(code).toLowerCase());return !!it&&/đóng gói|hộp|thùng|bao bì/i.test((it.grp||"")+" "+(it.name||""))&&it.cls==="NVL"};
  const web=ttMakeCostOf({ky,mapRows:C.web,skus:D().skus||[],khoCost:C.kho,isPack,alias:C.alias});
  return s=>{const tries=[()=>s.ps?web(s.ps.sku,null,s.ps.vr):null,()=>s.sv?web(s.sv,s.sp,s.vr):null,()=>s.sp?web(s.sp,null,s.vr):null,()=>web(s.pn,null,s.vr)];
    let best=null;for(const t of tries){const c=t();if(!c)continue;if(c.u!=null)return c;if(!best||/^Thiếu/.test(c.why))best=c}
    return best||{u:null,why:"Chưa quy đổi mã"}};
}

/* ---------- Đọc file ở trình duyệt, ghép file theo shop ---------- */
async function speFiles(fs){
  SPE.busy="Đang đọc "+fs.length+" file…";SPE.err="";renderMain();
  for(const f of fs){try{
    const sh=await tsbRead(f),kind=speKind(sh);
    if(kind==="orders")SPE.up.orders=SPE.up.orders.filter(x=>x.name!==f.name).concat([{name:f.name,file:f,aoa:speOrderSheet(sh)}]);
    else if(kind==="fin")SPE.up.fin=SPE.up.fin.filter(x=>x.name!==f.name).concat([{name:f.name,file:f,sh,meta:speFinMeta(sh)}]);
    else if(kind==="ads"){const A=speReadAds(sh.csv);if(A.err)throw new Error(A.err);SPE.up.ads=SPE.up.ads.filter(x=>x.name!==f.name).concat([{name:f.name,file:f,A}])}
    else SPE.err=`File "${f.name}" không phải file Shopee cần (đơn hàng, Tài chính › Doanh thu, hoặc lịch sử giao dịch quảng cáo).`;
  }catch(e){SPE.err=e.message}}
  SPE.busy="";await speCompute();
}
/* File đơn không ghi tên shop: ghép với file Tài chính có nhiều mã đơn trùng nhất. */
function spePair(){
  const U=SPE.up,ids=o=>{const H=ttHead(o.aoa,["Mã đơn hàng"],5);const s=new Set();if(H)for(let r=H.at+1;r<o.aoa.length;r++){const v=ttCell((o.aoa[r]||[])[H.ix["Mã đơn hàng"]]);if(v)s.add(v)}return s};
  const by={};U.fin.forEach(F=>{(by[F.meta.shop]=by[F.meta.shop]||[]).push(F)});
  return Object.values(by).map(Fs=>{const F=Fs[0],keys=Fs.flatMap(f=>Object.keys(speReadFin(f.sh,null).ord||{}));let best=null,bn=0;
    U.orders.forEach(o=>{o.ids=o.ids||ids(o);const n=keys.filter(k=>o.ids.has(k)).length;if(n>bn){bn=n;best=o}});
    return {shop:F.meta.shop,F,Fs,O:best,A:(U.ads.find(a=>a.A.shop===F.meta.shop)||{}).A||null,adsName:(U.ads.find(a=>a.A.shop===F.meta.shop)||{}).name||"",adsFile:(U.ads.find(a=>a.A.shop===F.meta.shop)||{}).file||null}});
}
/* Tải lại tháng mà không kèm file quảng cáo: giữ quảng cáo đã lưu của tháng đó, không để về 0 (16/11/2026: lần tải lại Shopee Mall T10 thiếu file quảng cáo làm mất 22,3tr). */
function speOldAds(ky,shop){const s=(SPE.sums||[]).find(z=>z.ky===ky&&z.shop===shop);if(!s||!s.hasAds)return null;
  const days={};Object.entries(s.days||{}).forEach(([d,x])=>{if(+x[5])days[d]=+x[5]});return {shop,days,giu:1}}
async function speCompute(){
  SPE.prev=null;const U=SPE.up;if(!U.fin.length){if(U.ads.length)return speAdsOnly();renderMain();return}
  SPE.busy="Đang tính số Shopee…";renderMain();await new Promise(r=>setTimeout(r,30));
  const res=[];
  for(const p of spePair()){const x={shop:p.shop,files:{fin:p.Fs.map(f=>f.name).join(" + "),orders:p.O?p.O.name:"",ads:p.adsName},raw:[p.O&&p.O.file,...p.Fs.map(f=>f.file),p.adsFile]};
    try{if(!p.shop)throw new Error(`File ${p.F.name}: không đọc được tên shop (dòng Người Bán).`);
      if(!p.O)throw new Error(`Shop ${speShopL(p.shop)}: chưa có file đơn hàng của shop này.`);
      const ky=speGuessKy(p.O.aoa),O=speReadOrders(p.O.aoa,ky);if(O.err)throw new Error(O.err);
      const F=speReadFins(p.Fs.map(f=>f.sh),ky);if(F.err)throw new Error(`Shop ${speShopL(p.shop)}: ${F.err}`);
      const M=speBuildMonth({ky,shop:p.shop,orders:O,fin:F,ads:p.A||speOldAds(ky,p.shop),costOf:await speCostOf(ky),pos:await spePosOf(ky)});if(M.err)throw new Error(M.err);
      x.ky=ky;x.M=M}catch(e){x.err=e.message}
    res.push(x)}
  SPE.prev=res;SPE.busy="";renderMain();
}
/* 10/12: chỉ nạp file quảng cáo (tháng đã lưu số trước đó, lúc ấy thiếu file quảng cáo): cập nhật quảng cáo vào số đã lưu,
   không cần nạp lại Đơn hàng + Tài chính. Trước đây web bỏ qua im lặng nên kế toán tưởng đã lưu. */
async function speAdsOnly(){
  SPE.busy="Đang đọc file quảng cáo…";renderMain();const res=[];
  for(const a of SPE.up.ads){const A=a.A,cnt={};Object.keys(A.days).forEach(d=>cnt[d.slice(0,7)]=(cnt[d.slice(0,7)]||0)+1);
    const ky=Object.keys(cnt).sort((x,y)=>cnt[y]-cnt[x])[0]||"",x={shop:A.shop,ky,adsOnly:1,raw:[a.file],files:{ads:a.name}};
    try{if(!A.shop)throw new Error(`File ${a.name}: không đọc được tên shop (dòng Tên đăng nhập).`);
      if(!ky)throw new Error(`File ${a.name}: không có dòng chi phí quảng cáo nào.`);
      const r=await speApi(`/month/${ky}/${encodeURIComponent(A.shop)}`);
      if(!r)throw new Error(`Shop ${speShopL(A.shop)} tháng ${ky.slice(5)}/${ky.slice(0,4)} chưa có số. Nạp file quảng cáo cùng file Đơn hàng + Tài chính của tháng đó.`);
      const S={...r.summary},den=S.den,days={},old=S.days||{};let t=0;
      Object.entries(old).forEach(([d,v])=>{days[d]=v.slice(0,5).concat([0])});
      Object.entries(A.days).forEach(([d,v])=>{if(d.slice(0,7)!==ky||(den&&d>den))return;const n=Math.round(v);(days[d]=days[d]||[0,0,0,0,0,0])[5]=n;t+=n});
      Object.assign(S,{days,ads:t,hasAds:true});x.S=S;x.data={...r.data,files:{...((r.data||{}).files||{}),ads:a.name}};
      x.M={...S,n:{},lech:0}}catch(e){x.err=e.message}
    res.push(x)}
  SPE.prev=res;SPE.busy="";renderMain();
}
/* CEO 13/12: giá vốn Shopee = giá thành web. Tính lại giá vốn tháng đã lưu theo Giá vốn SKU hiện tại, không cần tải lại file
   (dùng mã đã quy đổi lưu ở từng dòng; tháng lưu trước 13/12 chưa có mã thì phải tải lại file). Xem trước rồi bấm Lưu báo cáo. */
async function speRecalcOne(ky,shop,cf){const x={shop,ky,adsOnly:1,recalc:1,raw:[]};
      try{const r=await speApi(`/month/${ky}/${encodeURIComponent(shop)}`);const R=(r&&r.data&&r.data.rows)||[];
        if(!R.some(z=>z.sv||z.sp||z.ps))throw new Error(`Shop ${speShopL(shop)} tháng ${ky.slice(5)}/${ky.slice(0,4)} lưu trước khi web giữ mã quy đổi từng dòng: tải lại 3 file của tháng này để tính lại giá vốn.`);
        const rows=R.map(z=>{const c=cf(z),u=c.u,gv=u==null?0:Math.round(u*z.q);return {...z,gv,uoc:u==null,lg:z.dt+z.phi-gv,why:u==null?c.why||"":""}});
        const S={...r.summary},gv=rows.reduce((a,z)=>a+z.gv,0),og=+S.gv||0,days={};
        /* số từng ngày chỉ lưu tổng: chia giá vốn mới theo tỷ lệ giá vốn cũ của ngày (chưa có thì theo doanh thu) */
        const E=Object.entries(S.days||{}),wt=E.reduce((a,[,v])=>a+(og?+v[2]:+v[0]),0);
        E.forEach(([d,v])=>{const g=wt?Math.round(gv*(og?+v[2]:+v[0])/wt):0;days[d]=[v[0],v[1],g,v[0]+v[1]-g,v[4],v[5]]});
        Object.assign(S,{days,gv,lg:S.dt+S.phi-gv,dtUocGv:rows.filter(z=>z.uoc).reduce((a,z)=>a+z.dt,0)});
        x.S=S;x.files=(r.data&&r.data.files)||{};x.data={...r.data,rows,at:new Date().toISOString(),by:ME.name};x.M={...S,n:{},lech:0}}
      catch(e){x.err=e.message;x.noMa=/mã quy đổi/.test(e.message)}
  return x}
async function speRecalc(ky){
  SPE.busy="Đang tính lại giá vốn…";renderMain();const res=[];
  try{const cf=await speCostOf(ky);for(const s0 of (SPE.sums||[]).filter(z=>z.ky===ky))res.push(await speRecalcOne(ky,s0.shop,cf))}
  catch(e){toast(e.message)}
  if(!res.length)toast("Tháng này chưa có báo cáo Shopee đã lưu");
  SPE.prev=res.length?res:null;SPE.busy="";renderMain();
}
/* CEO 13/12: chốt giá thành xong thì tính lại giá vốn Shopee các tháng đã lưu rồi lưu luôn (gtGvKenh gọi).
   Tháng lưu chưa có mã quy đổi từng dòng (bản cũ, agent VPS) thì mở lại bộ file gốc trên Drive (lần nạp gần nhất của shop) và tính lại từ file. */
async function speGvAuto(kys){await speLoad(true);SPE.cost=null;let n=0;const bo=[];
  const put=(x,body)=>speApi(`/month/${x.ky}/${encodeURIComponent(x.shop)}`,{method:"PUT",body:JSON.stringify(body)});
  for(const ky of kys){const L=(SPE.sums||[]).filter(z=>z.ky===ky);if(!L.length)continue;const cf=await speCostOf(ky);
    for(const s0 of L){try{let x=await speRecalcOne(ky,s0.shop,cf);
        if(x.M){await put(x,{data:x.data,summary:x.S,files:x.files});n++;continue}
        if(!x.noMa)throw new Error(x.err);
        x=await speFromDrive(ky,s0.shop);
        await put(x,{data:{rows:speRowsPack(x.M),fees:x.M.fees,n:x.M.n,files:x.files,at:new Date().toISOString(),by:ME.name},summary:speSummary(x.M),files:x.files});n++}
      catch(e){bo.push(`${speShopL(s0.shop)} T${ky.slice(5)}: ${e.message}`)}}}
  await speLoad(true);return {n,bo}}
async function speFromDrive(ky,shop){
  const L=await svApi("/api/hub/bc-file?ky="+ky),A=((L&&(L.files||L.rows))||L||[]).filter(f=>f.kenh==="spe"&&f.ky===ky&&f.loai==="goc"&&f.nhom===speShopL(shop));
  if(!A.length)throw new Error("chưa có file gốc trên Drive, tải lại 3 file của tháng này");
  const last=A.map(f=>String(f.at)).sort().pop(),t0=new Date(last).getTime()-15*60000,pick=A.filter(f=>new Date(f.at).getTime()>=t0);
  const fs=[];for(const f of pick){const r=await fetch("/api/hub/bc-file/file/"+encodeURIComponent(f.id),{credentials:"same-origin"});if(!r.ok)throw new Error("không mở được file "+f.name);fs.push(new File([await r.blob()],f.name))}
  const keep={up:SPE.up,prev:SPE.prev};SPE.up={orders:[],fin:[],ads:[]};
  try{await speFiles(fs);const x=(SPE.prev||[]).find(p=>p.shop===shop&&p.ky===ky&&p.M);if(!x)throw new Error((SPE.prev||[]).map(p=>p.err).filter(Boolean)[0]||SPE.err||"không tính được từ file gốc");return x}
  finally{SPE.up=keep.up;SPE.prev=keep.prev}}
async function speSave(){
  const ok=(SPE.prev||[]).filter(x=>x.M);if(!ok.length)return;
  if(!confirm(`Lưu báo cáo Shopee: ${ok.map(x=>`${speShopL(x.shop)} T${x.ky.slice(5)}/${x.ky.slice(0,4)}${x.M.den?" (đến "+x.M.den.split("-").reverse().join("/")+")":""}`).join(", ")}?\n\nTháng đã có bản lưu thì bản mới thay bản cũ.`))return;
  SPE.busy="Đang lưu…";renderMain();const done=[];
  for(const x of ok){try{await speApi(`/month/${x.ky}/${encodeURIComponent(x.shop)}`,{method:"PUT",body:JSON.stringify(x.adsOnly?{data:x.data,summary:x.S,files:x.files}:{data:{rows:speRowsPack(x.M),fees:x.M.fees,n:x.M.n,files:x.files,at:new Date().toISOString(),by:ME.name},summary:speSummary(x.M),files:x.files})});done.push(x)}catch(e){toast(`${speShopL(x.shop)}: ${e.message}`)}}
  /* Cất file gốc + file tính toán lên Drive (bcfile.js) cho kế toán đối soát; lỗi chỉ báo, số đã lưu vẫn giữ. */
  for(const x of done){SPE.busy=`Đang lưu file ${speShopL(x.shop)} lên Drive…`;renderMain();let book=null;if(!x.adsOnly)try{book=speCalcBook(x)}catch(e){toast(`${speShopL(x.shop)}: không tạo được file tính toán (${e.message})`)}
    const n=await bcSaveSet({ky:x.ky,kenh:"spe",shop:x.shop,nhom:speShopL(x.shop),raw:x.raw||[],book,rtype:"Báo cáo tháng",nap:"ok"});if(n)toast(`${speShopL(x.shop)}: đã lưu ${n} file lên Drive`)}
  if(done.length)toast("Đã lưu "+done.map(x=>speShopL(x.shop)).join(", "));
  SPE.prev=null;SPE.up={orders:[],fin:[],ads:[]};SPE.busy="";await speLoad(true);
  /* 10/12: lưu xong chuyển ô thời gian sang tháng vừa lưu (để "Tháng này" thì trang hiện tháng mới, chưa có báo cáo, nên trông như chưa lưu). */
  const k=done.length&&done[0].ky;if(k&&typeof setPeriod==="function"&&PERIOD.from.slice(0,7)!==k){const e=new Date(+k.slice(0,4),+k.slice(5,7),0).getDate();setPeriod({k:"c",from:k+"-01",to:k+"-"+String(e).padStart(2,"0"),label:"Tháng "+k.slice(5)+"/"+k.slice(0,4)})}
  if(done.length)SUB.bc_shopee="tong";renderMain();
}

/* ---------- Giao diện ---------- */
const speN=v=>v==null?"—":nf(Math.round(v));
const speVn=s=>s?s.split("-").reverse().join("/"):"";
const spePct=(a,b)=>b?(a/b*100).toFixed(1).replace(".",",")+"%":"—";
function speUpCard(){
  const U=SPE.up,chip=(t,a)=>`<b>${t}</b>${a.length?a.map(x=>pill(x.name,"grn")).join(""):pill("Chưa có","gry")}`;
  const P=SPE.prev||[];
  return `<section class="card"><div class="card-h"><h2>Tải báo cáo Shopee (kế toán)</h2><span class="hint">đọc ngay trên máy, chỉ gửi lên web số tiền, tên sản phẩm, ngày</span></div>
   <ol class="lessons"><li><b>Đơn hàng</b>: Kênh Người bán › Đơn hàng › Xuất, lọc theo ngày đặt hàng từ ngày 01 của tháng.</li><li><b>Tài chính</b>: Tài chính › Doanh thu › Xuất, <b>từ ngày 01 của tháng</b> đến hôm nay (chốt sổ: tới ngày 08 tháng sau).</li><li><b>Quảng cáo</b>: Kênh Marketing › Quảng cáo Shopee › Lịch sử giao dịch › Tải CSV (không bắt buộc, nên có).</li></ol>
   <p class="hint">Mỗi shop 3 file; kéo file của cả hai shop vào một lần được, web tự ghép theo tên shop. Agent tải mỗi ngày: số "đến ngày X", bản mới thay bản cũ; đơn chưa quyết toán dùng phí ước tính.</p>
   ${tsbFileInput("speup",true).replace("Kéo file TikTok","Kéo file Shopee")}
   <div class="chips" style="margin-top:10px">${chip("Đơn hàng",U.orders)}${chip("Tài chính",U.fin)}${chip("Quảng cáo",U.ads)}</div>
   ${(()=>{const k=PERIOD.from.slice(0,7);return (SPE.sums||[]).some(z=>z.ky===k)?`<div class="acts" style="margin-top:10px"><button class="btn" id="spe-recalc">Tính lại giá vốn T${k.slice(5)}/${k.slice(0,4)} theo giá thành</button></div>`:""})()}
   ${SPE.busy?`<p class="note">${esc(SPE.busy)}</p>`:""}${SPE.err?`<div class="note red">${esc(SPE.err)}</div>`:""}
   ${P.length?`<h3>Xem trước</h3>${tbl(["Shop","Tháng","Có số đến","Doanh thu","Phí sàn","Giá vốn","Lãi gộp sau phí sàn","Quảng cáo","Đơn","Ghi chú"],P.map(x=>x.M?`<tr><td><b>${esc(speShopL(x.shop))}</b></td><td>T${x.ky.slice(5)}/${x.ky.slice(0,4)}</td><td>${x.M.den?speVn(x.M.den):"đủ tháng"}</td><td class="n">${speN(x.M.dt)}</td><td class="n">${speN(x.M.phi)}</td><td class="n">${speN(x.M.gv)}</td><td class="n">${speN(x.M.lg)}</td><td class="n">${x.M.hasAds?speN(x.M.ads):"chưa có file"}</td><td class="n">${nf(x.M.don)}</td><td class="hint">${[x.recalc?`Tính lại giá vốn theo giá thành web, bản đang lưu ${speN(((SPE.sums||[]).find(z=>z.ky===x.ky&&z.shop===x.shop)||{}).gv)}`:x.adsOnly?"Chỉ cập nhật quảng cáo, số bán hàng giữ như bản đã lưu":"",x.M.dtUoc?`${spePct(x.M.dtUoc,x.M.dt)} doanh thu chưa quyết toán (phí ước tính)`:"",x.M.dtUocGv?`${spePct(x.M.dtUocGv,x.M.dt)} doanh thu giá vốn ước tính (chưa quy đổi mã)`:"",x.M.lech?`${x.M.lech} dòng đã hoàn theo Tài chính`:"",x.M.n.outside?`${x.M.n.outside} dòng ngoài tháng đã bỏ`:""].filter(Boolean).map(esc).join("<br>")}</td></tr>`:`<tr><td><b>${esc(speShopL(x.shop||"?"))}</b></td><td colspan="9"><span class="t-red">${esc(x.err)}</span></td></tr>`))}
   <div class="acts"><button class="btn pri" id="spe-save" ${P.some(x=>x.M)?"":"disabled"}>Lưu báo cáo</button><button class="btn" id="spe-clr">Bỏ, tải lại</button></div>`:""}</section>`;
}
function speSumCard(){
  const S=(SPE.sums||[]).slice().sort((a,b)=>a.ky<b.ky?1:a.ky>b.ky?-1:a.shop<b.shop?-1:1);
  if(!S.length)return `<section class="card"><div class="card-h"><h2>Báo cáo Shopee đã tải lên</h2></div><p class="empty">${SPE.sums?"Chưa có tháng nào. Kế toán tải 3 file của từng shop ở trang quản trị.":"Đang tải…"}</p></section>`;
  return `<section class="card"><div class="card-h"><h2>Báo cáo Shopee đã tải lên</h2><span class="hint">số này vào Tổng quan, Lãi lỗ, Sổ chi phí, Đối chiếu doanh thu</span></div>
   ${tbl(["Tháng","Shop","Có số đến","Doanh thu","Phí sàn","Giá vốn","Lãi gộp sau phí sàn","Quảng cáo Shopee","Lãi sau quảng cáo","Đơn","Doanh thu KOC","Cập nhật"],S.map(s=>`<tr><td><b>T${s.ky.slice(5)}/${s.ky.slice(0,4)}</b></td><td>${esc(speShopL(s.shop))}</td><td>${s.den?pill("đến "+speVn(s.den),"blu"):pill("đủ tháng","grn")}</td><td class="n">${speN(s.dt)}</td><td class="n">${speN(s.phi)}</td><td class="n">${speN(s.gv)}${s.dtUocGv?` ${pill("có ước tính","amb")}`:""}</td><td class="n">${speN(s.lg)}</td><td class="n">${s.hasAds?speN(s.ads):"—"}</td><td class="n">${s.hasAds?speN(s.lg-s.ads):"—"}</td><td class="n">${nf(s.don||0)}</td><td class="n">${speN(s.koc)}</td><td class="hint">${esc(speVn((s.at||"").slice(0,10)))}</td></tr>`))}
   <p class="hint">Quảng cáo Shopee lấy từ file Lịch sử giao dịch Dịch vụ Hiển thị (đã bỏ tiền nạp ví). Giá vốn theo Quy đổi mã các sàn kênh Shopee, mã chưa khai thì theo định mức báo cáo quản trị Shopee.</p></section>`;
}
{const _p=PAGES.bc_shopee;PAGES.bc_shopee=function(m){
  if(typeof SP!=="undefined"&&SP)_p(m);else _pb(x=>{x.innerHTML=H("Kênh Shopee (2 shop)","Shopee Aillavn · Shopee Aillavn1")},"spe")(m);
  if(!speAcct())return;if(!SPE.sums)speLoad();
  const ph=m.querySelector(".ph"),adm=typeof tsbAdm==="function"&&tsbAdm();
  const html=(adm?speUpCard():"")+speSumCard();if(ph)ph.insertAdjacentHTML("afterend",html);else m.insertAdjacentHTML("afterbegin",html);
  m.querySelectorAll(".waitf").forEach(x=>x.remove());
  if(adm){tsbBindFiles("speup",speFiles);document.querySelectorAll("#spe-save").forEach(b=>b.onclick=speSave);const rc=$("#spe-recalc");if(rc)rc.onclick=()=>speRecalc(PERIOD.from.slice(0,7));const cl=$("#spe-clr");if(cl)document.querySelectorAll("#spe-clr").forEach(b=>b.onclick=()=>{SPE.prev=null;SPE.up={orders:[],fin:[],ads:[]};SPE.err="";renderMain()})}
}}
