/* =====================================================================
   MỤC TIÊU THÁNG Ở TỔNG QUAN VẬN HÀNH (chị Hoa duyệt mẫu 07/12/2026:
   https://claude.ai/artifact/6HTPvzknR8LZuTz5w3CnfQ)
   - Dòng đầu: doanh số toàn công ty so mục tiêu tháng (Kế hoạch doanh thu). Sau đó mỗi phòng một dòng.
   - Bấm một dòng: cửa sổ từng người (Content là từng kênh) đạt / mục tiêu / % đạt.
   - Nút "Đặt mục tiêu tháng" (chỉ CEO): chị đặt là có hiệu lực ngay. Lưu đúng chỗ các phòng đang dùng:
     Digital = adsTargets (trang Hiệu quả Ads), Kênh phân phối / OEM = chỉ tiêu từng sale của báo cáo kênh,
     Sale kênh bán lẻ = mtNguoi (mới). Content đặt số video theo kênh ở Kế hoạch Content.
   - Tháng = tháng của ngày cuối ô thời gian trên cùng (quy tắc một ô thời gian).
   Tên toàn cục bắt đầu bằng "mtq" / "MTQ".
   ===================================================================== */
const MTQ={kpp:{},fbw:0};
/* trang báo cáo từng phòng → mã phòng. 08/12 chị Hoa: bỏ ở Tổng quan Content (trùng ô Mục tiêu tháng của trang, mục tiêu Content không chỉ là số video) */
const MTQ_PG={adshieuqua:"dg",fb_sale:"sl"};
const mtqYm=()=>PERIOD.to.slice(0,7);
function mtqFrac(ym){const [y,m]=ym.split("-").map(Number),nd=new Date(y,m,0).getDate(),t=iso(new Date());if(t.slice(0,7)>ym)return 1;if(t.slice(0,7)<ym)return 0;return +t.slice(8,10)/nd}
function mtqDays(ym){const [y,m]=ym.split("-").map(Number),e=iso(new Date(y,m,0)),t=iso(new Date());return fbdRange(ym+"-01",e<t?e:t)}
async function mtqKpp(ch,ym){const k=ch+"|"+ym,c=MTQ.kpp[k];if(c&&(c.busy||Date.now()-c.at<300000))return;
  const o=MTQ.kpp[k]={busy:true,at:Date.now(),staff:c?c.staff:null,t:c?c.t:null,th:c?c.th:null};
  try{const [y,m]=ym.split("-").map(Number),to=iso(new Date(y,m,0));
    const [r,t]=await Promise.all([svApi(`/api/kpp/report?from=${ym}-01&to=${to}&channel=${ch}`),svApi(`/api/kpp/targets?channel=${ch}`)]);
    o.staff=(r&&r.staff)||[];o.t=(t&&t.targets)||{};o.th=(t&&t.thresholds)||{}}catch(e){o.err=1}
  o.busy=false;mtqRe()}
/* vẽ lại trang đang mở (Tổng quan hoặc trang phòng) khi số tải xong */
function mtqRe(){if((PAGE==="exec"||MTQ_PG[PAGE]||PAGE==="viectoi")&&!svTyping())renderMain()}
/* Digital: cùng nguồn với bảng xếp hạng nhân sự ở trang Hiệu quả Ads Facebook (adsday.js), tính cả tháng ym */
function mtqDgRows(ym){if(typeof adfLive!=="function")return null;const D_=adfLive();if(!D_)return null;
  const [y,m]=ym.split("-").map(Number),e=ym+"-"+String(new Date(y,m,0).getDate()).padStart(2,"0"),{C}=adfAgg(D_,D_.keys.filter(k=>k>=ym+"-01"&&k<=e));
  return ["Việt Anh","Thảo","Duẩn"].map(w=>({id:w,n:w,t:+adfTarget(w,ym)||0,a:adfSum(C.filter(x=>x.owner===w)).rev||0}))}
/* Các phòng: rows = [{id, n (tên), t (mục tiêu), a (đã đạt)}] ; u: "d" đồng, "v" video */
function mtqDeps(ym,only){
  const d=D(),L=[],w=k=>!only||only.includes(k);
  if(w("dg"))try{if(typeof adfLive==="function"){const R=mtqDgRows(ym);L.push({k:"dg",n:"Digital",cs:"Doanh số từ Ads Facebook",u:"d",load:!R,rows:R||[]});if(!R&&!MTQ.adw){MTQ.adw=1;setTimeout(mtqRe,4000)}throw 0}const AP=(typeof KDX!=="undefined"&&KDX.adsPeople)||[],A=typeof adsSum==="function"?adsSum():{};
    if(AP.length)L.push({k:"dg",n:"Digital",cs:"Doanh số từ Ads Facebook",u:"d",rows:AP.map(p=>{const t0=((d.adsTargets||{})[ym]||{})[p.n];return {id:p.n,n:p.n,t:+(t0!=null?t0:(typeof adsTarget==="function"?adsTarget(p.n):p.kpi))||0,a:(A[p.n]&&A[p.n].dt)||0}})})}catch(e){}
  if(w("ct"))try{if(typeof cmTT==="function"){const K=cmTT();L.push({k:"ct",n:"Content & Media",cs:"Video lên kênh",u:"v",rows:K.map(k=>({id:k,n:cmKn(k)+(cmOwner(k)?" · "+cmOwner(k):""),uid:((d.kenhPT||{})[k]||{}).chinh||"",t:+cmKT(ym,k)||0,a:cmAir(ym,k)})).filter(r=>r.t||r.a)})}}catch(e){}
  if(w("sl"))try{if(typeof fbsLoad==="function")fbsLoad();const P=typeof fbsPeople==="function"?fbsPeople(mtqDays(ym)):null,ts=((d.mtNguoi||{})[ym]||{}).sl||{};
    if(P)L.push({k:"sl",n:"Sale kênh bán lẻ",cs:"Doanh thu Facebook",u:"d",rows:P.list.filter(x=>x.u&&x.tao>0&&!/chưa gán|tài khoản quản lý/i.test(x.n)).map(x=>({id:x.n,n:x.n,t:+ts[x.n]||0,a:x.dt||0}))});
    else if(!MTQ.fbw){MTQ.fbw=1;setTimeout(mtqRe,5000)}}catch(e){}
  [["pp","Sale B2B (Kênh phân phối)"],["oem","Sale gia công (Kênh OEM)"]].filter(([ch])=>w(ch)).forEach(([ch,n])=>{mtqKpp(ch,ym);const o=MTQ.kpp[ch+"|"+ym];
    if(!o||!o.staff){L.push({k:ch,n,cs:"Doanh thu",u:"d",load:!(o&&o.err),rows:[]});return}
    L.push({k:ch,n,cs:"Doanh thu",u:"d",rows:o.staff.map(s=>({id:s.id,n:s.name,t:+o.t[s.id]||0,a:+s.revenue||0})).filter(r=>r.t||r.a)})});
  return L}
const mtqF=(v,u)=>u==="v"?nf(Math.round(v))+" video":tr(v);
const mtqPill=(a,t,f)=>{if(!t)return `<span class="hint">chưa đặt</span>`;const p=a/t,c=p>=1||p>=f?"grn":p>=f*.8?"amb":"red";return pill(Math.round(p*100)+"%",c)};
const mtqBar=(a,t,f)=>{if(!t)return "";const p=a/t,c=p>=1||p>=f?"#16a34a":p>=f*.8?"#f08c00":"#e5383b";return `<div class="mtqbar"><i style="width:${Math.min(100,p*100)}%;background:${c}"></i></div>`};
function mtqCard(m,ym,f,L){
  let co=null;try{const g=typeof mtGet==="function"?mtGet(ym):null;const tb=m.querySelector(".xkenh table"),tots=tb?[...tb.querySelectorAll("tr.tot")]:[],all=tots.find(r=>/tất cả kênh/i.test(r.textContent));
    if(all){const H=[...tb.querySelectorAll("thead th")].map(x=>x.textContent.trim()),iD=H.findIndex(h=>/^Doanh/.test(h));co={t:g&&g.tong||0,a:cqtNum((all.children[iD]||{}).textContent)}}}catch(e){}
  const row=(k,n,cs,a,t,u,cl,ld)=>`<tr class="${cl||""}" ${k?`data-mtq="${k}"`:""}><td>${n}</td><td class="hint">${cs}</td><td class="n">${ld?`<span class="hint">đang tải…</span>`:t?`<b>${mtqF(a,u)}</b> / ${mtqF(t,u)}`:a?`<b>${mtqF(a,u)}</b>`:"—"}</td><td>${mtqBar(a,t,f)}</td><td class="n">${t?mtqF(Math.round(t*f),u):"—"}</td><td class="n">${ld?"":mtqPill(a,t,f)}</td></tr>`;
  const sum=(D0,x)=>D0.rows.reduce((s,r)=>s+r[x],0);
  const [y,mo]=ym.split("-").map(Number),nd=new Date(y,mo,0).getDate();
  return `<section class="card flush mtq"><div class="card-h pad"><h2>Mục tiêu tháng ${mo}</h2><span class="hint">đã qua ${Math.round(f*nd)}/${nd} ngày · bấm một dòng để xem từng người</span><span class="sp"></span>${execFull()?`<button class="btn sm" id="mtq-set">Đặt mục tiêu tháng</button>`:""}</div>
   <div class="tbl"><table><thead><tr><th>Phòng</th><th>Chỉ tiêu chính</th><th class="n">Đã đạt / mục tiêu</th><th style="width:16%">Tiến độ</th><th class="n">Cần tới hôm nay</th><th class="n">% đạt</th></tr></thead><tbody>
   ${co?row("","Toàn công ty","Doanh số tất cả kênh",co.a,co.t,"d","co"):""}${L.map(D0=>row(D0.k,esc(D0.n),D0.cs,sum(D0,"a"),sum(D0,"t"),D0.u,"",D0.load)).join("")}</tbody></table></div></section>`}
function mtqOpen(D0,ym,f){
  const R=D0.rows.slice().sort((a,b)=>(b.t?b.a/b.t:-1)-(a.t?a.a/a.t:-1));
  openPop(`<h2 style="margin:0">${esc(D0.n)} · mục tiêu tháng ${+ym.slice(5)}</h2><p class="hint" style="margin:2px 0 10px">${D0.cs} · ${D0.k==="ct"?"từng kênh, người giữ kênh":"từng người"}</p>
   ${R.length?`<div class="tbl"><table><thead><tr><th>${D0.k==="ct"?"Kênh · giữ kênh":"Người"}</th><th class="n">Đã đạt / mục tiêu</th><th style="width:22%">Tiến độ</th><th class="n">Cần tới hôm nay</th><th class="n">% đạt</th></tr></thead><tbody>${R.map(r=>`<tr><td>${esc(r.n)}</td><td class="n">${r.t?`<b>${mtqF(r.a,D0.u)}</b> / ${mtqF(r.t,D0.u)}`:`<b>${mtqF(r.a,D0.u)}</b>`}</td><td>${mtqBar(r.a,r.t,f)}</td><td class="n">${r.t?mtqF(Math.round(r.t*f),D0.u):"—"}</td><td class="n">${mtqPill(r.a,r.t,f)}</td></tr>`).join("")}</tbody></table></div>`:`<p class="empty">Chưa có số trong tháng.</p>`}`)}
/* Ghi mục tiêu vào đúng chỗ phòng đang dùng: Digital = adsTargets, Sale bán lẻ = mtNguoi[ym].sl. V = {tên: đồng | null} */
function mtqApply(dt,k,ym,V){let o;
  if(k==="dg"){dt.adsTargets=dt.adsTargets||{};o=dt.adsTargets[ym]=dt.adsTargets[ym]||{}}
  else if(k==="sl"){dt.mtNguoi=dt.mtNguoi||{};const g=dt.mtNguoi[ym]=dt.mtNguoi[ym]||{};o=g.sl=g.sl||{}}else return;
  Object.entries(V).forEach(([n,v])=>{if(v==null)delete o[n];else o[n]=v})}
function mtqStore(k,ym){const d=D();return k==="dg"?((d.adsTargets||{})[ym]||{}):k==="sl"?(((d.mtNguoi||{})[ym]||{}).sl||{}):{}}
/* Trần quảng cáo theo kênh: chỉ nhập ở "Đặt mục tiêu tháng" (CEO chốt 08/12: một chỗ thôi).
   Ô TikTok cũng ghi sang trang Mục tiêu chi phí của TikTok Ads để hai nơi không lệch. */
const MTQ_TRAN=[["fb","Facebook"],["tts","TikTok Shop"],["spe","Shopee"]];
const mtqPc=v=>v?String(+(v*100).toFixed(1)).replace(".",","):"";
const mtqTranInp=(ym,k)=>`<input type="text" inputmode="decimal" class="mtqtran" data-tran="${k}" value="${mtqPc(adsTranThang(ym)[k])}" placeholder="${k==="tts"?30:35}" style="width:80px;text-align:right">`;
function mtqTranRead(root){const V={};root.querySelectorAll(".mtqtran").forEach(i=>{const n=parseFloat(String(i.value).replace(",","."));V[i.dataset.tran]=n>0&&n<=100?n/100:null});return V}
async function mtqTranSave(ym,V){
  const cu=adsTranThang(ym),doi=MTQ_TRAN.filter(([k])=>(V[k]||null)!==(cu[k]||null)).map(x=>x[0]);
  if(!doi.length)return;
  DB.mutate(ME.name,`đặt trần quảng cáo tháng ${ym}`,d=>{d.qcTran=d.qcTran||{};const o=Object.assign({},d.qcTran[ym]);MTQ_TRAN.forEach(([k])=>{if(V[k])o[k]=V[k];else delete o[k]});d.qcTran[ym]=o});
  if(!doi.includes("tts"))return;
  try{const g=((await svApi(`/api/hub/tiktok-ads/data?from=${ym}-01&to=${ym}-01`))||{}).goals||{},M=g.months||{},k=Object.keys(M).filter(x=>x<=ym).sort().pop(),cur=k?M[k]:{total:0,g:{}};
    await svApi("/api/hub/tiktok-ads/goals",{method:"PUT",body:JSON.stringify({month:ym,groups:g.groups||[],total:V.tts?+(V.tts*100).toFixed(2):0,pct:cur.g||{}})});if(typeof TTA!=="undefined")TTA.key=""}
  catch(e){toast("Trần TikTok đã lưu, nhưng chưa chép sang trang Mục tiêu chi phí TikTok: "+e.message)}}
function mtqSet(L,ym){
  const pv=typeof plYmAdd==="function"?plYmAdd(ym,-1):"",E=L.filter(x=>["dg","sl","pp","oem"].includes(x.k)&&x.rows.length),ct=L.find(x=>x.k==="ct");
  const inp=(D0,r)=>`<input type="number" min="0" step="0.1" class="mtqin" data-mk="${D0.k}" data-mid="${esc(r.id)}" value="${r.t?Math.round(r.t/1e5)/10:""}" placeholder="0">`;
  openDrawerHTML(`<h2>Đặt mục tiêu tháng ${+ym.slice(5)}/${ym.slice(0,4)}</h2><p class="hint">Chị đặt ở đây là có hiệu lực ngay, hiện luôn ở trang của phòng và nhân sự. Đơn vị: triệu đồng. Để trống là chưa đặt.</p>
   <div class="acts" style="justify-content:flex-start"><button type="button" class="btn sm" id="mtq-copy">Chép từ tháng trước</button></div>
   ${E.map(D0=>`<section class="mtqsec"><h3>${esc(D0.n)} <small>${D0.cs}${D0.k==="pp"||D0.k==="oem"?" · chỉ tiêu này dùng chung mọi tháng":""}</small></h3><table>${D0.rows.map(r=>`<tr><td>${esc(r.n)}</td><td class="n">${inp(D0,r)} tr</td></tr>`).join("")}</table></section>`).join("")}
   ${ct?`<section class="mtqsec"><h3>Content & Media <small>số video theo kênh</small></h3><p class="hint" style="margin:8px 12px">Content đặt số video từng kênh ở Kế hoạch Content (Lead Content gửi, chị duyệt).</p></section>`:""}
   <section class="mtqsec"><h3>Trần quảng cáo <small>% chi quảng cáo trên doanh thu · để trống là 35%, TikTok Shop 30% (TikTok tính trước thuế)</small></h3><table>${MTQ_TRAN.map(([k,n])=>`<tr><td>${n}</td><td class="n">${mtqTranInp(ym,k)} %</td></tr>`).join("")}</table></section>
   <div class="acts"><button class="btn pri" id="mtq-save">Lưu, áp dụng ngay</button></div>`);
  const cp=$("#mtq-copy");if(cp)cp.onclick=()=>{const d=D(),a=(d.adsTargets||{})[pv]||{},s=((d.mtNguoi||{})[pv]||{}).sl||{};
    document.querySelectorAll(".mtqin").forEach(i=>{const v=i.dataset.mk==="dg"?a[i.dataset.mid]:i.dataset.mk==="sl"?s[i.dataset.mid]:null;if(v)i.value=Math.round(v/1e5)/10});
    document.querySelectorAll(".mtqtran").forEach(i=>{const v=adsTranThang(pv)[i.dataset.tran];if(v)i.value=mtqPc(v)});toast("Đã chép số tháng trước, bấm Lưu để áp dụng")};
  $("#mtq-save").onclick=async()=>{const V={},TR=mtqTranRead(document.getElementById("drawerIn"));await mtqTranSave(ym,TR);document.querySelectorAll(".mtqin").forEach(i=>{(V[i.dataset.mk]=V[i.dataset.mk]||{})[i.dataset.mid]=i.value===""?null:Math.round((+String(i.value).replace(",",".")||0)*1e6)});
    if(V.dg||V.sl)DB.mutate(ME.name,`đặt mục tiêu tháng ${ym}`,dt=>{if(V.dg)mtqApply(dt,"dg",ym,V.dg);if(V.sl)mtqApply(dt,"sl",ym,V.sl)});
    for(const ch of ["pp","oem"]){if(!V[ch])continue;const o=MTQ.kpp[ch+"|"+ym];if(!o||!o.t)continue;const t=Object.assign({},o.t);Object.entries(V[ch]).forEach(([k,v])=>{if(v)t[k]=v;else delete t[k]});
      try{await svApi("/api/kpp/targets",{method:"PUT",body:JSON.stringify({channel:ch,targets:t,thresholds:o.th||{}})});o.t=t}catch(e){toast("Chưa lưu được chỉ tiêu "+(ch==="oem"?"Kênh OEM":"Kênh phân phối")+": "+e.message)}}
    toast("Đã lưu mục tiêu tháng");closeDrawer();renderMain()}}
function mtqCss(){if(document.getElementById("mtq-css"))return;const s=document.createElement("style");s.id="mtq-css";s.textContent=`
body .mtq{margin-top:16px}body .mtq .card-h{display:flex;align-items:center;gap:8px}body .mtq .card-h .sp{flex:1}
body .mtq tbody tr[data-mtq]{cursor:pointer}body .mtq tbody tr[data-mtq]:hover td{background:#f7f9ff}body .mtq tr.co td{background:#fafbfc;font-weight:500}
body .mtq td b{font-weight:400}.mtqbar{height:6px;background:#eef0f3;border-radius:9px;overflow:hidden;min-width:80px}.mtqbar i{display:block;height:100%;border-radius:9px}
.mtqsec{border:1px solid #eef0f3;border-radius:8px;margin-top:12px}.mtqsec h3{font-size:14px;font-weight:600;margin:0;padding:9px 12px;background:#f6f7f9;border-radius:8px 8px 0 0}.mtqsec h3 small{font-weight:400;color:#7a8190;font-size:12.5px}
.mtqsec table{width:100%;border-collapse:collapse}.mtqsec td{padding:6px 12px;border-top:1px solid #f1f3f6}.mtqin{width:100px;text-align:right}`;document.head.appendChild(s)}
{const _ex=PAGES.exec;if(_ex)PAGES.exec=function(m){
  const r=_ex.apply(this,arguments);
  try{if(typeof IS_ADMIN_HOST==="function"&&IS_ADMIN_HOST())return r;if(!execFull())return r;
    const row=m.querySelector(".xrow2");if(!row||m.querySelector(".mtq"))return r;
    mtqCss();const ym=mtqYm(),f=mtqFrac(ym),L=mtqDeps(ym);
    m.insertAdjacentHTML("beforeend",mtqCard(m,ym,f,L));/* chị Hoa 08/12: Mục tiêu tháng để cuối trang */
    m.querySelectorAll("[data-mtq]").forEach(t=>t.onclick=()=>{const D0=L.find(x=>x.k===t.dataset.mtq);if(D0&&!D0.load)mtqOpen(D0,ym,f)});
    const b=m.querySelector("#mtq-set");if(b)b.onclick=()=>mtqSet(L,ym);
  }catch(e){console.error(e)}
  return r}}

/* ---------- Đợt 2 (mẫu duyệt 07/12: https://claude.ai/artifact/99YHsfBMtMcXx9L9vhPbSU) ----------
   - Trang báo cáo từng phòng (Ads Facebook, Tổng quan Content, Hoạt động Sale bán lẻ): thêm một dòng Mục tiêu tháng ở trên cùng, bấm xem từng người.
   - Lead / trưởng phòng: "Đề xuất mục tiêu tháng sau" → lưu d.mtDeXuat → hiện ở "Chờ chị duyệt" (Tổng quan vận hành). Chị Duyệt thì ghi vào chỗ phòng đang dùng, Trả lại thì báo người gửi.
   - CEO: nút "Đặt mục tiêu tháng" ngay trên dòng, có hiệu lực luôn.
   - Việc của tôi: mỗi người thấy dòng mục tiêu của chính mình.
   Content đặt số video ở Kế hoạch Content (đã có Lead gửi, chị duyệt) nên dòng Content không có nút đề xuất. */
function mtqNext(ym){const [y,m]=ym.split("-").map(Number);return m===12?(y+1)+"-01":y+"-"+String(m+1).padStart(2,"0")}
const mtqMo=ym=>+ym.slice(5)+"/"+ym.slice(0,4);
const mtqTr=v=>v?String(Math.round(v/1e5)/10).replace(".",","):"";
function mtqLine(D0,ym,f){
  const a=D0.rows.reduce((s,r)=>s+r.a,0),t=D0.rows.reduce((s,r)=>s+r.t,0),mo=+ym.slice(5),lead=ME.role==="lead"||ME.role==="truongphong";
  const can=D0.k==="dg"||D0.k==="sl",act=execFull()&&can?`<button class="btn sm" data-mtq-set>Đặt mục tiêu tháng</button>`:lead&&can?`<button class="lnk" data-mtq-dx>Đề xuất mục tiêu tháng sau</button>`:"";
  const ld=D0.load||(D0.k==="sl"&&!D0.rows.length&&!t);
  return `<section class="card mtqln"><div class="lb">Mục tiêu tháng ${mo}<small>${D0.cs}</small></div>
   ${t?`<div class="v"><b>${mtqF(a,D0.u)}</b> / ${mtqF(t,D0.u)}</div><div class="bw">${mtqBar(a,t,f)}</div><span class="v">cần tới hôm nay ${mtqF(Math.round(t*f),D0.u)}</span>${pill("đạt "+Math.round(a/t*100)+"%",a>=t||a/t>=f?"grn":a/t>=f*.8?"amb":"red")}`
     :`<span class="v">${ld?"đang tải…":"Chưa đặt mục tiêu tháng "+mo}</span>`}<span class="sp"></span>${act}</section>`}
/* Lead gửi đề xuất tháng sau */
function mtqDx(D0,ym){
  const nx=mtqNext(ym),d=D(),cho=(d.mtDeXuat||[]).find(x=>x.k===D0.k&&x.ym===nx&&x.st==="cho"),S=mtqStore(D0.k,nx);
  const pre=r=>cho&&cho.v[r.id]!=null?cho.v[r.id]:S[r.id]!=null?S[r.id]:r.t;
  openDrawerHTML(`<h2>Đề xuất mục tiêu tháng ${mtqMo(nx)} · ${esc(D0.n)}</h2>
   <p class="hint">Điền mục tiêu ${esc(D0.cs.charAt(0).toLowerCase()+D0.cs.slice(1))} cho từng người (triệu đồng) rồi gửi chị duyệt. Chị duyệt xong mới có hiệu lực và hiện ở trang của từng nhân sự.${cho?" Đã có bản gửi đang chờ duyệt, gửi lại sẽ thay bản đó.":""}</p>
   <section class="mtqsec"><table><tr><td class="hint">Người</td><td class="n hint">Tháng ${+ym.slice(5)}</td><td class="n hint">Tháng ${+nx.slice(5)}</td></tr>${D0.rows.map(r=>`<tr><td>${esc(r.n)}</td><td class="n hint">${r.t?tr(r.t):"—"}</td><td class="n"><input type="number" min="0" step="0.1" class="mtqin" data-mid="${esc(r.id)}" value="${mtqTr(pre(r))}" placeholder="0"> tr</td></tr>`).join("")}</table></section>
   <div class="acts"><button class="btn pri" id="mtq-send">Gửi chị duyệt</button></div>`);
  $("#mtq-send").onclick=()=>{const V={};document.querySelectorAll(".mtqin").forEach(i=>{V[i.dataset.mid]=i.value===""?null:Math.round((+String(i.value).replace(",",".")||0)*1e6)});
    if(!Object.values(V).some(v=>v)){toast("Chưa điền mục tiêu nào");return}
    const ceo=D().users.filter(u=>u.role==="admin"&&u.active!==false).map(u=>u.id);
    DB.mutate(ME.name,`đề xuất mục tiêu tháng ${nx} · ${D0.n}`,dt=>{dt.mtDeXuat=(dt.mtDeXuat||[]).filter(x=>!(x.k===D0.k&&x.ym===nx&&x.st==="cho"));
      dt.mtDeXuat.push({id:uid("mt"),k:D0.k,n:D0.n,ym:nx,by:ME.id,at:nowISO(),v:V,st:"cho"});
      notifyU(dt,ceo,`🎯 ${ME.name} gửi đề xuất mục tiêu tháng ${mtqMo(nx)} · ${D0.n}, chờ chị duyệt`,"page:exec")});
    toast("Đã gửi chị duyệt");closeDrawer();renderMain()}}
/* Chị duyệt / trả lại */
function mtqReview(id){
  const d=D(),x=(d.mtDeXuat||[]).find(y=>y.id===id);if(!x)return;const S=mtqStore(x.k,x.ym);
  openPop(`<h2 style="margin:0">Duyệt mục tiêu tháng ${mtqMo(x.ym)} · ${esc(x.n)}</h2><p class="hint" style="margin:2px 0 10px">${esc(userName(x.by)||"")} đề xuất · duyệt xong có hiệu lực ngay và hiện ở trang của từng người</p>
   <div class="tbl"><table><thead><tr><th>Người</th><th class="n">Đang đặt</th><th class="n">Đề xuất</th></tr></thead><tbody>${Object.entries(x.v).map(([n,v])=>`<tr><td>${esc(n)}</td><td class="n">${S[n]?tr(S[n]):"—"}</td><td class="n"><b>${v?tr(v):"—"}</b></td></tr>`).join("")}</tbody></table></div>
   <label class="field" style="margin-top:10px">Lời nhắn khi trả lại (không bắt buộc)<input id="mtq-gc"></label>
   <div class="acts" style="justify-content:flex-end"><button class="btn" id="mtq-tl">Trả lại</button><button class="btn pri" id="mtq-ok">Duyệt</button></div>`);
  const done=(ok)=>{const gc=($("#mtq-gc").value||"").trim();
    DB.mutate(ME.name,`${ok?"duyệt":"trả lại"} mục tiêu tháng ${x.ym} · ${x.n}`,dt=>{const y=(dt.mtDeXuat||[]).find(z=>z.id===id);if(!y||y.st!=="cho")return;
      y.st=ok?"duyet":"tra";y.xAt=nowISO();y.xBy=ME.id;if(gc)y.gc=gc;if(ok)mtqApply(dt,y.k,y.ym,y.v);
      notifyU(dt,[y.by],ok?`✅ Chị đã duyệt mục tiêu tháng ${mtqMo(y.ym)} · ${y.n}`:`↩️ Chị trả lại đề xuất mục tiêu tháng ${mtqMo(y.ym)} · ${y.n}${gc?": "+gc:""}`,"")});
    toast(ok?"Đã duyệt, mục tiêu có hiệu lực":"Đã trả lại");closePop(true);renderMain()};
  $("#mtq-ok").onclick=()=>done(true);$("#mtq-tl").onclick=()=>done(false)}
/* Đưa đề xuất vào "Chờ chị duyệt" (canchi.js gọi a.fn khi bấm Xử lý) */
{const _ea=execAttention;execAttention=function(){const out=_ea.apply(this,arguments);
  try{if(execFull())(D().mtDeXuat||[]).filter(x=>x.st==="cho").forEach(x=>out.unshift({w:9,t:`Mục tiêu tháng ${mtqMo(x.ym)} · ${x.n}`,dep:x.n,who:(userName(x.by)||"")+" đề xuất",han:"Chờ duyệt",st:["Chờ duyệt","amb"],btn:"Duyệt",fn:()=>mtqReview(x.id)}))}catch(e){console.error(e)}
  return out}}
/* Dòng mục tiêu của chính mình (Việc của tôi) */
function mtqMine(ym){
  const me=String(ME.name||"").trim(),hit=n=>{n=String(n||"").trim();return n&&(n===me||me.endsWith(" "+n))};
  const out=[];mtqDeps(ym,["dg","ct","sl"]).forEach(D0=>D0.rows.forEach(r=>{if(r.t&&(D0.k==="ct"?r.uid===ME.id:hit(r.n)))out.push({D0,r})}));return out}
function mtqLnCss(){if(document.getElementById("mtq-css3"))return;const s=document.createElement("style");s.id="mtq-css3";s.textContent=`
.mtqln{display:flex;align-items:center;gap:18px;padding:12px 16px;margin:0 0 14px;cursor:pointer;white-space:nowrap}.mtqln:hover{background:#f7f9ff}
.mtqln .lb{font-weight:600}.mtqln .lb small{display:block;font-weight:400;color:#7a8190;font-size:12.5px}
.mtqln .v{font-size:13px;color:#7a8190}.mtqln .v b{font-size:16px;color:#1f2329;font-weight:600}.mtqln .bw{flex:1;max-width:260px}.mtqln .sp{flex:1}
.mtqln .lnk{background:none;border:0;color:#2f6fde;font:inherit;font-size:13px;cursor:pointer;padding:0}`;document.head.appendChild(s)}
function mtqPut(m,html){const h=m.querySelector(".ph");if(h)h.insertAdjacentHTML("afterend",html);else m.insertAdjacentHTML("afterbegin",html)}
Object.keys(MTQ_PG).forEach(pg=>{const _p=PAGES[pg];if(!_p)return;PAGES[pg]=function(m){
  const r=_p.apply(this,arguments);
  try{if(typeof IS_ADMIN_HOST==="function"&&IS_ADMIN_HOST())return r;if(m.querySelector(".mtqln"))return r;
    const k=MTQ_PG[pg],ym=mtqYm(),f=mtqFrac(ym),D0=mtqDeps(ym,[k])[0];if(!D0)return r;
    mtqCss();mtqLnCss();mtqPut(m,mtqLine(D0,ym,f));const ln=m.querySelector(".mtqln");
    ln.onclick=e=>{if(e.target.closest("button"))return;if(D0.rows.length)mtqOpen(D0,ym,f)};
    const s=ln.querySelector("[data-mtq-set]");if(s)s.onclick=()=>mtqSet([D0],ym);
    const x=ln.querySelector("[data-mtq-dx]");if(x)x.onclick=()=>mtqDx(D0,ym);
  }catch(e){console.error(e)}
  return r}});
{const _p=PAGES.viectoi;if(_p)PAGES.viectoi=function(m){
  const r=_p.apply(this,arguments);
  try{if(typeof IS_ADMIN_HOST==="function"&&IS_ADMIN_HOST())return r;if(m.querySelector(".mtqln"))return r;
    const ym=mtqYm(),f=mtqFrac(ym),M=mtqMine(ym);if(!M.length)return r;mtqLnCss();
    mtqPut(m,M.map(({D0,r:x})=>mtqLine({k:"me",n:D0.n,cs:D0.cs+(D0.k==="ct"?" · "+x.n.split(" · ")[0]:""),u:D0.u,rows:[x]},ym,f)).join(""));
  }catch(e){console.error(e)}
  return r}}
