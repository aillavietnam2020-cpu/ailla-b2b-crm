/* ================= HIỆU SUẤT CÔNG VIỆC (chị Hoa duyệt bản mẫu 06/12/2026) =================
   Task giao việc › Hiệu suất công việc: mọi việc một người làm trong tháng ở một chỗ.
   - Việc được giao / tự giao: d.tasks (tháng đang chạy) + luuTru.tasks (tháng cũ). Tự giao = tuThem hoặc người tạo = người làm.
     Việc còn chia nhóm theo nội dung (video / bài đăng / công việc khác) để lọc "Video", "Bài đăng", "Công việc khác".
   - Video: thẻ video (d.cards + luuTru.cards) tính cho người làm (mkOf), vào tháng Lead duyệt; video kho đăng nguyên và đăng lại không tính.
     Video chưa duyệt (đang làm, chờ duyệt, cần sửa) chỉ hiện ở tháng đang chạy.
   - Bài đăng: bài Fanpage (cmFpPosts) của người đó theo ngày đăng.
   Ô số trên đầu chạy theo Loại việc đang chọn: Tổng + Hoàn thành, Đang làm, Chờ duyệt, Trễ, Cần sửa (bấm để lọc).
   Bộ lọc là nút bấm xổ danh sách (chị Hoa chốt 06/12). Mỗi người thấy của mình; người quản lý chọn xem từng người.
   Tên toàn cục bắt đầu bằng "hs". */
const HS={m:"",u:"",lo:[],st:"",q:"",dd:"",wt:"pb",wq:"",p:""};
/* Loại việc chi tiết (Lead Content góp ý 15/12, bản demo biểu đồ gọn đã duyệt): lọc chọn nhiều, có ô tìm */
const HS_LO=[["vid","Video mới"],["nb","Nhân bản win"],["fb","Bài đăng Fanpage"],["quay","Đi quay"],["ton","Sửa video tồn"],["edit","Edit / dựng (việc giao)"],["tu","Việc tự giao"],["khac","Công việc khác"]];
const hsKind=r=>r.nb?"nb":r.lo==="vid"?"vid":r.lo==="fb"?"fb":/^Đi quay/i.test(r.ten)?"quay":/^Sửa video tồn/i.test(r.ten)?"ton":r.lo==="tu"?"tu":r.nhom==="fb"?"fb":r.nhom==="vid"?"edit":"khac";
const HS_ST=[["","Tất cả"],["done","Hoàn thành"],["lam","Đang làm"],["cho","Chờ duyệt"],["tre","Trễ"],["sua","Cần sửa"]];
const HS_TAG={vid:["Video","#d97706"],nb:["Nhân bản win","#be185d"],fb:["Bài đăng","#9333ea"],quay:["Đi quay","#0284c7"],ton:["Sửa tồn","#ea580c"],edit:["Edit / dựng","#4f46e5"],tu:["Việc tự giao","#0d9488"],khac:["Việc được giao","#2563eb"]};
const HS_PL={xong:["Đúng hạn","#16a34a"],xtre:["Xong trễ","#d97706"],lam:["Đang làm","#2563eb"],cho:["Chờ duyệt","#7c3aed"],tre:["Đang trễ","#dc2626"],sua:["Cần sửa","#dc2626"],duyet:["Chờ đăng","#0d9488"],dang:["Đã lên kênh","#16a34a"],bai:["Đã đăng","#16a34a"]};
const hsNhom=t=>/video|quay|edit|dựng|nhân bản|hook|kịch bản|worker/i.test(t)?"vid":/bài|fanpage|caption|page/i.test(t)?"fb":"khac";
const hsPad=n=>String(n).padStart(2,"0");
const hsIso=(m,n)=>{if(!n)return "";const [y,mo]=m.split("-").map(Number),x=new Date(y,mo-1,+n);return x.getFullYear()+"-"+hsPad(x.getMonth()+1)+"-"+hsPad(x.getDate())};
const hsVN=s=>{const m=String(s||"").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?`${m[3]}-${hsPad(m[2])}-${hsPad(m[1])}`:""};
const hsDM=s=>s?s.slice(8,10)+"/"+s.slice(5,7):"—";
const hsToday=()=>{const t=new Date();return t.getFullYear()+"-"+hsPad(t.getMonth()+1)+"-"+hsPad(t.getDate())};
/* ai xem được ai (chị Hoa 06/12): Lead xem nhân sự trong team, trưởng phòng xem cả phòng (Marketing = Content + Digital + KOC), CEO xem tất cả; nhân sự chỉ xem mình. Quyền giao việc toàn công ty không mở xem hết. */
function hsPeople(){const U=(D().users||[]).filter(u=>u.active!==false&&u.role!=="admin");if(ME.role==="admin")return U;
  const tk=u=>typeof cwTeamOfU==="function"?cwTeamOfU(u):teamOf(u),ph=k=>typeof cwPhKey==="function"?cwPhKey(k):k,me=tk(ME);
  const ok=ME.role==="lead"?(u=>tk(u)===me):ME.role==="truongphong"?(u=>ph(tk(u))===ph(me)):(u=>false);
  return U.filter(u=>u.id===ME.id||ok(u)).sort((a,b)=>(a.id===ME.id?-1:b.id===ME.id?1:a.name.localeCompare(b.name)))}
function hsMonths(){const d=D(),L=d.luuTru||{},s=new Set([d.month]);(L.tasks||[]).concat(L.cards||[]).forEach(x=>{if(/^\d{4}-\d{2}$/.test(x.thang||""))s.add(x.thang)});return [...s].sort().reverse()}
/* gom việc của một người trong một tháng về một dạng dòng */
function hsRows(uid,M){const d=D(),L=d.luuTru||{},cur=M===d.month,td=hsToday(),out=[];
  const T=cur?(d.tasks||[]):(L.tasks||[]).filter(t=>t.thang===M);
  T.forEach(t=>{if(t.nguoi!==uid)return;const han=hsIso(M,t.han),xong=t.st==="done"?hsIso(M,t.xongNgay):"",tu=!!t.tuThem||(!!t.tao&&t.tao===t.nguoi);
    const st=t.st==="done"?(xong&&han&&xong>han?"xtre":"xong"):t.tlNote?"sua":t.st==="review"?"cho":(han&&han<td)?"tre":"lam";
    out.push({lo:tu?"tu":"giao",nhom:hsNhom(t.ten||""),nb:/nhân bản/i.test(t.ten||""),ten:String(t.ten||"").trim(),ai:tu?"Tự giao":userName(t.tao)||"—",ngay:xong||han,han,xong,st,don:null,gmv:null,open:()=>openTask(t.id)})});
  const C=(d.cards||[]).concat(L.cards||[]);
  C.forEach(c=>{if(typeof cmIsFpCard==="function"&&cmIsFpCard(c))return;if(c.fpId||!chOf(c.kenh).needId||c.repostOf||c.agency)return;
    if(typeof mixOf==="function"&&mixOf(c)==="ton")return;if((typeof mkOf==="function"?mkOf(c):c.nguoiEdit)!==uid)return;
    const h=c.history||[],at=to=>{const x=h.find(e=>to.includes(e.to));return x?hsVN(x.t||x.at):""},duyet=at(["dceo","dang","xong"]);
    let st;if(duyet&&["dceo","dang","xong"].includes(c.step)){if(!duyet.startsWith(M))return;st=c.step==="xong"?"dang":c.step==="dceo"?"cho":"duyet"}
    else{if(!cur||!["kb","edit","quay","dkb","dvd","worker"].includes(c.step))return;st=c.step==="dvd"?"cho":(c.gopy||[]).length?"sua":"lam"}
    const dang=c.step==="xong"?at(["xong"]):"";
    /* bản nhân video win có hạn giao, quá hạn chưa nộp thì tính trễ (14/12) */
    const nb=typeof nbIs==="function"&&nbIs(c),han=nb?hsIso(M,c.han):"";if(nb&&st==="lam"&&han&&han<td)st="tre";
    out.push({lo:"vid",nb,ten:(c.maVideo||c.id)+" · "+String(c.hookText||c.yTuong||"Video").slice(0,70)+" · "+sk(c.sku).n,ai:chOf(c.kenh).short,ngay:duyet||at(["dvd"])||han,han,xong:duyet,dang,st,don:+c.don||0,gmv:+c.gmv||0,open:()=>openCard(c.id)})});
  if(typeof cmFpPosts==="function"){const nm=userName(uid);cmFpPosts().forEach(p=>{if(p.nguoi!==nm||!String(p.ngay||"").startsWith(M))return;
    const st=p.st==="p"?(p.ngay&&p.link?"bai":"bai"):p.st==="d"?"duyet":p.st==="c"||p.st==="e"?"cho":p.st==="s"?"sua":(p.ngay<td?"tre":"lam");
    out.push({lo:"fb",ten:String(p.angle||"Bài đăng").slice(0,90),ai:p.page,ngay:p.ngay,han:p.ngay,xong:p.st==="p"?p.ngay:"",st,don:null,gmv:null,open:()=>{if(typeof cmFpOpen==="function")cmFpOpen(p.id)}})})}
  return out.sort((a,b)=>String(b.ngay).localeCompare(String(a.ngay)))}
/* Chọn người kiểu Pancake (chị Hoa 07/12): mặc định Tất cả; lọc theo Phòng ban hoặc Nhân viên, chọn một, không lọc loại trừ / chọn nhiều.
   HS.u = "" (tất cả người được xem) | "pb:<mã phòng>" | id người. */
const hsPbN=k=>((D().departments||[]).find(p=>p.k===k)||{}).n||k||"Chưa có phòng";
function hsWhoIds(P){return HS.u===""?P.map(u=>u.id):HS.u.startsWith("pb:")?P.filter(u=>(u.phongBan||"")===HS.u.slice(3)).map(u=>u.id):[HS.u]}
function hsWhoLb(){return HS.u===""?"Tất cả":HS.u.startsWith("pb:")?hsPbN(HS.u.slice(3)):userName(HS.u)||"—"}
function hsRowsAll(P,M){const ids=hsWhoIds(P);
  return ids.flatMap(id=>hsRows(id,M).map(r=>({...r,who:userName(id),k:hsKind(r)}))).sort((a,b)=>String(b.ngay).localeCompare(String(a.ngay)))}
function hsWho(){const w=document.getElementById("hs-who");if(!w)return;const P=hsPeople(),q=HS.wq.toLowerCase(),op=HS.dd==="who";
  const pbs=[...new Set(P.map(u=>u.phongBan||""))].map(k=>["pb:"+k,hsPbN(k),P.filter(u=>(u.phongBan||"")===k).length]).sort((a,b)=>a[1].localeCompare(b[1]));
  const L=(HS.wt==="pb"?pbs:P.map(u=>[u.id,u.name,""])).filter(x=>!q||x[1].toLowerCase().includes(q));
  w.innerHTML=`<button type="button" class="hs-ddb${HS.u?" set":""}" data-hswho="1">Người: <b>${esc(hsWhoLb())}</b> ▾</button>${op?`<div class="hs-ddm hs-w2"><div class="hs-wl"><button type="button" class="${HS.u===""?"on":""}" data-hswu="">Tất cả</button><button type="button" class="${HS.wt==="pb"?"cur":""}" data-hswt="pb">Phòng ban <em>›</em></button><button type="button" class="${HS.wt==="nv"?"cur":""}" data-hswt="nv">Nhân viên <em>›</em></button></div>
   <div class="hs-wr"><input id="hs-wq" placeholder="${HS.wt==="pb"?"Tìm phòng ban":"Tìm nhân viên"}" value="${esc(HS.wq)}"><div class="hs-wli">${L.map(([k,t,n])=>`<button type="button" class="${HS.u===k?"on":""}" data-hswu="${esc(k)}"><span>${esc(t)}</span>${n!==""?`<em>${n}</em>`:""}</button>`).join("")||`<p class="hint" style="padding:8px">Không thấy.</p>`}</div></div></div>`:""}`;
  const m=w.querySelector(".hs-ddm");if(m)m.onclick=e=>e.stopPropagation();
  w.querySelector("[data-hswho]").onclick=e=>{e.stopPropagation();HS.dd=op?"":"who";if(HS.dd==="who")HS.wq="";hsWho();const i=document.getElementById("hs-wq");if(i)i.focus()};
  w.querySelectorAll("[data-hswt]").forEach(b=>b.onclick=()=>{HS.wt=b.dataset.hswt;HS.wq="";hsWho()});
  w.querySelectorAll("[data-hswu]").forEach(b=>b.onclick=()=>{HS.u=b.dataset.hswu;HS.dd="";HS.p="";hsWho();hsBody()});
  const i=w.querySelector("#hs-wq");if(i)i.oninput=e=>{HS.wq=e.target.value;const pos=e.target.selectionStart;hsWho();const j=document.getElementById("hs-wq");if(j){j.focus();j.setSelectionRange(pos,pos)}}}
const hsDone=r=>["xong","xtre","duyet","dang","bai"].includes(r.st);
const hsStOk=(r,f)=>!f||(f==="done"?hsDone(r):f==="tre"?(r.st==="tre"||r.st==="xtre"):r.st===f);
const hsLoOk=(r,L)=>!L.length||L.includes(r.k);
const hsPill=(t,c)=>`<span class="hs-pl" style="background:${c}1f;color:${c}">${esc(t)}</span>`;
function hsCss(){if(document.getElementById("hs-css"))return;const s=document.createElement("style");s.id="hs-css";s.textContent=`
.hs-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}.hs-bar .sp{flex:1}
.hs-kp{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;margin-bottom:14px}
.hs-k{background:var(--card,#fff);border:1px solid var(--line,#e4e7ee);border-radius:12px;padding:12px 14px;cursor:pointer}.hs-k.on{outline:2px solid #4f46e5}
.hs-k small,.hs-k i{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted,#6b7385)}.hs-k small{font-size:13px}.hs-k i{font-style:normal;font-size:12.5px}.hs-k b{display:block;font-size:26px;line-height:1.2}
.hs-wk{display:flex;gap:14px;align-items:flex-end;height:160px}.hs-col{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px;height:100%}
.hs-stk{width:min(70px,70%);display:flex;flex-direction:column-reverse;border-radius:6px 6px 0 0;overflow:hidden}.hs-stk i{display:block}.hs-col small{color:var(--muted,#6b7385);font-size:12.5px;white-space:nowrap}
.hs-lg{display:flex;flex-wrap:wrap;gap:14px;margin-top:8px;font-size:13px;color:var(--muted,#6b7385)}.hs-dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px}
.hs-fl{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px}.hs-dd{position:relative}
.hs-ddb{border:1px solid var(--line,#e4e7ee);background:var(--card,#fff);border-radius:8px;padding:7px 12px;font:inherit;cursor:pointer;white-space:nowrap}.hs-ddb.set{border-color:#4f46e5;color:#4f46e5}
.hs-ddm{position:absolute;top:calc(100% + 4px);left:0;z-index:30;background:var(--card,#fff);border:1px solid var(--line,#e4e7ee);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:6px;min-width:220px}
.hs-ddm button{display:flex;width:100%;justify-content:space-between;gap:16px;border:0;background:none;font:inherit;padding:8px 10px;border-radius:6px;cursor:pointer;white-space:nowrap}.hs-ddm button:hover{background:#f1f2f8}.hs-ddm button.on{background:#4f46e51f;color:#4f46e5;font-weight:600}.hs-ddm em{font-style:normal;color:var(--muted,#6b7385)}
.hs-bar{flex-wrap:nowrap}.hs-bar #hs-q{width:280px;max-width:40vw}
.hs-w2{display:flex;padding:0;min-width:0}.hs-wl{border-right:1px solid var(--line,#e4e7ee);padding:6px;min-width:170px}.hs-wl button.cur{background:#f1f2f8}
.hs-wr{padding:8px;width:260px}.hs-wr input{width:100%;margin-bottom:6px}.hs-wli{max-height:300px;overflow:auto}
.hs-pl{display:inline-block;border-radius:999px;padding:1px 9px;font-size:12.5px;font-weight:600;white-space:nowrap}
.hs-t td{white-space:nowrap}.tbl.hs-t td,.tbl.hs-t th{padding-left:9px!important;padding-right:9px!important}.tbl.hs-t td{font-size:13px!important}.tbl.hs-t th{font-size:12.5px!important}.tbl.hs-t td>span,.tbl.hs-t td .pill{font-size:12px}.hs-fl,.hs-fl button,.hs-fl select{font-size:13px}.hs-t td.wrap{max-width:260px;overflow:hidden;text-overflow:ellipsis}.hs-t td,.hs-t th{vertical-align:middle}.hs-t tr.clk{cursor:pointer}
.hs-g3{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(0,1fr);gap:12px;margin-bottom:12px}.hs-g3.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.hs-cw{background:var(--card,#fff);border:1px solid var(--line,#e4e7ee);border-radius:12px;overflow:hidden}.hs-cw h3{margin:0;padding:8px 12px;font-size:13.5px;border-bottom:1px solid var(--line,#e4e7ee);white-space:nowrap}.hs-cw h3 span{font-size:12px;color:var(--muted,#6b7385);font-weight:500;margin-left:6px}.hs-pad{padding:8px 12px}
.hs-pr{display:grid;grid-template-columns:140px minmax(0,1fr) auto;align-items:center;gap:8px;padding:4px;border-radius:8px}.hs-pr.on{background:#eef0ff}
.hs-pn{border:0;background:none;font:inherit;font-size:13px;text-align:left;cursor:pointer;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0}.hs-pn:hover{color:#4f46e5}
.hs-trk{height:9px;border-radius:9px;background:#eceef4}.hs-trk>div{display:flex;height:100%;border-radius:9px;overflow:hidden}.hs-trk i{display:block}
.hs-bx{background:#4f5bd5}.hs-bt{background:#e04848}.hs-bo{background:#c9cdf3}
.hs-pv{font-size:12px;color:var(--muted,#6b7385);white-space:nowrap}.hs-pv em{font-style:normal}.hs-pv em.r{color:#e04848;font-weight:600}
.hs-lgd{display:flex;gap:4px 12px;flex-wrap:wrap;font-size:11.5px;color:var(--muted,#6b7385);margin:6px 0 0}.hs-lgd i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.hs-lr{display:grid;grid-template-columns:120px minmax(0,1fr) 30px;gap:10px;align-items:center;width:100%;border:0;background:none;font:inherit;font-size:13px;color:inherit;padding:2px 4px;border-radius:8px;cursor:pointer;text-align:left}.hs-lr:hover,.hs-lr.on{background:#eef0ff}.hs-lr span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hs-lr i{height:8px;border-radius:9px;background:#eceef4;overflow:hidden}.hs-lr i b{display:block;height:100%;background:#4f5bd5;border-radius:9px}.hs-lr em{font-style:normal;text-align:right;font-weight:600}
.hs-ln{width:100%;height:auto;display:block}.hs-ln .ax{stroke:#e4e7ee}.hs-ln .pl{fill:none;stroke:#4f5bd5;stroke-width:2}.hs-ln circle{fill:#4f5bd5}.hs-ln text{font-size:10px;fill:#6b7385;text-anchor:middle}.hs-ln .mxl{font-weight:700;fill:#1d2130}
.hs-ddm label{display:flex;gap:9px;align-items:center;padding:7px 9px;border-radius:6px;cursor:pointer;white-space:nowrap}.hs-ddm label:hover{background:#f1f2f8}.hs-ddm label em{margin-left:auto;font-style:normal;color:var(--muted,#6b7385)}.hs-ddm input[type=text]{width:100%;margin-bottom:6px}.hs-ddm input[type=checkbox]{width:auto;margin:0;flex:none}
.hs-ddm .ft{display:flex;justify-content:space-between;border-top:1px solid var(--line,#e4e7ee);margin-top:4px;padding:6px 4px 0}.hs-ddm .ft button{width:auto;padding:2px 6px}
.hs-chip{display:inline-flex;gap:6px;align-items:center;border:1px solid #4f46e5;color:#4f46e5;border-radius:999px;padding:3px 10px;font-size:12.5px;font-weight:600;white-space:nowrap}.hs-chip b{cursor:pointer}
@media(max-width:1100px){.hs-g3,.hs-g3.two{grid-template-columns:minmax(0,1fr)}}
@media(max-width:900px){.hs-kp{grid-template-columns:repeat(2,minmax(0,1fr))}}`;document.head.appendChild(s)}
/* 3 biểu đồ gọn một hàng (chị Hoa duyệt demo 15/12): theo người (bấm tên lọc danh sách), theo loại việc (bấm lọc), việc xong theo ngày */
function hsCharts(B,many){const ppl=[...new Set(B.map(r=>r.who))].sort((x,y)=>B.filter(r=>r.who===y).length-B.filter(r=>r.who===x).length);
  const by=p=>B.filter(r=>r.who===p),mx=Math.max(1,...ppl.map(p=>by(p).length));
  const c1=ppl.map(p=>{const rs=by(p),d=rs.filter(hsDone),xd=d.filter(r=>r.st!=="xtre").length,tr=rs.filter(r=>r.st==="tre"||r.st==="xtre").length,pc=d.length?Math.round(xd/d.length*100)+"%":"–";
    return `<div class="hs-pr${HS.p===p?" on":""}"><button type="button" class="hs-pn" data-hsp="${esc(p)}" title="${esc(p)}">${esc(p)}</button><div class="hs-trk"><div style="width:${rs.length/mx*100}%"><i class="hs-bx" style="flex:${xd} 0 0"></i><i class="hs-bt" style="flex:${tr} 0 0"></i><i class="hs-bo" style="flex:${rs.length-xd-tr} 0 0"></i></div></div><span class="hs-pv">${rs.length} · <em class="${tr?"r":""}">${tr} trễ</em> · ${pc}</span></div>`}).join("")+'<p class="hs-lgd"><span><i class="hs-bx"></i>Xong đúng hạn</span><span><i class="hs-bt"></i>Trễ</span><span><i class="hs-bo"></i>Còn lại</span><span>số: tổng · trễ · % đúng hạn</span></p>';
  const BP=HS.p?B.filter(r=>r.who===HS.p):B,LF=HS_LO.filter(([k])=>B.some(r=>r.k===k)),lm=Math.max(1,...LF.map(([k])=>BP.filter(r=>r.k===k).length));
  const c2=LF.map(([k,tl])=>{const n=BP.filter(r=>r.k===k).length;return `<button type="button" class="hs-lr${HS.lo.length===1&&HS.lo[0]===k?" on":""}" data-hslk="${k}"><span title="${esc(tl)}">${esc(tl)}</span><i><b style="width:${n/lm*100}%"></b></i><em>${n}</em></button>`}).join("")||'<p class="hint">Không có việc.</p>';
  const [y,mo]=HS.m.split("-").map(Number),nd=new Date(y,mo,0).getDate(),td=hsToday(),days=[...Array(nd)].map((_,i)=>HS.m+"-"+hsPad(i+1)).filter(x=>x<=td);if(!days.length)days.push(HS.m+"-01");
  const dv=days.map(x=>BP.filter(r=>hsDone(r)&&r.xong===x).length),dm=Math.max(1,...dv),W=420,H=170,px=i=>14+i*(W-28)/Math.max(1,days.length-1),py=v=>H-22-(v/dm)*(H-40),im=dv.indexOf(Math.max(...dv));
  const tk=[0,Math.round((days.length-1)/3),Math.round((days.length-1)*2/3),days.length-1].filter((v,i,a)=>a.indexOf(v)===i);
  const c3=`<svg viewBox="0 0 ${W} ${H}" class="hs-ln"><line x1="14" x2="${W-14}" y1="${py(0)}" y2="${py(0)}" class="ax"/><polyline points="${dv.map((v,i)=>px(i)+","+py(v)).join(" ")}" class="pl"/>${dv.map((v,i)=>`<circle cx="${px(i)}" cy="${py(v)}" r="3.5"><title>${hsDM(days[i])}: ${v} việc xong</title></circle>`).join("")}${tk.map(i=>`<text x="${px(i)}" y="${H-4}">${hsDM(days[i])}</text>`).join("")}${dv[im]?`<text x="${px(im)}" y="${py(dv[im])-8}" class="mxl">${dv[im]}</text>`:""}</svg>`;
  return `<div class="hs-g3${many?"":" two"}">${many?`<section class="hs-cw"><h3>Hiệu suất theo người<span>bấm tên để xem</span></h3><div class="hs-pad">${c1}</div></section>`:""}<section class="hs-cw"><h3>Việc theo loại<span>bấm để lọc</span></h3><div class="hs-pad">${c2}</div></section><section class="hs-cw"><h3>Việc xong theo ngày<span>${HS.p?esc(HS.p):"trong tháng"}</span></h3><div class="hs-pad">${c3}</div></section></div>`}
function hsBody(){const box=document.getElementById("hs-body");if(!box)return;const P0=hsPeople(),R=hsRowsAll(P0,HS.m),many=hsWhoIds(P0).length>1;
  if(HS.p&&!R.some(r=>r.who===HS.p))HS.p="";
  const q=HS.q.toLowerCase(),B=R.filter(r=>!q||(r.ten+" "+r.ai).toLowerCase().includes(q)),BW=HS.p?B.filter(r=>r.who===HS.p):B,B0=BW.filter(r=>hsLoOk(r,HS.lo));
  const D0=B0.filter(hsDone),dung=D0.filter(r=>r.st!=="xtre").length;
  const sub={done:"đúng hạn "+(D0.length?Math.round(dung/D0.length*100):0)+"%",lam:"chưa xong",cho:"đã nộp, chờ người duyệt",tre:"đang trễ + xong trễ",sua:"bị trả lại"};
  const K=[["Tổng số việc",B0.length,"",""]].concat(HS_ST.slice(1).map(([k,t])=>[t,B0.filter(r=>hsStOk(r,k)).length,sub[k],k]));
  const nS=k=>B0.filter(r=>hsStOk(r,k)).length,lol=!HS.lo.length?"Tất cả":HS.lo.length===1?HS_LO.find(x=>x[0]===HS.lo[0])[1]:HS.lo.length+" loại";
  const ddLo=`<div class="hs-dd"><button type="button" class="hs-ddb${HS.lo.length?" set":""}" data-hsdd="lo">Loại việc: <b>${esc(lol)}</b> ▾</button>${HS.dd==="lo"?`<div class="hs-ddm"><input type="text" id="hs-lq" placeholder="Tìm loại việc">${HS_LO.map(([k,t])=>`<label data-lt="${esc(t.toLowerCase())}"><input type="checkbox" data-hslo="${k}" ${HS.lo.includes(k)?"checked":""}> ${esc(t)}<em>${BW.filter(r=>r.k===k&&hsStOk(r,HS.st)).length}</em></label>`).join("")}<div class="ft"><button type="button" class="lnk" data-hsloall>Tất cả</button><button type="button" class="lnk" data-hsclose>Xong</button></div></div>`:""}</div>`;
  const ddSt=`<div class="hs-dd"><button type="button" class="hs-ddb${HS.st?" set":""}" data-hsdd="st">Trạng thái: <b>${esc(HS_ST.find(x=>x[0]===HS.st)[1])}</b> ▾</button>${HS.dd==="st"?`<div class="hs-ddm">${HS_ST.map(([k,t])=>`<button type="button" class="${k===HS.st?"on":""}" data-hspk="st|${k}"><span>${esc(t)}</span><em>${nS(k)}</em></button>`).join("")}</div>`:""}</div>`;
  const Lr=B0.filter(r=>hsStOk(r,HS.st));const sv=Lr.some(r=>(r.don!=null&&r.don!=="")||(r.gmv!=null&&r.gmv!==""));const shWho=many&&!HS.p;
  box.innerHTML=`<div class="hs-kp">${K.map((k,i)=>`<div class="hs-k${HS.st===k[3]?" on":""}" data-hsk="${i}" title="${esc(k[2])}"><small>${esc(k[0])}</small><b${(k[3]==="tre"||k[3]==="sua")&&k[1]?' style="color:#dc2626"':""}>${k[1]}</b></div>`).join("")}</div>
  ${hsCharts(B,many)}
  <section class="card"><div class="hs-fl">${ddLo}${ddSt}${HS.p?`<span class="hs-chip">Người làm: ${esc(HS.p)} <b data-hspx title="Bỏ lọc">×</b></span>`:""}${HS.lo.length||HS.st||HS.p?'<button type="button" class="lnk" id="hs-clr">Xóa lọc</button>':""}<span class="hint">${Lr.length} việc</span></div>
   <div class="tbl-wrap"><table class="tbl hs-t"><thead><tr><th>Ngày</th><th>Loại</th><th>Việc</th>${shWho?"<th>Người làm</th>":""}<th>Ai giao / kênh</th><th>Hạn</th><th>Xong ngày</th><th>Tình trạng</th>${sv?'<th class="n">Đơn</th><th class="n">GMV</th>':""}</tr></thead><tbody>
   ${Lr.map((r,i)=>`<tr class="clk" data-hsr="${i}"><td>${hsDM(r.ngay)}</td><td>${hsPill(...HS_TAG[r.k])}</td><td class="wrap" title="${esc(r.ten)}">${esc(r.ten)}</td>${shWho?`<td>${esc(r.who||"—")}</td>`:""}<td>${esc(r.ai||"—")}</td><td>${hsDM(r.han)}</td><td>${hsDM(r.xong)}</td><td>${hsPill(HS_PL[r.st][0],HS_PL[r.st][1])}</td>${sv?`<td class="n">${r.don==null?"":r.don?nf(r.don):"—"}</td><td class="n">${r.gmv==null?"":r.gmv?money(r.gmv):"—"}</td>`:""}</tr>`).join("")||`<tr><td colspan="${(shWho?8:7)+(sv?2:0)}" class="empty">Không có việc nào.</td></tr>`}</tbody></table></div>
   <p class="hint">Bấm một dòng để mở việc. Video tính vào tháng Lead duyệt, cho người làm; video kho đem đăng lại không tính là video làm mới.</p></section>`;
  box.querySelectorAll("[data-hsk]").forEach(e=>e.onclick=()=>{HS.st=K[+e.dataset.hsk][3];hsBody()});
  box.querySelectorAll("[data-hsdd]").forEach(b=>b.onclick=e=>{e.stopPropagation();HS.dd=HS.dd===b.dataset.hsdd?"":b.dataset.hsdd;hsBody();const i=document.getElementById("hs-lq");if(i)i.focus()});
  box.querySelectorAll(".hs-fl .hs-ddm").forEach(m=>m.onclick=e=>e.stopPropagation());
  box.querySelectorAll("[data-hspk]").forEach(b=>b.onclick=e=>{e.stopPropagation();const [id,k]=b.dataset.hspk.split("|");HS[id]=k;HS.dd="";hsBody()});
  /* ô tìm loại việc: chỉ ẩn/hiện dòng, không vẽ lại khi đang gõ */
  const lq=box.querySelector("#hs-lq");if(lq)lq.oninput=()=>{const v=lq.value.toLowerCase();box.querySelectorAll("[data-lt]").forEach(l=>l.hidden=!!v&&!l.dataset.lt.includes(v))};
  box.querySelectorAll("[data-hslo]").forEach(c=>c.onchange=()=>{const k=c.dataset.hslo;HS.lo=c.checked?HS.lo.concat(k):HS.lo.filter(x=>x!==k);hsBody()});
  const la=box.querySelector("[data-hsloall]");if(la)la.onclick=()=>{HS.lo=[];hsBody()};
  const lc=box.querySelector("[data-hsclose]");if(lc)lc.onclick=()=>{HS.dd="";hsBody()};
  box.querySelectorAll("[data-hsp]").forEach(b=>b.onclick=()=>{HS.p=HS.p===b.dataset.hsp?"":b.dataset.hsp;hsBody()});
  box.querySelectorAll("[data-hslk]").forEach(b=>b.onclick=()=>{const k=b.dataset.hslk;HS.lo=HS.lo.length===1&&HS.lo[0]===k?[]:[k];hsBody()});
  const px=box.querySelector("[data-hspx]");if(px)px.onclick=()=>{HS.p="";hsBody()};
  const c=box.querySelector("#hs-clr");if(c)c.onclick=()=>{HS.lo=[];HS.st="";HS.p="";hsBody()};
  box.querySelectorAll("[data-hsr]").forEach(t=>t.onclick=()=>{const r=Lr[+t.dataset.hsr];if(r&&r.open)r.open()})}
document.addEventListener("click",()=>{if(HS.dd&&document.getElementById("hs-body")){const w=HS.dd==="who";HS.dd="";if(w)hsWho();else hsBody()}});
function pHieuSuat(m){hsCss();const d=D(),P=hsPeople(),Ms=hsMonths();HS.m=pMonth();/* chị Hoa 07/12: tháng theo ô thời gian trên thanh trên cùng, không có ô chọn tháng riêng */if(P.length<2)HS.u=ME.id;else if(HS.u&&!HS.u.startsWith("pb:")&&!P.some(u=>u.id===HS.u))HS.u="";
  m.innerHTML=`<div class="ph"><div><h1>Hiệu suất công việc</h1><div class="ph-sub">Mọi việc trong tháng ở một chỗ: việc được giao, việc tự giao, video, bài đăng.${P.length>1?" Lọc theo phòng ban hoặc từng người.":""}</div></div></div>
  <div class="hs-bar">${/* chị Hoa 07/12: bỏ nhãn tháng (trùng ô thời gian trên cùng), ô chọn người gọn một dòng */P.length>1?`<div class="hs-dd" id="hs-who"></div>`:""}<span class="sp"></span><input id="hs-q" placeholder="Tìm việc, mã video, sản phẩm" value="${esc(HS.q)}"></div><div id="hs-body"></div>`;
  hsWho();
  m.querySelector("#hs-q").oninput=e=>{HS.q=e.target.value.trim();hsBody()};hsBody()}
PAGES.cv_hs=pHieuSuat;
/* gắn vào menu Task giao việc, ngay sau "Việc của tôi" */
(function(){const M=typeof MODULES!=="undefined"&&MODULES.find(x=>x.k==="cv");if(!M||M._hs)return;M._hs=1;const g0=M.groups;
  M.groups=()=>g0().map(([t,L])=>{const i=L.findIndex(x=>x&&x[0]==="cv_v");if(i<0||L.some(x=>x&&x[0]==="cv_hs"))return [t,L];const N=L.slice();N.splice(i+1,0,MI("cv_hs","Hiệu suất công việc"));return [t,N]})})();
