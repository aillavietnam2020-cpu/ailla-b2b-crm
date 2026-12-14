/* =====================================================================
   TỔNG QUAN VẬN HÀNH: CỘT TÌNH TRẠNG + KHUNG "CẦN CHỊ QUAN TÂM"
   Chị Hoa duyệt bản mẫu 07/12/2026: https://claude.ai/artifact/X1N2Bz6sJd6zzbs6vEZTNS
   - Bảng kênh: nhãn Đang giảm / Ổn / Chưa có số tách thành cột "Tình trạng" riêng.
   - Khung bên phải (chỉ tài khoản CEO, web vận hành) thay "Việc cần xử lý":
     (1) Chờ chị duyệt  (2) Cảnh báo & đề xuất do máy đề xuất theo ngưỡng.
     Mỗi dòng một câu, bấm xổ chi tiết + đề xuất. Nút chỉ "Xử lý" (giao việc) hoặc "Xem" (mở trang ở tab mới).
   - Xử lý: cửa sổ giao việc điền sẵn → tạo việc trong Công việc của người làm, có thông báo.
     Dòng cảnh báo hiện "Đã giao · người · hạn" tới khi việc xong hoặc quá hạn; số về ổn thì cảnh báo tự mất.
   Chạy sau cùng (sau menutab.js), chỉ sửa giao diện trang exec, không đổi số liệu.
   ===================================================================== */
const CCQ={W:[],A:[]};
/* 14/12: dò trang đích của nút "Mở trang xử lý" mà không chuyển trang (để việc giao từ cảnh báo nhớ trang xử lý) */
let CC_CAP=null;
function ccGoOf(fn){if(typeof fn!=="function"||/location/.test(String(fn)))return null;
  /* chạy thử nút mở trang với các hàm vẽ / mở cửa sổ tạm thay bằng hàm rỗng, đọc trang đích rồi trả lại như cũ */
  const P0=PAGE,M0=MOD,K=typeof SKEY!=="undefined"?SKEY+"_p":"",L0=K?localStorage.getItem(K):null,N=["render","renderMain","scrollTo","openTask","openCard","openPop","open"],O={};
  N.forEach(k=>{O[k]=window[k];window[k]=()=>null});const V0=window.vcAtGo;
  window.vcAtGo=a=>{if(a&&a.href)return;if(a&&a.go)CC_CAP.pg=a.go;else if(a&&a.open&&a.open.src==="order")CC_CAP.pg="order"};
  CC_CAP={};try{fn()}catch(e){}const r=CC_CAP;CC_CAP=null;
  if(!r.pg&&PAGE!==P0)Object.assign(r,{pg:PAGE,sub:(typeof SUB!=="undefined"&&SUB[PAGE])||""});
  N.forEach(k=>{window[k]=O[k]});window.vcAtGo=V0;PAGE=P0;MOD=M0;try{if(K){if(L0==null)localStorage.removeItem(K);else localStorage.setItem(K,L0)}}catch(e){}
  return r.pg?r:null}
function ccTab(pg){
  if(CC_CAP){CC_CAP.pg=pg;return}
  if(!pg)return;
  if(String(pg).startsWith("/")){window.open(pg,"_blank","noopener");return}
  let mo=null;try{mo=visibleMods().find(x=>modGroups(x).some(g=>g[1].some(i=>i&&i[0]===pg)))}catch(e){}
  if(!mo&&!PAGES[pg])return;
  /* 08/12: tab mới lúc mở luôn xóa trang nhớ trong localStorage và về Tổng quan, nên nút Xem không ra gì.
     Mở bằng "#go=<trang>" (server.js đọc khi khởi động); trang của tab riêng (Kho – Sản xuất…) mở trong đúng tab đó.
     Trang không nằm trong menu (việc toàn công ty) thì cho vào NAV_AN_MO để không bị đẩy về trang đầu. */
  if(!mo&&typeof NAV_AN_MO!=="undefined")NAV_AN_MO.add(pg);
  /* 12/12: giữ ô thời gian đang xem ở tab mới (period.js đọc "&pp=từ~đến~loại~nhãn") */
  const pp=typeof PERIOD!=="undefined"&&PERIOD.from?"&pp="+encodeURIComponent([PERIOD.from,PERIOD.to,PERIOD.k||"custom",PERIOD.label||""].join("~")):"";
  window.open((mo&&mo.tabLink||location.pathname)+"#go="+encodeURIComponent(pg)+pp,"_blank","noopener")}
if(typeof NAV_AN_MO!=="undefined")NAV_AN_MO.add("cv_nv");
/* Người làm mặc định: Lead (Trưởng nhóm) có chức danh / phòng khớp */
function ccWho(re){
  const d=D(),U=d.users.filter(u=>u.active!==false&&u.role!=="admin"),dn=u=>((d.departments||[]).find(p=>p.k===u.phongBan)||{}).n||"";
  const L=U.filter(u=>re.test((u.title||"")+" "+dn(u)));
  return (L.find(u=>["lead","truongphong"].includes(u.role))||L[0]||{}).id||""}
function ccItems(m){
  const W=[],d=D();
  /* 1. Kênh đang giảm (đọc từ bảng kênh đã vẽ) + Sale hủy đơn cao */
  const dn={};m.querySelectorAll(".xkenh tbody tr").forEach(r=>{const p=r.querySelector(".pill");if(!p||!/Đang giảm/.test(p.textContent))return;const n=(r.querySelector("b")||{}).textContent||"",c=r.querySelector(".xc.dn");dn[n]=c?c.textContent.replace(/[▼\s]/g,""):""});
  const hs=(typeof KDX!=="undefined"&&KDX.fbSale||[]).filter(s=>s.tao&&s.huy/s.tao>.2);
  const hd=hs.map(s=>`${s.n} hủy ${(s.huy/s.tao*100).toFixed(1).replace(".",",")}%`).join(", ")+" (ngưỡng 20%)";
  if(dn.Facebook!=null||hs.length){const g=dn.Facebook!=null;
    W.push({k:"fb",c:"red",t:(g?`Facebook đang giảm ${dn.Facebook}`:"")+(g&&hs.length?", ":"")+(hs.length?`${hs.length} bạn Sale hủy đơn cao`:"")+(g&&!hs.length?" so với kỳ trước":""),s:hs.length?hd:"Doanh số Facebook thấp hơn kỳ trước quá 10%",de:hs.length?"Lead Sale soát lý do hủy trong tuần này":"Lead Sale xem lại nguyên nhân giảm trong tuần này",x:1,who:/sale/i,go:"fb_sale"})}
  /* 2. Cảnh báo sẵn có: chỉ loại chị cần biết (tiền chưa về, sản phẩm lỗ, vật tư thiếu, công nợ); bỏ số mẫu cũ (KOC, giá vốn Shopee) */
  let AL=[];try{AL=execAlerts()}catch(e){}
  AL.forEach(a=>{const [c,t,s,go]=a;
    if(go==="doisoat")W.push({k:"doisoat",c:"amb",t,s,de:"kế toán đòi đơn vị vận chuyển",x:1,who:/kế toán/i,go});
    else if(/TikTok lỗ/.test(t)){/* số lỗ từng sản phẩm là bảng tháng cũ (KDX.tts.ky): khác tháng đang xem thì không hiện, tránh báo sai */
      const ky=((typeof KDX!=="undefined"&&KDX.tts&&KDX.tts.ky)||"").match(/(\d{2})\/(\d{4})/);if(!ky||ky[2]+"-"+ky[1]!==PERIOD.to.slice(0,7))return;const g=dn["TikTok Shop"];if(g!=null)delete dn["TikTok Shop"];W.push({k:"ttlo",c:"amb",t,s:g!=null?`TikTok Shop đang giảm ${g} so với kỳ trước`:s,de:"giảm hoặc tắt quảng cáo các mã này",x:0,go})}
    else if(/nguyên vật liệu/.test(t))W.push({k:"nvl",c:"amb",t:t.replace("dưới mức","dưới"),s,de:"duyệt đơn mua đợt này",x:0,go})
    else if(go==="gt_boc")W.push({k:"gt-"+t.replace(/[\d.,%]+/g,"#"),c:c==="red"?"red":"amb",t,s,de:/dữ liệu/.test(t)?"kế toán sửa dữ liệu giá thành":"xem giá thành từng mã, cân nhắc giá bán",x:1,who:/kế toán/i,go})/* cảnh báo giá thành (giathanh.js, CEO 12/12) */
    else if(go==="b2b_cn"||c==="red"&&go!=="fb_sale"&&go!=="ai")W.push({k:"al-"+go,c:c==="red"?"red":"amb",t,s,de:"",x:0,go})});
  Object.keys(dn).filter(n=>n!=="Facebook").forEach(n=>W.push({k:"giam-"+n,c:"amb",t:`${n} đang giảm ${dn[n]} so với kỳ trước`,s:"Doanh số kỳ này thấp hơn kỳ trước quá 10%",de:"xem lại sản phẩm, quảng cáo của kênh",x:0,go:/TikTok/.test(n)?"bc_tiktok":/Shopee/.test(n)?"bc_shopee":"bc_tong"}));
  /* 3. Trợ lý AI: video đang bán mạnh gộp một dòng; gợi ý khác mỗi gợi ý một dòng */
  try{const tx=x=>String(x||"").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,'"'),I=aiTop(3),cl=I.filter(i=>/nhân bản/.test(tx(i.title)));
    if(cl.length)W.push({k:"ai-clone",c:"blu",t:cl.length>1?`${cl.length} video đang bán mạnh, nên nhân bản`:tx(cl[0].title),s:cl.map(i=>(tx(i.title).match(/"([^"]+)"/)||[,""])[1].replace(/#.*$/,"").trim()).filter(Boolean).join(" · "),de:"giao Lead Content nhân bản tuần này",x:1,who:/content/i,go:"ai"});
    I.filter(i=>!cl.includes(i)).forEach(i=>W.push({k:"ai-"+i.key,c:i.lv==="hot"?"blu":"amb",t:tx(i.title),s:tx(i.why).slice(0,160),de:i.actTxt||"",x:1,who:/content/i,go:"ai"}))}catch(e){}
  /* 5. Việc trễ trên 7 ngày */
  try{const L=cvGroup(cvItems()).filter(x=>x.late&&x.lateD>7).sort((a,b)=>b.lateD-a.lateD);
    if(L.length){const dp=[...new Set(L.map(x=>String(itemDept(x)).split(" · ")[0]))].slice(0,3);W.push({k:"tre7",c:"amb",t:`${L.length} việc trễ trên 7 ngày`,s:`Lâu nhất: ${L[0].ten}, trễ ${L[0].lateD} ngày`,de:"nhắc Lead phòng "+dp.join(", "),x:0,go:"cv_nv"})}}catch(e){}
  void d;return W.sort((a,b)=>["red","amb","blu"].indexOf(a.c)-["red","amb","blu"].indexOf(b.c))}
/* Đã giao: còn hiệu lực khi việc chưa xong và chưa quá hạn */
function ccGiven(w){const d=D(),g=((d.ccGiao||{})[w.k]);if(!g)return null;const t=(d.tasks||[]).find(x=>x.id===g.tid);if(!t||t.st==="done"||t.han<d.settings.today)return null;return {who:userName(t.nguoi)||"",han:t.han}}
function ccCard(AT){
  const ap=AT.filter(a=>a.st[0]==="Chờ duyệt"),W=CCQ.W;CCQ.A=ap;
  const row=(c,t,more,btn)=>`<div class="cqtit"><span class="cqtca">▸</span><i class="sdot s-${c}"></i><div class="cqtt"><b>${t}</b><div class="cqtmore">${more}</div></div>${btn}</div>`;
  const apH=ap.length?ap.map((a,i)=>row("amb",esc(a.t),`<small>${esc(a.dep||"")}${a.who?" · "+esc(a.who):""}</small>`,`<button class="btn sm" data-cca="${i}">Xử lý</button>`)).join(""):`<p class="cqtnone"><i class="sdot s-grn"></i>Không có đơn, video hay đề xuất nào chờ chị duyệt.</p>`;
  const wH=W.length?W.map((w,i)=>{const g=w.x?ccGiven(w):null;return row(w.c,esc(w.t),`${w.s?`<small>${esc(w.s)}</small>`:""}${w.de?`<small class="cqtde">Đề xuất: ${esc(w.de)}</small>`:""}`,g?`<span class="cqtdone">Đã giao · ${esc(g.who)} · hạn ${dd(g.han)}</span>`:`<button class="btn sm" data-ccw="${i}">${w.x?"Xử lý":"Xem"}</button>`)}).join(""):`<p class="cqtnone"><i class="sdot s-grn"></i>Không có cảnh báo.</p>`;
  return `<section class="card flush xatt cqtbox"><div class="card-h pad"><h2>Cần chị quan tâm</h2><button class="lnk" data-cc-all>Tất cả cảnh báo →</button></div>
   <div class="cqtfill"><div class="cqtsc">${ap.length?`<div class="cqth">Chờ chị duyệt · ${ap.length}</div>${apH}<div class="cqth">Cảnh báo & đề xuất</div>`:""}${wH}${(CCQ.H||[]).length?`<p class="cqtnone">Đã ẩn ${CCQ.H.length} dòng chị đã xem · <button class="lnk" data-cc-show>Hiện lại</button></p>`:""}</div></div></section>`}
function ccGive(w){
  const d=D(),U=d.users.filter(u=>u.active!==false&&u.role!=="admin"),def=w.who?ccWho(w.who):"",today=d.settings.today;
  const de=(w.de||"").replace(/^./,c=>c.toUpperCase());
  openPop(`<h2 style="margin:0 0 2px">Giao xử lý</h2><p class="hint" style="margin:0">Máy đã điền sẵn theo đề xuất, chị sửa nếu cần rồi bấm Giao việc.</p>
   <div class="cqtq"><b>${esc(w.t)}</b>${w.s?`<br>${esc(w.s)}`:""}</div>
   <form class="frm" id="ccf"><label class="field">Việc cần làm<input id="cc-ten" value="${esc(de||w.t)}" required></label>
   <div class="cqt2"><label class="field">Người làm<select id="cc-ng" required><option value="">Chọn người</option>${U.map(u=>`<option value="${u.id}"${u.id===def?" selected":""}>${esc(u.name)}${u.title?" · "+esc(u.title):""}</option>`).join("")}</select></label>
   <label class="field">Hạn<select id="cc-h"><option value="0">Hôm nay</option><option value="2" selected>2 ngày (${dd(today+2)})</option><option value="6">1 tuần (${dd(today+6)})</option></select></label></div>
   <label class="field">Dặn thêm (không bắt buộc)<textarea id="cc-g" rows="2"></textarea></label>
   <div class="acts" style="justify-content:flex-end"><button type="button" class="btn" id="cc-b" style="margin-right:auto">Bỏ qua</button><button type="button" class="btn" id="cc-x">Hủy</button><button class="btn pri">Giao việc</button></div></form>`);
  $("#cc-x").onclick=()=>closePop(true);
  /* CEO 14/12: hộp Giao xử lý mở từ cảnh báo nào cũng có Bỏ qua (giống cửa sổ Xem). w.skip: trang có cách bỏ qua riêng (giá thành); còn lại lưu như boqua.js */
  $("#cc-b").onclick=()=>{closePop(true);if(typeof w.skip==="function"){w.skip();return}
    if(typeof bqSig!=="function")return;const sg=bqSig({t:w.t,s:w.s||""});
    DB.mutate(ME.name,"bỏ qua cảnh báo: "+w.t,dt=>{const B=dt.boQua=dt.boQua||{},u=B[ME.id]=B[ME.id]||{};u[sg]={t:w.t,p:PAGE||"",ky:bqKy(),at:dt.settings.today}});
    toast("Đã bỏ qua: "+w.t);renderMain()};
  $("#ccf").onsubmit=e=>{e.preventDefault();const to=$("#cc-ng").value,ten=$("#cc-ten").value.trim(),han=today+(+$("#cc-h").value||0),mo=[w.t,w.s,$("#cc-g").value.trim()].filter(Boolean).join("\n"),bo=U.find(u=>u.id===to);if(!to||!ten||!bo)return;
    const id=uid("cv"),team=TEAMS[teamOf(bo)]?teamOf(bo):"chung";
    /* trang xử lý: cảnh báo có sẵn trang, hoặc dò từ nút mở trang, hoặc trang đang đứng (trừ Tổng quan) */
    const gg=(typeof w.go==="string"&&w.go)?{pg:w.go}:(ccGoOf(w.goFn)||(PAGE&&PAGE!=="exec"&&PAGES[PAGE]?{pg:PAGE,sub:(typeof SUB!=="undefined"&&SUB[PAGE])||""}:null));
    DB.mutate(ME.name,"giao xử lý cảnh báo: "+ten+" → "+bo.name,dt=>{const x={id,ten,moTa:mo,team,da:"",nguoi:to,phoi:[],han,bd:0,uu:"Cao",st:"todo",checklist:[],files:[],loai:"Việc",v2:false,tao:ME.id,log:[]};if(gg){x.go=gg.pg;if(gg.sub)x.goSub=gg.sub}
      tkLog(x,ME.name+" giao từ cảnh báo "+(PAGE==="exec"?"Tổng quan vận hành":"dashboard")+" · hạn "+dd(han));dt.tasks.push(x);dt.ccGiao=dt.ccGiao||{};dt.ccGiao[w.k]={tid:id,at:nowISO()};
      notifyU(dt,[to],`📌 ${ME.name} giao xử lý: "${ten}" · hạn ${dd(han)}`,"task:"+id)});
    toast("Đã giao cho "+bo.name);closePop(true);renderMain()}}
function ccStatusCol(m){
  const tb=m.querySelector(".xkenh table");if(!tb||tb.dataset.cc)return;tb.dataset.cc="1";
  const h=tb.querySelector("thead tr");if(!h||!h.children[0])return;h.children[0].insertAdjacentHTML("afterend","<th>Tình trạng</th>");
  tb.querySelectorAll("tbody tr").forEach(r=>{const c0=r.children[0];if(!c0)return;const p=c0.querySelector(".pill");let cell="";
    if(p){cell=p.outerHTML;p.remove()}else if(!r.classList.contains("tot"))cell=r.classList.contains("mut")?pill("Chưa có dữ liệu","gry"):pill("Ổn","grn");
    c0.insertAdjacentHTML("afterend",`<td>${cell}</td>`)});
  /* Bảng vừa khung, không kéo ngang (mẫu duyệt 07/12): bỏ cột Xu hướng */
  const ix=[...h.children].findIndex(x=>x.textContent.trim()==="Xu hướng");
  if(ix>=0)tb.querySelectorAll("tr").forEach(r=>{const c=r.children[ix];if(c)c.remove()})}
function ccCss(){if(document.getElementById("cqt-css"))return;const s=document.createElement("style");s.id="cqt-css";s.textContent=`
body .xrow2.cqtrow{align-items:stretch}body .cqtbox .card-h{justify-content:space-between}body .cqtbox{display:flex;flex-direction:column;min-height:300px}
.cqtfill{position:relative;flex:1}.cqtsc{position:absolute;inset:0;overflow-y:auto;padding:0 6px 8px 0}
.cqth{font-size:12px;font-weight:600;color:#7a8190;text-transform:uppercase;letter-spacing:.02em;padding:8px 18px 4px}
.cqtai{font-size:11px;font-weight:600;color:#6d5bd0;background:#f0edff;border-radius:99px;padding:1px 8px;text-transform:none;margin-left:4px}
.cqtit{display:flex;align-items:flex-start;gap:8px;padding:7px 18px;cursor:pointer;border-top:1px solid #f1f3f6}.cqtit:hover{background:#f7f9ff}
.cqtca{color:#98a2b3;font-size:11px;line-height:22px;transition:transform .15s}.cqtit.open .cqtca{transform:rotate(90deg)}
.cqtit .sdot{margin-top:8px;flex:none}.cqtt{flex:1;min-width:0}.cqtt b{display:block;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cqtit.open .cqtt b{white-space:normal}.cqtmore{display:none}.cqtit.open .cqtmore{display:block}.cqtmore small{display:block;color:#7a8190;font-size:12.5px}.cqtmore .cqtde{color:#2f6fde}
.cqtit .btn{flex:none}.cqtdone{flex:none;font-size:12px;font-weight:600;color:#16a34a;background:#e7f6ec;border-radius:99px;padding:2px 9px;white-space:nowrap}
.cqtnone{display:flex;align-items:center;gap:8px;margin:0;padding:6px 18px;color:#7a8190;font-size:13px}
.cqtq{background:#f6f7f9;border-radius:8px;padding:10px 12px;margin:10px 0;font-size:13px}.cqt2{display:grid;grid-template-columns:1fr 1fr;gap:10px}`;document.head.appendChild(s)}
{const _ex=PAGES.exec;if(_ex)PAGES.exec=function(m){
  const r=_ex.apply(this,arguments);
  try{if(typeof IS_ADMIN_HOST==="function"&&IS_ADMIN_HOST())return r;
    ccCss();ccStatusCol(m);
    if(!execFull())return r;
    const old=m.querySelector(".xrow2 .xatt");if(!old)return r;
    const AT=execAttention();CCQ.W=ccItems(m);
    /* 08/12 chị Hoa: bấm Xem xong thì dòng ẩn; số trong dòng đổi (vd. 133 → 140 mã) hoặc 3 ngày sau vẫn thế thì hiện lại */
    {const X=D().ccXem||{},td=D().settings.today;CCQ.H=CCQ.W.filter(w=>{const v=X[w.k];return !w.x&&v&&v.t===w.t&&td-v.ngay<3});CCQ.W=CCQ.W.filter(w=>!CCQ.H.includes(w))}
    old.outerHTML=ccCard(AT);m.querySelector(".xrow2").classList.add("cqtrow");
    m.querySelectorAll(".cqtit").forEach(it=>it.onclick=e=>{if(e.target.closest("button"))return;it.classList.toggle("open")});
    m.querySelectorAll("[data-cca]").forEach(b=>b.onclick=()=>{const a=CCQ.A[+b.dataset.cca];if(a.fn)a.fn();else if(typeof vcAtGo==="function")vcAtGo(a);else if(a.go){PAGE=a.go;MOD="";render()}});
    m.querySelectorAll("[data-ccw]").forEach(b=>b.onclick=()=>{const w=CCQ.W[+b.dataset.ccw];if(w.x){ccGive(w);return}ccTab(w.go);DB.mutate(ME.name,"đã xem cảnh báo: "+w.t,dt=>{dt.ccXem=dt.ccXem||{};dt.ccXem[w.k]={t:w.t,ngay:dt.settings.today}});renderMain()});
    const sh=m.querySelector("[data-cc-show]");if(sh)sh.onclick=()=>{const ks=(CCQ.H||[]).map(w=>w.k);DB.mutate(ME.name,"hiện lại cảnh báo đã xem",dt=>{ks.forEach(k=>{if(dt.ccXem)delete dt.ccXem[k]})});renderMain()};
    const al=m.querySelector("[data-cc-all]");if(al)al.onclick=()=>{const a=m.querySelector("[data-anc]");if(a)a.click()};
  }catch(e){console.error(e)}
  return r}}

/* ---------- Đợt 2 (mẫu duyệt 07/12: https://claude.ai/artifact/6HTPvzknR8LZuTz5w3CnfQ) ----------
   Dải chỉ số: bỏ ô Việc cần xử lý, Cảnh báo (đã có ở khung bên phải), thay bằng 6 chỉ số so kỳ trước / ngưỡng.
   Chú thích dưới bảng kênh vào chữ ⓘ. Bảng kênh chữ, biểu tượng nhẹ hơn. */
function cqtNum(t){t=String(t||"").replace(/\s/g,"");const m=t.match(/^(-?[\d.,]+)(tỷ|tr|k)?/);if(!m)return 0;const v=+m[1].replace(/\./g,"").replace(",",".");return v*({"tỷ":1e9,tr:1e6,k:1e3}[m[2]]||1)}
function cqtStrip(m){
  const st=m.querySelector(".xkstrip"),tb=m.querySelector(".xkenh table");if(!st||!tb)return;
  const H=[...tb.querySelectorAll("thead th")].map(x=>x.textContent.trim()),iD=H.findIndex(h=>/^Doanh/.test(h)),iO=H.indexOf("Đơn"),iK=H.indexOf("Kỳ trước");
  const tots=[...tb.querySelectorAll("tr.tot")],all=tots[tots.length-1],le=tots[0];if(!all||iD<0)return;
  const cell=(r,i)=>r&&i>=0&&r.children[i]?r.children[i]:null;
  const dt=cqtNum((cell(all,iD)||{}).textContent),don=cqtNum((cell(all,iO)||{}).textContent),dtLe=cqtNum((cell(le,iD)||{}).textContent)||dt,kt=((cell(all,iK)||{}).textContent||"").trim(),donLe=cqtNum((cell(le,iO)||{}).textContent);
  const pr=prevRange(),N=execNums(PERIOD.from,PERIOD.to),P=execNums(pr.from,pr.to);
  const ads=(N.C.adsFB||0)+(N.C.adsTT||0)+(N.C.adsSPE||0),qc=((typeof dhGet==="function"&&D().fin?dhGet().nguong:{})||{}).qcMax||.4;
  const ra=rAds(0,PERIOD.from,PERIOD.to),raP=rAds(0,pr.from,pr.to),roas=ra?N.adsDT/ra:0,roasP=raP?P.adsDT/raP:0;
  const tao=pSum("fb",0).v,huy=pSum("fb",2).v,hr=tao?huy/tao:0,vuot=((typeof KDX!=="undefined"&&KDX.fbSale)||[]).filter(s=>s.tao&&s.huy/s.tao>.2).length;
  let mt=0;try{const g=typeof mtGet==="function"?mtGet(PERIOD.to.slice(0,7)):null;mt=g&&g.tong||0}catch(e){}if(!mt){try{mt=execTargets().tong||0}catch(e){}}
  const K=[["Doanh số theo đơn",dt?tr(dt):"—",(/[▲▼]/.test(kt)?`<span class="${/▼/.test(kt)?"t-red":"t-grn"}">${esc(kt)}</span> kỳ trước`:"")+(mt&&dt?` · ${Math.round(dt/mt*100)}% mục tiêu`:"")],
   ["Đơn hàng",don?nf(don):"—",donLe&&don>donLe?`bán lẻ ${nf(donLe)} · phân phối, OEM ${nf(don-donLe)}`:""],
   ["Giá trị đơn trung bình",don?nf(Math.round(dt/don/1000))+"k":"—","trên mỗi đơn"],
   ["Chi quảng cáo",ads?tr(ads):"—",ads&&dtLe?`${Math.round(ads/dtLe*100)}% doanh số · trần ${Math.round(qc*100)}%`:""],
   ["ROAS Ads Facebook",roas?roas.toFixed(2).replace(".",","):"—",roas?(roas>=2?`<span class="t-grn">đạt ngưỡng 2,0</span>`:`<span class="t-red">dưới ngưỡng 2,0</span>`)+(roasP?" · "+xChg(roas,roasP):""):""],
   ["Tỷ lệ hủy Facebook",tao?(hr*100).toFixed(1).replace(".",",")+"%":"—",tao?`ngưỡng 20%${vuot?` · <span class="t-amb">${vuot} bạn vượt</span>`:""}`:""]];
  st.classList.add("cqtks");st.innerHTML=K.map(([l,v,s])=>`<div class="cqtk"><span>${l}</span><b class="numeric">${v}</b><small>${s}</small></div>`).join("")}
function cqtNote(m){const card=m.querySelector(".xkenh");if(!card)return;const dn=card.querySelector(".dt-don"),h=card.querySelector(".card-h h2");
  if(dn&&h&&!h.querySelector(".cqti")){h.insertAdjacentHTML("beforeend",` <span class="cqti" tabindex="0">i<span class="cqtip">${esc(dn.textContent.trim())}</span></span>`);dn.remove();
    const i=h.querySelector(".cqti");i.onclick=e=>{e.stopPropagation();i.classList.toggle("on")}}
  const hint=card.querySelector(".card-h .hint");if(hint&&!hint.textContent.trim())hint.remove()}
function cqtCss2(){if(document.getElementById("cqt-css2"))return;const s=document.createElement("style");s.id="cqt-css2";s.textContent=`
body .xkstrip.cqtks{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:0}
.cqtk{padding:12px 16px;border-left:1px solid #eef0f3}.cqtk:first-child{border-left:0}
.cqtk>span{display:block;font-size:12.5px;color:#7a8190;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cqtk>b{display:block;font-size:20px;font-weight:600;margin:2px 0;white-space:nowrap}.cqtk>small{display:block;font-size:12px;color:#7a8190;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cqti{display:inline-flex;width:16px;height:16px;border-radius:50%;border:1px solid #c8ccd4;color:#8a909c;font-size:10.5px;font-weight:500;align-items:center;justify-content:center;cursor:pointer;position:relative;vertical-align:middle;margin-left:4px}
.cqtip{display:none;position:absolute;left:0;top:22px;width:380px;background:#1f2329;color:#fff;font-size:12.5px;font-weight:400;line-height:1.5;padding:8px 10px;border-radius:7px;z-index:20;white-space:normal}.cqti.on .cqtip,.cqti:hover .cqtip{display:block}
body .xkenh td b{font-weight:400}body .xkenh tr.tot td{font-weight:500}body .xkenh tr.tot td b{font-weight:500}
body .xkenh .xchi{width:18px;height:18px;border-radius:5px;font-size:10px}body .xkenh .xchi .ic{width:12px;height:12px}
body .xkenh .pill{font-size:12px;font-weight:500;padding:0 8px;line-height:20px}
/* 08/12 chị Hoa "size chữ số lệch lạc": một thang cỡ chữ cho cả trang Tổng quan.
   Tiêu đề khung 15/600 · chữ và số trong bảng, khối 14/400 (dòng tổng 500) · chữ phụ 12.5 · nhãn tình trạng 12/500 · nút, liên kết 13 */
body .mtq h2{font-size:15px;font-weight:600}body .mtq .card-h .hint{font-size:12.5px;font-weight:400}
body .mtq td,body .mtq td b{font-weight:400}body .mtq tr.co td,body .mtq tr.co td b{font-weight:500}
body .mtq .pill,body .xkenh .pill{font-size:12px;font-weight:500}body .xkenh .xc,body .xkenh td b.t-red{font-weight:400}
body .xblk .xdl{grid-template-columns:max-content minmax(0,1fr)}body .xblk dt{font-size:13px}body .xblk dd{font-size:14px}body .xblk dd{font-weight:400}body .xblk .xal1{font-size:12.5px}
body .xblk .card-h .lnk,body .cqtbox .card-h .lnk{font-size:13px}
@media(max-width:1100px){body .xkstrip.cqtks{grid-template-columns:repeat(3,minmax(0,1fr))}}`;document.head.appendChild(s)}
{const _ex=PAGES.exec;if(_ex)PAGES.exec=function(m){
  const r=_ex.apply(this,arguments);
  try{if(typeof IS_ADMIN_HOST==="function"&&IS_ADMIN_HOST())return r;cqtCss2();cqtNote(m);if(execFull())cqtStrip(m)}catch(e){console.error(e)}
  return r}}
