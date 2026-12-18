/* Hóa đơn VAT (chị Hoa + Kế toán trưởng duyệt bản mẫu 18/12/2026).
   Hóa đơn không gắn với đơn hàng / phiếu nhập nào, có khi cho hàng từ lâu. Web chỉ ghi phần thuế:
   - Bán ra: tiền thuế = tiền hàng trên hóa đơn × thuế suất (mặc định 8%), cộng công nợ khách. Không cộng doanh thu, không trừ kho.
   - Mua vào: tiền thuế cộng công nợ phải trả nhà cung cấp, để kế toán khấu trừ. Không đổi tiền hàng mua vào, tồn kho, giá vốn. */
const HDV={m:"",br:null,mv:null,cust:null};
const hdvMonth=()=>HDV.m||(HDV.m=new Date(Date.now()+7*36e5).toISOString().slice(0,7));
const hdvToday=()=>new Date(Date.now()+7*36e5).toISOString().slice(0,10);
const hdvCanBr=()=>typeof SV!=="undefined"&&SV.perms&&SV.perms.includes("order.accounting.confirm");
const hdvBar=id=>`<div class="filters"><label class="inl">Tháng <input type="month" id="hdv-m" value="${hdvMonth()}"></label><span class="sp"></span>${id?`<button class="btn pri" id="${id}">+ Ghi hóa đơn VAT</button>`:""}</div>`;
const hdvMisaBtn=(k,on)=>`<button class="btn sm${on?" pri":""}" data-hdvm="${esc(k)}" data-on="${on?1:0}">${on?"Đã khớp":"Chưa đối chiếu"}</button>`;
const hdvNum=v=>Math.round(+String(v||"").replace(/[^\d]/g,"")||0);
const hdvMonthHook=()=>{const x=$("#hdv-m");if(x)x.onchange=()=>{HDV.m=x.value;HDV.br=HDV.mv=null;renderMain()}};

/* ---------- Bán ra ---------- */
async function hdvLoadBr(){try{const [r,d]=await Promise.all([svApi("/api/customers/vat/list?month="+hdvMonth()),HDV.cust?null:svApi("/api/debts").catch(()=>[])]);HDV.br=r||[];if(d)HDV.cust=d}catch(e){HDV.br=[];toast(e.message)}if(PAGE==="kt_hdbr")renderMain()}
function pHdBr(m){
  const T="Hóa đơn bán ra",S="Hóa đơn VAT xuất cho khách. Chỉ ghi phần thuế: cộng công nợ khách và tính vào doanh thu, lãi lỗ của kênh";
  if(!HDV.br){m.innerHTML=H(T,S)+hdvBar()+`<p class="hint pad">Đang tải…</p>`;hdvLoadBr();return}
  const L=HDV.br,can=hdvCanBr(),tb=L.reduce((a,x)=>a+(+x.vat_base||0),0),tv=L.reduce((a,x)=>a+(+x.amount||0),0);
  m.innerHTML=H(T,S)+hdvBar(can?"hdv-new":"")+`<div class="grid kpis">${kpi("Số hóa đơn bán ra",L.length,"")}${kpi("Tiền hàng trên hóa đơn",nf(tb)+"đ","chỉ để tính thuế")}${kpi("Thuế bán ra",nf(tv)+"đ","cộng công nợ khách và doanh thu kênh")}${kpi("Chưa đối chiếu MISA",L.filter(x=>!x.misa_ok).length,"")}</div>
  <section class="card flush">${tbl(["Ngày","Số hóa đơn","Khách","Kênh","Tiền hàng trên hóa đơn","Thuế suất","Tiền thuế (cộng công nợ)","Đối chiếu MISA",""],L.map(x=>`<tr><td>${esc(kDd(x.charge_date))}</td><td>${esc(x.doc_no||"")}</td><td><b>${esc(x.customer_name)}</b><br><small class="hint">${esc(x.description||"")}</small></td><td>${x.is_oem?"Kênh OEM":"Kênh phân phối"}</td><td class="n">${nf(x.vat_base)}</td><td class="n">${+x.vat_rate||0}%</td><td class="n"><b>${nf(x.amount)}</b></td><td>${can?hdvMisaBtn(x.customer_id+"|"+x.id,x.misa_ok):(x.misa_ok?"Đã khớp":"Chưa")}</td><td class="nowrap">${can?`<button class="btn sm" data-hbe="${esc(x.id)}">Sửa</button> <button class="btn sm" data-hbx="${esc(x.id)}">Hủy</button>`:""}</td></tr>`))}</section>
  <p class="hint">Hóa đơn không gắn với đơn hàng nào. Hàng đã ghi trên đơn giữ nguyên; tiền thuế cộng vào công nợ khách và doanh thu, lãi lỗ của kênh. Ghi nhầm thì bấm Sửa (đổi ngày, số hóa đơn, tiền), hoặc Hủy rồi ghi lại; công nợ khách tự tính lại.</p>`;
  hdvMonthHook();const b=$("#hdv-new");if(b)b.onclick=()=>hdvBrForm();
  m.querySelectorAll("[data-hbe]").forEach(x=>x.onclick=()=>hdvBrForm(L.find(r=>r.id===x.dataset.hbe)));
  m.querySelectorAll("[data-hbx]").forEach(x=>x.onclick=async()=>{const r=L.find(v=>v.id===x.dataset.hbx);const why=prompt("Hủy hóa đơn "+(r.doc_no||"")+" của "+r.customer_name+"? Công nợ khách giảm lại "+nf(r.amount)+"đ. Ghi lý do:");if(!why)return;if(why.trim().length<5){toast("Cần ghi lý do (từ 5 ký tự)");return}
    try{await svApi("/api/customers/"+r.customer_id+"/other-charges/"+r.id+"/delete",{method:"POST",body:JSON.stringify({reason:why.trim()})});toast("Đã hủy hóa đơn");HDV.br=null;if(typeof GC!=="undefined"&&GC)GC.at=0;renderMain()}catch(e){toast(e.message)}});
  m.querySelectorAll("[data-hdvm]").forEach(x=>x.onclick=async()=>{const [cid,id]=x.dataset.hdvm.split("|");try{await svApi("/api/customers/"+cid+"/other-charges/"+id+"/misa",{method:"POST",body:JSON.stringify({ok:x.dataset.on!=="1"})});HDV.br=null;renderMain()}catch(e){toast(e.message)}});
}
function hdvBrForm(E){
  const C=(HDV.cust||[]).slice().sort((a,b)=>String(a.customer_name).localeCompare(String(b.customer_name)));
  openDrawerHTML(`<h2>${E?"Sửa hóa đơn VAT "+esc(E.doc_no||""):"Ghi hóa đơn VAT cho khách"}</h2><p class="hint">Không chọn đơn hàng, không đụng tồn kho. Web cộng tiền thuế vào công nợ khách và doanh thu của kênh trong tháng hóa đơn.</p>
   <label class="field">Khách hàng<input id="hb-q" placeholder="Gõ tên khách để tìm" autocomplete="off" style="margin-bottom:4px"><select id="hb-c"></select></label>
   <div class="filters"><label class="inl">Ngày hóa đơn <input type="date" id="hb-d" max="${hdvToday()}" value="${hdvToday()}"></label><label class="inl">Số hóa đơn <input id="hb-no" style="width:140px"></label></div>
   <div class="filters"><label class="inl">Tiền hàng trên hóa đơn, trước thuế (đ) <input id="hb-b" inputmode="numeric" style="width:160px"></label><label class="inl">Thuế suất (%) <input id="hb-r" type="number" min="0" max="20" step="0.5" value="8" style="width:80px"></label><label class="inl">Tiền thuế (đ) <input id="hb-v" inputmode="numeric" style="width:150px;font-weight:700"></label></div>
   <label class="field">Ghi chú (không bắt buộc)<input id="hb-n" placeholder="VD: 100 chai nước lau sàn, khách xin hóa đơn"></label>
   <p id="hb-s" class="note"></p><div class="acts"><button class="btn pri" id="hb-ok">${E?"Lưu sửa, công nợ tự tính lại":"Ghi hóa đơn, cộng thuế vào công nợ"}</button></div>`);
  /* Chị Huệ 18/12: gõ tên để lọc khách, không phải cuộn cả danh sách. */
  const fold=t=>(typeof kfold==="function"?kfold(t):String(t||"").toLowerCase()),fillC=()=>{const k=fold($("#hb-q").value.trim()),L=C.filter(c=>!k||fold(c.customer_name).includes(k));
    $("#hb-c").innerHTML=(k?"":`<option value="">Chọn khách</option>`)+L.map(c=>`<option value="${esc(c.customer_id)}">${esc(c.customer_name)} · ${c.is_oem?"Kênh OEM":"Kênh phân phối"}</option>`).join("")+(k&&!L.length?`<option value="">Không thấy khách nào</option>`:"")};
  $("#hb-q").oninput=fillC;fillC();
  if(E){$("#hb-q").hidden=true;$("#hb-c").innerHTML=`<option value="${esc(E.customer_id)}">${esc(E.customer_name)}</option>`;$("#hb-c").value=E.customer_id;$("#hb-c").disabled=true;$("#hb-d").value=E.charge_date;$("#hb-no").value=E.doc_no||"";$("#hb-b").value=nf(E.vat_base);$("#hb-r").value=+E.vat_rate||8;$("#hb-n").value=String(E.description||"").split(" · ").slice(1).join(" · ")}
  const sum=e=>{const b=hdvNum($("#hb-b").value),r=+$("#hb-r").value||0;if(!e||e.target.id!=="hb-v")$("#hb-v").value=nf(b*r/100);$("#hb-s").innerHTML=`Tiền thuế <b>${nf(hdvNum($("#hb-v").value))}đ</b> cộng vào công nợ khách và doanh thu kênh. Tiền hàng ${nf(b)}đ chỉ để tính thuế.`};
  ["#hb-b","#hb-r","#hb-v"].forEach(i=>$(i).oninput=sum);sum();if(E){$("#hb-v").value=nf(E.amount);sum({target:$("#hb-v")})}
  $("#hb-ok").onclick=async()=>{const id=$("#hb-c").value;if(!id){toast("Chọn khách");return}
    try{const r=await svApi("/api/customers/"+id+"/other-charges"+(E?"/"+E.id+"/edit":""),{method:"POST",body:JSON.stringify({kind:"VAT",charge_date:$("#hb-d").value,doc_no:$("#hb-no").value.trim(),vat_base:hdvNum($("#hb-b").value),vat_rate:$("#hb-r").value,vat_amount:hdvNum($("#hb-v").value),description:$("#hb-n").value.trim()})});
      toast(E?"Đã sửa hóa đơn":"Đã ghi hóa đơn, phiếu "+(r&&r.voucher_no||""));closeDrawer();HDV.m=$("#hb-d").value.slice(0,7);HDV.br=null;if(typeof GC!=="undefined"&&GC)GC.at=0;renderMain()}catch(e){toast(e.message)}}}

/* ---------- Mua vào ---------- */
async function hdvLoadMv(){try{await mhLoad();HDV.mv=await kApi("/mh/vat-invoices?month="+hdvMonth())}catch(e){HDV.mv=[];toast(e.message)}if(PAGE==="kt_hdmv")renderMain()}
function pHdMv(m){
  const T="Hóa đơn VAT mua vào",S="Hóa đơn đỏ nhà cung cấp gửi. Chỉ ghi phần thuế: cộng công nợ nhà cung cấp và tính vào giá vốn";
  if(!mhManage()){m.innerHTML=H(T,S)+`<p class="hint pad">Trang này dành cho kế toán, quản lý.</p>`;return}
  if(!HDV.mv){m.innerHTML=H(T,S)+hdvBar()+`<p class="hint pad">Đang tải…</p>`;hdvLoadMv();return}
  const L=HDV.mv,tb=L.reduce((a,x)=>a+(+x.vat_base||0),0),tv=L.reduce((a,x)=>a+(+x.vat_amount||0),0);
  m.innerHTML=H(T,S)+hdvBar("hdv-new")+`<div class="grid kpis">${kpi("Hóa đơn đỏ nhận trong tháng",L.length,"")}${kpi("Tiền hàng trên hóa đơn",nf(tb)+"đ","chỉ để tính thuế")}${kpi("Thuế mua vào",nf(tv)+"đ","cộng công nợ nhà cung cấp và tính vào giá vốn")}${kpi("Chưa đối chiếu MISA",L.filter(x=>!x.misa_ok).length,"")}</div>
  <section class="card flush">${tbl(["Ngày","Số hóa đơn","Nhà cung cấp","Hàng trên hóa đơn","Tiền hàng trên hóa đơn","Thuế suất","Tiền thuế (cộng công nợ)","Đã trả","Đối chiếu MISA",""],L.map(x=>`<tr><td>${esc(kDd(x.invoice_date))}</td><td>${esc(x.invoice_no||"")}</td><td><b>${esc(x.supplier_name)}</b></td><td>${esc(x.note||"")}<br><small class="${x.chia_qty?"hint":"t-red"}">${x.chia_qty?"Vào giá vốn: +"+(Math.round(x.chia_per*100)/100).toLocaleString("vi-VN")+"đ / đơn vị, chia trên "+nf(x.chia_qty)+" đơn vị nhập tháng này":"Tháng này không nhập hàng của nhà cung cấp này: tính vào chi phí khác của tháng, trừ vào lãi"}</small></td><td class="n">${nf(x.vat_base)}</td><td class="n">${+x.vat_rate||0}%</td><td class="n"><b>${nf(x.vat_amount)}</b></td><td class="n">${nf(x.paid)}</td><td>${hdvMisaBtn(x.id,x.misa_ok)}</td><td class="nowrap"><button class="btn sm" data-hme="${esc(x.id)}">Sửa</button> <button class="btn sm" data-hmx="${esc(x.id)}">Hủy</button></td></tr>`))}</section>
  <p class="hint">Thuế VAT mua vào tính vào giá vốn: tổng thuế của nhà cung cấp trong tháng chia đều cho tổng số lượng hàng nhập kho của nhà cung cấp đó trong cùng tháng, cộng vào giá nhập từng đơn vị. Tháng đó không nhập hàng của nhà cung cấp thì tính vào chi phí khác, trừ vào lãi. Trả tiền thuế cho nhà cung cấp bằng phiếu chi như thường; ghi nhầm thì bấm Sửa (đổi ngày, số hóa đơn, tiền), hoặc Hủy rồi ghi lại; công nợ nhà cung cấp tự tính lại.</p>`;
  hdvMonthHook();$("#hdv-new").onclick=()=>hdvMvForm();
  m.querySelectorAll("[data-hme]").forEach(x=>x.onclick=()=>hdvMvForm(L.find(r=>r.id===x.dataset.hme)));
  m.querySelectorAll("[data-hmx]").forEach(x=>x.onclick=async()=>{const r=L.find(v=>v.id===x.dataset.hmx);if(!confirm("Hủy hóa đơn "+(r.invoice_no||"")+" của "+r.supplier_name+"? Công nợ phải trả nhà cung cấp giảm lại "+nf(r.vat_amount)+"đ."))return;
    try{await kApi("/mh/invoices/"+r.id+"/cancel",{method:"POST",body:"{}"});toast("Đã hủy hóa đơn");HDV.mv=null;if(typeof MH!=="undefined"){MH.inv=null;MH.debts=null}renderMain()}catch(e){toast(e.message)}});
  m.querySelectorAll("[data-hdvm]").forEach(x=>x.onclick=async()=>{try{await kApi("/mh/invoices/"+x.dataset.hdvm+"/misa",{method:"POST",body:JSON.stringify({ok:x.dataset.on!=="1"})});HDV.mv=null;renderMain()}catch(e){toast(e.message)}});
}
function hdvMvForm(E){
  openDrawerHTML(`<h2>${E?"Sửa hóa đơn VAT "+esc(E.invoice_no||""):"Ghi hóa đơn VAT mua vào"}</h2><p class="hint">Không chọn phiếu nhập. Web cộng tiền thuế vào công nợ phải trả nhà cung cấp và chia vào giá vốn hàng nhập của nhà cung cấp trong tháng hóa đơn.</p>
   <label class="field">Nhà cung cấp<select id="hm-s">${mhSupOpts(E?E.supplier_id:"")}</select></label>
   <div class="filters"><label class="inl">Ngày hóa đơn <input type="date" id="hm-d" max="${hdvToday()}" value="${hdvToday()}"></label><label class="inl">Số hóa đơn <input id="hm-no" style="width:140px"></label></div>
   <div class="filters"><label class="inl">Tiền hàng trên hóa đơn, trước thuế (đ) <input id="hm-b" inputmode="numeric" style="width:160px"></label><label class="inl">Thuế suất (%) <input id="hm-r" type="number" min="0" max="20" step="0.5" value="8" style="width:80px"></label><label class="inl">Tiền thuế (đ) <input id="hm-v" inputmode="numeric" style="width:150px;font-weight:700"></label></div>
   <label class="field">Hàng trên hóa đơn (không bắt buộc)<input id="hm-n" placeholder="VD: 2.000 tem toilet 1 lít, hàng tháng 11"></label>
   <p id="hm-sum" class="note"></p><div class="acts"><button class="btn pri" id="hm-ok">${E?"Lưu sửa, công nợ tự tính lại":"Ghi hóa đơn, cộng thuế vào công nợ"}</button></div>`);
  if(E){$("#hm-s").disabled=true;$("#hm-d").value=E.invoice_date;$("#hm-no").value=E.invoice_no||"";$("#hm-b").value=nf(E.vat_base);$("#hm-r").value=+E.vat_rate||8;$("#hm-n").value=E.note||""}
  else if(typeof mhSupPick==="function")try{mhSupPick("#hm-s")}catch(e){}
  const sum=e=>{const b=hdvNum($("#hm-b").value),r=+$("#hm-r").value||0;if(!e||e.target.id!=="hm-v")$("#hm-v").value=nf(b*r/100);$("#hm-sum").innerHTML=`Tiền thuế <b>${nf(hdvNum($("#hm-v").value))}đ</b> cộng vào công nợ phải trả nhà cung cấp và giá vốn. Tiền hàng ${nf(b)}đ chỉ để tính thuế.`};
  ["#hm-b","#hm-r","#hm-v"].forEach(i=>$(i).oninput=sum);sum();if(E){$("#hm-v").value=nf(E.vat_amount);sum({target:$("#hm-v")})}
  $("#hm-ok").onclick=async()=>{const s=$("#hm-s").value;if(!s){toast("Chọn nhà cung cấp");return}
    try{const r=await kApi(E?"/mh/invoices/"+E.id+"/vat-edit":"/mh/invoices/vat-only",{method:"POST",body:JSON.stringify({supplier_id:s,invoice_date:$("#hm-d").value,invoice_no:$("#hm-no").value.trim(),vat_base:hdvNum($("#hm-b").value),vat_rate:$("#hm-r").value,vat_amount:hdvNum($("#hm-v").value),note:$("#hm-n").value.trim()})});
      toast((E?"Đã sửa, công nợ tính ":"Đã ghi, cộng ")+nf(r&&r.vat)+"đ vào công nợ nhà cung cấp");closeDrawer();HDV.m=$("#hm-d").value.slice(0,7);HDV.mv=null;if(typeof MH!=="undefined"){MH.inv=null;MH.debts=null}renderMain()}catch(e){toast(e.message)}}}
Object.assign(PAGES,{kt_hdbr:pHdBr,kt_hdmv:pHdMv});
