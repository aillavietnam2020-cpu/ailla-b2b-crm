/* =====================================================================
   KHO VẬT TƯ (phần 3): trang "Kiểm kê đóng gói" = lô & tem (kế toán kho đếm, phân bổ thùng, in tem)
   + các phiếu kiểm kê đã ghi vào kho. Nạp SAU sanxuat.js, kho.js, kho2.js.
   ===================================================================== */
const khoLoOrig=PAGES.sx_lo;
PAGES.sx_lo=m=>{
  khoLoOrig(m);khoLoad();
  // Hàng trên: tô sáng "Kho vật tư"; hàng phụ của kho nằm ngay dưới
  const top=m.querySelector(":scope > nav.sxtabs");
  if(top){
    const b=top.querySelector('[data-sxt="kho_ton"]');if(b)b.classList.add("on");
    top.remove();
  }
  const L=KHO.list.KS||(KHO.list.KS={rows:null,busy:false});
  if(!L.rows&&!L.busy)khoLoadList("KS");
  const rows=L.rows,can_=kCan("KS");
  const card=document.createElement("section");card.className="card flush";
  card.innerHTML=`<div class="card-h pad"><h2>Phiếu kiểm kê đã ghi vào kho</h2><span class="hint">Lô kiểm kê xong tự sinh phiếu ở đây (trừ bán thành phẩm, vỏ, tem theo định mức). Bấm số phiếu để xem, in hoặc hủy.</span>${can_?`<button class="btn" id="ks-new">+ Lập phiếu kiểm kê thủ công</button>`:""}</div>`+
    (rows?khoRows(["Số phiếu","Ngày","Lô / phiếu sản xuất","Số dòng","Người lập","Trạng thái","Phiếu nhập TP","Phiếu xuất vật tư"],rows.map(r=>`<tr class="clk" data-doc="${r.id}"><td><b>${esc(r.no)}</b></td><td>${kDd(r.doc_date)}</td><td>${r.ref_no?`<a href="#" class="lnk" data-lenh="${r.id}" title="Xem định mức của lệnh">${esc(r.ref_no)}</a>`:""}</td><td class="n">${r.n_lines}</td><td>${esc(r.created_by_name||"—")}</td><td>${r.status==="OK"?pill("Hiệu lực","grn"):pill("Đã hủy","gry")}</td><td class="mono">${khoSubNos({type:"KS",no:r.no})[0]}</td><td class="mono">${khoSubNos({type:"KS",no:r.no})[1]}</td></tr>`)):`<p class="hint pad">Đang tải…</p>`);
  m.appendChild(card);
  card.querySelectorAll("[data-doc]").forEach(r=>r.onclick=()=>khoOpenDoc(+r.dataset.doc));
  card.querySelectorAll("[data-lenh]").forEach(a=>a.onclick=e=>{e.preventDefault();e.stopPropagation();khoOpenLenh(+a.dataset.lenh)});
  if($("#ks-new"))$("#ks-new").onclick=()=>khoForm("KS");
};
PAGES.kho_ks=PAGES.sx_lo;

/* Bấm mã lệnh sản xuất (cột Lô / phiếu sản xuất) → xem như MISA: trên là thành phẩm, dưới là định mức NVL của dòng đang chọn (CEO 12/12).
   Tô đỏ dòng dùng bán thành phẩm cho 1 sản phẩm nhiều hơn sức chứa của vỏ (bắt lỗi kiểu 0,8 lít cho chai 100ml). */
const khoDungTich=nm=>{let m=String(nm).match(/(\d+(?:[.,]\d+)?)\s*ml/i);if(m)return +m[1].replace(",",".")/1000;m=String(nm).match(/(\d+(?:[.,]\d+)?)\s*(lít|l|kg)(?![a-zà-ỹ])/i);return m?+m[1].replace(",","."):null};
async function khoOpenLenh(id){
  let r;try{r=await kApi("/docs/"+id)}catch(e){toast(e.message);return}
  const d=r.doc,P=[];let cur=null;
  r.moves.forEach(m=>{if(m.role==="PRODUCT"){cur={code:m.item,name:m.name,unit:m.unit,qty:+m.qty,nvl:[]};P.push(cur)}else if(cur&&m.role==="USE")cur.nvl.push({code:m.item,name:m.name,unit:m.unit,qty:-m.qty})});
  const chuan=(p,it)=>{if(KHO.bomHidden||!KHO.bom)return null;const b=(KHO.bom.get(p)||[]).find(x=>x.item===it);return b?b.qty:null};
  const kiem=p=>{const vo=p.nvl.find(x=>/^vỏ/i.test(x.name)&&khoDungTich(x.name)),bt=p.nvl.find(x=>x.unit==="Lít");if(!vo||!bt||!(p.qty>0))return null;const cap=khoDungTich(vo.name),per=bt.qty/p.qty;return per>cap*1.05?{bt:bt.code,per,cap,vo:vo.name}:null};
  let sel=0;
  const ve=()=>{const loi=P.map(p=>[p,kiem(p)]).filter(x=>x[1]),p=P[sel],k=p&&kiem(p);
    $("#kl-body").innerHTML=(loi.length?`<div class="note red"><b>${loi.length} dòng dùng bán thành phẩm nhiều hơn sức chứa của vỏ:</b> ${loi.map(([q,k])=>`${esc(q.code)} dùng ${knum(k.per)} lít/1 SP nhưng ${esc(k.vo)} chỉ chứa ${knum(k.cap)} lít`).join("; ")}</div>`:"")+
    `<h3 style="margin:10px 0 4px">Thành phẩm</h3><div class="card flush">${tbl(["Mã thành phẩm","Tên thành phẩm","ĐVT","Số lượng",""],[P.map((q,i)=>`<tr class="clk" data-i="${i}" style="${i===sel?"background:#fde7ef":kiem(q)?"background:#ffebee":""}"><td>${esc(q.code)}</td><td>${esc(q.name)}</td><td>${esc(q.unit)}</td><td class="n">${knum(q.qty)}</td><td>${kiem(q)?'<b style="color:#c62828">⚠ lệch</b>':""}</td></tr>`).join("")])}</div>`+
    (p?`<h3 style="margin:14px 0 4px">Định mức nguyên vật liệu cho thành phẩm: ${esc(p.code)} (${knum(p.qty)} ${esc(String(p.unit).toLowerCase())})</h3><div class="card flush">${tbl(["Mã NVL","Tên NVL","ĐVT","Định mức / 1 SP (trên lệnh)","Định mức chuẩn trên web","Số lượng dùng"],[p.nvl.map(n=>{const bad=k&&k.bt===n.code,c=chuan(p.code,n.code);return `<tr style="${bad?"background:#ffebee":""}"><td>${esc(n.code)}</td><td>${esc(n.name)}</td><td>${esc(n.unit)}</td><td class="n"${bad?' style="color:#c62828;font-weight:700"':""}>${p.qty>0?knum(Math.round(n.qty/p.qty*1e6)/1e6):"—"}</td><td class="n">${c!=null?knum(c):"—"}</td><td class="n">${knum(n.qty)}</td></tr>`}).join("")+`<tr><td colspan="6"><b>Số dòng = ${p.nvl.length}</b></td></tr>`])}</div>`:`<p class="hint">Lệnh này không có dòng thành phẩm.</p>`);
    $("#kl-body").querySelectorAll("[data-i]").forEach(t=>t.onclick=()=>{sel=+t.dataset.i;ve()})};
  openDrawerHTML(`<h2>Lệnh sản xuất ${esc(d.ref_no||d.no)}</h2><p>ngày ${kDd(d.doc_date)} · phiếu ${esc(d.no)}</p><div id="kl-body"></div><div class="row7"><button class="btn" id="kl-doc">Xem phiếu ${esc(d.no)}</button></div>`);
  $("#kl-doc").onclick=()=>khoOpenDoc(id);
  ve();
}
