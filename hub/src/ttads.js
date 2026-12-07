/* Kết nối TikTok Ads (CEO duyệt 07/12): nút ở trang Sao lưu dữ liệu / Cài đặt, dòng nhắc ở Tổng quan Digital.
   Chỉ CEO và Lead Ads thấy (máy chủ quyết). Trang hiện số quảng cáo làm riêng sau khi duyệt demo. */
const TTA={s:null,at:0,busy:false,msg:""};
async function ttaLoad(force){
  if(TTA.busy||(!force&&Date.now()-TTA.at<60000))return;
  TTA.busy=true;
  try{const r=await svApi("/api/hub/tiktok-ads/status");const ch=JSON.stringify(r)!==JSON.stringify(TTA.s);TTA.s=r;if(ch&&(PAGE==="dg_tq"||PAGE==="caidat")&&!svTyping())renderMain()}catch(e){}
  finally{TTA.at=Date.now();TTA.busy=false}
}
const ttaTime=s=>s?new Date(s).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}):"";
const ttaBtn=t=>`<button class="btn sm pri" data-tta="connect">${t}</button>`;
/* Dòng ở đầu Tổng quan Digital: chỉ hiện khi cần người làm gì. */
function ttaLine(){
  const s=TTA.s;if(!s||!s.can||(s.connected&&!s.need_reauth))return "";
  const err=s.status&&s.status.error;
  const t=!s.connected?"Chưa kết nối TikTok Ads"
    :`<b style="color:#c0262d">Cần cấp quyền lại TikTok</b> · ${s.days_left<5?`quyền còn ${Math.max(0,s.days_left)} ngày`:`lần kéo số ${ttaTime(s.status.last_try)} bị lỗi: ${esc(err)}`}`;
  return `<section class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span>${t}</span><span class="sp" style="flex:1"></span>${ttaBtn(s.connected?"Cấp quyền lại":"Kết nối TikTok Ads")}</section>`;
}
function ttaCard(){
  const s=TTA.s;if(!s||!s.can)return "";
  const st=s.status||{},adv=st.advertisers||[];
  const rows=!s.connected?[["Tình trạng","Chưa kết nối"]]:[
    ["Tình trạng",s.need_reauth?'<b style="color:#c0262d">Cần cấp quyền lại TikTok</b>':"Đang kết nối"],
    ["Quyền còn",`${Math.max(0,s.days_left)} ngày`],
    ["Kéo số gần nhất",st.last_try?ttaTime(st.last_try):"chưa kéo"],
    ["Tài khoản quảng cáo",adv.length?adv.map(a=>esc(a.name)+(a.currency?" · "+esc(a.currency):"")).join("<br>"):"chưa có"],
    ["Cửa hàng GMV Max",st.last_try?String(st.stores||0):"chưa kéo"],
    ["Dòng số đã lưu",st.last_try?String(st.rows||0):"chưa kéo"],
    ...(st.error?[["Lỗi",esc(st.error)]]:[])];
  return `<section class="card"><div class="card-h"><h2>Kết nối TikTok Ads</h2><span class="sp"></span>${s.connected?'<button class="btn sm" data-tta="sync">Kéo số ngay</button> ':""}${ttaBtn(s.connected?"Cấp quyền lại":"Kết nối TikTok Ads")}</div>
    <table class="tbl">${rows.map(([a,b])=>`<tr><td style="width:200px">${a}</td><td>${b}</td></tr>`).join("")}</table>
    <p class="hint">Web chỉ đọc số, không tạo, sửa hay dừng quảng cáo. Tự kéo lúc 7 giờ sáng, quyền TikTok hết hạn sau 30 ngày.</p></section>`;
}
document.addEventListener("click",async e=>{
  const b=e.target&&e.target.closest&&e.target.closest("[data-tta]");if(!b)return;
  b.disabled=true;
  try{
    if(b.dataset.tta==="connect"){
      const r=await svApi("/api/hub/tiktok-ads/connect",{method:"POST",body:"{}"});
      if(r.url){location.href=r.url;return}
      toast(r.error||"Chưa kết nối được")
    }else{
      toast("Đang kéo số, chờ một lát…");
      const r=await svApi("/api/hub/tiktok-ads/sync",{method:"POST",body:"{}"});
      toast(r.status&&!r.status.error?`Đã kéo ${r.status.rows} dòng số`:"Kéo số có lỗi, xem ở thẻ Kết nối TikTok Ads");
      await ttaLoad(true)
    }
  }catch(err){toast(err.message)}
  b.disabled=false
});
for(const [id,pos,view] of [["dg_tq","afterbegin",ttaLine],["caidat","beforeend",ttaCard]]){
  const o=PAGES[id];if(o)PAGES[id]=m=>{o(m);m.insertAdjacentHTML(pos,view());ttaLoad()};
}
/* TikTok trả về /hub/?ttads=ok (hoặc câu báo lỗi). */
{const q=new URLSearchParams(location.search),r=q.get("ttads");
  if(r){q.delete("ttads");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash);
    setTimeout(()=>toast(r==="ok"?"Đã kết nối TikTok Ads, web đang kéo số":"Chưa kết nối được TikTok Ads: "+r),2500)}}
