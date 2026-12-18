/* ================= NHÂN BẢN WIN: XEM CHI TIẾT AI ĐANG LÀM GÌ (chị Hoa duyệt ảnh đề xuất 14/12) =================
   Kho video win: bấm ô "Đã giao nhân bản / Bản nhân đã đăng / Đơn từ bản nhân" ra bảng theo người và từng bản.
   nbIs cũng dùng cho Hiệu suất công việc, Điều phối và Video của tôi để gắn nhãn "Nhân bản win". */
const nbIs=c=>!!c&&!!(c.winGiao||c.winPlan||(typeof mixOf==="function"&&mixOf(c)==="nhanban"));
const nbTag=`<span class="pill p-pnk">Nhân bản win</span>`;
const NBV={on:0,u:"",ng:"",st:"",don:0};
const NB_ST=[["lam","Đang làm","blu"],["cho","Chờ duyệt","vio"],["cd","Chờ đăng","amb"],["dang","Đã đăng","grn"],["tre","Trễ hạn","red"]];
function nbStOf(c,td){if(c.step==="xong")return "dang";if(c.step==="dang")return "cd";if(["dvd","dceo"].includes(c.step))return "cho";return c.han&&c.han<td?"tre":"lam"}
function nbRows(){const d=D(),td=d.settings.today,S=new Map(winSources().map(s=>[s.ref,s])),R=new Map((d.winResearch||[]).map(r=>[r.id,r]));
  return d.cards.filter(c=>c.winGiao||c.winPlan).map(c=>{const ref=c.winGiao||"TT-"+c.winSrc,r=R.get(ref),s=S.get(ref),uid=(typeof mkOf==="function"&&mkOf(c))||c.nguoi||"",t=c.createdAt?new Date(+c.createdAt+7*36e5).toISOString():"";
    return {c,id:c.id,ma:c.maVideo||c.id,goc:(s&&s.ten)||(r&&(r.ten||r.link))||String(c.yTuong||"").replace(/^Nhân bản: /,""),gocLink:(s&&s.link)||c.linkMau||"",ng:r?(r.kocId?"KOC":"Đối thủ"):"Inhouse",
      who:userName(uid)||"Chưa giao",kenh:chOf(c.kenh).short,giao:t?t.slice(8,10)+"/"+t.slice(5,7):"—",han:c.han?dd(c.han):"—",st:nbStOf(c,td),link:c.linkDang||c.linkFinal||c.linkVideo||"",don:+c.don||0}})}
const nbHref=u=>/^https?:/i.test(u)?u:"https://"+u;
function nbCsv(L){const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"',H=["Mã bản","Video gốc","Link video gốc","Nguồn","Người làm","Kênh","Ngày giao","Hạn","Tình trạng","Link bản nhân","Đơn"];
  const rows=[H].concat(L.map(x=>[x.ma,x.goc,x.gocLink,x.ng,x.who,x.kenh,x.giao,x.han,NB_ST.find(z=>z[0]===x.st)[1],x.link,x.don]));
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["﻿"+rows.map(r=>r.map(q).join(",")).join("\n")],{type:"text/csv"}));a.download="nhan-ban-win-"+MONTH.key+".csv";document.body.appendChild(a);a.click();a.remove()}
function nbDraw(m){let box=m.querySelector("#nbv");const kp=[...m.querySelectorAll(".grid.kpis .kpi")];if(!kp.length)return;
  kp.forEach((k,i)=>{if(i<2)return;k.style.cursor="pointer";k.title="Bấm để xem chi tiết";k.style.outline=NBV.on===i?"2px solid #4f46e5":""});
  if(!NBV.on){if(box)box.remove();return}
  if(!box){box=document.createElement("div");box.id="nbv";kp[0].closest(".grid").after(box)}
  const All=nbRows(),L=All.filter(x=>(!NBV.u||x.who===NBV.u)&&(!NBV.ng||x.ng===NBV.ng)&&(!NBV.st||x.st===NBV.st));
  if(NBV.don)L.sort((a,b)=>b.don-a.don);else L.sort((a,b)=>a.who.localeCompare(b.who)||String(a.ma).localeCompare(String(b.ma)));
  const who=[...new Set(All.map(x=>x.who))].sort((a,b)=>a.localeCompare(b));
  const num=(u,st,n)=>`<td class="n">${n?`<button type="button" class="lnk" data-nbq="${esc(u)}|${st}"><b${st==="tre"?' style="color:#dc2626"':""}>${n}</b></button>`:"—"}</td>`;
  const sel=(k,lb,list)=>`<select class="btn sm" data-nbf="${k}" style="width:auto">${opt([["",lb+": tất cả"]].concat(list),NBV[k])}</select>`;
  box.innerHTML=`<section class="card"><div class="card-h"><h2>Theo người làm</h2><span class="hint">bấm một số để lọc bảng dưới</span><span class="sp"></span><button type="button" class="btn sm" data-nbx="1">Đóng</button></div>
   ${tbl(["Người làm","Được giao"].concat(NB_ST.map(z=>z[1])),who.map(u=>{const A=All.filter(x=>x.who===u);return `<tr><td><b>${esc(u)}</b></td>${num(u,"",A.length)}${NB_ST.map(([k])=>num(u,k,A.filter(x=>x.st===k).length)).join("")}</tr>`}))}</section>
   <section class="card"><div class="card-h" style="flex-wrap:wrap;gap:8px"><h2>Chi tiết từng bản</h2>${sel("u","Người",who.map(u=>[u,u]))}${sel("ng","Nguồn",["Inhouse","KOC","Đối thủ"].map(x=>[x,x]))}${sel("st","Trạng thái",NB_ST.map(z=>[z[0],z[1]]))}<span class="hint">${L.length} bản</span><span class="sp"></span><button type="button" class="btn sm" data-nbcsv="1">⬇ Xuất Excel</button></div>
   ${L.length?tbl(["Mã bản","Video gốc","Nguồn","Người làm","Kênh","Ngày giao","Hạn","Tình trạng","Link bản nhân","Đơn"],L.map(x=>{const s=NB_ST.find(z=>z[0]===x.st);return `<tr data-nbc="${esc(x.id)}" style="cursor:pointer"><td class="mono">${esc(x.ma)}</td><td title="${esc(x.goc)}"><div style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.goc)}</div></td><td>${x.ng}</td><td>${esc(x.who)}</td><td>${esc(x.kenh)}</td><td>${x.giao}</td><td>${x.han}</td><td>${pill(s[1],s[2])}</td><td>${x.link?`<a href="${esc(nbHref(x.link))}" target="_blank" rel="noopener">Mở ↗</a>`:"—"}</td><td class="n">${x.don||(x.st==="dang"?"0":"—")}</td></tr>`})):`<p class="empty">Không có bản nhân nào theo bộ lọc này.</p>`}</section>`;
  box.querySelector("[data-nbx]").onclick=()=>{NBV.on=0;nbDraw(m)};
  box.querySelector("[data-nbcsv]").onclick=()=>nbCsv(L);
  box.querySelectorAll("[data-nbf]").forEach(s=>s.onchange=()=>{NBV[s.dataset.nbf]=s.value;nbDraw(m)});
  box.querySelectorAll("[data-nbq]").forEach(b=>b.onclick=()=>{const [u,st]=b.dataset.nbq.split("|");NBV.u=u;NBV.st=st;NBV.ng="";nbDraw(m)});
  box.querySelectorAll("[data-nbc]").forEach(r=>r.onclick=e=>{if(!e.target.closest("a"))openCard(r.dataset.nbc)})}
const _pWinNb=PAGES.win;
PAGES.win=function(m){_pWinNb(m);[...m.querySelectorAll(".grid.kpis .kpi")].forEach((k,i)=>{if(i<2)return;k.onclick=()=>{NBV.on=NBV.on===i?0:i;NBV.u=NBV.ng="";NBV.st=i===3?"dang":"";NBV.don=i===4?1:0;nbDraw(m)}});nbDraw(m)};
