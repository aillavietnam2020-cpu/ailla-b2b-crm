/* ================= VIDEO ĐANG RA ĐƠN (Digital Marketing; chị Hoa duyệt bản mẫu 14/12, đưa lên web 15/12) =================
   Mỗi video quảng cáo: bao nhiêu đơn, chạy ở mấy chiến dịch, tiền quảng cáo (đã chạy x1,1 = gồm thuế 10%) và tiền / đơn, 7 ngày gần nhất.
   Số do VPS (ads-video.py) đọc từ Facebook + Pancake mỗi sáng, chỉ đọc; lưu ở blob ads_video.
   Lần lấy lỗi thì giữ số tốt gần nhất và báo rõ ở đầu trang, không để trống, không hiện số sai. Tên toàn cục bắt đầu bằng "av". */
const AV={tab:"lib",raw:null,at:0,busy:false,who:"",open:"",err:""};
const AV_THUE=1.1;
async function avLoad(force){
  if(typeof svApi!=="function"||AV.busy||(!force&&Date.now()-AV.at<600000))return;AV.busy=true;
  try{const r=await svApi("/api/hub/blob/ads_video");const ch=JSON.stringify(r)!==JSON.stringify(AV.raw);AV.raw=r;AV.at=Date.now();AV.err="";if(ch&&PAGE==="dg_lib"&&!svTyping())renderMain()}
  catch(e){AV.err="Không tải được số từ máy chủ";if(PAGE==="dg_lib"&&!svTyping())renderMain()}finally{AV.busy=false}
}
const avN=x=>Math.round(x).toLocaleString("vi-VN");
const avDM=s=>s?s.slice(8,10)+"/"+s.slice(5,7):"";
const avWhen=iso=>{const t=new Date(iso);if(isNaN(t))return "";const v=new Date(t.getTime()+7*36e5),p=n=>String(n).padStart(2,"0");return p(v.getUTCHours())+":"+p(v.getUTCMinutes())+" ngày "+p(v.getUTCDate())+"/"+p(v.getUTCMonth()+1)};
function avGroup(R,who){
  const by=new Map();
  (R.ads||[]).forEach(a=>{const g=String(a.camp||"").split("-")[0].trim().split(/\s+/)[0]||"?";if(who&&g!==who)return;
    let v=by.get(a.video_id);if(!v){v={id:a.video_id,rows:[],name:"",img:"",url:"",top:-1};by.set(a.video_id,v)}
    v.rows.push({c:a.camp,a:a.ad,d:a.orders,t:a.spend*AV_THUE,g});
    if(a.orders>v.top){v.top=a.orders;v.name=a.camp;if(a.thumb)v.img=a.thumb;v.url=a.story?"https://www.facebook.com/"+a.story:""}
    if(!v.img&&a.thumb)v.img=a.thumb});
  return [...by.values()].map(v=>{v.rows.sort((x,y)=>y.d-x.d||y.t-x.t);v.don=v.rows.reduce((s,x)=>s+x.d,0);v.tien=v.rows.reduce((s,x)=>s+x.t,0);v.camp=new Set(v.rows.filter(x=>x.d||x.t).map(x=>x.c)).size;v.who=[...new Set(v.rows.map(x=>x.g))];return v}).filter(v=>v.don>0).sort((a,b)=>b.don-a.don)}
function avStatus(R){
  const st=R&&R.status,old=R&&R.at&&(Date.now()-new Date(R.at).getTime())>36*36e5;
  if(AV.err&&!R)return `<div class="note" style="border-left:4px solid #dc2626">⚠ ${esc(AV.err)}. Thử tải lại trang sau ít phút.</div>`;
  if(!R||!R.ads||!R.ads.length)return `<div class="note" style="border-left:4px solid #dc2626">⚠ Chưa có số quảng cáo theo video. ${st&&!st.ok?"Lần lấy gần nhất lúc "+avWhen(st.at)+" bị lỗi: "+esc((st.errors||[]).join("; ")):"Máy chủ lấy số mỗi sáng sau 9h15."}</div>`;
  const bad=st&&!st.ok;
  return `<div class="note" style="${bad||old?"border-left:4px solid #dc2626":""}">${bad?`⚠ Lần lấy số lúc <b>${avWhen(st.at)}</b> bị lỗi, đang hiện số của lần lấy tốt gần nhất. ${esc((st.errors||[]).join("; "))}<br>`:old?`⚠ Đã hơn một ngày chưa có số mới, đang hiện số cũ.<br>`:""}Số liệu ${avDM(R.since)} – ${avDM(R.until)} · <b>Cập nhật lúc ${avWhen(R.at)}</b></div>`}
const avUp=()=>ME&&ME.role==="admin"?`<div style="margin:8px 0"><label class="btn sm" style="cursor:pointer" title="Nạp file số quảng cáo theo video (cùng dạng máy chủ gửi mỗi sáng)">⬆ Nạp số liệu bằng file<input type="file" accept=".json,application/json" data-avf="1" hidden></label></div>`:"";
function pAdsVideo(m){
  avLoad();const R=AV.raw,d=R&&R.ads?R:null,who=AV.who;
  const all=d?avGroup(d,""):[],L=d?avGroup(d,who):[],gs=[...new Set(all.flatMap(v=>v.who))].sort();
  const box=(l,v)=>`<div class="kpi"><div class="kb"><div class="l">${l}</div><div class="v">${v}</div></div></div>`,don=L.reduce((s,v)=>s+v.don,0),tien=L.reduce((s,v)=>s+v.tien,0);
  m.innerHTML=H("Video đang ra đơn",d?`${avDM(d.since)} – ${avDM(d.until)}/${(d.until||"").slice(0,4)} · chỉ tính video có đơn`:"")+avStatus(R)+avUp()+(d?`
  <div class="filters" style="margin:10px 0"><button class="btn sm${who?"":" pri"}" data-avw="">Tất cả</button>${gs.map(g=>`<button class="btn sm${who===g?" pri":""}" data-avw="${esc(g)}">${esc(g)}</button>`).join(" ")}</div>
  <div class="grid kpis">${box("Video ra đơn",L.length)}${box("Đơn",avN(don))}${box("Tiền quảng cáo (gồm thuế)",avN(tien))}${box("Tiền / đơn",avN(tien/(don||1)))}${box("Video chạy từ 2 chiến dịch",L.filter(v=>v.camp>1).length)}</div>
  <section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>Video (chiến dịch nhiều đơn nhất)</th><th>Người chạy</th><th class="n">Đơn</th><th class="n">Chiến dịch</th><th class="n">Tiền quảng cáo</th><th class="n">Tiền / đơn</th><th></th></tr></thead><tbody>
  ${L.map(v=>`<tr class="clk" data-avo="${esc(v.id)}"><td>${v.img?`<img src="${esc(v.img)}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:8px;display:block">`:""}</td><td>${esc(v.name)}</td><td>${esc(v.who.join(", "))}</td><td class="n"><b>${v.don}</b></td><td class="n">${v.camp}</td><td class="n">${avN(v.tien)}</td><td class="n"><b>${avN(v.tien/v.don)}</b></td><td>${v.url?`<a href="${esc(v.url)}" target="_blank" rel="noopener">Xem video</a>`:""}</td></tr>`+(AV.open===v.id?v.rows.map(r=>`<tr style="background:#f6f4ff;font-size:13px"><td></td><td>${esc(r.c)} · ${esc(r.a)}</td><td>${esc(r.g)}</td><td class="n">${r.d}</td><td></td><td class="n">${avN(r.t)}</td><td class="n">${r.d?avN(r.t/r.d):""}</td><td></td></tr>`).join(""):"")).join("")||`<tr><td colspan="8" class="empty">Không có video nào theo bộ lọc này.</td></tr>`}</tbody></table></div>
  <p class="hint pad">Bấm một dòng để xem từng chiến dịch của video. Tiền quảng cáo = đã chạy x1,1 (gồm thuế 10%). Video có chi phí nhưng chưa ra đơn không tính${d.no_order_spend?` (khoảng ${avN(d.no_order_spend)} trước thuế)`:""}. Đơn đếm theo mã quảng cáo ghi trên đơn Pancake.</p></section>`:"");
  const fi=m.querySelector("[data-avf]");if(fi)fi.onchange=async()=>{const f=fi.files&&fi.files[0];if(!f)return;try{const r=await svApi("/api/hub/ads-video-upload",{method:"POST",body:await f.text()});toast(r.good?"Đã nạp "+r.ads+" dòng quảng cáo":"File chưa đủ số liệu, trang vẫn giữ số cũ");AV.at=0;avLoad(true)}catch(e){toast("Không nạp được: "+(e.message||"file sai dạng"))}fi.value=""};
  m.querySelectorAll("[data-avw]").forEach(b=>b.onclick=()=>{AV.who=b.dataset.avw;AV.open="";renderMain()});
  m.querySelectorAll("[data-avo]").forEach(r=>r.onclick=e=>{if(e.target.closest("a"))return;AV.open=AV.open===r.dataset.avo?"":r.dataset.avo;renderMain()});
}
/* Gộp 15/12 (chị Hoa duyệt): một mục "Video quảng cáo" trong menu Digital, hai tab: Thư viện (trang cũ, giữ nguyên) và Đang ra đơn trên Facebook. */
const avLib=PAGES.dg_lib;
PAGES.dg_lib=m=>{
  const t=AV.tab==="fb"?"fb":"lib";
  m.innerHTML=`<div class="filters" style="margin:0 0 12px"><button class="btn sm${t==="lib"?" pri":""}" data-avt="lib">Thư viện video</button> <button class="btn sm${t==="fb"?" pri":""}" data-avt="fb">Đang ra đơn trên Facebook</button></div><div id="avbody"></div>`;
  m.querySelectorAll("[data-avt]").forEach(b=>b.onclick=()=>{AV.tab=b.dataset.avt;renderMain()});
  (t==="fb"?pAdsVideo:avLib)(m.querySelector("#avbody"));
};
PAGES.dg_vid=m=>{AV.tab="fb";PAGES.dg_lib(m)};
/* menu Digital: một mục "Video quảng cáo"; Kho video và Video win chỉ ẩn ở đây (vẫn có ở menu Content) */
(function(){try{
  const st=PAGE_SETS.find(x=>x.n==="Digital Marketing");
  if(st){const k=st.ids.indexOf("dg_lib");if(k>=0)st.labels[k]="Video quảng cáo";
    ["dg_kho","dg_win"].forEach(id=>{const i=st.ids.indexOf(id);if(i>=0){st.ids.splice(i,1);st.labels.splice(i,1)}})}
  const mk=MODULES.find(x=>x.k==="mkt");
  if(mk&&!mk._vid){mk._vid=1;const g0=mk.groups;mk.groups=function(){const r=g0.apply(this,arguments);r.forEach(gr=>{const arr=gr[1];
    arr.forEach(it=>{if(it&&it[0]==="dg_lib")it[1]="Video quảng cáo"});
    for(let i=arr.length-1;i>=0;i--)if(arr[i]&&(arr[i][0]==="dg_kho"||arr[i][0]==="dg_win"))arr.splice(i,1)});return r}}
}catch(e){console.warn("menu video quảng cáo",e)}})();
