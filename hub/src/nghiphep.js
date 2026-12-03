/* =====================================================================
   NGHỈ PHÉP & TĂNG CA, TẠM ỨNG LƯƠNG, PHIẾU LƯƠNG CỦA TÔI (chị Hoa duyệt demo 04/11/2026)
   - Nhân viên (Của tôi): gửi đơn nghỉ phép / ốm / không lương / xin về sớm, đến muộn / tăng ca; đề nghị tạm ứng; xem phiếu lương của mình.
   - Lead (Nhân sự › Nhóm của tôi): duyệt đơn phòng mình. Nghỉ từ 3 ngày (ô điền) Lead duyệt xong chuyển HCNS duyệt vòng 2.
   - HCNS, CEO (Nhân sự › Nghỉ phép & tạm ứng): mọi đơn, duyệt vòng 2, quỹ phép. Kế toán, CEO: duyệt tạm ứng (dưới mức tối đa, ô điền).
   - Đơn đã duyệt tự vào chấm công (chuyên cần, giờ tăng ca); tạm ứng đã duyệt tự vào bảng lương (dòng Tạm ứng).
   - Máy chủ: /api/hub/nghiphep (src/server/routes/nghiPhep.ts). Chữ trên màn hình theo vai trò, không xưng chị/em.
   ===================================================================== */
const NP={me:null,ql:null,tu:null,pl:null,cho:{lead:0,hcns:0,tu:0},vai:null,f:"",busy:false,tuInj:0};
const NP_PAGES=["np_toi","tu_toi","pl_toi","np_duyet","np_ql","tu_ql"];
const npOn=()=>typeof PAGE!=="undefined"&&NP_PAGES.includes(PAGE);
const npRedraw=()=>{if(npOn())renderMain()};
const npDm=d=>d?d.slice(8,10)+"/"+d.slice(5,7):"";
const npWhen=x=>x.loai==="lambu"?(x.bu_ngay>x.tu?`Đã làm thêm ${npDm(x.tu)} · nghỉ bù ${npDm(x.bu_ngay)}`:`Bù cho ${npDm(x.bu_ngay)} · làm bù ${npDm(x.tu)}`):npDm(x.tu)+(x.den&&x.den!==x.tu?" – "+npDm(x.den):"")+(x.buoi==="sang"?" · sáng":x.buoi==="chieu"?" · chiều":x.buoi==="gio"?" · "+(x.ghi_chu||""):"");
const npTien=n=>Number(n||0).toLocaleString("vi-VN")+"đ";
const npNghi=l=>["phep","om","khongluong"].includes(l);
const npSL=x=>x.loai==="lambu"?(x.bu_kieu==="gio"?`Bù ${x.bu_phut||0} phút · ${x.ghi_chu||""}`:x.bu_ngay>x.tu?(x.ghi_chu||"nghỉ bù"):`Bù ${x.ghi_chu||"cả ngày"}`):npNghi(x.loai)?(x.buoi==="gio"?String(x.gio||0).replace(".",",")+" giờ":String(x.so_ngay).replace(".",",")+" ngày"):x.loai==="ot"?String(x.gio||0).replace(".",",")+" giờ":(x.ghi_chu||"");
const npSt=x=>x.st==="lead"?pill("Chờ Lead duyệt","amb"):x.st==="hcns"?(x.lead_id?pill("Lead đã duyệt","grn")+" ":"")+pill("Chờ HCNS duyệt","amb"):x.st==="xong"?pill("Đã duyệt","grn"):x.st==="huy"?pill("Đã rút","gry"):pill("Từ chối","red");
const npTuSt=x=>x.st==="kt"?pill("Chờ Kế toán duyệt","amb"):x.st==="xong"?pill("Đã duyệt","grn"):x.st==="huy"?pill("Đã rút","gry"):pill("Từ chối","red");
const npErr=(m,t,e)=>{m.innerHTML=H(t)+`<section class="card"><p class="empty">${esc(e)}</p></section>`};
const npLoad=async(k,url,force)=>{if(!force&&NP[k]&&!NP[k].loading)return;NP[k]={loading:true};try{NP[k]=await svApi(url)}catch(e){NP[k]={err:e.message||"Không tải được"}}npRedraw()};
const npKetoan=()=>!!(typeof SV!=="undefined"&&SV.me&&(SV.me.role==="CEO"||(SV.perms||[]).includes("debt.read.all")));
async function npCho(){try{const r=await svApi("/api/hub/nghiphep/cho");const ch=JSON.stringify(r.vai)!==JSON.stringify(NP.vai);NP.cho=r;NP.vai=r.vai;if(ch&&typeof render==="function"&&typeof ME!=="undefined"&&ME)render()}catch(e){}}

/* ---------- Nhân viên: Nghỉ phép & tăng ca ---------- */
function pNpToi(m){
  const R=NP.me;if(!R||R.loading){m.innerHTML=H("Nghỉ phép & tăng ca")+`<section class="card"><p class="empty">Đang tải…</p></section>`;npLoad("me","/api/hub/nghiphep/me");return}
  if(R.err)return npErr(m,"Nghỉ phép & tăng ca",R.err);
  const P=R.phep,cho=R.don.filter(x=>x.st==="lead"||x.st==="hcns").length;
  m.innerHTML=H("Nghỉ phép & tăng ca")+`${typeof ccHr==="function"&&ccHr(ME)?`<div class="filters"><button class="btn" data-npback="np_ql">← Danh sách đơn</button></div>`:""}<div class="grid kpis">${kpi("Phép năm còn",String(P.con).replace(".",",")+" ngày",`được hưởng ${P.huong} · đã nghỉ ${String(P.daCu+P.daMoi).replace(".",",")}`)}${kpi("Đơn đang chờ duyệt",cho)}</div>
  <div class="grid cols2"><section class="card"><div class="card-h"><h2>Gửi đơn</h2></div>
    <form class="frm" id="np-f">
      <label class="field">Loại đơn<select id="np-l">${Object.entries(R.loai).map(([k,t])=>`<option value="${k}">${esc(t)}</option>`).join("")}</select></label>
      <div id="np-buw" hidden class="np-bu">
        <div class="field">Trường hợp<div class="cc-chips" id="np-bm"><button type="button" class="cc-chip on" data-v="sau">Đã nghỉ / đi muộn, giờ làm bù</button><button type="button" class="cc-chip" data-v="truoc">Đã làm thêm ngày nghỉ, giờ xin nghỉ bù</button></div></div>
        <div id="np-bua">
        ${(R.canBu||[]).length?`<label class="field">Bù cho<select id="np-bc">${R.canBu.map((x,i)=>`<option value="${i}">${typeof ccDow==="function"?ccDow(x.ngay):""} ${npDm(x.ngay)} · ${esc(x.mo)}</option>`).join("")}</select></label>
        <label class="field">Làm bù vào ngày<input type="date" id="np-bn" min="${R.today}"></label>
        <div class="field" id="np-bbw">Làm bù<div class="cc-chips" id="np-bb"><button type="button" class="cc-chip on" data-v="ca">Cả ngày</button><button type="button" class="cc-chip" data-v="sang">Buổi sáng</button><button type="button" class="cc-chip" data-v="chieu">Buổi chiều</button></div></div>
        <div class="np-gio"><label class="field" id="np-btw" hidden>Từ giờ<input type="time" id="np-bt" value="${esc((R.lich||{}).gioRa||"17:30")}"></label><label class="field" id="np-bdw" hidden>Đến giờ<input type="time" id="np-bd"></label></div>`
        :`<p class="empty">Không có ngày nào cần bù trong ${R.quyTac.hanBu||30} ngày qua (ngày không chấm công, nghỉ không lương, đi muộn, về sớm chưa có đơn xin phép).</p>`}
        </div>
        <div id="np-bub" hidden>
        ${(R.daLam||[]).length?`<label class="field">Ngày đã làm thêm<select id="np-dl">${R.daLam.map((x,i)=>`<option value="${i}">${typeof ccDow==="function"?ccDow(x.ngay):""} ${npDm(x.ngay)} · làm ${Math.floor(x.phut/60)} giờ${x.phut%60?" "+(x.phut%60)+" phút":""}${x.nua?" (đổi được nửa ngày)":""}</option>`).join("")}</select></label>
        <label class="field">Nghỉ bù vào ngày<input type="date" id="np-nn" min="${R.today}"></label>
        <div class="field">Nghỉ bù<div class="cc-chips" id="np-nb"><button type="button" class="cc-chip on" data-v="ca">Cả ngày</button><button type="button" class="cc-chip" data-v="sang">Buổi sáng</button><button type="button" class="cc-chip" data-v="chieu">Buổi chiều</button></div></div>`
        :`<p class="empty">Chưa có ngày làm thêm nào trong ${R.quyTac.hanBu||30} ngày qua. Ngày làm thêm là ngày nghỉ theo lịch (Chủ nhật, thứ Bảy được nghỉ) mà có chấm công vào và ra. Hôm đi làm thêm nhớ chấm công đủ vào, ra.</p>`}
        </div>
      </div>
      <div class="row4" id="np-thuong"><label class="field">Từ ngày<input type="date" id="np-tu" value="${R.today}"></label><label class="field" id="np-denw">Đến ngày<input type="date" id="np-den" value="${R.today}"></label>
      <label class="field" id="np-bw">Nghỉ<select id="np-b"><option value="ca">Cả ngày</option><option value="sang">Buổi sáng</option><option value="chieu">Buổi chiều</option><option value="gio">Theo giờ</option></select></label>
      <label class="field" id="np-gtw" hidden>Từ giờ<input type="time" id="np-gt" value="${esc((R.lich||{}).gioVao||"08:00")}"></label>
      <label class="field" id="np-gdw" hidden>Đến giờ<input type="time" id="np-gd" value="${esc(((R.lich||{}).gioVao||"08:00").replace(/^(\d\d)/,h=>String(+h+2).padStart(2,"0")))}"></label>
      <label class="field" id="np-gw" hidden>Số giờ tăng ca<input type="number" id="np-g" min="0.5" max="16" step="0.5" value="2"></label>
      <label class="field" id="np-cw" hidden>Về lúc / đến lúc<input id="np-c" placeholder="Ví dụ: về lúc 16:30"></label></div>
      <label class="field">Lý do<input id="np-ly" required placeholder="Ghi ngắn gọn"></label>
      <p class="hint" id="np-h"></p>
      <button class="btn pri" id="np-go"${NP.busy?" disabled":""}>Gửi đơn</button>
    </form></section>
  <section class="card"><div class="card-h"><h2>Đơn đã gửi</h2></div>${R.don.length?R.don.map(x=>`<div class="np-item"><b>${esc(x.loaiTen)}</b><div class="hint">${npWhen(x)} · ${esc(npSL(x))}</div><div>${npSt(x)}</div>${x.tu_choi?`<div class="hint">Lý do từ chối: ${esc(x.tu_choi)}</div>`:""}${x.st==="lead"||x.st==="hcns"?`<div><button class="btn sm" data-huy="${x.id}">Rút đơn</button></div>`:""}</div>`).join(""):`<p class="empty">Chưa gửi đơn nào.</p>`}</section></div>`;
  const BU=R.canBu||[];let buBuoi="ca",buMode="sau",nbBuoi="ca";
  const DL=R.daLam||[],dlCur=()=>DL[+(($("#np-dl")||{}).value||0)];
  const nbHint=()=>{const d=dlCur();if(d&&d.nua&&nbBuoi==="ca")nbBuoi="sang";document.querySelectorAll("#np-nb .cc-chip").forEach(x=>{x.classList.toggle("on",x.dataset.v===nbBuoi);x.disabled=!!(d&&d.nua&&x.dataset.v==="ca")});
    $("#np-h").textContent=d?`Đã làm thêm ngày ${npDm(d.ngay)}, xin nghỉ bù một ngày đi làm sắp tới (trong vòng ${R.quyTac.hanBu||30} ngày). Lead duyệt.`:""};
  const buCur=()=>BU[+(($("#np-bc")||{}).value||0)];
  const addM=(hm,n)=>{const t=+hm.slice(0,2)*60+ +hm.slice(3,5)+n;return String(Math.floor(t/60)%24).padStart(2,"0")+":"+String(t%60).padStart(2,"0")};
  const buHint=()=>{const c=buCur();if(!c){$("#np-h").textContent="";return}
    const gio=c.kieu==="gio";$("#np-bbw").hidden=gio;$("#np-btw").hidden=!gio;$("#np-bdw").hidden=!gio;
    if(c.buoi!=="ca")buBuoi=c.buoi;document.querySelectorAll("#np-bb .cc-chip").forEach(x=>{x.classList.toggle("on",x.dataset.v===buBuoi);x.disabled=c.buoi!=="ca"&&x.dataset.v!==c.buoi});
    if(gio&&!$("#np-bn").value)$("#np-bn").value=R.today;
    if(gio&&!$("#np-bd").value)$("#np-bd").value=addM($("#np-bt").value||"17:30",c.phut);
    $("#np-h").textContent=gio?`Cần bù ${c.phut} phút. Làm bù ngoài giờ làm (đến sớm hoặc ở lại sau ${(R.lich||{}).gioRa||"giờ ra"}), chấm công vào, ra như thường. Lead duyệt.`
      :`Chọn ngày nghỉ theo lịch (Chủ nhật, thứ Bảy được nghỉ), làm đủ giờ ${(R.lich||{}).gioVao||""}–${(R.lich||{}).gioRa||""}${buBuoi!=="ca"?" của nửa ngày":""}. Làm bù trong vòng ${R.quyTac.hanBu||30} ngày. Lead duyệt.`};
  const hint=()=>{const l=$("#np-l").value,bu=l==="lambu";$("#np-buw").hidden=!bu;$("#np-thuong").hidden=bu;if(bu){$("#np-bua").hidden=buMode!=="sau";$("#np-bub").hidden=buMode!=="truoc";if(buMode==="truoc")nbHint();else buHint();return}tu=$("#np-tu").value,den=$("#np-den").value,n=Math.round((Date.parse(den)-Date.parse(tu))/864e5)+1;
    const theoGio=npNghi(l)&&$("#np-b").value==="gio";if(theoGio)$("#np-den").value=tu;
    $("#np-denw").hidden=!npNghi(l)||theoGio;$("#np-bw").hidden=!npNghi(l);$("#np-gtw").hidden=!theoGio;$("#np-gdw").hidden=!theoGio;
    if(theoGio){$("#np-h").textContent=`Nghỉ trong một ngày, ghi giờ bắt đầu và giờ quay lại. Giờ nghỉ trưa không tính. ${l==="phep"?"Trừ vào phép năm theo số giờ. ":l==="khongluong"?"Không hưởng lương phần giờ nghỉ. ":""}Đi muộn / về sớm trong giờ đã xin không tính vi phạm chuyên cần. Lead duyệt.`;return}$("#np-gw").hidden=l!=="ot";$("#np-cw").hidden=l!=="vesom";
    $("#np-h").textContent=l==="ot"?"Lead duyệt. HCNS nhận thông báo khi đơn được duyệt.":l==="vesom"?"Lead duyệt. Được duyệt thì lần về sớm / đến muộn đó không tính vi phạm chuyên cần.":n>=R.quyTac.mocVong2?`Nghỉ từ ${R.quyTac.mocVong2} ngày: Lead duyệt, rồi HCNS duyệt vòng 2. Số ngày tính theo lịch làm (bỏ Chủ nhật, ngày nghỉ, lễ).`:"Nghỉ dưới "+R.quyTac.mocVong2+" ngày: Lead duyệt là xong."};
  ["#np-l","#np-tu","#np-den","#np-b"].forEach(s=>$(s).onchange=hint);
  if($("#np-bc")){$("#np-bc").onchange=()=>{const c=buCur();if(c&&c.buoi==="ca")buBuoi="ca";$("#np-bd").value="";buHint()};$("#np-bt").onchange=()=>{const c=buCur();if(c&&c.kieu==="gio")$("#np-bd").value=addM($("#np-bt").value,c.phut);buHint()};
    document.querySelectorAll("#np-bb .cc-chip").forEach(x=>x.onclick=()=>{buBuoi=x.dataset.v;buHint()})}
  document.querySelectorAll("#np-bm .cc-chip").forEach(x=>x.onclick=()=>{buMode=x.dataset.v;document.querySelectorAll("#np-bm .cc-chip").forEach(y=>y.classList.toggle("on",y===x));hint()});
  document.querySelectorAll("#np-nb .cc-chip").forEach(x=>x.onclick=()=>{if(x.disabled)return;nbBuoi=x.dataset.v;nbHint()});
  if($("#np-dl"))$("#np-dl").onchange=nbHint;
  hint();
  $("#np-f").onsubmit=async e=>{e.preventDefault();if(NP.busy)return;const l=$("#np-l").value;
    if(l==="lambu"&&buMode==="truoc"){const d=dlCur();if(!d){toast("Chưa có ngày làm thêm nào");return}
      NP.busy=true;try{const r=await svApi("/api/hub/nghiphep/don",{method:"POST",body:JSON.stringify({loai:l,truoc:1,daLam:d.ngay,nghiNgay:$("#np-nn").value,buoi:nbBuoi,lyDo:$("#np-ly").value})});
        toast(r.st==="lead"?"Đã gửi đơn. Lead của phòng nhận thông báo.":"Đã gửi đơn. HCNS nhận thông báo.");NP.busy=false;npLoad("me","/api/hub/nghiphep/me",true)}catch(err){NP.busy=false;toast(err.message)}return}
    if(l==="lambu"&&!buCur()){toast("Không có ngày nào cần bù");return}
    NP.busy=true;const c=l==="lambu"?buCur():null;
    try{const r=await svApi("/api/hub/nghiphep/don",{method:"POST",body:JSON.stringify(c?{loai:l,buNgay:c.ngay,tu:$("#np-bn").value,buoi:buBuoi,buTu:$("#np-bt").value,buDen:$("#np-bd").value,lyDo:$("#np-ly").value}:{loai:l,tu:$("#np-tu").value,den:$("#np-den").value,buoi:$("#np-b").value,gioTu:$("#np-gt").value,gioDen:$("#np-gd").value,gio:Number($("#np-g").value),ghiChu:$("#np-c").value,lyDo:$("#np-ly").value})});
      toast(r.st==="lead"?"Đã gửi đơn. Lead của phòng nhận thông báo.":"Đã gửi đơn. HCNS nhận thông báo.");NP.busy=false;npLoad("me","/api/hub/nghiphep/me",true)}catch(err){NP.busy=false;toast(err.message)}};
  m.querySelectorAll("[data-huy]").forEach(b=>b.onclick=async()=>{try{await svApi("/api/hub/nghiphep/don/"+b.dataset.huy+"/huy",{method:"POST"});toast("Đã rút đơn");npLoad("me","/api/hub/nghiphep/me",true)}catch(e){toast(e.message)}});
}

/* ---------- Nhân viên: Tạm ứng lương ---------- */
function pTuToi(m){
  const R=NP.me;if(!R||R.loading){m.innerHTML=H("Tạm ứng lương")+`<section class="card"><p class="empty">Đang tải…</p></section>`;npLoad("me","/api/hub/nghiphep/me");return}
  if(R.err)return npErr(m,"Tạm ứng lương",R.err);
  const max=R.quyTac.tuMax;
  m.innerHTML=H("Tạm ứng lương")+`${typeof ccHr==="function"&&(ccHr(ME)||npKetoan())?`<div class="filters"><button class="btn" data-npback="tu_ql">← Danh sách tạm ứng</button></div>`:""}<div class="grid cols2"><section class="card"><div class="card-h"><h2>Đề nghị tạm ứng</h2></div>
    <form class="frm" id="tu-f"><label class="field">Số tiền (đồng)<input type="number" id="tu-t" min="0" step="100000" required></label>
    <label class="field">Lý do<input id="tu-ly" required></label>
    <p class="hint" id="tu-h">${max?`Mỗi lần dưới ${npTien(max)}. `:""}Kế toán duyệt; cuối tháng tự trừ vào lương.</p>
    <button class="btn pri" id="tu-go">Gửi đề nghị</button></form></section>
  <section class="card"><div class="card-h"><h2>Đề nghị đã gửi</h2></div>${R.tamung.length?R.tamung.map(x=>`<div class="np-item"><b>${npTien(x.so_tien)}</b><div class="hint">Gửi ${npDm(vndateIso(x.created_at))} · trừ lương tháng ${x.ky.slice(5)}/${x.ky.slice(0,4)} · ${esc(x.ly_do)}</div><div>${npTuSt(x)}</div>${x.tu_choi?`<div class="hint">Lý do từ chối: ${esc(x.tu_choi)}</div>`:""}${x.st==="kt"?`<div><button class="btn sm" data-tuhuy="${x.id}">Rút đề nghị</button></div>`:""}</div>`).join(""):`<p class="empty">Chưa có đề nghị nào.</p>`}</section></div>`;
  const chk=()=>{const v=Number($("#tu-t").value||0),bad=max&&v>=max;$("#tu-go").disabled=!!bad;$("#tu-h").innerHTML=bad?`<span style="color:var(--red);font-weight:600">Tạm thời chỉ cho ứng dưới ${npTien(max)} một lần.</span>`:`${max?`Mỗi lần dưới ${npTien(max)}. `:""}Kế toán duyệt; cuối tháng tự trừ vào lương.`};
  $("#tu-t").oninput=chk;
  $("#tu-f").onsubmit=async e=>{e.preventDefault();try{await svApi("/api/hub/nghiphep/tamung",{method:"POST",body:JSON.stringify({soTien:Number($("#tu-t").value),lyDo:$("#tu-ly").value})});toast("Đã gửi đề nghị tạm ứng. Kế toán nhận thông báo.");npLoad("me","/api/hub/nghiphep/me",true)}catch(err){toast(err.message)}};
  m.querySelectorAll("[data-tuhuy]").forEach(b=>b.onclick=async()=>{try{await svApi("/api/hub/nghiphep/tamung/"+b.dataset.tuhuy+"/huy",{method:"POST"});toast("Đã rút đề nghị");npLoad("me","/api/hub/nghiphep/me",true)}catch(e){toast(e.message)}});
}
const vndateIso=iso=>{const d=new Date(Date.parse(iso)+7*3600e3);return d.toISOString().slice(0,10)};

/* ---------- Nhân viên: Phiếu lương ---------- */
function pPlToi(m){
  const R=NP.pl;if(!R||R.loading){m.innerHTML=H("Phiếu lương")+`<section class="card"><p class="empty">Đang tải…</p></section>`;npLoad("pl","/api/hub/nghiphep/phieu-luong");return}
  if(R.err)return npErr(m,"Phiếu lương",R.err);
  if(!R.ma){m.innerHTML=H("Phiếu lương")+`<section class="card"><p class="empty">Tài khoản chưa gắn với hồ sơ nhân sự. Nhờ HCNS gắn ở Nhân sự › Nhân viên.</p></section>`;return}
  m.innerHTML=H("Phiếu lương")+`<section class="card"><div class="card-h"><h2>Các tháng</h2><span class="hint">chỉ hiện tháng HCNS đã phát</span></div>${R.list.length?tbl(["Tháng","Phát ngày","Thực nhận","",""],R.list.map(x=>`<tr><td><b>Tháng ${x.ky.slice(5)}/${x.ky.slice(0,4)}</b></td><td>${esc(x.ph)}</td><td class="n">${npTien(x.row.thucLinh)}${x.daNhan?`<div>${pill("Đã nhận lương "+npDm(x.daNhan),"grn")}</div>`:""}</td><td>${x.xem?pill("Đã xem","gry"):pill("Mới","amb")}</td><td><button class="btn sm pri" data-pl="${x.ky}">Xem phiếu</button> <button class="btn sm" data-hoi="${x.ky}">Có thắc mắc</button></td></tr>`)):`<p class="empty">Chưa có phiếu lương nào được phát.</p>`}</section>
  <section class="card" id="pl-hoiw" hidden><div class="card-h"><h2 id="pl-hoit">Hỏi HCNS</h2></div><form class="frm" id="pl-hoif"><label class="field">Điều cần hỏi<input id="pl-hoin" required placeholder="Ví dụ: ngày công tháng này thiếu 1 ngày"></label><button class="btn pri">Gửi câu hỏi</button></form></section>`;
  m.querySelectorAll("[data-pl]").forEach(b=>b.onclick=()=>{const x=R.list.find(y=>y.ky===b.dataset.pl);if(typeof openPhieu==="function")openPhieu(x.row,x.ky,{st:"phathanh",ph:x.ph});if(!x.xem){x.xem=1;svApi("/api/hub/nghiphep/phieu-luong/"+x.ky+"/xem",{method:"POST"}).catch(()=>{})}});
  let ky="";m.querySelectorAll("[data-hoi]").forEach(b=>b.onclick=()=>{ky=b.dataset.hoi;$("#pl-hoiw").hidden=false;$("#pl-hoit").textContent=`Hỏi HCNS về phiếu lương tháng ${ky.slice(5)}/${ky.slice(0,4)}`;$("#pl-hoin").focus()});
  $("#pl-hoif").onsubmit=async e=>{e.preventDefault();try{await svApi("/api/hub/nghiphep/phieu-luong/"+ky+"/hoi",{method:"POST",body:JSON.stringify({noiDung:$("#pl-hoin").value})});toast("Đã gửi câu hỏi cho HCNS");$("#pl-hoiw").hidden=true}catch(err){toast(err.message)}};
}

/* ---------- Lead, HCNS: duyệt đơn ---------- */
async function npDuyet(id,okk,reload){
  let note="";if(!okk){const el=document.getElementById("np-n-"+id);note=el?el.value.trim():"";if(!note){if(el){el.hidden=false;el.focus()}toast("Ghi lý do từ chối rồi bấm Từ chối lần nữa");return}}
  try{const r=await svApi("/api/hub/nghiphep/don/"+id+"/duyet",{method:"POST",body:JSON.stringify({ok:okk,note})});toast(!okk?"Đã từ chối, người gửi nhận thông báo":r.st==="hcns"?"Đã duyệt. Đơn chuyển HCNS duyệt vòng 2.":"Đã duyệt, người gửi nhận thông báo");npCho();if(typeof PD!=="undefined")PD.at=0;if(typeof CC!=="undefined"){CC.day=null;CC.mon=null}reload()}catch(e){toast(e.message)}
}
const npActs=x=>x.duyet?`<div class="btns" style="display:flex;gap:6px;flex-wrap:wrap"><input id="np-n-${x.id}" placeholder="Lý do từ chối" hidden style="flex:1;min-width:140px"><button class="btn sm" data-no="${x.id}">Từ chối</button><button class="btn sm pri" data-ok="${x.id}">${x.st==="hcns"&&x.lead_id?"Duyệt vòng 2":"Duyệt"}</button></div>`:"";
const npBind=(m,reload)=>{m.querySelectorAll("[data-ok]").forEach(b=>b.onclick=()=>npDuyet(b.dataset.ok,true,reload));m.querySelectorAll("[data-no]").forEach(b=>b.onclick=()=>npDuyet(b.dataset.no,false,reload))};
function pNpDuyet(m){
  const R=NP.ql;if(!R||R.loading){m.innerHTML=H("Duyệt nghỉ phép & tăng ca")+`<section class="card"><p class="empty">Đang tải…</p></section>`;npLoad("ql","/api/hub/nghiphep/duyet");return}
  if(R.err)return npErr(m,"Duyệt nghỉ phép & tăng ca",R.err);
  const cho=R.list.filter(x=>x.duyet),xong=R.list.filter(x=>!x.duyet).slice(0,40);
  const card=x=>`<div class="np-item"><b>${esc(x.ten)} · ${esc(x.loaiTen)}</b><div class="hint">${npWhen(x)} · ${esc(npSL(x))}</div><div class="hint">Lý do: ${esc(x.ly_do)}</div>${x.st==="lead"&&npNghi(x.loai)&&x.so_ngay>=R.mocVong2?`<div>${pill("Từ "+R.mocVong2+" ngày: sau khi duyệt chuyển HCNS","blu")}</div>`:""}${npActs(x)}</div>`;
  m.innerHTML=H("Duyệt nghỉ phép & tăng ca")+`<div class="grid cols2"><section class="card"><div class="card-h"><h2>Chờ duyệt</h2>${pill(String(cho.length),"amb")}</div><p class="hint">${R.vai.all?"Cả công ty":"Phòng "+esc(R.vai.pbTen)}</p>${cho.length?cho.map(card).join(""):`<p class="empty">Không còn đơn nào chờ duyệt.</p>`}</section>
  <section class="card"><div class="card-h"><h2>Đã xử lý gần đây</h2></div>${xong.length?xong.map(x=>`<div class="np-item"><b>${esc(x.ten)} · ${esc(x.loaiTen)}</b><div class="hint">${npWhen(x)} · ${esc(npSL(x))}</div><div>${npSt(x)}</div></div>`).join(""):`<p class="empty">Chưa có.</p>`}</section></div>`;
  npBind(m,()=>npLoad("ql","/api/hub/nghiphep/duyet",true));
}
/* Ô thống kê tính theo kỳ chọn ở ô thời gian trên cùng (CEO 03/12: có người nghỉ mà ô tổng không hiện). Đơn tính vào kỳ theo ngày bắt đầu. */
function npTong(list,tu,den){
  const L=list.filter(x=>x.st==="xong"&&x.tu>=tu&&x.tu<=den),ng=L.filter(x=>npNghi(x.loai)),so=n=>String(Math.round(n*100)/100).replace(".",","),cong=a=>a.reduce((t,x)=>t+(Number(x.so_ngay)||0),0),loai=k=>cong(ng.filter(x=>x.loai===k));
  return {ngay:so(cong(ng)),chiTiet:`${new Set(ng.map(x=>x.user_id)).size} người · phép ${so(loai("phep"))} · không lương ${so(loai("khongluong"))} · ốm ${so(loai("om"))}`,som:L.filter(x=>x.loai==="vesom").length,ot:so(L.filter(x=>x.loai==="ot").reduce((t,x)=>t+(x.gio||0),0))}}
function pNpQl(m){
  const ky=typeof PERIOD!=="undefined"&&PERIOD&&PERIOD.from&&PERIOD.to?PERIOD:null,moc=new Date(Date.now()-62*864e5).toISOString().slice(0,10),tu=ky&&ky.from<moc?ky.from:"",url="/api/hub/nghiphep/duyet"+(tu?"?tu="+tu:"");
  const nap=()=>{NP.ql={loading:true,tu};svApi(url).then(r=>{NP.ql=Object.assign(r,{tu})}).catch(e=>{NP.ql={err:e.message||"Không tải được",tu}}).then(npRedraw)};
  const R=NP.ql;if(!R||R.loading||(R.tu||"")!==tu){m.innerHTML=H("Nghỉ phép & tăng ca")+`<section class="card"><p class="empty">Đang tải…</p></section>`;if(!R||!R.loading||(R.tu||"")!==tu)nap();return}
  if(R.err)return npErr(m,"Nghỉ phép & tăng ca",R.err);
  const F=NP.f,L=R.list.filter(x=>!F||(F==="cho"?x.st==="lead"||x.st==="hcns":x.st===F));
  const nH=R.list.filter(x=>x.st==="hcns").length,nL=R.list.filter(x=>x.st==="lead").length,kyTu=ky?ky.from:moc,kyDen=ky?ky.to:"9999",T=npTong(R.list,kyTu,kyDen),kyTxt=ky?`${npDm(ky.from)} – ${npDm(ky.to)}`:"2 tháng";
  m.innerHTML=H("Nghỉ phép & tăng ca")+`<div class="grid kpis">${kpi("Chờ HCNS duyệt",nH)}${kpi("Đang chờ Lead",nL)}${kpi("Ngày nghỉ đã duyệt",T.ngay)}${kpi("Xin về sớm / đến muộn",T.som)}${kpi("Giờ tăng ca đã duyệt",T.ot)}</div><p class="hint">Kỳ ${kyTxt} (đổi ở ô thời gian trên cùng). Ngày nghỉ đã duyệt: ${T.chiTiet}.</p>
  <div class="filters"><select id="np-ff"><option value="">Tất cả đơn</option><option value="cho"${F==="cho"?" selected":""}>Đang chờ duyệt</option><option value="hcns"${F==="hcns"?" selected":""}>Chờ HCNS</option><option value="xong"${F==="xong"?" selected":""}>Đã duyệt</option><option value="tuchoi"${F==="tuchoi"?" selected":""}>Từ chối</option></select><span class="sp"></span><button class="btn pri" data-npme="1">+ Tạo đơn</button><button class="btn" id="np-rl">Tải lại</button></div>
  <section class="card flush">${tbl(["Nhân viên","Loại","Ngày","Số lượng","Lý do","Trạng thái",""],L.map(x=>`<tr><td><b>${esc(x.ten)}</b><div class="hint">${esc(x.pbTen)}</div></td><td>${esc(x.loaiTen)}</td><td>${npWhen(x)}</td><td>${esc(npSL(x))}</td><td>${esc(x.ly_do)}</td><td>${npSt(x)}${x.leadTen?`<div class="hint">Lead: ${esc(x.leadTen)}</div>`:""}${x.tu_choi?`<div class="hint">${esc(x.tu_choi)}</div>`:""}</td><td>${npActs(x)}</td></tr>`))}</section>
  <section class="card"><div class="card-h"><h2>Quỹ phép năm ${new Date().getFullYear()}</h2><span class="hint">đã nghỉ = trước đây (hồ sơ) + đơn mới đã duyệt</span></div>${tbl(["Nhân viên","Phòng","Được hưởng","Đã nghỉ","Còn"],R.phep.filter(p=>p.ma).sort((a,b)=>a.con-b.con).map(p=>`<tr><td><b>${esc(p.ten)}</b><div class="hint">${esc(p.ma)}</div></td><td>${esc(p.pbTen)}</td><td class="n">${p.huong}</td><td class="n">${String(p.daCu+p.daMoi).replace(".",",")}</td><td class="n">${p.con<=1?pill(String(p.con).replace(".",","),"red"):String(p.con).replace(".",",")}</td></tr>`))}</section>
  <p class="hint">Đơn đã duyệt tự vào chấm công: nghỉ phép năm, nghỉ ốm không tính ngày nghỉ khi xét chuyên cần; xin về sớm / đến muộn không tính vi phạm; giờ tăng ca vào bảng chấm công tháng. Mốc duyệt vòng 2 sửa ở Cài đặt chấm công.</p>`;
  $("#np-ff").onchange=e=>{NP.f=e.target.value;renderMain()};$("#np-rl").onclick=()=>{nap();renderMain()};
  npBind(m,()=>nap());
}

/* ---------- Kế toán, HCNS: tạm ứng ---------- */
function pTuQl(m){
  const R=NP.tu;if(!R||R.loading){m.innerHTML=H("Tạm ứng lương")+`<section class="card"><p class="empty">Đang tải…</p></section>`;npLoad("tu","/api/hub/nghiphep/tamung");return}
  if(R.err)return npErr(m,"Tạm ứng lương",R.err);
  const cho=R.list.filter(x=>x.st==="kt"),ky=new Date(Date.now()+7*3600e3).toISOString().slice(0,7),sum=R.list.filter(x=>x.st==="xong"&&x.ky===ky).reduce((t,x)=>t+x.so_tien,0);
  m.innerHTML=H("Tạm ứng lương")+`<div class="filters"><span class="sp"></span><button class="btn pri" data-tume="1">+ Đề nghị tạm ứng</button></div><div class="grid kpis">${kpi("Chờ duyệt",cho.length)}${kpi("Đã duyệt tháng này",npTien(sum))}${kpi("Mức tối đa mỗi lần",R.tuMax?"dưới "+npTien(R.tuMax):"không giới hạn")}</div>
  <section class="card flush">${tbl(["Nhân viên","Ngày gửi","Số tiền","Lý do","Trừ lương tháng","Trạng thái",""],R.list.map(x=>`<tr><td><b>${esc(x.ten)}</b><div class="hint">${esc(x.pbTen)}</div></td><td>${npDm(vndateIso(x.created_at))}</td><td class="n">${npTien(x.so_tien)}</td><td>${esc(x.ly_do)}</td><td>${x.ky.slice(5)}/${x.ky.slice(0,4)}</td><td>${npTuSt(x)}${x.ktTen?`<div class="hint">${esc(x.ktTen)}</div>`:""}${x.tu_choi?`<div class="hint">${esc(x.tu_choi)}</div>`:""}</td><td>${R.vai.duyet&&x.st==="kt"?`<div style="display:flex;gap:6px;flex-wrap:wrap"><input id="tu-n-${x.id}" placeholder="Lý do từ chối" hidden><button class="btn sm" data-tno="${x.id}">Từ chối</button><button class="btn sm pri" data-tok="${x.id}">Duyệt</button></div>`:""}</td></tr>`))}</section>
  <p class="hint">Duyệt xong khoản tạm ứng tự vào bảng lương tháng (dòng "Tạm ứng" trên phiếu lương). Mức tối đa sửa ở Nhân sự › Cài đặt chấm công.</p>`;
  const act=async(id,okk)=>{let note="";if(!okk){const el=$("#tu-n-"+id);note=el.value.trim();if(!note){el.hidden=false;el.focus();toast("Ghi lý do từ chối rồi bấm Từ chối lần nữa");return}}
    try{await svApi("/api/hub/nghiphep/tamung/"+id+"/duyet",{method:"POST",body:JSON.stringify({ok:okk,note})});toast(okk?"Đã duyệt, web lập phiếu chi lương chờ kế toán xác nhận ở Sổ chi phí":"Đã từ chối");NP.tuInj=0;npCho();await npTuSync()}catch(e){toast(e.message)}};
  m.querySelectorAll("[data-tok]").forEach(b=>b.onclick=()=>act(b.dataset.tok,true));m.querySelectorAll("[data-tno]").forEach(b=>b.onclick=()=>act(b.dataset.tno,false));
}

/* Tạm ứng là một khoản chi lương (chị Hoa 18/11): đề nghị được duyệt thì web lập phiếu chi lương ở Sổ chi phí (chờ kế toán xác nhận chi),
   nhóm G07, đánh dấu src "tamung" để không cộng thêm chi phí (lương đã lấy cả tháng từ bảng lương). Mỗi đề nghị một phiếu (mã "tu-" + mã đề nghị).
   Chỉ lập cho đề nghị duyệt từ 18/11/2026: các khoản cũ kế toán đã tự ghi. Người có quyền Sổ chi phí (Kế toán, CEO) mở web là tự bù phiếu còn thiếu. */
const NP_TU_TU="2026-11-18";
function npTuPhieu(list){
  if(!(typeof npKetoan==="function"&&npKetoan())||typeof DB==="undefined")return 0;const d=D(),co=new Set([...(d.pcCho||[]),...(d.pcTra||[]),...(((d.fin||{}).nkc)||[])].map(x=>x.id));
  const moi=(list||[]).filter(x=>x.st==="xong"&&x.kt_at&&vndateIso(x.kt_at)>=NP_TU_TU&&!co.has("tu-"+x.id));if(!moi.length)return 0;
  DB.mutate(ME.name,"lập phiếu chi tạm ứng lương",dt=>{const has=new Set([...(dt.pcCho||[]),...(dt.pcTra||[]),...(((dt.fin||{}).nkc)||[])].map(x=>x.id));dt.pcCho=dt.pcCho||[];
    moi.forEach(x=>{const id="tu-"+x.id;if(has.has(id))return;const ngay=vndateIso(x.kt_at),th=x.ky.slice(5)+"/"+x.ky.slice(0,4);let ct="";try{ct=typeof scSoPhieu==="function"?scSoPhieu(ngay):""}catch(e){}
      dt.pcCho.push({id,src:"tamung",tu:x.id,tkc:"",tkn:"",d:ngay,ct:ct||"PC-"+ngay.slice(0,7)+"-TU",lct:"Phiếu chi",dg:"Tạm ứng lương tháng "+th+" · "+(x.ten||""),tk:"1121",t:+x.so_tien||0,g:"G07",k:"Chung",
        gc:"Tạm ứng · trừ vào lương tháng "+th+", không tính thêm chi phí · đề nghị "+String(x.id).slice(0,8)+(x.ly_do?" · "+x.ly_do:""),dn:x.ten||"",bp:x.pbTen||"",nn:x.ten||"",ht:"Chuyển khoản",by:ME.name,at:Date.now(),st:"Chờ duyệt"});has.add(id)})});
  return moi.length}
async function npTuSync(){if(!(typeof npKetoan==="function"&&npKetoan()))return;try{const r=await svApi("/api/hub/nghiphep/tamung");NP.tu=r;if(npTuPhieu(r.list)&&typeof PAGE!=="undefined"&&PAGE==="so_cp")renderMain()}catch(e){}}
/* Bảng lương: tạm ứng duyệt trên máy chủ đưa vào danh sách tạm ứng (HRD().tu) trước khi tính, để dòng "Tạm ứng" đúng. */
async function npTuInject(){
  if(typeof HRD!=="function"||!HRD()||!Array.isArray(HRD().tu)||Date.now()-NP.tuInj<60000)return false;NP.tuInj=Date.now();
  try{const r=await svApi("/api/hub/nghiphep/tamung");let n=0;(r.list||[]).filter(x=>x.st==="xong"&&x.ma).forEach(x=>{const id="sv:"+x.id;if(HRD().tu.some(t=>t.id===id))return;HRD().tu.push({id,ma:x.ma,ngay:vndateIso(x.created_at),tien:x.so_tien,lyDo:x.ly_do,tt:"duyet",ky:x.ky});n++});return n>0}catch(e){return false}
}
{const wrap=k=>{const o=PAGES[k];if(!o)return;PAGES[k]=m=>{o(m);npTuInject().then(ch=>{if(ch&&PAGE===k)renderMain()})}};wrap("hr_bl");wrap("hr_pl")}
/* Phiếu lương (HCNS): ai đã xem, câu hỏi của nhân viên — thêm vào cuối trang Phiếu lương. */
{const o=PAGES.hr_pl;if(o)PAGES.hr_pl=m=>{o(m);if(!(typeof HRD==="function"&&HRD()&&HRD().payroll))return;const ks=Object.entries(HRD().payroll).filter(([,p])=>p.st==="phathanh").map(([k])=>k).sort();const ky=ks[ks.length-1];if(!ky)return;
  const box=document.createElement("section");box.className="card";box.innerHTML=`<div class="card-h"><h2>Câu hỏi về phiếu lương tháng ${ky.slice(5)}/${ky.slice(0,4)}</h2></div><p class="empty">Đang tải…</p>`;m.appendChild(box);
  svApi("/api/hub/nghiphep/phieu-luong-hcns?ky="+ky).then(r=>{const P=HRD().payroll[ky],n=(P.rows||[]).length;
    box.innerHTML=`<div class="card-h"><h2>Phiếu lương tháng ${ky.slice(5)}/${ky.slice(0,4)}: ${r.xem.length}/${n} người đã xem</h2></div>${r.hoi.length?r.hoi.map(q=>`<div class="np-item"><b>${esc(q.ten)}</b><div>${esc(q.noi_dung)}</div>${q.tra_loi?`<div class="hint">Đã trả lời: ${esc(q.tra_loi)}</div>`:`<div style="display:flex;gap:6px"><input id="pl-tl-${q.id}" placeholder="Trả lời" style="flex:1"><button class="btn sm pri" data-tl="${q.id}">Gửi</button></div>`}</div>`).join(""):`<p class="empty">Chưa có câu hỏi nào.</p>`}`;
    box.querySelectorAll("[data-tl]").forEach(b=>b.onclick=async()=>{try{await svApi("/api/hub/nghiphep/phieu-luong/hoi/"+b.dataset.tl+"/tra-loi",{method:"POST",body:JSON.stringify({traLoi:$("#pl-tl-"+b.dataset.tl).value})});toast("Đã trả lời");renderMain()}catch(e){toast(e.message)}})}).catch(()=>{box.remove()})}}

document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-npme],[data-tume],[data-npback]");if(!t)return;e.preventDefault();PAGE=t.dataset.npback||(t.dataset.tume?"tu_toi":"np_toi");render()});
PAGES.np_toi=pNpToi;PAGES.tu_toi=pTuToi;PAGES.pl_toi=pPlToi;PAGES.np_duyet=pNpDuyet;PAGES.np_ql=pNpQl;PAGES.tu_ql=pTuQl;
if(typeof document!=="undefined"&&!document.getElementById("np-css")){const st=document.createElement("style");st.id="np-css";st.textContent=`.np-bu{display:grid;gap:10px}.np-bu .cc-chips{display:flex;gap:6px;margin-top:4px}.np-bu .cc-chip{flex:1;white-space:nowrap;text-align:center;padding:8px 6px}.np-gio{display:grid;grid-template-columns:1fr 1fr;gap:10px}.np-bu .cc-chip:disabled{opacity:.4}.np-item{display:flex;flex-direction:column;gap:4px;padding:10px 0;border-bottom:1px solid var(--line)}.np-item:last-child{border-bottom:0}`;document.head.appendChild(st)}
if(typeof window!=="undefined"&&typeof SERVER!=="undefined"&&SERVER){setTimeout(npCho,1500);setInterval(npCho,120000);setTimeout(npTuSync,4000);setInterval(npTuSync,300000)}

/* Menu (chạy sau chamcong.js):
   - Của tôi: Chấm công, Nghỉ phép & tăng ca, Tạm ứng lương, Phiếu lương (thay mục cũ "Nghỉ phép, OT, tạm ứng").
   - Bên quản trị: Tài chính – Kế toán › Tạm ứng lương cho Kế toán, CEO. Phần trong Nhân sự do chamcong.js sắp. */
{
  const ADMH=typeof HOST_MODE!=="undefined"&&HOST_MODE==="admin";
  const me=MODULES.find(x=>x.k==="me");if(me){const g0=me.groups;me.groups=()=>{const G=g0();if(G[0]){G[0][1]=G[0][1].filter(i=>i[0]!=="hr_me"&&i[0]!=="hr_plme");const at=G[0][1].findIndex(i=>i[0]==="cc_toi")+1;if(!G[0][1].some(i=>i[0]==="np_toi"))G[0][1].splice(at,0,MI("np_toi","Nghỉ phép & tăng ca"),MI("tu_toi","Tạm ứng lương"),MI("pl_toi","Phiếu lương"))}return G}}
  /* chị Hoa 18/11: tạm ứng là khoản chi lương, xem ở Sổ chi phí (nhóm Lương); không còn mục "Tạm ứng lương" riêng bên quản trị. Duyệt vẫn qua Phê duyệt. */
}
