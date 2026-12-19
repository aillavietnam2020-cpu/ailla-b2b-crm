/* Marketing › Vận hành TikTok Shop › TikTok Ads (CEO duyệt demo 07/12).
   CEO xem và thao tác cả 5 trang; Lead Content chỉ xem Video cắn GMV; đội Digital không thấy. Máy chủ chặn quyền, đây chỉ ẩn menu.
   Số kéo 7 giờ sáng, lọc theo ô thời gian thanh trên. Chi quảng cáo sau thuế = trước thuế × 1,1 (như quảng cáo Facebook). */
const TTA={s:null,at:0,data:null,key:"",busy:{},err:"",shop:"",acc:"",type:"gmvmax",draft:null,gd:"cong"};
const TTA_VAT=1.1,TTA_IDS=["tta_tq","tta_vd","tta_gd","tta_mt"]; /* 08/12: "Shop & tài khoản QC" chuyển về Quản lý Kênh & TKQC › Tài khoản quảng cáo */
const ttaCeo=u=>!!u&&u.role==="admin";
const ttaXem=u=>ttaCeo(u)||(typeof ktXem==="function"&&ktXem(u));
const ttaLead=u=>!!u&&((u.role==="lead"&&["CM","MKT",""].includes(u.phongBan||""))||(u.role==="truongphong"&&u.phongBan==="CM"));
const ttaRedraw=()=>{if((TTA_IDS.includes(PAGE)||PAGE==="kq_kenh")&&!svTyping())renderMain()};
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
  return ttaTbl([["Sản phẩm",1],["Doanh thu"],["Chi QC trước thuế"],["Chi QC sau thuế"],["Đơn"],["Chi phí mỗi đơn"],["ROI"],["% trước thuế"],["Mục tiêu"],["Đánh giá",1]],[...products].sort((a,b)=>b.revenue-a.revenue).slice(0,n).map((s,i)=>{const nh=G.find(g=>g.gids.includes(s.item_group_id)),m=nh?muc[nh.id]:0;return `<tr><td class="l"><div class="tta-nm"><span class="tta-n">${i+1}</span><b>${ttaCut(ttaPName(s.item_group_id))}</b></div></td><td><b>${ttaD(s.revenue)}</b></td><td>${ttaD(s.spend)}</td><td>${ttaD(s.spend*TTA_VAT)}</td><td>${ttaN(s.orders)}</td><td>${ttaPer(s.spend,s.orders)}</td><td><b>${ttaRoi(s.revenue,s.spend)}</b></td><td>${ttaPct(s.spend,s.revenue)}</td><td>${m?ttaPc(m):"–"}</td><td class="l">${ttaJudge(s,m)}</td></tr>`}),"","tta-top");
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
function ttaAdvice(campaigns){
  const R=TTA.data.roiTargets||{},A=[];
  for(const c of campaigns){
    const m=R[c.campaign_id];if(!m||!c.spend)continue;
    const roi=c.revenue/c.spend,ten=c.name||c.campaign_id,vi=`ROI ${ttaF(roi)}, mục tiêu ${ttaF(m)}`;
    /* Chiến dịch livestream: TikTok đặt tên có chữ LIVE, lời khuyên về video không dùng được. */
    const live=/\blive\b/i.test(ten);
    if(roi<m)A.push({o:0,m:"kr",muc:"Chưa đạt",key:"cat:"+c.campaign_id,ten,vi,ngan:live?"Xem lại live":"Thêm video",lam:live?"Xem lại phiên live: khung giờ, người dẫn, sản phẩm ghim; chưa tăng tiền":"Thêm video mới, tắt video chi cao không ra đơn, chưa tăng tiền"});
    else A.push({o:1,m:"kg",muc:"Tăng ngân sách",key:"tang:"+c.campaign_id,ten,vi,ngan:"Tăng tiền 20%",lam:"Đang đạt, có thể tăng 20% mỗi ngày"});
  }
  return A.sort((a,b)=>a.o-b.o);
}
function ttaOverview(){
  const D=TTA.data,camps=ttaFilter(D.campaigns),C=ttaSum(camps),P=D.prev?ttaSum(ttaFilter(D.prev)):null;
  const duoi=(cur,prev,f,downGood)=>{if(!P||!prev)return "chưa đủ số kỳ trước";const r=(cur-prev)/prev,up=r>=0;return `<b class="${up!==!!downGood?"tta-up":"tta-dn"}">${up?"▲":"▼"} ${Math.round(Math.abs(r)*100)}%</b> · kỳ trước ${f(prev)}`};
  const pc=x=>x.revenue?x.spend/x.revenue:0,roi=x=>x.spend?x.revenue/x.spend:0,cpo=x=>x.orders?x.spend/x.orders:0,p=P||{spend:0,revenue:0,orders:0};
  const pctF=v=>ttaF(v*100)+"%";
  const k=`<div class="tta-ks">${ttaKpi("tien","m1","Doanh thu",ttaD(C.revenue),duoi(C.revenue,p.revenue,ttaD))}${ttaKpi("loa","m2","Chi quảng cáo trước thuế",ttaD(C.spend),duoi(C.spend,p.spend,ttaD,1))}${ttaKpi("phieu","m3","Chi quảng cáo sau thuế",ttaD(C.spend*TTA_VAT),duoi(C.spend*TTA_VAT,p.spend*TTA_VAT,ttaD,1))}${ttaKpi("pt","m4","% chi phí trước thuế",ttaPct(C.spend,C.revenue),duoi(pc(C),pc(p),pctF,1))}${ttaKpi("pt","m5","% chi phí sau thuế",ttaPct(C.spend*TTA_VAT,C.revenue),duoi(pc(C)*TTA_VAT,pc(p)*TTA_VAT,pctF,1))}${ttaKpi("gio","m6","Đơn",ttaN(C.orders),duoi(C.orders,p.orders,ttaN))}${ttaKpi("the","m3","Chi phí mỗi đơn",ttaPer(C.spend,C.orders),duoi(cpo(C),cpo(p),ttaD,1))}${ttaKpi("len","m1","ROI",ttaRoi(C.revenue,C.spend),duoi(roi(C),roi(p),ttaF))}</div>`;
  const products=ttaGroup(ttaFilter(D.products),"item_group_id"),videos=ttaGroup(ttaFilter(D.videos),"video_id"),done=D.done||{};
  const A=ttaAdvice(ttaGroup(ttaFilter(D.campaigns).filter(c=>c.source==="gmvmax"),"campaign_id"));
  /* Đề xuất nằm ngay trong bảng chiến dịch (chị Hoa duyệt 08/12), không còn khung riêng. */
  TTA.adv=Object.fromEntries(A.map(a=>[a.key,a.lam]));
  const viec={};for(const a of A)viec[a.key.slice(a.key.indexOf(":")+1)]=a;
  const top=ttaCard("Top sản phẩm",ttaTop(products,5),'<button class="btn sm" data-tta="top10">Xem thêm</button>');
  return ttaWarn()+ttaFilters('<button class="btn" data-tta="go" data-id="tta_mt">Đặt mục tiêu</button>')+k+ttaCamps(camps,viec,done)+ttaNhan(videos,done)+top;
}
/* Báo cáo chiến dịch kiểu bảng so sánh Pancake (chị Hoa duyệt bản thử 08/12): các cột hở đều, bấm tiêu đề để sắp xếp. */
function ttaCamps(camps,viec,done){
  const D=TTA.data,R=D.roiTargets||{},gmv=TTA.type==="gmvmax",accName=id=>((D.advertisers||[]).find(a=>a.id===id)||{}).name||id;
  const all=camps.filter(c=>c.source===TTA.type).map(c=>{const m=gmv?R[c.campaign_id]||0:0,roi=c.spend?c.revenue/c.spend:null;return {c,m,roi,d:m&&roi!==null?roi-m:null}});
  const dat=x=>x.d===null?"":x.d>=0?"ok":"no",mau=x=>x.d===null?"":x.d>=0?"g":x.roi>=x.m*.9?"a":"d";
  const loc=gmv?TTA.dat||"":"",list=all.filter(x=>!loc||dat(x)===loc);
  const so=(t,v)=>[t,v,x=>v(x)===null?"–":t(v(x))];
  const cols=[["ten","Chiến dịch",x=>x.c.name||x.c.campaign_id],
    ["spend","Chi trước thuế",x=>x.c.spend],["sau","Chi sau thuế",x=>x.c.spend*TTA_VAT],["imp","Hiển thị",x=>x.c.impressions||null],["ctr","Tỉ lệ bấm",x=>x.c.impressions?x.c.clicks/x.c.impressions:null],["don","Đơn",x=>x.c.orders],["cvr","Tỉ lệ chốt",x=>x.c.clicks?x.c.orders/x.c.clicks:null],["dt","Doanh thu",x=>x.c.revenue],["cpo","Phí / đơn",x=>x.c.orders?x.c.spend/x.c.orders:null]]
    .concat(gmv?[["mt","ROI mục tiêu",x=>x.m||null],["roi","ROI thực tế",x=>x.roi],["chenh","Chênh",x=>x.d],["viec","Nên làm"]]:[["roi","ROI",x=>x.roi]]);
  const sk=cols.find(k=>k[0]===TTA.sc&&k[2]);
  if(sk)list.sort((a,b)=>{const p=sk[2](a),q=sk[2](b);return p===q?0:p===null?1:q===null?-1:(p>q?1:-1)*TTA.sd});
  const pc=v=>v===null?"–":ttaF(v*100)+"%",n=v=>v===null?"–":ttaN(v);
  const o={spend:x=>n(x.c.spend),sau:x=>n(x.c.spend*TTA_VAT),imp:x=>n(x.c.impressions||null),ctr:x=>ttaPct(x.c.clicks,x.c.impressions),don:x=>n(x.c.orders),cvr:x=>ttaPct(x.c.orders,x.c.clicks),
    dt:x=>`<b>${n(x.c.revenue)}</b>`,cpo:x=>x.c.orders?ttaN(x.c.spend/x.c.orders):"–",mt:x=>`<span class="mo">${x.m?ttaF(x.m):"–"}</span>`,
    roi:x=>`<b class="${mau(x)}">${x.roi===null?"–":ttaF(x.roi)}</b>`,chenh:x=>x.d===null?"–":`<span class="${mau(x)}">${x.d>=0?"▲":"▼"} ${ttaF(Math.abs(x.d))}</span>`,
    viec:x=>{const a=viec[x.c.campaign_id];if(!a)return "–";const m=done[a.key];return `<button class="tta-viec ${m?"xong":mau(x)}" data-tta="more" data-id="${esc(a.key)}" title="${esc(a.lam)}">${m?"✓ "+esc(m.st):a.ngan}</button>`}};
  const ten=x=>{const c=x.c,t=c.name||c.campaign_id,tt=(D.campStatus||{})[c.campaign_id],chu=tt?ttaState(tt).replace(/<[^>]+>/g,""):"";
    return `<td class="l" title="${esc(t+" · "+accName(c.advertiser_id)+(chu?" · "+chu:""))}"><span class="tta-ic ${chu?chu==="Đang chạy"?"chay":"dung":""}"></span><span><b>${esc(ttaCampName(t))}</b>${chu&&chu!=="Đang chạy"?`<small>${chu}</small>`:""}</span></td>`};
  const th=k=>k[2]?`<th class="${k[0]==="ten"?"l ":""}${TTA.sc===k[0]?"on":""}" data-tta="sx" data-id="${k[0]}">${k[1]} <i>${TTA.sc===k[0]?(TTA.sd<0?"↓":"↑"):"↕"}</i></th>`:`<th>${k[1]}</th>`;
  const rows=list.map(x=>`<tr>${ten(x)}${cols.slice(1).map(k=>`<td>${o[k[0]](x)}</td>`).join("")}</tr>`).join("")||'<tr><td class="l het">Chưa có số trong kỳ đang chọn.</td></tr>';
  /* Dòng tổng cộng đúng các chiến dịch đang hiện; hai tỉ lệ chỉ tính chiến dịch TikTok có trả lượt hiện. */
  const T=ttaSum(list.map(x=>x.c)),H=ttaSum(list.map(x=>x.c).filter(c=>c.impressions));
  const tong={spend:ttaN(T.spend),sau:ttaN(T.spend*TTA_VAT),imp:n(T.impressions||null),ctr:ttaPct(H.clicks,H.impressions),don:ttaN(T.orders),cvr:pc(H.clicks?H.orders/H.clicks:null),dt:ttaN(T.revenue),cpo:T.orders?ttaN(T.spend/T.orders):"–",roi:ttaRoi(T.revenue,T.spend)};
  const foot=list.length?`<tfoot><tr><td class="l">Tổng</td>${cols.slice(1).map(k=>`<td>${tong[k[0]]||""}</td>`).join("")}</tr></tfoot>`:"";
  const loai=[["","Tất cả",all.length],["no","Chưa đạt",all.filter(x=>dat(x)==="no").length],["ok","Đạt",all.filter(x=>dat(x)==="ok").length]];
  const nutLoc=gmv?loai.map(([v,t,so])=>`<button class="btn sm ${loc===v?"pri":""}" data-tta="dat" data-id="${v}">${t} ${so}</button>`).join(""):"";
  return `<section class="card flush tta-card"><div class="tta-h"><h2>Báo cáo chiến dịch</h2>${nutLoc}<span class="sp"></span><button class="btn sm ${gmv?"pri":""}" data-tta="type" data-id="gmvmax">GMV Max</button><button class="btn sm ${gmv?"":"pri"}" data-tta="type" data-id="ads">Quảng cáo thường</button></div>
  <div class="tta-pks"><table class="tta-pk" style="--n:${cols.length-1}"><thead><tr>${cols.map(th).join("")}</tr></thead><tbody>${rows}</tbody>${foot}</table></div>
  <p class="tta-note">Chấm cạnh tên: xanh là đang chạy, đỏ là dừng. Tiền tính bằng đồng.${gmv?" Màu ROI: xanh là đạt, vàng là thiếu dưới 10%, đỏ là thiếu nhiều hơn; ROI mục tiêu là số đang đặt trên TikTok. Bấm nút ở cột Nên làm để xem lời khuyên (web không tự chỉnh quảng cáo).":""} Bấm tiêu đề cột để sắp xếp. Chiến dịch livestream TikTok không trả Hiển thị, Tỉ lệ bấm.</p></section>`;
}
/* Tên TikTok tự đặt dạng "… GMV Max_Doanh thu gộp_Tên_dãy số": chỉ hiện phần tên, rê chuột thấy đủ. */
const ttaCampName=t=>{const m=/^(LIVE|Product) GMV Max_[^_]*_(.+?)(_\d{6,})?$/i.exec(t);return m?(/live/i.test(m[1])?"Live · ":"")+m[2]:t};
/* Bốn video ra doanh thu cao nhất trong kỳ, để làm thêm video cùng kiểu. */
function ttaNhan(videos,done){
  const info=TTA.data.videoInfo||{},L=videos.filter(v=>v.orders>=3&&v.spend>0&&ttaReal(v.video_id)).sort((a,b)=>b.revenue-a.revenue).slice(0,4);
  if(!L.length)return "";
  const tr=x=>x>=1e6?(x/1e6).toFixed(1).replace(".",",")+"tr":ttaN(x/1000)+"k";
  const the=L.map((v,i)=>{const id=v.video_id,x=info[id]||[],url=ttaUrl(id),ten=x[0]||"Video …"+id.slice(-6),loai=!x[2]?"":x[2]==="AFFILIATE"||x[2]==="AUTH_CODE"?"KOC":"Shop",key="nhan:"+id,m=done[key];
    return `<div class="tta-vn"><div class="tta-vn1"><a class="tta-th" href="${url}" target="_blank" rel="noopener" title="Xem trên TikTok">▶<i>${i+1}</i></a><div><a class="tta-vn-t" href="${url}" target="_blank" rel="noopener" title="${esc(ten)}">${esc(ten)}</a><div class="tta-sub">${loai?`<span class="tta-g ${loai==="KOC"?"ka":"kg"}">${loai}</span> `:""}${esc(x[1]||"")}</div></div></div>
    <div><span class="tta-vn-gmv" title="${ttaD(v.revenue)}">${tr(v.revenue)}</span> <span class="tta-sub">doanh thu</span></div>
    <div class="tta-vn3"><span>ROI<b>${ttaRoi(v.revenue,v.spend)}</b></span><span>Đơn<b>${ttaN(v.orders)}</b></span><span>CPM<b>${ttaCpm(v)}</b></span></div>
    <div class="tta-vn4"><button class="btn sm" data-tta="copy" data-id="${url}">Copy link</button><button class="btn sm" data-tta="mark" data-id="${key}" data-st="${m?"":"Đã làm"}" title="${m?"Bấm để bỏ đánh dấu":"Đã làm thêm video theo kiểu này"}">${m?"✓ Đã nhân":"Đã nhân"}</button></div></div>`}).join("");
  return ttaCard('Video nên nhân bản <span class="tta-sub">doanh thu cao nhất kỳ này</span>',`<div class="tta-vns">${the}</div>`,'<button class="btn sm" data-tta="go" data-id="tta_vd">Xem tất cả video</button>');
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
  const tx=`<section class="card flush tta-card"><div class="tta-h">${the("cong","Giao dịch cộng","+"+ttaD(cx(cong)))}${the("tru","Giao dịch trừ","−"+ttaD(cx(tru)))}<span class="sp"></span><span class="hint">mục ${thue?"Transactions":"Costs"} trên TikTok${l.length>400?" · hiện 400 dòng đầu, tải Excel để lấy đủ":""}</span></div>${ttaTbl(head,rows,"Chưa có giao dịch nào trong kỳ đang chọn.","tta-10",chan)}</section>`;
  return f+k+tx+acc+huong;
}
function ttaCsv(){
  const M=TTA.money,NL=String.fromCharCode(10),q=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"',{cong,tru}=ttaTx(M);
  const txt=String.fromCharCode(65279)+["Giờ","Tài khoản","Loại","Số tiền","Trong đó thuế","Tiền tệ","Mã giao dịch"].map(q).join(",")+NL+cong.concat(tru).map(r=>[r.at,ttaTxName(M,r),TTA_TX[r.type]||r.type,TTA_TRU.includes(r.type)?-Math.abs(r.amount):r.amount,r.tax,r.currency,r.id].map(q).join(",")).join(NL);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/csv;charset=utf-8"}));a.download="giao-dich-tiktok-"+PERIOD.from+"-"+PERIOD.to+".csv";document.body.appendChild(a);a.click();a.remove();
}
/* Mục tiêu: % chi phí quảng cáo TRƯỚC thuế (CEO 08/12) trên doanh thu TikTok, cho cả shop và từng nhóm sản phẩm, giữ riêng theo tháng.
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
  return x.revenue&&x.spend/x.revenue*100<=muc?'<span class="tta-g kg">Đạt</span>':'<span class="tta-g kr">Vượt</span>';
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
  const so=x=>`<td>${ttaPct(x.spend,x.revenue)}</td><td>${ttaD(x.spend)}</td><td>${ttaD(x.revenue)}</td>`;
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
  /* Trần cả shop chỉ xem ở đây; nhập ở một chỗ: Tổng quan vận hành → Đặt mục tiêu tháng (CEO 08/12). */
  const tran=typeof adsTranKenh==="function"?+(adsTranKenh("tts",ttaMonth())*100).toFixed(2):G.total;
  const tong=`<div class="tta-tong"><span>Tất cả sản phẩm, tối đa (trước thuế)</span><b>${tran?ttaPc(tran):"–"}</b><span class="tta-sub">đặt ở Đặt mục tiêu tháng</span><span>Thực tế <b>${ttaPct(C.spend,C.revenue)}</b></span>${ttaJudge(C,tran)}</div>`;
  return `<div class="tta-f">${ttaShopSel(D.stores)}<span style="flex:1"></span><button class="btn" data-tta="ls">Lịch sử thay đổi</button> <button class="btn pri" data-tta="nhom" data-id="">+ Thêm nhóm</button></div>`+ttaCard("Mục tiêu chi phí quảng cáo tháng "+thang,tong+ttaTbl([["Nhóm / sản phẩm",1],["Mục tiêu %"],["Thực tế %"],["Chi QC trước thuế"],["Doanh thu"],["Đánh giá",1]],rows,"Chưa có nhóm nào. Bấm + Thêm nhóm.","tta-mt")+`<p class="tta-note">% chi phí = chi quảng cáo trước thuế ÷ doanh thu TikTok báo, tính trong khoảng thời gian chọn ở trên cùng. Bấm vào ô % để đặt, Enter là lưu.</p>`,"");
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
/* TKQC TikTok đang gắn shop và đang theo dõi (đếm cho nút lọc ở Quản lý Kênh & TKQC) */
const ttaAccIds=()=>{const s=TTA.s||{},off=new Set(s.off||[]);return ((s.status||{}).stores||[]).flatMap(x=>x.accs||[x.advertiser_id]).filter(id=>!off.has(id))};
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
    rows.push(`<tr><td class="l"><b>${esc(shop.name)}</b></td><td class="l"><b>${esc(a.name)}</b></td><td class="l">${kqO("tt",id,a.name)}</td><td class="l">${kqNgay(kqTu("tt",id))}</td><td class="l">${esc(id)}</td><td class="l">${esc(a.currency||"–")}</td><td>${Math.max(0,c.days_left)} ngày</td><td class="l">${moi?(TTA.pulling?"Đang kéo số…":"Chưa kéo số"):ttaTime(st.last_try)}</td><td class="l"><label class="tta-ck"><input type="checkbox" data-ttatr="${esc(id)}" checked> Theo dõi</label></td><td class="l">${moi?ttaPullBtn():""}${kqLsBtn("tt",id,a.name)} <button class="btn sm" data-tta="add" data-id="${esc(c.id)}">Cấp quyền lại</button></td></tr>`);
  }
  const an=adv.filter(a=>!gan.has(a.id)).length;
  const cho=s.conns.filter(c=>!adv.some(a=>a.conn===c.id)).map(c=>`<tr><td class="l" colspan="9">Đã cấp quyền ${ttaTime(c.connected_at)}, ${TTA.pulling?"đang kéo số, giữ nguyên trang…":"chưa kéo số"}</td><td class="l">${ttaPullBtn()}<button class="btn sm" data-tta="add" data-id="${esc(c.id)}">Cấp quyền lại</button></td></tr>`);
  return ttaWarn()+`<div class="tta-f">${ttaShopSel(hien)}</div>`+ttaCard("Shop và tài khoản quảng cáo đang gắn",ttaTbl([["Shop",1],["Tài khoản quảng cáo",1],["Người quản lý",1],["Tiếp nhận từ",1],["ID tài khoản",1],["Tiền tệ",1],["Quyền còn"],["Kéo số gần nhất",1],["Theo dõi",1],["",1]],rows.concat(cho),"Chưa kết nối. Bấm + Thêm shop / tài khoản."),(s.connected?'<button class="btn sm" data-tta="sync">Kéo số ngay</button>':"")+'<button class="btn sm pri" data-tta="add">+ Thêm shop / tài khoản</button>').replace("</section>",(daAn.length?`<p class="tta-note">Đã ẩn: ${daAn.join(" · ")}</p>`:"")+(an?`<p class="tta-note">${an} tài khoản quảng cáo không gắn shop nào nên không hiện.</p>`:"")+"</section>")+(st.error?ttaNote(`<b class="tta-dn">Lần kéo gần nhất có lỗi:</b> ${esc(st.error)}`):"")+'<p class="hint">Web chỉ đọc số, không tạo, sửa hay dừng quảng cáo. Quyền TikTok hết hạn sau 30 ngày.</p>';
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
PAGE_SETS.push({n:"Vận hành TikTok Shop",ids:TTA_IDS,labels:["Tổng quan Ads","Video cắn GMV","Giao dịch thanh toán","Mục tiêu chi phí"],acc:true,noBar:true});
{const mk=MODULES.find(x=>x.k==="mkt");
  if(mk){const g0=mk.groups;mk.groups=function(){
    /* Thứ tự chị Hoa chốt 08/12: Content, Digital Marketing, Vận hành TikTok Shop, Booking KOC, Livestream; nhóm khác (Đồ đi quay) xuống cuối */
    const ORD=g=>{const ids=g[1].map(i=>i&&i[0]);return ids.some(k=>/^(cm_|mkt_tq|kehoach)/.test(k))?0:ids.includes("dg_tq")||ids.includes("dg_lib")?1:ids.some(k=>/^tta_/.test(k))?2:ids.includes("bc_koc")?3:ids.includes("live")?4:9};
    const srt=r=>r.map((g,i)=>[g,i]).sort((a,b)=>ORD(a[0])-ORD(b[0])||a[1]-b[1]).map(x=>x[0]);
    const r=g0.apply(this,arguments)||[];if(r.some(g=>g[1].some(i=>i[0]==="tta_vd")))return srt(r);
    const g=["",[MI("tta_tq","Tổng quan Ads",ttaXem),MI("tta_vd","Video cắn GMV",u=>ttaCeo(u)||ttaLead(u)),MI("tta_gd","Giao dịch thanh toán",ttaXem),MI("tta_mt","Mục tiêu chi phí",ttaXem)]];
    const j=r.findIndex(x=>x[1].some(i=>i[0]==="dg_tq"));r.splice(j<0?r.length:j,0,g);return srt(r)}}}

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
  /* Kế toán chỉ xem: chặn mọi nút sửa, đánh dấu, kéo số, cấp quyền (chị Hoa 19/12) */
  if(typeof ktXem==="function"&&ktXem(ME)&&!["sx","go","type","dat","gd","csv","top10","copy","mo","vthem"].includes(a))return;
  try{
    if(a==="add")ttaConnectModal(id);
    else if(a==="connect"){b.disabled=true;const r=await ttaPost("connect",{replace:id});if(r.url){location.href=r.url;return}b.disabled=false;toast(r.error||"Chưa kết nối được")}
    else if(a==="sync"){b.disabled=true;toast("Đang kéo số, chờ một lát…");TTA.pulling=true;renderMain();const r=await ttaPost("sync",{days:(TTA.s.conns||[]).some(c=>c.connected_at>String((TTA.s.status||{}).last_try||""))?30:8}).finally(()=>{TTA.pulling=false;renderMain()});toast(r.status&&!r.status.error?`Đã kéo ${r.status.rows} dòng số`:"Kéo số có lỗi, xem ở cuối trang");ttaReload()}
    else if(a==="go"){PAGE=id;render()}
    else if(a==="top10")crmModal("Top 10 sản phẩm bán chạy",ttaTop(ttaGroup(ttaFilter(TTA.data.products),"item_group_id"),10),true);
    else if(a==="csv")ttaCsv();
    else if(a==="copy"){await navigator.clipboard.writeText(id);toast("Đã copy link video")}
    else if(a==="type"){TTA.type=id;renderMain()}
    else if(a==="dat"){TTA.dat=id;renderMain()}
    else if(a==="sx"){TTA.sd=TTA.sc===id?-TTA.sd:id==="ten"?1:-1;TTA.sc=id;renderMain()}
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
    setTimeout(()=>{if(typeof ME!=="undefined"&&ME){MOD="mkt";PAGE="kq_kenh";KQ.tab="ads";render()}if(r!=="ok"){toast("Chưa kết nối được TikTok Ads: "+r);return}
      toast("Đã kết nối TikTok Ads. Đang kéo 30 ngày, giữ nguyên trang vài phút…");
      TTA.pulling=true;renderMain();
      ttaPost("sync",{days:30}).finally(()=>{TTA.pulling=false}).then(x=>{toast(x.status&&!x.status.error?"Đã kéo xong số TikTok Ads":"Kéo số có lỗi, xem ở cuối trang");ttaReload()}).catch(e=>{toast("Chưa kéo được số: "+e.message);renderMain()})},3000)}}
{const st=document.createElement("style");st.textContent=`
.tta-card{margin-bottom:14px;padding:0;overflow:hidden}.tta-h{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 16px}.tta-h h2{margin:0;font-size:15.5px}.tta-h h2 .tta-sub{margin-left:6px}.tta-h:has(h2 .tta-sub){padding-top:8px;padding-bottom:8px}.tta-h .sp{flex:1}
.tta-f{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}.tta-f select{width:auto;flex:0 1 280px;min-width:0;margin:0}.tta-f select.tta-tk{flex:0 1 auto}
.tta-sc{overflow-x:auto}.tta-t{width:100%;border-collapse:collapse}.tta-t th{background:#f6f7fb;color:var(--muted,#6b7590);font-weight:600;font-size:12.5px;text-align:right;padding:8px 12px;vertical-align:bottom}
.tta-t td{padding:6px 12px;border-bottom:1px solid #eef0f6;text-align:right;white-space:nowrap;font-size:13.5px}.tta-t .l{text-align:left}.tta-t td.wr{white-space:normal;min-width:220px}
.tta-sc.tta-10{max-height:372px;overflow:auto}.tta-10 th{position:sticky;top:0;z-index:1}.tta-t tfoot td{position:sticky;bottom:0;background:#eef0ff;font-weight:700;border:0;padding-top:9px;padding-bottom:9px}
.tta-pks{max-height:612px;overflow:auto}
.tta-pk{display:grid;grid-template-columns:186px repeat(var(--n),auto);justify-content:space-between;column-gap:8px;width:100%}
.tta-pk thead,.tta-pk tbody,.tta-pk tfoot{display:contents}
.tta-pk tr{display:grid;grid-column:1/-1;grid-template-columns:subgrid;align-items:center;border-bottom:1px solid #eef0f6;background:#fff;min-height:52px}
.tta-pk th,.tta-pk td{padding:0;border:0;background:none;white-space:nowrap;text-align:right;min-width:0!important;height:auto!important;font-variant-numeric:tabular-nums}
.tta-pk th{color:#6b7390;font-weight:500;cursor:pointer;user-select:none}.tta-pk th i{font-style:normal;font-size:10px;color:#b4bacd}.tta-pk th.on,.tta-pk th.on i{color:#1b2140}
.tta-pk thead tr{position:sticky;top:0;z-index:1;background:#f6f7fa;min-height:40px}.tta-pk tbody tr:hover{background:#fafbff}
.tta-pk tfoot tr{position:sticky;bottom:0;background:#f8f9fd;border:0;font-weight:600}
.tta-pk .l{text-align:left}.tta-pk tr>:first-child{padding-left:18px}.tta-pk tr>:last-child{padding-right:18px}.tta-pk td.het{grid-column:1/-1}
.tta-pk tbody td.l{display:flex;gap:10px;align-items:center;white-space:nowrap;line-height:1.35}.tta-pk tbody td.l>span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis}.tta-pk td small{margin-left:6px;color:#8a91ab;font-size:12px}.tta-pk tbody tr{min-height:46px}
.tta-ic{flex:none;width:8px;height:8px;border-radius:50%;background:#c3c8d8}.tta-ic.chay{background:#12a174}.tta-ic.dung{background:#e0383f}
.tta-pk .mo{color:#8a91ab}.tta-pk .g{color:#127a55}.tta-pk .a{color:#a06400}.tta-pk .d{color:#c4262e}
.tta-viec{width:96px;border:0;border-radius:8px;padding:5px 0;font:inherit;font-size:13px;font-weight:600;cursor:pointer;background:#eef0f8}.tta-viec.g{background:#e5f6ee}.tta-viec.a{background:#fff3dc}.tta-viec.d{background:#fdebec}.tta-viec.xong{background:none;color:#8a91ab;font-weight:500}
.tta-vns{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:0 16px 16px}.tta-vn{border:1px solid #e8ebf5;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;justify-content:space-between;min-width:0}
.tta-vn1{display:flex;gap:10px}.tta-vn1>div{min-width:0}.tta-vn1 .tta-th{width:44px;height:58px;background:#1b2140;position:relative}.tta-th i{position:absolute;left:4px;top:3px;font-style:normal;font-size:11px;opacity:.7}
.tta-vn-t{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:600;font-size:13px;color:inherit;text-decoration:none}.tta-vn-gmv{font-size:18px;font-weight:600}
.tta-vn3{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid #f1f2f8;padding-top:8px;font-size:12px;color:#8a91ab}.tta-vn3 b{display:block;color:#1b2140;font-size:13px}.tta-vn4{display:flex;gap:6px}.tta-vn4 .btn{flex:1;justify-content:center}
@media(max-width:1180px){.tta-vns{grid-template-columns:repeat(2,minmax(0,1fr))}}
.tta-t label.tta-ck{display:inline-flex;gap:6px;align-items:center;margin:0}.tta-t label.tta-ck input{width:auto;margin:0}
.tta-vd .tta-t th,.tta-vd .tta-t td{padding:7px 6px;font-size:13px;white-space:nowrap}.tta-vd .tta-cut.v{max-width:200px}.tta-vd .tta-cut.w{max-width:100px}.tta-vd .tta-cut.p{max-width:140px}.tta-vd .tta-g{padding:1px 7px;font-size:11px}.tta-vd .tta-vl{font-weight:600;text-decoration:none}.tta-vd .tta-cp{text-decoration:none;font-size:14px}
.tta-mt .tta-t th,.tta-mt .tta-t td{padding:5px 8px;white-space:nowrap;font-size:13px}.tta-mt .tta-t th:first-child,.tta-mt .tta-t td:first-child{width:100%;padding-left:16px}.tta-mt .tta-cut.t{max-width:390px}.tta-mt a.tta-link{color:#1a63d8;font-weight:600;text-decoration:none}.tta-mt a.tta-link:hover{text-decoration:underline}.tta-ls .tta-t td,.tta-ls .tta-t th{white-space:nowrap;font-size:13px}.tta-tong{display:flex;gap:18px;align-items:center;padding:8px 16px;font-size:14px}.tta-tong .tta-mt{display:inline-block}.tta-mo{border:0;background:none;padding:0;cursor:pointer;font:inherit;color:inherit}.tta-mt tr.tta-con td{background:#fafaff;color:#555}.tta-mt tr.tta-con td:first-child{padding-left:36px}.tta-dsc label.tta-chon{display:flex;flex-direction:row;justify-content:flex-start;gap:8px;align-items:center;padding:4px 0;margin:0}.tta-dsc label.tta-chon input{width:16px;height:16px;flex:none;margin:0}.tta-dsc .tta-chon .tta-cut{max-width:680px!important}.tta-chon small{color:#999;white-space:nowrap}.tta-dsc{max-height:300px;overflow:auto;border:1px solid #eee;border-radius:8px;padding:4px 10px}.tta-top .tta-t th,.tta-top .tta-t td{padding-left:6px;padding-right:6px;white-space:nowrap;font-size:13px}.tta-top .tta-cut{max-width:230px}.tta-ls .tta-t th:nth-child(2),.tta-ls .tta-t td:nth-child(2){width:100%}.tta-ls .tta-cut.t{max-width:390px}.tta-ls .tta-cut.u{max-width:220px}.tta-mt .tta-t input.tta-in{margin:0;padding:3px 8px;height:30px;width:72px}.tta-mt .tta-t input.tta-in.w{width:116px}.tta-mt .tta-t input.tta-in.x{width:200px}.tta-mt .tta-cp{text-decoration:none;font-size:14px}.tta-t button.tta-o{border:0;border-bottom:1px dotted transparent;border-radius:6px;background:none;box-shadow:none;font:inherit;font-weight:700;color:inherit;cursor:text;min-width:72px;height:30px;padding:0 8px;text-align:right}.tta-t button.tta-o.trong{color:#a9b0c4;font-weight:400}.tta-t button.tta-o:hover,.tta-t button.tta-o:focus-visible{background:#eef0ff;border-bottom-color:#7b83d9}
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
.tta-menu{position:fixed;z-index:80;background:#fff;border:1px solid #e4e8f3;border-radius:12px;box-shadow:0 10px 30px #0003;padding:6px;width:250px}.tta-menu button{display:block;width:100%;border:0;background:none;text-align:left;padding:8px 10px;border-radius:8px;font:inherit;cursor:pointer}.tta-menu button:hover{background:#f1f3ff}.tta-menu small{display:block;color:#6b7590;font-size:12px}.tta-menu .tta-loi{margin:0;padding:8px 10px;font-size:13px;border-bottom:1px solid #eef0f6}
.tta-cut{display:inline-block;max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}.tta-cut.s{max-width:200px}#crmm .tta-cut{max-width:210px}#crmm .tta-t th,#crmm .tta-t td{padding-left:6px;padding-right:6px;font-size:12.5px}#crmm .cm-in.wide{max-width:min(1240px,96vw);width:96vw}
.tta-vt{display:flex;gap:8px;align-items:center;font-weight:600}.tta-cp{border:0;background:none;color:#4b54d1;font:inherit;font-size:12px;cursor:pointer;padding:0;text-decoration:underline}
.tta-sub{font-size:12px;color:#6b7590;font-weight:400}.tta-sub .tta-g{padding:0 7px;font-size:11px}.tta-note{margin:0;padding:8px 16px 12px;font-size:12px;color:#6b7590}
@media(max-width:1180px){.tta-ks{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:520px){.tta-ks{grid-template-columns:1fr}}`;
  document.head.appendChild(st)}
