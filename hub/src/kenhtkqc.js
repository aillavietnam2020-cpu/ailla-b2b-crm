/* =====================================================================
   MARKETING › KÊNH & TKQC (chị Hoa duyệt bản mẫu 08/12/2026, web vận hành)
   - "Quản lý Kênh & TKQC": danh sách shop dùng chung (TikTok, Shopee, Facebook). Nhân sự tự thêm; mỗi dòng một nút Sửa
     (đổi tên, tắt, ngắt kết nối agent tự tải). Không xoá. Máy chủ: /api/hub/bc-file/shops (services/bcFiles.ts).
   - "Nạp báo cáo" (10/12 chị Hoa duyệt): web quản trị = Nạp & kiểm báo cáo sàn (file tiền kế toán); web vận hành = file theo ngày agent tải.
     Một nút ⬆ Nạp báo cáo nhận mọi file, web tự nhận loại; file tiền thả ở vận hành thì mang sang tab quản trị (số tháng chỉ lưu ở quản trị).
   - Trang kênh (TikTok, Shopee, Facebook bên quản trị): không còn nút nạp, kiểm; chỉ dòng nhắc đỏ khi thiếu file, bấm mở Nạp & kiểm báo cáo.
   - TikTok nhiều shop: ô chọn "Cả N shop / từng shop" + bảng so sánh, như Shopee (TSB ở tiktok.js).
   Tên toàn cục bắt đầu bằng "bcs", "nb", "kq".
   ===================================================================== */
const BCS={list:null,busy:0};
function bcShopsLoad(force){if(BCS.busy||(BCS.list&&!force)||typeof svApi!=="function")return;BCS.busy=1;
  svApi("/api/hub/bc-file/shops").then(L=>{BCS.list=(Array.isArray(L)?L:[]).map(s=>s.tenTT?{...s,tenGoc:s.ten,ten:s.tenTT}:s);bcsSpe()}) /* tenTT: tên TikTok trả về khi nối tài khoản, hiện thay tên lưu */.catch(()=>{BCS.list=BCS.list||[]})
    .finally(()=>{BCS.busy=0;if(typeof renderMain==="function"&&!(typeof svTyping==="function"&&svTyping()))renderMain()})}
const bcShops=(kenh,all)=>{bcShopsLoad();return (BCS.list||[]).filter(s=>(!kenh||s.kenh===kenh)&&(all||s.on))};
const bcShopL=id=>((BCS.list||[]).find(s=>s.id===id)||{}).ten||(typeof SPE_SHOPS!=="undefined"&&SPE_SHOPS[id])||id;
/* Shopee: ô chọn shop, tên shop đọc theo danh sách chung (shop tắt thì bỏ khỏi ô chọn, số cũ vẫn hiện tên). */
function bcsSpe(){if(typeof SPE_SHOPS==="undefined")return;const L=(BCS.list||[]).filter(s=>s.kenh==="spe");if(!L.length)return;Object.keys(SPE_SHOPS).forEach(k=>delete SPE_SHOPS[k]);L.filter(s=>s.on).forEach(s=>SPE_SHOPS[s.id]=s.ten)}
function tsbShopL(id){const x=(BCS.list||[]).find(s=>s.id===id);return x?x.ten:id===TTS_GOC?"Ailla Việt Nam Store":id}
const KQ_KENH={tts:"TikTok",spe:"Shopee",fb:"Facebook"},KQ_DOT={tts:"#111",spe:"#ee4d2d",fb:"#1877f2"};
const kqDot=k=>`<span style="display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:7px;background:${KQ_DOT[k]||"#999"}"></span>`;

/* ---------- Ô chọn shop TikTok khi tải file ---------- */
function tsbShopPick(){const L=bcShops("tts");if(!TSB.upShop&&TSB.vshop&&TSB.vshop!=="all")TSB.upShop=TSB.vshop;
  return `<div class="frm row4" style="margin:6px 0 10px"><label class="field">Shop TikTok của các file này (file TikTok không ghi tên shop)<select id="tsb-upshop"${TSB.upShop?"":' style="border-color:#e5776b"'}><option value="">Chọn shop…</option>${L.map(s=>`<option value="${esc(s.id)}"${TSB.upShop===s.id?" selected":""}>${esc(s.ten)}</option>`).join("")}</select></label></div>`}
function tsbShopBind(m){m.querySelectorAll("#tsb-upshop").forEach(s=>s.onchange=()=>{TSB.upShop=s.value;renderMain()})}

/* ---------- TikTok: xem theo shop ---------- */
/* Số của một shop: thay tạm TSB.all / months / sum / data lúc vẽ trang TikTok (trang khác vẫn dùng số cộng mọi shop). */
function tsbViewOf(sh){const R=TSB.raw||{byShop:{},ranges:[],last:[]},rows=(TSB.rows||[]).filter(r=>r.shop===sh),sum={};rows.forEach(r=>sum[r.ky]=r.summary);
  return {all:{days:(R.byShop||{})[sh]||{},ranges:(R.ranges||[]).filter(r=>r.shop===sh),last:(R.last||[]).filter(r=>r.shop===sh)},months:TSB.rows?rows:TSB.months,sum:TSB.rows?sum:TSB.sum,data:TSB.dataBy[sh]||(TSB.dataBy[sh]={})}}
const TSB_ALLDATA=typeof Proxy==="function"?new Proxy({},{get:(_,k)=>typeof k==="string"?(TSB.dataBy[tsbShopFor(k)]||{})[k]:undefined,
  set:(_,k,v)=>{const s=tsbShopFor(k);(TSB.dataBy[s]=TSB.dataBy[s]||{})[k]=v;return true},deleteProperty:(_,k)=>{const s=tsbShopFor(k);if(TSB.dataBy[s])delete TSB.dataBy[s][k];return true}}):null;
const tsbShopsOfKy=ky=>[...new Set((TSB.rows||[]).filter(r=>r.ky===ky).map(r=>r.shop))];
function tsbSel(){const L=bcShops("tts");if(L.length<2)return "";return `<select class="tb2-sel tb2-shopsel" data-ttsel title="Chọn shop"><option value="all">Tất cả</option>${L.map(s=>`<option value="${esc(s.id)}"${TSB.vsel===s.id?" selected":""}>${esc(s.ten)}</option>`).join("")}</select>`}
/* Gộp báo cáo tháng của nhiều shop thành một (xem "Cả N shop" vẫn đủ trang, chị Hoa duyệt bản mẫu 10/12).
   Cộng số, nối dòng SKU (ghi shop), gộp sản phẩm cùng tên, tính lại tỷ lệ và đánh giá theo ngưỡng quảng cáo chung. */
function tsbMergePL(L){if(L.length===1)return L[0].P;const o={ky:L[0].P.ky,extra:[],rows:[],fees:L[0].P.fees.map(f=>[f[0],0,f[2]]),days:{},_nu:1};
  L.forEach(({s,P})=>{Object.entries(P).forEach(([k,v])=>{if(typeof v==="number"&&!/Rate$|^ng2$|^aov$/.test(k))o[k]=(o[k]||0)+v});
    P.fees.forEach((f,i)=>{if(o.fees[i])o.fees[i][1]+=+f[1]||0});o.extra=o.extra.concat(P.extra||[]);
    P.rows.forEach(r=>o.rows.push({...r,shop:s.ten}));Object.entries(P.days||{}).forEach(([d,a])=>{const x=o.days[d]||[0,0];o.days[d]=[x[0]+(+a[0]||0),x[1]+(+a[1]||0)]});
    if(P.den&&(!o.den||P.den<o.den))o.den=P.den});
  o.den=o.den||null;o.rows.sort((a,b)=>b.dt-a.dt);const dt=o.dt||0;o.adsRate=dt?o.ads/dt:0;o.ng2=o.adsRate+0.10;o.aov=o.don?dt/o.don:0;o.hhRate=dt+(o.hh||0)?(o.hh||0)/(dt+(o.hh||0)):0;
  const dg=(lg,b)=>b==null?"Chưa tính giá vốn":lg<0?"Lỗ ngay khi chưa tính ads":b<o.ng2?"Biên mỏng, sát ngưỡng ads":"Gánh được ads",sp={};
  o.rows.forEach(r=>{if(r.dt||r.lg)r.dg=dg(r.lg,r.bien);const p=sp[r.pn]||(sp[r.pn]={n:r.pn,nsku:0,q:0,dt:0,gv:0,phi:0,uoc:0,dtK:0,lgK:0,shops:new Set()});p.nsku++;p.q+=r.q;p.dt+=r.dt;p.gv+=r.gv;p.phi+=r.phi;p.shops.add(r.shop);if(r.uoc)p.uoc+=r.dt;else{p.dtK+=r.dt;p.lgK+=r.lg}});
  o.sp=Object.values(sp).map(p=>{const b=p.dtK?p.lgK/p.dtK:null;return {...p,shops:[...p.shops],lg:p.lgK,bien:b,dg:p.dt||p.lgK?dg(p.lgK,b):""}}).sort((a,b)=>b.dt-a.dt);
  o.g1=o.rows.filter(r=>!r.uoc&&r.lg<0);o.g2=o.rows.filter(r=>!r.uoc&&r.lg>=0&&r.dt>0&&r.bien<o.ng2);o.g3=o.rows.filter(r=>r.uoc&&(r.q>0||r.hq>0));o.checks=[];o.nSku=o.rows.filter(r=>r.q>0).length;
  return o}
/* Bảng từng shop (quản trị): số theo báo cáo tháng đã lưu, cộng lại đúng bằng các ô số trên cùng. */
function tsbCmpAdm(ky){const L=bcShops("tts");if(L.length<2||!ky)return "";const R=TSB.rows||[],rs=L.map(s=>({s,x:(R.find(r=>r.ky===ky&&r.shop===s.id)||{}).summary}));
  const T={dt:0,don:0,gv:0,phi:0,ads:0,lai:0,hh:0},has=rs.filter(r=>r.x);has.forEach(r=>Object.keys(T).forEach(k=>T[k]+=+r.x[k]||0));
  const roi=x=>x.ads?(x.dt/x.ads).toFixed(2).replace(".",","):"—";
  const row=(n,x,c)=>`<tr${c?' class="tb-sum"':""}><td>${n}</td><td class="n">${tr(x.dt)}</td><td class="n">${nf(x.don||0)}</td><td class="n">${tr(x.gv||0)} · ${tbP(x.gv||0,x.dt)}</td><td class="n">${tr(-(x.phi||0))} · ${tbP(-(x.phi||0),x.dt)}</td><td class="n">${tr(x.ads||0)} · ${tbP(x.ads||0,x.dt)}</td><td class="n">${roi(x)}</td><td class="n">${tbP(x.hh||0,(x.dt||0)+(x.hh||0))}</td><td class="n${x.lai<0?" t-red":""}">${tr(x.lai||0)} · ${tbP(x.lai||0,x.dt)}</td></tr>`;
  return `<section class="card">${tb2H("Từng shop · "+tsbKyL(ky),"cộng lại đúng bằng các ô số trên cùng · chọn shop ở nút Shop trên cùng để xem riêng")}${tb2T(["Shop","n:Doanh thu thực","n:Đơn","n:Giá vốn","n:Phí sàn","n:Quảng cáo","n:ROI quảng cáo","n:Hủy / hoàn","n:Lãi đóng góp"],rs.map(r=>r.x?row(esc(r.s.ten),r.x):`<tr><td>${esc(r.s.ten)}</td><td colspan="8" class="hint">Chưa có báo cáo tháng này.</td></tr>`).concat(has.length>1?[row("Cộng kênh",T,1)]:[]))}</section>`}
/* Xem "Cả N shop" khi tháng có số của nhiều shop: tải báo cáo tháng từng shop rồi gộp. Trả null khi còn đang tải. */
function tsbAllShops(ky){const L=bcShops("tts").filter(s=>tsbShopsOfKy(ky).includes(s.id)),out=[];
  for(const s of L){const B=(TSB.dataBy[s.id]||{})[ky];if(B===undefined||B===null){tsbLoadMonth(ky,s.id);return null}if(B&&B.pl)out.push({s,P:tbNoUoc(B.pl)})}
  const sm=Object.fromEntries((TSB.rows||[]).filter(r=>r.ky===ky).map(r=>[r.shop,r.summary]));
  /* Quảng cáo tự kéo đã thay trong số tháng của từng shop: đưa vào báo cáo shop để ô số, bảng shop và cơ cấu chi phí cùng một số */
  out.forEach(x=>{const y=sm[x.s.id];if(y&&y.adsApi&&y.ads!==x.P.ads){x.P={...x.P,lai:x.P.lai-(y.ads-x.P.ads),ads:y.ads}}});
  return out.length?{P:tsbMergePL(out),shops:out}:false}
function tsbCmpOps(from,to){const L=bcShops("tts");if(L.length<2||!TSB.raw)return "";const B=TSB.raw.byShop||{};
  const rs=L.map(s=>{const o={gmv:0,don:0,chi:0,n:0};Object.entries(B[s.id]||{}).forEach(([d,x])=>{if(d<from||d>to)return;if(x.km){o.gmv+=+x.km.gmv||0;o.don+=+x.km.don||0;o.n++}if(x.ads)o.chi+=+x.ads.chi||0});o.chi=Math.round(o.chi*(1+TT_ADS_VAT));return {s,o}});
  return `<section class="card">${tb2H(`So sánh ${L.length} shop`,"số theo ngày trong kỳ đang chọn · chọn shop ở ô trên để xem riêng")}${tb2T(["Shop","n:GMV","n:Đơn","n:Chi quảng cáo (đã VAT)","n:GMV / chi quảng cáo","n:Ngày có số"],rs.map(({s,o})=>`<tr><td>${esc(s.ten)}</td><td class="n">${tr(o.gmv)}</td><td class="n">${nf(o.don)}</td><td class="n">${tr(o.chi)}</td><td class="n">${o.chi?(o.gmv/o.chi).toFixed(2).replace(".",","):"—"}</td><td class="n">${o.n}</td></tr>`))}</section>`}
{const _p=PAGES.bc_tiktok;PAGES.bc_tiktok=function(m){
  const L=bcShops("tts");let sh=TSB.vsel||"all";if(sh!=="all"&&!L.some(s=>s.id===sh))sh=TSB.vsel="all";
  const keep={all:TSB.all,months:TSB.months,sum:TSB.sum,data:TSB.data};
  if(sh!=="all"&&TSB.raw)Object.assign(TSB,tsbViewOf(sh));else if(TSB.rows&&TSB_ALLDATA)TSB.data=TSB_ALLDATA;
  TSB.vshop=sh;
  try{_p(m)}finally{Object.assign(TSB,keep);TSB.vshop="all"}
  try{const adm=tsbAdm(),v=SUB.bc_tiktok,tong=!v||v==="tong"||v==="pl";
    if(L.length>1&&(tong||!adm)){const sel=tsbSel(),ph=m.querySelector(".ph h1");
      /* chị Hoa duyệt bản mẫu 10/12: nút chọn shop nằm trên thanh trên cùng, cạnh tên trang (không đứng lẻ một dòng) */
      /* CEO 11/12: bên vận hành ô chọn shop nằm ngay trên hàng ô số, có chữ "Phân tích chuyên sâu" đứng trước */
      const kp=!adm&&m.querySelector(".tbd-loc");
      if(kp)kp.insertAdjacentHTML("afterbegin",`<b style="font-size:15px">Phân tích chuyên sâu</b>${sel}`);
      else if(ph)ph.insertAdjacentHTML("afterend",sel);else{const acts=m.querySelector(".tb-acts");if(acts)acts.insertAdjacentHTML("afterbegin",sel)}
      }
    /* CEO 11/12: trang vận hành theo bản bảng điều khiển, không bảng 2 shop, không dòng "Doanh thu thực …" */
    if(!adm){const b=m.querySelector(".dt-ban");if(b)b.remove()}
    document.querySelectorAll("[data-ttsel]").forEach(b=>b.onchange=()=>{TSB.vsel=b.value;TSB.upShop=b.value==="all"?"":b.value;TSB.prev=null;if(typeof TB!=="undefined")TB.pk="";TSB.pk="";renderMain()});
    if(adm&&typeof bcbShopDown==="function")bcbShopDown(m);
  }catch(e){console.warn("TikTok shop",e)}}}

/* ---------- Đủ file chưa (tính từ số đã nạp, cả agent nạp lẫn người tải) ---------- */
/* tre: số ngày sàn mở số chậm (chưa tới hạn thì không báo thiếu); thang: chỉ nộp khi chốt tháng; tien: file tiền, kế toán nạp ở web quản trị.
   doi: đội phụ trách file theo ngày (web vận hành). Quảng cáo web tự lấy số nên không còn ở đây (chị Hoa 10/12). */
/* Danh mục file chị Hoa chốt 10/12: mỗi shop TikTok, vận hành nạp 3 file theo ngày (KOC, Video in-house, Livestream), kế toán nạp 2 file theo tháng
   (Đơn hàng, Tài chính; hai file gộp lại là phần quyết toán). Quảng cáo web tự lấy. ai: kt = kế toán, vh = vận hành. tai: đường bấm tải trên sàn + tên file tải về.
   live: ngày không live thì không có file, nên không đếm thiếu theo ngày. */
const NB_LOAI={tts:[{n:"Đơn hàng",k:"don",ai:"kt",tien:1,thang:1,tai:"Seller Center › Đơn hàng › Quản lý đơn hàng › Xuất, lọc theo ngày tạo đơn cả tháng · file OrderSKUList….xlsx/.csv"},
    {n:"Tài chính",k:"tc",ai:"kt",tien:1,thang:1,tai:"Seller Center › Tài chính › Quyết toán › Xuất, từ ngày 01 của tháng · file income_….xlsx (có trang Chi tiết đơn hàng)"},
    {n:"KOC",k:"kocvideos",ai:"vh",tre:3,doi:"Booking KOC",tai:"Seller Center › Phân tích › Video › thẻ Tài khoản liên kết › Xuất"},
    {n:"Video in-house",k:"videos",ai:"vh",tre:3,doi:"Traffic, kênh",tai:"Seller Center › Phân tích › Video › Chi tiết video › Xuất"},
    {n:"Livestream",k:"live",ai:"vh",live:1,doi:"Livestream",tai:"Seller Center › Phân tích › LIVE › Xuất · file Live Performance Core Stats"}],
  spe:[{n:"Đơn hàng",k:"spe",ai:"kt",tien:1,thang:1,tai:"Shopee Seller Centre › Đơn hàng › Tất cả › Xuất, cả tháng"},
    {n:"Tài chính › Doanh thu",k:"spe",ai:"kt",tien:1,thang:1,tai:"Shopee Seller Centre › Tài chính › Doanh thu › Đã thanh toán › Xuất báo cáo"},
    {n:"Quảng cáo Shopee",k:"speads",ai:"kt",tien:1,thang:1,tai:"Shopee Seller Centre › Quảng cáo Shopee › Lịch sử giao dịch › Xuất (file .csv)"}],
  fb:[{n:"Tiền về SPX, Tiền về Best",k:"fb",ai:"kt",thang:1,tien:1,tai:"File tiền về của hãng vận chuyển SPX và Best (kế toán nhận khi đối soát)"}]};
/* Agent tải thêm (không tính vào danh mục người nạp): Chỉ số chính / Key metrics, dùng cho nguồn doanh thu. */
/* Tên hiện trên web: file income gọi là "Tài chính" (chị Hoa 10/12). ttcalc.js giữ nguyên vì agent trên VPS dùng chung bản đó. */
if(typeof TT_KIND_NAME!=="undefined")TT_KIND_NAME.income="Tài chính (income)";
const NB_AGENT=[{n:"Chỉ số chính (Key metrics)",k:"km",tre:1,doi:"Agent tự tải"}];
const nbDim=ky=>new Date(+ky.slice(0,4),+ky.slice(5,7),0).getDate();
const nbToday=()=>iso(new Date());
const nbAdmHost=()=>typeof HOST_MODE!=="undefined"&&HOST_MODE==="admin";
function nbLoadAll(){if(typeof tsbLoadAll==="function"&&!TSB.all)tsbLoadAll();if(typeof tsbLoadMonths==="function"&&!TSB.months)tsbLoadMonths();
  if(nbAcc()){if(typeof speLoad==="function"&&typeof SPE!=="undefined"&&!SPE.sums&&typeof speAcct==="function"&&speAcct())speLoad();if(typeof fdsLoad==="function")fdsLoad();bcAllLoad()}bcShopsLoad()}
/* Trả về {per:[{lo,h,miss[]}], days:[{d,st:c|x|w}], ready} cho một shop, một tháng. */
function nbCov(s,ky,L){const t=nbToday(),cur=ky===t.slice(0,7),n=nbDim(ky),last=cur?+t.slice(8)-1:ky>t.slice(0,7)?0:n;
  const per=(L||NB_LOAI[s.kenh]).map(lo=>{const h=lo.live?0:lo.thang?(cur?0:n):cur?Math.max(0,+t.slice(8)-1-lo.tre):n,has=new Set(),fill=(a,b)=>{for(let d=a;d<=b;d++)has.add(d)};let ready=true;
    if(s.kenh==="tts"){if(lo.k==="don"||lo.k==="tc"){ready=!!TSB.rows;const r=(TSB.rows||[]).find(x=>x.ky===ky&&x.shop===s.id);if(r)fill(1,r.summary&&r.summary.den?+r.summary.den.slice(8):n)}
      else if(lo.k==="kocvideos"||lo.k==="videos"){/* video: agent nạp theo khoảng (tts_range), có ngày lẻ có tuần */ready=!!TSB.raw;((TSB.raw||{}).ranges||[]).filter(x=>x.kind===lo.k&&x.shop===s.id).forEach(x=>{const a=x.from<ky+"-01"?1:+x.from.slice(8),b=x.to.slice(0,7)>ky?n:+x.to.slice(8);if(x.from.slice(0,7)<=ky&&x.to.slice(0,7)>=ky)fill(a,b)})}
      else{ready=!!TSB.raw;Object.entries(((TSB.raw||{}).byShop||{})[s.id]||{}).forEach(([d,x])=>{if(d.slice(0,7)===ky&&(x[lo.k]||(lo.k==="videos"&&x.video)))has.add(+d.slice(8))})}}
    else if(s.kenh==="spe"){ready=typeof SPE!=="undefined"&&!!SPE.sums;const r=((typeof SPE!=="undefined"&&SPE.sums)||[]).find(x=>x.ky===ky&&x.shop===s.id);if(r&&(lo.k!=="speads"||r.hasAds))fill(1,r.den?+r.den.slice(8):n)}
    else{ready=typeof FDS!=="undefined"&&!!FDS.m;if(typeof FDS!=="undefined"&&FDS.m&&FDS.m[ky])fill(1,n)}
    /* Vận hành đã cất file tiền, chờ quản trị rà số: không báo thiếu, ghi chờ đối chiếu. */
    const cho=!!lo.tien&&typeof BCA!=="undefined"&&(BCA.files||[]).some(f=>f.nap==="cho"&&f.ky===ky&&f.kenh===s.kenh&&nbShopOfFile(f)===s.id);
    const miss=[];for(let d=1;d<=h;d++)if(!has.has(d))miss.push(d);const wait=cho&&miss.length>0;if(wait)miss.length=0;return {lo,h,has,miss,ready,cho:wait}});
  const days=[];for(let d=1;d<=last;d++){const x=per.some(p=>p.miss.includes(d)),real=per.filter(p=>!(p.lo.thang&&cur)&&!p.lo.live),c=real.length&&real.every(p=>p.has.has(d));days.push({d,st:x?"x":c?"c":"w"})}
  return {per,days,ready:per.every(p=>p.ready)}}
const nbRng=a=>{if(!a.length)return "";const o=[];let s=a[0],p=a[0];for(const d of a.slice(1).concat([null])){if(d===p+1){p=d;continue}o.push(s===p?String(s).padStart(2,"0"):String(s).padStart(2,"0")+"–"+String(p).padStart(2,"0"));s=p=d}return o.join(", ")};
const nbStrip=(ky,days)=>`<div style="display:flex;gap:3px;flex-wrap:wrap">${days.map(d=>`<span title="${String(d.d).padStart(2,"0")}/${ky.slice(5)}: ${d.st==="x"?"thiếu file":d.st==="c"?"đủ file":"chưa tới hạn sàn mở số"}" style="width:21px;height:21px;border-radius:6px;font-size:11px;display:grid;place-items:center;font-weight:600;${d.st==="x"?"background:#f6c7c1;color:#8f1d12":d.st==="c"?"background:#d7f0e0;color:#17643a":"background:#eef0f4;color:#9aa0b3"}">${d.d}</span>`).join("")}</div>`;

/* ---------- Dòng nhắc trên trang kênh bên quản trị: thiếu file tiền thì mở Nạp & kiểm báo cáo ở tab mới, lọc sẵn kênh ---------- */
const nbUrl=(k,s)=>location.pathname+"#go=kq_nap"+(k?"&k="+k:"")+(s?"&s="+encodeURIComponent(s):"");
/* File tiền còn thiếu của từng shop trong tháng đang xem: [{s, t}] (trang TikTok, Shopee ghi ở Tình trạng số liệu). */
function nbMiss(k){if(typeof SV==="undefined"||!SV.acct)return [];nbLoadAll();const ky=nbKy0(),out=[];
  bcShops(k).forEach(s=>{const C=nbCov(s,ky);if(!C.ready)return;C.per.filter(p=>p.lo.tien&&p.miss.length).forEach(p=>out.push({s,t:p.lo.n+" tháng "+ky.slice(5)}))});return out}
function nbRemind(k){const ky=nbKy0(),out=nbMiss(k);
  if(!out.length)return "";
  return `<div class="note red nb-miss" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">⚠ Tháng ${ky.slice(5)}/${ky.slice(0,4)} còn thiếu file ${KQ_KENH[k]}: ${out.slice(0,4).map(x=>esc(x.t)+" ("+esc(x.s.ten)+")").join("; ")}${out.length>4?"; …":""}. Số dưới đây chưa đủ.<span style="flex:1"></span><a class="btn sm" href="${esc(nbUrl(k))}" target="_blank" rel="noopener" style="text-decoration:none">Mở Nạp &amp; kiểm báo cáo ↗</a></div>`}
[["bc_fb","fb"]].forEach(([pg,k])=>{const _p=PAGES[pg];if(typeof _p!=="function")return;
  PAGES[pg]=function(m){_p.apply(this,arguments);try{if(!nbAdmHost()||m.id!=="main"&&m!==document.getElementById("main"))return;const h=nbRemind(k);if(!h)return;
    const at=m.querySelector(".tb-acts")||m.querySelector(".ph");if(at)at.insertAdjacentHTML("afterend",h)}catch(e){}}});

/* ---------- Trang Nạp báo cáo (chị Hoa duyệt bản mẫu 10/12: nạp và kiểm ở một chỗ, mỗi bên một nút ⬆ Nạp báo cáo nhận mọi file) ----------
   Web quản trị "Nạp & kiểm báo cáo sàn": file tiền kế toán nạp cuối tháng + kiểm số + danh sách file.
   Web vận hành "Nạp báo cáo": file theo ngày agent tự tải (traffic, video, KOC), ngày nào thiếu thì đội nạp tay. */
const NB={k:"all",s:"all",ky:"",open:{}};
{const h=typeof location!=="undefined"?location.hash:"",g=x=>{const r=new RegExp("[#&]"+x+"=([^&]+)").exec(h);return r?decodeURIComponent(r[1]):""};if(/^#go=kq_nap/.test(h)){NB.k=/^(tts|spe|fb)$/.test(g("k"))?g("k"):"all";NB.s=g("s")||"all"}}
if(typeof NAV_AN_MO!=="undefined")NAV_AN_MO.add("kq_nap");
const nbAcc=()=>typeof SV!=="undefined"&&!!SV.acct;
/* Tháng mặc định: tới ngày 10 vẫn là tháng trước (đang chốt sổ), sau đó là tháng này. */
const nbKy0=()=>{const t=nbToday();if(+t.slice(8)>10)return t.slice(0,7);const d=new Date(+t.slice(0,4),+t.slice(5,7)-2,1);return iso(d).slice(0,7)};
const nbAt=a=>{if(!a)return "";const v=new Date(Date.parse(a)+7*3600e3).toISOString();return v.slice(8,10)+"/"+v.slice(5,7)+" "+v.slice(11,16)};
function nbShopOfFile(f){if(f.shop)return f.shop;const s=(BCS.list||[]).find(x=>x.kenh===f.kenh&&x.thumuc===f.nhom);return s?s.id:""}
function nbNgay(f){if(!f.from)return f.loai==="tinh"?"Cả kỳ báo cáo":"—";const v=d=>d.slice(8,10)+"/"+d.slice(5,7);return f.from===f.to?v(f.from):v(f.from)+" – "+v(f.to)}
function nbFileTable(F){const NAP={ok:pill("Đã nạp số","grn"),no:pill("Chưa nạp","amb"),loi:pill("Lỗi đọc file","red"),cho:pill("Chờ quản trị đối chiếu","amb")};
  const rows=F.map(f=>{const sid=nbShopOfFile(f);return `<tr><td>${nbAt(f.at)}</td><td>${kqDot(f.kenh)}${esc(sid?bcShopL(sid):f.nhom)}</td><td>${nbNgay(f)}</td><td>${f.loai==="tinh"?"<b>File tính toán</b>":esc(f.rtype||"File gốc")}</td><td class="phu">${esc(f.vai||"—")}</td><td>${f.loai==="tinh"?`<span class="hint">—</span>`:f.nap?`<span title="${esc(f.err||"")}">${NAP[f.nap]||""}</span>`:`<span class="hint">—</span>`}</td><td class="phu hint" title="${esc(f.name)}">${esc(f.name)}</td><td>${f.nap==="cho"&&nbAdmHost()&&nbAcc()?`<button class="btn sm pri" data-nbm="${esc(f.id)}">Mở để rà số</button> `:""}${f.url?`<a class="btn sm" href="${esc(f.url)}" target="_blank" rel="noopener">Mở file</a>`:""}</td></tr>`});
  return BCA.files?`<div class="tbl"><table><thead><tr><th>Lúc tải</th><th>Shop</th><th>Kỳ số liệu</th><th>Loại báo cáo</th><th class="phu">Ai tải</th><th>Nạp số</th><th class="phu">Tên file trên Drive</th><th>Drive</th></tr></thead><tbody>${rows.join("")||`<tr><td colspan="8" class="hint">Chưa có file nào.</td></tr>`}</tbody></table></div>`:`<p class="hint">Đang tải…</p>`}
const nbUpBtn=()=>`<button class="btn sm pri" id="nb-up" title="Chọn nhiều file một lúc, loại nào cũng được, đã đổi tên cũng được">⬆ Nạp báo cáo</button>`;
/* Khung theo shop như bản 08–09/12 (chị Hoa 10/12: "nạp được báo cáo từng shop, bấm vào ra các loại báo cáo của shop đó, hiện đủ để đối soát chưa").
   Hai web cùng khung: lọc Kênh / Shop / Tháng → bảng Đủ file chưa (bấm dòng shop xổ từng loại) → Danh sách file. Nút ⬆ Nạp báo cáo nhận mọi file.
   Quản trị thêm Kiểm số TikTok bên dưới; vận hành thêm khung Agent tải hằng ngày bên dưới. Ai không xem được số tiền chỉ thấy shop TikTok, file theo ngày. */
/* Bấm dòng shop: chia theo người nạp (Vận hành theo ngày, Kế toán theo tháng), mỗi file ghi tình trạng + đường tải trên sàn. */
function nbDetail(s,per,ky,cur){const G=[["vh","Vận hành nạp theo ngày"],["kt","Kế toán nạp theo tháng"]];
  const st=p=>p.cho?`<span style="color:#8a5a00">đã nạp file, chờ quản trị rà số rồi lưu</span>`:p.lo.live?(p.has.size?`<span style="color:#1b7a43">có số ${p.has.size} ngày live</span>`:`<span class="hint">chưa có file live tháng này (ngày không live thì không có file)</span>`)
    :p.lo.thang&&cur?`<span class="hint">nộp khi chốt tháng (ngày 10 tháng sau)</span>`:p.miss.length?`<span class="t-red">thiếu ${p.lo.thang?"tháng "+ky.slice(5):"ngày "+nbRng(p.miss)}</span>`:p.h?`<span style="color:#1b7a43">đủ${p.lo.thang?" tháng "+ky.slice(5):" tới "+String(p.h).padStart(2,"0")+"/"+ky.slice(5)}</span>`:`<span class="hint">chưa tới hạn</span>`;
  return G.map(([a,t])=>{const L=per.filter(p=>p.lo.ai===a);return L.length?`<tr><td colspan="3" style="padding-left:22px;font-weight:600;color:#5b6170">${t}</td></tr>`+L.map(p=>`<tr><td style="padding-left:34px">${esc(p.lo.n)}</td><td>${st(p)}</td><td class="hint" style="white-space:normal">${esc(p.lo.tai||"")}${p.lo.tre>1?" · sàn mở số chậm "+p.lo.tre+" ngày":""}</td></tr>`).join(""):""}).join("")
   +(s.kenh!=="spe"?`<tr><td style="padding-left:22px;font-weight:600;color:#5b6170">Quảng cáo</td><td style="color:#1b7a43">web tự lấy số ${s.kenh==="tts"?"TikTok Ads":"Facebook Ads"} mỗi ngày, không cần nạp</td><td></td></tr>`:"")}
function pKqNap(m){nbLoadAll();if(!NB.ky)NB.ky=nbKy0(); /* 10/12: mở tháng đang chốt sổ (tới ngày 10 là tháng trước), không mở tháng đang chạy */
  const adm=nbAdmHost(),acc=nbAcc(),can=acc||(typeof tsbCanUp==="function"&&tsbCanUp()),T=adm?"Nạp & kiểm báo cáo sàn":"Nạp báo cáo";
  if(!can||(adm&&!acc)){m.innerHTML=H(T,"File báo cáo sàn")+`<section class="card"><p class="empty">Chỉ CEO, kế toán và người được giao tải báo cáo sàn xem trang này.</p></section>`;return}
  if(!acc)NB.k="tts";
  const sh=bcShops(NB.k==="all"?"":NB.k).filter(s=>NB.s==="all"||s.id===NB.s),ky=NB.ky,cur=ky===nbToday().slice(0,7);
  const kys=[...new Set([nbToday().slice(0,7)].concat((BCA.files||[]).map(f=>f.ky)).concat((()=>{const o=[],d=new Date();for(let i=1;i<4;i++)o.push(iso(new Date(d.getFullYear(),d.getMonth()-i,1)).slice(0,7));return o})()))].sort().reverse();
  const opt=(a,c)=>a.map(([v,t])=>`<option value="${esc(v)}"${v===c?" selected":""}>${esc(t)}</option>`).join("");
  let nx=0;const cov=sh.map(s=>{const C=nbCov(s,ky),per=C.per.filter(p=>acc||!p.lo.tien),ready=per.every(p=>p.ready),miss=per.filter(p=>p.miss.length),op=NB.open[s.id];if(miss.length)nx++;
    const tien=per.filter(p=>p.lo.tien),chot=tien.length&&tien.every(p=>p.lo.thang&&cur);
    const st=!ready?pill("đang tải…","gry"):!miss.length&&per.some(p=>p.cho)?pill("Đã nạp file, chờ quản trị đối chiếu","amb"):miss.length?pill("Thiếu: "+miss.map(p=>p.lo.n+(p.lo.thang?" tháng "+ky.slice(5):"")).join(", "),"red"):chot?pill("Nộp khi chốt tháng","gry"):pill(acc?"Đủ báo cáo để đối soát":"Đủ file","grn");
    const dd=C.days.map(d=>({d:d.d,st:per.some(p=>p.miss.includes(d.d))?"x":per.length&&per.filter(p=>!(p.lo.thang&&cur)&&!p.lo.live).every(p=>p.has.has(d.d))?"c":"w"}));
    return `<tr class="clk" data-nbo="${esc(s.id)}"><td>${op?"▾":"▸"} ${kqDot(s.kenh)}${esc(s.ten)}</td><td>${st}${s.agent?"":` <small class="hint">· tải tay</small>`}</td><td style="max-width:none;white-space:normal">${nbStrip(ky,dd)}</td></tr>`
     +(op?nbDetail(s,per,ky,cur):"")}).join("");
  const F=acc?(BCA.files||[]).filter(f=>f.ky===ky&&(NB.k==="all"||f.kenh===NB.k)&&(NB.s==="all"||nbShopOfFile(f)===NB.s)).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))):null,fold=F&&F.find(f=>f.folderUrl);
  let kiem="";
  if(adm&&(NB.k==="all"||NB.k==="tts")&&typeof tsbLoadMonth==="function"){tsbLoadMonth(ky);const S=TSB.data[ky];
    if(S&&S.pl)kiem=`<h3 style="margin:16px 4px 6px">Kiểm số TikTok · tháng ${ky.slice(5)}/${ky.slice(0,4)}</h3>`+tsbChecks(typeof tbNoUoc==="function"?tbNoUoc(S.pl):S.pl,S.data.todo||ttTodo(S.pl))}
  m.innerHTML=H(T,"Mọi file báo cáo sàn (agent tự tải hay người tải tay) đều đưa lên đây; web cất vào Drive: ổ 05 › Báo cáo kênh (web ABOS) › tháng › shop")
   +`<div class="tb-acts">${acc?`<label class="hint">Kênh <select class="tb2-sel" id="nb-k">${opt([["all","Tất cả kênh"],["tts","TikTok"],["spe","Shopee"],["fb","Facebook"]],NB.k)}</select></label>`:""}
     <label class="hint">Shop <select class="tb2-sel" id="nb-s">${opt([["all","Tất cả shop"]].concat(bcShops(NB.k==="all"?"":NB.k).map(s=>[s.id,s.ten])),NB.s)}</select></label>
     <label class="hint">Tháng <select class="tb2-sel" id="nb-ky">${opt(kys.map(k=>[k,"Tháng "+k.slice(5)+"/"+k.slice(0,4)]),ky)}</select></label><span style="flex:1"></span>
     ${fold?`<a class="btn sm" href="${esc(fold.folderUrl)}" target="_blank" rel="noopener">📁 Mở thư mục trên Drive</a>`:""}${nbUpBtn()}</div>`
   +`<section class="card"><div class="card-h"><h2>Đủ file chưa · tháng ${ky.slice(5)}/${ky.slice(0,4)}</h2>${nx?pill(nx+" shop thiếu file","red"):pill("Các shop đủ file","grn")}<span class="hint">bấm dòng shop để xem từng loại báo cáo · tính theo số đã nạp lên web</span></div>
     <div class="tbl"><table><thead><tr><th>Shop</th><th>Tình trạng</th><th>Từng ngày</th></tr></thead><tbody>${cov||`<tr><td colspan="3" class="hint">Không có shop nào đang bật theo bộ lọc.</td></tr>`}</tbody></table></div>
     <p class="hint" style="margin:8px 0 0">Xanh: đủ file · Đỏ: thiếu file · Xám: chưa tới hạn (sàn mở số chậm) hoặc nộp khi chốt tháng. Quảng cáo TikTok, Facebook web tự lấy số, không cần nạp.</p></section>`
   +(F?`<section class="card"><div class="card-h"><h2>Danh sách file · ${F.length} file</h2><span class="hint">mới nhất ở trên</span></div>${nbFileTable(F)}</section>`:"")
   +kiem
   +(adm?"":nbAgentCard());
  const on=(id,ev,f)=>{const x=m.querySelector("#"+id);if(x)x[ev]=f};
  on("nb-k","onchange",e=>{NB.k=e.target.value;NB.s="all";renderMain()});on("nb-s","onchange",e=>{NB.s=e.target.value;renderMain()});on("nb-ky","onchange",e=>{NB.ky=e.target.value;renderMain()});
  on("nb-up","onclick",ncOpen);
  m.querySelectorAll("[data-nbm]").forEach(b=>b.onclick=()=>nbMo(b.dataset.nbm,b));
  m.querySelectorAll("[data-nbo]").forEach(r=>r.onclick=()=>{NB.open[r.dataset.nbo]=!NB.open[r.dataset.nbo];renderMain()});
  m.querySelectorAll("[data-go]").forEach(x=>x.onclick=()=>window.open(location.pathname+"#go="+x.dataset.go,"_blank"))}
/* Web vận hành: khung Agent tải hằng ngày, đặt dưới bảng theo shop. */
function nbAgentCard(){const ky=nbToday().slice(0,7);
  const rows=bcShops("tts").flatMap(s=>{const C=nbCov(s,ky,NB_LOAI.tts.filter(x=>x.doi).concat(NB_AGENT));return C.per.map(p=>{const st=!p.ready?pill("đang tải…","gry"):p.lo.live?pill(p.has.size?`có số ${p.has.size} ngày live`:"chưa có file live",p.has.size?"grn":"gry"):p.miss.length?pill(`thiếu ${p.miss.length} ngày`,"red"):p.h?pill(`đủ tới ${String(p.h).padStart(2,"0")}/${ky.slice(5)}`,"grn"):pill("chưa tới hạn","gry");
    const dd=C.days.map(d=>({d:d.d,st:p.miss.includes(d.d)?"x":p.has.has(d.d)?"c":"w"}));
    return `<tr><td>${esc(p.lo.doi)}</td><td>${kqDot("tts")}${esc(s.ten)} · <b>${esc(p.lo.n)}</b>${s.agent?"":` <small class="hint">· agent chưa tải shop này</small>`}</td><td>${st}</td><td style="max-width:none;white-space:normal">${nbStrip(ky,dd)}</td></tr>`})}).join("");
  return `<section class="card"><div class="card-h"><h2>Agent tải hằng ngày · tháng ${ky.slice(5)}/${ky.slice(0,4)}</h2><span class="hint">theo đội</span></div>
     <div class="tbl"><table><thead><tr><th>Đội</th><th>Shop · loại file</th><th>Tình trạng</th><th>Từng ngày</th></tr></thead><tbody>${rows}
     <tr><td>Quảng cáo</td><td>TikTok Ads, Facebook Ads</td><td>${pill("web tự lấy số mỗi ngày","grn")}</td><td class="hint">không cần nạp</td></tr>
</tbody></table></div></section>`}
/* Quản trị mở file vận hành đã cất (cùng kênh, shop, tháng, đang chờ) vào ô nạp: rà số rồi lưu như tải từ máy, không tải lại. */
async function nbMo(id,b){const f0=(BCA.files||[]).find(f=>f.id===id);if(!f0)return;const sid=nbShopOfFile(f0);
  const L=(BCA.files||[]).filter(f=>f.nap==="cho"&&f.loai==="goc"&&f.ky===f0.ky&&f.kenh===f0.kenh&&nbShopOfFile(f)===sid);
  if(b){b.disabled=true;b.textContent="Đang mở file…"}
  try{const fs=[];for(const f of L){const r=await fetch("/api/hub/bc-file/file/"+encodeURIComponent(f.id),{credentials:"same-origin"});
      if(!r.ok){let m="";try{m=(await r.json()).error.message}catch(e){}throw new Error(m||"Không mở được file "+f.name)}
      const x=new File([await r.blob()],f.name);x._bcId=f.id;fs.push(x)}
    NC.ky=f0.ky;if(f0.kenh==="tts")NC.shop=sid;if(f0.kenh==="fb"&&typeof FDS!=="undefined")FDS.ky=f0.ky;await ncRead(fs)}
  catch(e){toast(e.message);if(b){b.disabled=false;b.textContent="Mở để rà số"}}}
PAGES.kq_nap=pKqNap;

/* ---------- Nút ⬆ Nạp báo cáo chung: chọn file nào cũng được, web tự nhận loại file rồi lưu đúng chỗ ----------
   Không bao giờ hiện "Lưu 0 file"; file không nhận được ghi rõ vì sao, cần làm gì; nạp trùng thì báo lúc nạp trước. */
const NC={L:null,busy:"",done:"",shop:"",ky:"",spe:""};
function ncOpen(){const i=document.createElement("input");i.type="file";i.multiple=true;i.onchange=()=>{const fs=[...i.files];if(fs.length)ncRead(fs)};i.click()}
async function ncRead(fs){NC.done="";NC.L=[];NC.busy="Đang đọc "+fs.length+" file…";UPD.k="";ncShow();
  for(const f of fs)NC.L.push(await ncOne(f));NC.busy="";ncShow()}
function ncFbKind(sh){const L=Object.entries(sh).filter(([n])=>n!=="csv").map(([,v])=>v).filter(Array.isArray);
  for(const rows of L){const hd=fdsHead(rows);if(hd){if(hd.h.some(x=>x.startsWith("tiền thu hộ")))return "spx";if(hd.h.includes("số tiền cod trên phiếu thanh toán"))return "best"}}
  return L[0]&&fdsReadFb(L[0])?"don":""}
async function ncOne(f){const x={f,name:f.name};
  if(!/\.(xlsx|xls|csv)$/i.test(f.name)){x.err="đây không phải file Excel hay CSV.";x.todo="tải file Excel từ trang sàn rồi nạp lại.";return x}
  let sh;try{sh=await tsbRead(f)}catch(e){x.err="web không mở được file.";x.todo="mở thử file trên máy; mở được thì lưu lại dạng .xlsx rồi nạp lại.";return x}
  const tk=ttKind(sh);
  if(tk==="orders"||tk==="income"){Object.assign(x,{nen:"tts",k:tk,ten:TT_KIND_NAME[tk],tien:1});if(tk==="orders")x.ky=ttGuessKy(ttOrderSheet(sh));return x}
  /* chị Hoa 10/12: file quảng cáo TikTok không cần nạp; ai kéo vào vẫn nhận (đọc như số theo ngày). */
  if(tk){const o=await tsbOpsOne(f,sh);Object.assign(x,{nen:"tts",k:tk,ten:TT_KIND_NAME[tk],ngay:o});if(!o.ok){x.err=o.err||"không đọc được số trong file.";x.todo="tải lại file từ TikTok Seller Center rồi nạp lại."}return x}
  const sk=speKind(sh);if(sk){Object.assign(x,{nen:"spe",k:sk,ten:"Shopee · "+SPE_KIND_NAME[sk],tien:1});
    try{const v=sk==="fin"?speFinMeta(sh):sk==="ads"?speReadAds(sh.csv):null;if(v&&v.shop){const s=bcShops("spe").find(z=>z.id===v.shop||z.ma===v.shop);if(s)x.shop=s.id}if(v&&v.range)x.ky=v.range.from.slice(0,7);if(sk==="orders")x.ky=speGuessKy(speOrderSheet(sh))}catch(e){}return x}
  const fk=ncFbKind(sh);if(fk){Object.assign(x,{nen:"fb",shop:"fb",k:fk,ten:{spx:"Tiền về SPX",best:"Tiền về Best",don:"Đơn Facebook (Pancake)"}[fk],tien:1});return x}
  x.err="web không nhận ra đây là file nào của TikTok, Shopee hay Facebook.";x.todo="tải lại đúng file từ trang sàn (đơn hàng, quyết toán, tài chính, tiền về SPX, Best, số liệu theo ngày). Đổi tên file thoải mái, chỉ đừng sửa nội dung bên trong.";return x}
/* Nhóm file: tiền TikTok (Campaign overview đi cùng đơn hàng/quyết toán thì tính vào tháng), theo ngày, Shopee, Facebook. */
function ncGroups(){const ok=(NC.L||[]).filter(x=>!x.err),ttT=ok.some(x=>x.nen==="tts"&&x.tien);
  const tts=ok.filter(x=>x.nen==="tts"&&(x.tien||(ttT&&x.k==="camp"))),ngay=ok.filter(x=>x.ngay&&!tts.includes(x));
  return {ok,tts,ngay,spe:ok.filter(x=>x.nen==="spe"),fb:ok.filter(x=>x.nen==="fb")}}
function ncDup(x){if(x.f&&x.f._bcId)return "";const D=(BCA.files||[]).filter(g=>g.loai==="goc"&&g.name===x.name).sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];if(D)return nbAt(D.at);
  if(x.ngay&&NC.shop&&TSB.raw){const o=x.ngay,by=((TSB.raw.byShop||{})[NC.shop])||{};
    if(o.pay){const src=o.pay.src==="video"?"videos":o.pay.src,had=Object.keys(o.pay.days).filter(d=>by[d]&&(by[d][src]||(src==="videos"&&by[d].video)));if(had.length)return "ngày "+nbRng(had.map(d=>+d.slice(8)))+" (đã có số)"}
    if(o.rpay&&(TSB.raw.ranges||[]).some(r=>r.kind===o.rpay.kind&&r.shop===NC.shop&&r.from===o.rpay.from&&r.to===o.rpay.to))return "khoảng ngày này (đã có số)"}
  return ""}
function ncHtml(){const G=ncGroups(),bad=(NC.L||[]).filter(x=>x.err),adm=nbAdmHost(),tien=G.tts.concat(G.spe,G.fb),tts1=bcShops("tts"),needShop=(G.ngay.length||G.tts.length)&&tts1.length>1;
  if(!needShop&&tts1.length===1)NC.shop=tts1[0].id;
  const vao=x=>x.ngay?"Số theo ngày TikTok"+(x.ngay.range?" · "+tsbVn(x.ngay.range.from)+" – "+tsbVn(x.ngay.range.to):""):adm?"Số tháng "+KQ_KENH[x.nen]+" (xem số trước rồi lưu)":"Drive · chờ quản trị đối chiếu";
  return (NC.busy?`<p class="note">${esc(NC.busy)}</p>`:"")
   +(NC.done?`<div class="note" style="background:#e3f5ea;border:1px solid #b9e3c8;color:#1b7a43;font-size:16px;font-weight:600">✓ ${esc(NC.done)}</div>`:"")
   +(bad.length?`<div class="note red" style="font-size:15px">${bad.map(x=>`<div style="margin:4px 0">✗ <b>${esc(x.name)}</b>: ${esc(x.err)}<br><span style="font-size:14px">Cần làm: ${esc(x.todo||"")}</span></div>`).join("")}</div>`:"")
   +(G.ok.length?`<div class="card-h" style="margin-top:6px"><h2>Web đã nhận ${G.ok.length}/${(NC.L||[]).length} file</h2></div>
     <div class="tbl"><table><thead><tr><th>Tên file</th><th>Web nhận là</th><th>Lưu vào</th><th class="phu">Trong file</th></tr></thead><tbody>${G.ok.map(x=>{const d=ncDup(x);
       return `<tr><td class="hint" title="${esc(x.name)}">${esc(x.name)}</td><td>${kqDot(x.nen)}${esc(x.ten)}</td><td>${esc(vao(x))}</td><td class="phu hint">${esc(x.ngay?x.ngay.note||"":x.ky?"tháng "+x.ky.slice(5)+"/"+x.ky.slice(0,4):"")}</td></tr>${d?`<tr><td colspan="4" style="white-space:normal;padding-top:0">${pill("⚠ File này đã nạp lúc "+d+". Nạp lại sẽ thay số cũ, không cộng thêm.","amb")}</td></tr>`:""}`}).join("")}</tbody></table></div>`:"")
   +(needShop?`<div class="frm" style="margin:10px 0"><label class="field">Shop TikTok của các file này (file TikTok không ghi tên shop)<select id="nc-shop"${NC.shop?"":' style="border-color:#e5776b"'}><option value="">Chọn shop…</option>${tts1.map(s=>`<option value="${esc(s.id)}"${s.id===NC.shop?" selected":""}>${esc(s.ten)}</option>`).join("")}</select></label></div>`:"")
   +(!adm&&tien.length&&!nbAcc()?`<div class="note" style="background:#fff4e0;border:1px solid #f0d49b;color:#6b4300;font-size:15px">💰 ${tien.length} file tiền (${esc([...new Set(tien.map(x=>x.ten))].join(", "))}) do kế toán nạp ở web quản trị. Web chưa lưu các file này: gửi file cho kế toán.</div>`:"")
   +(!adm&&tien.length&&nbAcc()?`<div class="note" style="background:#fff4e0;border:1px solid #f0d49b;color:#6b4300;font-size:15px">💰 ${tien.length} file tiền: web cất file lên Drive, không chốt số. Bên quản trị mở file này rà số, đối chiếu rồi lưu.</div>${ncKyPick(tien)}`:"")
   +`<div class="acts" style="margin-top:12px;flex-wrap:wrap">
     ${G.ngay.length&&(nbAcc()||(typeof tsbCanUp==="function"&&tsbCanUp()))?`<button class="btn pri" id="nc-ngay">Lưu ${G.ngay.length} file theo ngày</button>`:""}
     ${adm&&G.tts.length&&ncTtsMiss(G)?`<div class="note red" style="font-size:15px;width:100%">TikTok tháng cần đủ 2 file của cùng một shop: còn thiếu <b>${ncTtsMiss(G)}</b>. Bấm Chọn file khác, chọn cả 2 file cùng lúc.</div>`:""}
     ${adm&&G.tts.length&&!ncTtsMiss(G)?`<button class="btn pri" id="nc-tts">Xem số tháng TikTok rồi lưu (${G.tts.length} file) →</button>`:""}
     ${adm&&G.spe.length?`<button class="btn pri" id="nc-spe">Xem số tháng Shopee rồi lưu (${G.spe.length} file) →</button>`:""}
     ${adm&&G.fb.length?`<button class="btn pri" id="nc-fb">Xem số tháng Facebook rồi lưu (${G.fb.length} file) →</button>`:""}
     ${!adm&&tien.length&&nbAcc()?`<button class="btn pri" id="nc-cat">Lưu ${tien.length} file tiền (chờ quản trị đối chiếu)</button>`:""}
     <button class="btn" id="nc-pick">${(NC.L||[]).length?"Chọn file khác":"Chọn file"}</button></div>`
   +(!G.ok.length&&(NC.L||[]).length&&!NC.busy&&!NC.done?`<p style="font-size:15px">Chưa có file nào lưu được. Sửa theo hướng dẫn ở khung đỏ rồi chọn lại file.</p>`:"")}
/* Web vận hành: tháng của file tiền (file không ghi tháng) và shop Shopee (file đơn Shopee không ghi tên shop). */
function ncKyPick(tien){if(!NC.ky)NC.ky=nbKy0();const kys=[0,1,2,3].map(i=>{const d=new Date();return iso(new Date(d.getFullYear(),d.getMonth()-i,1)).slice(0,7)}),sp=bcShops("spe"),needSpe=tien.some(x=>x.nen==="spe"&&!x.shop)&&sp.length>1;
  if(sp.length===1)NC.spe=sp[0].id;
  return `<div class="frm" style="margin:10px 0;display:flex;gap:12px;flex-wrap:wrap">${tien.some(x=>!x.ky)?`<label class="field">Tháng của file tiền<select id="nc-ky">${kys.map(k=>`<option value="${k}"${k===NC.ky?" selected":""}>Tháng ${k.slice(5)}/${k.slice(0,4)}</option>`).join("")}</select></label>`:""}
    ${needSpe?`<label class="field">Shop Shopee của file đơn hàng (file không ghi tên shop)<select id="nc-spe"${NC.spe?"":' style="border-color:#e5776b"'}><option value="">Chọn shop…</option>${sp.map(s=>`<option value="${esc(s.id)}"${s.id===NC.spe?" selected":""}>${esc(s.ten)}</option>`).join("")}</select></label>`:""}</div>`}
const ncTtsMiss=G=>[!G.tts.some(x=>x.k==="orders")&&"Đơn hàng (OrderSKUList)",!G.tts.some(x=>x.k==="income")&&"Tài chính (income)"].filter(Boolean).join(", ");
function ncShow(){upDlg("nc","Nạp báo cáo",box=>{box.innerHTML=ncHtml();ncBind(box)})}
function ncGo(pg,key){UPD.k=key;try{closeDrawer()}catch(e){}PAGE=pg;try{if(typeof modGroups==="function"&&!modGroups(curMod()).some(g=>g[1].some(i=>i&&i[0]===pg)))MOD=""}catch(e){}render()}
function ncBind(box){const q=s=>box.querySelector(s),on=(s,f)=>{const b=q(s);if(b)b.onclick=f};const G=ncGroups();
  const sh=q("#nc-shop");if(sh)sh.onchange=()=>{NC.shop=sh.value;ncShow()};
  const needShop=()=>{if(!NC.shop&&bcShops("tts").length>1){toast("Chọn shop TikTok của các file này trước");return true}return false};
  on("#nc-pick",ncOpen);
  on("#nc-ngay",async e=>{if(needShop())return;e.target.disabled=true;TSB.opsPrev=G.ngay.map(x=>x.ngay);TSB.upShop=NC.shop;await tsbOpsSave();
    if(!TSB.opsPrev){NC.L=(NC.L||[]).filter(x=>!G.ngay.includes(x));NC.done=`Đã lưu ${G.ngay.length} file theo ngày${NC.L.some(x=>!x.err)?". Còn file tiền ở dưới.":"."}`;if(typeof BCA!=="undefined")bcAllLoad(true)}else e.target.disabled=false;ncShow()});
  on("#nc-tts",async()=>{if(needShop())return;TSB.up={};TSB.prev=null;TSB.err="";TSB.upShop=NC.shop;const fs=G.tts.map(x=>x.f);NC.L=null;ncGo("bc_tiktok","tts");await tsbAdmFiles(fs)});
  on("#nc-spe",async()=>{if(typeof SPE!=="undefined"){SPE.up={orders:[],fin:[],ads:[]};SPE.prev=null;SPE.err=""}const fs=G.spe.map(x=>x.f);NC.L=null;ncGo("bc_shopee","spe");await speFiles(fs)});
  on("#nc-fb",async()=>{const P={fb:(G.fb.find(x=>x.k==="don")||{}).f,spx:G.fb.filter(x=>x.k==="spx").map(x=>x.f),best:G.fb.filter(x=>x.k==="best").map(x=>x.f)};FDS.pick=P;FDS.ky=FDS.ky||nbKy0();NC.L=null;
    if(typeof FBD!=="undefined")FBD.tab="tbc";ncGo("bc_fb","fb");if(P.spx.length+P.best.length)await fdsRunFiles(FDS.ky,P.fb,P.spx,P.best);else toast("Cần thêm file tiền về SPX hoặc Best")});
  const ky=q("#nc-ky");if(ky)ky.onchange=()=>{NC.ky=ky.value};const sp=q("#nc-spe");if(sp)sp.onchange=()=>{NC.spe=sp.value;ncShow()};
  /* Web vận hành: chỉ cất file tiền lên Drive, ghi "chờ quản trị đối chiếu"; số tháng do quản trị rà rồi lưu (chị Hoa 10/12). */
  on("#nc-cat",async e=>{const T=G.tts.concat(G.spe,G.fb);if(G.tts.length&&needShop())return;
    if(T.some(x=>x.nen==="spe"&&!x.shop)&&!NC.spe){toast("Chọn shop Shopee của file đơn hàng trước");return}
    e.target.disabled=true;e.target.textContent="Đang lưu file…";let n=0;const bad=[];
    for(const x of T){try{await bcUp({ky:x.ky||NC.ky||nbKy0(),kenh:x.nen,shop:x.nen==="tts"?(NC.shop||bcShops("tts")[0].id):x.nen==="spe"?(x.shop||NC.spe):"fb",loai:"goc",name:x.name,mime:x.f.type||"application/octet-stream",data:await bcB64(x.f),rtype:x.ten,nap:"cho"});n++;x.saved=1}
      catch(er){x.err="chưa lưu được: "+er.message;x.todo="bấm Chọn file khác rồi nạp lại file này.";bad.push(x)}}
    NC.L=(NC.L||[]).filter(x=>!x.saved);NC.done=n?`Đã lưu ${n} file tiền lên Drive, chờ quản trị đối chiếu`:"";if(typeof BCA!=="undefined")bcAllLoad(true);ncShow()})}
/* ---------- Trang Quản lý Kênh & TKQC ---------- */
const KQ={busy:0,san:"",tab:/^#go=kq_kenh.*[#&]t=(nd|ads)/.exec(typeof location!=="undefined"?location.hash:"")?.[1]||"shop"};
async function kqSave(next,msg){if(KQ.busy)return;KQ.busy=1;try{await svApi("/api/hub/bc-file/shops",{method:"PUT",body:JSON.stringify({shops:next.map(({tenTT,tenGoc,...x})=>tenTT?{...x,ten:tenGoc}:x)})});toast(msg);closeDrawer();BCS.list=null;bcShopsLoad(true)}catch(e){toast(e.message)}KQ.busy=0;renderMain()}
const kqCach=s=>s.agent?"Agent tự tải mỗi ngày":s.kenh==="fb"?"Kế toán nạp file tiền về khi chốt tháng":"Tải tay";
function kqEdit(id){const L=BCS.list||[],s=L.find(x=>x.id===id);if(!s)return;
  openDrawerHTML(`<h2>Sửa · ${esc(s.ten)}</h2><div class="frm"><label class="field">Tên hiện trên web<input id="kq-n" value="${esc(s.ten)}" maxlength="60"${s.tenTT?" disabled":""}>${s.tenTT?`<small class="hint">Tên lấy theo TikTok khi nối tài khoản. Ngắt nối TikTok thì hiện tên tạm: ${esc(s.tenGoc)}</small>`:""}</label>
    <label class="field">Mã shop trên sàn<input id="kq-m" value="${esc(s.ma||"")}" maxlength="60"></label>
    <label class="field">Trạng thái<select id="kq-o"><option value="1"${s.on?" selected":""}>Đang bán</option><option value="0"${s.on?"":" selected"}>Tắt</option></select></label>
    <div class="field">Kết nối<div style="margin-top:4px">${s.agent?`${pill("Agent đang tự tải báo cáo shop này mỗi ngày","grn")} <button class="btn sm" id="kq-x" style="color:#b42318">Ngắt kết nối</button>`:`${pill("Chưa nối: tải tay","gry")} <button class="btn sm" id="kq-c">Nối: agent tự tải</button>`}</div></div></div>
    <p class="hint">Đổi tên chỉ đổi chữ hiện trên web, số và file cũ vẫn đi theo shop này. Tắt: thôi hiện ở ô chọn shop và thôi báo thiếu file. Ngắt kết nối: agent thôi tự tải. Không có xoá. Nối mới cần đăng nhập shop trên máy chủ một lần (báo CEO).</p>
    <div class="acts"><button class="btn" id="kq-no">Hủy</button><button class="btn pri" id="kq-ok">Lưu</button></div>`);
  let ag=s.agent;const w=$("#drawerIn"),q=x=>w.querySelector(x);
  const tg=b=>{if(b)b.onclick=()=>{ag=!ag;b.parentElement.innerHTML=ag?pill("Sẽ nối khi bấm Lưu","blu"):pill("Sẽ ngắt khi bấm Lưu","red")}};tg(q("#kq-x"));tg(q("#kq-c"));
  q("#kq-no").onclick=()=>closeDrawer();
  q("#kq-ok").onclick=()=>{const ten=q("#kq-n").value.trim();if(!ten){toast("Tên không được để trống");return}
    kqSave(L.map(x=>x.id===id?{...x,ten,ma:q("#kq-m").value.trim(),on:q("#kq-o").value==="1",agent:ag}:x),"Đã lưu "+ten+(ag!==s.agent?(ag?" · đã nối":" · đã ngắt kết nối"):""))}}
function kqAdd(){openDrawerHTML(`<h2>Thêm shop</h2><div class="frm"><label class="field">Kênh<select id="kq-k"><option value="tts">TikTok</option><option value="spe">Shopee</option><option value="fb">Facebook</option></select></label>
    <label class="field">Tên hiện trên web<input id="kq-n" placeholder="Ví dụ: Ailla Store 3" maxlength="60"></label><label class="field">Mã shop trên sàn<input id="kq-m" placeholder="tên đăng nhập / mã shop" maxlength="60"></label>
    <label class="field">Bán từ tháng<input id="kq-t" type="month" value="${nbToday().slice(0,7)}"></label></div>
    <p class="hint">Thêm xong, shop hiện ngay ở ô chọn shop các trang kênh và ở Nạp báo cáo. Muốn agent tự tải thì cần đăng nhập shop trên máy chủ một lần.</p>
    <div class="acts"><button class="btn" id="kq-no">Hủy</button><button class="btn pri" id="kq-ok">Thêm</button></div>`);
  const w=$("#drawerIn"),q=x=>w.querySelector(x);q("#kq-no").onclick=()=>closeDrawer();
  q("#kq-ok").onclick=()=>{const ten=q("#kq-n").value.trim();if(!ten){toast("Nhập tên shop");return}const L=BCS.list||[];
    const base=ten.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,30)||"shop";let id=base,i=2;while(L.some(x=>x.id===id))id=base+"-"+i++;
    if(id.length<2)id="shop-"+Date.now().toString(36);
    kqSave(L.concat([{id,kenh:q("#kq-k").value,ten,ma:q("#kq-m").value.trim(),tu:q("#kq-t").value,on:true,agent:false}]),"Đã thêm "+ten)}}
/* kênh TikTok (Content) đang bán cho shop này, theo tab Kênh nội dung */
const kqKenhOf=id=>{kenhSync();return CHANNELS.filter(c=>c.needId).map(c=>qlkCh(c.k)).filter(c=>c.shop===id&&!((D().qlkKenh||{})[c.k]||{}).tat).map(c=>c.nm+(c.ac?" "+c.ac:""))};
function kqShop(m){const L=bcShops("",true);
  if(!BCS.list){m.innerHTML=H("Quản lý Kênh & TKQC","Đang tải…");return}
  const sans=L.map(s=>s.kenh),san=kqSanOn(sans);
  const rows=L.filter(s=>!san||s.kenh===san).map(s=>`<tr${s.on?"":' style="opacity:.55"'}><td>${kqDot(s.kenh)}${KQ_KENH[s.kenh]}</td><td><b>${esc(s.ten)}</b></td><td>${kqO("shop",s.id,s.ten)}</td><td>${kqNgay(kqTu("shop",s.id))}</td><td class="phu hint">${esc(s.ma||"—")}</td><td class="phu">${s.kenh==="tts"?(kqKenhOf(s.id).map(esc).join(", ")||'<span class="hint">—</span>'):'<span class="hint">—</span>'}</td><td class="phu">${s.tu?s.tu.slice(5)+"/"+s.tu.slice(0,4):"—"}</td><td class="phu">${kqCach(s)}</td><td>${kqPosCell(s)}</td><td>${s.on?pill("Đang bán","grn"):pill("Đã tắt","gry")}</td><td style="text-align:right;white-space:nowrap">${kqLsBtn("shop",s.id,s.ten)} ${kqCeo()?`<button class="btn sm${s.pos?"":" pri"}" data-kqpos="${esc(s.id)}">🔗 ${s.pos?"Nguồn đơn":"Nối nguồn đơn"}</button> `:""}<button class="btn sm" data-kqed="${esc(s.id)}">✎ Sửa</button></td></tr>`);
  m.innerHTML=kqHead()
   +kqTabs(`<button class="btn sm pri" id="kq-add">＋ Thêm shop</button>`,sans)
   +`<section class="card"><div class="tbl"><table><thead><tr><th>Sàn</th><th>Tên hiện trên web</th><th>Người quản lý</th><th>Tiếp nhận từ</th><th class="phu">Mã shop trên sàn</th><th class="phu">Kênh nội dung</th><th class="phu">Bán từ</th><th class="phu">Cách tải báo cáo</th><th>Nguồn đơn (kho)</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table></div></section>`
   +`<p class="hint" style="margin:0 4px">Mọi trang khác đọc chung danh sách này: báo cáo TikTok / Shopee / Facebook (ô chọn shop), Nạp báo cáo. Nguồn đơn (kho): cửa hàng Pancake web đọc đơn đã gửi mỗi ngày để trừ tồn kho, xuất bán lẻ, nhận hàng hoàn của shop.</p>`;
  kqTabBind(m);const a=m.querySelector("#kq-add");if(a)a.onclick=kqAdd;m.querySelectorAll("[data-kqed]").forEach(b=>b.onclick=()=>kqEdit(b.dataset.kqed));m.querySelectorAll("[data-kqpos]").forEach(b=>b.onclick=()=>kqPos(b.dataset.kqpos))}

/* ---------- Nguồn đơn Pancake của từng shop (chị Hoa duyệt bản mẫu 10/12): CEO chọn cửa hàng Pancake + shop trong cửa hàng; cửa hàng mới thì dán mã cửa hàng, mã API.
   Máy chủ: /api/hub/kho/online/stores (cửa hàng), /online/store-accounts (shop có đơn trong cửa hàng), /api/hub/bc-file/shops/:id/pos (lưu cho shop). ---------- */
const kqCeo=()=>!!ME&&ME.role==="admin";
const KQ_CH={tts:"TIKTOK",spe:"SHOPEE",fb:"FACEBOOK"};
function kqStores(){if(KQ.stores||KQ.stBusy||!kqCeo())return;KQ.stBusy=1;svApi("/api/hub/kho/online/stores").then(L=>{KQ.stores=Array.isArray(L)?L:[]}).catch(()=>{KQ.stores=[]}).finally(()=>{KQ.stBusy=0;renderMain()})}
const kqStoreN=id=>((KQ.stores||[]).find(x=>x.store===id)||{}).name||("cửa hàng "+id);
function kqPosCell(s){kqStores();if(!s.pos)return `<span title="Kho chưa trừ đơn của shop này">${pill("Chưa nối","red")}</span>`;
  return `<span title="${esc(s.pos.acc?"Mã shop trên Pancake: "+s.pos.acc:"Cả cửa hàng")}">${pill("Pancake: "+kqStoreN(s.pos.store),"grn")}</span>`}
/* Nối nguồn đơn 3 bước (chị Hoa duyệt demo 14/12): 1 chọn cửa hàng (kèm số đơn 7 ngày, 0 đơn = có thể nhầm),
   2 cửa hàng mới: link + mã API theo từng bước (có OTP), 3 một nút "Kiểm tra và nối"; xong hiện "Đã nối xong". */
function kqPos(id){const s=(BCS.list||[]).find(x=>x.id===id);if(!s)return;if(!KQ.stores){svApi("/api/hub/kho/online/stores").then(L=>{KQ.stores=Array.isArray(L)?L:[];kqPos(id)}).catch(e=>toast(e.message));return}const ch=KQ_CH[s.kenh],L=(KQ.stores||[]).filter(x=>x.channel===ch),P=s.pos||{};
  const n=k=>`<span style="flex:none;width:24px;height:24px;border-radius:50%;background:#f4ebff;color:#6941c6;font-weight:700;display:inline-grid;place-items:center;font-size:12.5px">${k}</span>`;
  const row=(v,t,extra)=>`<label class="kp-r" style="display:flex;gap:8px;align-items:center;justify-content:space-between;border:1px solid #e4e7ec;border-radius:8px;padding:7px 10px;margin-top:6px;white-space:nowrap;cursor:pointer"><span style="display:flex;gap:8px;align-items:center"><input type="radio" name="kp-s" value="${esc(v)}" style="width:auto;margin:0"${P.store===v?" checked":""}> ${t}</span><span data-kpn="${esc(v)}">${extra||""}</span></label>`;
  openDrawerHTML(`<h2>Nối nguồn đơn · ${esc(s.ten)}</h2><p class="hint">Làm lần lượt 3 bước. Mỗi sáng web đọc đơn đã gửi của shop này trên Pancake để trừ tồn kho, xuất bán lẻ và nhận hàng hoàn. Web chỉ đọc, không sửa gì trên Pancake.</p>
    <div style="display:flex;gap:10px;margin-top:10px">${n(1)}<div style="flex:1;min-width:0"><b>Chọn cửa hàng Pancake có đơn của shop này</b><div class="hint">Mỗi cửa hàng ghi số đơn 7 ngày qua. Cửa hàng không có đơn nào là chọn nhầm.</div>
      ${L.map(x=>row(x.store,`<b>${esc(x.name)}</b>`,'<span class="hint">đang đếm đơn…</span>')).join("")}${row("new","＋ Cửa hàng chưa có trong danh sách…")}</div></div>
    <div id="kp-new" style="display:none;gap:10px;margin-top:14px">${n(2)}<div style="flex:1;min-width:0"><b>Lấy link và mã API trên Pancake</b>
      <div style="background:#f9f5ff;border-radius:8px;padding:8px 10px;margin-top:6px;font-size:13px">
       <div>1. Bấm <a class="btn sm" href="https://pos.pancake.vn/" target="_blank" rel="noopener">Mở Pancake ↗</a>. Pancake mở ở thẻ mới; mở đúng cửa hàng có đơn của shop.</div>
       <div style="margin-top:6px">2. Sao chép đường link trên thanh địa chỉ, dán vào đây:</div>
       <input id="kp-id" name="kp-pos-link" autocomplete="off" data-lpignore="true" data-1p-ignore style="margin-top:4px" placeholder="https://pos.pancake.vn/shop/…"><div class="hint" id="kp-idn"></div>
       <div style="margin-top:8px">3. Trên Pancake vào <b>Cấu hình › Nâng cao › Tích hợp bên thứ 3 › Webhook/API</b>.</div>
       <div style="background:#fffaeb;border:1px solid #fedf89;border-radius:8px;padding:6px 10px;margin-top:6px">4. Pancake gửi <b>mã OTP</b> về điện thoại hoặc email của chủ cửa hàng. Nhập mã đó trên Pancake rồi mới bấm được "Sao chép" mã API. Chưa có OTP thì nhờ chủ cửa hàng.</div>
       <div style="margin-top:8px">5. Dán mã API vào đây:</div>
       <input id="kp-key" type="text" name="kp-pos-token" autocomplete="off" data-lpignore="true" data-1p-ignore spellcheck="false" style="-webkit-text-security:disc;margin-top:4px" placeholder="Dán mã API (web cất kín, không hiện lại)">
      </div></div></div>
    <div style="display:flex;gap:10px;margin-top:14px">${n(3)}<div style="flex:1;min-width:0"><b>Bấm một nút để kiểm tra và nối</b><div class="hint">Web đọc thử đơn 7 ngày qua. Cửa hàng chỉ có một shop thì nối luôn; có nhiều shop thì chọn shop rồi bấm lại.</div>
      <div id="kp-acc" style="margin:6px 0"></div><button class="btn pri" id="kp-go">Kiểm tra và nối</button><div id="kp-done"></div></div></div>
    <div class="acts" style="margin-top:16px">${s.pos?`<button class="btn" id="kp-off" style="color:#b42318;margin-right:auto">Gỡ nối</button>`:""}<button class="btn" id="kp-no">Đóng</button></div>`);
  const w=$("#drawerIn"),q=x=>w.querySelector(x);let st=P.store||"",acc=null,A=null,busy=0;
  const isNew=()=>((w.querySelector('[name="kp-s"]:checked')||{}).value)==="new";
  const tk=a=>(BCS.list||[]).find(x=>x.id!==id&&x.pos&&x.pos.store===st&&(x.pos.acc===a||!x.pos.acc||!a));
  /* số đơn 7 ngày từng cửa hàng */
  L.forEach(x=>svApi("/api/hub/kho/online/store-accounts?store="+encodeURIComponent(x.store)).then(R=>{const t=(R||[]).reduce((a,y)=>a+(+y.orders||0),0),e=w.querySelector(`[data-kpn="${CSS.escape(x.store)}"]`);if(e)e.innerHTML=t?pill(nf(t)+" đơn · 7 ngày","grn"):pill("0 đơn · có thể nhầm","amb")}).catch(()=>{const e=w.querySelector(`[data-kpn="${CSS.escape(x.store)}"]`);if(e)e.innerHTML='<span class="hint">chưa đọc được</span>'}));
  w.querySelectorAll('[name="kp-s"]').forEach(r=>r.onchange=()=>{q("#kp-new").style.display=isNew()?"flex":"none";st=isNew()?"":r.value;A=null;acc=null;q("#kp-acc").innerHTML="";q("#kp-done").innerHTML="";q("#kp-go").textContent="Kiểm tra và nối"});
  const sidOf=v=>{v=String(v||"").trim();const m=v.match(/shop\/(\d{3,20})/i);if(m)return m[1];const M=v.match(/\d{3,20}/g)||[];return M.sort((a,b)=>b.length-a.length)[0]||""};
  q("#kp-id").oninput=()=>{const v=q("#kp-id").value.trim(),d=sidOf(v);q("#kp-idn").textContent=!v?"":d?"✓ Mã cửa hàng: "+d:"Chưa thấy mã cửa hàng trong link này"};
  const pick=()=>{const C=A.filter(a=>!tk(a.acc));
    q("#kp-acc").innerHTML=`<div class="hint">Cửa hàng này có nhiều shop. Chọn shop đúng rồi bấm "Nối shop đã chọn":</div>${A.map(a=>{const t=tk(a.acc);return `<label style="display:flex;gap:8px;align-items:center;padding:5px 4px;white-space:nowrap"><input type="radio" style="width:auto;margin:0" name="kp-a" value="${esc(a.acc)}"${t?" disabled":""}> <b>${esc(a.name||"Shop "+a.acc)}</b> <span class="hint">· ${nf(a.orders)} đơn${t?" · đang nối cho "+esc(t.ten):""}</span></label>`}).join("")}<label style="display:flex;gap:8px;align-items:center;padding:5px 4px;white-space:nowrap"><input type="radio" style="width:auto;margin:0" name="kp-a" value=""${tk("")?" disabled":""}> <span>Cả cửa hàng (mọi shop trong cửa hàng)</span></label>`;
    w.querySelectorAll('[name="kp-a"]').forEach(r=>r.onchange=()=>{acc=r.value});q("#kp-go").textContent="Nối shop đã chọn";return C};
  const noi=async(a,ten,don)=>{await svApi("/api/hub/bc-file/shops/"+encodeURIComponent(id)+"/pos",{method:"PUT",body:JSON.stringify({store:st,acc:a})});BCS.list=null;bcShopsLoad(true);
    q("#kp-acc").innerHTML="";q("#kp-go").style.display="none";q("#kp-done").innerHTML=`<div style="background:#ecfdf3;border:1px solid #abefc6;border-radius:8px;padding:10px;margin-top:6px">✓ <b>Đã nối xong.</b> Từ sáng mai web đọc đơn của "${esc(s.ten)}" ở ${esc(ten)}${don!=null?" ("+nf(don)+" đơn 7 ngày qua)":""}. Chị có thể đóng cửa sổ.</div>`};
  q("#kp-go").onclick=async()=>{if(busy)return;busy=1;q("#kp-done").innerHTML="";
    try{
      if(A&&st){/* đang chọn shop trong cửa hàng nhiều shop */if(acc==null){toast("Chọn shop trong cửa hàng");return}const a=A.find(x=>x.acc===acc);await noi(acc,kqStoreN(st)+(a?" · "+(a.name||"shop "+a.acc):""),a?a.orders:A.reduce((t,x)=>t+(+x.orders||0),0));return}
      if(isNew()){const sid=sidOf(q("#kp-id").value),key=q("#kp-key").value.trim();if(!sid){toast("Dán link trang cửa hàng trên Pancake (bước 2.2)");return}if(!key){toast("Dán mã API (bước 2.5)");return}
        q("#kp-acc").innerHTML=`<p class="hint">Đang kiểm trên Pancake…</p>`;const r=await svApi("/api/hub/kho/online/stores",{method:"PUT",body:JSON.stringify({channel:ch,store:sid,api_key:key})});q("#kp-key").value="";KQ.stores=null;kqStores();st=sid;A=r.accounts||[]}
      else{if(!st){toast("Chọn cửa hàng ở bước 1");return}q("#kp-acc").innerHTML=`<p class="hint">Đang đọc đơn trên Pancake…</p>`;A=await svApi("/api/hub/kho/online/store-accounts?store="+encodeURIComponent(st))||[]}
      if(!A.length){q("#kp-acc").innerHTML=`<p class="t-red">7 ngày qua cửa hàng này không có đơn đã gửi nào, có thể chọn nhầm cửa hàng. Chọn cửa hàng khác ở bước 1.</p>`;A=null;return}
      const C=A.filter(a=>!tk(a.acc));
      if(A.length===1&&C.length===1){q("#kp-acc").innerHTML="";await noi(A[0].acc,kqStoreN(st),A[0].orders);return}
      if(!C.length&&tk("")){q("#kp-acc").innerHTML=`<p class="t-red">Cửa hàng này đã nối cho ${esc(tk("").ten)}.</p>`;A=null;return}
      pick()}
    catch(e){q("#kp-acc").innerHTML=`<p class="t-red">${esc(e.message)}</p>`}
    finally{busy=0}};
  q("#kp-no").onclick=()=>closeDrawer();
  if(q("#kp-off"))q("#kp-off").onclick=async()=>{if(!confirm("Gỡ nguồn đơn của "+s.ten+"? Web sẽ thôi đọc đơn shop này."))return;try{await svApi("/api/hub/bc-file/shops/"+encodeURIComponent(id)+"/pos",{method:"PUT",body:JSON.stringify({store:""})});toast("Đã gỡ nguồn đơn của "+s.ten);closeDrawer();BCS.list=null;bcShopsLoad(true)}catch(e){toast(e.message)}}}

/* ---------- Người quản lý + lọc sàn (CEO duyệt demo 08/12): shop, kênh nội dung (gồm page), TKQC là 3 thứ riêng, thứ nào cũng có người quản lý.
   Người đang giữ kênh nằm ở d.kenhPT (chung với "Người giữ kênh" bên Content); ngày tiếp nhận, ngày dừng từng đợt của mọi thứ nằm ở d.adsPT (xem adsday.js). ---------- */
const KQ_SAN={tts:"TikTok",spe:"Shopee",fb:"Facebook"};
const kqSua=()=>!!ME&&(ME.role==="admin"||can(ME,"viec.giao"));
const kqKd=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase();
const kqUid=who=>Object.keys(ADF_UID).find(k=>ADF_UID[k]===who)||"";
const kqKey=(kind,key)=>{const pid=kind==="ch"?qlkCh(key).pid:"";return pid?"pg:"+pid:kind+":"+key};
/* đợt đang giữ: chưa ghi ngày dừng, ngày tiếp nhận mới nhất */
const kqMo=L=>L.filter(e=>!e.den&&e.ai).sort((a,b)=>(a.tu||"").localeCompare(b.tu||"")).pop();
/* chưa ghi đợt nào thì theo cách web đang tính */
function kqNow(kind,key){if(kind==="ch"){const p=(D().kenhPT||{})[key];if(p&&p.chinh!=null)return p.chinh}
  const L=adfPT()[kqKey(kind,key)];if(L)return (kqMo(L)||{}).ai||"";
  if(kind==="shop")return (D().shopPT||{})[key]||"";const pid=kind==="pg"?key:kind==="ch"?qlkCh(key).pid:"";
  /* Ailla VIP 1: Duẩn chạy; chỉ để hiện, không đổi cách tính số cũ */
  return kqUid(pid?ADF_PAGE_OWNER[pid]:kind==="tk"?ADF_ACC[key]||(key==="1498215448711810"?"Duẩn":""):"")}
/* các đợt để xem, sửa; người đang giữ mà chưa ghi đợt thì thêm một dòng chưa có ngày */
function kqLS(kind,key){const L=(adfPT()[kqKey(kind,key)]||[]).map(e=>({ai:e.ai,tu:e.tu||"",den:e.den||""})).filter(e=>e.ai),cur=kqNow(kind,key);
  if(cur&&!L.some(e=>!e.den&&e.ai===cur))L.push({ai:cur,tu:"",den:""});return L}
const kqTu=(kind,key)=>{const cur=kqNow(kind,key),e=(adfPT()[kqKey(kind,key)]||[]).filter(x=>!x.den&&x.ai===cur&&x.tu).pop();return cur&&e?e.tu:""};
const kqNgay=d=>d?d.split("-").reverse().join("/"):"—";
const kqTruoc=d=>new Date(Date.parse(d)-864e5).toISOString().slice(0,10);
const kqDuoc=kind=>kind==="tk"||kind==="tt"?ttaCeo(ME):kqSua();
const kqLsBtn=(kind,key,ten)=>kqDuoc(kind)?`<button type="button" class="btn sm" data-kqls="${kind}" data-k="${esc(key)}" data-n="${esc(ten)}">Lịch sử</button>`:"";
/* ghi các đợt vào d; người đang giữ chép sang chỗ Content, shop đang đọc */
function kqGhi(d,kind,key,K,L){d.adsPT=d.adsPT||{};d.adsPT[K]=L.slice().sort((a,b)=>(a.tu||"").localeCompare(b.tu||""));const ai=(kqMo(L)||{}).ai||"";
  if(kind==="shop"){d.shopPT=d.shopPT||{};d.shopPT[key]=ai}
  if(kind==="ch"){d.kenhPT=d.kenhPT||{};(d.kenhPT[key]=d.kenhPT[key]||{chinh:"",phu:""}).chinh=ai}}
function kqO(kind,key,ten){const ho=kind==="ho",ids=ho?chanHelp(key):[kqNow(kind,key)].filter(Boolean),t=ids.map(userName).filter(Boolean).join(", "),trong=ho?"—":"Chưa giao";
  if(!kqDuoc(kind))return t?esc(t):`<span class="hint">${trong}</span>`;
  return `<button type="button" class="kq-o${t?"":ho?" trong":" chua"}" data-kqp="${kind}" data-k="${esc(key)}" data-n="${esc(ten)}">${esc(t||trong)} ▾</button>`}
const kqPickClose=()=>{const p=document.querySelector(".kq-pop");if(p)p.remove()};
function kqPick(b){kqPickClose();const kind=b.dataset.kqp,key=b.dataset.k,ads=kind==="tk"||kind==="tt",co=kind==="ho"?chanHelp(key):[kqNow(kind,key)].filter(Boolean);
  const p=document.createElement("div");p.className="kq-pop";p.innerHTML=`<input placeholder="Gõ tên, ví dụ: Uyên" autocomplete="off"><div class="kq-ds"></div>`;document.body.appendChild(p);
  const r=b.getBoundingClientRect(),inp=p.querySelector("input"),ds=p.querySelector(".kq-ds");p.style.left=Math.max(8,Math.min(r.left,innerWidth-308))+"px";p.style.top=Math.max(8,Math.min(r.bottom+4,innerHeight-320))+"px";
  const ve=()=>{const q=kqKd(inp.value.trim()),A=(D().users||[]).filter(u=>u.active!==false&&u.id!=="u_digital"&&(!ads||u.role==="digital")&&!co.includes(u.id)&&(" "+kqKd(u.name)).includes(" "+q)).slice(0,q?20:6);
    ds.innerHTML=(A.map(u=>`<div class="kq-d" data-u="${esc(u.id)}"><span>${esc(u.name)}</span><b>Thêm</b></div>`).join("")||`<div class="kq-ko">${ads?"Chỉ chọn được nhân sự Digital":"Không có ai tên này"}</div>`)
      +co.map(id=>`<div class="kq-d" data-bo="${esc(id)}"><span>${kind==="ho"?"Bỏ "+esc(userName(id)):"Dừng quản lý"}</span></div>`).join("");
    ds.querySelectorAll(".kq-d").forEach(x=>x.onclick=()=>{kqPickClose();kqChot(kind,key,b.dataset.n,x.dataset.u||"",x.dataset.bo||"")})};
  inp.oninput=ve;inp.onkeydown=e=>{if(e.key==="Escape")kqPickClose();if(e.key==="Enter"){const x=ds.querySelector(".kq-d");if(x&&inp.value.trim())x.click()}};ve();inp.focus()}
document.addEventListener("click",e=>{if(e.target.closest&&!e.target.closest(".kq-pop,[data-kqp]"))kqPickClose()});
/* Hỏi lại trước khi đổi: ngày tiếp nhận của người mới (người cũ dừng hôm trước), hoặc ngày dừng quản lý */
function kqChot(kind,key,ten,uid,bo){const ho=kind==="ho",cu=ho?"":kqNow(kind,key),hom=iso(new Date()),mai=iso(new Date(Date.now()+864e5));
  const viec=ho?(uid?"thêm hỗ trợ "+userName(uid):"bỏ người hỗ trợ "+userName(bo)):uid?"giao cho "+userName(uid):userName(bo)+" dừng quản lý";
  openDrawerHTML(`<h2>${esc(ten)}: ${esc(viec)}</h2>${ho?"":`<div class="frm"><label class="field">${uid?"Ngày tiếp nhận":"Ngày dừng quản lý"}<input type="date" id="kq-tu" value="${uid?mai:hom}"></label></div>${uid&&cu?`<p class="hint">${esc(userName(cu))} dừng quản lý ngày <b id="kq-cu">${kqNgay(kqTruoc(mai))}</b></p>`:""}`}<div class="acts"><button class="btn" id="kq-no">Hủy</button><button class="btn pri" id="kq-ok">Lưu</button></div>`);
  const w=$("#drawerIn"),q=s=>w.querySelector(s);q("#kq-no").onclick=()=>closeDrawer();
  if(q("#kq-cu"))q("#kq-tu").onchange=e=>{if(e.target.value)q("#kq-cu").textContent=kqNgay(kqTruoc(e.target.value))};
  q("#kq-ok").onclick=()=>{
    if(ho){const giu=kqNow("ch",key),L=chanHelp(key).filter(x=>x!==bo).concat(uid?[uid]:[]);
      DB.mutate(ME.name,"đổi người hỗ trợ "+ten,d=>{d.kenhPT=d.kenhPT||{};const p=d.kenhPT[key]=d.kenhPT[key]||{chinh:giu,phu:""};p.phuDs=L;p.phu=L[0]||""})}
    else{const ng=q("#kq-tu").value;if(!ng){toast("Chọn ngày");return}const K=kqKey(kind,key);let L=kqLS(kind,key);
      if(uid){const het=kqTruoc(ng);L=L.filter(e=>!(e.tu&&e.tu>=ng));L.forEach(e=>{if(!e.den||e.den>het)e.den=het});L.push({ai:uid,tu:ng,den:""})}
      else{L=L.filter(e=>!(e.tu&&e.tu>ng));L.forEach(e=>{if(!e.den||e.den>ng)e.den=ng})}
      DB.mutate(ME.name,"đổi người quản lý "+ten,d=>kqGhi(d,kind,key,K,L))}
    closeDrawer();toast("Đã lưu "+ten);renderMain()}}
/* Lịch sử quản lý: sửa người, ngày, thêm đợt cũ, xoá đợt ghi nhầm */
function kqLichSu(kind,key,ten){const L=kqLS(kind,key),K=kqKey(kind,key),ads=kind==="tk"||kind==="tt";
  const U=(D().users||[]).filter(u=>u.active!==false&&u.id!=="u_digital"&&(!ads||u.role==="digital"));
  const opt=ai=>(U.some(u=>u.id===ai)||!ai?U:[{id:ai,name:userName(ai)}].concat(U)).map(u=>`<option value="${esc(u.id)}"${u.id===ai?" selected":""}>${esc(u.name)}</option>`).join("");
  const ve=()=>{openDrawerHTML(`<h2>${esc(ten)}: lịch sử quản lý</h2><div style="overflow-x:auto"><table class="kq-ls"><thead><tr><th>Người quản lý</th><th>Tiếp nhận</th><th>Dừng quản lý</th><th></th></tr></thead><tbody>${L.map((e,i)=>`<tr><td><select data-i="${i}" data-c="ai">${opt(e.ai)}</select></td><td><input type="date" data-i="${i}" data-c="tu" value="${e.tu}"></td><td><input type="date" data-i="${i}" data-c="den" value="${e.den}"></td><td><button type="button" class="btn sm" data-xoa="${i}">Xoá</button></td></tr>`).join("")||`<tr><td colspan="4" class="hint">Chưa có ai quản lý</td></tr>`}</tbody></table></div>
      <div class="acts"><button class="btn" id="kq-them">＋ Thêm đợt</button><span style="flex:1"></span><button class="btn" id="kq-no">Hủy</button><button class="btn pri" id="kq-ok">Lưu</button></div>`);
    const w=$("#drawerIn"),q=s=>w.querySelector(s);
    w.querySelectorAll("[data-c]").forEach(o=>o.onchange=()=>{L[o.dataset.i][o.dataset.c]=o.value});
    w.querySelectorAll("[data-xoa]").forEach(b=>b.onclick=()=>{L.splice(+b.dataset.xoa,1);ve()});
    q("#kq-them").onclick=()=>{L.push({ai:(U[0]||{}).id||"",tu:"",den:""});ve()};
    q("#kq-no").onclick=()=>closeDrawer();
    q("#kq-ok").onclick=()=>{if(L.some(e=>e.tu&&e.den&&e.den<e.tu)){toast("Ngày dừng phải sau ngày tiếp nhận");return}
      DB.mutate(ME.name,"sửa lịch sử quản lý "+ten,d=>kqGhi(d,kind,key,K,L));closeDrawer();toast("Đã lưu "+ten);renderMain()}};
  ve()}
const kqPickBind=m=>{m.querySelectorAll("[data-kqp]").forEach(b=>b.onclick=e=>{e.stopPropagation();kqPick(b)});m.querySelectorAll("[data-kqls]").forEach(b=>b.onclick=()=>kqLichSu(b.dataset.kqls,b.dataset.k,b.dataset.n))};
/* page chạy quảng cáo chưa nằm trong danh sách kênh: page có đơn Facebook 60 ngày qua, page đã chọn người, page đang tính cho ai đó */
function kqPageQc(){const co=new Set(CHANNELS.map(c=>qlkCh(c.k).pid).filter(Boolean)),P=(QLK.fb||{}).pages||{},S=new Set(),tu=iso(new Date(Date.now()-60*864e5));
  Object.entries((ADF.raw||{}).days||{}).forEach(([k,d])=>{if(k>=tu)(d.pos||[]).forEach(p=>{if(p.source==="Facebook"&&p.page&&p.orders)S.add(String(p.page))})});
  Object.keys(adfPT()).filter(k=>k.startsWith("pg:")).forEach(k=>S.add(k.slice(3)));Object.keys(ADF_PAGE_OWNER).forEach(id=>{if(P[id])S.add(id)});
  return [...S].filter(id=>!co.has(id)).map(id=>({id,ten:(P[id]||{}).name||"Page "+id}))}
const KQ_TABS=[["shop","Shop bán hàng"],["nd","Kênh nội dung"],["ads","Tài khoản quảng cáo"]];
const KQ_CSS=`<style>.kq-o{font:inherit;border:1px solid var(--line,#d9dbea);background:#fff;border-radius:8px;padding:3px 9px;cursor:pointer;white-space:nowrap;color:inherit}.kq-o.chua{border-color:#e9a3a3;color:#b42323}.kq-o.trong{color:#9aa0b8}.kq-pop{position:fixed;z-index:1000;width:300px;background:#fff;border:1px solid #d9dbea;border-radius:10px;box-shadow:0 10px 28px rgba(20,25,60,.18);padding:8px}.kq-pop input{font:inherit;width:100%;box-sizing:border-box;padding:7px 10px;border:1px solid #c9c5f3;border-radius:8px}.kq-ds{max-height:240px;overflow:auto;margin-top:6px}.kq-d{display:flex;justify-content:space-between;padding:7px 8px;border-radius:7px;cursor:pointer}.kq-d:hover{background:#f1f0ff}.kq-d b{color:#4f4fd0}.kq-ko{padding:8px;color:#7a819c}.kq-ls{width:100%;border-collapse:collapse}.kq-ls th,.kq-ls td{padding:5px 6px;text-align:left;white-space:nowrap}.kq-ls select,.kq-ls input{font:inherit;padding:5px 7px;border:1px solid var(--line,#d9dbea);border-radius:8px;max-width:170px}</style>`;
/* sans: sàn của từng dòng trong thẻ, để đếm và lọc */
const kqSanOn=sans=>sans.includes(KQ.san)?KQ.san:"";
const kqTabs=(btn,sans)=>{const on=kqSanOn(sans||[]),S=Object.keys(KQ_SAN).filter(k=>(sans||[]).includes(k));
  return KQ_CSS+`<div class="tb-acts"><div class="seg">${KQ_TABS.map(([k,t])=>`<button type="button" data-kqtab="${k}" class="${KQ.tab===k?"on":""}">${t}</button>`).join("")}</div>${S.length?`<div class="seg">${[""].concat(S).map(k=>`<button type="button" data-kqsan="${k}" class="${on===k?"on":""}">${k?KQ_SAN[k]:"Tất cả"} ${k?sans.filter(x=>x===k).length:sans.length}</button>`).join("")}</div>`:""}<span style="flex:1"></span>${btn||""}</div>`};
const kqTabBind=m=>{m.querySelectorAll("[data-kqtab]").forEach(b=>b.onclick=()=>{KQ.tab=b.dataset.kqtab;renderMain()});m.querySelectorAll("[data-kqsan]").forEach(b=>b.onclick=()=>{KQ.san=b.dataset.kqsan;renderMain()});kqPickBind(m)};
const kqHead=()=>H("Quản lý Kênh & TKQC","Một chỗ cho mọi shop, kênh nội dung và tài khoản quảng cáo. Nhân sự Marketing tự thêm và nối được. Không có xoá, chỉ tắt: số và file cũ giữ nguyên.");
/* Content › "+ Thêm kênh" mở tab mới sang đây */
const kqUrl=t=>location.pathname+"#go=kq_kenh&t="+t;
function kqNdLay(c,x){if(!c.fb)return pill("Nạp file TikTok Studio","gry");if(x.ngat)return pill("Đã ngắt kết nối","gry");
  if(!QLK.fb)return pill("Đang kiểm tra…","gry");return c.pid&&(QLK.fb.pages||{})[c.pid]?pill("Đã nối, lấy số mỗi sáng","grn"):pill("Chưa nối: chờ cấp quyền","red")}
/* số tải xong mà trang không vẽ lại (luật không vẽ lại khi vừa nhập): tự xem lại, tối đa ~30 giây, không đụng khi đang mở khung sửa */
function kqWait(ok){if(ok){KQ.w=0;return}if((KQ.w=(KQ.w||0)+1)>20)return;setTimeout(()=>{const a=document.activeElement;if(PAGE==="kq_kenh"&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))&&!document.querySelector("#drawer:not([hidden])"))renderMain()},1500)}
function kqNd(m){kenhSync();qlkFbLoad();bcShops("",true);adfLoad();kqWait(!!QLK.fb&&!!BCS.list&&!!ADF.raw);const Q=D().qlkKenh||{},PQ=kqPageQc(),sans=CHANNELS.map(ch=>qlkCh(ch.k).fb?"fb":"tts").concat(PQ.map(()=>"fb")),san=kqSanOn(sans);
  const rows=CHANNELS.filter(ch=>!san||(qlkCh(ch.k).fb?"fb":"tts")===san).map(ch=>{const c=qlkCh(ch.k),x=Q[ch.k]||{};return `<tr${x.tat?' style="opacity:.55"':""}><td>${kqDot(c.fb?"fb":"tts")}${c.fb?"Facebook":"TikTok"}</td><td><b>${esc(c.nm)}</b>${c.ac?` <small class="hint">${esc(c.ac)}</small>`:""}</td><td>${kqO("ch",ch.k,c.nm)}</td><td>${kqNgay(kqTu("ch",ch.k))}</td><td>${kqO("ho",ch.k,c.nm)}</td><td class="phu">${c.link?`<a href="${esc(c.link)}" target="_blank" rel="noopener" title="${esc(c.link)}">Mở ↗</a>`:'<span class="hint">chưa có</span>'}</td><td>${c.fb?'<span class="hint">—</span>':c.shop?esc(bcShopL(c.shop)):'<span class="hint">chưa gắn shop</span>'}</td><td>${kqNdLay(c,x)}</td><td>${x.tat?pill("Đã tắt","gry"):pill("Đang dùng","grn")}</td><td style="text-align:right;white-space:nowrap">${kqLsBtn("ch",ch.k,c.nm)} <button class="btn sm" data-kqnd="${esc(ch.k)}">✎ Sửa</button></td></tr>`}).concat(san==="tts"?[]:PQ.map(p=>`<tr><td>${kqDot("fb")}Facebook</td><td><b>${esc(p.ten)}</b></td><td>${kqO("pg",p.id,p.ten)}</td><td>${kqNgay(kqTu("pg",p.id))}</td><td><span class="hint">—</span></td><td class="phu"><a href="https://www.facebook.com/${esc(p.id)}" target="_blank" rel="noopener">Mở ↗</a></td><td><span class="hint">—</span></td><td>${pill("Page chạy quảng cáo","blu")}</td><td>${pill("Đang dùng","grn")}</td><td style="text-align:right">${kqLsBtn("pg",p.id,p.ten)}</td></tr>`));
  m.innerHTML=kqHead()+kqTabs(`<button class="btn sm pri" id="kq-ndadd">＋ Thêm kênh nội dung</button>`,sans)
   +`<section class="card"><div class="tbl"><table><thead><tr><th>Nền tảng</th><th>Tên kênh</th><th>Người quản lý</th><th>Tiếp nhận từ</th><th>Người hỗ trợ</th><th class="phu">Link</th><th>Bán cho shop</th><th>Lấy số</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table></div></section>`
   +`<p class="hint" style="margin:0 4px">Thêm và nối fanpage, kênh TikTok chỉ làm ở đây. Content › Quản lý kênh, Danh sách page vẫn xem số như cũ.</p>`;
  kqTabBind(m);m.querySelector("#kq-ndadd").onclick=kqNdAdd;m.querySelectorAll("[data-kqnd]").forEach(b=>b.onclick=()=>kqNdEdit(b.dataset.kqnd))}
function kqNdEdit(k){const ch=CHANNELS.find(c=>c.k===k);if(!ch)return;const c=qlkCh(k),x=(D().qlkKenh||{})[k]||{},goc=ch.short0||ch.short;
  const noi=c.fb&&!x.ngat&&c.pid&&QLK.fb&&(QLK.fb.pages||{})[c.pid];
  openDrawerHTML(`<h2>Sửa · ${esc(c.nm)}</h2><div class="frm"><label class="field">Tên hiện trên web<input id="kq-n" value="${esc(c.nm)}" maxlength="60"></label>
    <label class="field">Link kênh<input id="kq-l" value="${esc(x.link||c.link||"")}" placeholder="dán link page / kênh"></label>
    ${c.fb?"":`<label class="field">Bán cho shop<select id="kq-s"><option value="">Chưa gắn shop</option>${bcShops("tts",true).map(s=>`<option value="${esc(s.id)}"${s.id===c.shop?" selected":""}>${esc(s.ten)}</option>`).join("")}</select></label>`}
    <label class="field">Trạng thái<select id="kq-o"><option value="1"${x.tat?"":" selected"}>Đang dùng</option><option value="0"${x.tat?" selected":""}>Tắt</option></select></label>
    ${c.fb?`<div class="field">Kết nối<div style="margin-top:4px">${x.ngat?`${pill("Đã ngắt kết nối","gry")} <button class="btn sm" id="kq-c">Nối lại</button>`:noi?`${pill("Đã nối, lấy số mỗi sáng","grn")} <button class="btn sm" id="kq-x" style="color:#b42318">Ngắt kết nối</button>`:pill("Chưa nối: page chưa cấp quyền cho máy chủ","red")}</div></div>`:""}</div>
    <p class="hint">Đổi tên chỉ đổi chữ hiện trên web, bài và số cũ vẫn đi theo kênh này. Tắt: thôi hiện ở Content › Quản lý kênh. Ngắt kết nối: web thôi lấy số page này. Không có xoá.</p>
    <div class="acts"><button class="btn" id="kq-no">Hủy</button><button class="btn pri" id="kq-ok">Lưu</button></div>`);
  let ng=!!x.ngat;const w=$("#drawerIn"),q=s=>w.querySelector(s);
  const tg=b=>{if(b)b.onclick=()=>{ng=!ng;b.parentElement.innerHTML=ng?pill("Sẽ ngắt khi bấm Lưu","red"):pill("Sẽ nối lại khi bấm Lưu","blu")}};tg(q("#kq-x"));tg(q("#kq-c"));
  q("#kq-no").onclick=()=>closeDrawer();
  q("#kq-ok").onclick=()=>{const ten=q("#kq-n").value.trim();if(!ten){toast("Tên không được để trống");return}const link=q("#kq-l").value.trim(),tat=q("#kq-o").value==="0",sh=q("#kq-s")?q("#kq-s").value:null;
    DB.mutate(ME.name,"sửa kênh "+k,d=>{d.qlkKenh=d.qlkKenh||{};const o=d.qlkKenh[k]=d.qlkKenh[k]||{};if(ten===goc||(!x.ten&&ten===c.nm))delete o.ten;else o.ten=ten;if(link)o.link=link;else delete o.link;if(tat)o.tat=true;else delete o.tat;if(ng)o.ngat=true;else delete o.ngat;if(sh!=null)o.shop=sh});
    kenhSync();closeDrawer();toast("Đã lưu "+ten+(ng!==!!x.ngat?(ng?" · đã ngắt kết nối":" · đã nối lại"):""));renderMain()}}
function kqNdAdd(){let r=null;
  openDrawerHTML(`<h2>Thêm kênh nội dung</h2><div class="frm"><label class="field full">Link kênh<input id="kq-l" placeholder="Dán link trang Facebook hoặc kênh TikTok"></label></div>
    <p class="hint">Ví dụ: facebook.com/105017945992971 · tiktok.com/@aillavietnamstore. Page Facebook đã cấp quyền cho máy chủ thì web tự lấy số; chưa thì web chỉ cách cấp quyền.</p>
    <div id="kq-r"></div><div class="acts"><button class="btn" id="kq-no">Hủy</button><button class="btn" id="kq-k">Kiểm tra</button><button class="btn pri" id="kq-ok" disabled>Thêm</button></div>`);
  const w=$("#drawerIn"),q=s=>w.querySelector(s);q("#kq-no").onclick=()=>closeDrawer();
  q("#kq-k").onclick=()=>{r=qlkCheck(q("#kq-l").value);
    if(!r.err){const nz=u=>String(u||"").toLowerCase().replace(/^https?:\/\/(www\.)?/,"").replace(/[?#].*$/,"").replace(/\/+$/,""),cu=CHANNELS.map(ch=>qlkCh(ch.k)).find(c=>(r.pid&&c.pid===r.pid)||(nz(c.link)&&nz(c.link)===nz(r.link)));if(cu)r={err:`Kênh này đã có trong danh sách: <b>${esc(cu.nm)}</b>. Muốn đổi tên, tắt hay ngắt thì bấm ✎ Sửa ở dòng đó.`}}q("#kq-r").innerHTML=`<div class="note${r.err||(r.pf==="fb"&&!r.ok)?" red":""}" style="margin:8px 0">${r.err||r.msg}</div>`;q("#kq-ok").disabled=!!r.err};
  q("#kq-l").oninput=()=>{r=null;q("#kq-ok").disabled=true;q("#kq-r").innerHTML=""};
  q("#kq-ok").onclick=()=>{if(!r||r.err)return;QLK.kr=r;qlkAddKenh();closeDrawer();renderMain()}}
const KQ_FBST={1:["Đang hoạt động","grn"],2:["Bị khoá","red"],3:["Chưa thanh toán","red"],7:["Đang xét duyệt","gry"],9:["Tạm khoá","red"],101:["Đã đóng","gry"]};
function kqAds(m){const ceo=ttaCeo(ME);let body,sans=[];
  if(!ceo)body=`<section class="card"><p class="hint" style="margin:0">Chỉ CEO xem và nối tài khoản quảng cáo.</p></section>`;
  else{ttaLoad();adfLoad();kqWait(!!TTA.s&&!!ADF.raw);const I=((ADF.raw||{}).acc_info)||[],bo=Object.keys(ADF_BO);
    const fb=I.map(a=>{const st=KQ_FBST[a.status]||["Không rõ","gry"];return `<tr><td><b>${esc(a.name||a.account)}</b></td><td>${kqO("tk",a.account,a.name||a.account)}</td><td>${kqNgay(kqTu("tk",a.account))}</td><td class="phu hint">act_${esc(a.account)}</td><td>${pill("Máy chủ lấy số 7h sáng","grn")}</td><td>${pill(st[0],st[1])}</td><td style="text-align:right">${kqLsBtn("tk",a.account,a.name||a.account)}</td></tr>`})
      .concat(bo.map(id=>`<tr style="opacity:.55"><td><b>Tài khoản ${esc(id)}</b></td><td><span class="hint">—</span></td><td><span class="hint">—</span></td><td class="phu hint">act_${esc(id)}</td><td>${pill("Thôi tính từ "+ADF_BO[id].slice(8)+"/"+ADF_BO[id].slice(5,7),"gry")}</td><td>${pill("Đã tắt","gry")}</td><td></td></tr>`));
    sans=ttaAccIds().map(()=>"tts").concat(fb.map(()=>"fb"));const san=kqSanOn(sans);
    body=(san==="fb"?"":`<h3 style="margin:6px 4px 8px">${kqDot("tts")}TikTok</h3>${ttaConns()}`)+(san==="tts"?"":`
      <h3 style="margin:16px 4px 8px">${kqDot("fb")}Facebook</h3><section class="card"><div class="tbl"><table><thead><tr><th>Tài khoản quảng cáo</th><th>Người quản lý</th><th>Tiếp nhận từ</th><th class="phu">Mã tài khoản</th><th>Lấy số</th><th>Trạng thái trên Facebook</th><th></th></tr></thead><tbody>${fb.join("")||`<tr><td colspan="7" class="hint">${ADF.raw?"Chưa có tài khoản nào.":"Đang tải…"}</td></tr>`}</tbody></table></div></section>
      <p class="hint" style="margin:0 4px">Tài khoản Facebook đang lấy số trên máy chủ; thêm hoặc ngắt tài khoản Facebook cần sửa trên máy chủ.</p>`)}
  m.innerHTML=kqHead()+kqTabs("",sans)+body+`<div class="note red" style="margin-top:12px">Web chỉ đọc số quảng cáo. Không có nút nạp tiền, thanh toán hay đổi hạn mức ở bất cứ đâu.</div>`;kqTabBind(m)}
function pKqKenh(m){if(KQ.tab==="nd")return kqNd(m);if(KQ.tab==="ads")return kqAds(m);return kqShop(m)}
/* link cũ "Shop & tài khoản QC" (Vận hành TikTok Shop) chuyển về tab Tài khoản quảng cáo */
PAGES.tta_kn=m=>{KQ.tab="ads";PAGE="kq_kenh";pKqKenh(m)};
PAGES.kq_kenh=pKqKenh;
window.NO_PP=window.NO_PP||new Set();["kq_kenh","kq_nap"].forEach(k=>window.NO_PP.add(k));

/* Menu web vận hành: Marketing › nhóm "Kênh & TKQC" (cuối danh sách nhóm Marketing). */
/* 08/12 chị Hoa: "Kênh & TKQC" là mục cha bấm sổ ra như Content, Booking KOC (không phải dòng chữ in hoa) */
/* 10/12 chị Hoa: "Nạp báo cáo là riêng, không nằm trong Kênh & TKQC": hai mục đứng riêng trong Marketing, bỏ nhóm cha */
{const mk=MODULES.find(x=>x.k==="mkt");
  if(mk){const g0=mk.groups;mk.groups=function(){const r=g0.apply(this,arguments)||[];if(r.some(g=>g[1].some(i=>i&&i[0]==="kq_kenh")))return r;
    return r.concat([["",[MI("kq_kenh","Quản lý Kênh & TKQC",u=>!!u&&u.role!=="sx"),MI("kq_nap","Nạp báo cáo",u=>!!u&&u.role!=="sx"&&(!nbAdmHost()||u.role==="admin"||(typeof SV!=="undefined"&&!!SV.acct)))]]])}}}

/* =====================================================================
   NHIỀU SHOP ĐỢT 3 (chị Hoa duyệt 10/12): mỗi kênh TikTok, Shopee có từ 2 shop trở lên thì gắn r.shops = số từng shop
   cho Tổng quan › Lãi theo kênh, P&L công ty, Đối chiếu doanh thu.
   Số gốc mỗi shop lấy từ báo cáo của shop đó. Phần chênh giữa số kênh và tổng các shop (chi phí Sổ chi phí bổ về kênh,
   lương làm riêng cho kênh, số chốt sổ...) chia cho các shop theo tỷ lệ doanh thu, nên cộng các shop luôn bằng dòng kênh.
   ===================================================================== */
function tqShopBase(k,from,to){
  const ms=tqMonths(from,to);
  if(k==="tts"){if(typeof TSB==="undefined"||!TSB.rows)return null;const R=TSB.rows.filter(r=>ms.includes(r.ky)&&r.summary),ids=[...new Set(R.map(r=>r.shop))];if(ids.length<2)return null;
    return ids.map(id=>{const S={};R.filter(r=>r.shop===id).forEach(r=>S[r.ky]=r.summary);const x=tqTtsCalc(S,from,to);return {id,n:tsbShopL(id),dt:x.dt||0,gv:x.gv||0,phi:x.phi||0,ads:x.ads||0,lai:x.lai||0,don:x.don||0,co:x.dt!=null}})}
  if(k==="spe"){if(typeof SPE==="undefined"||!SPE.sums)return null;const L=SPE.sums.filter(s=>ms.includes(s.ky)),ids=[...new Set(L.map(s=>s.shop))];if(ids.length<2)return null;
    return ids.map(id=>{const M=L.filter(s=>s.shop===id),D=speDayd(M),o=[0,0,0,0,0];let ads=0;
      Object.entries(D).forEach(([d,x])=>{if(d>=from&&d<=to)x.forEach((v,i)=>o[i]+=v)});M.forEach(s=>Object.entries(s.days||{}).forEach(([d,x])=>{if(d>=from&&d<=to)ads+=+(x||[])[5]||0}));
      const dt=o[0],gv=o[2],phi=-o[1];return {id,n:bcShopL(id),dt,gv,phi,ads,lai:dt-gv-phi-ads,don:o[4],co:dt>0}})}
  return null}
function tqShopSplit(r,from,to){const B=tqShopBase(r.k,from,to);if(!B||r.dt==null)return null;
  const T=B.reduce((a,s)=>a+s.dt,0),sum=f=>B.reduce((a,s)=>a+s[f],0);
  const X=B.map(s=>{const w=T?s.dt/T:1/B.length,o={id:s.id,n:s.n,dt:s.dt+((r.dt||0)-T)*w,co:s.co};
    ["gv","phi","ads","don"].forEach(f=>o[f]=r[f]==null?s[f]:s[f]+((+r[f]||0)-sum(f))*w);
    o.lai=r.lai==null?null:s.lai+(r.lai-sum("lai"))*w;o.cpk=(r.cpk||0)*w;o.luong=(r.luong||0)*w;o.chia=(r.chia||0)*w;o.ngv=(r.ngv||0)*w;o.w=w;
    o.gvThieu=o.dt>0&&o.gv/o.dt<0.05;return o});
  /* 10/12: khoản Sổ chi phí ghi thẳng cho một shop (ô Shop) tính hết cho shop đó, phần còn lại của kênh mới chia theo doanh thu */
  try{if(r._cpk&&typeof dtSoCp==="function"){const S=dtSoCp(from,to),d=id=>(S&&S.sh&&S.sh[id])||0,Dt=X.reduce((a,o)=>a+d(o.id),0);
    if(Dt)X.forEach(o=>{const c=d(o.id)-Dt*o.w;o.cpk+=c;if(o.lai!=null)o.lai-=c})}}catch(e){}
  return X}
{const _k=tqKenhRows;tqKenhRows=function(){const rows=_k.apply(this,arguments);
  try{rows.forEach(r=>{if(r.k==="tts"||r.k==="spe"){const S=tqShopSplit(r,PERIOD.from,PERIOD.to);if(S)r.shops=S;else delete r.shops}})}catch(e){}
  return rows}}
