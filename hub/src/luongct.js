/* =====================================================================
   CÀI ĐẶT LƯƠNG — giao diện (CEO duyệt demo 03/12). Phần tính ở luongcalc.js, dữ liệu và quyền ở /api/hub/luong.
   HCNS sửa công thức / thang lương / bậc → phiếu đề xuất → CEO duyệt mới áp dụng. Người chưa được duyệt bậc vẫn tính như cũ.
   Thưởng lễ Tết và thưởng nóng là hai mục riêng.
   ===================================================================== */
const LC={d:null,at:0,err:"",p:null};
const LCU={tab:"thang",th:null,loc:"",vt:"",bac:"L2a",gbs:"Digital Marketing / Ads",nhap:null,goc:0,sim:{cong:26,phep:0,bua:26,nghi:0,muon:0,tca:0,gio:0,tet:0,nong:0,thang:12,thnam:12,ds:0,qc:0,up:0,kh:0,video:0,dtct:0,dg:1,deal:0}};
const lcCeo=()=>!!ME&&(ME.role==="admin"||isCeo());
const lcLead=()=>!!ME&&["lead","truongphong"].includes(ME.role);
/* CEO 09/12: nhân viên HCNS gửi phiếu cài đặt lương thì người duyệt lương (Lead HCNS) duyệt trước, rồi CEO. */
const lcCanLead=()=>lcSan()&&!lcCeo()&&!LC.d.duyetBac&&(LC.d.bacGiao||[]).length>0;
const lcChoAi=p=>p&&p.canLead&&!p.lead?"chờ Lead duyệt":"chờ CEO duyệt";
const lcGuiNut=()=>lcCanLead()?"Gửi duyệt":"Gửi CEO duyệt";
const lcMoi=s=>String(s??"").trim().replace(/[<>"\[\]]/g,"");
const lcTh=t=>t?t.slice(5)+"/"+t.slice(0,4):"";
const lcThangNay=()=>hrNow().thang;
const lcId=p=>p+Date.now().toString(36)+Math.floor(Math.random()*36).toString(36);

async function lcLoad(force){
  if(LC.p)return LC.p;if(!force&&LC.d&&Date.now()-LC.at<60000)return LC.d;
  LC.p=(async()=>{try{LC.d=await svApi("/api/hub/luong");LC.err="";LC.at=Date.now()}catch(e){LC.err=e.message||"Không tải được";LC.at=Date.now()}finally{LC.p=null}return LC.d})();
  return LC.p}
const lcSan=()=>!!(LC.d&&LC.d.full);
/* Gọi máy chủ rồi nhận lại toàn bộ dữ liệu lương mới nhất. */
async function lcGoi(path,body){const r=await svApi("/api/hub/luong"+path,{method:"POST",body:JSON.stringify(body)});LC.d=r;LC.at=Date.now();return r}

const lcBanCuoi=()=>lcSan()?(LC.d.ban.slice().sort((a,b)=>a.so-b.so).pop()||null):null;
const lcGoc=()=>{const b=lcBanCuoi();return b?b.cfg:LC_macdinh()};
const lcKey=()=>"ailla_luong_nhap_"+(ME&&ME.id);
const lcPx=()=>lcSan()?LC.d.px:null;
/* Bộ đang hiện trên màn: phiếu đang chờ (chỉ xem) hoặc bản nháp đang sửa (giữ trong máy này đến khi gửi). */
function lcCfg(){
  const px=lcPx();if(px)return px.cfg;
  const so=(lcBanCuoi()||{}).so||0;
  if(!LCU.nhap||LCU.goc!==so){let n=null;try{const s=JSON.parse(localStorage.getItem(lcKey())||"null");if(s&&s.goc===so)n=s.cfg}catch(e){}LCU.nhap=n||JSON.parse(JSON.stringify(lcGoc()));LCU.goc=so}
  return LCU.nhap}
const lcLuu=()=>{try{localStorage.setItem(lcKey(),JSON.stringify({goc:LCU.goc,cfg:LCU.nhap}))}catch(e){}};
const lcBo=()=>{try{localStorage.removeItem(lcKey())}catch(e){}LCU.nhap=null};
const lcSuaDuoc=()=>hrOk()&&!lcPx();

/* ---------- Ai đang tính theo công thức mới ---------- */
const lcGan=(ma,thang)=>lcSan()?(LC.d.gan.filter(g=>g.ma===ma&&g.tu<=thang).sort((a,b)=>a.tu.localeCompare(b.tu)).pop()||null):null;
function lcAp(ma,thang){const g=lcGan(ma,thang);if(!g||!g.vt)return null;const b=LC_hieuLuc(LC.d.ban,thang);if(!b||!LC_vt(b.cfg,g.vt))return null;return {g,cfg:b.cfg}}
const lcThuongDuyet=(ma,thang,loai)=>lcSan()?LC.d.thuong.filter(p=>p.thang===thang&&p.loai===loai).reduce((a,p)=>a+p.dong.filter(x=>x.ma===ma&&x.st==="ok").reduce((b,x)=>b+x.tien,0),0):0;
const lcSo=(thang,ma)=>((lcSan()&&LC.d.so[thang])||{})[ma]||{};
function lcVideoWin(ma,thang){const s=D().settings;return s.winnerBonus?Math.round(winnerBonus(ma,thang)/s.winnerBonus):0}
function lcSoLieu(ma,thang){
  const h=HRD(),cs=csOf(thang),st=staffBy(ma),cc=((h.cc[thang]||{})[ma])||null;
  /* "Lấy công từ chấm công" ghi công hưởng lương đã gồm lễ, phép (có ô le); file HR MASTER thì công thực tế chưa gồm phép. */
  const phep=cc?(+cc.phep||0)+(+cc.le||0):0,cong=!cc?cs.cong:cc.le!=null?Math.max(0,(+cc.cong||0)-phep):+cc.cong||0;
  const x=typeof ccLuong==="function"?ccLuong(ma,thang):{bua:null,ot:0,otCN:0},tay=!!(cc&&(cc.ot||cc.otCN)),ot=(tay?+cc.ot:x.ot)||0,otCN=(tay?+cc.otCN:x.otCN)||0;
  const n=lcSo(thang,ma),v=Object.assign({},n,{chuan:cs.cong,cong,phep,bua:x.bua!=null?x.bua:Math.floor(cong),nghi:cc?+cc.kl||0:0,muon:cc?+cc.muon||0:0,
    tca:ot+(cs.ot?otCN*cs.otCN/cs.ot:otCN),thang:+thang.slice(5),thnam:LC_thangLam(st.ngayVao,thang),dg:n.dg!=null?n.dg:1,video:n.video!=null?n.video:0,
    dtct:lcSo(thang,"_cty").dtct||0,tet:lcThuongDuyet(ma,thang,"le"),nong:lcThuongDuyet(ma,thang,"nong")});
  return {v,cc,cong:cong+phep,tamTinh:!cc,ot,otCN}}

function lcTongLai(r,tong){
  /* r.cs chỉ là mã chính sách: phải tìm lại bảng chính sách, không thì thuế và thực lĩnh ra NaN. */
  const cs=HRD().cs.find(c=>c.ma===r.cs)||HRD().cs[0],tnTT=tong-(r.pc.anTrua||0)-r.bh-cs.gtBan-r.npt*cs.gtNPT,thue=taxOf(tnTT,cs.bieu);
  return Object.assign(r,{tong,tnTT,thue,thucLinh:tong-r.bh-thue-r.tu-r.mh})}
{const _cu=calcRow;calcRow=function(ma,thang){
  const P=((HRD().payroll||{})[thang])||null,chot=P&&P.rows&&P.rows.find(x=>x.ma===ma);if(chot)return chot;
  const r0=_cu(ma,thang);if(!lcSan())return r0;
  const th=(HRD().thuong[thang]||{})[ma]||{kpi:0,khac:0},ap=lcAp(ma,thang);
  if(!ap){ /* chưa xếp bậc: tính như cũ, chỉ cộng thêm thưởng đã duyệt */
    const them=[["Thưởng lễ, Tết",lcThuongDuyet(ma,thang,"le")],["Thưởng nóng",lcThuongDuyet(ma,thang,"nong")]].filter(x=>x[1]);
    if(!them.length)return r0;const t=them.reduce((a,x)=>a+x[1],0);r0.khac+=t;r0.thCt=t;r0.them=them;return lcTongLai(r0,r0.tong+t)}
  const s=lcSoLieu(ma,thang),k=LC_tinh(ap.cfg,ap.g.vt,ap.g.bac,Object.assign({},s.v,{deal:ap.g.deal,pc:ap.g.pc,ma}));
  const S=f=>k.dong.filter(f).reduce((a,x)=>a+x.tien,0),pcId={an:"anTrua",xx:"xang",dth:"dt",cc:"cc",dh:"docHai"},pc={anTrua:0,xang:0,dt:0,cc:0,docHai:0};
  k.dong.filter(x=>x.nhom==="pc"&&x.kieu!=="tc").forEach(x=>{const key=pcId[x.id]||"khac";pc[key]=(pc[key]||0)+x.tien});
  const lCong=S(x=>x.nhom==="luong"||x.id==="phep"),pcT=Object.values(pc).reduce((a,b)=>a+b,0),ot=S(x=>x.nhom==="pc"&&x.kieu==="tc"),thCt=k.tong-lCong-pcT-ot;
  const chiTiet=k.dong.filter(x=>x.tien).map(x=>[x.ten,x.tien]).concat([["KPI / thưởng nhập tay",th.kpi],["Thưởng khác nhập tay",th.khac]].filter(x=>x[1]));
  const r=Object.assign({},r0,{cong:s.cong,tamTinh:s.tamTinh,bua:s.v.bua,luong:k.cung,lCong,pc,pcT,ot,kpi:th.kpi,khac:th.khac+thCt,thCt,wb:0,bac:ap.g.bac,vtL:ap.g.vt,chiTiet,loiCt:k.dong.filter(x=>x.loi).map(x=>x.ten+": "+x.gt)});
  return lcTongLai(r,k.tong+th.kpi+th.khac)}}

/* ---------- Hộp hỏi ---------- */
function lcAsk(title,body,onok,nut="Lưu"){
  crmModal(title,`<form class="lc-f" id="lc-f"><div class="lc-form">${body}</div><div class="lc-err" id="lc-err" role="alert"></div><div class="acts"><button type="button" class="btn" id="lc-huy">${onok?"Hủy":"Đóng"}</button>${onok?`<button class="btn pri" id="lc-ok">${nut}</button>`:""}</div></form>`,true);
  $("#lc-huy").onclick=closeCM;
  $("#lc-f").onsubmit=async e=>{e.preventDefault();if(!onok)return;const b=$("#lc-ok");b.disabled=true;
    try{const er=await onok(Object.fromEntries(new FormData(e.target)),new FormData(e.target),e.target);if(er){$("#lc-err").textContent=er;b.disabled=false;return}closeCM();renderMain()}catch(x){$("#lc-err").textContent=x.message;b.disabled=false}}}
const lcDs=R=>`<ol class="lc-ds">${R.map(r=>`<li>${esc(r)}</li>`).join("")||"<li>Không đổi gì so với bản đang áp dụng.</li>"}</ol>`;
const lcHubId=crm=>((D().users||[]).find(u=>u.crm===crm)||{}).id;
const lcCeoIds=d=>(d.users||[]).filter(u=>u.role==="admin"&&u.active!==false).map(u=>u.id);
function lcBao(ids,text,ref){if(typeof notifyU!=="function")return;DB.mutate(ME.name,text,dt=>notifyU(dt,typeof ids==="function"?ids(dt):ids,text,ref))}
async function lcViec(f,ok){try{await f();if(ok)toast(ok);renderMain()}catch(e){toast(e.message)}}

/* ---------- Thang bảng lương: khóa sẵn; bấm Sửa, đổi số, gửi CEO duyệt mới áp dụng (CEO 04/12) ---------- */
const lcSoCh=(k,v)=>k[0]==="h"?LC_so(v):nf(v);
const lcDocCh=(k,s)=>{if(k[0]!=="h")return +String(s).replace(/\D/g,"")||0;const v=parseFloat(String(s).trim().replace(",","."));return v>0?v:0};
const lcOLay=(c,k)=>k==="san"?c.SAN:k[0]==="b"?c.BN[+k.slice(2)].luong:c.HS[+k.slice(2)].hs;
const lcOTen=(c,k)=>k==="san"?"Lương tối thiểu vùng":k[0]==="b"?"Lương bậc "+c.BN[+k.slice(2)].ma:"Hệ số "+c.HS[+k.slice(2)].ten;
const lcOKhoa=(c,k)=>k==="san"?"san":k[0]==="b"?"bn:"+c.BN[+k.slice(2)].ma:"hs:"+c.HS[+k.slice(2)].ten;
function lcOViTri(c,khoa){if(khoa==="san")return "san";const t=khoa.slice(3),bn=khoa.startsWith("bn:"),i=bn?c.BN.findIndex(x=>x.ma===t):c.HS.findIndex(x=>x.ten===t);return i<0?"":(bn?"bn":"hs")+i}
const lcOHet=c=>c.BN.map((_,i)=>"bn"+i).concat("san",c.HS.map((_,i)=>"hs"+i));
const lcThDoi=()=>{const g=lcGoc();return Object.keys(LCU.th.gia).map(k=>({k,cu:lcOLay(g,k),moi:lcDocCh(k,LCU.th.gia[k])})).filter(x=>x.moi&&x.moi!==x.cu)};
function lcThAp(L){const c=JSON.parse(JSON.stringify(lcGoc()));L.forEach(x=>{if(x.k==="san")c.SAN=x.moi;else if(x.k[0]==="b")c.BN[+x.k.slice(2)].luong=x.moi;else c.HS[+x.k.slice(2)].hs=x.moi});return c}
/* Các mức lương trong bảng bậc × nhóm nghề đổi theo. */
function lcMucDoi(a,b){const L=[];b.BN.forEach(x=>b.HS.forEach(h=>{if(!a.BN.some(y=>y.ma===x.ma)||!a.HS.some(y=>y.ten===h.ten))return;const cu=LC_khung(a,x.ma,h.ten),moi=LC_khung(b,x.ma,h.ten);if(cu!==moi)L.push([x.ma,h.ten,cu,moi])}));return L}
function lcBangDoi(a,b,R){
  const D1=lcOHet(b).map(k=>{const i=lcOViTri(a,lcOKhoa(b,k));return i?{k,ten:lcOTen(b,k),cu:lcOLay(a,i),moi:lcOLay(b,k)}:null}).filter(x=>x&&x.cu!==x.moi),M=lcMucDoi(a,b),khac=R.filter(r=>!/^(Thang lương |Hệ số |Lương tối thiểu vùng:)/.test(r));
  return (D1.length?tbl(["Mục","Đang áp dụng","Đề nghị","Chênh"],D1.map(x=>`<tr><td>${esc(x.ten)}</td><td class="n">${lcSoCh(x.k,x.cu)}</td><td class="n"><b>${lcSoCh(x.k,x.moi)}</b></td><td class="n">${x.moi>x.cu?"+":"−"}${lcSoCh(x.k,Math.round(Math.abs(x.moi-x.cu)*1000)/1000)}</td></tr>`)):"")+(M.length?`<details class="lc-nt"><summary>${M.length} mức lương trong bảng thay đổi theo (bấm xem)</summary>${tbl(["Bậc","Nhóm nghề","Cũ","Mới"],M.map(m=>`<tr><td><b>${esc(m[0])}</b></td><td>${esc(m[1])}</td><td class="n">${nf(m[2])}</td><td class="n"><b>${nf(m[3])}</b></td></tr>`))}</details>`:"")+(khac.length||!D1.length?lcDs(khac):"")}
/* Số thang lương còn nằm trong bản nháp của máy (kiểu sửa cũ) được đưa lên phiếu, rồi trả nháp về số đang áp dụng. */
function lcBoThangNhap(){const n=lcCfg(),g=lcGoc();n.SAN=g.SAN;n.BN.forEach(b=>{const x=g.BN.find(z=>z.ma===b.ma);if(x)b.luong=x.luong});n.HS.forEach(h=>{const x=g.HS.find(z=>z.ten===h.ten);if(x)h.hs=x.hs});lcLuu()}
function lcThMo(phieu){
  const g=lcGoc(),nay=lcThangNay(),gia={};
  if(phieu)(phieu.thang||[]).forEach(x=>{const k=lcOViTri(g,x.k);if(k)gia[k]=lcSoCh(k,x.v)});
  else{const n=lcCfg();lcOHet(g).forEach(k=>{const i=lcOViTri(n,lcOKhoa(g,k));if(i&&lcOLay(n,i)!==lcOLay(g,k))gia[k]=lcSoCh(k,lcOLay(n,i))})}
  LCU.th={gia,tu:phieu?phieu.tu:nay,ly:phieu?phieu.ly:"",loi:""};LCU.tab="thang";renderMain()}
function lcThDem(){const e=$("#lc-thdem");if(!e)return;const L=lcThDoi(),M=lcMucDoi(lcGoc(),lcThAp(L));e.textContent=L.length?`Đổi ${L.length} chỗ, ${M.length} mức lương trong bảng thay đổi.`:"Chưa đổi số nào."}
async function lcThGui(nut){
  const f=LCU.th,L=lcThDoi(),ly=lcMoi(f.ly),bao=t=>{f.loi=t;const e=$("#lc-thloi");if(e)e.textContent=t};
  if(!L.length)return bao("Chưa đổi số nào.");if(!f.tu)return bao("Chọn tháng áp dụng.");if(!ly)return bao("Ghi lý do điều chỉnh.");
  const g=lcGoc(),cfg=lcThAp(L),loi=LC_loi(cfg);if(loi.length)return bao(loi[0]);
  nut.disabled=true;
  try{const r=await lcGoi("/de-xuat",{tu:f.tu,ly,R:LC_khacNhau(g,cfg),cfg,thang:L.map(x=>({k:lcOKhoa(g,x.k),v:x.moi}))});LCU.th=null;if(!(r.px&&r.px.canLead))lcBao(lcCeoIds,`Có phiếu đề xuất điều chỉnh thang lương chờ CEO duyệt: ${ly}`,"hr_cdl");toast("Đã gửi, "+lcChoAi(r.px));renderMain()}catch(e){nut.disabled=false;bao(e.message)}}
function lcThXem(so){
  const px=lcPx();if(px&&px.so===so)return lcDeXuat();
  const f=LC.d.nk.find(x=>x.so===so);if(!f)return;
  lcAsk(`Phiếu ${f.so} · ${f.st==="ok"?"đã duyệt":f.st==="rut"?"đã rút":"trả lại"}`,`<div class="lc-rong"><p><b>${esc(f.byName)}</b> gửi · áp dụng từ ${lcTh(f.tu)}<br><b>Lý do:</b> ${esc(f.ly)}${f.tra?`<br><b class="t-red">Trả lại vì: ${esc(f.tra)}</b>`:""}</p>${lcDs(f.R||[])}${f.st!=="ok"&&f.thang&&lcSuaDuoc()?`<div class="lc-row"><button type="button" class="btn pri" id="lc-lai">Sửa và gửi lại</button></div>`:""}</div>`,null);
  const b=$("#lc-lai");if(b)b.onclick=()=>{closeCM();lcThMo(f)}}
function lcThKhung(){
  const g=lcGoc(),px=lcPx(),f=lcSuaDuoc()?LCU.th:null;
  const o=(k,nhan)=>{const cu=lcOLay(g,k);if(!f)return `<tr><td>${nhan}</td><td class="n">${lcSoCh(k,cu)}</td></tr>`;
    const v=f.gia[k]!=null?f.gia[k]:lcSoCh(k,cu),m=lcDocCh(k,v),co=!!m&&m!==cu;
    return `<tr class="${co?"lc-co":""}"><td>${nhan}</td><td class="n lc-sua"><small data-lccu="${k}">${co?"đang áp dụng "+lcSoCh(k,cu)+" → ":""}</small><input data-lcsg="${k}" value="${esc(v)}" inputmode="${k[0]==="h"?"decimal":"numeric"}" aria-label="${esc(lcOTen(g,k))}"></td></tr>`};
  const nhap=px?0:LC_khacNhau(g,lcCfg()).filter(r=>!/^(Thang lương |Hệ số |Lương tối thiểu vùng:)/.test(r)).length;
  const P=(px?[Object.assign({st:"cho"},px)]:[]).concat(LC.d.nk.slice().reverse().slice(0,10));
  return `<div class="lc-th"><div class="lc-row"><span class="hint">${f?"Đang sửa. Số mới chỉ áp dụng sau khi CEO duyệt.":px?`Đang khóa vì phiếu ${px.so} đang ${lcChoAi(px)}. Bảng lương vẫn tính theo số cũ.`:"Đang khóa. Bấm Sửa để đổi số, sửa xong gửi CEO duyệt."}</span><span class="sp"></span>${f?"":px?`<button class="btn pri" data-lctx="${px.so}">Xem phiếu ${px.so}</button>`:`<button class="btn pri" data-lcts>Sửa</button>`}</div>
  <div class="lc-two"><section class="card"><div class="card-h"><h2>Bậc-nấc (hệ số 1,00)</h2></div><div class="tbl edit"><table><tbody>${g.BN.map((b,i)=>o("bn"+i,`<b>${esc(b.ma)}</b> <small>${esc(b.vai)}</small>`)).join("")}${o("san","<b>Lương tối thiểu vùng</b>")}</tbody></table></div></section>
  <section class="card"><div class="card-h"><h2>Hệ số theo nhóm nghề</h2></div><div class="tbl edit"><table><tbody>${g.HS.map((x,i)=>o("hs"+i,esc(x.ten))).join("")}</tbody></table></div></section></div>
  ${f?`<div class="lc-chan">${lcBanCuoi()?"":`<p class="note warn">Chưa có bộ cài đặt lương nào được duyệt: CEO duyệt phiếu này là duyệt luôn cả bộ đang hiển thị (thang lương, khoản, công thức).</p>`}${nhap?`<p class="note warn">Mục khác còn ${nhap} thay đổi nháp chưa gửi, không nằm trong phiếu này và sẽ mất khi phiếu này được duyệt.</p>`:""}<div class="lc-row"><b id="lc-thdem"></b><label>Áp dụng từ tháng <input type="month" data-lcsf="tu" value="${f.tu}"></label><input data-lcsf="ly" placeholder="Lý do điều chỉnh" value="${esc(f.ly)}" class="lc-ly" aria-label="Lý do điều chỉnh"><button type="button" class="btn" data-lcth="huy">Hủy, giữ số cũ</button><button type="button" class="btn pri" data-lcth="gui">Gửi CEO duyệt</button></div><span class="lc-err" id="lc-thloi">${esc(f.loi)}</span></div>`:""}</div>
  <section class="card"><div class="card-h"><h2>Phiếu đề xuất điều chỉnh</h2></div>${P.length?tbl(["Phiếu","Lý do","Áp dụng từ","Số chỗ đổi","Tình trạng",""],P.map(p=>`<tr><td><b>Phiếu ${p.so}</b></td><td>${esc(p.ly)}${p.tra?`<small class="t-red">Trả lại vì: ${esc(p.tra)}</small>`:""}</td><td>${lcTh(p.tu)}</td><td class="n">${(p.R||[]).length}</td><td>${pill(p.st==="cho"?lcChoAi(p):p.st==="ok"?"đã duyệt":p.st==="rut"?"đã rút":"trả lại",p.st==="cho"?"amb":p.st==="ok"?"grn":p.st==="rut"?"gry":"red")}</td><td><button class="btn sm" data-lctx="${p.so}">Xem</button></td></tr>`)):`<p class="empty">Chưa có phiếu nào.</p>`}</section>`}
document.addEventListener("input",e=>{const t=e.target,d=t.dataset||{};if(!LCU.th||!t.closest||!t.closest(".lc-th"))return;
  if(d.lcsf){LCU.th[d.lcsf]=t.value;return}
  if(!d.lcsg)return;const k=d.lcsg,cu=lcOLay(lcGoc(),k),m=lcDocCh(k,t.value),co=!!m&&m!==cu;LCU.th.gia[k]=t.value;t.closest("tr").classList.toggle("lc-co",co);document.querySelector(`[data-lccu="${k}"]`).textContent=co?"đang áp dụng "+lcSoCh(k,cu)+" → ":"";lcThDem()});

/* ---------- Phiếu đổi cài đặt ---------- */
function lcDemDoi(){return lcPx()?0:LC_khacNhau(lcGoc(),lcCfg()).length}
const lcLichSu=()=>LC.d.nk.slice().reverse().slice(0,10).map(f=>`<div class="lc-ctc"><div class="lc-row"><b>Phiếu ${f.so}</b>${pill(f.st==="ok"?"đã duyệt, từ "+lcTh(f.tu):f.st==="rut"?"đã rút":"trả lại","ok"===f.st?"grn":"gry")}<span class="hint">${esc(f.byName)}</span></div><div>${esc(f.ly)}${f.tra?` · <b>Trả lại vì:</b> ${esc(f.tra)}`:""}</div></div>`).join("");
function lcDeXuat(){
  const px=lcPx();
  if(px){const R=LC_khacNhau(lcGoc(),px.cfg);
    const laLead=px.canLead&&!px.lead&&!lcCeo()&&LC.d.duyetBac&&px.by!==LC.d.me;
    lcAsk(`Phiếu ${px.so} đang ${lcChoAi(px)}`,`<div class="lc-rong"><b>${esc(px.byName)}</b> gửi · áp dụng từ ${lcTh(px.tu)}${px.lead?` · <b>${esc(px.lead)}</b> đã duyệt, chuyển CEO`:""}<br><b>Lý do:</b> ${esc(px.ly)}${lcBanCuoi()?"":`<p class="note warn">Đây là bộ cài đặt đầu tiên: duyệt phiếu này là duyệt cả bộ. Xem kỹ thang bảng lương, công thức ở các tab trước khi duyệt.</p>`}${lcBanCuoi()||R.length?lcBangDoi(lcGoc(),px.cfg,R):""}<div class="lc-row">${laLead?`<button type="button" class="btn pri" data-lcpx="lead">Duyệt, chuyển CEO</button><input id="lc-tra" placeholder="Lý do nếu trả lại" style="max-width:260px"><button type="button" class="btn" data-lcpx="tra">Trả lại</button>`:""}${lcCeo()?`<button type="button" class="btn pri" data-lcpx="duyet">CEO duyệt</button><input id="lc-tra" placeholder="Lý do nếu trả lại" style="max-width:260px"><button type="button" class="btn" data-lcpx="tra">Trả lại</button>`:""}${lcCeo()||px.by===LC.d.me?`<button type="button" class="btn" data-lcpx="rut">Rút để sửa</button>`:""}</div></div><div class="lc-rong">${lcLichSu()}</div>`);
    document.querySelectorAll("[data-lcpx]").forEach(b=>b.onclick=async()=>{const viec=b.dataset.lcpx,ly=viec==="tra"?lcMoi($("#lc-tra").value):"";if(viec==="tra"&&!ly){$("#lc-err").textContent="Ghi lý do trả lại.";return}
      try{if(viec==="lead"){await lcGoi("/de-xuat/xu-ly",{so:px.so,viec,ly});closeCM();toast("Đã duyệt, chuyển CEO duyệt");renderMain();return}await lcGoi("/de-xuat/xu-ly",{so:px.so,viec,ly});if(viec==="rut"){if(!px.thang){LCU.nhap=JSON.parse(JSON.stringify(px.cfg));LCU.goc=(lcBanCuoi()||{}).so||0;lcLuu()}}else{if(!px.thang)lcBo();const id=lcHubId(px.by);if(id)lcBao([id],`Phiếu cài đặt lương ${px.so} ${viec==="duyet"?"đã được duyệt, áp dụng từ "+lcTh(px.tu):"bị trả lại: "+ly}`,"hr_cdl")}closeCM();toast(viec==="duyet"?"Đã duyệt, bảng lương từ "+lcTh(px.tu)+" tính theo bộ mới":viec==="tra"?"Đã trả lại":"Đã rút");renderMain()}catch(e){$("#lc-err").textContent=e.message}});return}
  const cfg=lcCfg(),R=LC_khacNhau(lcGoc(),cfg),dau=!lcBanCuoi();
  if(!R.length&&!dau){lcAsk("Đề xuất thay đổi",`<div class="lc-rong">Chưa sửa gì. Sửa công thức, khoản, KPI hoặc thang lương rồi bấm lại nút này.</div><div class="lc-rong">${lcLichSu()}</div>`);return}
  const loi=LC_loi(cfg);
  lcAsk(dau?lcGuiNut()+" bộ cài đặt lương đầu tiên":"Đề xuất thay đổi",`<div class="lc-rong">${R.length?lcDs(R):"<p>Gửi nguyên bộ đang hiển thị để CEO duyệt lần đầu.</p>"}${loi.length?`<div class="note warn"><b>Cần sửa trước khi gửi:</b>${lcDs(loi)}</div>`:""}</div><label class="field">Áp dụng từ tháng<input name="tu" type="month" required value="${lcThangNay()}"></label><label class="field">Vì sao thay đổi<input name="ly" required></label>${R.length?`<div class="lc-rong"><button type="button" class="btn sm" id="lc-boh">Bỏ hết thay đổi</button></div>`:""}<div class="lc-rong">${lcLichSu()}</div>`,
    async w=>{if(loi.length)return "Còn lỗi, sửa trước khi tiếp tục.";const ly=lcMoi(w.ly);if(!ly)return "Phải ghi lý do.";
      const r=await lcGoi("/de-xuat",{tu:w.tu,ly,R:R.length?R:["Áp dụng bộ cài đặt lương lần đầu"],cfg});lcBo();if(!(r.px&&r.px.canLead))lcBao(lcCeoIds,`Có phiếu cài đặt lương chờ CEO duyệt: ${ly}`,"hr_cdl");toast("Đã gửi, "+lcChoAi(r.px))},lcGuiNut());
  if($("#lc-boh"))$("#lc-boh").onclick=()=>{lcBo();closeCM();renderMain()}}

/* ---------- Phiếu điều chỉnh bậc: lương cứng mặc định theo thang, khác thang thì HCNS điền ---------- */
/* Phụ cấp cố định trong công thức vị trí: HCNS điền số riêng cho từng người trên phiếu. */
const lcPcCua=(cfg,vt)=>{const p=LC_vt(cfg,vt);return p?p.L.map(x=>LC_k(cfg,x.id)).filter(k=>k&&k.kieu==="cd"):[]};
const lcPcChu=r=>Object.entries(r.pc||{}).map(([id,v])=>`${esc((LC_k(lcGoc(),id)||{ten:id}).ten)} ${nf(v)}`).join(", ");
function lcBacForm(mas,goiY={},sua=null){
  const cfg=lcGoc(),mot=mas.length===1,L=mas.map(staffBy);
  const row=(x,i)=>{const g=sua?sua.r:lcGan(x.ma,"9999-12"),cu=nvNs(x.ma).luong||0;return `<tr data-lcr="${i}"><td><b>${esc(x.ten)}</b><small>${esc(x.viTri||pbName(x.pb))}${cu?" · đang trả "+nf(cu):""}</small></td><td><select name="vt${i}">${opt([["",mot?"Chọn công thức…":"Chưa xếp"]].concat(cfg.VT.map(v=>[v.ten,v.ten])),g?g.vt:"")}</select></td><td><select name="bac${i}">${opt(cfg.BN.map(b=>[b.ma,b.ma+" · "+b.vai]),goiY[x.ma]||(g?g.bac:nvNs(x.ma).bac)||"L2a")}</select></td><td><input name="deal${i}" type="number" min="0" step="1000" value="${g&&g.deal&&!goiY[x.ma]?g.deal:""}"><small data-lcg="${i}"></small></td><td><div class="lc-pc" data-lcpc="${i}"></div></td><td><input name="ly${i}" value="${sua?esc(sua.r.ly):""}" placeholder="bắt buộc nếu khác thang"></td></tr>`};
  lcAsk(sua?"Sửa dòng phiếu · "+L[0].ten:mot?"Phiếu điều chỉnh bậc · "+L[0].ten:"Phiếu điều chỉnh bậc nhiều người",`<div class="lc-rong">${lcBanCuoi()?"":`<div class="note warn">Bộ cài đặt lương chưa được CEO duyệt lần nào, nên bậc duyệt xong vẫn chưa đổi bảng lương cho tới khi bộ cài đặt được duyệt.</div>`}<p class="hint">Không có gì khác thì <b>để trống</b> ô lương cứng: tính đúng theo thang bảng lương. Mức đã thỏa thuận khác thang thì HCNS điền số và lý do. CEO duyệt phiếu thì hồ sơ nhân sự tự đổi theo.</p></div><label class="field">Áp dụng từ tháng<input name="tu" type="month" required ${sua?`value="${sua.tu}" disabled`:`value="${lcThangNay()}"`}></label><div class="lc-rong tbl edit"><table><thead><tr><th>Người</th><th>Công thức (vị trí)</th><th>Bậc</th><th>Lương cứng (trống = theo thang)</th><th>Phụ cấp (trống = mức chung)</th><th>Lý do</th></tr></thead><tbody>${L.map(row).join("")}</tbody></table></div>`,
    async(w,fd,form)=>{const dong=[];for(let i=0;i<L.length;i++){const vt=w["vt"+i];if(!vt){if(mot)return "Chọn công thức cho người này.";continue}const p=LC_vt(cfg,vt),bac=w["bac"+i],k=LC_khung(cfg,bac,p.nhom),so=+w["deal"+i]||0,deal=so&&so!==k?so:0,ly=lcMoi(w["ly"+i]);
        const pc={};lcPcCua(cfg,vt).forEach(a=>{const t=w[`pc${i}_${a.id}`];if(t!=null&&t!==""&&+t!==+a.tien)pc[a.id]=+t});
        if((deal||Object.keys(pc).length)&&!ly)return `${L[i].ten}: lương hoặc phụ cấp khác mức chung thì phải ghi lý do.`;dong.push({ma:L[i].ma,vt,bac,deal,ly,pc})}
      if(!dong.length)return "Chưa xếp ai.";if(sua){await lcGoi("/bac/sua",Object.assign({id:sua.id},dong[0]));toast("Đã sửa, dòng này vẫn chờ CEO duyệt");return}await lcGoi("/bac",{tu:w.tu,dong});lcBao(lcCeoIds,`Có phiếu điều chỉnh bậc cho ${dong.length} người chờ CEO duyệt`,"hr_xb");toast("Đã gửi, chờ CEO duyệt")},sua?"Lưu lại":"Gửi CEO duyệt");
  const goi=()=>L.forEach((x,i)=>{const f=$("#lc-f"),p=LC_vt(cfg,f["vt"+i].value),s=f.querySelector(`[data-lcg="${i}"]`),o=f.querySelector(`[data-lcpc="${i}"]`);
    if(o.dataset.vt!==f["vt"+i].value){o.dataset.vt=f["vt"+i].value;const g=sua?sua.r:lcGan(x.ma,"9999-12");o.innerHTML=lcPcCua(cfg,o.dataset.vt).map(a=>`<label>${esc(a.ten)}<input name="pc${i}_${a.id}" type="number" min="0" step="1000" value="${g&&g.pc&&g.pc[a.id]!=null?g.pc[a.id]:""}" placeholder="${nf(+a.tien||0)}"></label>`).join("")||"<small>—</small>"}
    if(!p){s.textContent="";return}const k=LC_khung(cfg,f["bac"+i].value,p.nhom),so=+f["deal"+i].value||0,ch=so-k;
    f["deal"+i].placeholder=k?nf(k):"nhập số";const cu=nvNs(x.ma).luong||0;s.innerHTML=!p.nhom?"không xếp bậc":!so||!ch?"theo thang "+nf(k)+(cu&&cu!==k?` · <b class="t-red">hồ sơ đang ${nf(cu)}</b>`:""):`${ch>0?"cao hơn":"thấp hơn"} thang ${nf(Math.abs(ch))}${so<cfg.SAN?' · <b class="t-red">dưới lương tối thiểu vùng</b>':""}`});
  $("#lc-f").oninput=goi;goi()}
const lcBacCho=()=>lcSan()?LC.d.ganPx.filter(p=>p.dong.some(r=>r.st==="cho")):[];
/* Ai duyệt phiếu bậc (CEO 04/12): người được giao quyền "Duyệt phiếu điều chỉnh bậc"; CEO duyệt thay được. Dòng của chính người duyệt thì CEO duyệt. */
const lcDuocDuyet=r=>lcCeo()||!!(lcSan()&&LC.d.duyetBac&&r.ma!==LC.d.maToi);
/* Dòng đang chờ chính mình: người được giao là mọi dòng mình duyệt được; CEO là dòng không ai được giao duyệt được. */
const lcCanToi=r=>lcCeo()?((LC.d.bacGiao||[]).every(m=>m===r.ma)):lcDuocDuyet(r);
const lcDongCho=()=>lcBacCho().flatMap(p=>p.dong.filter(r=>r.st==="cho").map(r=>({p,r})));
function lcBacChoCard(){
  const P=lcBacCho();if(!P.length)return "";
  return `<section class="card"><div class="card-h"><h2>Phiếu điều chỉnh bậc chờ duyệt</h2></div>${P.map(p=>`<div class="lc-ctc"><div class="lc-row"><b>${esc(p.byName)}</b><span class="hint">áp dụng từ ${lcTh(p.tu)}</span>${lcCeo()||p.by===LC.d.me?`<button class="btn sm" data-lcbthang="${p.id}">Đổi tháng</button>`:""}<span class="sp"></span>${p.dong.some(r=>r.st==="cho"&&lcDuocDuyet(r))?`<button class="btn sm pri" data-lcbac="${p.id}||duyet">${p.dong.every(r=>r.st!=="cho"||lcDuocDuyet(r))?"Duyệt cả phiếu":"Duyệt các dòng được duyệt"}</button>`:""}${lcCeo()||p.by===LC.d.me?`<button class="btn sm" data-lcbac="${p.id}||rut">Rút cả phiếu</button>`:""}</div>${tbl(["Người","Công thức","Bậc","Lương cứng","Lý do",""],p.dong.filter(r=>r.st==="cho").map(r=>{const v=LC_vt(lcGoc(),r.vt),k=v?LC_khung(lcGoc(),r.bac,v.nhom):0;return `<tr><td><b>${esc(staffBy(r.ma).ten)}</b></td><td>${esc(r.vt)}</td><td>${esc(r.bac)}</td><td>${r.deal?`<b>${nf(r.deal)}</b> <small>deal riêng, bậc ${nf(k)}</small>`:nf(k)+" <small>đúng bậc</small>"}${r.pc&&lcPcChu(r)?`<small>${lcPcChu(r)}</small>`:""}</td><td>${esc(r.ly)}</td><td>${lcCeo()||p.by===LC.d.me?`<button class="btn sm" data-lcbxl="${p.id}|${r.ma}">Xử lý</button>`:pill("chờ CEO","amb")}</td></tr>`}))}</div>`).join("")}</section>`}
function lcBacDoiThang(id){
  const p=LC.d.ganPx.find(x=>x.id===id);if(!p)return;const n=p.dong.filter(r=>r.st==="cho").length;
  lcAsk("Đổi tháng áp dụng",`<label class="field">Áp dụng từ tháng<input name="tu" type="month" required value="${p.tu}"></label><p class="hint lc-rong">Đổi cho cả ${n} dòng đang chờ duyệt trên phiếu này. Kỳ lương đã chốt thì không chọn được.</p>`,
    async w=>{if(w.tu===p.tu)return;await lcGoi("/bac/thang",{id,tu:w.tu});toast("Đã đổi, phiếu áp dụng từ "+lcTh(w.tu))},"Lưu")}
/* Một dòng phiếu: bấm "Xử lý" mới hiện Duyệt, Sửa, Không duyệt. */
function lcBacXuLy(id,ma){
  const p=LC.d.ganPx.find(x=>x.id===id),r=p&&p.dong.find(x=>x.ma===ma&&x.st==="cho");if(!r)return;
  const v=LC_vt(lcGoc(),r.vt),k=v?LC_khung(lcGoc(),r.bac,v.nhom):0,k3=`${id}|${ma}`;
  lcAsk("Phiếu điều chỉnh bậc · "+staffBy(ma).ten,`<div class="lc-rong"><p>${esc(r.vt)} · bậc <b>${esc(r.bac)}</b> · áp dụng từ ${lcTh(p.tu)}</p><p>Lương cứng <b>${nf(r.deal||k)}</b> ${r.deal?`(HCNS điền, thang ${nf(k)})`:"(theo thang)"}</p>${lcPcChu(r)?`<p>Phụ cấp riêng: <b>${lcPcChu(r)}</b></p>`:""}<p class="hint">${esc(r.ly)}</p><div class="lc-row">${lcDuocDuyet(r)?`<button type="button" class="btn pri" data-lcbac="${k3}|duyet">Duyệt</button>`:""}<button type="button" class="btn" data-lcbsua="${k3}">Sửa số</button>${lcDuocDuyet(r)?`<button type="button" class="btn" data-lcbac="${k3}|khong">Không duyệt</button>`:""}</div>${LC.d.duyetBac&&!lcDuocDuyet(r)?`<p class="hint">Đây là dòng của chính người duyệt: CEO duyệt.</p>`:""}</div>`,null);
  document.querySelectorAll("#lc-f [data-lcbac]").forEach(b=>b.addEventListener("click",()=>setTimeout(closeCM)))}
/* Ngoài trang Xét bậc chỉ nhắc một dòng, phiếu xem và duyệt ở Xét bậc. */
const lcBacNhac=()=>{const L=lcDongCho(),toi=L.filter(x=>lcCanToi(x.r)).length,nguoiKhac=lcCeo()||(lcSan()&&LC.d.duyetBac);const n=nguoiKhac?toi:L.length;return n?`<p class="note warn">${n} dòng phiếu điều chỉnh bậc đang chờ ${nguoiKhac?"duyệt":(LC.d.bacGiao||[]).length?"người được giao duyệt":"CEO duyệt"}. <button type="button" class="btn sm pri" data-lcmoxb>Mở Xét bậc</button></p>`:""};
const lcCotBac=ma=>{const g=lcGan(ma,"9999-12"),cho=lcBacCho().some(p=>p.dong.some(r=>r.ma===ma&&r.st==="cho"));return (g&&g.vt?`<b>${esc(g.bac)}</b>${g.deal?" <small>deal riêng</small>":""}`:"—")+(cho?" "+pill("chờ duyệt","amb"):"")};
function lcHoSoBox(ma){
  if(!lcSan())return "";const L=LC.d.gan.filter(g=>g.ma===ma).sort((a,b)=>b.tu.localeCompare(a.tu)),cfg=lcGoc();
  return `<section class="card"><div class="card-h"><h2>Bậc và lương cứng theo phiếu đã duyệt</h2><span class="sp"></span><button class="btn sm pri" data-lcxep="${ma}">Lập phiếu điều chỉnh bậc</button></div>${L.length?tbl(["Từ tháng","Công thức","Bậc","Lương cứng thực tế","Lý do","CEO duyệt"],L.map(g=>{const v=LC_vt(cfg,g.vt),k=v?LC_khung(cfg,g.bac,v.nhom):0;return `<tr><td>${lcTh(g.tu)}</td><td>${esc(g.vt||"tính như cũ")}</td><td>${esc(g.bac)}</td><td>${g.deal?`<b>${nf(g.deal)}</b> <small>deal riêng, bậc ${nf(k)}</small>`:nf(k)}${lcPcChu(g)?`<small>${lcPcChu(g)}</small>`:""}</td><td>${esc(g.ly||"")}</td><td>${esc(g.duyetName||"")}</td></tr>`})):`<p class="hint">Chưa xếp bậc theo cài đặt lương mới: bảng lương đang tính theo lương cơ bản như cũ.</p>`}</section>`}

/* ---------- Phiếu thưởng ---------- */
function lcNguoiDuyet(ma){const x=staffBy(ma);const u=(D().users||[]).find(u=>u.active!==false&&u.crm&&u.maNS!==ma&&u.phongBan===x.pb&&(typeof qpDeptLead==="function"?qpDeptLead(u):["lead","truongphong"].includes(u.role)));return u?u.name:"CEO"}
function lcPhieuThuong(loai,ten0,thang0){
  const L=D().staff.filter(x=>x.tt!=="Đã nghỉ"),nong=loai==="nong";
  lcAsk(nong?"Phiếu đề xuất thưởng nóng":"Phiếu đề xuất thưởng lễ, Tết",`<label class="field">Tên đợt thưởng<input name="ten" required value="${esc(ten0||"")}" placeholder="${nong?"Ví dụ: Thưởng nóng đơn gấp":"Ví dụ: Thưởng Tết Dương lịch"}"></label><label class="field">Trả cùng lương tháng<input name="thang" type="month" required value="${thang0||lcThangNay()}"></label><label class="field">Lý do<input name="ly" required></label><label class="field">Điền một mức cho mọi người (đ)<input type="number" min="0" step="1000" id="lc-nhanh"></label><div class="lc-rong lc-cao tbl edit"><table><thead><tr><th>Người</th><th>Ai duyệt</th><th>Tiền thưởng (đ)</th></tr></thead><tbody>${L.map(x=>`<tr><td><b>${esc(x.ten)}</b><small>${esc(pbName(x.pb))}</small></td><td>${esc(lcNguoiDuyet(x.ma))}</td><td><input type="number" min="0" step="1000" name="t_${x.ma}" data-lct placeholder="không thưởng"></td></tr>`).join("")}</tbody></table></div>`,
    async w=>{const dong=L.map(x=>({ma:x.ma,tien:+w["t_"+x.ma]||0})).filter(r=>r.tien>0),ten=lcMoi(w.ten),ly=lcMoi(w.ly);if(!ten||!ly)return "Nhập tên đợt và lý do.";if(!dong.length)return "Nhập tiền cho ít nhất một người.";
      const r=await lcGoi("/thuong",{loai,ten,thang:w.thang,ly,dong});const p=r.thuong[r.thuong.length-1];
      lcBao(dt=>[...new Set(p.dong.flatMap(x=>x.ai?[(dt.users.find(u=>u.crm===x.ai)||{}).id]:lcCeoIds(dt)))].filter(Boolean),`Có phiếu ${nong?"thưởng nóng":"thưởng lễ, Tết"} chờ duyệt: ${ten}`,"lc_thuong");toast("Đã gửi duyệt")},"Gửi duyệt");
  $("#lc-nhanh").oninput=e=>document.querySelectorAll("[data-lct]").forEach(i=>i.value=e.target.value)}
function lcPhieuList(P){
  return P.slice().reverse().map(p=>{const tong=p.dong.reduce((a,d)=>a+(d.st==="khong"?0:d.tien),0),rut=LC.d.full&&(lcCeo()||p.by===LC.d.me)&&p.dong.every(d=>d.st==="cho");
    return `<div class="lc-ctc"><div class="lc-row"><b>Phiếu ${p.so} · ${esc(p.ten)}</b>${pill(p.loai==="nong"?"thưởng nóng":"lễ, Tết","gry")}<span class="hint">trả cùng lương ${lcTh(p.thang)} · ${esc(p.ly)} · ${esc(p.byName)} lập</span><span class="sp"></span><b>${nf(tong)}đ</b>${rut?`<button class="btn sm" data-lcrut="${p.id}">Rút phiếu</button>`:""}</div>${tbl(["Người","Số tiền","Duyệt"],p.dong.map(d=>`<tr><td>${esc(d.ten||staffBy(d.ma).ten)}</td><td class="n">${nf(d.tien)}</td><td>${d.st==="cho"?(lcCeo()||d.ai===LC.d.me?`<button class="btn sm pri" data-lcd="${p.id}|${d.ma}|1">Duyệt</button> <button class="btn sm" data-lcd="${p.id}|${d.ma}|0">Không</button>${d.ai&&d.ai!==LC.d.me?` <small>${esc(d.aiTen)} duyệt</small>`:""}`:pill("chờ "+d.aiTen,"amb")):pill((d.st==="ok"?"đã duyệt":"không duyệt")+(d.boi?" · "+d.boi:""),d.st==="ok"?"grn":"red")}</td></tr>`))}</div>`}).join("")}
const lcChoToi=()=>!LC.d?0:(LC.d.thuong||[]).reduce((a,p)=>a+p.dong.filter(d=>d.st==="cho"&&(d.ai===LC.d.me||(lcCeo()&&!d.ai))).length,0);
function pLcThuong(m){
  if(!LC.d){m.innerHTML=H("Duyệt thưởng")+`<section class="card"><p class="empty">${esc(LC.err||"Đang tải…")}</p></section>`;lcLoad(!!LC.err&&Date.now()-LC.at>5000).then(()=>{if(PAGE==="lc_thuong"&&LC.d)renderMain()});return}
  const P=LC.d.thuong||[];m.innerHTML=H("Duyệt thưởng","Phiếu thưởng lễ Tết và thưởng nóng cho người trong phòng")+`<section class="card">${P.length?lcPhieuList(P):`<p class="empty">Chưa có phiếu nào chờ bạn duyệt.</p>`}</section>`}

/* ---------- Các tab của trang Cài đặt lương ---------- */
const LC_TS={gio:[["tien","đ / giờ"]],cd:[["tien","đ / tháng"]],tien:[["tien","đ"]],cong:[["tien","đ / ngày công"]],bua:[["tien","đ / bữa"]],cc:[["tien","đ"],["nghi","nghỉ tối đa (ngày)"],["muon","muộn tối đa (lần)"]],dv:[["tien","đ mỗi"],["donvi","đếm theo"]],pt:[["pt","% doanh số"]],tc:[["heso","% lương giờ"]],t13:[["thang","trả vào tháng"],["tyle","% một tháng lương cứng"]],quy:[["tyle","% doanh thu"],["nguong","doanh thu tối thiểu (đ)"],["tongHs","tổng hệ số cả nhóm"],["hsBac","hệ số bậc"]]};
const lcDis=()=>lcSuaDuoc()?"":"disabled";
const lcDungO=(c,id)=>c.VT.filter(v=>v.L.some(x=>x.id===id)).map(v=>v.ten);
function lcOMuc(c,k){
  if(k.kieu==="bac")return `<span class="hint">theo bậc ở Thang bảng lương; có deal riêng thì lấy số deal</span>`;
  if(k.kieu==="ct")return `<code>${esc(k.bt)}</code> <button class="btn sm" data-lcsuabt="${k.id}" ${lcDis()}>Sửa</button>`;
  return `<div class="lc-muc">${LC_TS[k.kieu].map(([f,t])=>`<label>${f==="donvi"?`<select data-lck="${k.id}.donvi" ${lcDis()}>${opt(LC_chiso(c).map(x=>x.ten),k.donvi)}</select>`:`<input type="number" step="any" min="0" data-lck="${k.id}.${f}" value="${k[f]??""}" ${lcDis()}>`}<small>${t}</small></label>`).join("")}</div>`}
const lcBangKhoan=(c,ns)=>`<div class="tbl edit"><table class="lc-bk"><thead><tr><th>Tên khoản</th><th>Cách tính</th><th>Mức</th><th>Điều kiện</th><th>Bảo hiểm</th><th></th></tr></thead><tbody>${ns.map(n=>(ns.length>1?`<tr class="lc-nhom"><td colspan="6">${LC_NHOM[n]}</td></tr>`:"")+c.K.filter(k=>k.nhom===n&&k.kieu!=="kpi").map(k=>`<tr><td><input data-lck="${k.id}.ten" value="${esc(k.ten)}" ${lcDis()} aria-label="Tên khoản"></td><td><small>${LC_KIEU[k.kieu]}</small></td><td>${lcOMuc(c,k)}</td><td><input data-lck="${k.id}.dk" value="${esc(k.dk||"")}" placeholder="không" ${lcDis()} aria-label="Điều kiện"></td><td><select data-lck="${k.id}.bh" ${lcDis()} aria-label="Tính bảo hiểm">${opt(["Không","Có","Cần xác nhận"],k.bh)}</select></td><td><button class="btn sm" data-lcxoak="${k.id}" ${lcDis()} aria-label="Xóa">×</button></td></tr>`).join("")).join("")}</tbody></table></div>`;
function lcTabThang(c){
  const g=(c.GOIY||{})[LCU.gbs]||[],a=lcGoc();
  return `<section class="card"><div class="card-h"><h2>Thang bảng lương là gốc</h2></div><p>Mỗi người có một <b>bậc</b>. <b>Lương cứng thực tế</b> mặc định bằng mức của bậc; ai có <b>deal riêng</b> thì lấy số deal (cao hơn hoặc thấp hơn đều được), ghi lý do và CEO duyệt. Xếp bậc ở <b>Nhân sự › Nhân viên</b>.</p></section>
  <section class="card"><div class="card-h"><h2>Bậc-nấc × hệ số nhóm nghề</h2><span class="hint">đơn vị nghìn đồng · ô gạch cam: lấy bằng lương tối thiểu vùng</span></div><div class="tbl"><table class="lc-mx"><thead><tr><th>Bậc</th>${a.HS.map(h=>`<th class="n">${esc(h.ten)}<br>${LC_so(h.hs)}</th>`).join("")}</tr></thead><tbody>${a.BN.map(b=>`<tr><th>${esc(b.ma)}</th>${a.HS.map(h=>`<td class="n${b.luong*h.hs<a.SAN?" lc-san":""}">${nf(LC_khung(a,b.ma,h.ten)/1000)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>
  ${lcThKhung()}
  <section class="card"><div class="card-h"><h2>Doanh số đạt mức nào thì xếp bậc nào</h2><select id="lc-gbs" style="width:auto">${opt(c.HS.map(h=>h.ten),LCU.gbs)}</select><span class="sp"></span><button class="btn sm" data-lcgyt ${lcDis()}>+ Thêm mốc</button></div><p class="hint">Bảng gợi ý khi xếp bậc, doanh số tính trung bình 3 tháng. Mốc Digital đang là ví dụ.</p>${g.length?`<div class="tbl edit"><table><thead><tr><th>Doanh số từ (triệu)</th><th>Xếp bậc</th><th></th></tr></thead><tbody>${g.map((x,i)=>`<tr><td><input type="number" min="0" data-lcgy="${i}.ds" value="${x.ds}" ${lcDis()}></td><td><select data-lcgy="${i}.bac" ${lcDis()}>${opt(c.BN.map(b=>[b.ma,b.ma+" · "+b.vai]),x.bac)}</select></td><td><button class="btn sm" data-lcgyx="${i}" ${lcDis()}>×</button></td></tr>`).join("")}</tbody></table></div>`:`<p class="empty">Nhóm này chưa đặt mốc.</p>`}</section>`}
const lcTabKhoan=c=>`<section class="card"><div class="card-h"><h2>Lương cứng, phụ cấp</h2><span class="hint">sửa thẳng trong ô</span><span class="sp"></span><button class="btn sm pri" data-lckmoi ${lcDis()}>+ Thêm khoản</button></div>${lcBangKhoan(c,["luong","pc"])}</section>
  <section class="card"><div class="card-h"><h2>Thưởng khác</h2><span class="hint">tự điền tên và số tiền · KPI, OKR ở tab 3 · thưởng nóng ở tab 5</span><span class="sp"></span><button class="btn sm pri" data-lctmoi ${lcDis()}>+ Thêm thưởng</button></div>${lcBangKhoan(c,["thuong"])}</section>`;
/* Áp dụng cho ai: tick vị trí (vào công thức vị trí) và chọn thêm từng người. Vẫn đi theo phiếu CEO duyệt. */
function lcApDung(c,k){
  const nv=k.nv||[],co=c.VT.some(v=>v.L.some(x=>x.id===k.id)),con=D().staff.filter(x=>x.tt!=="Đã nghỉ"&&!nv.some(y=>y.ma===x.ma));
  return `<div class="lc-ap"><div class="lc-row"><b>Áp dụng cho vị trí</b>${co||nv.length?"":pill("chưa áp dụng cho ai","amb")}</div><div class="lc-nut">${c.VT.map((v,i)=>`<label class="lc-tick"><input type="checkbox" data-lcapvt="${k.id}.${i}" ${v.L.some(x=>x.id===k.id)?"checked":""} ${lcDis()}> ${esc(v.ten)}</label>`).join("")}</div>
  <div class="lc-row"><b>Nhân viên áp dụng riêng</b><span class="hint">người ngoài các vị trí đã tick; tính khi người đó đã được duyệt bậc, vị trí</span></div><div class="lc-nut">${nv.map(x=>`<span class="lc-cs">${esc(x.ten)} <button type="button" class="btn sm" data-lcapx="${k.id}|${esc(x.ma)}" ${lcDis()} aria-label="Bỏ ${esc(x.ten)}">×</button></span>`).join("")}<select data-lcapnv="${k.id}" style="width:auto" ${lcDis()} aria-label="Thêm nhân viên">${opt([["","+ Thêm nhân viên"]].concat(con.map(x=>[x.ma,x.ten])),"")}</select></div></div>`}
function lcTheKPI(c,k){
  const ht=k.xet==="hoanthanh",dv=ht?"":LC_dv(c,k.cs),L=ht?k.moc:LC_xepMoc(k),sel=(f,t,ds)=>`<label class="field">${t}<select data-lck="${k.id}.${f}" ${lcDis()}>${opt(ds,k[f])}</select></label>`,nhan=k.thuong==="pt"?"%":k.thuong==="moi"?"đồng mỗi "+String(k.cs).toLowerCase():"đồng";
  return `<section class="card" data-lcthe="${k.id}"><div class="card-h"><input data-lck="${k.id}.ten" value="${esc(k.ten)}" class="lc-ten" ${lcDis()} aria-label="Tên">${pill(ht?"OKR":"KPI",ht?"amb":"grn")}<span class="sp"></span><button class="btn sm" data-lcxoak="${k.id}" ${lcDis()}>Xóa</button></div>
  <div class="lc-form">${ht?`<label class="field">Chỉ tiêu tháng<input type="number" step="any" min="0" data-lck="${k.id}.chitieu" value="${k.chitieu}" ${lcDis()}></label><label class="field">Đơn vị<input data-lck="${k.id}.donvi" value="${esc(k.donvi||"")}" placeholder="video, khách, %…" ${lcDis()}></label>`:`<label class="field">Đo theo<span class="lc-cong"><select data-lck="${k.id}.cs" ${lcDis()}>${opt(LC_chiso(c).filter(x=>x.kpi).map(x=>x.ten),k.cs)}</select><button type="button" class="btn" data-lccsmoi="${k.id}" ${lcDis()} aria-label="Thêm tên chỉ số">+</button></span></label>`}${sel("thuong","Thưởng bằng",[["pt","% (phần trăm)"],["tien","Tiền (đồng)"]].concat(ht?[]:[["moi","Tiền cho mỗi đơn vị"]]))}${k.thuong==="pt"?sel("nen","% tính trên",["Doanh số","Doanh thu công ty","Lương cứng"]):""}${!ht&&k.thuong==="pt"&&k.cs===k.nen?sel("luy","Cách tính %",[["het","Trên toàn bộ"],["khuc","Lũy tiến từng khúc"]]):""}${ht?`<label class="lc-tick"><input type="checkbox" data-lck="${k.id}.thap" ${k.thap?"checked":""} ${lcDis()}> Càng thấp càng tốt</label>`:""}</div>
  <div class="tbl edit"><table class="lc-moc"><thead><tr><th>${ht?"Đạt từ (% chỉ tiêu)":"Đến mức"+(dv?" ("+esc(dv)+")":"")}</th>${ht?"":"<th>Khoảng</th>"}<th>Thưởng (${esc(nhan)})</th><th></th></tr></thead><tbody>${L.map((x,i)=>{const o=k.moc.indexOf(x),tr=i?L[i-1].muc:null;return `<tr><td><input type="number" step="any" min="0" data-lcmoc="${k.id}.${o}.muc" value="${x.muc}" placeholder="trở lên" ${lcDis()}></td>${ht?"":`<td><small>${tr==null?(x.muc===""?"mọi mức":"đến "+LC_so(x.muc)):x.muc===""?"trên "+LC_so(tr):"trên "+LC_so(tr)+" đến "+LC_so(x.muc)}</small></td>`}<td><input type="number" step="any" min="0" data-lcmoc="${k.id}.${o}.v" value="${x.v}" ${lcDis()}></td><td><button class="btn sm" data-lcmocx="${k.id}.${o}" ${lcDis()} aria-label="Xóa mốc">×</button></td></tr>`}).join("")}</tbody></table></div>
  <div class="lc-row"><button class="btn sm" data-lcmoct="${k.id}" ${lcDis()}>+ Thêm mốc</button><span class="sp"></span><span class="hint">${k.dk?esc(k.dk):""}</span></div>${lcApDung(c,k)}</section>`}
const lcTabKpi=c=>[[false,"KPI","thưởng theo mốc số đạt được"],[true,"OKR","tự đặt tên mục tiêu và chỉ tiêu, thưởng khi đạt hoặc vượt"]].map(([ht,t,mo])=>`<section class="card"><div class="card-h"><h2>${t}</h2><span class="hint">${mo}</span><span class="sp"></span><button class="btn sm pri" data-lckpimoi="${ht?1:0}" ${lcDis()}>+ Thêm ${t}</button></div></section>${c.K.filter(k=>k.kieu==="kpi"&&(k.xet==="hoanthanh")===ht).map(k=>lcTheKPI(c,k)).join("")}`).join("");

/* Ngày lễ lấy từ Cài đặt chấm công; tick nhóm (lịch làm) được nghỉ có lương, lưu ngay vào đó. */
const LCL={s:null,err:"",busy:false};
async function lcLeLoad(){if(LCL.busy)return;LCL.busy=true;try{LCL.s=await svApi("/api/hub/chamcong/caidat");LCL.err=""}catch(e){LCL.err=e.message}LCL.busy=false;if(PAGE==="hr_cdl")renderMain()}
/* Ngày lễ dùng chung với chấm công: đọc lại danh sách mới nhất, sửa, rồi chỉ lưu phần ngày lễ. */
async function lcLeLuu(sua){
  const moi=await svApi("/api/hub/chamcong/caidat"),L=moi.ngayLe||[],loi=sua(L,moi);if(loi)return loi;
  const r=await svApi("/api/hub/chamcong/ngayle",{method:"PUT",body:JSON.stringify({ngayLe:L})});
  LCL.s=Object.assign({},r,{people:moi.people,deps:moi.deps});if(typeof CC!=="undefined"){CC.cfg=null;CC.me=null;CC.day=null;CC.mon=null}}
function lcLeForm(cu){
  const x=cu?(LCL.s.ngayLe||[]).find(v=>v.ngay===cu):null;
  lcAsk(x?"Sửa ngày lễ":"Thêm ngày lễ",`<label class="field">Ngày<input name="ngay" type="date" min="${hrNow().iso.slice(0,4)}-01-01" value="${x?x.ngay:""}" required></label><label class="field">Tên<input name="ten" value="${esc(x?x.ten:"")}" placeholder="Ví dụ: Quốc khánh" required></label>`,async w=>{
    const ten=lcMoi(w.ten);if(!w.ngay)return "Chọn ngày.";if(!ten)return "Nhập tên ngày lễ.";
    const loi=await lcLeLuu(L=>{if(w.ngay!==cu&&L.some(v=>v.ngay===w.ngay))return "Ngày này đã có trong danh sách.";
      const i=L.findIndex(v=>v.ngay===cu);if(cu&&i<0)return "Ngày này vừa bị xóa, đóng cửa sổ rồi mở lại trang.";
      if(cu)L[i]={...L[i],ngay:w.ngay,ten};else L.push({ngay:w.ngay,ten})});
    if(loi)return loi;toast("Đã lưu")})}
async function lcLeCoDinh(){
  const nay=hrNow().iso,y=+nay.slice(0,4),F=[["01-01","Tết Dương lịch"],["04-30","Giải phóng miền Nam"],["05-01","Quốc tế Lao động"],["09-02","Quốc khánh"]];let n=0;
  await lcLeLuu(L=>{[y,y+1].forEach(yy=>F.forEach(([md,ten])=>{const ngay=yy+"-"+md;if(ngay>=nay&&!L.some(v=>v.ngay===ngay)){L.push({ngay,ten});n++}}));return n?"":"co"});
  toast(n?`Đã thêm ${n} ngày. Tết Nguyên đán, Giỗ Tổ, nghỉ bù thêm theo thông báo nhà nước.`:"Các ngày lễ cố định đã có đủ");renderMain()}
function lcTabLe(c){
  if(!LCL.s&&!LCL.err)lcLeLoad();
  const s=LCL.s,nay=hrNow().iso,L=s?(s.ngayLe||[]).filter(x=>x.ngay.slice(0,4)>=nay.slice(0,4)):[];
  return `<section class="card"><div class="card-h"><h2>Phép, lễ Tết, tháng 13 trong công thức lương</h2></div><p class="hint">Tháng trả và mức tháng 13 đang là số ví dụ, sửa thẳng trong ô.</p>${lcBangKhoan(c,["le"])}</section>
  <section class="card"><div class="card-h"><h2>Ngày lễ, ngày nghỉ có lương</h2><span class="sp"></span>${s?`<button class="btn sm" data-lclefix="1">Thêm lễ cố định (1/1, 30/4, 1/5, 2/9)</button><button class="btn sm pri" data-lclemoi="1">+ Thêm ngày lễ</button>`:""}</div>${!s?`<p class="empty">${esc(LCL.err||"Đang tải…")}</p>`:`<p class="hint">Thêm, sửa, tick nhóm (lịch làm) được nghỉ có lương ngay tại đây. Lưu ngay, chấm công tự nhận. Web nhắc HCNS ngày 25 hằng tháng điền ngày lễ tháng sau.</p>${tbl(["Ngày","Tên"].concat(s.lich.map(l=>esc(l.ten)),[""]),L.map(x=>`<tr><td>${vndate(x.ngay)}</td><td><b>${esc(x.ten)}</b></td>${s.lich.map(l=>`<td><input type="checkbox" class="lc-o" data-lcle="${x.ngay}|${esc(l.id)}" ${!x.lich||!x.lich.length||x.lich.includes(l.id)?"checked":""} aria-label="${esc(x.ten)}: ${esc(l.ten)}"></td>`).join("")}<td style="white-space:nowrap"><button class="btn sm" data-lclesua="${x.ngay}">Sửa</button> <button class="btn sm danger" data-lclexoa="${x.ngay}">Xóa</button> <button class="btn sm" data-lctle="${x.ngay}">Đề xuất thưởng</button></td></tr>`))}`}</section>
  <section class="card"><div class="card-h"><h2>Phiếu thưởng lễ, Tết</h2><span class="sp"></span><button class="btn sm pri" data-lctao="le">+ Đề xuất thưởng lễ, Tết</button></div>${lcPhieuList(LC.d.thuong.filter(p=>p.loai==="le"))||`<p class="empty">Chưa có phiếu.</p>`}</section>`}
const lcTabNong=()=>`<section class="card"><div class="card-h"><h2>Thưởng nóng</h2><span class="hint">khoản riêng, không gắn với ngày lễ</span><span class="sp"></span><button class="btn sm pri" data-lctao="nong">+ Đề xuất thưởng nóng</button></div><p class="hint">Ai được thưởng, bao nhiêu thì lập phiếu. Trưởng phòng duyệt người phòng mình, chưa có trưởng phòng thì CEO duyệt. Duyệt xong tự vào lương tháng ghi trên phiếu, thành một khoản riêng tên “Thưởng nóng”.</p></section>
  <section class="card"><div class="card-h"><h2>Phiếu thưởng nóng</h2></div>${lcPhieuList(LC.d.thuong.filter(p=>p.loai==="nong"))||`<p class="empty">Chưa có phiếu.</p>`}</section>`;

/* Tab 6: công thức theo vị trí, bảng tính demo, chỉ số */
const LC_NHAN={cong:"Ngày công (không gồm lễ, phép)",phep:"Ngày phép, lễ có lương",bua:"Số bữa ăn",nghi:"Số ngày nghỉ không lương",muon:"Số lần đi muộn",tca:"Giờ tăng ca",gio:"Số giờ làm",tet:"Thưởng lễ Tết đã duyệt (đ)",nong:"Thưởng nóng đã duyệt (đ)",thang:"Tháng lương (1–12)",thnam:"Số tháng làm trong năm",ds:"Doanh số cá nhân (đ)",qc:"Chi phí quảng cáo (%)",up:"Tỷ lệ upsale (%)",kh:"Khách tiếp cận",video:"Số video win",dtct:"Doanh thu công ty (đ)",dg:"Hệ số đánh giá"};
const lcNhanO=(c,m)=>{if(m.startsWith("okr_")){const k=LC_k(c,m.slice(4));return `Đạt được · ${k.ten}${k.donvi?" ("+k.donvi+")":""}`}return LC_NHAN[m]||(LC_chiso(c).find(x=>x.ma===m)||{ten:m}).ten};
function lcCanSo(c,x){const k=LC_k(c,x.id);if(!k)return [];if(k.kieu==="kpi"){const cs=LC_cs(c,k.cs),nen=LC_cs(c,k.nen);return [k.xet==="hoanthanh"?"okr_"+k.id:cs&&cs.ma].concat(k.thuong==="pt"?[nen&&nen.ma]:[]).filter(Boolean)}try{return LC_dich(c,LC_btCua(c,x)).dung}catch(e){return []}}
const lcCanVT=(c,v)=>[...new Set(v.L.flatMap(x=>lcCanSo(c,x)))].filter(m=>!["luong","cung","chuan"].includes(m));
function lcDemo(c){
  if(!LC_vt(c,LCU.vt))LCU.vt=(c.VT[0]||{}).ten||"";const v=LC_vt(c,LCU.vt);if(!v)return "";
  if(!c.BN.some(b=>b.ma===LCU.bac))LCU.bac=c.BN[0].ma;
  const S=LCU.sim,r=LC_tinh(c,v.ten,LCU.bac,Object.assign({chuan:csOf(lcThangNay()).cong},S)),ch=S.deal-r.luong,can=lcCanVT(c,v).concat(["tet","nong"].filter(m=>!lcCanVT(c,v).includes(m)));
  return `<section class="card" id="lc-demo"><div class="card-h"><h2>Bảng tính lương demo</h2><select data-lcvt style="width:auto" aria-label="Vị trí">${opt(c.VT.map(x=>x.ten),LCU.vt)}</select>${v.nhom?`<select data-lcvtb style="width:auto" aria-label="Bậc">${opt(c.BN.map(b=>[b.ma,`Bậc ${b.ma} · ${nf(LC_khung(c,b.ma,v.nhom))}đ`]),LCU.bac)}</select>`:""}</div>
  <div class="lc-form">${v.nhom?`<label class="field">Lương cứng deal riêng (đ)<input type="number" min="0" step="1000" data-lcsim="deal" value="${S.deal||""}" placeholder="để trống = đúng bậc"></label>`:""}${can.map(m=>`<label class="field">${esc(lcNhanO(c,m))}<input type="number" step="any" min="0" data-lcsim="${m}" value="${S[m]??0}"></label>`).join("")}</div>
  ${v.nhom?`<p>Lương cứng đang tính: <b>${nf(r.cung)}đ</b> · ${!(S.deal>0)||!ch?"đúng mức bậc "+LCU.bac:`${ch>0?"cao hơn":"thấp hơn"} bậc ${nf(Math.abs(ch))}đ`}${S.deal>0&&S.deal<c.SAN?` · <b class="t-red">thấp hơn lương tối thiểu vùng ${nf(c.SAN)}đ</b>`:""}</p>`:""}
  ${tbl(["Khoản","Cách ra số","Tiền (đ)"],r.dong.map(x=>`<tr><td><b>${esc(x.ten)}</b></td><td><small class="${x.loi?"t-red":""}">${esc(x.gt)}</small></td><td class="n">${nf(x.tien)}</td></tr>`).concat([`<tr class="tot"><td colspan="2">Tổng thu nhập (chưa trừ bảo hiểm, thuế, tạm ứng)</td><td class="n">${nf(r.tong)}</td></tr>`]))}</section>`}
function lcTabCt(c){
  const bps=[...new Set(c.VT.map(x=>x.bp))],L=c.VT.filter(v=>!LCU.loc||v.bp===LCU.loc);
  return `<section class="card"><div class="card-h"><h2>Công thức lương theo vị trí</h2><select id="lc-loc" style="width:auto">${opt([["","Mọi phòng ban"]].concat(bps.map(b=>[b,b])),LCU.loc)}</select><span class="sp"></span><button class="btn sm pri" data-lcctmoi ${lcDis()}>+ Thêm công thức</button></div>
  ${L.map(v=>{const i=c.VT.indexOf(v);return `<div class="lc-ctc"><div class="lc-row"><b>${esc(v.ten)}</b><span class="hint">${esc(v.bp)}${v.nhom?" · hệ số "+LC_so(LC_heso(c,v.nhom)):" · không xếp bậc"}</span><span class="sp"></span><button class="btn sm" data-lcsua="${i}" ${lcDis()}>Sửa</button><button class="btn sm" data-lcxoact="${i}" ${lcDis()}>Xóa</button></div><div class="lc-bt"><b>Lương =</b> ${v.L.map((x,j)=>{const k=LC_k(c,x.id);return k?`<button type="button" class="lc-chip k-${k.kieu==="kpi"?"kpi":k.nhom}" data-lcchip="${i}.${j}">${esc(k.ten)}${x.bt?" ✎":""}</button>`:""}).join(" + ")||"(trống)"}</div></div>`}).join("")}
  <p class="hint">Bấm tên một khoản để xem hoặc viết lại cách tính của riêng vị trí đó.</p></section>
  ${lcDemo(c)}
  <section class="card"><div class="card-h"><h2>Chỉ số để viết công thức</h2><span class="sp"></span><button class="btn sm" data-lccsmoi="" ${lcDis()}>+ Thêm chỉ số</button></div><div class="lc-nut">${LC_chiso(c).map(x=>`<span class="lc-cs"><b>[${esc(x.ten)}]</b> <small>${esc(x.nguon)}</small></span>`).join("")}</div></section>`}
function lcFormCT(i){
  const c=lcCfg(),moi=i==null,v=moi?{ten:"",bp:LCU.loc||c.VT[0]?.bp||"",nhom:"",L:["bac","phep","tet","t13","nong"].map(id=>({id}))}:c.VT[i],bps=[...new Set(c.VT.map(x=>x.bp))];
  const nhom=[["Lương",k=>k.nhom==="luong"],["Phụ cấp",k=>k.nhom==="pc"],["Thưởng",k=>k.nhom==="thuong"&&k.kieu!=="kpi"],["Thưởng KPI & OKR",k=>k.kieu==="kpi"],["Phép, lễ Tết, tháng 13",k=>k.nhom==="le"],["Thưởng nóng",k=>k.nhom==="nong"]];
  lcAsk(moi?"Thêm công thức lương":"Sửa công thức · "+v.ten,`<label class="field">Phòng ban<input name="bp" required list="lc-bps" value="${esc(v.bp)}"><datalist id="lc-bps">${bps.map(b=>`<option value="${esc(b)}">`).join("")}</datalist></label><label class="field">Vị trí<input name="ten" required value="${esc(v.ten)}" ${moi?"":"readonly"} placeholder="Ví dụ: Livestream"></label><label class="field">Nhóm nghề (hệ số lương)<select name="nhom">${opt([["","Không xếp bậc"]].concat(c.HS.map(h=>[h.ten,`${h.ten} · ${LC_so(h.hs)}`])),v.nhom)}</select></label><div class="lc-rong"><b>Lương gồm những khoản nào</b>${nhom.map(([t,f])=>`<div class="lc-nt"><small>${t}</small><div class="lc-nut">${c.K.filter(f).map(k=>`<label class="lc-tick"><input type="checkbox" name="k" value="${k.id}" ${v.L.some(x=>x.id===k.id)?"checked":""}> ${esc(k.ten)}</label>`).join("")}</div></div>`).join("")}</div>`,
    (w,fd)=>{const ten=lcMoi(w.ten),bp=lcMoi(w.bp),ids=fd.getAll("k");if(!ten||!bp)return "Nhập phòng ban và vị trí.";if(moi&&LC_vt(c,ten))return "Vị trí này đã có công thức.";if(!ids.length)return "Chọn ít nhất một khoản.";if(ids.includes("bac")&&!w.nhom)return "Có “Lương cứng” theo bậc thì phải chọn nhóm nghề.";
      const cu=v.L.filter(x=>ids.includes(x.id)),L=cu.concat(ids.filter(id=>!cu.some(x=>x.id===id)).map(id=>({id})));if(moi){c.VT.push({ten,bp,nhom:w.nhom,L});LCU.vt=ten;LCU.loc=""}else Object.assign(v,{bp,nhom:w.nhom,L});lcLuu()})}
/* Ô viết công thức: bấm chỉ số để chèn, xem thử ngay. */
function lcViet(title,cu,luu){
  const c=lcCfg();
  lcAsk(title,`<div class="lc-rong"><small>Bấm chỉ số để điền</small><div class="lc-nut">${LC_chiso(c).map(x=>`<button type="button" class="btn sm" data-lcchen="[${esc(x.ten)}]">${esc(x.ten)}</button>`).join("")}</div><div class="lc-nut">${[" + "," - "," * "," / ","(",")","%"," <= "," >= ","; "," VÀ "].map(t=>`<button type="button" class="btn sm" data-lcchen="${t}">${t.trim()||t}</button>`).join("")}<button type="button" class="btn sm" data-lcchen="NẾU( [Ngày nghỉ] <= 1 ; 200.000 ; 0)">NẾU…</button></div></div><label class="field lc-rong">Công thức<textarea name="bt" id="lc-bt" rows="3" required>${esc(cu)}</textarea></label><div class="lc-rong" id="lc-xem"></div>`,
    w=>{try{LC_dich(c,w.bt)}catch(e){return e.message}luu(w.bt.trim());lcLuu()});
  const o=$("#lc-bt"),xem=()=>{const x=$("#lc-xem");try{x.textContent="Thử với số ở bảng tính demo: "+nf(LC_chay(c,o.value,Object.assign({chuan:26,luong:LC_khung(c,LCU.bac,"Digital Marketing / Ads"),cung:LC_khung(c,LCU.bac,"Digital Marketing / Ads")},LCU.sim)))+"đ";x.className="lc-rong"}catch(e){x.textContent=e.message;x.className="lc-rong t-red"}};
  document.querySelectorAll("[data-lcchen]").forEach(b=>b.onclick=()=>{o.setRangeText(b.dataset.lcchen,o.selectionStart,o.selectionEnd,"end");o.focus();xem()});o.oninput=xem;xem()}
function lcThemCS(kid){const c=lcCfg();lcAsk("Thêm tên chỉ số",`<label class="field">Tên chỉ số<input name="ten" required placeholder="Ví dụ: Số đại lý mới"></label><label class="field">Số lấy từ đâu<input name="nguon" placeholder="Ví dụ: Trưởng bộ phận báo, HCNS nhập"></label>`,w=>{const ten=lcMoi(w.ten);if(!ten)return "Nhập tên.";if(LC_cs(c,ten))return "Đã có chỉ số này.";c.CS.push({ten,ma:lcId("x"),nguon:lcMoi(w.nguon)||"Nhập theo tháng",dv:"",kpi:true});if(kid)LC_k(c,kid).cs=ten;lcLuu()},"Thêm")}
function lcThemKPI(ht){const c=lcCfg(),m=(muc,v)=>({muc,v});
  lcAsk(ht?"Thêm OKR":"Thêm KPI",ht?`<label class="field">Tên mục tiêu<input name="ten" required placeholder="Ví dụ: Mở đại lý mới"></label><label class="field">Chỉ tiêu tháng này<input name="chitieu" type="number" step="any" min="0" required></label><label class="field">Đơn vị<input name="donvi" placeholder="đại lý, video, %…"></label>`:`<label class="field">Tên KPI<input name="ten" required></label><label class="field">Đo theo<select name="cs">${opt(LC_chiso(c).filter(x=>x.kpi).map(x=>x.ten),"Doanh số")}</select></label>`,
    w=>{const ten=lcMoi(w.ten);if(!ten)return "Nhập tên.";c.K.push(Object.assign({id:lcId("p"),ten,nhom:"thuong",kieu:"kpi",dk:"",bh:"Không",nen:"Doanh số",luy:"het",thap:false},ht?{xet:"hoanthanh",donvi:lcMoi(w.donvi),chitieu:Math.max(0,+w.chitieu||0),thuong:"tien",moc:[m(100,0),m(110,0),m(120,0)]}:{xet:"giatri",cs:w.cs,thuong:"pt",chitieu:0,moc:[m(100,0),m("",0)]}));lcLuu()},"Thêm")}

/* ---------- Trang ---------- */
const LC_TABS=[["thang","1. Thang bảng lương"],["k","2. Lương cứng & phụ cấp"],["kpi","3. Thưởng KPI & OKR"],["le","4. Ngày lễ"],["nong","5. Thưởng nóng"],["ct","6. Công thức & lương demo"],["cs","Bảo hiểm, thuế, công chuẩn"]];
const _lcCaiDatCu=pHrCaiDat;
function pLcCaiDat(m){
  if(!hrOk()){m.innerHTML=H("Cài đặt lương")+`<section class="card"><p>Trang này chỉ CEO, kế toán và phòng Hành chính nhân sự xem được.</p></section>`;return}
  if(!lcSan()){m.innerHTML=H("Cài đặt lương")+`<section class="card"><p class="empty">${esc(LC.err||"Đang tải…")}</p></section>`;lcLoad(!!LC.err&&Date.now()-LC.at>5000).then(()=>{if(PAGE==="hr_cdl"&&lcSan())renderMain()});return}
  const a=document.activeElement,giu=a&&m.contains(a)?[...a.attributes].filter(x=>x.name.startsWith("data-")).map(x=>`[${x.name}="${CSS.escape(x.value)}"]`).join(""):"",y=scrollY;
  const c=lcCfg(),px=lcPx(),b=lcBanCuoi(),n=lcDemDoi(),hl=LC_hieuLuc(LC.d.ban,lcThangNay());
  const thangTab=LCU.tab==="thang",trang=px?`Phiếu ${px.so} đang ${lcChoAi(px)}: ${thangTab?"bảng lương vẫn tính theo số cũ.":"các ô bên dưới là bản đề xuất, tạm khóa."}`:!b?"Chưa có bản nào được CEO duyệt: bảng lương vẫn tính như cũ.":hl?`Đang áp dụng bản phiếu ${hl.so}, từ ${lcTh(hl.tu)}.`:`Bản phiếu ${b.so} đã duyệt, bắt đầu áp dụng từ ${lcTh(b.tu)}.`;
  m.innerHTML=H("Cài đặt lương","HCNS cài đặt, CEO duyệt mới áp dụng")+`<div class="filters"><span class="hint">${trang}${n?" Thay đổi đang nháp trên máy này, chưa gửi.":""}</span><span class="sp"></span><button class="btn" data-lctao="nong">Đề xuất thưởng nóng</button>${thangTab&&(px||b&&!n||LCU.th)?"":`<button class="btn pri" data-lcdx>${px?"Phiếu đang "+lcChoAi(px):!b?lcGuiNut()+" lần đầu":n?`Đề xuất thay đổi (${n})`:"Đề xuất thay đổi"}</button>`}</div>
  ${lcBacNhac()}<div class="tabs">${LC_TABS.map(([k,t])=>`<button data-lctab="${k}" class="${LCU.tab===k?"on":""}">${t}</button>`).join("")}</div><div id="lc-body" class="lc-body"></div>`;
  const body=$("#lc-body");
  if(LCU.tab==="cs"){_lcCaiDatCu(body);const h=body.querySelector(".ph"),tl=body.querySelector('[data-cdt="tl"]');if(h)h.remove();if(tl)tl.remove()}
  else body.innerHTML={thang:lcTabThang,k:lcTabKhoan,kpi:lcTabKpi,le:lcTabLe,nong:lcTabNong,ct:lcTabCt}[LCU.tab](c);
  lcThDem();
  if(giu){const o=m.querySelector(giu);if(o){o.focus({preventScroll:true});scrollTo(0,y)}}}
PAGES.hr_cdl=pLcCaiDat;
/* Đường tắt từ chuông nhắc và Cài đặt chấm công: mở thẳng tab Ngày lễ. */
PAGES.hr_ngayle=()=>{LCU.tab="le";LCL.s=null;LCL.err="";MOD="";PAGE="hr_cdl";setTimeout(render,0)};
if(typeof NAV_AN_MO!=="undefined")NAV_AN_MO.add("hr_ngayle"); // không là mục menu, thiếu dòng này thì bị đẩy về trang đầu

/* ---------- Bấm, sửa ô (bắt chung một chỗ) ---------- */
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b||b.disabled||!ME)return;const d=b.dataset;
  if(d.lctab){LCU.tab=d.lctab;renderMain()}
  else if("lcdx" in d)lcDeXuat();
  else if(d.lctao)lcPhieuThuong(d.lctao);
  else if(d.lclemoi)lcLeForm("");
  else if(d.lclesua)lcLeForm(d.lclesua);
  else if(d.lclefix)lcLeCoDinh().catch(x=>toast(x.message));
  else if(d.lclexoa){const x=(LCL.s.ngayLe||[]).find(v=>v.ngay===d.lclexoa);if(x&&confirm(`Xóa ngày lễ ${vndate(x.ngay)} ${x.ten}? Chấm công sẽ tính ngày này là ngày thường.`))lcLeLuu(L=>{const i=L.findIndex(v=>v.ngay===x.ngay);if(i>=0)L.splice(i,1)}).then(()=>{toast("Đã xóa");renderMain()}).catch(e=>toast(e.message))}
  else if(d.lctle){const x=(LCL.s.ngayLe||[]).find(v=>v.ngay===d.lctle);lcPhieuThuong("le","Thưởng "+x.ten,x.ngay.slice(0,7))}
  else if(d.lcxep)lcBacForm([d.lcxep]);
  else if(d.lcbsua){const [id,ma]=d.lcbsua.split("|"),p=LC.d.ganPx.find(x=>x.id===id),r=p&&p.dong.find(x=>x.ma===ma&&x.st==="cho");if(r)lcBacForm([ma],{},{id,r,tu:p.tu})}
  else if(d.lcbthang)lcBacDoiThang(d.lcbthang);
  else if(d.lcbxl){const [id,ma]=d.lcbxl.split("|");lcBacXuLy(id,ma)}
  else if("lcmoxb" in d){PAGE="hr_xb";renderMain();scrollTo(0,0)}
  else if(d.lcxb){const [ma,bac]=d.lcxb.split("|");lcBacForm([ma],bac?{[ma]:bac}:{})}
  else if("lcxepn" in d)lcBacForm(D().staff.filter(x=>x.tt!=="Đã nghỉ"&&!lcBacCho().some(p=>p.dong.some(r=>r.ma===x.ma&&r.st==="cho"))).map(x=>x.ma));
  else if(d.lcbac){const [id,ma,viec]=d.lcbac.split("|"),p=LC.d.ganPx.find(x=>x.id===id),dong=p.dong.filter(r=>r.st==="cho"&&(!ma||r.ma===ma)&&(viec==="rut"||lcDuocDuyet(r)));
    lcViec(async()=>{await lcGoi("/bac/xu-ly",{id,ma,viec});if(viec==="rut")return;
      if(viec==="duyet")DB.mutate(ME.name,"duyệt phiếu điều chỉnh bậc",dt=>dong.forEach(r=>lcVaoHoSo(dt,r,p.tu)));
      const nguoi=lcHubId(p.by);if(nguoi)lcBao([nguoi],`Phiếu điều chỉnh bậc của ${dong.map(r=>staffBy(r.ma).ten).join(", ")} ${viec==="duyet"?"đã được duyệt":"không được duyệt"}`,"hr_xb")},viec==="rut"?"Đã rút":viec==="duyet"?"Đã duyệt":"Đã ghi không duyệt")}
  else if(d.lcd){const [id,ma,ok]=d.lcd.split("|");lcViec(()=>lcGoi("/thuong/duyet",{id,ma,dong_y:ok==="1"}),ok==="1"?"Đã duyệt, tiền tự vào lương tháng trên phiếu":"Đã ghi không duyệt")}
  else if(d.lcrut){if(confirm("Rút phiếu thưởng này?"))lcViec(()=>lcGoi("/thuong/rut",{id:d.lcrut}),"Đã rút phiếu")}
  else if("lcts" in d)lcThMo();
  else if(d.lctx)lcThXem(+d.lctx);
  else if(d.lcth==="huy"){lcBoThangNhap();LCU.th=null;renderMain()}
  else if(d.lcth==="gui")lcThGui(b);
  else if(!lcSan()||PAGE!=="hr_cdl")return;
  else{const c=lcCfg(),xong=()=>{lcLuu();renderMain()};
    if("lcctmoi" in d)lcFormCT(null);
    else if(d.lcsua)lcFormCT(+d.lcsua);
    else if(d.lcxoact){const v=c.VT[+d.lcxoact];if(confirm(`Xóa công thức ${v.ten}? Chỉ có hiệu lực sau khi CEO duyệt.`)){c.VT.splice(+d.lcxoact,1);xong()}}
    else if(d.lcchip){const [i,j]=d.lcchip.split(".").map(Number),v=c.VT[i],x=v.L[j],k=LC_k(c,x.id);
      if(k.kieu==="kpi"){LCU.tab="kpi";renderMain();const t=document.querySelector(`[data-lcthe="${k.id}"]`);if(t)t.scrollIntoView()}
      else if(!lcSuaDuoc())lcAsk(`${k.ten} · ${v.ten}`,`<div class="lc-rong"><code>${esc(LC_btCua(c,x))}</code></div>`);
      else lcViet(`Cách tính “${k.ten}” · ${v.ten}`,LC_btCua(c,x),bt=>{if(bt===LC_btMacDinh(k))delete x.bt;else x.bt=bt})}
    else if(d.lcsuabt){const k=LC_k(c,d.lcsuabt);lcViet("Công thức · "+k.ten,k.bt==="0"?"":k.bt,bt=>k.bt=bt)}
    else if("lckmoi" in d)lcAsk("Thêm khoản",`<label class="field">Tên khoản<input name="ten" required></label><label class="field">Thuộc nhóm<select name="nhom">${opt([["luong","Lương cứng"],["pc","Phụ cấp"]],"pc")}</select></label><label class="field">Cách tính<select name="kieu">${opt(["cd","cong","dv","pt","ct"].map(a=>[a,LC_KIEU[a]]),"cd")}</select></label>`,w=>{const ten=lcMoi(w.ten);if(!ten)return "Nhập tên khoản.";c.K.push({id:lcId("k"),ten,nhom:w.nhom,kieu:w.kieu,dk:"",bh:"Không",tien:0,pt:0,donvi:"Video win",bt:"0"});lcLuu()},"Thêm");
    else if("lctmoi" in d)lcAsk("Thêm thưởng",`<label class="field">Tên thưởng<input name="ten" required></label><label class="field">Số tiền (đ)<input name="tien" type="number" min="0" step="1000" required></label>`,w=>{const ten=lcMoi(w.ten);if(!ten)return "Nhập tên thưởng.";c.K.push({id:lcId("t"),ten,nhom:"thuong",kieu:"tien",dk:"",bh:"Không",tien:Math.max(0,+w.tien||0)});lcLuu()},"Thêm");
    else if(d.lcxoak){const k=LC_k(c,d.lcxoak),o=lcDungO(c,k.id);if(o.length)lcAsk("Chưa xóa được",`<div class="lc-rong">“${esc(k.ten)}” đang nằm trong công thức của: ${esc(o.join(", "))}. Bỏ khỏi các công thức đó trước.</div>`);else{c.K.splice(c.K.indexOf(k),1);xong()}}
    else if(d.lckpimoi)lcThemKPI(d.lckpimoi==="1");
    else if("lccsmoi" in d)lcThemCS(d.lccsmoi);
    else if(d.lcmoct){const k=LC_k(c,d.lcmoct),s=k.moc.filter(x=>x.muc!=="").map(x=>+x.muc);k.moc.push({muc:Math.max(0,...s)+(k.xet==="hoanthanh"?10:LC_dv(c,k.cs)==="%"?5:500),v:0});xong()}
    else if(d.lcapx){const [id,ma]=d.lcapx.split("|"),k=LC_k(c,id);k.nv=(k.nv||[]).filter(x=>x.ma!==ma);if(!k.nv.length)delete k.nv;xong()}
    else if(d.lcmocx){const [id,i]=d.lcmocx.split("."),k=LC_k(c,id);if(k.moc.length>1){k.moc.splice(+i,1);xong()}}
    else if("lcgyt" in d){const g=c.GOIY[LCU.gbs]=c.GOIY[LCU.gbs]||[];g.push({ds:g.length?Math.max(...g.map(x=>+x.ds))+200:0,bac:"L2a"});xong()}
    else if(d.lcgyx){c.GOIY[LCU.gbs].splice(+d.lcgyx,1);xong()}}});
document.addEventListener("change",async e=>{
  const t=e.target,d=t.dataset||{};if(!ME||!lcSan())return;const so=()=>Math.max(0,+t.value||0);
  if(d.lcle){const [ngay,id]=d.lcle.split("|"),bat=t.checked;
    try{const loi=await lcLeLuu((L,moi)=>{const x=L.find(v=>v.ngay===ngay),tat=moi.lich.map(l=>l.id);if(!x)return "Ngày này vừa bị xóa.";let chon=x.lich&&x.lich.length?x.lich.slice():tat.slice();chon=bat?[...new Set(chon.concat(id))]:chon.filter(i=>i!==id);
      if(!chon.length)return "Phải còn ít nhất một nhóm được nghỉ. Muốn bỏ hẳn ngày này thì bấm Xóa.";x.lich=chon.length===tat.length?undefined:chon});
      if(loi){toast(loi);t.checked=!bat}else toast("Đã lưu")}catch(err){toast(err.message);LCL.s=null;renderMain()}return}
  if(PAGE!=="hr_cdl")return;
  if(d.lcsim)LCU.sim[d.lcsim]=so();
  else if(t.id==="lc-gbs")LCU.gbs=t.value;
  else if(t.id==="lc-loc")LCU.loc=t.value;
  else if("lcvt" in d)LCU.vt=t.value;
  else if("lcvtb" in d)LCU.bac=t.value;
  else{if(!lcSuaDuoc())return;const c=lcCfg();
    if(d.lck){const [id,f]=d.lck.split("."),k=LC_k(c,id);if(t.type==="checkbox")k[f]=t.checked;else if(t.type==="number")k[f]=f==="thang"?Math.max(1,Math.min(12,Math.round(so()||1))):so();else if(f==="ten"){const v=lcMoi(t.value);if(v)k.ten=v}else k[f]=String(t.value).trim().replace(/[<>]/g,"");if(f==="thuong")k.moc.forEach(x=>x.v=0)}
    else if(d.lcmoc){const [id,i,f]=d.lcmoc.split(".");LC_k(c,id).moc[+i][f]=f==="muc"&&t.value===""?"":so()}
    else if(d.lcapvt){const [id,i]=d.lcapvt.split("."),v=c.VT[+i];v.L=v.L.filter(x=>x.id!==id);if(t.checked)v.L.push({id})}
    else if(d.lcapnv){if(!t.value)return;const k=LC_k(c,d.lcapnv);k.nv=(k.nv||[]).concat({ma:t.value,ten:staffBy(t.value).ten})}
    else if(d.lcgy){const [i,f]=d.lcgy.split(".");c.GOIY[LCU.gbs][+i][f]=f==="ds"?so():t.value}
    else return;
    lcLuu()}
  setTimeout(renderMain,0)});

/* ---------- Bảng lương: tải cài đặt trước khi tính, ô nhập số tháng ---------- */
{const _bl=PAGES.hr_bl;PAGES.hr_bl=m=>{
  if(!LC.d&&!LC.err){m.innerHTML=H("Bảng lương")+`<section class="card"><p class="empty">Đang tải cài đặt lương…</p></section>`;lcLoad().then(()=>{if(PAGE==="hr_bl")renderMain()});return}
  _bl(m);if(!HRD().loaded)return;const chot=$("#bl-chot");
  if(!lcSan()){if(LC.err){if(chot){chot.disabled=true;chot.title="Chưa tải được cài đặt lương"}m.insertAdjacentHTML("beforeend",`<p class="note warn">Chưa tải được cài đặt lương (${esc(LC.err)}), tạm khóa nút chốt kỳ lương. Tải lại trang.</p>`);if(Date.now()-LC.at>15000)lcLoad(true).then(()=>{if(PAGE==="hr_bl"&&lcSan())renderMain()})}return}
  if(Date.now()-LC.at>60000)lcLoad(true).then(()=>{if(PAGE==="hr_bl"&&!svTyping())renderMain()});
  if(chot){const f=chot.onclick;chot.onclick=async()=>{await lcLoad(true);if(LC.err){toast("Chưa tải được cài đặt lương, chưa chốt: "+LC.err);return}if(typeof ccLuongLoad==="function")await ccLuongLoad(HRM);if(lcKpiCan(HRM).length&&!lcKpiChot(HRM)&&!confirm("Số KPI tháng chưa chốt, thưởng KPI chưa vào lương. Vẫn chốt kỳ lương?"))return;await f()}}
  const cho=LC.d.thuong.filter(p=>p.thang===HRM).reduce((a,p)=>a+p.dong.filter(d=>d.st==="cho").length,0),loi=D().staff.filter(x=>{const g=lcGan(x.ma,HRM);return x.tt!=="Đã nghỉ"&&g&&g.vt&&!lcAp(x.ma,HRM)});
  const bang=m.querySelector(".card.flush");if(!bang)return;
  bang.insertAdjacentHTML("beforebegin",(cho?`<p class="note warn">${cho} dòng thưởng của kỳ này còn chờ duyệt, chưa vào lương.</p>`:"")+(loi.length&&!(HRD().payroll||{})[HRM]?`<p class="note warn">Đã xếp bậc nhưng chưa có công thức được duyệt cho kỳ này nên đang tính như cũ: ${loi.map(x=>esc(x.ten)).join(", ")}.</p>`:""));
  bang.insertAdjacentHTML("beforebegin",lcKpiNote(HRM))}}

/* ---------- Trang Nhân viên: nhắc phiếu bậc, hộp bậc trong hồ sơ ---------- */
["bac","nghe"].forEach(k=>{const i=LDK.findIndex(f=>f[0]===k);if(i>=0)LDK.splice(i,1)});
{const _h=nvHoSo;nvHoSo=function(ma,ed){let h=_h(ma,ed);if(lcSan()&&LC.d.gan.some(g=>g.ma===ma))h=h.replace("<span>Lương cơ bản</span>","<span>Lương cơ bản (cách tính cũ)</span>");return h+lcHoSoBox(ma)}}
{const _nv=PAGES.hr_nv;const f=m=>{_nv(m);if(!hrOk())return;if(!lcSan()){if(!LC.err)lcLoad().then(()=>{if(["hr_nv","hr_tq","hr"].includes(PAGE)&&lcSan())renderMain()});return}
  const c=m.querySelector(".card.flush");if(c)c.insertAdjacentHTML("beforebegin",lcBacNhac())};
  PAGES.hr_nv=PAGES.hr_tq=PAGES.hr=f}

/* ---------- Trang Xét bậc: bậc từng người, phiếu điều chỉnh bậc ---------- */
function lcBacBang(){
  const cfg=lcGoc(),cho=new Set(lcBacCho().flatMap(p=>p.dong.filter(r=>r.st==="cho").map(r=>r.ma)));
  const rows=D().staff.filter(x=>x.tt!=="Đã nghỉ").map(x=>{const g=lcGan(x.ma,"9999-12"),v=g&&LC_vt(cfg,g.vt),k=v?LC_khung(cfg,g.bac,v.nhom):0;
    return `<tr><td><b>${esc(x.ten)}</b><small>${esc(x.viTri||pbName(x.pb))}</small></td><td><b>${esc((g?g.bac:nvNs(x.ma).bac)||"—")}</b></td><td>${g?esc(g.vt):"—"}</td><td class="n">${g?`<b>${nf(g.deal||k)}</b><small>${g.deal?"HCNS điền, thang "+nf(k):"theo thang"}</small>${lcPcChu(g)?`<small>${lcPcChu(g)}</small>`:""}`:`<small>chưa có phiếu</small>`}</td><td>${g?lcTh(g.tu):"—"}</td><td>${cho.has(x.ma)?pill("chờ duyệt","amb"):`<button class="btn sm" data-lcxep="${x.ma}">Điều chỉnh bậc</button>`}</td></tr>`});
  return `<section class="card"><div class="card-h"><h2>Bậc và lương cứng từng người</h2><span class="sp"></span><button class="btn sm pri" data-lcxepn>Lập phiếu cho nhiều người</button></div>${tbl(["Nhân viên","Bậc","Công thức","Lương cứng","Từ tháng",""],rows)}</section>`}
{const _xb=PAGES.hr_xb;PAGES.hr_xb=m=>{_xb(m);if(!hrOk()||!HRD().loaded)return;
  if(!lcSan()){if(!LC.err)lcLoad().then(()=>{if(PAGE==="hr_xb"&&lcSan())renderMain()});else m.insertAdjacentHTML("beforeend",`<p class="note warn">Chưa tải được phiếu điều chỉnh bậc (${esc(LC.err)}). Tải lại trang.</p>`);return}
  if(Date.now()-LC.at>60000)lcLoad(true).then(()=>{if(PAGE==="hr_xb"&&!svTyping())renderMain()});
  const k=m.querySelector(".grid.kpis"),h=lcBacChoCard()+lcBacBang();if(k)k.insertAdjacentHTML("beforebegin",h);else m.insertAdjacentHTML("beforeend",h)}}

/* Phiếu được duyệt thì hồ sơ nhân sự đổi theo: bậc, nhóm nghề, và một dòng lịch sử. */
function lcVaoHoSo(dt,r,tu){
  const cfg=lcGoc(),v=LC_vt(cfg,r.vt),k=v?LC_khung(cfg,r.bac,v.nhom):0,s=dt.staff.find(x=>x.ma===r.ma);
  dt.hr=dt.hr||{};dt.hr.ns=dt.hr.ns||{};const n=dt.hr.ns[r.ma]=dt.hr.ns[r.ma]||{},cu=n.bac||(s&&s.bac)||"—";
  if(s)s.bac=r.bac;n.bac=r.bac;if(v&&v.nhom){n.nghe=v.nhom;if(s)s.nghe=v.nhom}
  nvLog(dt,r.ma,`Duyệt phiếu điều chỉnh bậc (từ ${lcTh(tu)}): bậc ${cu} → ${r.bac}, lương cứng ${nf(r.deal||k)} ${r.deal?"(HCNS điền)":"(theo thang)"}${lcPcChu(r)?", phụ cấp riêng: "+lcPcChu(r):""}`)}

/* ---------- Menu: trưởng phòng có trang Duyệt thưởng ---------- */
PAGES.lc_thuong=pLcThuong;
/* Phê duyệt: người được giao thấy dòng mình duyệt; CEO chỉ thấy dòng cần chính CEO. */
if(typeof pdBuild==="function"){const _pb=pdBuild;pdBuild=function(S,w){const L=_pb(S,w);
  const px=lcPx();if(px&&!(px.canLead&&!px.lead)&&LC.d.ceo&&pdRights(w||{}).ceo())L.push({k:"ns",id:"lcpx:"+px.so,ref:px.so,src:"luongCaiDat",loai:px.thang?"Điều chỉnh thang lương":"Đổi cài đặt lương",nd:"Phiếu "+px.so+": "+px.ly,sub:`${(px.R||[]).length} chỗ đổi, từ ${lcTh(px.tu)}`,tien:null,by:px.byName,at:Date.parse(px.at)||0,act:"",open:{page:"hr_cdl"}});
  if(lcSan())lcDongCho().filter(x=>lcCanToi(x.r)).forEach(({p,r})=>L.push({k:"ns",id:"bac:"+p.id+":"+r.ma,ref:p.id,src:"bac",loai:"Điều chỉnh bậc",nd:staffBy(r.ma).ten,sub:`bậc ${r.bac}, từ ${lcTh(p.tu)}`,tien:null,by:p.byName,at:Date.parse(p.at)||0,act:"",open:{page:"hr_xb"}}));
  return L}}
{const hr=MODULES.find(x=>x.k==="hr");if(hr){const g0=hr.groups;hr.groups=()=>g0().map(([g,its])=>[g,g==="Nhóm của tôi"?its.concat([MI("lc_thuong","Duyệt thưởng",u=>["lead","truongphong"].includes(u.role)&&!ccHr(u),()=>lcChoToi()||"")]):its])}}
/* Người cần số liệu lương thì tải ngay khi mở web (sổ chi phí, bảng lương cùng dùng một số). */
{const _rm=renderMain;let xong=false;renderMain=function(){_rm.apply(this,arguments);if(!xong&&ME&&DB.data&&(hrOk()||lcLead())){xong=true;lcLoad().then(d=>{if(d&&!svTyping())_rm()})}}}
{const s=document.createElement("style");s.textContent=`.lc-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;align-items:end;margin:6px 0}.lc-rong{grid-column:1/-1;min-width:0}.lc-body{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}.lc-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;align-items:start}.lc-two>*{min-width:0}
.lc-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.lc-row .sp{flex:1}.lc-ctc{border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:8px;min-width:0;margin-bottom:8px}.lc-bt{line-height:2.4}
.lc-chip{border-radius:8px;padding:2px 10px;background:#fff;border:1px solid var(--line);font-size:13px;font-weight:600;line-height:1.8;cursor:pointer;color:var(--ink)}.lc-chip.k-kpi{background:#eaf7ef;border-color:#8fcfa6}.lc-chip.k-pc{border-color:#e6b45c}.lc-chip.k-luong{border-color:var(--navy)}
.lc-nut{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}.lc-cs{border:1px solid var(--line);border-radius:9px;padding:4px 9px;font-size:13px}.lc-cs small{color:var(--muted)}.lc-ap{border-top:1px solid var(--line);margin-top:10px;padding-top:10px;display:flex;flex-direction:column;gap:6px}.lc-nt{margin-top:8px}.lc-tick{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--line);border-radius:9px;padding:6px 10px;font-size:13px;justify-self:start}.lc-tick input,.lc-o{width:18px;height:18px}
.lc-muc{display:flex;gap:8px;flex-wrap:wrap}.lc-muc label{display:grid;gap:2px;width:130px}.lc-muc small{color:var(--muted);font-size:11px}.lc-bk td{vertical-align:middle}.lc-bk td:first-child,.lc-bk td:nth-child(4){min-width:160px}.lc-bk td:nth-child(5){min-width:130px}tr.lc-nhom td{font-weight:700;background:var(--canvas)}
.lc-mx{min-width:900px;font-size:12.5px}.lc-mx th.n{white-space:normal;vertical-align:bottom}.lc-mx td.lc-san{background:repeating-linear-gradient(135deg,#fdecc8,#fdecc8 5px,transparent 5px,transparent 10px)}.lc-ten{font-weight:700;max-width:340px}.lc-moc{max-width:720px}.lc-cong{display:flex;gap:6px}.lc-cong select{flex:1}.lc-cong .btn{flex:none}
.lc-pc{display:grid;gap:4px;min-width:140px}.lc-pc label{display:grid;gap:2px;font-size:12px}.lc-f{display:grid;gap:12px}.lc-err{color:var(--red);font-size:13px}.lc-th{display:grid;gap:10px;min-width:0}.lc-sua{white-space:nowrap}.lc-th .lc-sua small{display:inline;color:var(--muted);margin-right:6px}.lc-th .lc-sua input{width:130px;text-align:right}tr.lc-co td{background:#eef9f1}tr.lc-co input{border-color:#5cb87e;font-weight:700}.lc-chan{position:sticky;bottom:0;z-index:5;background:var(--card,#fff);border:1px solid var(--line);border-radius:14px;box-shadow:0 -4px 16px rgba(0,0,0,.1);padding:12px 16px;display:grid;gap:8px}.lc-chan p{margin:0}.lc-chan .lc-ly{flex:1;min-width:180px;width:auto}.lc-chan input[type=month]{width:auto}@media(max-width:760px){.lc-chan{position:static}}.lc-ds{margin:6px 0;padding-left:20px;display:grid;gap:4px;font-size:13px;overflow-wrap:anywhere}.lc-cao{max-height:320px;overflow:auto}.lc-f code,.lc-body code{background:var(--canvas);border-radius:6px;padding:2px 6px;overflow-wrap:anywhere}`;document.head.appendChild(s)}
