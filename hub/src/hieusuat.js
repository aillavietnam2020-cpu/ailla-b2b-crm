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
const HS={m:"",u:"",lo:"",st:"",q:"",dd:"",wt:"pb",wq:""};
const HS_LO=[["","Tất cả"],["giao","Việc được giao"],["tu","Việc tự giao"],["vid","Video"],["fb","Bài đăng"],["khac","Công việc khác"],["nb","Nhân bản win"]];
const HS_ST=[["","Tất cả"],["done","Hoàn thành"],["lam","Đang làm"],["cho","Chờ duyệt"],["tre","Trễ"],["sua","Cần sửa"]];
const HS_TAG={giao:["Việc được giao","#2563eb"],tu:["Việc tự giao","#0d9488"],vid:["Video","#d97706"],fb:["Bài đăng","#9333ea"],nb:["Nhân bản win","#be185d"]};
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
function hsRowsAll(P,M){const ids=hsWhoIds(P);if(ids.length===1)return hsRows(ids[0],M);
  return ids.flatMap(id=>hsRows(id,M).map(r=>({...r,who:userName(id)}))).sort((a,b)=>String(b.ngay).localeCompare(String(a.ngay)))}
function hsWho(){const w=document.getElementById("hs-who");if(!w)return;const P=hsPeople(),q=HS.wq.toLowerCase(),op=HS.dd==="who";
  const pbs=[...new Set(P.map(u=>u.phongBan||""))].map(k=>["pb:"+k,hsPbN(k),P.filter(u=>(u.phongBan||"")===k).length]).sort((a,b)=>a[1].localeCompare(b[1]));
  const L=(HS.wt==="pb"?pbs:P.map(u=>[u.id,u.name,""])).filter(x=>!q||x[1].toLowerCase().includes(q));
  w.innerHTML=`<button type="button" class="hs-ddb${HS.u?" set":""}" data-hswho="1">Người: <b>${esc(hsWhoLb())}</b> ▾</button>${op?`<div class="hs-ddm hs-w2"><div class="hs-wl"><button type="button" class="${HS.u===""?"on":""}" data-hswu="">Tất cả</button><button type="button" class="${HS.wt==="pb"?"cur":""}" data-hswt="pb">Phòng ban <em>›</em></button><button type="button" class="${HS.wt==="nv"?"cur":""}" data-hswt="nv">Nhân viên <em>›</em></button></div>
   <div class="hs-wr"><input id="hs-wq" placeholder="${HS.wt==="pb"?"Tìm phòng ban":"Tìm nhân viên"}" value="${esc(HS.wq)}"><div class="hs-wli">${L.map(([k,t,n])=>`<button type="button" class="${HS.u===k?"on":""}" data-hswu="${esc(k)}"><span>${esc(t)}</span>${n!==""?`<em>${n}</em>`:""}</button>`).join("")||`<p class="hint" style="padding:8px">Không thấy.</p>`}</div></div></div>`:""}`;
  const m=w.querySelector(".hs-ddm");if(m)m.onclick=e=>e.stopPropagation();
  w.querySelector("[data-hswho]").onclick=e=>{e.stopPropagation();HS.dd=op?"":"who";if(HS.dd==="who")HS.wq="";hsWho();const i=document.getElementById("hs-wq");if(i)i.focus()};
  w.querySelectorAll("[data-hswt]").forEach(b=>b.onclick=()=>{HS.wt=b.dataset.hswt;HS.wq="";hsWho()});
  w.querySelectorAll("[data-hswu]").forEach(b=>b.onclick=()=>{HS.u=b.dataset.hswu;HS.dd="";hsWho();hsBody()});
  const i=w.querySelector("#hs-wq");if(i)i.oninput=e=>{HS.wq=e.target.value;const pos=e.target.selectionStart;hsWho();const j=document.getElementById("hs-wq");if(j){j.focus();j.setSelectionRange(pos,pos)}}}
const hsDone=r=>["xong","xtre","duyet","dang","bai"].includes(r.st);
const hsStOk=(r,f)=>!f||(f==="done"?hsDone(r):f==="tre"?(r.st==="tre"||r.st==="xtre"):r.st===f);
const hsLoOk=(r,k)=>!k||(k==="nb"?!!r.nb:k==="giao"||k==="tu"?r.lo===k:k==="khac"?(r.lo==="giao"||r.lo==="tu")&&r.nhom==="khac":r.lo===k||((r.lo==="giao"||r.lo==="tu")&&r.nhom===k));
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
@media(max-width:900px){.hs-kp{grid-template-columns:repeat(2,minmax(0,1fr))}}`;document.head.appendChild(s)}
function hsBody(){const box=document.getElementById("hs-body");if(!box)return;const P0=hsPeople(),R=hsRowsAll(P0,HS.m),many=hsWhoIds(P0).length>1,td=hsToday();
  const q=HS.q.toLowerCase(),B0=R.filter(r=>(!q||(r.ten+" "+r.ai).toLowerCase().includes(q))&&hsLoOk(r,HS.lo)),B=HS.lo==="vid"||HS.lo==="fb"?B0.filter(r=>r.lo===HS.lo):B0,nLq=B0.length-B.length;
  const LB=(HS_LO.find(x=>x[0]===HS.lo)||HS_LO[0])[1],dv=HS.lo==="vid"?"video":HS.lo==="fb"?"bài":"việc",D0=B.filter(hsDone),dung=D0.filter(r=>r.st!=="xtre").length;
  const sub={done:"đúng hạn "+(D0.length?Math.round(dung/D0.length*100):0)+"%"+(HS.lo==="vid"?" · lên kênh "+B.filter(r=>r.dang&&r.dang.startsWith(HS.m)).length:""),lam:"chưa xong",cho:"đã nộp, chờ người duyệt",tre:"đang trễ + xong trễ",sua:"bị trả lại"};
  const K=[["Tổng "+(HS.lo?LB.toLowerCase():"số việc"),B.length,nLq?"+ "+nLq+" việc liên quan "+dv:dv+" trong tháng",""]].concat(HS_ST.slice(1).map(([k,t])=>[t,B.filter(r=>hsStOk(r,k)).length,sub[k],k]));
  const [y,mo]=HS.m.split("-").map(Number),nd=new Date(y,mo,0).getDate(),W=[];for(let a=1;a<=nd;a+=7)W.push([a,Math.min(nd,a+6)]);
  const cnt=W.map(([a,b])=>{const o={};R.filter(r=>hsDone(r)&&r.xong&&r.xong.startsWith(HS.m)).forEach(r=>{const x=+r.xong.slice(8,10);if(x>=a&&x<=b)o[r.lo]=(o[r.lo]||0)+1});return o}),sum=o=>Object.values(o).reduce((s,x)=>s+x,0),mx=Math.max(1,...cnt.map(sum));
  const nL=k=>R.filter(r=>(!q||(r.ten+" "+r.ai).toLowerCase().includes(q))&&hsLoOk(r,k)&&hsStOk(r,HS.st)).length,nS=k=>B0.filter(r=>hsStOk(r,k)).length;
  const dd=(id,lb,list,cur,n)=>`<div class="hs-dd"><button type="button" class="hs-ddb${cur?" set":""}" data-hsdd="${id}">${lb}: <b>${esc((list.find(x=>x[0]===cur)||list[0])[1])}</b> ▾</button>${HS.dd===id?`<div class="hs-ddm">${list.map(([k,t])=>`<button type="button" class="${k===cur?"on":""}" data-hspk="${id}|${k}"><span>${esc(t)}</span><em>${n(k)}</em></button>`).join("")}</div>`:""}</div>`;
  const Lr=B0.filter(r=>hsStOk(r,HS.st));const sv=Lr.some(r=>(r.don!=null&&r.don!=="")||(r.gmv!=null&&r.gmv!==""));
  box.innerHTML=`<div class="hs-kp">${K.map((k,i)=>`<div class="hs-k${HS.st===k[3]?" on":""}" data-hsk="${i}"><small>${esc(k[0])}</small><b${(k[3]==="tre"||k[3]==="sua")&&k[1]?' style="color:#dc2626"':""}>${k[1]}</b></div>`).join("")}</div>
  <section class="card"><div class="hs-fl">${dd("lo","Loại việc",HS_LO,HS.lo,nL)}${dd("st","Trạng thái",HS_ST,HS.st,nS)}${HS.lo||HS.st?'<button type="button" class="lnk" id="hs-clr">Xóa lọc</button>':""}<span class="hint">${Lr.length} việc</span></div>
   <div class="tbl-wrap"><table class="tbl hs-t"><thead><tr><th>Ngày</th><th>Loại</th><th>Việc</th>${many?"<th>Người làm</th>":""}<th>Ai giao / kênh</th><th>Hạn</th><th>Xong ngày</th><th>Tình trạng</th>${sv?'<th class="n">Đơn</th><th class="n">GMV</th>':""}</tr></thead><tbody>
   ${Lr.map((r,i)=>`<tr class="clk" data-hsr="${i}"><td>${hsDM(r.ngay)}</td><td>${hsPill(...HS_TAG[r.nb?"nb":r.lo])}</td><td class="wrap" title="${esc(r.ten)}">${esc(r.ten)}</td>${many?`<td>${esc(r.who||"—")}</td>`:""}<td>${esc(r.ai||"—")}</td><td>${hsDM(r.han)}</td><td>${hsDM(r.xong)}</td><td>${hsPill(HS_PL[r.st][0],HS_PL[r.st][1])}</td>${sv?`<td class="n">${r.don==null?"":r.don?nf(r.don):"—"}</td><td class="n">${r.gmv==null?"":r.gmv?money(r.gmv):"—"}</td>`:""}</tr>`).join("")||`<tr><td colspan="${(many?8:7)+(sv?2:0)}" class="empty">Không có việc nào.</td></tr>`}</tbody></table></div>
   <p class="hint">Bấm một dòng để mở việc. Video tính vào tháng Lead duyệt, cho người làm; video kho đem đăng lại không tính là video làm mới.</p></section>`;
  box.querySelectorAll("[data-hsk]").forEach(e=>e.onclick=()=>{HS.st=K[+e.dataset.hsk][3];hsBody()});
  box.querySelectorAll("[data-hsdd]").forEach(b=>b.onclick=e=>{e.stopPropagation();HS.dd=HS.dd===b.dataset.hsdd?"":b.dataset.hsdd;hsBody()});
  box.querySelectorAll("[data-hspk]").forEach(b=>b.onclick=e=>{e.stopPropagation();const [id,k]=b.dataset.hspk.split("|");HS[id]=k;HS.dd="";hsBody()});
  const c=box.querySelector("#hs-clr");if(c)c.onclick=()=>{HS.lo="";HS.st="";hsBody()};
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
