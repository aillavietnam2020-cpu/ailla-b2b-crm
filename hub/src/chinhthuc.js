/* =====================================================================
   PHIẾU LÊN CHÍNH THỨC (CEO duyệt demo 03/12). Dữ liệu nằm trong ngăn lương (LC.d.lct), đường /api/hub/luong/chinhthuc.
   Hành chính nhân sự lập → CEO duyệt một lần → hồ sơ tự đổi: trạng thái, hợp đồng, bậc, lương, mức đóng bảo hiểm, lịch sử.
   Lên chính thức giữa tháng: lương tháng đó chia theo số ngày làm việc (thứ Hai đến thứ Bảy) trước và từ ngày lên.
   ===================================================================== */
const CTP_KHONG_HAN="HĐLĐ không xác định thời hạn",CTP_LOAI=["HĐLĐ xác định thời hạn",CTP_KHONG_HAN];
const ctpList=()=>(lcSan()&&LC.d.lct)||[];
const ctpMo=ma=>ctpList().find(p=>p.ma===ma&&p.st!=="ok")||null;
const ctpOk=ma=>ctpList().filter(p=>p.ma===ma&&p.st==="ok").sort((a,b)=>a.tu.localeCompare(b.tu)).pop()||null;
const ctpThangSau=th=>ntsThem(th+"-01",1);
const ctpThangTruoc=th=>ntsThem(th+"-01",-1).slice(0,7);
function ctpNgayLam(tu,den){let n=0;for(let d=tu;d<den;d=ntsThem(d,0,1))if(new Date(d+"T00:00:00Z").getUTCDay())n++;return n}
/* Lương cứng đang áp dụng ngay trước tháng lên chính thức. */
function ctpLuongCu(ma,tu){
  const ap=lcAp(ma,ctpThangTruoc(tu.slice(0,7)));
  if(ap){const v=LC_vt(ap.cfg,ap.g.vt),s=ap.g.deal||(v?LC_khung(ap.cfg,ap.g.bac,v.nhom):0);if(s)return s}
  return nvNs(ma).luong||0}
function ctpChu(p){
  if(!p.tu)return "";const m=p.tu.slice(0,7),th=lcTh(m);
  if(p.tu.slice(8)==="01")return `Bảng lương từ tháng ${th} tính lương mới <b>${nf(p.luong)}</b>, đóng bảo hiểm trên <b>${nf(p.nenBH)}</b>.`;
  const a=ctpNgayLam(m+"-01",p.tu),b=ctpNgayLam(p.tu,ctpThangSau(m));
  return `Bảng lương tháng ${th}: đến hết ${vndate(ntsThem(p.tu,0,-1))} tính lương thử việc <b>${nf(p.luongCu)}</b> (${a} ngày làm việc), từ ${vndate(p.tu)} tính lương mới <b>${nf(p.luong)}</b> (${b} ngày), chia theo ngày làm việc. Bảo hiểm tháng này ${b<14?`<b>chưa tính trên mức mới</b> (dưới 14 ngày làm việc), bắt đầu từ tháng sau`:`tính trên mức mới <b>${nf(p.nenBH)}</b>`}.`}

/* ---------- Lập / sửa phiếu ---------- */
async function ctpPhieu(ma){
  await lcLoad();if(!lcSan()){toast(LC.err||"Chưa tải được dữ liệu lương");return}
  const x=staffBy(ma),n=nvNs(ma),hd=n.hd||{},cfg=lcGoc(),cu=ctpMo(ma),g=lcGan(ma,"9999-12"),VT=cfg.VT.filter(v=>v.nhom);
  if(lcBacCho().some(p=>p.dong.some(r=>r.ma===ma&&r.st==="cho"))){toast("Người này đang có phiếu điều chỉnh bậc chờ duyệt, xử lý phiếu đó trước");return}
  const tu0=cu?cu.tu:hd.hetTV?ntsThem(hd.hetTV,0,1):hrNow().iso;
  const f=cu||{tu:tu0,loai:CTP_LOAI[0],soHd:"",ky:tu0,het:ntsThem(tu0,12,-1),vt:g&&g.vt||"",bac:n.bac&&n.bac!=="L1a"?n.bac:"L2a",deal:0,ly:"",nenBH:0,luong:0,nx:""};
  const thieuCu=!ctpLuongCu(ma,f.tu);
  lcAsk("Phiếu lên chính thức · "+esc(x.ten),`<div class="lc-rong"><p class="hint">Đang thử việc${hd.hetTV?" đến "+vndate(hd.hetTV):""}${thieuCu?"":" · đang trả "+nf(ctpLuongCu(ma,f.tu))}. CEO duyệt thì hồ sơ tự đổi.</p></div>
    <label class="field lc-rong">Nhận xét thử việc<textarea name="nx" rows="2" placeholder="Kết quả công việc, thái độ, đề xuất">${esc(f.nx)}</textarea></label>
    <label class="field">Ngày lên chính thức<input type="date" name="tu" value="${f.tu}" required></label>
    <label class="field">Loại hợp đồng<select name="loai">${opt(CTP_LOAI,f.loai)}</select></label>
    <label class="field">Số hợp đồng<input name="soHd" value="${esc(f.soHd)}"></label>
    <label class="field">Ngày ký<input type="date" name="ky" value="${f.ky}" required></label>
    <label class="field" id="ctp-het">Ngày hết hạn<input type="date" name="het" value="${f.het||""}"></label>
    <label class="field">File hợp đồng (nộp sau cũng được)<input type="file" name="file" accept="image/*,application/pdf"></label>
    <label class="field">Công thức (vị trí)<select name="vt">${opt([["","Chọn công thức…"]].concat(VT.map(v=>[v.ten,v.ten])),f.vt)}</select></label>
    <label class="field">Bậc<select name="bac">${opt(cfg.BN.map(b=>[b.ma,b.ma+" · "+b.vai]),f.bac)}</select></label>
    <label class="field">Lương cứng (trống = theo thang)<input type="number" name="deal" min="0" step="1000" value="${f.deal||""}"><small id="ctp-g"></small></label>
    <label class="field lc-rong">Lý do (bắt buộc nếu khác thang)<input name="ly" value="${esc(f.ly)}"></label>
    <label class="field">Mức đóng BHXH (trống = bằng lương cứng)<input type="number" name="bh" min="0" step="1000" value="${f.nenBH&&f.nenBH!==f.luong?f.nenBH:""}"></label>
    ${thieuCu?`<label class="field">Lương thử việc đang trả<input type="number" name="cu" min="0" step="1000" value="${cu?cu.luongCu||"":""}"><small>Hồ sơ chưa ghi lương, cần số này để tính tháng lên chính thức</small></label>`:""}
    <div class="lc-rong note" id="ctp-kq"></div>`,
    async(w,fd,form)=>{const p=tinh(),vt=VT.find(v=>v.ten===w.vt),nx=lcMoi(w.nx),so=lcMoi(w.soHd),ly=lcMoi(w.ly);
      if(!nx)return "Ghi nhận xét thử việc.";if(!so)return "Điền số hợp đồng.";
      if(w.loai!==CTP_KHONG_HAN&&!(w.het>w.tu))return "Ngày hết hạn hợp đồng phải sau ngày lên chính thức.";
      if(!vt)return "Chọn công thức cho người này.";
      if(p.deal&&!ly)return "Lương cứng khác thang bảng lương thì phải ghi lý do.";
      if(p.luong<cfg.SAN)return "Lương cứng đang dưới lương tối thiểu vùng ("+nf(cfg.SAN)+").";
      if(!p.luongCu)return "Điền lương thử việc đang trả.";
      const file=fd.get("file");if(file&&file.size>1.5e6)return "File quá 1,5 MB.";
      await lcGoi("/chinhthuc",{id:cu?cu.id:"",ma,tu:w.tu,loai:w.loai,soHd:so,ky:w.ky,het:w.loai===CTP_KHONG_HAN?"":w.het,vt:w.vt,bac:w.bac,deal:p.deal,ly,luong:p.luong,nenBH:p.nenBH,luongCu:p.luongCu,nenBHCu:cu?cu.nenBHCu:n.nenBH||0,nx});
      let loiFile="";
      if(file&&file.size){try{const up=new FormData();up.append("file",file);up.append("ma",ma);up.append("kind","hd");const r=await fetch("/api/hub/hr/files",{method:"POST",body:up,credentials:"same-origin"});if(!r.ok)throw 0;if(typeof nvLoadFiles==="function")nvLoadFiles(ma,true)}catch(e){loiFile=" File hợp đồng chưa tải được, tải lại ở File đính kèm."}}
      toast("Đã gửi, chờ CEO duyệt."+loiFile)},"Gửi CEO duyệt");
  function tinh(){const e=$("#lc-f").elements,v=VT.find(v=>v.ten===e.vt.value),k=v?LC_khung(cfg,e.bac.value,v.nhom):0,so=+e.deal.value||0,deal=so&&so!==k?so:0,luong=deal||k;
    return {tu:e.tu.value,deal,k,luong,nenBH:+e.bh.value||luong,luongCu:ctpLuongCu(ma,e.tu.value||f.tu)||(e.cu?+e.cu.value||0:0)}}
  const ve=ev=>{const e=$("#lc-f").elements;
    if(ev&&ev.target.name==="tu"&&e.tu.value){e.ky.value=e.tu.value;e.het.value=ntsThem(e.tu.value,12,-1)}
    const p=tinh();$("#ctp-het").style.display=e.loai.value===CTP_KHONG_HAN?"none":"";
    e.deal.placeholder=p.k?nf(p.k):"";$("#ctp-g").innerHTML=!p.k?"":!p.deal?"theo thang "+nf(p.k):(p.deal>p.k?"cao hơn":"thấp hơn")+" thang "+nf(Math.abs(p.deal-p.k));
    $("#ctp-kq").innerHTML=p.luong&&p.tu?`<b>Duyệt xong, web tự làm:</b> đổi trạng thái sang Chính thức từ ${vndate(p.tu)}; ghi hợp đồng và lịch sử; ghi bậc ${esc(e.bac.value)}, lương cứng ${nf(p.luong)}.<br>${ctpChu(p)}`:"Chọn công thức và bậc để xem lương."};
  $("#lc-f").oninput=ve;ve()}

/* ---------- Xem, duyệt, trả lại, rút ---------- */
/* Duyệt xong thì hồ sơ đổi theo (bậc theo tháng đã được máy chủ ghi cùng lúc). */
function ctpVaoHoSo(dt,p){
  const s=dt.staff.find(x=>x.ma===p.ma),v=LC_vt(lcGoc(),p.vt);
  dt.hr=dt.hr||{};dt.hr.ns=dt.hr.ns||{};const n=dt.hr.ns[p.ma]=dt.hr.ns[p.ma]||{},cu=n.bac||(s&&s.bac)||"—";
  n.hd=Object.assign({},n.hd,{loai:p.loai,so:p.soHd,ky:p.ky,hieuLuc:p.tu,het:p.het});
  n.vb=(n.vb||[]).concat({loai:"Hợp đồng lao động",so:p.soHd,ngay:p.ky,hieuLuc:p.tu,nd:"Lên chính thức"});
  n.luong=p.luong;n.nenBH=p.nenBH;n.bac=p.bac;if(v&&v.nhom)n.nghe=v.nhom;
  if(s){s.tt="Chính thức";s.bac=p.bac;if(v&&v.nhom)s.nghe=v.nhom}
  nvLog(dt,p.ma,`Duyệt lên chính thức từ ${vndate(p.tu)}: hợp đồng ${p.soHd}, bậc ${cu} → ${p.bac}, lương cứng ${nf(p.luong)}, mức đóng BHXH ${nf(p.nenBH)}`);
  return typeof nsdbFromStaff==="function"?nsdbFromStaff(dt,p.ma,["tt"],true):null}
function ctpXem(id){
  const p=ctpList().find(x=>x.id===id);if(!p)return;const n=nvNs(p.ma),x=staffBy(p.ma),hd=n.hd||{},cfg=lcGoc(),v=LC_vt(cfg,p.vt),k=v?LC_khung(cfg,p.bac,v.nhom):0,cho=p.st==="cho";
  const r=(a,b,c)=>`<tr><td>${a}</td><td>${b}</td><td><b>${c}</b></td></tr>`;
  lcAsk("Lên chính thức · "+esc(x.ten),`<div class="lc-rong"><p><b>Nhận xét thử việc:</b> ${esc(p.nx)}</p>${tbl(["","Hiện tại","Sau khi duyệt"],[
      r("Trạng thái",esc(x.tt),"Chính thức từ "+vndate(p.tu)),
      r("Hợp đồng",esc([hd.loai,hd.so].filter(Boolean).join(" · ")||"—"),esc(p.loai+" · "+p.soHd)+(p.het?" · đến "+vndate(p.het):"")),
      r("Bậc",esc(n.bac||x.bac||"—"),esc(p.bac+" · "+p.vt)),
      r("Lương cứng",nf(p.luongCu),nf(p.luong)+(p.deal?` (HCNS điền, thang ${nf(k)})`:" (theo thang)")),
      r("Mức đóng BHXH",p.nenBHCu?nf(p.nenBHCu):"Chưa đóng",nf(p.nenBH))])}${p.ly?`<p><b>Lý do:</b> ${esc(p.ly)}</p>`:""}<p class="note">${ctpChu(p)}</p><p class="hint">${esc(p.byName)} gửi.</p>
    ${cho&&lcCeo()?`<label class="field">Lý do trả lại (chỉ cần khi trả lại)<input id="ctp-ly"></label>`:""}<div class="lc-row">${cho&&lcCeo()?`<button type="button" class="btn pri" data-ctpv="duyet">Duyệt</button><button type="button" class="btn" data-ctpv="tra" style="color:var(--red)">Trả lại</button>`:""}${lcCeo()||p.by===LC.d.me?`<button type="button" class="btn" data-ctpv="sua">${p.st==="tra"?"Sửa và gửi lại":"Sửa"}</button><button type="button" class="btn" data-ctpv="rut">Rút phiếu</button>`:""}</div></div>`,null);
  document.querySelectorAll("#lc-f [data-ctpv]").forEach(b=>b.onclick=async()=>{const viec=b.dataset.ctpv;
    if(viec==="sua"){closeCM();ctpPhieu(p.ma);return}
    const ly=viec==="tra"?lcMoi($("#ctp-ly").value):"";if(viec==="tra"&&!ly){$("#lc-err").textContent="Ghi lý do trả lại.";return}
    if(viec==="rut"&&!confirm("Rút phiếu lên chính thức này?"))return;
    b.disabled=true;
    try{await lcGoi("/chinhthuc/xu-ly",{id:p.id,viec,ly,dau:p.luong+"|"+p.tu+"|"+p.bac});
      let sy=null;if(viec==="duyet")DB.mutate(ME.name,"duyệt phiếu lên chính thức "+x.ten,dt=>{sy=ctpVaoHoSo(dt,p)});
      closeCM();toast(viec==="duyet"?(sy&&sy.held?nsdbToast(sy):"Đã duyệt, hồ sơ đã đổi"):viec==="tra"?"Đã trả lại":"Đã rút phiếu");renderMain()}
    catch(e){$("#lc-err").textContent=e.message;b.disabled=false;lcLoad(true)}})}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-ctp]");if(!b||!ME)return;const [viec,v]=b.dataset.ctp.split("|");
  if(viec==="lap")ctpPhieu(v);else if(viec==="xem")ctpXem(v)});

/* ---------- Hồ sơ: nút, tình trạng phiếu, ngày hiệu lực ---------- */
function ctpNhan(ma){
  const p=ctpMo(ma),x=staffBy(ma);
  if(p&&p.st==="cho")return `<div class="note warn ctp-bao"><b>Phiếu lên chính thức đang chờ CEO duyệt</b> · từ ${vndate(p.tu)} · bậc ${esc(p.bac)} · lương cứng ${nf(p.luong)} <button type="button" class="btn sm pri" data-ctp="xem|${p.id}">${lcCeo()?"Xử lý":"Xem phiếu"}</button></div>`;
  if(p&&x.tt==="Thử việc")return `<div class="note warn ctp-bao"><b>CEO trả lại phiếu lên chính thức:</b> ${esc(p.tra)} <button type="button" class="btn sm pri" data-ctp="xem|${p.id}">Mở phiếu</button></div>`;
  const ok=ctpOk(ma);
  if(ok&&ok.tu>hrNow().iso)return `<div class="note ctp-bao"><b>CEO đã duyệt lên chính thức.</b> ${ctpChu(ok)}</div>`;
  const het=(nvNs(ma).hd||{}).hetTV;
  if(x.tt==="Thử việc"&&het&&daysTo(het)<=15)return `<div class="note warn ctp-bao">${daysTo(het)<0?`Đã quá hạn thử việc <b>${-daysTo(het)} ngày</b>`:`Còn <b>${daysTo(het)} ngày</b> hết thử việc`} (${vndate(het)}), chưa có phiếu lên chính thức.</div>`;
  return ""}
{const _h=nvHoSo;nvHoSo=function(ma,ed){let h=_h(ma,ed);if(!lcSan())return h;const x=staffBy(ma),p=ctpMo(ma),ok=ctpOk(ma);
  if(x.tt==="Thử việc"&&!p)h=h.replace(h.includes('<button class="btn sm" id="nv-nghi"')?'<button class="btn sm" id="nv-nghi"':'<button class="btn sm" id="nv-print"',m=>`<button class="btn sm pri" data-ctp="lap|${ma}">Lên chính thức</button>`+m);
  if(ok&&ok.tu>hrNow().iso&&x.tt==="Chính thức")h=h.replace(pill(x.tt,ttTone(x.tt)),()=>pill("Chính thức từ "+vndate(ok.tu),"grn"));
  const bao=ctpNhan(ma);if(bao)h=h.replace(/id="nv-print">In hồ sơ<\/button><\/div>/,m=>m+bao);
  return h}}
/* Mở hồ sơ trước khi dữ liệu lương về thì vẽ lại khi có (để hiện nút). */
["hr_tc","hr_cd"].forEach(k=>{const q=PAGES[k];if(q)PAGES[k]=m=>{q(m);if(hrOk()&&!lcSan()&&!LC.err)lcLoad().then(d=>{if(d&&PAGE===k&&!svTyping())renderMain()})}});

/* ---------- Hợp đồng & thử việc: danh sách sắp hết thử việc ---------- */
function ctpBangThuViec(){
  const L=D().staff.filter(x=>x.tt==="Thử việc"||(x.tt!=="Đã nghỉ"&&ctpMo(x.ma)&&ctpMo(x.ma).st==="cho")).map(x=>({x,het:(nvNs(x.ma).hd||{}).hetTV||""})).sort((a,b)=>(a.het||"9999").localeCompare(b.het||"9999"));
  const rows=L.map(({x,het})=>{const p=ctpMo(x.ma),n=het?daysTo(het):null;
    const tt=p?(p.st==="cho"?pill("Chờ CEO duyệt","amb"):pill("CEO trả lại","red")):n!=null&&n<=15?pill("Chưa lập phiếu","red"):pill(n==null?"Chưa ghi ngày hết thử việc":"Chưa đến hạn nhắc","gry");
    const nut=p?`<button class="btn sm${p.st==="cho"&&lcCeo()?" pri":""}" data-ctp="xem|${p.id}">${p.st==="cho"&&lcCeo()?"Xử lý":"Mở phiếu"}</button>`:`<button class="btn sm pri" data-ctp="lap|${x.ma}">Lên chính thức</button>`;
    return `<tr><td><b>${esc(x.ten)}</b><small>${esc(x.viTri||pbName(x.pb))}</small></td><td>${het?vndate(het):"—"}</td><td>${n==null?"—":n<0?pill("Quá "+(-n)+" ngày","red"):n+" ngày"}</td><td>${tt}</td><td>${nut}</td></tr>`});
  return `<section class="card flush" id="ctp-bang"><div class="card-h pad"><h2>Thử việc (${L.length})</h2></div>${L.length?tbl(["Nhân viên","Hết thử việc","Còn","Phiếu",""],rows):`<p class="hint pad">Không có ai đang thử việc.</p>`}<p class="hint pad">Còn 15 ngày mà chưa có phiếu thì web nhắc Hành chính nhân sự. Không đạt thử việc: không lập phiếu, dùng nút "Nghỉ việc" trong hồ sơ.</p></section>`}
{const _p=PAGES.hr_hd;if(_p)PAGES.hr_hd=m=>{_p(m);if(!hrOk()||!HRD().loaded)return;
  if(!lcSan()){if(!LC.err)lcLoad().then(()=>{if(PAGE==="hr_hd"&&lcSan())renderMain()});else m.insertAdjacentHTML("beforeend",`<p class="note warn">Chưa tải được phiếu lên chính thức (${esc(LC.err)}). Tải lại trang.</p>`);return}
  if(Date.now()-LC.at>60000)lcLoad(true).then(()=>{if(PAGE==="hr_hd"&&!svTyping())renderMain()});
  const k=m.querySelector(".grid.kpis");if(k)k.insertAdjacentHTML("beforebegin",ctpBangThuViec());else m.insertAdjacentHTML("beforeend",ctpBangThuViec())}}

/* CEO: phiếu chờ duyệt cũng hiện ở trang Phê duyệt. */
if(typeof pdBuild==="function"){const _pb=pdBuild;pdBuild=function(S,w){const L=_pb(S,w);
  if(lcSan()&&LC.d.ceo&&pdRights(w||{}).ceo())ctpList().filter(p=>p.st==="cho").forEach(p=>L.push({k:"ns",id:"ctp:"+p.id,ref:p.id,src:"chinhThuc",loai:"Lên chính thức",nd:p.ten,sub:`từ ${vndate(p.tu)}, bậc ${p.bac}`,tien:null,by:p.byName,at:Date.parse(p.at)||0,act:"",open:{page:"hr_hd"}}));
  return L}}

/* ---------- Bảng lương: tháng trước ngày lên tính lương thử việc, tháng lên chia theo ngày làm việc ---------- */
{const _cu=calcRow;calcRow=function(ma,thang){
  const P=((HRD().payroll||{})[thang])||null,r=_cu(ma,thang);if(P&&P.rows&&P.rows.includes(r))return r;
  const p=ctpOk(ma);if(!p||!p.luongCu||!r.luong)return r;
  const m=p.tu.slice(0,7);if(thang>m||(thang===m&&p.tu.slice(8)==="01"))return r;
  const cs=csOf(thang);let muc=p.luongCu,nenBH=p.nenBHCu;
  if(thang===m){const a=ctpNgayLam(m+"-01",p.tu),b=ctpNgayLam(p.tu,ctpThangSau(m));if(!(a+b))return r;muc=(a*p.luongCu+b*p.luong)/(a+b);nenBH=b<14?p.nenBHCu:p.nenBH}
  const he=muc/r.luong,lCong=Math.round(r.lCong*he),ot=Math.round(r.ot*he),lech=lCong-r.lCong+ot-r.ot;
  if(thang<m)r.luong=p.luongCu;
  if(r.chiTiet&&lech)r.chiTiet=r.chiTiet.concat([["Điều chỉnh theo phiếu lên chính thức",lech]]);
  Object.assign(r,{lCong,ot,nenBH,tong:r.tong+lech,bh:Math.round(Math.min(nenBH||0,cs.tranBH)*cs.bhxh)});
  r.tnTT=Math.max(0,r.tong-(r.pc.anTrua||0)-r.bh-cs.gtBan-(r.npt||0)*cs.gtNPT);r.thue=taxOf(r.tnTT,cs.bieu);r.thucLinh=r.tong-r.bh-r.thue-r.tu-r.mh;r.lenCT=true;
  return r}}
{const _p=PAGES.hr_bl;if(_p)PAGES.hr_bl=m=>{_p(m);if(!lcSan()||!HRD().loaded)return;
  const L=ctpList().filter(p=>p.st==="ok"&&p.tu.slice(0,7)===HRM&&p.tu.slice(8)!=="01"),h=m.querySelector(".card.flush");
  if(L.length&&h)h.insertAdjacentHTML("beforebegin",`<div class="note"><b>Lên chính thức trong kỳ:</b> ${L.map(p=>esc(p.ten)+" từ "+vndate(p.tu)).join("; ")}. Lương cứng và tiền tăng ca đã chia theo ngày làm việc.</div>`)}}
{const s=document.createElement("style");s.textContent=`.ctp-bao{margin:8px 14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}#ctp-kq{margin:0}`;document.head.appendChild(s)}
