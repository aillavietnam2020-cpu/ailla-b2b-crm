/* =====================================================================
   LÃI LỖ P&L CÔNG TY (trang quản trị) — bản chị Hoa duyệt 11/12/2026 (demo-lai-lo-chi-tiet-theo-mau.html, theo mẫu Sheet "Chi tiết lãi và lỗ").
   CHỈ ĐỌC. Mọi con số lấy từ cùng hàm với Tổng quan / So sánh kênh / Sổ chi phí:
   plMonth (tqgop.js), dtSoCp (doanhthu.js: chi phí Sổ chi phí theo kênh / Sản xuất, theo nhóm), plcChungNhom (chi chung giống spChungTheoThang).
   Ô thời gian trên cùng quyết định cách xem: 1 tháng (so tháng trước), 2–3 tháng (so kỳ trước), từ 4 tháng (cột tháng, cột quý, cả năm).
   Mỗi khoản chi một dòng, xếp theo nhóm như mẫu; bấm một ô ra danh sách phiếu cộng đúng số ô.
   ===================================================================== */
const PLC={open:{}};
const PLC_K=[["tts","TikTok Shop","#111","T"],["fb","Facebook","#1877f2","f"],["spe","Shopee","#ee4d2d","S"],["b2b","Kênh phân phối","#e07b2a","P"],["gc","Kênh OEM","#6b7590","O"]];
const PLC_NOI={tts:"TikTok",fb:"Facebook",spe:"Shopee",b2b:"Kênh phân phối",gc:"Kênh OEM",sx:"Xưởng sản xuất",chung:"Văn phòng chung"};
const PLC_SEC=[["dt","Doanh thu thực"],["gv","Giá vốn hàng bán"],["bh","Chi phí bán hàng (sàn, vận chuyển, đóng gói)"],["mk","Chi phí Marketing"],["ns","Chi phí nhân sự"],["ql","Chi phí quản lý, văn phòng"],["mb","Chi phí mặt bằng, công cụ dụng cụ, khấu hao"],["sx","Chi phí xưởng sản xuất"],["kh","Chi phí khác"]];
const plcM=(v,d=1)=>v==null||!isFinite(v)?"—":(v<0?"−":"")+(Math.abs(v)/1e6).toLocaleString("vi-VN",{minimumFractionDigits:d,maximumFractionDigits:d});
const plcTr=v=>v==null?"—":plcM(v)+"tr";
const plcPc=(a,b,d=1)=>a==null||!b||!isFinite(a/b)?"—":(a/b*100).toLocaleString("vi-VN",{maximumFractionDigits:d})+"%";
const plcNum=v=>v==null?`<span class="hint">—</span>`:`<span class="${v<0?"t-red":""}">${plcM(v)}</span>`;
const plcVn=ym=>"T"+ym.slice(5,7)+"/"+ym.slice(0,4);
const plcT=ym=>"T"+(+ym.slice(5,7));
const plcLo=g=>typeof scG==="function"?scG(g).lo:"";
const plcChot=ym=>{const t=iso(new Date()),pv=plYmAdd(t.slice(0,7),-1);return ym<pv||(ym===pv&&+t.slice(8,10)>=10)};
/* Một tháng → cột tổng (cả công ty hoặc một kênh). Tổng quan (tongquan2.js) cũng dùng. */
function plcTot(A,kk){if(!A)return null;
  if(kk){const c=A.cols[kk];if(!c)return null;return {...c,lg:c.gv==null?null:c.lg,lai:c.lai,chung:null,sx:null,ln:null,thieu:[],chuaTinh:c.gv==null?c.dt:(c.ngv||0),cp:c.gv==null?null:(c.gv||0)+(c.phi||0)+(c.ads||0)+(c.cpk||0)+(c.luong||0)}}
  const T=A.tot;if(!T)return null;
  const chuaTinh=(T.ngv||0)+PLK.reduce((a,[k])=>a+(A.cols[k]&&A.cols[k].gv==null?A.cols[k].dt:0),0);
  return {...T,chung:A.chung,sx:A.sx||0,ln:A.ln,thieu:A.thieu,chuaTinh,cp:A.chung==null?null:(T.gv||0)+(T.phi||0)+(T.ads||0)+(T.cpk||0)+(T.luong||0)+A.chung+(A.sx||0)}}
/* Chi chung: danh sách phiếu cùng nguồn và cùng điều kiện lọc với spChungTheoThang (Sổ chi phí) + lương chung (dtPB). Lệch (nếu có) ghi "Khác" để tổng luôn khớp Chi phí chung. */
function plcChungPhieu(ym,A){const L=[],d=D(),add=(g,x)=>{if(+x.t)L.push({g,d:x.d||"",ct:x.ct||"",dg:x.dg||"",t:+x.t})};
  try{const ok=x=>String(x.d||"").slice(0,7)===ym&&x.k==="Chung"&&!(typeof SC_PL_TRU!=="undefined"&&SC_PL_TRU.includes(x.g))&&/^[BC] - /.test(String(plcLo(x.g)||""))&&x.st!=="Chờ duyệt";
    ((d.fin||{}).nkc||[]).filter(x=>x.src!=="tamung"&&!(typeof scChiDoiChieu==="function"&&scChiDoiChieu(x))).filter(ok).forEach(x=>add(x.g,x));
    const r=typeof scTsThang==="function"?scTsThang(ym):null;if(r&&r.chay)(r.dong||[]).filter(z=>ok({d:z.d,g:z.g,k:z.k,st:"Ổn"})).forEach(z=>add(z.g,z));
    const cat=k=>(d.costCats||[]).find(c=>c.k===k)||{nhom:"Khác"};(d.costs||[]).filter(c=>(c.ngay?c.ngay.slice(0,7):c.thang)===ym&&!c.kenh&&cat(c.cat).nhom!=="Marketing").forEach(c=>add("tay",{d:c.ngay||"",dg:c.note||cat(c.cat).n||"",t:c.tien}))}catch(e){}
  if(A.pb&&+A.pb.luongChung)add("luong",{dg:"Lương chưa gắn kênh (bảng lương đã chốt)",t:A.pb.luongChung});
  if(A.chung!=null)(A.vatChi||[]).forEach(x=>add("vatmv",{d:x.d,ct:x.no,dg:"Thuế VAT mua vào · "+x.supplier+" (tháng này không nhập hàng của nhà cung cấp)",t:x.amount}));
  const diff=(A.chung||0)-L.reduce((a,x)=>a+x.t,0);if(Math.abs(diff)>=1000)add("khac",{dg:"Phần còn lại chưa tách được phiếu",t:diff});return L}
function plcChungNhom(ym,A){const o={};plcChungPhieu(ym,A).forEach(x=>o[x.g]=(o[x.g]||0)+x.t);return o}
const plcGTen=g=>({tay:"Chi phí nhập tay",luong:"Lương - thưởng",vatmv:"Thuế VAT mua vào chưa vào giá vốn",khac:"Khoản khác chưa tách phiếu"})[g]||(typeof scG==="function"?scG(g).n:g)||g;
function plcSoCp(A){try{return typeof dtSoCp==="function"?dtSoCp(A.R.from,A.R.to):null}catch(e){return null}}
/* Lương của tháng: bảng lương đã chốt (dtPB) hoặc dòng Sổ chi phí ghi từ bảng lương (G07/G08, nguồn "bangluong"). */
function plcLuong(ym,A){const L=A.pb,o=x=>Object.values(x||{}).reduce((a,b)=>a+(+b||0),0),bang=L?o(L.luong)+(+L.luongChung||0):0;
  const so=(((D().fin||{}).nkc)||[]).filter(x=>String(x.d||"").slice(0,7)===ym&&["G07","G08"].includes(x.g)&&x.src==="bangluong");
  return {co:bang>0||so.length>0,bang,so,t:bang+so.reduce((a,x)=>a+(+x.t||0),0)}}
/* chi tiết mở ở khung bên phải; "Mở trang …" ra tab mới */
function plcPop(html){openPop(`<div class="plc plc-popw">${html}</div>`);const w=document.getElementById("pop");if(w)w.classList.add("pop-side")}

/* Một tháng → các dòng {sec,row,v,ck,par} theo mẫu. Cộng mọi dòng chi phí = Tổng chi phí của tháng (gồm giá vốn). */
function plcMon(ym,R0){const A=plMonth(ym,R0),T=plcTot(A,"");if(!T)return {ym,A,T:null,L:[],co:false,loading:A.loading};
  const L=[],add=(sec,row,v,ck,par)=>{if(v&&Math.abs(v)>=500)L.push({sec,row,v,ck,par})},S=plcSoCp(A),GD=(S&&S.gd)||{},noGv=[];
  const route=(g,noi,v)=>{const ck=noi==="chung"?"chung:"+g:"g:"+noi+":"+g,nm=plcGTen(g),sau=noi==="chung"?"":" · "+PLC_NOI[noi];
    if(g==="G07"||g==="luong")return add("ns","Lương - thưởng · "+PLC_NOI[noi],v,ck,"Lương - thưởng");
    if(g==="G08")return add("ns","Bảo hiểm · "+PLC_NOI[noi],v,ck,"Bảo hiểm");
    if(g==="G11"||g==="G12")return add("mk",nm+sau,v,ck);
    if(noi==="sx")return add("sx",nm,v,ck);
    if(noi!=="chung")return add("bh",nm+sau,v,ck);
    if(g==="G14"||g==="G27")return add("mb",nm,v,ck);
    if(["G13","G18","G21","G22","G23","G24"].includes(g))return add("ql",nm,v,ck);
    add("kh",nm,v,ck)};
  PLC_K.forEach(([k,n])=>{const c=A.cols[k];if(!c)return;const by=A.by[k]||{},sh=(by.shops||[]).length>1?by.shops:[];
    add("dt",n,c.dt,"dt:"+k);sh.forEach(x=>{const q=plCol(x);if(q)add("dt",x.n,q.dt,"dt:"+k,n)});
    if(by.vat)add("dt","trong đó thuế VAT bán ra (khách lấy hóa đơn)",by.vat,"",n);
    if(c.gv==null){if(c.dt)noGv.push(k)}else add("gv",n,c.gv,"gv:"+k);
    add("bh","Phí sàn, vận chuyển, thuế · "+PLC_NOI[k],c.phi,"phi:"+k);
    add("mk","Quảng cáo · "+PLC_NOI[k],c.ads,"ads:"+k);
    const gd=GD[k]||{};let s=0;for(const g in gd){s+=gd[g];route(g,k,gd[g])}
    if(Math.abs((c.cpk||0)-s)>=1000)add("bh","Thưởng cấp đơn và khoản khác · "+PLC_NOI[k],(c.cpk||0)-s,"tcd:"+k);
    if(c.luong)add("ns","Lương - thưởng · "+PLC_NOI[k],c.luong,"luong","Lương - thưởng")});
  {const gd=GD.sx||{};let s=0;for(const g in gd){s+=gd[g];route(g,"sx",gd[g])}if(Math.abs((A.sx||0)-s)>=1000)add("sx","Khác",(A.sx||0)-s,"")}
  if(A.chung!=null){const ch=plcChungNhom(ym,A);for(const g in ch)route(g,"chung",ch[g])}
  const now=iso(new Date()).slice(0,7),th=T.thieu||[],lgR=L.filter(l=>l.par==="Lương - thưởng"),lgO=lgR.filter(l=>/Xưởng|Văn phòng/.test(l.row)).reduce((a,l)=>a+l.v,0),lgK=lgR.reduce((a,l)=>a+l.v,0)-lgO;
  return {ym,A,T,L,noGv,ngvDt:noGv.reduce((a,k)=>a+A.cols[k].dt,0),noGvCp:noGv.reduce((a,k)=>{const c=A.cols[k];return a+(c.phi||0)+(c.ads||0)+(c.cpk||0)+(c.luong||0)},0),
    lgK,lgO,luong:lgK+lgO>1000,chot:plcChot(ym),part:A.R.partial?A.R.to:"",co:T.dt>0&&th.length<3&&(ym>=now||T.chung!=null||!th.length),lg:plcLuong(ym,A)}}

/* Một ô = danh sách dòng {d,ct,dg,t} cộng đúng số trong ô (phần lệch ghi một dòng riêng). */
function plcPhieu(f,os){const L=[],add=(x,o)=>{if(+x.t)L.push({d:x.d||"",ym:o.ym,ct:x.ct||"",dg:x.dg||"",t:+x.t})};
  const [ff,a1,a2]=f.split(":");
  os.forEach(o=>{const A=o.A,R=A.R,T=o.T,mine=()=>L.filter(x=>x.ym===o.ym).reduce((a,x)=>a+x.t,0),rest=(want,lb)=>{const d=want-mine();if(Math.abs(d)>=1000)add({dg:lb,t:d},o)};
    if(["dt","gv","ngv","phi","ads"].includes(ff)){PLC_K.forEach(([k,n])=>{if(a1&&k!==a1)return;const c=A.cols[k],by=A.by[k]||{};if(!c||c[ff]==null)return;
        const sh=(by.shops||[]).length>1?by.shops:[];let s=0;sh.forEach(x=>{const q=plCol(x);if(q&&q[ff]){add({dg:n+" · "+x.n,t:q[ff]},o);s+=q[ff]}});
        if(Math.abs(c[ff]-s)>=1000)add({dg:n+(sh.length?" · phần chưa chia shop":"")+(typeof tqSrcNgan==="function"?" · "+tqSrcNgan(c.src):""),t:c[ff]-s},o)});return}
    if(ff==="tcd"){const c=A.cols[a1],S=plcSoCp(A),gd=(S&&S.gd&&S.gd[a1])||{};if(c)add({dg:"Thưởng cấp đơn và khoản khác của kênh (theo đơn hàng, không qua Sổ chi phí)",t:(c.cpk||0)-Object.values(gd).reduce((a,b)=>a+b,0)},o);return}
    if(ff==="g"){const nkc=typeof dtSoCpNkc==="function"?dtSoCpNkc(R.from,R.to)||[]:[];
      nkc.forEach(x=>{if(x.g!==a2)return;const r=dtNkcKenh([x],R.from,R.to,plcLo);if(r.gd[a1]&&r.gd[a1][a2])add({d:x.d,ct:x.ct||(x.src==="vc"?"Phiếu vận chuyển":""),dg:(x.dg||plcGTen(x.g))+(a1==="sx"?"":" · "+x.k),t:r.gd[a1][a2]},o)});
      const S=plcSoCp(A);rest(((S&&S.gd&&S.gd[a1])||{})[a2]||0,"Khác");return}
    if(ff==="chung"){plcChungPhieu(o.ym,A).filter(x=>!a1||x.g===a1).forEach(x=>add({...x,dg:(a1?"":plcGTen(x.g)+" · ")+x.dg},o));return}
    if(ff==="luong"){const g=o.lg;g.so.forEach(x=>add({d:x.d,ct:x.ct,dg:x.dg,t:x.t},o));if(g.bang)add({dg:"Bảng lương đã chốt",t:g.bang},o)}});
  return L.sort((a,b)=>(a.ym+a.d).localeCompare(b.ym+b.d))}
function plcPhieuPop(title,L,v){const t=L.reduce((a,x)=>a+x.t,0);
  plcPop(`<section class="card plc-pc plc-phieu"><h2>${esc(title)}</h2><table class="plc-t"><thead><tr><th>Ngày</th><th>Số CT</th><th>Diễn giải</th><th class="n">Số tiền (đ)</th></tr></thead><tbody>${L.map(x=>`<tr><td>${x.d?vnd(x.d.slice(0,10)):plcVn(x.ym)}</td><td>${esc(x.ct)}</td><td>${esc(x.dg)}</td><td class="n">${nf(Math.round(x.t))}</td></tr>`).join("")||`<tr><td colspan="4" class="hint">Không có phiếu nào.</td></tr>`}
   <tr class="plc-tot"><td colspan="3">Cộng ${L.length} dòng</td><td class="n">${nf(Math.round(t))}</td></tr></tbody></table><p class="hint">= ${plcM(t)} triệu${v!=null&&Math.abs(t-v)>=1000?` · lệch ô ${plcM(t-v)}`:""}</p></section>`)}

function plcGvTheo(ym){const ks=new Set();(D().skus||[]).forEach(s=>Object.entries(s.giaVon||{}).forEach(([k,v])=>{if(+v>0)ks.add(k)}));
  const m=[...ks].filter(k=>k<=ym).sort().pop();return m?{chot:m===ym,m:"T"+m.slice(5)+"/"+m.slice(0,4)}:null}
function pPLCty(m){
  if(!dhOk()){m.innerHTML=H("Lãi lỗ P&L","")+`<div class="note">Trang này chỉ dành cho CEO và kế toán.</div>`;return}
  dhLoad();
  const now=iso(new Date()).slice(0,7),MS=[];for(let ym=PERIOD.from.slice(0,7);ym<=PERIOD.to.slice(0,7)&&MS.length<36;ym=plYmAdd(ym,1))MS.push(ym);
  const C0={},mon=(ym,R0)=>{const k=ym+(R0?"|"+R0.to:"");if(!(k in C0))C0[k]=ym>now?{ym,T:null,L:[],co:false}:plcMon(ym,R0);return C0[k]};
  /* cộng dồn từ đầu năm */
  {const y=MS[MS.length-1].slice(0,4);let cd=0;for(let ym=y+"-01";ym<=MS[MS.length-1]&&ym<=now;ym=plYmAdd(ym,1)){const o=mon(ym);if(o.co&&o.T.ln!=null){cd+=o.T.ln;o.cd=cd}else o.cd=null}}
  const coOf=a=>a.map(x=>mon(x)).filter(o=>o.co),CO=coOf(MS),n=MS.length,qOf=ym=>Math.ceil(+ym.slice(5,7)/3),isQ=["q","lq"].includes(PERIOD.k);
  if(!CO.length&&MS.some(ym=>mon(ym).loading)){m.innerHTML=H("Báo cáo lãi lỗ (P&L)",esc(pLabel()))+`<p class="hint pad">Đang tải…</p>`;return}
  /* Cột */
  const C=[];let PV=null,AC=null;const cl=ym=>{const o=mon(ym);return o.co?{h:plcT(ym),ms:[o],one:o}:{h:plcT(ym),ms:[],gap:1}};
  if(n===1){const ym=MS[0],o=mon(ym);AC=cl(ym);const pym=plYmAdd(ym,-1);let R0=null;
    if(o.part){const e=plYmEnd(pym),d=pym+"-"+o.part.slice(8,10);R0={from:pym+"-01",to:d<e?d:e,partial:true}}
    const po=mon(pym,R0),ph=plcT(pym)+(R0?" (01–"+R0.to.slice(8,10)+"/"+R0.to.slice(5,7)+")":"")+" · kỳ trước";
    PV=po.co?{h:ph,ms:[po],one:po,pv:1}:{h:ph,ms:[],gap:1,pv:1};C.push(AC,PV)}
  else if(n<=3){MS.forEach(ym=>C.push(cl(ym)));AC={h:isQ?"Cộng quý":"Cộng",ms:CO,y:1};C.push(AC);
    const pd=coOf(MS.map(ym=>plYmAdd(ym,-n)));PV={h:(isQ?"Quý trước":"Kỳ trước")+(pd.length&&pd.length<n?" (chỉ có "+pd.map(o=>plcT(o.ym)).join(", ")+")":""),ms:pd,gap:!pd.length,q:1,pv:1};C.push(PV)}
  else{let run=[];const flush=()=>{if(run.length){C.push({h:plcT(run[0])+(run.length>1?"–"+plcT(run[run.length-1]):""),ms:[],gap:1,run:run.slice()});run=[]}};
    MS.forEach((ym,i)=>{const o=mon(ym);if(o.co){flush();C.push({h:plcT(ym),ms:[o],one:o})}else run.push(ym);
      const nx=MS[i+1];if(!nx||qOf(nx)!==qOf(ym)||nx.slice(0,4)!==ym.slice(0,4)){const qm=coOf(MS.filter(x=>qOf(x)===qOf(ym)&&x.slice(0,4)===ym.slice(0,4)));if(qm.length){flush();C.push({h:"Quý "+qOf(ym),ms:qm,q:1})}}});
    flush();C.push({h:PERIOD.k==="yr"?"Cả năm":"Cộng",ms:CO,y:1})}
  if(PV)C.push({h:"Chênh lệch",ms:[],cmp:[AC,PV]},{h:"% tăng giảm",ms:[],cmp:[AC,PV],pc:1});
  const U=[...new Set(C.flatMap(c=>c.ms))],cc=c=>c.cmp?"cc":c.q?"qc":c.y?"yc":"";
  const val=(c,f)=>{if(c.cmp){const a=val(c.cmp[0],f),b=val(c.cmp[1],f);return a==null||b==null?null:a-b}if(c.gap)return null;const v=c.ms.map(f).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0):null};
  const sumL=(o,flt)=>{const v=o.L.filter(flt);return v.length?v.reduce((a,b)=>a+b.v,0):null};
  /* một dòng: f(o) → số; op.neg hiện dấu trừ; op.ck mã ô bấm ra phiếu; op.na(o)/op.miss(o) chữ thay số ở cột một tháng */
  const tr=(label,f,cls,op={})=>`<tr class="${cls||""}" ${op.attr||""}><td>${label}</td>${C.map((c,ci)=>{const k=cc(c);
    if(c.cmp){const d=val(c,f);if(d==null)return `<td class="n cc"><span class="hint">—</span></td>`;const s=op.neg?-d:d,b=val(c.cmp[1],f),u=s>0?"plc-up":s<0?"plc-dn":"";
      return `<td class="n cc"><span class="${u}">${c.pc?(b?(d>0?"▲ ":d<0?"▼ ":"")+plcPc(Math.abs(d),Math.abs(b)):"—"):(s>0?"+":"")+plcM(s)}</span></td>`}
    if(c.one&&op.miss){const t=op.miss(c.one);if(t)return `<td class="n ${k} plc-miss">${t}</td>`}
    if(c.one&&op.na){const t=op.na(c.one);if(t)return `<td class="n ${k}"><span class="plc-na">${t}</span></td>`}
    const v=val(c,f),ck=op.ck&&v?` data-ck="${op.ck}" data-ci="${ci}" data-nm="${esc(op.nm||label.replace(/<[^>]+>/g,""))}"`:"";
    return `<td class="n ${k}${ck?" plc-ck":""}"${ck}>${v==null?`<span class="hint">—</span>`:plcM(op.neg?-v:v)}</td>`}).join("")}</tr>`;
  const pct=(l,fa,fb)=>`<tr class="plc-pct"><td>${l}</td>${C.map(c=>`<td class="n ${cc(c)}">${c.gap||c.cmp?"":plcPc(val(c,fa),val(c,fb))}</td>`).join("")}</tr>`;
  const tagOf=c=>{const o=c.one;return c.cmp?"":c.gap?`<span class="plc-tag chua">chưa có số</span>`:o?(o.chot?`<span class="plc-tag ok">Đã chốt</span>`:`<span class="plc-tag du">Dự kiến${o.part?" · đến "+o.part.slice(8,10)+"/"+o.part.slice(5,7):""}</span>`):""};
  const head=t=>`<tr class="plc-sec"><td>${t}</td>${C.map(c=>`<td class="n ${cc(c)}">${c.h}</td>`).join("")}</tr>`;/* nhãn Đã chốt / Dự kiến chỉ ở bảng Tóm tắt (cột hẹp bị cắt chữ) */
  /* các dòng của một mục; dòng con (par) nằm dưới dòng cha */
  const secRows=(sec,neg)=>{const rows=[],seen=new Set();U.forEach(o=>o.L.filter(l=>l.sec===sec).forEach(l=>{const k=(l.par||"")+"|"+l.row;if(!seen.has(k)){seen.add(k);rows.push(l)}}));
    const rk=r=>/^(Phí sàn|Quảng cáo)/.test(r.row)?0:1;rows.sort((a,b)=>rk(a)-rk(b));
    const pars=[...new Set(rows.filter(r=>r.par).map(r=>r.par))],top=rows.filter(r=>!r.par);pars.filter(p=>!top.some(t=>t.row===p)).forEach(p=>top.push({row:p,isPar:1}));let h="";
    top.forEach(r=>{const kids=rows.filter(x=>x.par===r.row);
      if(r.isPar)h+=tr(esc(r.row),o=>sumL(o,l=>l.sec===sec&&l.par===r.row),"plc-it",{neg,miss:sec==="ns"&&r.row==="Lương - thưởng"?o=>o.luong?null:"chưa có lương":null});
      else if(sec==="dt"&&kids.length)h+=tr(`<span class="plc-ar">▶</span>${esc(r.row)} <span class="hint">${kids.some(x=>!/^trong đó/.test(x.row))?"· "+kids.filter(x=>!/^trong đó/.test(x.row)).length+" shop":""}</span>`,o=>sumL(o,l=>l.sec===sec&&l.row===r.row&&!l.par),"plc-it plc-tg"+(PLC.open[r.row]?" open":""),{neg,ck:r.ck,nm:r.row,attr:`data-plcg="${esc(r.row)}"`});
      else h+=tr(esc(r.row),o=>sumL(o,l=>l.sec===sec&&l.row===r.row&&!l.par),"plc-it",{neg,ck:r.ck});
      kids.forEach(k=>h+=tr(esc(k.row),o=>sumL(o,l=>l.sec===sec&&l.row===k.row&&l.par===r.row),"plc-it2",{neg,ck:k.ck,attr:sec==="dt"&&!PLC.open[r.row]?"hidden":""}))});
    if(sec==="ns"&&!pars.includes("Lương - thưởng"))h=tr("Lương - thưởng",()=>null,"plc-it",{miss:o=>o.luong?null:"chưa có lương"})+h;
    return h};
  const secTot=sec=>o=>sumL(o,l=>l.sec===sec&&!(l.par&&o.L.some(q=>q.sec===sec&&!q.par&&q.row===l.par)));
  const cdRow=`<tr class="plc-tot"><td>Lãi/lỗ ròng cộng dồn từ đầu năm</td>${C.map(c=>{const o=c.cmp?null:c.ms.filter(x=>x.cd!=null).pop();return `<td class="n ${cc(c)}">${o?plcNum(o.cd):`<span class="hint">—</span>`}</td>`}).join("")}</tr>`;
  /* Bảng chi tiết theo mẫu */
  let b=head("Doanh thu thực")+secRows("dt")+tr("Tổng doanh thu thực",o=>o.T.dt,"plc-sub",{ck:"dt",nm:"Doanh thu thực"});
  /* CEO 13/12: giá vốn theo giá thành tháng đã chốt, chưa chốt thì tạm theo giá thành tháng gần nhất */
  const gvTag=c=>{const ym=c.one&&c.one.ym;if(c.cmp||c.gap||!ym)return "";const t=plcGvTheo(ym);return t?`<span class="plc-tag ${t.chot?"ok":"du"}">${t.chot?"giá thành "+t.m+" đã chốt":"tạm · giá "+t.m}</span>`:""};
  b+=head("Giá vốn hàng bán")+`<tr class="plc-it"><td>Giá vốn theo</td>${C.map(c=>`<td class="n ${cc(c)}">${gvTag(c)}</td>`).join("")}</tr>`+secRows("gv",1)+tr("Hàng giao chưa có giá vốn (để riêng)",o=>o.T.ngv||null,"plc-it",{neg:1,ck:"ngv"})
    +tr("Doanh thu kênh chưa có giá vốn (để riêng)",o=>o.ngvDt||null,"plc-it",{neg:1,miss:o=>o.noGv.length?o.noGv.map(k=>PLC_NOI[k]).join(", ")+" chưa có giá vốn":null})
    +tr("Lợi nhuận gộp",o=>o.T.lg,"plc-big")+pct("% lợi nhuận gộp trên doanh thu",o=>o.T.lg,o=>o.T.dt);
  [["bh","Tổng chi phí bán hàng"],["mk","Tổng chi phí Marketing"],["ns","Tổng chi phí nhân sự"],["ql","Tổng chi phí quản lý, văn phòng"],["mb","Tổng chi phí mặt bằng, công cụ, khấu hao"],["sx","Tổng chi phí xưởng sản xuất"],["kh","Tổng chi phí khác"]].forEach(([s,t])=>{
    if(!U.some(o=>o.L.some(l=>l.sec===s))&&s!=="ns")return;
    b+=head(PLC_SEC.find(x=>x[0]===s)[1])+secRows(s,1)+tr(t,secTot(s),"plc-sub",{neg:1,na:o=>s!=="bh"&&s!=="mk"&&o.T.chung==null&&!o.L.some(l=>l.sec===s)?"chưa có số":null})});
  b+=head("Lợi nhuận")+tr("Tổng chi phí (không tính giá vốn)",o=>o.T.cp==null?null:o.T.cp-o.T.gv,"plc-sub",{neg:1,na:o=>o.T.cp==null?"chưa có chi phí chung":null})
    +(U.some(o=>o.noGvCp)?tr("Cộng lại chi phí của kênh chưa có giá vốn (chưa tính lãi)",o=>o.noGvCp||null,"plc-it"):"")
    +tr("Lãi/lỗ ròng hàng tháng (lợi nhuận hoạt động)",o=>o.T.ln,"plc-big",{na:o=>o.T.ln==null?"chưa có chi phí chung":null})
    +pct("% lợi nhuận trên doanh thu",o=>o.T.ln,o=>o.T.ln==null?null:o.T.dt)
    +tr("Thu nhập, chi phí khác",()=>null,"plc-it",{na:()=>"chưa có"})+tr("Thuế TNDN",()=>null,"plc-it",{na:()=>"chưa có"})+tr("Lợi nhuận sau thuế",()=>null,"plc-sub",{na:()=>"chưa có số"})+cdRow;
  const thead=`<thead><tr><th>Chi tiết lãi và lỗ</th>${C.map(c=>`<th class="n ${cc(c)}">${c.h}</th>`).join("")}</tr></thead>`;
  const tbl=`<div class="tbl plc-ky"><table class="plc-t">${thead}<tbody>${b}</tbody></table></div>`;
  const tom=`<div class="tbl plc-ky"><table class="plc-t"><thead><tr><th>Tóm tắt</th>${C.map(c=>`<th class="n ${cc(c)}">${c.h}${tagOf(c)}</th>`).join("")}</tr></thead><tbody>
    ${tr("Doanh thu thực",o=>o.T.dt,"",{ck:"dt"})}${tr("Lợi nhuận gộp",o=>o.T.lg,"")}${tr("Tổng chi phí (gồm giá vốn)",o=>o.T.cp,"",{na:o=>o.T.cp==null?"chưa có chi phí chung":null})}
    ${tr("Lãi/lỗ ròng hàng tháng",o=>o.T.ln,"plc-tot",{na:o=>o.T.ln==null?"chưa có chi phí chung":null})}${cdRow}</tbody></table></div>`;
  /* Ô số cả kỳ, so kỳ trước */
  const sumF=(a,f)=>{const v=a.map(o=>o.T[f]).filter(x=>x!=null);return v.length?v.reduce((x,y)=>x+y,0):null},Ts=f=>sumF(CO,f);
  const dt=Ts("dt"),lg=Ts("lg"),cp=Ts("cp"),ln=Ts("ln"),dtLn=CO.filter(o=>o.T.ln!=null).reduce((a,o)=>a+o.T.dt,0),gom=a=>!a.length?"":a.length>1?plcT(a[0].ym)+"–"+plcT(a[a.length-1].ym):plcT(a[0].ym);
  const vs=(f,cost)=>{if(!PV||PV.gap)return "";const a=val(AC,o=>o.T[f]),p=val(PV,o=>o.T[f]);if(a==null||p==null||!p)return "";const d=(a-p)/Math.abs(p),g=cost?d<0:d>0;
    return `<span class="${g?"plc-up":"plc-dn"}">${d>=0?"▲":"▼"} ${plcPc(Math.abs(d),1)}</span> so ${PV.ms.length===1?plcT(PV.ms[0].ym):"kỳ trước"}`};
  const cdO=U.filter(o=>o.cd!=null&&MS.includes(o.ym)).pop()||[...Object.values(C0)].filter(o=>o.cd!=null).pop();
  /* chữ giải thích (plc-km) thành ⓘ theo oinfo.js; dòng so kỳ trước (plc-vs) luôn hiện */
  const kp=(l,v,s,c)=>`<div class="plc-kpi plc-kpi-st"><span class="plc-kl">${kpIco(l)}${l}</span><span class="plc-kv">${v}</span>${s?`<span class="plc-km">${s}</span>`:""}${c?`<span class="plc-vs">${c}</span>`:""}</div>`;
  const kpis=`<div class="plc-kpis">${kp("Doanh thu thực",plcTr(dt),CO.length>1?gom(CO):"",vs("dt"))}${kp("Lợi nhuận gộp",plcTr(lg),plcPc(lg,dt)+" doanh thu",vs("lg"))}${kp("Tổng chi phí",plcTr(cp),"gồm giá vốn",vs("cp",1))}
    ${kp("Lãi/lỗ ròng",plcTr(ln),ln==null?"chưa có chi phí chung":plcPc(ln,dtLn)+" doanh thu",ln==null?"":vs("ln"))}${kp("Lợi nhuận sau thuế","—","chưa có số thuế, thu chi khác")}${kp("Lãi/lỗ cộng dồn năm",cdO?plcTr(cdO.cd):"—",cdO?"đến "+plcT(cdO.ym):"")}</div>`;
  /* Cần xử lý trước khi chốt số (chỉ các tháng trong kỳ) */
  const W=[];{let run=[];const fl=()=>{if(run.length){W.push([plcT(run[0])+(run.length>1?"–"+plcT(run[run.length-1]):""),"Chưa có số trên web",""]);run=[]}};
    MS.forEach(ym=>{if(ym>now)return;const o=mon(ym),mt=plcT(ym);if(!o.co){run.push(ym);return}fl();
      if((o.T.thieu||[]).length){const k=(PLC_K.find(x=>x[1]===o.T.thieu[0])||[])[0],go=k&&o.A.by[k]&&o.A.by[k].go;W.push([mt,o.T.thieu.join(", ")+" chưa có số",go?`${go}|${ym}|Mở trang kênh`:""])}
      const ng=o.noGv.filter(k=>o.A.cols[k].dt>=1e7);if(ng.length)W.push([mt,`${ng.map(k=>PLC_NOI[k]).join(", ")} chưa có giá vốn: ${plcTr(o.ngvDt)} doanh thu và ${plcTr(o.noGvCp)} chi phí của kênh chưa tính vào lãi`,`gia|${ym}|Mở Giá thành`]);
      if(!o.luong)W.push([mt,"Chưa có lương, lãi đang cao hơn thực tế",`so_cp|${ym}|Mở Sổ chi phí`]);
      else if(o.lgO>1000&&o.lgK<1000)W.push([mt,`Lương mới có ${plcTr(o.lgO)} (xưởng và văn phòng), chưa có lương các kênh bán`,`so_cp|${ym}|Mở Sổ chi phí`]);
      const pv=Object.values(C0).filter(x=>x.ym<ym&&x.co&&x.T.chung&&!x.part).sort((a,c)=>a.ym.localeCompare(c.ym)).slice(-2);
      if(o.T.chung==null)W.push([mt,"Chưa có chi phí chung",`so_cp|${ym}|Mở Sổ chi phí`]);
      else if(pv.length&&o.T.chung<pv[pv.length-1].T.chung*.3)W.push([mt,`Chi phí chung mới ${plcTr(o.T.chung)} (${pv.map(x=>plcT(x.ym)+" "+plcTr(x.T.chung)).join(", ")}), Sổ chi phí chưa nhập đủ`,`so_cp|${ym}|Mở Sổ chi phí`])});fl()}
  const todo=W.length?`<section class="card plc-todo"><div class="plc-ch"><h2>Cần xử lý trước khi chốt số</h2><span class="hint">${W.length} việc</span></div><div class="plc-todol">${W.map(([mt,s,go])=>`<div><b>${mt}</b><span>${esc(s)}</span>${go?`<button type="button" class="btn sm" data-plcfix="${go}">${go.split("|")[2]}</button>`:""}</div>`).join("")}</div></section>`:"";
  /* Xu hướng theo tháng */
  const chart=n<2?"":(()=>{const Wd=980,Hh=200,pl=48,pb=24,pt=10,TM=MS.map(ym=>mon(ym)),bw=(Wd-pl-10)/TM.length;
    const mx=Math.max(1,...TM.map(o=>o.co?Math.max(o.T.dt,o.T.cp||0):0))*1.1,mn=Math.min(0,...TM.map(o=>o.co&&o.T.ln!=null?o.T.ln:0)),y=v=>pt+(Hh-pt-pb)*(mx-v)/(mx-mn);
    let s=`<svg viewBox="0 0 ${Wd} ${Hh}" width="100%" class="plc-svg">`;
    for(let k=0;k<=4;k++){const v=mn+(mx-mn)*k/4;s+=`<line x1="${pl}" x2="${Wd}" y1="${y(v)}" y2="${y(v)}" stroke="#eef0f4"/><text x="${pl-6}" y="${y(v)+4}" font-size="10.5" fill="#98a2b3" text-anchor="end">${Math.round(v/1e6).toLocaleString("vi-VN")}</text>`}
    const pts=[];TM.forEach((o,k)=>{const x=pl+k*bw;s+=`<text x="${x+bw/2}" y="${Hh-6}" font-size="11" fill="#6b7590" text-anchor="middle">${plcT(o.ym)}</text>`;if(!o.co)return;
      s+=`<rect x="${x+bw*.2}" y="${y(o.T.dt)}" width="${bw*.28}" height="${y(0)-y(o.T.dt)}" rx="3" fill="#8f96e8"><title>Doanh thu thực ${plcT(o.ym)}: ${plcTr(o.T.dt)}</title></rect>`;
      if(o.T.cp!=null)s+=`<rect x="${x+bw*.52}" y="${y(o.T.cp)}" width="${bw*.28}" height="${y(0)-y(o.T.cp)}" rx="3" fill="#d5d8e6"><title>Tổng chi phí ${plcT(o.ym)}: ${plcTr(o.T.cp)}</title></rect>`;
      if(o.T.ln!=null)pts.push([x+bw/2,y(o.T.ln),o])});
    const gl=TM.filter(o=>!o.co&&o.ym<=now);if(gl.length>1){const k0=TM.indexOf(gl[0]);s+=`<text x="${pl+(k0+gl.length/2)*bw}" y="${y(mn+(mx-mn)*.12)}" font-size="11.5" fill="#98a2b3" text-anchor="middle">${plcT(gl[0].ym)}–${plcT(gl[gl.length-1].ym)} chưa có số trên web</text>`}
    if(pts.length>1)s+=`<polyline points="${pts.map(p=>p[0]+","+p[1]).join(" ")}" fill="none" stroke="#17915f" stroke-width="2"/>`;
    pts.forEach(p=>s+=`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#17915f"><title>Lãi/lỗ ròng ${plcT(p[2].ym)}: ${plcTr(p[2].T.ln)}</title></circle>`);
    return `<section class="card plc-kfull"><div class="plc-ch"><h2>Xu hướng theo tháng</h2><span class="plc-leg"><span><i style="background:#8f96e8;height:8px"></i>Doanh thu thực</span><span><i style="background:#d5d8e6;height:8px"></i>Tổng chi phí</span><span><i style="background:#17915f"></i>Lãi/lỗ ròng</span></span></div>${s}</svg></section>`})();
  /* Cơ cấu doanh thu, cơ cấu chi phí (hai biểu đồ tròn chia đôi) */
  const PAL=["#4b54d1","#d6247a","#17915f","#f0a020","#8f96e8","#2bb3c0","#c2810f","#a0a8b8","#6b7590"];
  const pie=(title,items,unit)=>{items=items.filter(i=>i[1]>5e4).sort((a,c)=>c[1]-a[1]);const tot=items.reduce((a,c)=>a+c[1],0);
    if(!tot)return `<section class="card"><div class="plc-ch"><h2>${title}</h2><span class="hint">${unit}</span></div><span class="hint">Chưa có số</span></section>`;
    let a=-Math.PI/2,s=`<svg viewBox="0 0 170 170" width="170" height="170">`;const R=78,r=48,Cx=85,P=(t,rr)=>`${(Cx+rr*Math.cos(t)).toFixed(2)} ${(Cx+rr*Math.sin(t)).toFixed(2)}`;
    items.forEach(([nm,v],i)=>{const e=a+v/tot*Math.PI*2-.0001,l=e-a>Math.PI?1:0;s+=`<path d="M${P(a,R)} A${R} ${R} 0 ${l} 1 ${P(e,R)} L${P(e,r)} A${r} ${r} 0 ${l} 0 ${P(a,r)}Z" fill="${PAL[i%PAL.length]}" stroke="#fff" stroke-width="1.5"><title>${esc(nm)}: ${plcTr(v)}</title></path>`;a=e});
    s+=`<text x="85" y="82" text-anchor="middle" font-size="16" font-weight="700" fill="#2c3150">${plcM(tot)}</text><text x="85" y="99" text-anchor="middle" font-size="10.5" fill="#6b7590">triệu đồng</text></svg>`;
    return `<section class="card"><div class="plc-ch"><h2>${title}</h2><span class="hint">${unit}</span></div><div class="plc-pie">${s}<div class="plc-lgd">${items.map(([nm,v],i)=>`<div><i style="background:${PAL[i%PAL.length]}"></i><span>${esc(nm)}</span><b>${plcM(v)}</b><em>${plcPc(v,tot)}</em></div>`).join("")}</div></div></section>`};
  const pies=!CO.length?"":(()=>{const S=(a,f)=>a.reduce((x,o)=>x+(f(o)||0),0),kenh=[...new Set(CO.flatMap(o=>o.L.filter(l=>l.sec==="dt"&&!l.par).map(l=>l.row)))].map(k=>[k,S(CO,o=>sumL(o,l=>l.sec==="dt"&&!l.par&&l.row===k))]);
    const mc=CO.filter(o=>o.T.cp!=null),cpI=mc.length?PLC_SEC.filter(x=>x[0]!=="dt").map(([k,nm])=>[nm.replace(/ \(.*\)/,"").replace("Chi phí ","").replace(/^./,c=>c.toUpperCase()),S(mc,secTot(k))]):[];
    return `<div class="plc-pies">${pie("Cơ cấu doanh thu theo kênh",kenh,gom(CO))}${pie("Cơ cấu chi phí",cpI,mc.length?gom(mc)+" · gồm giá vốn":"chưa có chi phí chung")}</div>`})();
  /* 11/12 chị Hoa: bỏ dòng tiêu đề trong trang, tên trang ở thanh trên là "Báo cáo P&L" */
  m.innerHTML=`<div class="plc">${kpis}${todo}
   <section class="card plc-kfull"><div class="plc-ch"><h2>Tóm tắt lãi lỗ</h2><span class="hint">triệu đồng</span></div>${tom}</section>
   ${chart}${pies}
   <section class="card plc-kfull"><div class="plc-ch"><h2>Chi tiết lãi và lỗ</h2><span class="hint">triệu đồng · bấm một ô để xem các phiếu</span></div>${tbl}</section></div>`;
  m.querySelectorAll("[data-ck]").forEach(td=>td.onclick=e=>{e.stopPropagation();const c=C[+td.dataset.ci],f=td.dataset.ck;if(!c||!f)return;
    plcPhieuPop(td.dataset.nm+" · "+c.h,plcPhieu(f,c.ms),null)});
  m.querySelectorAll("tr.plc-tg").forEach(r=>r.querySelector("td").onclick=()=>{const g=r.dataset.plcg;PLC.open[g]=!PLC.open[g];renderMain()});
  m.querySelectorAll("[data-plcfix]").forEach(bt=>bt.onclick=()=>{const [go,ym]=bt.dataset.plcfix.split("|"),sv=PERIOD;PERIOD={k:"c",from:ym+"-01",to:plYmEnd(ym),label:"Tháng "+ym.slice(5,7)+"/"+ym.slice(0,4)};try{hubTab(go)}finally{PERIOD=sv}});
}
(function(){if(typeof document==="undefined"||document.getElementById("plc-css"))return;const s=document.createElement("style");s.id="plc-css";s.textContent=`
.plc{font-size:12.5px}.plc .hint{font-size:11.5px}
.pop.pop-side{justify-content:flex-end;align-items:stretch;padding:0;background:rgba(16,24,40,.18)}.pop.pop-side .pop-in{width:min(560px,96vw);max-height:none;height:100%;border-radius:0;background:#fff;padding:16px 18px}.pop-side .plc-popw .card{border:0;box-shadow:none;padding:0}
.plc-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:2px 0 10px}.plc-head h1{font-size:19px;font-weight:800;margin:0;color:#2c3150;text-transform:uppercase;letter-spacing:.2px}
.plc-tag{font-size:11px;padding:2px 8px;border-radius:10px;font-weight:600;white-space:nowrap}.plc-tag.du{background:#fff3df;color:#c2810f}.plc-tag.ok{background:#e2f5ec;color:#17915f}.plc-tag.chua{background:#eef0f5;color:#6b7590}
.plc-kpis{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:10px}
.plc-kpi{display:flex;flex-direction:column;align-items:flex-start;background:#fff;border:1px solid #e5e9f0;border-radius:10px;padding:10px 12px}
.plc-vs{font-size:11.5px;color:#6b7590}.plc-kl{font-size:12px;font-weight:600}.plc-kv{font-size:19px;font-weight:800;margin:4px 0 2px}.plc-km{font-size:11.5px;color:#6b7590}
.plc-up{color:#17915f;font-weight:700}.plc-dn{color:#d63c3c;font-weight:700}
.plc-kfull,.plc-todo{margin:0 0 10px;padding:10px 12px}
.plc-ch{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}.plc-ch h2{font-size:13.5px;font-weight:700;margin:0}.plc-ch .hint,.plc-ch .plc-leg{margin-left:auto}
.plc-leg{display:flex;gap:12px;font-size:11.5px;color:#6b7590}.plc-leg span{display:flex;align-items:center;gap:4px}.plc-leg i{width:14px;height:3px;border-radius:2px}
.plc-todol{max-height:132px;overflow-y:auto;display:grid;gap:4px;padding-right:4px}.plc-todol>div{display:flex;align-items:center;gap:10px;padding:4px 8px;border:1px solid #f1e2c6;background:#fffaf1;border-radius:8px;font-size:12px}.plc-todol b{min-width:44px}.plc-todol span{flex:1}.plc-todol .btn{padding:2px 8px;font-size:11.5px}
.plc-t{width:100%;border-collapse:collapse}.plc-t th,.plc-t td{padding:5px 6px;border-bottom:1px solid #e5e9f0;white-space:nowrap}.plc-t th{font-size:11.5px;color:#6b7590;font-weight:600;background:#f6f8fc}.plc-t .n{text-align:right}
.plc-ky{overflow:auto}#main .plc .plc-ky{max-height:none}.plc-ky th:first-child,.plc-ky td:first-child{position:sticky;left:0;z-index:1;background:#fff;min-width:280px;border-right:1px solid #e5e9f0}.plc-ky th:first-child{background:#f6f8fc;z-index:2}
.plc-ky th .plc-tag{display:block;margin:3px 0 0 auto;width:max-content;font-size:10px}
.plc-t tr.plc-sec td{background:#e9ebfc!important;color:#3b42b0;font-weight:700;font-size:12px}.plc-t tr.plc-sec td.cc{background:#e2e4f6!important}.plc-t tr.plc-sec .plc-tag{display:inline;margin-left:4px;font-size:10px;padding:1px 6px}
.plc-t tr.plc-it td:first-child{padding-left:16px}.plc-t tr.plc-it2 td{color:#5a6480;font-size:11.5px}.plc-t tr.plc-it2 td:first-child{padding-left:34px}
.plc-t tr.plc-sub td{font-weight:700;background:#f8faff}.plc-t tr.plc-big td{background:#e7ecfa;font-weight:800}.plc-t tr.plc-tot td{background:#eef3fc;font-weight:700}.plc-t tr.plc-pct td{color:#7a8190;font-size:11.5px}
.plc-ky .qc{background:#fafaff}.plc-ky th.qc{background:#f0f1fb}.plc-ky .yc{background:#f6fbf8;font-weight:600}.plc-ky th.yc{background:#e9f5ee}.plc-ky .cc{background:#fbfbf3}.plc-ky th.cc{background:#f3f3e4}
.plc-ky td.plc-miss{background:#fff4e5!important;color:#b54708;font-size:11px;font-style:italic}.plc-na{color:#98a2b3;font-style:italic;font-size:11.5px}
.plc-tg td:first-child{cursor:pointer}.plc-ar{display:inline-block;width:14px;color:#6b7590;font-size:9px;transition:transform .15s}.plc-tg.open .plc-ar{transform:rotate(90deg)}
.plc-ck{cursor:pointer}.plc-ck:hover{text-decoration:underline dotted;background:#f2f6fd!important}
.plc-svg{display:block;max-height:none}.plc-svg text{font-family:inherit}
.plc-pies{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}.plc-pies .card{margin:0;padding:10px 12px}
.plc-pie{display:flex;align-items:center;gap:18px}.plc-pie svg{flex:0 0 170px}.plc-lgd{flex:1;min-width:0;font-size:12.5px}.plc-lgd div{display:flex;align-items:center;gap:8px;padding:3px 0;border-bottom:1px dashed #eef0f4}.plc-lgd i{width:10px;height:10px;border-radius:3px;flex:0 0 10px}.plc-lgd span{flex:1}.plc-lgd b{font-weight:600}.plc-lgd em{font-style:normal;color:#6b7590;width:46px;text-align:right}
.plc-phieu table{table-layout:fixed}.plc-phieu th,.plc-phieu td{padding:5px 4px}.plc-phieu th:nth-child(1){width:78px}.plc-phieu th:nth-child(2){width:92px}.plc-phieu th:nth-child(4){width:104px}.plc-phieu td{white-space:normal;overflow-wrap:anywhere}.plc-phieu td:first-child,.plc-phieu td.n{white-space:nowrap}
.plc-popw{max-width:640px;margin:0 auto}.plc-pc h2{font-size:14px;margin:0 0 4px}.plc-pc p{margin:6px 0}
@media(max-width:1100px){.plc-kpis{grid-template-columns:repeat(3,1fr)}.plc-pies{grid-template-columns:1fr}}
@media(max-width:640px){.plc-kpis{grid-template-columns:repeat(2,1fr)}.plc-pie{flex-direction:column}}
`;document.head.appendChild(s)})();
