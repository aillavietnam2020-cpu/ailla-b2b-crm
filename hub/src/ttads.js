/* Marketing › Vận hành TikTok Shop › TikTok Ads (CEO duyệt demo 07/12).
   CEO xem và thao tác cả 5 trang; Lead Content chỉ xem Video cắn GMV; đội Digital không thấy. Máy chủ chặn quyền, đây chỉ ẩn menu.
   Số kéo 7 giờ sáng, lọc theo ô thời gian thanh trên. Chi quảng cáo sau thuế = trước thuế × 1,1 (như quảng cáo Facebook). */
const TTA={s:null,at:0,data:null,key:"",busy:{},err:"",shop:"",acc:"",type:"gmvmax",draft:null,gd:"cong"};
const TTA_VAT=1.1,TTA_IDS=["tta_tq","tta_vd","tta_gd","tta_mt","tta_kn"];
const ttaCeo=u=>!!u&&u.role==="admin";
const ttaLead=u=>!!u&&((u.role==="lead"&&["CM","MKT",""].includes(u.phongBan||""))||(u.role==="truongphong"&&u.phongBan==="CM"));
const ttaRedraw=()=>{if(TTA_IDS.includes(PAGE)&&!svTyping())renderMain()};
async function ttaLoad(){
  const key=PERIOD.from+"|"+PERIOD.to;
  if(!TTA.busy.d&&TTA.key!==key){
    TTA.busy.d=true;
    svApi(`/api/hub/tiktok-ads/data?from=${PERIOD.from}&to=${PERIOD.to}`).then(r=>{TTA.data=r;TTA.err=""}).catch(e=>{TTA.data=null;TTA.err=e.message}).then(()=>{TTA.key=key;TTA.busy.d=false;ttaRedraw()});
  }
  if(ttaCeo(ME)&&!TTA.busy.s&&Date.now()-TTA.at>60000){
    TTA.busy.s=true;
    svApi("/api/hub/tiktok-ads/status").then(r=>{const ch=JSON.stringify(r)!==JSON.stringify(TTA.s);TTA.s=r;if(ch)ttaRedraw()}).catch(()=>{}).then(()=>{TTA.at=Date.now();TTA.busy.s=false});
  }
}
const ttaReload=()=>{TTA.key="";TTA.mkey="";TTA.at=0;ttaLoad();ttaRedraw()};

const ttaN=x=>Math.round(x||0).toLocaleString("vi-VN"),ttaD=x=>ttaN(x)+"đ",ttaF=x=>x.toFixed(2).replace(".",",");
const ttaRoi=(r,c)=>c?ttaF(r/c):"–",ttaPct=(a,b)=>b?ttaF(a/b*100)+"%":"–",ttaPer=(c,o)=>o?ttaD(c/o):"–";
const ttaSum=L=>L.reduce((t,x)=>({spend:t.spend+x.spend,revenue:t.revenue+x.revenue,orders:t.orders+x.orders,impressions:t.impressions+x.impressions,clicks:t.clicks+x.clicks}),{spend:0,revenue:0,orders:0,impressions:0,clicks:0});
const ttaGroup=(L,key)=>{const M=new Map();for(const x of L){const k=x[key];if(!M.has(k))M.set(k,[]);M.get(k).push(x)}return [...M].map(([k,v])=>({...v[0],...ttaSum(v),k})).sort((a,b)=>b.spend-a.spend)};
/* Mọi trang xem theo shop. Quảng cáo thường và giao dịch tiền không ghi shop nên tính theo tài khoản đang gắn với shop. */
const ttaAccs=stores=>new Set((stores||[]).filter(s=>!TTA.shop||s.id===TTA.shop).flatMap(s=>s.accs||[s.advertiser_id]));
const ttaShopSel=stores=>ttaSel("shop","Tất cả shop",(stores||[]).map(s=>[s.id,s.name]));
/* Ô tài khoản quảng cáo: shop chỉ có một tài khoản thì ghi luôn tên và mã, khỏi phải bấm mới thấy. */
const ttaAccSel=list=>list.length===1?`<select class="tta-tk" data-ttaf="acc"><option value="">TKQC: ${esc(list[0][1])} · ID ${esc(list[0][0])}</option></select>`:ttaSel("acc","Tất cả tài khoản quảng cáo",list);
const ttaFilter=L=>{const a=ttaAccs(TTA.data.stores);return L.filter(x=>(!TTA.acc||x.advertiser_id===TTA.acc)&&(!TTA.shop||x.store_id===TTA.shop||(!x.store_id&&a.has(x.advertiser_id))))};
const ttaTbl=(head,rows,empty,cls,foot)=>`<div class="tta-sc ${cls||""}"><table class="tta-t"><thead><tr>${head.map(h=>`<th class="${h[1]?"l":""}">${h[0]}</th>`).join("")}</tr></thead><tbody>${rows.join("")||`<tr><td class="l" colspan="${head.length}">${empty||"Chưa có số trong kỳ đang chọn."}</td></tr>`}</tbody>${foot?`<tfoot><tr>${foot}</tr></tfoot>`:""}</table></div>`;
const TTA_IC={tien:'<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.3 0-2.4-.5-3-1.5M12 6v2M12 16v2"/>',
  loa:'<path d="M3 10v4h4l8 4V6l-8 4H3zM18 9a4 4 0 010 6"/>',phieu:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6"/>',pt:'<path d="M5 19L19 5"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
  gio:'<path d="M3 4h2l2.5 11h10L20 8H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',the:'<path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="8" r="1.5"/>',len:'<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>'};
const ttaKpi=(ic,mau,label,val,duoi)=>`<div class="tta-k"><span class="tta-i ${mau}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${TTA_IC[ic]}</svg></span><div class="tta-b"><div class="tta-l">${label}</div><div class="tta-v">${val}</div><div class="tta-s">${duoi}</div></div></div>`;
const ttaSel=(k,all,list)=>`<select data-ttaf="${k}"><option value="">${all}</option>${list.map(([v,t])=>`<option value="${esc(v)}" ${TTA[k]===v?"selected":""}>${esc(t)}</option>`).join("")}</select>`;
const ttaAddBtn=()=>ttaCeo(ME)?'<button class="btn" data-tta="add">+ Thêm shop / tài khoản</button>':"";
const ttaFilters=them=>`<div class="tta-f">${ttaShopSel(TTA.data.stores)}${ttaAccSel((TTA.data.advertisers||[]).filter(a=>ttaAccs(TTA.data.stores).has(a.id)).map(a=>[a.id,a.name]))}<span style="flex:1"></span>${them||""}${ttaAddBtn()}</div>`;
const ttaTime=s=>s?new Date(s).toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}):"";
const ttaPName=gid=>(TTA.data.productNames||{})[gid]||"Sản phẩm …"+String(gid).slice(-6);
const ttaCut=(t,cls)=>`<span class="tta-cut ${cls||""}" title="${esc(t)}">${esc(t)}</span>`;
const ttaReal=id=>/^\d{5,}$/.test(id);
const ttaUrl=id=>"https://www.tiktok.com/@tiktok/video/"+id;
const ttaCpm=x=>x.impressions?ttaD(x.spend/x.impressions*1000):"–";
/* Tên video bấm ra TikTok, kèm Copy link; dòng dưới: Shop hay KOC, tài khoản đăng, thêm thông tin nếu có. */
function ttaVCell(id,them){
  const i=(TTA.data.videoInfo||{})[id]||[],real=ttaReal(id),ten=!real?"Thẻ sản phẩm (không phải video)":i[0]||"Video …"+id.slice(-6);
  const loai=!i[2]?"":i[2]==="AFFILIATE"||i[2]==="AUTH_CODE"?"KOC":"Shop";
  const duoi=[loai?`<span class="tta-g ${loai==="KOC"?"ka":"kg"}">${loai}</span>`:"",i[1]?esc(i[1]):"",them||""].filter(Boolean).join(" · ");
  return `<div class="tta-nm">${real?`<a class="tta-th" href="${ttaUrl(id)}" target="_blank" rel="noopener" title="Xem trên TikTok">▶</a>`:'<span class="tta-th">▶</span>'}<div><div class="tta-vt">${real?`<a href="${ttaUrl(id)}" target="_blank" rel="noopener">${ttaCut(ten)}</a><button class="tta-cp" data-tta="copy" data-id="${ttaUrl(id)}">Copy link</button>`:ttaCut(ten)}</div><div class="tta-sub">${duoi}</div></div></div>`;
}
function ttaTop(products,n){
  const G=(TTA.data.goals||{}).groups||[],muc=ttaMonthGoal().g;
  return ttaTbl([["Sản phẩm",1],["Doanh thu"],["Chi QC trước thuế"],["Chi QC sau thuế"],["Đơn"],["Chi phí mỗi đơn"],["ROI"],["% chi phí"],["Mục tiêu"],["Đánh giá",1]],[...products].sort((a,b)=>b.revenue-a.revenue).slice(0,n).map((s,i)=>{const nh=G.find(g=>g.gids.includes(s.item_group_id)),m=nh?muc[nh.id]:0;return `<tr><td class="l"><div class="tta-nm"><span class="tta-n">${i+1}</span><b>${ttaCut(ttaPName(s.item_group_id))}</b></div></td><td><b>${ttaD(s.revenue)}</b></td><td>${ttaD(s.spend)}</td><td>${ttaD(s.spend*TTA_VAT)}</td><td>${ttaN(s.orders)}</td><td>${ttaPer(s.spend,s.orders)}</td><td><b>${ttaRoi(s.revenue,s.spend)}</b></td><td>${ttaPct(s.spend*TTA_VAT,s.revenue)}</td><td>${m?ttaPc(m):"–"}</td><td class="l">${ttaJudge(s,m)}</td></tr>`}),"","tta-top");
}
const ttaCard=(h,body,right)=>`<section class="card flush tta-card"><div class="tta-h"><h2>${h}</h2><span class="sp"></span>${right||""}</div>${body}</section>`;
const ttaNote=t=>`<section class="card"><p>${t}</p></section>`;

/* Dòng đỏ khi sắp hết quyền hoặc kéo số lỗi. */
function ttaWarn(){
  const s=TTA.s;if(!s||!s.can||!s.need_reauth)return "";
  const c=[...s.conns].sort((a,b)=>a.days_left-b.days_left)[0];
  return `<section class="card tta-warn"><b class="tta-dn">Cần cấp quyền lại TikTok</b><span>${s.days_left<5?`quyền còn ${Math.max(0,s.days_left)} ngày`:`lần kéo ${ttaTime(s.status.last_try)} bị lỗi: ${esc(s.status.error)}`}</span><span class="sp" style="flex:1"></span><button class="btn sm pri" data-tta="add" data-id="${esc(c.id)}">Cấp quyền lại</button></section>`;
}
/* Trạng thái hiện tại của chiến dịch trên TikTok. */
function ttaState(s){
  if(!s)return "–";
  const [bat,chay]=s;
  const [mau,chu]=/DELETE/.test(chay)?["kb","Đã xóa"]:bat==="DISABLE"?["kb","Đã tắt"]:/(_ENABLE|DELIVERY_OK)$/.test(chay)||!chay?["kg","Đang chạy"]:["ka","Bật, chưa chạy"];
  return `<span class="tta-g ${mau}">${chu}</span>`;
}
/* Đề xuất tính theo ROI mục tiêu của từng chiến dịch trên TikTok (chưa dùng AI). */
function ttaAdvice(campaigns,videos){
  const R=TTA.data.roiTargets||{},A=[];
  for(const c of campaigns){
    const m=R[c.campaign_id];if(!m||!c.spend)continue;
    const roi=c.revenue/c.spend,ten=c.name||c.campaign_id,vi=`ROI ${ttaF(roi)}, mục tiêu ${ttaF(m)}`;
    /* Chiến dịch livestream: TikTok đặt tên có chữ LIVE, lời khuyên về video không dùng được. */
    const live=/\blive\b/i.test(ten);
    if(roi<m)A.push({o:0,m:"kr",muc:"Chưa đạt",key:"cat:"+c.campaign_id,ten,vi,ngan:live?"Xem lại live":"Thêm video",lam:live?"Xem lại phiên live: khung giờ, người dẫn, sản phẩm ghim; chưa tăng tiền":"Thêm video mới, tắt video chi cao không ra đơn, chưa tăng tiền"});
    else A.push({o:1,m:"kg",muc:"Tăng ngân sách",key:"tang:"+c.campaign_id,ten,vi,ngan:"Tăng tiền 20%",lam:"Đang đạt, có thể tăng 20% mỗi ngày"});
  }
  const best=videos.filter(v=>v.orders>=3&&v.spend>0&&/^\d{5,}$/.test(v.video_id)).sort((a,b)=>b.revenue-a.revenue)[0];
  if(best)A.push({o:3,m:"kb",muc:"Nhân video",key:"nhan:"+best.video_id,o_video:best.video_id,vi:`GMV cao nhất kỳ này: <b>${ttaD(best.revenue)}</b><div class="tta-sub">ROI ${ttaRoi(best.revenue,best.spend)} · ${ttaN(best.orders)} đơn · CPM ${ttaCpm(best)}</div>`,lam:"Làm thêm video cùng kiểu mở đầu"});
  return A.sort((a,b)=>a.o-b.o);
}
function ttaOverview(){
  const D=TTA.data,camps=ttaFilter(D.campaigns),C=ttaSum(camps),P=D.prev?ttaSum(ttaFilter(D.prev)):null;
  const duoi=(cur,prev,f,downGood)=>{if(!P||!prev)return "chưa đủ số kỳ trước";const r=(cur-prev)/prev,up=r>=0;return `<b class="${up!==!!downGood?"tta-up":"tta-dn"}">${up?"▲":"▼"} ${Math.round(Math.abs(r)*100)}%</b> · kỳ trước ${f(prev)}`};
  const pc=x=>x.revenue?x.spend/x.revenue:0,roi=x=>x.spend?x.revenue/x.spend:0,cpo=x=>x.orders?x.spend/x.orders:0,p=P||{spend:0,revenue:0,orders:0};
  const pctF=v=>ttaF(v*100)+"%";
  const k=`<div class="tta-ks">${ttaKpi("tien","m1","Doanh thu",ttaD(C.revenue),duoi(C.revenue,p.revenue,ttaD))}${ttaKpi("loa","m2","Chi quảng cáo trước thuế",ttaD(C.spend),duoi(C.spend,p.spend,ttaD,1))}${ttaKpi("phieu","m3","Chi quảng cáo sau thuế",ttaD(C.spend*TTA_VAT),duoi(C.spend*TTA_VAT,p.spend*TTA_VAT,ttaD,1))}${ttaKpi("pt","m4","% chi phí trước thuế",ttaPct(C.spend,C.revenue),duoi(pc(C),pc(p),pctF,1))}${ttaKpi("pt","m5","% chi phí sau thuế",ttaPct(C.spend*TTA_VAT,C.revenue),duoi(pc(C)*TTA_VAT,pc(p)*TTA_VAT,pctF,1))}${ttaKpi("gio","m6","Đơn",ttaN(C.orders),duoi(C.orders,p.orders,ttaN))}${ttaKpi("the","m3","Chi phí mỗi đơn",ttaPer(C.spend,C.orders),duoi(cpo(C),cpo(p),ttaD,1))}${ttaKpi("len","m1","ROI",ttaRoi(C.revenue,C.spend),duoi(roi(C),roi(p),ttaF))}</div>`;
  const products=ttaGroup(ttaFilter(D.products),"item_group_id"),videos=ttaGroup(ttaFilter(D.videos),"video_id"),done=D.done||{};
  const A=ttaAdvice(ttaGroup(ttaFilter(D.campaigns).filter(c=>c.source==="gmvmax"),"campaign_id"),videos);
  /* Đề xuất nằm ngay trong bảng chiến dịch (chị Hoa duyệt 08/12), không còn khung riêng. */
  TTA.adv=Object.fromEntries(A.map(a=>[a.key,a.lam]));
  const nut=(a,chu)=>{const m=done[a.key];return `<button class="${m?"tta-cp":"btn sm"}" data-tta="more" data-id="${esc(a.key)}" title="${esc(a.lam)}">${m?"✓ "+esc(m.st):chu}</button>`};
  const viec={};for(const a of A)if(!a.o_video)viec[a.key.slice(a.key.indexOf(":")+1)]=a;
  const v=A.find(a=>a.o_video),vb=v&&videos.find(x=>x.video_id===v.o_video);
  const nhan=v?`<span class="tta-nhan">Video nên nhân: <a href="${ttaUrl(v.o_video)}" target="_blank" rel="noopener">${ttaCut((((D.videoInfo||{})[v.o_video]||[])[0])||"Video …"+v.o_video.slice(-6),"n")}</a> <b>${ttaD(vb.revenue)}</b> <button class="tta-cp" data-tta="copy" data-id="${ttaUrl(v.o_video)}">Copy link</button> ${nut(v,"⋯")}</span>`:"";
  const top=ttaCard("Top sản phẩm",ttaTop(products,5),'<button class="btn sm" data-tta="top10">Xem thêm</button>');
  const accName=id=>((D.advertisers||[]).find(a=>a.id===id)||{}).name||id;
  const cs=camps.filter(c=>c.source===TTA.type);
  /* GMV Max có ROI mục tiêu để so. Không có cột Tài khoản cho vừa màn: tên tài khoản hiện khi rê chuột vào tên chiến dịch. */
  const gmv=TTA.type==="gmvmax",R=D.roiTargets||{};
  const soSanh=c=>{const m=R[c.campaign_id];if(!m)return '<td>–</td><td><b>'+ttaRoi(c.revenue,c.spend)+'</b></td><td class="l">–</td>';const d=c.spend?c.revenue/c.spend-m:0;return `<td>${ttaF(m)}</td><td><b>${ttaRoi(c.revenue,c.spend)}</b></td><td class="l">${!c.spend?"–":d>=0?`<b class="tta-up">▲ ${ttaF(d)}</b>`:`<b class="tta-dn">▼ ${ttaF(-d)}</b>`}</td>`};
  const head=[["Chiến dịch"],["Trạng thái",1]].concat([["Chi trước thuế"],["Chi sau thuế"],["Hiển thị"],["Tỉ lệ bấm"],["Đơn"],["Tỉ lệ chốt"],["Doanh thu"]],gmv?[["ROI mục tiêu"],["ROI thực tế"],["So mục tiêu",1]]:[["ROI"]],[["Chi phí/đơn"]],gmv?[["Nên làm",1]]:[]);
  const rep=ttaCard("Báo cáo chiến dịch",ttaTbl(head,cs.map(c=>`<tr><td class="ten" title="${esc((c.name||c.campaign_id)+" · "+accName(c.advertiser_id))}"><b><span class="tta-cut s">${esc(c.name||c.campaign_id)}</span></b></td><td class="l">${ttaState((D.campStatus||{})[c.campaign_id])}</td><td>${ttaN(c.spend)}</td><td>${ttaN(c.spend*TTA_VAT)}</td><td>${c.impressions?ttaN(c.impressions):"–"}</td><td>${ttaPct(c.clicks,c.impressions)}</td><td>${ttaN(c.orders)}</td><td>${ttaPct(c.orders,c.clicks)}</td><td><b>${ttaN(c.revenue)}</b></td>${gmv?soSanh(c):`<td><b>${ttaRoi(c.revenue,c.spend)}</b></td>`}<td>${c.orders?ttaN(c.spend/c.orders):"–"}</td>${gmv?`<td class="l">${viec[c.campaign_id]?nut(viec[c.campaign_id],viec[c.campaign_id].ngan):"–"}</td>`:""}</tr>`),"","tta-5 tta-cd"),`<button class="btn sm" data-tta="time">${ico("cal")} ${esc(pLabel())} ▾</button><button class="btn sm ${TTA.type==="gmvmax"?"pri":""}" data-tta="type" data-id="gmvmax">GMV Max</button><button class="btn sm ${TTA.type==="ads"?"pri":""}" data-tta="type" data-id="ads">Quảng cáo thường</button>`).replace("</section>",'<p class="tta-note">Hiển thị: số lần sản phẩm trong video hiện cho người xem. Tỉ lệ bấm: số lần bấm vào sản phẩm trên số lần hiện. Chiến dịch livestream TikTok không trả hai số này. Tiền tính bằng đồng; ROI mục tiêu là số đang đặt trên TikTok. Nên làm tính theo ROI mục tiêu, web không tự chỉnh quảng cáo.</p></section>').replace("</h2>","</h2>"+nhan);
  return ttaWarn()+ttaFilters('<button class="btn" data-tta="go" data-id="tta_mt">Đặt mục tiêu</button>')+k+rep+top;
}
function ttaVideos(){
  const D=TTA.data,L=ttaGroup(ttaFilter(D.videos),"video_id"),them=!!TTA.vthem,info=D.videoInfo||{};
  L.sort((a,b)=>b.revenue-a.revenue);
  /* Mỗi video một dòng, mỗi ý một cột; ba cột hiển thị và tỉ lệ để sau nút cho đỡ rối. */
  const head=[["Video",1],["Người đăng",1],["Sản phẩm",1],["GMV"],["Đơn"],["ROI"],["Chi quảng cáo"],["Chi phí/đơn"],["CPM"]].concat(them?[["Hiển thị"],["Tỉ lệ bấm"],["Tỉ lệ chốt"]]:[]);
  const rows=L.slice(0,200).map(v=>{
    const id=v.video_id,i=info[id]||[],real=ttaReal(id),ten=!real?"Thẻ sản phẩm":i[0]||"Video …"+id.slice(-6),loai=!i[2]?"":i[2]==="AFFILIATE"||i[2]==="AUTH_CODE"?"KOC":"Shop";
    const video=real?`<a class="tta-vl" href="${ttaUrl(id)}" target="_blank" rel="noopener">${ttaCut(ten,"v")}</a> <button class="tta-cp" data-tta="copy" data-id="${ttaUrl(id)}" title="Copy link" aria-label="Copy link">⧉</button>`:ttaCut(ten,"v");
    const dang=loai||i[1]?`${loai?`<span class="tta-g ${loai==="KOC"?"ka":"kg"}">${loai}</span> `:""}${ttaCut(i[1]||"","w")}`:"–";
    return `<tr><td class="l">${video}</td><td class="l">${dang}</td><td class="l">${ttaCut(ttaPName(v.item_group_id),"p")}</td><td><b>${ttaD(v.revenue)}</b></td><td>${ttaN(v.orders)}</td><td><b>${ttaRoi(v.revenue,v.spend)}</b></td><td>${ttaD(v.spend)}</td><td>${ttaPer(v.spend,v.orders)}</td><td>${ttaCpm(v)}</td>${them?`<td>${v.impressions?ttaN(v.impressions):"–"}</td><td>${ttaPct(v.clicks,v.impressions)}</td><td>${ttaPct(v.orders,v.clicks)}</td>`:""}</tr>`});
  return ttaWarn()+ttaFilters()+ttaCard("Video cắn GMV",ttaTbl(head,rows,"","tta-vd"),`<button class="btn sm" data-tta="vthem">${them?"Ẩn bớt cột":"Thêm cột hiển thị, tỉ lệ"}</button>`);
}
/* Chữ đúng như trang Giao dịch của TikTok, kèm nghĩa tiếng Việt. */
const TTA_TX={ADD_BALANCE:"Add balance (nạp tiền)",BILL_PAYMENT:"Bill payment (trả hóa đơn)",INCREASE_BALANCE:"Increase balance (cộng số dư)",DECREASE_BALANCE:"Decrease balance (trừ số dư)",REFUND:"Refund (hoàn tiền)",CANCELLATION:"Cancellation (hủy)",PROMOTION_ISSUED:"Ad credit (khuyến mãi tặng)",PROMOTION_EXPIRED:"Ad credit expired (khuyến mãi hết hạn)",CARD_VERIFICATION:"Card verification (xác minh thẻ)",CARD_VERIFICATION_REFUND:"Card verification refund (hoàn tiền xác minh)",ORDER_CREATION_PAYMENT:"Order payment (trả đơn quảng cáo)",ORDER_EDIT_PAYMENT:"Order edit payment (trả sửa đơn)",RETURN_OF_REMAINING_BUDGET:"Return of budget (trả ngân sách dư)",COST:"Campaign cost (tiền quảng cáo)"};
const TTA_TRU=["COST","DECREASE_BALANCE","REFUND","CANCELLATION","PROMOTION_EXPIRED","CARD_VERIFICATION"];
/* Giao dịch cộng và trừ; tiền quảng cáo bị trừ TikTok ghi theo ngày cho từng tài khoản (mục Costs). */
function ttaTx(M){
  const a=ttaAccs(M.stores),L=M.rows.concat((M.costs||[]).map(c=>({at:c.date,acc:c.acc,name:c.name,type:"COST",amount:c.amount,tax:0,currency:c.currency,id:""}))).filter(r=>(!TTA.acc||r.acc===TTA.acc)&&(!TTA.shop||a.has(r.acc)));
  L.sort((a,b)=>a.at<b.at?1:-1);
  return {cong:L.filter(r=>!TTA_TRU.includes(r.type)),tru:L.filter(r=>TTA_TRU.includes(r.type))};
}
const ttaTxName=(M,r)=>r.name||M.names[r.acc]||(r.level==="BC"?"Business Center":r.acc);
function ttaLoadMoney(){
  const key=PERIOD.from+"|"+PERIOD.to;
  if(TTA.busy.m||TTA.mkey===key)return;
  TTA.busy.m=true;
  svApi(`/api/hub/tiktok-ads/money?from=${PERIOD.from}&to=${PERIOD.to}`).then(r=>{TTA.money=r;TTA.merr=""}).catch(e=>{TTA.money=null;TTA.merr=e.message}).then(()=>{TTA.mkey=key;TTA.busy.m=false;ttaRedraw()});
}
function ttaMoney(){
  ttaLoadMoney();
  const M=TTA.money;
  if(TTA.merr)return ttaNote(esc(TTA.merr));
  if(!M)return ttaNote("Đang tải…");
  const thieu=(M.bcs||[]).filter(b=>!b.finance),coSo=M.rows.length||Object.keys(M.balances).length;
  const tenThieu=thieu.map(b=>esc(b.name)).join(", ");
  /* Chưa xem được gì thì hướng dẫn bật quyền; đã có số thì chỉ ghi một dòng trung tâm nào còn thiếu. */
  const huong=!thieu.length?"":coSo?`<p class="tta-note">Không xem được tiền của Business Center: ${tenThieu} (chưa bật quyền tài chính).</p>`:`<section class="card"><p><b>Chưa có quyền tài chính ở Business Center: ${tenThieu}.</b> TikTok chỉ cho xem giao dịch và số dư khi tài khoản đã cấp quyền cho web có quyền tài chính.</p><ol><li>Mở business.tiktok.com, chọn đúng Business Center</li><li>Vào Thành viên (Members), chọn tài khoản đã dùng để cấp quyền cho web</li><li>Bật vai trò tài chính: <b>Finance analyst</b> (chỉ xem)</li><li>Quay lại đây bấm <b>Kéo số ngay</b></li></ol><p style="text-align:right"><button class="btn sm pri" data-tta="sync">Kéo số ngay</button></p></section>`;
  if(!coSo)return huong||ttaNote("Chưa có giao dịch nào trong kỳ đang chọn.");
  const {cong,tru}=ttaTx(M),costs=M.costs||[];
  /* Chỉ liệt kê tài khoản đang gắn shop, và tài khoản khác nếu trong kỳ thật sự có tiền ra vào. */
  const gan=ttaAccs(M.stores),accs=[...new Set([...gan,...M.rows.map(r=>r.acc),...costs.map(c=>c.acc)])].filter(a=>a&&(TTA.shop?gan.has(a):gan.has(a)||M.rows.some(r=>r.acc===a)||costs.some(c=>c.acc===a)));
  const cx=l=>l.reduce((x,r)=>x+Math.abs(r.amount),0),tong=(l,types)=>cx(l.filter(r=>types.includes(r.type))),NAP=["ADD_BALANCE","BILL_PAYMENT","INCREASE_BALANCE"];
  const chon=TTA.acc?[TTA.acc]:accs,L=cong.concat(tru);
  /* Nhiều tài khoản dùng chung một ví thì số dư chỉ cộng một lần. */
  const vi=new Map();for(const a of chon){const b=M.balances[a];if(b)vi.set(b.shared||a,b.balance)}const du=[...vi.values()].reduce((x,v)=>x+v,0);
  const k=`<div class="tta-ks">${ttaKpi("tien","m1","Tiền đã nạp, thanh toán",ttaD(tong(L,NAP)),"trong kỳ đang chọn")}${ttaKpi("phieu","m3","Khuyến mãi TikTok tặng",ttaD(tong(L,["PROMOTION_ISSUED"])),"trong kỳ đang chọn")}${ttaKpi("loa","m2","TikTok đã trừ tiền quảng cáo",ttaD(tong(L,["COST"])),"trong kỳ đang chọn")}${ttaKpi("pt","m4","Số dư hiện tại",ttaD(du),"ví dùng chung chỉ tính một lần")}</div>`;
  const f=`<div class="tta-f">${ttaShopSel(M.stores)}${ttaAccSel(accs.map(a=>[a,M.names[a]||(M.balances[a]||{}).name||a]))}<span style="flex:1"></span><button class="btn" data-tta="csv">Tải giao dịch (Excel)</button></div>`;
  const acc=ttaCard("Theo tài khoản quảng cáo",ttaTbl([["Tài khoản",1],["Tiền đã nạp, thanh toán"],["Khuyến mãi"],["TikTok đã trừ"],["Số dư hiện tại"]],chon.map(a=>{const l=L.filter(r=>r.acc===a);return `<tr><td class="l"><b>${ttaCut(M.names[a]||(M.balances[a]||{}).name||a)}</b></td><td>${ttaD(tong(l,NAP))}</td><td>${ttaD(tong(l,["PROMOTION_ISSUED"]))}</td><td>${ttaD(tong(l,["COST"]))}</td><td>${M.balances[a]?ttaD(M.balances[a].balance)+(M.balances[a].shared&&Object.values(M.balances).filter(b=>b.shared===M.balances[a].shared).length>1?' <span class="tta-g kb">ví chung</span>':""):"–"}</td></tr>`})));
  const tien=(r,dau)=>`<b>${dau}${ttaN(Math.abs(r.amount))}${r.currency&&r.currency!=="VND"?" "+esc(r.currency):"đ"}</b>`;
  /* Hai thẻ như trang TikTok: bấm thẻ nào xem giao dịch thẻ đó; nút thời gian đổi chung ô thời gian trên cùng. */
  const thue=TTA.gd!=="tru",l=thue?cong:tru,dau=thue?"+":"−";
  const head=[[thue?"Giờ":"Ngày",1],["Loại giao dịch",1],["Tài khoản",1],["Số tiền"]].concat(thue?[["Trong đó thuế"],["Mã giao dịch",1]]:[]);
  const rows=l.slice(0,400).map(r=>`<tr><td class="l">${esc(r.at.slice(0,16))}</td><td class="l">${esc(TTA_TX[r.type]||r.type)}</td><td class="l">${ttaCut(ttaTxName(M,r))}</td><td>${tien(r,dau)}</td>${thue?`<td>${r.tax?ttaN(r.tax):"–"}</td><td class="l">${esc(r.id)}</td>`:""}</tr>`);
  const chan=l.length?`<td class="l" colspan="3">Tổng ${l.length} giao dịch</td><td>${dau}${ttaD(cx(l))}</td>${thue?`<td>${ttaN(l.reduce((x,r)=>x+(r.tax||0),0))}</td><td></td>`:""}`:"";
  const the=(k,ten,so)=>`<button class="btn ${(k==="cong")===thue?"pri":""}" data-tta="gd" data-id="${k}">${ten} · ${so}</button>`;
  const tx=`<section class="card flush tta-card"><div class="tta-h">${the("cong","Giao dịch cộng","+"+ttaD(cx(cong)))}${the("tru","Giao dịch trừ","−"+ttaD(cx(tru)))}<span class="sp"></span><span class="hint">mục ${thue?"Transactions":"Costs"} trên TikTok${l.length>400?" · hiện 400 dòng đầu, tải Excel để lấy đủ":""}</span><button class="btn sm" data-tta="time">${ico("cal")} ${esc(pLabel())} ▾</button></div>${ttaTbl(head,rows,"Chưa có giao dịch nào trong kỳ đang chọn.","tta-10",chan)}</section>`;
  return f+k+tx+acc+huong;
}
function ttaCsv(){
  const M=TTA.money,NL=String.fromCharCode(10),q=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"',{cong,tru}=ttaTx(M);
  const txt=String.fromCharCode(65279)+["Giờ","Tài khoản","Loại","Số tiền","Trong đó thuế","Tiền tệ","Mã giao dịch"].map(q).join(",")+NL+cong.concat(tru).map(r=>[r.at,ttaTxName(M,r),TTA_TX[r.type]||r.type,TTA_TRU.includes(r.type)?-Math.abs(r.amount):r.amount,r.tax,r.currency,r.id].map(q).join(",")).join(NL);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/csv;charset=utf-8"}));a.download="giao-dich-tiktok-"+PERIOD.from+"-"+PERIOD.to+".csv";document.body.appendChild(a);a.click();a.remove();
}
/* Mục tiêu: % chi phí quảng cáo sau thuế trên doanh thu TikTok, cho cả shop và từng nhóm sản phẩm, giữ riêng theo tháng.
   Tháng lấy theo ngày cuối của ô thời gian trên cùng; tháng chưa đặt thì theo tháng trước. */
const ttaPc=v=>String(v).replace(".",",")+"%";
const ttaMonth=()=>PERIOD.to.slice(0,7);
function ttaMonthGoal(){
  const M=(TTA.data.goals||{}).months||{},k=Object.keys(M).filter(x=>x<=ttaMonth()).sort().pop();
  return k?M[k]:{total:0,g:{}};
}
function ttaJudge(x,muc){
  if(!muc)return '<span class="tta-g kb">Chưa đặt</span>';
  if(!x.spend)return "–";
  return x.revenue&&x.spend*TTA_VAT/x.revenue*100<=muc?'<span class="tta-g kg">Đạt</span>':'<span class="tta-g kr">Vượt</span>';
}
const ttaPInfo=gid=>(TTA.data.targets||[]).find(t=>t.gid===gid)||{gid,name:"",link:""};
/* Link gắn theo mã sản phẩm nên đổi tên không đổi link; đã dán link riêng thì dùng link đó. */
const ttaLink=t=>/^https?:\/\//.test(t.link)?t.link:/^\d{10,}$/.test(t.gid)?"https://shop.tiktok.com/view/product/"+t.gid+"?region=VN&locale=vi-VN":"";
/* Ô % hiện như chữ; bấm vào mới thành ô nhập. Enter hoặc bấm ra ngoài là lưu, Esc là hủy. */
function ttaPcCell(key){
  const G=ttaMonthGoal(),v=key==="total"?G.total:G.g[key],e=TTA.edit;
  if(e&&e.key===key)return `<input class="tta-in" data-ttat="${esc(key)}" value="${esc(e.v)}" inputmode="decimal">`;
  return `<button class="tta-o ${v?"":"trong"}" data-tta="o" data-id="${esc(key)}" title="Bấm để sửa">${v?ttaPc(v):"—"}</button>`;
}
function ttaSaveGoals(groups,total,pct){
  /* Lưu lần lượt để lần sau không bị lần trước ghi đè. */
  const body={month:ttaMonth(),groups,total,pct};
  TTA.data.goals={groups,months:{...((TTA.data.goals||{}).months||{}),[body.month]:{total,g:pct}}};
  TTA.savep=(TTA.savep||Promise.resolve()).then(()=>ttaPost("goals",body,"PUT")).then(r=>{TTA.data.goals=r.goals;TTA.data.goalLog=r.log;toast("Đã lưu mục tiêu")}).catch(e=>{TTA.key="";toast("Chưa lưu được: "+e.message)});
}
function ttaTargets(){
  const D=TTA.data,groups=(D.goals||{}).groups||[],open=TTA.open||(TTA.open={});
  const shop=L=>L.filter(x=>!TTA.shop||x.store_id===TTA.shop);
  const P=Object.fromEntries(ttaGroup(shop(D.products),"item_group_id").map(p=>[p.item_group_id,p]));
  const zero={spend:0,revenue:0,orders:0,impressions:0,clicks:0},C=ttaSum(shop(D.campaigns)),G=ttaMonthGoal();
  const so=x=>`<td>${ttaPct(x.spend*TTA_VAT,x.revenue)}</td><td>${ttaD(x.spend*TTA_VAT)}</td><td>${ttaD(x.revenue)}</td>`;
  const sp=gid=>{const t=ttaPInfo(gid),u=ttaLink(t),x=P[gid]||zero;return `<tr class="tta-con"><td class="l">${ttaCut(ttaPName(gid),"t")} <button class="tta-cp" data-tta="spname" data-id="${esc(gid)}" title="Đổi tên, thêm link" aria-label="Đổi tên, thêm link">✎</button>${u?` <a class="tta-link" href="${esc(u).replace(/"/g,"&quot;")}" target="_blank" rel="noopener">Link</a>`:""}</td><td></td>${so(x)}<td></td></tr>`};
  const dong=(id,ten,n,sua)=>`<button class="tta-mo" data-tta="mo" data-id="${esc(id)}">${open[id]?"▾":"▸"} <b>${esc(ten)}</b> <span class="hint">(${n} link)</span></button>${sua||""}`;
  const rows=[];
  for(const g of groups){
    const x=ttaSum(g.gids.map(id=>P[id]||zero));
    rows.push(`<tr><td class="l">${dong(g.id,g.name,g.gids.length,` <button class="tta-cp" data-tta="nhom" data-id="${esc(g.id)}" title="Sửa nhóm" aria-label="Sửa nhóm">✎</button>`)}</td><td>${ttaPcCell(g.id)}</td>${so(x)}<td class="l">${ttaJudge(x,G.g[g.id])}</td></tr>`);
    if(open[g.id])rows.push(...g.gids.map(sp),`<tr class="tta-con"><td class="l" colspan="6"><button class="tta-cp" data-tta="nhom" data-id="${esc(g.id)}">+ Thêm link vào nhóm</button></td></tr>`);
  }
  const trong=new Set(groups.flatMap(g=>g.gids)),le=Object.keys(P).filter(id=>!trong.has(id)&&P[id].spend).sort((a,b)=>P[b].spend-P[a].spend);
  if(le.length){
    rows.push(`<tr><td class="l">${dong("_le","Chưa vào nhóm",le.length)}</td><td></td>${so(ttaSum(le.map(id=>P[id])))}<td></td></tr>`);
    if(open._le)rows.push(...le.map(sp));
  }
  const thang=ttaMonth().slice(5)+"/"+ttaMonth().slice(0,4);
  const tong=`<div class="tta-tong"><span>Tất cả sản phẩm, tối đa</span><span class="tta-mt">${ttaPcCell("total")}</span><span>Thực tế <b>${ttaPct(C.spend*TTA_VAT,C.revenue)}</b></span>${ttaJudge(C,G.total)}</div>`;
  return `<div class="tta-f">${ttaShopSel(D.stores)}<span style="flex:1"></span><button class="btn" data-tta="ls">Lịch sử thay đổi</button> <button class="btn pri" data-tta="nhom" data-id="">+ Thêm nhóm</button></div>`+ttaCard("Mục tiêu chi phí quảng cáo tháng "+thang,tong+ttaTbl([["Nhóm / sản phẩm",1],["Mục tiêu %"],["Thực tế %"],["Chi QC sau thuế"],["Doanh thu"],["Đánh giá",1]],rows,"Chưa có nhóm nào. Bấm + Thêm nhóm.","tta-mt")+`<p class="tta-note">% chi phí = chi quảng cáo sau thuế ÷ doanh thu TikTok báo, tính trong khoảng thời gian chọn ở trên cùng. Bấm vào ô % để đặt, Enter là lưu.</p>`,`<button class="btn sm" data-tta="time">${ico("cal")} ${esc(pLabel())} ▾</button>`);
}
function ttaLog(){
  const rows=(TTA.data.goalLog||[]).map(l=>`<tr><td class="l">${ttaTime(l.at)}</td><td class="l">${ttaCut(l.what,"t")}</td><td>${esc(l.from)}</td><td><b>${esc(l.to)}</b></td></tr>`);
  return ttaTbl([["Lúc",1],["Thay đổi",1],["Trước"],["Sau"]],rows,"Chưa có lần đổi nào được ghi.","tta-10 tta-ls");
}
/* Khung thêm / sửa nhóm: tích sản phẩm hoặc dán link. Một link chỉ ở một nhóm. */
function ttaGroupModal(id){
  const D=TTA.data,groups=(D.goals||{}).groups||[],g=groups.find(x=>x.id===id)||{id:"",name:"",gids:[]};
  const spend={};for(const p of D.products)spend[p.item_group_id]=(spend[p.item_group_id]||0)+p.spend;
  const ids=[...new Set([...g.gids,...Object.keys(spend),...Object.keys(D.productNames||{})])].sort((a,b)=>g.gids.includes(b)-g.gids.includes(a)||(spend[b]||0)-(spend[a]||0));
  const o=ids.map(gid=>{const khac=groups.find(x=>x.id!==g.id&&x.gids.includes(gid));return `<label class="tta-chon"><input type="checkbox" name="tta-sp" value="${esc(gid)}" ${g.gids.includes(gid)?"checked":""}> <span>${ttaCut(ttaPName(gid),"t")}</span>${khac?`<small>đang ở ${esc(khac.name)}</small>`:""}</label>`}).join("");
  crmModal(g.id?"Sửa nhóm sản phẩm":"Thêm nhóm sản phẩm",`<p><input id="tta-gn" placeholder="Tên nhóm, ví dụ Tinh dầu giặt sấy" value="${esc(g.name).replace(/"/g,"&quot;")}" style="width:100%"></p><div class="tta-dsc">${o}</div><p><input id="tta-gl" placeholder="Hoặc dán link sản phẩm vào đây" style="width:100%"></p><p style="display:flex;gap:8px">${g.id?`<button class="btn" data-tta="xoanhom" data-id="${esc(g.id)}">Xóa nhóm</button>`:""}<span style="flex:1"></span><button class="btn pri" data-tta="luunhom" data-id="${esc(g.id)}">Lưu nhóm</button></p>`,true);
}
function ttaSaveGroup(id,name,gids){
  const G=ttaMonthGoal(),old=(TTA.data.goals||{}).groups||[],g={id:id||"g"+Date.now().toString(36),name,gids},set=new Set(gids);
  const khac=old.map(x=>x.id===g.id?g:{...x,gids:x.gids.filter(i=>!set.has(i))});
  TTA.open=TTA.open||{};TTA.open[g.id]=true;
  ttaSaveGoals(id?khac:khac.concat(g),G.total,{...G.g});
}
const ttaPullBtn=()=>`<button class="btn sm pri" data-tta="sync" style="margin-right:6px" ${TTA.pulling?"disabled":""}>${TTA.pulling?"Đang kéo…":"Kéo số"}</button>`;
function ttaConns(){
  const s=TTA.s;if(!s)return ttaNote("Đang tải…");
  const st=s.status||{},adv=st.advertisers||[],off=new Set(s.off||[]),stores=st.stores||[];
  /* Chỉ hiện shop và tài khoản quảng cáo đang gắn với shop đó. */
  const gan=new Set(),rows=[],daAn=[],hien=stores.filter(x=>(x.accs||[x.advertiser_id]).some(id=>!off.has(id)));
  for(const shop of stores)for(const id of shop.accs||[shop.advertiser_id]){
    gan.add(id);
    if(off.has(id)){daAn.push(`${esc(shop.name)} <button class="tta-cp" data-tta="show" data-id="${esc(id)}">Hiện lại</button>`);continue}
    if(TTA.shop&&shop.id!==TTA.shop)continue;
    const a=adv.find(x=>x.id===id)||{id,name:id},c=s.conns.find(x=>x.id===a.conn)||{days_left:0,id:""};
    const moi=String(c.connected_at||"")>String(st.last_try||"");
    rows.push(`<tr><td class="l"><b>${esc(shop.name)}</b></td><td class="l"><b>${esc(a.name)}</b></td><td class="l">${esc(id)}</td><td class="l">${esc(a.currency||"–")}</td><td>${Math.max(0,c.days_left)} ngày</td><td class="l">${moi?(TTA.pulling?"Đang kéo số…":"Chưa kéo số"):ttaTime(st.last_try)}</td><td class="l"><label class="tta-ck"><input type="checkbox" data-ttatr="${esc(id)}" checked> Theo dõi</label></td><td class="l">${moi?ttaPullBtn():""}<button class="btn sm" data-tta="add" data-id="${esc(c.id)}">Cấp quyền lại</button></td></tr>`);
  }
  const an=adv.filter(a=>!gan.has(a.id)).length;
  const cho=s.conns.filter(c=>!adv.some(a=>a.conn===c.id)).map(c=>`<tr><td class="l" colspan="7">Đã cấp quyền ${ttaTime(c.connected_at)}, ${TTA.pulling?"đang kéo số, giữ nguyên trang…":"chưa kéo số"}</td><td class="l">${ttaPullBtn()}<button class="btn sm" data-tta="add" data-id="${esc(c.id)}">Cấp quyền lại</button></td></tr>`);
  return ttaWarn()+`<div class="tta-f">${ttaShopSel(hien)}</div>`+ttaCard("Shop và tài khoản quảng cáo đang gắn",ttaTbl([["Shop",1],["Tài khoản quảng cáo",1],["ID tài khoản",1],["Tiền tệ",1],["Quyền còn"],["Kéo số gần nhất",1],["Theo dõi",1],["",1]],rows.concat(cho),"Chưa kết nối. Bấm + Thêm shop / tài khoản."),(s.connected?'<button class="btn sm" data-tta="sync">Kéo số ngay</button>':"")+'<button class="btn sm pri" data-tta="add">+ Thêm shop / tài khoản</button>').replace("</section>",(daAn.length?`<p class="tta-note">Đã ẩn: ${daAn.join(" · ")}</p>`:"")+(an?`<p class="tta-note">${an} tài khoản quảng cáo không gắn shop nào nên không hiện.</p>`:"")+"</section>")+(st.error?ttaNote(`<b class="tta-dn">Lần kéo gần nhất có lỗi:</b> ${esc(st.error)}`):"")+'<p class="hint">Web chỉ đọc số, không tạo, sửa hay dừng quảng cáo. Quyền TikTok hết hạn sau 30 ngày.</p>';
}
const TTA_PAGES={
  tta_tq:["Tổng quan TikTok Ads",ttaOverview],
  tta_vd:["Video cắn GMV",ttaVideos],
  tta_gd:["Giao dịch thanh toán TikTok",ttaMoney],
  tta_mt:["Mục tiêu chi phí",ttaTargets],
  tta_kn:["Shop và tài khoản quảng cáo",ttaConns]};
for(const id of TTA_IDS)PAGES[id]=m=>{
  const [title,view]=TTA_PAGES[id];
  ttaLoad();
  if(id!=="tta_mt")TTA.edit=null;
  const sub=TTA.data&&TTA.data.last_try?"Số kéo lúc "+ttaTime(TTA.data.last_try)+" · tính tới hết hôm trước":"Số kéo lúc 7 giờ sáng hằng ngày";
  const body=id==="tta_gd"||id==="tta_kn"?view():TTA.err?ttaNote(esc(TTA.err)):!TTA.data?ttaNote("Đang tải…"):(!TTA.data.last_try&&id!=="tta_mt"?ttaNote("Chưa có số TikTok Ads."+(ttaCeo(ME)?" "+ttaAddBtn():"")):view());
  m.innerHTML=H(title,sub)+body;
};
window.NO_PP=window.NO_PP||new Set();["tta_kn"].forEach(k=>window.NO_PP.add(k));
PAGE_SETS.push({n:"Vận hành TikTok Shop",ids:TTA_IDS,labels:["Tổng quan Ads","Video cắn GMV","Giao dịch thanh toán","Mục tiêu chi phí","Shop & tài khoản QC"],acc:true,noBar:true});
{const mk=MODULES.find(x=>x.k==="mkt");
  if(mk){const g0=mk.groups;mk.groups=function(){
    const r=g0.apply(this,arguments)||[];if(r.some(g=>g[1].some(i=>i[0]==="tta_vd")))return r;
    const g=["",[MI("tta_tq","Tổng quan Ads",ttaCeo),MI("tta_vd","Video cắn GMV",u=>ttaCeo(u)||ttaLead(u)),MI("tta_gd","Giao dịch thanh toán",ttaCeo),MI("tta_mt","Mục tiêu chi phí",ttaCeo),MI("tta_kn","Shop & tài khoản QC",ttaCeo)]];
    const j=r.findIndex(x=>x[1].some(i=>i[0]==="dg_tq"));r.splice(j<0?r.length:j,0,g);return r}}}

function ttaConnectModal(replace){
  crmModal(replace?"Cấp quyền lại TikTok":"Thêm shop, tài khoản quảng cáo",`<ol><li>Bấm nút dưới, web mở trang của TikTok</li><li>Đăng nhập tài khoản TikTok đang quản lý shop và tài khoản quảng cáo đó</li><li>Bấm Cho phép, web tự quay về và kéo số</li></ol><p style="text-align:right"><button class="btn pri" data-tta="connect" data-id="${esc(replace||"")}">Mở trang TikTok</button></p>`);
}
function ttaRowMenu(b,key){
  document.querySelector(".tta-menu")?.remove();
  const r=b.getBoundingClientRect(),m=document.createElement("div");m.className="tta-menu";
  const item=(st,t,s)=>`<button data-tta="mark" data-id="${esc(key)}" data-st="${st}"><b>${t}</b><small>${s}</small></button>`;
  m.innerHTML=((TTA.adv||{})[key]?`<p class="tta-loi">${esc(TTA.adv[key])}</p>`:"")+item("Đã làm","Đã làm","Đã chỉnh trên TikTok theo đề xuất")+item("Bỏ qua","Bỏ qua","Không làm theo đề xuất này")+((TTA.data.done||{})[key]?item("","Hoàn tác","Đưa về chưa xử lý"):"");
  document.body.appendChild(m);
  m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8)+"px";m.style.left=Math.max(8,r.right-m.offsetWidth)+"px";
}
const ttaPost=(path,data,method)=>svApi("/api/hub/tiktok-ads/"+path,{method:method||"POST",body:JSON.stringify(data||{})});
document.addEventListener("click",async e=>{
  const b=e.target&&e.target.closest&&e.target.closest("[data-tta]");
  if(!b||b.dataset.tta!=="more")document.querySelector(".tta-menu")?.remove();
  if(!b)return;
  const a=b.dataset.tta,id=b.dataset.id;
  try{
    if(a==="add")ttaConnectModal(id);
    else if(a==="connect"){b.disabled=true;const r=await ttaPost("connect",{replace:id});if(r.url){location.href=r.url;return}b.disabled=false;toast(r.error||"Chưa kết nối được")}
    else if(a==="sync"){b.disabled=true;toast("Đang kéo số, chờ một lát…");TTA.pulling=true;renderMain();const r=await ttaPost("sync",{days:(TTA.s.conns||[]).some(c=>c.connected_at>String((TTA.s.status||{}).last_try||""))?30:8}).finally(()=>{TTA.pulling=false;renderMain()});toast(r.status&&!r.status.error?`Đã kéo ${r.status.rows} dòng số`:"Kéo số có lỗi, xem ở cuối trang");ttaReload()}
    else if(a==="go"){PAGE=id;render()}
    else if(a==="top10")crmModal("Top 10 sản phẩm bán chạy",ttaTop(ttaGroup(ttaFilter(TTA.data.products),"item_group_id"),10),true);
    else if(a==="csv")ttaCsv();
    else if(a==="copy"){await navigator.clipboard.writeText(id);toast("Đã copy link video")}
    else if(a==="type"){TTA.type=id;renderMain()}
    else if(a==="gd"){TTA.gd=id;renderMain()}
    else if(a==="o"){const G=ttaMonthGoal(),v=id==="total"?G.total:G.g[id];TTA.edit={key:id,v:v?String(v).replace(".",","):""};const td=b.parentNode;td.innerHTML=ttaPcCell(id);const el=td.querySelector("input");el.focus();el.select()}
    else if(a==="mo"){TTA.open[id]=!TTA.open[id];renderMain()}
    else if(a==="nhom")ttaGroupModal(id);
    else if(a==="luunhom"){const name=document.querySelector("#tta-gn").value.trim();if(!name){toast("Nhập tên nhóm");return}
      const gids=[...document.querySelectorAll('input[name="tta-sp"]:checked')].map(x=>x.value).concat(document.querySelector("#tta-gl").value.match(/\d{12,}/g)||[]);
      closeCM();ttaSaveGroup(id,name,[...new Set(gids)]);renderMain()}
    else if(a==="xoanhom"){const G=ttaMonthGoal(),pct={...G.g};delete pct[id];closeCM();ttaSaveGoals(TTA.data.goals.groups.filter(x=>x.id!==id),G.total,pct);renderMain()}
    else if(a==="spname"){const t=ttaPInfo(id),q=v=>esc(v).replace(/"/g,"&quot;");crmModal("Tên và link sản phẩm",`<p><input id="tta-tn" value="${q(t.name)}" placeholder="${q(ttaPName(id))}" style="width:100%"></p><p><input id="tta-tl" value="${q(t.link)}" placeholder="Dán link riêng nếu có" style="width:100%"></p><p style="text-align:right"><button class="btn pri" data-tta="luusp" data-id="${esc(id)}">Lưu</button></p>`)}
    else if(a==="luusp"){const t={gid:id,name:document.querySelector("#tta-tn").value.trim(),link:document.querySelector("#tta-tl").value.trim()};
      const r=await ttaPost("targets",{targets:(TTA.data.targets||[]).filter(x=>x.gid!==id).concat(t.name||t.link?t:[])},"PUT");TTA.data.targets=r.targets;if(t.name)TTA.data.productNames[id]=t.name;else TTA.key="";closeCM();renderMain()}
    else if(a==="ls")crmModal("Lịch sử thay đổi mục tiêu",ttaLog(),true);
    else if(a==="vthem"){TTA.vthem=!TTA.vthem;renderMain()}
    else if(a==="show"){const r=await ttaPost("track",{advertiser_id:id,on:true});TTA.s.off=r.off;TTA.key="";TTA.mkey="";toast("Đã hiện lại, số có từ lần kéo tới");renderMain()}
    else if(a==="time"){e.stopPropagation();drpOpen(b,{from:PERIOD.from,to:PERIOD.to,preset:PERIOD.k},PP_PRESETS.map(k=>[k,presetRange(k).label,()=>presetRange(k)]),r=>setPeriod(r.preset&&PP_PRESETS.includes(r.preset)?presetRange(r.preset):{k:"c",from:r.from,to:r.to,label:"Tùy chọn"}))}
    else if(a==="more")ttaRowMenu(b,id);
    else if(a==="mark"){await ttaPost("done",{key:id,st:b.dataset.st});const d=TTA.data.done||(TTA.data.done={});if(b.dataset.st)d[id]={st:b.dataset.st,at:new Date().toISOString()};else delete d[id];renderMain()}
  }catch(err){b.disabled=false;toast(err.message)}
});
/* Giữ chữ đang gõ trong ô %: web có vẽ lại thì không mất. */
document.addEventListener("input",e=>{const t=e.target,k=t&&t.dataset&&t.dataset.ttat;if(k&&TTA.edit&&TTA.edit.key===k)TTA.edit.v=t.value});
/* Chỉ thay đúng ô vừa sửa; xong mới vẽ lại phần đánh giá. */
document.addEventListener("focusout",e=>{
  const t=e.target,k=t&&t.dataset&&t.dataset.ttat;if(!k||!TTA.edit||TTA.edit.key!==k)return;
  const v=Math.max(0,parseFloat(String(TTA.edit.v).replace(",","."))||0),G=ttaMonthGoal(),cu=(k==="total"?G.total:G.g[k])||0;
  TTA.edit=null;
  if(v===cu){t.closest("td,span").innerHTML=ttaPcCell(k);return}
  const pct={...G.g};if(k!=="total"){if(v)pct[k]=v;else delete pct[k]}
  ttaSaveGoals((TTA.data.goals||{}).groups||[],k==="total"?v:G.total,pct);
  setTimeout(renderMain,0);
});
document.addEventListener("keydown",e=>{
  const t=e.target,k=t&&t.dataset&&t.dataset.ttat;if(!k||!TTA.edit||(e.key!=="Enter"&&e.key!=="Escape"))return;
  e.preventDefault();
  if(e.key==="Escape"){const G=ttaMonthGoal(),v=k==="total"?G.total:G.g[k];TTA.edit.v=v?String(v):""}
  t.blur();
});
document.addEventListener("change",async e=>{
  const x=e.target&&e.target.dataset;if(!x)return;
  if(x.ttaf){TTA[x.ttaf]=e.target.value;if(x.ttaf==="shop")TTA.acc="";renderMain()}
  else if(x.ttatr){try{const r=await ttaPost("track",{advertiser_id:x.ttatr,on:e.target.checked});TTA.s.off=r.off;TTA.key="";TTA.mkey="";TTA.shop="";TTA.acc="";toast(e.target.checked?"Đã bật theo dõi, số có từ lần kéo tới":"Đã tắt theo dõi");renderMain()}catch(err){toast(err.message)}}
});
/* TikTok trả về /hub/?ttads=ok (hoặc câu báo lỗi): mở trang kết nối và báo. */
{const q=new URLSearchParams(location.search),r=q.get("ttads");
  if(r){q.delete("ttads");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash);
    setTimeout(()=>{if(typeof ME!=="undefined"&&ME){MOD="mkt";PAGE="tta_kn";render()}if(r!=="ok"){toast("Chưa kết nối được TikTok Ads: "+r);return}
      toast("Đã kết nối TikTok Ads. Đang kéo 30 ngày, giữ nguyên trang vài phút…");
      TTA.pulling=true;renderMain();
      ttaPost("sync",{days:30}).finally(()=>{TTA.pulling=false}).then(x=>{toast(x.status&&!x.status.error?"Đã kéo xong số TikTok Ads":"Kéo số có lỗi, xem ở cuối trang");ttaReload()}).catch(e=>{toast("Chưa kéo được số: "+e.message);renderMain()})},3000)}}
{const st=document.createElement("style");st.textContent=`
.tta-card{margin-bottom:14px;padding:0;overflow:hidden}.tta-h{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 16px}.tta-h h2{margin:0;font-size:15.5px}.tta-h .sp{flex:1}
.tta-f{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}.tta-f select{width:auto;flex:0 1 280px;min-width:0;margin:0}.tta-f select.tta-tk{flex:0 1 auto}
.tta-sc{overflow-x:auto}.tta-t{width:100%;border-collapse:collapse}.tta-t th{background:#f6f7fb;color:var(--muted,#6b7590);font-weight:600;font-size:12.5px;text-align:right;padding:8px 12px;vertical-align:bottom}
.tta-t td{padding:6px 12px;border-bottom:1px solid #eef0f6;text-align:right;white-space:nowrap;font-size:13.5px}.tta-t .l{text-align:left}.tta-t td.wr{white-space:normal;min-width:220px}
.tta-sc.tta-10{max-height:372px;overflow:auto}.tta-10 th{position:sticky;top:0;z-index:1}.tta-t tfoot td{position:sticky;bottom:0;background:#eef0ff;font-weight:700;border:0;padding-top:9px;padding-bottom:9px}
.tta-sc.tta-5{max-height:226px;overflow:auto}.tta-5 th{position:sticky;top:0;z-index:1}.tta-5 td{height:37px;padding-top:0;padding-bottom:0}
.tta-5 .tta-t th,.tta-5 .tta-t td{padding-left:6px;padding-right:6px;font-size:12.5px}.tta-5 .tta-cut.s{max-width:150px}.tta-5 td.ten{text-align:left}.tta-cd .tta-t th,.tta-cd .tta-t td{padding-left:4px;padding-right:4px;font-size:12px}.tta-cd .tta-t th:first-child,.tta-cd .tta-t td:first-child{padding-left:12px;text-align:left}.tta-cd .tta-cut.s{max-width:115px}.tta-5 .tta-g{padding:2px 8px;font-size:11.5px}
.tta-t label.tta-ck{display:inline-flex;gap:6px;align-items:center;margin:0}.tta-t label.tta-ck input{width:auto;margin:0}
.tta-vd .tta-t th,.tta-vd .tta-t td{padding:7px 6px;font-size:13px;white-space:nowrap}.tta-vd .tta-cut.v{max-width:200px}.tta-vd .tta-cut.w{max-width:100px}.tta-vd .tta-cut.p{max-width:140px}.tta-vd .tta-g{padding:1px 7px;font-size:11px}.tta-vd .tta-vl{font-weight:600;text-decoration:none}.tta-vd .tta-cp{text-decoration:none;font-size:14px}
.tta-mt .tta-t th,.tta-mt .tta-t td{padding:5px 8px;white-space:nowrap;font-size:13px}.tta-mt .tta-t th:first-child,.tta-mt .tta-t td:first-child{width:100%;padding-left:16px}.tta-mt .tta-cut.t{max-width:390px}.tta-mt a.tta-link{color:#1a63d8;font-weight:600;text-decoration:none}.tta-mt a.tta-link:hover{text-decoration:underline}.tta-ls .tta-t td,.tta-ls .tta-t th{white-space:nowrap;font-size:13px}.tta-tong{display:flex;gap:18px;align-items:center;padding:8px 16px;font-size:14px}.tta-tong .tta-mt{display:inline-block}.tta-mo{border:0;background:none;padding:0;cursor:pointer;font:inherit;color:inherit}.tta-mt tr.tta-con td{background:#fafaff;color:#555}.tta-mt tr.tta-con td:first-child{padding-left:36px}.tta-dsc label.tta-chon{display:flex;flex-direction:row;justify-content:flex-start;gap:8px;align-items:center;padding:4px 0;margin:0}.tta-dsc label.tta-chon input{width:16px;height:16px;flex:none;margin:0}.tta-dsc .tta-chon .tta-cut{max-width:680px!important}.tta-chon small{color:#999;white-space:nowrap}.tta-dsc{max-height:300px;overflow:auto;border:1px solid #eee;border-radius:8px;padding:4px 10px}.tta-cd .tta-t th,.tta-cd .tta-t td{padding-left:3px;padding-right:3px;font-size:12px;white-space:nowrap}.tta-cd .tta-t td:first-child,.tta-cd .tta-t th:first-child{padding-left:10px}.tta-cd .tta-cut.s{max-width:140px}.tta-cd .tta-g{padding-left:6px;padding-right:6px;font-size:11.5px}.tta-top .tta-t th,.tta-top .tta-t td{padding-left:6px;padding-right:6px;white-space:nowrap;font-size:13px}.tta-top .tta-cut{max-width:230px}.tta-ls .tta-t th:nth-child(2),.tta-ls .tta-t td:nth-child(2){width:100%}.tta-ls .tta-cut.t{max-width:390px}.tta-ls .tta-cut.u{max-width:220px}.tta-mt .tta-t input.tta-in{margin:0;padding:3px 8px;height:30px;width:72px}.tta-mt .tta-t input.tta-in.w{width:116px}.tta-mt .tta-t input.tta-in.x{width:200px}.tta-mt .tta-cp{text-decoration:none;font-size:14px}.tta-t button.tta-o{border:0;border-bottom:1px dotted transparent;border-radius:6px;background:none;box-shadow:none;font:inherit;font-weight:700;color:inherit;cursor:text;min-width:72px;height:30px;padding:0 8px;text-align:right}.tta-t button.tta-o.trong{color:#a9b0c4;font-weight:400}.tta-t button.tta-o:hover,.tta-t button.tta-o:focus-visible{background:#eef0ff;border-bottom-color:#7b83d9}
.tta-h .btn svg{width:14px;height:14px;vertical-align:-2px}
.tta-t input.tta-in{width:64px;text-align:right}.tta-t input.tta-in.w{width:112px}.tta-t input.tta-in.x{width:160px;text-align:left}
.tta-nm{display:flex;gap:10px;align-items:center}.tta-n{width:22px;height:22px;border-radius:6px;font-size:12px;background:#eef0ff;color:#4b54d1;display:grid;place-items:center;font-weight:700;flex:none}
.tta-th{width:28px;height:36px;text-decoration:none;border-radius:7px;background:linear-gradient(160deg,#c9d2ff,#f3c9e2);flex:none;display:grid;place-items:center;color:#fff;font-size:12px}
.tta-g{display:inline-block;border-radius:20px;padding:3px 10px;font-size:12px;font-weight:600}.tta-g.kg{background:#e3f6ec;color:#12805c}.tta-g.kr{background:#fdeaea;color:#c0262d}.tta-g.ka{background:#fff3da;color:#99650a}.tta-g.kb{background:#e8ecff;color:#3b45b8}
.tta-ks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
.tta-k{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #e8ebf5;border-radius:14px;padding:10px 12px;min-width:0}
.tta-i{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;flex:none}.tta-i svg{width:18px;height:18px}
.tta-i.m1{background:#e3f6ec;color:#12805c}.tta-i.m2{background:#fde8f0;color:#d02f6f}.tta-i.m3{background:#ece9ff;color:#5b4bd1}.tta-i.m4{background:#fff1dc;color:#b86e00}.tta-i.m5{background:#ffe9e0;color:#cc5222}.tta-i.m6{background:#e3f0ff;color:#2463c5}
.tta-b{min-width:0}.tta-l{font-size:12px;color:#6b7590;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tta-v{font-size:18px;font-weight:700;line-height:24px;white-space:nowrap}
.tta-s{font-size:11.5px;color:#6b7590;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tta-s b{display:inline;margin:0;padding:0;border:0;background:none;font-size:11.5px;font-weight:600}
.tta-up{color:#12805c}.tta-dn{color:#d02f3a}.tta-warn{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.tta-menu{position:fixed;z-index:80;background:#fff;border:1px solid #e4e8f3;border-radius:12px;box-shadow:0 10px 30px #0003;padding:6px;width:250px}.tta-menu button{display:block;width:100%;border:0;background:none;text-align:left;padding:8px 10px;border-radius:8px;font:inherit;cursor:pointer}.tta-menu button:hover{background:#f1f3ff}.tta-menu small{display:block;color:#6b7590;font-size:12px}.tta-menu .tta-loi{margin:0;padding:8px 10px;font-size:13px;border-bottom:1px solid #eef0f6}.tta-nhan{font-size:12.5px;color:#6b7590;display:inline-flex;gap:6px;align-items:center}.tta-nhan .tta-cut.n{max-width:140px}.tta-cd .btn.sm{padding:1px 6px;font-size:12px}.tta-cd .tta-g{padding:1px 6px}
.tta-cut{display:inline-block;max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}.tta-cut.s{max-width:200px}#crmm .tta-cut{max-width:210px}#crmm .tta-t th,#crmm .tta-t td{padding-left:6px;padding-right:6px;font-size:12.5px}#crmm .cm-in.wide{max-width:min(1240px,96vw);width:96vw}
.tta-vt{display:flex;gap:8px;align-items:center;font-weight:600}.tta-cp{border:0;background:none;color:#4b54d1;font:inherit;font-size:12px;cursor:pointer;padding:0;text-decoration:underline}
.tta-sub{font-size:12px;color:#6b7590;font-weight:400}.tta-sub .tta-g{padding:0 7px;font-size:11px}.tta-note{margin:0;padding:8px 16px 12px;font-size:12px;color:#6b7590}
@media(max-width:1180px){.tta-ks{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:520px){.tta-ks{grid-template-columns:1fr}}`;
  document.head.appendChild(st)}
