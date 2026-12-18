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
    o.staff=(r&&r.staff)||[];o.col=r&&r.collected!=null?+r.collected:null;o.t=(t&&t.targets)||{};o.th=(t&&t.thresholds)||{}}catch(e){o.err=1}
  o.busy=false;mtqRe()}
/* vẽ lại trang đang mở (Tổng quan hoặc trang phòng) khi số tải xong */
function mtqRe(){if((PAGE==="exec"||MTQ_PG[PAGE]||PAGE==="cv_hs")&&!svTyping())renderMain()}
/* Digital: cùng nguồn với bảng xếp hạng nhân sự ở trang Hiệu quả Ads Facebook (adsday.js), tính cả tháng ym */
function mtqDgRows(ym){if(typeof adfLive!=="function")return null;const D_=adfLive();if(!D_)return null;
  const [y,m]=ym.split("-").map(Number),e=ym+"-"+String(new Date(y,m,0).getDate()).padStart(2,"0"),ks=D_.keys.filter(k=>k>=ym+"-01"&&k<=e),{C}=adfAgg(D_,ks),NG=adfNguon(D_,ks);/* mục tiêu, % CP theo doanh số chốt; real = doanh thu thực để tính lương, thưởng (CEO 09/12) */
  return adfPeople().map(w=>({id:w,n:w,t:+adfTarget(w,ym)||0,a:adfSum(C.filter(x=>x.owner===w)).rev||0,real:(NG.by[w]||{}).real||0}))}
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
    mtpCss();m.insertAdjacentHTML("beforeend",mtpCard(m,ym,f));/* chị Hoa 08/12: Mục tiêu tháng để cuối trang */
    m.querySelectorAll("[data-mtp]").forEach(t=>t.onclick=()=>mtpOpen(t.dataset.mtp,ym,f));
    m.querySelectorAll("[data-mtpst]").forEach(t=>t.onclick=()=>{const [k,id]=t.dataset.mtpst.split("|");mtpStat(k,id,ym)});
    const b=m.querySelector("#mtq-set");if(b)b.onclick=()=>mtpSet(ym);
  }catch(e){console.error(e)}
  return r}}

/* ---------- Đợt 2 (mẫu duyệt 07/12: https://claude.ai/artifact/99YHsfBMtMcXx9L9vhPbSU) ----------
   - Trang báo cáo từng phòng (Ads Facebook, Tổng quan Content, Hoạt động Sale bán lẻ): thêm một dòng Mục tiêu tháng ở trên cùng, bấm xem từng người.
   - Lead / trưởng phòng: "Đề xuất mục tiêu tháng sau" → lưu d.mtDeXuat → hiện ở "Chờ chị duyệt" (Tổng quan vận hành). Chị Duyệt thì ghi vào chỗ phòng đang dùng, Trả lại thì báo người gửi.
   - CEO: nút "Đặt mục tiêu tháng" ngay trên dòng, có hiệu lực luôn.
   - (08/12: dòng ở Việc của tôi bỏ, mục tiêu từng người hiện ở Hiệu suất công việc, xem Đợt 3.)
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
    const s=ln.querySelector("[data-mtq-set]");if(s)s.onclick=()=>{mtpCss();mtpSet(ym,D0.k)};
    const x=ln.querySelector("[data-mtq-dx]");if(x)x.onclick=()=>mtqDx(D0,ym);
  }catch(e){console.error(e)}
  return r}});

/* ---------- Đợt 3: mục tiêu theo từng phòng (chị Hoa duyệt mẫu 08/12: https://claude.ai/artifact/Eo17qGVoEjPQ7KVFceDGT3) ----------
   - Khung "Đặt mục tiêu tháng": chọn phòng → mục tiêu chung của team + từng người + mục tiêu khác (không đo bằng số, chị tự ghi).
   - Ghi vào đúng chỗ phòng đang dùng (không tạo chỗ nhập trùng):
     Digital: adsPlan[tháng]["Tổng"|người].rev/.budget/.test + adsTargets (như Kế hoạch Ads), trần = qcTran.
     Sale bán lẻ: doanh thu từng người = mtNguoi[tháng].sl. Kênh phân phối / OEM: doanh thu từng sale = chỉ tiêu báo cáo kênh (/api/kpp/targets).
     Content: số video theo kênh chỉ để xem (Lead gửi, chị duyệt ở Kế hoạch Content).
     Chỉ số chưa có chỗ lưu (ngân sách test, số đơn, khách mới, thu công nợ, GMV, chỉ số tự thêm, mục tiêu khác) = d.mtPhong[tháng][phòng].
   - Tổng quan vận hành: mỗi chỉ số team một dòng; mục tiêu khác bấm nhãn để đánh dấu Đạt / Chưa đạt.
   - Hiệu suất công việc: khung "Mục tiêu tháng" của người đang chọn (thay dòng ở Việc của tôi). Tên toàn cục "mtp". */
/* [mã, tên, đơn vị d=đồng n=số v=video p=tỷ lệ, chiều up/cost/cap, chỉ xem] */
const MTP={dr:{},cur:"dg",D:{
 dg:{n:"Digital",sub:"Ads Facebook",T:[["rev","Doanh thu từ Ads","d","up"],["budget","Chi phí quảng cáo","d","cost"],["test","Ngân sách test","d","cost"],["cap","Trần chi QC / doanh thu","p","cap"]],P:[["rev","Doanh thu","d"],["budget","Chi phí QC","d"]]},
 sl:{n:"Sale bán lẻ",sub:"chốt đơn Facebook",T:[["rev","Doanh thu Facebook","d","up"],["don","Số đơn chốt","n","up"],["huy","Tỷ lệ hủy tối đa","p","cap"]],P:[["rev","Doanh thu","d"],["don","Số đơn chốt","n"]]},
 pp:{n:"Kênh phân phối",sub:"Sale B2B",T:[["rev","Doanh thu","d","up"],["kh","Khách mới","n","up"],["thu","Thu công nợ","d","up"]],P:[["rev","Doanh thu","d"],["kh","Khách mới","n"]]},
 oem:{n:"OEM",sub:"Sale gia công",T:[["rev","Doanh thu","d","up"],["kh","Khách mới","n","up"]],P:[["rev","Doanh thu","d"],["kh","Khách mới","n"]]},
 ct:{n:"Content & Media",sub:"video, GMV",T:[["vid","Video lên kênh","v","up",1],["gmv","GMV từ video","d","up"]],P:[["vid","Video","v",1],["gmv","GMV","d"]]}}};
const MTP_K=["dg","sl","pp","oem","ct"];
const mtpMp=(ym,k,d)=>(((d||D()).mtPhong||{})[ym]||{})[k]||{};
const mtpHit=(full,n)=>{full=String(full||"").trim();n=String(n||"").trim();return !!n&&(full===n||full.endsWith(" "+n)||n.startsWith(full+" "))};
function mtpTeamM(k,ym){return MTP.D[k].T.concat((mtpMp(ym,k).extra||[]).map(x=>[x.k,x.n,x.u,"up",0,1]))}
/* người / kênh của phòng: [{id, n, uid?}] */
function mtpPeople(k,ym){const d=D();
  if(k==="dg")return adfPeople().map(n=>({id:n,n}));
  if(k==="sl"){const P=typeof fbsPeople==="function"?fbsPeople(mtqDays(ym)):null,S=new Set(P?P.list.filter(x=>x.u&&x.tao>0&&!/chưa gán|tài khoản quản lý/i.test(x.n)).map(x=>x.n):[]);
    Object.keys(((d.mtNguoi||{})[ym]||{}).sl||{}).forEach(n=>S.add(n));return [...S].map(n=>({id:n,n}))}
  if(k==="pp"||k==="oem"){const o=MTQ.kpp[k+"|"+ym];return o&&o.staff?o.staff.map(s=>({id:s.id,n:s.name})):[]}
  if(k==="ct")return typeof cmTT==="function"?cmTT().map(c=>({id:c,n:cmKn(c)+(cmOwner(c)?" · "+cmOwner(c):""),uid:((d.kenhPT||{})[c]||{}).chinh||""})):[];return []}
/* mục tiêu đang đặt */
function mtpGetT(k,ym,m,raw){/* raw: chỉ số chị đã đặt, không tính mức mặc định / cộng từng người */const d=D(),mp=mtpMp(ym,k,d);
  if(k==="dg"){const P=(((d.adsPlan||{})[ym]||{})["Tổng"])||{};if(m==="cap"&&adsTranThang(ym).fb)return adsTranThang(ym).fb;if((m==="rev"||m==="budget"||m==="test")&&P[m])return P[m]}
  if(k==="ct"&&m==="vid")return typeof cmKT==="function"?cmTT().reduce((s,c)=>s+(+cmKT(ym,c)||0),0)||null:null;
  const v=(mp.team||{})[m];if(v!=null)return v;if(raw)return null;
  if(m==="cap"&&k==="dg")return .35;if(m==="huy"&&k==="sl")return .2;/* mức web đang dùng khi chưa đặt riêng */
  if(MTP.D[k].P.some(c=>c[0]===m)){const s=mtpPeople(k,ym).reduce((a,p)=>a+(+mtpGetP(k,ym,p.id,m)||0),0);return s||null}/* chưa đặt mục tiêu team: cộng từng người */
  return null}
function mtpGetP(k,ym,id,m){const d=D(),mp=mtpMp(ym,k,d);
  if(k==="dg"){if(m==="rev")return +adfTarget(id,ym)||null;if(m==="budget")return ((((d.adsPlan||{})[ym]||{})[id])||{}).budget||null}
  if(k==="sl"&&m==="rev")return +((((d.mtNguoi||{})[ym]||{}).sl||{})[id])||null;
  if((k==="pp"||k==="oem")&&m==="rev"){const o=MTQ.kpp[k+"|"+ym];return o&&o.t?+o.t[id]||null:null}
  if(k==="ct"&&m==="vid")return +cmKT(ym,id)||null;
  const v=((mp.ppl||{})[id]||{})[m];return v==null?null:v}
/* số đã đạt trong tháng: {team:{m}, ppl:{id:{m}}}; null = chưa có số tự động */
function mtpAct(k,ym){const T={},P={},d=D();
  try{if(k==="dg"&&typeof adfLive==="function"){const D_=adfLive();if(D_){const [y,mo]=ym.split("-").map(Number),e=ym+"-"+String(new Date(y,mo,0).getDate()).padStart(2,"0"),{C}=adfAgg(D_,D_.keys.filter(x=>x>=ym+"-01"&&x<=e)),NG=adfNguon(D_,D_.keys.filter(x=>x>=ym+"-01"&&x<=e));
      mtpPeople("dg",ym).forEach(p=>{const s=adfSum(C.filter(x=>x.owner===p.id));P[p.id]={rev:s.rev,real:(NG.by[p.id]||{}).real||0,budget:s.spend}});
      T.rev=Object.values(P).reduce((s,x)=>s+x.rev,0);T.budget=Object.values(P).reduce((s,x)=>s+x.budget,0);T.cap=T.rev?T.budget/T.rev:null}}
    if(k==="sl"&&typeof fbsPeople==="function"){const L=fbsPeople(mtqDays(ym));if(L){let tao=0,huy=0,rev=0;L.list.forEach(x=>{P[x.n]={rev:x.dt,don:x.tao-x.huy};tao+=x.tao;huy+=x.huy;rev+=x.dt});T.rev=rev;T.don=tao-huy;T.huy=tao?huy/tao:null}}
    if(k==="pp"||k==="oem"){const o=MTQ.kpp[k+"|"+ym];if(o&&o.staff){o.staff.forEach(s=>P[s.id]={rev:+s.revenue||0,kh:+s.new_first||0});T.rev=o.staff.reduce((s,x)=>s+(+x.revenue||0),0);T.kh=o.staff.reduce((s,x)=>s+(+x.new_first||0),0);if(o.col!=null)T.thu=o.col}}
    if(k==="ct"&&typeof cmVids==="function"){const V=cmVids().filter(v=>v.dang&&v.dang.slice(0,7)===ym);cmTT().forEach(c=>{const L=V.filter(v=>v.kenh===c);P[c]={vid:L.length,gmv:L.reduce((s,v)=>s+(+v.gmv||0),0)}});
      T.vid=Object.values(P).reduce((s,x)=>s+x.vid,0);T.gmv=Object.values(P).reduce((s,x)=>s+x.gmv,0)}}catch(e){console.error(e)}
  return {team:T,ppl:P}}
/* hiển thị */
const mtpFmt=(u,v)=>v==null?"—":u==="d"?tr(v):u==="p"?String(+(v*100).toFixed(1)).replace(".",",")+"%":u==="v"?nf(Math.round(v))+" video":nf(Math.round(v));
function mtpCells(u,dir,a,t,f){/* trả 5 ô: đã đạt, mục tiêu, tiến độ, cần tới hôm nay, nhãn (08/12: tách đã đạt và mục tiêu thành 2 cột cho thẳng hàng, chị Hoa chê "thụt thò") */
  if(!t)return [a!=null?mtpFmt(u,a):"—","—","","—",`<span class="hint">chưa đặt</span>`];
  if(dir==="cap"){if(a==null)return [`<span class="hint">chưa có số</span>`,"trần "+mtpFmt(u,t),"","—",""];const ok=a<=t;return [mtpFmt(u,a),"trần "+mtpFmt(u,t),"","—",pill(ok?"trong trần":"vượt trần",ok?"grn":"red")]}
  if(a==null)return [`<span class="hint">chưa có số</span>`,mtpFmt(u,t),"",dir==="cost"?"tối đa "+mtpFmt(u,t*f):mtpFmt(u,t*f),""];
  const p=a/t,c=dir==="cost"?(p>f*1.1?"red":p>f?"amb":"grn"):(p>=1||p>=f?"grn":p>=f*.8?"amb":"red"),col={grn:"#16a34a",amb:"#f08c00",red:"#e5383b"}[c];
  return [mtpFmt(u,a),mtpFmt(u,t),`<div class="mtqbar"><i style="width:${Math.min(100,p*100)}%;background:${col}"></i></div>`,dir==="cost"?`<span class="hint">tối đa</span> ${mtpFmt(u,t*f)}`:mtpFmt(u,Math.round(t*f)),pill((dir==="cost"?"đã dùng ":"đạt ")+Math.round(p*100)+"%",c)]}
const MTP_ST={"":["chưa đánh giá","gry"],dat:["đạt","grn"],chua:["chưa đạt","red"]};
const mtpTxtRow=(lb,x,k,ym,can)=>`<tr><td>${lb}</td><td colspan="5" class="mtptx">${x.w?`<span class="hint">${esc(x.wn||"")}:</span> `:""}${esc(x.t)}</td><td class="n">${can?`<button type="button" class="mtpst" data-mtpst="${k}|${esc(x.id)}">${pill(MTP_ST[x.st||""][0]+" ▾",MTP_ST[x.st||""][1])}</button>`:pill(MTP_ST[x.st||""][0],MTP_ST[x.st||""][1])}</td></tr>`;
/* Tổng quan vận hành */
function mtpCard(m,ym,f){
  let co=null;try{const g=typeof mtGet==="function"?mtGet(ym):null;const tb=m.querySelector(".xkenh table"),tots=tb?[...tb.querySelectorAll("tr.tot")]:[],all=tots.find(r=>/tất cả kênh/i.test(r.textContent));
    if(all){const H=[...tb.querySelectorAll("thead th")].map(x=>x.textContent.trim()),iD=H.findIndex(h=>/^Doanh/.test(h));co={t:g&&g.tong||0,a:cqtNum((all.children[iD]||{}).textContent)}}}catch(e){}
  const [y,mo]=ym.split("-").map(Number),nd=new Date(y,mo,0).getDate(),can=execFull();let h="";
  if(co){const c=mtpCells("d","up",co.a,co.t,f);h+=`<tr class="co"><td>Toàn công ty</td><td>Doanh số tất cả kênh</td><td class="n">${c[0]}</td><td class="n">${c[1]}</td><td>${c[2]}</td><td class="n">${c[3]}</td><td class="n">${c[4]}</td></tr>`}
  MTP_K.forEach(k=>{const D0=MTP.D[k],A=mtpAct(k,ym),M=mtpTeamM(k,ym).filter(x=>mtpGetT(k,ym,x[0])),X=mtpMp(ym,k).txt||[],ld=(k==="pp"||k==="oem")&&!(MTQ.kpp[k+"|"+ym]||{}).staff;
    const lb=i=>i?"<td></td>":`<td class="mtpdn" data-mtp="${k}">${esc(D0.n)}</td>`;
    if(!M.length&&!X.length){h+=`<tr class="mtpg">${lb(0)}<td colspan="5" class="hint">${ld?"đang tải…":"chưa đặt mục tiêu tháng "+mo}</td><td></td></tr>`;return}
    M.forEach((x,i)=>{const c=mtpCells(x[2],x[3],A.team[x[0]]!=null?A.team[x[0]]:null,mtpGetT(k,ym,x[0]),f);h+=`<tr class="${i?"":"mtpg"}">${lb(i)}<td>${esc(x[1])}</td><td class="n">${ld?'<span class="hint">đang tải…</span>':c[0]}</td><td class="n">${ld?"":c[1]}</td><td>${c[2]}</td><td class="n">${c[3]}</td><td class="n">${c[4]}</td></tr>`});
    X.forEach((x,i)=>{h+=mtpTxtRow(M.length||i?"":`<span class="mtpdn" data-mtp="${k}">${esc(D0.n)}</span>`,x,k,ym,can).replace("<tr>",M.length||i?"<tr>":'<tr class="mtpg">')})});
  return `<section class="card flush mtq"><div class="card-h pad"><h2>Mục tiêu tháng ${mo}</h2><span class="hint">đã qua ${Math.round(f*nd)}/${nd} ngày · cần đạt ${Math.round(f*100)}% tới hôm nay · bấm tên phòng để xem từng người</span><span class="sp"></span>${can?`<button class="btn sm" id="mtq-set">Đặt mục tiêu tháng</button>`:""}</div>
   <div class="tbl"><table><thead><tr><th>Phòng</th><th>Chỉ số</th><th class="n">Đã đạt</th><th class="n">Mục tiêu</th><th style="width:16%">Tiến độ</th><th class="n">Cần tới hôm nay</th><th class="n">% đạt</th></tr></thead><tbody>${h}</tbody></table></div></section>`}
/* bấm tên phòng: từng người, mọi chỉ số */
function mtpOpen(k,ym,f){const D0=MTP.D[k],A=mtpAct(k,ym),R=mtpPeople(k,ym),C=D0.P;
  const rows=R.map(p=>{const cs=C.map(c=>{const t=mtpGetP(k,ym,p.id,c[0]),a=(A.ppl[p.id]||{})[c[0]];const x=mtpCells(c[2],c[3]||"up",a!=null?a:null,t,f);return `<td class="n">${x[0]} / ${x[1]}</td><td class="n">${t?x[4]:""}</td>`}).join("");return {p,cs,any:C.some(c=>mtpGetP(k,ym,p.id,c[0])||(A.ppl[p.id]||{})[c[0]])}}).filter(x=>x.any);
  const X=(mtpMp(ym,k).txt||[]).filter(x=>x.w);
  openPop(`<h2 style="margin:0">${esc(D0.n)} · mục tiêu tháng ${+ym.slice(5)}</h2><p class="hint" style="margin:2px 0 10px">${k==="ct"?"từng kênh, người giữ kênh":"từng người"} · cần đạt ${Math.round(f*100)}% tới hôm nay</p>
   ${rows.length?`<div class="tbl"><table><thead><tr><th>${k==="ct"?"Kênh · giữ kênh":"Người"}</th>${C.map(c=>`<th class="n">${c[1]}</th><th class="n">% đạt</th>`).join("")}</tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.p.n)}</td>${x.cs}</tr>`).join("")}</tbody></table></div>`:`<p class="empty">Chưa có số trong tháng.</p>`}
   ${X.length?`<h3 style="margin:14px 0 6px;font-size:14px">Mục tiêu khác</h3><div class="tbl"><table><tbody>${X.map(x=>`<tr><td>${esc(x.wn||"")}</td><td class="mtptx">${esc(x.t)}</td><td class="n">${pill(MTP_ST[x.st||""][0],MTP_ST[x.st||""][1])}</td></tr>`).join("")}</tbody></table></div>`:""}`)}
/* khung đặt mục tiêu */
const mtpIn=(u,v)=>v==null||v===""?"":u==="d"?String(Math.round(v/1e5)/10).replace(".",","):u==="p"?String(+(v*100).toFixed(1)).replace(".",","):String(v);
const mtpOut=(u,s)=>{s=String(s==null?"":s).trim();if(s==="")return null;const n=+s.replace(",",".");if(!(n>=0))return null;return u==="d"?Math.round(n*1e6):u==="p"?(n>0&&n<=100?n/100:null):Math.round(n)};
const MTP_UN={d:"triệu",p:"%",n:"",v:"video"};
function mtpDraft(k,ym){const key=k+"|"+ym;if(MTP.dr[key])return MTP.dr[key];const mp=mtpMp(ym,k),R=mtpPeople(k,ym),o={T:{},P:{},extra:JSON.parse(JSON.stringify(mp.extra||[])),txt:JSON.parse(JSON.stringify(mp.txt||[]))};
  mtpTeamM(k,ym).forEach(x=>o.T[x[0]]=mtpGetT(k,ym,x[0],x[4]?0:1));R.forEach(p=>{o.P[p.id]={};MTP.D[k].P.forEach(c=>o.P[p.id][c[0]]=mtpGetP(k,ym,p.id,c[0]))});return MTP.dr[key]=o}
function mtpSet(ym,k0){if(k0&&MTP.D[k0])MTP.cur=k0;MTP.dr={};MTP_K.forEach(k=>{if(k==="pp"||k==="oem")mtqKpp(k,ym)});
  openDrawerHTML(`<h2>Đặt mục tiêu tháng ${mtqMo(ym)}</h2><p class="hint">Chọn phòng, đặt mục tiêu chung của team và từng người. Chị lưu là có hiệu lực ngay, hiện ở Tổng quan, báo cáo của phòng và trang Hiệu suất công việc của từng người.</p>
   <div class="mtpw"><div class="mtpl" id="mtp-l"></div><div class="mtpp" id="mtp-p"></div></div>`);mtpDraw(ym)}
function mtpDraw(ym){const k=MTP.cur,D0=MTP.D[k],o=mtpDraft(k,ym),R=mtpPeople(k,ym),pv=typeof plYmAdd==="function"?plYmAdd(ym,-1):"";
  $("#mtp-l").innerHTML=MTP_K.map(x=>`<button type="button" data-mtpk="${x}" class="${x===k?"on":""}"><b>${MTP.D[x].n}</b><small>${MTP.D[x].sub}</small></button>`).join("");
  const TM=D0.T.concat(o.extra.map(e=>[e.k,e.n,e.u,"up",0,1]));
  const fld=x=>{const [m,n,u,dir,ro,ex]=x,v=o.T[m];
    const inp=k==="dg"&&m==="cap"?mtqTranInp(ym,"fb"):ro?`<b>${mtpFmt(u,v)}</b>`:`<input type="text" inputmode="decimal" data-mtpt="${m}" data-u="${u}" value="${mtpIn(u,v)}" placeholder="${k==="sl"&&m==="huy"?"20":""}">`;
    return `<div class="mtpf${ro?" ro":""}"><label>${esc(n)}${ex?` <button type="button" class="lnk mtpdel" data-mtpdx="${m}">xóa</button>`:""}</label><div>${inp} <span class="hint">${ro?"":MTP_UN[u]}</span></div><small>${ro?"Lead gửi, chị duyệt ở Kế hoạch Content":dir==="cap"?"không vượt mức này":dir==="cost"?"tiêu tối đa trong tháng":"cả tháng"}</small></div>`};
  const roas=k==="dg"&&o.T.rev&&o.T.budget?`<div class="mtpf ro"><label>ROAS cần đạt</label><div><b>${(o.T.rev/o.T.budget).toFixed(2).replace(".",",")}</b></div><small>tự tính: doanh thu ÷ chi phí</small></div>`:"";
  const C=D0.P,sum=c=>R.reduce((s,p)=>s+(+((o.P[p.id]||{})[c])||0),0);
  const lech=o.T[C[0][0]]&&R.length&&sum(C[0][0])&&sum(C[0][0])!==o.T[C[0][0]];
  $("#mtp-p").innerHTML=`<div class="mtph"><b>${D0.n}</b> <span class="hint">${D0.sub}</span><span class="sp"></span>${pv?`<button type="button" class="btn sm" id="mtp-copy">Chép từ tháng ${+pv.slice(5)}</button>`:""}</div>
   <h3>Mục tiêu chung của team</h3><div class="mtpg2">${TM.map(fld).join("")}${roas}</div>
   ${k==="dg"?`<div class="hint" style="margin-top:6px">Trần các kênh khác: TikTok Shop ${mtqTranInp(ym,"tts")} % · Shopee ${mtqTranInp(ym,"spe")} % <span class="hint">(để trống là 30% / 35%, TikTok tính trước thuế)</span></div>`:""}
   <div class="mtpadd" id="mtp-add"><button type="button" class="lnk" id="mtp-addb">+ Thêm chỉ số</button></div>
   <h3>Mục tiêu từng ${k==="ct"?"kênh":"người"}</h3>
   ${R.length?`<div class="tbl"><table><thead><tr><th>${k==="ct"?"Kênh · người giữ kênh":"Người"}</th>${C.map(c=>`<th class="n">${c[1]}</th>`).join("")}${k==="dg"?'<th class="n">ROAS</th>':""}</tr></thead><tbody>
   ${R.map(p=>{const v=o.P[p.id]||{};return `<tr><td>${esc(p.n)}</td>${C.map(c=>`<td class="n">${c[3]?mtpFmt(c[2],v[c[0]]):`<input type="text" inputmode="decimal" data-mtpp="${esc(p.id)}|${c[0]}" data-u="${c[2]}" value="${mtpIn(c[2],v[c[0]])}"> <span class="hint">${MTP_UN[c[2]]}</span>`}</td>`).join("")}${k==="dg"?`<td class="n">${v.rev&&v.budget?(v.rev/v.budget).toFixed(2).replace(".",","):"—"}</td>`:""}</tr>`}).join("")}
   <tr class="tot"><td>Cộng từng ${k==="ct"?"kênh":"người"}</td>${C.map(c=>`<td class="n">${mtpFmt(c[2],sum(c[0])||null)}</td>`).join("")}${k==="dg"?"<td></td>":""}</tr></tbody></table></div>`:`<p class="hint">${(k==="pp"||k==="oem")&&!(MTQ.kpp[k+"|"+ym]||{}).staff?"Đang tải danh sách sale…":"Chưa có người trong tháng."}</p>`}
   ${lech?`<p class="hint" style="color:#b26a00">Cộng từng ${k==="ct"?"kênh":"người"} ${mtpFmt(C[0][2],sum(C[0][0]))} khác mục tiêu team ${mtpFmt(C[0][2],o.T[C[0][0]])}. Lưu vẫn được, em chỉ nhắc để chị xem lại.</p>`:""}
   ${k==="pp"||k==="oem"?`<p class="hint">Doanh thu từng sale là chỉ tiêu của báo cáo kênh, hiện dùng chung mọi tháng.</p>`:""}
   <h3>Mục tiêu khác <span class="hint" style="font-weight:400">· không đo bằng số, chị tự ghi</span></h3>
   <div class="tbl"><table><tbody>${o.txt.map((x,i)=>`<tr><td style="width:160px">${x.w?esc(x.wn||""):"Cả team"}</td><td class="mtptx">${esc(x.t)}</td><td class="n"><button type="button" class="lnk mtpdel" data-mtptd="${i}">xóa</button></td></tr>`).join("")}
   <tr><td><select id="mtp-tw"><option value="">Cả team</option>${R.map(p=>`<option value="${esc(p.id)}">${esc(p.n)}</option>`).join("")}</select></td><td><input id="mtp-tt" placeholder="Gõ mục tiêu, ví dụ: Tuyển xong 1 bạn sale" style="width:100%"></td><td class="n"><button type="button" class="btn sm" id="mtp-ta">Thêm</button></td></tr></tbody></table></div>
   <div class="acts"><button class="btn pri" id="mtp-save">Lưu mục tiêu ${D0.n}</button></div>`;
  const P=$("#mtp-p");
  P.querySelectorAll("[data-mtpt]").forEach(i=>i.oninput=()=>{o.T[i.dataset.mtpt]=mtpOut(i.dataset.u,i.value)});
  P.querySelectorAll("[data-mtpp]").forEach(i=>i.oninput=()=>{const [id,c]=i.dataset.mtpp.split("|");(o.P[id]=o.P[id]||{})[c]=mtpOut(i.dataset.u,i.value)});
  P.querySelectorAll("[data-mtpt],[data-mtpp]").forEach(i=>i.onchange=()=>mtpDraw(ym));
  P.querySelectorAll("[data-mtpdx]").forEach(b=>b.onclick=()=>{o.extra=o.extra.filter(e=>e.k!==b.dataset.mtpdx);delete o.T[b.dataset.mtpdx];mtpDraw(ym)});
  P.querySelectorAll("[data-mtptd]").forEach(b=>b.onclick=()=>{o.txt.splice(+b.dataset.mtptd,1);mtpDraw(ym)});
  $("#mtp-addb").onclick=()=>{$("#mtp-add").innerHTML=`<input id="mtp-xn" placeholder="Tên chỉ số, ví dụ: Số khách quay lại" style="width:260px"> <select id="mtp-xu"><option value="n">đếm số</option><option value="d">triệu đồng</option><option value="p">%</option></select> <button type="button" class="btn sm" id="mtp-xa">Thêm</button>`;
    $("#mtp-xa").onclick=()=>{const n=($("#mtp-xn").value||"").trim();if(!n)return;o.extra.push({k:"x"+Date.now().toString(36),n,u:$("#mtp-xu").value});mtpDraw(ym)}};
  $("#mtp-ta").onclick=()=>{const t=($("#mtp-tt").value||"").trim();if(!t)return;const w=$("#mtp-tw").value,p=R.find(x=>String(x.id)===w);o.txt.push({id:uid("mg"),w,wn:p?p.n:"",t,st:""});mtpDraw(ym)};
  const cp=$("#mtp-copy");if(cp)cp.onclick=()=>{const pd=mtpDraft(k,pv);Object.keys(pd.T).forEach(m=>{if(pd.T[m]!=null&&!(k==="ct"&&m==="vid"))o.T[m]=pd.T[m]});Object.keys(pd.P).forEach(id=>{o.P[id]=o.P[id]||{};Object.keys(pd.P[id]).forEach(c=>{if(pd.P[id][c]!=null)o.P[id][c]=pd.P[id][c]})});
    pd.extra.forEach(e=>{if(!o.extra.some(x=>x.n===e.n))o.extra.push(e)});toast("Đã chép số tháng "+(+pv.slice(5))+", bấm Lưu để áp dụng");mtpDraw(ym)};
  $("#mtp-l").querySelectorAll("[data-mtpk]").forEach(b=>b.onclick=()=>{MTP.cur=b.dataset.mtpk;mtpDraw(ym)});
  $("#mtp-save").onclick=()=>mtpSave(k,ym,o)}
async function mtpSave(k,ym,o){
  if(k==="dg")await mtqTranSave(ym,mtqTranRead($("#mtp-p")));
  const own=["rev","budget","test","cap"],R=mtpPeople(k,ym);
  DB.mutate(ME.name,`đặt mục tiêu tháng ${ym} · ${MTP.D[k].n}`,dt=>{
    dt.mtPhong=dt.mtPhong||{};const g=dt.mtPhong[ym]=dt.mtPhong[ym]||{},mp=g[k]={team:{},ppl:{},extra:o.extra,txt:o.txt};
    Object.entries(o.T).forEach(([m,v])=>{if(v==null)return;if(k==="dg"&&own.includes(m))return;if(k==="ct"&&m==="vid")return;mp.team[m]=v});
    Object.entries(o.P).forEach(([id,V])=>Object.entries(V).forEach(([c,v])=>{if(v==null)return;if(c==="rev"&&k!=="ct")return;if(k==="dg"&&c==="budget")return;if(k==="ct"&&c==="vid")return;(mp.ppl[id]=mp.ppl[id]||{})[c]=v}));
    if(k==="dg"){dt.adsPlan=dt.adsPlan||{};const P=dt.adsPlan[ym]=dt.adsPlan[ym]||{},Tg=P["Tổng"]=Object.assign({},P["Tổng"]);["rev","budget","test"].forEach(m=>{if(o.T[m]!=null)Tg[m]=o.T[m];else delete Tg[m]});
      dt.adsTargets=dt.adsTargets||{};const t=dt.adsTargets[ym]=dt.adsTargets[ym]||{};
      R.forEach(p=>{const V=o.P[p.id]||{},x=P[p.id]=Object.assign({},P[p.id]);["rev","budget"].forEach(c=>{if(V[c]!=null)x[c]=V[c];else delete x[c]});if(V.rev!=null)t[p.id]=V.rev;else delete t[p.id]})}
    if(k==="sl"){const V={};R.forEach(p=>V[p.id]=(o.P[p.id]||{}).rev);mtqApply(dt,"sl",ym,V)}});
  if(k==="pp"||k==="oem"){const x=MTQ.kpp[k+"|"+ym];if(x&&x.t){const t=Object.assign({},x.t);R.forEach(p=>{const v=(o.P[p.id]||{}).rev;if(v)t[p.id]=v;else delete t[p.id]});
    try{await svApi("/api/kpp/targets",{method:"PUT",body:JSON.stringify({channel:k,targets:t,thresholds:x.th||{}})});x.t=t}catch(e){toast("Chưa lưu được doanh thu từng sale: "+e.message)}}}
  delete MTP.dr[k+"|"+ym];toast("Đã lưu mục tiêu "+MTP.D[k].n+", có hiệu lực ngay");mtpDraw(ym);renderMain()}
/* đánh dấu Đạt / Chưa đạt cho mục tiêu khác */
function mtpStat(k,id,ym){DB.mutate(ME.name,"đánh giá mục tiêu khác",dt=>{const x=((((dt.mtPhong||{})[ym]||{})[k]||{}).txt||[]).find(y=>y.id===id);if(x)x.st=x.st===""||!x.st?"dat":x.st==="dat"?"chua":""});renderMain()}
function mtpCss(){if(document.getElementById("mtp-css"))return;const s=document.createElement("style");s.id="mtp-css";s.textContent=`
body .mtq td.mtpdn,body .mtq .mtpdn{font-weight:500;cursor:pointer}body .mtq td.mtpdn:hover,body .mtq .mtpdn:hover{color:#4f46e5}body .mtq tr.mtpg td{border-top:1px solid #dfe3ea}
body #main .mtq td>.hint{display:inline}
.mtptx{white-space:normal!important;min-width:260px}.mtpst{border:0;background:none;padding:0;cursor:pointer}
.mtpw{display:grid;grid-template-columns:200px minmax(0,1fr);gap:16px;margin-top:10px}.mtpl{display:flex;flex-direction:column;gap:2px;border-right:1px solid #eef0f3;padding-right:10px}
.mtpl button{border:0;background:none;text-align:left;padding:8px 10px;border-radius:7px;cursor:pointer;font:inherit;white-space:nowrap}.mtpl button:hover{background:#f1f3f6}.mtpl button.on{background:#f3f2ff;color:#4f46e5}
.mtpl b{display:block;font-weight:500}.mtpl small{display:block;color:#7a8190;font-size:12px}
.mtph{display:flex;align-items:center;gap:8px}.mtph b{font-size:15px;font-weight:600}.mtph .sp{flex:1}.mtpp h3{font-size:14px;font-weight:600;margin:16px 0 8px}
.mtpg2{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}.mtpf{border:1px solid #eef0f3;border-radius:8px;padding:8px 12px}.mtpf.ro{background:#fafbfc}
.mtpf label{display:block;font-size:13px;color:#7a8190;white-space:nowrap}.mtpf input,.mtpp td input{width:100px;text-align:right}.mtpf small{display:block;font-size:12px;color:#7a8190;white-space:nowrap}.mtpf b{font-size:16px;font-weight:600}
.mtpadd{margin-top:8px}.mtpdel{font-size:12px;color:#7a8190!important}
@media(max-width:760px){.mtpw{grid-template-columns:1fr}.mtpl{flex-direction:row;overflow:auto;border-right:0}}`;document.head.appendChild(s)}
/* Hiệu suất công việc: khung "Mục tiêu tháng" của người đang chọn */
function mtpMine(uid0,ym){const u=(D().users||[]).find(x=>x.id===uid0);if(!u)return [];const out=[];
  MTP_K.forEach(k=>{const R=mtpPeople(k,ym),me=R.filter(p=>k==="ct"?p.uid===u.id:(k==="pp"||k==="oem")?(String(p.id)===String(u.crm||"")||mtpHit(u.name,p.n)):mtpHit(u.name,p.n));
    if(me.length)out.push({k,me})});return out}
function mtpHs(uid0){const ym=mtqYm(),f=mtqFrac(ym),M=mtpMine(uid0,ym),u=(D().users||[]).find(x=>x.id===uid0);if(!M.length||!u)return "";let h="";
  M.forEach(({k,me})=>{const D0=MTP.D[k],A=mtpAct(k,ym),X=mtpMp(ym,k).txt||[];
    me.forEach(p=>{D0.P.forEach((c,i)=>{const t=mtpGetP(k,ym,p.id,c[0]);if(!t)return;const x=mtpCells(c[2],c[3]||"up",(A.ppl[p.id]||{})[c[0]]!=null?A.ppl[p.id][c[0]]:null,t,f);
      h+=`<tr><td>${k==="ct"?esc(cmKn(p.id)):"Cá nhân"}</td><td>${esc(c[1])}</td><td class="n">${x[0]}</td><td class="n">${x[1]}</td><td>${x[2]}</td><td class="n">${x[3]}</td><td class="n">${x[4]}</td></tr>`})});
    mtpTeamM(k,ym).forEach(c=>{const t=mtpGetT(k,ym,c[0]);if(!t)return;const x=mtpCells(c[2],c[3],A.team[c[0]]!=null?A.team[c[0]]:null,t,f);h+=`<tr><td>Team ${esc(D0.n)}</td><td>${esc(c[1])}</td><td class="n">${x[0]}</td><td class="n">${x[1]}</td><td>${x[2]}</td><td class="n">${x[3]}</td><td class="n">${x[4]}</td></tr>`});
    X.filter(x=>!x.w||me.some(p=>String(p.id)===String(x.w))).forEach(x=>h+=mtpTxtRow("Mục tiêu khác",x,k,ym,false))});
  if(!h)return "";const [y,mo]=ym.split("-").map(Number),nd=new Date(y,mo,0).getDate();
  return `<section class="card flush mtq" id="mtp-hs" style="margin:0 0 14px"><div class="card-h pad"><h2>Mục tiêu tháng ${mo}</h2><span class="hint">chị đặt ở Tổng quan vận hành · đã qua ${Math.round(f*nd)}/${nd} ngày, cần đạt ${Math.round(f*100)}% tới hôm nay</span></div>
   <div class="tbl"><table><thead><tr><th></th><th>Chỉ số</th><th class="n">Đã đạt</th><th class="n">Mục tiêu</th><th style="width:16%">Tiến độ</th><th class="n">Cần tới hôm nay</th><th class="n">% đạt</th></tr></thead><tbody>${h}</tbody></table></div></section>`}
if(typeof hsBody==="function"){const _hb=hsBody;hsBody=function(){const r=_hb.apply(this,arguments);
  try{if(typeof IS_ADMIN_HOST==="function"&&IS_ADMIN_HOST())return r;const box=document.getElementById("hs-body");if(!box)return r;const old=document.getElementById("mtp-hs");if(old)old.remove();
    const id=HS.u&&!HS.u.startsWith("pb:")?HS.u:"";if(!id)return r;const ym=mtqYm();["pp","oem"].forEach(k=>mtqKpp(k,ym));mtqDeps(ym,["dg","sl"]);
    const html=mtpHs(id);if(html){mtqCss();mtpCss();box.insertAdjacentHTML("beforebegin",html)}}catch(e){console.error(e)}
  return r}}
