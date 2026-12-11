/* =====================================================================
   SẢN PHẨM & COMBO (chị Hoa duyệt demo 28/10/2026, C:\Users\ADMIN\Downloads\demo-san-pham-combo.html)
   Quản trị › Cấu hình › Sản phẩm & combo (spcombo): 3 tab Combo theo kênh · Sản phẩm gốc · Mã chưa quy đổi.
   Vận hành › Kho – Sản xuất › Danh mục › Combo soạn hàng (kho_combo): kho chỉ xem combo gồm gì, không giá, không sửa.
   Máy chủ: /api/hub/sanpham (routes/sanpham.ts). Hàm thuần: spccalc.js. Chỉ CEO và kế toán sửa (máy chủ chặn).
   Giá vốn sản phẩm gốc ghi vào Giá vốn SKU (D().skus, tháng hiện tại) như trang Giá vốn SKU.
   ===================================================================== */
const SPCB={tab:"combo",ch:"SHOPEE",shop:"",f:"all",q:"",pf:"on",pq:"",kq:"",busy:false,err:"",at:0,ed:null,hist:null};
const spcApi=(p,o)=>svApi("/api/hub/sanpham"+p,o);
const spcKy=()=>new Date(Date.now()+7*3600e3).toISOString().slice(0,7);
const spcToday=()=>new Date(Date.now()+7*3600e3).toISOString().slice(0,10);
/* Thấy giá vốn: CEO hoặc người có quyền xem số tiền (kế toán). */
/* Giá vốn chỉ hiện ở web Quản trị, cho CEO và kế toán (CEO 11/12). */
const spcSeeCost=()=>APP_MODE==="admin"&&typeof SV!=="undefined"&&!!SV.me&&(SV.me.role==="CEO"||(SV.perms||[]).includes("debt.read.all")||(SV.perms||[]).includes("order.accounting.confirm"));
const spcPage=()=>PAGE==="dutru"||PAGE==="spcombo"||PAGE==="kho_combo"||PAGE==="kho_qd";
async function spcLoad(force){
  if(SPCB.busy)return;if(!force&&SPCB.at&&Date.now()-SPCB.at<60000)return;
  SPCB.busy=true;
  try{
    const [cb,pr,un,cat,cost]=await Promise.all([spcApi("/combos"),spcApi("/products"),spcApi("/unmapped"),kApi("/catalog").catch(()=>({items:[]})),spcSeeCost()?kApi("/costs").catch(()=>[]):[]]);
    SPCB.rows=cb.rows||[];SPCB.sales=cb.sales||[];SPCB.can=!!cb.can_edit;SPCB.prods=pr.items||[];SPCB.khomap=pr.kho_map||[];SPCB.un=un||[];
    SPCB.items=new Map(((cat&&cat.items)||[]).map(i=>[spcLow(i.code),i]));SPCB.cost=cost||[];SPCB.err="";SPCB.canCode=!!pr.can_code;
    try{SPCB.kpPend=(await spcApi("/kpp-code/pending")).rows||[]}catch(e){SPCB.kpPend=[]}
  }catch(e){SPCB.err=e.message||"Không tải được"}
  SPCB.busy=false;SPCB.at=Date.now();if(spcPage())renderMain();
}
function spcCtx(){
  const combos=spcGroup(SPCB.rows,SPCB.sales,spcToday()),items=new Set([...SPCB.items.keys()]);
  const g=spcSeeCost()?spcGvMap((typeof D==="function"&&D()&&D().skus)||[],SPCB.cost,spcKy()):null;
  const used={};combos.forEach(c=>c.active&&c.parts.forEach(p=>{const k=spcLow(p.code);used[k]=(used[k]||0)+1}));
  return {combos,items,g,used};
}
const spcChip=(p,items)=>p.kind==="skip"?`<span class="pill p-gry">bỏ qua</span> `:
  `<span class="pill ${!items.has(spcLow(p.code))?"p-red":p.kind==="gift"?"p-vio":p.kind==="pack"?"p-gry":"p-grn"}" title="${esc(p.label)}">${p.kind==="gift"?"🎁 ":""}${p.qty!=1?p.qty+" × ":""}${esc(p.code)}</span> `;
const spcShop=s=>`<small class="pill p-gry">${esc(String(s).replace(/^(Landing|Page): /,""))}</small> `;
const spcDd=d=>d?d.slice(8,10)+"/"+d.slice(5,7):"";
/* Giờ máy chủ (UTC) → "dd/mm HH:MM" giờ Việt Nam. */
const spcAt=iso=>{const t=Date.parse(String(iso||"").replace(" ","T")+(/[zZ+]/.test(String(iso||"").slice(10))?"":"Z"));if(isNaN(t))return "";const d=new Date(t+7*3600e3).toISOString();return d.slice(8,10)+"/"+d.slice(5,7)+" "+d.slice(11,16)};

function pSpcombo(m){
  const T="Sản phẩm & combo",S="Sản phẩm gốc (mã kho/MISA) và combo từng kênh: dùng để tính phiếu xuất kho hằng ngày và giá vốn từng kênh";
  spcLoad();
  if(SPCB.err){m.innerHTML=H(T,S)+`<div class="note red">${esc(SPCB.err)}</div>`;return}
  if(!SPCB.rows){m.innerHTML=H(T,S)+`<p class="hint pad">Đang tải…</p>`;return}
  const C=spcCtx(),act=C.combos.filter(c=>c.active),U=spcUnSum(SPCB.un);
  const pUsed=SPCB.prods.filter(p=>p.active&&C.used[spcLow(p.code)]),pNoGv=C.g?pUsed.filter(p=>!C.g[spcLow(p.code)]).length:0;
  const noGv=C.g?act.filter(c=>spcCost(c.parts,C.g).u==null).length:0,flag=act.filter(c=>c.flag).length;
  const go=(t,h)=>`<span data-spct="${t}" style="cursor:pointer">${h}</span>`;
  const kp=`<div class="grid kpis">${go("sp",kpi("Sản phẩm gốc",nf(SPCB.prods.filter(p=>p.active).length),`${nf(pUsed.length)} mã đang nằm trong combo${C.g?" · "+nf(pNoGv)+" mã đó chưa có giá vốn":""}`))}
    ${go("combo",kpi("Combo đang dùng",nf(act.length),SPC_CH.map(([k,n])=>n+" "+act.filter(c=>c.ch===k).length).join(" · ")))}
    ${C.g?go("combo",kpi("Combo chưa tính được giá vốn",nf(noGv),`món bên trong chưa có giá vốn · ${nf(flag)} combo cần kế toán xác nhận`,noGv?"#b54708":"")):""}
    ${go("un",kpi("Mã chưa quy đổi",nf(U.codes),`${nf(U.orders)} đơn kho đã xuất, chưa tính giá vốn`,U.codes?"#b42318":""))}</div>`;
  const tabs=`<nav class="settabs">${[["combo","Combo theo kênh"],["sp","Sản phẩm gốc"],["un","Mã chưa quy đổi"+(U.codes?" ("+U.codes+")":"")],["bp","Tổng combo các kênh"]].map(([k,t])=>`<button class="${SPCB.tab===k?"on":""}" data-spct="${k}">${t}</button>`).join("")}</nav>`;
  const body=SPCB.tab==="bp"?spbAdminView():SPCB.tab==="sp"?spcProdView(C):SPCB.tab==="un"?spcUnView(C):spcComboView(C);
  /* Có mã bán sale tạo đang chờ: Trưởng phòng mở trang là hiện hộp duyệt (một lần mỗi lần tải). */
  if(SPCB.canCode&&(SPCB.kpPend||[]).length&&!SPCB.kpShown){SPCB.kpShown=1;setTimeout(()=>spcKppPending(),300)}
  const xl=`<div class="acts" style="justify-content:flex-end;margin:0 0 8px"><button class="btn io" id="spc-xl" title="Tải toàn bộ bảng quy đổi mã MISA: combo mọi kênh, sản phẩm gốc, mã chưa quy đổi">Xuất</button></div>`;
  m.innerHTML=H(T,S)+kp+xl+tabs+body+(SPCB.can?"":`<p class="hint pad">Bạn chỉ xem. CEO và kế toán mới sửa được.</p>`);
  m.querySelectorAll("[data-spct]").forEach(b=>b.onclick=()=>{SPCB.tab=b.dataset.spct;renderMain()});
  const xb=m.querySelector("#spc-xl");if(xb)xb.onclick=()=>spcExcel(C);
  spcBind(m,C);
}
/* Tải Excel bảng quy đổi mã MISA (Kế toán trưởng cần lấy về dùng, chị Hoa 16/11/2026): 3 sheet, lấy đủ mọi kênh, không theo bộ lọc đang chọn.
   Combo: mỗi món một dòng, theo phiên bản đang áp dụng hôm nay. Cột giá vốn chỉ có khi người tải được xem giá vốn (như trên trang). */
function spcExcel(C){
  if(typeof XLSX==="undefined"){toast("Chưa tải được công cụ Excel, thử lại sau");return}
  const nm=code=>{const it=SPCB.items.get(spcLow(code));return it?it.name:""},KN=k=>(SPC_KOPT.find(x=>x[0]===k)||["",k])[1];
  const h1=["Kênh","Mã trên sàn","Phân loại","Shop / nguồn đang bán","Số đơn","Áp dụng từ","Trạng thái","Mã kho / MISA","Tên sản phẩm","Loại","SL / 1 combo"].concat(C.g?["Giá vốn món","Giá vốn 1 combo"]:[]);
  const r1=[];C.combos.slice().sort((a,b)=>a.ch.localeCompare(b.ch)||a.sku.localeCompare(b.sku)||String(a.variant).localeCompare(String(b.variant))).forEach(c=>{
    const x=C.g?spcCost(c.parts,C.g):null;
    c.parts.forEach(p=>{const gv=C.g&&C.g[spcLow(p.code)];
      r1.push([SPC_CHN(c.ch),c.sku,c.variant||"",c.shops.join(", "),c.orders||0,c.cur.from||"",c.active?"Đang dùng":"Ngừng từ "+c.off,p.kind==="skip"?"":p.code,p.kind==="skip"?"(không trừ kho)":nm(p.code)||p.label,KN(p.kind),p.qty]
        .concat(C.g?[p.kind==="skip"||!gv?"":Math.round(gv.u*p.qty),x.u==null?"chưa tính được":Math.round(x.u)]:[]))})});
  const h2=["Mã kho / MISA","Tên","ĐVT","Loại","Mã bán Kênh phân phối","Số combo đang dùng","Trạng thái"].concat(C.g?["Giá vốn","Nguồn giá vốn"]:[]);
  const r2=SPCB.prods.slice().sort((a,b)=>a.code.localeCompare(b.code)).map(p=>{const crm=SPCB.khomap.filter(k=>spcLow(k.misa_code)===spcLow(p.code)).map(k=>k.crm_sku).join(", "),gv=C.g&&C.g[spcLow(p.code)];
    return [p.code,p.name,p.unit||"",p.cls==="TP"?"Thành phẩm":"Hàng hóa / quà",crm,C.used[spcLow(p.code)]||0,p.active?"Đang dùng":"Ngừng dùng"].concat(C.g?[gv?Math.round(gv.u):"",gv?gv.src:""]:[])});
  const h3=["Kênh","Mã trên đơn","Phân loại","Tên trên sàn","Shop","Số đơn","Từ ngày","Đến ngày"];
  const r3=(SPCB.un||[]).map(u=>[SPC_CHN(u.channel),u.sku,u.variant||"",u.name||"",(u.shops||[]).join(", "),u.orders||0,u.first_day||"",u.last_day||""]);
  const wb=XLSX.utils.book_new(),add=(h,r,n,w)=>{const ws=XLSX.utils.aoa_to_sheet([h].concat(r));ws["!cols"]=h.map((x,i)=>({wch:(w&&w[i])||Math.max(12,x.length+2)}));XLSX.utils.book_append_sheet(wb,ws,n)};
  add(h1,r1,"Combo quy doi",[10,22,22,30,8,12,16,16,40,14,10,12,14]);add(h2,r2,"San pham goc MISA",[16,44,8,16,24,10,12,12,22]);add(h3,r3,"Ma chua quy doi",[10,22,22,50,24,8,12,12]);
  XLSX.writeFile(wb,"quy-doi-ma-misa-"+spcToday()+".xlsx");
}
/* Bảng combo kiểu bảng quy đổi cũ bên vận hành (chị Hoa góp ý 28/10: dễ nhìn hơn): mỗi món một dòng, sửa mã / loại / số lượng ngay trong ô,
   dòng đầu mỗi combo có mã sàn, trạng thái và nút Xác nhận / Lưu. Sửa xong chưa lưu thì giữ nháp ở SPCB.dr[key]. */
const SPC_KOPT=[["sp","Sản phẩm"],["gift","Quà tặng"],["pack","Bao bì"],["skip","Bỏ qua"]];
const spcDraft=c=>(SPCB.dr||{})[c.key];
function spcComboList(C){
  const shops=[...new Set(C.combos.filter(c=>c.ch===SPCB.ch).flatMap(c=>c.shops))].sort();
  let L=C.combos.filter(c=>c.ch===SPCB.ch);
  if(SPCB.shop)L=L.filter(c=>c.shops.includes(SPCB.shop));
  if(SPCB.f==="flag")L=L.filter(c=>c.active&&(c.flag||c.parts.some(p=>p.kind!=="skip"&&!C.items.has(spcLow(p.code)))));
  else if(SPCB.f==="gv"&&C.g)L=L.filter(c=>c.active&&spcCost(c.parts,C.g).u==null);
  else if(SPCB.f==="off")L=L.filter(c=>!c.active);else L=L.filter(c=>c.active);
  const fold=typeof kfold==="function"?kfold:spcLow,q=fold(SPCB.q||"").trim();
  if(q)L=L.filter(c=>q.split(/\s+/).every(w=>fold(c.sku+" "+c.variant+" "+c.parts.map(p=>p.code+" "+p.label).join(" ")).includes(w)));
  L.sort((a,b)=>(spcDraft(b)?1:0)-(spcDraft(a)?1:0)||b.orders-a.orders||a.sku.localeCompare(b.sku));
  const fo=[["all","Đang dùng"],["flag","Cần kế toán xác nhận"]].concat(C.g?[["gv","Chưa tính được giá vốn"]]:[],[["off","Đã ngừng dùng"]]);
  return {L,shops,fo};
}
/* Thanh lọc combo (kênh, shop, trạng thái, tìm). */
const spcComboBar=(C,L,shops,fo)=>`<div class="filters">
    <div class="seg">${SPC_CH.map(([k,n])=>`<button class="${SPCB.ch===k?"on":""}" data-spch="${k}">${n} (${C.combos.filter(c=>c.ch===k&&c.active).length})</button>`).join("")}</div>
    ${shops.length>1?`<select id="spc-shop"><option value="">Mọi ${SPCB.ch==="FACEBOOK"?"nguồn":"shop"} (${shops.length})</option>${opt(shops,SPCB.shop)}</select>`:""}
    <select id="spc-f">${opt(fo,SPCB.f)}</select><input id="spc-q" placeholder="Tìm mã sàn, phân loại, mã sản phẩm…" value="${esc(SPCB.q)}" style="max-width:240px"><span class="hint">${nf(L.length)} combo</span></div>`;
function spcComboView(C){
  SPCB.dr=SPCB.dr||{};
  if(APP_MODE==="admin")return spcComboLite(C);
  const {L,shops,fo}=spcComboList(C);
  const can=SPCB.can,nm=code=>{const it=SPCB.items.get(spcLow(code));return it?it.name:""};
  const rows=[];
  L.slice(0,150).forEach(c=>{
    const P=spcDraft(c)||c.parts,dirty=!!spcDraft(c),st=spcStatus({...c,parts:P},C.items,C.g),x=C.g?spcCost(P,C.g):null,da=`data-k="${esc(c.key)}"`,ed=can&&c.active;
    P.forEach((p,j)=>{const first=j===0,gv=C.g&&C.g[spcLow(p.code)],bad=p.kind!=="skip"&&!C.items.has(spcLow(p.code));
      rows.push(`<tr${first?' style="border-top:2px solid #d9dde3"':""}${c.active?"":' class="muted"'}>
       <td>${first?`<b class="mono">${esc(c.sku)}</b>${c.variant?`<br><small class="hint">${esc(c.variant)}</small>`:""}<br><small class="hint" title="${esc(c.shops.join(", "))}">${c.orders?nf(c.orders)+" đơn · ":""}${c.shops.length} ${SPCB.ch==="FACEBOOK"?"nguồn":"shop"}</small>`:""}</td>
       <td>${ed?`<input class="spi-c mono" ${da} data-j="${j}" value="${esc(p.kind==="skip"?"":p.code)}" placeholder="${p.kind==="skip"?"bỏ qua":"Gõ mã hoặc tên"}" style="width:150px${bad?";border-color:#d92d20":""}">`:`<span class="mono">${esc(p.code)}</span>`}</td>
       <td>${p.kind==="skip"?`<span class="hint">không trừ kho</span>`:bad?`<span class="t-red">chưa có mã kho: ${esc(p.label)}</span>`:esc(nm(p.code))}</td>
       <td>${ed?`<select class="spi-k" ${da} data-j="${j}" style="min-width:110px">${opt(SPC_KOPT,p.kind)}</select>`:esc((SPC_KOPT.find(k=>k[0]===p.kind)||["",""])[1])}</td>
       <td class="n">${ed?`<input class="spi-q n" type="number" min="0" step="any" ${da} data-j="${j}" value="${p.qty}" style="width:64px">`:p.qty}</td>
       ${C.g?`<td class="n">${p.kind==="skip"?"":gv?nf(gv.u*p.qty):SPCB.can&&p.code&&SPCB.items.has(spcLow(p.code))?`<input class="spp-gvi n" inputmode="numeric" data-c="${esc(p.code)}" data-n="${esc(nm(p.code))}" placeholder="giá 1 ${esc((SPCB.items.get(spcLow(p.code))||{}).unit||"cái")}" title="Điền giá vốn 1 đơn vị, Enter để lưu" style="width:100px${p.kind==="pack"?"":";border-color:#f79009"}">`:p.kind==="pack"?`<small class="hint">—</small>`:`<small class="t-amb">chưa có giá</small>`}</td>`:""}
       <td>${first?`${pill(dirty?"Chưa lưu":st[1],dirty?"blu":st[0])}${c.flag?`<div><small class="t-amb">❓ ${esc(c.flag)}</small></div>`:""}`:""}</td>
       <td style="white-space:nowrap">${ed?(first?(dirty?`<button class="btn sm pri" data-spsv="${esc(c.key)}">Lưu</button> <button class="btn sm" data-spun2="${esc(c.key)}">Bỏ sửa</button>`:c.flag?`<button class="btn sm pri" data-spok="${esc(c.key)}" title="Combo quy đổi đúng: bỏ dấu cần xác nhận">✓ Xác nhận</button>`:"")+` <button class="btn sm" data-sped="${esc(c.key)}" title="Lịch sử sửa, đổi combo từ ngày, ngừng dùng">⋯</button>`:"")+(P.length>1?` <button class="btn sm" data-sprm2="${esc(c.key)}" data-j="${j}" title="Bỏ món này">✕</button>`:""):first?`<button class="btn sm" data-sped="${esc(c.key)}">${can?"Dùng lại / lịch sử":"Xem"}</button>`:""}</td></tr>`)});
    rows.push(`<tr><td></td><td colspan="${C.g?7:6}" style="padding-top:2px">${ed?`<a href="#" data-spadd3="${esc(c.key)}">+ thêm món</a>`:""}${C.g?` <span class="hint" style="float:right">Giá vốn 1 combo: <b>${x.u==null?"chưa tính được":nf(x.u)+"đ"}</b></span>`:""}</td></tr>`);
  });
  return `<section class="card flush"><div class="card-h pad">${spcComboBar(C,L,shops,fo)}
    ${can?`<button class="btn pri" data-spnew="1">+ Thêm combo</button>`:""}</div>
   <p class="hint pad" style="padding-top:0">Mỗi combo bán trên sàn gồm những món nào. Sửa mã, loại, số lượng ngay trong ô rồi bấm <b>Lưu</b>; combo có dấu ❓ đúng rồi thì bấm <b>✓ Xác nhận</b>. Lưu xong web tự tính lại phiếu xuất kho các ngày có đơn của mã đó. Nút ⋯: lịch sử sửa, shop đổi combo từ ngày, ngừng dùng.</p>
   ${rows.length?tbl(["Mã trên sàn","Mã kho","Tên sản phẩm","Loại","SL / 1 combo"].concat(C.g?["Giá vốn"]:[],["Trạng thái",""]),rows):`<p class="hint pad">Không có combo nào.</p>`}
   ${L.length>150?`<p class="hint pad">Đang hiện 150 / ${nf(L.length)} combo. Gõ vào ô tìm để thu hẹp.</p>`:""}</section>`;
}
/* QUẢN TRỊ (chị Hoa 03/12): trang này chủ yếu xem giá vốn, sửa combo / sản phẩm ở web vận hành.
   Mỗi combo, mỗi sản phẩm một dòng (kiểu Pancake), bấm vào dòng mới hiện chi tiết. */
const SPL_CSS=`<style>.spl td{white-space:nowrap;max-width:360px;overflow:hidden;text-overflow:ellipsis;padding-top:7px;padding-bottom:7px}.spl tr[data-spl],.spl tr[data-splp]{cursor:pointer}.spl tr[data-spl]:hover td,.spl tr[data-splp]:hover td{background:#f5f7ff}</style>`;
const splParts=P=>P.filter(p=>p.kind!=="skip").map(p=>(p.qty!=1?p.qty+" × ":"")+p.code+(p.kind==="gift"?" (quà)":"")).join(" + ");
function spcComboLite(C){
  const {L,shops,fo}=spcComboList(C);
  const rows=L.slice(0,300).map(c=>{const st=spcStatus(c,C.items,C.g),x=C.g?spcCost(c.parts,C.g):null,gom=splParts(c.parts);
    return `<tr data-spl="${esc(c.key)}"${c.active?"":' class="muted"'}><td class="mono">${esc(c.sku)}</td><td title="${esc(c.variant||"")}">${esc(c.variant||"")}</td><td title="${esc(gom)}">${esc(gom)}</td><td class="n">${c.orders?nf(c.orders):""}</td>${C.g?`<td class="n">${x.u==null?`<span class="t-amb">chưa tính được</span>`:nf(x.u)}</td>`:""}<td>${pill(st[1],st[0])}</td></tr>`});
  return SPL_CSS+`<section class="card flush"><div class="card-h pad">${spcComboBar(C,L,shops,fo)}</div>
   ${rows.length?`<div class="spl">${tbl(["Mã trên sàn","Phân loại","Gồm","Số đơn"].concat(C.g?["Giá vốn 1 combo"]:[],["Trạng thái"]),rows)}</div>`:`<p class="hint pad">Không có combo nào.</p>`}
   ${L.length>300?`<p class="hint pad">Đang hiện 300 / ${nf(L.length)} combo. Gõ vào ô tìm để thu hẹp.</p>`:""}</section>`;
}
function splComboOpen(c,C){
  const nm=code=>{const it=SPCB.items.get(spcLow(code));return it?it.name:""},x=C.g?spcCost(c.parts,C.g):null,st=spcStatus(c,C.items,C.g);
  /* CEO 09/12 (Kế toán trưởng): món chưa có giá vốn thì điền luôn ở đây (giá 1 cái, tháng này), như ở hồ sơ sản phẩm gốc. */
  const ed=!!SPCB.can&&!!C.g;
  const rows=c.parts.map(p=>{const gv=C.g&&C.g[spcLow(p.code)];return `<tr><td class="mono">${p.kind==="skip"?"":esc(p.code)}</td><td>${p.kind==="skip"?`<span class="hint">không trừ kho</span>`:esc(nm(p.code)||p.label)}</td><td>${esc((SPC_KOPT.find(k=>k[0]===p.kind)||["",""])[1])}</td><td class="n">${p.qty}</td>${C.g?`<td class="n">${p.kind==="skip"?"":gv?nf(gv.u*p.qty):ed?`<input class="spl-gv" data-c="${esc(p.code)}" data-n="${esc(nm(p.code)||p.label)}" inputmode="numeric" placeholder="giá vốn 1 cái" style="width:130px;text-align:right">`:`<span class="t-amb">chưa có</span>`}</td>`:""}</tr>`});
  openDrawerHTML(`<h2 class="mono" style="margin:0 0 4px">${esc(c.sku)}</h2><p class="hint">${esc(SPC_CHN(c.ch))}${c.variant?" · "+esc(c.variant):""}${c.orders?" · "+nf(c.orders)+" đơn":""} · ${pill(st[1],st[0])}</p>
    <p class="hint">${c.ch==="FACEBOOK"?"Nguồn":"Shop"}: ${esc(c.shops.join(", ")||"—")}${c.cur&&c.cur.from?" · áp dụng từ "+spcDd(c.cur.from)+"/"+c.cur.from.slice(0,4):""}</p>
    ${tbl(["Mã kho","Tên sản phẩm","Loại","SL / 1 combo"].concat(C.g?["Giá vốn"]:[]),rows)}
    ${C.g?`<p style="text-align:right;margin:10px 0">Giá vốn 1 combo: <b>${x.u==null?"chưa tính được":nf(x.u)+"đ"}</b></p>${x.miss.length?`<p class="hint t-amb">Thiếu giá vốn: ${esc(x.miss.join(", "))}</p>`:""}`:""}
    ${ed&&x&&x.miss.length?`<div class="acts" style="justify-content:flex-end"><button class="btn pri" id="spl-gvsave">Lưu giá vốn</button></div>`:""}
    <p class="hint">Sửa combo ở web vận hành › Cấu hình › Sản phẩm và combo.</p>`);
  const b=$("#spl-gvsave");if(b)b.onclick=()=>{let n=0;document.querySelectorAll(".spl-gv").forEach(i=>{const v=+String(i.value||"").replace(/[^0-9]/g,"")||0;if(v>0&&spcSetGv(i.dataset.c,i.dataset.n,v))n++});
    if(!n){toast("Nhập giá vốn 1 cái (lớn hơn 0)");return}toast("Đã lưu giá vốn "+n+" món");renderMain();splComboOpen(c,spcCtx())};
}
function spcProdLite(C,L){
  const rows=L.slice(0,400).map(p=>`<tr data-splp="${esc(p.code)}"${p.active?"":' class="muted"'}><td class="mono">${esc(p.code)}</td><td title="${esc(p.name)}">${esc(p.name)}</td><td>${esc(p.unit||"")}</td><td>${p.cls==="TP"?"Thành phẩm":"Hàng hóa / quà"}</td>${C.g?`<td class="n" title="${esc(p.gv?p.gv.src:"")}">${p.gv?nf(p.gv.u):`<span class="t-amb">chưa có</span>`}</td>`:""}<td class="n">${p.used||""}</td></tr>`);
  return `<div class="spl">${tbl(["Mã kho / MISA","Tên","ĐVT","Loại"].concat(C.g?["Giá vốn"]:[],["Trong combo"]),rows)}</div>`;
}
function splProdOpen(code,C){
  const p=SPCB.prods.find(x=>x.code===code);if(!p)return;
  const gv=C.g&&C.g[spcLow(p.code)],crm=SPCB.khomap.filter(k=>spcLow(k.misa_code)===spcLow(p.code)).map(k=>k.crm_sku);
  const used=C.combos.filter(c=>c.active&&c.parts.some(x=>spcLow(x.code)===spcLow(p.code)));
  openDrawerHTML(`<h2 style="margin:0 0 4px">${esc(p.name)}</h2><p class="hint"><span class="mono">${esc(p.code)}</span> · ${esc(p.unit||"")} · ${p.cls==="TP"?"Thành phẩm":"Hàng hóa / quà"}${p.active?"":" · ngừng dùng"}</p>
    ${C.g?`<p>Giá vốn: <b>${gv?nf(gv.u)+"đ":"chưa có"}</b>${gv?` <span class="hint">(${esc(gv.src)})</span>`:""}</p>`:""}
    <p class="hint">Mã bán Kênh phân phối: ${crm.length?esc(crm.join(", ")):"—"}</p>
    <h3 style="margin:14px 0 6px">Nằm trong ${used.length} combo đang dùng</h3>
    ${used.length?tbl(["Kênh","Mã trên sàn","Phân loại"].concat(C.g?["Giá vốn 1 combo"]:[]),used.slice(0,80).map(c=>{const x=C.g?spcCost(c.parts,C.g):null;return `<tr><td>${esc(SPC_CHN(c.ch))}</td><td class="mono">${esc(c.sku)}</td><td>${esc(c.variant||"")}</td>${C.g?`<td class="n">${x.u==null?"chưa tính được":nf(x.u)}</td>`:""}</tr>`})):""}
    <p class="hint">Sửa sản phẩm và giá vốn ở web Quản trị (Kế toán, CEO).</p>`);
}
/* Lưu một combo từ bảng (Lưu nháp hoặc Xác nhận nguyên trạng). */
async function spcSaveInline(c,parts,msg){
  const P=parts.filter(p=>(p.code||p.kind==="skip")&&p.qty>0);
  if(!P.some(p=>p.kind==="sp"||p.kind==="skip")){toast("Combo cần ít nhất 1 sản phẩm");spcLoad(true);return}
  const bad=P.find(p=>p.kind!=="skip"&&!SPCB.items.has(spcLow(p.code)));if(bad){toast(`"${bad.code||bad.label}" chưa có trong Sản phẩm gốc. Gõ mã khác hoặc thêm sản phẩm gốc trước.`);renderMain();return}
  try{const r=await spcApi("/combo",{method:"PUT",body:JSON.stringify({channel:c.ch,sku:c.sku,variant:c.variant,from_day:c.cur.from,parts:P.map(p=>({item_label:p.kind==="skip"?"BỎ QUA":p.code,qty:p.qty,kind:p.kind}))})});
    delete SPCB.dr[c.key];toast(msg+" "+c.sku+(r.recomputed_days?` · tính lại phiếu xuất ${r.recomputed_days} ngày`:""));SPCB.at=0;spcLoad(true)}
  catch(e){toast(e.message);renderMain()}
}
function spcProdView(C){
  let L=SPCB.prods.map(p=>{const crmRows=SPCB.khomap.filter(k=>spcLow(k.misa_code)===spcLow(p.code));return {...p,crmRows,crm:crmRows.map(k=>k.crm_sku),used:C.used[spcLow(p.code)]||0,gv:C.g&&C.g[spcLow(p.code)]}});
  if(SPCB.pf==="on")L=L.filter(p=>p.active);else if(SPCB.pf==="combo")L=L.filter(p=>p.used);else if(SPCB.pf==="nogv")L=L.filter(p=>p.active&&!p.gv);else if(SPCB.pf==="off")L=L.filter(p=>!p.active);else if(SPCB.pf==="nokpp")L=L.filter(p=>p.active&&p.cls==="HH"&&!p.crm.length);else if(SPCB.pf==="kpwait")L=L.filter(p=>p.crmRows.some(k=>k.code_status==="CHO_DUYET"));
  const fold=typeof kfold==="function"?kfold:spcLow,q=fold(SPCB.pq||"").trim();
  if(q)L=L.filter(p=>q.split(/\s+/).every(w=>fold(p.code+" "+p.name+" "+p.crm.join(" ")).includes(w)));
  L.sort((a,b)=>b.used-a.used||a.code.localeCompare(b.code));
  const fo=[["on","Đang dùng"],["combo","Đang nằm trong combo"]].concat(C.g?[["nogv","Chưa có giá vốn"]]:[],[["nokpp","Hàng hóa / quà chưa có mã bán"],["kpwait","Mã bán chờ duyệt"],["off","Ngừng dùng"]]);
  const bar=`<div class="filters"><select id="spc-pf">${opt(fo,SPCB.pf)}</select><input id="spc-pq" placeholder="Tìm mã, tên…" value="${esc(SPCB.pq)}" style="max-width:240px"><span class="hint">${nf(L.length)} mã</span></div>`;
  /* Web vận hành: chỉ xem + thêm sản phẩm (không giá). Sửa sản phẩm, giá vốn ở web Quản trị (CEO 11/12). */
  if(APP_MODE!=="admin")return SPL_CSS+`<section class="card flush"><div class="card-h pad">${bar}<button class="btn pri" data-spadd="1">+ Thêm sản phẩm</button></div>${spcProdLite(C,L)}${L.length>400?`<p class="hint pad">Đang hiện 400 / ${nf(L.length)}. Gõ vào ô tìm để thu hẹp.</p>`:""}</section>`;
  return `<section class="card flush"><div class="card-h pad"><div class="filters"><select id="spc-pf">${opt(fo,SPCB.pf)}</select><input id="spc-pq" placeholder="Tìm mã, tên…" value="${esc(SPCB.pq)}" style="max-width:240px"><span class="hint">${nf(L.length)} mã</span></div>
    ${SPCB.can?`<button class="btn pri" data-spadd="1">+ Thêm sản phẩm</button>`:""}</div>
   ${spcKpBanner()}<p class="hint pad" style="padding-top:0">Sản phẩm gốc = mã kho/MISA (thành phẩm, hàng hóa, quà). Một mã dùng chung cho kho, Kênh phân phối và combo các sàn.${C.g?" Giá vốn lấy ở Giá vốn SKU, chưa có thì lấy giá nhập kho bình quân.":""}</p>
   ${tbl(["Mã kho / MISA","Tên","ĐVT","Loại","Mã bán Kênh phân phối"].concat(C.g?["Giá vốn"]:[],["Trong combo",""]),L.slice(0,400).map(p=>`<tr${p.active?"":' style="opacity:.55"'}><td class="mono"><b>${esc(p.code)}</b></td><td>${esc(p.name)}${p.active?"":" <small class='hint'>(ngừng dùng)</small>"}</td><td>${esc(p.unit)}</td><td>${p.cls==="TP"?"Thành phẩm":"Hàng hóa / quà"}</td><td>${spcKpCell(p)}</td>
     ${C.g?`<td class="n">${SPCB.can&&p.active?`<input class="spp-gvi n" inputmode="numeric" data-c="${esc(p.code)}" data-n="${esc(p.name)}" value="${p.gv&&/^Giá vốn SKU/.test(p.gv.src)?Math.round(p.gv.u):""}" placeholder="${p.gv?nf(p.gv.u):"chưa có"}" style="width:110px${p.gv?"":";border-color:#f79009"}">`:p.gv?nf(p.gv.u)+"đ":pill("chưa có","amb")}${p.gv?`<br><small style="color:#667085;font-weight:400">${esc(p.gv.src)}</small>`:""}</td>`:""}<td class="n">${p.used||""}</td><td>${SPCB.can?`<button class="btn sm" data-spp="${esc(p.code)}">Sửa</button>`:""}</td></tr>`))}
   ${L.length>400?`<p class="hint pad">Đang hiện 400 / ${nf(L.length)}. Gõ vào ô tìm để thu hẹp.</p>`:""}</section>`;
}
function spcUnView(){
  const L=SPCB.un||[];
  return `<section class="card flush"><p class="hint pad">Mã trên đơn sàn mà web <b>chưa biết gồm những sản phẩm gì</b>. Bấm <b>Nhập combo</b> ở từng dòng để khai. <button type="button" class="spinfo" id="spun-hd" title="Hướng dẫn">ⓘ Hướng dẫn</button></p>
   ${tbl(["Kênh","Mã trên đơn","Tên trên sàn","Đơn","Ngày",""],L.map((u,i)=>`<tr><td>${SPC_CHN(u.channel)}<br>${(u.shops||[]).map(spcShop).join("")}</td><td><b class="mono">${esc(u.sku)}</b>${u.variant?`<br><small class="hint">${esc(u.variant)}</small>`:""}</td><td><small>${esc(String(u.name||"").slice(0,90))}</small></td><td class="n">${nf(u.orders)}</td>
     <td>${spcDd(u.first_day)}${u.last_day!==u.first_day?"–"+spcDd(u.last_day):""}<br>${pill("chưa tính giá vốn","amb")}</td><td>${SPCB.can?`<button class="btn sm pri" data-spun="${i}">Nhập combo</button>`:""}</td></tr>`))}
   </section>`;
}
function spcBind(m,C){
  const keep=(id,f)=>{const e=$(id);if(!e)return;e.oninput=()=>{f(e.value);const p=e.selectionStart;renderMain();const x=$(id);if(x){x.focus();x.setSelectionRange(p,p)}}};
  keep("#spc-q",v=>SPCB.q=v);keep("#spc-pq",v=>SPCB.pq=v);
  const ch=(id,f)=>{const e=$(id);if(e)e.onchange=()=>{f(e.value);renderMain()}};
  ch("#spc-f",v=>SPCB.f=v);ch("#spc-shop",v=>SPCB.shop=v);ch("#spc-pf",v=>SPCB.pf=v);
  m.querySelectorAll("[data-spbpk]").forEach(b=>b.onclick=()=>spbPkLoad());
  m.querySelectorAll("[data-spcftto]").forEach(b=>b.onclick=()=>{if(typeof spcfTtOpen==="function")spcfTtOpen(b.dataset.spcftto)});
  m.querySelectorAll("[data-spbf]").forEach(b=>b.onclick=()=>{SPCB.bpf=b.dataset.spbf;renderMain()});keep("#spb-q",v=>SPCB.bq=v);
  m.querySelectorAll("[data-spch]").forEach(b=>b.onclick=()=>{SPCB.ch=b.dataset.spch;SPCB.shop="";renderMain()});
  m.querySelectorAll("[data-spl]").forEach(r=>r.onclick=()=>{const c=C.combos.find(x=>x.key===r.dataset.spl);if(c)splComboOpen(c,C)});
  m.querySelectorAll("[data-splp]").forEach(r=>r.onclick=()=>splProdOpen(r.dataset.splp,C));
  m.querySelectorAll("[data-sped]").forEach(b=>b.onclick=()=>{const c=C.combos.find(x=>x.key===b.dataset.sped);if(c)spcbEdit(c)});
  m.querySelectorAll("[data-spun]").forEach(b=>b.onclick=()=>spcbEdit(null,SPCB.un[+b.dataset.spun]));
  {const hd=m.querySelector("#spun-hd");if(hd)hd.onclick=spcUnHuongDan}
  m.querySelectorAll("[data-spnew]").forEach(b=>b.onclick=()=>spcbEdit(null,null));
  m.querySelectorAll("[data-spadd]").forEach(b=>b.onclick=()=>spcProd(null));
  m.querySelectorAll("[data-spp]").forEach(b=>b.onclick=()=>spcProd(SPCB.prods.find(p=>p.code===b.dataset.spp)));
  m.querySelectorAll("[data-kpnew]").forEach(b=>b.onclick=()=>spcKppNew(b.dataset.kpnew));
  m.querySelectorAll("[data-kpbulk]").forEach(b=>b.onclick=()=>spcKppBulk());
  m.querySelectorAll("[data-kppend]").forEach(b=>b.onclick=()=>spcKppPending());
  m.querySelectorAll("[data-kpok]").forEach(b=>b.onclick=async()=>{if(!confirm("Duyệt mã bán "+b.dataset.sku+"? (Muốn sửa mã thì bấm Duyệt mã ở dòng thông báo phía trên.)"))return;b.disabled=true;try{await spcApi("/kpp-code/approve",{method:"POST",body:JSON.stringify({product_id:b.dataset.kpok})});toast("Đã duyệt mã bán "+b.dataset.sku);spcLoad(true)}catch(e){toast(e.message);b.disabled=false}});
  m.querySelectorAll(".spp-gvi").forEach(x=>spcGvInput(x,renderMain));
  /* Sửa ngay trong bảng combo: lần sửa đầu chép combo ra nháp. */
  const cOf=k=>C.combos.find(x=>x.key===k),dr=c=>SPCB.dr[c.key]||(SPCB.dr[c.key]=c.parts.map(p=>({...p})));
  m.querySelectorAll(".spi-q").forEach(x=>x.onchange=()=>{const c=cOf(x.dataset.k);if(!c)return;dr(c)[+x.dataset.j].qty=+String(x.value).replace(",",".")||0;renderMain()});
  m.querySelectorAll(".spi-k").forEach(x=>x.onchange=()=>{const c=cOf(x.dataset.k);if(!c)return;dr(c)[+x.dataset.j].kind=x.value;renderMain()});
  if(typeof khoLoad==="function")khoLoad();
  m.querySelectorAll(".spi-c").forEach(x=>{const set=it=>{const c=cOf(x.dataset.k);if(!c||!it)return;const p=dr(c)[+x.dataset.j];p.code=it.code;p.label=it.code+" - "+it.name;if(p.kind==="skip")p.kind="sp";renderMain()};
    if(typeof khoPick==="function"&&typeof KHO!=="undefined"&&KHO.items&&KHO.items.size)khoPick(x,null,set);
    x.onchange=()=>{const it=SPCB.items.get(spcLow(x.value.split(" - ")[0]));if(it)set(it)}});
  m.querySelectorAll("[data-sprm2]").forEach(b=>b.onclick=()=>{const c=cOf(b.dataset.sprm2);if(!c)return;dr(c).splice(+b.dataset.j,1);renderMain()});
  m.querySelectorAll("[data-spadd3]").forEach(a=>a.onclick=e=>{e.preventDefault();const c=cOf(a.dataset.spadd3);if(!c)return;dr(c).push({code:"",label:"",qty:1,kind:"gift"});renderMain()});
  m.querySelectorAll("[data-spun2]").forEach(b=>b.onclick=()=>{delete SPCB.dr[b.dataset.spun2];renderMain()});
  m.querySelectorAll("[data-spsv]").forEach(b=>b.onclick=()=>{const c=cOf(b.dataset.spsv);if(c){b.disabled=true;spcSaveInline(c,SPCB.dr[c.key]||c.parts,"Đã lưu")}});
  m.querySelectorAll("[data-spok]").forEach(b=>b.onclick=()=>{const c=cOf(b.dataset.spok);if(c){b.disabled=true;spcSaveInline(c,c.parts,"Đã xác nhận")}});
}
/* ---------- Ô sửa combo (ngăn kéo bên phải) ---------- */
function spcbEdit(c,fromUn){
  const v=c?c.cur:null;
  SPCB.ed={c,fromUn,ch:c?c.ch:fromUn?fromUn.channel:SPCB.ch,sku:c?c.sku:fromUn?fromUn.sku:"",variant:c?c.variant:fromUn?fromUn.variant:"",from:v?v.from:"",
    parts:v?v.parts.map(p=>({...p})):[{label:"",code:"",qty:1,kind:"sp"}],shops:c?c.shops:fromUn?fromUn.shops||[]:[]};
  SPCB.hist=null;spcEdDraw();
  if(c)spcApi(`/history?channel=${c.ch}&sku=${encodeURIComponent(c.sku)}`).then(r=>{SPCB.hist=r;if(SPCB.ed&&SPCB.ed.c===c)spcEdDraw()}).catch(()=>{SPCB.hist=[]});
}
function spcEdRead(){
  const E=SPCB.ed;if(!E)return;
  document.querySelectorAll("#drawerIn .spc-row").forEach(r=>{const p=E.parts[+r.dataset.i];if(!p)return;const v=r.querySelector(".spc-pc").value.trim(),it=SPCB.items.get(spcLow(spcCode(v)));
    p.code=it?it.code:spcCode(v);p.label=it?it.code+" - "+it.name:v;p.qty=+String(r.querySelector(".spc-pq").value).replace(",",".")||0;const k=r.querySelector(".spc-pk");if(k)p.kind=k.value});
  ["sku","variant"].forEach(k=>{const e=$("#spc-e-"+k);if(e)E[k]=e.value.trim()});const ch=$("#spc-e-ch");if(ch)E.ch=ch.value;
}
function spcEdDraw(){
  const E=SPCB.ed,c=E.c,can=SPCB.can,g=spcSeeCost()?spcGvMap((D()&&D().skus)||[],SPCB.cost,spcKy()):null;
  const nm=code=>{const it=SPCB.items.get(spcLow(code));return it?it.name:""};
  const row=(p,i)=>{const gv=g&&g[spcLow(p.code)];return `<tr class="spc-row" data-i="${i}"><td><input class="spc-pc mono" value="${esc(p.kind==="skip"?"":p.code)}" placeholder="Gõ mã hoặc tên" style="width:140px" ${can?"":"disabled"}></td><td>${esc(nm(p.code)||(p.code?"chưa có mã kho":""))}</td>
    <td><select class="spc-pk" style="min-width:110px" ${can?"":"disabled"}>${opt(SPC_KOPT,p.kind)}</select></td><td><input class="spc-pq n" type="number" min="0" step="any" value="${p.qty}" style="width:60px" ${can?"":"disabled"}></td>${g?`<td class="n">${p.kind==="skip"?"":gv?nf(gv.u*p.qty):SPCB.can&&p.code&&SPCB.items.has(spcLow(p.code))?`<input class="spp-gvi n" inputmode="numeric" data-c="${esc(p.code)}" data-n="${esc(nm(p.code))}" placeholder="giá 1 ${esc((SPCB.items.get(spcLow(p.code))||{}).unit||"cái")}" title="Điền giá vốn 1 đơn vị, Enter để lưu" style="width:100px${p.kind==="pack"?"":";border-color:#f79009"}">`:p.kind==="pack"?"—":"<small class=t-amb>chưa có giá</small>"}</td>`:""}<td>${can?`<button class="btn sm" data-sprm="${i}" title="Bỏ dòng">✕</button>`:""}</td></tr>`};
  const x=g?spcCost(E.parts.filter(p=>p.code||p.kind==="skip"),g):null;
  const H2=SPCB.hist;const lb={KHO_ONLINE_MAP:"Lưu",KHO_ONLINE_MAP_SWAP:"Đổi mã",KHO_ONLINE_MAP_CONFIRM:"Xác nhận",KHO_ONLINE_MAP_VERSION:"Bản mới theo ngày",KHO_ONLINE_MAP_CLONE:"Sao chép",SP_COMBO_ADD:"Thêm",SP_COMBO_SAVE:"Sửa",SP_COMBO_STOP:"Ngừng dùng",SP_COMBO_RESUME:"Dùng lại"};
  const hs=h=>{let a={};try{a=JSON.parse(h.after_json||"{}")}catch(e){}const ps=a.parts?a.parts.map(x=>(x[1]!=1?x[1]+"×":"")+spcCode(x[0])).join(", "):a.item_label?(a.qty!=1?a.qty+"×":"")+spcCode(a.item_label):"";
    return `<div style="padding:5px 0;border-bottom:1px solid var(--line,#eee)"><b>${esc(spcAt(h.created_at))}</b> · ${esc(h.by_name||"")} · ${lb[h.action]||esc(h.action)}${a.from_day?" (từ "+spcDd(a.from_day)+")":""}${a.off_from?" từ "+spcDd(a.off_from):""}${ps?": "+esc(ps):""}</div>`};
  openDrawerHTML(`<h2>${c?(can?"Sửa combo":"Combo"):"Thêm combo"} · ${SPC_CHN(E.ch)}</h2>
   ${E.fromUn?`<div class="note amb">${E.fromUn.ttId?"Combo TikTok mới do team TikTok khai, kế toán khai quy đổi.":"Mã mới từ đơn: "+nf(E.fromUn.orders)+" đơn kho đã xuất, đang chờ tính giá vốn."}</div>
     <div class="spc-ten"><div class="hint">Sản phẩm khách mua trên sàn</div><div class="t">${esc(E.fromUn.name||"(sàn không ghi tên)")}</div>${E.fromUn.variant?`<div>Phân loại: <b>${esc(E.fromUn.variant)}</b></div>`:""}<div class="hint" style="margin-top:4px">Dựa vào tên và phân loại này để chọn sản phẩm trong kho ở bảng "Combo gồm" bên dưới.</div></div>`:""}
   ${c&&c.flag?`<div class="note amb">❓ Cần kế toán xác nhận: ${esc(c.flag)}</div>`:""}
   <div class="filters"><label class="inl">Kênh <select id="spc-e-ch" ${c||E.fromUn?"disabled":""}>${opt(SPC_CH,E.ch)}</select></label></div>
   <div class="filters"><label class="inl">Mã trên sàn <input id="spc-e-sku" value="${esc(E.sku)}" ${c||E.fromUn?"readonly":""}></label><label class="inl">Phân loại <input id="spc-e-variant" value="${esc(E.variant)}" placeholder="trống = mọi phân loại" ${c||E.fromUn?"readonly":""}></label></div>
   ${E.shops.length?`<p class="hint">Đang bán ở: ${E.shops.map(spcShop).join("")}</p>`:""}
   ${c&&c.versions.length>1?`<p class="hint">Combo có ${c.versions.length} bản theo ngày: ${c.versions.map(v=>v.from?"từ "+spcDd(v.from):"từ đầu").join(", ")}. Đang sửa bản ${E.from?"từ "+spcDd(E.from):"từ đầu"}.</p>`:""}
   <h3 style="margin:14px 0 6px">Combo gồm</h3>${tbl(["Mã kho","Tên sản phẩm","Loại","SL"].concat(g?["Giá vốn"]:[],[""]),E.parts.map(row))}${can?`<a href="#" data-spadd2="sp">+ thêm món</a> <small class="hint">Loại: sản phẩm · quà tặng (tính giá vốn, kho xuất kèm) · bao bì (hộp, thùng) · bỏ qua (không trừ kho)</small>`:""}
   ${E.parts.some(p=>p.kind==="skip")?`<p class="hint">Có dòng "Bỏ qua": mã này không trừ kho.</p>`:""}
   ${g?`<div class="note" style="margin-top:12px">Giá vốn 1 combo (sản phẩm + quà): <b>${x.u==null?"chưa tính được — thiếu giá "+esc(x.miss.join(", ")):nf(x.u)+"đ"}</b></div>`:""}
   ${can&&c?`<h3 style="margin:14px 0 6px">Áp dụng</h3><label class="inl"><input type="radio" name="spc-ap" value="" checked style="width:auto"> Sửa cho mọi ngày của bản này (nhập sai)</label><br>
     <label class="inl"><input type="radio" name="spc-ap" value="d" style="width:auto"> Shop đổi combo từ ngày <input type="date" id="spc-e-from" value="${spcToday()}"> — các ngày trước giữ cách cũ</label>`:""}
   ${can?`<div class="filters" style="margin-top:14px"><button class="btn pri" id="spc-save">Lưu</button>${c?(c.active?`<button class="btn" id="spc-stop" style="margin-left:auto">Ngừng dùng combo</button>`:`<button class="btn" id="spc-resume" style="margin-left:auto">Dùng lại</button>`):""}</div>`:""}
   ${c?`<h3 style="margin:16px 0 6px">Lịch sử sửa</h3><div style="max-height:220px;overflow:auto;font-size:13px">${H2==null?`<p class="hint">Đang tải…</p>`:H2.length?H2.map(hs).join(""):`<p class="hint">Chưa có lần sửa nào được ghi.</p>`}</div>`:""}`);
  const dr=$("#drawerIn");
  dr.querySelectorAll("[data-sprm]").forEach(b=>b.onclick=()=>{spcEdRead();E.parts.splice(+b.dataset.sprm,1);spcEdDraw()});
  dr.querySelectorAll("[data-spadd2]").forEach(b=>b.onclick=e=>{e.preventDefault();spcEdRead();E.parts.push({label:"",code:"",qty:1,kind:b.dataset.spadd2});spcEdDraw()});
  if($("#spc-save"))$("#spc-save").onclick=spcSave;
  if($("#spc-stop"))$("#spc-stop").onclick=async()=>{const d=prompt("Ngừng dùng combo "+c.sku+" từ ngày (YYYY-MM-DD). Đơn trước ngày này giữ cách tính cũ; đơn từ ngày này sẽ vào Mã chưa quy đổi.",spcToday());if(!d)return;
    try{const r=await spcApi("/combo/stop",{method:"POST",body:JSON.stringify({channel:c.ch,sku:c.sku,variant:c.variant,off_from:d.trim()})});closeDrawer();toast("Đã ngừng dùng "+c.sku+(r.recomputed_days?" · tính lại "+r.recomputed_days+" ngày":""));spcLoad(true)}catch(e){toast(e.message)}};
  if($("#spc-resume"))$("#spc-resume").onclick=async()=>{try{const r=await spcApi("/combo/stop",{method:"POST",body:JSON.stringify({channel:c.ch,sku:c.sku,variant:c.variant,off_from:""})});closeDrawer();toast("Đã dùng lại "+c.sku+(r.recomputed_days?" · tính lại "+r.recomputed_days+" ngày":""));spcLoad(true)}catch(e){toast(e.message)}};
  dr.querySelectorAll(".spc-pc,.spc-pq,.spc-pk").forEach(i=>i.onchange=()=>{spcEdRead();spcEdDraw()});
  dr.querySelectorAll(".spp-gvi").forEach(x=>spcGvInput(x,()=>{spcEdRead();spcEdDraw();renderMain()}));
  if(typeof khoPick==="function"&&typeof KHO!=="undefined"&&KHO.items&&KHO.items.size)dr.querySelectorAll(".spc-pc").forEach(i=>khoPick(i,null,it=>{i.value=it.code;spcEdRead();spcEdDraw()}));
}
async function spcSave(){
  spcEdRead();const E=SPCB.ed,c=E.c;
  const parts=E.parts.filter(p=>(p.code||p.kind==="skip")&&p.qty>0);
  if(!E.sku){toast("Cần mã trên sàn");return}
  if(!parts.some(p=>p.kind==="sp"||p.kind==="skip")){toast("Combo cần ít nhất 1 sản phẩm");return}
  const bad=parts.find(p=>p.kind!=="skip"&&!SPCB.items.has(spcLow(p.code)));if(bad){toast(`"${bad.label}" chưa có trong Sản phẩm gốc. Thêm sản phẩm gốc trước.`);return}
  const ap=document.querySelector("input[name=spc-ap]:checked"),nf2=ap&&ap.value?($("#spc-e-from")||{}).value:"";
  if(ap&&ap.value&&!nf2){toast("Chọn ngày áp dụng");return}
  const b=$("#spc-save");if(b)b.disabled=true;
  try{const r=await spcApi("/combo",{method:"PUT",body:JSON.stringify({channel:E.ch,sku:E.sku,variant:E.variant,from_day:nf2||E.from,parts:parts.map(p=>({item_label:p.kind==="skip"?"BỎ QUA":p.code,qty:p.qty,kind:p.kind}))})});
    if(E.fromUn&&E.fromUn.ttId&&typeof spcfTtDone==="function")spcfTtDone(E.fromUn.ttId);
    closeDrawer();toast(`Đã lưu ${E.sku}`+(r.recomputed_days?` · tính lại phiếu xuất ${r.recomputed_days} ngày (${nf(r.orders)} đơn)`:"")+(r.unmapped_left?` · còn ${r.unmapped_left} mã chưa quy đổi`:""));SPCB.at=0;spcLoad(true)}
  catch(e){toast(e.message);if(b)b.disabled=false}
}
/* Ô điền nhanh giá vốn (bảng Sản phẩm gốc, ô "chưa có giá" trong combo): Enter hoặc bấm ra ngoài là lưu, có lưu vết. */
function spcGvInput(x,after){x.onkeydown=e=>{if(e.key==="Enter")x.blur()};x.onchange=()=>{const v=+String(x.value).replace(/[^0-9]/g,"");if(!(v>0)){toast("Giá vốn phải lớn hơn 0");return}
  /* Hỏi lại trước khi lưu (CEO 11/12: ô này từng lưu nhầm giá vốn ARILA2KG 1.434.324đ khi đang lập combo). */
  if(!confirm("Lưu giá vốn "+x.dataset.c+(x.dataset.n?" ("+x.dataset.n+")":"")+" = "+nf(v)+"đ cho tháng "+spcKy().slice(5)+"/"+spcKy().slice(0,4)+"?\n\nGiá này dùng cho mọi combo và báo cáo lãi lỗ của sản phẩm.")){x.value=x.defaultValue;return}
  if(spcSetGv(x.dataset.c,x.dataset.n,v)){toast("Đã lưu giá vốn "+x.dataset.c+": "+nf(v)+"đ (tháng "+spcKy().slice(5)+")");after()}}}
/* ---------- Sản phẩm gốc: thêm một bước / sửa ---------- */
/* Ghi giá vốn tháng hiện tại vào Giá vốn SKU (D().skus), như trang Giá vốn SKU. */
function spcSetGv(code,name,v){if(!(v>0)||typeof DB==="undefined")return false;const ky=spcKy();
  /* Lưu vết: giá cũ (đang dùng) → giá mới, ai sửa, lúc nào (nhật ký máy chủ, xem ở Sửa › Lịch sử giá vốn). */
  const g0=spcGvMap((D()&&D().skus)||[],SPCB.cost,ky)[spcLow(code)],old=g0?Math.round(g0.u):null;if(old===Math.round(v))return false;
  /* Ghi lịch sử trước (ai, lúc nào, giá cũ → mới); ghi được lịch sử mới lưu giá (CEO 11/12: phải lưu lịch sử thay đổi). */
  spcApi("/cost-log",{method:"POST",body:JSON.stringify({code,ky,old,new:Math.round(v)})}).then(()=>{
    DB.mutate(ME.name,"giá vốn "+code+" tháng "+ky,dt=>{dt.skus=dt.skus||[];let s=dt.skus.find(x=>spcLow(x.ma)===spcLow(code));if(!s){s={ma:code,ten:name,k:typeof guessSku==="function"?guessSku(name)||"KHAC":"KHAC",qc:"",giaVon:{},giaBan:0,active:true};dt.skus.push(s)}s.giaVon=s.giaVon||{};s.giaVon[ky]=Math.round(v)});
    if(typeof renderMain==="function")renderMain()}).catch(e=>toast("Chưa lưu giá vốn "+code+" vì không ghi được lịch sử: "+e.message));return true}
function spcProd(p){
  const g=spcSeeCost()?spcGvMap((D()&&D().skus)||[],SPCB.cost,spcKy()):null,gv=p&&g&&g[spcLow(p.code)];
  const crm=p?SPCB.khomap.filter(k=>spcLow(k.misa_code)===spcLow(p.code)).map(k=>k.crm_sku):[];
  openDrawerHTML(`<h2>${p?"Sửa sản phẩm gốc":"Thêm sản phẩm — một bước"}</h2>
   <div class="filters"><label class="inl" style="flex:1">Tên sản phẩm <input id="spp-n" value="${esc(p?p.name:"")}" placeholder="Ví dụ: Nước lau sàn Ailla 1L hương Quế" style="width:100%"></label></div>
   <div class="filters"><label class="inl">Đơn vị <input id="spp-u" value="${esc(p?p.unit:"Chai")}" style="width:100px"></label>
    ${p?"":`<label class="inl">Loại <select id="spp-c">${opt([["TP","Thành phẩm"],["HH","Hàng hóa / quà"]],"TP")}</select></label>`}
    <label class="inl">Mã kho / MISA <input id="spp-code" class="mono" value="${esc(p?p.code:"")}" ${p?"readonly":""} placeholder="web tự gợi ý từ tên"></label>
    ${g?`<label class="inl">Giá vốn tháng ${spcKy().slice(5)}/${spcKy().slice(0,4)} (đ) <input id="spp-gv" inputmode="numeric" value="${gv?Math.round(gv.u):""}" style="width:130px"></label>`:""}</div>
   ${p?`<p class="hint">Mã kho không đổi được (đã có phiếu kho, MISA dùng). Mã bán Kênh phân phối: ${crm.map(esc).join(", ")||"chưa có"}.${gv?" Giá vốn đang dùng: "+nf(gv.u)+"đ ("+esc(gv.src)+").":""}</p>`
     :`${SPCB.can?`<label class="inl"><input type="checkbox" id="spp-kpp" checked style="width:auto"> Bán cho Kênh phân phối (tạo mã bán cùng mã và nối mã kho)</label>`:""}
       <div class="note" style="margin-top:8px">Bấm Lưu là web tự: tạo mã kho/MISA${SPCB.can?" · tạo mã bán Kênh phân phối cùng mã · nối mã bán ↔ mã kho (hệ số 1)":""}${g?" · ghi giá vốn vào Giá vốn SKU":""}. Giá bán 8 cấp vẫn đặt ở Bảng giá.</div>`}
   ${p?`<h3 style="margin:16px 0 6px">Lịch sử giá vốn và sửa sản phẩm</h3><div id="spp-hist" style="max-height:220px;overflow:auto;font-size:13px"><p class="hint">Đang tải…</p></div>`:""}
   <div class="filters" style="margin-top:14px"><button class="btn pri" id="spp-save">Lưu</button>${p?(p.active?`<button class="btn" id="spp-off" style="margin-left:auto">Ngừng dùng</button>`:`<button class="btn" id="spp-on" style="margin-left:auto">Dùng lại</button>`):""}</div>`);
  if(p)spcApi("/cost-history?code="+encodeURIComponent(p.code)).then(L=>{const el=$("#spp-hist");if(!el)return;const t=x=>String(x||"");
    el.innerHTML=L.length?L.map(h=>{let a={},b={};try{a=JSON.parse(h.after_json||"{}");b=JSON.parse(h.before_json||"{}")}catch(e){}const at=t(h.created_at);
      const what=h.action==="SP_GIA_VON"?`giá vốn tháng ${esc(t(a.ky).slice(5))}/${esc(t(a.ky).slice(0,4))}: ${b.gia?nf(b.gia)+"đ → ":""}<b>${nf(a.gia)}đ</b>`:h.action==="SP_PRODUCT_ADD"?"tạo sản phẩm":"sửa "+[a.name!==b.name?"tên":"",a.unit!==b.unit?"đơn vị":"",a.active!==b.active?(a.active?"dùng lại":"ngừng dùng"):""].filter(Boolean).join(", ");
      return `<div style="padding:5px 0;border-bottom:1px solid var(--line,#eee)"><b>${esc(spcAt(at))}</b> · ${esc(h.by_name||"")} · ${what}</div>`}).join(""):`<p class="hint">Chưa có lần sửa nào được ghi (giá nhập trước 28/10 ở trang Giá vốn SKU chưa có lịch sử).</p>`}).catch(()=>{});
  if(!p){const n=$("#spp-n"),cd=$("#spp-code");n.oninput=()=>{if(!cd.dataset.t)cd.value=spcSuggestCode(n.value)};cd.oninput=()=>{cd.dataset.t=1}}
  const setGv=spcSetGv;
  $("#spp-save").onclick=async()=>{const name=$("#spp-n").value.trim(),unit=$("#spp-u").value.trim(),v=$("#spp-gv")?+String($("#spp-gv").value).replace(/[^0-9]/g,""):0;
    if(!name){toast("Cần tên sản phẩm");return}
    try{
      if(p){await spcApi("/products/"+encodeURIComponent(p.code),{method:"PATCH",body:JSON.stringify({name,unit})});if(v&&(!gv||Math.round(gv.u)!==Math.round(v)))setGv(p.code,name,v);toast("Đã lưu "+p.code)}
      else{const code=$("#spp-code").value.trim();if(!code){toast("Cần mã kho");return}
        const r=await spcApi("/products",{method:"POST",body:JSON.stringify({code,name,unit,cls:$("#spp-c").value,kpp:!!($("#spp-kpp")&&$("#spp-kpp").checked)})});
        setGv(r.code,name,v);toast("Đã tạo "+r.code+": mã kho"+(r.product_id?", mã bán Kênh phân phối, nối mã":"")+(v>0?", giá vốn":""));SPCB.pq=r.code;SPCB.pf="on"}
      closeDrawer();if(typeof KHO!=="undefined")KHO.cat=null;spcLoad(true)}catch(e){toast(e.message)}};
  const act=a=>async()=>{if(!a&&!confirm(p.code+" sẽ không chọn được cho combo mới; combo cũ vẫn tính. Ngừng dùng?"))return;
    try{await spcApi("/products/"+encodeURIComponent(p.code),{method:"PATCH",body:JSON.stringify({active:a})});closeDrawer();toast(a?"Đã dùng lại "+p.code:"Đã ngừng dùng "+p.code);spcLoad(true)}catch(e){toast(e.message)}};
  if($("#spp-off"))$("#spp-off").onclick=act(false);if($("#spp-on"))$("#spp-on").onclick=act(true);
}
/* ---------- Vận hành › Kho: combo gồm gì để soạn hàng (chỉ xem, không giá) ---------- */
function pKhoCombo(m){
  const T="Combo soạn hàng",S="Gõ mã trên đơn sàn để xem combo gồm những gì. Kế toán nhập và sửa combo ở web quản trị.";
  spcLoad();
  if(SPCB.err){m.innerHTML=H(T,S)+`<div class="note red">${esc(SPCB.err)}</div>`;return}
  if(!SPCB.rows){m.innerHTML=H(T,S)+`<p class="hint pad">Đang tải…</p>`;return}
  const all=spcGroup(SPCB.rows,SPCB.sales,spcToday()).filter(c=>c.active),fold=typeof kfold==="function"?kfold:spcLow,q=fold(SPCB.kq||"").trim();
  const L=(q?all.filter(c=>q.split(/\s+/).every(w=>fold(c.sku+" "+c.variant+" "+c.parts.map(p=>p.label).join(" ")).includes(w))):all.slice().sort((a,b)=>b.orders-a.orders)).slice(0,40);
  const nm=p=>{const it=SPCB.items.get(spcLow(p.code));return it?it.name:p.label};
  m.innerHTML=H(T,S)+`<section class="card"><input id="spk-q" placeholder="Gõ mã trên phiếu / đơn sàn, ví dụ RC800C, 2TL" value="${esc(SPCB.kq)}" style="width:100%">
   <p class="hint">${q?nf(L.length)+" combo khớp":"Combo bán nhiều nhất"} · ${nf(all.length)} combo đang dùng · ${nf((SPCB.un||[]).length)} mã mới đang chờ kế toán nhập (kho vẫn xuất bình thường).</p></section>
   ${L.map(c=>`<section class="card"><div class="card-h"><h2 class="mono">${esc(c.sku)}${c.variant?` <small class="hint">· ${esc(c.variant)}</small>`:""}</h2><span class="hint">${SPC_CHN(c.ch)}</span></div>
     ${c.parts.filter(p=>p.kind!=="skip").map(p=>`<div style="padding:4px 0">☐ <b>${p.qty}</b> × ${esc(nm(p))} <small class="hint mono">${esc(p.code)}</small>${p.kind==="gift"?" "+pill("quà tặng","vio"):p.kind==="pack"?" "+pill("bao bì","gry"):""}</div>`).join("")||`<p class="hint">Mã này không trừ kho.</p>`}</section>`).join("")||`<p class="hint pad">Không thấy combo này. Báo kế toán nhập ở web quản trị.</p>`}`;
  const e=$("#spk-q");e.oninput=()=>{SPCB.kq=e.value;const p=e.selectionStart;renderMain();const x=$("#spk-q");if(x){x.focus();x.setSelectionRange(p,p)}};
}
/* ---------- Mã bán Kênh phân phối cho hàng hóa / quà (chị Hoa giao 05/11) ----------
   Hàng hóa / quà chưa có mã bán: web đề xuất mã QUA-<mã kho>; Trưởng phòng / CEO bấm Duyệt là có mã ngay (một mã hoặc cả loạt).
   Sale chọn quà chưa có mã khi lên đơn thì web tạo mã chờ duyệt: hiện hộp duyệt khi Trưởng phòng mở trang, và ở Phê duyệt. */
const spcKpCell=p=>{
  if(p.crmRows.length)return p.crmRows.map(k=>`<span class="mono">${esc(k.crm_sku)}</span>${k.code_status==="CHO_DUYET"?` ${pill("chờ duyệt mã","amb")}${SPCB.canCode&&k.product_id?` <button class="btn sm pri" data-kpok="${esc(k.product_id)}" data-sku="${esc(k.crm_sku)}">Duyệt</button>`:""}`:""}`).join("<br>");
  if(p.cls==="HH"&&p.active&&(SPCB.canCode||SPCB.can))return `<button class="btn sm" data-kpnew="${esc(p.code)}" title="Web đề xuất mã, ${SPCB.canCode?"duyệt luôn":"Trưởng phòng duyệt"}">+ Tạo mã bán</button>`;
  return "—";
};
function spcKpBanner(){
  if(!SPCB.canCode&&!SPCB.can)return "";
  const miss=SPCB.prods.filter(p=>p.cls==="HH"&&p.active&&!SPCB.khomap.some(k=>spcLow(k.misa_code)===spcLow(p.code))),pend=SPCB.kpPend||[];
  if(!miss.length&&!pend.length)return "";
  return `<div class="note amb" style="margin:0 0 10px">${miss.length?`<b>${nf(miss.length)} hàng hóa / quà chưa có mã bán Kênh phân phối</b> (sale vẫn bán được: chọn khi lên đơn là web tự tạo mã, nhập giá bán như mã khác). `:""}${miss.length&&SPCB.canCode?`<button class="btn sm pri" data-kpbulk="1">Tạo mã cho cả ${nf(miss.length)} mã</button> `:""}${pend.length?`<b>${nf(pend.length)} mã bán do sale tạo khi lên đơn đang chờ duyệt.</b> ${SPCB.canCode?`<button class="btn sm pri" data-kppend="1">Duyệt mã</button>`:"Trưởng phòng duyệt mã."}`:""}</div>`;
}
async function spcKppNew(code){
  const it=SPCB.prods.find(p=>p.code===code);let sku="";
  try{sku=(await spcApi("/kpp-code/suggest?code="+encodeURIComponent(code))).sku}catch(e){toast(e.message);return}
  openDrawerHTML(`<h2>Tạo mã bán Kênh phân phối</h2>
   <p>Hàng hóa / quà: <b class="mono">${esc(code)}</b> · ${esc(it?it.name:"")}</p>
   <div class="filters"><label class="inl">Mã bán (web đề xuất, sửa được) <input id="kp-sku" class="mono" value="${esc(sku)}" style="width:200px"></label></div>
   <p class="hint">Mã bán nối với mã kho ${esc(code)} (1 = 1): xuất kho, giá vốn, công nợ, báo cáo tính như mọi mã khác. Giá bán: sale nhập tay khi lên đơn, hoặc đặt ở Bảng giá.</p>
   <div class="filters" style="margin-top:12px"><button class="btn pri" id="kp-go">${SPCB.canCode?"Duyệt mã":"Tạo mã (Trưởng phòng duyệt sau)"}</button></div>`);
  $("#kp-go").onclick=async()=>{const b=$("#kp-go");b.disabled=true;
    try{const r=await spcApi("/kpp-code",{method:"POST",body:JSON.stringify({code,sku:$("#kp-sku").value.trim()})});closeDrawer();
      toast((r.code_status==="CHO_DUYET"?"Đã tạo mã "+r.sku+", chờ Trưởng phòng duyệt":"Đã duyệt mã bán "+r.sku)+" cho "+code);spcLoad(true)}
    catch(e){toast(e.message);b.disabled=false}};
}
async function spcKppBulk(){
  const miss=SPCB.prods.filter(p=>p.cls==="HH"&&p.active&&!SPCB.khomap.some(k=>spcLow(k.misa_code)===spcLow(p.code)));
  const sug=c=>(/^QUA-/i.test(c)?c:"QUA-"+c).toUpperCase();
  openDrawerHTML(`<h2>Tạo mã bán cho ${nf(miss.length)} hàng hóa / quà</h2>
   <p class="hint">Web đề xuất mã theo quy ước QUA-<mã kho> (mã kho đã có QUA- thì giữ nguyên; trùng thì thêm số). Muốn đổi mã nào thì bấm "+ Tạo mã bán" ở dòng đó thay vì tạo cả loạt.</p>
   ${tbl(["Mã kho","Tên","Mã bán đề xuất"],miss.slice(0,100).map(p=>`<tr><td class="mono">${esc(p.code)}</td><td>${esc(p.name)}</td><td class="mono">${esc(sug(p.code))}</td></tr>`))}
   ${miss.length>100?`<p class="hint">Mỗi lần duyệt tối đa 100 mã.</p>`:""}
   <div class="filters" style="margin-top:12px"><button class="btn pri" id="kp-bulk">Duyệt ${nf(Math.min(100,miss.length))} mã</button></div>`);
  $("#kp-bulk").onclick=async()=>{const b=$("#kp-bulk");b.disabled=true;
    try{const r=await spcApi("/kpp-code/bulk",{method:"POST",body:JSON.stringify({items:miss.slice(0,100).map(p=>({code:p.code}))})});const bad=r.filter(x=>x.error);
      closeDrawer();toast("Đã duyệt "+(r.length-bad.length)+" mã bán"+(bad.length?" · "+bad.length+" mã chưa tạo được: "+bad.slice(0,3).map(x=>x.code+" ("+x.error+")").join("; "):""));spcLoad(true)}
    catch(e){toast(e.message);b.disabled=false}};
}
/* Hộp duyệt mã sale tạo khi lên đơn (hiện tự động khi Trưởng phòng mở trang; cũng mở từ Phê duyệt). */
function spcKppPending(onDone){
  const L=SPCB.kpPend||[];if(!L.length){toast("Không còn mã bán nào chờ duyệt");return}
  openDrawerHTML(`<h2>Duyệt mã bán Kênh phân phối</h2>
   <p class="hint">Sale chọn hàng hóa / quà chưa có mã khi lên đơn nên web đã tự tạo mã; đơn vẫn chạy bình thường. Giữ mã đề xuất hoặc sửa rồi bấm Duyệt (đơn cũ tự theo mã mới).</p>
   ${tbl(["Mã kho","Tên","Mã bán","Tạo bởi","Đơn",""],L.map((x,i)=>`<tr><td class="mono">${esc(x.kho||"")}</td><td>${esc(x.name)}</td><td><input class="mono kp-s" data-i="${i}" value="${esc(x.sku)}" style="width:170px"></td><td>${esc(x.by_name||"")}<br><small class="hint">${esc(spcAt(x.created_at))}</small></td><td class="n">${nf(x.orders)}</td><td><button class="btn sm pri" data-kpi="${i}">Duyệt</button></td></tr>`))}
   ${L.length>1?`<div class="filters" style="margin-top:12px"><button class="btn pri" id="kp-all">Duyệt cả ${L.length} mã</button></div>`:""}`);
  const dr=$("#drawerIn"),one=async i=>{const x=L[i],v=dr.querySelector(`.kp-s[data-i="${i}"]`).value.trim();await spcApi("/kpp-code/approve",{method:"POST",body:JSON.stringify({product_id:x.id,sku:v})});return v};
  const fin=n=>{closeDrawer();toast("Đã duyệt "+n+" mã bán");spcLoad(true);if(onDone)onDone()};
  dr.querySelectorAll("[data-kpi]").forEach(b=>b.onclick=async()=>{b.disabled=true;try{await one(+b.dataset.kpi);fin(1)}catch(e){toast(e.message);b.disabled=false}});
  if($("#kp-all"))$("#kp-all").onclick=async()=>{let n=0;for(let i=0;i<L.length;i++){try{await one(i);n++}catch(e){toast(L[i].sku+": "+e.message)}}fin(n)};
}
/* Duyệt một mã từ trang Phê duyệt (cùng hộp duyệt). */
async function spcKppFromPd(onDone){try{const r=await spcApi("/kpp-code/pending");SPCB.kpPend=r.rows||[];spcKppPending(onDone)}catch(e){toast(e.message)}}
/* ---------- Combo & giá theo bộ phận (chị Hoa duyệt demo 16/11, C:\Users\ADMIN\Downloads\demo-combo-bo-phan.html) ----------
   Ads dùng danh mục Facebook › Sản phẩm (d.fbCat); CSKH có kho sản phẩm và combo RIÊNG (d.cskhCat, cùng giao diện spdangchay.js, SPC.bpView "CSKH"),
   không chạy ads, vẫn gửi phiếu cho kế toán duyệt như Ads. CSKH = phòng CSKH / B2C (chị Hoa chốt 16/11).
   Khuyến mại các bộ phận: d.kmCat (spcfg.js, Vận hành › Cấu hình › Sản phẩm và combo), thay "giá chương trình" (chị Hoa duyệt 16/11).
   Quản trị › Sản phẩm & combo › tab "Combo các bộ phận": xem tổng, không sửa. */
const SPB_BP={ADS:["Ads (chạy quảng cáo)","blu"],CSKH:["CSKH (không chạy ads)","vio"]};
/* Đồng bộ Pancake (chỉ đọc, chị Hoa duyệt 16/11): so mã sản phẩm web (Facebook › Sản phẩm) với danh sách sản phẩm và giá trên Pancake Facebook.
   Ghi ngược lên Pancake chưa làm: chờ chị duyệt riêng. */
const spbGia=()=>[];
async function spbPkLoad(){SPCB.pkBusy=1;renderMain();try{SPCB.pk=await spcApi("/pancake-products?channel=FACEBOOK");SPCB.pkErr=""}catch(e){SPCB.pkErr=e.message}SPCB.pkBusy=0;renderMain()}
/* Danh sách sản phẩm của bộ phận chọn từ Pancake (chị Hoa 16/11): thêm / bỏ ngay trên bảng Pancake; CSKH đặt giá bán CSKH (dùng khi CSKH tạo đơn).
   Chỉ sửa danh mục trên web (d.fbCat / d.cskhCat); giá trên Pancake giữ nguyên (ghi lên Pancake chờ chị duyệt riêng). */
/* Mã Pancake trùng nhau (vd nhiều sản phẩm mã "1") thì không so theo mã, chỉ theo mã nội bộ Pancake (pkId). */
const spbPkUniq=code=>!!code&&(SPCB.pk&&SPCB.pk.rows||[]).filter(r=>spcLow(r.code)===spcLow(code)).length===1;
/* Giá bán lẻ trên Pancake của một biến thể (theo pkId, hoặc mã nếu mã không trùng); chưa đọc Pancake thì null. */
const spbPkPrice=v=>{const R=SPCB.pk&&SPCB.pk.rows;if(!R)return null;const r=R.find(x=>(v.pkId&&x.id===v.pkId)||(!v.pkId&&spbPkUniq(v.ma)&&spcLow(x.code)===spcLow(v.ma)));return r&&r.price!=null?r.price:null};
const spbPkVar=(id,code)=>{const cu=spbPkUniq(code);for(const p of (typeof spcCat==="function"?spcCat():[]))for(const v of (p.bt||[]))if((id&&v.pkId===id)||(cu&&!v.pkId&&spcLow(v.ma)===spcLow(code)))return {p,v};return null};
function spbPkEditView(bpv){
  const P=SPCB.pk,cs=bpv==="CSKH",ed=typeof spcCanEdit==="function"&&spcCanEdit(),fold=typeof kfold==="function"?kfold:spcLow,q=fold(SPCB.pkq||"").trim();
  const rows=P.rows.filter(r=>!r.hidden).map(r=>({r,lk:spbPkVar(r.id,r.code)})).filter(x=>!q||fold(x.r.code+" "+x.r.name).includes(q)).sort((a,b)=>(b.lk?1:0)-(a.lk?1:0)||a.r.name.localeCompare(b.r.name,"vi"));
  const nIn=P.rows.filter(r=>spbPkVar(r.id,r.code)).length,lbl=cs?"CSKH":"Ads";
  return `<section class="card flush"><div class="card-h pad"><h2>Sản phẩm ${lbl} lấy từ Pancake <small class="hint">${nf(nIn)} / ${nf(P.count)} đang trong danh sách</small></h2><button class="btn" data-spbpk="1" ${SPCB.pkBusy?"disabled":""}>${SPCB.pkBusy?"Đang đọc…":"Đọc lại Pancake"}</button></div>
   <div class="filters pad" style="padding-top:0"><input id="spb-pkq" placeholder="Tìm mã, tên…" value="${esc(SPCB.pkq||"")}" style="max-width:260px">${ed?`<span class="hint">Bấm <b>Thêm</b> để đưa sản phẩm vào danh sách ${lbl}${cs?", sửa ô Giá CSKH là giá hiện khi CSKH tạo đơn":""}. Giá trên Pancake không đổi.</span>`:""}</div>
   ${tbl(["Ảnh","Mã Pancake","Sản phẩm trên Pancake","Giá Pancake"].concat(cs?["Giá CSKH"]:[],["Danh sách "+lbl]),rows.slice(0,300).map(({r,lk})=>`<tr${lk?"":' style="opacity:.75"'}><td>${r.img?`<img src="${esc(r.img)}" loading="lazy" alt="" style="width:34px;height:34px;border-radius:7px;object-fit:cover;border:1px solid var(--line);display:block">`:""}</td><td class="mono">${esc(r.code)}</td><td>${esc(r.name)}${r.variant?" · "+esc(r.variant):""}</td><td class="n">${r.price!=null?nf(r.price):"—"}</td>
     ${cs?`<td class="n">${lk?(ed?`<input class="spb-pkg n" data-pkid="${esc(r.id)}" data-pkcode="${esc(r.code)}" inputmode="numeric" value="${lk.v.gia?Math.round(lk.v.gia):""}" placeholder="${r.price!=null?nf(r.price):"giá"}" style="width:110px">`:(lk.v.gia?nf(lk.v.gia):"—")):""}</td>`:""}
     <td>${lk?`${pill("đang có","grn")}${ed?` <button class="btn sm" data-pkdel="${esc(r.id)}" data-pkcode="${esc(r.code)}">Bỏ</button>`:""}`:(ed?`<button class="btn sm pri" data-pkadd="${esc(r.id)}">+ Thêm</button>`:"—")}</td></tr>`))}
   ${rows.length>300?`<p class="hint pad">Hiện 300 / ${nf(rows.length)}. Gõ để thu hẹp.</p>`:""}</section>`;
}
function spbPkBind(m){
  const q=$("#spb-pkq");if(q)q.oninput=()=>{SPCB.pkq=q.value;const p=q.selectionStart;renderMain();const x=$("#spb-pkq");if(x){x.focus();x.setSelectionRange(p,p)}};
  const row=id=>(SPCB.pk&&SPCB.pk.rows||[]).find(r=>r.id===id);
  m.querySelectorAll("[data-pkadd]").forEach(b=>b.onclick=()=>{const r=row(b.dataset.pkadd);if(!r||spbPkVar(r.id,r.code))return;const t=Date.now();
    spcEdit("thêm sản phẩm từ Pancake: "+r.name,c=>{c.sp.push({id:"p"+t,ten:r.name,loai:"run",bt:[{id:"v"+t,ma:spbPkUniq(r.code)?r.code:r.id,dt:"",pl:r.variant||"",on:true,pkId:r.id}]})})});
  m.querySelectorAll("[data-pkdel]").forEach(b=>b.onclick=()=>{const lk=spbPkVar(b.dataset.pkdel,b.dataset.pkcode);if(!lk)return;const ma=lk.v.ma;
    const used=(typeof spcCombosAll==="function"?spcCombosAll():[]).some(c=>(c.gom||[]).concat(c.tang||[]).some(x=>x.ma===ma));
    if(used){toast("Sản phẩm này đang nằm trong combo. Sửa hoặc dừng combo trước rồi mới bỏ.");return}
    if(!confirm("Bỏ "+lk.p.ten+" khỏi danh sách?"))return;
    spcEdit("bỏ sản phẩm "+lk.p.ten,c=>{const p=c.sp.find(x=>x.id===lk.p.id);if(!p)return;p.bt=(p.bt||[]).filter(v=>v.id!==lk.v.id);if(!p.bt.length)c.sp=c.sp.filter(x=>x.id!==p.id)})});
  m.querySelectorAll(".spb-pkg").forEach(x=>{x.onkeydown=e=>{if(e.key==="Enter")x.blur()};x.onchange=()=>{const lk=spbPkVar(x.dataset.pkid,x.dataset.pkcode);if(!lk)return;const v=+String(x.value).replace(/[^0-9]/g,"")||0;
    spcEdit("giá CSKH "+lk.p.ten,c=>{const p=c.sp.find(y=>y.id===lk.p.id),vv=p&&(p.bt||[]).find(y=>y.id===lk.v.id);if(vv){if(v)vv.gia=v;else delete vv.gia}})}});
}
/* bpv: "ADS" (danh mục Ads) | "CSKH" (danh mục CSKH) | null (quản trị: danh mục Ads) */
function spbPkView(bpv){
  if(typeof SPC!=="undefined")SPC.bpView=bpv||null;
  const P=SPCB.pk;
  /* Trang vận hành: bảng thêm / bỏ / đặt giá ngay trên danh sách Pancake */
  if(bpv&&P)return spbPkEditView(bpv);
  if(bpv&&!P&&!SPCB.pkBusy&&!SPCB.pkErr)setTimeout(()=>{if(!SPCB.pk&&!SPCB.pkBusy)spbPkLoad()},0);
  const head=`<div class="card-h"><h2>Đồng bộ Pancake Facebook <small class="hint">chỉ đọc</small></h2><button class="btn${P?"":" pri"}" data-spbpk="1" ${SPCB.pkBusy?"disabled":""}>${SPCB.pkBusy?"Đang đọc…":P?"Đọc lại":"Đọc từ Pancake"}</button></div>`;
  if(!P)return `<section class="card">${head}<p class="hint">Bấm "Đọc từ Pancake" để so mã và giá sản phẩm trên Pancake với danh mục trên web. Web không sửa gì trên Pancake.${SPCB.pkErr?` <span class="t-red">${esc(SPCB.pkErr)}</span>`:""}</p></section>`;
  const web=(typeof spcCat==="function"?spcCat():[]).flatMap(p=>(p.bt||[]).filter(v=>v.ma).map(v=>({ma:v.ma,ten:p.ten+((v.dt||v.pl)?" ("+[v.dt,v.pl].filter(Boolean).join(" · ")+")":""),on:v.on!==false&&p.loai!=="off"})));
  const pk=new Map(P.rows.filter(r=>r.code).map(r=>[spcLow(r.code),r])),wm=new Set(web.map(w=>spcLow(w.ma)));
  const both=web.filter(w=>pk.has(spcLow(w.ma))),noPk=web.filter(w=>w.on&&!pk.has(spcLow(w.ma))),noWeb=P.rows.filter(r=>r.code&&!r.hidden&&!wm.has(spcLow(r.code)));
  return `<section class="card">${head}<p class="hint">Pancake có ${nf(P.count)} sản phẩm (biến thể). Khớp mã với web: ${nf(both.length)} · web có mà Pancake chưa có: ${nf(noPk.length)} · Pancake có mà web chưa khai: ${nf(noWeb.length)}. Ghi ngược lên Pancake chưa bật, chờ chị duyệt riêng.</p>
   ${tbl(["Mã","Sản phẩm trên web","Trên Pancake","Giá bán lẻ Pancake"],both.concat(noPk).map(w=>{const r=pk.get(spcLow(w.ma));
     return `<tr><td class="mono">${esc(w.ma)}</td><td>${esc(w.ten)}${w.on?"":` <small class="hint">(không chạy)</small>`}</td><td>${r?esc(r.name)+(r.variant?" · "+esc(r.variant):""):pill("chưa có trên Pancake","amb")}</td><td class="n">${r&&r.price!=null?nf(r.price):"—"}</td></tr>`}))}
   ${noWeb.length?`<details style="margin-top:8px"><summary style="cursor:pointer">Pancake có mà web chưa khai (${nf(noWeb.length)})</summary>${tbl(["Mã Pancake","Tên","Giá bán lẻ"],noWeb.map(r=>`<tr><td class="mono">${esc(r.code)}</td><td>${esc(r.name)}${r.variant?" · "+esc(r.variant):""}</td><td class="n">${r.price!=null?nf(r.price):"—"}</td></tr>`))}</details>`:""}</section>`;
}
/* Quản trị: kho tổng combo các bộ phận (chỉ xem) */
function spbAdminView(){
  if(typeof SPC!=="undefined")SPC.bpView=null;
  /* Một bảng tổng combo mọi kênh như demo chị duyệt 16/11: Ads Facebook, CSKH (không chạy ads), sàn TikTok, sàn Shopee. */
  /* Combo Ads ở d.fbCat, combo CSKH ở kho riêng d.cskhCat */
  const ck=(D()&&D().cskhCat&&Array.isArray(D().cskhCat.combos))?D().cskhCat.combos.map(c=>Object.assign({},c,{bp:"CSKH"})):[];
  const fb=(typeof spcCombosAll==="function"?spcCombosAll().filter(c=>c.bp!=="CSKH"):[]).concat(ck),F=SPCB.bpf||"",fold=typeof kfold==="function"?kfold:spcLow,q=fold(SPCB.bq||"").trim();
  const st=c=>typeof spcTag==="function"?spcTag(c):"",run=c=>(typeof spcTT!=="function"||spcTT(c)==="ok")&&!(typeof spcSt==="function"&&spcSt(c)[0]==="Đã hết");
  const dm=d=>d?esc(d.slice(8,10)+"/"+d.slice(5,7)):"";
  const R=fb.map(c=>{const k=c.bp||"ADS";return {k,tag:pill(SPB_BP[k][0],SPB_BP[k][1]),ten:c.nhom||"",gom:c.combo||"",qua:c.qua||"",gia:nf(c.gia||0)+(c.ship?`<br><small class="hint">ship ${nf(c.ship)}</small>`:""),
    ngay:(c.tu?"từ "+dm(c.tu):"")+(c.den?" đến "+dm(c.den):""),by:(c.tao&&c.tao.by)||c.nguoi||"",st:st(c),on:run(c)}});
  const san=SPCB.rows?spcGroup(SPCB.rows.filter(r=>r.channel!=="FACEBOOK"),SPCB.sales,spcToday()).filter(c=>c.active):[];
  san.forEach(c=>{const nm=p=>p.qty+" × "+((SPCB.items.get(spcLow(p.code))||{}).name||p.label);
    R.push({k:c.ch,tag:pill("Sàn "+SPC_CHN(c.ch),"gry"),ten:c.sku+(c.variant?" · "+c.variant:""),gom:c.parts.filter(p=>p.kind==="sp").map(nm).join(" + "),qua:c.parts.filter(p=>p.kind==="gift").map(nm).join(" + "),
      gia:`<small class="hint">giá trên sàn</small>`,ngay:"",by:c.orders?nf(c.orders)+" đơn":"",st:pill("Đang dùng","grn"),on:true})});
  const n=k=>R.filter(r=>r.k===k&&r.on).length,KM=((D()&&D().kmCat)||[]),kmOn=KM.filter(k=>k.tt==="ok"&&!(k.den&&k.den<spcToday())),kmCho=KM.filter(k=>k.tt==="cho").length,TTC=((D()&&D().ttCombo)||[]).filter(x=>x.tt==="cho");
  let L=R.filter(r=>!F||r.k===F);if(q)L=L.filter(r=>fold([r.ten,r.gom,r.qua,r.by].join(" ")).includes(q));
  return `<div class="grid kpis">${kpi("Combo Ads Facebook đang chạy",nf(n("ADS")),"Ads thêm ở Vận hành › Cấu hình › Sản phẩm và combo")}${kpi("Combo CSKH đang chạy",nf(n("CSKH")),"không chạy ads · CSKH thêm ở Vận hành › Cấu hình")}${kpi("Combo sàn TikTok · Shopee",nf(n("TIKTOK"))+" · "+nf(n("SHOPEE")),"từ bảng quy đổi của kế toán")}${kpi("Khuyến mại đang chạy",nf(kmOn.length),kmCho?nf(kmCho)+" chương trình chờ kế toán duyệt":"các bộ phận thêm ở Vận hành › Cấu hình")}</div>
   <section class="card flush"><div class="card-h pad"><div class="filters"><div class="seg">${[["","Tất cả"],["ADS","Ads Facebook"],["CSKH","CSKH"],["TIKTOK","Sàn TikTok"],["SHOPEE","Sàn Shopee"]].map(([k,t])=>`<button class="${F===k?"on":""}" data-spbf="${k}">${t}</button>`).join("")}</div>
    <input id="spb-q" placeholder="Tìm combo, sản phẩm, người tạo…" value="${esc(SPCB.bq||"")}" style="max-width:260px"><span class="hint">${nf(L.length)} combo</span></div></div>
   <p class="hint pad" style="padding-top:0">Quản trị chỉ xem tổng mọi combo của mọi kênh. Ads, CSKH thêm và sửa ở trang vận hành, kế toán duyệt phiếu như trước; combo sàn sửa ở tab Combo theo kênh. Giá combo sàn nằm trên sàn.</p>
   ${tbl(["Bộ phận / kênh","Combo","Gồm","Tặng kèm","Giá bán","Ngày áp dụng","Người tạo / đơn","Trạng thái"],L.slice(0,400).map(r=>`<tr><td>${r.tag}</td><td><b>${esc(r.ten)}</b></td><td><small>${esc(r.gom)}</small></td><td><small>${esc(r.qua)}</small></td><td class="n">${r.gia}</td><td class="hint">${r.ngay}</td><td class="hint">${esc(r.by)}</td><td>${r.st}</td></tr>`))}
   ${L.length>400?`<p class="hint pad">Đang hiện 400 / ${nf(L.length)} combo. Gõ vào ô tìm hoặc chọn kênh để thu hẹp.</p>`:""}</section>
   ${TTC.length?`<section class="card"><div class="card-h"><h2>Combo TikTok mới chờ kế toán khai</h2></div>${tbl(["Mã trên sàn","Gồm","Quà","Người khai",""],TTC.map(x=>`<tr><td class="mono">${esc(x.sku)}${x.variant?" · "+esc(x.variant):""}</td><td>${esc(x.gom)}</td><td class="hint">${esc(x.qua||"")}</td><td class="hint">${esc(x.by||"")}</td><td>${SPCB.can?`<button class="btn sm pri" data-spcftto="${esc(x.id)}">Khai quy đổi</button>`:""}</td></tr>`))}</section>`:""}
   ${KM.length?`<section class="card"><div class="card-h"><h2>Khuyến mại các bộ phận</h2></div>${tbl(["Bộ phận","Chương trình","Áp dụng cho","Giá KM","Thời gian","Trạng thái"],KM.slice().reverse().map(k=>`<tr><td>${pill((typeof SPCF_BP!=="undefined"&&SPCF_BP[k.bp])||k.bp,"vio")}</td><td>${esc(k.ten)}</td><td>${esc(k.ap)}</td><td class="n">${k.gia?nf(k.gia):"—"}</td><td class="hint">${esc(k.tu||"")}${k.den?" → "+esc(k.den):""}</td><td>${pill(k.tt==="ok"?"Đã duyệt":k.tt==="cho"?"Chờ kế toán duyệt":"Bị trả lại",k.tt==="ok"?"grn":k.tt==="cho"?"amb":"red")}</td></tr>`))}</section>`:""}${SPCB.can||SPCB.canCode?spbPkView(null):""}`;
}
PAGES.spcombo=pSpcombo;
PAGES.kho_combo=pKhoCombo;
/* Quy đổi mã các sàn (trang cũ ở quản trị): mở thẳng Sản phẩm & combo; các nút "Mở Quy đổi mã các sàn" ở TikTok/Shopee về đây. */
PAGES.kho_qd=pSpcombo;
/* Đưa trang vào kho trang để menubang.js xếp: quản trị › Cấu hình › Danh mục; vận hành › Kho – Sản xuất › Danh mục. */
MODULES.push({k:"q_spc",adm:true,zone:"Quản trị",ic:"box",n:"Sản phẩm & combo",sub:"",groups:()=>[["",[MI("spcombo","Sản phẩm & combo",()=>typeof mhManage==="function"&&mhManage())]]]});
MODULES.push({k:"spc_kho",zone:"Vận hành",ic:"box",n:"Combo soạn hàng",sub:"",groups:()=>[["",[MI("kho_combo","Combo soạn hàng")]]]});

/* Hướng dẫn tab Mã chưa quy đổi (chị Hoa 30/10: chị Huệ mở ra chưa biết làm gì) — bấm ⓘ mới hiện. */
function spcUnHuongDan(){openDrawerHTML(`<h2>Mã chưa quy đổi là gì, làm thế nào?</h2>
 <p><b>Không phải chưa có giá vốn.</b> Đây là mã trên đơn sàn (TikTok, Shopee, Facebook) mà web <b>chưa biết mã đó gồm sản phẩm gì trong kho</b>. Ví dụ mã <b>"2TVN nhỏ"</b> = 2 lọ Bột tẩy vạn năng 250g, nhưng web chưa được khai.</p>
 <p>Trong lúc chưa khai: kho vẫn xuất hàng bình thường, nhưng các đơn đó <b>chưa trừ tồn kho</b> và <b>chưa tính giá vốn</b> (web không đoán số).</p>
 <h3>Cách làm từng dòng</h3>
 <ol style="margin:4px 0 0 18px;line-height:1.7">
  <li>Bấm nút xanh <b>Nhập combo</b> ở cuối dòng. Mã trên sàn đã điền sẵn.</li>
  <li>Chọn <b>sản phẩm gốc</b> trong kho và <b>số lượng</b>. Ví dụ "2TVN nhỏ" → Bột tẩy vạn năng 250g × 2; "3TVN nhỏ" → × 3.</li>
  <li>Combo có kèm quà thì thêm dòng quà. Ví dụ "12TL + 1 Phao" → Tẩy lồng 125g × 12 và Phao lọc cặn × 1 (quà).</li>
  <li>Bấm <b>Lưu</b>. Web tự tính lại phiếu xuất và giá vốn các đơn đó; dòng tự biến khỏi danh sách.</li>
 </ol>
 <p class="hint" style="margin-top:10px">Mỗi mã chỉ khai một lần, lần sau đơn có mã đó web tự hiểu. Còn ô <b>"Combo chưa tính được giá vốn"</b> là việc khác: combo đã khai nhưng có món bên trong chưa có giá; việc đó điền ở tab <b>Sản phẩm gốc</b>.</p>`)}
