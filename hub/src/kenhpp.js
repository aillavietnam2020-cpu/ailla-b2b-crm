/* =====================================================================
   TRANG KÊNH PHÂN PHỐI BẢN MỚI (chị Hoa duyệt demo 28/10/2026, demo do chat Báo cáo sàn làm). Thay trang lãi lỗ cũ của b2bpl.js.
   - Quản trị: 6 ô (doanh thu thực, giá vốn, chi phí kênh, lãi đóng góp, chi chung phân bổ, lãi ròng); công nợ (phải thu, tuổi nợ,
     nợ cũ chưa có ngày tách riêng, DSO, top khách nợ) với cột cảnh báo & đề xuất bên phải; cơ cấu doanh thu theo cấp khách và
     cơ cấu chi phí bấm xổ; top sản phẩm; top nhân viên sale.
   - Vận hành (team Sale, không có giá vốn, lãi): doanh thu tháng, đơn tuần, tái mua, khách mới, chờ thu tiền, khách cần chăm;
     việc cần làm; 4 thẻ Đơn hàng, Đơn đang chờ, Khách cần chăm, Khách nợ cần nhắc; khách hàng; top sale; top sản phẩm.
   Số doanh thu, giá vốn, chi phí, lãi lấy từ dòng Kênh phân phối của tqKenhRows (cùng số Tổng quan, Lãi lỗ, Đối chiếu doanh thu).
   Không ước giá vốn: hàng chưa có giá vốn để riêng. Thưởng cấp đơn là chi phí kênh. Chi phí đọc từ Sổ chi phí (không sửa ở đây).
   Đơn, khách, sản phẩm: /api/dashboards/kenh-pp (nhân viên chỉ thấy khách mình). Công nợ: /api/debts/aging (phaithu.js).
   ===================================================================== */
const KP={key:"",d:null,busy:false,err:"",al:"tuan",open:{}};
const KP_C=["#5b4bdb","#e0607e","#f0a020","#2a9d8f","#17804a","#3d8bd9","#b06ab3","#8a8799","#a3a1b5"];
const kpF=v=>v==null?"—":nf(Math.round(v));
const kpP=(a,b)=>b?(a/b*100).toFixed(1).replace(".",",")+"%":"—";
const kpVn=d=>d?d.slice(8,10)+"/"+d.slice(5,7):"";
const kpAdd=(d,n)=>new Date(Date.parse(d+"T00:00:00Z")+n*864e5).toISOString().slice(0,10);
const kpDays=(a,b)=>Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/864e5);
const kpRev=o=>(+o.subtotal||0)-(+o.discount_amount||0);
const kpOk=o=>o.approval_status==="APPROVED";
/* Doanh thu tính đơn đã xuất kho / đã giao theo ngày xuất (ship_day từ máy chủ), chị Hoa chốt 02/12/2026; đơn chưa xuất chưa vào tháng nào. */
const kpShip=o=>kpOk(o)&&!!o.ship_day;
async function kpLoad(){const key=PERIOD.from+"|"+PERIOD.to;if(KP.busy||(KP.key===key&&(KP.d||KP.err)))return;
  KP.busy=true;KP.key=key;KP.err="";
  const pf=plYmAdd(PERIOD.from.slice(0,7),-1)+"-01",since=kpAdd(PERIOD.from,-92)<pf?kpAdd(PERIOD.from,-92):pf;
  try{KP.d=await svApi(`/api/dashboards/kenh-pp?from=${PERIOD.from}&to=${PERIOD.to}&since=${since}`)}catch(e){KP.d=null;KP.err=e.message||"Không tải được đơn Kênh phân phối"}
  KP.busy=false;if(PAGE==="bc_b2b")renderMain()}

/* Số tính từ đơn, khách (dùng cho cả hai web). */
function kpCalc(d){
  const today=typeof dtToday==="function"?dtToday():new Date().toISOString().slice(0,10),ref=PERIOD.to<today?PERIOD.to:today;
  const pym=plYmAdd(PERIOD.from.slice(0,7),-1),pf=pym+"-01",pt=plYmEnd(pym);
  const C=new Map((d.customers||[]).map(c=>[c.id,c])),O=d.orders||[],ok=O.filter(kpOk);
  const sh=O.filter(kpShip),inP=o=>o.ship_day>=PERIOD.from&&o.ship_day<=PERIOD.to,inPrev=o=>o.ship_day>=pf&&o.ship_day<=pt;
  const cur=sh.filter(inP),prev=sh.filter(inPrev),sumR=a=>a.reduce((t,o)=>t+kpRev(o),0);
  const buyers=[...new Set(cur.map(o=>o.customer_id))],pBuyers=[...new Set(prev.map(o=>o.customer_id))];
  const fo=id=>(C.get(id)||{}).first_order||"";
  const re=buyers.filter(id=>fo(id)&&fo(id)<PERIOD.from),pRe=pBuyers.filter(id=>fo(id)&&fo(id)<pf);
  const moi=buyers.filter(id=>fo(id)>=PERIOD.from),pMoi=pBuyers.filter(id=>fo(id)>=pf&&fo(id)<=pt);
  /* tuần: thứ Hai → Chủ nhật, tuần này tính đến ngày tham chiếu */
  const dow=(new Date(ref+"T00:00:00Z").getUTCDay()+6)%7,w0=kpAdd(ref,-dow);
  const wk=i=>{const a=kpAdd(w0,-7*i),b=i?kpAdd(a,6):ref,L=sh.filter(o=>o.ship_day>=a&&o.ship_day<=b);return {a,b,n:L.length,v:sumR(L)}};
  const W=[wk(0),wk(1),wk(2)],hn=sh.filter(o=>o.ship_day===ref);
  /* khách quá chu kỳ đặt hàng (mặc định 30 ngày) */
  const spent=new Map();ok.forEach(o=>spent.set(o.customer_id,(spent.get(o.customer_id)||0)+kpRev(o)));
  const late=[...C.values()].filter(c=>c.last_order&&+c.n_orders>0).map(c=>({...c,cyc:+c.reorder_cycle_days||30,days:kpDays(c.last_order,ref),spent:spent.get(c.id)||0})).filter(c=>c.days>c.cyc).sort((a,b)=>b.spent-a.spent||b.days-a.days);
  /* đơn chưa thu đủ tiền (đơn đã xuất kho trong kỳ) */
  const owe=cur.map(o=>({...o,left:(+o.total_amount||0)-(+o.received||0)})).filter(o=>o.left>0);
  const wait={cho:O.filter(o=>o.approval_status==="PENDING_APPROVAL").length,xuat:ok.filter(o=>o.delivery_status==="CHUA_XUAT").length,kt:ok.filter(o=>o.accounting_status==="CHUA_XAC_NHAN").length};
  /* theo cấp khách */
  const tierOf=id=>(C.get(id)||{}).tier||"Chưa xếp cấp",tiers=new Map();
  cur.forEach(o=>{const t=tierOf(o.customer_id),x=tiers.get(t)||{n:t,v:0,pv:0,kh:new Map()};x.v+=kpRev(o);x.kh.set(o.customer_id,(x.kh.get(o.customer_id)||0)+kpRev(o));tiers.set(t,x)});
  prev.forEach(o=>{const t=tierOf(o.customer_id),x=tiers.get(t)||{n:t,v:0,pv:0,kh:new Map()};x.pv+=kpRev(o);tiers.set(t,x)});
  /* theo người phụ trách khách */
  const ownOf=id=>(C.get(id)||{}).owner_name||"",own=new Map(),gO=n=>own.get(n)||own.set(n,{n,v:0,pv:0,don:0,kh:new Set(),moi:new Set(),thu:0,no:0,nkh:0,late:0}).get(n);
  cur.forEach(o=>{const x=gO(ownOf(o.customer_id));x.v+=kpRev(o);x.don++;x.kh.add(o.customer_id);if(fo(o.customer_id)>=PERIOD.from)x.moi.add(o.customer_id);x.thu+=Math.min(+o.received||0,+o.total_amount||0);x.no+=Math.max(0,(+o.total_amount||0)-(+o.received||0))});
  prev.forEach(o=>{gO(ownOf(o.customer_id)).pv+=kpRev(o)});
  C.forEach(c=>{const x=gO(c.owner_name||"");x.nkh++});late.forEach(c=>{gO(c.owner_name||"").late++});
  const dt=sumR(cur),owners=[...own.values()].filter(x=>x.v||x.pv||x.nkh).sort((a,b)=>b.v-a.v||b.pv-a.pv);
  const topOwn=owners.find(x=>x.n)||null,conc=topOwn&&dt?topOwn.v/dt:0;
  const noTier=buyers.filter(id=>C.has(id)&&!C.get(id).tier),noTierV=cur.filter(o=>C.has(o.customer_id)&&!C.get(o.customer_id).tier).reduce((t,o)=>t+kpRev(o),0);
  const tiem=[...C.values()].filter(c=>!+c.n_orders),tiemMoi=PERIOD.from>="2026-11-01"?tiem.filter(c=>String(c.created_at||"").slice(0,10)>=PERIOD.from&&String(c.created_at||"").slice(0,10)<=PERIOD.to).length:null;
  /* doanh thu dự kiến (chị Hoa 06/12): đơn đã duyệt đặt đến hết kỳ mà kho chưa xuất; đơn chưa duyệt đếm riêng */
  const duL=ok.filter(o=>o.delivery_status==="CHUA_XUAT"&&o.order_date<=PERIOD.to),cdL=O.filter(o=>(o.approval_status==="PENDING_APPROVAL"||o.approval_status==="DRAFT")&&o.order_date<=PERIOD.to);
  const du={L:duL,n:duL.length,v:sumR(duL),cu:sumR(duL.filter(o=>o.order_date<PERIOD.from)),cd:cdL.length,cdv:sumR(cdL)};
  return {today,ref,pym,cur,prev,dt,du,pdt:sumR(prev),buyers,pBuyers,re,pRe,moi,pMoi,W,hn:{n:hn.length,v:sumR(hn)},late,owe,wait,C,
    tiers:[...tiers.values()].sort((a,b)=>b.v-a.v),owners,topOwn,conc,noTier,noTierV,tiem,tiemMoi};
}
/* Công nợ Kênh phân phối từ /api/debts/aging. */
function kpDebt(){if(typeof PT==="undefined"||!PT.d||PT.d.err||!PT.d.rows)return null;
  const rows=PT.d.rows.filter(r=>r.kenh!=="GIA_CONG"),t=(PT.d.by_kenh||{}).B2B||{};
  const s=k=>rows.reduce((a,r)=>a+(+r[k]||0),0);
  return {rows,debt:s("official_debt"),b30:s("b30"),b60:s("b60"),b90:s("b90"),b90p:s("b90p"),old:s("old"),nOld:rows.filter(r=>r.old>0).length,dso:t.dso,rev90:t.rev90,asOf:PT.d.as_of}}
const kpAl=a=>`<div class="tb-al tb-${a[0]}"><b>${esc(a[1])}</b>${esc(a[2]||"")}${a[3]?` <i>· ${esc(a[3])}</i>`:""}</div>`;
const kpPct=v=>Math.round(v*100)+"%";

/* ---------- Quản trị ---------- */
function kpAdm(m,K,X,r,D2){
  const dt=r.dt||0,cv=X.covRev,gv=r.gv!=null?r.gv:X.cost,ex=Math.max(0,X.cost-gv),ngv=r.ngv||0,bo=X.bonus||0,lg=r.luong||0,lai=r.lai,chia=r.chia||0;
  const one=PERIOD.from.slice(0,7)===PERIOD.to.slice(0,7),ym=PERIOD.from.slice(0,7),PB=one&&typeof dtPB==="function"?dtPB(ym):null;
  /* chi phí kênh: thưởng cấp đơn + Sổ chi phí bổ về Kênh phân phối + lương làm riêng cho kênh */
  const S=typeof dtSoCp==="function"?dtSoCp(PERIOD.from,PERIOD.to):null,gd=(S&&S.gd&&S.gd.b2b)||{};
  const gName=g=>typeof scG==="function"?scG(g).n:g;
  const cpL=[];if(bo)cpL.push({n:"Thưởng cấp đơn (trừ ngay trên đơn)",t:bo,h:"theo cơ chế cấp khách"});
  Object.entries(gd).sort((a,b)=>b[1]-a[1]).forEach(([g,t])=>{if(t)cpL.push({n:gName(g),t,h:"Sổ chi phí"})});
  if(lg)cpL.push({n:"Lương làm riêng cho kênh",t:lg,h:"bảng lương đã chốt"});
  const cp=cpL.reduce((a,x)=>a+x.t,0),hasChia=chia>0,ln=hasChia&&lai!=null?lai-chia:null;
  const whyChia=!one?"chọn một tháng để xem chi chung phân bổ":PB&&PB.loi&&PB.loi.length?"chưa chia được: "+PB.loi[0]:"Sổ chi phí tháng này chưa chia chi chung cho kênh";
  const kp=`<div class="grid kpis" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${kpi("Doanh thu thực",tr(dt),`${nf(X.orders)} đơn đã duyệt · ${K.buyers.length} khách`)}${kpi("Doanh thu dự kiến",tr(dt+K.du.v),`${tr(K.du.v)} của ${nf(K.du.n)} đơn đã duyệt chưa xuất kho${K.du.cu?` (${tr(K.du.cu)} đặt từ trước kỳ)`:""}${K.du.cd?`<br>chưa tính ${nf(K.du.cd)} đơn chờ duyệt ${tr(K.du.cdv)}`:""}`)}${kpi("Giá vốn",X.cover?tr(gv):"—",X.cover?`${kpP(gv,cv)} doanh thu hàng có giá vốn (${tr(cv)})${ex?`<br>đã tạm loại ${tr(ex)} giá vốn dòng giá 0đ nghi nhập sai`:""}${ngv?`<br><span class="t-red">${tr(ngv)} hàng chưa có giá vốn</span>`:""}`:"chưa có giá vốn")}${kpi("Chi phí kênh",tr(cp),`${kpP(cp,dt)} doanh thu${cpL.length?" · "+cpL.map(x=>x.n.replace(/ \(.*\)/,"")+" "+tr(x.t)).join(", "):""}`)}${kpi("Lãi đóng góp kênh",lai==null?"—":tr(lai),lai==null?"chưa có giá vốn":kpP(lai,dt)+" · trước chi chung","var(--green)")}${kpi("Chi chung phân bổ",hasChia?tr(chia):"—",hasChia?"theo Quy tắc phân bổ ở Sổ chi phí":whyChia)}${kpi("Lãi ròng kênh",ln==null?"—":tr(ln),ln==null?"chờ chi chung":kpP(ln,dt)+" · sau chi chung","var(--green)")}</div>`;
  /* công nợ */
  const no=!D2?`<section class="card"><div class="card-h"><h2>Công nợ Kênh phân phối</h2></div><p class="hint">${typeof PT!=="undefined"&&PT.d&&PT.d.err?esc(PT.d.err):"Đang tải công nợ…"}</p></section>`:(()=>{
    const T=D2.debt||1,seg=[["≤30 ngày",D2.b30,"#17804a"],["31–60 ngày",D2.b60,"#f0a020"],["61–90 ngày",D2.b90,"#e07a3f"],["Quá 90 ngày",D2.b90p,"#c0392b"],["Nợ cũ chưa có ngày",D2.old,"repeating-linear-gradient(45deg,#c0392b 0 6px,#d8604f 6px 12px)"]].filter(s=>s[1]>0);
    const top=D2.rows.slice().sort((a,b)=>b.official_debt-a.official_debt).slice(0,8),has90=D2.b90p>0;
    return `<section class="card"><div class="card-h"><h2>Công nợ Kênh phân phối</h2><span class="hint">tính đến ${kpVn(D2.asOf)} · ${D2.rows.length} khách đang nợ</span></div>
    <div class="grid kpis" style="margin-bottom:10px">${kpi("Phải thu",tr(D2.debt),D2.rows.length+" khách")}${kpi("DSO",D2.dso==null?"—":D2.dso+" ngày",D2.rev90?"doanh thu 90 ngày "+tr(D2.rev90):"",D2.dso>60?"var(--red)":"")}${kpi("Quá 90 ngày",tr(D2.b90p),"theo ngày đơn")}${kpi("Nợ cũ chưa có ngày",tr(D2.old),D2.nOld?D2.nOld+" khách · chưa có ngày đơn":"không có",D2.old?"var(--red)":"")}</div>
    <div class="tb-bar">${seg.map(s=>`<div style="width:${(s[1]/T*100).toFixed(2)}%;background:${s[2]}" title="${esc(s[0])} ${kpF(s[1])}">${s[1]/T>=.12?esc(s[0])+" "+tr(s[1]):s[1]/T>=.04?tr(s[1]):""}</div>`).join("")}</div>
    ${tbl(["Khách","Đang nợ","≤30","31–60","61–90"].concat(has90?["Quá 90"]:[]).concat(["Nợ cũ chưa có ngày","Đơn nợ lâu nhất"]),top.map(x=>`<tr><td>${esc(x.customer_name)}</td><td class="n"><b>${tr(x.official_debt)}</b></td><td class="n">${tr(x.b30)}</td><td class="n">${tr(x.b60)}</td><td class="n">${tr(x.b90)}</td>${has90?`<td class="n t-red">${tr(x.b90p)}</td>`:""}<td class="n ${x.old?"t-red":""}">${tr(x.old)}</td><td class="n">${x.oldest_days?x.oldest_days+" ngày":"—"}</td></tr>`))}
    ${D2.old?`<p class="hint">Nợ cũ chưa có ngày (${tr(D2.old)}) là dư nợ cũ chưa nối với đơn nào nên chưa biết đã quá 90 ngày hay chưa. Khi nhập đủ ngày đơn, số sẽ tự vào đúng cột tuổi nợ.</p>`:""}</section>`})();
  /* cảnh báo & đề xuất */
  const W=K.W,AW={c:[],d:[]},AM={c:[],d:[]};
  if(W[1].v&&W[2].v){const ch=W[1].v/W[2].v-1;if(ch<=-.2)AW.c.push(["r",`Doanh số tuần giảm ${kpPct(-ch)}`,`${tr(W[2].v)} → ${tr(W[1].v)}; ${W[2].n} → ${W[1].n} đơn (tuần ${kpVn(W[1].a)}–${kpVn(W[1].b)}).`,"Team Sale"]);else if(ch>=.2)AW.c.push(["g",`Doanh số tuần tăng ${kpPct(ch)}`,`${tr(W[2].v)} → ${tr(W[1].v)}.`,""])}
  if(K.late.length){AW.c.push(["a",`${K.late.length} khách quá chu kỳ đặt hàng`,K.late.slice(0,3).map(c=>`${c.name} ${c.days} ngày`).join(", ")+(K.late.length>3?"…":""),"Team Sale"]);
    AW.d.push(["b","Gọi lại khách quá chu kỳ trong tuần này","Ưu tiên "+K.late.slice(0,3).map(c=>c.name+(c.tier?` (${c.tier}${c.spent?", "+tr(c.spent)+" đã mua":""})`:"")).join(", ")+".",""])}
  if(D2){if(D2.dso!=null&&D2.dso>60)AM.c.push(["r",`DSO ${D2.dso} ngày, phải thu ${tr(D2.debt)}`,D2.rev90?`So với doanh thu 90 ngày ${tr(D2.rev90)}.`:"","Kế toán + Sale"]);
    if(D2.old)AM.c.push(["a",`${tr(D2.old)} nợ cũ chưa có ngày đơn`,`${D2.nOld} khách.`,"Nhập ngày đơn cho nợ cũ"]);
    const n60=D2.rows.filter(x=>x.b60>0).sort((a,b)=>b.b60-a.b60).slice(0,3);if(n60.length)AM.d.push(["b","Nhắc nợ nhóm 31–60 ngày",n60.map(x=>`${x.customer_name} ${tr(x.b60)}`).join(", ")+".",""])}
  if(K.pdt){const ra=K.dt/K.pdt,part=K.ref<PERIOD.to;if(ra<.8){const dr=K.tiers.filter(t=>t.pv>0).map(t=>({...t,dd:t.pv-t.v})).sort((a,b)=>b.dd-a.dd)[0];AM.c.push(["a",`Doanh thu${part?" đến "+kpVn(K.ref):""} mới bằng ${kpPct(ra)} tháng ${K.pym.slice(5)}`,`${tr(K.dt)} so với ${tr(K.pdt)}`+(dr&&dr.dd>0?`; ${dr.n} giảm từ ${tr(dr.pv)} xuống ${tr(dr.v)}.`:"."),"Team Sale"])}}
  const miss=[...X.miss.values()].sort((a,b)=>b.rev-a.rev);if(miss.length)AM.c.push(["a",`${miss.length} mã chưa có giá vốn (${tr(ngv)})`,miss.slice(0,3).map(x=>x.sku).join(", ")+" lớn nhất.","Kế toán"]);
  if(K.topOwn&&K.conc>=.8){const oth=K.owners.filter(x=>x.n&&x!==K.topOwn&&(x.v||x.pv)).slice(0,2);AM.c.push(["a",`${kpPct(K.conc)} doanh số gắn tài khoản ${K.topOwn.n}`,"Chưa đánh giá được từng sale"+(oth.length?"; "+oth.map(x=>`${x.n} ${tr(x.v)} (tháng ${K.pym.slice(5)}: ${tr(x.pv)})`).join(", "):"")+".","Gán người phụ trách khách"])}
  if(K.noTier.length)AM.c.push(["a",`${K.noTier.length} khách chưa xếp cấp (${tr(K.noTierV)})`,"Chưa áp đúng giá và thưởng cấp.","Sale"]);
  const ngw=typeof dhGet==="function"&&D().fin?dhGet().nguong:{bienTier:.25},minB=ngw.bienTier||.25;
  const grp=[...X.grp.values()].filter(g=>g.cov>0).map(g=>({...g,b:(g.cov-g.cost)/g.cov}));
  grp.filter(g=>g.b<0).forEach(g=>AM.c.push(["r",`Nhóm ${g.n} biên ${kpPct(g.b)}`,`Doanh thu có giá vốn ${tr(g.cov)}, giá vốn ${tr(g.cost)}: nghi giá vốn nhập sai.`,"Kế toán kiểm Giá vốn SKU"]));
  const main=grp.filter(g=>g.cov>=cv*.05),best=main.slice().sort((a,b)=>b.b-a.b)[0];
  if(best&&best.b>.4)AM.d.push(["b",`Đẩy nhóm ${best.n}`,`Biên ${kpPct(best.b)}, cao nhất kênh.`,""]);
  if(main.length&&main.every(g=>g.b>=minB)&&cv)AM.d.push(["g",`✓ Biên gộp phần có giá vốn ${kpP(cv-gv,cv)}`,`Các nhóm chính đều trên mức tối thiểu ${kpPct(minB)}.`,""]);
  /* chị Hoa 07/12: cảnh báo theo kỳ ở ô thời gian trên thanh trên cùng, bỏ nút Tuần/Tháng riêng */
  const AL=AM,chot=r.chot==="chot"&&r.frozen,nx=plYmAdd(ym,1);
  const side=`<aside><section class="card"><div class="card-h"><h2>⚠️ Cảnh báo & đề xuất</h2></div>
    
    ${AL.c.length?`<h4 class="kp-h4">Cảnh báo</h4>${AL.c.map(kpAl).join("")}`:`<p class="hint">Không có cảnh báo.</p>`}${AL.d.length?`<h4 class="kp-h4">Đề xuất</h4>${AL.d.map(kpAl).join("")}`:""}</section>
    <div class="note dt-ban" style="margin-top:12px"><b>Doanh thu thực ${esc(pLabel())}: ${tr(dt)}</b> ${pill(chot?"đã chốt":one?"chưa chốt · chốt 10/"+nx.slice(5):"chưa chốt",chot?"grn":"amb")}<br><small class="hint">đơn đã xuất kho / đã giao trên CRM theo ngày xuất, chưa trừ thưởng cấp đơn (thưởng tính vào chi phí) · cùng số với Tổng quan công ty, Lãi lỗ, Đối chiếu doanh thu</small></div></aside>`;
  /* cơ cấu doanh thu theo cấp khách */
  const TT=K.tiers.reduce((a,t)=>a+t.v,0)||1;let acc=0;const cg=K.tiers.map((t,i)=>{const a=acc;acc+=t.v/TT*100;return `${KP_C[i%KP_C.length]} ${a}% ${acc}%`}).join(",");
  /* CEO 11/12: cấp không có doanh thu kỳ này thì không kê dòng; cấp nào tháng trước có số thì ghi một dòng nhỏ dưới bảng */
  const tiNo=K.tiers.filter(t=>!Math.round(t.v)&&Math.round(t.pv)),tiNote=tiNo.length?`<p class="hint" style="margin:6px 0 0">Không có doanh thu kỳ này: ${tiNo.map(t=>esc(t.n)+" (tháng "+K.pym.slice(5)+": "+tr(t.pv)+")").join(", ")}.</p>`:"";
  const tRows=K.tiers.map((t,i)=>{if(!Math.round(t.v))return "";const c=KP_C[i%KP_C.length],k="t"+i,kh=[...t.kh.entries()].sort((a,b)=>b[1]-a[1]),nT=kh.length;
    return `<tr class="tb-tg" data-kptg="${k}"><td><span class="tb-car" data-kpcar="${k}">${KP.open[k]?"▾":"▸"}</span><span class="tb-dot" style="background:${c}"></span><b>${esc(t.n)}</b></td><td class="n">${tr(t.v)}</td><td><div class="tb-mini"><i style="width:${(t.v/(K.tiers[0].v||1)*100).toFixed(1)}%;background:${c}"></i></div><b>${kpP(t.v,TT)}</b></td><td class="n">${nT}</td><td class="n ${t.pv>t.v*1.5?"t-red":""}">${t.pv?tr(t.pv):"—"}</td></tr>`
     +kh.slice(0,12).map(([id,v])=>`<tr class="tb-sub" data-kps="${k}" style="${KP.open[k]?"":"display:none"}"><td>${esc((K.C.get(id)||{}).name||"")}</td><td class="n">${tr(v)}</td><td></td><td></td><td></td></tr>`).join("")}).join("");
  const coDt=`<div><h2 class="kp-h2">Cơ cấu doanh thu</h2><div class="hint">theo cấp khách · đơn đã xuất kho ${esc(pLabel())} · bấm cấp để xem khách</div>
    <div style="display:flex;gap:16px;align-items:center;flex-direction:column;margin-top:8px"><div class="tb-donut" style="background:conic-gradient(${cg||"#ddd 0 100%"})"><div class="ct">Doanh thu<b>${tr(K.dt)}</b></div></div>
    <table class="tb-src"><colgroup><col style="width:32%"><col style="width:16%"><col style="width:24%"><col style="width:10%"><col style="width:18%"></colgroup><thead><tr><th>Cấp khách</th><th class="n">Doanh thu</th><th>Tỷ trọng</th><th class="n">Khách</th><th class="n">Tháng ${K.pym.slice(5)}</th></tr></thead><tbody>${tRows}</tbody></table></div>${tiNote}
    ${K.noTier.length?`<p class="hint">${K.noTier.length} khách (${tr(K.noTierV)}) chưa xếp cấp nên chưa áp đúng bảng giá và thưởng cấp.</p>`:""}</div>`;
  /* cơ cấu chi phí */
  const bar=[["Giá vốn",gv,"#8a8799"],["?",ngv,"repeating-linear-gradient(45deg,#c9c7d6 0 6px,#e4e2ee 6px 12px)"],["Chi phí kênh",cp,"#b06ab3"],["Lãi đóng góp",lai>0?lai:0,"#17804a"]].filter(b=>b[1]>0),BT=dt||1;
  const sub=(k,L)=>L.map(x=>`<tr class="tb-sub" data-kps="${k}" style="${KP.open[k]?"":"display:none"}"><td>${esc(x.n)}</td><td class="n">${kpF(x.t)}</td><td class="n">${kpP(x.t,dt)}</td><td class="hint">${esc(x.h||"")}</td></tr>`).join("");
  const tg=(k,c,n,t,h,L)=>`<tr class="${L&&L.length?"tb-tg":""}" ${L&&L.length?`data-kptg="${k}"`:""}><td><span class="tb-car" data-kpcar="${k}">${L&&L.length?(KP.open[k]?"▾":"▸"):""}</span><span class="tb-dot" style="background:${c}"></span>${L&&L.length?`<b>${esc(n)}</b>`:esc(n)}</td><td class="n">${t==null?`<span class="hint">chưa có số</span>`:kpF(t)}</td><td class="n">${t==null?"":kpP(t,dt)}</td><td class="hint">${esc(h)}</td></tr>`+(L?sub(k,L):"");
  const missL=miss.slice(0,4).map(x=>({n:x.sku+" "+(x.name||""),t:x.rev})).concat(miss.length>4?[{n:miss.slice(4,7).map(x=>x.sku).join(", ")+(miss.length>7?` và ${miss.length-7} mã khác`:""),t:miss.slice(4).reduce((a,x)=>a+x.rev,0),h:"nhập ở Giá vốn SKU"}]:[]);
  const coCp=`<div><h2 class="kp-h2">Cơ cấu chi phí</h2><div class="hint">mọi khoản chi của kênh tính trên doanh thu thực ${tr(dt)} · khoản nào có số mới hiện dòng</div>
    <div class="tb-bar">${bar.map(b=>`<div style="width:${(b[1]/BT*100).toFixed(2)}%;background:${b[2]};${b[0]==="?"?"color:#555":""}" title="${esc(b[0])} ${kpF(b[1])}">${b[1]/BT>=.15?esc(b[0])+" "+kpP(b[1],dt):b[0]==="?"?"?":""}</div>`).join("")}</div>
    ${tbl(["Khoản","Số tiền (đ)","% doanh thu","Ghi chú"],[
      tg("gv","#8a8799","Giá vốn hàng bán",X.cover?gv:null,X.cover?`giá vốn SKU của ${tr(cv)} hàng`:"chưa có giá vốn"),
      ngv?tg("miss","#c9c7d6",`Hàng chưa có giá vốn (${miss.length} mã)`,ngv,"không ước, không tính lãi phần này · bấm xem mã",missL):"",
      tg("cp","#b06ab3","Chi phí kênh",cp,cpL.length?"bấm xem từng khoản":"chưa có khoản nào",cpL),
      `<tr class="tb-sum"><td><span class="tb-car"></span>Lãi đóng góp kênh</td><td class="n">${kpF(lai)}</td><td class="n">${lai==null?"":kpP(lai,dt)}</td><td class="hint">phần hàng có giá vốn, trước chi chung</td></tr>`,
      tg("ch","#5d6d8e","Chi phí chung phân bổ",hasChia?chia:null,hasChia?"theo Quy tắc phân bổ ở Sổ chi phí":whyChia),
      `<tr class="tb-sum"><td><span class="tb-car"></span>Lãi ròng kênh</td><td class="n">${ln==null?`<span class="hint">chưa có số</span>`:kpF(ln)}</td><td class="n">${ln==null?"":kpP(ln,dt)}</td><td></td></tr>`].filter(Boolean))}
    <p class="hint">Các khoản chi phí kênh tự hiện khi có số trong Sổ chi phí: quảng cáo, thưởng tháng, thưởng quý, vận chuyển, chương trình khuyến mại, hàng mẫu, lương sale…</p></div>`;
  /* top sản phẩm */
  const sk=new Map();(B2BR.data.lines||[]).filter(l=>l.channel==="B2B").forEach(l=>{const x=sk.get(l.sku)||{sku:l.sku,n:l.name,q:0,v:0,c:0,cov:0,miss:false};const u=b2bUnitCost(l.sku,l.month),rv=+l.revenue||0;x.q+=+l.qty||0;x.v+=rv;if(u==null)x.miss=true;else{x.c+=u*(+l.qty||0);x.cov+=rv}sk.set(l.sku,x)});
  const SP=[...sk.values()].sort((a,b)=>b.v-a.v),dg=b=>b==null?pill("Nhập giá vốn","blu"):b<0?pill("Lỗ · kiểm giá vốn","red"):b<minB?pill("Dưới mức","red"):b<minB+.1?pill("Sát mức","amb"):b>=.6?pill("Biên cao","grn"):pill("Đạt","grn");
  const spRow=(x,i)=>{const b=x.cov?(x.cov-x.c)/x.cov:null;return `<tr${x.miss&&!x.cov?` style="background:rgba(240,160,32,.08)"`:""}><td>${i!=null?`<span class="tb-rk">${i+1}</span>`:""}</td><td>${esc(x.n||x.sku)}</td><td class="n">${nf(x.q)}</td><td class="n">${tr(x.v)}</td><td class="n">${kpP(x.v,X.revLines)}</td><td class="n">${x.cov?tr(x.cov-x.c):`<span class="hint">chưa có giá vốn</span>`}</td><td class="n">${b==null?"—":kpPct(b)}</td><td>${dg(b)}</td></tr>`};
  const top8=SP.filter(x=>x.cov).slice(0,8),topMiss=SP.filter(x=>!x.cov).slice(0,2);
  const top=`<section class="card"><div class="card-h"><h2>Top sản phẩm</h2><span class="hint">biên gộp tối thiểu ${kpPct(minB)} · giá vốn theo Giá vốn SKU tháng gần nhất</span></div>${tbl(["#","Sản phẩm","SL","Doanh thu","% kênh","Lãi gộp","Biên","Đánh giá"],top8.map(spRow).concat(topMiss.map(x=>spRow(x,null))))}</section>`;
  /* top nhân viên sale */
  const ow=K.owners,dRow=n=>D2?D2.rows.filter(x=>(x.owner_name||"")===n):[];
  const saleRow=x=>{const dr=dRow(x.n),dno=dr.reduce((a,y)=>a+y.official_debt,0),d30=dr.reduce((a,y)=>a+y.b60+y.b90+y.b90p,0),ch=x.pv?x.v/x.pv-1:null;
    const ev=!x.n?pill("Gán người","amb"):x===K.topOwn&&K.conc>=.8?pill("Chưa tách người","amb"):ch!=null&&ch<=-.3?pill("Doanh số giảm "+kpPct(-ch),"red"):ch!=null&&ch>=.2?pill("Tăng "+kpPct(ch),"grn"):pill("Ổn","grn");
    return `<tr${x.n?"":` style="background:rgba(240,160,32,.08)"`}><td><b>${esc(x.n||"Khách chưa gán người")}</b></td><td class="n">${tr(x.v)}</td><td class="n">${tr(x.pv)}</td><td class="n">${x.don}</td><td class="n">${x.kh.size}</td><td class="n">${x.moi.size}</td><td class="n">${tr(x.thu)}</td><td class="n${x.no?" t-red":""}">${tr(x.no)}</td><td class="n">${x.nkh}</td><td class="n${x.late?" t-red":""}">${x.late}</td><td class="n">${D2?tr(dno):"—"}</td><td class="n${d30?" t-red":""}">${D2?tr(d30):"—"}</td><td>${ev}</td></tr>`};
  const sale=`<section class="card"><div class="card-h"><h2>Top nhân viên sale</h2><span class="hint">xếp theo doanh số · theo người phụ trách khách trên CRM · so tháng ${K.pym.slice(5)} · đã thu, còn nợ tính đơn trong kỳ · quá chu kỳ: số khách phụ trách quá chu kỳ đặt hàng${D2?" · nợ đang giữ, nợ quá 30 ngày tính đến "+kpVn(D2.asOf):""}</span></div>
    ${tbl(["Người",`Doanh số`,`Tháng ${K.pym.slice(5)}`,"Đơn","Khách mua","Khách mới","Đã thu","Còn nợ","Khách phụ trách","Quá chu kỳ","Nợ đang giữ","Nợ quá 30 ngày","Đánh giá"],ow.map(saleRow))}
    ${K.topOwn&&K.conc>=.8?`<p class="hint"><b>${kpPct(K.conc)} doanh số đang gắn tài khoản ${esc(K.topOwn.n)}</b> nên chưa đánh giá được từng sale. Gán đúng người phụ trách cho từng khách trên CRM thì bảng tự tách doanh số, thu tiền, khách quá chu kỳ, nợ theo từng người.</p>`:""}</section>`;
  /* 11/12 CEO duyệt demo Kênh phân phối kiểu dashboard: bố cục mới ở kp3 (cuối tệp); lỗi thì giữ bản cũ bên dưới */
  try{const ban=(side.match(/<div class="note dt-ban"[\s\S]*?<\/div>/)||[""])[0].replace(' style="margin-top:12px"',"");
    return kp3(m,{K,X,r,D2,dt,gv,cv,ngv,cp,cpL,lai,chia,hasChia,ln,whyChia,miss,AL,tiNote,head:H("Kênh phân phối","Đại lý, NPP · đơn đã xuất kho trên CRM · "+pLabel()),no,top,sale,ban,tRows,cg,
      src:"Đơn đã xuất kho / đã giao trên CRM, tính theo ngày xuất · giá vốn SKU tháng gần nhất không sau tháng bán (không ước phần chưa có) · chi phí kênh và chi chung từ Sổ chi phí · công nợ đã kế toán xác nhận."})}
  catch(e){console.error("Kênh phân phối bố cục mới lỗi, giữ bản cũ:",e)}
  m.innerHTML=H("Kênh phân phối","Đại lý, NPP · đơn đã xuất kho trên CRM · "+pLabel())+kp+
    `<div class="kp-lay"><div>${no}</div>${side}</div><section class="card"><div class="kp-halves">${coDt}${coCp}</div></section>${top}${sale}`+
    srcNote("Đơn đã xuất kho / đã giao trên CRM, tính theo ngày xuất · giá vốn SKU tháng gần nhất không sau tháng bán (không ước phần chưa có) · chi phí kênh và chi chung từ Sổ chi phí · công nợ đã kế toán xác nhận.");
}

/* ---------- Vận hành (team Sale): không có giá vốn, lãi ---------- */
function kpOps(m,K,D2){
  const W=K.W,pm=K.pym.slice(5),reP=K.buyers.length?K.re.length/K.buyers.length:null,preP=K.pBuyers.length?K.pRe.length/K.pBuyers.length:null,oweV=K.owe.reduce((a,o)=>a+o.left,0);
  const kp=`<div class="grid kpis">${kpi("Doanh thu tháng",tr(K.dt),`${K.cur.length} đơn · ${K.buyers.length} khách · tháng ${pm}: ${tr(K.pdt)}`)}${kpi(`Đơn tuần này (${kpVn(W[0].a)}–${kpVn(W[0].b)})`,nf(W[0].n),`${tr(W[0].v)} · hôm nay ${K.hn.n} đơn${K.hn.n?" "+tr(K.hn.v):""}`)}${kpi("Tỷ lệ tái mua",reP==null?"—":kpPct(reP),`${K.re.length}/${K.buyers.length} khách đã từng mua${preP==null?"":` · T${pm}: ${kpPct(preP)}`}`)}${kpi("Khách mới mua",nf(K.moi.length),`đơn đầu tiên trong kỳ · T${pm}: ${K.pMoi.length}`)}${kpi("Chờ thu tiền",K.owe.length+" đơn",`còn ${tr(oweV)} (đơn trong kỳ)`,K.owe.length?"var(--red)":"")}${kpi("Khách cần chăm",nf(K.late.length),"quá chu kỳ đặt hàng",K.late.length?"var(--red)":"")}</div>`;
  const n60=D2?D2.rows.filter(x=>x.b60>0).sort((a,b)=>b.b60-a.b60).slice(0,2):[];
  const todo=[K.late.length?["red",`Gọi lại ${K.late.length} khách quá chu kỳ`]:null,n60.length?["red","Nhắc nợ 31–60 ngày: "+n60.map(x=>x.customer_name).join(", ")]:null,K.noTier.length?["amb",`Xếp cấp cho ${K.noTier.length} khách`]:null,(K.topOwn&&K.conc>=.8)||K.owners.some(x=>!x.n&&x.nkh)?["amb","Gán người phụ trách khách trên CRM"]:null].filter(Boolean);
  const row=(a,b,c)=>`<div class="row"><span>${esc(a)}</span><b${c?` class="t-red"`:""}>${b}</b></div>`;
  const ch=W[1].v&&W[2].v?W[1].v/W[2].v-1:null;
  const c1=`<div class="tb-team"><h3><span class="tb-ico" style="background:#efecff">🧾</span>Đơn hàng</h3>${row("Hôm nay",`${K.hn.n} đơn${K.hn.n?" · "+tr(K.hn.v):""}`)}${W.map((w,i)=>row(i?`Tuần ${kpVn(w.a)}–${kpVn(w.b)}`:`Tuần này ${kpVn(w.a)}–${kpVn(w.b)}`,`${w.n} đơn · ${tr(w.v)}`)).join("")}
    ${ch!=null&&ch<=-.2?kpAl(["r",`Tuần ${kpVn(W[1].a)}–${kpVn(W[1].b)} giảm ${kpPct(-ch)}`,"Đề xuất: gọi khách đến kỳ đặt hàng, chào nhóm hàng bán chạy."]):ch!=null&&ch>=.2?kpAl(["g",`Tuần ${kpVn(W[1].a)}–${kpVn(W[1].b)} tăng ${kpPct(ch)}`,""]):""}</div>`;
  const c2=`<div class="tb-team"><h3><span class="tb-ico" style="background:#fff4dc">⏳</span>Đơn đang chờ</h3>${row("Chờ duyệt",nf(K.wait.cho))}${row("Đã duyệt, chờ xuất kho",nf(K.wait.xuat))}${row("Kế toán chưa xác nhận",nf(K.wait.kt))}${row("Chưa thu đủ tiền",`${K.owe.length} đơn · ${tr(oweV)}`,K.owe.length)}</div>`;
  const c3=`<div class="tb-team"><h3><span class="tb-ico" style="background:#e6f6ed">🤝</span>Khách cần chăm <span class="pill p-${K.late.length?"red":"grn"}" style="margin-left:auto">${K.late.length} khách</span></h3>${K.late.length?K.late.slice(0,5).map(c=>row(c.name+(c.tier?` (${c.tier})`:""),`${c.days} ngày chưa đặt`)).join(""):`<p class="hint">Không có khách quá chu kỳ.</p>`}
    ${K.late.length?kpAl(["b","Đề xuất","Gọi hỏi tồn kho và chào hàng mới trong tuần; chu kỳ đặt mặc định 30 ngày nếu khách chưa ghi chu kỳ."]):""}</div>`;
  const nn=D2?D2.rows.filter(x=>x.b60+x.b90+x.b90p>0).sort((a,b)=>(b.b60+b.b90+b.b90p)-(a.b60+a.b90+a.b90p)).slice(0,4):[];
  const c4=`<div class="tb-team"><h3><span class="tb-ico" style="background:#fdeceb">💰</span>Khách nợ cần nhắc</h3>${!D2?`<p class="hint">Đang tải công nợ…</p>`:nn.length?nn.map(x=>{const k=x.b90p?["Quá 90 ngày",x.b90p]:x.b90>x.b60?["61–90 ngày",x.b90]:["31–60 ngày",x.b60];return row(x.customer_name,`${k[0]}: ${tr(k[1])}`)}).join(""):`<p class="hint">Không có khách nợ quá 30 ngày.</p>`}
    ${D2&&D2.debt?kpAl([D2.dso>60?"r":"a",`Phải thu ${tr(D2.debt)}${D2.dso!=null?", thu chậm "+D2.dso+" ngày":""}`,"Đề xuất: hẹn lịch thu với từng khách trên, ghi vào CRM."]):""}</div>`;
  const kh=`<section class="card" style="margin-top:12px"><div class="card-h"><h2>Khách hàng</h2><span class="hint">khách mua trong kỳ, tái mua, khách mới, khách tiềm năng chưa mua</span></div><div class="grid kpis">${kpi("Khách mua trong kỳ",nf(K.buyers.length),`tháng ${pm}: ${K.pBuyers.length}`)}${kpi("Khách tái mua",`${K.re.length} · ${reP==null?"—":kpPct(reP)}`,`đã mua trước kỳ${preP==null?"":` · T${pm}: ${K.pRe.length} · ${kpPct(preP)}`}`)}${kpi("Khách mới mua",nf(K.moi.length),`T${pm}: ${K.pMoi.length}`)}${kpi("Khách tiềm năng chưa mua",nf(K.tiem.length),"trên CRM, chưa có đơn nào")}${kpi("Khách tiềm năng mới",K.tiemMoi==null?"—":nf(K.tiemMoi),K.tiemMoi==null?"CRM nhập lại 10/2026 nên chưa đếm theo tháng; từ tháng 11 tính theo ngày tạo khách":"tạo trên CRM trong kỳ, chưa có đơn")}</div></section>`;
  const dRow=n=>D2?D2.rows.filter(x=>(x.owner_name||"")===n):[];
  const sale=`<section class="card" style="margin-top:12px"><div class="card-h"><h2>Top nhân viên sale</h2><span class="hint">xếp theo doanh số kỳ này</span></div>${tbl(["#","Nhân viên","Doanh số",`T${pm}`,"Đơn","Khách mua","Khách mới","Còn phải thu (đơn trong kỳ)","Khách quá chu kỳ","Nợ quá 30 ngày"],K.owners.map((x,i)=>{const d30=dRow(x.n).reduce((a,y)=>a+y.b60+y.b90+y.b90p,0);return `<tr${x.n?"":` style="background:rgba(240,160,32,.08)"`}><td>${x.n?`<span class="tb-rk">${i+1}</span>`:""}</td><td><b>${esc(x.n||"Khách chưa gán người")}</b></td><td class="n">${tr(x.v)}</td><td class="n">${tr(x.pv)}</td><td class="n">${x.don}</td><td class="n">${x.kh.size}</td><td class="n">${x.moi.size}</td><td class="n ${x.no?"t-red":""}">${tr(x.no)}</td><td class="n ${x.late?"t-red":""}">${x.late}</td><td class="n ${d30?"t-red":""}">${D2?tr(d30):"—"}</td></tr>`}))}
    ${K.topOwn&&K.conc>=.8?`<p class="hint">${kpPct(K.conc)} đơn đang gắn tài khoản ${esc(K.topOwn.n)}: gán đúng người phụ trách khách trên CRM để tính đúng từng sale.</p>`:""}</section>`;
  const IT=(KP.d.items||[]),IV=IT.reduce((a,x)=>a+(+x.revenue||0),0);
  const sp=`<section class="card" style="margin-top:12px"><div class="card-h"><h2>Top sản phẩm bán chạy</h2><span class="hint">theo doanh thu đơn đã xuất kho</span></div>${tbl(["#","Sản phẩm","Số bán","Doanh thu","% kênh","Nhóm"],IT.slice(0,8).map((x,i)=>`<tr><td><span class="tb-rk">${i+1}</span></td><td>${esc(x.name||x.sku)}</td><td class="n">${nf(x.qty)}</td><td class="n">${tr(x.revenue)}</td><td class="n">${kpP(+x.revenue||0,IV)}</td><td>${esc(x.group_name||"")}</td></tr>`))}</section>`;
  m.innerHTML=H("Kênh phân phối · Việc của team Sale",pLabel())+kp+
    (todo.length?`<section class="card" style="padding:10px 14px"><div class="tb-todo"><b>Việc cần làm (${todo.length}):</b>${todo.map(t=>pill(t[1],t[0])).join("")}</div></section>`:"")+
    `<div class="tb-teams">${c1}${c2}${c3}${c4}</div>${kh}${sale}${sp}`;
}

function kpBind(m){
  m.querySelectorAll("[data-kptg]").forEach(tr0=>tr0.onclick=()=>{const k=tr0.dataset.kptg;KP.open[k]=!KP.open[k];
    m.querySelectorAll(`[data-kps="${k}"]`).forEach(x=>x.style.display=KP.open[k]?"":"none");const c=m.querySelector(`[data-kpcar="${k}"]`);if(c)c.textContent=KP.open[k]?"▾":"▸"})}

function kpPage(m){
  kpLoad();if(typeof ptLoad==="function")ptLoad();
  const adm=IS_ADMIN_HOST()&&(typeof dhOk!=="function"||dhOk());if(adm)b2bLoad();
  const head=t=>H("Kênh phân phối",pLabel())+`<section class="card"><p class="hint pad">${t}</p></section>`;
  if(KP.err){m.innerHTML=H("Kênh phân phối",pLabel())+`<div class="note red">${esc(KP.err)}</div>`;return}
  if(!KP.d||KP.key!==PERIOD.from+"|"+PERIOD.to){m.innerHTML=head("Đang tải đơn Kênh phân phối…");return}
  const K=kpCalc(KP.d),D2=kpDebt();
  if(!adm){kpOps(m,K,D2);kpBind(m);return}
  if(B2BR.err){m.innerHTML=H("Kênh phân phối",pLabel())+`<div class="note red">${esc(B2BR.err)}</div>`;return}
  const X=b2bChannel("B2B");if(!X){m.innerHTML=head("Đang tải doanh thu…");return}
  if(!X.has){m.innerHTML=head("Kỳ này chưa có đơn Kênh phân phối đã xuất kho.");return}
  const r=tqKenhRows().find(z=>z.k==="B2B");if(!r||r.dt==null){m.innerHTML=head("Đang tải doanh thu…");return}
  kpAdm(m,K,X,r,D2);kpBind(m);if(typeof kp3Bind==="function")kp3Bind(m);
}
/* ---------- 11/12 CEO duyệt demo "Kênh phân phối kiểu dashboard" (demo-kenhpp-dashboard-11-12.html, theo Shopee, Facebook) ----------
   5 ô số so cùng ngày tháng trước → cơ cấu doanh thu theo cấp khách + 4 ô bấm mở chi tiết → công nợ + doanh thu, chi phí, lợi nhuận → top sản phẩm, top sale.
   Cột phải "Việc cần làm": cảnh báo, đề xuất cũ giữ nguyên + việc đọc từ số; bấm mở cửa sổ có nút mở trang xử lý, Giao việc.
   Quy tắc CEO 11/12: không bỏ, chỉ thêm, dời. Lỗi thì kpAdm tự về bản cũ. */
const KP3={mang:"",hideAl:0,V:[],pn:{},prev:{}};
/* Kỳ trước = cùng ngày tháng trước (kỳ ≤ 31 ngày). Tính bằng cách tạm đổi kỳ sang kỳ trước, dùng đúng hàm của trang; số tải về giữ riêng, không đè số kỳ đang xem. */
async function kp3PrevLoad(pf,pt){const k=pf+"|"+pt;if(KP3.prev[k])return;KP3.prev[k]={busy:1};
  try{KP3.prev[k]={d:await svApi("/api/dashboards/b2b-sku?from="+pf+"&to="+pt)}}catch(e){KP3.prev[k]={err:1}}if(PAGE==="bc_b2b")renderMain()}
function kp3Prev(){
  const len=kpDays(PERIOD.from,PERIOD.to)+1;if(len>31||typeof fbdShiftMonth!=="function")return null;
  const pf=fbdShiftMonth(PERIOD.from),pt=fbdShiftMonth(PERIOD.to),k=pf+"|"+pt,c=KP3.prev[k];
  if(!c){kp3PrevLoad(pf,pt);return null}if(!c.d)return null;
  if(c.out)return c.out;
  const P0=PERIOD,B0={data:B2BR.data,key:B2BR.key};let out=null;
  try{PERIOD={...P0,from:pf,to:pt};B2BR.data=c.d;B2BR.key=pf+"|"+pt;
    const K=kpCalc(KP.d),X=b2bChannel("B2B"),r=tqKenhRows().find(z=>z.k==="B2B");
    const S=typeof dtSoCp==="function"?dtSoCp(pf,pt):null,gd=(S&&S.gd&&S.gd.b2b)||{};
    const cp=(X&&X.bonus||0)+Object.values(gd).reduce((a,t)=>a+(+t||0),0)+(r&&r.luong||0);
    out={pf,pt,dt:r&&r.dt,gv:r&&r.gv!=null?r.gv:X&&X.cost,cp,lai:r&&r.lai,don:K.cur.length,kh:K.buyers.length,moi:K.moi.length,tiers:new Map(K.tiers.map(t=>[t.n,t.v]))}}
  catch(e){console.error("Kênh phân phối: không tính được kỳ trước",e)}
  finally{PERIOD=P0;B2BR.data=B0.data;B2BR.key=B0.key}
  c.out=out;return out}
function kp3(m,c){
  const {K,X,r,D2,dt,gv,cv,ngv,cp,cpL,lai,chia,hasChia,ln,whyChia,miss,AL,tiNote,head,no,top,sale,ban,tRows,cg,src}=c;
  const P=kp3Prev(),pl=P?kpVn(P.pf)+"–"+kpVn(P.pt):"";
  /* kỳ trước quá nhỏ (dưới 1/4) thì ghi số kỳ trước, không ghi % cho khỏi rối */
  const chg=(a,b,low,bare)=>{if(!P||!b||a==null)return "";if(b<a/4)return `<span class="hint">kỳ trước ${tr(b)}</span>`;const v=(a-b)/b,up=v>=0;return `<b class="${up!==!!low?"tq3-up":"tq3-dn"}">${up?"↑":"↓"} ${kpP(Math.abs(a-b),b)}</b>${bare?"":" so kỳ trước"}`};
  const SD={grn:"#17915f",amb:"#f5a524",red:"#d92d20"};
  const kt=(l,v,ch,sub,tt,st)=>`<div class="card tq3-k kp3-k" title="${esc(tt||"")}"><div class="tq3-hd">${kpIco(l)}<small>${esc(l)}</small>${st?`<i class="tq3-sd" style="background:${SD[st]}"></i>`:""}</div><div class="tq3-v">${v}</div><small class="kp3-1">${ch||"&nbsp;"}</small><small class="kp3-2">${sub}${tt?` <span class="hint" style="cursor:help">ⓘ</span>`:""}</small></div>`;
  const kp=`<div class="tq3-kp">${kt("Doanh thu thực",tr(dt),chg(dt,P&&P.dt),`${nf(X.orders)} đơn · ${K.buyers.length} khách`,`${nf(X.orders)} đơn đã duyệt · ${K.buyers.length} khách`)}
   ${kt("Doanh thu dự kiến",tr(dt+K.du.v),`<span class="hint">+${tr(K.du.v)} chưa xuất kho</span>`,nf(K.du.n)+" đơn đã duyệt",`${tr(K.du.v)} của ${nf(K.du.n)} đơn đã duyệt chưa xuất kho${K.du.cu?` (${tr(K.du.cu)} đặt từ trước kỳ)`:""}${K.du.cd?` · chưa tính ${nf(K.du.cd)} đơn chờ duyệt ${tr(K.du.cdv)}`:""}`)}
   ${kt("Giá vốn",X.cover?tr(gv):"—",X.cover?chg(gv,P&&P.gv,1):"",X.cover?kpP(gv,cv)+(ngv?` · <span class="tq3-dn">thiếu ${tr(ngv)}</span>`:" doanh thu có giá vốn"):"chưa có giá vốn",X.cover?`${kpP(gv,cv)} doanh thu hàng có giá vốn (${tr(cv)})${ngv?` · ${tr(ngv)} hàng chưa có giá vốn`:""}`:"",ngv?"amb":"")}
   ${kt("Chi phí kênh",tr(cp),chg(cp,P&&P.cp,1),kpP(cp,dt)+" doanh thu",`${kpP(cp,dt)} doanh thu${cpL.length?" · "+cpL.map(x=>x.n.replace(/ \(.*\)/,"")+" "+tr(x.t)).join(", "):""}`)}
   ${kt("Lãi đóng góp kênh",lai==null?"—":`<span class="${lai<0?"tq3-dn":""}">${tr(lai)}</span>`,lai==null?"":chg(lai,P&&P.lai),lai==null?"chưa có giá vốn":kpP(lai,dt)+" · trước chi chung","",lai==null?"":lai<0?"red":"grn")}</div>`;
  /* cơ cấu doanh thu theo cấp khách: bảng cũ (bấm cấp xem khách) + so cùng kỳ */
  const tR=tRows.replace(/(<tr class="tb-tg" data-kptg="t(\d+)">[\s\S]*?<td class="n">)([^<]*)(<\/td>)/g,(all,a,i,v,e)=>{const t=K.tiers[+i];const pv=P&&t?P.tiers.get(t.n):0;return a+v+(t&&t.v&&pv?` <small class="kp3-cg">${chg(t.v,pv,0,1)}</small>`:"")+e});
  const co=`<section class="card kp3-co"><h2>Cơ cấu doanh thu <span class="hint" style="font-weight:400;font-size:12px" title="theo cấp khách · đơn đã xuất kho ${esc(pLabel())} · bấm cấp để xem khách">theo cấp khách ⓘ</span></h2>
   <div class="kp3-dn"><div class="tb-donut" style="background:conic-gradient(${cg||"#ddd 0 100%"})"><div class="ct">Doanh thu<b>${tr(K.dt)}</b></div></div>
   <table class="tb-src kp3-t"><thead><tr><th>Cấp khách</th><th class="n">Doanh thu</th><th>Tỷ trọng</th><th class="n">Khách</th><th class="n">Cả tháng ${K.pym.slice(5)}</th></tr></thead><tbody>${tR}</tbody></table></div>${tiNote||""}
   ${K.noTier.length?`<p class="hint">${K.noTier.length} khách (${tr(K.noTierV)}) chưa xếp cấp nên chưa áp đúng bảng giá và thưởng cấp.</p>`:""}</section>`;
  /* bốn ô bấm mở chi tiết */
  const lt=K.late[0];
  const q4=[["no","Phải thu",D2?tr(D2.debt):"…",D2&&D2.dso!=null?`DSO <span class="${D2.dso>60?"tq3-dn":""}">${D2.dso} ngày</span>`:"",D2?"quá 90 ngày "+tr(D2.b90p):"đang tải công nợ"],
    ["don","Đơn hàng, khách",nf(X.orders)+" đơn",P?chg(K.cur.length,P.don):"",`${K.buyers.length} khách mua · ${K.moi.length} khách mới`],
    ["xuat","Chưa xuất kho",tr(K.du.v),nf(K.du.n)+" đơn đã duyệt",K.du.cu?tr(K.du.cu)+" đặt từ trước kỳ":"đặt trong kỳ"],
    ["late","Khách quá chu kỳ",nf(K.late.length)+" khách","chu kỳ mặc định 30 ngày",lt?"lâu nhất "+lt.days+" ngày":"không có"],
    ["ln","Lãi ròng kênh",ln==null?"chưa có số":tr(ln),"chi chung phân bổ: "+(hasChia?tr(chia):"—"),hasChia?kpP(ln,dt)+" · sau chi chung":"chờ chia chi chung"]];
  /* CEO 11/12 tối: hàng ô thứ hai thẳng cột với 5 ô số trên cùng */
  const qH=`<div class="tq3-kp kp3-q5">${q4.map(([k,l,v,s1,s2])=>`<div class="card tq3-k kp3-k tq3-tile${KP3.mang===k?" sel":""}" data-kp3o="${k}"><div class="tq3-hd">${kpIco(l)}<small>${esc(l)}</small></div><div class="tq3-v">${v}</div><small class="kp3-1">${s1||"&nbsp;"}</small><small class="kp3-2">${s2||"&nbsp;"}</small><span class="tq3-go">Xem chi tiết ▾</span></div>`).join("")}</div>`;
  const kv=(l,v,s2)=>`<div class="tq2-kv"><span>${esc(l)}</span><b>${v}</b>${s2?`<small class="hint">${s2}</small>`:""}</div>`;
  KP3.pn={no:["Công nợ",()=>D2?kv("Phải thu",tr(D2.debt),D2.rows.length+" khách")+kv("DSO",D2.dso==null?"—":D2.dso+" ngày",D2.rev90?"doanh thu 90 ngày "+tr(D2.rev90):"")+kv("≤30 ngày",tr(D2.b30))+kv("31–60 ngày",tr(D2.b60))+kv("61–90 ngày",tr(D2.b90))+kv("Quá 90 ngày",tr(D2.b90p),"theo ngày đơn")+kv("Nợ cũ chưa có ngày",tr(D2.old),D2.nOld?D2.nOld+" khách":""):`<p class="hint">Đang tải công nợ…</p>`],
    don:["Đơn hàng, khách",()=>kv("Đơn đã xuất kho",nf(K.cur.length),P?chg(K.cur.length,P.don):"")+kv("Khách mua",nf(K.buyers.length),P?chg(K.buyers.length,P.kh):"")+kv("Khách mới",nf(K.moi.length),P?"kỳ trước "+P.moi:"")+kv("Đơn đã duyệt chưa xuất",nf(K.du.n),tr(K.du.v))+kv("Đơn chờ duyệt",nf(K.du.cd),tr(K.du.cdv))+kv("Đơn chưa kế toán xác nhận",nf(K.wait.kt),"")],
    xuat:["Chưa xuất kho",()=>kv("Đơn đã duyệt chưa xuất",nf(K.du.n),tr(K.du.v))+kv("Đặt từ trước kỳ",tr(K.du.cu),"")+kv("Đơn chờ duyệt",nf(K.du.cd),tr(K.du.cdv))],
    late:["Khách quá chu kỳ",()=>K.late.slice(0,8).map(x=>kv(x.name,x.days+" ngày",[x.tier,x.spent?tr(x.spent)+" đã mua":""].filter(Boolean).join(" · "))).join("")+(K.late.length>8?kv("Còn lại",nf(K.late.length-8)+" khách",""):"")],
    ln:["Lãi ròng kênh",()=>kv("Lãi đóng góp kênh",lai==null?"—":tr(lai),lai==null?"":kpP(lai,dt))+kv("Chi phí chung phân bổ",hasChia?tr(chia):"—",hasChia?"theo Quy tắc phân bổ ở Sổ chi phí":whyChia)+kv("Lãi ròng kênh",ln==null?"chưa có số":tr(ln),ln==null?"chờ chi chung":kpP(ln,dt))]};
  if(KP3.mang&&!KP3.pn[KP3.mang])KP3.mang="";
  /* doanh thu, chi phí, lợi nhuận gọn: đủ dòng bảng Cơ cấu chi phí cũ */
  const CP=(gv||0)+ngv+cp;
  const pb=(l,v,sub,col)=>`<div class="fbv3-pb"><small>${l}</small><b style="color:${col}">${v}</b><em>${sub}</em></div>`;
  const it=(k,l,v,col,h,sub)=>{const has=sub&&sub.length;return `<div class="fbv3-pi${has?" tg":""}"${has?` data-kp3t="${k}"`:""}><span>${has?`<u data-car="p${k}">▸</u>`:"<u></u>"}<i style="background:${col}"></i>${esc(l)}${h?` <span class="tb2-i" title="${esc(h)}">ⓘ</span>`:""}</span><b>${v==null?'<span class="hint">chưa có số</span>':kpF(v)}</b><em>${v==null?"":kpP(v,dt)}</em></div>`
    +(has?sub.map(x=>`<div class="fbv3-pi sub" data-kp3s="${k}" hidden><span><u></u>${esc(x.n)}</span><b>${kpF(x.t)}</b><em>${kpP(x.t,dt)}</em></div>`).join(""):"")};
  const missL=miss.map(x=>({n:x.sku+" "+(x.name||""),t:x.rev}));
  const plH=`<section class="card"><h2>Doanh thu, chi phí, lợi nhuận</h2><div class="fbv3-pr">${pb("Doanh thu thực",tr(dt),"","#1f2433")}<span class="fbv3-op">−</span>${pb("Chi phí",tr(CP),kpP(CP,dt),"#e5383b")}<span class="fbv3-op">=</span>${pb("Lãi đóng góp",lai==null?"—":tr(lai),lai==null?"":kpP(lai,dt),lai<0?"#d92d20":"#17915f")}</div>
   ${it("gv","Giá vốn hàng bán",X.cover?gv:null,"#1e5bb8",X.cover?`giá vốn SKU của ${tr(cv)} hàng`:"chưa có giá vốn")}
   ${ngv?it("miss",`Hàng chưa có giá vốn (${miss.length} mã)`,ngv,"#c9c7d6","không ước, không tính lãi phần này",missL):""}
   ${it("cp","Chi phí kênh",cp,"#b06ab3",cpL.length?"":"chưa có khoản nào",cpL)}
   <div class="fbv3-pi" style="font-weight:700"><span><u></u>Lãi đóng góp kênh <span class="tb2-i" title="phần hàng có giá vốn, trước chi chung">ⓘ</span></span><b>${kpF(lai)}</b><em>${lai==null?"":kpP(lai,dt)}</em></div>
   ${it("ch","Chi phí chung phân bổ",hasChia?chia:null,"#5d6d8e",hasChia?"theo Quy tắc phân bổ ở Sổ chi phí":whyChia)}
   <div class="fbv3-pi fbv3-pn"><span><u></u>Lãi ròng kênh</span><b>${ln==null?'<span class="hint">chưa có số</span>':kpF(ln)}</b><em>${ln==null?"":kpP(ln,dt)}</em></div>
   <p class="hint" style="font-size:11.5px;margin:8px 0 0">Các khoản chi phí kênh tự hiện khi có số trong Sổ chi phí: quảng cáo, thưởng tháng, thưởng quý, vận chuyển, chương trình khuyến mại, hàng mẫu, lương sale…</p></section>`;
  /* việc cần làm: cảnh báo, đề xuất cũ + việc đọc từ số */
  const go=(l,pg)=>({l,f:()=>tq2Go(pg)});
  const lv={r:"red",a:"amb",g:"grn",b:"blu"};
  const AA=AL.c.concat(AL.d).map(a=>{const t=a[1],ai=a[3]||"";return {c:lv[a[0]]||"blu",t,s:[a[2],ai].filter(Boolean).join(" · "),de:"",
    go:/nợ|DSO/i.test(t)?go("Mở Công nợ khách hàng","phai_thu"):/giá vốn|biên/i.test(t)?go("Mở Giá vốn SKU","sku"):/khách|doanh thu|doanh số/i.test(t)?go("Mở Khách hàng","cr_kh"):null,
    who:/kế toán/i.test(ai+t)?/kế toán/i:/sale/i.test(ai)?/sale/i:null}});
  const V=[];
  if(K.du.n)V.push({c:"amb",t:`${nf(K.du.n)} đơn đã duyệt chưa xuất kho · ${tr(K.du.v)}`,s:K.du.cu?tr(K.du.cu)+" đặt từ trước kỳ":"",de:"Kho xếp lịch xuất các đơn đặt sớm trước; báo Sale đơn nào thiếu hàng.",go:go("Mở Đơn hàng","cr_dn"),who:/kho/i});
  if(K.late.length)V.push({c:"amb",t:`${nf(K.late.length)} khách quá chu kỳ đặt hàng`,s:K.late.slice(0,3).map(x=>x.name+" "+x.days+" ngày").join(", "),de:"Gọi lại khách quá chu kỳ trong tuần này, ưu tiên khách đã mua nhiều.",go:go("Mở Khách hàng","cr_kh"),who:/sale/i,
    hd:["Khách","Quá chu kỳ","Cấp","Đã mua"],rows:K.late.slice(0,40).map(x=>[x.name,x.days+" ngày",x.tier||"",x.spent?tr(x.spent):"—"])});
  if(K.wait.kt)V.push({c:"amb",t:`${nf(K.wait.kt)} đơn chưa kế toán xác nhận`,s:"",de:"Kế toán xác nhận đơn để công nợ và doanh thu khớp.",go:go("Mở Đơn hàng","cr_dn"),who:/kế toán/i});
  if(K.owe.length)V.push({c:"blu",t:`${nf(K.owe.length)} đơn trong kỳ còn nợ ${tr(K.owe.reduce((a,o)=>a+o.left,0))}`,s:[...new Set(K.owe.map(o=>(K.C.get(o.customer_id)||{}).name).filter(Boolean))].slice(0,3).join(", "),de:"Sale theo dõi thu tiền các đơn mới xuất.",go:go("Mở Công nợ khách hàng","phai_thu"),who:/sale/i,
    hd:["Khách","Ngày xuất","Còn nợ"],rows:K.owe.slice(0,40).map(o=>[(K.C.get(o.customer_id)||{}).name||"",kpVn(o.ship_day),tr(o.left)])});
  tq3BoCut("kpp",AA);tq3BoCut("kpp",V);
  KP3.V=AA.concat(V);
  const al=(x,i)=>`<button type="button" class="tq3-al" data-kp3v="${i}">${kpIco("Cảnh báo",{red:"red",amb:"amb",grn:"grn"}[x.c]||"")}<span class="tq3-at"><b>${esc(x.t)}</b>${x.s?`<small>${esc(x.s)}</small>`:""}${x.de?`<span class="tq3-dx">Đề xuất: ${esc(x.de.replace(/^./,ch=>ch.toLowerCase()))}</span>`:""}</span></button>`;
  const nC=AL.c.length;
  const sideH=`<aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2><button type="button" class="tq3-x" data-kp3hide>Ẩn</button></div>
   <h3>Cảnh báo · ${nC}</h3>${nC?AA.slice(0,nC).map((x,i)=>al(x,i)).join(""):`<p class="hint">Không có cảnh báo.</p>`}
   ${AL.d.length?`<h3>Đề xuất · ${AL.d.length}</h3>${AA.slice(nC).map((x,i)=>al(x,nC+i)).join("")}`:""}
   <h3>Việc cần xử lý · ${V.length}</h3><div class="tq3-sub">đọc từ số trang này</div>${V.length?V.map((x,i)=>al(x,AA.length+i)).join(""):`<p class="hint">Không có việc nào.</p>`}${tq3BoLine("kpp")}
   <h3>Tình trạng số liệu</h3>${ban}</aside>`;
  const nAl=V.length+AA.filter(x=>x.c!=="grn").length;
  /* CEO 11/12 tối: thanh tuổi nợ không ghi chữ, chú thích từng nhóm bên dưới; bảng khách nợ cuộn ~6 dòng, cao bằng khung lãi lỗ bên phải.
     4 số công nợ (phải thu, DSO, quá 90 ngày, nợ cũ) dời vào ô Phải thu + chi tiết. */
  const no3=!D2?no:(()=>{const T=D2.debt||1,AG=[["≤30 ngày","≤30",D2.b30,"#17804a"],["31–60 ngày","31–60",D2.b60,"#f0a020"],["61–90 ngày","61–90",D2.b90,"#e07a3f"],["Quá 90 ngày","Quá 90",D2.b90p,"#c0392b"],["Nợ cũ chưa có ngày đơn","Chưa có ngày",D2.old,"repeating-linear-gradient(45deg,#c0392b 0 6px,#d8604f 6px 12px)"]];
    const rows=D2.rows.slice().sort((a,b)=>b.official_debt-a.official_debt),t2=v=>v?tr(v):"—";
    return `<section class="card"><h2>Công nợ Kênh phân phối <span class="hint" style="font-weight:400;font-size:12px"${D2.old?` title="Nợ cũ chưa có ngày (${tr(D2.old)}) là dư nợ cũ chưa nối với đơn nào nên chưa biết đã quá 90 ngày hay chưa. Khi nhập đủ ngày đơn, số sẽ tự vào đúng cột tuổi nợ."`:""}>tính đến ${kpVn(D2.asOf)} · ${D2.rows.length} khách đang nợ${D2.old?" ⓘ":""}</span></h2>
     <div class="kp3-ag">${AG.filter(a=>a[2]>0).map(a=>`<i style="width:${(a[2]/T*100).toFixed(2)}%;background:${a[3]}" title="${esc(a[0])} ${tr(a[2])}"></i>`).join("")}</div>
     <div class="kp3-lg">${AG.map((a,j)=>`<div title="${esc(a[0])}"><span><i style="background:${a[3]}"></i>${esc(a[1])}</span><b class="${j>=3&&a[2]?"tq3-dn":""}">${t2(a[2])}</b><em>${a[2]?kpP(a[2],T):""}</em></div>`).join("")}</div>
     <div class="kp3-sc"><table><thead><tr><th>Khách</th><th class="n">Đang nợ</th><th class="n">≤30</th><th class="n">31–60</th><th class="n">61–90</th><th class="n">Quá 90</th><th class="n" title="Nợ cũ chưa có ngày đơn">Chưa có ngày</th><th class="n">Lâu nhất</th></tr></thead><tbody>${rows.map(x=>`<tr><td class="kp3-nm" title="${esc(x.customer_name)}">${esc(x.customer_name)}</td><td class="n"><b>${t2(x.official_debt)}</b></td><td class="n">${t2(x.b30)}</td><td class="n">${t2(x.b60)}</td><td class="n">${t2(x.b90)}</td><td class="n${x.b90p?" t-red":""}">${t2(x.b90p)}</td><td class="n${x.old?" t-red":""}">${t2(x.old)}</td><td class="n">${x.oldest_days?x.oldest_days+" ngày":"—"}</td></tr>`).join("")}</tbody></table></div></section>`})();
  const lateH=`<section class="card"><h2>Khách quá chu kỳ đặt hàng <span class="hint" style="font-weight:400;font-size:12px">${nf(K.late.length)} khách · chu kỳ mặc định 30 ngày</span></h2>
   ${K.late.length?`<div class="kp3-sc"><table><thead><tr><th>Khách</th><th>Cấp</th><th class="n">Quá chu kỳ</th><th class="n">Đã mua</th></tr></thead><tbody>${K.late.map(x=>`<tr><td class="kp3-nm" title="${esc(x.name)}">${esc(x.name)}</td><td>${esc(x.tier||"")}</td><td class="n${x.days>x.cyc+15?" t-red":""}">${x.days} ngày</td><td class="n">${x.spent?tr(x.spent):"—"}</td></tr>`).join("")}</tbody></table></div>`:`<p class="hint">Không có khách nào quá chu kỳ.</p>`}</section>`;
  /* CEO 11/12 duyệt demo nhóm chỉ số trang kênh (kenhcs.js): 6 ô chính → cơ cấu doanh số | 5 chỉ số phụ | Việc cần làm → cơ cấu chi phí | dòng lợi nhuận.
     Doanh số = đơn đã duyệt (đã xuất kho + chưa xuất). Cơ cấu theo cấp khách, công nợ, khách quá chu kỳ, bảng sale, top giữ ở dưới. */
  if(typeof kc4Lay==="function"){
    const ds=dt+K.du.v,cpP=P?(P.gv||0)+(P.cp||0):null;
    const kpT=[{l:"Doanh số",v:tr(ds),s:nf(X.orders+K.du.n)+" đơn đã duyệt",tt:`đã xuất kho ${tr(dt)} + đã duyệt chưa xuất ${tr(K.du.v)}${K.du.cd?` · chưa tính ${nf(K.du.cd)} đơn chờ duyệt ${tr(K.du.cdv)}`:""}`},
      {l:"Doanh thu thực",v:tr(dt),ch:chg(dt,P&&P.dt),s:"đã xuất kho · "+nf(X.orders)+" đơn",o:"don"},
      {l:"Chi phí kênh",v:tr(CP),ch:chg((gv||0)+cp,cpP,1),s:kpP(CP,dt)+" doanh thu thực"},
      {l:"Chi phí chung phân bổ",v:hasChia?tr(chia):"",na:hasChia?"":"chưa phân bổ",s:hasChia?kpP(chia,dt)+" doanh thu thực":"chưa chia cho kênh",o:"ln"},
      {l:"Lãi đóng góp kênh",v:lai==null?"":`<span class="${lai<0?"tq3-dn":""}">${tr(lai)}</span>`,na:lai==null?"chưa có số":"",ch:lai==null?"":chg(lai,P&&P.lai),s:lai==null?"chưa có giá vốn":kpP(lai,dt)+" doanh thu thực",st:lai==null?"":lai<0?"red":"grn",o:"ln"},
      {l:"Lợi nhuận ròng kênh",v:ln==null?"":tr(ln),na:ln==null?"chưa có số":"",s:ln==null?"chờ chi phí chung":kpP(ln,dt)+" doanh thu thực",o:"ln"}];
    /* CEO 11/12: thêm KHTN mới, Khách mua lần đầu; ô có biểu đồ nhỏ theo ngày / tuổi nợ cho khỏi trống */
    const dd=[];for(let d=PERIOD.from;d<=PERIOD.to&&d<=K.today;d=kpAdd(d,1))dd.push(d);
    const byD=f=>dd.map(d=>K.cur.filter(o=>o.ship_day===d).reduce((a,o)=>a+f(o),0)),spD=(a,c)=>typeof tq3Sp==="function"?tq3Sp(a,c):"";
    const nD=byD(()=>1),vD=byD(kpRev);
    const agB=D2&&D2.debt?`<div class="kc4-ag">${[[D2.b30,"#17804a"],[D2.b60,"#f0a020"],[D2.b90,"#e07a3f"],[D2.b90p,"#c0392b"],[D2.old,"#d8604f"]].filter(a=>a[0]>0).map(a=>`<i style="width:${(a[0]/D2.debt*100).toFixed(2)}%;background:${a[1]}"></i>`).join("")}</div><div style="display:flex;gap:6px;white-space:nowrap;font-size:10.5px;color:#8a91a5;margin-top:4px">${[["≤30","#17804a"],["31–90","#f0a020"],[">90","#c0392b"]].map(([n,c])=>`<span><i style="display:inline-block;width:7px;height:7px;border-radius:2px;background:${c};margin-right:3px"></i>${n}</span>`).join("")}</div>`:"";
    const nm=id=>(K.C.get(id)||{}).name||"",li=R=>R.length?`<div class="kc4-li">${R.slice(0,3).map(([a,b])=>`<div><span title="${esc(a)}">${esc(a)}</span><b>${b}</b></div>`).join("")}</div>`:"";
    const tmL=(K.tiem||[]).filter(c=>String(c.created_at||"").slice(0,10)>=PERIOD.from&&String(c.created_at||"").slice(0,10)<=PERIOD.to).map(c=>[c.name||"",kpVn(String(c.created_at).slice(0,10))]);
    const moiL=K.moi.map(id=>[nm(id),K.cur.filter(o=>o.customer_id===id).reduce((a,o)=>a+kpRev(o),0)]).sort((a,b)=>b[1]-a[1]).map(([n,v])=>[n,tr(v)]);
    const duTop=(K.du.L||[]).slice().sort((a,b)=>kpRev(b)-kpRev(a)).map(o=>[nm(o.customer_id)+" · đặt "+kpVn(o.order_date),tr(kpRev(o))]);
    const subT=[{l:"Số đơn",v:nf(X.orders),s:"đã xuất kho · "+K.buyers.length+" khách mua"+(P?" · "+chg(K.cur.length,P.don,0,1):""),sp:spD(nD,"#1e5bb8"),o:"don"},
      {l:"Giá trị đơn TB",v:X.orders?tr(dt/X.orders):"—",s:"doanh thu thực / đơn",sp:spD(vD,"#7a5af8"),o:"don"},
      {l:"Phải thu",v:D2?tr(D2.debt):"…",red:!!(D2&&D2.b90p),s:D2?(D2.dso!=null?"DSO "+D2.dso+" ngày · ":"")+"quá 90 ngày "+tr(D2.b90p):"đang tải công nợ",sp:agB,o:"no"},
      {l:"KHTN mới",v:K.tiemMoi==null?"—":nf(K.tiemMoi),s:K.tiemMoi==null?"CRM đếm theo ngày tạo khách từ 11/2026":"khách tiềm năng tạo trên CRM trong kỳ · "+nf(K.tiem.length)+" KHTN chưa mua",sp:li(tmL),o:"don"},
      {l:"Khách mua lần đầu",v:nf(K.moi.length),s:(K.buyers.length?kpP(K.moi.length,K.buyers.length)+" khách mua":"")+" · kỳ trước "+nf(K.pMoi.length),sp:li(moiL),o:"don"},
      {l:"Khách quá chu kỳ",v:nf(K.late.length)+" khách",s:"chu kỳ 30 ngày"+(lt?" · lâu nhất "+lt.days+" ngày":""),sp:li(K.late.map(x=>[x.name,x.days+" ngày"])),o:"late"},
      {l:"Chưa xuất kho",v:tr(K.du.v),s:nf(K.du.n)+" đơn đã duyệt"+(K.du.cu?" · "+tr(K.du.cu)+" đặt từ trước kỳ":" đặt trong kỳ"),sp:li(duTop),wide:3,o:"xuat"}];
    /* CEO 11/12: ô cơ cấu hàng 1 dùng Cơ cấu doanh thu theo cấp khách (bỏ Cơ cấu doanh số), bảng gọn hai dòng */
    const coT=co.replace('<table class="tb-src kp3-t">',`<table class="tb-src kp3-t kc4-5l" style="--l5:'cả tháng ${K.pym.slice(5)}: '">`);
    const costR=[{l:"Giá vốn hàng bán",v:X.cover?gv:null,col:"#3c9a2e",h:X.cover?`giá vốn SKU của ${tr(cv)} hàng`:"chưa có giá vốn"}]
      .concat(ngv?[{l:`Hàng chưa có giá vốn (${miss.length} mã)`,v:ngv,col:"#8fd18a",h:"không ước, không tính lãi phần này",sub:missL}]:[])
      .concat([{l:"Chi phí kênh (ship, thưởng, hoa hồng…)",v:cp,col:"#1e5bb8",h:cpL.length?"Sổ chi phí":"chưa có khoản nào",sub:cpL}]);
    m.innerHTML=head+(typeof FBV3_CSS==="string"?FBV3_CSS:"")+KP3_CSS+`<div class="tq3x kc4x${KP3.hideAl?" closed":""}"><div class="tq2-head"><button type="button" class="tq3-open" data-kp3al>Việc cần làm (${nAl})</button></div>
     ${kc4Lay({kp:kpT,co:coT,sub:subT,side:sideH,cost:kc4Cost(costR,dt,CP,"kp4"),flow:kc4Flow(dt,CP,lai,hasChia?chia:null,ln),on:KP3.mang,at:"data-kp3o"})}
     <div class="tq3-bot"><section class="card tq3-pn" id="kp3-pn"${KP3.mang?"":" hidden"}></section><div class="tq3-g kp3-eq">${no3}${lateH}</div><div class="kp3-sale">${sale}</div>${top}</div></div>`
     +srcNote(src+(P?` So kỳ trước: ${kpVn(P.pf)}–${kpVn(P.pt)}/${P.pt.slice(0,4)} (cùng ngày tháng trước).`:""));
    return}
  m.innerHTML=head+(typeof FBV3_CSS==="string"?FBV3_CSS:"")+KP3_CSS+`<div class="tq3x${KP3.hideAl?" closed":""}"><div class="tq2-head"><button type="button" class="tq3-open" data-kp3al>Việc cần làm (${nAl})</button></div>
   <div>${kp}${qH}</div>${sideH}
   <div class="tq3-bot"><section class="card tq3-pn" id="kp3-pn"${KP3.mang?"":" hidden"}></section><div class="tq3-g kp3-eq">${no3}${plH}</div><div class="tq3-g kp3-eq">${co}${lateH}</div><div class="kp3-sale">${sale}</div>${top}</div></div>`
   +srcNote(src+(P?` So kỳ trước: ${kpVn(P.pf)}–${kpVn(P.pt)}/${P.pt.slice(0,4)} (cùng ngày tháng trước).`:""));
}
const KP3_CSS=`<style>.kp3-sale th{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;vertical-align:bottom;line-height:1.25}.kp3-q5{margin-top:10px}.kp3-q5 .tq3-tile{display:flex;flex-direction:column}.kp3-q5 .tq3-go{margin-top:auto;padding-top:6px;text-align:center}
.tq3-g.kp3-eq{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:stretch}.kp3-eq>.card{display:flex;flex-direction:column;margin:0}@media(max-width:1000px){.tq3-g.kp3-eq{grid-template-columns:minmax(0,1fr)}}
/* bảng trong khung đôi: cao theo khung bên phải (contain:size), tối thiểu ~5 dòng, còn lại cuộn */.kp3-sc{flex:1 1 0;min-height:230px;contain:size;overflow:auto;border:1px solid #eef0f5;border-radius:10px;margin-top:8px}.kp3-sc table{width:100%;border-collapse:collapse}.kp3-sc thead th{position:sticky;top:0;background:#f6f7fb;z-index:1}.kp3-sc td,.kp3-sc th{white-space:nowrap;padding:7px 6px;font-size:12px;border-bottom:1px solid #f1f2f6}.kp3-nm{max-width:160px;overflow:hidden;text-overflow:ellipsis}
.kp3-ag{display:flex;height:10px;border-radius:6px;overflow:hidden;margin:6px 0 8px}.kp3-ag i{display:block}
.kp3-lg{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.kp3-lg div{border:1px solid #eef0f5;border-radius:8px;padding:6px 8px;font-size:11.5px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.kp3-lg i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:5px;vertical-align:-1px}.kp3-lg b{display:block;font-size:14px;color:#1f2433;margin-top:2px}.kp3-lg b.tq3-dn{color:#d92d20}.kp3-lg em{font-style:normal;font-size:11px}@media(max-width:1000px){.kp3-lg{grid-template-columns:repeat(3,minmax(0,1fr))}}
.kp3-k .kp3-1,.kp3-k .kp3-2{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;line-height:18px;margin:0}.kp3-k .kp3-2{color:#8a91a5}
.tq3-g.kp3-g1{grid-template-columns:minmax(0,1fr)}.kp3-g1 .kp3-q{grid-template-columns:repeat(4,minmax(0,1fr))}@media(min-width:1700px){.tq3-g.kp3-g1{grid-template-columns:minmax(0,1.45fr) minmax(0,1fr)}.kp3-g1 .kp3-q{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:900px){.kp3-g1 .kp3-q{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:1100px){.tq3-g.kp3-g2{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}}
.kp3-q .tq3-tile small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kp3-dn{display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;align-items:center}.kp3-t{width:100%}.kp3-t td,.kp3-t th{padding:5px 6px!important;font-size:12.5px;white-space:nowrap}.kp3-cg{font-size:11px}
.kp3-g2 .tb-bar div{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 3px}.kp3-g2 table td,.kp3-g2 table th{white-space:normal}
@media(max-width:700px){.kp3-dn{grid-template-columns:1fr}.kp3-dn .tb-donut{margin:auto}}</style>`;
function kp3Md(i){
  const x=KP3.V[i];if(!x)return;
  openPop(`<div class="tq3-md"><div class="tq3-mh">${kpIco("Cảnh báo",{red:"red",amb:"amb",grn:"grn"}[x.c]||"")}<div><h2>${esc(x.t)}</h2><p>${esc(x.s||"")}</p></div></div>${x.de?`<div class="tq3-mde">Đề xuất: ${esc(x.de.replace(/^./,ch=>ch.toLowerCase()))}</div>`:""}
   <div class="tq3-mact">${x.go?`<button type="button" class="btn pri" data-kp3go>${esc(x.go.l)} ↗</button>`:""}<button type="button" class="btn" data-kp3give>Giao việc</button><button type="button" class="btn" data-kp3bo>Bỏ qua</button></div>
   ${x.rows&&x.rows.length?`<div class="tq3-tw"><table class="tq3-t"><thead><tr>${x.hd.map((h,j)=>`<th${j?' class="n"':""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${x.rows.map(r=>`<tr>${r.map((v,j)=>`<td class="${j?"n":"w"}">${esc(String(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:""}</div>`);
  const p=document.getElementById("popIn");if(!p)return;
  const g=p.querySelector("[data-kp3go]");if(g)g.onclick=()=>{closePop(true);try{x.go.f()}catch(e){console.error(e)}};
  p.querySelector("[data-kp3bo]").onclick=()=>tq3BoSet("kpp",x.t);
  p.querySelector("[data-kp3give]").onclick=()=>{closePop(true);ccGive({k:"kpp3:"+PERIOD.from+":"+x.t,t:x.t,s:x.s,de:x.de||x.t,who:x.who})}}
function kp3Bind(m){
  /* CEO 11/12: trang không có dòng "Phân tích kênh" nên nút "Việc cần làm" (khi đã Ẩn cột phải) lên thanh tiêu đề, không chiếm một hàng riêng */
  setTimeout(()=>{document.querySelectorAll(".topbar .kp3-top").forEach(x=>x.remove());const h=m.querySelector(".tq3x>.tq2-head"),ob=h&&h.querySelector(".tq3-open"),ph=document.querySelector(".topbar .ph");
    if(ob&&ph&&h.children.length===1){const c=ob.cloneNode(true);[...c.attributes].forEach(a=>{if(a.name.startsWith("data-"))c.removeAttribute(a.name)});c.classList.add("kp3-top");Object.assign(c.style,{margin:"0 0 0 14px",fontSize:"13px",padding:"6px 12px"});
      c.onclick=()=>ob.isConnected?ob.click():c.remove();ph.append(c);h.style.display="none";
      if(!document.getElementById("kp3-top-css")){const st=document.createElement("style");st.id="kp3-top-css";st.textContent=".topbar .kp3-top{display:none!important}body:has(.tq3x.closed .kp3-q5) .topbar .kp3-top{display:inline-block!important}";document.head.append(st)}}},0);tq3BoBind(m);
  const box=m.querySelector(".tq3x");if(!box)return;const pn=box.querySelector("#kp3-pn");
  const draw=()=>{box.querySelectorAll("[data-kp3o]").forEach(x=>x.classList.toggle("sel",x.dataset.kp3o===KP3.mang));const p=KP3.pn[KP3.mang];pn.hidden=!p;
    pn.innerHTML=p?`<div class="tq3-ph"><h2>Chi tiết · ${p[0]}</h2><button type="button" class="tq3-x" data-kp3x>Đóng ✕</button></div><div class="tq3-mets">${p[1]()}</div>`:""};
  draw();
  box.addEventListener("click",e=>{const el=s=>e.target.closest(s);let x;
    if((x=el("[data-kp3o]"))){KP3.mang=KP3.mang===x.dataset.kp3o?"":x.dataset.kp3o;draw();if(KP3.mang)pn.scrollIntoView({behavior:"smooth",block:"nearest"})}
    else if(el("[data-kp3x]")){KP3.mang="";draw()}
    else if((x=el("[data-kp3v]")))kp3Md(+x.dataset.kp3v);
    else if((x=el("[data-kp3t]"))){const k=x.dataset.kp3t,R=box.querySelectorAll(`[data-kp3s="${k}"]`),o=R.length&&R[0].hidden;R.forEach(r=>r.hidden=!o);const u=box.querySelector(`[data-car="p${k}"]`);if(u)u.textContent=o?"▾":"▸"}
    else if(el("[data-kp3hide]")){if(innerWidth>1380){KP3.hideAl=1;box.classList.add("closed")}else box.classList.remove("drawer")}
    else if(el("[data-kp3al]")){if(innerWidth>1380){KP3.hideAl=0;box.classList.remove("closed")}else box.classList.toggle("drawer")}})}
(function(){if(typeof document==="undefined"||document.getElementById("kpp-css"))return;const s=document.createElement("style");s.id="kpp-css";s.textContent=`
.kp-lay{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;align-items:start}@media(max-width:1000px){.kp-lay{grid-template-columns:1fr}}
.kp-halves{display:grid;grid-template-columns:1fr 1fr;gap:22px}@media(max-width:1000px){.kp-halves{grid-template-columns:1fr}}
.kp-h2{font-size:16px;margin:0 0 2px}.kp-h4{font-size:11.5px;text-transform:uppercase;letter-spacing:.4px;opacity:.65;margin:10px 0 6px}`;document.head.appendChild(s)})();
