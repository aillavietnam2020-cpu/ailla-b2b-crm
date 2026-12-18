/* =====================================================================
   VIDEO WIN · HYPIT
   1) Video win nhân sự nhập tay (research đối thủ): ai nhập, ngày nhập hiện rõ.
   2) Video win từ báo cáo shop TikTok: nút "Phân tích Hypit".
   Bấm phân tích → Worker (máy văn phòng) chạy Hypit: vì sao video win + 5 biến thể →
   nhân sự sửa, chọn → "Tạo video" → Worker dựng → link video thành phẩm hiện lại ở đây.
   Worker tự hỏi web mỗi 15 giây (/api/worker/pull), web không gọi thẳng vào máy văn phòng.
   ===================================================================== */
const WORKER_SKU={TD:"tinh-dau-giat-say",BT:"tay-van-nang",XM:"xit-muoi",XR:"xit-ruoi",SAP:"sap-thom"};
const WORKER_SIZES={BT:[["hu-450g","Hũ 450g"],["chai-250g","Chai 250g"]]};
const HY_VOICES=[["adam","Adam"],["anh-thu","Anh Thư"],["an-nhien","An Nhiên"],["cam-hong","Cẩm Hồng"],["tham","Thắm"],["ngan","Ngân"],["my","My"]];
const HY_ST={queued:["Chờ Worker nhận","gry"],taken:["Worker đã nhận","blu"],running:["Hypit đang phân tích","blu"],review:["Chờ duyệt biến thể","amb"],building:["Worker đang dựng","vio"],done:["Xong","grn"],error:["Lỗi","red"]};
const HYW={tasks:[],at:0,busy:false,draft:{}};
async function hyRefresh(force){
  if(typeof svApi!=="function"||HYW.busy||(!force&&Date.now()-HYW.at<8000))return;HYW.busy=true;
  try{const L=await svApi("/api/hub/worker-tasks");const ch=JSON.stringify(L)!==JSON.stringify(HYW.tasks);HYW.tasks=L||[];HYW.at=Date.now();hyFixApprover();if(ch&&(PAGE==="win"||PAGE==="dg_win")&&!svTyping())renderMain();if(ch&&HYW.win)hyWinPaint(false)}catch(e){}finally{HYW.busy=false}
}
setInterval(()=>{if(ME&&(PAGE==="win"||PAGE==="dg_win"||HYW.win)&&!document.hidden)hyRefresh()},10000);
/* cửa sổ nhân bản video win ngay trong Điều phối: phân tích, sửa kịch bản, duyệt, dựng đều làm trong cửa sổ này */
function hyWin(id){HYW.win=id;hyRefresh(true);hyWinPaint(true)}
function hyWinPaint(first){const id=HYW.win;if(!id)return;
  if(!first&&(!$("#hyw")||$("#drawer").hidden)){HYW.win="";return}
  if(first)openDrawerHTML('<h2>Nhân bản video win</h2><div id="hyw">'+hyHypitHtml(id)+'</div>');
  else{if(svTyping())return;$("#hyw").innerHTML=hyHypitHtml(id)}
  hyBind($("#hyw"))}
/* Việc nhân bản cũ còn ghi người duyệt là lead không có quyền duyệt (tạo trước khi sửa): đổi sang người duyệt đúng, một lần */
let HY_FIXED=false;
function hyFixApprover(){if(HY_FIXED||!ME||!DB.data)return;const ap=hyApprover();if(!ap)return;const bad=(D().tasks||[]).filter(t=>t.hy&&t.st!=="done"&&t.duyet&&t.duyet!==ap.id&&!can(D().users.find(u=>u.id===t.duyet),"viec.duyet"));HY_FIXED=true;if(!bad.length)return;DB.mutate(ME.name,"đổi người duyệt việc nhân bản video win sang "+ap.name,d=>{(d.tasks||[]).forEach(t=>{if(bad.some(x=>x.id===t.id)){t.duyet=ap.id;t.phoi=[ap.id]}})})}
const hyCan=()=>can(ME,"win.sua")||ME.role==="admin";
/* Người duyệt video nhân bản: Lead có quyền duyệt (Uyên), không lấy lead không có quyền duyệt. CEO luôn duyệt được. */
const hyApprover=()=>{const L=D().users.filter(u=>u.active&&u.role==="lead"),P=L.filter(u=>can(u,"viec.duyet"));return P.find(u=>/uyen/i.test(foldName(u.name)))||P[0]||L.find(u=>/oanh/i.test(foldName(u.name)))||L[0]};
const hyIsApprover=()=>ME.role==="admin";
const hyIsOanh=()=>ME.role!=="admin"&&(hyApprover()||{}).id===ME.id;
const hyTaskOf=id=>(D().tasks||[]).find(x=>x.hy===id);
const hyCanT=t=>hyCan()||((t.payload||{}).owner===ME.id);
const hyAnalyses=()=>HYW.tasks.filter(t=>t.kind==="win_analyze"&&!((DB.data&&D().hyHidden)||[]).includes(t.id));
const hyFor=ref=>hyAnalyses().find(t=>t.ref===ref);
function hyBtn(ref){const t=hyFor(ref);if(t&&t.status==="error"&&hyCan())return `<button class="btn sm" data-hyopen="${t.id}">Lỗi · xem</button> <button class="btn sm pri" data-hy="${esc(ref)}">Phân tích lại</button>`;if(t)return `<button class="btn sm" data-hyopen="${t.id}">${esc((HY_ST[t.status]||[t.status])[0])}</button>`+winGiaoBtn(ref);return winGiaoBtn(ref)}
/* Giao nhân bản video win (CEO 10/12): giao thêm ngoài kế hoạch, tính như video phát sinh (người làm được cộng sản lượng, làm vượt KPI), số kế hoạch tháng giữ nguyên.
   Mỗi bản là một thẻ dạng "Nhân bản winner" bên Xưởng sản xuất video, video gốc nằm ở ô Video tham khảo. */
const winGiaoCards=ref=>D().cards.filter(c=>c.winGiao===ref);
function winGiaoBtn(ref){const cs=winGiaoCards(ref);return (cs.length?`<small class="nbi" title="Đã giao nhân bản tháng này">${cs.length} bản · ${cs.filter(c=>c.step==="xong").length} đã đăng</small> `:"")+(hyCan()?`<button class="btn sm" data-nbgiao="${esc(ref)}">Giao nhân bản</button>`:"")}
function winGiaoForm(ref){const s=winSources().find(x=>x.ref===ref);if(!s)return;const d=D(),td=d.settings.today;
  const ppl=d.users.filter(u=>u.active&&["lead","content","truongphong","nhanvien"].includes(u.role)),kenhs=CHANNELS.filter(c=>c.needId).map(c=>[c.k,c.short]);
  const k0=(s.kenh&&chOf(s.kenh).needId?s.kenh:s.sku&&typeof ktKenhs==="function"?ktKenhs(s.sku).find(k=>chOf(k).needId):"")||kenhs[0][0];
  openDrawerHTML(`<h2>Giao nhân bản video win</h2><p><b>${esc(s.ten)}</b><br><span class="hint">${esc(s.nguon)}${s.don?` · ${nf(s.don)} đơn`:""}${s.link?` · <a href="${esc(s.link)}" target="_blank" rel="noopener">▶ Xem video</a>`:""}</span></p>
  <form class="frm" id="nbf"><div class="row4"><label class="field">Người làm<select id="nb-u" required>${opt([["","— chọn người"]].concat(ppl.map(u=>[u.id,u.name])),"")}</select></label><label class="field">Số bản<input id="nb-n" type="number" min="1" max="10" value="3"></label></div>
  <div class="row4"><label class="field">Sản phẩm<select id="nb-s" required>${opt([["","— chọn"]].concat(prods().map(p=>[p.k,p.n])),s.sku||"")}</select></label><label class="field">Kênh đăng<select id="nb-k">${opt(kenhs,k0)}</select></label><label class="field">Hạn xong (ngày trong tháng)<input id="nb-h" type="number" min="1" max="${MONTH.ndays}" value="${Math.min(MONTH.ndays,td+5)}"></label></div>
  <p class="hint">Giao thêm ngoài kế hoạch, tính là video phát sinh: người làm được cộng sản lượng, kế hoạch tháng giữ nguyên. Video gốc nằm sẵn ở ô Video tham khảo của mỗi bản.</p><button class="btn pri big">Giao việc</button></form>`);
  $("#nbf").onsubmit=e=>{e.preventDefault();const u=$("#nb-u").value,sku=$("#nb-s").value,kenh=$("#nb-k").value,n=Math.max(1,Math.min(10,+$("#nb-n").value||1)),han=Math.max(1,Math.min(MONTH.ndays,+$("#nb-h").value||td));
    if(!u){toast("Chọn người làm");return}if(!sku){toast("Chọn sản phẩm");return}
    const ten=String(s.ten||"").slice(0,60);DB.mutate(ME.name,"giao "+n+" bản nhân video win cho "+userName(u),dt=>{const ids=[];
      for(let i=0;i<n;i++){const c=newCard(dt,Object.assign({},BV_BY.nhanban,{sku,kenh,day:han,han,mix:"nhanban",phatSinh:true,winGiao:ref,linkMau:s.link||"",yTuong:"Nhân bản: "+ten+" (bản "+(i+1)+"/"+n+")",nguoi:u,giao:u,nguoiKB:u,nguoiEdit:u,step:"kb"}));dt.cards.push(c);ids.push(c.id)}
      notifyU(dt,[u],ME.name+" giao "+n+" video nhân bản: "+esc(ten),ids[0])});
    closeDrawer();toast("Đã giao "+n+" bản nhân cho "+userName(u)+", việc hiện ở Xưởng sản xuất video");renderMain()}}

/* Video của KOC (không phải kênh shop): lấy đúng link kênh KOC, không ghép vào @aillavietnamstore. */
function hyKocLink(d,id){const r=(d.winResearch||[]).find(x=>x.kocId===id&&x.link);if(r)return r.link;const v=(d.kocVideos||[]).find(x=>String(x.id)===id);return v&&typeof kocLink==="function"?kocLink(v):""}
/* Nguồn video win: nhập tay (research) + từ báo cáo shop. */
function winSources(){
  const d=D(),out=[];
  (d.winResearch||[]).forEach(r=>out.push({ref:r.id,ten:r.ten||r.link,link:r.link,sku:r.sp,nguon:"Research: "+(r.nguon||"đối thủ"),by:r.byName,at:r.at,soLieu:r.soLieu,lyDo:r.lyDo}));
  winners().forEach(w=>{const c=w.cardId?d.cards.find(x=>x.id===w.cardId):null,id=(c&&c.tiktokId)||(/^\d{15,}$/.test(w.key)?w.key:"");out.push({ref:"TT-"+w.key,ten:w.ten,link:((d.winLinks||{})[w.key])||(c&&c.linkDang)||(id&&hyKocLink(d,id))||(id?`https://www.tiktok.com/@aillavietnamstore/video/${id}`:""),sku:w.sku,nguon:"Shop TikTok · "+w.loai,don:w.don,gmv:w.gmv,view:w.view,loai:w.loai})});
  return out;
}

const _pWinOld=pWin;
pWin=function(m){
  hyRefresh();if(SUB.win==="plan"||SUB.win==="hypit")SUB.win="rank";const tab=SUB.win||"rank";
  if(tab==="rank"||tab==="plan"){_pWinOld(m);hyTabs(m,tab);if(tab==="rank")hyDecorateRank(m);hyBind(m);return}
  _pWinOld(m);hyTabs(m,tab);const b=$("#wb");
  if(tab==="research")b.innerHTML=hyResearchHtml();else if(tab==="koc")b.innerHTML=hyKocHtml();else b.innerHTML=hyHypitHtml();
  hyBind(m);
};
PAGES.win=pWin;

function hyTabs(m,tab){const t=m.querySelector(".tabs");if(!t)return;const n=hyAnalyses().filter(x=>x.status==="review").length;t.outerHTML=`<div class="tabs">${[["rank","Video win inhouse"],["koc",`Video win KOC${(D().winResearch||[]).some(r=>r.kocId)?` <b class="cnt">${(D().winResearch||[]).filter(r=>r.kocId).length}</b>`:""}`],["research","Video win đối thủ"]] .map(([k,x])=>`<button data-sub="${k}" class="${k===tab?"on":""}">${x}</button>`).join("")}</div>`;m.querySelectorAll(".tabs [data-sub]").forEach(b=>b.onclick=()=>{SUB.win=b.dataset.sub;renderMain()})}
/* Bảng xếp hạng có sẵn: thêm nút Phân tích Hypit cạnh nút Lên kế hoạch. */
function hyDecorateRank(m){const tb=m.querySelector("#wb table");if(tb)tb.classList.add("wrank");if(tb){const H=[...tb.querySelectorAll("thead th")].map(x=>x.textContent.trim()),ci=n=>H.indexOf(n),rows=[...tb.querySelectorAll("tbody tr")];
  const iN=ci("Nguồn");if(iN>=0)rows.forEach(r=>{const c=r.cells[iN];if(!c)return;const t=c.textContent,mm=t.match(/(\d{4})\/(\d{2})\/(\d{2})/);if(mm){c.title=t;c.textContent=(/cũ/i.test(t)?"Cũ · ":"")+mm[3]+"/"+mm[2]+"/"+mm[1].slice(2)}});
  const iP=ci("Người làm");if(iP>=0&&rows.every(r=>!(r.cells[iP]&&r.cells[iP].textContent.trim())))[tb.querySelector("thead tr")].concat(rows).forEach(r=>{const c=r.cells[iP];if(c)c.remove()});}if(tb)tb.querySelectorAll("td.wide").forEach(td=>{const t=td.firstChild&&td.firstChild.nodeType===3?td.firstChild.textContent:"",sm=td.querySelector("small");td.innerHTML=`<div class="wclip"><span title="${esc(t)}">${esc(t)}</span>${sm?`<small title="${esc(sm.textContent)}">${esc(sm.textContent)}</small>`:""}</div>`});if(tb){const th=tb.querySelector("thead tr"),last=th&&th.lastElementChild;if(last)last.insertAdjacentHTML("beforebegin","<th>Link video</th>");const srcs=winSources();
    tb.querySelectorAll("tbody tr").forEach(r=>{const last2=r.lastElementChild,key=r.dataset.wkey;if(!last2||!key)return;const s=srcs.find(x=>x.ref==="TT-"+key),lk=(s&&s.link)||"",edLk=can(ME,"win.sua");/* mọi người xem được trang đều mở được video; sửa / dán link chỉ người lên kế hoạch nhân bản */
      last2.insertAdjacentHTML("beforebegin",lk?'<td class="wlkc"><a href="'+esc(lk)+'" target="_blank" rel="noopener">▶ Mở video</a>'+(edLk?' <button type="button" class="lnk" data-wlkedit="'+esc(key)+'" title="Sửa link">✎</button>':'')+'</td>':edLk?'<td class="wlkc"><input class="wlk" data-wlk="'+esc(key)+'" placeholder="Dán link video…"></td>':'<td class="wlkc">—</td>')})}
  m.querySelectorAll("[data-mkplan]").forEach(x=>{x.insertAdjacentHTML("afterend",hyBtn("TT-"+x.dataset.mkplan));x.remove()})}
/* lưu link video win nhân sự dán (video không tự có link từ báo cáo) */
function hyLinkSave(key,v){v=String(v||"").trim();if(v&&!/^https?:\/\//.test(v)){toast("Link phải bắt đầu bằng http");return}DB.mutate(ME.name,"lưu link video win "+key,d=>{d.winLinks=d.winLinks||{};if(v)d.winLinks[key]=v;else delete d.winLinks[key]});toast(v?"Đã lưu link":"Đã xóa link");renderMain()}

/* ---------- Video win KOC (Lead Content & Media / CEO duyệt từ TOP KOC ở trang KOC / Affiliate) ---------- */
function hyKocHtml(){
  const L=(D().winResearch||[]).filter(r=>r.kocId).slice().reverse(),pot=D().settings.potential||30,cho=(D().kocVideos||[]).filter(v=>v.don>=pot&&!v.st).length;
  return `<section class="card"><div class="card-h"><h2>Video win KOC</h2><span class="hint">${L.length} video đã duyệt vào kho win${cho?` · <b class="t-amb">${cho} video KOC ra số chờ check</b>`:""}</span><span class="sp"></span><button class="btn sm" data-go="bc_koc">Chọn thêm từ TOP KOC →</button></div>
   ${L.length?tbl(["Ngày duyệt","Video","KOC","Sản phẩm","Số liệu","Người duyệt",""],L.map(r=>`<tr><td>${esc(r.at)}</td><td class="wide wvid"><a href="${esc(r.link)}" target="_blank" rel="noopener" title="${esc(r.ten||r.link)}">▶ ${esc(r.ten||r.link)}</a></td><td>${esc((r.nguon||"").replace(/^KOC\s*/,""))}</td><td>${r.sp?swatch(r.sp)+esc(sk(r.sp).n):"—"}</td><td>${esc(r.soLieu||"")}</td><td>${esc(r.byName||"")}</td><td>${hyBtn(r.id)}</td></tr>`)):`<p class="empty">Chưa có video KOC nào trong kho win. Vào trang KOC / Affiliate, ở bảng TOP KOC bấm "✓ Vào kho win" cho video ra số tốt.</p>`}</section>`;
}

/* ---------- Video win đối thủ (nhân sự nhập) ---------- */
function hyResearchHtml(){
  const L=(D().winResearch||[]).filter(r=>!r.kocId).slice().reverse();
  return `<section class="card"><div class="card-h"><h2>Thêm video win đối thủ</h2><span class="hint">video đối thủ / ngoài ngành đang bán tốt · ghi lại để Hypit học cách làm, không sao chép</span></div>
  <form class="frm" id="wrf"><div class="row4"><label class="field grow">Link video<input id="wr-l" required placeholder="https://www.tiktok.com/@…/video/…"></label><label class="field grow">Tên / nội dung chính<input id="wr-t" placeholder="VD: Mẹ bỉm thử tẩy lồng máy giặt"></label></div>
  <div class="row4"><label class="field">Nguồn<input id="wr-n" placeholder="Shop đối thủ, KOC…"></label><label class="field">Sản phẩm của mình để làm theo<select id="wr-s">${opt([["","— chọn"]].concat(prods().map(p=>[p.k,p.n])),"")}</select></label><label class="field">Số liệu thấy được<input id="wr-v" placeholder="VD: 2,1tr view · 5k đã bán"></label></div>
  <label class="field">Vì sao thấy video này win<textarea id="wr-y" rows="2" placeholder="Hook 3 giây đầu, cách demo trước/sau…"></textarea></label><button class="btn pri">Lưu video win</button></form></section>
  <section class="card"><div class="card-h"><h2>Danh sách video win đối thủ</h2><span class="hint">${L.length} video</span></div>${tbl(["Ngày","Người nhập","Video","Nguồn","Sản phẩm","Số liệu","Vì sao win",""],L.map(r=>`<tr><td>${esc(r.at)}</td><td><b>${esc(r.byName)}</b></td><td class="wide wvid"><a href="${esc(r.link)}" target="_blank" rel="noopener" title="${esc(r.ten||r.link)}">▶ ${esc(r.ten||r.link)}</a></td><td>${esc(r.nguon||"")}</td><td>${r.sp?esc(sk(r.sp).n):"—"}</td><td>${esc(r.soLieu||"")}</td><td>${esc(r.lyDo||"")}</td><td>${hyBtn(r.id)}${r.by===ME.id||ME.role==="admin"?` <button class="btn sm danger" data-wrx="${r.id}">Xóa</button>`:""}</td></tr>`))}</section>`;
}

/* ---------- Hypit phân tích & dựng ---------- */
const hyClean=x=>{let s=String(x||"").replace(/PROGRESS\s+\d+\s+[^\r\n]*[\r\n]+/g,"").replace(/^Hypit chưa phân tích xong:\s*/,"").trim();if(/chỉ cho tải phần tiếng/.test(s))s="TikTok không cho máy tải hình của video này (chỉ lấy được tiếng). Cách làm: tải video về máy hoặc điện thoại, lưu lên Google Drive, rồi bấm \"Gửi lại với link file trên Drive\" và dán link FILE Drive.";return s};

/* ---------- Hypit phân tích & dựng ---------- */
function hyHypitHtml(only){
  const L=only?hyAnalyses().filter(t=>t.id===only):hyAnalyses();if(!L.length)return `<section class="card"><p class="empty">Chưa có video nào gửi Hypit. Vào tab "Video win shop TikTok" hoặc "Video win nghiên cứu", bấm <b>Phân tích Hypit</b>.</p></section>`;
  const fixes=HYW.tasks.filter(t=>t.kind!=="win_analyze");
  return L.map(t=>{const p=t.payload||{},r=t.result||{},b=r.blueprint||{},V=r.variants||[],appr=(r.approved||[]).map(String),ch=r.children||[],dr=HYW.draft[t.id]||(HYW.draft[t.id]={}),pend=fixes.filter(f=>f.ref===t.id&&!["done","error"].includes(f.status));const fails=fixes.filter(f=>f.ref===t.id&&f.status==="error"&&!fixes.some(g=>g.ref===t.id&&g.status!=="error"&&g.created_at>f.created_at)).sort((x,y)=>y.created_at.localeCompare(x.created_at));
    return `<section class="card hycard" id="hy-${t.id}"><div class="card-h"><h2>${esc(p.ten||p.link)}</h2>${pill((HY_ST[t.status]||[t.status])[0],(HY_ST[t.status]||[0,"gry"])[1])}</div>
    <p class="hint">${esc(p.nguonTen||"")} · sản phẩm: <b>${esc(p.spTen||p.sku)}</b>${p.packaging?" · "+esc(p.packaging):""} · ${p.variants||5} biến thể · giọng ${esc(p.voice||"adam")} · gửi bởi ${esc(p.by||"")} lúc ${esc(new Date(t.created_at).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}))}${t.worker_job?` · order Worker <b class="mono">${esc(t.worker_job)}</b>`:""} · <a href="${esc(p.sourceLink||p.link)}" target="_blank" rel="noopener">xem video gốc</a></p>
    ${(()=>{const tk=hyTaskOf(t.id),ap=hyApprover();return `<p class="hint">👤 Phụ trách: <b>${esc(p.ownerName||(tk&&userName(tk.nguoi))||"chưa giao")}</b> · người duyệt: <b>${esc(ap?ap.name:"Trưởng nhóm")}</b>${tk?` · việc <b>${esc(cvStN(tk.st))}</b>`:""}</p>`})()}${t.detail?`<p class="hint${t.status==="error"?" bad":""}">${t.status==="error"?"⚠ ":""}${esc(hyClean(t.detail))}${t.progress&&t.status!=="error"?` · ${t.progress}%`:""}</p>`:""}${t.status==="error"&&hyCanT(t)?`<p><button class="btn sm pri" data-hy="${esc(t.ref||"")}">Gửi lại với link file trên Drive</button> <button class="btn sm danger" data-hydel="${t.id}">Xóa</button></p>`:""}${fails.length?`<p class="hint bad">⚠ Lần gửi lúc ${esc(new Date(fails[0].updated_at).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"}))} chưa được: ${esc(fails[0].detail||"lỗi không rõ")}. Hãy chọn lại biến thể rồi bấm tạo lại.</p>`:""}${pend.length?`<p class="hint">⏳ ${pend.map(f=>({win_fix:"Hypit đang làm lại theo góp ý",win_child_ok:"Đang duyệt "+((f.payload||{}).child||""),win_child_fix:"Đang gửi góp ý cho "+((f.payload||{}).child||"")}[f.kind]||"Đang gửi sang dựng")).join(" · ")}</p>`:""}
    ${b.core_idea||(b.why_it_can_win||[]).length?`<div class="hyblue"><h3>Vì sao video này win</h3><dl class="kv"><dt>Ý lõi</dt><dd>${esc(b.core_idea||"")}</dd><dt>Cơ chế hook</dt><dd>${esc(b.hook_mechanism||"")}</dd><dt>Lời hứa</dt><dd>${esc(b.promise||"")}</dd><dt>Bằng chứng</dt><dd>${esc(b.proof||"")}</dd><dt>Người xem</dt><dd>${esc(b.target_viewer||"")}</dd></dl>${(b.why_it_can_win||[]).length?`<ul>${b.why_it_can_win.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}${(b.must_not_copy||[]).length?`<p class="hint"><b>Không được sao chép:</b> ${b.must_not_copy.map(esc).join(" · ")}</p>`:""}</div>`:""}
    ${V.length?`<h3>${V.length} biến thể đề xuất</h3><div class="hyvars">${V.map(v=>{const done=appr.includes(String(v.id)),risk=(v.reup_risk||{}).level||"",dv=dr[v.id]||{};return `<div class="hyvar${done?" done":""}"><div class="hyvh">${done?pill("Đã gửi dựng","grn"):`<label class="ck"><input type="checkbox" data-hyp="${t.id}" value="${esc(v.id)}" ${dv.pick?"checked":""} ${risk==="high"?"disabled":""}> Chọn</label>`}<b>${esc(v.id)} · ${esc(v.title||v.angle||"")}</b>${risk?pill("Rủi ro reup: "+({low:"thấp",medium:"vừa",high:"cao"}[risk]||risk),risk==="high"?"red":risk==="medium"?"amb":"grn"):""}${v.duration_seconds?`<span class="hint">${v.duration_seconds}s</span>`:""}</div>
      <p class="hint">Góc: ${esc(v.angle||"")}${(v.creative_changes||[]).length?" · Thay đổi: "+v.creative_changes.map(esc).join(", "):""}</p>
      <label class="field">Hook (chữ trên màn hình 3 giây đầu)<input data-hyh="${t.id}|${esc(v.id)}" value="${esc(dv.hook!=null?dv.hook:((v.beats||[])[0]||{}).on_screen_text||v.hook||"")}" ${done?"disabled":""}></label>
      <label class="field">Kịch bản lời đọc<textarea rows="${Math.min(20,Math.max(6,Math.ceil(String(dv.script!=null?dv.script:v.script||"").length/60)+1))}" data-hys="${t.id}|${esc(v.id)}" ${done?"disabled":""}>${esc(dv.script!=null?dv.script:v.script||"")}</textarea></label>
      ${risk==="high"?`<p class="hint bad">${esc((v.reup_risk||{}).reason||"Rủi ro reup cao: sửa kịch bản hoặc yêu cầu Hypit làm lại")}</p>`:""}</div>`}).join("")}</div>`:""}
    ${ch.length?`<h3>Video đang dựng / đã dựng</h3>${tbl(["Order","Biến thể","Trạng thái","Video"],ch.map(c=>`<tr><td class="mono">${esc(c.id)}</td><td>${esc(c.variant||"")}</td><td>${c.review?(()=>{const tk=hyTaskOf(t.id)||{};return ((tk.oanhOk||[]).includes(c.id)?pill("Chờ duyệt V2","red"):(tk.trinh||[]).includes(c.id)?pill("Chờ duyệt","amb"):pill("Chờ phụ trách xem","gry"))+" "})():""}${esc(c.detail||c.status||"")}</td><td class="nowrap">${c.drive_url?`<a class="btn sm pri" href="${esc(c.drive_url)}" target="_blank" rel="noopener">Xem video</a>`:c.review?`<button class="btn sm pri" data-hyprev="${esc(c.id)}" data-hyt="${t.id}">Xem bản nháp</button>${hyIsApprover()?` <button class="btn sm pri" data-hycok="${esc(c.id)}" data-hyt="${t.id}" data-ch="${esc(c.channel||"")}">Duyệt</button>`:""}${hyIsOanh()&&!((hyTaskOf(t.id)||{}).oanhOk||[]).includes(c.id)?` <button class="btn sm pri" data-hyoanh="${esc(c.id)}" data-hyt="${t.id}">người duyệt</button>`:""}${hyCanT(t)&&!((hyTaskOf(t.id)||{}).trinh||[]).includes(c.id)&&!hyIsApprover()&&!hyIsOanh()?` <button class="btn sm" data-hytrinh="${esc(c.id)}" data-hyt="${t.id}">Trình duyệt</button>`:""}${hyCanT(t)||hyIsApprover()||hyIsOanh()?` <button class="btn sm" data-hycfix="${esc(c.id)}" data-hyt="${t.id}">Góp ý sửa</button>`:""}`:"—"}</td></tr>`))}`:""}
    <div class="acts">${hyCanT(t)&&t.status==="review"?`<label class="field">Giọng đọc<select data-hyv="${t.id}">${opt(HY_VOICES,dr._voice||p.voice||"adam")}</select></label><button class="btn pri" data-hygo="${t.id}">Tạo video từ biến thể đã chọn</button>`:""}${hyCanT(t)&&["review","error"].includes(t.status)?`<button class="btn" data-hyfix="${t.id}">Yêu cầu Hypit làm lại</button>`:""}</div></section>`}).join("");
}

function hyAnalyzeForm(ref,src){
  const s=src||winSources().find(x=>x.ref===ref);if(!s)return;const hubK=s.sku&&WORKER_SKU[s.sku]?s.sku:"";
  openDrawerHTML(`<h2>Nhân bản video win bằng Hypit</h2><p><b>${esc(s.ten)}</b><br><span class="hint">${esc(s.nguon)}${s.don?` · ${nf(s.don)} đơn`:""}</span></p>
  <form class="frm" id="hyf"><label class="field">Link file video trên Google Drive (nên dùng)<input id="hy-d" placeholder="https://drive.google.com/file/d/…" value="${esc(/drive\.google/.test(s.link||"")?s.link:"")}"></label><label class="field">Link TikTok / link gốc<input id="hy-l" value="${esc(/drive\.google/.test(s.link||"")?"":(s.link||""))}"></label><p class="hint">TikTok hiện chỉ cho tải <b>phần tiếng</b> của video khi không đăng nhập, Hypit cần cả hình. Video của shop: lấy file gốc trên Drive của team. Video đối thủ: tải về điện thoại, đưa lên Drive rồi dán link file.</p>
  <div class="row4"><label class="field">Sản phẩm Ailla để làm video mới<select id="hy-s" required>${opt([["","— chọn"]].concat(Object.keys(WORKER_SKU).map(k=>[k,sk(k).n])),hubK)}</select></label><label class="field" id="hy-zw">Size / bao bì<select id="hy-z"></select></label></div>
  <div class="row4"><label class="field">Số biến thể<input id="hy-n" type="number" min="1" max="12" value="5"></label><label class="field">Giọng đọc<select id="hy-v">${opt(HY_VOICES,"adam")}</select></label></div>
  <div class="row4"><label class="field">Người phụ trách<select id="hy-o" required>${opt([["","— chọn người"]].concat(D().users.filter(u=>u.active&&["lead","content","digital","truongphong","nhanvien"].includes(u.role)).map(u=>[u.id,u.name])),"")}</select></label><label class="field">Hạn xong (ngày trong tháng)<input id="hy-h" type="number" min="1" max="31" value="${Math.min(MONTH.ndays,D().settings.today+5)}"></label></div><p class="hint">Người phụ trách chọn, sửa biến thể, xem bản nháp rồi <b>trình ${esc((hyApprover()||{name:"trưởng nhóm"}).name)} duyệt</b>. Việc tự hiện bên Task giao việc.</p>
  <label class="field">Ghi chú cho Hypit<textarea id="hy-b" rows="2" placeholder="VD: nhấn mạnh hương thơm lâu, quay ở nhà tắm…">${esc(s.lyDo||"")}</textarea></label>
  <p class="hint">Worker chỉ có kho cảnh cho: ${Object.keys(WORKER_SKU).map(k=>sk(k).n).join(", ")}. Hypit học cách video giữ chân người xem, không sao chép hình, tiếng của video gốc.</p><button class="btn pri big" id="hy-go">Gửi Hypit phân tích</button></form>`);
  const z=()=>{const k=$("#hy-s").value,S=WORKER_SIZES[k]||[];$("#hy-zw").hidden=!S.length;$("#hy-z").innerHTML=opt(S,S.length?S[0][0]:"")};$("#hy-s").onchange=z;z();
  $("#hyf").onsubmit=async e=>{e.preventDefault();const btn=$("#hy-go");if(btn.disabled)return;const k=$("#hy-s").value;if(!k){toast("Chọn sản phẩm");return}if(!$("#hy-o").value){toast("Chọn người phụ trách");return}btn.disabled=true;
    const link=$("#hy-d").value.trim()||$("#hy-l").value.trim();if(!/^https?:\/\//.test(link)){toast("Dán link file Drive hoặc link video");btn.disabled=false;return}
    const payload={link,sourceLink:$("#hy-l").value.trim(),sku:WORKER_SKU[k],hubSku:k,spTen:sk(k).n,packaging:(WORKER_SIZES[k]||[]).length?$("#hy-z").value:"",variants:Math.max(1,Math.min(12,+$("#hy-n").value||5)),voice:$("#hy-v").value,brief:$("#hy-b").value.trim(),note:$("#hy-b").value.trim(),ten:s.ten,nguonTen:s.nguon,by:ME.name,owner:$("#hy-o").value,ownerName:userName($("#hy-o").value)};const han=Math.max(1,Math.min(MONTH.ndays,+$("#hy-h").value||D().settings.today+5));
    try{const r=await svApi("/api/hub/worker-tasks",{method:"POST",body:JSON.stringify({kind:"win_analyze",ref,payload})});const ap=hyApprover();
      DB.mutate(ME.name,"giao nhân bản video win cho "+payload.ownerName,d=>{d.tasks=d.tasks||[];d.tasks.push({id:uid("cv"),hy:r.id,ten:"Nhân bản video win: "+String(s.ten||"").slice(0,70),loai:"Nhân bản video win",sp:payload.spTen,sl:payload.variants,team:"content",da:"",nguoi:payload.owner,phoi:ap?[ap.id]:[],duyet:ap?ap.id:"",han,uu:"Cao",st:"doing",moTa:"Hypit phân tích → chọn, sửa biến thể → Tạo video → xem bản nháp → trình duyệt. Mở: Marketing › Video win › Hypit.",trinh:[],tao:ME.id})});closeDrawer();toast("Đã gửi. Worker ở văn phòng sẽ nhận trong khoảng 15 giây");await hyRefresh(true);renderMain();hyWin(r.id)}catch(err){toast(err.message);btn.disabled=false}};
}

/* Duyệt xong một video: bỏ khỏi danh sách đã trình; hết video chờ thì việc sang Hoàn thành. */
function hyDone(t,id){const ch=((t.result||{}).children||[]).filter(c=>c.review&&c.id!==id);DB.mutate(ME.name,"duyệt video "+id,d=>{const tk=(d.tasks||[]).find(x=>x.hy===t.id);if(!tk)return;tk.trinh=(tk.trinh||[]).filter(x=>x!==id);tk.oanhOk=(tk.oanhOk||[]).filter(x=>x!==id);tk.st=ch.length||(t.result||{}).variants&&((t.result||{}).variants.length>((t.result||{}).approved||[]).length)?(tk.trinh.length?"review":"doing"):"done"})}
function hyBind(m){
  m.querySelectorAll("[data-wlk]").forEach(i=>i.onchange=()=>hyLinkSave(i.dataset.wlk,i.value));
  m.querySelectorAll("[data-wlkedit]").forEach(b=>b.onclick=()=>{const k=b.dataset.wlkedit,cur=((winSources().find(x=>x.ref==="TT-"+k))||{}).link||"",n=prompt("Link video (để trống để xóa link đã dán):",cur);if(n!==null)hyLinkSave(k,n)});
  m.querySelectorAll("[data-hydel]").forEach(b=>b.onclick=()=>{if(!confirm("Xóa thẻ Hypit bị lỗi này khỏi danh sách?"))return;const id=b.dataset.hydel;DB.mutate(ME.name,"xóa thẻ Hypit lỗi "+id,dt=>{dt.hyHidden=(dt.hyHidden||[]).concat(id).slice(-300)});toast("Đã xóa");renderMain()});
  m.querySelectorAll("[data-hy]").forEach(b=>b.onclick=()=>hyAnalyzeForm(b.dataset.hy));
  m.querySelectorAll("[data-hyopen]").forEach(b=>b.onclick=()=>hyWin(b.dataset.hyopen));
  m.querySelectorAll("[data-nbgiao]").forEach(b=>b.onclick=()=>winGiaoForm(b.dataset.nbgiao));
  if($("#wrf"))$("#wrf").onsubmit=e=>{e.preventDefault();const t=new Date(),at=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")} ${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}`;
    const r={id:"VW-"+Date.now().toString(36).toUpperCase(),link:$("#wr-l").value.trim(),ten:$("#wr-t").value.trim(),nguon:$("#wr-n").value.trim(),sp:$("#wr-s").value,soLieu:$("#wr-v").value.trim(),lyDo:$("#wr-y").value.trim(),by:ME.id,byName:ME.name,at};
    DB.mutate(ME.name,"thêm video win nghiên cứu: "+(r.ten||r.link).slice(0,40),d=>{d.winResearch=d.winResearch||[];d.winResearch.push(r)});toast("Đã lưu video win");renderMain()};
  m.querySelectorAll("[data-wrx]").forEach(b=>b.onclick=()=>{if(!confirm("Xóa video win này?"))return;DB.mutate(ME.name,"xóa video win nghiên cứu",d=>{d.winResearch=(d.winResearch||[]).filter(x=>x.id!==b.dataset.wrx)});renderMain()});
  const key=s=>s.split("|"),dr=(t,v)=>((HYW.draft[t]=HYW.draft[t]||{})[v]=HYW.draft[t][v]||{});
  m.querySelectorAll("[data-hyp]").forEach(x=>x.onchange=()=>{dr(x.dataset.hyp,x.value).pick=x.checked});
  m.querySelectorAll("[data-hyh]").forEach(x=>x.oninput=()=>{const [t,v]=key(x.dataset.hyh);dr(t,v).hook=x.value});
  m.querySelectorAll("[data-hys]").forEach(x=>x.oninput=()=>{const [t,v]=key(x.dataset.hys);dr(t,v).script=x.value});
  m.querySelectorAll("[data-hyv]").forEach(x=>x.onchange=()=>{(HYW.draft[x.dataset.hyv]=HYW.draft[x.dataset.hyv]||{})._voice=x.value});
  m.querySelectorAll("[data-hygo]").forEach(b=>b.onclick=async()=>{const id=b.dataset.hygo,t=HYW.tasks.find(x=>x.id===id),D_=HYW.draft[id]||{},V=((t.result||{}).variants||[]);
    const appr=((t.result||{}).approved||[]).map(String),pick=V.filter(v=>(D_[v.id]||{}).pick&&!appr.includes(String(v.id)));if(!pick.length){toast("Tích chọn ít nhất một biến thể");return}if(!confirm(`Gửi ${pick.length} biến thể sang Worker dựng video?`))return;b.disabled=true;
    const variants=pick.map(v=>({id:v.id,script:(D_[v.id]||{}).script!=null?D_[v.id].script:v.script,hook_text:(D_[v.id]||{}).hook!=null?D_[v.id].hook:(((v.beats||[])[0]||{}).on_screen_text||v.hook||""),voice:D_._voice||(t.payload||{}).voice||"adam"}));
    try{await svApi("/api/hub/worker-tasks",{method:"POST",body:JSON.stringify({kind:"win_approve",ref:id,payload:{worker_job:t.worker_job,variants,by:ME.name}})});pick.forEach(v=>{delete D_[v.id]});toast("Đã gửi sang Worker dựng");await hyRefresh(true);renderMain()}catch(e){toast(e.message);b.disabled=false}});
  const HY_CH=[["tiktok_main","TikTok kênh chính"],["tiktok_via_1","TikTok VIA 1"],["tiktok_via_2","TikTok VIA 2"],["tiktok_affiliate","TikTok kênh phụ / affiliate"],["facebook_page","Facebook Page"],["other","Kênh khác"]];
  const hySend=async(kind,ref,payload,msg)=>{try{await svApi("/api/hub/worker-tasks",{method:"POST",body:JSON.stringify({kind,ref,payload:Object.assign({by:ME.name},payload)})});toast(msg);await hyRefresh(true);renderMain()}catch(e){toast(e.message)}};
  m.querySelectorAll("[data-hyprev]").forEach(b=>b.onclick=()=>{const id=b.dataset.hyprev,t=HYW.tasks.find(x=>x.id===b.dataset.hyt);
    openDrawerHTML(`<h2>Bản nháp ${esc(id)}</h2><p class="hint">Phát thẳng từ máy dựng ở văn phòng, không lưu đi đâu. Máy văn phòng phải đang bật.</p><video controls autoplay playsinline style="width:100%;max-height:70vh;background:#000;border-radius:10px" src="/api/hub/worker-tasks/preview/${encodeURIComponent(id)}"></video><p class="hint bad" id="hyverr" hidden>Chưa phát được: máy văn phòng có thể đang tắt hoặc Worker chưa bật lại. Thử lại sau ít phút.</p>${hyIsApprover()||hyIsOanh()||hyCanT(t)?`<div class="acts">${hyIsApprover()?`<button class="btn pri" id="hyd-ok">Duyệt</button>`:""}<button class="btn" id="hyd-fix">Góp ý sửa</button></div>`:""}`);
    const v=$("#drawer video");if(v)v.onerror=()=>{$("#hyverr").hidden=false};
    if($("#hyd-ok"))$("#hyd-ok").onclick=()=>{closeDrawer();const x=m.querySelector(`[data-hycok="${id}"]`);if(x)x.click()};
    if($("#hyd-fix"))$("#hyd-fix").onclick=()=>{closeDrawer();const x=m.querySelector(`[data-hycfix="${id}"]`);if(x)x.click()}});
  m.querySelectorAll("[data-hycok]").forEach(b=>b.onclick=()=>{const id=b.dataset.hycok,t=HYW.tasks.find(x=>x.id===b.dataset.hyt);
    if(b.dataset.ch){if(confirm(`Duyệt ${id}? Worker sẽ lưu bản final lên Drive.`))hySend("win_child_ok",t.id,{child:id,worker_job:t.worker_job},"Đã gửi duyệt "+id);hyDone(t,id);return}
    openDrawerHTML(`<h2>Duyệt ${esc(id)}</h2><p>Chọn kênh sẽ đăng để Worker đặt tên và lưu đúng thư mục Drive.</p><label class="field">Kênh đăng<select id="hyc-ch">${opt(HY_CH,"tiktok_main")}</select></label><div class="acts"><button class="btn pri" id="hyc-go">Duyệt</button></div>`);
    $("#hyc-go").onclick=()=>{const ch=$("#hyc-ch").value;closeDrawer();hySend("win_child_ok",t.id,{child:id,channel:ch,worker_job:t.worker_job},"Đã gửi duyệt "+id);hyDone(t,id)}});
  m.querySelectorAll("[data-hytrinh]").forEach(b=>b.onclick=()=>{const id=b.dataset.hytrinh,t=HYW.tasks.find(x=>x.id===b.dataset.hyt),ap=hyApprover();if(!confirm(`Trình ${ap?ap.name:"trưởng nhóm"} duyệt ${id}?`))return;
    DB.mutate(ME.name,"trình duyệt video "+id,d=>{let tk=(d.tasks||[]).find(x=>x.hy===t.id);if(!tk){d.tasks=d.tasks||[];tk={id:uid("cv"),hy:t.id,ten:"Nhân bản video win: "+String((t.payload||{}).ten||"").slice(0,70),loai:"Nhân bản video win",team:"content",da:"",nguoi:ME.id,phoi:ap?[ap.id]:[],duyet:ap?ap.id:"",han:d.settings.today+2,uu:"Cao",st:"doing",moTa:"",trinh:[],tao:ME.id};d.tasks.push(tk)}tk.trinh=[...new Set((tk.trinh||[]).concat(id))];tk.st="review"});toast("Đã trình duyệt "+id);renderMain()});
  m.querySelectorAll("[data-hyoanh]").forEach(b=>b.onclick=()=>{const id=b.dataset.hyoanh,t=HYW.tasks.find(x=>x.id===b.dataset.hyt);if(!confirm(`Duyệt video ${id}?`))return;
    DB.mutate(ME.name,"người duyệt video "+id,d=>{const tk=(d.tasks||[]).find(x=>x.hy===t.id);if(tk){tk.oanhOk=[...new Set((tk.oanhOk||[]).concat(id))];tk.st="review"}});toast("Đã chuyển CEO duyệt "+id);renderMain()});
  m.querySelectorAll("[data-hycfix]").forEach(b=>b.onclick=()=>{const id=b.dataset.hycfix,t=HYW.tasks.find(x=>x.id===b.dataset.hyt);const note=prompt(`Cần sửa gì ở ${id}? (VD: cảnh quay tua nhanh hơn, đổi hook thành …)`);if(!note)return;DB.mutate(ME.name,"góp ý làm lại video "+id,d=>{const tk=(d.tasks||[]).find(x=>x.hy===t.id);if(tk){tk.trinh=(tk.trinh||[]).filter(x=>x!==id);tk.oanhOk=(tk.oanhOk||[]).filter(x=>x!==id);tk.st="doing"}});hySend("win_child_fix",t.id,{child:id,note,worker_job:t.worker_job},"Đã gửi góp ý, Worker dựng lại "+id)});
  m.querySelectorAll("[data-hyfix]").forEach(b=>b.onclick=async()=>{const id=b.dataset.hyfix,t=HYW.tasks.find(x=>x.id===id);const note=prompt("Hypit cần làm lại phần nào? (VD: hook mạnh hơn, bớt giống video gốc, nhấn mạnh hương thơm)");if(!note)return;
    try{await svApi("/api/hub/worker-tasks",{method:"POST",body:JSON.stringify({kind:"win_fix",ref:id,payload:{worker_job:t.worker_job,note,by:ME.name}})});toast("Đã gửi góp ý cho Hypit");await hyRefresh(true);renderMain()}catch(e){toast(e.message)}});
}
