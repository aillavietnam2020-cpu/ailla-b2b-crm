/* =====================================================================
   LÃI LỖ P&L CÔNG TY (trang quản trị) — giao diện mới chị Hoa duyệt 29/10/2026 (bản xem thử demo-pl-cong-ty.html).
   CHỈ ĐỔI TRÌNH BÀY. Mọi con số lấy từ cùng hàm với Tổng quan / So sánh kênh / Sổ chi phí:
   plMonth (tqgop.js: doanh thu thực, giá vốn, lãi đóng góp, chi chung, Sản xuất, lợi nhuận hoạt động), mtGet (kế hoạch),
   dtSoCp (doanhthu.js: chi phí Sổ chi phí theo kênh / Sản xuất, theo nhóm), cách lọc chi chung giống spChungTheoThang (socp.js).
   Tháng theo ô thời gian trên cùng (plYmNow). Chi tiết mở bằng openPop (cửa sổ nổi giữa màn hình).
   ===================================================================== */
const PLC={k:"",cmp:"prev",open:{}};
const PLC_K=[["tts","TikTok Shop","#111","T"],["fb","Facebook","#1877f2","f"],["spe","Shopee","#ee4d2d","S"],["b2b","Kênh phân phối","#e07b2a","P"],["gc","Kênh OEM","#6b7590","O"]];
const PLC_L={dt:"Doanh thu thực",gv:"Giá vốn hàng bán",ngv:"Hàng chưa có giá vốn",lg:"Lãi gộp",phi:"Phí sàn, vận chuyển, thuế",ads:"Quảng cáo",cpk:"Chi phí trực tiếp kênh",luong:"Lương làm riêng cho kênh",lai:"Lãi đóng góp",chung:"Chi phí chung",sx:"Chi phí Sản xuất"};
const plcM=(v,d=1)=>v==null||!isFinite(v)?"—":(v<0?"−":"")+(Math.abs(v)/1e6).toLocaleString("vi-VN",{minimumFractionDigits:d,maximumFractionDigits:d});
const plcTr=v=>v==null?"—":plcM(v)+"tr";
const plcPc=(a,b,d=1)=>a==null||!b||!isFinite(a/b)?"—":(a/b*100).toLocaleString("vi-VN",{minimumFractionDigits:d,maximumFractionDigits:d})+"%";
const plcNum=v=>v==null?`<span class="hint">—</span>`:`<span class="${v<0?"t-red":""}">${plcM(v)}</span>`;
const plcChg=(a,b,lower)=>{if(a==null||b==null||!b)return `<span class="hint">—</span>`;const d=(a-b)/Math.abs(b),g=lower?d<0:d>0;return `<span class="${g?"plc-up":"plc-dn"}">${d>=0?"▲":"▼"} ${plcPc(Math.abs(d),1)}</span>`};
const plcVn=ym=>"T"+ym.slice(5,7)+"/"+ym.slice(0,4);
/* Một tháng → cột tổng (cả công ty hoặc một kênh). Chi chung, Sản xuất, lợi nhuận hoạt động chỉ có ở cấp công ty. */
function plcTot(A,kk){if(!A)return null;
  if(kk){const c=A.cols[kk];if(!c)return null;return {...c,lg:c.gv==null?null:c.lg,lai:c.lai,chung:null,sx:null,ln:null,thieu:[],chuaTinh:c.gv==null?c.dt:(c.ngv||0),cp:c.gv==null?null:(c.gv||0)+(c.phi||0)+(c.ads||0)+(c.cpk||0)+(c.luong||0)}}
  const T=A.tot;if(!T)return null;
  const chuaTinh=(T.ngv||0)+PLK.reduce((a,[k])=>a+(A.cols[k]&&A.cols[k].gv==null?A.cols[k].dt:0),0);
  return {...T,chung:A.chung,sx:A.sx||0,ln:A.ln,thieu:A.thieu,chuaTinh,cp:A.chung==null?null:(T.gv||0)+(T.phi||0)+(T.ads||0)+(T.cpk||0)+(T.luong||0)+A.chung+(A.sx||0)}}
/* Chi chung theo nhóm: cùng nguồn và cùng điều kiện lọc với spChungTheoThang (Sổ chi phí) + lương chung (dtPB). Lệch (nếu có) ghi "Khác" để tổng luôn khớp dòng Chi phí chung. */
/* 11/12: tách danh sách phiếu (plcChungPhieu) để bấm ô ra từng phiếu; plcChungNhom cộng theo nhóm từ chính danh sách đó. */
function plcChungPhieu(ym,A){const L=[],d=D(),add=(g,x)=>{if(+x.t)L.push({g,d:x.d||"",ct:x.ct||"",dg:x.dg||"",t:+x.t})};
  try{const lo=g=>typeof scG==="function"?scG(g).lo:"",ok=x=>String(x.d||"").slice(0,7)===ym&&x.k==="Chung"&&!(typeof SC_PL_TRU!=="undefined"&&SC_PL_TRU.includes(x.g))&&/^[BC] - /.test(String(lo(x.g)||""))&&x.st!=="Chờ duyệt";
    ((d.fin||{}).nkc||[]).filter(x=>x.src!=="tamung"&&!(typeof scChiDoiChieu==="function"&&scChiDoiChieu(x))).filter(ok).forEach(x=>add(x.g,x));
    const r=typeof scTsThang==="function"?scTsThang(ym):null;if(r&&r.chay)(r.dong||[]).filter(z=>ok({d:z.d,g:z.g,k:z.k,st:"Ổn"})).forEach(z=>add(z.g,z));
    const cat=k=>(d.costCats||[]).find(c=>c.k===k)||{nhom:"Khác"};(d.costs||[]).filter(c=>(c.ngay?c.ngay.slice(0,7):c.thang)===ym&&!c.kenh&&cat(c.cat).nhom!=="Marketing").forEach(c=>add("tay",{d:c.ngay||"",dg:c.note||cat(c.cat).n||"",t:c.tien}))}catch(e){}
  if(A.pb&&+A.pb.luongChung)add("luong",{dg:"Lương chưa gắn kênh (bảng lương đã chốt)",t:A.pb.luongChung});
  const diff=(A.chung||0)-L.reduce((a,x)=>a+x.t,0);if(Math.abs(diff)>=1000)add("khac",{dg:"Phần còn lại chưa tách được phiếu",t:diff});return L}
function plcChungNhom(ym,A){const o={};plcChungPhieu(ym,A).forEach(x=>o[x.g]=(o[x.g]||0)+x.t);return o}
const plcGTen=g=>({tay:"Chi phí nhập tay (chi chung)",luong:"Lương chung",khac:"Khác",TCD:"Thưởng cấp đơn"})[g]||(typeof scG==="function"?scG(g).n:g)||g;
/* Chi phí Sổ chi phí bổ về kênh / Sản xuất theo nhóm (dtSoCp); phần còn lại của chi phí trực tiếp kênh là thưởng cấp đơn (Kênh phân phối). */
function plcSoCp(A){try{return typeof dtSoCp==="function"?dtSoCp(A.R.from,A.R.to):null}catch(e){return null}}
function plcCpkNhom(A,S,k){const o={...((S&&S.gd&&S.gd[k])||{})},c=A.cols[k];if(!c)return o;const r=(c.cpk||0)-Object.values(o).reduce((a,b)=>a+b,0);if(Math.abs(r)>=1000)o.TCD=(o.TCD||0)+r;return o}
function plcGTable(o,title,note,go){const rows=Object.entries(o||{}).filter(([,v])=>v).sort((a,b)=>b[1]-a[1]),t=rows.reduce((a,[,v])=>a+v,0);
  return `<section class="card plc-pc"><h2>${esc(title)}</h2>${note?`<p class="hint">${note}</p>`:""}<table class="plc-t"><tbody>${rows.map(([g,v])=>`<tr><td>${esc(plcGTen(g))}${/^G\d/.test(g)?` <span class="hint">${g}</span>`:""}</td><td class="n">${plcTr(v)}</td><td class="n hint">${plcPc(v,t)}</td></tr>`).join("")||`<tr><td class="hint" colspan="3">Chưa có khoản nào.</td></tr>`}
   <tr class="plc-tot"><td>Tổng</td><td class="n">${plcTr(t)}</td><td></td></tr></tbody></table>${go?`<p><button type="button" class="btn sm" data-plcgo="${go}">Mở ${go==="so_cp"?"Sổ chi phí":"trang kênh"} để xem từng khoản</button></p>`:""}</section>`}
/* chị Hoa 10/12: chi tiết mở ở khung bên phải (không đè cả màn hình); "Mở trang …" ra tab mới, trang Lãi lỗ giữ nguyên */
function plcPop(html){openPop(`<div class="plc plc-popw">${html}</div>`);const w=document.getElementById("pop");if(w)w.classList.add("pop-side");const p=document.getElementById("popIn");if(!p)return;
  p.querySelectorAll("[data-plcgo]").forEach(b=>b.onclick=()=>hubTab(b.dataset.plcgo));
  p.querySelectorAll("[data-plck]").forEach(b=>b.onclick=()=>plcKenhPop(b.dataset.plck));
  p.querySelectorAll("[data-plcl]").forEach(b=>b.onclick=()=>plcLinePop(b.dataset.plcl))}
let PLC_A=null;
/* Các tháng cũ (xu hướng, lũy kế): tính lại mỗi lần vẽ (~7ms/tháng). Không nhớ đệm: bản nhớ lúc đơn Kênh phân phối chưa tải xong làm ẩn mất tháng. */
const plcOld=ym=>plMonth(ym);
function plcKenhPop(k){const A=PLC_A,c=A.cols[k],r=A.by[k],n=(PLC_K.find(x=>x[0]===k)||[])[1]||k;
  if(!c)return plcPop(`<section class="card plc-pc"><h2>${esc(n)} · ${plcVn(A.ym)}</h2><p class="hint">${esc(r?r.src||"":"chờ số")}</p>${r&&r.go?`<p><button type="button" class="btn sm" data-plcgo="${r.go}">Mở trang kênh</button></p>`:""}</section>`);
  plcPop(`<section class="card plc-pc"><h2>${esc(n)} · ${plcVn(A.ym)}</h2><p class="hint">${esc(c.src||"")}${r&&r.dang?` · đang giao chưa tính ${nf(r.dang)} đơn (${tr(r.dangDt)})`:""}</p><table class="plc-t"><tbody>
   <tr class="plc-key"><td>Doanh thu thực</td><td class="n">${plcTr(c.dt)}</td><td class="n hint">${c.don?nf(c.don)+" đơn":""}</td></tr>
   ${["gv","ngv","phi","ads","cpk","luong"].map(x=>`<tr><td>− ${PLC_L[x]}</td><td class="n">${c[x]==null?"chưa có":plcTr(c[x])}</td><td class="n hint">${plcPc(c[x],c.dt)}</td></tr>`).join("")}
   <tr class="plc-tot"><td>= Lãi đóng góp</td><td class="n">${c.lai==null?"chưa tính":plcTr(c.lai)}</td><td class="n hint">${plcPc(c.lai,c.dt)}</td></tr></tbody></table>
   ${r&&r.go?`<p><button type="button" class="btn sm" data-plcgo="${r.go}">Mở trang kênh ${esc(n)}</button></p>`:""}</section>`)}
function plcLinePop(f){const A=PLC_A,vn=plcVn(A.ym);
  if(f==="chung")return plcPop(plcGTable(plcChungNhom(A.ym,A),"Chi phí chung · "+vn,"Sổ chi phí, khoản không gắn kênh (gồm khấu hao, phân bổ công cụ dụng cụ)"+(A.tot&&A.tot.chia?` · trong đó đã chia cho kênh theo Quy tắc phân bổ ${plcTr(A.tot.chia)}`:"")+".","so_cp"));
  const S=plcSoCp(A);
  if(f==="sx")return plcPop(plcGTable((S&&S.gd&&S.gd.sx)||{},"Chi phí Sản xuất · "+vn,"Khoản Sổ chi phí gắn Sản xuất.","so_cp"));
  if(f==="cpk"){const o={};PLK.forEach(([k])=>Object.entries(plcCpkNhom(A,S,k)).forEach(([g,v])=>o[g]=(o[g]||0)+v));return plcPop(plcGTable(o,"Chi phí trực tiếp kênh · "+vn,"Khoản Sổ chi phí bổ thẳng về kênh và thưởng cấp đơn.","so_cp"))}
  plcPop(`<section class="card plc-pc"><h2>${esc(PLC_L[f]||f)} · ${vn}</h2><table class="plc-t"><tbody>${PLC_K.filter(([k])=>A.cols[k]).map(([k,n])=>{const c=A.cols[k],v=f==="lg"?(c.gv==null?null:c.lg):c[f];
    return `<tr class="clk" data-plck="${k}"><td>${esc(n)}</td><td class="n">${v==null?"chưa có":plcTr(v)}</td><td class="n hint">${plcPc(v,c.dt)} doanh thu kênh</td></tr>`}).join("")}</tbody></table><p class="hint">Bấm từng kênh để xem chi tiết.</p></section>`)}

function pPLCty(m){
  if(!dhOk()){m.innerHTML=H("Lãi lỗ P&L","")+`<div class="note">Trang này chỉ dành cho CEO và kế toán.</div>`;return}
  if(["q","lq","yr"].includes(PERIOD.k))return plcKy(m);
  dhLoad();const ym=plYmNow(),A=plMonth(ym),pym=plYmAdd(ym,-1),pTo=A.R.partial?(()=>{const e=plYmEnd(pym),d=pym+"-"+A.R.to.slice(8,10);return d<e?d:e})():"",PA=A.R.partial?plMonth(pym,{from:pym+"-01",to:pTo,partial:true}):plMonth(pym),/* tháng đang chạy so cùng số ngày tháng trước (06/11: 6 ngày so cả tháng ra ▼98%) */KH=mtGet(ym),KK=PLC.k,full=!KK;PLC_A=A;
  const T=plcTot(A,KK),P=plcTot(PA,KK);
  if(!T){m.innerHTML=H("Báo cáo lãi lỗ (P&L)",plcVn(ym))+`<p class="hint pad">${A.loading?"Đang tải…":"Tháng này chưa có số kênh nào."}</p>`;return}
  const chot=plcChot(ym);
  const tag=chot?`<span class="plc-tag ok">Đã chốt</span>`:`<span class="plc-tag du">Dự kiến${A.R.partial?" · số đến "+A.R.to.slice(8,10)+"/"+A.R.to.slice(5,7):""} · chốt ngày 10/${plYmAdd(ym,1).slice(5,7)}</span>`;
  const sauP=P&&P.thieu&&P.thieu.length?` <span class="hint">· tháng trước thiếu ${esc(P.thieu.join(", "))}</span>`:"";
  const vs=(a,b,lower)=>PLC.cmp!=="kh"&&T.thieu&&T.thieu.length?`<span class="hint">tháng này còn thiếu ${esc(T.thieu.join(", "))}, chưa so</span>`:PLC.cmp==="kh"?`<span class="hint">kế hoạch chỉ đặt doanh thu</span>`:b==null?`<span class="hint">tháng trước chưa đủ số</span>`:`${plcChg(a,b,lower)} <span class="hint">so ${A.R.partial?"01–"+pTo.slice(8,10)+"/"+pTo.slice(5,7):"tháng trước"}</span>`;
  const khK=KH?(KK?KH[{tts:"tts",spe:"spe",fb:"fb",b2b:"b2b",gc:"gc"}[KK]]:KH.tong):null;
  const vsDt=PLC.cmp==="kh"?(khK?`đạt <b>${plcPc(T.dt,khK,0)}</b> kế hoạch (${plcTr(khK)})`:`<span class="hint">chưa đặt kế hoạch</span>`):vs(T.dt,P&&P.dt)+sauP;
  /* 6 ô. Chị Hoa 29/10: bỏ ô Lãi gộp ở đầu trang (còn dòng trong bảng chi tiết), thay bằng Tổng chi phí. */
  const k6=[["Doanh thu thực",plcTr(T.dt),vsDt,"đ","plc-i-b","dt"],
    ["Tổng chi phí",plcTr(T.cp),T.cp==null?`<span class="hint">chưa có chi phí chung</span>`:`${plcPc(T.cp,T.dt)} doanh thu · `+vs(T.cp,P&&P.cp,true),"₫","plc-i-o","cp"],
    ["Lãi đóng góp",plcTr(T.lai),`${plcPc(T.lai,T.dt)} · `+vs(T.lai,P&&P.lai),"%","plc-i-g","lai"],
    ["Lợi nhuận hoạt động",full?plcTr(T.ln):"—",full?(T.ln==null?`<span class="hint">chưa có chi phí chung</span>`:vs(T.ln,P&&P.ln)):`<span class="hint">chỉ tính cho cả công ty</span>`,"↗","plc-i-g","ln"],
    ["Lợi nhuận sau thuế","—",`<span class="hint">chưa có số thuế, thu chi khác</span>`,"◷","plc-i-x","lnst"],
    ["Biên lợi nhuận HĐ",full?plcPc(T.ln,T.dt):"—",full&&P&&P.ln!=null?`<span class="hint">tháng trước ${plcPc(P.ln,P.dt)}</span>`:`<span class="hint">—</span>`,"◔","plc-i-b","ln"]];
  const kpis=`<div class="plc-kpis">${k6.map(([l,v,s,ic,c,f])=>`<button type="button" class="plc-kpi" data-plcf="${f}"><span class="plc-ic ${c}">${ic}</span><span class="plc-kl">${l}</span><span class="plc-kv">${v}</span><span class="plc-km">${s}</span></button>`).join("")}</div>`;
  /* Bảng kênh: luôn đủ 5 kênh, tỷ trọng trên doanh thu cả công ty. */
  const CT=plcTot(A,""),CP=plcTot(PA,"");
  const kenh=`<div class="tbl"><table class="plc-t"><thead><tr><th>Kênh</th><th class="n">Doanh thu thực</th><th class="n">Lãi gộp</th><th class="n">Lãi đóng góp</th><th class="n">Biên</th><th class="n">So th. trước</th><th class="n">Tỷ trọng</th></tr></thead><tbody>${PLC_K.map(([k,n,cl,ic])=>{const c=A.cols[k],p=PA.cols[k];
      return `<tr class="clk" data-plck="${k}"><td><span class="plc-chn"><span class="plc-lg" style="background:${cl}">${ic}</span>${esc(n)}</span></td>${!c?`<td class="n hint" colspan="6" style="text-align:left">chờ số · ${esc((A.by[k]&&A.by[k].src)||"chờ tải báo cáo")}</td>`:
      `<td class="n">${plcNum(c.dt)}</td><td class="n">${c.gv==null?`<span class="hint">chưa có giá vốn</span>`:plcNum(c.lg)}</td><td class="n"><b>${c.lai==null?"—":plcNum(c.lai)}</b></td><td class="n">${plcPc(c.lai,c.dt)}</td><td class="n">${A.by[k]&&A.by[k].dangDt>0&&A.R.partial?`<span class="hint" title="đơn đang giao chưa thành doanh thu thực, so tháng trước sẽ thấp giả">còn đơn đang giao</span>`:p?plcChg(c.dt,p.dt):`<span class="hint">—</span>`}</td><td class="n">${plcPc(c.dt,CT.dt)}<span class="plc-bar"><i style="width:${CT.dt?Math.max(0,c.dt/CT.dt*100):0}%;background:${cl}"></i></span></td>`}</tr>`+(c&&A.by[k]&&A.by[k].shops||[]).map(x=>{const q=plCol(x),ck=(x.cpk||0)+(x.luong||0);
      /* Nhiều shop 10/12: lãi đóng góp shop đã trừ phần chi phí vận hành, lương của kênh chia theo tỷ lệ doanh thu shop */
      return `<tr class="kvs"><td class="kvs-n" title="${esc(ck?`đã trừ ${plcTr(ck)} chi phí vận hành, lương của kênh (${plcPc(x.w,1)} theo doanh thu shop)`:"")}">${esc(x.n)}${x.gvThieu?` <span class="kvs-w" title="Nhiều mã hàng của shop chưa có giá vốn (chưa quy đổi sang mã kho), lãi đang cao giả">⚠</span>`:""}</td><td class="n">${plcNum(q.dt)}</td><td class="n">${q.lg==null?"—":plcNum(q.lg)}</td><td class="n">${q.lai==null?"—":plcNum(q.lai)}</td><td class="n">${plcPc(q.lai,q.dt)}</td><td class="n">${(()=>{const y=((PA.by[k]||{}).shops||[]).find(z=>z.id===x.id);return y&&y.dt?plcChg(q.dt,y.dt):`<span class="hint">—</span>`})()}</td><td class="n">${plcPc(q.dt,CT.dt)}</td></tr>`}).join("")}).join("")}
    <tr class="plc-tot"><td>Tổng cộng</td><td class="n">${plcNum(CT.dt)}</td><td class="n">${plcNum(CT.lg)}</td><td class="n">${plcNum(CT.lai)}</td><td class="n">${plcPc(CT.lai,CT.dt)}</td><td class="n">${CT.thieu&&CT.thieu.length?`<span class="hint">thiếu kênh, chưa so</span>`:CP?plcChg(CT.dt,CP.dt):"—"}</td><td class="n">100%</td></tr></tbody></table></div>`;
  /* Bảng P&L chi tiết. */
  const PM=PA,ytdMs=[];for(let i=-5;i<=0;i++){const k=plYmAdd(ym,i);if(k.slice(0,4)===ym.slice(0,4))ytdMs.push(k)}
  const MS=ytdMs.map(k=>({k,A:k===ym?A:k===pym?PA:plcOld(k)})).map(o=>({...o,T:plcTot(o.A,KK)}));
  const ytd=f=>{let s=0,ok=false;MS.forEach(o=>{if(o.T&&o.T[f]!=null){s+=o.T[f];ok=true}});return ok?s:null};
  const khC="";
  const row=(f,l,cls,o={})=>{const v=o.v!==undefined?o.v:T[f],pv=P&&!(T.thieu&&T.thieu.length)?(P[f]!==undefined?P[f]:null):null,sg=o.neg?-1:1,show=x=>x==null?null:sg*x,N=o.neg?(x=>x==null?`<span class="hint">—</span>`:plcM(x)):plcNum,yv=o.noYtd?null:ytd(f),dd=v==null||pv==null?null:(v-pv)*sg;
    const kh=f==="dt"&&khK?`${plcM(khK)} <span class="hint">· đạt ${plcPc(T.dt,khK,0)}</span>`:khC;
    return `<tr class="${cls||""}${o.g?" plc-tg"+(PLC.open[o.g]?" open":""):""}" ${o.g?`data-plcg="${o.g}"`:""}><td>${o.g?`<span class="plc-ar">▶</span>`:""}${l}</td>${o.na?`<td class="n"><span class="hint"><i>${o.na}</i></span></td><td></td><td></td><td></td><td></td>`:
      `<td class="n${o.ck?" plc-ck":""}" ${o.ck?`data-plcl="${o.ck}"`:""}>${N(show(v))}</td><td class="n hint">${plcPc(v,T.dt)}</td><td class="n">${pv==null?`<span class="hint">—</span>`:N(show(pv))}</td><td class="n">${dd==null?`<span class="hint">—</span>`:`<span class="${dd>=0?"plc-up":"plc-dn"}">${dd>=0?"+":""}${plcM(dd)}</span>`}</td><td class="n">${yv==null?`<span class="hint">—</span>`:N(show(yv))}</td>`}<td class="n">${kh}</td></tr>`};
  const sub=(g,items)=>items.map(x=>`<tr class="plc-ex" data-plcp="${g}" ${PLC.open[g]?"":"hidden"}><td>${esc(x.n)}</td><td class="n">${x.v==null?`<span class="hint">chưa có</span>`:plcM(x.v)}</td><td class="n hint" title="${x.pdt||""}">${x.pd||""}</td><td class="n">${x.pv==null?`<span class="hint">—</span>`:plcM(x.pv)}</td><td></td><td></td><td></td></tr>`).join("");
  const per=f=>PLC_K.filter(([k])=>A.cols[k]&&(!KK||KK===k)).map(([k,n])=>{const c=A.cols[k],p=PM.cols[k];return {n,v:c[f],pv:p?p[f]:null,pd:plcPc(c[f],c.dt),pdt:"% doanh thu của kênh"}});
  const grp=(o,po)=>Object.entries(o||{}).filter(([,v])=>v).sort((a,b)=>b[1]-a[1]).map(([g,v])=>({n:plcGTen(g),v,pv:po&&po[g]!=null?po[g]:null,pd:plcPc(v,T.dt)}));
  const S=plcSoCp(A),SP=plcSoCp(PA);
  let rows=row("dt","Doanh thu thực","plc-key",{ck:"dt"})+row("gv","Giá vốn hàng bán","plc-sub",{neg:1,ck:"gv",g:"gv"})+sub("gv",per("gv"));
  if(T.ngv)rows+=row("ngv",`Hàng chưa có giá vốn <span class="hint">(không tính lãi)</span>`,"plc-sub",{neg:1,g:"ngv"})+sub("ngv",per("ngv").filter(x=>x.v));
  rows+=row("lg","Lãi gộp","plc-key",{ck:"lg"})
    +row("phi","Phí sàn, vận chuyển, thuế","plc-sub",{neg:1,g:"phi",ck:"phi"})+sub("phi",per("phi"))
    +row("ads","Quảng cáo","plc-sub",{neg:1,g:"ads",ck:"ads"})+sub("ads",per("ads"))
    +row("cpk","Chi phí trực tiếp kênh","plc-sub",{neg:1,g:"cpk",ck:"cpk"})+sub("cpk",per("cpk").filter(x=>x.v))
    +row("luong","Lương làm riêng cho kênh","plc-sub",T.luong?{neg:1,g:"luong"}:{na:"chưa chốt"})+(T.luong?sub("luong",per("luong").filter(x=>x.v)):"")
    +row("lai","Lãi đóng góp","plc-tot",{ck:"lai"});
  if(full)rows+=row("chung",`Chi phí chung <span class="hint">(gồm khấu hao)</span>`,"plc-sub",T.chung==null?{na:"chưa có số"}:{neg:1,g:"chung",ck:"chung"})+(T.chung==null?"":sub("chung",grp(plcChungNhom(ym,A),PA.chung!=null?plcChungNhom(pym,PA):null)))
    +row("sx","Chi phí Sản xuất","plc-sub",{neg:1,g:"sx",ck:"sx"})+sub("sx",grp(S&&S.gd&&S.gd.sx,SP&&SP.gd&&SP.gd.sx))
    +row("ln","Lợi nhuận hoạt động","plc-tot",T.ln==null?{na:"chưa có chi phí chung"}:{ck:"chung"})
    +row("khac","Thu nhập, chi phí khác","plc-sub",{na:"chưa có"})+row("lntt","Lợi nhuận trước thuế","plc-key",{na:"chưa có số"})
    +row("thue","Thuế TNDN","plc-sub",{na:"chưa có số"})+row("lnst","Lợi nhuận sau thuế","plc-tot",{na:"chưa có số"});
  else rows+=`<tr><td colspan="7" class="hint">Chi phí chung, Sản xuất và lợi nhuận hoạt động chỉ tính cho cả công ty (chưa chia cho kênh).</td></tr>`;
  const ytdTip=MS.filter(o=>o.T&&o.T.thieu&&o.T.thieu.length).map(o=>plcVn(o.k)+" thiếu "+o.T.thieu.join(", ")).join("; ");
  const pl=`<div class="tbl"><table class="plc-t plc-pl${P&&!(T.thieu&&T.thieu.length)?"":" no-p"}${KH||khK?"":" no-kh"}"><thead><tr><th>Chỉ tiêu</th><th class="n">${plcVn(ym)}</th><th class="n">% DT</th><th class="n">${plcVn(pym)}</th><th class="n">Chênh lệch</th><th class="n" title="${esc("Cộng "+MS.map(o=>plcVn(o.k)).join(", ")+(ytdTip?". "+ytdTip:""))}">Lũy kế năm*</th><th class="n">Kế hoạch</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  /* Xu hướng 6 tháng (bỏ các tháng đầu chưa có số). */
  const TR=[];for(let i=-5;i<=0;i++){const k=plYmAdd(ym,i),o=MS.find(x=>x.k===k),a=o?o.A:(k===pym?PA:plcOld(k));TR.push({k,A:a,T:o?o.T:plcTot(a,KK)})}
  /* Bỏ các tháng đầu web chưa có số (thiếu từ 3 kênh trở lên, hoặc doanh thu chưa tới 5% tháng cao nhất). */
  {const mxd=Math.max(0,...TR.map(o=>o.T?o.T.dt:0));while(TR.length>1&&!(TR[0].T&&TR[0].T.dt&&(TR[0].T.thieu||[]).length<3&&TR[0].T.dt>=mxd*.05))TR.shift()}
  const plcNg=n=>({"TikTok Shop":"TikTok","Kênh phân phối":"Phân phối","Kênh OEM":"OEM"})[n]||n;
  const trNote=TR.filter(o=>o.T&&(o.T.thieu||[]).length).map(o=>"T"+o.k.slice(5)+" thiếu "+o.T.thieu.map(plcNg).join(", ")).join(" · ");
  const trend=(()=>{const W=460,Hh=170,pl=40,pb=24,pt=12,mx=Math.max(1,...TR.map(o=>o.T?o.T.dt:0))*1.1,n=TR.length,x=i=>n<2?W/2:pl+20+i*(W-pl-50)/(n-1),y=v=>pt+(Hh-pt-pb)*(1-v/mx);let s=`<svg viewBox="0 0 ${W} ${Hh}" width="100%" class="plc-svg">`;
    for(let i=0;i<=4;i++){const v=mx*i/4;s+=`<line x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#eef1f6"/><text x="${pl-4}" y="${y(v)+3}" font-size="9" text-anchor="end" fill="#8a93a8">${Math.round(v/1e6).toLocaleString("vi-VN")}</text>`}
    const thieu=o=>(o.T&&o.T.thieu)||[];
    TR.forEach((o,i)=>{const th=thieu(o);s+=`<text x="${x(i)}" y="${Hh-pb+14}" font-size="10" text-anchor="middle" fill="#16213a">T${o.k.slice(5)}</text>${th.length||(o.k===ym&&!chot)?`<text x="${th.length?x(i)+14:x(i)-15}" y="${Hh-pb+14}" font-size="9" text-anchor="${th.length?"start":"end"}" fill="#c2810f">${th.length?"*":"dự kiến"}</text>`:""}`});
    [["dt","#1d3266"],["lai","#22b07d"],["ln","#3b6fd8"]].forEach(([f,c])=>{const pts=TR.map((o,i)=>o.T&&o.T[f]!=null?[x(i),y(o.T[f]),o]:null);
      for(let i=1;i<pts.length;i++)if(pts[i]&&pts[i-1])s+=`<line x1="${pts[i-1][0]}" y1="${pts[i-1][1]}" x2="${pts[i][0]}" y2="${pts[i][1]}" stroke="${c}" stroke-width="2" ${thieu(pts[i][2]).length||thieu(pts[i-1][2]).length?`stroke-dasharray="4 3"`:""}/>`;
      pts.forEach(p=>{if(p)s+=`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#fff" stroke="${c}" stroke-width="2"><title>${plcTr(p[2].T[f])}</title></circle>`})});
    return s+`</svg>`})();
  /* Cơ cấu chi phí và top chi phí. */
  const CC=[["Giá vốn",T.gv||0,"#3b6fd8","gv"],["Quảng cáo",T.ads||0,"#f29a2e","ads"],["Phí sàn, ship",T.phi||0,"#22b07d","phi"],["Chi phí chung",full?T.chung||0:0,"#9b7be0","chung"],["Chi phí khác",(T.cpk||0)+(T.luong||0)+(full?T.sx||0:0),"#b7bfcf","cpk"]],cpT=CC.reduce((a,c)=>a+Math.max(0,c[1]),0);
  const donut=(()=>{let a=-Math.PI/2,s=`<svg viewBox="0 0 120 120" width="150" style="flex:none">`;CC.forEach(([,v,c])=>{if(v<=0||!cpT)return;const b=a+v/cpT*Math.PI*2-1e-6,r=50,ri=34,p=(g,R)=>[60+R*Math.cos(g),60+R*Math.sin(g)],L=b-a>Math.PI?1:0,[x1,y1]=p(a,r),[x2,y2]=p(b,r),[x3,y3]=p(b,ri),[x4,y4]=p(a,ri);
    s+=`<path d="M${x1} ${y1}A${r} ${r} 0 ${L} 1 ${x2} ${y2}L${x3} ${y3}A${ri} ${ri} 0 ${L} 0 ${x4} ${y4}Z" fill="${c}"/>`;a=b});
    return s+`<text x="60" y="54" font-size="8" text-anchor="middle" fill="#6b7590">Tổng chi phí</text><text x="60" y="67" font-size="12" font-weight="800" text-anchor="middle" fill="#16213a">${plcM(cpT,0)}tr</text><text x="60" y="78" font-size="8" text-anchor="middle" fill="#6b7590">${plcPc(cpT,T.dt)} DT</text></svg>`})();
  const TP=[];PLC_K.forEach(([k,n])=>{const c=A.cols[k];if(!c||(KK&&KK!==k))return;[["ads","Quảng cáo","#f29a2e"],["phi","Phí sàn, ship","#22b07d"],["gv","Giá vốn","#3b6fd8"]].forEach(([f,l,cl])=>{if(c[f]>0)TP.push([`${l} ${n.replace("Kênh ","")}`,c[f],cl,`data-plck="${k}"`])})});
  if(full&&T.chung)Object.entries(plcChungNhom(ym,A)).forEach(([g,v])=>{if(v>0)TP.push([plcGTen(g),v,"#9b7be0",`data-plcl="chung"`])});
  TP.sort((a,b)=>b[1]-a[1]);const top=TP.slice(0,6),tmx=top[0]?top[0][1]:1;
  /* Cảnh báo & ghi chú. */
  const W=[];
  if(full&&T.thieu.length)W.push(["red",`${T.thieu.join(", ")} chưa có số`,"Chưa tải báo cáo nên doanh thu, chi phí kênh này chưa vào P&L.",`data-plck="${(PLC_K.find(x=>x[1]===T.thieu[0])||["tts"])[0]}"`]);
  if(!T.luong)W.push(["red","Chưa trừ lương nhân viên","Bảng lương tháng chưa chốt, lợi nhuận đang cao hơn thực tế.",""]);
  if(full&&T.chung!=null&&P&&P.chung&&T.chung<P.chung*.3)W.push(["amb",`Chi phí chung mới có ${plcTr(T.chung)}`,`Sổ chi phí tháng này chưa ghi đủ (tháng trước ${plcTr(P.chung)}).`,`data-plcl="chung"`]);
  if(full&&T.chung==null)W.push(["amb","Chưa có chi phí chung","Sổ chi phí tháng này chưa có khoản chi chung nên chưa ra lợi nhuận hoạt động.",""]);
  if(T.chuaTinh)W.push(["amb",`${plcTr(T.chuaTinh)} doanh thu chưa có giá vốn`,"Để riêng, không tính lãi. Cần kế toán điền giá vốn các mã này.",`data-plcl="ngvw"`]);
  PLC_K.forEach(([k,n])=>{const c=A.cols[k],qcMax=adsTranKenh(k);if(c&&c.dt&&adsSo(k,c.ads)/(c.qb||c.dt)>qcMax&&(!KK||KK===k))W.push(["blu",`Quảng cáo ${n} ${plcPc(adsSo(k,c.ads),c.qb||c.dt,0)} doanh thu${c.qb&&c.qb!==c.dt?" dự kiến":""}`,`Vượt ngưỡng ${Math.round(qcMax*100)}%${adsThue(k)}. Lãi đóng góp kênh còn ${plcPc(c.lai,c.dt)}.`,`data-plck="${k}"`])});
  if(A.tot&&A.tot.tam)W.push(["blu","Có phần doanh thu tạm tính","Ngày chưa có báo cáo sàn, số sẽ chốt khi tải báo cáo tháng.",""]);
  const sel=(id,opts,v)=>`<select id="${id}">${opts.map(([k,t])=>`<option value="${k}" ${k===v?"selected":""}>${t}</option>`).join("")}</select>`;
  m.innerHTML=`<div class="plc">
   <div class="plc-head"><h1>Báo cáo lãi lỗ (P&L)</h1>${tag}
   <div class="plc-filt"><div><label>So sánh với</label>${sel("plcCmp",[["prev","Tháng trước"],["kh","Kế hoạch"]],PLC.cmp)}</div>
    <div><label>Kênh bán</label>${sel("plcK",[["","Tất cả kênh"]].concat(PLC_K.map(([k,n])=>[k,n])),KK)}</div></div></div>
   ${kpis}
   <section class="card plc-kfull"><div class="plc-ch"><h2>Hiệu quả kinh doanh theo kênh</h2><span class="hint">bấm từng kênh để xem chi tiết</span></div>${kenh}</section>
   <div class="plc-grid plc-g2"><section class="card"><div class="plc-ch"><h2>Bảng P&L chi tiết</h2><span class="hint">triệu đồng</span><a class="plc-all">${Object.values(PLC.open).some(Boolean)?"Thu gọn":"Mở hết"}</a></div>${pl}
     <p class="hint plc-foot">Lãi đóng góp = lãi gộp − phí sàn, vận chuyển, thuế − quảng cáo − chi phí Sổ chi phí bổ thẳng về kênh − lương làm riêng cho kênh. Lợi nhuận hoạt động = lãi đóng góp − chi phí chung − chi phí Sản xuất. Hàng chưa có giá vốn để riêng, không tính lãi.${A.pb&&A.pb.loi&&A.pb.loi.length?" Chưa chia được: "+esc(A.pb.loi.join("; "))+".":""}</p></section>
    <div class="plc-col">
     <section class="card"><div class="plc-ch"><h2>Cơ cấu chi phí</h2><span class="hint">% doanh thu · bấm để xem chi tiết</span></div><div class="plc-dn">${donut}<div class="plc-dl">${CC.map(([l,v,c,f])=>`<div data-plcl="${f}"><i style="background:${c}"></i>${l}<b>${plcPc(v,T.dt)}</b><span class="hint">${plcTr(v)}</span></div>`).join("")}</div></div></section>
     <section class="card plc-warn"><div class="plc-ch"><h2>Cảnh báo & đề xuất</h2></div><div class="plc-warns">${W.map(([c,b,s,at])=>`<div class="plc-w ${c}" ${at}><b>${c==="blu"?"ⓘ":"⚠"} ${esc(b)}</b><span>${esc(s)}</span>${at?`<u>Xem chi tiết ›</u>`:""}</div>`).join("")||`<span class="hint">Không có cảnh báo.</span>`}</div></section>
    </div></div></div>`;
  /* Gắn sự kiện */
  const $m=s=>m.querySelector(s);
  $m("#plcCmp").onchange=e=>{PLC.cmp=e.target.value;renderMain()};$m("#plcK").onchange=e=>{PLC.k=e.target.value;renderMain()};
  m.querySelectorAll("[data-plck]").forEach(e=>e.onclick=()=>plcKenhPop(e.dataset.plck));
  m.querySelectorAll("[data-plcl]").forEach(e=>e.onclick=()=>{const f=e.dataset.plcl;if(f==="ngvw")return plcPop(`<section class="card plc-pc"><h2>Doanh thu chưa có giá vốn · ${plcVn(ym)}</h2><table class="plc-t"><tbody>${PLC_K.filter(([k])=>A.cols[k]&&(A.cols[k].ngv||A.cols[k].gv==null)).map(([k,n])=>`<tr class="clk" data-plck="${k}"><td>${esc(n)}</td><td class="n">${plcTr(A.cols[k].gv==null?A.cols[k].dt:A.cols[k].ngv)}</td></tr>`).join("")}</tbody></table><p class="hint">Bấm từng kênh để xem nguồn số. Giá vốn điền ở Lãi lỗ › Giá thành & định mức.</p></section>`);plcLinePop(f)});
  m.querySelectorAll(".plc-kpi").forEach(e=>e.onclick=()=>{const f=e.dataset.plcf;
    if(f==="lnst")return plcPop(`<section class="card plc-pc"><h2>Lợi nhuận sau thuế</h2><p>Lợi nhuận sau thuế = lợi nhuận hoạt động + thu nhập khác − chi phí khác (bồi thường sàn, lãi vay…) − thuế thu nhập doanh nghiệp.</p><p class="hint">Web chưa có chỗ nhập thu nhập, chi phí khác và thuế TNDN nên chưa ra số. Khi có chỗ nhập thì ô này tự có số.</p></section>`);
    if(f==="cp")return plcPop(`<section class="card plc-pc"><h2>Tổng chi phí · ${plcVn(ym)}</h2><table class="plc-t"><tbody>${[["gv","Giá vốn hàng bán"],["ads","Quảng cáo"],["phi","Phí sàn, vận chuyển, thuế"],["cpk","Chi phí trực tiếp kênh"],["luong","Lương làm riêng cho kênh"]].concat(full?[["chung","Chi phí chung"],["sx","Chi phí Sản xuất"]]:[]).map(([k,l])=>[k,l,T[k]||0]).sort((a,b)=>b[2]-a[2]).map(([k,l,v])=>`<tr class="clk" data-plcl="${k}"><td>${l}</td><td class="n">${plcTr(v)}</td><td class="n hint">${plcPc(v,T.dt)} doanh thu</td></tr>`).join("")}<tr class="plc-tot"><td>Tổng</td><td class="n">${plcTr(T.cp)}</td><td class="n hint">${plcPc(T.cp,T.dt)}</td></tr></tbody></table><p class="hint">Bấm từng dòng để xem chi tiết.</p></section>`);
    plcLinePop(f==="ln"?"chung":f)});
  m.querySelectorAll(".plc-ck").forEach(td=>td.onclick=e=>{e.stopPropagation();plcLinePop(td.dataset.plcl)});
  const tg=(g,on)=>{PLC.open[g]=on;const r=m.querySelector(`tr[data-plcg="${g}"]`);if(r)r.classList.toggle("open",on);m.querySelectorAll(`tr[data-plcp="${g}"]`).forEach(s=>s.hidden=!on)};
  m.querySelectorAll("tr.plc-tg").forEach(r=>r.querySelector("td").onclick=()=>tg(r.dataset.plcg,!PLC.open[r.dataset.plcg]));
  $m(".plc-all").onclick=e=>{const on=e.target.textContent==="Mở hết";m.querySelectorAll("tr.plc-tg").forEach(r=>tg(r.dataset.plcg,on));e.target.textContent=on?"Thu gọn":"Mở hết"};
}
/* =====================================================================
   XEM THEO QUÝ / NĂM (chị Hoa 11/12, demo-lai-lo-ca-nam.html). Ô thời gian Quý này, Quý trước, Năm nay → cột từng tháng, cột cộng quý, cả năm.
   Số từng tháng = đúng số trang tháng (plMonth, plcTot). Bấm ô số → danh sách phiếu / nguồn cộng ra đúng số ô.
   ===================================================================== */
const plcChot=ym=>{const t=iso(new Date()),pv=plYmAdd(t.slice(0,7),-1);return ym<pv||(ym===pv&&+t.slice(8,10)>=10)};
const plcT=ym=>"T"+(+ym.slice(5,7));
const plcLo=g=>typeof scG==="function"?scG(g).lo:"";
/* Lương của tháng: bảng lương đã chốt (dtPB) hoặc dòng Sổ chi phí ghi từ bảng lương (G07/G08, nguồn "bangluong", ví dụ ghi tạm BL-TAM). */
function plcLuong(ym,A){const L=A.pb,o=x=>Object.values(x||{}).reduce((a,b)=>a+(+b||0),0),bang=L?o(L.luong)+(+L.luongChung||0):0;
  const so=(((D().fin||{}).nkc)||[]).filter(x=>String(x.d||"").slice(0,7)===ym&&["G07","G08"].includes(x.g)&&x.src==="bangluong");
  return {co:bang>0||so.length>0,bang,so,t:bang+so.reduce((a,x)=>a+(+x.t||0),0)}}
/* Một ô = danh sách dòng {d,ct,dg,t} cộng đúng số trong ô (phần lệch ghi một dòng riêng). */
function plcPhieu(f,os){const L=[],add=(x,o)=>{if(+x.t)L.push({d:x.d||"",ym:o.ym,ct:x.ct||"",dg:x.dg||"",t:+x.t})};
  const [ff,sub]=f.split(":");
  os.forEach(o=>{const A=o.A,R=A.R,T=o.T,rest=(want,lb)=>{const d=want-L.filter(x=>x.ym===o.ym).reduce((a,x)=>a+x.t,0);if(Math.abs(d)>=1000)add({dg:lb,t:d},o)};
    if(["dt","gv","ngv","phi","ads"].includes(ff)){PLC_K.forEach(([k,n])=>{if(sub&&k!==sub)return;const c=A.cols[k],by=A.by[k]||{};if(!c||c[ff]==null)return;
        const sh=(by.shops||[]).length>1?by.shops:[];let s=0;sh.forEach(x=>{const q=plCol(x);if(q&&q[ff]){add({dg:n+" · "+x.n,t:q[ff]},o);s+=q[ff]}});
        if(Math.abs(c[ff]-s)>=1000)add({dg:n+(sh.length?" · phần chưa chia shop":"")+" · "+tqSrcNgan(c.src),t:c[ff]-s},o)});return}
    if(ff==="cpk"||ff==="sx"){const nkc=typeof dtSoCpNkc==="function"?dtSoCpNkc(R.from,R.to)||[]:[];
      nkc.forEach(x=>{const r=dtNkcKenh([x],R.from,R.to,plcLo),ks=ff==="sx"?["sx"]:PLK.map(([k])=>k);if(ks.some(k=>r.n[k]))add({d:x.d,ct:x.ct||(x.src==="vc"?"Phiếu vận chuyển":""),dg:(typeof scG==="function"?scG(x.g).n:x.g)+(x.dg?" · "+x.dg:"")+(ff==="cpk"?" · "+x.k:""),t:x.t},o)});
      rest(ff==="sx"?T.sx||0:T.cpk||0,ff==="sx"?"Khác":plcGTen("TCD")+" và khoản khác của kênh");return}
    if(ff==="chung"){plcChungPhieu(o.ym,A).filter(x=>!sub||x.g===sub).forEach(x=>add({...x,dg:(sub?"":plcGTen(x.g)+" · ")+x.dg},o));return}
    if(ff==="luong"){const g=o.lg;g.so.forEach(x=>add({d:x.d,ct:x.ct,dg:x.dg,t:x.t},o));if(g.bang)add({dg:"Bảng lương đã chốt",t:g.bang},o)}});
  return L.sort((a,b)=>(a.ym+a.d).localeCompare(b.ym+b.d))}
function plcPhieuPop(title,L,v){const t=L.reduce((a,x)=>a+x.t,0);
  plcPop(`<section class="card plc-pc plc-phieu"><h2>${esc(title)}</h2><table class="plc-t"><thead><tr><th>Ngày</th><th>Số CT</th><th>Diễn giải</th><th class="n">Số tiền (đ)</th></tr></thead><tbody>${L.map(x=>`<tr><td>${x.d?vnd(x.d.slice(0,10)):plcVn(x.ym)}</td><td>${esc(x.ct)}</td><td>${esc(x.dg)}</td><td class="n">${nf(Math.round(x.t))}</td></tr>`).join("")||`<tr><td colspan="4" class="hint">Không có phiếu nào.</td></tr>`}
   <tr class="plc-tot"><td colspan="3">Cộng ${L.length} dòng</td><td class="n">${nf(Math.round(t))}</td></tr></tbody></table><p class="hint">= ${plcM(t)} triệu${v!=null&&Math.abs(t-v)>=1000?` · lệch ô ${plcM(t-v)}`:""}</p></section>`)}
function plcKy(m){
  dhLoad();const now=iso(new Date()).slice(0,7),y=PERIOD.from.slice(0,4),end=PERIOD.to.slice(0,7)<now?PERIOD.to.slice(0,7):now,yr=PERIOD.k==="yr";
  /* tháng từ đầu năm tới cuối kỳ (để cộng dồn), tháng trong kỳ */
  const ALL=[];for(let ym=y+"-01";ym<=end;ym=plYmAdd(ym,1)){const A=plMonth(ym);ALL.push({ym,A,T:plcTot(A,""),chot:plcChot(ym)})}
  const mxd=Math.max(0,...ALL.map(o=>o.T?o.T.dt:0));ALL.forEach(o=>{o.co=!!(o.T&&o.T.dt&&(o.T.thieu||[]).length<3&&o.T.dt>=mxd*.05&&(o.ym===now||o.T.chung!=null||!(o.T.thieu||[]).length));/* tháng đã qua mà thiếu kênh và chưa có chi phí chung (T7, T8) coi như chưa có số */o.lg=plcLuong(o.ym,o.A)});
  let cd=0;ALL.forEach(o=>{if(o.co&&o.T.ln!=null){cd+=o.T.ln;o.cd=cd}else o.cd=null});
  const MS=ALL.filter(o=>o.ym>=PERIOD.from.slice(0,7));
  if(!MS.length){m.innerHTML=H("Báo cáo lãi lỗ (P&L)",esc(pLabel()))+`<p class="hint pad">Kỳ này chưa tới.</p>`;return}
  /* cột: các tháng đầu chưa có số gộp một cột; năm thì thêm cột từng quý sau tháng cuối của quý; cuối cùng cột cộng */
  const C=[];let i=0;const lead=[];while(i<MS.length&&!MS[i].co)lead.push(MS[i++]);
  if(lead.length)C.push({h:plcT(lead[0].ym)+(lead.length>1?"–"+plcT(lead[lead.length-1].ym):""),ms:[],gap:1});
  const coIn=a=>a.filter(o=>o.co);
  MS.slice(i).forEach((o,j,arr)=>{C.push(o.co?{h:plcT(o.ym),ms:[o],one:o}:{h:plcT(o.ym),ms:[],gap:1});
    const q=Math.ceil(+o.ym.slice(5)/3),nx=arr[j+1];if(yr&&(!nx||Math.ceil(+nx.ym.slice(5)/3)!==q))C.push({h:"Quý "+q,ms:coIn(MS.filter(x=>Math.ceil(+x.ym.slice(5)/3)===q)),q:1})});
  if(MS.length>1)C.push({h:yr?"Cả năm":"Cộng quý",ms:coIn(MS),y:1});
  const CO=coIn(MS),cc=c=>c.q?"qc":c.y?"yc":"";
  const val=(c,f)=>{if(c.gap)return null;const v=c.ms.map(f).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0):null};
  const head=`<tr><th>Chỉ tiêu</th>${C.map(c=>{const o=c.one;const tag=c.gap?`<span class="plc-tag chua">chưa có số</span>`:o?(o.chot?`<span class="plc-tag ok">Đã chốt</span>`:`<span class="plc-tag du">Dự kiến${o.A.R.partial?" · đến "+o.A.R.to.slice(8,10)+"/"+o.A.R.to.slice(5,7):""}</span>`):"";return `<th class="n ${cc(c)}">${c.h}${tag}</th>`}).join("")}</tr>`;
  /* một dòng: f(o) → số; o.neg: hiện dấu trừ; o.ck: mã ô bấm ra phiếu; o.na(o): chữ thay số khi cột 1 tháng; o.miss: ô tô cam */
  const row=(l,f,cls,op={})=>`<tr class="${cls||""}${op.g?" plc-tg"+(PLC.open[op.g]?" open":""):""}" ${op.g?`data-plcg="${op.g}"`:""} ${op.p?`data-plcp="${op.p}" ${PLC.open[op.p]?"":"hidden"}`:""}><td>${op.g?`<span class="plc-ar">▶</span>`:""}${l}</td>${C.map((c,ci)=>{const k=cc(c);
    if(c.one&&op.miss){const t=op.miss(c.one);if(t)return `<td class="n ${k} plc-miss">${t}</td>`}
    if(c.one&&op.na){const t=op.na(c.one);if(t)return `<td class="n ${k}"><span class="plc-na">${t}</span></td>`}
    const v=val(c,f),ck=op.ck&&v?` data-plcc="${op.ck}" data-ci="${ci}"`:"";return `<td class="n ${k}${ck?" plc-ck":""}"${ck}>${v==null?`<span class="hint">—</span>`:op.neg?plcM(-v):plcNum(v)}</td>`}).join("")}</tr>`;
  const pct=(l,fa)=>`<tr class="plc-pct"><td>${l}</td>${C.map(c=>`<td class="n ${cc(c)}">${c.gap?"":plcPc(val(c,fa),val(c,o=>fa(o)==null?null:o.T.dt))}</td>`).join("")}</tr>`;
  const t=f=>o=>o.T[f]==null?null:o.T[f];
  let b=row("Doanh thu thực",t("dt"),"plc-key",{g:"dt",ck:"dt"});
  PLC_K.forEach(([k,n])=>b+=row(n,o=>o.A.cols[k]?o.A.cols[k].dt:null,"plc-ex",{p:"dt",ck:"dt:"+k,miss:o=>o.A.cols[k]?null:"chờ tải báo cáo"}));
  b+=row("Giá vốn hàng bán",t("gv"),"plc-sub",{neg:1,ck:"gv"});
  if(CO.some(o=>o.T.ngv))b+=row(`Hàng chưa có giá vốn <span class="hint">(không tính lãi)</span>`,t("ngv"),"plc-sub",{neg:1,ck:"ngv"});
  b+=row("Lãi gộp",t("lg"),"plc-key")+pct("% lãi gộp trên doanh thu",t("lg"))
    +row("Phí sàn, vận chuyển, thuế",t("phi"),"plc-sub",{neg:1,ck:"phi"})+row("Quảng cáo",t("ads"),"plc-sub",{neg:1,ck:"ads"})+row("Chi phí trực tiếp kênh",t("cpk"),"plc-sub",{neg:1,ck:"cpk"})
    +row("Lương",o=>o.T.luong||null,"plc-sub",{neg:1,miss:o=>o.lg.co?null:"chưa có lương",na:o=>o.T.luong?null:`<span class="plc-ck" data-plcc="luong" data-ci="${C.findIndex(c=>c.one===o)}">đã có ${plcTr(o.lg.t)}, đã chia vào các dòng chi phí</span>`})
    +row("Lãi đóng góp",t("lai"),"plc-tot");
  b+=row(`Chi phí chung <span class="hint">(gồm khấu hao)</span>`,t("chung"),"plc-sub",{g:"chung",neg:1,ck:"chung",na:o=>o.T.chung==null?"chưa có số":null});
  const gs={};CO.forEach(o=>{if(o.T.chung!=null){o.cg=plcChungNhom(o.ym,o.A);Object.entries(o.cg).forEach(([g,v])=>gs[g]=(gs[g]||0)+v)}});
  Object.keys(gs).sort((a,b2)=>gs[b2]-gs[a]).forEach(g=>b+=row(esc(plcGTen(g)),o=>o.cg?o.cg[g]||0:null,"plc-ex",{p:"chung",neg:1,ck:"chung:"+g}));
  b+=row("Chi phí Sản xuất",t("sx"),"plc-sub",{neg:1,ck:"sx"})
    +row("Lợi nhuận hoạt động",t("ln"),"plc-tot",{na:o=>o.T.ln==null?"chưa có chi phí chung":null})+pct("% lợi nhuận trên doanh thu",t("ln"));
  [["Thu nhập, chi phí khác","plc-sub","chưa có"],["Lợi nhuận trước thuế","plc-key","chưa có số"],["Thuế TNDN","plc-sub","chưa có số"],["Lợi nhuận sau thuế","plc-tot","chưa có số"]].forEach(([l,cl,na])=>b+=row(l,()=>null,cl,{na:()=>na}));
  b+=`<tr class="plc-tot"><td>Lợi nhuận hoạt động cộng dồn từ đầu năm</td>${C.map(c=>{const o=c.ms.filter(x=>x.cd!=null).pop();return `<td class="n ${cc(c)}">${o?plcNum(o.cd):`<span class="hint">—</span>`}</td>`}).join("")}</tr>`;
  const tbl=`<div class="tbl plc-ky"><table class="plc-t"><thead>${head}</thead><tbody>${b}</tbody></table></div>`;
  /* 6 ô cộng cả kỳ */
  const S=f=>{const v=CO.map(o=>o.T[f]).filter(x=>x!=null);return v.length?v.reduce((a,c)=>a+c,0):null},dtOf=f=>CO.filter(o=>o.T[f]!=null).reduce((a,o)=>a+o.T.dt,0);
  const thieuF=f=>CO.filter(o=>o.T[f]==null).map(o=>plcT(o.ym)),noLg=CO.filter(o=>!o.lg.co).map(o=>plcT(o.ym));
  const rg=CO.length?plcT(CO[0].ym)+(CO.length>1?"–"+plcT(CO[CO.length-1].ym):""):"";
  const k6=[["Doanh thu thực",plcTr(S("dt")),rg],["Tổng chi phí",plcTr(S("cp")),`${plcPc(S("cp"),dtOf("cp"))} doanh thu${thieuF("cp").length?" · chưa tính "+thieuF("cp").join(", "):""}`],
    ["Lãi đóng góp",plcTr(S("lai")),plcPc(S("lai"),S("dt"))],["Lợi nhuận hoạt động",plcTr(S("ln")),`${plcPc(S("ln"),dtOf("ln"))}${noLg.length?" · chưa có lương "+noLg.join(", "):""}`],
    ["Lợi nhuận sau thuế","—","chưa có số thuế, thu chi khác"],["Biên lợi nhuận HĐ",plcPc(S("ln"),dtOf("ln")),thieuF("ln").length?"chưa tính "+thieuF("ln").join(", "):""]];
  const kpis=`<div class="plc-kpis">${k6.map(([l,v,s])=>`<div class="plc-kpi plc-kpi-st"><span class="plc-kl">${l}</span><span class="plc-kv">${v}</span><span class="plc-km">${esc(s)}</span></div>`).join("")}</div>`;
  /* Cần xử lý trước khi chốt số */
  const W=[];if(lead.length)W.push([C[0].h,"Chưa có số trên web",""]);
  MS.slice(i).forEach((o,j)=>{const mt=plcT(o.ym);if(!o.co){W.push([mt,"Chưa có số trên web",""]);return}
    if((o.T.thieu||[]).length){const k=(PLC_K.find(x=>x[1]===o.T.thieu[0])||[])[0],go=k&&o.A.by[k]&&o.A.by[k].go;W.push([mt,o.T.thieu.join(", ")+" chưa có số",go?`${go}|${o.ym}|Mở trang kênh`:""])}
    if(!o.lg.co)W.push([mt,"Chưa có lương, lợi nhuận đang cao hơn thực tế",`so_cp|${o.ym}|Mở Sổ chi phí`]);
    const pv=ALL.filter(x=>x.ym<o.ym&&x.co&&x.T.chung).slice(-2);
    if(o.T.chung==null)W.push([mt,"Chưa có chi phí chung",`so_cp|${o.ym}|Mở Sổ chi phí`]);
    else if(pv.length&&o.T.chung<pv[pv.length-1].T.chung*.3)W.push([mt,`Chi phí chung mới ${plcTr(o.T.chung)} (${pv.map(x=>plcT(x.ym)+" "+plcTr(x.T.chung)).join(", ")}), Sổ chi phí chưa nhập đủ`,`so_cp|${o.ym}|Mở Sổ chi phí`])});
  const todo=`<section class="card plc-todo"><div class="plc-ch"><h2>Cần xử lý trước khi chốt số</h2></div>${W.map(([mt,s,go])=>`<div><b>${mt}</b><span>${esc(s)}</span>${go?`<button type="button" class="btn sm" data-plcfix="${go}">${go.split("|")[2]}</button>`:""}</div>`).join("")||`<span class="hint">Không có việc cần xử lý.</span>`}</section>`;
  /* Xu hướng theo tháng: cột doanh thu, cột tổng chi phí, đường lợi nhuận hoạt động */
  const TM=[];for(let ym=PERIOD.from.slice(0,7);ym<=PERIOD.to.slice(0,7);ym=plYmAdd(ym,1))TM.push(MS.find(o=>o.ym===ym)||{ym});
  const chart=(()=>{const Wd=980,Hh=200,pl=48,pb=24,pt=10,n=TM.length,bw=(Wd-pl-10)/n,cv=o=>o.co?o:null;
    const mx=Math.max(1,...TM.map(o=>cv(o)?Math.max(o.T.dt,o.T.cp||0):0))*1.1,mn=Math.min(0,...TM.map(o=>cv(o)&&o.T.ln!=null?o.T.ln:0)),y=v=>pt+(Hh-pt-pb)*(mx-v)/(mx-mn);
    let s=`<svg viewBox="0 0 ${Wd} ${Hh}" width="100%" class="plc-svg plc-kysvg">`;
    for(let k=0;k<=4;k++){const v=mn+(mx-mn)*k/4;s+=`<line x1="${pl}" x2="${Wd}" y1="${y(v)}" y2="${y(v)}" stroke="#eef0f4"/><text x="${pl-6}" y="${y(v)+4}" font-size="10.5" fill="#98a2b3" text-anchor="end">${Math.round(v/1e6).toLocaleString("vi-VN")}</text>`}
    const pts=[];TM.forEach((o,k)=>{const x=pl+k*bw;s+=`<text x="${x+bw/2}" y="${Hh-6}" font-size="11" fill="#6b7590" text-anchor="middle">${plcT(o.ym)}</text>`;if(!cv(o))return;
      s+=`<rect x="${x+bw*.2}" y="${y(o.T.dt)}" width="${bw*.28}" height="${y(0)-y(o.T.dt)}" rx="3" fill="#8f96e8"><title>Doanh thu thực ${plcT(o.ym)}: ${plcTr(o.T.dt)}</title></rect>`;
      if(o.T.cp!=null)s+=`<rect x="${x+bw*.52}" y="${y(o.T.cp)}" width="${bw*.28}" height="${y(0)-y(o.T.cp)}" rx="3" fill="#d5d8e6"><title>Tổng chi phí ${plcT(o.ym)}: ${plcTr(o.T.cp)}</title></rect>`;
      if(o.T.ln!=null)pts.push([x+bw/2,y(o.T.ln),o])});
    const gl=TM.filter(o=>!cv(o)&&o.ym<=now);if(gl.length>1){const k0=TM.indexOf(gl[0]);s+=`<text x="${pl+(k0+gl.length/2)*bw}" y="${y(mn+(mx-mn)*.12)}" font-size="11.5" fill="#98a2b3" text-anchor="middle">${plcT(gl[0].ym)}–${plcT(gl[gl.length-1].ym)} chưa có số trên web</text>`}
    if(pts.length>1)s+=`<polyline points="${pts.map(p=>p[0]+","+p[1]).join(" ")}" fill="none" stroke="#17915f" stroke-width="2"/>`;
    pts.forEach(p=>s+=`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#17915f"><title>Lợi nhuận hoạt động ${plcT(p[2].ym)}: ${plcTr(p[2].T.ln)}</title></circle>`);
    return s+`</svg>`})();
  const ok=MS.filter(o=>o.co),ch=ok.filter(o=>o.chot).map(o=>plcT(o.ym)),du=ok.filter(o=>!o.chot).map(o=>plcT(o.ym)),gom=a=>a.length>1?a[0]+"–"+a[a.length-1]:a[0];
  const tag=`<span class="plc-tag ${du.length?"du":"ok"}">${esc(PERIOD.label||"")}${ch.length?" · "+gom(ch)+" đã chốt":""}${du.length?(ch.length?", ":" · ")+du.join(", ")+" dự kiến":""}</span>`;
  m.innerHTML=`<div class="plc"><div class="plc-head"><h1>Báo cáo lãi lỗ (P&L)</h1>${tag}</div>${kpis}
   <section class="card plc-kfull"><div class="plc-ch"><h2>Xu hướng theo tháng</h2><span class="plc-leg"><span><i style="background:#8f96e8;height:8px"></i>Doanh thu thực</span><span><i style="background:#d5d8e6;height:8px"></i>Tổng chi phí</span><span><i style="background:#17915f"></i>Lợi nhuận hoạt động</span></span></div>${chart}</section>
   ${todo}
   <section class="card plc-kfull"><div class="plc-ch"><h2>Bảng P&L theo tháng</h2><span class="hint">triệu đồng · bấm một ô để xem các phiếu</span><a class="plc-all">${PLC.open.dt&&PLC.open.chung?"Thu gọn":"Mở hết"}</a></div>${tbl}</section></div>`;
  m.querySelectorAll("[data-plcc]").forEach(td=>td.onclick=e=>{e.stopPropagation();const c=C[+td.dataset.ci],f=td.dataset.plcc;if(!c)return;
    const L0={dt:"Doanh thu thực",gv:"Giá vốn hàng bán",ngv:"Hàng chưa có giá vốn",phi:"Phí sàn, vận chuyển, thuế",ads:"Quảng cáo",cpk:"Chi phí trực tiếp kênh",sx:"Chi phí Sản xuất",chung:"Chi phí chung",luong:"Lương"},[ff,sub]=f.split(":");
    const nm=ff==="dt"&&sub?"Doanh thu · "+(PLC_K.find(x=>x[0]===sub)||[])[1]:ff==="chung"&&sub?plcGTen(sub):L0[ff];
    const v=ff==="luong"?null:val(c,o=>ff==="dt"&&sub?(o.A.cols[sub]?o.A.cols[sub].dt:null):ff==="chung"&&sub?(o.cg?o.cg[sub]||0:null):o.T[ff]);
    plcPhieuPop(nm+" · "+c.h,plcPhieu(f,c.ms),v)});
  const tg=g=>{PLC.open[g]=!PLC.open[g];renderMain()};
  m.querySelectorAll("tr.plc-tg").forEach(r=>r.querySelector("td").onclick=()=>tg(r.dataset.plcg));
  m.querySelector(".plc-all").onclick=()=>{const on=!(PLC.open.dt&&PLC.open.chung);PLC.open.dt=PLC.open.chung=on;renderMain()};
  m.querySelectorAll("[data-plcfix]").forEach(bt=>bt.onclick=()=>{const [go,ym]=bt.dataset.plcfix.split("|"),sv=PERIOD;PERIOD={k:"c",from:ym+"-01",to:plYmEnd(ym),label:"Tháng "+ym.slice(5,7)+"/"+ym.slice(0,4)};try{hubTab(go)}finally{PERIOD=sv}});
}
(function(){if(typeof document==="undefined"||document.getElementById("plc-css"))return;const s=document.createElement("style");s.id="plc-css";s.textContent=`
.plc{font-size:12.5px}.plc .hint{font-size:11.5px}
/* 10/12: bảng P&L không khung cuộn riêng (lăn chuột kẹt trong bảng) */#main .plc .khb.dai{max-height:none;overflow:visible}
.pop.pop-side{justify-content:flex-end;align-items:stretch;padding:0;background:rgba(16,24,40,.18)}.pop.pop-side .pop-in{width:min(500px,96vw);max-height:none;height:100%;border-radius:0;background:#fff;padding:16px 18px}.pop-side .plc-popw .card{border:0;box-shadow:none;padding:0}
.plc-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:2px 0 10px}.plc-head h1{font-size:19px;font-weight:800;margin:0;color:#1d3266;text-transform:uppercase;letter-spacing:.2px}
.plc-tag{font-size:11px;padding:2px 8px;border-radius:10px;font-weight:600}.plc-tag.du{background:#fff3df;color:#c2810f}.plc-tag.ok{background:#e2f5ec;color:#17915f}
/* 08/12 chị Hoa: bỏ ô Kỳ báo cáo + dòng chú thích; hai ô chọn cùng hàng tiêu đề; Hiệu quả kênh trải hết hàng; bỏ Top chi phí + Xu hướng */.plc-filt{display:flex;gap:12px;margin-left:auto}.plc-filt>div{display:flex;align-items:center;gap:6px}.plc-filt label{white-space:nowrap;margin:0!important}.plc-filt select{min-width:150px}.plc-kfull{margin:0 0 10px;padding:10px 12px}.plc-pl.no-p tr>:nth-child(4),.plc-pl.no-p tr>:nth-child(5),.plc-pl.no-kh tr>:nth-child(7){display:none}.plc-pl td:first-child{width:34%}.plc-pl td:first-child .hint{display:inline!important;margin-left:4px}.plc-grid.plc-g2{grid-template-columns:1fr!important}.plc-g2>.plc-col{display:grid;grid-template-columns:1fr 1fr;align-items:start}@media(max-width:1000px){.plc-g2>.plc-col{grid-template-columns:1fr}}
.plc-filt label{font-size:11.5px;color:#6b7590;display:block;margin-bottom:3px}.plc-filt select{width:100%;font:inherit;padding:5px 8px;border:1px solid #e5e9f0;border-radius:6px;background:#fff}.plc-ky{padding:5px 0;font-weight:600}
.plc-kpis{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:10px}
.plc-kpi{display:flex;flex-direction:column;align-items:flex-start;text-align:left;font:inherit;color:inherit;background:#fff;border:1px solid #e5e9f0;border-radius:10px;padding:10px 12px;position:relative;cursor:pointer}.plc-kpi:hover{border-color:#b8c5dd}
.plc-ic{position:absolute;right:10px;top:10px;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700}
.plc-i-b{background:#e6f0ff;color:#3b6fd8}.plc-i-g{background:#e3f6ee;color:#17915f}.plc-i-o{background:#fff1e3;color:#e0812a}.plc-i-x{background:#eef0f5;color:#6b7590}
.plc-kl{font-size:12px;font-weight:600}.plc-kv{font-size:19px;font-weight:800;margin:4px 0 2px}.plc-km{font-size:11.5px;color:#6b7590}
.plc-up{color:#17915f;font-weight:700}.plc-dn{color:#d63c3c;font-weight:700}
.plc-grid{display:grid;grid-template-columns:1.35fr 1fr;gap:10px;margin-bottom:10px;align-items:start}.plc-grid>*,.plc-two>*{min-width:0}.plc-grid .card,.plc-col .card{margin:0;padding:10px 12px}
.plc-col{display:flex;flex-direction:column;gap:10px;min-width:0}
.plc-grid:not(.plc-g2){align-items:stretch}.plc-grid:not(.plc-g2)>.card{display:flex;flex-direction:column}.plc-grid:not(.plc-g2)>.card>.plc-svg{margin:auto}.plc-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:10px}
.plc-ch{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}.plc-ch h2{font-size:13.5px;font-weight:700;margin:0}.plc-ch .hint{margin-left:auto}.plc-ch a{color:#3b6fd8;cursor:pointer;font-size:12px}
.plc-t{width:100%;border-collapse:collapse}.plc-t th,.plc-t td{padding:5px 6px;border-bottom:1px solid #e5e9f0;white-space:nowrap}.plc-t th{font-size:11.5px;color:#6b7590;font-weight:600;background:#f6f8fc}
.plc-t .n{text-align:right}.plc-pl td:first-child{min-width:200px}
.plc-t tr.plc-tot td{background:#eef3fc;font-weight:700}.plc-t tr.plc-key td{font-weight:700;background:#f8faff}.plc-t tr.plc-sub td{color:#4b5570}.plc-t tr.plc-sub td:first-child{padding-left:20px}
.plc-t tr.plc-ex td{color:#5a6480;font-size:11.5px;background:#fbfcfe}.plc-t tr.plc-ex td:first-child{padding-left:38px}
.plc-tg td:first-child{cursor:pointer}.plc-ar{display:inline-block;width:14px;color:#6b7590;font-size:9px;transition:transform .15s}.plc-tg.open .plc-ar{transform:rotate(90deg)}
.plc-ck{cursor:pointer}.plc-ck:hover{text-decoration:underline dotted;background:#f2f6fd}.plc-t tr.clk{cursor:pointer}.plc-t tr.clk:hover td{background:#f5f8fe}
.plc-chn{display:flex;align-items:center;gap:7px;font-weight:600}.plc-lg{width:20px;height:20px;border-radius:5px;display:grid;place-items:center;color:#fff;font-size:10px;font-weight:800;flex:none}
.plc-bar{display:inline-block;width:34px;height:7px;background:#edf0f6;border-radius:4px;vertical-align:middle;margin-left:6px;overflow:hidden}.plc-bar i{display:block;height:100%;border-radius:4px}
.plc-svg{max-height:250px;display:block;margin:0 auto}.plc-svg text{font-family:inherit}
.plc-leg{display:flex;gap:12px;justify-content:flex-end;font-size:11.5px;color:#6b7590}.plc-leg span{display:flex;align-items:center;gap:4px}.plc-leg i{width:14px;height:3px;border-radius:2px}
div.plc-dn{display:flex;align-items:center;gap:10px}.plc-dl{flex:1;min-width:0}.plc-dl div{display:flex;align-items:center;gap:6px;margin:4px 0;cursor:pointer;white-space:nowrap}.plc-dl i{width:9px;height:9px;border-radius:50%;flex:none}.plc-dl b{margin-left:auto;font-weight:600}.plc-dl .hint{width:62px;text-align:right}.plc-grid:not(.plc-g2) .plc-dn{flex:1;gap:24px;padding:0 10px}.plc-grid:not(.plc-g2) .plc-dl div{margin:8px 0;font-size:12.5px}
.plc-tb{display:grid;grid-template-columns:minmax(0,150px) minmax(40px,1fr) 62px 32px;gap:6px;align-items:center;font-size:11.5px;margin:5px 0;cursor:pointer}.plc-tb>span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.plc-tb .t{height:9px;background:#edf0f6;border-radius:3px;overflow:hidden}.plc-tb .t i{display:block;height:100%;border-radius:3px}.plc-tb b{text-align:right;font-weight:600}.plc-tb span:last-child{text-align:right;color:#6b7590}
.plc-warns{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px}
.plc-w{border-radius:8px;padding:9px 10px;border:1px solid;display:flex;flex-direction:column;gap:3px}.plc-w[data-plck],.plc-w[data-plcl]{cursor:pointer}.plc-w b{font-size:12px}.plc-w span{font-size:11.5px;color:#56607a}.plc-w u{text-decoration:none;font-size:11.5px;font-weight:600}
.plc-w.red{background:#fff3f3;border-color:#f6caca}.plc-w.red b,.plc-w.red u{color:#d63c3c}.plc-w.amb{background:#fff8ea;border-color:#f3dcab}.plc-w.amb b,.plc-w.amb u{color:#c2810f}.plc-w.blu{background:#f1f5fe;border-color:#cfdbf7}.plc-w.blu b,.plc-w.blu u{color:#3b6fd8}
/* 11/12 xem theo quý / năm */.plc-tag.chua{background:#eef0f5;color:#6b7590}.plc-ky th .plc-tag{display:block;margin:3px 0 0 auto;width:max-content;font-size:10px}
.plc-ky{overflow:auto}.plc-ky th:first-child,.plc-ky td:first-child{position:sticky;left:0;z-index:1;background:#fff;min-width:250px;border-right:1px solid #e5e9f0}.plc-ky th:first-child{background:#f6f8fc;z-index:2}
.plc-ky tr.plc-tot td:first-child{background:#eef3fc}.plc-ky tr.plc-key td:first-child{background:#f8faff}.plc-ky tr.plc-ex td:first-child{background:#fbfcfe}
.plc-ky .qc{background:#fafaff}.plc-ky th.qc{background:#f0f1fb}.plc-ky .yc{background:#f6fbf8;font-weight:600}.plc-ky th.yc{background:#e9f5ee}
.plc-ky td.plc-miss{background:#fff4e5!important;color:#b54708;font-size:11px;font-style:italic}.plc-na{color:#98a2b3;font-style:italic;font-size:11.5px}.plc-ky tr.plc-pct td{color:#7a8190;font-size:11.5px}
.plc-kpi-st{cursor:default}.plc-todo{margin:0 0 10px;padding:10px 12px;display:grid;gap:6px}.plc-todo>div{display:flex;align-items:center;gap:10px;padding:7px 10px;border:1px solid #f1e2c6;background:#fffaf1;border-radius:8px}.plc-todo>div b{min-width:44px}.plc-todo>div span{flex:1}.plc-todo .plc-ch{margin:0;padding:0;border:0;background:none}
.plc-kysvg{max-height:none}.plc-phieu table{table-layout:fixed}.plc-phieu th,.plc-phieu td{padding:5px 4px}.plc-phieu th:nth-child(1){width:78px}.plc-phieu th:nth-child(2){width:92px}.plc-phieu th:nth-child(4){width:104px}.plc-phieu td{white-space:normal;overflow-wrap:anywhere}.plc-phieu td:first-child,.plc-phieu td.n{white-space:nowrap}
.plc-foot{margin:6px 2px 0}.plc-popw{max-width:640px;margin:0 auto}.plc-pc h2{font-size:14px;margin:0 0 4px}.plc-pc p{margin:6px 0}
@media(max-width:1300px){.plc-grid:not(.plc-g2){grid-template-columns:1.45fr 1fr}.plc-g2{grid-template-columns:1fr}.plc-grid:not(.plc-g2) .plc-dn{gap:12px;padding:0}}
@media(max-width:1100px){.plc-kpis{grid-template-columns:repeat(3,1fr)}}
@media(max-width:1000px){.plc-grid,.plc-grid:not(.plc-g2){grid-template-columns:1fr}}
@media(max-width:640px){.plc-kpis{grid-template-columns:repeat(2,1fr)}.plc-filt{grid-template-columns:1fr}.plc-col{display:flex}.plc-two{grid-template-columns:1fr}}
`;document.head.appendChild(s)})();
