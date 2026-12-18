/* =====================================================================
   BOOKING KOC, BƯỚC 1 (chị Hoa duyệt demo v8 ngày 18/12/2026).
   Trang Marketing › Booking KOC (bc_koc) giữ nguyên các khối cũ ở tab "Tổng quan"; chỉ THÊM hai tab:
   - "Nhập hàng ngày": người book nhập KOC của mình, dải 6 chỉ số, bảng đủ cột như file agency.
   - "Danh sách KOC": toàn bộ KOC trong kỳ (lead sửa được; người book chỉ xem).
   Dữ liệu: d.bookKoc = các dòng "lượt book KOC" (cùng kho d.* như Content/Media). Cột tự thêm: d.cmCols.bk.
   Bảng tái dùng cmGrid (cmmoi.js): kéo mép cột, ⚙ chọn / xếp / thêm / xóa cột tự thêm.
   Số đơn, doanh số: chỉ đọc, để 0 (bước sau sẽ tự về từ báo cáo agent). Chưa nối agency, KPI tháng, dự án, bàn giao.
   Thông tin nhận hàng (người nhận, SĐT, địa chỉ): chỉ người book và lead thấy (ẩn ở giao diện).
   ===================================================================== */
const BK_BS=["Tìm được","Đã liên hệ","Duyệt","Không duyệt","Đang quay video","Đã lên video","Quá hạn chưa đăng video","Đã live"];
const BK_SS=["Chưa gửi","Duyệt mẫu","Đã gửi","Đang vận chuyển","Đã nhận"];
const BK_ND=["Video TikTok","Video + LIVE daily","LIVE STREAM"],BK_CARD=["Có card","Free card"];
const BK_HAN=10; /* hạn đăng video: 10 ngày sau khi nhận mẫu (chị chốt 15/12) */
const BK_MT=85; /* mục tiêu: từ 85% KOC đến hạn có video là Đạt */
const BKS={tab:"tong",kenh:"all"};
const bkList=()=>(D().bookKoc||[]).concat(typeof bkAgRows==="function"?bkAgRows():[]);
const bkLead=()=>!!ME&&(ME.role==="admin"||ME.role==="lead");
const bkOwn=r=>!!ME&&!!r.uid&&r.uid===ME.id;
const bkSee=r=>!r.ag&&(bkLead()||bkOwn(r));
const bkDay=()=>iso(new Date());
const bkVd=s=>s?vnd(s):"";
const bkVideo=r=>(+r.sv||0)>0||(+r.sl||0)>0||r.bs==="Đã lên video"||r.bs==="Đã live";
/* ngày nhận mẫu: theo cột Ngày nhận; file agency hay bỏ trống thì tạm tính ngày gửi + 3 ngày giao (như demo đã duyệt) */
const bkRecv=r=>["Đã gửi","Đang vận chuyển","Đã nhận"].includes(r.gui)?(r.nn||(r.ng?iso(addD(pdate(r.ng),3)):"")):"";
const bkDue=r=>{const d=bkRecv(r);return !!d&&iso(addD(pdate(d),BK_HAN))<=bkDay()};
/* đơn và doanh số: lấy theo báo cáo nhà sáng tạo TikTok đã nạp trong kỳ, ghép theo tên kênh (@) của KOC */
let BK_SALES={};
/* hai nguồn đã có trên web: báo cáo video KOC (Top KOC, d.kocVideos) và báo cáo nhà sáng tạo TikTok; mỗi KOC lấy số lớn hơn, không cộng hai lần.
   Chỉ tính báo cáo nằm trọn trong khoảng ngày (không mượn số kỳ khác). */
function bkSalesFor(f,t){const M={},put=(u,don,ds)=>{const k=String(u||"").replace(/^@+/,"").trim().toLowerCase();if(!k)return;const o=M[k]=M[k]||{don:0,ds:0};o.don=Math.max(o.don,don);o.ds=Math.max(o.ds,ds)};
  try{const A={};(D().kocVideos||[]).forEach(v=>{const x=typeof kocIn==="function"?kocIn(v,f,t):null;if(!x)return;const k=String(v.acc||"").toLowerCase(),o=A[k]=A[k]||{don:0,ds:0};o.don+=+x.don||0;o.ds+=+x.gmv||0});Object.entries(A).forEach(([k,o])=>put(k,o.don,o.ds))}catch(e){}
  try{if(typeof ttsEnsure==="function")ttsEnsure();const X=typeof ttsKoc==="function"?ttsKoc(f,t):null;if(X&&(X.C||[]).length&&X.C.every(r=>r.from>=f&&r.to<=t))(X.top||[]).forEach(x=>put(x.u,+x.don||0,+x.gmv||0))}catch(e){}
  return M}
function bkSalesLoad(){BK_SALES=bkSalesFor(PERIOD.from,PERIOD.to)}
const bkSale=r=>BK_SALES[String(r.h||"").replace(/^@/,"").toLowerCase()]||{don:0,ds:0};
const bkKn=k=>{try{return cmKn(k)}catch(e){return k}};

function bkStat(L){
  const gui=L.filter(r=>["Đã gửi","Đang vận chuyển","Đã nhận"].includes(r.gui)),nhan=L.filter(r=>r.gui==="Đã nhận"),vd=L.filter(bkVideo),due=L.filter(bkDue),dv=due.filter(bkVideo),
    qh=L.filter(r=>!bkVideo(r)&&(bkDue(r)||r.bs==="Quá hạn chưa đăng video"));
  return {book:L.length,gui:gui.length,nhan:nhan.length,vd:vd.length,due:due.length,dv:dv.length,rate:due.length?Math.round(dv.length/due.length*100):null,qh:qh.length,
    don:L.reduce((a,r)=>a+bkSale(r).don,0),ds:L.reduce((a,r)=>a+bkSale(r).ds,0)};
}
function bkStrip(L){
  const s=bkStat(L);
  return KC4_CSS+kc4Kp([
    {l:"KOC đã book",v:nf(s.book),s:s.book?Math.round(s.gui/s.book*100)+"% đã gửi mẫu":"chưa có KOC trong kỳ"},
    {l:"Đã gửi mẫu",v:nf(s.gui),s:nf(s.nhan)+" đã nhận"},
    {l:"Lên video",v:nf(s.vd),ch:s.rate==null?"chưa có KOC đến hạn":`<b>${s.rate}%</b> KOC đã đến hạn có video`,s:"mục tiêu "+BK_MT+"%"+(s.rate==null?"":s.rate>=BK_MT?" · Đạt":" · Chưa đạt"),st:s.rate==null?"":s.rate>=BK_MT?"grn":"red"},
    {l:"Quá hạn chưa đăng",v:nf(s.qh),s:"hạn "+BK_HAN+" ngày sau khi nhận mẫu",st:s.qh?"red":""},
    {l:"Số đơn",v:nf(s.don),s:"theo báo cáo TikTok đã nạp"},
    {l:"Doanh số",v:tr(s.ds),s:"theo báo cáo TikTok đã nạp"}
  ]);
}
function bkScope(){
  let L=bkList().filter(r=>inP(r.ngay||"")&&(BKS.kenh==="all"||r.kenh===BKS.kenh));
  if(BKS.tab==="nhap")L=L.filter(bkOwn);
  return L;
}
const BK_KCOL=["#111827","#0d9488","#ea580c","#7a5af8","#1e5bb8"];
const bkKic=(k,i)=>`<i class="bk-cic" style="background:${k==="all"?"#6b7280":BK_KCOL[i%BK_KCOL.length]}">${k==="all"?"∗":esc(String(bkKn(k)||"?")[0])}</i>`;
const bkKsub=k=>{const d=typeof bkDoi==="function"?bkDoi(k):"";return d&&typeof BK_TEAM!=="undefined"?BK_TEAM[d]:"chưa có đội"};
function bkBar(){
  const K=cmTT(),i=K.indexOf(BKS.kenh),cur=i<0?`${bkKic("all")}<span><b>Tất cả kênh</b><small>${K.length} kênh trong Quản lý kênh</small></span>`:`${bkKic(BKS.kenh,i)}<span><b>${esc(bkKn(BKS.kenh))}</b><small>${esc(bkKsub(BKS.kenh))}</small></span>`;
  return `<div class="bk-bar"><div class="bk-cdd"><button type="button" class="bk-cbt" data-bkcdd>${cur}<em>▾</em></button><div class="bk-cmn"><div data-bkch="all" class="${BKS.kenh==="all"?"on":""}">${bkKic("all")}<span><b>Tất cả kênh</b></span></div>${K.map((k,j)=>`<div data-bkch="${esc(k)}" class="${BKS.kenh===k?"on":""}">${bkKic(k,j)}<span><b>${esc(bkKn(k))}</b><small>${esc(bkKsub(k))}</small></span></div>`).join("")}</div></div><span class="bk-pill">${esc(pLabel())}</span>${typeof bkAgLine==="function"?bkAgLine():""}</div>`}
const bkBindBar=m=>{const b=m.querySelector("[data-bkcdd]");if(b)b.onclick=e=>{e.stopPropagation();b.nextElementSibling.classList.toggle("on")};m.querySelectorAll("[data-bkch]").forEach(x=>x.onclick=()=>{BKS.kenh=x.dataset.bkch;renderMain()})};
document.addEventListener("click",()=>document.querySelectorAll(".bk-cmn.on,.bk-mn.on").forEach(x=>x.classList.remove("on")));
function bkStripRefresh(){const e=document.getElementById("bk-strip");if(e)e.innerHTML=bkStrip(bkScope())}

/* ghi một ô: dùng chung cho bảng và hồ sơ */
function bkPut(id,k,v){
  const r=bkList().find(x=>x.id===id);
  if(!r||!bkSee(r)){toast(r&&r.ag?"Dòng này đọc từ file agency, sửa ở file agency":"Chỉ người book hoặc lead mới sửa được dòng này");return false}
  if(String(r[k]??"")===String(v))return true;
  DB.mutate(ME.name,"sửa KOC "+r.h,d=>{const x=(d.bookKoc||[]).find(y=>y.id===id);if(x)x[k]=v});
  toast("Đã lưu");bkStripRefresh();return true;
}
function bkNew(){
  const h0=(document.getElementById("bk-nh")||{}).value||"",sp=((document.getElementById("bk-nsp")||{}).value||"").trim(),kenh=(document.getElementById("bk-nk")||{}).value||"";
  let h=h0.trim().replace(/^@+/,"");
  if(!h){toast("Nhập tên kênh TikTok của KOC trước");return}
  if(!kenh){toast("Chọn kênh");return}
  h="@"+h;
  if(bkList().some(r=>r.kenh===kenh&&String(r.h).toLowerCase()===h.toLowerCase())){toast("KOC này đã có trong danh sách của kênh này");return}
  const t=bkDay(),row={id:"bk_"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),kenh,doi:"nb",h,ngay:t,nguoi:ME.name,uid:ME.id,
    bs:"Tìm được",gui:"Chưa gửi",nd:BK_ND[0],card:BK_CARD[0],sp,sv:0,sl:0,don:0,ds:0};
  DB.mutate(ME.name,"thêm KOC "+h,d=>{d.bookKoc=d.bookKoc||[];d.bookKoc.unshift(row)});
  toast(inP(t)?"Đã thêm KOC, trạng thái Tìm được":"Đã thêm KOC (ngày hôm nay nằm ngoài kỳ đang xem nên chưa hiện ở bảng)");
  renderMain();
}

/* ---------- cột bảng: đủ như file agency ---------- */
function bkCols(ed){
  const sel=(k,t,o,w,grp)=>({k,t,type:"sel",opts:o,w,grp}),tx=(k,t,w,grp)=>({k,t,w,grp});
  const sec=(k,t,w)=>({k,t,w,grp:"Thông tin nhận hàng (chỉ người book và lead thấy)",html:(r,i)=>bkSee(r)?(ed?`<input class="cm-ci" data-g="bk|${i}|${k}" value="${esc(r[k]||"")}">`:esc(r[k]||"—")):`<span class="hint" title="Chỉ người book và lead xem được">🔒</span>`});
  const dt=(k,t,w,grp)=>({k,t,w,grp,html:(r,i)=>ed&&bkSee(r)?`<input type="date" data-g="bk|${i}|${k}" value="${esc(r[k]||"")}">`:esc(bkVd(r[k])||"—")});
  const kenhOpts=cmTT().map(k=>[k,bkKn(k)]);
  const C=[
    {k:"stt",t:"#",w:64,grp:"Cột chính",html:(r,i)=>`<span>${i+1}</span> <button type="button" class="btn sm" data-bkopen="${esc(r.id)}" title="Mở hồ sơ KOC" style="padding:0 6px;margin-left:4px">⤢</button>`},
    {k:"h",t:"Tên kênh KOC",w:160,grp:"Cột chính"},
    sel("kenh","Kênh",kenhOpts,150,"Cột chính"),
    {k:"ngay",t:"Ngày book",w:90,grp:"Cột chính",auto:r=>bkVd(r.ngay)},
    {k:"nguoi",t:"Phụ trách booking",w:130,grp:"Cột chính",auto:r=>esc(r.nguoi||"")},
    sel("bs","Trạng thái",BK_BS,170,"Booking"),
    tx("link","Link kênh",160,"Thông tin KOC"),tx("fol","Follow",80,"Thông tin KOC"),tx("field","Lĩnh vực",110,"Thông tin KOC"),
    sel("nd","Nội dung",BK_ND,150,"Thông tin KOC"),
    tx("gmv","GMV kênh",100,"Thông tin KOC"),tx("mon","Số món bán ra",100,"Thông tin KOC"),tx("hhA","Hoa hồng Aff ADS",120,"Thông tin KOC"),tx("hhN","Hoa hồng Aff tự nhiên",130,"Thông tin KOC"),
    sel("card","Card / Free card",BK_CARD,120,"Thông tin KOC"),tx("dg","Đánh giá kênh",140,"Thông tin KOC"),tx("lh","Phương thức liên hệ",130,"Thông tin KOC"),
    sec("nm","Người nhận",130),sec("sdt","Số điện thoại",120),sec("dc","Địa chỉ",200),
    tx("sp","Sản phẩm booking",170,"Booking"),tx("ghi","Ghi chú",160,"Booking"),
    sel("gui","Tình trạng gửi hàng",BK_SS,150,"Gửi hàng"),tx("vc","Đơn vị vận chuyển",120,"Gửi hàng"),tx("mvd","Mã vận đơn",130,"Gửi hàng"),
    dt("ng","Ngày gửi",130,"Gửi hàng"),dt("nn","Ngày nhận",130,"Gửi hàng"),
    {k:"sv",t:"Số video đã lên",type:"step",w:130,grp:"Kết quả video"},{k:"sl",t:"Số phiên live đã lên",type:"step",w:130,grp:"Kết quả video"},
    tx("lv","Link video nghiệm thu",180,"Kết quả video"),tx("idv","ID video",120,"Kết quả video"),tx("mqb","Mã quảng bá",110,"Kết quả video"),
    {k:"don",t:"Số đơn",w:80,grp:"Tự về từ báo cáo",auto:r=>nf(bkSale(r).don)},{k:"ds",t:"Doanh số",w:110,grp:"Tự về từ báo cáo",auto:r=>tr(bkSale(r).ds)}
  ];
  /* dòng đọc từ file agency chỉ xem: ô nhập thường thì hiện chữ */
  return ed?C.map(x=>x.html||x.auto?x:Object.assign({},x,{html:(r,i)=>r.ag?esc(r[x.k]==null||r[x.k]===""?"—":r[x.k]):cmCell("bk",i,x,r,CMG.bk.rows,true).replace(/^<td[^>]*>/,"").replace(/<\/td>$/,"")})):C;
}

/* ---------- hồ sơ KOC ---------- */
const BK_KF=[["Thông tin KOC",[["h","Tên kênh TikTok (@)"],["link","Link kênh"],["fol","Follow"],["field","Lĩnh vực"],["nd","Nội dung","s",BK_ND],["gmv","GMV của kênh"],["mon","Số món bán ra"],["hhA","Hoa hồng Aff ADS"],["hhN","Hoa hồng Aff tự nhiên"],["card","Card / Free card","s",BK_CARD],["dg","Đánh giá kênh"],["lh","Phương thức liên hệ"]]],
 ["Thông tin nhận hàng (chỉ người book và lead thấy)",[["nm","Người nhận","x"],["sdt","Số điện thoại","x"],["dc","Địa chỉ","x"]]],
 ["Booking",[["sp","Sản phẩm booking"],["bs","Trạng thái booking","s",BK_BS],["ghi","Ghi chú"]]],
 ["Gửi hàng và theo dõi đơn",[["gui","Tình trạng gửi hàng","s",BK_SS],["vc","Đơn vị vận chuyển"],["mvd","Mã vận đơn"],["ng","Ngày gửi mẫu","d"],["nn","Ngày nhận mẫu","d"]]],
 ["Kết quả video",[["sv","Số video đã lên","n"],["sl","Số phiên live đã lên","n"],["lv","Link video nghiệm thu (mỗi link một dòng)","t"],["idv","ID video"],["mqb","Mã quảng bá"]]]];
function bkOpen(id){
  const get=()=>bkList().find(x=>x.id===id);if(!get())return;
  cmOpenM(()=>"Hồ sơ KOC "+esc((get()||{}).h||""),()=>{
    const r=get();if(!r)return "";const ed=bkSee(r);
    const st=[["Tìm được",1],["Duyệt",r.bs!=="Tìm được"&&r.bs!=="Đã liên hệ"&&r.bs!=="Không duyệt"],["Duyệt mẫu",["Duyệt mẫu","Đã gửi","Đang vận chuyển","Đã nhận"].includes(r.gui)],["Đã gửi"+(r.ng?" "+bkVd(r.ng):""),["Đã gửi","Đang vận chuyển","Đã nhận"].includes(r.gui)],["Đang vận chuyển",["Đang vận chuyển","Đã nhận"].includes(r.gui)],["Đã nhận"+(r.nn?" "+bkVd(r.nn):""),r.gui==="Đã nhận"],["Đã lên video",bkVideo(r)],["Có đơn",bkSale(r).don>0]];
    const fld=([k,t,ty,o])=>{
      if(ty==="x"&&!ed)return `<div class="cm-pf"><span>${t}</span><span class="hint">🔒 chỉ người book và lead xem được</span></div>`;
      const v=r[k]??"",a=`data-bkf="${k}"`,dis=ed?"":" disabled";
      const inp=ty==="s"?`<select ${a}${dis}>${o.map(x=>`<option ${x===v?"selected":""}>${esc(x)}</option>`).join("")}</select>`
        :ty==="t"?`<textarea rows="3" ${a}${dis}>${esc(v)}</textarea>`
        :ty==="d"?`<input type="date" ${a} value="${esc(v)}"${dis}>`
        :ty==="n"?`<input type="number" min="0" ${a} value="${+v||0}"${dis}>`
        :`<input ${a} value="${esc(v)}"${dis}>`;
      return `<label class="cm-pf"><span>${t}</span>${inp}</label>`};
    return `<div class="cm-row" style="margin-bottom:8px">${st.map(s=>`<span class="cm-chip${s[1]?" ok":""}">${s[1]?"✓ ":""}${esc(s[0])}</span>`).join("")}</div>`
      +BK_KF.map(g=>`<h4 style="margin:12px 0 6px">${g[0]}</h4><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px">${g[1].map(fld).join("")}</div>`).join("")
      +`<h4 style="margin:12px 0 6px">Đơn và doanh số</h4><p class="hint">Số đơn: <b>${nf(bkSale(r).don)}</b> · Doanh số: <b>${tr(bkSale(r).ds)}</b>. Tự lấy từ báo cáo TikTok đã nạp trong kỳ, không nhập tay.</p>`
      +`<p class="hint">Kênh: ${esc(bkKn(r.kenh))} · Người book: ${esc(r.nguoi||"")} · Ngày book: ${esc(bkVd(r.ngay))}</p>${ed?"":`<p class="hint">Chỉ người book hoặc lead sửa được hồ sơ này.</p>`}`;
  },md=>{
    md.querySelectorAll("[data-bkf]").forEach(e=>e.onchange=()=>{
      const k=e.dataset.bkf;let v=e.value;if(e.type==="number")v=Math.max(0,+v||0);else if(e.tagName!=="TEXTAREA"&&e.tagName!=="SELECT")v=v.trim();
      if(k==="h"){v=String(v).replace(/^@+/,"");if(!v){toast("Tên kênh không được để trống");CM_MD&&CM_MD();return}v="@"+v}
      bkPut(id,k,v);if(e.tagName==="SELECT"||e.type==="date"||k==="h"||k==="sv"||k==="sl")CM_MD&&CM_MD()});
  });
}

/* ---------- trang ---------- */
const bkTabs=()=>`<div class="tabs">${[["tong","Tổng quan"],["nhap","Nhập hàng ngày"],["ds","Danh sách KOC"],["doi","Đội booking"],["sp","Sản phẩm và dự án"],["mau","KOC và mẫu"],["kenh","Kênh và bàn giao"]].map(([k,t])=>`<button type="button" data-bktab="${k}" class="${BKS.tab===k?"on":""}">${t}</button>`).join("")}</div>`;
function bkBindTabs(m){m.querySelectorAll("[data-bktab]").forEach(b=>b.onclick=()=>{BKS.tab=b.dataset.bktab;renderMain()})}
const _pBcKocBk=PAGES.bc_koc;
PAGES.bc_koc=function(m){
  bkSalesLoad();if(typeof bkAgEnsure==="function")bkAgEnsure();
  if(BKS.tab==="tong"){
    const r=_pBcKocBk.apply(this,arguments),h=m.querySelector(".ph"),old=[...m.children].filter(x=>x!==h);
    m.insertAdjacentHTML("beforeend",bkTabs()+bkBar()+(typeof bkOverview==="function"?bkOverview():"")+`<details class="bk-old"${BKS.old?" open":""}><summary>Báo cáo KOC TikTok đã có trước (Top KOC, lãi lỗ, số agent nạp)</summary><div class="bk-oldb"></div></details>`);
    const ob=m.querySelector(".bk-oldb");old.forEach(x=>ob.appendChild(x));m.querySelector(".bk-old").ontoggle=e=>{BKS.old=e.target.open};
    bkBindTabs(m);bkBindBar(m);if(typeof bkOverviewBind==="function")bkOverviewBind(m);return r}
  if(["doi","sp","mau","kenh"].includes(BKS.tab)&&typeof bkExtraTab==="function"){
    m.innerHTML=H("KOC / Affiliate","Marketing › Booking KOC")+bkTabs()+bkBar()+bkExtraTab(BKS.tab);bkBindTabs(m);bkBindBar(m);bkExtraBind(m);return}
  const nhap=BKS.tab==="nhap",ed=nhap||bkLead(),L=bkScope().slice().sort((a,b)=>String(b.ngay||"").localeCompare(String(a.ngay||""))),KN=cmTT();
  const bar=bkBar();
  const form=nhap?`<section class="card" style="margin-bottom:10px"><h2>Thêm KOC tìm được</h2><div class="cm-row"><input id="bk-nh" placeholder="Tên kênh TikTok (@)" style="width:200px"><input id="bk-nsp" placeholder="Sản phẩm booking" style="width:200px"><select id="bk-nk" style="width:240px">${KN.map(k=>`<option value="${esc(k)}" ${(BKS.kenh===k)?"selected":""}>${esc(bkKn(k))}</option>`).join("")}</select><button type="button" class="btn pri" id="bk-add">＋ Thêm KOC</button></div><p class="hint" style="margin:6px 0 0">Người book và ngày book tự ghi theo tài khoản đăng nhập. Sau khi thêm, nhập tiếp các cột ngay trong bảng.</p></section>`:"";
  m.innerHTML=H("KOC / Affiliate","Marketing › Booking KOC")+bkTabs()+bar+`<div id="bk-strip">${bkStrip(L)}</div>`+form
    +cmGrid("bk",bkCols(ed),L,{title:nhap?"KOC của tôi":"Danh sách KOC",hint:nhap?"gõ trực tiếp vào ô, tự lưu · bấm ⤢ mở hồ sơ đầy đủ":(ed?"lead sửa trực tiếp trong bảng, tự lưu":"chỉ xem; thông tin nhận hàng chỉ người book và lead thấy"),
      ro:!ed,xoaCot:true,tall:true,empty:nhap?"Chưa có KOC nào trong kỳ này. Thêm KOC ở ô phía trên.":"Chưa có KOC nào trong kỳ này.",
      set:(i,k,v)=>{const r=L[i];if(r)bkPut(r.id,k,v)}});
  bkBindTabs(m);cmBindGrid(m);
  bkBindBar(m);
  const ad=m.querySelector("#bk-add");if(ad){ad.onclick=bkNew;m.querySelectorAll("#bk-nh,#bk-nsp").forEach(i=>i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();bkNew()}})}
  m.querySelectorAll("[data-bkopen]").forEach(b=>b.onclick=e=>{e.stopPropagation();bkOpen(b.dataset.bkopen)});
};

(()=>{const s=document.createElement("style");s.id="bkcss";s.textContent=`.cm-pf{display:flex;flex-direction:column;gap:3px;font-size:12.5px;color:#475467}.cm-pf input,.cm-pf select,.cm-pf textarea{width:100%;padding:6px 8px;border:1px solid var(--line,#d9dcea);border-radius:8px;font:inherit;color:#1f2433;background:#fff}.cm-pf input:disabled,.cm-pf select:disabled,.cm-pf textarea:disabled{background:#f5f6f8}
.bk-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 10px}.bk-pill{font-size:12px;background:#e7f6ee;color:#17915f;border-radius:20px;padding:3px 10px;font-weight:600;white-space:nowrap}
.bk-cdd{position:relative}.bk-cbt{display:flex;align-items:center;gap:9px;border:1px solid #d9dcea;background:#fff;border-radius:10px;padding:5px 10px;cursor:pointer;font:inherit;text-align:left}.bk-cbt span,.bk-cmn span{display:flex;flex-direction:column;line-height:1.25}.bk-cbt b,.bk-cmn b{font-size:13px;font-weight:600;white-space:nowrap}.bk-cbt small,.bk-cmn small{font-size:11px;color:#7a8099;white-space:nowrap}.bk-cbt em{font-style:normal;color:#7a8099;font-size:11px}
.bk-cic{width:26px;height:26px;border-radius:50%;color:#fff;font-style:normal;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex:none}
.bk-cmn{display:none;position:absolute;top:calc(100% + 6px);left:0;min-width:270px;background:#fff;border:1px solid #e3e6f0;border-radius:12px;box-shadow:0 10px 30px rgba(20,24,50,.14);padding:6px;z-index:20}.bk-cmn.on{display:block}.bk-cmn div{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;cursor:pointer}.bk-cmn div:hover{background:#f4f5fb}.bk-cmn div.on{background:#eef0ff}
.bk-r1{display:grid;grid-template-columns:320px minmax(0,1fr) 270px;gap:10px;margin-bottom:10px;align-items:stretch}.bk-r1>.card{margin:0}.bk-q{grid-auto-rows:minmax(150px,1fr)}
.bk-r1>.bk-dn{padding:14px}.bk-dn h2{font-size:14px;margin:0 0 10px}.bk-dn h2 small{font-weight:400;color:#6b7280;font-size:12px}.bk-ring{width:130px;height:130px;border-radius:50%;margin:4px auto 12px;display:flex;align-items:center;justify-content:center}.bk-ring>div{width:96px;height:96px;border-radius:50%;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center}.bk-ring span{font-size:10px;color:#8a91a5}.bk-ring b{font-size:15px}
.bk-dn table{width:100%;border-collapse:collapse}.bk-dn th{font-size:11.5px;font-weight:500;color:#6b7280;padding:6px 4px;background:#f6f7fb;text-align:left;white-space:nowrap}.bk-dn td{padding:8px 4px;border-top:1px solid #eef0f5;font-size:13px;white-space:nowrap}.bk-dn .n{text-align:right}
.bk-sp{width:100%;height:40px;display:block;margin-top:4px;flex:1 1 40px;min-height:40px}
.bk-side{display:flex;flex-direction:column;max-height:520px;overflow:auto}.bk-side h3{font-size:14px;margin:2px 0 6px}.bk-al{display:flex;gap:9px;padding:9px 2px;border-top:1px solid #eef0f5;align-items:flex-start}.bk-al>i{width:26px;height:26px;border-radius:50%;flex:none;display:grid;place-items:center;color:#fff;font-style:normal;font-size:12px}.bk-al .tx{flex:1;min-width:0}.bk-al b{display:block;font-size:13px}.bk-al small{color:#6b7280;font-size:12px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bk-mw{position:relative;flex:none}.bk-mw button{border:1px solid #d9dcea;background:#fff;border-radius:7px;width:28px;height:26px;cursor:pointer;font-size:15px;line-height:1}.bk-mn{display:none;position:absolute;right:0;top:30px;background:#fff;border:1px solid #d9dcea;border-radius:9px;box-shadow:0 6px 18px rgba(30,40,90,.14);min-width:130px;z-index:6}.bk-mn.on{display:block}.bk-mn div{padding:8px 13px;cursor:pointer;font-size:13px;white-space:nowrap}.bk-mn div:hover{background:#f4f5fb}
.bk-more{font-size:12.5px;color:#4b54d1;cursor:pointer;padding:8px 2px;border-top:1px solid #eef0f5}
.bk-old{margin-top:14px}.bk-old>summary{cursor:pointer;font-weight:600;font-size:14px;color:#4b54d1;padding:8px 0}
@media(max-width:1200px){.bk-r1{grid-template-columns:minmax(0,1fr)}}`;document.head.appendChild(s)})();
