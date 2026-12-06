/* =====================================================================
   PHẢI THU KHÁCH (NPP / đại lý) THEO TUỔI NỢ + DSO (trang quản trị › Chi phí & Tiền).
   Số lấy từ công nợ chính thức của CRM (đã kế toán xác nhận). Tiền khách trả được trừ vào đơn cũ nhất trước, nên phần nợ còn lại
   nằm ở các đơn mới. Tuổi tính từ ngày đơn. DSO = số ngày thu tiền bình quân = tổng nợ ÷ doanh thu 90 ngày gần nhất × 90.
   Số tính ở máy chủ debts.ts (debtAging), tách Kênh phân phối / Kênh OEM; cùng số trang Đối chiếu công nợ & tiền (tiencn.js).
   ===================================================================== */
const PT={d:null,busy:false,q:"",only:"",pg:null};
async function ptLoad(){if(PT.busy||PT.d)return;PT.busy=true;
  try{PT.d=await svApi("/api/debts/aging")}catch(e){PT.d={err:e.message||"Không tải được"}}
  PT.busy=false;if(["phai_thu","exec","bc_b2b"].includes(PAGE))renderMain()}
/* Theo ô thời gian trên cùng (chị Hoa duyệt 07/12): kỳ đã qua thì tính nợ đến ngày cuối kỳ; bộ nhớ riêng để không đụng PT.d các trang khác dùng. */
const PTX={};
function ptAsOf(){const t=iso(new Date());return typeof PERIOD!=="undefined"&&PERIOD.to&&PERIOD.to<t?PERIOD.to:t}
async function ptLoadAt(ao){if(PTX[ao])return;PTX[ao]={busy:1};
  try{PTX[ao]=await svApi("/api/debts/aging?as_of="+ao)}catch(e){PTX[ao]={err:e.message||"Không tải được"}}
  if(PAGE==="phai_thu")renderMain()}
function pPhaiThu(m){
  if(typeof gdCss==="function")gdCss();const ao=ptAsOf(),past=ao<iso(new Date());if(past)ptLoadAt(ao);else ptLoad();
  const T="Phải thu khách",S="Khách đang nợ bao nhiêu, nợ bao lâu, bao nhiêu ngày thu được tiền · tính đến "+(past?vnd(ao):"hôm nay");
  const D0=past?(PTX[ao]&&!PTX[ao].busy?PTX[ao]:null):PT.d;
  if(!D0){m.innerHTML=H(T,S)+`<p class="hint pad">Đang tải…</p>`;return}
  if(D0.err){m.innerHTML=H(T,S)+`<div class="note red">${esc(D0.err)}</div>`;return}
  const t=D0.totals,q=kfold(PT.q||"").trim(),late=t.b90p+t.old;
  const R=D0.rows.filter(r=>(!q||kfold(r.customer_name+" "+(r.owner_name||"")).includes(q))&&(!PT.only||(PT.only==="90"?r.b90p+r.old>0:r.b90>0)));
  const seg=[["0–30 ngày","b30","nsg2"],["31–60 ngày","b60","nsy2"],["61–90 ngày","b90","nso2"],["Trên 90 ngày","b90p","nsr2"],["Nợ đầu kỳ (từ trước khi dùng web)","old","nsr2"]];
  const pc=v=>t.debt?Math.round(v/t.debt*100):0;
  const dso=D0.dso,bk=D0.by_kenh,kn=k=>bk&&bk[k]?bk[k]:null;
  /* Ô số đầu trang gọn một hàng, có icon (chị Hoa 29/10): bỏ dòng chú thích nhỏ, link Đối chiếu đưa lên góc phải. */
  const tile=(ic,tone,l,v,h)=>`<div class="pttile t-${tone}"><span class="pti">${typeof ico==="function"?ico(ic):""}</span><div><div class="ptl">${l}</div><div class="ptv">${v}</div>${h?`<div class="pth">${h}</div>`:""}</div></div>`;
  const kx=k=>{const x=kn(k)||{debt:0,customers:0,b90p:0,old:0,dso:null};return x};
  const kpp=kx("B2B"),koem=kx("GIA_CONG");
  m.innerHTML=H(T,S)+`<div class="ptacts"><button class="lnk" data-ptgo="tcn_dc">Đối chiếu công nợ & tiền →</button></div>
  <div class="pttiles">
   ${tile("money","pnk","Tổng phải thu",nf(Math.round(t.debt)),R.length===D0.rows.length?D0.rows.length+" khách đang nợ":"")}
   ${tile("alert","red","Nợ quá 90 ngày",nf(Math.round(late)),(t.debt?pc(late)+"% tổng nợ":"")+" · gồm nợ đầu kỳ")}
   ${tile("check","grn","Nợ trong 30 ngày",nf(Math.round(t.b30)),t.debt?pc(t.b30)+"% tổng nợ":"")}
   ${tile("clock","amb","Số ngày thu tiền (DSO)",dso!=null?dso+" ngày":"—",dso!=null?"doanh thu 90 ngày "+(Math.round(D0.rev90/1e7)/100).toLocaleString("vi-VN")+" tỷ":"")}
   ${tile("bag","blu","Kênh phân phối",nf(Math.round(kpp.debt)),kpp.customers+" khách · quá 90 ngày "+(kpp.debt?Math.round((kpp.b90p+kpp.old)/kpp.debt*100):0)+"%")}
   ${tile("fac","vio","Kênh OEM",nf(Math.round(koem.debt)),koem.customers+" khách"+(koem.debt?" · quá 90 ngày "+Math.round((koem.b90p+koem.old)/koem.debt*100)+"%":""))}
  </div>
  ${/* Gọn lại (chị Hoa 29/10): tuổi nợ một thanh mảnh + chú thích một dòng, 10 khách nợ nhiều nhất thành bảng gọn một dòng một khách. */""}
  <div class="card pad ptgon"><div class="ptgon-h"><b>Nợ theo tuổi</b><span class="ptleg">${seg.map(x=>`<span><i class="${x[2]}"></i>${x[0].replace(" (từ trước khi dùng web)","")} <b>${nf(Math.round(t[x[1]]))}</b>${t.debt&&t[x[1]]?` <small class="hint">${pc(t[x[1]])}%</small>`:""}</span>`).join("")}</span></div>
   <div class="ptbar">${t.debt?seg.filter(x=>t[x[1]]>0).map(x=>`<span class="${x[2]}" style="flex:${t[x[1]]}" title="${x[0]}: ${nf(Math.round(t[x[1]]))}"></span>`).join(""):""}</div>
   ${D0.rows.length?(()=>{const top=D0.rows.slice().sort((a,b)=>b.official_debt-a.official_debt).slice(0,10),mx=top[0]?top[0].official_debt:1;
     /* Hai cột, mỗi khách một dòng thấp (chị Hoa 29/10: vẫn to quá). Số rút gọn triệu; rê chuột xem số đầy đủ. */
     const tt=v=>(Math.round(v/1e5)/10).toLocaleString("vi-VN")+"tr";
     return `<div class="ptgon-h" style="margin-top:10px"><b>10 khách nợ nhiều nhất</b><span class="hint">đỏ = quá 90 ngày (gồm nợ đầu kỳ)</span></div><div class="pttop2">${top.map((r,k)=>{const l=r.b90p+r.old;return `<div class="ptr" title="${esc(r.customer_name)} · ${esc(r.owner_name||"")} · tổng nợ ${nf(Math.round(r.official_debt))}${l?" · quá 90 ngày "+nf(Math.round(l)):""}"><span class="hint">${k+1}</span><b class="nm">${esc(r.customer_name)}</b><span class="ptmini"><span style="width:${Math.round(r.official_debt/mx*100)}%"><i style="width:${r.official_debt?Math.round(l/r.official_debt*100):0}%"></i></span></span><b class="n">${tt(r.official_debt)}</b><span class="n ${l?"t-red":"hint"}">${l?tt(l):"—"}</span></div>`}).join("")}</div></div>`})():""}</div>
  <div class="card pad"><div class="tlh"><b>Từng khách</b><span><input id="pt-q" class="mhq" placeholder="Tìm khách, người phụ trách…" value="${esc(PT.q||"")}"> <select id="pt-o">${opt([["","Tất cả khách"],["90","Có nợ trên 90 ngày"],["60","Có nợ 61–90 ngày"]],PT.only||"")}</select></span></div>
  <div class="nsw"><table class="tbl gd"><thead><tr><th>Khách</th><th>Kênh</th><th>Phụ trách</th><th class="n">Tổng nợ</th><th class="n">0–30</th><th class="n">31–60</th><th class="n">61–90</th><th class="n">&gt; 90</th><th class="n">Nợ đầu kỳ</th><th class="n">Đơn cũ nhất</th><th>Liên quan</th></tr></thead><tbody>${R.length?(typeof gdCat==="function"?gdCat(R,ptPg()):R).map(r=>`<tr><td><b>${esc(r.customer_name)}</b></td><td>${r.kenh==="GIA_CONG"?"Kênh OEM":"Kênh phân phối"}</td><td>${esc(r.owner_name||"—")}</td><td class="n"><b>${nf(Math.round(r.official_debt))}</b></td>${["b30","b60","b90","b90p","old"].map(k=>`<td class="n ${r[k]&&(k==="b90p"||k==="old")?"nsr":""}">${r[k]?nf(Math.round(r[k])):"—"}</td>`).join("")}<td class="n">${r.oldest_days?r.oldest_days+" ngày":"—"}</td><td>${tcnLk("Chứng từ",`data-ptct="${esc(r.customer_id)}" data-ptn="${esc(r.customer_name)}"`,"Xem từng đơn, phiếu thu, hàng trả lại")}</td></tr>`).join(""):`<tr><td colspan="11" class="empty">Không có khách nào.</td></tr>`}</tbody></table></div>${R.length&&typeof gdChan==="function"?gdChan(`<span>Cộng <b>${R.length}</b> khách${R.length<D0.rows.length?" (đang lọc)":""}</span><span>tổng nợ <b>${nf(Math.round(R.reduce((a,r)=>a+r.official_debt,0)))}</b></span><span>quá 90 ngày (gồm nợ đầu kỳ) <b>${nf(Math.round(R.reduce((a,r)=>a+r.b90p+r.old,0)))}</b></span>`,R.length,ptPg(),"pt"):""}
  <p class="hint">Tuổi nợ tính từ ngày đơn. Tiền khách trả trừ vào đơn cũ nhất trước. Nợ đầu kỳ là nợ thật đã nạp từ lúc bắt đầu dùng web, chưa biết ngày đơn nên tính là nợ lâu. Chi tiết từng khoản thu và đối soát xem ở tab Công nợ khách hàng.</p></div>`;
  const qi=m.querySelector("#pt-q");qi.oninput=()=>{PT.q=qi.value;ptPg().trang=1;const p=qi.selectionStart;renderMain();const n=document.querySelector("#pt-q");if(n){n.focus();n.setSelectionRange(p,p)}};
  m.querySelector("#pt-o").onchange=e=>{PT.only=e.target.value;ptPg().trang=1;renderMain()};
  m.querySelectorAll("[data-ptct]").forEach(el=>el.onclick=ev=>{ev.stopPropagation();tcnCtOpen("kh",el.dataset.ptct,null,el.dataset.ptn)});
  if(typeof gdChanBind==="function")gdChanBind(m,"pt",ptPg(),renderMain);
  m.querySelectorAll("[data-ptgo]").forEach(b=>b.onclick=()=>{PAGE=b.dataset.ptgo;renderMain();scrollTo(0,0)})}
const ptPg=()=>PT.pg||(PT.pg={co:typeof gdCoNho==="function"?gdCoNho("pt",100):100,trang:1});
PAGES.phai_thu=pPhaiThu;
