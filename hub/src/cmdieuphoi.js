/* =====================================================================
   CONTENT › TIKTOK › ĐIỀU PHỐI (CEO duyệt demo 07/12/2026)
   - Mỗi video một dòng, TỰ SINH theo Chỉ tiêu từng người ở Kế hoạch tháng (d.cmPlan[tháng].nsp, r.sinh = số dòng đã sinh).
     Dòng = thẻ video (d.cards) nên Kho video, Tổng quan, Quản lý kênh đếm cùng một nguồn. Thêm / xóa dòng tự do, sửa ngay trên dòng.
   - Nhân sự dán link Drive = gửi Lead duyệt (bvGuiDuyet: báo Lead, hiện ở Việc hôm nay). Tên video = đúng tên file trên Drive
     (máy chủ /api/drive/names), ghi vào hookText nên Kho video hiện cùng tên.
   - Lead Content duyệt / cần sửa (có ô góp ý) ngay trong cửa sổ xem video. Chỉ Lead duyệt, duyệt xong là Chờ đăng (CEO 03/12).
   ===================================================================== */
const DPX={nb:"",ng:"",k:"",sp:"",st:"",late:0,open:"",gy:0,sel:new Set(),sync:0};
const DPX_ST=[["lam","Chưa làm","#6b7280","○"],["cho","Chờ duyệt","#7c3aed","⏳"],["sua","Cần sửa","#dc2626","✎"],["cd","Chờ đăng","#0d9488","⇪"],["dang","Đã đăng","#16a34a","✓"]];
const DPX_HT=["Quay mới","Reup","Nhân bản video win","Dựng AI (Worker)"];
const dpxLoai=h=>({"Reup":"reup","Nhân bản video win":"nhanban"})[h]||"moi";
const dpxHt=c=>c.cmHt||({reup:"Reup",nhanban:"Nhân bản video win",kho:"Video kho"})[loaiOf(c)]||"Quay mới";
const dpxSku=n=>{if(!n)return "";const L=(D().products||[]).concat(D().catalog||[]),f=s=>String(s||"").trim().toLowerCase(),x=L.find(s=>f(s.n)===f(n));return x?x.k:""};
const dpxSpN=c=>c.cmSp||cmSpN(c.sku);
const dpxFid=l=>{const m=String(l||"").match(/\/d\/([A-Za-z0-9_-]{10,})/)||String(l||"").match(/[?&]id=([A-Za-z0-9_-]{10,})/);return m?m[1]:""};
const dpxLead=()=>!!ME&&(ME.role==="admin"||can(ME,"viec.duyet"));
const dpxMaker=c=>c.nguoiEdit||c.nguoi||"";
const dpxTd=()=>{const t=new Date();return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0")};
const dpxHan=c=>+c.day?cmDayIso(c.thang||D().month,c.day):"";
const dpxLate=r=>(r.st==="lam"||r.st==="sua")&&!!r.han&&r.han<dpxTd();
const dpxNop=c=>{const h=(c.history||[]).find(e=>["dvd","dceo","dang","xong"].includes(e.to)||/gửi Lead duyệt/.test(e.txt||""));return h?cmIsoVN(h.t||h.at):c.nhapTay&&+c.createdAt?new Date(+c.createdAt+7*36e5).toISOString().slice(0,10):""};
const dpxTon=c=>!!c.repostOf||(typeof mixOf==="function"&&mixOf(c)==="ton")||c.loai==="kho";
const dpxStL=s=>(DPX_ST.find(x=>x[0]===s)||[])[1]||s;
const dpxPill=(s,btn)=>{const x=DPX_ST.find(z=>z[0]===s)||DPX_ST[0];return `<${btn?`button type="button" ${btn}`:"span"} class="dpx-pl" style="color:${x[2]};background:${x[2]}1a">${x[1]}${btn?" ▾":""}</${btn?"button":"span"}>`};
/* các dòng của tháng đang xem (nút thời gian đầu trang) + video tháng trước chưa xong hoặc đăng trong tháng này, để khớp Kho video / Tổng quan; nhân sự chỉ thấy dòng của mình */
function dpxRows(){const mon=cmMon(),V=new Map(cmVids().filter(v=>v.src==="card"&&!v.arch).map(v=>[v.id,v])),all=dpxLead()||cmEd();
 return (D().cards||[]).filter(c=>{const th=c.thang||D().month,v=V.get(c.id),n=dpxNop(c);return !!v&&chOf(c.kenh).needId&&(th===mon||n.startsWith(mon)||th<mon&&!(n&&n>mon)&&(v.st!=="dang"||String(v.dang).startsWith(mon)))}).filter(c=>(all||dpxMaker(c)===ME.id||c.nguoi===ME.id)).map(c=>{const v=V.get(c.id);
  return {c,id:c.id,st:v.st,ng:userName(dpxMaker(c))||"",uid:dpxMaker(c),k:c.kenh,sp:dpxSpN(c),han:dpxHan(c),link:c.linkFinal||c.linkVideo||"",ten:c.tenDrive||c.hookText||(c.khoMa&&((D().kho||[]).find(k=>k.ma===c.khoMa)||{}).ten)||"",them:!!c.cmThem,ton:dpxTon(c)||(c.thang||D().month)<mon&&!dpxNop(c).startsWith(mon)}})}
/* sửa thẻ nhập nhanh link bị ghi nhầm tháng cũ (lỗi tới 07/12: lấy tháng của thẻ cũ nhất) về tháng của ngày nhập */
function dpxFixThang(){if(!cmEd())return;const vm=t=>new Date(t+7*36e5).toISOString().slice(0,7),C=D().cards||[],bad=C.filter(c=>c.nhapTay&&+c.createdAt&&c.thang&&c.thang<vm(+c.createdAt));
 if(bad.length)DB.mutate(ME.name,"sửa tháng video nhập nhanh bị ghi nhầm tháng cũ "+bad.map(c=>c.id).join(","),d=>(d.cards||[]).forEach(c=>{if(c.nhapTay&&+c.createdAt&&c.thang&&c.thang<vm(+c.createdAt))c.thang=vm(+c.createdAt)}));
 /* video đã gửi duyệt trong tháng (nhập nhanh link, thẻ cũ…) lấp vào một dòng trống tự sinh cùng người, kênh, sản phẩm để không cộng thêm ngoài chỉ tiêu */
 const mk=c=>c.nguoiEdit||c.nguoi||"",emp=c=>c.cmPk&&!c.cmThem&&!(c.linkVideo||c.linkFinal||c.linkDang)&&["cg","edit"].includes(c.step)&&!(c.gopy||[]).length,
  cand=c=>!c.cmKhop&&!c.cmPk&&!c.cmThem&&!c.fpId&&chOf(c.kenh).needId&&!dpxTon(c)&&!!dpxNop(c),
  /* chỉ lấp dòng cùng người + cùng sản phẩm (ưu tiên cùng kênh); khác sản phẩm thì để riêng là làm vượt, để đếm theo sản phẩm thấy đúng thiếu / thừa (CEO 07/12) */
  hit=(d,c)=>{const E=(d.cards||[]).filter(x=>emp(x)&&x.thang===dpxNop(c).slice(0,7)&&mk(x)===mk(c)&&x.sku===c.sku);return E.find(x=>x.kenh===c.kenh)||E[0]},nk=(D().cards||[]).filter(c=>cand(c)&&hit(D(),c));
 if(nk.length)DB.mutate(ME.name,"video đã làm trong tháng lấp dòng chỉ tiêu "+nk.map(c=>c.id).join(","),d=>(d.cards||[]).filter(cand).forEach(c=>{const x=hit(d,c);if(!x)return;
  c.cmKhop=x.id;c.cmPk=1;if(!c.maTuyen&&x.maTuyen){c.maTuyen=x.maTuyen;c.tuyen=x.tuyen}if(!c.cmHt)c.cmHt=x.cmHt;d.cards=d.cards.filter(y=>y!==x)}));
 if(bad.length||nk.length)renderMain()}
/* tự sinh dòng còn thiếu theo chỉ tiêu (chỉ Lead / CEO mở trang mới sinh; giảm chỉ tiêu không tự xóa dòng) */
function dpxSinh(){const mon=cmMon(),P=(D().cmPlan||{})[mon];if(!P||!cmEd()||!(P.nsp||[]).some(r=>r.nguoi&&r.kenh&&r.sp&&(+r.sl||0)>(+r.sinh||0)))return;
 DB.mutate(ME.name,"tự sinh dòng video theo chỉ tiêu "+cmMonL(mon),d=>{const p=cmPlanW(d,mon),nd=cmNDays(mon);
  const td=dpxTd(),d0=td.slice(0,7)===mon?+td.slice(8,10):1;
  p.nsp.forEach(r=>{const tot=+r.sl||0,s0=+r.sinh||0;if(!r.nguoi||!r.kenh||!r.sp||tot<=s0)return;const uid=((d.users||[]).find(u=>u.name===r.nguoi)||{}).id||"",sku=dpxSku(r.sp)||"TH",T=(d.tuyen||[]).filter(t=>t.kenh===r.kenh&&t.sku===sku&&t.tuyen);
   for(let i=s0;i<tot;i++){const c=newCard(d,{sku,kenh:r.kenh,day:Math.min(nd,d0+Math.floor((i-s0)*(nd-d0+1)/(tot-s0)))}),t=T.length?T[i%T.length]:null;
    Object.assign(c,{thang:mon,nguoi:uid,nguoiEdit:uid,goiy:uid,step:uid?"edit":"cg",loai:dpxLoai(r.ht),cmHt:r.ht||"Quay mới",cmSp:sku==="TH"?r.sp:"",maTuyen:t?t.ma:"",tuyen:t?t.tuyen:"",cmPk:1});d.cards.push(c)}
   r.sinh=tot})});
 renderMain()}
/* tên file trên Drive cho các thẻ / video kho có link (mỗi lượt 50 file) */
async function dpxNames(ids,all,bu){const d=D(),C=(d.cards||[]).filter(c=>(all||ids.includes(c.id))&&dpxFid(c.linkFinal||c.linkVideo)),K=(d.kho||[]).filter(k=>(all||ids.includes(k.ma))&&dpxFid(k.link));
 const F=[...new Set(C.map(c=>dpxFid(c.linkFinal||c.linkVideo)).concat(K.map(k=>dpxFid(k.link))))],N={};
 for(let i=0;i<F.length;i+=50){try{const r=await svApi("/api/drive/names?ids="+F.slice(i,i+50).join(","));Object.assign(N,(r&&r.names)||{})}catch(e){if(!all)return 0;toast(e.message||"Không đọc được Drive");break}}
 if(!all&&!F.some(f=>N[f]))return [0,F.length];
 let ok=0,miss=0;DB.mutate(ME.name,all?"đồng bộ tên video theo tên file Drive":"lấy tên video từ Drive "+ids.slice(0,5).join(",")+(ids.length>5?" và "+(ids.length-5)+" video nữa":""),dt=>{
  (dt.cards||[]).forEach(c=>{const f=dpxFid(c.linkFinal||c.linkVideo);if(!f||!(f in N))return;if(N[f]){c.tenFid=f;if(c.tenDrive!==N[f]||!bu&&c.hookText!==N[f]){if(!bu||!c.hookText||c.hookText===c.tenDrive)c.hookText=N[f];c.tenDrive=N[f];ok++}}else miss++});
  (dt.kho||[]).forEach(k=>{if(!all&&!ids.includes(k.ma))return;const f=dpxFid(k.link);if(!f||!(f in N))return;if(N[f]){k.tenFid=f;if(k.ten!==N[f]){k.ten=N[f];ok++}}else miss++})});
 renderMain();return [ok,miss]}
/* 14/12: link gửi từ cửa sổ thẻ, Việc hôm nay… chưa lấy tên file nên Kho video hiện nhầm tên tuyến: mở Kho video là web tự lấy bù (mỗi file thử một lần mỗi phiên) */
const DPX_TRIED=new Set();
function dpxNamesAuto(){const need=(o,l)=>{const f=dpxFid(l);return !!f&&o.tenFid!==f&&!DPX_TRIED.has(f)},C=(D().cards||[]).filter(c=>need(c,c.linkFinal||c.linkVideo)),K=(D().kho||[]).filter(k=>need(k,k.link));
 if(!C.length&&!K.length)return;C.forEach(c=>DPX_TRIED.add(dpxFid(c.linkFinal||c.linkVideo)));K.forEach(k=>DPX_TRIED.add(dpxFid(k.link)));
 dpxNames(C.map(c=>c.id).concat(K.map(k=>k.ma)),false,true)}
function dpxSetLink(id,l){l=String(l||"").trim();const c=D().cards.find(x=>x.id===id);if(!c)return;
 if(l&&!dpxFid(l)){toast("Dán link file video trên Google Drive (có /file/d/…)");renderMain();return}
 DB.mutate(ME.name,(l?"dán link video ":"xóa link video ")+id,d=>{const x=d.cards.find(y=>y.id===id);if(!x)return;x.linkVideo=l;if(x.linkFinal)x.linkFinal=l;if(!l){x.tenDrive="";bvRutDuyet(d,x);return}if(!x.cmLam)x.cmLam=dpxTd();bvGuiDuyet(d,x)});
 renderMain();if(l){toast("Đã gửi Lead duyệt "+id+", đang lấy tên file trên Drive");dpxNames([id]).then(r=>{if(r&&!r[0]&&r[1])toast("Web chưa đọc được file này trên Drive: kiểm tra thư mục đã chia sẻ cho web chưa")})}}
function dpxGui(id){const c=D().cards.find(x=>x.id===id);if(!c)return;if(!(c.linkVideo||c.linkFinal)){toast("Dán link video Drive trước rồi mới gửi duyệt");return}
 DB.mutate(ME.name,"gửi duyệt "+id,d=>{const x=d.cards.find(y=>y.id===id);if(x)bvGuiDuyet(d,x)});toast("Đã gửi Lead duyệt "+id);renderMain()}
function dpxDuyet(ids){if(!dpxLead()){toast("Chỉ Lead Content duyệt video");return}let n=0;
 DB.mutate(ME.name,"Lead duyệt video "+ids.join(","),d=>ids.forEach(id=>{const x=d.cards.find(y=>y.id===id);if(!x||!["dvd","dceo"].includes(x.step))return;if(!chOf(x.kenh).needId&&x.step==="dvd"&&ME.role!=="admin"){x.step="dceo";x.duyet="Đã duyệt";x.history=(x.history||[]).concat({t:new Date().toLocaleString("vi-VN"),who:ME.name,to:"dceo"});if(typeof notifyU==="function")notifyU(d,admins(),`Bài Fanpage Lead đã duyệt, chờ CEO duyệt: ${esc(x.hookText||x.yTuong||"")} (${x.id})`,x.id);n++;return}const mk=x.nguoiEdit||x.nguoiKB||x.giao||x.nguoi;
  x.step="dang";x.duyet="Đã duyệt";x.ceo="PASS";if(!x.nguoiLam&&mk&&mixOf(x)!=="ton")x.nguoiLam=mk;const o=((d.kenhPT||{})[x.kenh]||{}).chinh;if(o)x.nguoi=o;
  x.history=(x.history||[]).concat({t:new Date().toLocaleString("vi-VN"),who:ME.name,to:"dang"});if(typeof notifyU==="function")notifyU(d,[mk],ME.name+" đã duyệt video "+(x.tenDrive||x.id),x.id);n++}));
 DPX.sel.clear();toast(n?`Đã duyệt ${n} video, chuyển Chờ đăng`:"Video không còn ở bước chờ duyệt");renderMain();dpxModal()}
function dpxSua(id,note){note=String(note||"").trim();if(!note){toast("Viết góp ý cần sửa gì trước đã");return}const c=D().cards.find(x=>x.id===id);if(!c)return;const mk=dpxMaker(c);
 if(["dang"].includes(c.step))DB.mutate(ME.name,"trả lại cần sửa "+id,d=>{const x=d.cards.find(y=>y.id===id);if(x){x.step="dvd";x.duyet="";x.ceo="CẦN KIỂM TRA"}});
 sendBack(ME,id,note);DB.mutate(ME.name,"báo cần sửa "+id,d=>{if(typeof notifyU==="function")notifyU(d,[mk],ME.name+" góp ý cần sửa video "+(c.tenDrive||id)+": "+note,id)});
 DPX.gy=0;toast("Đã gửi góp ý, trả lại cho "+(userName(mk)||"người làm"));renderMain();dpxModal()}
function dpxSet(id,f,v){const c=D().cards.find(x=>x.id===id);if(!c)return;
 if(f==="tuyen"&&v==="__new"){v=(prompt("Tên tuyến mới")||"").trim();if(!v){renderMain();return}}
 DB.mutate(ME.name,"sửa dòng video "+id,d=>{const x=d.cards.find(y=>y.id===id);if(!x)return;
  if(f==="ng"){const u=(d.users||[]).find(z=>z.name===v);if(!u)return;x.nguoiEdit=u.id;if(!["dang","xong"].includes(x.step))x.nguoi=u.id;x.goiy=u.id;if(x.step==="cg")x.step="edit"}
  else if(f==="k")x.kenh=v;
  else if(f==="sp"){const k=dpxSku(v);x.sku=k||"TH";x.cmSp=k?"":v}
  else if(f==="tuyen"){const t=(d.tuyen||[]).find(y=>y.kenh===x.kenh&&y.sku===x.sku&&y.tuyen===v);x.tuyen=v;x.maTuyen=t?t.ma:""}
  else if(f==="ht"){x.cmHt=v;x.loai=dpxLoai(v)}
  else if(f==="lam")x.cmLam=v;
  else if(f==="han"){x.day=v?+v.slice(8,10):0}});
 renderMain()}
function dpxAdd(){const mon=cmMon(),K=cmTT(),me=ME.id,ng=DPX.ng&&cmEd()?(D().users||[]).find(u=>u.name===DPX.ng):null,uid=ng?ng.id:me,sp=DPX.sp||"",k=DPX.k||K[0];
 let id="";DB.mutate(ME.name,"thêm dòng video ở Điều phối",d=>{const sku=dpxSku(sp)||(d.products||[])[0]&&d.products[0].k||"TH",c=newCard(d,{sku,kenh:k,day:0});
  Object.assign(c,{thang:mon,nguoi:uid,nguoiEdit:uid,goiy:uid,step:"edit",loai:"moi",cmHt:"Quay mới",cmSp:"",cmThem:1});d.cards.push(c);id=c.id});
 DPX.st="";DPX.late=0;toast("Đã thêm dòng "+id+" (ngoài chỉ tiêu)");renderMain();const t=document.querySelector(".dpx-tw");if(t)t.scrollTop=0}
function dpxDel(id){const c=D().cards.find(x=>x.id===id);if(!c)return;if(["dang","xong"].includes(c.step)){toast("Video đã duyệt / đã đăng thì không xóa ở đây");return}
 if(!confirm("Xóa dòng video "+id+"? Số đếm tự trừ."))return;DB.mutate(ME.name,"xóa dòng video "+id,d=>{d.cards=d.cards.filter(x=>x.id!==id)});toast("Đã xóa dòng "+id);renderMain()}

/* ---------- Lịch quay (CEO 09/12): order quay ngay ở Điều phối, dùng chung d.shoots nên việc "Đi quay", chấm công ngoài, mượn đồ vẫn nhận ra buổi quay.
   s.day là số ngày tính từ ngày 1 tháng đang chạy (qua tháng sau thì lớn hơn số ngày của tháng). */
const dpxqDay=iso=>{const [y,m,d]=String(iso).split("-").map(Number);return Math.round((Date.UTC(y,m-1,d)-Date.UTC(MONTH.year,MONTH.mon-1,1))/864e5)+1};
const dpxqIso=day=>new Date(Date.UTC(MONTH.year,MONTH.mon-1,day)).toISOString().slice(0,10);
const DPXQ_ST={"Đã quay":["#16a34a","Đã quay"],"Đã hủy":["#6b7280","Đã hủy"]};
function dpxqCard(){const d=D(),lead=dpxLead(),L=(d.shoots||[]).slice().sort((a,b)=>a.day-b.day||String(a.gio||"").localeCompare(String(b.gio||""))),n=L.filter(s=>!DPXQ_ST[s.trangThai]).length;
 const rows=L.map(s=>{const st=DPXQ_ST[s.trangThai]||["#5b4bd5","Đã lên lịch"],ng=(s.nguoi||[]).map(userName).join(", "),vd=(s.vd||[]).filter(id=>d.cards.some(c=>c.id===id)).length,cb=s.cb||[],ok=cb.filter(x=>x.ok).length;
  return `<tr class="clk" data-dpq="${s.id}"><td class="${!DPXQ_ST[s.trangThai]&&s.day<d.settings.today?"t-red":""}"><b>${dd(s.day)}</b></td><td>${esc([s.buoi,s.gio].filter(Boolean).join(" "))}</td><td><span class="dpxq-cut" title="${esc(s.diaDiem||"")}">${esc(s.diaDiem||"—")}</span></td><td><span class="dpxq-cut w" title="${esc(ng)}">${esc(ng||"—")}</span></td><td>${vd?vd+" video":"—"}</td><td>${!cb.length?"—":ok===cb.length?`<span class="dpx-pl" style="color:#16a34a;background:#16a34a1f">Đủ ${ok} món</span>`:`<span class="dpx-pl" style="color:#b45309;background:#b453091f">Xong ${ok}/${cb.length}</span>`}</td><td><span class="dpx-pl" style="color:${st[0]};background:${st[0]}1f">${st[1]}</span></td><td class="n">${lead&&!DPXQ_ST[s.trangThai]?`<button type="button" class="btn sm" data-dpqdone="${s.id}">Đã quay xong</button>`:""}</td></tr>`}).join("");
 return `<section class="card"><div class="dpx-gh"><b>Lịch quay</b><small class="hint">${n} buổi sắp quay</small><span class="sp"></span>${lead?`<button type="button" class="btn sm pri" id="dpqadd">＋ Order quay</button>`:""}</div>
 <div class="dpxq-tw"><table class="dpx-t dpxq-t"><thead><tr><th>Ngày</th><th>Buổi, giờ</th><th>Địa điểm</th><th>Người đi quay</th><th>Video cần quay</th><th>Đạo cụ, chuẩn bị</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="8" class="hint">Chưa có buổi quay nào</td></tr>'}</tbody></table></div></section>`}
function dpxqStatus(id,st){const s=(D().shoots||[]).find(x=>x.id===id);if(!s)return;
 DB.mutate(ME.name,(st==="Đã hủy"?"hủy buổi quay ":"chốt buổi quay ")+dd(s.day),dt=>{const x=dt.shoots.find(y=>y.id===id);if(!x)return;x.trangThai=st;sqSync(dt,x);if(st==="Đã hủy"&&typeof notifyU==="function")notifyU(dt,(x.nguoi||[]).filter(u=>u!==ME.id),"Buổi quay "+dd(x.day)+" đã hủy","")});
 toast(st==="Đã hủy"?"Đã hủy buổi quay, đã báo người đi quay":"Đã chốt buổi quay, việc Đi quay của mọi người tự xong")}
function dpxqForm(id){document.getElementById("dpqmd")?.remove();const d=D(),old=id&&(d.shoots||[]).find(x=>x.id===id);if(id&&!old)return;
 const lead=dpxLead(),s=old?JSON.parse(JSON.stringify(old)):{day:d.settings.today+1,buoi:"Sáng",nguoi:[],vd:[]},ng=(s.nguoi||[]).slice(),vd=new Set(s.vd||[]),src=((s.srcLinks||[])[0]||{}).u||"",cb=(s.cb||[]).map(x=>Object.assign({},x)),canSrc=!!old&&(lead||ng.includes(ME.id)||cb.some(x=>x.ai===ME.id)),dis=lead?"":" disabled";
 const U=d.users.filter(u=>u.active!==false&&u.role!=="admin"),R=dpxRows().filter(r=>!r.ton&&(["lam","sua"].includes(r.st)||vd.has(r.id)));
 const md=document.createElement("div");md.id="dpqmd";md.className="dpx-mbg";
 md.innerHTML=`<div class="dpxq-box"><div class="dpx-gh"><b>${old?"Buổi quay "+dd(s.day):"Order quay"}</b></div>
 <div class="dpxq-3"><label>Ngày quay<input type="date" id="dpqd" min="${MONTH.key}-01" value="${dpxqIso(s.day)}"${dis}></label><label>Buổi<select id="dpqb"${dis}>${["Sáng","Chiều","Cả ngày"].map(x=>`<option${x===s.buoi?" selected":""}>${x}</option>`).join("")}</select></label><label>Giờ<input type="time" id="dpqg" value="${esc(/^\d{1,2}:\d{2}$/.test(s.gio||"")?s.gio.padStart(5,"0"):"")}"${dis}></label></div>
 <label>Địa điểm<input id="dpqp" value="${esc(s.diaDiem||"")}" placeholder="Văn phòng Ailla, nhà máy…"${dis}></label>
 <label>Người đi quay</label><div class="dpxq-chips" id="dpqchips"></div>${lead?`<input id="dpqq" placeholder="Gõ tên rồi bấm Thêm" autocomplete="off"><div class="dpxq-sug" id="dpqsug" hidden></div>`:""}
 <label>Video cần quay</label><div class="dpxq-vd" id="dpqvd"></div>
 <label>Đạo cụ, chuẩn bị (tích khi đã có)</label><div id="dpqcb"></div>${lead?'<button type="button" class="btn sm" id="dpqcbadd" style="margin-top:6px">＋ Thêm món</button>':""}
 <label>Lưu ý khác<textarea id="dpqgc" rows="2"${dis}>${esc(s.ghiChu||"")}</textarea></label>
 <label>Cảnh trám, review cần quay thêm<textarea id="dpqtr" rows="2"${dis}>${esc(s.tram||"")}</textarea></label>
 ${old?`<label>Link thư mục source đã quay<input type="url" id="dpqsrc" value="${esc(src)}" placeholder="Dán link Drive"${canSrc?"":" disabled"}></label>`:""}
 <div class="dpxq-f">${old&&lead&&!DPXQ_ST[s.trangThai]?`<button type="button" class="btn dpx-no" id="dpqhuy">Hủy buổi quay</button>`:""}<span class="sp"></span><button type="button" class="btn" id="dpqx">Đóng</button>${lead||canSrc?`<button type="button" class="btn pri" id="dpqok">${old?"Lưu":"Đặt lịch"}</button>`:""}</div></div>`;
 document.body.appendChild(md);
 const $q=k=>md.querySelector("#"+k),close=()=>md.remove(),key=t=>String(t).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/gi,"d").toLowerCase();
 const veVd=()=>{const L=R.slice().sort((a,b)=>(vd.has(b.id)-vd.has(a.id))||(ng.includes(b.uid)-ng.includes(a.uid))||a.ng.localeCompare(b.ng)||a.sp.localeCompare(b.sp));
  $q("dpqvd").innerHTML=L.map(r=>`<label><input type="checkbox" data-v="${r.id}"${vd.has(r.id)?" checked":""}${dis}> ${esc([r.ten||r.id,r.sp,r.ng].filter(Boolean).join(" · "))}</label>`).join("")||'<span class="hint">Không còn video nào chờ làm trong tháng này.</span>';
  $q("dpqvd").querySelectorAll("[data-v]").forEach(x=>x.onchange=()=>x.checked?vd.add(x.dataset.v):vd.delete(x.dataset.v))};
 const veChip=()=>{$q("dpqchips").innerHTML=ng.map(u=>`<span data-u="${u}">${esc(userName(u))}${lead?" ✕":""}</span>`).join("");if(lead)$q("dpqchips").querySelectorAll("[data-u]").forEach(c=>c.onclick=()=>{ng.splice(ng.indexOf(c.dataset.u),1);veChip();veVd()})};
 const veCb=()=>{$q("dpqcb").innerHTML=cb.map((x,k)=>`<div class="dpxq-cb"><input type="checkbox" data-k="${k}" data-f="ok"${x.ok?" checked":""}${canSrc||lead?"":" disabled"}><input data-k="${k}" data-f="mon" value="${esc(x.mon||"")}" placeholder="Món cần chuẩn bị"${dis}><input type="number" min="1" data-k="${k}" data-f="sl" value="${esc(x.sl||"")}" placeholder="Số lượng"${dis}><select data-k="${k}" data-f="ai"${dis}><option value="">Ai chuẩn bị?</option>${U.map(u=>`<option value="${u.id}"${u.id===x.ai?" selected":""}>${esc(u.name)}</option>`).join("")}</select>${lead?`<button type="button" class="btn sm" data-bo="${k}">✕</button>`:"<span></span>"}</div>`).join("")||(lead?"":'<span class="hint">Chưa có món nào</span>');
  $q("dpqcb").querySelectorAll("[data-f]").forEach(el=>el.oninput=el.onchange=()=>{cb[el.dataset.k][el.dataset.f]=el.type==="checkbox"?el.checked:el.value});
  $q("dpqcb").querySelectorAll("[data-bo]").forEach(el=>el.onclick=()=>{cb.splice(+el.dataset.bo,1);veCb()})};
 if($q("dpqcbadd"))$q("dpqcbadd").onclick=()=>{cb.push({mon:"",sl:"",ai:"",ok:false});veCb();$q("dpqcb").lastElementChild.querySelector('[data-f="mon"]').focus()};
 veChip();veVd();veCb();
 if(lead)$q("dpqq").oninput=()=>{const q=key($q("dpqq").value.trim()),box=$q("dpqsug");box.hidden=!q;if(!q)return;
  box.innerHTML=U.filter(u=>!ng.includes(u.id)&&(" "+key(u.name)).includes(" "+q)).map(u=>`<div data-a="${u.id}"><span>${esc(u.name)}</span><b>Thêm</b></div>`).join("")||'<div>Không có ai tên này</div>';
  box.querySelectorAll("[data-a]").forEach(x=>x.onclick=()=>{ng.push(x.dataset.a);$q("dpqq").value="";box.hidden=true;veChip();veVd()})};
 $q("dpqx").onclick=close;md.onmousedown=e=>{if(e.target===md)close()};
 if($q("dpqhuy"))$q("dpqhuy").onclick=()=>{if(!confirm("Hủy buổi quay "+dd(s.day)+"?"))return;dpxqStatus(id,"Đã hủy");close();renderMain()};
 if($q("dpqok"))$q("dpqok").onclick=()=>{const iso=$q("dpqd").value,link=$q("dpqsrc")?$q("dpqsrc").value.trim():"";
  if(lead&&(!iso||iso<MONTH.key+"-01"||!ng.length)){toast("Chọn ngày quay (từ tháng này) và ít nhất một người");return}
  if(link&&!/^https?:\/\//i.test(link)){toast("Link phải bắt đầu bằng https://");return}
  const day=lead?dpxqDay(iso):s.day,moved=old&&day!==old.day,v=lead?{day,buoi:$q("dpqb").value,gio:$q("dpqg").value,diaDiem:$q("dpqp").value.trim(),nguoi:ng,vd:[...vd],ghiChu:$q("dpqgc").value.trim(),tram:$q("dpqtr").value.trim()}:{};
  v.cb=cb.filter(x=>String(x.mon||"").trim());
  if(link!==src)v.srcLinks=(link?[{u:link,n:"",by:ME.name}]:[]).concat((s.srcLinks||[]).slice(1));
  DB.mutate(ME.name,old?"sửa buổi quay "+dd(day):"order quay "+dd(day),dt=>{dt.shoots=dt.shoots||[];let x=old&&dt.shoots.find(y=>y.id===id);if(!x){if(old)return;x={id:uid("sq"),trangThai:"Đã lên lịch",tram:""};dt.shoots.push(x)}Object.assign(x,v);if(lead)sqSync(dt,x);else sqCbSync(dt,x)});
  toast(!old?"Đã đặt lịch, việc Đi quay đã về Công việc của "+ng.map(userName).join(", "):moved?"Đã dời sang "+dd(day)+", đã báo người đi quay":"Đã lưu");close();renderMain()}}
function dpxqBind(m){const a=m.querySelector("#dpqadd");if(a)a.onclick=()=>dpxqForm();
 m.querySelectorAll("tr[data-dpq]").forEach(r=>r.onclick=e=>{if(e.target.closest("button"))return;dpxqForm(r.dataset.dpq)});
 m.querySelectorAll("[data-dpqdone]").forEach(b=>b.onclick=()=>{dpxqStatus(b.dataset.dpqdone,"Đã quay");renderMain()})}
(function(){const s=document.createElement("style");s.textContent=`
.dpxq-tw{overflow-x:auto;max-height:260px}.dpxq-t{width:100%}.dpxq-t td,.dpxq-t th{border-top:1px solid #eef0f4;text-align:left;padding:5px 10px}.dpxq-t td.n{text-align:right}.dpxq-t tr.clk{cursor:pointer}
.dpxq-cut{display:inline-block;max-width:200px;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}.dpxq-cut.w{max-width:420px}
.dpxq-box{background:#fff;border-radius:12px;padding:16px 18px;width:620px;max-width:94vw;max-height:90vh;overflow:auto;margin:auto}
.dpxq-box>label,.dpxq-3 label{display:block;font-size:13px;color:#6b7280;margin-top:8px}.dpxq-box input:not([type=checkbox]),.dpxq-box select,.dpxq-box textarea{display:block;width:100%;box-sizing:border-box;margin-top:3px}
.dpxq-3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px}
.dpxq-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:3px}.dpxq-chips span{background:#eeecff;color:#3b32a8;border-radius:20px;padding:2px 10px;font-size:13px;cursor:pointer}
.dpxq-sug{border:1px solid #e5e7eb;border-radius:8px;max-height:150px;overflow:auto;margin-top:4px}.dpxq-sug div{display:flex;justify-content:space-between;padding:5px 10px;cursor:pointer}.dpxq-sug div:hover{background:#f5f3ff}.dpxq-sug b{color:#5b4bd5}.dpxq-sug[hidden]{display:none}
.dpxq-vd{border:1px solid #e5e7eb;border-radius:8px;max-height:130px;overflow:auto;padding:4px 10px;margin-top:3px;font-size:13px}.dpxq-vd label{display:flex;align-items:center;gap:8px;padding:3px 0;white-space:nowrap}.dpxq-vd input{width:auto;flex:none;margin:0}
.dpxq-cb{display:grid;grid-template-columns:auto 1fr 90px 190px auto;gap:8px;align-items:center;margin-top:6px}.dpxq-box .dpxq-cb input:not([type=checkbox]),.dpxq-box .dpxq-cb select{margin:0;min-width:0}.dpxq-cb input[type=checkbox]{width:auto;margin:0}
.dpxq-f{display:flex;gap:8px;margin-top:12px}.dpxq-f .sp{flex:1}`;document.head.appendChild(s)})();

PAGES.cm_dp=cmPage(()=>{setTimeout(()=>{dpxFixThang();dpxSinh()},0);const lead=dpxLead()||cmEd(),RA=dpxRows(),R0=RA.filter(r=>!r.ton),TON=RA.filter(r=>r.ton),mon=cmMon();
 const NG1=lead?DPX.ng:(ME.name||""),f0=r=>(!DPX.ng||r.ng===DPX.ng)&&(!DPX.k||r.k===DPX.k)&&(!DPX.sp||r.sp===DPX.sp),base=R0.filter(f0),L=DPX.st==="ton"?TON.filter(f0):base.filter(r=>(!DPX.st||r.st===DPX.st)&&(!DPX.late||dpxLate(r)));
 const LL=DPX.nb?L.filter(r=>nbIs(r.c)):L;/* lọc Loại: Nhân bản win chỉ áp cho Danh sách video */
 const P=(D().cmPlan||{})[mon],chi=P?cmSum((P.nsp||[]).filter(r=>(!NG1||r.nguoi===NG1)&&(!DPX.k||r.kenh===DPX.k)&&(!DPX.sp||r.sp===DPX.sp))):0,mine=r=>!NG1||r.ng===NG1,ton=TON.filter(f0).filter(mine),lt=base.filter(mine).filter(dpxLate).length;
 /* cách đếm (CEO 07/12): chỉ đếm video thật đã gửi duyệt trong tháng, cho người làm, sản phẩm / kênh nào cũng tính (kể cả Ads order); dòng trống không đếm; video phát sinh để riêng */
 const isM=r=>!r.ton&&dpxNop(r.c).startsWith(mon),M=base.filter(mine).filter(isM),cnt=s=>M.filter(r=>r.st===s).length,dt=(a,b)=>a>b?`dư ${a-b}`:a<b?`thiếu ${b-a}`:a?"đủ":"–";
 const plan=(ng,sp)=>P?cmSum((P.nsp||[]).filter(r=>(!ng||r.nguoi===ng)&&(!sp||r.sp===sp)&&(!DPX.k||r.kenh===DPX.k))):0;
 const kk=(key,t,n,c,ic,sub)=>`<button type="button" class="dpx-k${(key==="late"?DPX.late:!DPX.late&&DPX.st===key)?" on":""}" data-dpk="${key}"><div class="l"><span class="ic" style="color:${c};background:${c}1f">${ic}</span>${t}</div><div class="n"${key==="late"&&n?' style="color:#dc2626"':""}>${n}${sub?`<small>${sub}</small>`:""}</div></button>`;
 const strip=`<div class="dpx-strip">${kk("","Video đã làm",M.length,"#5b4bd5","▦",`chỉ tiêu ${chi} · ${dt(M.length,chi)}`)}${DPX_ST.map(([s,t,c,ic])=>s==="lam"?kk(s,"Chưa làm",Math.max(0,chi-M.length),c,ic,""):kk(s,t,cnt(s),c,ic,s==="dang"&&M.length?Math.round(cnt(s)/M.length*100)+"%":"")).join("")}${kk("late","Trễ hạn",lt,"#dc2626","!","")}${ton.length?kk("ton","Video phát sinh (không tính KPI)",ton.length,"#b45309","↺",`${ton.filter(r=>r.st==="dang").length} đã đăng tháng này`):""}</div>`;
 /* việc chờ Lead duyệt */
 const CH=RA.filter(r=>r.st==="cho").sort((a,b)=>(a.han||"9").localeCompare(b.han||"9"));[...DPX.sel].forEach(id=>{if(!CH.some(r=>r.id===id))DPX.sel.delete(id)});
 const duyet=dpxLead()&&CH.length?`<section class="card dpx-dy"><div class="dpx-gh"><b>Việc chờ Lead duyệt · ${CH.length} video</b><small class="hint">bấm tên video để xem ngay</small><span class="sp"></span>${DPX.sel.size?`<button type="button" class="btn sm dpx-ok" id="dpxall">✓ Duyệt ${DPX.sel.size} video đã chọn</button>`:`<small class="hint">tích chọn để duyệt nhiều video một lần</small>`}</div>
  <div class="dpx-dyw"><table class="dpx-t dpx-dl"><thead><tr><th><input type="checkbox" id="dpxca" ${DPX.sel.size&&DPX.sel.size===CH.length?"checked":""}></th><th>Tên video</th><th>Người làm</th><th>Kênh</th><th>Sản phẩm</th><th>Tuyến</th><th>Hạn đăng</th><th></th></tr></thead><tbody>
  ${CH.map(r=>`<tr class="clk" data-dpo="${r.id}"><td><input type="checkbox" data-dps="${r.id}" ${DPX.sel.has(r.id)?"checked":""}></td><td><span class="dpx-ten dr" title="${esc(r.ten||r.id)}">${esc(r.ten||r.id)}</span> <span class="dpx-xem">▶ xem</span></td><td>${esc(r.ng||"—")}</td><td>${esc(cmKn(r.k))}</td><td>${esc(r.sp)}</td><td>${esc(r.c.tuyen||"—")}</td><td class="${r.han&&r.han<dpxTd()?"t-red":""}">${cmDM(r.han)}</td><td><button type="button" class="btn sm dpx-ok" data-dpa="duyet" data-id="${r.id}">Duyệt</button> <button type="button" class="btn sm dpx-no" data-dpa="sua" data-id="${r.id}">Cần sửa</button></td></tr>`).join("")}</tbody></table></div></section>`:"";
 /* theo người */
 const NG=[...new Set(RA.map(r=>r.ng).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const one=NG1,byS=!!one;
 const GR=byS?[...new Set(((P||{}).nsp||[]).filter(r=>r.nguoi===one&&(!DPX.k||r.kenh===DPX.k)).map(r=>r.sp).concat(RA.filter(r=>r.ng===one&&(isM(r)||r.ton)).map(r=>r.sp)))].filter(x=>x&&(!DPX.sp||x===DPX.sp)):NG;
 const gf=g=>r=>(byS?r.ng===one&&r.sp===g:r.ng===g)&&(!DPX.k||r.k===DPX.k)&&(!DPX.sp||r.sp===DPX.sp);
 const ppl=`<table class="dpx-t dpx-pt"><thead><tr><th>${byS?"Sản phẩm":"Người làm"}</th><th class="n">Chỉ tiêu</th><th class="n">Đã làm</th><th class="n">Thiếu / dư</th>${DPX_ST.filter(x=>x[0]!=="lam").map(s=>`<th class="n">${s[1]}</th>`).join("")}<th>Hoàn thành</th><th class="n" title="Video phát sinh (video kho đăng lại, video làm tháng trước): không tính KPI">Video phát sinh</th></tr></thead><tbody>${GR.map(g=>{const Y=R0.filter(gf(g)).filter(isM),ct=byS?plan(one,g):plan(g,DPX.sp),p=ct?Math.round(Y.length/ct*100):Y.length?100:0,tn=TON.filter(gf(g)).length,d=Y.length-ct;
  return `<tr class="${byS?"":"clk"}${!byS&&DPX.ng===g?" sel":""}"${byS?"":` data-dpn="${esc(g)}"`}><td><b>${esc(g)}</b></td><td class="n">${ct||'<span class="z">–</span>'}</td><td class="n"><b>${Y.length}</b></td><td class="n ${d>0?"t-grn":d<0?"t-red":"z"}">${dt(Y.length,ct)}</td>${DPX_ST.filter(x=>x[0]!=="lam").map(([s])=>{const c=Y.filter(r=>r.st===s).length;return `<td class="n${c?"":" z"}">${c||"–"}</td>`}).join("")}<td><span class="dpx-bar"><i style="width:${Math.min(100,p)}%"></i></span>${p}%</td><td class="n${tn?"":" z"}">${tn||"–"}</td></tr>`}).join("")||`<tr><td colspan="10" class="hint">Chưa có chỉ tiêu hay video nào.</td></tr>`}</tbody></table>`;
 /* bảng video */
 const NS=cmNS().filter(n=>n!=="Agency"),K=cmTT(),SP=[...new Set(((P||{}).nsp||[]).map(r=>r.sp).concat((D().products||[]).map(p=>p.n)).filter(Boolean))];
 const sel=(f,id,L,v,dis)=>`<select class="dpx-s dpx-c${f}" data-dpf="${f}" data-id="${id}"${dis?" disabled":""}>${L.map(o=>{const [val,lb]=Array.isArray(o)?o:[o,o];return `<option value="${esc(val)}"${val===v?" selected":""}>${esc(lb)}</option>`}).join("")}</select>`;
 const flt=(key,lb,L)=>`<select class="btn sm dpx-f${DPX[key]?" on":""}" data-dpflt="${key}"><option value="">${lb}: tất cả ▾</option>${L.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}"${DPX[key]===v?" selected":""}>${lb}: ${esc(t)}</option>`}).join("")}</select>`;
 const srt=LL.slice().sort((a,b)=>(b.them-a.them)||a.ng.localeCompare(b.ng)||a.k.localeCompare(b.k)||a.sp.localeCompare(b.sp)||(a.han||"9").localeCompare(b.han||"9"));
 const rows=srt.map((r,i)=>{const c=r.c,mine=r.uid===ME.id,ed=lead||mine,T=[...new Set((D().tuyen||[]).filter(t=>t.kenh===c.kenh&&t.sku===c.sku&&t.tuyen).map(t=>t.tuyen).concat(c.tuyen?[c.tuyen]:[]))];
  return `<tr data-dpr="${r.id}"><td class="n hint clk" data-dpo="${r.id}" title="${r.id}">${i+1}</td><td class="clk" data-dpo="${r.id}">${nbIs(c)?nbTag+" ":""}${r.ten?`<span class="dpx-ten dr" title="${esc(r.ten)}">${esc(r.ten)}</span>`:`<span class="dpx-ten no">chưa có video</span>`}</td>
  <td>${lead?sel("ng",r.id,(r.ng&&!NS.includes(r.ng)?[r.ng]:[]).concat(r.ng?[]:[["","— chọn —"]]).concat(NS),r.ng):esc(r.ng||"—")}</td><td>${sel("k",r.id,K.map(k=>[k,cmKn(k)]),c.kenh,!lead)}</td><td>${sel("sp",r.id,SP.includes(r.sp)?SP:[r.sp].concat(SP),r.sp,!lead)}</td>
  <td>${sel("tuyen",r.id,(c.tuyen?[]:[["","— chọn —"]]).concat(T).concat(ed?[["__new","+ Tuyến mới…"]]:[]),c.tuyen||"",!ed)}</td><td>${sel("ht",r.id,DPX_HT.includes(dpxHt(c))?DPX_HT:[dpxHt(c)].concat(DPX_HT),dpxHt(c),!ed)}</td>
  <td>${ed&&["lam","sua","cho"].includes(r.st)?`<input type="url" class="dpx-lk" data-dpl="${r.id}" value="${esc(r.link)}" placeholder="Dán link Drive">`:r.link?cmLink(r.link):'<span class="hint">—</span>'}</td>
  <td>${ed?`<label class="dpx-d"><span>${c.cmLam?cmDM(c.cmLam):"chọn ngày"}</span><input type="date" data-dpf="lam" data-id="${r.id}" value="${esc(c.cmLam||"")}"></label>`:cmDM(c.cmLam)}</td><td>${lead?`<label class="dpx-d${dpxLate(r)?" late":""}"><span>${r.han?cmDM(r.han):"chọn ngày"}</span><input type="date" data-dpf="han" data-id="${r.id}" value="${esc(r.han)}"></label>`:`<span class="${dpxLate(r)?"t-red":""}">${cmDM(r.han)}</span>`}</td>
  <td><span class="dpx-stw">${dpxPill(r.st,`data-dpm="${r.id}"`)}<span class="dpx-mn" hidden>${dpxActs(r).map(([a,t,off])=>`<div data-dpa="${a}" data-id="${r.id}" class="${off?"off":""}">${t}${off?` <small>(${off})</small>`:""}</div>`).join("")}<div data-dpo="${r.id}">Xem chi tiết…</div></span></span>${r.st==="sua"&&(c.gopy||[]).length?`<span class="dpx-gyn" title="${esc(c.gopy[c.gopy.length-1].note)}">💬</span>`:""}${!r.ton&&!r.c.cmPk?`<span class="dpx-tag" title="Sản xuất ngoài chỉ tiêu: dùng trong tháng, chưa đăng thì tháng sau thành video phát sinh">làm vượt</span>`:""}${r.ton?`<span class="dpx-tag" title="Video phát sinh, không tính vào chỉ tiêu tháng này">${dpxTon(r.c)?"phát sinh · kho":"phát sinh · T"+(+String(r.c.thang||"").slice(5))}</span>`:""}</td>
  <td>${(lead||(r.them&&mine))&&!["cd","dang"].includes(r.st)?`<button type="button" class="dpx-x" data-dpdel="${r.id}" title="Xóa dòng">×</button>`:""}</td></tr>`}).join("")||`<tr><td colspan="12" class="hint" style="text-align:center;padding:16px">Không có video nào theo bộ lọc này.</td></tr>`;
 return cmH("TikTok · Điều phối "+cmMonL(mon),"Mỗi video một dòng, tự sinh theo Chỉ tiêu từng người ở Kế hoạch tháng. Dán link Drive là gửi Lead duyệt.")+duyet+dpxqCard()
  +`<section class="card"><div class="dpx-gh"><b>Tổng quan</b><small class="hint">bấm một ô hoặc một người để lọc bảng bên dưới</small></div>${strip}</section>`
  +`<section class="card"><div class="dpx-gh"><b>${!lead?"Của tôi · theo sản phẩm":DPX.ng?esc(DPX.ng)+" · theo sản phẩm":"Theo người làm"}</b><small class="hint">chỉ đếm video đã gửi duyệt trong tháng (có link), sản phẩm / kênh nào cũng tính, kể cả Ads order · video phát sinh không tính${lead&&!DPX.ng?" · bấm tên một người để xem theo sản phẩm":""}</small></div><div class="dpx-ptw">${ppl}</div></section>`
  +`<section class="card"><div class="dpx-gh"><b>Danh sách video</b><small class="hint">sửa thẳng trên dòng · dán link Drive là web tự lấy đúng tên file và gửi Lead duyệt · bấm tên video để xem nhanh</small></div>
  <div class="dpx-tools">${lead?flt("ng","Người làm",NG):""}${flt("k","Kênh",K.map(k=>[k,cmKn(k)]))}${flt("sp","Sản phẩm",[...new Set(R0.map(r=>r.sp))].filter(Boolean))}${flt("st","Trạng thái",DPX_ST.map(x=>[x[0],x[1]]))}${flt("nb","Loại",[["1","Nhân bản win"]])}<span class="sp"></span>${lead?`<button type="button" class="btn sm" id="dpxsync"${DPX.sync?" disabled":""}>${DPX.sync?"Đang đọc Drive…":"Đồng bộ tên từ Drive"}</button>`:""}<small class="hint">${LL.length} dòng</small><button type="button" class="btn sm pri" id="dpxadd">+ Thêm dòng</button></div>
  <div class="cm-tw tall dpx-tw"><table class="dpx-t dpx-vt"><thead><tr><th class="n">#</th><th>Tên video</th><th>Người làm</th><th>Kênh</th><th>Sản phẩm</th><th>Tuyến</th><th>Dạng</th><th>Link Drive</th><th>Ngày làm</th><th>Hạn đăng</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`});
/* việc bấm được ở ô trạng thái: [mã, chữ, lý do chưa bấm được] */
function dpxActs(r){const A=[],lead=dpxLead(),c=r.c;
 if(r.st==="lam"||(r.st==="sua"&&!lead))A.push(["gui",r.st==="sua"?"Gửi duyệt lại":"Gửi Lead duyệt",!r.link&&"dán link video trước"]);
 if(lead&&(r.st==="cho"||(r.st==="sua"&&r.link))){A.push(["duyet","✓ Duyệt"]);A.push(["sua","✎ Cần sửa"])}
 if(r.st==="cho"&&!lead&&r.uid===ME.id)A.push(["rut","Rút lại để sửa"]);
 if(r.st==="cd")A.push(["dang","Đã đăng: dán link bài TikTok"]);
 if(r.st==="cd"&&lead)A.push(["sua","✎ Trả lại cần sửa"]);
 if(r.st==="dang"&&c.linkDang)A.push(["xem","Mở bài đăng ↗"]);
 return A}
function dpxAct(a,id){const r=dpxRows().find(x=>x.id===id);if(!r)return;
 if(a==="gui")return dpxGui(id);
 if(a==="duyet")return dpxDuyet([id]);
 if(a==="sua"){DPX.open=id;DPX.gy=1;dpxModal();return}
 if(a==="rut"){DB.mutate(ME.name,"rút lại "+id,d=>{const x=d.cards.find(y=>y.id===id);if(x)bvRutDuyet(d,x)});toast("Đã rút lại "+id);renderMain();dpxModal();return}
 if(a==="dang"){const l=(prompt("Dán link bài đã đăng trên TikTok")||"").trim();if(l){cmSetLink(id,l);dpxModal()}return}
 if(a==="xem"){window.open(r.c.linkDang,"_blank","noopener");return}}
/* cửa sổ xem nhanh: video phát ngay + tên, người làm, caption, kênh, tuyến, sản phẩm, góp ý */
function dpxModal(){document.getElementById("dpxmd")?.remove();const r=DPX.open&&dpxRows().find(x=>x.id===DPX.open);if(!r){DPX.open="";DPX.gy=0;return}
 const c=r.c,f=dpxFid(r.link),lead=dpxLead(),ed=lead||r.uid===ME.id,A=dpxActs(r).filter(a=>!a[2]&&a[0]!=="xem"),pr=(l,h)=>`<span>${l}</span><div>${h}</div>`;
 const md=document.createElement("div");md.id="dpxmd";md.className="dpx-mbg";
 md.innerHTML=`<div class="dpx-mbox"><div class="dpx-mh"><b>${esc(r.ten||"Video chưa có file")}</b><span class="sp"></span>${dpxPill(r.st)}<button type="button" class="btn sm" data-dpmx="1">✕</button></div>
 <div class="dpx-mb"><div class="dpx-vw">${f?`<video src="/api/drive/video/${esc(f)}" controls autoplay playsinline preload="metadata" onerror="this.hidden=true;this.nextElementSibling.hidden=false"></video><p class="hint" hidden>Web chưa phát được video này.</p><a class="hint" href="https://drive.google.com/file/d/${esc(f)}/view" target="_blank" rel="noopener">mở trên Drive ↗</a>`:`<div class="dpx-nov">Chưa có video<br><small>dán link Drive ở bảng là xem được tại đây</small></div>`}</div>
 <div class="dpx-kv">${pr("Tên video",r.ten?`<span class="dpx-ten dr" style="max-width:none">${esc(r.ten)}</span> <small class="hint">· đúng tên file trên Drive</small>`:'<span class="hint">chưa có, dán link Drive là tự có tên</span>')}${pr("Người làm",esc(r.ng||"—"))}${pr("Kênh đăng",esc(cmKn(r.k)))}${pr("Sản phẩm",esc(r.sp||"—"))}${pr("Tuyến",esc(c.tuyen||"—"))}${pr("Dạng video",esc(dpxHt(c)))}
 ${pr("Ngày làm · Hạn",`${cmDM(c.cmLam)} · hạn đăng ${cmDM(r.han)}`)}${pr("Caption",ed?`<textarea id="dpxcap" rows="3" placeholder="Viết caption đăng TikTok">${esc(c.caption||"")}</textarea>`:`<div>${esc(c.caption||"—")}</div>`)}
 <div class="dpx-gy"><b>Góp ý</b>${(c.gopy||[]).map(g=>`<div class="dpx-gyi"><b>${esc(g.who||"")}</b> <small class="hint">${esc(g.t||"")}</small><div>${esc(g.note||"")}</div></div>`).join("")||'<div class="hint">Chưa có góp ý.</div>'}
 ${DPX.gy&&lead?`<div class="dpx-gyw"><b>Cần sửa gì?</b><textarea id="dpxgy" rows="3" placeholder="Ví dụ: hook 3 giây đầu yếu, quay cận chai rõ hơn, chữ to lên…"></textarea><div class="dpx-row"><span class="sp"></span><button type="button" class="btn sm" data-dpgy="0">Hủy</button><button type="button" class="btn sm dpx-red" data-dpgy="1">Gửi góp ý cần sửa</button></div></div>`:""}</div></div></div>
 <div class="dpx-mf">${(DPX.gy?[]:A).map(([a,t])=>`<button type="button" class="btn ${a==="duyet"?"dpx-ok":a==="sua"?"dpx-no":a==="gui"?"pri":""}" data-dpa="${a}" data-id="${r.id}">${t}</button>`).join("")}<button type="button" class="btn" data-dpmx="1">Đóng</button></div></div>`;
 document.body.appendChild(md);
 const close=()=>{const t=md.querySelector("#dpxcap");if(t&&t.value!==(c.caption||""))DB.mutate(ME.name,"sửa caption "+r.id,d=>{const x=d.cards.find(y=>y.id===r.id);if(x)x.caption=t.value});DPX.open="";DPX.gy=0;md.remove();renderMain()};
 md.onclick=e=>{if(e.target===md)close()};md.querySelectorAll("[data-dpmx]").forEach(b=>b.onclick=close);
 const cap=md.querySelector("#dpxcap");if(cap)cap.onchange=()=>{DB.mutate(ME.name,"sửa caption "+r.id,d=>{const x=d.cards.find(y=>y.id===r.id);if(x)x.caption=cap.value});toast("Đã lưu caption")};
 md.querySelectorAll("[data-dpa]").forEach(b=>b.onclick=()=>dpxAct(b.dataset.dpa,b.dataset.id));
 md.querySelectorAll("[data-dpgy]").forEach(b=>b.onclick=()=>{if(b.dataset.dpgy==="1")dpxSua(r.id,md.querySelector("#dpxgy").value);else{DPX.gy=0;dpxModal()}});
 const g=md.querySelector("#dpxgy");if(g){g.scrollIntoView({block:"center"});g.focus()}}
CM_B.cm_dp=m=>{
 dpxqBind(m);
 m.querySelectorAll("[data-dpk]").forEach(b=>b.onclick=()=>{const k=b.dataset.dpk;if(k==="late"){DPX.late=DPX.late?0:1;DPX.st=""}else{DPX.st=DPX.st===k?"":k;DPX.late=0}renderMain()});
 m.querySelectorAll("[data-dpn]").forEach(b=>b.onclick=()=>{DPX.ng=DPX.ng===b.dataset.dpn?"":b.dataset.dpn;renderMain()});
 m.querySelectorAll("[data-dpflt]").forEach(s=>s.onchange=()=>{DPX[s.dataset.dpflt]=s.value;if(s.dataset.dpflt==="st")DPX.late=0;renderMain()});
 m.querySelectorAll("[data-dpo]").forEach(x=>x.onclick=e=>{if(e.target.closest("input,button,select,a"))return;DPX.open=x.dataset.dpo;DPX.gy=0;dpxModal()});
 m.querySelectorAll("[data-dps]").forEach(x=>{x.onclick=e=>e.stopPropagation();x.onchange=()=>{x.checked?DPX.sel.add(x.dataset.dps):DPX.sel.delete(x.dataset.dps);renderMain()}});
 const ca=m.querySelector("#dpxca");if(ca)ca.onchange=()=>{dpxRows().filter(r=>r.st==="cho").forEach(r=>ca.checked?DPX.sel.add(r.id):DPX.sel.delete(r.id));renderMain()};
 const da=m.querySelector("#dpxall");if(da)da.onclick=()=>dpxDuyet([...DPX.sel]);
 m.querySelectorAll("[data-dpf]").forEach(el=>el.onchange=()=>dpxSet(el.dataset.id,el.dataset.dpf,el.value));
 m.querySelectorAll(".dpx-d input").forEach(i=>i.onclick=()=>{try{i.showPicker()}catch(e){}});
 m.querySelectorAll("[data-dpl]").forEach(el=>el.onchange=()=>dpxSetLink(el.dataset.dpl,el.value));
 m.querySelectorAll("[data-dpm]").forEach(b=>b.onclick=e=>{e.stopPropagation();const mn=b.nextElementSibling,o=!mn.hidden;m.querySelectorAll(".dpx-mn").forEach(x=>x.hidden=true);mn.hidden=o});
 m.querySelectorAll(".dpx-mn [data-dpa]").forEach(x=>x.onclick=e=>{e.stopPropagation();if(x.classList.contains("off"))return;x.parentNode.hidden=true;dpxAct(x.dataset.dpa,x.dataset.id)});
 m.querySelectorAll(".dpx-mn [data-dpo]").forEach(x=>x.onclick=e=>{e.stopPropagation();x.parentNode.hidden=true;DPX.open=x.dataset.dpo;DPX.gy=0;dpxModal()});
 m.querySelectorAll("tr[data-dpo] [data-dpa]").forEach(b=>b.onclick=e=>{e.stopPropagation();dpxAct(b.dataset.dpa,b.dataset.id)});
 m.querySelectorAll("[data-dpdel]").forEach(b=>b.onclick=()=>dpxDel(b.dataset.dpdel));
 const ad=m.querySelector("#dpxadd");if(ad)ad.onclick=dpxAdd;
 const sy=m.querySelector("#dpxsync");if(sy)sy.onclick=async()=>{DPX.sync=1;renderMain();const r=await dpxNames([],true);DPX.sync=0;renderMain();if(r)toast(`Đã sửa ${r[0]} tên video theo Drive`+(r[1]?` · ${r[1]} file web chưa đọc được (thư mục chưa chia sẻ cho web)`:""))}};
document.addEventListener("click",e=>{if(!e.target.closest||e.target.closest(".dpx-stw"))return;document.querySelectorAll(".dpx-mn").forEach(x=>x.hidden=true)});
(function(){const s=document.createElement("style");s.textContent=`
.dpx-gh{display:flex;align-items:center;gap:8px;margin-bottom:8px}.dpx-gh b{font-size:15px}
.dpx-strip{display:flex;gap:8px;flex-wrap:wrap}.dpx-k{flex:1;min-width:110px;border:1px solid var(--line,#e5e7eb);border-radius:9px;padding:6px 10px;cursor:pointer;background:#fff;text-align:left;font:inherit}.dpx-k:first-child{flex:1.5}
.dpx-k:hover{border-color:#a5b4fc}.dpx-k.on{border-color:#5b4bd5;box-shadow:0 0 0 2px #5b4bd533}.dpx-k .l{display:flex;align-items:center;gap:6px;color:#6b7280;font-size:12.5px;white-space:nowrap}
.dpx-k .ic{display:inline-flex;width:20px;height:20px;border-radius:6px;align-items:center;justify-content:center;font-size:11px}.dpx-k .n{font-size:20px;font-weight:700;line-height:1.3}.dpx-k small{color:#9ca3af;font-size:11.5px;margin-left:4px;font-weight:400;white-space:nowrap}
.dpx-t{border-collapse:collapse}.dpx-t td.auto-wrap{min-width:0;white-space:nowrap}.dpx-t td,.dpx-t th{padding:5px 8px;white-space:nowrap;height:auto!important;font-size:13px}.dpx-t th{font-size:12.5px;color:#6b7280;font-weight:600}.dpx-t td.n,.dpx-t th.n{text-align:right}.dpx-t .z{color:#c7cad1}.dpx-t tr.clk,.dpx-t td.clk{cursor:pointer}.dpx-t tr.clk:hover td{background:#f8f7ff}.dpx-t tr.sel td{background:#f1efff}
.dpx-pt{width:auto;min-width:760px}.dpx-pt td,.dpx-pt th{padding:5px 14px}.dpx-bar{display:inline-block;width:90px;height:6px;border-radius:4px;background:#eef0f4;vertical-align:middle;margin-right:6px;overflow:hidden}.dpx-bar i{display:block;height:100%;background:#16a34a}
.dpx-dy{border-color:#c4b5fd;background:#faf8ff}.dpx-dy .dpx-gh b{color:#6d28d9}.dpx-dyw{max-height:200px;overflow:auto}.dpx-dl{width:auto}.dpx-dl td,.dpx-dl th{padding:3px 10px}.dpx-dl .btn{padding:1px 9px;font-size:12px}.dpx-xem{color:#5b4bd5;font-size:12px}
.dpx-ok{background:#16a34a!important;border-color:#16a34a!important;color:#fff!important}.dpx-no{color:#b91c1c!important;border-color:#fca5a5!important;background:#fff!important}.dpx-red{background:#dc2626!important;border-color:#dc2626!important;color:#fff!important}
.dpx-tools{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.dpx-tools .sp{flex:1}.dpx-f{width:auto!important;flex:none}.dpx-f.on{border-color:#5b4bd5;color:#5b4bd5;background:#f5f3ff}
.dpx-vt{width:100%}.dpx-vt td{padding:3px 5px}
.dpx-s,.dpx-lk,.dpx-d{font:inherit;font-size:13px;border:1px solid transparent;background:transparent;border-radius:6px;padding:3px 4px;height:auto;min-height:0;appearance:none;-webkit-appearance:none;box-shadow:none}
.dpx-s{cursor:pointer}.dpx-s:disabled{cursor:default;color:inherit;opacity:1}.dpx-s:not(:disabled):hover,.dpx-lk:hover,.dpx-d:hover{border-color:#d1d5db;background:#fff}.dpx-s:focus,.dpx-lk:focus,.dpx-d:focus{border-color:#5b4bd5;background:#fff;outline:0}
.dpx-cng{width:106px}.dpx-ck{width:116px}.dpx-csp{width:122px}.dpx-ctuyen{width:118px}.dpx-cht{width:96px}.dpx-lk{width:92px}.dpx-lk:placeholder-shown{border:1px dashed #e5e7eb}.dpx-d{width:94px}.dpx-d.late{color:#dc2626;font-weight:600}
.dpx-ten{display:inline-block;max-width:150px;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}.dpx-ten.no{color:#9ca3af;font-style:italic}
.dpx-ten.dr:before{content:"";display:inline-block;width:12px;height:12px;margin-right:4px;vertical-align:-1px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%234285f4' d='M5 21l4-6h14l-4 6z'/%3E%3Cpath fill='%230f9d58' d='M1 15 8 3l4 6.8L5 21z'/%3E%3Cpath fill='%23f4b400' d='M16 3H8l7 12h8z'/%3E%3C/svg%3E") no-repeat center/contain}
.dpx-pl{display:inline-block;padding:1px 9px;border-radius:20px;font-size:12px;font-weight:600;white-space:nowrap;border:0;font-family:inherit}button.dpx-pl{cursor:pointer}
.dpx-stw{position:relative;display:inline-block}.dpx-mn{position:absolute;right:0;top:calc(100% + 4px);background:#fff;border:1px solid #e5e7eb;border-radius:8px;box-shadow:0 8px 24px #0002;min-width:200px;padding:4px;z-index:30}.dpx-mn[hidden]{display:none}
.dpx-mn div{padding:6px 10px;border-radius:6px;cursor:pointer;white-space:nowrap}.dpx-mn div:hover{background:#f3f4f6}.dpx-mn div.off{color:#c0c4cc;cursor:default}.dpx-mn div.off:hover{background:none}
.dpx-d{position:relative;display:inline-block;cursor:pointer}.dpx-d span{pointer-events:none}.dpx-d input{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer;border:0;padding:0}.dpx-gyn{margin-left:4px;font-size:12px;cursor:help}.dpx-tag{font-size:11px;color:#b45309;background:#fef3c7;border-radius:10px;padding:0 6px;margin-left:4px}.dpx-x{border:0;background:none;color:#9ca3af;cursor:pointer;font-size:15px}.dpx-x:hover{color:#dc2626}
.dpx-mbg{position:fixed;inset:0;background:#0006;z-index:300;display:flex;align-items:center;justify-content:center}.dpx-mbox{background:#fff;border-radius:12px;width:860px;max-width:94vw;max-height:92vh;display:flex;flex-direction:column;box-shadow:0 20px 50px #0004}
.dpx-mh{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid #eef0f4}.dpx-mh b{font-size:15px}.dpx-mh .sp,.dpx-row .sp{flex:1}
.dpx-mb{padding:12px 16px;display:flex;gap:16px;align-items:flex-start;overflow:auto}.dpx-mf{display:flex;gap:8px;justify-content:flex-end;padding:10px 16px;border-top:1px solid #eef0f4}
.dpx-vw{flex:none;width:250px}.dpx-vw video{width:250px;aspect-ratio:9/16;background:#000;border-radius:10px;display:block}.dpx-nov{width:250px;aspect-ratio:9/16;background:#f3f4f6;color:#6b7280;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px}
.dpx-kv{flex:1;display:grid;grid-template-columns:110px 1fr;gap:7px 12px;font-size:13.5px}.dpx-kv>span{color:#6b7280}.dpx-kv textarea{width:100%;font:inherit;font-size:13px}
.dpx-gy{grid-column:1/-1;border-top:1px solid #eef0f4;padding-top:8px;margin-top:4px}.dpx-gyi{background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:6px 10px;margin-top:6px;font-size:13px}.dpx-gyi b{color:#b91c1c}
.dpx-gyw{background:#fff7f7;border:1px solid #fca5a5;border-radius:8px;padding:8px 10px;margin-top:6px}.dpx-gyw b{color:#b91c1c;font-size:13px}.dpx-gyw textarea{width:100%;margin-top:4px}.dpx-row{display:flex;gap:6px;margin-top:6px}
`;document.head.appendChild(s)})();
