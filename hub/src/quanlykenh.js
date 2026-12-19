/* ================= MARKETING › QUẢN LÝ KÊNH (CEO duyệt bản mẫu 06/12/2026) =================
   Một trang đo từng kênh theo kiểu Tổng quan Pancake:
   - Tab kênh: Tất cả kênh, từng kênh (CHANNELS + kênh thêm), Báo cáo, ＋ Thêm kênh (nút lọc "Danh sách kênh" xổ danh sách, CEO 06/12).
   - Mỗi kênh 2 tab con: "Số liệu kênh" và "Tiến độ kế hoạch".
     · Fanpage: số Facebook thật, máy chủ lấy mỗi sáng (scripts/vps/kenh-fb.py → blob kenh_fb): lượt xem, xem video ≥ 3 giây,
       thời gian xem, tương tác, theo dõi mới, bỏ theo dõi; Thư viện nội dung có Người viết (người được giao viết, không phải người đăng):
       ghép theo link bài trên thẻ bài, chưa ghép được thì Lead chọn ngay trên dòng (d.qlkViet[mã bài]).
     · TikTok: không lấy tự động được → nạp file TikTok Studio + TikTok Shop (d.kenhTT[kênh]: số theo ngày ≤ 120 ngày, video ≤ 200, Shop ≤ 300).
     · Tiến độ kế hoạch: chỉ bài có link mới tính là đã lên. Kế hoạch TikTok: Kế hoạch tháng TikTok (sản phẩm, người, tuyến);
       Fanpage: mục tiêu bài/video + tỷ lệ pillar ở Kế hoạch tháng Fanpage.
   - Ai xem: CEO, trưởng phòng, Lead (và người sửa kế hoạch) xem mọi kênh; nhân sự chỉ xem kênh mình giữ (kenhPT).
   - Thêm kênh bằng link: page Facebook đã nối với máy chủ thì tự lấy số, chưa nối thì chỉ cách cấp quyền.
   Bộ lọc là nút bấm xổ danh sách. Không vẽ lại khi đang gõ (tìm kiếm chạy khi Enter). Tên toàn cục bắt đầu bằng "qlk". */
const QLK={m:"",ch:"all",sub:{},t:"",l:"",dd:"",sort:{},open:new Set(),pm:{fb:0,tt:"vv"},act:true,q:"",n:12,win:28,kmo:false,kl:"",kr:null,nx:{},fb:null,fbAt:0,fbBusy:false,pc:{}};
const QLK_MAU=["#111827","#0d9488","#7c3aed","#1877f2","#ea580c","#db2777","#2563eb","#334155"];
const QLK_LINK0={"TikTok chính":"https://www.tiktok.com/@aillavietnamstore","TikTok Via 1":"https://www.tiktok.com/@aibiovietnam","TikTok Via 2":"https://www.tiktok.com/@aillavnstore2","Fanpage chính":"https://www.facebook.com/Aill.vn"};
const QLK_PID0={"Fanpage chính":"108979467627039"};
/* tên kênh TikTok đang hiện trên TikTok (xem 06/12/2026); TikTok không cho lấy tự động */
const QLK_TEN0={aillavietnamstore:"Ailla Việt Nam Store",aibiovietnam:"Gia Dụng Aibio",aillavnstore2:"Ailla Việt Nam Store 2"};
/* kênh TikTok bán cho shop nào (08/12): mặc định theo @kênh, sửa ở Quản lý Kênh & TKQC › Kênh nội dung; Store 2 chưa có shop thì để trống */
const QLK_SHOP0={aillavietnamstore:"aillavietnamstore",aibiovietnam:"donnhalade"};
/* CEO 06/12: Fanpage chính là page Aill.vn; page cũ Ailla Việt Nam Store thành kênh "Page Ailla store".
   Kênh "Page aillvn" thêm thử lúc chiều (trùng Fanpage chính) đổi một lần thành kênh "Page Ailla store". */
function qlkDoiKenh(){const d=D(),o="Page aillvn",n="Page Ailla store";if(!qlkFull()||!(d.kenhThem||[]).some(x=>x&&x.k===o)||(d.kenhThem||[]).some(x=>x&&x.k===n))return;
  DB.mutate(ME.name,"đổi kênh "+o+" thành "+n,dt=>{(dt.kenhThem||[]).forEach(x=>{if(x&&x.k===o){x.k=n;x.short=n;x.acc=n}});dt.qlkKenh=dt.qlkKenh||{};delete dt.qlkKenh[o];dt.qlkKenh[n]={link:"https://www.facebook.com/105017945992971",pid:"105017945992971"}});
  CHANNELS.forEach(c=>{if(c.k===o){c.k=n;c.short=n;c.acc=n}});if(QLK.ch===o)QLK.ch=n}
const QLK_FBM=[["Lượt xem",0],["Lượt xem video ≥ 3 giây",1],["Thời gian xem",2],["Lượt tương tác",3],["Người theo dõi mới",4],["Bỏ theo dõi",5]];
const QLK_TTK=["vv","pf","lk","cm","sh","fd","tv"],QLK_TTM=[["vv","Lượt xem video"],["tv","Người xem"],["pf","Lượt xem hồ sơ"],["lk","Lượt thích"],["cm","Bình luận"],["sh","Lượt chia sẻ"],["gmv","GMV từ video"]] /* Follower mới nằm ở phần Follower riêng (CEO 06/12) */;
const QLK_AV=["#2563eb","#0d9488","#db2777","#7c3aed","#ea580c"];
const qlkS=a=>a.reduce((s,x)=>s+(+x||0),0),qlkU=a=>[...new Set(a)];
const qlkFp=x=>x==null?"-":(Math.round(x*100)/100).toLocaleString("vi-VN")+"%",qlkF1=x=>(Math.round(x*10)/10).toLocaleString("vi-VN");
const qlkToday=()=>{const t=new Date();return qlkIso(t.getFullYear(),t.getMonth()+1,t.getDate())};
const qlkDay=mon=>{const t=qlkToday(),c=t.slice(0,7);return mon<c?cmNDays(mon):mon>c?0:+t.slice(8)};
const qlkDM=iso=>iso?(+iso.slice(8))+"/"+(+iso.slice(5,7)):"";
const qlkFull=()=>!!ME&&(ME.role==="admin"||ME.role==="lead"||ME.role==="truongphong"||cmEd());
function qlkChg(a,b){if(b==null)return '<span class="ql-na">-</span>';if(!b&&!a)return '<span class="ql-na">-</span>';if(!b)return '<span class="ql-up">↑ mới có</span>';const p=(a-b)/b*100;return `<span class="${p>=0?"ql-up":"ql-dn"}">${p>=0?"↑":"↓"} ${qlkFp(Math.abs(p))}</span>`}
function qlkPc(a,b){const p=qlkPct(a,b);if(p==null)return a?'<span class="ql-na">kỳ trước chưa có số</span>':'<span class="ql-na">-</span>';return `<span class="${p>=0?"ql-up":"ql-dn"}">${p>=0?"↑":"↓"} ${Math.round(Math.abs(p))}%</span>`}
const qlkDur=ms=>{const h=Math.round(ms/3600000),d=Math.floor(h/24);return d?`${d} ngày ${h%24} giờ`:`${h} giờ`};

/* ---------- kênh ---------- */
function qlkCh(k){const i=Math.max(0,CHANNELS.findIndex(c=>c.k===k)),c=CHANNELS[i]||{k},x=(D().qlkKenh||{})[k]||{},fb=!c.needId,link=x.link||QLK_LINK0[k]||"",h=(link.match(/tiktok\.com\/@([\w.]+)/i)||[])[1];
  const v=(k.match(/Via (\d+)/)||[])[1];
  const pid=fb&&!x.ngat?(x.pid||QLK_PID0[k]||qlkPidLink(link)):"",pn=pid&&(((QLK.fb||{}).pages||{})[pid]||{}).name; /* CEO 06/12: tên kênh ghi đúng tên page đang hiện (Facebook lấy tên thật của page); 08/12: ngắt kết nối ở Quản lý Kênh & TKQC thì thôi lấy số */
  /* 08/12 chị Hoa: tên kênh TikTok lấy theo tên TikTok trả về khi nối tài khoản (tên shop đã nối); chưa nối mới dùng tên chị chốt (QLK_TEN0) */
  const shop=fb?"":(x.shop!=null?x.shop:QLK_SHOP0[(h||"").toLowerCase()]||""),tt=shop&&typeof bcShops==="function"&&(bcShops("",true),((BCS.list||[]).find(s=>s.id===shop)||{}).tenTT);
  return {k,shop,nm:x.ten||pn||tt||(h&&QLK_TEN0[h.toLowerCase()])||(fb?c.acc||c.short:c.short0||c.short)||k,ac:h?"@"+h:(fb&&c.acc&&c.acc!==k?c.acc:/^[\w.]+$/.test(c.acc||"")?"@"+c.acc:""),fb,link,pid,col:fb?"#1877f2":QLK_MAU[i%QLK_MAU.length],ic:fb?"f":k==="TikTok chính"?"TT":v?"V"+v:"♪"}}
function qlkVis(){if(typeof kenhSync==="function")kenhSync();const Q=D().qlkKenh||{},all=CHANNELS.map(c=>c.k).filter(k=>!(Q[k]||{}).tat); /* 08/12: kênh đã tắt ở Quản lý Kênh & TKQC thì thôi hiện */if(qlkFull())return all;const P=D().kenhPT||{};return all.filter(k=>P[k]&&(P[k].chinh===ME.id||P[k].phu===ME.id))}
const qlkIc=(c,s)=>`<span class="ql-ic${s?" s":""}" style="background:${c.col}">${esc(c.ic)}</span>`;
const qlkIcNg=n=>{n=String(n||"?");const w=n.split(" ").filter(Boolean),i=[...n].reduce((a,ch)=>a+ch.charCodeAt(0),0)%QLK_AV.length;return `<span class="ql-av" style="background:${QLK_AV[i]}">${esc((w.length>1?w[w.length-2][0]+w[w.length-1][0]:n.slice(0,2)).toUpperCase())}</span>`};
const qlkIcSp=n=>`<span class="ql-sq">${esc(String(n||"?")[0])}</span>`;

/* ---------- bài đã đăng và kế hoạch ---------- */
function qlkPosts(k,mon){const key=k+"|"+mon;if(QLK.pc[key])return QLK.pc[key];let L;
  if(!chOf(k).needId)L=cmFpPosts().filter(p=>p.kenh===k&&p.st==="p"&&String(p.ngay).startsWith(mon)).map(p=>({id:p.id,k,ngay:+p.ngay.slice(8),ten:p.angle||"(chưa có tên bài)",sp:"",tuyen:p.pillar||"",nguoi:p.nguoi||"",link:p.link||""}));
  else L=cmVids().filter(v=>v.src==="card"&&v.kenh===k&&v.st==="dang"&&String(v.dang).startsWith(mon)).map(v=>({id:v.id,k,ngay:+v.dang.slice(8),ten:v.ten,sp:v.sp?cmSpN(v.sp):"",tuyen:v.tuyen||"",nguoi:v.nguoi||"",link:v.link||"",tid:v.tid||""}));
  return QLK.pc[key]=L}
function qlkPlan(k,mon){const none={kh:0,sp:[],ty:[],ng:[]};
  if(!chOf(k).needId){const main=CHANNELS.find(c=>!c.needId);if(!main||k!==main.k||!(cmFp().goals||{})[mon])return none;const kh=cmFpGoalPosts(mon);
    return {kh,sp:[],ty:cmFpMix(mon).filter(r=>r.pillar).map(r=>({ten:r.pillar,sl:Math.round((+r.pt||0)*kh/100)})),ng:[]}}
  const P=(D().cmPlan||{})[mon];if(!P)return none;const sp=((P.muc||{})[k]||[]).filter(r=>r.sp).map(r=>({ten:r.sp,sl:+r.sl||0}));
  return {kh:qlkS(sp.map(r=>r.sl)),sp,ty:(((P.tuyen||{})[k])||[]).filter(r=>r.ten).map(r=>({ten:r.ten,sl:+r.sl||0})),ng:(P.nsp||[]).filter(r=>r.kenh===k).map(r=>({nguoi:r.nguoi,sp:r.sp,sl:+r.sl||0}))}}
function qlkSt(sc){const mon=QLK.m,day=qlkDay(mon),nd=cmNDays(mon),pm=cmPrev(mon),pnd=cmNDays(pm),K=sc==="all"?QLK.V:[sc];
  const P=K.flatMap(k=>qlkPosts(k,mon)),Pa=K.flatMap(k=>qlkPosts(k,pm)),Pn=Pa.filter(p=>p.ngay<=day),PL=K.map(k=>qlkPlan(k,mon)),kh=qlkS(PL.map(p=>p.kh));
  const L=P.filter(p=>p.link),tys=PL.flatMap(p=>p.ty);
  return {sc,K,mon,day,nd,c:sc==="all"?{nm:"Tất cả kênh",ac:K.length+" kênh",col:"#1d6fe8",ic:"∑"}:qlkCh(sc),P,Pn,Pa,PL,kh,m:qlkMet(kh||null,P,Pn,day,nd),
    dayArr:Array.from({length:nd},(_,i)=>L.filter(p=>p.ngay===i+1).length),prevArr:Array.from({length:pnd},(_,i)=>Pa.filter(p=>p.link&&p.ngay===i+1).length),
    noTy:P.filter(p=>!p.tuyen).length,redTy:tys.filter(t=>!L.some(p=>p.tuyen===t.ten)).length,nTy:tys.length,nSp:qlkU(PL.flatMap(p=>p.sp.map(x=>x.ten))).length}}

/* ---------- bảng so sánh kiểu Pancake ---------- */
const QLK_COLS={kh:"Kế hoạch",len:"Đã lên",pct:"% hoàn thành",can:"Cần tới hôm nay",bq:"Bình quân/ngày",nol:"Chưa dán link"};
function qlkCells(kh,P,Pn,x){const m=qlkMet(kh||null,P,Pn,x.day,x.nd);
  return {kh:{v:m.kh},len:{v:m.len,s:qlkChg(m.len,m.pl)},pct:{v:m.pct,f:qlkFp,s:m.kh?(m.len>=m.can?'<span class="ql-up">✓ đúng tiến độ</span>':`<span class="ql-dn">chậm ${m.can-m.len} bài</span>`):""},
    can:{v:m.can},bq:{v:m.bq,f:qlkF1,s:qlkChg(m.bq,m.pbq)},nol:{v:m.nol,s:m.nol?'<span class="ql-dn">cần nhắc</span>':""}}}
function qlkTab(id,first,cols,rows,lb){lb=lb||{};const so=QLK.sort[id]||{},val=r=>{const x=r.m[so.k];return x&&x.v!=null?x.v:-1e9},R=so.k?[...rows].sort((a,b)=>(val(b)-val(a))*so.d):rows;
  /* CEO 07/12: số và % so sánh chung một dòng cho bảng thấp gọn */
  const cell=x=>!x||x.v==null?'<span class="v ql-na">–</span>':`<span class="v">${x.f?x.f(x.v):nf(x.v)}</span>${x.s&&!/^<span class="ql-na">-<\/span>$/.test(x.s)?`<span class="c">${x.s}</span>`:""}`;
  const tr=(r,kid)=>{const key=id+"|"+r.key,op=QLK.open.has(key),has=r.kids&&r.kids.length;
    return `<tr class="${kid?"kid":""}"><td><div class="ql-nm">${kid?"":`<button type="button" class="ql-pm${has?"":" no"}" data-qop="${esc(key)}" aria-label="Mở chi tiết">${op?"−":"+"}</button>`}${r.icon||""}<span>${r.name}</span></div></td>${cols.map(k=>`<td>${cell(r.m[k])}</td>`).join("")}</tr>`+(op&&has?r.kids.map(k=>tr(k,true)).join(""):"")};
  return `<div class="ql-scroll" data-qsk="${esc(id)}"><table class="ql-pt"><thead><tr><th>${first}</th>${cols.map(k=>`<th class="${so.k===k?"on":""}" data-qso="${esc(id)}|${k}">${lb[k]||QLK_COLS[k]}<span class="so">${so.k===k?(so.d>0?"▼":"▲"):"▲▼"}</span></th>`).join("")}</tr></thead><tbody>
  ${R.length?R.map(r=>tr(r)).join(""):`<tr><td colspan="${cols.length+1}" class="ql-empty">Chưa có số.</td></tr>`}</tbody></table></div>`}
function qlkRowsSp(x,K){const P=x.P.filter(p=>K.includes(p.k)),N=x.Pn.filter(p=>K.includes(p.k)),PL=K.map(k=>qlkPlan(k,x.mon));
  return qlkU(PL.flatMap(p=>p.sp.map(s=>s.ten)).concat(P.map(p=>p.sp))).filter(Boolean).map(s=>({key:s,name:esc(s),icon:qlkIcSp(s),m:qlkCells(qlkS(PL.flatMap(p=>p.sp.filter(r=>r.ten===s).map(r=>r.sl)))||null,P.filter(p=>p.sp===s),N.filter(p=>p.sp===s),x)}))}
function qlkRowsCh(x){return x.K.map(k=>{const c=qlkCh(k);return {key:k,name:`${esc(c.nm)} <span class="ql-hint">${esc(c.ac)}</span>`,icon:qlkIc(c,true),m:qlkCells(qlkPlan(k,x.mon).kh||null,x.P.filter(p=>p.k===k),x.Pn.filter(p=>p.k===k),x),kids:qlkRowsSp(x,[k])}})}
function qlkRowsTy(x){const PL=x.K.map(k=>[k,qlkPlan(k,x.mon)]),names=qlkU(PL.flatMap(([,p])=>p.ty.map(t=>t.ten)).concat(x.P.map(p=>p.tuyen))).filter(Boolean);
  const sl=(k,t)=>qlkS(PL.filter(([kk])=>!k||kk===k).flatMap(([,p])=>p.ty.filter(r=>r.ten===t).map(r=>r.sl)));
  const R=names.map(t=>({key:t,name:esc(t),icon:'<span class="ql-sq">#</span>',m:qlkCells(sl("",t)||null,x.P.filter(p=>p.tuyen===t),x.Pn.filter(p=>p.tuyen===t),x),
    kids:x.sc==="all"?x.K.filter(k=>sl(k,t)||x.P.some(p=>p.k===k&&p.tuyen===t)).map(k=>{const c=qlkCh(k);return {key:k,name:esc(c.nm),icon:qlkIc(c,true),m:qlkCells(sl(k,t)||null,x.P.filter(p=>p.k===k&&p.tuyen===t),x.Pn.filter(p=>p.k===k&&p.tuyen===t),x)}}):null}));
  const nt=x.P.filter(p=>!p.tuyen);if(nt.length)R.push({key:"_",name:'<span class="ql-red">Chưa chọn tuyến</span>',icon:'<span class="ql-sq">?</span>',m:qlkCells(null,nt,x.Pn.filter(p=>!p.tuyen),x)});return R}
function qlkRowsNg(x){const pl=x.K.flatMap(k=>qlkPlan(k,x.mon).ng.map(r=>({...r,k}))),names=qlkU(pl.map(r=>r.nguoi).concat(x.P.map(p=>p.nguoi))).filter(Boolean);
  return names.map(n=>{const mine=pl.filter(r=>r.nguoi===n),Pm=x.P.filter(p=>p.nguoi===n),Nm=x.Pn.filter(p=>p.nguoi===n);
    const kids=x.sc==="all"?qlkU(mine.map(r=>r.k).concat(Pm.map(p=>p.k))).map(k=>{const c=qlkCh(k);return {key:k,name:esc(c.nm),icon:qlkIc(c,true),m:qlkCells(qlkS(mine.filter(r=>r.k===k).map(r=>r.sl))||null,Pm.filter(p=>p.k===k),Nm.filter(p=>p.k===k),x)}})
      :qlkU(mine.map(r=>r.sp).concat(Pm.map(p=>p.sp))).filter(Boolean).map(s=>({key:s,name:esc(s),icon:qlkIcSp(s),m:qlkCells(qlkS(mine.filter(r=>r.sp===s).map(r=>r.sl))||null,Pm.filter(p=>p.sp===s),Nm.filter(p=>p.sp===s),x)}));
    return {key:n,name:esc(n),icon:qlkIcNg(n),m:qlkCells(qlkS(mine.map(r=>r.sl))||null,Pm,Nm,x),kids}})}

/* ---------- tiến độ kế hoạch ---------- */
function qlkChart(x){const W=760,H=230,pl=34,pr=10,pt=12,pb=24,nd=x.nd,cum=a=>a.reduce((r,v,i)=>(r.push((r[i-1]||0)+v),r),[]);
  const cu=cum(x.dayArr).slice(0,x.day),pv=cum(x.prevArr),max=Math.max(x.kh||0,pv[pv.length-1]||0,cu[cu.length-1]||0,5);
  const X=i=>pl+(W-pl-pr)*i/(nd-1),Y=v=>pt+(H-pt-pb)*(1-v/max),pts=a=>a.map((v,i)=>`${X(Math.min(i,nd-1)).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Số bài đã lên cộng dồn theo ngày">
  ${[0,.25,.5,.75,1].map(f=>Math.round(max*f)).map(t=>`<line x1="${pl}" x2="${W-pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="currentColor" stroke-opacity=".09" stroke-dasharray="3 3"/><text x="${pl-6}" y="${Y(t)+4}" text-anchor="end">${t}</text>`).join("")}
  ${[1,5,10,15,20,25,nd].map(d=>`<text x="${X(d-1)}" y="${H-6}" text-anchor="middle">${d}</text>`).join("")}
  ${x.kh?`<polyline points="${X(0)},${Y(0)} ${X(nd-1)},${Y(x.kh)}" fill="none" stroke="#9aa0ab" stroke-width="1.5" stroke-dasharray="2 4"/>`:""}
  <polyline points="${pts(pv)}" fill="none" stroke="#1d6fe8" stroke-opacity=".45" stroke-width="1.6" stroke-dasharray="5 4"/>
  ${cu.length?`<polyline points="${pts(cu)}" fill="none" stroke="#1d6fe8" stroke-width="2.4" stroke-linejoin="round"/><circle cx="${X(cu.length-1)}" cy="${Y(cu[cu.length-1])}" r="4" fill="#1d6fe8"/>`:""}</svg>
  <div class="ql-lg"><span><i style="border-color:#1d6fe8"></i>Tháng này đã lên (cộng dồn)</span><span><i style="border-color:#1d6fe8;opacity:.5;border-top-style:dashed"></i>Tháng trước</span>${x.kh?`<span><i style="border-color:#9aa0ab;border-top-style:dotted"></i>Đường kế hoạch</span>`:""}</div>`}
function qlkWeek(x){const mon=x.mon,day=Math.max(x.day,1),dow=(new Date(+mon.slice(0,4),+mon.slice(5)-1,day).getDay()+6)%7,s=Math.max(1,day-dow),e=Math.min(x.nd,s+6),D7=[];for(let d=s;d<=e;d++)D7.push(d);
  const a=D7.map(d=>d<=x.day?x.dayArr[d-1]:0),W=360,H=170,pb=22,pt=20,m=Math.max(4,...a),gap=(W-20)/7,bw=26,mm=+mon.slice(5);
  return {s,e,n:qlkS(a),svg:`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Bài đã lên mỗi ngày tuần này">${[0,.5,1].map(f=>{const y=pt+(H-pt-pb)*(1-f);return `<line x1="20" x2="${W}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".09" stroke-dasharray="3 3"/><text x="14" y="${y+4}" text-anchor="end">${Math.round(m*f)}</text>`}).join("")}
  ${a.map((v,i)=>{const h=(H-pt-pb)*v/m,xx=20+gap*i+(gap-bw)/2;return `<rect x="${xx}" y="${H-pb-h}" width="${bw}" height="${Math.max(h,0)}" rx="3" fill="#14b8a6"/>${v?`<text x="${xx+bw/2}" y="${H-pb-h-4}" text-anchor="middle" style="fill:#1f2329">${v}</text>`:""}<text x="${xx+bw/2}" y="${H-6}" text-anchor="middle">${D7[i]}/${mm}</text>`}).join("")}</svg>`}}
function qlkHead(x){const c=x.c,m=x.m,lag=(m.can||0)-m.len,mm=+x.mon.slice(5);
  return `<div class="ql-r3">
  <div class="ql-card"><div class="ql-ct">${qlkIc(c)}${esc(c.nm)}<span class="ql-hint" style="font-weight:400">${esc(c.ac)}</span></div>
   <div class="ql-kv"><span class="ql-lb">Đã lên (có link)</span><span class="ql-lb">Kế hoạch tháng</span><span class="ql-num blue">${m.len}</span><span class="ql-num">${x.kh||"-"}</span><span>${qlkChg(m.len,m.pl)} <span class="ql-hint">so cùng kỳ</span></span><span class="ql-hint">${x.nSp} sản phẩm · ${x.nTy} tuyến</span></div></div>
  <div class="ql-card"><div class="ql-ct"><span class="ql-ic" style="background:${x.kh?(lag>0?"#e5383b":"#16a34a"):"#9aa0ab"}">%</span>Tiến độ</div>
   <div class="ql-kv"><span class="ql-lb">Hoàn thành</span><span class="ql-lb">Cần tới hôm nay</span><span class="ql-num ${x.kh?(lag>0?"red":"grn"):""}">${x.kh?qlkFp(m.pct):"-"}</span><span class="ql-num">${x.kh?m.can:"-"}</span><span class="ql-wn">${!x.kh?"Chưa có kế hoạch tháng":lag>0?"ⓘ Chậm "+lag+" bài":"✓ Đúng tiến độ"}</span><span class="ql-hint">tính tới hết ${x.day}/${mm}</span></div></div>
  <div class="ql-card"><div class="ql-ct"><span class="ql-ic" style="background:#f08c00">!</span>Cần Lead nhắc</div>
   <div class="ql-kv" style="grid-template-columns:repeat(3,auto)"><span class="ql-lb">Chưa dán link</span><span class="ql-lb">Chưa chọn tuyến</span><span class="ql-lb">Tuyến chưa có bài</span><span class="ql-num ${m.nol?"red":""}">${m.nol}</span><span class="ql-num ${x.noTy?"red":""}">${x.noTy}</span><span class="ql-num ${x.redTy?"red":""}">${x.redTy}</span></div></div></div>`}
function qlkOver(x){const m=x.m,left=Math.max(x.nd-x.day,0),need=x.kh&&left?Math.max(0,x.kh-m.len)/left:0,wk=qlkWeek(x),mm=+x.mon.slice(5);
  const M=[["Kế hoạch tháng",x.kh||"-",'<span class="ql-na">Lead nhập</span>'],["Đã lên",m.len,qlkChg(m.len,m.pl)],["% hoàn thành",x.kh?qlkFp(m.pct):"-",'<span class="ql-na">cần '+qlkFp(x.day/x.nd*100)+'</span>'],["Bình quân/ngày",qlkF1(m.bq),qlkChg(m.bq,m.pbq)],["Cần mỗi ngày",x.kh?qlkF1(need):"-",'<span class="ql-na">'+left+' ngày còn lại</span>'],["Chưa dán link",m.nol,m.nol?'<span class="ql-dn">Lead cần nhắc</span>':'<span class="ql-na">-</span>']];
  return `<div class="ql-main"><div class="ql-card"><p class="ql-h3">Tiến độ tháng</p><div class="ql-strip">${M.map(([l,v,ch])=>`<div><span class="ql-lb">${l}</span><span class="ql-num">${v}</span>${ch}</div>`).join("")}</div><div style="margin-top:12px">${qlkChart(x)}</div></div>
  <div class="ql-card"><p class="ql-h3" style="margin-bottom:12px">Tuần này <span class="ql-hint" style="font-weight:400">${wk.s}/${mm} – ${wk.e}/${mm}</span></p>
   <div class="ql-box2"><div><span class="ql-lb">Đã lên</span><div class="ql-num">${wk.n}</div></div><div><span class="ql-lb">Đã đăng chưa dán link</span><div class="ql-num ${m.nol?"red":""}">${m.nol}</div></div></div>
   ${wk.svg}<div class="ql-hint">Số bài đã lên mỗi ngày (chỉ tính bài có link)</div></div></div>`}
const qlkBlk=(t,extra,body)=>`<div class="ql-blk"><div class="ql-bh"><p class="ql-h3">${t}</p>${extra||""}</div>${body}</div>`;
function qlkDd(id,lb,L,cu,n){const c=L.find(z=>z[0]===cu)||L[0];return `<div class="ql-dd"><button type="button" class="ql-ddb${cu?" set":""}" data-qdd="${id}">${lb}: <b>${esc(c[1])}</b> ▾</button>${QLK.dd===id?`<div class="ql-ddm">${L.map(([k,t])=>`<button type="button" class="${k===cu?"on":""}" data-qpick="${id}|${esc(k)}"><span>${esc(t)}</span><em>${n(k)}</em></button>`).join("")}</div>`:""}</div>`}
function qlkList(x){const A=x.P,mm=+x.mon.slice(5),TS=[["","Tất cả"]].concat(qlkU(A.map(p=>p.tuyen||"—")).map(t=>[t,t==="—"?"Chưa chọn tuyến":t])),LK=[["","Tất cả"],["co","Có link"],["chua","Chưa dán link"]];
  const okT=(p,v)=>!v||(p.tuyen||"—")===v,okL=(p,v)=>!v||(v==="co"?!!p.link:!p.link),R=A.filter(p=>okT(p,QLK.t)&&okL(p,QLK.l)).sort((a,b)=>b.ngay-a.ngay);
  return `<div class="ql-card"><div class="ql-fl"><p class="ql-h3">Bài đã đăng · ${esc(x.c.nm)}</p><span class="ql-sp"></span>${qlkDd("t","Tuyến",TS,QLK.t,t=>A.filter(p=>okT(p,t)&&okL(p,QLK.l)).length)}${qlkDd("l","Link",LK,QLK.l,l=>A.filter(p=>okT(p,QLK.t)&&okL(p,l)).length)}${QLK.t||QLK.l?'<button type="button" class="ql-clr" id="ql-clr">Xóa lọc</button>':""}<span class="ql-hint">${R.length} bài</span></div>
  <div class="ql-scroll" data-qsk="list"><table class="ql-pl"><thead><tr><th>Ngày</th><th>Tên bài</th><th>Sản phẩm</th><th>Tuyến</th><th>Người làm</th><th>Link</th></tr></thead><tbody>
  ${R.length?R.map(p=>`<tr><td>${p.ngay}/${mm}</td><td class="wrap">${esc(p.ten)}</td><td>${esc(p.sp||"—")}</td><td>${p.tuyen?esc(p.tuyen):'<span class="ql-red">Chưa chọn tuyến</span>'}</td><td>${esc(p.nguoi||"—")}</td><td>${p.link?`<a href="${esc(p.link)}" target="_blank" rel="noopener">Mở bài ↗</a>`:'<span class="ql-red">Đã đăng, chưa dán link</span>'}</td></tr>`).join(""):'<tr><td colspan="6" class="ql-empty">Chưa có bài nào.</td></tr>'}</tbody></table></div></div>`}
function qlkKh(sc){const x=qlkSt(sc),fb=sc!=="all"&&qlkCh(sc).fb;
  if(!x.kh&&!x.P.length)return `<div class="ql-card"><div class="ql-ct">${qlkIc(x.c)}${esc(x.c.nm)} <span class="ql-hint" style="font-weight:400">${esc(x.c.ac)}</span></div><p class="ql-empty">Kênh này chưa có kế hoạch ${cmMonL(x.mon)} và chưa có bài nào đã đăng.<br>Lead Content nhập kế hoạch ở ${fb?"Fanpage › Kế hoạch tháng":"TikTok › Kế hoạch tháng"} thì trang tự đo tiến độ.</p></div>`;
  const C5=["kh","len","pct","nol"];let h=(x.kh?"":`<div class="ql-alert">Chưa có kế hoạch ${cmMonL(x.mon)}${sc==="all"?"":" cho kênh này"}: Lead Content nhập ở ${fb?"Fanpage › Kế hoạch tháng":"Kế hoạch tháng"} thì có % hoàn thành.</div>`)+qlkHead(x)+qlkOver(x);
  if(sc==="all")h+=qlkBlk("So sánh các kênh",'<span class="ql-hint">bấm + để xem theo sản phẩm</span>',qlkTab("ch","Kênh",["kh","len","pct","can","bq","nol"],qlkRowsCh(x)));
  h+=`<div class="ql-g2">${qlkBlk("Tuyến",sc==="all"?'<span class="ql-hint">bấm + để xem theo kênh</span>':"",qlkTab("ty"+sc,"Tuyến",C5,qlkRowsTy(x),{pct:"Hoàn thành"}))}${qlkBlk("Người làm",`<span class="ql-hint">bấm + để xem theo ${sc==="all"?"kênh":"sản phẩm"}</span>`,qlkTab("ng"+sc,"Người làm",C5,qlkRowsNg(x),{pct:"Hoàn thành"}))}</div>`;
  if(sc!=="all"){const sp=qlkRowsSp(x,[sc]);if(sp.length)h+=qlkBlk("Sản phẩm","",qlkTab("sp"+sc,"Sản phẩm",["kh","len","pct","can","nol"],sp));h+=qlkList(x)}
  return h}

/* ---------- số liệu kênh: biểu đồ, ô chỉ số, thư viện ---------- */
function qlkLine(arr,dates,posts,col){const W=980,H=180,pl=52,pr=40,pt=14,pb=28,n=arr.length,max=Math.max(...arr,1)*1.1,pmax=posts?Math.max(...posts,1)*1.25:1;
  const X=i=>pl+(W-pl-pr)*i/Math.max(n-1,1),Y=v=>pt+(H-pt-pb)*(1-v/max),Y2=v=>pt+(H-pt-pb)*(1-v/pmax);
  const fmt=v=>v>=1e6?(v/1e6).toLocaleString("vi-VN",{maximumFractionDigits:1})+" tr":v>=1e3?Math.round(v/1e3)+"N":Math.round(v),line=arr.map((v,i)=>`${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" "),st=Math.max(1,Math.round(n/6));
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Biểu đồ theo ngày">
  ${[0,.33,.66,1].map(f=>max/1.1*f).map(t=>`<line x1="${pl}" x2="${W-pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="currentColor" stroke-opacity=".1"/><text x="${pl-8}" y="${Y(t)+4}" text-anchor="end">${fmt(t)}</text>`).join("")}
  ${dates.map((d,i)=>i%st===0?`<text x="${X(i)}" y="${H-8}" text-anchor="middle">${qlkDM(d)}</text>`:"").join("")}
  <polygon points="${X(0)},${Y(0)} ${line} ${X(n-1)},${Y(0)}" fill="${col}" fill-opacity=".12"/><polyline points="${line}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>
  ${posts?`<polyline points="${posts.map((v,i)=>`${X(i).toFixed(1)},${Y2(v).toFixed(1)}`).join(" ")}" fill="none" stroke="#0b2e59" stroke-width="2" stroke-linejoin="round"/>${[0,Math.round(pmax/1.25/2),Math.round(pmax/1.25)].map(t=>`<text x="${W-pr+8}" y="${Y2(t)+4}">${t}</text>`).join("")}`:""}</svg>`}
/* CEO 06/12: số liệu kênh theo ô thời gian trên cùng (PERIOD), so với kỳ trước cùng số ngày; ngày cuối không quá hôm nay và ngày có số mới nhất */
function qlkWinP(days){const keys=Object.keys(days||{}).sort();if(!keys.length)return null;const t=qlkToday();let end=PERIOD.to;if(end>keys[keys.length-1])end=keys[keys.length-1];if(end>t)end=t;
  const st=PERIOD.from;if(end<st)return null;return qlkWin(days,Math.round((Date.parse(end)-Date.parse(st))/864e5)+1,end)}
const qlkNoP=what=>`<div class="ql-alert">Chưa có số ${what} trong kỳ ${esc(pLabel())}. Chọn khoảng thời gian khác ở ô thời gian trên cùng.</div>`;
function qlkLib(rows,cols,id,what){const so=QLK.sort[id]||{},q=qlkNz(QLK.q);let R=rows.filter(r=>!q||qlkNz(r.m).includes(q)||qlkNz(r.w).includes(q));
  if(so.k)R=[...R].sort((a,b)=>((+b[so.k]||0)-(+a[so.k]||0))*so.d);const tot=R.length;R=R.slice(0,QLK.n);
  return `<div class="ql-scroll" data-qsk="${id}"><table class="ql-pt lib"><thead><tr><th>${what}</th>${cols.map(([k,t,num])=>`<th class="${num?"":"tl "}${so.k===k?"on":""}" ${num?`data-qso="${id}|${k}"`:""}>${t}${num?`<span class="so">${so.k===k?(so.d>0?"▼":"▲"):"▲▼"}</span>`:""}</th>`).join("")}</tr></thead><tbody>
  ${R.length?R.map(r=>`<tr><td><div class="ql-nm"><span class="ql-thumb">${r.icon}</span><span class="ql-pt2">${r.u?`<a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.m||"(Không có nội dung chữ)")}</a>`:`<b>${esc(r.m||"(Không có nội dung chữ)")}</b>`}<span class="ql-hint">${esc(r.t)}</span></span></div></td>${cols.map(([k,t,num,f])=>`<td class="${num?"":"tl"}">${f?f(r):nf(r[k])}</td>`).join("")}</tr>`).join(""):`<tr><td colspan="${cols.length+1}" class="ql-empty">Không có ${what.toLowerCase()} nào khớp.</td></tr>`}</tbody></table></div>
  ${tot>QLK.n?`<div style="text-align:center;padding:10px"><button type="button" class="ql-btn g" id="ql-more">Xem thêm (${tot-QLK.n})</button></div>`:""}`}
function qlkWriter(p,FP){const ov=(D().qlkViet||{})[p.id];if(ov)return ov;const sid=String(p.id).split("_")[1]||"",pf=(String(p.u||"").match(/pfbid\w+/)||[""])[0];
  const hit=FP.find(f=>f.link&&((sid&&f.link.includes(sid))||(pf&&f.link.includes(pf))||f.link===p.u));return hit?hit.nguoi:""}
function qlkFbLoad(){if(QLK.fbBusy||(QLK.fb&&Date.now()-QLK.fbAt<10*60*1000))return;QLK.fbBusy=true;
  svApi("/api/hub/blob/kenh_fb").then(r=>{QLK.fb=r||{pages:{}};QLK.fbAt=Date.now()}).catch(()=>{QLK.fb=QLK.fb||{pages:{},loi:1};QLK.fbAt=Date.now()}).finally(()=>{QLK.fbBusy=false;if(PAGE==="cm_qlk"&&!svTyping())qlkDraw();if((PAGE==="kq_kenh"||PAGE==="cm_tq")&&!svTyping())renderMain()})}
function qlkPerfFb(c){if(!QLK.fb)return `<div class="ql-card"><p class="ql-empty">Đang tải số liệu Facebook…</p></div>`;
  const pg=(QLK.fb.pages||{})[c.pid];
  if(!pg||!Object.keys(pg.days||{}).length){const known=Object.keys(QLK.fb.pages||{}).length;
    return `<div class="ql-card"><div class="ql-ct">${qlkIc(c)}${esc(c.nm)}<span class="ql-hint" style="font-weight:400">${esc(c.link)}</span></div><p class="ql-empty">${!known?"Máy chủ chưa gửi số Facebook lần nào. Số tự lấy mỗi sáng lúc 8 giờ 20, lần đầu có vào sáng mai.":!c.pid||!pg?"Page này chưa nằm trong tài khoản Facebook đã nối nên chưa lấy được số. Tài khoản quản trị page vào Meta Business Suite › Cài đặt › Trang, thêm page vào doanh nghiệp đã nối với web; sáng hôm sau web tự có số.":"Facebook chưa trả số cho page này: "+esc((pg.err||[]).join("; ")||"chưa rõ lý do")}</p></div>`}
  const w=qlkWinP(pg.days),k=QLK.pm.fb,FP=cmFpPosts(),posts=(pg.posts||[]).filter(p=>{const d=qlkVNDay(p.t);return d>=PERIOD.from&&d<=PERIOD.to}).sort((a,b)=>String(b.t).localeCompare(String(a.t)));
  if(!w)return qlkNoP("Facebook của page này");
  const per=w.dates.map(d=>posts.filter(p=>qlkVNDay(p.t)===d).length),f=i=>i===2?qlkDur(w.cur[i]):nf(w.cur[i]),can=qlkFull();
  const rows=posts.map(p=>({...p,w:qlkWriter(p,FP),t:"Đã đăng · "+qlkVNTime(p.t),icon:"f"})),NS=cmNS().filter(n=>n!=="Agency");
  const wSel=r=>r.w?`<span class="ql-nm">${qlkIcNg(r.w)}<span>${esc(r.w)}</span>${can&&(D().qlkViet||{})[r.id]?`<button type="button" class="ql-x" data-qw0="${esc(r.id)}" title="Bỏ chọn" aria-label="Bỏ người viết">✕</button>`:""}</span>`:can?`<select class="ql-wsel" data-qw="${esc(r.id)}" aria-label="Chọn người viết"><option value="">Chọn người viết</option>${NS.map(n=>`<option>${esc(n)}</option>`).join("")}</select>`:'<span class="ql-na">chưa ghép</span>';
  return `<div class="ql-card" style="margin-bottom:10px"><div class="ql-fl"><p class="ql-h3">Lượt xem và tương tác · ${esc(pg.name||c.nm)}</p><span class="ql-sp"></span><span class="ql-pill ok">Tự lấy từ Facebook mỗi sáng</span><span class="ql-rng">${qlkDM(w.start)} – ${qlkDM(w.end)}</span></div>
  <div class="ql-mc">${QLK_FBM.map(([l,i])=>`<button type="button" class="${k===i?"on":""}" data-qpm="fb|${i}"><b>${f(i)}</b> ${qlkPc(w.cur[i],w.prev&&w.prev[i])}<span class="ql-lb">${l}</span></button>`).join("")}</div>
  <div style="margin-top:10px">${qlkLine(w.series[k],w.dates,QLK.act?per:null,"#1877f2")}</div>
  <div class="ql-lg"><span><i style="border-color:#1877f2"></i>${QLK_FBM.find(x=>x[1]===k)[0]} mỗi ngày</span>${QLK.act?'<span><i style="border-color:#0b2e59"></i>Số bài đăng mỗi ngày (trục phải)</span>':""}<span class="ql-sp"></span><label class="ql-tg"><input type="checkbox" id="ql-act" ${QLK.act?"checked":""}> Hoạt động đăng</label></div>
  <p class="ql-hint" style="margin:6px 0 0">% xanh/đỏ so với ${w.dates.length} ngày trước đó${w.prev?` (${qlkDM(w.ps)} – ${qlkDM(w.pe)})`:""}. Số khớp Meta Business Suite, cập nhật lần cuối ${esc(qlkVNTime(QLK.fb.at))}.</p></div>
  ${qlkBlk("Thư viện nội dung",`<span class="ql-hint">${posts.length} bài trong kỳ (máy lấy bài 35 ngày gần nhất) · người viết là người được giao viết bài, không phải người bấm đăng</span><span class="ql-sp"></span><input class="ql-q" id="ql-q" placeholder="Tìm bài, người viết (Enter)" value="${esc(QLK.q)}">`,
   qlkLib(rows,[["w","Người viết",0,wSel],["v","Lượt xem",1],["r","Người xem",1],["vv","Xem video ≥3s",1],["re","Cảm xúc",1],["c","Bình luận",1],["s","Chia sẻ",1],["cl","Lượt click",1]],"fblib","Bài"))}`}
const qlkVNDay=t=>{const x=new Date(t);if(isNaN(x))return String(t||"").slice(0,10);const v=new Date(x.getTime()+7*3600e3);return v.toISOString().slice(0,10)};
const qlkVNTime=t=>{const x=new Date(t);if(isNaN(x))return String(t||"");const v=new Date(x.getTime()+7*3600e3).toISOString();return `${+v.slice(8,10)}/${+v.slice(5,7)} ${v.slice(11,16)}`};
function qlkNapBox(c,o){const has=!!o;return `<div class="ql-nap"><div><p class="ql-h3">${has?"Số liệu từ file đã nạp":"Chưa nạp báo cáo TikTok cho kênh này"}</p>
  <p class="ql-hint" style="margin:4px 0 0">${has?`Nạp lần cuối ${esc(o.at||"")}${o.by?" · "+esc(o.by):""}${o.shopRg&&o.shopRg[0]?` · file Shop ${qlkDM(o.shopRg[0])} – ${qlkDM(o.shopRg[1])}`:""}<br>`:"TikTok không cho lấy số tự động. "}Thứ Hai hằng tuần tải file từ <b>ngày 01 của tháng đến Chủ nhật vừa qua</b>, rồi nạp vào đây; thứ Hai rơi vào ngày 1–7 thì nạp thêm file trọn tháng trước. Nạp lại thì số mới thay số cũ, không bị cộng trùng.</p></div><span class="ql-sp"></span>
  ${qlkFull()||qlkOwn(c.k)?`<label class="ql-btn ${has?"g":""}">Nạp báo cáo TikTok<input type="file" accept=".zip,.xlsx,.xls,.csv" multiple data-qnap="${esc(c.k)}" hidden></label>`:""}</div>
  ${has?"":`<ol class="ql-huong"><li>Vào TikTok Studio › Phân tích, chọn khoảng ngày từ 01 của tháng đến Chủ nhật vừa qua, bấm <b>Tải dữ liệu về</b> ở từng tab Tổng quan, Nội dung, Người xem, Follower.</li><li>Muốn có GMV từng video mà trợ lý chưa nạp: TikTok Shop (Seller Center) › Phân tích › Video › <b>Xuất dữ liệu</b>.</li><li>Bấm <b>Nạp báo cáo TikTok</b>, chọn hết các file vừa tải một lần, file nén (.zip) để nguyên không cần giải nén. Trang tự nhận từng loại file.</li></ol>`}`}
const qlkOwn=k=>{const p=(D().kenhPT||{})[k]||{};return !!ME&&(p.chinh===ME.id||p.phu===ME.id)};
function qlkPerfTt(c){const o=(D().kenhTT||{})[c.k];if(!o)return `<div class="ql-card">${qlkNapBox(c,null)}</div>`;
  const days={};Object.keys(o.days||{}).forEach(d=>days[d]=QLK_TTK.map(k=>+(o.days[d][k])||0));const w=qlkWinP(days),k=QLK.pm.tt;
  const ag=qlkAgShop(c),shop=ag||o.shop||[],gmv=qlkS(shop.map(v=>v.gmv)),V=cmVids().filter(v=>v.src==="card"),byId={};(o.vids||[]).forEach(v=>byId[v.id]=Object.assign({},v));shop.forEach(v=>byId[v.id]=Object.assign(byId[v.id]||{},{id:v.id,ten:byId[v.id]&&byId[v.id].ten||v.ten,t:byId[v.id]&&byId[v.id].t||v.t,vv:Math.max(+v.vv||0,+(byId[v.id]||{}).vv||0),don:v.don,gmv:v.gmv,xh:v.xh}));
  const rows=Object.values(byId).map(v=>{const card=V.find(x=>(x.tid&&x.tid===v.id)||(x.link&&x.link.includes(v.id)));return {m:v.ten||(card&&card.ten)||"Video "+v.id,u:v.u||(c.ac?`https://www.tiktok.com/${c.ac}/video/${v.id}`:""),t:v.t?"Đăng "+(/^\d{4}-\d{2}-\d{2}/.test(v.t)?qlkDM(v.t.slice(0,10)):v.t):"",w:card?card.nguoi:"",sp:card&&card.sp?cmSpN(card.sp):"",v:+v.vv||0,lk:+v.lk||0,cm:+v.cm||0,sh:+v.sh||0,xh:+v.xh||0,don:+v.don||0,gmv:+v.gmv||0,icon:"♪"}}).sort((a,b)=>b.v-a.v);
  const tot=k=>k==="gmv"?gmv:w?w.cur[QLK_TTK.indexOf(k)]:0,pv=k=>k==="gmv"||!w||!w.prev?null:w.prev[QLK_TTK.indexOf(k)];
  const fo=Object.keys(o.days||{}).sort().reverse().map(d=>o.days[d].fo).find(v=>v!=null);
  const nap=qlkFull()||qlkOwn(c.k)?`<label class="ql-btn g">Nạp báo cáo TikTok<input type="file" accept=".zip,.xlsx,.xls,.csv" multiple data-qnap="${esc(c.k)}" hidden></label>`:"",napT=`<span class="ql-hint">Nạp lần cuối ${esc(o.at||"")}${o.by?" · "+esc(o.by):""}</span>`;
  return `${w?`<div class="ql-card" style="margin-bottom:10px"><div class="ql-fl"><p class="ql-h3">Số liệu chính · ${esc(c.nm)} ${esc(c.ac)}</p><span class="ql-rng">${qlkDM(w.start)} – ${qlkDM(w.end)}</span><span class="ql-sp"></span>${napT}${nap}</div>
   <div class="ql-ttm">${QLK_TTM.map(([kk,l])=>`<button type="button" class="${k===kk?"on":""}" data-qpm="tt|${kk}"><span class="ql-lb">${l}</span><b>${kk==="gmv"?nf(gmv)+" đ":nf(tot(kk))}</b>${kk==="gmv"?`<span class="ql-na">${ag?"trợ lý nạp từ TikTok Shop":"theo file Shop"}</span>`:qlkPc(tot(kk),pv(kk))}</button>`).join("")}</div>
   <div style="margin-top:6px">${k==="gmv"?'<p class="ql-empty">GMV lấy theo tổng từng video trong file TikTok Shop, không có theo ngày.</p>':qlkLine(w.series[QLK_TTK.indexOf(k)],w.dates,null,"#14b8a6")}</div>
   <p class="ql-hint" style="margin:6px 0 0">% xanh/đỏ so với ${w.dates.length} ngày trước đó${w.prev?"":" (chưa có số kỳ trước: nạp thêm file cũ hơn)"}.</p></div>`:`<div class="ql-card" style="margin-bottom:10px">${qlkNapBox(c,o)}</div>`+(Object.keys(days).length?qlkNoP("TikTok Studio"):`<div class="ql-alert">Chưa có file Tổng quan TikTok Studio nên chưa vẽ được số theo ngày.</div>`)}
  ${fo!=null||w||o.act||o.gender?qlkFollow(o,fo,tot("fd"),pv("fd")):""}
  ${qlkBlk("Video đã đăng",`<span class="ql-hint">ghép theo link video với thẻ video trên web để biết người làm, sản phẩm</span><span class="ql-sp"></span><input class="ql-q" id="ql-q" placeholder="Tìm video, người làm (Enter)" value="${esc(QLK.q)}">`,
   qlkLib(rows,[["w","Người làm",0,r=>r.w?`<span class="ql-nm">${qlkIcNg(r.w)}<span>${esc(r.w)}</span></span>`:'<span class="ql-na">chưa ghép</span>'],["sp","Sản phẩm",0,r=>esc(r.sp||"—")],["v","Lượt xem",1],["lk","Lượt thích",1],["cm","Bình luận",1],["sh","Chia sẻ",1],["xh","Xem hết",1,r=>r.xh?qlkF1(r.xh)+"%":"-"],["don","Đơn",1],["gmv","GMV",1,r=>nf(r.gmv)+" đ"]],"ttlib","Video"))}`}
/* Follower TikTok (CEO 06/12: trình bày lại, đặt ngay dưới số liệu chính): tổng, mới trong kỳ, giờ hoạt động, giới tính, khu vực */
function qlkFollow(o,fo,fd,pfd){const pc=v=>Math.round(v*100)+"%",G={female:"Nữ",male:"Nam",other:"Khác"},T={vn:"Việt Nam",others:"Khác"},nm=x=>T[qlkNz(x)]||G[qlkNz(x)]||x,box=(t,b)=>`<div class="ql-fo"><span class="ql-lb">${t}</span>${b}</div>`,B=[];
  B.push(box("Tổng follower",`<b class="ql-num">${fo!=null?nf(fo):"-"}</b><span class="ql-hint">Mới trong kỳ <b style="color:var(--ink)">${fd>0?"+":""}${nf(fd)}</b> ${qlkPc(fd,pfd)}</span>`));
  if(o.act&&o.act.some(v=>v>0)){const mx=Math.max(...o.act),top=o.act.map((v,h)=>[h,v]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);
    B.push(box("Giờ follower hoạt động",`<div class="ql-hrs">${o.act.map((v,h)=>`<i title="${h}h: ${nf(v)} người" style="height:${Math.max(4,Math.round(v/mx*100))}%;background:${top.includes(h)?"#14b8a6":"#cfe9e5"}"></i>`).join("")}</div><div class="ql-hrl"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div><span class="ql-hint">Nhiều nhất: <b style="color:var(--ink)">${top.map(h=>h+"h").join(", ")}</b></span>`))}
  if(o.gender){const L=o.gender.filter(x=>x[1]>0),C=["#ec4899","#3b82f6","#a3a3a3"];B.push(box("Giới tính",`<div class="ql-stk">${L.map((x,i)=>`<i style="width:${x[1]*100}%;background:${C[i%3]}"></i>`).join("")}</div><div class="ql-leg2">${L.map((x,i)=>`<span><i style="background:${C[i%3]}"></i>${esc(nm(x[0]))} <b>${pc(x[1])}</b></span>`).join("")}</div>`))}
  if(o.terr){const L=o.terr.filter(x=>x[1]>=0.01).slice(0,4);B.push(box("Khu vực",L.map(x=>`<div class="ql-tr"><span>${esc(nm(x[0]))}</span><span class="ql-bar"><i style="width:${x[1]*100}%"></i></span><b>${pc(x[1])}</b></div>`).join("")))}
  return `<div class="ql-card" style="margin-bottom:10px"><div class="ql-fl"><p class="ql-h3">Follower</p><span class="ql-sp"></span><span class="ql-hint">theo file Follower nạp gần nhất</span></div><div class="ql-fos">${B.join("")}</div></div>`}
/* GMV từng video do trợ lý nạp vào trang TikTok mỗi ngày (kho tts_range "videos"), theo kỳ đang xem và đúng tài khoản kênh */
function qlkAgShop(c){if(typeof ttsMerge!=="function"||typeof TSB==="undefined")return null;
  if(!TSB.all){if(!QLK.tsb&&typeof tsbLoadAll==="function"){QLK.tsb=1;tsbLoadAll().then(()=>{if(PAGE==="cm_qlk"&&!svTyping())qlkDraw()}).catch(()=>{})}return null}
  const h=String(c.ac||"").replace("@","").toLowerCase(),MG=h?ttsMerge("videos",PERIOD.from,PERIOD.to):null;if(!MG)return null;
  const L=(MG.data.top||[]).filter(v=>String(v.u||"").replace("@","").toLowerCase()===h).map(v=>({id:String(v.id),ten:v.t||"",t:v.post||"",vv:+v.vv||0,don:+v.don||0,gmv:+v.gmv||0}));return L.length?L:null}
function qlkSo(c){return c.fb?qlkPerfFb(c):qlkPerfTt(c)}

/* ---------- thêm kênh bằng link ---------- */
const qlkFbPages=()=>Object.entries((QLK.fb||{}).pages||{}).map(([id,p])=>({id,n:p.name||id,u:String(p.user||"").toLowerCase()}));
/* tên trong link Facebook (facebook.com/Aill.vn) -> mã page đã nối; máy chủ gửi kèm tên này (user) mỗi sáng */
const qlkUser=u=>(String(u||"").split(/facebook\.com\//i)[1]||"").split(/[/?#]/)[0].toLowerCase();
const qlkPidLink=link=>{const n=qlkUser(link);return n?((qlkFbPages().find(x=>x.u&&x.u===n)||{}).id||""):""};
function qlkCheck(u){u=String(u||"").trim();if(!u)return {err:"Dán link trang Facebook hoặc kênh TikTok vào ô trên."};
  if(/tiktok\.com/i.test(u)){const h=(u.match(/@([\w.]+)/)||[])[1];if(!h)return {err:"Link TikTok cần có dạng tiktok.com/@tenkenh."};
    return {pf:"tt",nm:"TikTok @"+h,link:"https://www.tiktok.com/@"+h,msg:`Đã nhận kênh TikTok <b>@${esc(h)}</b>. TikTok không cho lấy số tự động, nên kênh sẽ có nút nạp file TikTok Studio và TikTok Shop như các kênh TikTok khác.`}}
  if(/facebook\.com|fb\.com/i.test(u)){const id=(u.match(/(?:id=|facebook\.com\/)(\d{8,})/)||[])[1],slug=qlkNz((u.split(/facebook\.com\//i)[1]||"").split(/[/?#]/)[0]).replace(/[^a-z0-9]/g,""),nz=s=>qlkNz(s).replace(/[^a-z0-9]/g,"");
    const un=qlkUser(u),p=qlkFbPages().find(x=>id&&x.id===id)||qlkFbPages().find(x=>un&&x.u===un)||qlkFbPages().filter(x=>slug&&slug.length>4&&(nz(x.n).includes(slug)||slug.includes(nz(x.n)))).sort((a,b)=>Math.abs(nz(a.n).length-slug.length)-Math.abs(nz(b.n).length-slug.length))[0];
    if(p)return {pf:"fb",nm:p.n,pid:p.id,link:u,ok:1,msg:`Tìm thấy page <b>${esc(p.n)}</b> trong tài khoản Facebook đã nối. Số liệu tự lấy mỗi sáng, không cần nhờ ai.`};
    return {pf:"fb",nm:"Page "+(id||slug||"mới"),pid:id||"",link:u,ok:0,msg:`Page này <b>chưa nằm trong tài khoản Facebook đã nối</b> nên chưa lấy số được. Cách làm: tài khoản quản trị page vào <b>Meta Business Suite › Cài đặt › Trang</b>, thêm page vào doanh nghiệp đã nối với web, rồi bấm <b>Kiểm tra</b> lại vào sáng hôm sau. Vẫn có thể thêm kênh ngay để theo dõi kế hoạch.`}}
  return {err:"Mới nhận link Facebook và TikTok. Link này chưa nhận ra kênh nào."}}
function qlkModal(){if(!QLK.kmo)return "";const r=QLK.kr,P=qlkFbPages(),ed=cmEd()||(ME&&ME.role==="admin");
  return `<div class="ql-mdw" id="ql-mdw"><div class="ql-md" role="dialog" aria-label="Danh sách kênh">
  <div class="ql-fl"><p class="ql-h3" style="font-size:17px">Danh sách kênh</p><span class="ql-sp"></span><button type="button" class="ql-clr" id="ql-kclose">Đóng ✕</button></div>
  <div class="ql-scroll ql-tbx"><table class="ql-pt"><thead><tr><th>Kênh</th><th class="tl">Link</th><th class="tl">Cách lấy số</th><th class="tl">Tình trạng</th></tr></thead><tbody>
  ${CHANNELS.map(ch=>{const c=qlkCh(ch.k),o=(D().kenhTT||{})[c.k],pg=c.fb&&QLK.fb?(QLK.fb.pages||{})[c.pid]:null;return `<tr><td><div class="ql-nm">${qlkIc(c,true)}<span>${esc(c.nm)} <span class="ql-hint">${esc(c.ac)}</span></span></div></td><td class="tl">${c.link?`<a href="${esc(c.link)}" target="_blank" rel="noopener">${esc(c.link.replace(/^https?:\/\/(www\.)?/,""))}</a>`:'<span class="ql-na">chưa có link</span>'}</td><td class="tl">${c.fb?"Tự động mỗi sáng":"Nạp file TikTok Studio, TikTok Shop"}</td><td class="tl">${c.fb?(pg?'<span class="ql-pill ok">Đang lấy số</span>':'<span class="ql-pill mau">Chờ cấp quyền</span>'):(o?`<span class="ql-pill ok">Đã nạp ${esc(String(o.at||"").split(" ").pop())}</span>`:'<span class="ql-pill mau">Chưa nạp file</span>')}</td></tr>`}).join("")}</tbody></table></div>
  <p style="margin:14px 0 0"><a class="ql-btn" href="${esc(kqUrl("nd"))}" target="_blank" rel="noopener" style="text-decoration:none">＋ Thêm, sửa, nối kênh ở Quản lý Kênh &amp; TKQC ↗</a></p>
  <details style="margin-top:14px"><summary class="ql-hint" style="cursor:pointer">Page Facebook đang nối với web (${P.length} page)</summary><div class="ql-pgl">${P.map(p=>`<span>${esc(p.n)}</span>`).join("")}</div></details>
  </div></div>`}
function qlkAddKenh(){const r=QLK.kr;if(!r||r.err)return;let n=r.nm;while(CHANNELS.some(c=>c.k===n))n+=" 2";
  DB.mutate(ME.name,"thêm kênh "+n,d=>{d.kenhThem=d.kenhThem||[];d.kenhThem.push({k:n,short:n,needId:r.pf==="tt",acc:r.pf==="tt"?r.nm.replace("TikTok @",""):n,by:ME.name,at:new Date().toLocaleString("vi-VN")});d.qlkKenh=d.qlkKenh||{};d.qlkKenh[n]={link:r.link,pid:r.pid||""}});
  if(typeof kenhSync==="function")kenhSync();QLK.kmo=false;QLK.kl="";QLK.kr=null;QLK.ch=n;toast("Đã thêm kênh "+n);qlkDraw()}

/* ---------- báo cáo ---------- */
function qlkReport(){const mm=+QLK.m.slice(5);return QLK.V.map(k=>{const x=qlkSt(k),m=x.m,c=x.c;let s;
  if(!m.kh)s=`• ${c.nm}: chưa có kế hoạch tháng${m.len?", đã lên "+m.len+" bài":", chưa có bài nào có link"}.`+(m.nol?` ${m.nol} bài đã đăng chưa dán link.`:"");
  else{const red=x.PL.flatMap(p=>p.ty).map(t=>t.ten).filter(t=>!x.P.some(p=>p.link&&p.tuyen===t));
    s=`• ${c.nm}: đã lên ${m.len}/${m.kh} (${qlkFp(m.pct)}), tới hết ${x.day}/${mm} cần ${m.can}${m.len<m.can?", chậm "+(m.can-m.len)+" bài":", đúng tiến độ"}. Cùng kỳ tháng trước ${m.pl} bài.`+(m.nol?` ${m.nol} bài chưa dán link.`:"")+(red.length?` Tuyến chưa có bài: ${red.join(", ")}.`:"")}
  if(c.fb&&QLK.fb){const pg=(QLK.fb.pages||{})[c.pid];if(pg&&Object.keys(pg.days||{}).length){const w=qlkWinP(pg.days);if(w)s+=` Facebook ${qlkDM(w.start)} – ${qlkDM(w.end)}: ${nf(w.cur[0])} lượt xem${w.prev?" ("+(qlkPct(w.cur[0],w.prev[0])>=0?"tăng ":"giảm ")+Math.round(Math.abs(qlkPct(w.cur[0],w.prev[0])||0))+"%)":""}, ${nf(w.cur[4])} người theo dõi mới.`}}
  return s}).join("\n")}
function qlkBc(){const mm=+QLK.m.slice(5),day=qlkDay(QLK.m),txt=qlkReport(),sv=(D().qlkNhanXet||{})[QLK.m]||{},last=(D().qlkBaoCao||[]).filter(b=>b.mon===QLK.m).slice(-1)[0];if(QLK.nx[QLK.m]==null)QLK.nx[QLK.m]=sv.text||"";
  const lead=cmEd()||(ME&&ME.role==="lead");
  return `<div class="ql-card"><div class="ql-ct"><span class="ql-ic" style="background:#f08c00">BC</span>Báo cáo · số tính tới hết ${day}/${mm}</div><div class="ql-hint" style="margin-bottom:8px">Phần số trang tự viết theo từng kênh. Lead Content chỉ viết thêm nhận xét rồi gửi CEO.</div>
  <div class="ql-rp">${esc(txt)}</div>
  ${lead?`<label style="display:block;margin-top:12px"><span class="ql-lb">Nhận xét của Lead Content</span><textarea id="ql-nx" class="ql-ta" placeholder="Kỳ này làm tốt gì, vướng gì, kỳ sau ưu tiên gì">${esc(QLK.nx[QLK.m])}</textarea></label>
  <div style="display:flex;gap:8px;margin-top:10px;align-items:center"><button type="button" class="ql-btn" id="ql-gui">Gửi báo cáo cho CEO</button><button type="button" class="ql-btn g" id="ql-luu">Lưu nhận xét</button><span class="ql-hint">${last?`Gửi lần cuối ${esc(last.at)} · ${esc(last.by)}`:""}</span></div>`
  :(sv.text?`<p class="ql-lb" style="margin:12px 0 4px">Nhận xét của Lead Content</p><div class="ql-rp">${esc(sv.text)}</div>`:"")+(last?`<p class="ql-hint">Gửi lần cuối ${esc(last.at)} · ${esc(last.by)}</p>`:"")}</div>`}

/* ---------- nạp file TikTok ---------- */
async function qlkNap(k,files){if(typeof XLSX==="undefined"){toast("Chưa tải được thư viện đọc Excel (cần mạng)");return}
  const today=qlkToday(),got={days:{},vids:[],shop:null,act:null,dist:{}},bad=[],L=[];
  /* file nén TikTok Studio (.zip): đọc thẳng các file bên trong, không cần giải nén */
  for(const f of files){const buf=new Uint8Array(await f.arrayBuffer());
    if(/\.zip$/i.test(f.name)){try{const z=XLSX.CFB.read(buf,{type:"array"});z.FileIndex.forEach((e,i)=>{if(e.type===2&&/\.(csv|xlsx|xls)$/i.test(e.name)&&e.content)L.push({name:f.name+" › "+e.name,buf:new Uint8Array(e.content)})})}catch(e){bad.push(f.name)}}
    else L.push({name:f.name,buf})}
  for(const f of L){
    let wb;try{wb=XLSX.read(f.buf,/\.csv$/i.test(f.name)?{type:"array",raw:true}:{type:"array"})}catch(e){bad.push(f.name);continue}
    let any=false;wb.SheetNames.forEach(n=>{const r=qlkParseSheet(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:""}),today);
      if(r.kind==="days"){got.days=qlkMergeDays(got.days,r.days,Infinity);any=true}else if(r.kind==="vids"){got.vids.push(...r.vids);any=true}else if(r.kind==="shop"){got.shop=r;any=true}
      else if(r.kind==="act"){got.act=r.act;any=true}else if(r.kind==="dist"){got.dist[r.what]=r.rows;any=true}});
    if(!any)bad.push(f.name)}
  const nd=Object.keys(got.days).length;if(!nd&&!got.vids.length&&!got.shop&&!got.act&&!Object.keys(got.dist).length){toast("Không nhận ra file nào: "+bad.join(", ")+". Cần file tải từ TikTok Studio hoặc TikTok Shop.");return}
  DB.mutate(ME.name,"nạp báo cáo TikTok kênh "+k,d=>{d.kenhTT=d.kenhTT||{};const o=d.kenhTT[k]=d.kenhTT[k]||{};if(nd)o.days=qlkMergeDays(o.days,got.days,Infinity);/* chị Hoa 19/12/2026: giữ hết các ngày và video, không bỏ số cũ */
    if(got.vids.length){const m={};(o.vids||[]).concat(got.vids).forEach(v=>m[v.id]=v);o.vids=Object.values(m).sort((a,b)=>String(b.t||"").localeCompare(String(a.t||"")))}
    if(got.shop){o.shop=got.shop.vids.slice(0,300);o.shopRg=[got.shop.tu,got.shop.den]}if(got.act)o.act=got.act;if(got.dist.gender)o.gender=got.dist.gender;if(got.dist.terr)o.terr=got.dist.terr.slice(0,8);o.at=new Date().toLocaleString("vi-VN");o.by=ME.name});
  toast(`Đã nạp: ${nd?nd+" ngày số liệu":""}${got.vids.length?(nd?", ":"")+got.vids.length+" video Studio":""}${got.shop?((nd||got.vids.length)?", ":"")+got.shop.vids.length+" video Shop":""}${got.act||Object.keys(got.dist).length?", số follower (giờ hoạt động, giới tính, khu vực)":""}${bad.length?". Bỏ qua: "+bad.join(", "):""}`);qlkDraw()}

/* ---------- khung trang ---------- */
function qlkCss(){if(document.getElementById("ql-css"))return;const s=document.createElement("style");s.id="ql-css";s.textContent=`
.qlk{--card:#fff;--ink:#1f2329;--mut:#7a8190;--ln:#edf0f3;--soft:#f5f7fa;--blue:#1d6fe8;--grn:#16a34a;--red:#e5383b;--org:#f08c00;color:var(--ink)}
.qlk *{box-sizing:border-box;min-width:0}.qlk a{color:var(--blue);text-decoration:none}.qlk svg text{font:11.5px var(--f,system-ui);fill:var(--mut)}
.qlk .ql-sp{flex:1}.ql-hint{color:var(--mut);font-size:12.5px}.ql-lb{color:var(--mut);font-size:13px;white-space:nowrap}.ql-h3{font-weight:600;font-size:15px;margin:0}
.ql-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}.ql-sel{font:inherit;padding:7px 10px;border:1px solid var(--ln);border-radius:6px;background:var(--card);color:var(--ink);min-height:36px;width:auto}
.ql-tabs{display:inline-flex;background:var(--soft);border-radius:8px;padding:3px;gap:2px;flex-wrap:wrap}
.ql-tabs button{border:1px solid transparent;background:none;font:inherit;color:var(--mut);padding:7px 11px;border-radius:6px;cursor:pointer;white-space:nowrap;display:flex;align-items:center;gap:6px;min-height:36px}
.ql-tabs button.on{background:var(--card);color:var(--blue);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.06);border-color:var(--ln)}
.ql-tabs.ch{margin-bottom:14px;background:var(--card);border:1px solid var(--ln)}.ql-tabs.ch button.on{background:#eef4fe;border-color:transparent}
.ql-tabs .addk{border:1px dashed var(--blue);color:var(--blue);margin-left:6px}
.ql-ic{width:30px;height:30px;border-radius:50%;display:inline-grid;place-items:center;color:#fff;font-size:13px;font-weight:600;flex:none}.ql-ic.s{width:22px;height:22px;font-size:11px}
.ql-card{background:var(--card);border:1px solid var(--ln);border-radius:8px;padding:12px 16px}
.ql-r3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:14px}.ql-ct{display:flex;align-items:center;gap:10px;font-weight:600;margin-bottom:12px}
.ql-kv{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px}.ql-num{font-size:20px;font-weight:600;white-space:nowrap;line-height:1.35}
.ql-num.blue{color:var(--blue)}.ql-num.grn{color:var(--grn)}.ql-num.red{color:var(--red)}
.ql-up,.ql-dn,.ql-na{font-size:12.5px;white-space:nowrap}.ql-up{color:var(--grn)}.ql-dn{color:var(--red)}.ql-na{color:var(--mut)}.ql-red{color:var(--red)}.ql-wn{color:var(--org);font-size:12.5px;white-space:nowrap}
.ql-main{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(0,1fr);gap:14px;margin-bottom:14px}
.ql-strip{display:flex;border-bottom:1px solid var(--ln);margin:14px 0 0;overflow:hidden}.ql-strip>div{flex:1;text-align:right;padding:6px 10px 10px;border-right:1px solid var(--ln)}.ql-strip>div:last-child{border-right:0}
.ql-strip .ql-lb,.ql-strip .ql-num,.ql-strip span{display:block;overflow:hidden;text-overflow:ellipsis}.ql-strip .ql-num{font-size:17px}
.ql-lg{display:flex;gap:16px;flex-wrap:wrap;font-size:12.5px;color:var(--mut);margin-top:6px;align-items:center}.ql-lg i{display:inline-block;width:18px;height:0;border-top:2px solid;vertical-align:middle;margin-right:6px}
.ql-box2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}.ql-box2>div{background:var(--soft);border-radius:8px;padding:10px 12px}
.ql-g2 .ql-pt th,.ql-g2 .ql-pt td{padding-left:6px;padding-right:6px}.ql-g2 .ql-pt th{font-size:12.5px}.ql-g2 .ql-pt th .so{margin-left:2px;font-size:9px}.ql-g2 .ql-pt td:first-child{padding-left:8px}.ql-g2 .ql-nm{gap:6px}
.ql-g2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;margin-bottom:14px}.ql-g2 .ql-blk{margin-bottom:0}
.ql-blk{background:var(--card);border:1px solid var(--ln);border-radius:8px;overflow:hidden;margin-bottom:14px}.ql-bh{display:flex;align-items:center;gap:10px;padding:10px 16px;flex-wrap:wrap}.ql-bh .ql-h3{font-size:16px}
.ql-scroll{overflow:auto;max-height:560px}
/* bảng thư viện bài/video gọn (CEO 06/12: chữ nhỏ lại, khung rộng đủ cột) */
.ql-pt.lib{width:100%;font-size:13px}.ql-pt.lib th{font-size:12px;padding:7px 6px}.ql-pt.lib td{padding:5px 6px}
.ql-pt.lib .ql-thumb{width:28px;height:28px;font-size:12px}.ql-pt.lib .ql-pt2{max-width:250px;font-size:13px}.ql-pt.lib .ql-hint{font-size:11.5px}
.ql-pt.lib .ql-wsel{font-size:12px;min-height:26px;padding:2px 6px}.ql-pt.lib td.auto-wrap{min-width:0;white-space:nowrap}.ql-scroll[data-qsk$="lib"]{max-height:calc(100vh - 150px)}.ql-scroll::-webkit-scrollbar{height:12px;width:10px}.ql-scroll::-webkit-scrollbar-thumb{background:#c3c8d1;border-radius:8px}.ql-scroll::-webkit-scrollbar-track{background:var(--soft)}
.qlk table{border-collapse:collapse;width:100%;margin:0}
.ql-pt th{background:#f4f6f8;color:var(--ink);font-weight:500;font-size:13px;text-align:right;padding:11px 10px;border-bottom:1px solid var(--ln);white-space:nowrap;cursor:pointer;user-select:none;position:sticky;top:0;z-index:2}
.qlk th{text-transform:none;letter-spacing:0}
.ql-pt th:first-child{text-align:left;cursor:default;left:0;z-index:3}.ql-pt th.tl,.ql-pt td.tl{text-align:left}.ql-pt th .so{color:#b6bcc6;font-size:11px;margin-left:4px}.ql-pt th.on .so{color:var(--blue)}
.ql-pt td{padding:9px 10px;border-bottom:1px solid var(--ln);text-align:right;white-space:nowrap;vertical-align:middle;background:var(--card)}
.ql-pt tbody tr:nth-child(even) td{background:#fafbfc}.ql-pt td:first-child{text-align:left;position:sticky;left:0;z-index:1}
.ql-pt .v{font-size:14px}.ql-pt .c{font-size:12px;line-height:1.5}.ql-pt tr.kid td{font-size:13px}.ql-pt tr.kid td:first-child{padding-left:44px}
.ql-pl th{text-align:left;font-weight:500;font-size:12.5px;color:var(--mut);padding:9px 10px;border-bottom:1px solid var(--ln);white-space:nowrap;background:var(--card);position:sticky;top:0}.ql-pl td{padding:10px;border-bottom:1px solid var(--ln);white-space:nowrap}
.ql-pl td.wrap{white-space:normal;min-width:260px}
.ql-nm{display:flex;align-items:center;gap:9px}.ql-pm{border:0;background:none;color:var(--mut);font-size:16px;width:18px;padding:0;cursor:pointer;line-height:1;min-height:0}.ql-pm.no{visibility:hidden;cursor:default}
.ql-av{width:26px;height:26px;border-radius:50%;display:inline-grid;place-items:center;color:#fff;font-size:11px;font-weight:600;flex:none}
.ql-sq{width:26px;height:26px;border-radius:6px;display:inline-grid;place-items:center;background:var(--soft);color:var(--mut);font-size:12px;flex:none;border:1px solid var(--ln)}
.ql-mc{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-top:12px}
.ql-mc button{text-align:left;border:1px solid var(--ln);background:var(--card);border-radius:8px;padding:8px 12px;font:inherit;color:var(--ink);cursor:pointer}.ql-mc button b{font-size:18px;font-weight:600;white-space:nowrap}
.ql-mc button .ql-lb{display:block;margin-top:2px;overflow:hidden;text-overflow:ellipsis}.ql-mc button.on{border:2px solid #1877f2;padding:11px 13px}
.ql-fos{display:grid;grid-template-columns:1fr 1.4fr 1fr 1fr;gap:10px;margin-top:8px}.ql-fo{border:1px solid var(--ln);border-radius:8px;padding:8px 12px;display:flex;flex-direction:column;gap:6px;min-width:0}
.ql-hrs{display:flex;align-items:flex-end;gap:2px;height:40px}.ql-hrs i{flex:1;border-radius:2px 2px 0 0}.ql-hrl{display:flex;justify-content:space-between;font-size:11px;color:var(--mut)}
.ql-stk{display:flex;height:12px;border-radius:6px;overflow:hidden}.ql-leg2{display:flex;gap:14px;flex-wrap:wrap;font-size:13px}.ql-leg2 i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px}
.ql-tr{display:grid;grid-template-columns:70px 1fr 40px;gap:8px;align-items:center;font-size:13px;white-space:nowrap}.ql-tr b{text-align:right}.ql-bar{height:8px;background:var(--soft);border-radius:4px;overflow:hidden}.ql-bar i{display:block;height:100%;background:#14b8a6}
@media(max-width:900px){.ql-fos{grid-template-columns:1fr 1fr}}
.ql-ttm{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--ln);border-radius:8px;margin-top:8px;overflow:hidden}
.ql-ttm button{border:0;border-right:1px solid var(--ln);border-top:3px solid transparent;background:var(--card);font:inherit;color:var(--ink);padding:7px 6px;cursor:pointer;display:flex;flex-direction:column;gap:0;align-items:center}
.ql-ttm button:last-child{border-right:0}.ql-ttm button.on{border-top-color:#14b8a6;background:#f7fbfb}.ql-ttm b{font-size:18px;font-weight:600;white-space:nowrap}.ql-ttm .ql-lb{overflow:hidden;text-overflow:ellipsis;max-width:100%}
.ql-rng{background:var(--soft);border-radius:6px;padding:7px 12px;font-weight:500;white-space:nowrap}
.ql-tg{display:flex;align-items:center;gap:6px;color:var(--ink);cursor:pointer}.ql-tg input{width:18px;height:18px;accent-color:#1877f2;margin:0}
.ql-q{font:inherit;padding:7px 10px;border:1px solid var(--ln);border-radius:6px;background:var(--card);color:var(--ink);min-height:36px;width:240px}
.ql-pill{display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:500;white-space:nowrap}.ql-pill.ok{background:#e7f6ec;color:var(--grn)}.ql-pill.mau{background:#fdf0dc;color:#b45309}
.ql-fl{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:6px}
.ql-dd{position:relative}.ql-ddb{border:1px solid var(--ln);background:var(--card);color:var(--ink);border-radius:6px;padding:7px 12px;font:inherit;cursor:pointer;min-height:36px;white-space:nowrap}.ql-ddb.set{border-color:var(--blue);color:var(--blue)}
.ql-ddm{position:absolute;top:calc(100% + 4px);right:0;z-index:5;background:var(--card);border:1px solid var(--ln);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.1);padding:5px;min-width:210px}
.ql-ddm button{display:flex;width:100%;justify-content:space-between;gap:16px;border:0;background:none;color:var(--ink);font:inherit;padding:8px 10px;border-radius:6px;cursor:pointer;white-space:nowrap;min-height:36px}
.ql-ddm button:hover{background:var(--soft)}.ql-ddm button.on{color:var(--blue);font-weight:600}.ql-ddm em{font-style:normal;color:var(--mut)}
.ql-clr{border:0;background:none;color:var(--blue);font:inherit;cursor:pointer;min-height:36px}
.ql-empty{text-align:center;color:var(--mut);padding:28px;white-space:normal}
.ql-alert{background:#fef6ea;border:1px solid #f9dcae;border-radius:8px;padding:10px 14px;margin-bottom:14px;color:var(--ink)}
.ql-rp{white-space:pre-line;line-height:1.75;background:var(--soft);border-radius:8px;padding:12px 14px}
.ql-ta{font:inherit;width:100%;min-height:90px;padding:10px;border:1px solid var(--ln);border-radius:8px;background:var(--card);color:var(--ink)}
.ql-btn{display:inline-flex;align-items:center;border:1px solid var(--blue);background:var(--blue);color:#fff;border-radius:6px;padding:7px 14px;font:inherit;cursor:pointer;min-height:36px;white-space:nowrap}.ql-btn.g{background:var(--card);color:var(--blue)}
.ql-mdw{position:fixed;inset:0;background:rgba(15,20,30,.35);display:grid;place-items:start center;padding:60px 16px;z-index:200;overflow:auto}
.ql-md{background:var(--card);border-radius:10px;padding:18px 20px;width:min(980px,100%);box-shadow:0 20px 50px rgba(0,0,0,.2)}.ql-tbx{border:1px solid var(--ln);border-radius:8px}
.ql-kres{display:flex;gap:12px;align-items:center;margin-top:12px;padding:12px 14px;border-radius:8px;background:#eef8f1;border:1px solid #c9e9d3}.ql-kres.warn{background:#fef6ea;border-color:#f9dcae}.ql-kres>div{flex:1;line-height:1.6}
.ql-pgl{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.ql-pgl span{background:var(--soft);border-radius:999px;padding:3px 10px;font-size:12.5px;white-space:nowrap}
.ql-thumb{width:38px;height:38px;border-radius:6px;background:var(--soft);display:inline-grid;place-items:center;color:var(--mut);flex:none;border:1px solid var(--ln)}
.ql-pt2{display:flex;flex-direction:column;max-width:360px}.ql-pt2 a,.ql-pt2 b{color:var(--ink);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ql-wsel{font:inherit;font-size:13px;padding:4px 8px;border:1px dashed var(--org);border-radius:6px;background:var(--card);color:#b45309;min-height:32px;width:auto}
.ql-x{border:0;background:none;color:var(--mut);cursor:pointer;padding:0 4px;min-height:0}
.ql-nap{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.ql-huong{margin:12px 0 0 18px;padding:0;line-height:1.9}.ql-pad{padding:0 16px 16px}
@media(max-width:1050px){.ql-r3,.ql-main,.ql-g2{grid-template-columns:1fr}.ql-mc{grid-template-columns:repeat(3,minmax(0,1fr))}.ql-ttm{grid-template-columns:repeat(4,minmax(0,1fr))}}
/* CEO 07/12: gọn lại, bớt khoảng trống */
.ql-card{padding:10px 14px}.ql-r3,.ql-main,.ql-g2{gap:10px;margin-bottom:10px}.ql-blk{margin-bottom:10px}.ql-ct{margin-bottom:6px}
.ql-num{font-size:19px;line-height:1.25}.ql-strip{margin-top:8px}.ql-strip>div{padding:3px 10px 6px}.ql-lg{margin-top:4px}
.ql-box2{gap:8px;margin-bottom:8px}.ql-box2>div{padding:8px 10px}.ql-bh{padding:8px 14px}.ql-bh .ql-h3{font-size:15px}
.ql-pt th{padding:8px 10px}.ql-pt td{padding:6px 10px}.ql-pl th{padding:7px 10px}.ql-pl td{padding:7px 10px}.ql-tabs.ch{margin-bottom:10px}
.ql-top{margin-bottom:6px}.ql-pt .c{margin-left:6px;font-size:11.5px}.ql-pt td{padding:6px 8px;font-size:14px;line-height:1.35}.ql-pt th{padding:8px 8px;font-size:13px}.ql-pt .ql-av,.ql-pt .ql-ic.s{width:22px;height:22px;font-size:10px}.ql-pt .v{font-size:14px}.ql-alert{padding:7px 12px!important;margin-bottom:10px!important;font-size:13.5px}`;document.head.appendChild(s)}
function qlkBody(){const V=QLK.V,full=qlkFull();if(!V.length)return `<div class="ql-card"><p class="ql-empty">Chưa có kênh nào giao cho tài khoản này. Lead Content giao kênh ở Kế hoạch tháng TikTok (cột Giữ kênh).</p></div>`;
  if(QLK.ch!=="all"&&QLK.ch!=="bc"&&!V.includes(QLK.ch))QLK.ch=V.length>1?"all":V[0];if(QLK.ch==="all"&&V.length<2)QLK.ch=V[0];if(QLK.ch==="bc"&&!full)QLK.ch=V[0];
  const L=(V.length>1?[["all","Tất cả kênh"]]:[]).concat(V.map(k=>{const c=qlkCh(k);return [k,(c.fb?"Facebook · ":"TikTok · ")+c.nm]}),full?[["bc","Báo cáo"]]:[]);
  const one=QLK.ch!=="all"&&QLK.ch!=="bc",sub=QLK.sub[QLK.ch]||"so";
  const tabs=`<div class="ql-fl" style="margin-bottom:10px">${qlkDd("ch","Danh sách kênh",L,QLK.ch,()=>"")}${one?`<div class="ql-tabs">${[["so","Số liệu kênh"],["kh","Tiến độ kế hoạch"]].map(([k,t])=>`<button type="button" data-qsub="${k}" class="${sub===k?"on":""}">${t}</button>`).join("")}</div>`:""}<span class="ql-sp"></span><button type="button" id="ql-kopen" class="ql-btn g">Danh sách kênh</button><a class="ql-btn g" href="${esc(kqUrl("nd"))}" target="_blank" rel="noopener" style="text-decoration:none">＋ Thêm kênh ↗</a></div>`;
  if(QLK.ch==="bc")return tabs+qlkBc();if(QLK.ch==="all")return tabs+qlkKh("all");
  const c=qlkCh(QLK.ch);
  return tabs+(sub==="so"?qlkSo(c):qlkKh(QLK.ch))}
function qlkDraw(){const root=document.getElementById("ql-root");if(!root)return;const nx=document.getElementById("ql-nx");if(nx&&document.activeElement===nx)return;
  const keep={};root.querySelectorAll("[data-qsk]").forEach(e=>keep[e.dataset.qsk]=[e.scrollTop,e.scrollLeft]);
  QLK.pc={};QLK.V=qlkVis();root.innerHTML=qlkBody()+qlkModal();
  root.querySelectorAll("[data-qsk]").forEach(e=>{const k=keep[e.dataset.qsk];if(k){e.scrollTop=k[0];e.scrollLeft=k[1]}});qlkBind(root);
  if(!QLK.fb)qlkFbLoad()} /* luôn tải: tên page Facebook thật dùng cho nhãn kênh */
function qlkBind(r){const on=(sel,ev,fn)=>r.querySelectorAll(sel).forEach(e=>e[ev]=x=>fn(e,x));
  on("[data-qch]","onclick",b=>{QLK.ch=b.dataset.qch;QLK.t=QLK.l=QLK.dd="";QLK.q="";QLK.n=12;qlkDraw()});
  on("[data-qsub]","onclick",b=>{QLK.sub[QLK.ch]=b.dataset.qsub;QLK.q="";QLK.n=12;qlkDraw()});
  on("[data-qpm]","onclick",b=>{const [kd,k]=b.dataset.qpm.split("|");QLK.pm[kd]=kd==="fb"?+k:k;qlkDraw()});
  on("[data-qso]","onclick",b=>{const i=b.dataset.qso.lastIndexOf("|"),id=b.dataset.qso.slice(0,i),k=b.dataset.qso.slice(i+1),o=QLK.sort[id]||{};QLK.sort[id]=o.k===k?(o.d>0?{k,d:-1}:{}):{k,d:1};qlkDraw()});
  on("[data-qop]","onclick",b=>{if(b.classList.contains("no"))return;const k=b.dataset.qop;QLK.open.has(k)?QLK.open.delete(k):QLK.open.add(k);qlkDraw()});
  on("[data-qdd]","onclick",(b,e)=>{e.stopPropagation();QLK.dd=QLK.dd===b.dataset.qdd?"":b.dataset.qdd;qlkDraw()});
  on("[data-qpick]","onclick",(b,e)=>{e.stopPropagation();const v=b.dataset.qpick,i=v.indexOf("|");QLK[v.slice(0,i)]=v.slice(i+1);if(v.slice(0,i)==="ch"){QLK.t=QLK.l="";QLK.q="";QLK.n=12}QLK.dd="";qlkDraw()});
  on("#ql-clr","onclick",()=>{QLK.t=QLK.l="";qlkDraw()});
  on("#ql-act","onchange",s=>{QLK.act=s.checked;qlkDraw()});
  on("#ql-more","onclick",()=>{QLK.n+=20;qlkDraw()});on("#ql-q","onchange",s=>{QLK.q=s.value.trim();QLK.n=12;qlkDraw()});
  on("[data-qw]","onchange",s=>{const id=s.dataset.qw,v=s.value;if(!v)return;DB.mutate(ME.name,"ghi người viết bài Facebook",d=>{d.qlkViet=d.qlkViet||{};d.qlkViet[id]=v});toast("Đã ghi người viết: "+v);qlkDraw()});
  on("[data-qw0]","onclick",b=>{const id=b.dataset.qw0;DB.mutate(ME.name,"bỏ người viết bài Facebook",d=>{if(d.qlkViet)delete d.qlkViet[id]});qlkDraw()});
  on("[data-qnap]","onchange",x=>{const F=[...x.files];x.value="";if(F.length)qlkNap(x.dataset.qnap,F)});
  on("#ql-kopen","onclick",()=>{QLK.kmo=true;QLK.kr=null;qlkDraw()});on("#ql-kclose","onclick",()=>{QLK.kmo=false;qlkDraw()});
  on("#ql-mdw","onclick",(e,x)=>{if(x.target===e){QLK.kmo=false;qlkDraw()}});on("#ql-klink","oninput",e=>{QLK.kl=e.value});
  on("#ql-kcheck","onclick",()=>{QLK.kr=qlkCheck(QLK.kl);const a=document.activeElement;if(a)a.blur();qlkDraw()});on("#ql-kadd","onclick",qlkAddKenh);
  on("#ql-nx","oninput",e=>{QLK.nx[QLK.m]=e.value});
  on("#ql-luu","onclick",()=>{const t=QLK.nx[QLK.m]||"";DB.mutate(ME.name,"lưu nhận xét báo cáo kênh",d=>{d.qlkNhanXet=d.qlkNhanXet||{};d.qlkNhanXet[QLK.m]={text:t,by:ME.name,at:new Date().toLocaleString("vi-VN")}});toast("Đã lưu nhận xét")});
  on("#ql-gui","onclick",()=>{const t=QLK.nx[QLK.m]||"",txt=qlkReport(),at=new Date().toLocaleString("vi-VN"),ad=(D().users||[]).filter(u=>u.role==="admin"&&u.active!==false).map(u=>u.id);
    DB.mutate(ME.name,"gửi báo cáo kênh cho CEO",d=>{d.qlkNhanXet=d.qlkNhanXet||{};d.qlkNhanXet[QLK.m]={text:t,by:ME.name,at};d.qlkBaoCao=(d.qlkBaoCao||[]).concat([{mon:QLK.m,at,by:ME.name,text:txt,nx:t}]).slice(-30);
      notifyU(d,ad,"Báo cáo các kênh đã gửi. Mở Content & Media › Quản lý kênh › Danh sách kênh › Báo cáo để xem số từng kênh và nhận xét của Lead Content.","cm_qlk")});toast("Đã gửi báo cáo cho CEO");qlkDraw()})}
document.addEventListener("click",()=>{if(QLK.dd&&PAGE==="cm_qlk"){QLK.dd="";qlkDraw()}});
PAGES.cm_qlk=m=>{qlkCss();qlkDoiKenh();const t=qlkToday();let e=PERIOD.to;if(e>t&&PERIOD.from<=t)e=t;const mo=e.slice(0,7);if(QLK.m!==mo){QLK.m=mo;QLK.t=QLK.l=""}
  m.innerHTML=`<div class="qlk"><div class="ph"><div><h1>Quản lý kênh</h1><div class="ph-sub">Số liệu từng kênh và tiến độ kế hoạch tháng. Chỉ bài đã dán link mới tính là đã lên.</div></div></div>
  <div class="ql-top"><span class="ql-hint">Số liệu kênh theo ô thời gian trên cùng (${esc(pLabel())}). Tiến độ kế hoạch tháng ${+QLK.m.slice(5)}/${QLK.m.slice(0,4)} tính tới hết ngày ${qlkDay(QLK.m)}.</span></div>
  <div id="ql-root"></div></div>`;
  qlkDraw()};
/* Kế hoạch tháng TikTok › bảng Tuyến: gõ hoặc chọn tuyến đang có trên thẻ video và Tuyến nội dung */
if(typeof CM_SRC!=="undefined"){CM_SRC.tuyen=()=>[...new Set((D().tuyen||[]).map(t=>t.tuyen).concat((D().cards||[]).map(c=>c.tuyen)).concat(cmDm("tuyen")).filter(Boolean))];CM_SRCN.tuyen="tuyến"}
