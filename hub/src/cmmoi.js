/* =====================================================================
   CONTENT & MEDIA — GIAO DIỆN MỚI (CEO duyệt bản mẫu 5, 03/12/2026)
   Menu: Tổng quan · TikTok (Kế hoạch tháng, Kho video, Calendar) · Fanpage (Kế hoạch tháng, Pillar & angle,
   Lịch nội dung, Luồng bài, Quản lý kênh) · Kho video win · Xưởng sản xuất video · Order từ Ads.
   QUAY VỀ BẢN CŨ: CEO bấm "Quay về giao diện cũ" (ghi d.settings.cmUi="cu"); bấm "Dùng giao diện mới" để bật lại.
   Trang cũ vẫn giữ nguyên trong mã. Dữ liệu cũ (thẻ video, kho, lưu trữ, order, tuyến) chỉ được ĐỌC để hiện;
   việc duyệt / đăng / phân bổ đi qua đúng hàm cũ (openCard, allocKho) nên hai giao diện luôn thấy cùng một dữ liệu.
   Dữ liệu mới chỉ ghi vào khóa mới: d.cmPlan (kế hoạch tháng), d.cmFp (Fanpage), d.cmx (seeding, hashtag),
   d.cmCols (cột tự thêm), d.cmDm (sản phẩm / hình thức tự thêm), d.cmKenhTen (tên hiện của kênh).
   ===================================================================== */
const cmMoi=()=>{try{return ((D()||{}).settings||{}).cmUi!=="cu"}catch(e){return true}};
const CM_SET0=(()=>{const s=PAGE_SETS.find(x=>x.n==="Content");return s?{ids:s.ids.slice(),labels:s.labels.slice(),hide:(s.hide||[]).slice()}:null})();
const CM_SET1={ids:["cm_tq","cm_qlk","#tt","cm_kh","cm_dp","cm_kho","cm_cal","#fp","cm_fpkh","cm_fppa","cm_fplich","cm_fpluong","cm_fpkenh","#x","win","xuongvideo","cm_ord"],
 labels:["Tổng quan","Quản lý kênh","TikTok","Kế hoạch tháng","Điều phối","Kho video","Calendar","Fanpage","Kế hoạch tháng","Pillar & angle","Lịch nội dung","Luồng bài","Danh sách page","","Kho video win","Xưởng sản xuất video","Order từ Ads"],hide:[]};
function cmSetApply(){const s=PAGE_SETS.find(x=>x.n==="Content");if(!s||!CM_SET0)return;const n=cmMoi()?CM_SET1:CM_SET0;s.ids=n.ids;s.labels=n.labels;s.hide=n.hide}
const cmSeeC=u=>u.role==="admin"||u.role==="lead"||u.role==="content";
function cmMenu(){return [MI("cm_tq","Tổng quan",tm("content",u=>u.role!=="digital"),()=>{try{return cmVids().filter(v=>v.st==="cho").length||""}catch(e){return ""}}),
 MI("cm_qlk","Quản lý kênh",tm("content",u=>cmSeeC(u)||u.role==="truongphong")),
 MI("cm_kh","Kế hoạch tháng TikTok",tm("content",u=>can(u,"kehoach.xem"))),MI("cm_dp","Điều phối",tm("content",u=>cmSeeC(u)||can(u,"kehoach.xem"))),MI("cm_kho","Kho video",tm("content",u=>cmSeeC(u)||u.role==="digital")),MI("cm_cal","Calendar",tm("content",u=>can(u,"lich.xem")||cmSeeC(u))),
 MI("cm_fpkh","Kế hoạch tháng Fanpage",tm("content",cmSeeC)),MI("cm_fppa","Pillar & angle",tm("content",cmSeeC)),MI("cm_fplich","Lịch nội dung",tm("content",cmSeeC)),MI("cm_fpluong","Luồng bài",tm("content",cmSeeC)),MI("cm_fpkenh","Danh sách page",tm("content",cmSeeC)),
 ADM_ITEM("win","Kho video win"),MI("xuongvideo","Xưởng sản xuất video",tm("content")),
 MI("cm_ord","Order từ Ads",tm("content",u=>can(u,"order.xem")||cmSeeC(u)),ordCnt)]}
const cmAdmin=()=>!!ME&&ME.role==="admin";
function cmSwitch(to){if(!cmAdmin())return;DB.mutate(ME.name,to==="cu"?"quay về giao diện Content cũ":"bật giao diện Content mới",d=>{d.settings=d.settings||{};d.settings.cmUi=to});PAGE=to==="cu"?"mkt_tq":"cm_tq";render();scrollTo(0,0);toast(to==="cu"?"Đã quay về giao diện cũ. Dữ liệu giữ nguyên.":"Đã bật giao diện mới")}
PAGES.cm_bat=m=>{m.innerHTML=H("Giao diện Content mới","Bản CEO đã duyệt ngày 03/12. Dữ liệu cũ vẫn hiện đủ trong giao diện mới.")+`<section class="card"><p>Bật lại giao diện mới cho cả team Content. Muốn quay về bản này thì bấm "Quay về giao diện cũ" ở trang Tổng quan mới.</p><button class="btn pri" id="cmon">Dùng giao diện mới</button></section>`;$("#cmon").onclick=()=>cmSwitch("moi")};

/* ---------- tiện ích ---------- */
const CMS={tab:{},ff:{},kq:"",so:"moi",fm:0,som:0,fmk:"st",fq:"",tyK:"",calK:"",fpPage:"",fpv:"list",fpt:"all",fsel:new Set(),paSel:"0",paF:"",paU:"",paQ:"",paNew:0,open:"",da:null,hqMoi:0};
const cmMon=()=>String((typeof PERIOD!=="undefined"&&PERIOD.from)||(D().month+"-01")).slice(0,7);
const cmMonL=k=>"tháng "+(+k.slice(5))+"/"+k.slice(0,4);
const cmPrev=k=>{const [y,m]=k.split("-").map(Number),x=new Date(y,m-2,1);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")};
const cmNDays=k=>{const [y,m]=k.split("-").map(Number);return new Date(y,m,0).getDate()};
const cmIn=s=>!!s&&typeof inP==="function"&&inP(s);
const cmIsoVN=s=>{const m=String(s||"").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:""};
const cmDayIso=(th,n)=>+n&&th?th+"-"+String(+n).padStart(2,"0"):"";
/* ngày đăng: ngayDang chỉ là số ngày; thẻ kế hoạch tháng trước mà bấm đăng sang tháng sau thì lấy ngày có số đó gần nhất, không sau lúc bấm Đã đăng (rà 07/12: 15 video đăng 01–07/12 bị hiện 01–07/11) */
const cmDangIso=(th,n,x)=>{const a=cmDayIso(th,n);if(!a||!x||a.slice(0,7)===x.slice(0,7))return a||x||"";const b=cmDayIso(x.slice(0,7),n);return b<=x?b:cmDayIso(cmPrev(x.slice(0,7)),n)};
const cmDM=s=>s?s.slice(8,10)+"/"+s.slice(5,7):"—";
const cmUrl=u=>/^https?:/i.test(u)?u:"https://"+u;
/* ảnh xem trước của file Drive (ấn phẩm bài Fanpage), lấy qua web; video thì phát qua web */
const cmDrvImg=(u,k)=>{const m=String(u||"").match(/[/]d[/]([A-Za-z0-9_-]{10,})/)||String(u||"").match(/[?&]id=([A-Za-z0-9_-]{10,})/);if(!m)return "";return /mp4|mov|reel|video/i.test(k||"")?`<video src="/api/drive/video/${esc(m[1])}" controls playsinline preload="metadata" style="display:block;max-width:100%;max-height:60vh;margin-top:6px;border-radius:8px;background:#000" onerror="this.hidden=true"></video>`:`<a href="${esc(cmUrl(u))}" target="_blank" rel="noopener"><img src="/api/drive/thumb/${esc(m[1])}?s=800" alt="" loading="lazy" style="display:block;max-width:100%;max-height:60vh;margin-top:6px;border-radius:8px;border:1px solid #e5e7eb" onerror="this.hidden=true"></a>`};
const cmLink=u=>u?`<a href="${esc(cmUrl(String(u).trim()))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Mở ↗</a>`:"—";
const cmNum=v=>v==null||v===""?"—":nf(v);
const cmSum=(a,f)=>a.reduce((s,r)=>s+(+(f?f(r):r.sl)||0),0);
const cmLech=(a,b)=>a===b?`<span class="cm-ok">✓</span>`:`<span class="cm-red">${a<b?"thiếu "+(b-a):"thừa "+(a-b)}</span>`;
const cmChip=(t,ok)=>`<span class="cm-chip${ok===true?" ok":ok===false?" bad":""}">${t}</span>`;
function cmMut(label,fn){DB.mutate(ME.name,label,fn);cmRe()}
function cmRe(){renderMain();if(CM_MD)CM_MD()}
const cmWho=n=>{if(!n)return "";const U=D().users||[],u=U.find(x=>x.name===n)||U.find(x=>x.active!==false&&String(x.name||"").split(" ").pop()===n);return u?u.name:n};
const cmNS=()=>[...new Set((D().users||[]).filter(u=>u.active!==false&&u.role!=="admin"&&(u.role==="lead"?(u.team==="content"||u.phongBan==="CM"):(u.role==="content"||userTeam(u)==="content"))).map(u=>u.name).concat(["Agency"]))];
const cmUid=n=>((D().users||[]).find(u=>u.name===n)||{}).id||"";
const cmEd=()=>!!ME&&(can(ME,"kehoach.sua")||ME.role==="admin"||ME.role==="lead");

/* ---------- kênh ---------- */
const cmTT=()=>CHANNELS.filter(c=>c.needId).map(c=>c.k).concat(((D().cmKenhThem)||[]).filter(k=>!CHANNELS.some(c=>c.k===k)));
/* 08/12: tên kênh lấy một chỗ ở Quản lý Kênh & TKQC (qlkCh); d.cmKenhTen cũ thôi dùng vì từng gán nhầm tên shop chính cho Via 2 */
const cmKn=k=>{if(!k)return "";const c=CHANNELS.find(x=>x.k===k);if(!c)return k;if(typeof qlkCh==="function")return qlkCh(k).nm;if(!c.needId)return c.acc||c.short;return /^[\w.]+$/.test(c.acc||"")?"@"+c.acc:c.short||k};
const cmOwner=k=>userName(((D().kenhPT||{})[k]||{}).chinh)||"";

/* ---------- danh mục gõ-hoặc-chọn ---------- */
const cmDm=k=>((D().cmDm||{})[k]||[]);
const CM_SRC={sp:()=>[...new Set((D().catalog||[]).filter(p=>p.active!==false).map(p=>p.n).concat(cmDm("sp")))],
 ht:()=>[...new Set(["Quay mới","Reup","Nhân bản video win","Dựng AI (Worker)"].concat(cmDm("ht")))],nguoi:()=>cmNS()};
const CM_SRCN={sp:"sản phẩm",ht:"hình thức sản xuất",nguoi:"nhân sự"};
const cmSpN=sku=>sku?sk(sku).n:"";

/* =====================================================================
   VIDEO: gộp thẻ video (tháng này + lưu trữ) và video kho chưa đăng thành một danh sách
   ===================================================================== */
const CM_ST=[["lam","Đang làm","gry"],["cho","Chờ duyệt","amb"],["sua","Cần sửa","red"],["pb","Chờ phân bổ","vio"],["cd","Chờ đăng","blu"],["dang","Đã đăng","grn"]];
const cmStT=k=>(CM_ST.find(x=>x[0]===k)||[])[1]||"";
const cmStP=k=>pill(cmStT(k),(CM_ST.find(x=>x[0]===k)||[])[2]||"gry");
/* Lead duyệt xong, thẻ chờ CEO duyệt V2: vẫn đếm vào Chờ duyệt nhưng ghi rõ đang chờ CEO */
const cmStV=v=>v.ceo?pill("Chờ CEO duyệt","amb"):cmStP(v.st);
let CM_VC=null;
function cmVids(){const d=D();if(CM_VC&&CM_VC.u===d.updatedAt&&CM_VC.n===(d.cards||[]).length)return CM_VC.L;
 const out=[],kb={};(d.kho||[]).forEach(k=>kb[k.ma]=k);
 const card=(c,arch)=>{if(cmIsFpCard(c))return;const h=c.history||[],at=to=>{const x=h.find(e=>to.includes(e.to));return x?cmIsoVN(x.t||x.at):""},k=c.khoMa&&kb[c.khoMa],th=c.thang||d.month;
  const st=c.step==="xong"?"dang":c.step==="dang"?"cd":["dvd","dceo"].includes(c.step)?"cho":(c.gopy||[]).length?"sua":"lam";
  const duyet=k?cmIsoVN((k.leadOk&&k.leadOk.at)||k.duyetAt)||k.ngaySX||"":at(["dceo","dang","xong"]);
  const ord=!!c.order;
  out.push({src:"card",id:c.id,ma:c.maVideo||c.id,arch,rp:!!c.repostOf||(typeof mixOf==="function"&&mixOf(c)==="ton"),ten:c.tenDrive||c.hookText||c.yTuong||c.tuyen||c.id,noTen:!(c.tenDrive||c.hookText||c.yTuong),sp:c.sku||"",tuyen:c.tuyen||"",nguoi:c.agency?"Agency":typeof mkOf==="function"?(userName(mkOf(c))||c.nguoiEditTen||""):(userName(c.nguoiEdit||c.nguoiKB||c.nguoi)||c.nguoiEditTen||""),
   kenh:c.kenh||"",st,nop:(k&&k.ngaySX)||at(["dvd"]),duyet:st==="lam"||st==="cho"||st==="sua"?"":duyet,lich:st==="cd"&&+c.day&&!arch?cmDayIso(th,c.day):"",dang:st==="dang"?cmDangIso(th,c.ngayDang,at(["xong"])):"",
   drive:c.linkFinal||c.linkVideo||(k&&k.link)||"",link:c.linkDang||"",tid:c.tiktokId||"",view:+c.view||0,don:+c.don||0,gmv:+c.gmv||0,
   nguon:ord?"Order từ Ads":(k&&k.agency)||c.nguoiDung==="Agency"?"Agency":"Inhouse",dung:ord?"Ads Facebook":chOf(c.kenh).needId?"TikTok":"Page",order:c.order||"",kb:c.noiDung||"",cap:c.caption||"",ceo:c.step==="dceo"})};
 ((d.luuTru||{}).cards||[]).forEach(c=>card(c,true));
 (d.cards||[]).forEach(c=>card(c,false));
 (d.kho||[]).forEach(k=>{if(k.maDang)return;const ok=(k.duyet||"").toLowerCase()==="đã duyệt"||!!k.leadOk;
  const st=k.sua?"sua":k.choDuyet&&!k.leadOk?"cho":ok?"pb":"cho";
  out.push({src:"kho",id:k.ma,ma:k.ma,arch:false,ten:k.ten||k.tuyen||k.skuText||k.ma,noTen:!k.ten,sp:k.sku||"",tuyen:k.tuyen||"",nguoi:cmWho(k.nguoiId?userName(k.nguoiId)||k.nguoi:k.nguoi),kenh:"",goiY:k.kenhDeXuat||"",st,
   nop:k.ngaySX||"",duyet:st==="pb"?cmIsoVN((k.leadOk&&k.leadOk.at)||k.duyetAt)||k.ngaySX||"":"",lich:"",dang:"",drive:k.link||"",link:"",tid:"",view:0,don:0,gmv:0,nguon:k.agency?"Agency":"Inhouse",dung:"TikTok",order:"",kb:"",cap:k.caption||""})});
 CM_VC={u:d.updatedAt,n:(d.cards||[]).length,L:out};return out}
/* video kho tồn đăng nguyên (mixOf ton) và đăng lại không tính sản xuất; người = mkOf như Năng suất cũ (rà T11 06/12) */
/* đếm theo kỳ ở nút đầu trang: sản xuất = Lead duyệt trong kỳ, lên kênh = đăng trong kỳ; còn lại là tình trạng hiện tại */
function cmCnt(L){const o={sx:0,air:0,lam:0,cho:0,sua:0,pb:0,cd:0,lich:0};L.forEach(v=>{if(!v.rp&&cmIn(v.duyet))o.sx++;if(cmIn(v.dang))o.air++;if(!v.arch&&v.st!=="dang")o[v.st]++});return o}
const cmX=id=>((D().cmx||{})[id]||{});
const cmSeedTxt=id=>{const s=cmX(id).seed||[];return s.length?`${s.filter(x=>x[1]).length}/${s.length} đã seed`:"—"};

/* =====================================================================
   KẾ HOẠCH THÁNG TIKTOK (d.cmPlan[tháng]); chưa sửa thì hiện số gợi ý lấy từ tuyến nội dung đang có
   ===================================================================== */
const CM_TQ0=d=>{const n=(d.plan&&d.plan.notes1)||{};return [{h:"Mục tiêu GMV",nd:""},{h:"Key message",nd:""},{h:"Mục tiêu view",nd:""},{h:"Trọng tâm",nd:""},{h:"Việc cần làm",nd:""},
 {h:"Tháng trước làm tốt / chưa tốt",nd:n.nhanDinh||""},{h:"Vấn đề tháng này",nd:n.vanDe||""},{h:"Nguồn lực thay đổi",nd:n.nguonLuc||""}]};
function cmPlan0(d,mon){const muc={};(d.tuyen||[]).forEach(t=>{if(!chOf(t.kenh).needId)return;const L=muc[t.kenh]=muc[t.kenh]||[],n=cmSpN(t.sku),r=L.find(x=>x.sp===n);if(r)r.sl+=+t.kh||0;else L.push({sp:n,sl:+t.kh||0})});
 return {tq:CM_TQ0(d),muc,nsp:[]}}
const cmPlanR=mon=>{const d=D();return (d.cmPlan||{})[mon]||cmPlan0(d,mon)};
function cmPlanW(d,mon){d.cmPlan=d.cmPlan||{};if(!d.cmPlan[mon])d.cmPlan[mon]=cmPlan0(d,mon);const p=d.cmPlan[mon];p.muc=p.muc||{};p.nsp=p.nsp||[];p.tq=p.tq||[];return p}
const cmMuc=(mon,k)=>cmPlanR(mon).muc[k]||[];
const cmKT=(mon,k)=>cmSum(cmMuc(mon,k));
const cmKG=(mon,k)=>cmSum(cmPlanR(mon).nsp.filter(r=>r.kenh===k));
/* tháng trước: số video đã lên kênh đó (theo ngày đăng) */
const cmAir=(mon,k,sp)=>cmVids().filter(v=>v.dang&&v.dang.slice(0,7)===mon&&(!k||v.kenh===k)&&(!sp||cmSpN(v.sp)===sp)).length;

/* =====================================================================
   BẢNG KIỂU POSCAKE: kéo mép cột đổi độ rộng, ⚙ chọn / xếp cột, thêm cột, tô màu dòng
   ===================================================================== */
const CM_LS=(()=>{try{return JSON.parse(localStorage.getItem("cm_cfg")||"{}")}catch(e){return {}}})();
const cmLSsave=()=>{try{localStorage.setItem("cm_cfg",JSON.stringify(CM_LS))}catch(e){}};
const CMG={};
function cmCfg(id,cols,opt){const def=cols.filter(x=>!x.off).map(x=>x.k);let c=CM_LS[id];if(!c)c=CM_LS[id]={order:def.slice(),w:{},rules:{}};c.def=def;(opt.rules||[]).forEach(r=>{if(c.rules[r.k]===undefined)c.rules[r.k]=r.on!==false});return c}
const cmExtra=id=>((D().cmCols||{})[id]||[]).map(x=>Object.assign({cus:1,grp:"Cột tự thêm"},x));
const cmAllC=id=>CMG[id].cols.concat(CMG[id].opt.noAdd?[]:cmExtra(id));
const cmW=x=>x.w||(x.type==="step"?130:x.html||x.type?150:x.num||x.auto?105:200);
function cmCell(id,i,x,r,rows,ed){const v=r[x.k],key=`${id}|${i}|${x.k}`;
 if(x.html)return `<td class="${x.num?"n":""}">${x.html(r,i)}</td>`;
 if(x.auto)return `<td class="n cm-auto">${x.auto(r,rows,i)}</td>`;
 if(!ed)return `<td class="${x.num?"n":""}">${esc(v==null||v===""?"":x.num?nf(v):v)}</td>`;
 if(x.type==="step")return `<td class="n"><span class="cm-stp"><button type="button" data-st="${key}|-1" title="Bớt 1">−</button><input data-sv="${key}" value="${+v||0}" inputmode="numeric"><button type="button" data-st="${key}|1" title="Thêm 1">+</button></span></td>`;
 if(x.type==="cb")return `<td><input class="cm-ci" data-cb="${key}" data-src="${x.src}" value="${esc(v||"")}" placeholder="Gõ hoặc chọn…" autocomplete="off"></td>`;
 if(x.type==="sel"){const o=(typeof x.opts==="function"?x.opts():x.opts).map(t=>Array.isArray(t)?t:[t,t]);return `<td><select class="cm-cs" data-ss="${key}"><option value="">— chọn —</option>${o.map(([a,b])=>`<option value="${esc(a)}" ${a===v?"selected":""}>${esc(b)}</option>`).join("")}</select></td>`}
 return `<td><input class="cm-ci${x.num?" n":""}" data-g="${key}" value="${esc(v==null||v===""?"":x.num?nf(v):v)}"></td>`}
function cmGrid(id,cols,rows,opt){opt=opt||{};CMG[id]={cols,rows,opt};const c=cmCfg(id,cols,opt),AC=cmAllC(id),ed=!opt.ro&&opt.set;
 const all=c.order.map(k=>AC.find(x=>x.k===k)).filter(Boolean),sum=opt.sum||[],rules=(opt.rules||[]).filter(r=>c.rules[r.k]);
 const W=all.map(x=>c.w[x.k]||cmW(x)),del=ed&&opt.del,tw=W.reduce((a,b)=>a+b,0)+(del?34:0);
 return `${opt.bare?"":`<div class="cm-gh"><b>${opt.title||""}</b>${opt.hint?`<small class="hint">${opt.hint}</small>`:""}<span class="sp"></span>${opt.tool||""}<button type="button" class="btn sm" data-cfg="${id}">⚙ Cấu hình cột</button>${ed&&opt.add?`<button type="button" class="btn sm" data-addrow="${id}">+ Thêm dòng</button>`:""}</div>`}
 <div class="cm-tw${opt.tall?" tall":""}"><table class="cm-gt" style="width:${tw}px"><colgroup>${W.map((w,j)=>`<col data-ci="${j}" style="width:${w}px">`).join("")}${del?'<col style="width:34px">':""}</colgroup>
 <thead><tr>${all.map((x,j)=>`<th class="${x.num||x.auto||x.type==="step"?"n":""}${x.cus?" cus":""}" title="${esc(x.t)} · kéo mép phải để đổi độ rộng">${esc(x.t)}<span class="cm-rz" data-rz="${id}|${j}|${x.k}"></span></th>`).join("")}${del?"<th></th>":""}</tr></thead><tbody>
 ${rows.map((r,i)=>{const hit=rules.find(z=>z.test(r,rows));return `<tr ${opt.rowAttr?opt.rowAttr(r,i):""} ${hit?`style="background:${hit.mau}" title="${esc(hit.t)}"`:""}>${all.map(x=>cmCell(id,i,x,r,rows,ed)).join("")}${del?`<td><button type="button" class="cm-del" data-del="${id}|${i}" title="Xóa dòng">✕</button></td>`:""}</tr>`}).join("")||`<tr><td colspan="${all.length+1}" class="hint" style="text-align:center;padding:14px">${opt.empty||"Chưa có dòng nào"}</td></tr>`}</tbody>
 ${sum.length&&rows.length?`<tfoot><tr class="cm-tot">${all.map((x,j)=>j===0?`<th>Tổng</th>`:sum.includes(x.k)?`<th class="n">${nf(rows.reduce((a,r,i)=>a+(+(x.auto?String(x.auto(r,rows,i)).replace(/\D/g,""):r[x.k])||0),0))}</th>`:"<th></th>").join("")}${del?"<th></th>":""}</tr></tfoot>`:""}</table></div>${opt.foot?opt.foot():""}`}
function cmSet(key,val){const [id,i,k]=key.split("|"),g=CMG[id];if(!g||!g.opt.set)return;const r=g.rows[+i];if(r&&String(r[k]??"")===String(val))return;g.opt.set(+i,k,val)}
function cmBindGrid(m){
 m.querySelectorAll("[data-g]").forEach(t=>t.onchange=()=>{const [id,,k]=t.dataset.g.split("|"),col=cmAllC(id).find(c=>c.k===k),v=t.value.trim();cmSet(t.dataset.g,col&&col.num?(+v.replace(/\D/g,"")||0):v)});
 m.querySelectorAll("[data-st]").forEach(b=>b.onclick=e=>{e.stopPropagation();const p=b.dataset.st.split("|"),dl=+p.pop(),r=CMG[p[0]].rows[+p[1]];cmSet(p.join("|"),Math.max(0,(+r[p[2]]||0)+dl))});
 m.querySelectorAll("[data-sv]").forEach(t=>t.onchange=()=>cmSet(t.dataset.sv,Math.max(0,+t.value.replace(/\D/g,"")||0)));
 m.querySelectorAll("[data-ss]").forEach(s=>s.onchange=()=>cmSet(s.dataset.ss,s.value));
 m.querySelectorAll("[data-addrow]").forEach(b=>b.onclick=()=>CMG[b.dataset.addrow].opt.add());
 m.querySelectorAll("[data-del]").forEach(b=>b.onclick=e=>{e.stopPropagation();const [id,i]=b.dataset.del.split("|");CMG[id].opt.del(+i);toast("Đã xóa dòng")});
 m.querySelectorAll("[data-cfg]").forEach(b=>b.onclick=e=>{e.stopPropagation();cmOpenCfg(b.dataset.cfg)});
 m.querySelectorAll("[data-rz]").forEach(h=>{h.onclick=e=>e.stopPropagation();h.onpointerdown=e=>{e.preventDefault();e.stopPropagation();const [id,j,k]=h.dataset.rz.split("|"),tb=h.closest("table"),col=tb.querySelector(`col[data-ci="${j}"]`),x0=e.clientX,w0=parseFloat(col.style.width),t0=parseFloat(tb.style.width);
  const mv=ev=>{const w=Math.max(60,Math.round(w0+ev.clientX-x0));col.style.width=w+"px";tb.style.width=(t0+w-w0)+"px";CM_LS[id].w[k]=w};
  const up=()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);cmLSsave()};
  document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up)}});
 m.querySelectorAll("table.cm-gt input,table.cm-gt select,.cm-stp").forEach(e=>e.addEventListener("click",ev=>ev.stopPropagation()));
}
function cmOpenCfg(id){const c=CM_LS[id],g=CMG[id],T={del:[],order:c.order.slice(),rules:Object.assign({},c.rules),q:"",rw:0,extra:cmExtra(id).map(x=>({k:x.k,t:x.t,num:x.num}))};
 const md=document.createElement("div");md.className="cm-mdl";md.style.zIndex=90;document.body.appendChild(md);const close=()=>md.remove();md.onclick=e=>{if(e.target===md)close()};
 const draw=()=>{const AC=g.cols.concat(g.opt.noAdd?[]:T.extra.map(x=>Object.assign({cus:1,grp:"Cột tự thêm"},x))),grps=[...new Set(AC.map(x=>x.grp||"Cột có sẵn"))];
  md.innerHTML=`<div class="cm-box"><div class="cm-hd">Cấu hình cột<span class="sp"></span><button type="button" class="btn sm" id="cx">✕</button></div><div class="cm-cfg">
  <div class="l"><input id="cq" placeholder="Tìm cột" value="${esc(T.q)}">
   ${grps.map(gp=>{const L=AC.filter(x=>(x.grp||"Cột có sẵn")===gp&&(!T.q||x.t.toLowerCase().includes(T.q.toLowerCase())));return L.length?`<div class="gh">${esc(gp)}</div>${L.map(x=>`<label><input type="checkbox" data-ck="${esc(x.k)}" ${T.order.includes(x.k)?"checked":""}> ${esc(x.t)}${x.auto?' <small class="hint">(tự tính)</small>':""}${x.cus&&g.opt.xoaCot?` <a href="#" data-xc="${esc(x.k)}" style="color:#d92d20;font-size:12px;margin-left:6px">xóa cột</a>`:""}</label>`).join("")}`:""}).join("")}
   ${g.opt.noAdd?"":`<div class="gh">Thêm cột mới</div><div class="cm-row"><input id="nc" placeholder="Tên cột, ví dụ: Ngân sách Ads" style="flex:1"><select id="nt"><option value="">Chữ</option><option value="1">Số</option></select><button type="button" class="btn pri sm" id="na">Thêm</button></div><small class="hint">Cột tự thêm dùng chung cho cả team và giữ cho các tháng sau.</small>`}</div>
  <div class="r">${(g.opt.rules||[]).length?`<b>Hiển thị màu cho dòng</b>${g.opt.rules.map(r=>`<div class="cm-tg"><span class="cm-sw ${T.rules[r.k]?"on":""}" data-sw="${r.k}"></span>${esc(r.t)}<span class="cm-sq" style="background:${r.mau}"></span></div>`).join("")}<div style="height:10px"></div>`:""}
   <b>Cột hiển thị</b> <small class="hint">kéo ⠿ để đổi thứ tự</small><div style="margin-top:8px">${T.order.map((k,i)=>{const x=AC.find(y=>y.k===k);return x?`<div class="cm-it" draggable="true" data-i="${i}"><span class="hint">⠿</span>${esc(x.t)}${i===0?"":`<button type="button" class="x" data-rm="${esc(k)}">✕</button>`}</div>`:""}).join("")}</div></div></div>
  <div class="cm-ft"><button type="button" class="btn" id="cdef">Khôi phục mặc định</button><span class="sp"></span><button type="button" class="btn" id="chuy">Hủy</button><button type="button" class="btn pri" id="cok">Áp dụng</button></div></div>`;
  md.querySelector("#cx").onclick=close;md.querySelector("#chuy").onclick=close;
  const q=md.querySelector("#cq");q.oninput=()=>{T.q=q.value;draw();const n=md.querySelector("#cq");n.focus();n.setSelectionRange(n.value.length,n.value.length)};
  md.querySelectorAll("[data-ck]").forEach(ck=>ck.onchange=()=>{const k=ck.dataset.ck;if(ck.checked)T.order.push(k);else T.order=T.order.filter(x=>x!==k);draw()});
  md.querySelectorAll("[data-xc]").forEach(b=>b.onclick=e=>{e.preventDefault();const k=b.dataset.xc;T.extra=T.extra.filter(x=>x.k!==k);T.order=T.order.filter(x=>x!==k);T.del.push(k);draw()});
  md.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{T.order=T.order.filter(x=>x!==b.dataset.rm);draw()});
  md.querySelectorAll("[data-sw]").forEach(s=>s.onclick=()=>{T.rules[s.dataset.sw]=!T.rules[s.dataset.sw];draw()});
  const na=md.querySelector("#na");if(na)na.onclick=()=>{const t=md.querySelector("#nc").value.trim();if(!t)return;const k="x_"+Date.now().toString(36);T.extra.push({k,t,num:!!md.querySelector("#nt").value,isNew:1});T.order.push(k);draw()};
  md.querySelector("#cdef").onclick=()=>{T.order=c.def.slice();T.rw=1;(g.opt.rules||[]).forEach(r=>T.rules[r.k]=r.on!==false);draw()};
  md.querySelector("#cok").onclick=()=>{c.order=T.order;c.rules=T.rules;if(T.rw)c.w={};cmLSsave();const nw=T.extra.filter(x=>x.isNew);close();
   const dl=T.del.slice();if(nw.length||dl.length)cmMut((nw.length?"thêm cột "+nw.map(x=>x.t).join(", "):"")+(nw.length&&dl.length?"; ":"")+(dl.length?"xóa cột tự thêm":""),d=>{d.cmCols=d.cmCols||{};d.cmCols[id]=(d.cmCols[id]||[]).filter(x=>!dl.includes(x.k)).concat(nw.map(x=>({k:x.k,t:x.t,num:x.num})))});else cmRe();toast("Đã áp dụng cấu hình cột")};
  let from=null;md.querySelectorAll(".cm-it").forEach(el=>{el.ondragstart=()=>{from=+el.dataset.i};el.ondragover=e=>e.preventDefault();
   el.ondrop=e=>{e.preventDefault();const to=+el.dataset.i;if(from==null||from===to)return;const [k]=T.order.splice(from,1);T.order.splice(to,0,k);from=null;draw()}})};
 draw()}

/* ---------- ô gõ hoặc chọn (thêm mới được) ---------- */
let CM_CBI=null;
function cmCbBox(){let p=document.getElementById("cmcbp");if(!p){p=document.createElement("div");p.id="cmcbp";document.body.appendChild(p)}return p}
function cmCbDraw(){const p=cmCbBox(),i=CM_CBI;if(!i||!i.isConnected){p.style.display="none";return}const L=CM_SRC[i.dataset.src](),raw=i.value.trim(),q=i._all?"":raw.toLowerCase();
 const F=L.filter(x=>!q||x.toLowerCase().includes(q)).slice(0,60),ex=L.some(x=>x.toLowerCase()===raw.toLowerCase());
 p.innerHTML=F.map((x,j)=>`<div data-v="${esc(x)}" class="${j===0&&q?"hi":""}">${esc(x)}</div>`).join("")+(raw&&!ex?`<div class="add" data-new="${esc(raw)}">+ Thêm ${CM_SRCN[i.dataset.src]} mới “${esc(raw)}”</div>`:"")+(!F.length&&!raw?`<div class="hint">Gõ tên để thêm</div>`:"");
 const r=i.getBoundingClientRect();p.style.left=r.left+"px";p.style.top=(r.bottom+2)+"px";p.style.minWidth=Math.max(220,r.width)+"px";p.style.display="block"}
function cmCbPick(v,isNew){const i=CM_CBI;if(!i)return;CM_CBI=null;cmCbDraw();i.value=v;const src=i.dataset.src;
 if(isNew&&src!=="nguoi"&&!CM_SRC[src]().includes(v))DB.mutate(ME.name,"thêm "+CM_SRCN[src]+" mới "+v,d=>{d.cmDm=d.cmDm||{};d.cmDm[src]=(d.cmDm[src]||[]).concat([v])});
 if(i.dataset.cb.split("|").length===3)cmSet(i.dataset.cb,v)}
document.addEventListener("focusin",e=>{if(e.target.matches&&e.target.matches("input[data-cb]")){CM_CBI=e.target;CM_CBI._all=1;CM_CBI._v0=CM_CBI.value;cmCbDraw()}});
document.addEventListener("input",e=>{if(e.target===CM_CBI){CM_CBI._all=0;cmCbDraw()}});
document.addEventListener("focusout",e=>{if(e.target===CM_CBI){const i=CM_CBI;setTimeout(()=>{if(CM_CBI!==i)return;const v=i.value.trim(),hit=CM_SRC[i.dataset.src]().find(x=>x.toLowerCase()===v.toLowerCase());if(hit&&hit!==i._v0)cmCbPick(hit);else{if(!hit&&v!==i._v0)i.value=i._v0;CM_CBI=null;cmCbDraw()}},150)}});
document.addEventListener("keydown",e=>{if(e.target!==CM_CBI||e.key!=="Enter")return;e.preventDefault();const h=document.querySelector("#cmcbp [data-v].hi")||document.querySelector("#cmcbp [data-new]");if(h)cmCbPick(h.dataset.v||h.dataset.new,!!h.dataset.new)});
document.addEventListener("mousedown",e=>{const x=e.target.closest&&e.target.closest("#cmcbp [data-v],#cmcbp [data-new]");if(x){e.preventDefault();cmCbPick(x.dataset.v||x.dataset.new,!!x.dataset.new)}});
window.addEventListener("scroll",()=>{if(CM_CBI)cmCbDraw()},true);

/* ---------- cửa sổ sửa chi tiết ---------- */
let CM_MD=null;
function cmOpenM(title,body,bind){cmCloseM(1);const md=document.createElement("div");md.className="cm-mdl";md.id="cmmdl";document.body.appendChild(md);
 CM_MD=()=>{if(!md.isConnected){CM_MD=null;return}const mb=md.querySelector(".cm-mb"),sx=mb?mb.scrollTop:0;md.innerHTML=`<div class="cm-box ed"><div class="cm-hd">${title()}<span class="sp"></span><button type="button" class="btn sm" id="mx">✕</button></div><div class="cm-mb">${body()}</div><div class="cm-ft"><span class="hint">Sửa xong là lưu, bảng bên ngoài tự cộng lại.</span><span class="sp"></span><button type="button" class="btn pri" id="mok">Xong</button></div></div>`;
  md.querySelector(".cm-mb").scrollTop=sx;md.querySelector("#mx").onclick=()=>cmCloseM();md.querySelector("#mok").onclick=()=>cmCloseM();cmBindGrid(md);bind&&bind(md)};
 md.onclick=e=>{if(e.target===md)cmCloseM()};CM_MD()}
function cmCloseM(q){const md=document.getElementById("cmmdl");if(md)md.remove();CM_MD=null;if(!q)renderMain()}

/* ---------- khung trang: tiêu đề + tab ---------- */
const cmTabs=(key,list)=>{const cur=CMS.tab[key]&&list.some(x=>x[0]===CMS.tab[key])?CMS.tab[key]:list[0][0];return [cur,`<div class="tabs cm-tabs">${list.map(([k,t])=>`<button type="button" data-cmtab="${key}|${k}" class="${k===cur?"on":""}">${t}</button>`).join("")}</div>`]};
function cmPage(fn){return m=>{m.innerHTML=fn();m.querySelectorAll("[data-cmtab]").forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.cmtab.split("|");CMS.tab[k]=v;renderMain()});cmBindGrid(m);const b=CM_B[PAGE];if(b)b(m);
 m.querySelectorAll("[data-pk]").forEach(r=>r.onclick=e=>{if(e.target.closest("a,input,select,button"))return;cmPeek(r.dataset.pk)});
 m.querySelectorAll("[data-oc]").forEach(r=>r.onclick=e=>{if(e.target.closest("a,input,select,button"))return;openCard(r.dataset.oc)})}}
const CM_B={};
const cmH=(t,s,right)=>`<div class="ph cm-ph"><div><h1>${t}</h1>${s?`<div class="ph-sub">${s}</div>`:""}</div>${right?`<div class="cm-phr">${right}</div>`:""}</div>`;

/* =====================================================================
   1. TỔNG QUAN
   ===================================================================== */
PAGES.cm_tq=cmPage(()=>{const [t,h]=cmTabs("tq",[["sx","Tiến độ sản xuất"],["hq","Hiệu quả kênh"],["hv","Hiệu quả video"],["da","Dự án & chiến dịch"]]);
 return cmH("Tổng quan Content","Số theo thời gian chọn ở nút đầu trang · "+esc(pLabel()))+h+`<div class="cm-tqp">${t==="sx"?cmTqSx():t==="hq"?cmTqHq():t==="hv"?cmTqHv():cmTqDa()}</div>`});
function cmTqSx(){const mon=cmMon(),V=cmVids(),N=cmCnt(V),K=cmTT(),T=K.reduce((s,k)=>s+cmKT(mon,k),0),P=cmPlanR(mon);
 const nd=cmNDays(mon),td=new Date(),dayN=mon===td.toISOString().slice(0,7)?td.getDate():nd,need=Math.round(T*dayN/nd);
 const k=(cl,lb,v,sub,go,ic,tag)=>`<div class="cm-sxc${go?" clk":""}" title="${esc(sub)}"${go?` data-kgo="${go}"`:""}><small>${cmIc(ic,cl)}${lb}</small><b>${v}${tag?` <em style="color:${cl};background:${cl}1a">${tag}</em>`:""}</b></div>`;
 const fpD=cmFpPosts().filter(p=>p.st==="p"&&cmIn(p.ngay));
 const ns=cmNS(),spL=[...new Set(K.flatMap(kk=>cmMuc(mon,kk).map(r=>r.sp)).concat(V.filter(v=>cmIn(v.duyet)||cmIn(v.dang)||(!v.arch&&v.st!=="dang")).map(v=>cmSpN(v.sp))))].filter(Boolean);
 const spT=s=>K.reduce((a,kk)=>a+cmSum(cmMuc(mon,kk).filter(r=>r.sp===s)),0),nK=(p,s)=>cmSum(P.nsp.filter(r=>r.nguoi===p&&(!s||r.sp===s)));
 return `<div class="cm-sxk">${k("#4f46e5","Mục tiêu tháng",nf(T),"cộng kế hoạch các kênh TikTok","","target")}${k("#2563eb","Đã sản xuất",N.sx,T?`Lead duyệt · ${Math.round(N.sx/T*100)}% mục tiêu`:"Lead duyệt trong kỳ","","check",T?Math.round(N.sx/T*100)+"%":"")}${k("#16a34a","Đã lên kênh",N.air,T?`cần ${need} tới hôm nay`:"đăng trong kỳ","","up",T?"cần "+need:"")}${k("#d97706","Chờ Lead duyệt",N.cho,"hết tháng chưa duyệt thì sang tháng sau","cho","clock")}${k("#dc2626","Cần sửa",N.sua,"Lead trả lại","sua","edit")}${k("#7c3aed","Chờ phân bổ",N.pb,"chưa có kênh","pb","split")}${k("#0ea5e9","Chờ đăng",N.cd+N.lich,`đã lên lịch ${N.lich}`,"cd","cal",N.lich?"lịch "+N.lich:"")}${k("#64748b","Còn phải làm",nf(Math.max(0,T-N.sx-N.cho-N.sua)),"mục tiêu − đã có","","list")}</div>
 <section class="card"><h3 class="cm-h3">Tiến độ theo kênh <small class="hint">TikTok tính video đã lên kênh, Fanpage tính bài đã đăng</small></h3><div class="cm-tw"><table class="cm-t cm-cmp"><thead><tr><th>Kênh</th><th>Giữ kênh</th><th class="n">Đã lên / mục tiêu</th><th style="width:22%">Tiến độ</th><th class="n">Chờ đăng</th><th class="n">Chờ duyệt</th><th class="n">Cần sửa</th></tr></thead><tbody>
 ${K.map(kk=>{const n=cmCnt(V.filter(v=>v.kenh===kk)),t=cmKT(mon,kk);return cmTqChR("TikTok",cmKn(kk),cmOwner(kk)||"—",n.air,t,"video","#16a34a",n.cd+n.lich,n.cho,n.sua)}).join("")}
 ${cmFpPages().filter(p=>p.tt!=="Tạm dừng"&&p.tt!=="Đóng").map(pg=>{const L=cmFpPosts().filter(p=>p.page===pg.ten),d=L.filter(p=>p.st==="p"&&cmIn(p.ngay)).length,t=cmFpGoalPosts(mon,pg.ten);return cmTqChR("Fanpage",/page/i.test(pg.ten)?pg.ten:"Page "+pg.ten,pg.nd||pg.qt||"—",d,t,"bài","#7c3aed",L.filter(p=>p.st==="d").length,L.filter(p=>p.st==="c").length,null)}).join("")}</tbody></table></div></section>
 <section class="card"><h3 class="cm-h3">Tình trạng theo sản phẩm</h3><div class="cm-tw"><table class="cm-t"><thead><tr><th>Sản phẩm</th><th class="n">Mục tiêu</th><th class="n">Chờ duyệt</th><th class="n">Cần sửa</th><th class="n">Đã sản xuất</th><th class="n">Chờ phân bổ / chờ đăng</th><th class="n">Đã lên kênh</th><th class="n">% sản xuất</th></tr></thead><tbody>
 ${spL.map(s=>{const n=cmCnt(V.filter(v=>cmSpN(v.sp)===s)),t=spT(s);if(!t&&!n.cho&&!n.sua&&!n.sx&&!n.pb&&!n.cd&&!n.lich&&!n.air)return "";return `<tr><td>${esc(s)}</td><td class="n">${t||"—"}</td><td class="n">${n.cho}</td><td class="n">${n.sua}</td><td class="n">${n.sx}</td><td class="n">${n.pb+n.cd+n.lich}</td><td class="n">${n.air}</td><td class="n">${t?Math.round(n.sx/t*100)+"%":"—"}</td></tr>`}).join("")||`<tr><td colspan="8" class="hint">Chưa có số trong kỳ này.</td></tr>`}</tbody></table></div></section>
 <section class="card"><h3 class="cm-h3">Năng suất nhân sự <small class="hint">gồm cả Agency · bấm tên để xem từng sản phẩm</small></h3><div class="cm-tw"><table class="cm-t"><thead><tr><th>Nhân sự</th><th class="n">Chỉ tiêu</th><th class="n">Đã sản xuất</th><th class="n">% đạt</th><th class="n">Chờ duyệt</th><th class="n">Cần sửa</th><th class="n">Còn thiếu</th><th class="n">Bài Fanpage đã đăng</th><th>Giữ kênh · đã lên kênh</th></tr></thead><tbody>
 ${[...new Set(ns.concat(V.filter(v=>cmIn(v.duyet)).map(v=>v.nguoi)).filter(Boolean))].map(p=>{const L=V.filter(v=>v.nguoi===p),n=cmCnt(L),ct=nK(p),own=K.filter(x=>cmOwner(x)===p),op=CMS.open===p;
  if(!ct&&!n.sx&&!n.cho&&!n.sua&&!own.length&&!fpD.some(x=>x.nguoi===p))return "";
  return `<tr class="clk" data-pp="${esc(p)}"><td>${op?"▾":"▸"} ${esc(p)}</td><td class="n">${ct||"—"}</td><td class="n">${n.sx}</td><td class="n">${ct?Math.round(n.sx/ct*100)+"%":"—"}</td><td class="n">${n.cho}</td><td class="n">${n.sua}</td><td class="n">${ct?Math.max(0,ct-n.sx):"—"}</td><td class="n">${fpD.filter(x=>x.nguoi===p).length}</td><td>${own.map(x=>esc(cmKn(x))+": "+cmCnt(V.filter(v=>v.kenh===x)).air).join(", ")}</td></tr>`
  +(op?[...new Set(P.nsp.filter(r=>r.nguoi===p).map(r=>r.sp).concat(L.filter(v=>cmIn(v.duyet)||(!v.arch&&v.st!=="dang")).map(v=>cmSpN(v.sp))))].filter(Boolean).map(s=>{const q=cmCnt(L.filter(v=>cmSpN(v.sp)===s)),c=nK(p,s);return `<tr class="cm-sub"><td style="padding-left:26px">${esc(s)}</td><td class="n">${c||"—"}</td><td class="n">${q.sx}</td><td class="n">${c?Math.round(q.sx/c*100)+"%":"—"}</td><td class="n">${q.cho}</td><td class="n">${q.sua}</td><td class="n">${c?Math.max(0,c-q.sx):"—"}</td><td></td><td></td></tr>`}).join(""):"")}).join("")}</tbody></table></div>
 <p class="hint">Chỉ tiêu lấy từ TikTok › Kế hoạch tháng › Chỉ tiêu từng người. Đã sản xuất = video Lead duyệt trong kỳ, tính cho người làm (video lấy từ kho đăng lại tính cho người edit).</p></section>`}
/* Tổng quan › dòng tiến độ một kênh (CEO 06/12: bảng gọn thay thẻ to) */
function cmTqChR(loai,ten,giu,len,t,dv,cl,cd,cho,sua){const pc=t?Math.min(100,len/t*100):0;return `<tr><td><span class="cm-tql ${loai==="TikTok"?"tt":"fb"}">${loai}</span>${esc(ten)}</td><td>${esc(giu)}</td><td class="n"><b>${len}</b> / ${t||"—"} ${dv}</td><td><div class="cm-bar" style="margin:0"><i style="width:${pc}%;background:${cl}"></i></div></td><td class="n">${cd}</td><td class="n">${cho}</td><td class="n">${sua==null?"—":sua}</td></tr>`}
const cmTTurl=v=>v.link||(v.tid?`https://www.tiktok.com/@${/^[\w.]+$/.test(chOf(v.kenh).acc||"")?chOf(v.kenh).acc:"aillavietnamstore"}/video/${v.tid}`:"");
/* CEO 06/12: video win cũ chỉ có mã thì lấy tên, đơn, GMV từ số video agent TikTok kéo; thêm ngày đăng (lấy từ mã video) */
function cmWinAg(){if(typeof TSB==="undefined"||typeof ttsMerge!=="function")return {};if(!TSB.all){if(typeof tsbLoadAll==="function")tsbLoadAll();return {}}
 const r=ttsMerge("videos","2025-01-01",new Date().toISOString().slice(0,10)),m={};((r&&r.data&&r.data.top)||[]).forEach(v=>{if(v.id)m[String(v.id)]=v});return m}
function cmWins(){const d=D(),W=+(d.settings||{}).winnerOrders||100,day=id=>typeof qlkVidDay==="function"?qlkVidDay(String(id||"")):"",V=cmVids().filter(v=>v.src==="card"&&v.don>=W).map(v=>{const id=(cmTTurl(v).match(/\d{19}/)||[""])[0];return {ten:v.ten,nguoi:v.nguoi,loai:v.nguon==="Agency"?"Agency":"Inhouse",kenh:v.kenh,don:v.don,gmv:v.gmv,tt:cmTTurl(v),drive:v.drive,ngay:day(id)||String(v.dang||"").slice(0,10)}});
 const seen=new Set(V.map(v=>(v.tt.match(/\d{19}/)||[""])[0])),AG=cmWinAg();(d.oldWins||[]).forEach(w=>{if(seen.has(String(w.id)))return;const a=AG[String(w.id)]||{},no=!w.ten&&!+w.don;
  V.push({ten:w.ten||a.t||"",nguoi:"",loai:"Inhouse",kenh:w.kenh||"",don:no?(a.don!=null?+a.don:null):+w.don||0,gmv:no?(a.gmv!=null?+a.gmv:null):+w.gmv||0,tt:w.id?`https://www.tiktok.com/@aillavietnamstore/video/${w.id}`:"",drive:"",ngay:day(w.id)||String(w.tm||"").replace(/\//g,"-")})});
 return V.sort((a,b)=>(b.gmv||0)-(a.gmv||0))}
/* Icon nhỏ nét mảnh cho tab Hiệu quả kênh (CEO duyệt demo 07/12) */
const CM_IC={"video": "<rect x=\"3\" y=\"5\" width=\"13\" height=\"14\" rx=\"2\"/><path d=\"M16 10l5-3v10l-5-3\"/>", "cart": "<path d=\"M3 4h2l2.4 11h10.2L20 8H6.2\"/><circle cx=\"9\" cy=\"19.5\" r=\"1.3\"/><circle cx=\"17\" cy=\"19.5\" r=\"1.3\"/>", "money": "<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.6\"/>", "users": "<circle cx=\"9\" cy=\"8.5\" r=\"3.2\"/><path d=\"M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5\"/><path d=\"M15.5 5.6a3 3 0 010 5.8M17.5 14.4c1.7.6 2.8 2.2 3 4.6\"/>", "chat": "<path d=\"M4 5h16v11H9l-5 4z\"/>", "tt": "<path d=\"M14 3v11.5a3.5 3.5 0 11-3.5-3.5\"/><path d=\"M14 3c.5 2.6 2.3 4.3 5 4.6\"/>", "fb": "<path d=\"M14.5 8H17V4.5h-2.7C11.8 4.5 10.5 6 10.5 8.6V11H8v3.5h2.5V21H14v-6.5h2.6l.4-3.5h-3V9c0-.6.3-1 .5-1z\"/>", "target": "<circle cx=\"12\" cy=\"12\" r=\"8\"/><circle cx=\"12\" cy=\"12\" r=\"3.5\"/>", "check": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M8.5 12.2l2.4 2.4 4.6-5\"/>", "up": "<path d=\"M12 19V6M6.5 11.5L12 6l5.5 5.5\"/>", "clock": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5V12l3 2\"/>", "edit": "<path d=\"M5 19l1-4L16 5l3 3L9 18z\"/>", "split": "<path d=\"M6 4v6c0 3 3 4 6 4s6 1 6 4v2M18 4v6\"/>", "cal": "<rect x=\"4\" y=\"5.5\" width=\"16\" height=\"14\" rx=\"2\"/><path d=\"M4 10h16M8.5 3.5v4M15.5 3.5v4\"/>", "list": "<path d=\"M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01\"/>", "new": "<path d=\"M12 4l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.3l5-.7z\"/>", "old": "<path d=\"M4 12a8 8 0 108-8\"/><path d=\"M4 5v4h4\"/>", "link": "<path d=\"M10 14l4-4M9 7l1.5-1.5a3.5 3.5 0 015 5L14 12M10 12l-1.5 1.5a3.5 3.5 0 01-5-5L5 7\"/>"},cmIc=(n,c)=>`<span class="cm-ic" style="color:${c};background:${c}1f"><svg viewBox="0 0 24 24" width="13" height="13">${CM_IC[n]||""}</svg></span>`;
function cmTqHq(){const V=cmVids(),K=cmTT(),D2=cmFpPosts().filter(p=>p.st==="p"&&cmIn(p.ngay)),win=cmWins(),air=V.filter(v=>cmIn(v.dang)&&chOf(v.kenh).needId);
 const sk2=(L,k)=>cmSum(L,p=>p[k]);
 /* Người tiếp cận lấy thẳng số Facebook máy chủ kéo mỗi sáng (trang Quản lý kênh, blob kenh_fb): cộng người xem các bài đăng trong ô thời gian của các fanpage công ty; chưa có thì dùng số nhập tay trên thẻ bài (chị Hoa đồng ý 18/12) */
 const fbR=(()=>{if(typeof QLK==="undefined"||typeof qlkVNDay!=="function")return null;if(!QLK.fb){qlkFbLoad();return null}/* chỉ các fanpage là kênh của công ty ở Quản lý kênh (đang bật, đã nối), không cộng page lạ cùng tài khoản Facebook */const Q=D().qlkKenh||{},ids=new Set(CHANNELS.filter(c=>!c.needId&&!(Q[c.k]||{}).tat).map(c=>qlkCh(c.k).pid).filter(Boolean));let s=0,n=0;[...ids].map(id=>(QLK.fb.pages||{})[id]||{}).forEach(pg=>(pg.posts||[]).forEach(p=>{if(cmIn(qlkVNDay(p.t))){s+=+p.r||0;n++}}));return {s,n}})();
 const cv=typeof coverage==="function"?coverage("tts"):{},thieu=cv.total&&cv.has<cv.total,thieuTx=thieu?`chưa đủ số (mới ${cv.has||0}/${cv.total} ngày)`:"",
  gAll=cmSum(air,v=>v.gmv),dAll=cmSum(air,v=>v.don),xAll=cmSum(air,v=>v.view),reach=fbR&&fbR.s?fbR.s:sk2(D2,"reach"),msg=sk2(D2,"msg"),fpTrong=!D2.length&&!(fbR&&fbR.n)?"chưa có bài đăng trong kỳ":!reach&&!msg?(fbR?"chưa có số Facebook":"đang tải số Facebook…"):"",
  z=(v,f)=>+v?(f||nf)(v):`<span class="cm-z">${thieu?"—":"0"}</span>`,zf=(v,f)=>+v?(f||nf)(v):'<span class="cm-z">—</span>',
  kc=(ic,cl,lb,v,sub)=>`<div><small>${cmIc(ic,cl)}${lb}</small><b${v==null?' class="cm-z"':""}>${v==null?"—":v}</b><i>${sub}</i></div>`,
  mx=Math.max(1,...K.map(k=>air.filter(v=>v.kenh===k).length));
 return `<div class="cm-hqk"><div class="cm-hqb"><h4>${cmIc("tt","#111827")}TikTok · video đăng trong kỳ</h4><div class="cm-hqc c3">
  ${kc("video","#111827","Video đăng",nf(air.length),`${K.length} kênh`)}${kc("cart","#059669","Đơn từ video",dAll?nf(dAll):null,dAll?"theo báo cáo đã nạp":thieuTx||"theo báo cáo đã nạp")}${kc("money","#d97706","GMV từ video",gAll?money(gAll):null,gAll?(air.length?"TB "+money(gAll/air.length)+" / video":""):thieuTx||"theo báo cáo đã nạp")}</div></div>
  <div class="cm-hqb"><h4>${cmIc("fb","#2563eb")}Fanpage · bài đăng trong kỳ</h4><div class="cm-hqc c2">
  ${kc("users","#2563eb","Người tiếp cận",reach?nf(reach):null,reach?(fbR&&fbR.s?nf(fbR.n)+" bài · số Facebook tự lấy":nf(D2.length)+" bài"):fpTrong)}${kc("chat","#7c3aed","Tin nhắn mới",msg?nf(msg):null,msg&&D2.length?"TB "+nf(msg/D2.length)+" tin / bài":"nhập tay trên thẻ bài")}</div></div></div>
 <section class="card"><h3 class="cm-h3 cm-hqh">${cmIc("tt","#111827")}Kênh TikTok <small class="hint">video đăng trong kỳ · ${esc(typeof covTxt==="function"?"số TikTok theo ngày: "+covTxt("tts"):"")}</small></h3><div class="cm-tw"><table class="cm-t cm-cmp cm-hqtk"><thead><tr><th>Kênh</th><th class="n">Video đăng</th><th class="n">Lượt xem</th><th class="n">Đơn</th><th class="n">GMV</th><th class="n">Video win</th></tr></thead><tbody>
 ${K.map(k=>{const L=air.filter(v=>v.kenh===k),nw=win.filter(w=>w.kenh===k).length;const sh=typeof qlkCh==="function"&&CHANNELS.some(c=>c.k===k)&&qlkCh(k).shop;return `<tr><td><b>${esc(cmKn(k))}</b>${sh&&typeof bcShops==="function"&&(bcShops("",true),BCS.list)&&bcShopL(sh)!==cmKn(k)?` <small class="hint">· shop ${esc(bcShopL(sh))}</small>`:""} <small class="hint">${esc(cmOwner(k)||"")}</small></td><td class="n">${L.length?`<span class="cm-hqbar" style="width:${Math.round(L.length/mx*90)}px"></span>${L.length}`:'<span class="cm-z">0</span>'}</td><td class="n">${z(cmSum(L,v=>v.view))}</td><td class="n">${z(cmSum(L,v=>v.don))}</td><td class="n">${z(cmSum(L,v=>v.gmv),money)}</td><td class="n">${nw?`<b>${nw}</b>`:'<span class="cm-z">0</span>'}</td></tr>`}).join("")}
 ${K.length>1?`<tr class="cm-tot"><td><b>Tổng</b></td><td class="n"><b>${nf(air.length)}</b></td><td class="n"><b>${z(xAll)}</b></td><td class="n"><b>${z(dAll)}</b></td><td class="n"><b>${z(gAll,money)}</b></td><td class="n"><b>${win.filter(w=>K.includes(w.kenh)).length}</b></td></tr>`:""}</tbody></table></div>
 ${thieu&&!dAll?`<div class="cm-hqw">Lượt xem, đơn, GMV theo video ${thieuTx} nên đang để trống, không ghi 0.</div>`:""}</section>
 <section class="card"><h3 class="cm-h3 cm-hqh">${cmIc("fb","#2563eb")}Fanpage <small class="hint">theo báo cáo nội dung Meta · Lead nhập ở Luồng bài</small></h3><div class="cm-tw"><table class="cm-t cm-cmp"><thead><tr><th>Trang</th>${[["Bài","Bài đã đăng"],["Lượt xem"],["Tiếp cận","Người tiếp cận"],["Cảm xúc"],["Bình luận"],["Chia sẻ"],["Click","Click liên kết"],["Tin nhắn","Tin nhắn mới"],["Theo dõi","Người theo dõi"]].map(([a,b])=>`<th class="n" title="${b||a}">${a}</th>`).join("")}</tr></thead><tbody>
 ${cmFpPages().map(pg=>{const L=D2.filter(p=>p.page===pg.ten);return `<tr><td><b>${esc(pg.ten)}</b></td><td class="n">${L.length||'<span class="cm-z">0</span>'}</td>${["view","reach","cx","bl","cs","click","msg"].map(k=>`<td class="n">${zf(sk2(L,k))}</td>`).join("")}<td class="n">${+pg.fl?nf(pg.fl):'<span class="cm-z">—</span>'}</td></tr>`}).join("")}</tbody></table></div>
 <div class="cm-g2 cm-hqm"><div><b>Theo pillar</b>${(()=>{const X=[...new Set(D2.map(p=>p.pillar).filter(Boolean))];return X.length?`<table class="cm-t"><thead><tr><th>Pillar</th><th class="n">Bài</th><th class="n">Tiếp cận TB</th><th class="n">Bình luận TB</th></tr></thead><tbody>${X.map(x=>{const L=D2.filter(p=>p.pillar===x),R=L.filter(p=>+p.reach);return `<tr><td>${esc(x)}</td><td class="n">${L.length}</td><td class="n">${R.length?nf(sk2(R,"reach")/R.length):"—"}</td><td class="n">${R.length?nf(sk2(R,"bl")/R.length):"—"}</td></tr>`}).join("")}</tbody></table>`:'<p class="hint">Chưa có bài đăng trong kỳ.</p>'})()}</div>
 <div><b>Theo định dạng</b>${(()=>{const X=[...new Set(D2.map(p=>p.dd).filter(Boolean))];return X.length?`<table class="cm-t"><thead><tr><th>Định dạng</th><th class="n">Bài</th><th class="n">Tiếp cận TB</th></tr></thead><tbody>${X.map(f=>{const L=D2.filter(p=>p.dd===f),R=L.filter(p=>+p.reach);return `<tr><td>${esc(f)}</td><td class="n">${L.length}</td><td class="n">${R.length?nf(sk2(R,"reach")/R.length):"—"}</td></tr>`}).join("")}</tbody></table>`:'<p class="hint">Chưa có bài đăng trong kỳ.</p>'})()}</div></div></section>
 <section class="card"><h3 class="cm-h3">Top video win <small class="hint">từ ${nf(+(D().settings||{}).winnerOrders||100)} đơn · bấm link để mở video</small></h3><div class="cm-tw"><table class="cm-t"><thead><tr><th>Video</th><th>Ngày đăng</th><th>Người làm</th><th>Loại</th><th>Kênh</th><th class="n">Đơn</th><th class="n">GMV</th><th>Video TikTok</th><th>File gốc (Drive)</th></tr></thead><tbody>
 ${win.slice(0,20).map(w=>`<tr><td>${w.ten?`<span class="cm-ten" title="${esc(w.ten)}">${esc(w.ten)}</span>`:`<span class="hint">chưa có tên, bấm Mở để xem</span>`}</td><td>${w.ngay?w.ngay.slice(8,10)+"/"+w.ngay.slice(5,7)+"/"+w.ngay.slice(0,4):"—"}</td><td>${esc(w.nguoi||"—")}</td><td>${pill(w.loai,w.loai==="Agency"?"amb":"blu")}</td><td>${esc(cmKn(w.kenh)||"—")}</td><td class="n">${w.don==null?"—":nf(w.don)}</td><td class="n">${w.gmv==null?"—":money(w.gmv)}</td><td>${cmLink(w.tt)}</td><td>${cmLink(w.drive)}</td></tr>`).join("")||`<tr><td colspan="9" class="hint">Chưa có video win.</td></tr>`}</tbody></table></div></section>`}
function cmTqHv(){const [t,h]=cmTabs("hv",[["tt","TikTok"],["fb","Fanpage"]]);
 if(t==="tt"){const W=+(D().settings||{}).winnerOrders||100;let L=cmVids().filter(v=>v.st==="dang"&&chOf(v.kenh).needId);if(CMS.hqMoi)L=L.filter(v=>cmIn(v.dang));L=L.slice().sort((a,b)=>b.gmv-a.gmv||String(b.dang).localeCompare(String(a.dang)));
  const inK=L.filter(v=>cmIn(v.dang)),gAll=cmSum(L,v=>v.gmv),gNew=cmSum(inK,v=>v.gmv);
  const cv=typeof coverage==="function"?coverage("tts"):{},dAll=cmSum(L,v=>v.don),dNew=cmSum(inK,v=>v.don),pc=x=>gAll?Math.round(x/gAll*100)+"% GMV":"";
  return h+`<div class="cm-row cm-sub2"><span class="cm-seg"><button type="button" data-hqmoi="0" class="${CMS.hqMoi?"":"on"}">Tất cả video đã đăng</button><button type="button" data-hqmoi="1" class="${CMS.hqMoi?"on":""}">Chỉ video đăng trong kỳ</button></span>${cv.total&&cv.has<cv.total?`<span class="cm-hqw cm-hqwi">Đơn, GMV mới có ${cv.has||0}/${cv.total} ngày</span>`:""}</div>
  <div class="cm-hqb" style="margin-bottom:10px"><div class="cm-hqc c4">${[["money","#d97706","GMV các video trong bảng",money(gAll),nf(dAll)+" đơn"],["new","#2563eb","Từ video đăng trong kỳ",money(gNew),nf(dNew)+" đơn"+(gAll?" · "+pc(gNew):""),!gNew],["old","#059669","Từ video cũ",money(gAll-gNew),pc(gAll-gNew),!(gAll-gNew)],["link","#dc2626","Đã đăng chưa có mã TikTok",nf(L.filter(v=>!v.tid&&!/\d{19}/.test(v.link)).length),"đăng ngoài web / sai link"]].map(([ic,cl,lb,v,sub,mo],j)=>`<div><small>${cmIc(ic,cl)}${lb}</small><b${mo?' class="cm-z"':j===3&&v!=="0"?` style="color:${cl}"`:""}>${v}</b><i>${sub}</i></div>`).join("")}</div></div>

  <div class="cm-tw"><table class="cm-t cm-cmp"><thead><tr><th>Mã video</th><th>Người làm</th><th>Kênh</th><th>Ngày đăng</th><th class="n">Lượt xem</th><th class="n">Đơn</th><th class="n">GMV</th><th>TikTok</th><th>Drive</th><th></th></tr></thead><tbody>
  ${L.map(v=>`<tr title="${esc(v.ten)}"${v.src==="card"&&!v.arch?` class="clk" data-oc="${esc(v.id)}"`:""}><td><b>${esc(v.ma)}</b></td><td>${esc(v.nguoi||"—")}</td><td>${esc(cmKn(v.kenh))}</td><td>${cmDM(v.dang)}${cmIn(v.dang)?' '+pill("mới","blu"):""}</td><td class="n">${v.view?nf(v.view):"—"}</td><td class="n">${v.don>=W?"🏆 ":""}${nf(v.don)}</td><td class="n">${nf(v.gmv)}</td><td>${cmLink(cmTTurl(v))}</td><td>${cmLink(v.drive)}</td><td>${v.don>=W?`<button type="button" class="btn sm" data-go="win">Nhân bản</button>`:""}</td></tr>`).join("")||`<tr><td colspan="10" class="hint">Chưa có video đã đăng.</td></tr>`}</tbody></table></div>
  <p class="hint">Toàn bộ video đã lên kênh TikTok, gồm video tháng trước còn ra đơn. Rê chuột vào mã để xem tên video.</p>`}
 const D2=cmFpPosts().filter(p=>p.st==="p"&&cmIn(p.ngay));
 return h+`<div class="cm-note">Chỉ số bài Fanpage: lượt xem, người tiếp cận, cảm xúc, bình luận, chia sẻ, click liên kết, tin nhắn. Chưa nhập thì hiện gạch ngang.</div>
 <div class="cm-tw"><table class="cm-t cm-cmp"><thead><tr><th>Bài</th><th>Trang</th><th>Định dạng</th><th>Ngày đăng</th><th class="n">Lượt xem</th><th class="n">Người tiếp cận</th><th class="n">Cảm xúc</th><th class="n">Bình luận</th><th class="n">Chia sẻ</th><th class="n">Tỉ lệ tương tác</th><th class="n">Click liên kết</th><th class="n">Tin nhắn</th><th>Link bài</th><th>File Drive</th></tr></thead><tbody>
 ${D2.map(p=>{const tt=(+p.cx||0)+(+p.bl||0)+(+p.cs||0);return `<tr><td class="cm-ten" title="${esc(p.angle)}">${esc(p.angle)}<br><small class="hint">${esc(p.pillar||"")} · ${esc(p.nguoi||"")}</small></td><td>${esc(p.page)}</td><td>${esc(p.dd||"")}</td><td>${cmDM(p.ngay)}</td>${["view","reach","cx","bl","cs"].map(k=>`<td class="n">${cmNum(p[k])}</td>`).join("")}<td class="n">${+p.reach?(tt/p.reach*100).toFixed(1)+"%":"—"}</td><td class="n">${cmNum(p.click)}</td><td class="n">${cmNum(p.msg)}</td><td>${cmLink(p.link)}</td><td>${cmLink(p.drive)}</td></tr>`}).join("")||`<tr><td colspan="14" class="hint">Chưa có bài đăng trong kỳ.</td></tr>`}</tbody></table></div>`}
function cmTqDa(){const d=D(),T=d.tasks||[],td=+(d.settings||{}).today||0;
 const P=(d.projects||[]).map(p=>{const L=T.filter(t=>t.da===p.id),x=L.filter(t=>t.st==="done").length,late=L.filter(t=>t.st!=="done"&&typeof t.han==="number"&&t.han&&t.han<td);return {p,L,x,late}});
 return `<div class="cm-note">Việc của dự án giao và sửa ở <b>Task giao việc › Dự án</b>. Ở đây chỉ xem tiến độ. Bấm một dự án để xem việc trễ.</div>
 <div class="cm-tw"><table class="cm-t"><thead><tr><th>Dự án / chiến dịch</th><th>Phụ trách</th><th>Tiến độ việc</th><th class="n">Việc trễ</th><th>Mô tả</th><th></th></tr></thead><tbody>
 ${P.map(({p,L,x,late},i)=>`<tr class="clk" data-da="${i}"><td><b>${CMS.da===i?"▾":"▸"} ${esc(p.ten)}</b></td><td>${esc(userName(p.owner)||"—")}</td><td style="min-width:150px"><div class="cm-bar"><i style="width:${L.length?x/L.length*100:0}%;background:${L.length&&x===L.length?"#16a34a":"#1f6feb"}"></i></div><small>${x}/${L.length} việc xong</small></td><td class="n">${late.length?`<span class="cm-red">${late.length}</span>`:"0"}</td><td class="cm-ten" title="${esc(p.moTa||"")}">${esc(p.moTa||"—")}</td><td><a href="#" class="cm-lk" data-cvda="1">Xem việc ↗</a></td></tr>
 ${CMS.da===i?`<tr class="cm-sub"><td colspan="6">${late.length?"<b>Việc trễ:</b> "+late.map(t=>esc(t.ten)).join(" · "):"Không có việc trễ."}</td></tr>`:""}`).join("")||`<tr><td colspan="6" class="hint">Chưa có dự án.</td></tr>`}</tbody></table></div>
 <p class="hint">"Xem việc" mở trang Công việc ở tab mới, trang này vẫn giữ nguyên.</p>`}
CM_B.cm_tq=m=>{const cu=m.querySelector("#cmcu");if(cu)cu.onclick=()=>{if(confirm("Quay về giao diện Content cũ cho cả team? Dữ liệu giữ nguyên, bật lại được bất cứ lúc nào."))cmSwitch("cu")};
 m.querySelectorAll("[data-pp]").forEach(r=>r.onclick=()=>{CMS.open=CMS.open===r.dataset.pp?"":r.dataset.pp;renderMain()});
 m.querySelectorAll("[data-da]").forEach(r=>r.onclick=e=>{if(e.target.closest("a,button"))return;const i=+r.dataset.da;CMS.da=CMS.da===i?null:i;renderMain()});
 m.querySelectorAll("[data-cvda]").forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();try{localStorage.setItem(SKEY+"_p","cv_da");localStorage.setItem(SKEY+"_m","cv")}catch(er){}window.open(location.href.split("#")[0],"_blank","noopener");try{localStorage.setItem(SKEY+"_p",PAGE);localStorage.setItem(SKEY+"_m",MOD)}catch(er){}});
 m.querySelectorAll("[data-kgo]").forEach(b=>b.onclick=()=>{const k=b.dataset.kgo;CMS.ff={st:{v:[k],ex:0,multi:1}};PAGE="cm_kho";render();scrollTo(0,0)});
 m.querySelectorAll("[data-hqmoi]").forEach(b=>b.onclick=()=>{CMS.hqMoi=+b.dataset.hqmoi;renderMain()})};

/* =====================================================================
   2. TIKTOK › KẾ HOẠCH THÁNG
   ===================================================================== */
const cmGiuSel=k=>`<select data-giu="${esc(k)}" ${cmEd()?"":"disabled"}><option value="">— chọn —</option>${(D().users||[]).filter(u=>u.active!==false&&u.role!=="admin"&&cmNS().includes(u.name)).map(u=>`<option value="${u.id}" ${((D().kenhPT||{})[k]||{}).chinh===u.id?"selected":""}>${esc(u.name)}</option>`).join("")}</select>`;
function cmSetGiu(k,uid){if(!cmEd())return;cmMut("đổi người giữ kênh "+k,d=>{d.kenhPT=d.kenhPT||{};d.kenhPT[k]=d.kenhPT[k]||{};d.kenhPT[k].chinh=uid});toast("Đã đổi người giữ kênh")}
PAGES.cm_kh=cmPage(()=>{const mon=cmMon(),pm=cmPrev(mon),K=cmTT(),P=cmPlanR(mon),ed=cmEd(),nd=cmNDays(mon),tot=cmSum(P.nsp),allT=K.reduce((s,k)=>s+cmKT(mon,k),0),allP=K.reduce((s,k)=>s+cmAir(pm,k),0);
 if(!CMS.tyK||!K.includes(CMS.tyK))CMS.tyK=K[0];
 const ns=[...new Set(P.nsp.filter(r=>+r.sl).map(r=>r.nguoi).filter(Boolean))],nsKhac=cmNS().filter(p=>!ns.includes(p));
 const tyAll=(D().tuyen||[]).map((t,i)=>Object.assign({_i:i},t)).filter(t=>t.kenh===CMS.tyK),tySk=[...new Set(tyAll.map(t=>t.sku).filter(Boolean))];
 if(CMS.tySp&&!tySk.includes(CMS.tySp))CMS.tySp="";
 const ty=CMS.tySp?tyAll.filter(t=>t.sku===CMS.tySp):tyAll;
 return cmH("TikTok · Kế hoạch "+cmMonL(mon),"Lead Content soạn. Bấm một kênh hoặc một người để mở cửa sổ sửa chi tiết. Đổi tháng ở nút thời gian đầu trang.",ed&&!(D().cmPlan||{})[mon]&&(D().cmPlan||{})[pm]?`<button type="button" class="btn sm" id="cmcopy">Chép từ ${cmMonL(pm)}</button>`:"")
 +`<section class="card">`+cmGrid("cmtq",[{k:"h",t:"Hạng mục",w:200},{k:"nd",t:"Nội dung",w:560},{k:"pt",t:"Người phụ trách",w:160,off:1}],P.tq,{title:"Tổng quan tháng",ro:!ed,set:(i,k,v)=>cmMut("sửa tổng quan tháng",d=>{const p=cmPlanW(d,mon);if(p.tq[i])p.tq[i][k]=v}),add:()=>cmMut("thêm dòng tổng quan tháng",d=>cmPlanW(d,mon).tq.push({h:"",nd:""})),del:i=>cmMut("xóa dòng tổng quan tháng",d=>cmPlanW(d,mon).tq.splice(i,1))})+`</section>`
 +`<section class="card"><div class="cm-gh"><b>Mục tiêu từng kênh</b><small class="hint">bấm một dòng để thêm, bớt, sửa sản phẩm và số lượng</small><span class="sp"></span>${ed?`<button type="button" class="btn sm pri" id="cmaddk">+ Thêm kênh</button>`:""}</div><div class="cm-tw"><table class="cm-t"><thead><tr><th>Kênh TikTok</th><th>Giữ kênh</th><th class="n">Tháng trước</th><th class="n">Tháng này</th><th class="n">Tăng thêm</th><th class="n">TB / ngày</th><th>Sản phẩm</th><th class="n">Đã giao người</th></tr></thead><tbody>
 ${K.map(k=>{const t=cmKT(mon,k),p=cmAir(pm,k),g=cmKG(mon,k);return `<tr class="clk" data-ok="${esc(k)}"><td><b>${esc(cmKn(k))}</b>${cmKn(k)!==k?`<br><small class="hint">${esc(k)}</small>`:""}</td><td>${cmGiuSel(k)}</td><td class="n">${p}</td><td class="n"><b>${t}</b></td><td class="n">${t-p}</td><td class="n">${(t/nd).toFixed(1)}</td><td>${cmMuc(mon,k).filter(r=>+r.sl).map(r=>`${esc(r.sp||"?")} <b>${r.sl}</b>`).join(" · ")||'<span class="hint">chưa có sản phẩm</span>'}</td><td class="n">${g} ${cmLech(g,t)}</td></tr>`}).join("")}</tbody>
 <tfoot><tr class="cm-tot"><th>Tổng</th><th></th><th class="n">${allP}</th><th class="n">${allT}</th><th class="n">${allT-allP}</th><th></th><th></th><th class="n">${tot} ${cmLech(tot,allT)}</th></tr></tfoot></table></div>
 ${(D().cmPlan||{})[mon]?"":`<p class="hint">Số đang hiện là gợi ý từ tuyến nội dung đã có. Sửa lần đầu là web lưu thành kế hoạch ${cmMonL(mon)}.</p>`}</section>
 <section class="card"><div class="cm-gh"><b>Chỉ tiêu từng người</b><small class="hint">chỉ hiện người đã được giao · bấm một người để mở phân bổ chi tiết</small><span class="sp"></span>${ed&&nsKhac.length?`<select class="btn sm" id="cmnsadd" style="width:auto;flex:none"><option value="">+ Giao cho người khác ▾</option>${nsKhac.map(p=>`<option>${esc(p)}</option>`).join("")}</select>`:""}</div><div class="cm-tw"><table class="cm-t"><thead><tr><th>Nhân sự</th>${K.map(k=>`<th class="n">${esc(cmKn(k))}</th>`).join("")}<th class="n">Tổng</th><th class="n">Tỷ trọng</th><th>Phân bổ chi tiết</th></tr></thead><tbody>
 ${ns.map(p=>{const R=P.nsp.filter(r=>r.nguoi===p),t=cmSum(R);return `<tr class="clk" data-on="${esc(p)}"><td><b>${esc(p)}</b></td>${K.map(k=>`<td class="n">${cmSum(R.filter(r=>r.kenh===k))||""}</td>`).join("")}<td class="n"><b>${t||""}</b></td><td class="n">${tot?Math.round(t/tot*100)+"%":"—"}</td><td>${[...new Set(R.map(r=>r.sp))].filter(Boolean).map(s=>`${esc(s)} <b>${cmSum(R.filter(r=>r.sp===s))}</b>`).join(" · ")||'<span class="hint">chưa giao</span>'}</td></tr>`}).join("")||`<tr><td colspan="${K.length+4}" class="hint">Tháng này chưa giao chỉ tiêu cho ai.</td></tr>`}</tbody></table></div></section>
 <section class="card"><div class="cm-gh"><b>Tuyến nội dung từng kênh</b><small class="hint">nhân sự Content tự thêm tuyến, hook, CTA · tham khảo khi chia việc, không bắt buộc khớp số</small></div><div class="cm-row" style="margin-bottom:8px">${K.filter(k=>CHANNELS.some(c=>c.k===k)).map(k=>`<button type="button" class="btn sm ${CMS.tyK===k?"pri":""}" data-ty="${esc(k)}">${esc(cmKn(k))}</button>`).join("")}</div>
 ${cmGrid("cmty",[{k:"tuyen",t:"Tuyến",w:200},{k:"skuN",t:"Sản phẩm",w:170,html:r=>esc(cmSpN(r.sku))},{k:"vaiTro",t:"Vai trò",w:160},{k:"hookChu",t:"Hook chữ"},{k:"hookThoai",t:"Hook thoại"},{k:"hookCanh",t:"Hook cảnh quay",off:1},{k:"canhTram",t:"Cảnh trám",off:1},{k:"cta",t:"CTA"},{k:"kh",t:"Số video gợi ý",type:"step"},{k:"ghiChu",t:"Ghi chú",off:1}],ty,
   {title:"",bare:0,tool:tySk.length>1?`<select class="btn sm" id="cmtysp" style="width:auto;flex:none"><option value="">Sản phẩm: tất cả ▾</option>${tySk.map(k=>`<option value="${esc(k)}" ${CMS.tySp===k?"selected":""}>Sản phẩm: ${esc(cmSpN(k))}</option>`).join("")}</select>`:"",ro:!(ed||(!!ME&&(ME.role==="content"||userTeam(ME)==="content"))),sum:["kh"],empty:"Kênh này chưa có tuyến. Thêm tuyến ở Kế hoạch cũ hoặc bấm + Thêm dòng.",
    set:(i,k,v)=>{const ma=ty[i].ma;cmMut("sửa tuyến "+ma,d=>{const t=(d.tuyen||[]).find(x=>x.ma===ma);if(t)t[k]=k==="kh"?+v||0:v})},
    add:()=>{const kenh=CMS.tyK;cmMut("thêm tuyến "+kenh,d=>{d.tuyen=d.tuyen||[];d.tuyen.push({ma:uid("TY-"),kenh,sku:CMS.tySp||"TH",tuyen:"",vaiTro:"",kh:0,dangVideo:"One shot",nguoi:"",kiemChung:"Giả thuyết",maInsight:"",ghiChu:""})})}})}</section>`});
function cmOpenKenh(k){const mon=cmMon(),pm=cmPrev(mon),nd=cmNDays(mon),ed=cmEd(),giao=sp=>cmSum(cmPlanR(mon).nsp.filter(r=>r.kenh===k&&r.sp===sp));
 cmOpenM(()=>esc(cmKn(k)),()=>{const R=cmMuc(mon,k);return `<div class="cm-row" style="margin-bottom:12px"><label class="cm-f">Tên hiện của kênh<input data-kten value="${esc(cmKn(k))}" style="width:260px" ${ed?"":"disabled"}></label><label class="cm-f">Giữ kênh${cmGiuSel(k)}</label><span class="sp"></span>${cmChip(`Mục tiêu <b>${cmKT(mon,k)}</b>`)}${cmChip(`Đã giao người <b>${cmKG(mon,k)}</b> ${cmLech(cmKG(mon,k),cmKT(mon,k))}`,cmKG(mon,k)===cmKT(mon,k))}</div>`
  +cmGrid("cmmuc",[{k:"sp",t:"Sản phẩm",type:"cb",src:"sp",w:230},{k:"t11",t:"Tháng trước",auto:r=>r.sp?cmAir(pm,k,r.sp):0},{k:"sl",t:"Số video tháng này",type:"step"},{k:"tang",t:"Tăng thêm",auto:r=>(+r.sl||0)-(r.sp?cmAir(pm,k,r.sp):0)},{k:"ngay",t:"TB / ngày",auto:r=>((+r.sl||0)/nd).toFixed(1)},{k:"dg",t:"Đã giao người",auto:r=>`${giao(r.sp)} ${cmLech(giao(r.sp),+r.sl||0)}`},{k:"gmv",t:"GMV mục tiêu",num:1,off:1},{k:"gc",t:"Ghi chú",off:1}],R,
   {title:"Sản phẩm và số video",hint:"mỗi sản phẩm một dòng · gõ tên để chọn hoặc thêm sản phẩm mới · − + để chỉnh số",sum:["sl"],ro:!ed,
    rules:[{k:"thieu",t:"Chưa giao đủ cho người",mau:"#fff2d4",test:r=>giao(r.sp)!==(+r.sl||0)}],
    set:(i,c,v)=>cmMut("sửa mục tiêu kênh "+k,d=>{const p=cmPlanW(d,mon);p.muc[k]=p.muc[k]||[];if(p.muc[k][i])p.muc[k][i][c]=c==="sl"||c==="gmv"?+v||0:v}),
    add:()=>cmMut("thêm sản phẩm cho kênh "+k,d=>{const p=cmPlanW(d,mon);(p.muc[k]=p.muc[k]||[]).push({sp:"",sl:0})}),del:i=>cmMut("xóa sản phẩm của kênh "+k,d=>{const p=cmPlanW(d,mon);(p.muc[k]||[]).splice(i,1)})})
  +cmGrid("cmtuyen",[{k:"ten",t:"Tuyến",type:"cb",src:"tuyen",w:240},{k:"t11",t:"Tháng trước",auto:r=>r.ten?cmVids().filter(v=>v.kenh===k&&v.st==="dang"&&String(v.dang).startsWith(pm)&&v.tuyen===r.ten).length:0},{k:"sl",t:"Số video tháng này",type:"step"},{k:"gc",t:"Ghi chú",off:1}],(cmPlanR(mon).tuyen||{})[k]||[],
   {title:`Tuyến và số video ${cmLech(cmSum((cmPlanR(mon).tuyen||{})[k]||[]),cmKT(mon,k))}`,hint:"mỗi tuyến một dòng · tổng nên bằng mục tiêu kênh · trang Quản lý kênh đo tiến độ theo tuyến",sum:["sl"],ro:!ed,
    set:(i,c,v)=>cmMut("sửa tuyến kênh "+k,d=>{const p=cmPlanW(d,mon);p.tuyen=p.tuyen||{};const L=p.tuyen[k]=p.tuyen[k]||[];if(L[i])L[i][c]=c==="sl"?+v||0:v}),
    add:()=>cmMut("thêm tuyến cho kênh "+k,d=>{const p=cmPlanW(d,mon);p.tuyen=p.tuyen||{};(p.tuyen[k]=p.tuyen[k]||[]).push({ten:"",sl:0})}),del:i=>cmMut("xóa tuyến của kênh "+k,d=>{const p=cmPlanW(d,mon);((p.tuyen||{})[k]||[]).splice(i,1)})})
  +`<p class="hint">Giao cho người ở bảng Chỉ tiêu từng người (bấm tên người ngoài trang).</p>`},
 md=>{const t=md.querySelector("[data-kten]");if(t)t.onchange=()=>cmMut("đổi tên hiện kênh "+k,d=>{d.qlkKenh=d.qlkKenh||{};const o=d.qlkKenh[k]=d.qlkKenh[k]||{};const v=t.value.trim();if(v)o.ten=v;else delete o.ten});md.querySelectorAll("[data-giu]").forEach(s=>s.onchange=()=>cmSetGiu(k,s.value))})}
function cmOpenNguoi(p){const mon=cmMon(),ed=cmEd(),K=cmTT(),ix=()=>cmPlanR(mon).nsp.map((r,i)=>[r,i]).filter(([r])=>r.nguoi===p);
 cmOpenM(()=>"Chỉ tiêu của "+esc(p),()=>{const X=ix(),R=X.map(x=>x[0]),P=cmPlanR(mon);return `<div class="cm-row" style="margin-bottom:10px">${cmChip(`Tổng <b>${cmSum(R)}</b> video`)}${K.map(k=>cmChip(`${esc(cmKn(k))} <b>${cmSum(R.filter(r=>r.kenh===k))}</b>`)).join("")}</div>`
  +cmGrid("cmns",[{k:"kenh",t:"Kênh",type:"sel",opts:()=>K.map(k=>[k,cmKn(k)]),w:170},{k:"sp",t:"Sản phẩm",type:"cb",src:"sp",w:210},{k:"sl",t:"Số video",type:"step"},{k:"ht",t:"Hình thức sản xuất",type:"cb",src:"ht",w:190},{k:"gc",t:"Ghi chú"}],R,
   {title:"Phân bổ chi tiết",hint:"mỗi dòng: một kênh × một sản phẩm · gõ tên để thêm sản phẩm hoặc hình thức mới",sum:["sl"],ro:!ed,
    set:(i,c,v)=>{const j=X[i][1];cmMut("sửa chỉ tiêu "+p,d=>{const r=cmPlanW(d,mon).nsp[j];if(r)r[c]=c==="sl"?+v||0:v})},
    add:()=>cmMut("thêm chỉ tiêu "+p,d=>cmPlanW(d,mon).nsp.push({nguoi:p,kenh:K[0],sp:"",sl:0,ht:"Quay mới",gc:""})),
    del:i=>{const j=X[i][1];cmMut("xóa chỉ tiêu "+p,d=>cmPlanW(d,mon).nsp.splice(j,1))}})
  +`<section class="card" style="margin-top:12px"><b>Đối chiếu với mục tiêu kênh</b><table class="cm-t"><thead><tr><th>Kênh</th><th>Sản phẩm</th><th class="n">Mục tiêu kênh</th><th class="n">Đã giao (mọi người)</th><th></th></tr></thead><tbody>${R.filter((r,i)=>R.findIndex(x=>x.kenh===r.kenh&&x.sp===r.sp)===i).map(r=>{const a=cmSum(cmMuc(mon,r.kenh).filter(x=>x.sp===r.sp)),b=cmSum(P.nsp.filter(x=>x.kenh===r.kenh&&x.sp===r.sp));return `<tr><td>${esc(cmKn(r.kenh))}</td><td>${esc(r.sp||"?")}</td><td class="n">${a}</td><td class="n">${b}</td><td class="n">${cmLech(b,a)}</td></tr>`}).join("")}</tbody></table></section>`})}
CM_B.cm_kh=m=>{const mon=cmMon();m.querySelectorAll("[data-giu]").forEach(s=>{s.onclick=e=>e.stopPropagation();s.onchange=()=>cmSetGiu(s.dataset.giu,s.value)});
 m.querySelectorAll("[data-ok]").forEach(r=>r.onclick=e=>{if(e.target.closest("select"))return;cmOpenKenh(r.dataset.ok)});m.querySelectorAll("[data-on]").forEach(r=>r.onclick=()=>cmOpenNguoi(r.dataset.on));const na=m.querySelector("#cmnsadd");if(na)na.onchange=()=>{const v=na.value;na.value="";if(v)cmOpenNguoi(v)};
 m.querySelectorAll("[data-ty]").forEach(b=>b.onclick=()=>{CMS.tyK=b.dataset.ty;renderMain()});const tsp=m.querySelector("#cmtysp");if(tsp)tsp.onchange=()=>{CMS.tySp=tsp.value;renderMain()};
 const ak=m.querySelector("#cmaddk");if(ak)ak.onclick=()=>{const n=(prompt("Tên kênh TikTok mới (ví dụ: TikTok Via 3 @tenkenh)")||"").trim();if(!n)return;if(cmTT().includes(n)){toast("Kênh này đã có");return}cmMut("thêm kênh "+n,d=>{d.cmKenhThem=(d.cmKenhThem||[]).concat([n]);const p=cmPlanW(d,mon);p.muc[n]=[{sp:"",sl:0}]});cmOpenKenh(n)};
 const cp=m.querySelector("#cmcopy");if(cp)cp.onclick=()=>{const pm=cmPrev(mon);cmMut("chép kế hoạch "+pm+" sang "+mon,d=>{const src=d.cmPlan[pm];d.cmPlan[mon]=JSON.parse(JSON.stringify(src))});toast("Đã chép kênh, sản phẩm, chỉ tiêu người từ tháng trước; sửa lại số lượng")}};

/* =====================================================================
   2. TIKTOK › KHO VIDEO (bộ lọc kiểu Pancake, chi tiết kiểu Notion)
   ===================================================================== */
const CM_FF=[["st","Trạng thái",()=>CM_ST.map(x=>[x[0],x[1]])],["kenh","Kênh đăng",()=>CHANNELS.map(c=>[c.k,cmKn(c.k)]).concat([["","Chưa có kênh"]])],["sp","Sản phẩm",()=>[...new Set(cmVids().map(v=>v.sp).filter(Boolean))].map(s=>[s,cmSpN(s)])],
 ["nguoi","Nhân sự",()=>[...new Set(cmVids().map(v=>v.nguoi).filter(Boolean))].sort()],["tuyen","Tuyến",()=>[...new Set(cmVids().map(v=>v.tuyen).filter(Boolean))].sort()],["nguon","Nguồn",()=>["Inhouse","Agency","Order từ Ads"]],["dung","Dùng cho",()=>["TikTok","Page","Ads Facebook"]]];
const cmFfO=k=>CM_FF.find(x=>x[0]===k)[2]().map(x=>Array.isArray(x)?x:[x,x]);
const cmFfOK=(v,skipSt)=>Object.entries(CMS.ff).every(([k,f])=>{if(skipSt&&k==="st"||!f.v.length)return true;const h=f.v.includes(v[k]);return f.ex?!h:h})&&(!CMS.kq||(v.ma+" "+v.id+" "+v.ten+" "+v.nguoi).toLowerCase().includes(CMS.kq.toLowerCase()));
/* thời gian ở nút đầu trang: video có ngày nộp / duyệt / lịch / đăng trong kỳ, hoặc đang dở dang (chưa đăng) thì luôn hiện */
const cmInKy=v=>[v.nop,v.duyet,v.lich,v.dang].some(cmIn)||(!v.arch&&v.st!=="dang");
const CM_SO=[["moi","Mới nộp trước"],["lich","Lịch lên kênh gần nhất"],["gmv","GMV cao nhất"],["don","Nhiều đơn nhất"]];
PAGES.cm_kho=cmPage(()=>{const all=cmVids().filter(cmInKy),base=all.filter(v=>cmFfOK(v,1)),stf=CMS.ff.st&&CMS.ff.st.v.length===1&&!CMS.ff.st.ex?CMS.ff.st.v[0]:"";
 let L=all.filter(v=>cmFfOK(v));const so=CMS.so;L=L.slice().sort((a,b)=>so==="gmv"?b.gmv-a.gmv:so==="don"?b.don-a.don:so==="lich"?String(a.lich||"9999").localeCompare(String(b.lich||"9999")):String(b.nop||b.duyet||"").localeCompare(String(a.nop||a.duyet||"")));
 const chips=Object.entries(CMS.ff).filter(([k])=>!(k==="st"&&stf)).flatMap(([k,f])=>f.v.map(x=>`<span class="cm-fchip">${f.ex?"Không: ":""}${esc((cmFfO(k).find(o=>o[0]===x)||[x,x])[1]||"Chưa có kênh")}<b data-fx="${k}|${esc(x)}">×</b></span>`)).join("");
 const fk=CMS.fmk,ff=CMS.ff[fk]||{v:[],ex:0,multi:1},fq=(CMS.fq||"").toLowerCase();
 const menu=CMS.fm?`<div class="cm-fmenu" data-stop="1"><div class="fl">${CM_FF.map(([k,t])=>`<div data-fk="${k}" class="${k===fk?"on":""}">${t}${CMS.ff[k]&&CMS.ff[k].v.length?` <i>${CMS.ff[k].v.length}</i>`:""}<span>›</span></div>`).join("")}</div>
  <div class="fr"><label><input type="checkbox" data-fo="ex" ${ff.ex?"checked":""}> Lọc loại trừ</label><label><input type="checkbox" data-fo="multi" ${ff.multi!==0?"checked":""}> Lọc nhiều</label><input id="cmfq" placeholder="🔍 Tìm ${CM_FF.find(x=>x[0]===fk)[1].toLowerCase()}" value="${esc(CMS.fq||"")}">
  ${cmFfO(fk).filter(([a,b])=>!fq||String(b).toLowerCase().includes(fq)).map(([a,b])=>`<div class="fo ${ff.v.includes(a)?"on":""}" data-fv="${esc(a)}">${ff.v.includes(a)?"✓ ":""}${esc(b||"Chưa có kênh")}</div>`).join("")}</div></div>`:"";
 const sm=CMS.som?`<div class="cm-fmenu one" data-stop="1"><div class="fl">${CM_SO.map(([k,t])=>`<div data-so="${k}" class="${so===k?"on":""}">${t}</div>`).join("")}</div></div>`:"";
 const lichEd=can(ME,"lich.sua_tat_ca")||can(ME,"viec.giao");
 if(typeof dpxNamesAuto==="function")setTimeout(dpxNamesAuto,0);
 return cmH("Kho video","Mọi video TikTok và Fanpage ở một chỗ, gồm cả video order từ Ads và video tồn. Bấm một video để mở chi tiết. Thời gian chọn ở nút đầu trang.")
 +`<div class="cm-tb"><input id="cmkq" placeholder="🔍 Tìm mã, tên video, người làm" value="${esc(CMS.kq||"")}"><span class="sp"></span>
 <button type="button" class="cm-ib" data-cfg="cmkho" title="Cột hiển thị">▦</button><span class="cm-rel"><button type="button" class="cm-ib ${CMS.som?"on":""}" id="cmsob" title="Sắp xếp">⇅</button>${sm}</span><span class="cm-rel"><button type="button" class="cm-ib ${CMS.fm||chips?"on":""}" id="cmfmb" title="Bộ lọc">⏷ Lọc</button>${menu}</span></div>
 ${chips?`<div class="cm-row" style="margin-bottom:8px">${chips}<button type="button" class="btn sm" id="cmkclr">Xóa lọc</button></div>`:""}
 <div class="cm-stabs"><button type="button" data-kst="" class="${!stf?"on":""}">Tất cả<i>${stf?base.length:L.length}</i></button>${CM_ST.map(([k,t])=>`<button type="button" data-kst="${k}" class="${stf===k?"on":""}">${t}<i>${base.filter(v=>v.st===k).length}</i></button>`).join("")}</div>`
 +cmGrid("cmkho",[{k:"ma",t:"Mã",w:150,html:v=>`<b>${esc(v.ma)}</b>`},{k:"ten",t:"Video",w:240,html:v=>v.noTen?'<span class="hint">—</span>':`<span class="cm-ten" title="${esc(v.ten)}">${esc(v.ten)}</span>`},{k:"sp",t:"Sản phẩm",w:150,html:v=>esc(cmSpN(v.sp))},{k:"tuyen",t:"Tuyến",w:150,html:v=>esc(v.tuyen)},{k:"nguoi",t:"Người làm",w:130,html:v=>esc(v.nguoi)},{k:"kenh",t:"Kênh đăng",w:170,html:v=>v.kenh?esc(cmKn(v.kenh)):`<span class="hint">chưa phân bổ${v.goiY?" · gợi ý "+esc(cmKn(v.goiY)):""}</span>`},
  {k:"dung",t:"Dùng cho",w:110,html:v=>v.dung,off:1},{k:"nguon",t:"Nguồn",w:110,html:v=>v.nguon,off:1},{k:"st",t:"Trạng thái",w:120,html:v=>cmStV(v)},
  {k:"lich",t:"Lịch lên kênh",w:150,html:v=>v.st==="dang"?cmDM(v.dang):v.src==="card"&&!v.arch&&["cd","lich"].includes(v.st)&&lichEd?`<input type="date" data-lich="${esc(v.id)}" value="${v.lich}" min="${D().month}-01" max="${D().month}-${cmNDays(D().month)}">`:v.lich?cmDM(v.lich):'<span class="hint">—</span>'},
  {k:"drive",t:"Link Drive",w:150,html:v=>cmDrEd(v)?cmDrIn(v,"data-dr"):cmLink(v.drive)},{k:"link",t:"Link bài đăng",w:150,html:v=>cmLinkEd(v)?cmLinkIn(v,"data-lk"):cmNoLink(v)?CM_NOL:cmLink(v.link)},{k:"seed",t:"Seeding comment",w:130,html:v=>cmSeedTxt(v.id)},{k:"nop",t:"Ngày nộp",w:90,html:v=>cmDM(v.nop),off:1},{k:"duyet",t:"Ngày duyệt",w:95,html:v=>cmDM(v.duyet),off:1},
  {k:"view",t:"Lượt xem",num:1,w:90,html:v=>v.view?nf(v.view):"—",off:1},{k:"don",t:"Số đơn",num:1,w:80,html:v=>v.st==="dang"?nf(v.don):"—"},{k:"gmv",t:"GMV",num:1,w:110,html:v=>v.st==="dang"?nf(v.gmv):"—"}],L.slice(0,600),
  {ro:1,bare:1,noAdd:1,tall:1,rowAttr:v=>`class="clk" data-pk="${esc(v.id)}"`,empty:"Không có video nào khớp bộ lọc."})
 +`<p class="hint">${L.length>600?`Hiện 600/${L.length} video, lọc thêm để xem tiếp. `:""}Đơn, GMV tự về khi có báo cáo. Kéo mép tiêu đề để đổi độ rộng cột, nút ▦ để ẩn hiện cột.</p>`});
CM_B.cm_kho=m=>{const ffs=k=>CMS.ff[k]=CMS.ff[k]||{v:[],ex:0,multi:1};
 m.querySelectorAll("[data-kst]").forEach(b=>b.onclick=()=>{const k=b.dataset.kst;CMS.ff.st={v:k?[k]:[],ex:0,multi:1};renderMain()});
 const q=m.querySelector("#cmkq");q.onchange=()=>{CMS.kq=q.value.trim();renderMain()};
 m.querySelector("#cmfmb").onclick=e=>{e.stopPropagation();CMS.fm=!CMS.fm;CMS.som=0;renderMain()};m.querySelector("#cmsob").onclick=e=>{e.stopPropagation();CMS.som=!CMS.som;CMS.fm=0;renderMain()};
 m.querySelectorAll("[data-stop]").forEach(x=>x.onclick=e=>e.stopPropagation());
 m.querySelectorAll("[data-so]").forEach(x=>x.onclick=()=>{CMS.so=x.dataset.so;CMS.som=0;renderMain()});
 m.querySelectorAll("[data-fk]").forEach(x=>x.onclick=()=>{CMS.fmk=x.dataset.fk;CMS.fq="";renderMain()});
 m.querySelectorAll("[data-fo]").forEach(x=>x.onchange=()=>{const f=ffs(CMS.fmk);f[x.dataset.fo]=x.checked?1:0;if(x.dataset.fo==="multi"&&!x.checked)f.v=f.v.slice(0,1);renderMain()});
 m.querySelectorAll("[data-fv]").forEach(x=>x.onclick=()=>{const f=ffs(CMS.fmk),a=x.dataset.fv;f.v=f.v.includes(a)?f.v.filter(y=>y!==a):f.multi!==0?f.v.concat(a):[a];renderMain()});
 const fq=m.querySelector("#cmfq");if(fq)fq.onchange=()=>{CMS.fq=fq.value;renderMain()};
 m.querySelectorAll("[data-fx]").forEach(x=>x.onclick=()=>{const [k,a]=x.dataset.fx.split("|");CMS.ff[k].v=CMS.ff[k].v.filter(y=>y!==a);renderMain()});
 const cl=m.querySelector("#cmkclr");if(cl)cl.onclick=()=>{CMS.ff={};renderMain()};
 m.querySelectorAll("[data-lich]").forEach(i=>{i.onclick=e=>e.stopPropagation();i.onchange=()=>cmSetLich(i.dataset.lich,i.value)});
 m.querySelectorAll("[data-dr]").forEach(i=>{i.onclick=e=>e.stopPropagation();i.onchange=()=>cmSetDrive(i.dataset.dr,i.value)});
 m.querySelectorAll("[data-lk]").forEach(i=>{i.onclick=e=>e.stopPropagation();i.onchange=()=>cmSetLink(i.dataset.lk,i.value)})};
document.addEventListener("click",()=>{if((CMS.fm||CMS.som)&&PAGE==="cm_kho"){CMS.fm=0;CMS.som=0;renderMain()}});
/* dán link bài đăng ở Kho video: video Chờ đăng/Đã lên lịch thì ghi là đã đăng, video đã đăng thì sửa link (Uyên báo 04/12 không dán được) */
function cmLinkEd(v){if(v.src!=="card"||v.arch||!["cd","lich","dang"].includes(v.st))return false;const c=D().cards.find(x=>x.id===v.id);return !!c&&!!ME&&((typeof xvGive==="function"&&xvGive())||c.nguoi===ME.id||c.nguoiEdit===ME.id||chanOwner(c.kenh)===ME.id)}
const cmLinkIn=(v,at)=>`<input type="url" class="cm-lki${cmNoLink(v)?" nol":""}" ${at}="${esc(v.id)}" value="${esc(v.link)}" placeholder="${cmNoLink(v)?"Chưa có link":"Dán link bài đăng"}">`;
/* video mới chưa nộp: dán link Drive ngay ở Kho video là gửi Lead duyệt V1 (Uyên báo 04/12), cùng đường với Điều phối */
function cmDrEd(v){if(v.src!=="card"||v.arch||!["lam","sua"].includes(v.st))return false;const c=D().cards.find(x=>x.id===v.id);if(!c||!ME||c.fpId||!chOf(c.kenh).needId)return false;
 return (typeof xvGive==="function"&&xvGive())||["content","nhanvien","lead"].includes(ME.role)||chanOwner(c.kenh)===ME.id||(typeof chanHelp==="function"&&chanHelp(c.kenh).includes(ME.id))}
const cmDrIn=(v,at)=>`<input type="url" class="cm-lki" ${at}="${esc(v.id)}" value="${esc(v.drive)}" placeholder="Dán link Drive gửi duyệt">`;
function cmSetDrive(id,l){l=String(l||"").trim();if(!l)return;if(!/^https?:\/\//i.test(l)){toast("Dán link Drive đầy đủ (bắt đầu bằng https://)");renderMain();return}
 DB.mutate(ME.name,"dán link video "+id+", gửi Lead duyệt",d=>{const c=d.cards.find(x=>x.id===id);if(!c)return;c.linkVideo=l;if(c.linkFinal)c.linkFinal=l;if(typeof bvGuiDuyet==="function")bvGuiDuyet(d,c);else if(["cg","kb","dkb","quay","edit"].includes(c.step))c.step="dvd"});
 toast("Đã gửi "+id+" chờ Lead duyệt");renderMain()}
function cmSetLink(id,l){l=String(l||"").trim();const c=D().cards.find(x=>x.id===id);if(!c)return;
 if(c.step==="xong"){if(scSet(id,"linkDang",l)===false){renderMain();return}toast(l?"Đã lưu link bài đăng":"Đã xóa link bài đăng");renderMain();return}
 if(!l)return;const fb=!chOf(c.kenh).needId,m2=l.match(/[0-9]{19}/);if(!fb&&!m2){toast("Link TikTok phải có dãy 19 số sau /video/");renderMain();return}if(dupAlert(l,[id])){renderMain();return}
 const e=moveCard(ME,id,"xong",fb?{linkDang:l,ngayDang:ngDangOf(id,l)}:{linkDang:l,tiktokId:m2[0],ngayDang:ngDangOf(id,l)});if(e){toast(e);renderMain();return}toast("Đã ghi video đã đăng");renderMain()}
/* đặt lịch = ngày đăng dự kiến của thẻ (trường "day" của web cũ) */
function cmSetLich(id,val){const n=val?+val.slice(8,10):0;cmMut(`đặt lịch ${id}${n?" ngày "+n:""}`,d=>{const c=d.cards.find(x=>x.id===id);if(c)c.day=n});toast(n?"Đã đặt ngày đăng, hiện ở Calendar":"Đã bỏ ngày đăng")}

/* chi tiết video kiểu Notion (ngăn bên phải) */
function cmPeek(id,xem){const v=cmVids().find(x=>x.id===id);if(!v)return;const c=v.src==="card"&&!v.arch?D().cards.find(x=>x.id===id):null,X=cmX(id),ed=c?canEditCard(ME,c):cmSeeC(ME);
 /* video có thẻ: mở thẳng thẻ đầy đủ, không qua bước xem nhanh (CEO 12/12); video kho / đã lưu trữ (không có thẻ) vẫn xem nhanh */
 if(c&&!xem){openCard(id);const di=$("#drawerIn");if(di&&!di.querySelector("#pkxem")){di.insertAdjacentHTML("afterbegin",`<div style="text-align:right;margin-bottom:6px"><button type="button" class="btn sm ghost" id="pkxem">Kết quả · hashtag · comment seeding</button></div>`);$("#pkxem").onclick=()=>cmPeek(id,true)}return}
 const pr=(lb,h)=>`<span>${lb}</span><div>${h}</div>`;
 const act=c?`<button type="button" class="btn sm pri" id="pkcard">${v.st==="cho"?"Mở thẻ để duyệt":v.st==="cd"||v.st==="lich"?"Mở thẻ để đăng":"Mở thẻ đầy đủ"}</button>`:"";
 const kEd=v.src==="kho"&&typeof canPB==="function"&&canPB();
 const gan=kEd&&v.st==="pb"?`<div class="cm-pks"><h4>Video này đã đăng rồi?</h4><div class="cm-pbx"><select id="pkgk">${CHANNELS.map(x=>`<option value="${esc(x.k)}" ${x.k===(v.goiY||"TikTok chính")?"selected":""}>${esc(cmKn(x.k))}</option>`).join("")}</select><input type="url" id="pkgl" placeholder="Dán link bài đã đăng" style="flex:1"><button type="button" class="btn sm" id="pkgan">Ghi đã đăng</button></div><small class="hint">Video đã lên kênh từ trước thì ghi ở đây, video sang Đã đăng, không nằm ở Chờ phân bổ nữa.</small></div>`:"";
 const pb=v.src==="kho"&&v.st==="pb"&&typeof canPB==="function"&&canPB()?`<div class="cm-pbx"><select id="pkk">${CHANNELS.map(x=>`<option value="${esc(x.k)}" ${x.k===(v.goiY||"TikTok chính")?"selected":""}>${esc(cmKn(x.k))}</option>`).join("")}</select><input type="date" id="pkd" min="${D().month}-01" max="${D().month}-${cmNDays(D().month)}"><button type="button" class="btn sm pri" id="pkpb">Phân bổ kênh</button></div><small class="hint">Phân bổ xong video sang Chờ đăng, người giữ kênh đăng.</small>`:"";
 $("#drawerIn").innerHTML=`<div class="cm-pkh"><div class="cm-row"><small class="hint">Kho video › ${esc(v.ma)}</small><span class="sp"></span>${act}<button type="button" class="btn sm" id="pkx">✕</button></div>${c&&ed?`<input id="pkten" class="cm-pkten" value="${v.noTen?"":esc(v.ten)}" placeholder="Đặt tên video (không bắt buộc)">`:`<h2>${esc(v.ten)}</h2>`}</div>
 <div class="cm-props">${pr("Trạng thái",cmStV(v))}${pr("Sản phẩm",kEd?`<select id="pksp">${(D().products||[]).map(p=>`<option value="${esc(p.k)}" ${p.k===v.sp?"selected":""}>${esc(cmSpN(p.k))}</option>`).join("")}</select>`:esc(cmSpN(v.sp)||"—"))}${pr("Tuyến",esc(v.tuyen||"—"))}${pr("Kênh đăng",v.kenh?esc(cmKn(v.kenh)):pb||'<span class="hint">chưa phân bổ</span>')}${pr("Dùng cho",esc(v.dung))}
 ${pr("Người làm",esc(v.nguoi||"—"))}${pr("Nguồn",esc(v.nguon)+(v.order?" · "+esc(v.order):""))}${pr("Lịch lên kênh",v.lich?cmDM(v.lich):v.st==="dang"?cmDM(v.dang):'<span class="hint">phân bổ kênh xong mới đặt lịch</span>')}
 ${pr("Ngày nộp · duyệt · đăng",`${cmDM(v.nop)} · ${cmDM(v.duyet)} · ${cmDM(v.dang)}`)}${pr("Link Drive",cmDrEd(v)?cmDrIn(v,"data-pkdr2"):kEd?`<input type="url" id="pkdr" value="${esc(v.drive)}" placeholder="Dán link Drive">`:cmLink(v.drive))}${pr("Link bài đăng",cmLinkEd(v)?cmLinkIn(v,"data-pklk"):v.link?cmLink(v.link):'<span class="hint">đăng xong dán link ở thẻ</span>')}</div>
 ${gan}<div class="cm-pks"><h4>Kết quả</h4><div class="cm-krow c3">${[["Lượt xem",v.view?nf(v.view):"—"],["Số đơn",v.st==="dang"?nf(v.don):"—"],["GMV",v.st==="dang"?nf(v.gmv)+" đ":"—"]].map(([a,b])=>`<div class="cm-k1"><small>${a}</small><b>${b}</b></div>`).join("")}</div></div>
 ${v.kb?`<div class="cm-pks"><h4>Kịch bản</h4><div class="cm-bl">${esc(v.kb)}</div></div>`:""}
 <div class="cm-pks"><h4>Caption</h4>${c&&ed?`<textarea id="pkcap" rows="2">${esc(c.caption||"")}</textarea>`:`<div class="cm-bl">${esc(v.cap||"—")}</div>`}</div>
 <div class="cm-pks"><h4>Hashtag</h4>${(X.tag||[]).map((t,j)=>`<span class="cm-tag">${esc(t)}${ed?` <b data-tgx="${j}">×</b>`:""}</span>`).join("")} ${ed?`<input id="pktg" placeholder="+ thêm hashtag" style="width:150px">`:""}</div>
 <div class="cm-pks"><h4>Comment cần seeding <small class="hint">${cmSeedTxt(id)}</small></h4>${(X.seed||[]).map((s,j)=>`<label class="cm-seed ${s[1]?"ok":""}"><input type="checkbox" data-sd="${j}" ${s[1]?"checked":""} ${ed?"":"disabled"}><span>${esc(s[0])}</span></label>`).join("")||'<div class="hint">Chưa có comment cần seeding.</div>'}${ed?`<div class="cm-row" style="margin-top:6px"><input id="pksd" placeholder="Thêm comment cần seeding" style="flex:1"><button type="button" class="btn sm" id="pksa">Thêm</button></div>`:""}</div>`;
 $("#drawer").hidden=false;$("#pkx").onclick=closeDrawer;
 const xm=(label,fn)=>{DB.mutate(ME.name,label+" "+id,d=>{d.cmx=d.cmx||{};const x=d.cmx[id]=d.cmx[id]||{};fn(x)});renderMain();cmPeek(id,true)};
 const pc=$("#pkcard");if(pc)pc.onclick=()=>openCard(id);
 const ptn=$("#pkten");if(ptn)ptn.onchange=()=>{const t=ptn.value.trim();if(!t)return;DB.mutate(ME.name,"đặt tên video "+id,d=>{const x=d.cards.find(y=>y.id===id);if(x){x.hookText=t;x.tenDrive=""}});toast("Đã lưu tên video");renderMain()};
 const cap=$("#pkcap");if(cap)cap.onchange=()=>{DB.mutate(ME.name,"sửa caption "+id,d=>{const x=d.cards.find(y=>y.id===id);if(x)x.caption=cap.value});toast("Đã lưu caption");renderMain()};
 const tg=$("#pktg");if(tg)tg.onchange=()=>{const t=tg.value.trim();if(t)xm("thêm hashtag",x=>{x.tag=(x.tag||[]).concat([t[0]==="#"?t:"#"+t])})};
 $$("#drawerIn [data-tgx]").forEach(b=>b.onclick=()=>xm("bỏ hashtag",x=>{x.tag=(x.tag||[]).filter((_,j)=>j!==+b.dataset.tgx)}));
 $$("#drawerIn [data-sd]").forEach(cb=>cb.onchange=()=>xm("đánh dấu seeding",x=>{if(x.seed&&x.seed[+cb.dataset.sd])x.seed[+cb.dataset.sd][1]=cb.checked?1:0}));
 const sa=$("#pksa");if(sa)sa.onclick=()=>{const t=$("#pksd").value.trim();if(t)xm("thêm comment seeding",x=>{x.seed=(x.seed||[]).concat([[t,0]])})};
 const pdr2=$("#drawerIn [data-pkdr2]");if(pdr2)pdr2.onchange=()=>{cmSetDrive(id,pdr2.value);cmPeek(id,true)};
 const plk=$("#drawerIn [data-pklk]");if(plk)plk.onchange=()=>{cmSetLink(id,plk.value);cmPeek(id,true)};
 const ksv=(f,val,msg)=>{DB.mutate(ME.name,"sửa video kho "+v.ma,d=>{const k=(d.kho||[]).find(x=>x.ma===v.ma);if(!k)return;k[f]=val;if(f==="sku")k.skuText=cmSpN(val)});toast(msg);renderMain();cmPeek(id,true)};
 const psp=$("#pksp");if(psp)psp.onchange=()=>ksv("sku",psp.value,"Đã đổi sản phẩm");
 const pdr=$("#pkdr");if(pdr)pdr.onchange=()=>ksv("link",pdr.value.trim(),"Đã lưu link Drive");
 const pga=$("#pkgan");if(pga)pga.onclick=()=>{const kn=$("#pkgk").value,l=$("#pkgl").value.trim();if(!l){toast("Dán link bài đã đăng");return}const fb=!chOf(kn).needId,m2=l.match(/[0-9]{19}/);if(!fb&&!m2){toast("Link TikTok phải có dãy 19 số sau /video/");return}if(dupAlert(l,[],v.ma))return;
  const nd=ngDangOf("",l);ktGan(v.ma,kn);const cid=((D().kho||[]).find(x=>x.ma===v.ma)||{}).maDang;
  if(cid)DB.mutate(ME.name,"ghi link bài đăng "+cid,d=>{const c=d.cards.find(y=>y.id===cid);if(!c)return;c.linkDang=l;if(m2)c.tiktokId=m2[0];if(nd){c.ngayDang=nd;c.day=nd}});
  closeDrawer();renderMain();toast("Đã ghi video "+v.ma+" là đã đăng")};
 const pbb=$("#pkpb");if(pbb)pbb.onclick=()=>{const k=$("#pkk").value,dv=$("#pkd").value,day=dv?+dv.slice(8,10):0;const cid=allocKho(v.ma,k,day,"dang",ME.id);closeDrawer();renderMain();toast(cid?`Đã phân bổ ${v.ma} sang ${cmKn(k)}: Chờ đăng${dv?" ngày "+cmDM(dv):""}`:"Không phân bổ được, video đã có kênh")}}

/* =====================================================================
   2. TIKTOK › CALENDAR (tháng của nút thời gian đầu trang)
   ===================================================================== */
const CM_COL=["#dbe8ff","#d9f3e4","#ffe9cc","#efe6ff","#fde2f0","#e0f2fe"];
const cmColK=k=>{const L=cmTT().concat(CHANNELS.filter(c=>!c.needId).map(c=>c.k)),i=L.indexOf(k);return CM_COL[(i<0?5:i)%CM_COL.length]};
const cmNoLink=v=>v.st==="dang"&&!v.link&&(v.dang||"")>="2026-12-01";
const CM_NOL=`<b class="cm-nol">Chưa có link</b>`;
PAGES.cm_cal=cmPage(()=>{const mon=cmMon(),K=CMS.calK,nd=cmNDays(mon),[y,mm]=mon.split("-").map(Number),first=(new Date(y,mm-1,1).getDay()+6)%7,td=new Date().toISOString().slice(0,10);
 const V=cmVids().filter(v=>!K||v.kenh===K),ev=V.filter(v=>(v.lich||v.dang||"").slice(0,7)===mon),wait=V.filter(v=>!v.arch&&v.st==="cd");
 const cells=[];for(let i=0;i<first;i++)cells.push(`<div class="d x"></div>`);for(let x=1;x<=nd;x++){const dd=mon+"-"+String(x).padStart(2,"0"),E=ev.filter(v=>(v.dang||v.lich)===dd);
  cells.push(`<div class="d${dd===td?" now":""}"><b>${x}</b>${E.map(v=>`<span class="ev" style="background:${cmColK(v.kenh)}" ${v.src==="card"&&!v.arch?`data-oc="${esc(v.id)}"`:`data-pk="${esc(v.id)}"`} title="${esc(v.ma+" · "+v.ten+" · "+cmStT(v.st))}">${v.st==="dang"?"✓ ":""}${cmNoLink(v)?CM_NOL+" ":""}${esc(v.ten)}</span>`).join("")}</div>`)}
 return cmH("TikTok · Calendar "+cmMonL(mon),"Lịch lên kênh của mọi video. Đặt lịch ở Kho video hoặc ở thẻ video. Bấm một video trên lịch để mở thẻ.")
 +`<div class="cm-row" style="margin-bottom:10px"><button type="button" class="btn sm ${!K?"pri":""}" data-ck="">Tất cả kênh</button>${cmTT().concat(CHANNELS.filter(c=>!c.needId).map(c=>c.k)).map(a=>`<button type="button" class="btn sm ${K===a?"pri":""}" data-ck="${esc(a)}"><span class="cm-sq" style="background:${cmColK(a)}"></span>${esc(cmKn(a))}</button>`).join("")}<span class="sp"></span><small class="hint">✓ = đã đăng</small></div>
 <div class="cm-calw"><div class="cm-cal">${["T2","T3","T4","T5","T6","T7","CN"].map(x=>`<div class="h">${x}</div>`).join("")}${cells.join("")}</div>
 <div class="cm-tree"><b>Chờ xếp lịch (${wait.length})</b><div class="hint" style="margin-bottom:6px">đã có kênh, chưa đặt ngày đăng</div>${wait.map(v=>`<div class="an clk" data-oc="${esc(v.id)}"><span class="dot" style="background:${cmColK(v.kenh)}"></span>${esc(v.ten)}</div>`).join("")||'<div class="hint">Không còn video chờ.</div>'}</div></div>`});
CM_B.cm_cal=m=>m.querySelectorAll("[data-ck]").forEach(b=>b.onclick=()=>{CMS.calK=b.dataset.ck;renderMain()});

/* =====================================================================
   3. FANPAGE (dữ liệu mới: d.cmFp)
   ===================================================================== */
const CM_FST=[["y","Ý tưởng","gry"],["l","Đang làm","blu"],["c","Chờ Lead duyệt","amb"],["e","Chờ CEO duyệt","amb"],["s","Cần sửa","red"],["d","Chờ đăng","vio"],["p","Đã đăng","grn"]];
const cmFst=k=>(CM_FST.find(x=>x[0]===k)||[,k])[1];
const cmFp=()=>D().cmFp||{};
const cmFpBase=()=>CHANNELS.filter(c=>!c.needId).map(c=>({k:c.k,ten:c.acc||c.short,link:"",loai:"Fanpage chính",qt:"",nd:userName(((D().kenhPT||{})[c.k]||{}).chinh),fl:"",tt:"Đang hoạt động",gc:""}));
/* kênh Facebook thêm sau (Quản lý kênh › Thêm kênh) chưa có trong danh sách page đã lưu thì tự nối vào cuối (CEO 06/12) */
const cmFpMiss=L=>cmFpBase().filter(b=>!L.some(p=>p.k===b.k||p.ten===b.ten)).map(b=>Object.assign(b,{loai:""}));
const cmFpPages=()=>{const st=cmFp().pages;return st?st.concat(cmFpMiss(st)):cmFpBase()};
const cmIsFpCard=c=>!chOf(c.kenh).needId&&(c.fpId==="cmfp"||c.mix==="bai"||c.nguon==="Fanpage");
const cmFpSt=c=>c.step==="xong"?"p":c.step==="dang"?"d":c.step==="dceo"?"e":["dkb","dvd"].includes(c.step)?"c":c.step==="cg"||!c.nguoi?"y":(c.gopy||[]).length?"s":"l";
const cmFpPosts=()=>{const d=D(),pg=cmFpPages(),P=(c,arch)=>{const th=c.thang||d.month;return {id:c.id,arch,page:c.fpPage||(pg.find(x=>x.k===c.kenh)||{}).ten||chOf(c.kenh).short,kenh:c.kenh,ngay:cmDayIso(th,c.day),lam:cmDayIso(th,c.ngayLam||c.han),gio:c.gio||"",pillar:c.tuyen||"",angle:c.hookText||c.yTuong||"",nd:c.noiDung||"",doc:c.linkDoc||"",ap:c.anPham||(c.linkFinal||c.linkVideo?[["Ấn phẩm",c.linkFinal||c.linkVideo]]:[]),dd:c.dangVideo||"",nguoi:userName(c.nguoiLam||c.nguoiEdit||c.giao||c.nguoi)||"",st:cmFpSt(c),link:c.linkDang||"",view:c.view,reach:c.reach,cx:c.cx,bl:c.bl,cs:c.cs,click:c.click,msg:c.msg}};
 return ((d.luuTru||{}).cards||[]).filter(cmIsFpCard).map(c=>P(c,true)).concat((d.cards||[]).filter(cmIsFpCard).map(c=>P(c,false)))};
const cmFpW=d=>{d.cmFp=d.cmFp||{};const f=d.cmFp;if(!f.pages)f.pages=JSON.parse(JSON.stringify(cmFpPages()));else f.pages.push(...cmFpMiss(f.pages));f.posts=f.posts||[];f.goals=f.goals||{};f.mix=f.mix||{};f.pil=f.pil||[];return f};
const CM_FPG0=()=>[{cs:"Bài viết / ảnh / album",mt:0,tt:"auto"},{cs:"Video / Reels",mt:0,tt:"auto"},{cs:"Lượt xem",mt:0,tt:"auto"},{cs:"Người tiếp cận",mt:0,tt:"auto"},{cs:"Tương tác với nội dung",mt:0,tt:"auto"},{cs:"Người theo dõi mới",mt:0,tt:""},{cs:"Tin nhắn mới",mt:0,tt:"auto"}];
const cmFpGoals=mon=>(cmFp().goals||{})[mon]||CM_FPG0();
const cmFpMix=mon=>(cmFp().mix||{})[mon]||[];
const cmFpGoalPosts=(mon,page)=>{const G=cmFpGoals(mon);return cmSum(G.filter(r=>/Bài|Video/.test(r.cs)),r=>r.mt)};
const cmIsVid=p=>/reels|video/i.test(p.dd||"");
const cmPg=()=>cmFpPages().map(p=>p.ten);
const cmFpL=()=>cmFpPosts().filter(p=>!CMS.fpPage||p.page===CMS.fpPage);
const cmFpHead=(t,sub)=>cmH("Fanpage · "+t,sub)+`<div class="cm-row" style="margin-bottom:8px"><select id="cmfpg"><option value="">Tất cả trang</option>${cmPg().map(p=>`<option ${CMS.fpPage===p?"selected":""}>${esc(p)}</option>`).join("")}${typeof QLK!=="undefined"&&(cmEd()||ME.role==="admin")?'<option value="__them">＋ Thêm page mới (dán link)</option>':""}</select></div>`;
/* "Thêm page mới": mở Quản lý Kênh & TKQC › Kênh nội dung ở tab mới (CEO 08/12) */
const cmBFp=m=>{const s=m.querySelector("#cmfpg");if(s)s.onchange=()=>{if(s.value==="__them"){s.value=CMS.fpPage||"";window.open(kqUrl("nd"),"_blank");return} /* 08/12: thêm page ở Quản lý Kênh & TKQC, tab mới */CMS.fpPage=s.value;renderMain()}};
const cmFpEd=()=>cmSeeC(ME);
function cmFpMut(label,fn){cmMut(label,d=>fn(cmFpW(d)))}
PAGES.cm_fpkh=cmPage(()=>{const mon=cmMon(),ed=cmFpEd(),D2=cmFpL().filter(p=>p.st==="p"&&(p.ngay||"").slice(0,7)===mon),G=cmFpGoals(mon),MX=cmFpMix(mon),all=cmFpL().filter(p=>(p.ngay||"").slice(0,7)===mon);
 const tt=r=>{if(r.tt!=="auto")return r.tt===""||r.tt==null?"—":nf(r.tt);const s=k=>cmSum(D2,p=>p[k]);return /Video/.test(r.cs)?D2.filter(cmIsVid).length:/Bài/.test(r.cs)?D2.filter(p=>!cmIsVid(p)).length:/xem/.test(r.cs)?nf(s("view")):/tiếp cận/.test(r.cs)?nf(s("reach")):/Tin nhắn/.test(r.cs)?nf(s("msg")):nf(s("cx")+s("bl")+s("cs"))};
 const nb=cmFpGoalPosts(mon)||28;
 return cmFpHead("Kế hoạch "+cmMonL(mon),"Lead Content đặt mục tiêu và tỉ lệ nội dung. Thực tế tự đếm từ lịch; số tiếp cận, tương tác lấy từ số Lead nhập ở Luồng bài.")
 +cmGrid("cmfpg",[{k:"cs",t:"Chỉ số",w:220},{k:"mt",t:"Mục tiêu tháng",num:1},{k:"tt",t:"Thực tế",auto:r=>tt(r)}],G,{title:"Mục tiêu kênh",ro:!ed,
   set:(i,k,v)=>cmFpMut("sửa mục tiêu Fanpage",f=>{f.goals[mon]=f.goals[mon]||CM_FPG0();if(f.goals[mon][i])f.goals[mon][i][k]=k==="mt"?+v||0:v}),
   add:()=>cmFpMut("thêm chỉ số Fanpage",f=>{f.goals[mon]=f.goals[mon]||CM_FPG0();f.goals[mon].push({cs:"",mt:0,tt:""})}),del:i=>cmFpMut("xóa chỉ số Fanpage",f=>{f.goals[mon]=f.goals[mon]||CM_FPG0();f.goals[mon].splice(i,1)})})
 +`<div style="height:14px"></div>`+cmGrid("cmmix",[{k:"pillar",t:"Pillar",type:"sel",opts:()=>cmPil().map(p=>p.ten),w:220},{k:"nhom",t:"Nhóm",type:"sel",opts:["Branding","Performance"]},{k:"pt",t:"Tỉ lệ (%)",type:"step"},{k:"sb",t:"Số bài / tháng",auto:r=>Math.round((+r.pt||0)*nb/100)},{k:"dl",t:"Đã lên lịch",auto:r=>all.filter(p=>p.pillar===r.pillar).length}],MX,
  {title:"Tỉ lệ nội dung theo pillar",sum:["pt","sb","dl"],ro:!ed,empty:"Chưa đặt tỉ lệ. Bấm + Thêm dòng, chọn pillar (pillar tạo ở Pillar & angle).",
   set:(i,k,v)=>cmFpMut("sửa tỉ lệ pillar",f=>{const L=f.mix[mon]=f.mix[mon]||[];if(L[i])L[i][k]=k==="pt"?+v||0:v}),add:()=>cmFpMut("thêm tỉ lệ pillar",f=>{(f.mix[mon]=f.mix[mon]||[]).push({pillar:"",nhom:"Branding",pt:0})}),del:i=>cmFpMut("xóa tỉ lệ pillar",f=>{(f.mix[mon]||[]).splice(i,1)}),
   foot:()=>{const s=cmSum(MX,x=>x.pt);return MX.length?`<div class="cm-row" style="margin-top:8px">${cmChip(`Branding <b>${cmSum(MX.filter(x=>x.nhom==="Branding"),x=>x.pt)}%</b>`)}${cmChip(`Performance <b>${cmSum(MX.filter(x=>x.nhom==="Performance"),x=>x.pt)}%</b>`)}${cmChip(`Cộng <b>${s}%</b> ${s===100?'<span class="cm-ok">✓</span>':'<span class="cm-red">phải đủ 100%</span>'}`,s===100)}</div>`:""}})});
CM_B.cm_fpkh=cmBFp;

/* Pillar & angle: cây pillar › angle bên trái, ý tưởng bên phải (kho ý tưởng chung Fanpage và TikTok) */
const CM_PCOL=["#7c3aed","#0ea5e9","#16a34a","#dc2626","#d97706","#db2777","#64748b"];
const cmPil=()=>cmFp().pil||[];
/* CEO duyệt demo 12/12: mỗi pillar một khung màu, mỗi angle một dòng (Trạng thái đăng · Ý tưởng · Dùng angle này), bấm "N ý tưởng" mở ý tưởng ngay dưới dòng */
PAGES.cm_fppa=cmPage(()=>{const P=cmPil(),ed=cmFpEd();
 const head=cmH("Fanpage · Pillar & angle","Kho angle theo pillar, dùng chung cho Fanpage và TikTok. Đã đăng angle nào thì bấm nút “Chưa đăng” để chuyển thành “Đã đăng”.");
 const addP=ed?`<input id="cmnpl" placeholder="+ Thêm pillar mới, Enter để lưu" style="width:260px;flex:none">`:"";
 if(!P.length)return head+`<div class="cm-row" style="margin-bottom:10px">${addP}</div><div class="cm-note">Chưa có pillar nào. Thêm pillar (ví dụ: Câu chuyện thương hiệu, Educate, Test/Trust, Vấn đề & Giải pháp, Chương trình NPP, Teaser), rồi thêm angle cho từng pillar.</div>`;
 const fp=CMS.paP??"",fs=CMS.paF||"",q=(CMS.paQ||"").toLowerCase(),OP=CMS.paOp=CMS.paOp||{},SH=CMS.paSh=CMS.paSh||{};
 const tot=cmSum(P,p=>p.an.length),dd=cmSum(P,p=>p.an.filter(a=>a.dang).length);
 const bar=`<div class="cm-row" style="margin-bottom:10px"><select id="cmpp" style="width:auto;flex:none"><option value="">Pillar: tất cả</option>${P.map((p,i)=>`<option value="${i}" ${String(fp)===String(i)?"selected":""}>${esc(p.ten)}</option>`).join("")}</select>
  <select id="cmpf" style="width:auto;flex:none"><option value="">Trạng thái: tất cả</option><option value="moi" ${fs==="moi"?"selected":""}>Chưa đăng</option><option value="dung" ${fs==="dung"?"selected":""}>Đã đăng</option></select>
  <input id="cmpq" placeholder="🔍 Tìm angle" value="${esc(CMS.paQ||"")}" style="width:240px;flex:none"><span class="sp"></span>${addP}</div>
  <div class="cm-row" style="margin-bottom:12px"><span class="pa-chip a">${P.length} pillar</span><span class="pa-chip b">${tot} angle</span><span class="pa-chip c">✓ Đã đăng <b>${dd}</b></span><span class="pa-chip d">Chưa đăng <b>${tot-dd}</b></span></div>`;
 const ideaRow=(i,j,y)=>{const I=y.ideas||[],k=i+"."+j;
  return `<tr class="pa-ideas"><td colspan="4">${I.map((it,n)=>`<div class="pa-it ${it.used?"used":""}"><div><b>${esc(it.t)}</b> <small class="hint">${esc(it.dd||"")} · dùng cho ${esc(it.dung||"")} · ${esc(it.ng||"")} góp ${esc(it.ngay||"")}</small>${it.mo?`<div class="hint">${esc(it.mo)}</div>`:""}</div><span class="sp"></span>${it.used?pill("Đã dùng: "+it.used,"grn"):ed?`${it.dung!=="TikTok"?`<button type="button" class="btn sm pa-pg" data-use="${i}|${j}|${n}|p">📅 Lên lịch page</button>`:""}${it.dung!=="Page"?`<button type="button" class="btn sm pa-tt" data-use="${i}|${j}|${n}|t">🎬 Làm video TikTok</button>`:""}`:""}</div>`).join("")||'<span class="hint">Chưa có ý tưởng nào cho angle này.</span>'}
  ${ed?(CMS.paNew===k?`<div class="pa-it" style="flex-wrap:wrap"><input id="ni-t" placeholder="Ý tưởng / hook" style="flex:2;min-width:260px"><select id="ni-d">${["Reels","Ảnh","Album","Bài viết","Video TikTok"].map(x=>`<option>${x}</option>`).join("")}</select><select id="ni-u"><option>Cả hai</option><option>Page</option><option>TikTok</option></select><input id="ni-m" placeholder="Mô tả ngắn, link tham khảo (nếu có)" style="flex:2;min-width:220px"><button type="button" class="btn pri sm" id="ni-ok" data-k="${k}">Thêm</button><button type="button" class="btn sm" id="ni-x">Hủy</button></div>`:`<div style="margin-top:6px"><button type="button" class="btn sm" data-ni="${k}">+ Thêm ý tưởng</button></div>`):""}</td></tr>`};
 const body=P.map((p,i)=>{if(fp!==""&&String(fp)!==String(i))return"";const c=CM_PCOL[i%CM_PCOL.length];
  const A=p.an.map((y,j)=>[y,j]).filter(([y])=>(!fs||(fs==="dung")===!!y.dang)&&(!q||String(y.ten).toLowerCase().includes(q)));
  if(!A.length&&(fs||q))return"";const d=p.an.filter(y=>y.dang).length;
  return `<div class="pa-g" style="--c:${c}"><div class="pa-gh" data-sh="${i}"><span class="cm-sq" style="background:${c}"></span><b>${esc(p.ten)}</b><span class="hint">đã đăng ${d}/${p.an.length}</span><span class="pa-pr"><i style="width:${p.an.length?Math.round(d*100/p.an.length):0}%"></i></span><span class="sp"></span><span class="hint">${SH[i]?"▸ mở":"▾ thu gọn"}</span></div>`
  +(SH[i]?"":`<table class="pa-t"><colgroup><col><col style="width:160px"><col style="width:120px"><col style="width:${ed?340:10}px"></colgroup><tr><th>Angle</th><th>Trạng thái</th><th>Ý tưởng</th><th>${ed?"Dùng angle này":""}</th></tr>`
  +A.map(([y,j])=>{const k=i+"."+j,I=y.ideas||[];return `<tr class="pa-r"><td class="wrap">${esc(y.ten)}</td><td><button type="button" class="pa-st ${y.dang?"ok":""}" data-dang="${k}" ${ed?"":"disabled"}>${y.dang?"✓ Đã đăng "+esc(String(y.dang).replace(/\/\d{4}$/,"")):"Chưa đăng"}</button></td><td><a href="#" class="pa-id" data-op="${k}">${OP[k]?"▾":"▸"} ${I.length} ý tưởng</a></td><td>${ed?`<button type="button" class="btn sm pa-pg" data-ua="${k}|p">📅 Lên lịch page</button> <button type="button" class="btn sm pa-tt" data-ua="${k}|t">🎬 Làm video TikTok</button>`:""}</td></tr>`+(OP[k]?ideaRow(i,j,y):"")}).join("")
  +(ed?`<tr><td colspan="4"><input data-na="${i}" placeholder="+ Thêm angle cho ${esc(p.ten)}, Enter để lưu" style="width:360px;border-style:dashed"></td></tr>`:"")+`</table>`)+`</div>`}).join("");
 return head+bar+(body||'<div class="hint">Không có angle nào khớp bộ lọc.</div>')});
const cmPaUse=(pi,ai,k,it,ij)=>{const P=cmPil(),pil=P[pi].ten,an=P[pi].an[ai].ten,t=it?it.t:an,mark=v=>{if(ij==null)return;cmFpMut("đánh dấu ý tưởng đã dùng",f=>{const x=f.pil[pi]&&f.pil[pi].an[ai].ideas[ij];if(x)x.used=v})};
 if(k==="p"){const id=cmFpNew({page:CMS.fpPage||cmPg()[0]||"",pillar:pil,angle:t,dd:it?(it.dd==="Video TikTok"?"Reels":(it.dd||"Reels")):"Reels",gio:"20:30"});mark("Lịch page "+id);toast("Đã đưa vào Lịch nội dung ("+id+"). Mở ở Lịch nội dung để đặt ngày và giao việc")}
 else{let id="";DB.mutate(ME.name,"tạo video từ "+(it?"ý tưởng ":"angle ")+t,d=>{const c=newCard(d,{sku:"TH",kenh:"TikTok chính",day:0});Object.assign(c,{yTuong:t,tuyen:an,step:"cg"});d.cards.push(c);id=c.id;if(ij!=null){const f=cmFpW(d),x=f.pil[pi]&&f.pil[pi].an[ai].ideas[ij];if(x)x.used="Video "+c.id}});cmRe();toast("Đã tạo thẻ "+id+" (Chưa giao). Giao người ở Điều phối hoặc mở thẻ để giao.")}};
CM_B.cm_fppa=m=>{
 /* nút trạng thái = đã đăng (Uyên cần đánh dấu tay, CEO duyệt 11/12) */
 m.querySelectorAll("[data-dang]").forEach(c=>c.onclick=()=>{const [i,j]=c.dataset.dang.split(".").map(Number),y=cmPil()[i].an[j],v=!y.dang;cmFpMut((v?"đánh dấu đã đăng ":"bỏ đánh dấu đã đăng ")+y.ten,f=>{const x=f.pil[i]&&f.pil[i].an[j];if(x)x.dang=v?new Date().toLocaleDateString("vi-VN"):""});renderMain()});
 m.querySelectorAll("[data-sh]").forEach(e=>e.onclick=()=>{const S=CMS.paSh;S[e.dataset.sh]=!S[e.dataset.sh];renderMain()});
 m.querySelectorAll("[data-op]").forEach(e=>e.onclick=ev=>{ev.preventDefault();const O=CMS.paOp;O[e.dataset.op]=!O[e.dataset.op];renderMain()});
 const pp=m.querySelector("#cmpp");if(pp)pp.onchange=()=>{CMS.paP=pp.value;renderMain()};const pf=m.querySelector("#cmpf");if(pf)pf.onchange=()=>{CMS.paF=pf.value;renderMain()};
 const pq=m.querySelector("#cmpq");if(pq)pq.onchange=()=>{CMS.paQ=pq.value;renderMain()};
 m.querySelectorAll("[data-na]").forEach(i=>i.onkeydown=e=>{if(e.key==="Enter"&&i.value.trim()){const pi=+i.dataset.na,t=i.value.trim();cmFpMut("thêm angle "+t,f=>{if(f.pil[pi])f.pil[pi].an.push({ten:t,ideas:[]})});toast("Đã thêm angle");renderMain()}});
 const np=m.querySelector("#cmnpl");if(np)np.onkeydown=e=>{if(e.key==="Enter"&&np.value.trim()){const t=np.value.trim();cmFpMut("thêm pillar "+t,f=>f.pil.push({ten:t,an:[]}));toast("Đã thêm pillar. Thêm angle ở ô cuối khung pillar");renderMain()}};
 m.querySelectorAll("[data-ni]").forEach(b=>b.onclick=()=>{CMS.paNew=b.dataset.ni;renderMain()});
 const ok=m.querySelector("#ni-ok");if(ok){m.querySelector("#ni-x").onclick=()=>{CMS.paNew=0;renderMain()};ok.onclick=()=>{const t=m.querySelector("#ni-t").value.trim();if(!t)return;const [pi,ai]=ok.dataset.k.split(".").map(Number),it={t,dd:m.querySelector("#ni-d").value,dung:m.querySelector("#ni-u").value,ng:ME.name,ngay:new Date().toLocaleDateString("vi-VN"),used:"",mo:m.querySelector("#ni-m").value.trim()};
  CMS.paNew=0;cmFpMut("thêm ý tưởng "+t,f=>{const an=f.pil[pi]&&f.pil[pi].an[ai];if(an)(an.ideas=an.ideas||[]).unshift(it)});toast("Đã thêm ý tưởng");renderMain()}}
 m.querySelectorAll("[data-use]").forEach(b=>b.onclick=()=>{const [pi,ai,j,k]=b.dataset.use.split("|").map((x,i)=>i<3?+x:x);cmPaUse(pi,ai,k,cmPil()[pi].an[ai].ideas[j],j)});
 m.querySelectorAll("[data-ua]").forEach(b=>b.onclick=()=>{const [ij,k]=b.dataset.ua.split("|"),[pi,ai]=ij.split(".").map(Number);cmPaUse(pi,ai,k,null,null)})};

/* Lịch nội dung: mỗi bài là một thẻ (d.cards, kênh Fanpage) như video, nên tự hiện ở Công việc của người được giao, nộp duyệt và Lead duyệt như video */
const CM_FDD=["Reels","Album","Bài viết","Ảnh","Livestream"];
const cmFpCard=id=>D().cards.find(c=>c.id===id);
const cmFpLead=()=>!!ME&&(ME.role==="admin"||ME.role==="lead"||can(ME,"viec.giao")||can(ME,"viec.duyet"));
const cmFpMine=c=>!!c&&[c.nguoi,c.nguoiEdit,c.nguoiKB,c.giao,c.nguoiLam].includes(ME.id);
const cmFpCanEd=c=>!!c&&cmFpEd()&&(cmFpLead()||cmFpMine(c)||c.step==="cg");
const cmFpKenh=pg=>{const p=cmFpPages().find(x=>x.ten===pg);return p&&p.k&&CHANNELS.some(c=>c.k===p.k)?p.k:(CHANNELS.find(c=>!c.needId)||{}).k||"Fanpage chính"};
const cmUidOf=n=>((D().users||[]).find(u=>u.name===n)||{}).id||"";
const cmDayN=iso=>iso&&iso.slice(0,7)===D().month?+iso.slice(8,10):0;
const cmFpNoLink=p=>p.st==="p"&&!p.link&&(p.ngay||"")>="2026-12-01";
function cmCMut(label,id,fn){cmMut(label,d=>{const c=d.cards.find(x=>x.id===id);if(c)fn(c,d)})}
function cmFpNew(v){let id="";DB.mutate(ME.name,"thêm bài Fanpage",dt=>{const c=fpNewPost(dt,cmFpKenh(v.page),"");Object.assign(c,{fpId:"cmfp",fpPage:v.page||"",day:cmDayN(v.ngay),han:cmDayN(v.lam),ngayLam:cmDayN(v.lam),gio:v.gio||"",tuyen:v.pillar||"",hookText:v.angle||"",yTuong:v.angle||"",dangVideo:v.dd||"Reels",noiDung:v.nd||"",linkDoc:v.doc||"",nguoi:"",step:"cg"});dt.cards.push(c);id=c.id});cmRe();return id}
function cmFpSet(id,k,v){const F={ngay:"day",lam:"han",gio:"gio",pillar:"tuyen",angle:"hookText",dd:"dangVideo",nd:"noiDung",doc:"linkDoc"};
 cmCMut("sửa bài Fanpage "+id,id,c=>{if(k==="ngay"||k==="lam")c[F[k]]=cmDayN(v);if(k==="lam")c.ngayLam=cmDayN(v);else if(k==="angle"){c.hookText=v;c.yTuong=v}else if(k==="page"){c.fpPage=v;c.kenh=cmFpKenh(v)}else if(F[k])c[F[k]]=v})}
function cmFpGiao(ids,name){const u=cmUidOf(name);if(!u){toast("Chọn người làm");return}
 DB.mutate(ME.name,"giao "+ids.length+" bài Fanpage cho "+name,d=>ids.forEach(id=>{const c=d.cards.find(x=>x.id===id);if(!c)return;c.nguoi=u;c.nguoiEdit=u;c.nguoiKB=u;c.giao=u;
  if(["cg","kb"].includes(c.step)){c.step="edit";c.history=(c.history||[]).concat({t:new Date().toLocaleString("vi-VN"),who:ME.name,to:"edit"})}}));
 CMS.fsel.clear();cmRe();toast("Đã giao "+ids.length+" bài cho "+name+". Bài hiện ở Công việc của người làm")}
function cmFpGui(id){const c=cmFpCard(id);if(!c)return;const lk=(c.anPham||[]).map(a=>a[1]).find(Boolean)||c.linkFinal||c.linkVideo||"";
 if(!lk){toast("Thêm link ảnh hoặc video (Drive) ở mục Ấn phẩm trước khi gửi duyệt");return}
 const e=moveCard(ME,id,"dvd",{linkVideo:lk});if(e){toast(e);return}toast("Đã gửi Lead duyệt");cmRe()}
/* CEO chốt 12/12: bài Fanpage Lead duyệt xong lên CEO duyệt, CEO duyệt mới sang Chờ đăng */
function cmFpDuyet(id){const c=D().cards.find(x=>x.id===id),to=c&&c.step==="dceo"?"dang":"dceo";const e=moveCard(ME,id,to);if(e){toast(e);return}toast(to==="dang"?"Đã duyệt. Bài sang Chờ đăng":"Đã duyệt. Bài lên CEO duyệt");cmRe()}
function cmFpSua(id){const n=(prompt("Cần sửa gì? (người làm thấy đúng câu này)")||"").trim();if(!n)return;sendBack(ME,id,n);toast("Đã trả về cho người làm sửa");cmRe()}
function cmFpDang(id,l){if(!l){toast("Dán link bài đã đăng");return}const e=moveCard(ME,id,"xong",{linkDang:l});if(e){toast(e);return}toast("Đã đăng. Nhập số tiếp cận, tương tác sau 2–3 ngày");cmRe()}
function cmFpGiaoM(ids){const L=ids&&ids.length?ids:cmFpL().filter(p=>p.st==="y"&&!p.arch).map(p=>p.id),pick=new Set(ids&&ids.length?ids:[]);
 const NS=cmNS().filter(cmUidOf);let who=NS[0]||"";
 cmOpenM(()=>"Giao việc bài Fanpage",()=>`<div class="hint" style="margin-bottom:8px">Bài được giao hiện ngay ở Công việc của người làm, hạn là ngày làm của bài. Người làm viết nội dung, gắn ảnh, video rồi nộp Lead duyệt.</div>
  <label class="cm-f">Người làm <select id="fgn">${NS.map(n=>`<option ${n===who?"selected":""}>${esc(n)}</option>`).join("")}</select></label>
  <div style="margin:10px 0 4px"><b>Chọn bài</b> <small class="hint">${L.length} bài chưa giao</small></div>
  ${L.map(id=>{const p=cmFpL().find(x=>x.id===id)||{};return `<label class="cm-ck" style="display:flex;padding:3px 0"><input type="checkbox" data-gk="${esc(id)}" ${pick.has(id)?"checked":""}> ${cmDM(p.ngay)} · ${esc(p.angle||id)}</label>`}).join("")||'<div class="hint">Không còn bài chưa giao.</div>'}
  <div class="cm-row" style="margin-top:12px"><span class="sp"></span><button type="button" class="btn pri" id="fgok">Giao việc</button></div>`,
  md=>{const s=md.querySelector("#fgn");if(s)s.onchange=()=>{who=s.value};md.querySelectorAll("[data-gk]").forEach(c=>c.onchange=()=>{c.checked?pick.add(c.dataset.gk):pick.delete(c.dataset.gk)});
   md.querySelector("#fgok").onclick=()=>{if(!pick.size){toast("Chọn ít nhất một bài");return}const a=[...pick];cmCloseM(1);cmFpGiao(a,who)}})}
const cmFpCols=lead=>[].concat(lead?[{k:"sel",t:"",w:34,html:p=>p.st==="y"&&!p.arch?`<input type="checkbox" data-fsel="${esc(p.id)}" ${CMS.fsel.has(p.id)?"checked":""}>`:""}]:[],[
 {k:"lam",t:"Ngày làm",w:80,html:p=>cmDM(p.lam)},{k:"ngay",t:"Ngày đăng",w:85,html:p=>`<b>${cmDM(p.ngay)}</b>`},{k:"gio",t:"Giờ",w:60},{k:"page",t:"Trang",w:140,off:1},
 {k:"pillar",t:"Pillar",w:150},{k:"angle",t:"Angle / tuyến bài",w:250,html:p=>`<div class="cm-clamp"><b>${esc(p.angle||"—")}</b></div>`},
 {k:"nd",t:"Nội dung",w:280,html:p=>`<div class="cm-clamp hint">${esc(p.nd)||"—"}</div>`},{k:"doc",t:"Link bài (soạn)",w:95,html:p=>cmLink(p.doc)},
 {k:"ap",t:"Ấn phẩm (ảnh, video)",w:170,html:p=>p.ap.map(a=>`<a href="${esc(cmUrl(a[1]))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${esc(a[0]||"Mở")}</a>`).join("<br>")||'<span class="hint">chưa có</span>'},
 {k:"dd",t:"Định dạng",w:85},{k:"nguoi",t:"Phụ trách",w:130,html:p=>esc(p.nguoi)||'<span class="hint">chưa giao</span>'},
 {k:"stt",t:"Tình trạng",w:140,html:p=>pill(cmFst(p.st),(CM_FST.find(x=>x[0]===p.st)||[])[2]||"gry")+(p.st!=="p"&&p.ngay&&p.ngay<new Date().toISOString().slice(0,10)?'<div class="cm-nol" style="font-size:11.5px">Trễ ngày đăng</div>':"")},
 {k:"link",t:"Link đăng",w:95,html:p=>cmFpNoLink(p)?CM_NOL:cmLink(p.link)},{k:"reach",t:"Tiếp cận",w:80,num:1,html:p=>+p.reach?nf(p.reach):"—"},{k:"tt",t:"Tương tác",w:80,num:1,html:p=>(+p.cx||0)+(+p.bl||0)?nf((+p.cx||0)+(+p.bl||0)):"—"}]);
PAGES.cm_fplich=cmPage(()=>{const mon=cmMon(),A=cmFpL().filter(p=>(p.ngay||p.lam||D().month).slice(0,7)===mon||(!p.ngay&&!p.arch)),v=CMS.fpv,lead=cmFpLead(),ed=cmFpEd(),td=new Date().toISOString().slice(0,10);let body;
 if(v==="cal"){const nd=cmNDays(mon),[y,mm]=mon.split("-").map(Number),first=(new Date(y,mm-1,1).getDay()+6)%7,cells=[];for(let i=0;i<first;i++)cells.push(`<div class="d x"></div>`);
  for(let x=1;x<=nd;x++){const dd=mon+"-"+String(x).padStart(2,"0"),ev=A.filter(p=>p.ngay===dd);cells.push(`<div class="d${dd===td?" now":""}"><b>${x}</b>${ev.map(p=>`<span class="ev cm-s-${p.st}" data-fpo="${esc(p.id)}" title="${esc(p.page+" · "+p.angle+" · "+cmFst(p.st))}">${esc(p.gio||"")} ${cmFpNoLink(p)?CM_NOL+" ":""}${esc(p.angle||p.pillar||"")}</span>`).join("")}</div>`)}
  const no=A.filter(p=>!p.ngay);
  body=`<div class="cm-cal">${["T2","T3","T4","T5","T6","T7","CN"].map(x=>`<div class="h">${x}</div>`).join("")}${cells.join("")}</div><div class="cm-row" style="margin-top:8px">${CM_FST.map(([k,t])=>`<span class="ev cm-s-${k}" style="display:inline-block">${t}</span>`).join("")}</div>${no.length?`<div class="hint" style="margin-top:8px">${no.length} bài chưa đặt ngày đăng, xem ở Danh sách.</div>`:""}`}
 else{const T=CMS.fpt||"all",R=A.filter(p=>T==="all"||p.st===T).sort((a,b)=>String(a.ngay||"9").localeCompare(String(b.ngay||"9"))||String(a.gio).localeCompare(String(b.gio)));
  body=`<div class="cm-stabs">${[["all","Tất cả"]].concat(CM_FST.map(x=>[x[0],x[1]])).map(([k,t])=>`<button type="button" class="${T===k?"on":""}" data-fpt="${k}">${t}<i>${A.filter(p=>k==="all"||p.st===k).length}</i></button>`).join("")}</div>`
  +cmGrid("cmfp",cmFpCols(lead),R,{title:"Content calendar",ro:1,noAdd:1,tall:1,rowAttr:p=>`class="clk" data-fpo="${esc(p.id)}"`,empty:"Chưa có bài nào trong tháng. Bấm + Bài mới, hoặc đưa ý tưởng từ Pillar & angle vào lịch.",
   rules:[{k:"tre",t:"Đến ngày đăng mà chưa đăng",mau:"#fde8e6",test:r=>r.st!=="p"&&r.ngay&&r.ngay<=td},{k:"cho",t:"Bài chờ Lead duyệt",mau:"#fff2d4",test:r=>r.st==="c"}]})
  +`<div class="hint" style="margin-top:6px">Bấm một bài để mở. Bài được giao hiện ở Công việc của người làm; nộp duyệt, Lead duyệt ở đó hay ở đây đều được. Tiếp cận, tương tác do Lead nhập (sau này agent tự nạp).</div>`}
 return cmFpHead("Lịch nội dung "+cmMonL(mon),"Lead lên lịch và giao bài. Ý tưởng lấy từ Pillar & angle.")+`<div class="cm-row" style="margin-bottom:10px"><button type="button" class="btn sm ${v!=="cal"?"pri":""}" data-fpv="list">☰ Danh sách</button><button type="button" class="btn sm ${v==="cal"?"pri":""}" data-fpv="cal">▦ Lịch tháng</button><span class="sp"></span>${lead?`<button type="button" class="btn sm" id="cmfpgv">Giao việc${CMS.fsel.size?" ("+CMS.fsel.size+" bài)":""}</button>`:""}${ed?`<button type="button" class="btn sm pri" id="cmfpnew">+ Bài mới</button>`:""}</div>${body}`});
function cmFpOpen(id){const isNew=id==null,c=isNew?null:cmFpCard(id),P=isNew?null:cmFpPosts().find(x=>x.id===id);if(!isNew&&!P)return;
 const td=new Date().toISOString().slice(0,10),lead=cmFpLead(),ed=isNew?cmFpEd():(!P.arch&&cmFpCanEd(c)),dis=ed?"":"disabled";
 const p=isNew?{page:CMS.fpPage||cmPg()[0]||"",ngay:"",lam:"",gio:"20:30",pillar:"",angle:"",dd:"Reels",nd:"",doc:"",ap:[],st:"y"}:P;
 const sel=(k,L)=>`<select data-ff="${k}" ${dis}>${L.map(x=>`<option ${x===p[k]?"selected":""}>${esc(x)}</option>`).join("")}</select>`;
 const mn=D().month+"-01",mx=D().month+"-"+String(cmNDays(D().month)).padStart(2,"0"),dt=k=>`<input type="date" data-ff="${k}" value="${esc(p[k]||"")}" min="${mn}" max="${mx}" ${dis}>`;
 const acts=[];if(!isNew&&!P.arch){const st=p.st,mine=cmFpMine(c);
  if(st==="y"&&lead)acts.push(`<button type="button" class="btn pri" data-fa="giao">Giao việc</button>`);
  if(st==="y"&&!lead&&cmFpEd())acts.push(`<button type="button" class="btn pri" data-fa="nhan">Nhận bài</button>`);
  if((st==="l"||st==="s")&&(mine||lead))acts.push(`<button type="button" class="btn pri" data-fa="gui">${st==="s"?"Nộp duyệt lại":"Nộp duyệt"}</button>`);
  if((st==="c"||st==="e")&&canMove(ME,c,"dang"))acts.push(`<button type="button" class="btn pri" data-fa="duyet">✓ Duyệt</button><button type="button" class="btn" data-fa="sua">Cần sửa</button>`);
  if((st==="c"||st==="e")&&!canMove(ME,c,"dang"))acts.push(`<span class="hint">Đang chờ ${st==="e"?"CEO":"Lead"} duyệt</span>`);
  if(st==="d"&&canMove(ME,c,"xong"))acts.push(`<input id="fpl" placeholder="Đăng xong dán link bài Facebook" style="flex:1"><button type="button" class="btn pri" data-fa="dang">Đã đăng</button>`);
  if(st==="p"&&lead)acts.push(`<button type="button" class="btn" data-fa="so">Nhập tiếp cận, tương tác</button>`)}
 const gy=isNew?[]:(c.gopy||[]),ST=CM_FST.filter(x=>x[0]!=="s"),ci=ST.findIndex(x=>x[0]===(p.st==="s"?"l":p.st));
 $("#drawerIn").innerHTML=`<div class="cm-pkh"><div class="cm-row"><span class="hint">${isNew?"Bài mới":esc(id)+" · "+esc(p.page)}</span><span class="sp"></span><button type="button" class="btn sm" id="pkx">✕</button></div>
 <h2 style="margin:6px 0 4px">${esc(isNew?"Bài mới":p.angle||"(chưa đặt angle)")}</h2>${isNew?"":pill(cmFst(p.st),(CM_FST.find(x=>x[0]===p.st)||[])[2]||"gry")}
 ${isNew?"":`<div class="cm-steps">${ST.map((x,i)=>`<div class="${i<ci?"dn":i===ci?"cur":""}">${x[1]}</div>`).join("")}</div>`}
 ${p.st==="s"&&gy.length?`<div class="cm-note" style="background:#fde8e6;border-color:#fecdca"><b>Lead góp ý:</b> ${esc(gy[gy.length-1].note)}</div>`:""}
 ${acts.length?`<div class="cm-row" style="margin-top:8px">${acts.join("")}</div>`:""}</div>
 <div class="cm-props"><span>Trang</span><div>${sel("page",cmPg())}</div><span>Ngày làm</span><div>${dt("lam")}</div><span>Ngày đăng</span><div>${dt("ngay")}</div><span>Giờ đăng</span><div><input data-ff="gio" value="${esc(p.gio||"")}" ${dis}></div>
 <span>Pillar</span><div>${sel("pillar",[""].concat(cmPil().map(x=>x.ten),p.pillar&&!cmPil().some(x=>x.ten===p.pillar)?[p.pillar]:[]))}</div><span>Angle / tuyến bài</span><div><input data-ff="angle" value="${esc(p.angle||"")}" placeholder="Lấy từ Pillar & angle hoặc gõ mới" ${dis}></div>
 <span>Định dạng</span><div>${sel("dd",CM_FDD.concat(p.dd&&!CM_FDD.includes(p.dd)?[p.dd]:[]))}</div><span>Phụ trách</span><div>${isNew?'<span class="hint">giao sau khi thêm</span>':esc(p.nguoi||"chưa giao")}</div>
 <span>Link bài (soạn)</span><div class="cm-row" style="flex-wrap:nowrap"><input data-ff="doc" value="${esc(p.doc||"")}" placeholder="Link Google Docs / Sheet nơi soạn bài" ${dis} style="flex:1">${p.doc?`<a class="btn sm pri" href="${esc(cmUrl(p.doc))}" target="_blank" rel="noopener" style="flex:none">Mở bài viết ↗</a>`:""}</div></div>
 <div class="cm-pks"><h4>Nội dung bài</h4><textarea data-ff="nd" rows="7" placeholder="Viết hoặc dán nội dung bài, hashtag, chân trang" ${dis}>${esc(p.nd||"")}</textarea></div>
 ${isNew?"":`<div class="cm-pks"><h4>Ấn phẩm (ảnh, video)</h4>${(p.ap||[]).map((a,j)=>`<div class="cm-row" style="padding:4px 0;border-bottom:1px dashed #e5e7eb"><span>${/mp4|reel|video/i.test(a[0]+p.dd)?"🎬":"🖼"}</span><div style="flex:1"><b>${esc(a[0]||"Ấn phẩm")}</b><br><a href="${esc(cmUrl(a[1]))}" target="_blank" rel="noopener" class="hint">${esc(a[1])}</a>${cmDrvImg(a[1],a[0]+p.dd)}</div>${ed?`<button type="button" class="btn sm" data-faprm="${j}">Xóa</button>`:""}</div>`).join("")||'<div class="hint">Chưa có ảnh, video.</div>'}
  ${ed?`<div class="cm-row" style="margin-top:6px"><input id="fapn" placeholder="Tên, ví dụ: Album 4:5" style="width:150px"><input id="fapl" placeholder="Dán link Drive ảnh hoặc video" style="flex:1"><button type="button" class="btn sm" id="fapadd">+ Thêm</button></div>`:""}</div>
  <div class="cm-pks"><h4>Lịch sử</h4>${(c.history||[]).slice(-6).reverse().map(h=>`<div class="hint">${esc(h.t)} · ${esc(h.who)} → ${esc(cmFst(cmFpStOfStep(h.to)))}</div>`).join("")}${gy.slice(-3).reverse().map(g=>`<div class="hint">↩ ${esc(g.t)} · ${esc(g.who)}: ${esc(g.note)}</div>`).join("")}${!(c.history||[]).length&&!gy.length?'<div class="hint">Chưa có thay đổi.</div>':""}</div>`}
 ${isNew?`<div class="cm-row" style="margin-top:10px"><button type="button" class="btn pri" id="fpok">Thêm vào lịch</button></div>`:lead&&!P.arch&&p.st!=="p"?`<div class="cm-row" style="margin-top:14px"><span class="sp"></span><button type="button" class="btn sm" id="fpdel">Xóa bài</button></div>`:""}`;
 $("#drawer").hidden=false;$("#pkx").onclick=closeDrawer;const dr=$("#drawerIn");
 if(isNew){$("#fpok").onclick=()=>{const v={};dr.querySelectorAll("[data-ff]").forEach(e=>v[e.dataset.ff]=e.value.trim());if(!v.angle){toast("Chưa điền Angle / tuyến bài");const a=dr.querySelector('[data-ff="angle"]');a.style.borderColor="#dc2626";a.scrollIntoView({block:"center"});a.focus();return}const nid=cmFpNew(v);toast("Đã thêm bài vào lịch");cmFpOpen(nid)};return}
 dr.querySelectorAll("[data-ff]").forEach(e=>e.onchange=()=>cmFpSet(id,e.dataset.ff,e.value.trim()));
 const ad=$("#fapadd");if(ad)ad.onclick=()=>{const n=$("#fapn").value.trim()||(p.dd||"Ấn phẩm"),l=$("#fapl").value.trim();if(!l){toast("Dán link Drive trước");return}cmCMut("thêm ấn phẩm bài "+id,id,x=>{x.anPham=(x.anPham||(x.linkFinal||x.linkVideo?[["Ấn phẩm",x.linkFinal||x.linkVideo]]:[])).concat([[n,l]]);x.linkVideo=x.anPham[0][1]});cmFpOpen(id)};
 dr.querySelectorAll("[data-faprm]").forEach(b=>b.onclick=()=>{const j=+b.dataset.faprm;cmCMut("xóa ấn phẩm bài "+id,id,x=>{const L=(x.anPham||(x.linkFinal||x.linkVideo?[["Ấn phẩm",x.linkFinal||x.linkVideo]]:[])).slice();L.splice(j,1);x.anPham=L;x.linkVideo=(L[0]||[])[1]||"";if(!L.length)x.linkFinal=""});cmFpOpen(id)});
 dr.querySelectorAll("[data-fa]").forEach(b=>b.onclick=()=>{const a=b.dataset.fa;
  if(a==="giao")return cmFpGiaoM([id]);if(a==="nhan")cmFpGiao([id],ME.name);if(a==="gui")cmFpGui(id);if(a==="duyet")cmFpDuyet(id);if(a==="sua")cmFpSua(id);if(a==="dang")cmFpDang(id,($("#fpl")||{}).value.trim());if(a==="so")return cmFpSo(id);cmFpOpen(id)});
 const dl=$("#fpdel");if(dl)dl.onclick=()=>{if(!confirm("Xóa bài này khỏi lịch?"))return;cmMut("xóa bài Fanpage "+id,d=>{d.cards=d.cards.filter(x=>x.id!==id)});closeDrawer()}}
const cmFpStOfStep=s=>s==="xong"?"p":s==="dang"?"d":s==="dceo"?"e":["dkb","dvd"].includes(s)?"c":s==="cg"?"y":"l";
function cmFpSo(id){const F=[["view","Lượt xem"],["reach","Người tiếp cận"],["cx","Cảm xúc"],["bl","Bình luận"],["cs","Chia sẻ"],["click","Click liên kết"],["msg","Tin nhắn"]];
 cmOpenM(()=>"Nhập số bài: "+esc((cmFpCard(id)||{}).hookText||id),()=>{const c=cmFpCard(id)||{};return `<div class="hint" style="margin-bottom:8px">Lấy trong Meta Business Suite › Nội dung › bài này.</div><div class="cm-fs">${F.map(([k,t])=>`<label class="cm-f">${t}<input data-fs="${k}" value="${c[k]==null?"":c[k]}" inputmode="numeric"></label>`).join("")}</div>`},
  md=>md.querySelectorAll("[data-fs]").forEach(i=>i.onchange=()=>{const k=i.dataset.fs,v=i.value.replace(/\D/g,"");cmCMut("nhập số bài Fanpage "+id,id,c=>{c[k]=v===""?"":+v})}))}
CM_B.cm_fplich=m=>{cmBFp(m);m.querySelectorAll("[data-fpv]").forEach(b=>b.onclick=()=>{CMS.fpv=b.dataset.fpv;renderMain()});m.querySelectorAll("[data-fpt]").forEach(b=>b.onclick=()=>{CMS.fpt=b.dataset.fpt;renderMain()});
 const nw=m.querySelector("#cmfpnew");if(nw)nw.onclick=()=>cmFpOpen(null);const gv=m.querySelector("#cmfpgv");if(gv)gv.onclick=()=>cmFpGiaoM([...CMS.fsel]);
 m.querySelectorAll("[data-fsel]").forEach(c=>{c.onclick=e=>e.stopPropagation();c.onchange=()=>{c.checked?CMS.fsel.add(c.dataset.fsel):CMS.fsel.delete(c.dataset.fsel);renderMain()}});
 m.querySelectorAll("[data-fpo]").forEach(e=>e.onclick=ev=>{if(ev.target.closest("a,input,select,button"))return;cmFpOpen(e.dataset.fpo)})};

/* Luồng bài: cùng thẻ với Lịch nội dung và Công việc */
PAGES.cm_fpluong=cmPage(()=>{const mon=cmMon(),L=cmFpL().filter(p=>!p.arch&&(p.st!=="p"||(p.ngay||"").slice(0,7)===mon)),lead=cmFpLead(),ed=cmFpEd();
 return cmFpHead("Luồng bài","Lead giao bài → người làm nộp duyệt (ở đây hoặc ở Công việc) → Lead duyệt → CEO duyệt → đăng xong dán link → Lead nhập số.")+`<div class="cm-kb">${CM_FST.map(([k,t])=>{const C=L.filter(p=>p.st===k);return `<div class="col"><b>${t} (${C.length})</b>${C.map(p=>{const c=cmFpCard(p.id),mine=cmFpMine(c);return `<div class="it2"><small class="hint">${cmDM(p.ngay)} ${esc(p.gio||"")} · ${esc(p.page)}</small><div class="clk" data-fpo="${esc(p.id)}"><b>${esc(p.pillar||"")}</b>${p.pillar?" · ":""}${esc(p.angle)}</div><small class="hint">${esc(p.dd||"")} · ${esc(p.nguoi||"chưa giao")}</small>
 <div class="cm-row">${!ed?"":k==="y"?(lead?`<button type="button" class="btn sm" data-lg="${esc(p.id)}">Giao việc</button>`:`<button type="button" class="btn sm" data-ln="${esc(p.id)}">Nhận bài</button>`):(k==="l"||k==="s")&&(mine||lead)?`<button type="button" class="btn sm" data-lu="${esc(p.id)}">${k==="s"?"Nộp duyệt lại":"Nộp duyệt"}</button>`:(k==="c"||k==="e")?(c&&canMove(ME,c,"dang")?`<button type="button" class="btn sm pri" data-ld="${esc(p.id)}">Duyệt</button><button type="button" class="btn sm" data-ls="${esc(p.id)}">Cần sửa</button>`:`<small class="hint">chờ ${k==="e"?"CEO":"Lead"}</small>`):k==="d"&&c&&canMove(ME,c,"xong")?`<input placeholder="Đăng xong dán link bài" data-fl="${esc(p.id)}">`:k==="p"&&lead?(+p.reach?`<small>Tiếp cận ${nf(p.reach)} · bình luận ${nf(p.bl)}</small> <button type="button" class="btn sm" data-so="${esc(p.id)}">Sửa số</button>`:`<button type="button" class="btn sm" data-so="${esc(p.id)}">Nhập số</button>`):""}</div></div>`}).join("")}</div>`}).join("")}</div>`});
CM_B.cm_fpluong=m=>{cmBFp(m);m.querySelectorAll("[data-fpo]").forEach(e=>e.onclick=()=>cmFpOpen(e.dataset.fpo));
 m.querySelectorAll("[data-lg]").forEach(b=>b.onclick=()=>cmFpGiaoM([b.dataset.lg]));m.querySelectorAll("[data-ln]").forEach(b=>b.onclick=()=>cmFpGiao([b.dataset.ln],ME.name));
 m.querySelectorAll("[data-lu]").forEach(b=>b.onclick=()=>cmFpGui(b.dataset.lu));m.querySelectorAll("[data-ld]").forEach(b=>b.onclick=()=>cmFpDuyet(b.dataset.ld));m.querySelectorAll("[data-ls]").forEach(b=>b.onclick=()=>cmFpSua(b.dataset.ls));
 m.querySelectorAll("[data-fl]").forEach(i=>i.onchange=()=>cmFpDang(i.dataset.fl,i.value.trim()));m.querySelectorAll("[data-so]").forEach(b=>b.onclick=()=>cmFpSo(b.dataset.so))};

/* Quản lý kênh */
PAGES.cm_fpkenh=cmPage(()=>cmH("Fanpage · Quản lý kênh","Các trang đang quản lý. Thêm dòng để thêm trang mới.")+cmGrid("cmpages",[{k:"ten",t:"Tên trang",w:200},{k:"link",t:"Link",w:200},{k:"loai",t:"Loại",type:"sel",opts:["Fanpage chính","Page NPP","Page sản phẩm","Group"]},{k:"qt",t:"Quản trị"},{k:"nd",t:"Phụ trách nội dung",type:"sel",opts:cmNS},{k:"fl",t:"Người theo dõi",num:1},{k:"tt",t:"Tình trạng",type:"sel",opts:["Đang hoạt động","Tạm dừng","Đóng"]},{k:"gc",t:"Ghi chú"}],cmFpPages(),
 {title:"Các trang",sum:["fl"],ro:!cmFpEd(),set:(i,k,v)=>cmFpMut("sửa trang Fanpage",f=>{if(f.pages[i])f.pages[i][k]=k==="fl"?+v||0:v}),add:()=>cmFpMut("thêm trang Fanpage",f=>f.pages.push({k:uid("pg"),ten:"Trang mới",link:"",loai:"Fanpage chính",qt:"",nd:"",fl:0,tt:"Đang hoạt động",gc:""})),del:i=>{if(confirm("Xóa trang này khỏi danh sách? Bài cũ của trang vẫn giữ."))cmFpMut("xóa trang Fanpage",f=>f.pages.splice(i,1))}}));

/* =====================================================================
   6. ORDER TỪ ADS: dùng đúng trang cũ, cột Brief gọn 2 dòng, bấm xem đủ
   ===================================================================== */
PAGES.cm_ord=m=>{PAGES.order_c(m);const tb=m.querySelector("table");if(!tb)return;const ths=[...tb.querySelectorAll("thead th, tr:first-child th")],ci=ths.findIndex(th=>/brief/i.test(th.textContent));if(ci<0)return;
 tb.querySelectorAll("tbody tr").forEach(tr=>{const td=tr.children[ci];if(!td||td.querySelector(".cm-clamp"))return;const full=td.innerHTML;td.innerHTML=`<div class="cm-clamp" title="Bấm để xem đầy đủ">${full}</div>`;td.style.minWidth="260px";
  td.querySelector(".cm-clamp").onclick=e=>{if(e.target.closest("a"))return;e.stopPropagation();const r=tr.children;$("#drawerIn").innerHTML=`<div class="cm-pkh"><div class="cm-row"><h2 style="margin:0">${esc((r[0]||{}).textContent||"Order")}</h2><span class="sp"></span><button type="button" class="btn sm" id="pkx">✕</button></div></div><h4 style="margin:4px 0">Brief / hook</h4><div class="cm-bl">${full}</div>`;$("#drawer").hidden=false;$("#pkx").onclick=closeDrawer}})};

/* ---------- kiểu chữ riêng của giao diện mới (tiền tố cm-, không đụng trang khác) ---------- */
(function(){const css=`
.cm-ph{display:flex;align-items:flex-start;gap:12px}.cm-ph>div:first-child{flex:1}.cm-phr{display:flex;gap:6px;align-items:center}
.cm-tabs{margin-bottom:10px}.cm-h3{margin:4px 0 8px;font-size:15px;font-weight:700}.cm-h3 small{font-weight:400}
.cm-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.cm-row .sp,.cm-gh .sp,.cm-tb .sp,.cm-hd .sp,.cm-ft .sp{flex:1}
.cm-krow{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px;margin-bottom:12px}.cm-krow.c5{grid-template-columns:repeat(5,minmax(0,1fr))}.cm-krow.c4{grid-template-columns:repeat(4,minmax(0,1fr))}.cm-krow.c3{grid-template-columns:repeat(3,minmax(0,1fr))}
@media(max-width:1000px){.cm-krow{grid-template-columns:repeat(4,minmax(0,1fr))!important}}
.cm-k1{background:#fff;border:1px solid var(--line,#e5e7eb);border-top:4px solid #cbd5e1;border-radius:10px;padding:7px 10px;min-width:0}.cm-k1[data-kgo]{cursor:pointer}.cm-k1[data-kgo]:hover{background:#f8fafc}
.cm-k1 small{display:block;font-size:12px;color:#667085;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cm-k1 b{display:block;font-size:18px;line-height:1.3}.cm-k1 i{display:block;font-style:normal;font-size:11.5px;color:#667085;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cm-chs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(190px,1fr);gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:12px}.cm-chs .card{padding:9px 11px;margin:0;font-size:12.5px}.cm-chs .cm-pgc{border-color:#d9c8fb}
.cm-big{font-size:18px;font-weight:700}.cm-big small{font-size:12px;font-weight:400;color:#667085}
.cm-bar{height:7px;background:#eef1f5;border-radius:6px;overflow:hidden;margin:4px 0}.cm-bar i{display:block;height:100%}
.cm-tw{overflow-x:auto;max-width:100%}.cm-tw.tall{max-height:calc(100vh - 170px);min-height:260px;overflow:auto}.cm-tw.tall thead th{position:sticky;top:0;z-index:2}
.cm-t{width:100%;border-collapse:collapse;font-size:13px}.cm-t th,.cm-t td{padding:6px 8px;border-bottom:1px solid var(--line,#eef0f3);text-align:left;vertical-align:middle}.cm-t th{font-weight:600;color:#475467;background:#f8fafc}
.cm-t .n,.cm-gt .n{text-align:right}.cm-cmp td,.cm-cmp th{white-space:nowrap}.cm-t tr.cm-sub td{background:#f8fafc;font-size:12.5px}.cm-tot th{background:#f3f6fb}
.cm-ten{display:inline-block;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.cm-gh{display:flex;gap:8px;align-items:center;margin:4px 0 8px}.cm-gh b{font-size:15px}
.cm-gt{border-collapse:collapse;table-layout:fixed;font-size:13px;background:#fff}.cm-gt th,.cm-gt td{border:1px solid var(--line,#e8ebf0);padding:4px 7px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cm-gt th{position:relative;background:#f8fafc;font-weight:600;color:#475467}.cm-gt th.cus{background:#fff8e6}.cm-gt td.cm-auto{color:#334155;background:#fafbfc}
.cm-rz{position:absolute;right:-3px;top:0;bottom:0;width:7px;cursor:col-resize;z-index:2}.cm-rz:hover{background:#c7d7fe}
.cm-ci{width:100%;border:0;background:transparent;padding:3px 0;font:inherit;min-width:0}.cm-ci.n{text-align:right}.cm-ci:focus{outline:2px solid #f0d26b;background:#fffbe6}.cm-cs{width:100%;border:0;background:transparent;font:inherit}
.cm-stp{display:inline-flex;align-items:center;gap:2px}.cm-stp button{width:22px;height:22px;border:1px solid var(--line,#d0d5dd);background:#fff;border-radius:5px;cursor:pointer;line-height:1}.cm-stp input{width:44px;text-align:center;border:1px solid var(--line,#d0d5dd);border-radius:5px;padding:2px}
.cm-gt td:has(>.cm-del){padding:0;text-align:center}.cm-del{border:0;background:none;color:#98a2b3;cursor:pointer}.cm-del:hover{color:#dc2626}
.cm-ok{color:#16a34a;font-weight:700}.cm-red{color:#dc2626;font-weight:600}
.cm-chip{display:inline-flex;gap:4px;align-items:center;border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:3px 10px;font-size:12.5px;background:#fff}.cm-chip.ok{border-color:#86efac;background:#f0fdf4}.cm-chip.bad{border-color:#fca5a5;background:#fef2f2}
.cm-note{background:#f8fafc;border:1px solid var(--line,#e5e7eb);border-radius:8px;padding:8px 12px;font-size:13px;margin-bottom:10px}
.cm-g2{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:10px}@media(max-width:820px){.cm-g2{grid-template-columns:1fr}}
.cm-ck{display:inline-flex;gap:6px;align-items:center;font-size:13px;white-space:nowrap}.cm-sub2{margin-bottom:8px}
.cm-mdl{position:fixed;inset:0;background:rgba(16,24,40,.45);z-index:80;display:flex;align-items:center;justify-content:center;padding:16px}
.cm-box{background:#fff;border-radius:12px;width:min(820px,100%);max-height:92vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.25)}.cm-box.ed{width:min(1100px,100%)}
.cm-hd{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid var(--line,#e5e7eb);font-weight:700;font-size:16px}
.cm-mb{padding:14px 18px;overflow:auto;flex:1}.cm-ft{display:flex;align-items:center;gap:8px;padding:10px 16px;border-top:1px solid var(--line,#e5e7eb)}
.cm-cfg{display:grid;grid-template-columns:1fr 1fr;min-height:0;overflow:auto}.cm-cfg .l,.cm-cfg .r{padding:12px 16px;overflow:auto;max-height:62vh}.cm-cfg .l{border-right:1px solid var(--line,#e5e7eb)}
.cm-cfg .l input#cq{width:100%;padding:7px 10px;margin-bottom:6px}.cm-cfg label{display:flex;gap:8px;align-items:center;justify-content:flex-start;text-align:left;padding:4px 0;font-size:13px;cursor:pointer}.cm-cfg label input[type=checkbox]{width:auto;flex:0 0 auto;margin:0}.cm-cfg .gh{font-weight:700;margin:10px 0 4px;font-size:13px}
.cm-it{display:flex;gap:8px;align-items:center;border:1px solid var(--line,#e5e7eb);border-radius:7px;padding:6px 10px;margin-bottom:5px;cursor:grab;font-size:13px;background:#fff}.cm-it .x{margin-left:auto;border:0;background:none;cursor:pointer;color:#98a2b3}
.cm-tg{display:flex;gap:8px;align-items:center;padding:5px 0;font-size:13px}.cm-sw{width:30px;height:17px;border-radius:9px;background:#d0d5dd;position:relative;cursor:pointer;flex-shrink:0}.cm-sw:after{content:"";position:absolute;left:2px;top:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:.15s}.cm-sw.on{background:#1f6feb}.cm-sw.on:after{left:15px}
.cm-sq{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.cm-f{display:inline-flex;flex-direction:column;font-size:12px;color:#667085;gap:2px;margin-right:12px}.cm-fs{display:flex;flex-wrap:wrap;gap:8px}
#cmcbp{position:fixed;z-index:95;background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:8px;box-shadow:0 8px 24px #0002;max-height:260px;overflow:auto;display:none;padding:4px}
#cmcbp div{padding:6px 10px;border-radius:6px;cursor:pointer;font-size:13px}#cmcbp div:hover,#cmcbp div.hi{background:#eef4ff}#cmcbp div.add{color:#1f6feb;font-weight:600;border-top:1px solid var(--line,#e5e7eb)}
tr.clk{cursor:pointer}tr.clk:hover td{background:#f6f9ff}
.cm-tb{display:flex;gap:6px;align-items:center;flex-wrap:wrap;background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:8px 10px;margin-bottom:8px}.cm-tb input{padding:5px 8px;width:240px}
.cm-ib{border:1px solid var(--line,#d0d5dd);background:#fff;border-radius:7px;min-width:34px;height:30px;padding:0 9px;cursor:pointer;font:inherit}.cm-ib.on{border-color:#1f6feb;color:#1f6feb;background:#eef4ff}.cm-rel{position:relative}
.cm-fmenu{position:absolute;right:0;top:36px;z-index:35;background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;box-shadow:0 8px 24px #0002;display:grid;grid-template-columns:190px 250px;width:440px;max-height:380px}.cm-fmenu.one{grid-template-columns:1fr;width:220px}
.cm-fmenu .fl{overflow:auto;padding:6px;border-right:1px solid var(--line,#e5e7eb)}.cm-fmenu .fl div{display:flex;gap:6px;align-items:center;padding:7px 10px;border-radius:7px;cursor:pointer;font-size:13px}.cm-fmenu .fl div span{margin-left:auto;color:#98a2b3}
.cm-fmenu .fl div.on,.cm-fmenu .fl div:hover{background:#eef4ff}.cm-fmenu .fl i{font-style:normal;background:#1f6feb;color:#fff;border-radius:8px;padding:0 6px;font-size:11px}
.cm-fmenu .fr{overflow:auto;padding:8px 10px;font-size:13px}.cm-fmenu .fr label{display:flex;gap:8px;align-items:center;justify-content:flex-start;text-align:left;padding:4px 0;cursor:pointer;white-space:nowrap}.cm-fmenu label input[type=checkbox],.cm-ck input[type=checkbox],.cm-seed input[type=checkbox]{width:auto;flex:0 0 auto;margin:0}.cm-fmenu .fr input#cmfq{width:100%;margin:4px 0}.cm-fmenu .fo{padding:6px 8px;border-radius:6px;cursor:pointer}.cm-fmenu .fo:hover{background:#f3f4f6}.cm-fmenu .fo.on{color:#1f6feb;font-weight:600}
.cm-fchip{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--line,#e5e7eb);background:#fff;border-radius:7px;padding:2px 8px;font-size:12.5px}.cm-fchip b{cursor:pointer;color:#98a2b3}
.cm-stabs{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px}.cm-stabs button{border:0;background:none;padding:6px 10px;border-radius:7px;cursor:pointer;font:inherit;color:#667085}.cm-stabs button.on{background:#eef4ff;color:#1f6feb;font-weight:600}.cm-stabs button i{font-style:normal;background:#eceff3;border-radius:8px;padding:0 6px;margin-left:4px;font-size:12px;color:#344054}
.cm-gt input[type=date]{width:100%;border:0;background:transparent;font:inherit}
.cm-pkh h2{font-size:21px;margin:6px 0}.cm-props{display:grid;grid-template-columns:170px 1fr;gap:2px 8px;font-size:13.5px;margin:6px 0 10px}.cm-props>span{color:#667085;padding:6px 4px}.cm-props>div{padding:4px}.cm-props input,.cm-props select{width:100%}
.cm-pks{border-top:1px solid var(--line,#e5e7eb);padding-top:10px}.cm-pks h4{margin:0 0 6px;font-size:14px}.cm-pks textarea{width:100%;min-height:60px}
.cm-bl{white-space:pre-line;background:#f8f9fb;border-radius:8px;padding:10px 12px;font-size:13.5px}
.cm-tag{display:inline-block;background:#eef4ff;color:#1f6feb;border-radius:10px;padding:1px 8px;margin:2px;font-size:12px}.cm-tag b{cursor:pointer}
.cm-seed{display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px dashed var(--line,#e5e7eb)}.cm-seed.ok span{text-decoration:line-through;color:#98a2b3}
.cm-pbx{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.cm-tqp .cm-krow{gap:1px;background:var(--line,#e5e7eb);border:1px solid var(--line,#e5e7eb);border-radius:8px;overflow:hidden}
.cm-tqp .cm-k1{border:0;border-top:3px solid #cbd5e1;border-radius:0;padding:8px 10px}.cm-tqp .cm-k1 small,.cm-tqp .cm-k1 i{white-space:normal;overflow:visible}.cm-tqp .cm-k1 b{font-size:18px;font-weight:600}
.cm-tqp .card{padding:12px 16px;margin-bottom:10px;box-shadow:none;border-radius:8px}.cm-tqp .cm-h3{font-size:14px;margin:0 0 8px}.cm-tqp .cm-h3 small{font-size:12px;margin-left:6px}
.cm-tqp .cm-t th{text-transform:none;letter-spacing:0;font-size:12px;padding:6px 8px;white-space:nowrap}.cm-tqp .cm-t td{padding:5px 8px;height:auto}
/* Tab Hiệu quả kênh (CEO duyệt demo 07/12): 2 nhóm ô số TikTok / Fanpage, icon nhỏ, số chưa có thì mờ */
.cm-ic{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:7px;margin-right:6px;flex:none}
.cm-ic svg{width:13px!important;height:13px!important;min-height:13px;flex:none;display:block;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.cm-hqk{display:grid;grid-template-columns:3fr 2fr;gap:10px;margin-bottom:10px}@media(max-width:1000px){.cm-hqk{grid-template-columns:1fr}}
.cm-hqb{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:10px 12px;min-width:0}
.cm-hqb h4{display:flex;align-items:center;margin:0 0 8px;font-size:12px;color:#667085;font-weight:600}.cm-hqb h4 .cm-ic{width:20px;height:20px}
.cm-hqc{display:grid;gap:8px}.cm-hqc.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.cm-hqc.c2{grid-template-columns:repeat(2,minmax(0,1fr))}
.cm-hqc>div{background:#f8f9fb;border-radius:8px;padding:8px 10px;min-width:0}.cm-hqc small{display:flex;align-items:center;font-size:12px;color:#667085;white-space:nowrap}
.cm-hqc b{display:block;font-size:20px;font-weight:650;margin-top:2px;white-space:nowrap}.cm-hqc i{display:block;font-style:normal;font-size:11.5px;color:#98a2b3}
.cm-z{color:#c0c4cc!important}.cm-hqtk td small.hint{display:inline;margin-left:6px}.cm-hqh{display:flex;align-items:center;flex-wrap:wrap}.cm-hqh .cm-ic{width:24px;height:24px}
.cm-hqbar{display:inline-block;height:6px;border-radius:3px;background:#6366f1;opacity:.75;vertical-align:middle;margin-right:6px}
.cm-hqw{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:8px;padding:6px 10px;font-size:12.5px;margin-top:8px}
.cm-hqm{margin-top:10px}.cm-hqm>div{border:1px solid var(--line,#e5e7eb);border-radius:8px;padding:8px 10px;min-width:0}.cm-hqm .hint{margin:6px 0 2px}
.cm-sxk{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px;background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:10px;margin-bottom:10px}@media(max-width:1180px){.cm-sxk{grid-template-columns:repeat(4,minmax(0,1fr))}}
.cm-sxc{background:#f8f9fb;border-radius:8px;padding:8px 10px;min-width:0}.cm-sxc.clk{cursor:pointer}.cm-sxc.clk:hover{background:#f1f3f7}.cm-sxc small{display:flex;align-items:center;font-size:12px;color:#667085;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cm-sxc b{display:flex;align-items:center;gap:6px;font-size:20px;font-weight:650;margin-top:2px;white-space:nowrap}.cm-sxc em{font-style:normal;font-size:11px;font-weight:600;border-radius:99px;padding:1px 7px}
.cm-hqc.c4{grid-template-columns:repeat(4,minmax(0,1fr))}@media(max-width:900px){.cm-hqc.c4{grid-template-columns:repeat(2,minmax(0,1fr))}}
.cm-seg{display:inline-flex;border:1px solid var(--line,#e5e7eb);border-radius:8px;overflow:hidden;background:#fff}.cm-seg button{border:0;background:none;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer;color:#475467}.cm-seg button.on{background:#eef2ff;color:#4338ca;font-weight:600}
.cm-hqwi{display:inline-block;margin:0 0 0 10px;padding:4px 10px}
.cm-lk{color:#4f46e5;font-size:13px;font-weight:600;text-decoration:none;display:inline-flex;align-items:center;padding:3px 8px;border-radius:6px;background:#eef2ff;white-space:nowrap}.cm-lk:hover{background:#e0e7ff}
.cm-tql{display:inline-block;font-size:11px;border-radius:4px;padding:0 5px;margin-right:6px;font-weight:600}.cm-tql.tt{background:#e6f7f5;color:#0f766e}.cm-tql.fb{background:#eef2ff;color:#4338ca}
.cm-calw{display:grid;grid-template-columns:1fr 250px;gap:14px}@media(max-width:900px){.cm-calw{grid-template-columns:1fr}}
.cm-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.cm-cal .h{font-weight:600;text-align:center;font-size:12px;color:#667085}
.cm-cal .d{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:7px;min-height:84px;padding:4px;font-size:11.5px;overflow:hidden}.cm-cal .d.x{background:transparent;border:0}.cm-cal .d.now{outline:2px solid #1f6feb}
.cm-pkten{width:100%;font-size:20px;font-weight:700;border:1px solid transparent;background:transparent;padding:4px 6px;margin:4px 0}.cm-pkten:hover,.cm-pkten:focus{border-color:var(--line);background:#fff}
.cm-lki{width:100%;font-size:12.5px;padding:3px 6px}.cm-lki.nol{border-color:#dc2626}.cm-lki.nol::placeholder{color:#dc2626;font-weight:600}
.cm-nol{color:#d92d20;font-weight:700}.cm-steps{display:flex;gap:4px;margin:10px 0 4px}.cm-steps div{flex:1;text-align:center;font-size:11.5px;padding:5px 2px;border-radius:6px;background:#f2f4f7;color:#667085}.cm-steps div.dn{background:#dcfce7;color:#15803d}.cm-steps div.cur{background:var(--acc,#5b4bdb);color:#fff;font-weight:700}.cm-cal .ev{display:block;border-radius:5px;padding:2px 5px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;background:#eef2f7}
.ev.cm-s-y{background:#f1f5f9}.ev.cm-s-l{background:#dbeafe}.ev.cm-s-c{background:#fef3c7}.ev.cm-s-e{background:#fde68a}.ev.cm-s-s{background:#fee2e2}.ev.cm-s-d{background:#ede9fe}.ev.cm-s-p{background:#dcfce7}
span.ev[class*="cm-s-"]{border-radius:5px;padding:2px 8px;font-size:12px;margin-right:4px}
.cm-tree{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:8px;align-self:start}
.cm-tree .pl{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:7px;cursor:pointer;font-weight:600}.cm-tree .an{display:flex;align-items:center;gap:8px;padding:5px 8px 5px 30px;border-radius:7px;cursor:pointer;font-size:13px}
.cm-calw .cm-tree .an{padding-left:8px}.cm-tree .pl:hover,.cm-tree .an:hover{background:#f3f4f6}.cm-tree .on{background:#eef4ff!important;color:#1f6feb}
.cm-tree .dot{width:10px;height:10px;border-radius:3px;flex-shrink:0}.cm-tree .n{margin-left:auto;color:#98a2b3;font-weight:400;font-size:12px}.cm-tree .addA{padding:3px 8px 8px 30px}.cm-tree .addA input{width:100%;font-size:12px}
.cm-tree .an input[type=checkbox]{width:16px!important;height:16px;min-width:16px;max-width:16px;flex:none;padding:0}
.cm-pa{display:grid;grid-template-columns:290px 1fr;gap:14px}@media(max-width:820px){.cm-pa{grid-template-columns:1fr}}
.pa-g{background:#fff;border:1px solid var(--line,#e5e7eb);border-left:5px solid var(--c);border-radius:12px;margin-bottom:12px;overflow:hidden}.pa-gh{display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 16%,#fff),#fff);border-bottom:1px solid color-mix(in srgb,var(--c) 25%,#fff)}.pa-gh b{font-size:15px;color:color-mix(in srgb,var(--c) 85%,#000)}.pa-pr{width:140px;height:7px;border-radius:5px;background:color-mix(in srgb,var(--c) 15%,#fff);overflow:hidden}.pa-pr i{display:block;height:100%;background:var(--c)}
.pa-t{width:100%;border-collapse:collapse;table-layout:fixed}.pa-t th{font-size:12px;color:#667085;font-weight:600;text-align:left;padding:6px 14px;background:color-mix(in srgb,var(--c) 5%,#fff);border-bottom:1px solid #eef0f4}.pa-t td{padding:8px 14px;border-bottom:1px solid #f1f2f5;white-space:nowrap;vertical-align:middle}.pa-t td.wrap{white-space:normal}.pa-r:hover td{background:#f8fafc}
.pa-st{border-radius:20px;padding:3px 10px;font-size:12.5px;cursor:pointer;border:1px solid #fdd9a8;background:#fff4e5;color:#b54708;font-weight:600}.pa-st.ok{background:#12b76a;border-color:#12b76a;color:#fff}.pa-st:disabled{cursor:default}.btn.pa-pg{background:#eff4ff;border-color:#c7d7fe;color:#2f54eb}.btn.pa-tt{background:#fff0f6;border-color:#fcc2d7;color:#c11574}a.pa-id{background:#f4f3ff;color:#5925dc;border-radius:20px;padding:3px 10px;font-size:12.5px;text-decoration:none}
.pa-chip{border-radius:20px;padding:6px 14px;font-size:13px;font-weight:600}.pa-chip.a{background:#f4f3ff;color:#5925dc}.pa-chip.b{background:#eff4ff;color:#2f54eb}.pa-chip.c{background:#ecfdf3;color:#067647}.pa-chip.d{background:#fff4e5;color:#b54708}.pa-ideas td{background:#fbfbfe;padding:8px 14px 12px 30px;white-space:normal}.pa-it{display:flex;align-items:center;gap:8px;border:1px solid #eceef3;background:#fff;border-radius:8px;padding:8px 10px;margin-top:6px}.pa-it.used{background:#f4f5f7}
.cm-ideas{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}.cm-ic{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:5px}.cm-ic.used{background:#f4f5f7}.cm-ic small{color:#667085}.cm-new{border-color:#1f6feb}
.cm-kb{display:grid;grid-template-columns:repeat(6,minmax(190px,1fr));gap:8px;overflow-x:auto}.cm-kb .col{background:#f4f6f9;border-radius:10px;padding:8px;min-height:120px}.cm-kb .col>b{display:block;margin-bottom:6px;font-size:13px}
.cm-kb .it2{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:8px;padding:8px;margin-bottom:6px;font-size:12.5px;display:flex;flex-direction:column;gap:4px}.cm-kb .it2 input{width:100%}
.cm-clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer;white-space:normal}
.subnav .kidh{font-size:12.5px;font-weight:700;color:inherit;opacity:.9;padding:8px 12px 2px 30px}
.subnav .mi.kid[data-p="cm_tq"],.subnav .mi.kid[data-p="win"],.subnav .mi.kid[data-p="xuongvideo"],.subnav .mi.kid[data-p="cm_ord"]{font-weight:700}
.subnav .mi.kid[data-p^="cm_fp"],.subnav .mi.kid[data-p="cm_kh"],.subnav .mi.kid[data-p="cm_dp"],.subnav .mi.kid[data-p="cm_kho"],.subnav .mi.kid[data-p="cm_cal"]{padding-left:42px}
`;const s=document.createElement("style");s.id="cmcss";s.textContent=css;document.head.appendChild(s)})();
