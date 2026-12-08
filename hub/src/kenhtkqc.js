/* =====================================================================
   MARKETING › KÊNH & TKQC (chị Hoa duyệt bản mẫu 08/12/2026, web vận hành)
   - "Quản lý Kênh & TKQC": danh sách shop dùng chung (TikTok, Shopee, Facebook). Nhân sự tự thêm; mỗi dòng một nút Sửa
     (đổi tên, tắt, ngắt kết nối agent tự tải). Không xoá. Máy chủ: /api/hub/bc-file/shops (services/bcFiles.ts).
   - "Nạp báo cáo": mỗi shop đủ file chưa (ô ngày đỏ = thiếu), danh sách mọi file đã cất lên Drive (ai tải theo vai trò),
     nút ⬆ Nạp báo cáo. Số tháng (quyết toán, Shopee, Facebook) chỉ lưu ở web quản trị như cũ; ở web vận hành nút đó mở tab quản trị.
   - Trang kênh (TikTok, Shopee, Facebook bên quản trị): bỏ nút nạp, thay bằng nút mở Nạp báo cáo ở tab mới + dòng nhắc đỏ khi thiếu file.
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
function tsbSel(){const L=bcShops("tts");if(L.length<2)return "";return `<select class="tb2-sel" data-ttsel title="Chọn shop"><option value="all">Cả ${L.length} shop</option>${L.map(s=>`<option value="${esc(s.id)}"${TSB.vsel===s.id?" selected":""}>${esc(s.ten)}</option>`).join("")}</select>`}
/* Bảng so sánh shop: quản trị theo báo cáo tháng đã lưu; vận hành theo số ngày (GMV, đơn, quảng cáo) trong kỳ đang chọn. */
function tsbCmpAdm(ky){const L=bcShops("tts");if(L.length<2||!ky)return "";const R=TSB.rows||[],rs=L.map(s=>({s,x:(R.find(r=>r.ky===ky&&r.shop===s.id)||{}).summary}));
  const T={dt:0,don:0,phi:0,ads:0,lai:0},has=rs.filter(r=>r.x);has.forEach(r=>Object.keys(T).forEach(k=>T[k]+=+r.x[k]||0));
  const row=(n,x,c)=>`<tr${c?' class="tb-sum"':""}><td>${n}</td><td class="n">${tr(x.dt)}</td><td class="n">${nf(x.don||0)}</td><td class="n">${tr(-(x.phi||0))} · ${tbP(-(x.phi||0),x.dt)}</td><td class="n">${tr(x.ads||0)} · ${tbP(x.ads||0,x.dt)}</td><td class="n${x.lai<0?" t-red":""}">${tr(x.lai||0)} · ${tbP(x.lai||0,x.dt)}</td></tr>`;
  return `<section class="card">${tb2H(`So sánh ${L.length} shop · ${tsbKyL(ky)}`,"chọn shop ở ô trên để xem riêng")}${tb2T(["Shop","n:Doanh thu thực","n:Đơn","n:Phí sàn","n:Quảng cáo","n:Lãi đóng góp"],rs.map(r=>r.x?row(esc(r.s.ten)+(r.x.den?` <small class="hint">· đến ${tsbVn(r.x.den).slice(0,5)}</small>`:""),r.x):`<tr><td>${esc(r.s.ten)}</td><td colspan="5" class="hint">Chưa có báo cáo tháng này.</td></tr>`).concat(has.length>1?[row("Cộng",T,1)]:[]))}</section>`}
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
    if(L.length>1&&(tong||!adm)){const sel=tsbSel(),acts=m.querySelector(".tb-acts");
      if(acts)acts.insertAdjacentHTML("afterbegin",sel);else{const ph=m.querySelector(".ph");if(ph)ph.insertAdjacentHTML("afterend",`<div class="tb-acts">${sel}</div>`)}
      if(sh==="all"){const at=m.querySelector(".tb-acts");
        if(adm&&tong&&!TSB.prev){const ky=TSB.ky,multi=tsbShopsOfKy(ky).length>1;
          if(multi){/* Tháng có số của nhiều shop: chi tiết (cơ cấu chi phí, sản phẩm) xem theo từng shop; ở "Cả N shop" chỉ hiện số cộng + so sánh */
            const S=(TSB.sum||{})[ky]||{},kp=`<div class="grid kpis">${kpi("Doanh thu thực",tr(S.dt||0),nf(S.don||0)+" đơn")}${kpi("Giá vốn",tr(S.gv||0),tbP(S.gv||0,S.dt))}${kpi("Phí sàn",tr(-(S.phi||0)),tbP(-(S.phi||0),S.dt))}${kpi("Quảng cáo (đã VAT)",tr(S.ads||0),tbP(S.ads||0,S.dt))}${kpi("Lãi đóng góp kênh",tr(S.lai||0),tbP(S.lai||0,S.dt))}</div>`;
            let x=at&&at.nextElementSibling;while(x){const n=x.nextElementSibling;if(!x.classList.contains("src"))x.remove();x=n}
            if(at)at.insertAdjacentHTML("afterend",kp+tsbCmpAdm(ky)+`<p class="hint" style="margin:0 4px 12px">Chọn từng shop ở ô trên để xem cơ cấu doanh thu, chi phí, sản phẩm và cảnh báo.</p>`)}
          else if(at)at.insertAdjacentHTML("afterend",tsbCmpAdm(ky))}
        else if(!adm&&at)at.insertAdjacentHTML("afterend",tsbCmpOps(PERIOD.from,PERIOD.to))}}
    m.querySelectorAll("[data-ttsel]").forEach(b=>b.onchange=()=>{TSB.vsel=b.value;TSB.upShop=b.value==="all"?"":b.value;TSB.prev=null;if(typeof TB!=="undefined")TB.pk="";TSB.pk="";renderMain()});
  }catch(e){console.warn("TikTok shop",e)}}}

/* ---------- Đủ file chưa (tính từ số đã nạp, cả agent nạp lẫn người tải) ---------- */
/* tre: số ngày sàn mở số chậm (chưa tới hạn thì không báo thiếu); thang: chỉ nộp khi chốt tháng. */
const NB_LOAI={tts:[{n:"Quyết toán",k:"qt",tre:1},{n:"Quảng cáo",k:"ads",tre:1},{n:"Chỉ số chính",k:"km",tre:1},{n:"Video",k:"videos",tre:3},{n:"Video KOC",k:"kocvideos",tre:3}],
  spe:[{n:"Đơn hàng + Tài chính + Quảng cáo",k:"spe",tre:1}],fb:[{n:"Tiền về SPX, Tiền về Best",k:"fb",thang:1}]};
const nbDim=ky=>new Date(+ky.slice(0,4),+ky.slice(5,7),0).getDate();
const nbToday=()=>iso(new Date());
function nbLoadAll(){if(typeof tsbLoadAll==="function"&&!TSB.all)tsbLoadAll();if(typeof tsbLoadMonths==="function"&&!TSB.months)tsbLoadMonths();
  if(typeof speLoad==="function"&&typeof SPE!=="undefined"&&!SPE.sums&&typeof speAcct==="function"&&speAcct())speLoad();if(typeof fdsLoad==="function")fdsLoad();bcAllLoad();bcShopsLoad()}
/* Trả về {per:[{lo,h,miss[]}], days:[{d,st:c|x|w}], ready} cho một shop, một tháng. */
function nbCov(s,ky){const t=nbToday(),cur=ky===t.slice(0,7),n=nbDim(ky),last=cur?+t.slice(8)-1:ky>t.slice(0,7)?0:n;
  const per=NB_LOAI[s.kenh].map(lo=>{const h=lo.thang?(cur?0:n):cur?Math.max(0,+t.slice(8)-1-lo.tre):n,has=new Set(),fill=(a,b)=>{for(let d=a;d<=b;d++)has.add(d)};let ready=true;
    if(s.kenh==="tts"){if(lo.k==="qt"){ready=!!TSB.rows;const r=(TSB.rows||[]).find(x=>x.ky===ky&&x.shop===s.id);if(r)fill(1,r.summary&&r.summary.den?+r.summary.den.slice(8):n)}
      else if(lo.k==="kocvideos"||lo.k==="videos"){/* video: agent nạp theo khoảng (tts_range), có ngày lẻ có tuần */ready=!!TSB.raw;((TSB.raw||{}).ranges||[]).filter(x=>x.kind===lo.k&&x.shop===s.id).forEach(x=>{const a=x.from<ky+"-01"?1:+x.from.slice(8),b=x.to.slice(0,7)>ky?n:+x.to.slice(8);if(x.from.slice(0,7)<=ky&&x.to.slice(0,7)>=ky)fill(a,b)})}
      else{ready=!!TSB.raw;Object.entries(((TSB.raw||{}).byShop||{})[s.id]||{}).forEach(([d,x])=>{if(d.slice(0,7)===ky&&(x[lo.k]||(lo.k==="videos"&&x.video)))has.add(+d.slice(8))})}}
    else if(s.kenh==="spe"){ready=typeof SPE!=="undefined"&&!!SPE.sums;const r=((typeof SPE!=="undefined"&&SPE.sums)||[]).find(x=>x.ky===ky&&x.shop===s.id);if(r)fill(1,r.den?+r.den.slice(8):n)}
    else{ready=typeof FDS!=="undefined"&&!!FDS.m;if(typeof FDS!=="undefined"&&FDS.m&&FDS.m[ky])fill(1,n)}
    const miss=[];for(let d=1;d<=h;d++)if(!has.has(d))miss.push(d);return {lo,h,has,miss,ready}});
  const days=[];for(let d=1;d<=last;d++){const x=per.some(p=>p.miss.includes(d)),real=per.filter(p=>!(p.lo.thang&&cur)),c=real.length&&real.every(p=>p.has.has(d));days.push({d,st:x?"x":c?"c":"w"})}
  return {per,days,ready:per.every(p=>p.ready)}}
const nbRng=a=>{if(!a.length)return "";const o=[];let s=a[0],p=a[0];for(const d of a.slice(1).concat([null])){if(d===p+1){p=d;continue}o.push(s===p?String(s).padStart(2,"0"):String(s).padStart(2,"0")+"–"+String(p).padStart(2,"0"));s=p=d}return o.join(", ")};

/* ---------- Nút + dòng nhắc trên trang kênh: mở Nạp báo cáo ở tab mới, lọc sẵn kênh, shop ---------- */
const nbUrl=(k,s)=>location.pathname+"#go=kq_nap"+(k?"&k="+k:"")+(s?"&s="+encodeURIComponent(s):"");
const nbBtn=k=>`<a class="btn sm" href="${esc(nbUrl(k))}" target="_blank" rel="noopener" title="Mở trang Nạp báo cáo ở tab mới" style="text-decoration:none">📥 Nạp báo cáo ↗</a>`;
function nbRemind(k){if(typeof SV==="undefined"||!SV.acct)return "";nbLoadAll();const ky=nbToday().slice(0,7),out=[];
  bcShops(k).forEach(s=>{const C=nbCov(s,ky);if(!C.ready)return;C.per.filter(p=>p.miss.length).forEach(p=>out.push({s,t:`${p.lo.n} ngày ${nbRng(p.miss)}`}))});
  if(!out.length)return "";const s1=out[0].s.id,one=out.every(x=>x.s.id===s1);
  return `<div class="note red nb-miss" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">⚠ Thiếu file ${KQ_KENH[k]}: ${out.slice(0,4).map(x=>esc(x.t)+" ("+esc(x.s.ten)+")").join("; ")}${out.length>4?"; …":""}<span style="flex:1"></span><a class="btn sm" href="${esc(nbUrl(k,one?s1:""))}" target="_blank" rel="noopener" style="text-decoration:none">Nạp báo cáo ↗</a></div>`}
/* Gắn dòng nhắc vào trang kênh bên quản trị (chỉ CEO, kế toán thấy). */
[["bc_tiktok","tts"],["bc_shopee","spe"],["bc_fb","fb"]].forEach(([pg,k])=>{const _p=PAGES[pg];if(typeof _p!=="function")return;
  PAGES[pg]=function(m){_p.apply(this,arguments);try{if(typeof HOST_MODE==="undefined"||HOST_MODE!=="admin"||m.id!=="main"&&m!==document.getElementById("main"))return;const h=nbRemind(k);if(!h)return;
    const at=m.querySelector(".tb-acts")||m.querySelector(".ph");if(at)at.insertAdjacentHTML("afterend",h)}catch(e){}}});

/* ---------- Trang Nạp báo cáo ---------- */
const NB={k:"all",s:"all",ky:"",open:{}};
{const h=typeof location!=="undefined"?location.hash:"",g=x=>{const r=new RegExp("[#&]"+x+"=([^&]+)").exec(h);return r?decodeURIComponent(r[1]):""};if(/^#go=kq_nap/.test(h)){NB.k=g("k")||"all";NB.s=g("s")||"all"}}
if(typeof NAV_AN_MO!=="undefined")NAV_AN_MO.add("kq_nap");
const nbAcc=()=>typeof SV!=="undefined"&&!!SV.acct;
const nbAt=a=>{if(!a)return "";const v=new Date(Date.parse(a)+7*3600e3).toISOString();return v.slice(8,10)+"/"+v.slice(5,7)+" "+v.slice(11,16)};
function nbShopOfFile(f){if(f.shop)return f.shop;const s=(BCS.list||[]).find(x=>x.kenh===f.kenh&&x.thumuc===f.nhom);return s?s.id:""}
function nbNgay(f){if(!f.from)return f.loai==="tinh"?"Cả kỳ báo cáo":"—";const v=d=>d.slice(8,10)+"/"+d.slice(5,7);return f.from===f.to?v(f.from):v(f.from)+" – "+v(f.to)}
function pKqNap(m){
  nbLoadAll();if(!NB.ky)NB.ky=nbToday().slice(0,7);
  if(!nbAcc()){m.innerHTML=H("Nạp báo cáo","File báo cáo sàn")+`<section class="card"><p class="empty">Chỉ CEO và kế toán xem, nạp file báo cáo sàn.</p></section>`;return}
  const sh=bcShops(NB.k==="all"?"":NB.k).filter(s=>NB.s==="all"||s.id===NB.s),ky=NB.ky;
  const kys=[...new Set([nbToday().slice(0,7)].concat((BCA.files||[]).map(f=>f.ky)).concat((()=>{const o=[],d=new Date();for(let i=1;i<4;i++)o.push(iso(new Date(d.getFullYear(),d.getMonth()-i,1)).slice(0,7));return o})()))].sort().reverse();
  const opt=(a,c)=>a.map(([v,t])=>`<option value="${esc(v)}"${v===c?" selected":""}>${esc(t)}</option>`).join("");
  let nx=0;const cov=sh.map(s=>{const C=nbCov(s,ky),miss=C.per.filter(p=>p.miss.length),op=NB.open[s.id];if(miss.length)nx++;
    const st=!C.ready?pill("đang tải…","gry"):miss.length?pill(`Thiếu ${miss.length} loại`,"red"):C.per.every(p=>p.lo.thang)&&ky===nbToday().slice(0,7)?pill("Nộp khi chốt tháng","gry"):pill("Đủ file","grn");
    return `<tr class="clk" data-nbo="${esc(s.id)}"><td>${op?"▾":"▸"} ${kqDot(s.kenh)}${esc(s.ten)}</td><td>${st}${s.agent?"":` <small class="hint">· tải tay</small>`}</td><td style="max-width:none;white-space:normal"><div style="display:flex;gap:3px;flex-wrap:wrap">${C.days.map(d=>`<span title="${String(d.d).padStart(2,"0")}/${ky.slice(5)}: ${d.st==="x"?"thiếu file":d.st==="c"?"đủ file":"chưa tới hạn sàn mở số"}" style="width:21px;height:21px;border-radius:6px;font-size:11px;display:grid;place-items:center;font-weight:600;${d.st==="x"?"background:#f6c7c1;color:#8f1d12":d.st==="c"?"background:#d7f0e0;color:#17643a":"background:#eef0f4;color:#9aa0b3"}">${d.d}</span>`).join("")}</div></td></tr>`
     +(op?C.per.map(p=>`<tr><td style="padding-left:30px">${esc(p.lo.n)}</td><td>${p.lo.thang&&ky===nbToday().slice(0,7)?`<span class="hint">nộp khi chốt tháng (ngày 10)</span>`:p.miss.length?`<span class="t-red">thiếu ngày ${nbRng(p.miss)}</span>`:p.h?`<span style="color:#1b7a43">đủ tới ${String(p.h).padStart(2,"0")}/${ky.slice(5)}</span>`:`<span class="hint">chưa tới hạn</span>`}</td><td class="hint">${p.lo.tre>1?"sàn mở số chậm "+p.lo.tre+" ngày":""}</td></tr>`).join(""):"")}).join("");
  const F=(BCA.files||[]).filter(f=>f.ky===ky&&(NB.k==="all"||f.kenh===NB.k)&&(NB.s==="all"||nbShopOfFile(f)===NB.s)).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const NAP={ok:pill("Đã nạp số","grn"),no:pill("Chưa nạp","amb"),loi:pill("Lỗi đọc file","red")};
  const rows=F.map(f=>{const sid=nbShopOfFile(f);return `<tr><td>${nbAt(f.at)}</td><td>${kqDot(f.kenh)}${KQ_KENH[f.kenh]||f.kenh}</td><td>${esc(sid?bcShopL(sid):f.nhom)}</td><td>${nbNgay(f)}</td><td>${f.loai==="tinh"?"<b>File tính toán</b>":esc(f.rtype||"File gốc")}</td><td class="phu">${esc(f.vai||"—")}</td><td>${f.loai==="tinh"?`<span class="hint">—</span>`:f.nap?`<span title="${esc(f.err||"")}">${NAP[f.nap]||""}</span>`:`<span class="hint">—</span>`}</td><td class="phu hint" title="${esc(f.name)}">${esc(f.name)}</td><td>${f.url?`<a class="btn sm" href="${esc(f.url)}" target="_blank" rel="noopener">Mở file</a>`:""}</td></tr>`});
  const fold=F.find(f=>f.folderUrl);
  m.innerHTML=H("Nạp báo cáo","Mọi file báo cáo sàn (agent tự tải hay người tải tay) đều đưa lên đây; web cất vào Drive: ổ 05 › Báo cáo kênh (web ABOS) › tháng › shop")
   +`<div class="tb-acts"><label class="hint">Kênh <select class="tb2-sel" id="nb-k">${opt([["all","Tất cả kênh"],["tts","TikTok"],["spe","Shopee"],["fb","Facebook"]],NB.k)}</select></label>
     <label class="hint">Shop <select class="tb2-sel" id="nb-s">${opt([["all","Tất cả shop"]].concat(bcShops(NB.k==="all"?"":NB.k).map(s=>[s.id,s.ten])),NB.s)}</select></label>
     <label class="hint">Tháng <select class="tb2-sel" id="nb-ky">${opt(kys.map(k=>[k,"Tháng "+k.slice(5)+"/"+k.slice(0,4)]),ky)}</select></label><span style="flex:1"></span>
     ${fold?`<a class="btn sm" href="${esc(fold.folderUrl)}" target="_blank" rel="noopener">📁 Mở thư mục trên Drive</a>`:""}<button class="btn sm pri" id="nb-up">⬆ Nạp báo cáo</button></div>`
   +`<section class="card"><div class="card-h"><h2>Đủ file chưa · tháng ${ky.slice(5)}/${ky.slice(0,4)}</h2>${nx?pill(nx+" shop thiếu file","red"):pill("Các shop đủ file","grn")}<span class="hint">bấm dòng shop để xem thiếu loại nào · tính theo số đã nạp lên web</span></div>
     <div class="tbl"><table><thead><tr><th>Shop</th><th>Tình trạng</th><th>Từng ngày</th></tr></thead><tbody>${cov||`<tr><td colspan="3" class="hint">Không có shop nào đang bật theo bộ lọc.</td></tr>`}</tbody></table></div>
     <p class="hint" style="margin:8px 0 0">Xanh: đủ file · Đỏ: thiếu file · Xám: chưa tới hạn (sàn mở số chậm) hoặc nộp khi chốt tháng.</p></section>`
   +`<section class="card"><div class="card-h"><h2>Danh sách file · ${F.length} file</h2><span class="hint">mới nhất ở trên</span></div>
     ${BCA.files?`<div class="tbl"><table><thead><tr><th>Lúc tải</th><th>Kênh</th><th>Shop</th><th>Kỳ số liệu</th><th>Loại báo cáo</th><th class="phu">Ai tải</th><th>Nạp số</th><th class="phu">Tên file trên Drive</th><th>Drive</th></tr></thead><tbody>${rows.join("")||`<tr><td colspan="9" class="hint">Chưa có file nào theo bộ lọc.</td></tr>`}</tbody></table></div>`:`<p class="hint">Đang tải…</p>`}</section>`;
  const on=(id,ev,f)=>{const x=m.querySelector("#"+id);if(x)x[ev]=f};
  on("nb-k","onchange",e=>{NB.k=e.target.value;NB.s="all";renderMain()});on("nb-s","onchange",e=>{NB.s=e.target.value;renderMain()});on("nb-ky","onchange",e=>{NB.ky=e.target.value;renderMain()});
  on("nb-up","onclick",()=>{UPD.k="nap";renderMain()});
  m.querySelectorAll("[data-nbo]").forEach(r=>r.onclick=()=>{NB.open[r.dataset.nbo]=!NB.open[r.dataset.nbo];renderMain()});
  if(UPD.k==="nap")upDlg("nap","Nạp báo cáo",nbDlg);
}
/* Cửa sổ nạp: file TikTok theo ngày nạp ngay ở đây (chọn shop); file kế toán tháng mở đúng ô nạp của kênh bên web quản trị (số tháng chỉ lưu ở đó). */
function nbDlg(box){const adm=typeof HOST_MODE!=="undefined"&&HOST_MODE==="admin";
  const tb=(k,pg,t,d)=>adm?`<button class="btn" data-nbm="${pg}">${t}</button>`:`<a class="btn" href="${esc((ADMIN_URL||"").replace(/\/$/,"")+"/hub/#go=kq_nap&k="+k)}" target="_blank" rel="noopener" style="text-decoration:none" title="${esc(d)}">${t} ↗</a>`;
  box.innerHTML=`<section class="card"><div class="card-h"><h2>① File kế toán tháng</h2><span class="hint">web đọc file, cho xem trước số tháng rồi mới lưu; file gốc + file tính toán tự cất lên Drive</span></div>
    <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap">${tb("tts","bc_tiktok","TikTok: OrderSKUList, income, Campaign","")}${tb("spe","bc_shopee","Shopee: Đơn hàng, Tài chính, Quảng cáo","")}${tb("fb","bc_fb","Facebook: Tiền về SPX, Tiền về Best","")}</div>
    ${adm?"":`<p class="hint" style="margin:8px 0 0">Số tháng chỉ lưu ở web quản trị, nên nút này mở trang Nạp báo cáo bên quản trị ở tab mới.</p>`}</section>`
   +`<h3 style="margin:14px 4px 6px">② File TikTok theo ngày (Chỉ số chính, Live, Quảng cáo, Video, KOC)</h3>`+tsbUpOpsCard();
  box.querySelectorAll("[data-nbm]").forEach(b=>b.onclick=()=>{const pg=b.dataset.nbm;UPD.k="";try{closeDrawer()}catch(e){}
    if(pg==="bc_fb"){if(typeof FBD!=="undefined")FBD.tab="tbc";UPD.k="fb"}else{SUB[pg]="up";if(pg==="bc_tiktok"&&TSB.vsel&&TSB.vsel!=="all")TSB.upShop=TSB.vsel}
    PAGE=pg;try{if(typeof modGroups==="function"&&!modGroups(curMod()).some(g=>g[1].some(i=>i&&i[0]===pg)))MOD=""}catch(e){}render()});
  tsbOpsBind(box)}
PAGES.kq_nap=pKqNap;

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
  const rows=L.filter(s=>!san||s.kenh===san).map(s=>`<tr${s.on?"":' style="opacity:.55"'}><td class="phu">${kqDot(s.kenh)}${KQ_KENH[s.kenh]}</td><td><b>${esc(s.ten)}</b></td><td>${kqO("shop",s.id,s.ten)}</td><td>${kqNgay(kqTu("shop",s.id))}</td><td class="phu hint">${esc(s.ma||"—")}</td><td class="phu">${s.kenh==="tts"?(kqKenhOf(s.id).map(esc).join(", ")||'<span class="hint">—</span>'):'<span class="hint">—</span>'}</td><td class="phu">${s.tu?s.tu.slice(5)+"/"+s.tu.slice(0,4):"—"}</td><td class="phu">${kqCach(s)}</td><td>${s.on?pill("Đang bán","grn"):pill("Đã tắt","gry")}</td><td style="text-align:right;white-space:nowrap">${kqLsBtn("shop",s.id,s.ten)} <button class="btn sm" data-kqed="${esc(s.id)}">✎ Sửa</button></td></tr>`);
  m.innerHTML=kqHead()
   +kqTabs(`<button class="btn sm pri" id="kq-add">＋ Thêm shop</button>`,sans)
   +`<section class="card"><div class="tbl"><table><thead><tr><th class="phu">Kênh</th><th>Tên hiện trên web</th><th>Người quản lý</th><th>Tiếp nhận từ</th><th class="phu">Mã shop trên sàn</th><th class="phu">Kênh nội dung</th><th class="phu">Bán từ</th><th class="phu">Cách tải báo cáo</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table></div></section>`
   +`<p class="hint" style="margin:0 4px">Mọi trang khác đọc chung danh sách này: báo cáo TikTok / Shopee / Facebook (ô chọn shop), Nạp báo cáo.</p>`;
  kqTabBind(m);const a=m.querySelector("#kq-add");if(a)a.onclick=kqAdd;m.querySelectorAll("[data-kqed]").forEach(b=>b.onclick=()=>kqEdit(b.dataset.kqed))}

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
  const rows=CHANNELS.filter(ch=>!san||(qlkCh(ch.k).fb?"fb":"tts")===san).map(ch=>{const c=qlkCh(ch.k),x=Q[ch.k]||{};return `<tr${x.tat?' style="opacity:.55"':""}><td class="phu">${kqDot(c.fb?"fb":"tts")}${c.fb?"Facebook":"TikTok"}</td><td><b>${esc(c.nm)}</b>${c.ac?` <small class="hint">${esc(c.ac)}</small>`:""}</td><td>${kqO("ch",ch.k,c.nm)}</td><td>${kqNgay(kqTu("ch",ch.k))}</td><td>${kqO("ho",ch.k,c.nm)}</td><td class="phu">${c.link?`<a href="${esc(c.link)}" target="_blank" rel="noopener" title="${esc(c.link)}">Mở ↗</a>`:'<span class="hint">chưa có</span>'}</td><td>${c.fb?'<span class="hint">—</span>':c.shop?esc(bcShopL(c.shop)):'<span class="hint">chưa gắn shop</span>'}</td><td>${kqNdLay(c,x)}</td><td>${x.tat?pill("Đã tắt","gry"):pill("Đang dùng","grn")}</td><td style="text-align:right;white-space:nowrap">${kqLsBtn("ch",ch.k,c.nm)} <button class="btn sm" data-kqnd="${esc(ch.k)}">✎ Sửa</button></td></tr>`}).concat(san==="tts"?[]:PQ.map(p=>`<tr><td class="phu">${kqDot("fb")}Facebook</td><td><b>${esc(p.ten)}</b></td><td>${kqO("pg",p.id,p.ten)}</td><td>${kqNgay(kqTu("pg",p.id))}</td><td><span class="hint">—</span></td><td class="phu"><a href="https://www.facebook.com/${esc(p.id)}" target="_blank" rel="noopener">Mở ↗</a></td><td><span class="hint">—</span></td><td>${pill("Page chạy quảng cáo","blu")}</td><td>${pill("Đang dùng","grn")}</td><td style="text-align:right">${kqLsBtn("pg",p.id,p.ten)}</td></tr>`));
  m.innerHTML=kqHead()+kqTabs(`<button class="btn sm pri" id="kq-ndadd">＋ Thêm kênh nội dung</button>`,sans)
   +`<section class="card"><div class="tbl"><table><thead><tr><th class="phu">Nền tảng</th><th>Tên kênh</th><th>Người quản lý</th><th>Tiếp nhận từ</th><th>Người hỗ trợ</th><th class="phu">Link</th><th>Bán cho shop</th><th>Lấy số</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table></div></section>`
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
PAGE_SETS.push({n:"Kênh & TKQC",ids:["kq_kenh","kq_nap"],labels:["Quản lý Kênh & TKQC","Nạp báo cáo"],acc:true,noBar:true});
{const mk=MODULES.find(x=>x.k==="mkt");
  if(mk){const g0=mk.groups;mk.groups=function(){const r=g0.apply(this,arguments)||[];if(r.some(g=>g[1].some(i=>i&&i[0]==="kq_kenh")))return r;
    return r.concat([["",[MI("kq_kenh","Quản lý Kênh & TKQC",u=>!!u&&u.role!=="sx"),MI("kq_nap","Nạp báo cáo",u=>!!u&&(u.role==="admin"||can(u,"chiphi.xem")||(typeof SV!=="undefined"&&!!SV.acct)))]]])}}}
