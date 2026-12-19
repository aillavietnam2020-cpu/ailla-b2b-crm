/* =====================================================================
   GIÁ THÀNH SẢN XUẤT (Quản trị › Tiền & chi phí › Giá thành). CEO duyệt demo 12/12/2026.
   - Cách tính của Kế toán (MISA): chi phí chung chia theo giá trị NVL trực tiếp, NVL xuất theo bình quân cuối kỳ.
   - Bảng giá thành từng tháng nằm ở D().fin.gt.thang["YYYY-MM"] (ngăn tài chính: chỉ CEO + kế toán nhận về).
     Tháng 10/2026 lấy từ Sheet kiểm tra "Giá thành T10-2026 tính từ dữ liệu web" (Kế toán đã đối chiếu).
   - Bóc tách 1 sản phẩm: BTP, Can/Chai/Túi, Tem, Vòi xịt, Màng siu (mỗi thứ một cột) → NVL trực tiếp (in đậm),
     rồi Nhân công, Khấu hao CCDC, Chi phí khác, NVL gián tiếp → Giá thành; so Kế toán (MISA), nạp file MISA để đối chiếu.
   - Cảnh báo giá vật tư: giá phiếu nhập gần nhất trên web lệch từ 3% so với giá đang dùng tính → giá thành mới từng mã
     (1 sản phẩm), so giá NPP (bảng giá) và giá gia công từng khách → lỗ / lãi mỏng / giữ giá. Hiện ở chuông
     (cảnh báo điều hành), Tổng quan công ty, Tổng quan vận hành; báo chuông + điện thoại cho Kế toán, CEO.
   Trang theo ô thời gian ở thanh trên: tháng của ngày cuối kỳ.
   ===================================================================== */
const GT={files:null,filesKy:"",fBusy:false,live:null,busy:false,at:0,err:"",sel:"",q:"",f:"",lech:false,openA:"",all:false,CW:null,sent:false};
const GT_NG=3;/* % lệch giá nhập thì báo */
const gtCan=()=>typeof SV!=="undefined"&&!!SV.me&&(SV.me.role==="CEO"||(SV.perms||[]).includes("debt.read.all"));
const gtSee=()=>typeof spcSeeCost==="function"&&spcSeeCost();
const gtStore=()=>{const d=typeof D==="function"?D():null;return d&&d.fin&&d.fin.gt||null};
const gtLatest=()=>{const s=gtStore(),k=s&&s.thang?Object.keys(s.thang).sort().pop():"";return k?s.thang[k]:null};
const gtMonth=()=>typeof PERIOD!=="undefined"&&PERIOD.to?PERIOD.to.slice(0,7):"";
const gtF=n=>Math.round(n||0).toLocaleString("vi-VN");
const gtTr=n=>((n||0)/1e6).toLocaleString("vi-VN",{maximumFractionDigits:1})+" tr";
const gtPct=(a,b)=>(a/b*100).toLocaleString("vi-VN",{maximumFractionDigits:1})+"%";
const gtSc=s=>{s=String(s||"").trim().toLocaleLowerCase("vi");return s.charAt(0).toLocaleUpperCase("vi")+s.slice(1)};
const gtKy=k=>k?k.slice(5)+"/"+k.slice(0,4):"";
const GT_VT=[["hc","BTP","#7253e0"],["vo","Can/Chai/Túi","#3fa7d6"],["tem","Tem","#2bb5a8"],["voi","Vòi xịt","#5b8def"],["mang","Màng siu","#c38be0"]];
const GT_CP=[["nc","Nhân công","#f39c4a"],["kh","Khấu hao, CCDC","#9aa0c8"],["khac","Chi phí khác","#e06a8c"],["gt","NVL gián tiếp","#5cc28d"]];
const GT_CHUA=["mang"];/* phiếu đóng gói chưa ghi màng siu */
const GT_LN={hc:"BTP",tem:"Tem",thung:"Thùng carton",voi:"Vòi xịt",mang:"Màng siu",keo:"Băng keo",vtk:"Vật tư khác"};
function gtVoName(ma){const c=ma.toUpperCase();if(c.startsWith("TUI"))return "túi";if(/TVN|TLG|THONGCONG/.test(c))return "hộp";if(/5L|10KG|3\.6|3\.8|2L|2KG|3,2|2\.1/.test(c))return "can";return "chai"}
/* Số NVL trực tiếp mỗi mã = BTP + vỏ + tem + vòi + màng (+ thùng, băng keo, vật tư khác nếu phiếu có ghi). */
const gtNvl=o=>["hc","vo","tem","thung","voi","mang","keo","vtk"].reduce((a,k)=>a+(+o[k]||0),0);

/* ---------- Số sống trên web: giá nhập gần nhất, giá NPP, giá gia công từng khách ---------- */
async function gtLoadLive(force){
  if(GT.busy||(!force&&GT.live&&Date.now()-GT.at<6e5))return;
  GT.busy=true;
  try{
    const mo=new Date(Date.now()+7*36e5).toISOString().slice(0,7);
    const [mp,pr,cl]=await Promise.all([kApi("/mh/material-prices?month="+mo),svApi("/api/prices?limit=1000").catch(()=>null),svApi("/api/customer-prices").catch(()=>[])]);
    const gia={};(mp&&mp.rows||[]).forEach(r=>{if(r.last_price>0)gia[r.item]={moi:r.last_price,ngay:r.last_date||""}});
    const ban={},ten={},nm={},byId=new Map(),put=k=>ban[k]=ban[k]||{npp:null,gc:[]};
    ((pr&&pr.products)||[]).forEach(p=>{byId.set(p.id,p);if(p.misa_code){const k=String(p.misa_code).toLowerCase();ten[k]=(ten[k]||"")+" "+p.name;if(p.active&&!nm[k])nm[k]=p.name}const np=p.eff_prices&&p.eff_prices.NPP;if(p.active&&p.misa_code&&np!=null)put(String(p.misa_code).toLowerCase()).npp=np});
    for(const c of (cl||[]).filter(c=>c.price_count>0)){
      const L=await svApi("/api/customer-prices/"+c.id).catch(()=>[]);
      (L||[]).forEach(r=>{const p=byId.get(r.product_id);if(p&&p.misa_code&&r.amount>0)put(String(p.misa_code).toLowerCase()).gc.push([c.name,r.amount])})}
    GT.live={gia,ban,ten,nm};GT.err=""}
  catch(e){GT.err=e.message||"Không tải được giá nhập"}
  GT.busy=false;GT.at=Date.now();
  const ae=document.activeElement;/* đang gõ thì không vẽ lại */
  if(typeof PAGE!=="undefined"&&(PAGE==="gt_boc"||PAGE==="exec")&&!(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)))renderMain();
  gtNotify();
}

/* ---------- Cảnh báo giá vật tư: giá phiếu nhập mới so với giá đang dùng tính giá thành ---------- */
function gtAlerts(){
  const S=gtLatest(),L=GT.live;if(!S||!L)return [];
  const byma=new Map(S.P.map(p=>[p.ma,p])),out=[];
  Object.entries(S.gia||{}).forEach(([ma,[ten,cu]])=>{
    const g=L.gia[ma];if(!g||!cu)return;const d=g.moi-cu;if(Math.abs(d)/cu*100<GT_NG)return;
    /* NVL nằm trong BTP: đổi giá 1 lít BTP theo phần NVL đó (số NVL dùng ÷ số lít BTP làm ra trong tháng) */
    const dbtp={};Object.entries(S.v1||{}).forEach(([b,l])=>l.forEach(([n,q])=>{if(n===ma&&S.lit[b])dbtp[b]=(dbtp[b]||0)+d*q/S.lit[b]}));
    const sp=[];
    S.P.forEach(p=>{let x=0;(p.lines||[]).forEach(l=>{if(l[0]===ma)x+=d*l[2];else if(dbtp[l[0]]!=null)x+=dbtp[l[0]]*l[2]});
      if(!x||!p.sl)return;const cuSp=p.tong/p.sl,ban=L.ban[p.ma.toLowerCase()]||{};
      sp.push({ma:p.ma,ten:gtSc(p.ten),d:Math.round(x/p.sl),pct:x/p.sl/cuSp*100,cu:Math.round(cuSp),npp:ban.npp||null,gc:ban.gc||[]})});
    if(!sp.length)return;
    sp.sort((a,b)=>Math.abs(b.d)-Math.abs(a.d));
    const a={ma,ten,cu,moi:g.moi,ngay:g.ngay,pct:d/cu*100,sp};
    a.lo=sp.filter(s=>gtEvalSp(s).some(e=>e.lv==="lo")).length;
    a.mong=sp.filter(s=>gtEvalSp(s).some(e=>e.lv==="mong")).length;
    a.key=ma+"@"+Math.round(g.moi);out.push(a)});
  return out.sort((a,b)=>b.lo-a.lo||Math.max(...b.sp.map(s=>Math.abs(s.pct)))-Math.max(...a.sp.map(s=>Math.abs(s.pct))));
}
const gtR100=n=>Math.ceil(n/100)*100;
function gtEvalSale(lab,gia,cu,moi){const l0=gia-cu,l1=gia-moi,keep=gtR100(moi/(1-l0/gia));
  if(l1<0)return {lv:"lo",cb:`${lab}: lỗ ${gtF(-l1)} đ`,dx:`Tăng ${lab} lên ${gtF(keep)} đ`};
  if(l1/gia<0.1)return {lv:"mong",cb:`${lab}: lãi còn ${gtPct(l1,gia)}`,dx:`Tăng ${lab} lên ${gtF(keep)} đ`};
  return {lv:"ok",cb:`${lab}: lãi ${gtPct(l0,gia)} → ${gtPct(l1,gia)}`,dx:"Giữ giá"}}
function gtEvalSp(s){const moi=s.cu+s.d,o=[];if(s.npp)o.push(gtEvalSale("NPP",s.npp,s.cu,moi));(s.gc||[]).forEach(g=>o.push(gtEvalSale("GC "+g[0],g[1],s.cu,moi)));
  if(!o.length)o.push({lv:"na",cb:"Chưa có giá bán",dx:"Nhập giá bán"});return o}
const GT_LVC={lo:"up",mong:"warnc",ok:"",na:"mu"};
function gtDetTable(a){return `<table class="gtmini gtdt"><colgroup><col style="width:34%"><col style="width:20%"><col style="width:28%"><col style="width:18%"></colgroup><tr><th>Sản phẩm</th><th>Giá thành / SP</th><th>Cảnh báo</th><th>Đề xuất</th></tr>${a.sp.map(s=>{const e=gtEvalSp(s);return `<tr><td>${esc(s.ten)}<br><small class="mu">${esc(s.ma)}</small></td><td>${gtF(s.cu)} → <b>${gtF(s.cu+s.d)}</b><br><small class="${s.d>0?"up":"dn"}">${s.d>0?"+":""}${gtF(s.d)} đ</small></td><td>${e.map(x=>`<div class="${GT_LVC[x.lv]}">${esc(x.cb)}</div>`).join("")}</td><td>${e.map(x=>`<div class="${x.lv==="ok"?"mu":""}">${esc(x.dx)}</div>`).join("")}</td></tr>`}).join("")}</table>`}
const gtPctTxt=a=>`${a.pct>0?"tăng":"giảm"} ${Math.abs(a.pct).toLocaleString("vi-VN",{maximumFractionDigits:1})}%`;
const gtAlertTxt=a=>`${a.ten} ${gtPctTxt(a)}${a.lo?` · ${a.lo} mã bán lỗ`:""}`;

/* Cảnh báo cho chuông + các trang tổng quan: mã bán lỗ thì mỗi vật tư một dòng đỏ; còn lại gộp một dòng. */
function gtExecLines(){
  if(!gtCan()||!gtLatest())return [];
  gtLoadLive();
  const A=gtAlerts().filter(a=>!gtHidden("g-"+a.key)),S=gtLatest(),out=[],src="Giá thành › Cảnh báo giá vật tư";
  A.filter(a=>a.lo).forEach(a=>out.push(["red",gtAlertTxt(a),src,"gt_boc"]));
  const r=A.filter(a=>!a.lo);
  if(r.length){const n=new Set(r.flatMap(a=>a.sp.map(s=>s.ma))).size,mg=r.reduce((x,a)=>x+a.mong,0);
    out.push([mg?"red":"amb",r.length===1?gtAlertTxt(r[0])+` · ${n} mã đổi giá thành`:`${r.length} vật tư nhập về lệch giá, ${n} mã đổi giá thành${mg?`, ${mg} mã lãi dưới 10%`:""}`,src,"gt_boc"])}
  const w=(S.warns||[]).filter((t,i)=>!gtHidden("d-"+i));
  if(w.length)out.push(["amb",`${w.length} cảnh báo dữ liệu giá thành`,"Giá thành › Cảnh báo dữ liệu","gt_boc"]);
  return out}
{const _ea=execAlerts;execAlerts=function(){const A=_ea.apply(this,arguments);try{return A.concat(gtExecLines())}catch(e){return A}}}

/* Báo chuông + điện thoại cho Kế toán trưởng, Kế toán, CEO khi có giá nhập mới lệch (mỗi giá mới báo một lần). */
/* Người nhận: CEO + danh sách Kế toán lưu ở fin.gt.nhan (CEO chốt 12/12: Kế toán trưởng, Kế toán); chưa có danh sách thì lấy phòng Kế toán. */
function gtWho(){const d=D(),s=gtStore()||{},U=(d.users||[]).filter(u=>u.active!==false),nh=Array.isArray(s.nhan)&&s.nhan.length?s.nhan:U.filter(u=>u.phongBan==="KT"||/kế toán/i.test(u.title||"")).map(u=>u.id);return [...new Set(U.filter(u=>u.role==="admin").map(u=>u.id).concat(nh))]}
function gtNotify(){
  if(GT.sent||!gtCan()||!gtLatest()||!GT.live||typeof DB==="undefined"||!ME)return;
  const s=gtStore(),sent=s.sent||{},A=gtAlerts().filter(a=>!sent[a.key]);GT.sent=true;
  if(!A.length)return;
  const lo=A.reduce((x,a)=>x+a.lo,0);
  const t=A.length===1?`⚠️ Giá thành: ${gtAlertTxt(A[0])}, ${A[0].sp.length} mã đổi giá thành`:`⚠️ Giá thành: ${A.length} vật tư nhập về lệch giá${lo?`, ${lo} mã bán lỗ`:""}. Mở Giá thành sản xuất để xem từng mã`;
  try{DB.mutate(ME.name,"cảnh báo giá thành: "+A.length+" vật tư lệch giá",dt=>{const g=dt.fin&&dt.fin.gt;if(!g)return;g.sent=g.sent||{};A.forEach(a=>g.sent[a.key]=new Date().toISOString().slice(0,10));if(typeof notifyU==="function")notifyU(dt,gtWho(),t,"page:gt_boc")})}catch(e){}
}

/* Bỏ qua: nhớ theo người (cùng chỗ với nút ⋯ của các trang tổng quan) */
const gtBqKey=id=>"gt_boc|"+id;
function gtHidden(id){const B=((typeof D==="function"&&D()||{}).boQua||{})[ME&&ME.id]||{};return !!B[gtBqKey(id)]}
function gtHide(id,t){DB.mutate(ME.name,"bỏ qua cảnh báo: "+t,dt=>{const B=dt.boQua=dt.boQua||{},u=B[ME.id]=B[ME.id]||{};u[gtBqKey(id)]={t,p:"gt_boc",ky:"",at:dt.settings.today}})}

/* ---------- Trang ---------- */
function gtCss(){if(document.getElementById("gt-css"))return;const s=document.createElement("style");s.id="gt-css";s.textContent=`
.gtp{font-size:14px;color:#1f2140}
.gtp .gtcards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:16px}
.gtp .gtmisa{display:block;font-size:11px;color:#8a90a6;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gtp .gtcard .s{font-size:12.5px;color:#6b6f95;margin-top:2px}.gtp .gtcard .v.up{color:#c0392b}.gtp .gtcard .v.dn{color:#1d7a4c}.gtp .gtcard .v.mu{color:#9a9cbc}
.gtp .gtcard{background:#fff;border-radius:14px;padding:10px 14px;box-shadow:0 2px 10px rgba(75,84,209,.06)}
.gtp .gtcard .k{display:flex;align-items:center;gap:8px;color:#5b5f88;font-size:13px}
.gtp .gtdot{width:26px;height:26px;border-radius:50%;display:inline-grid;place-items:center;color:#fff;font-size:13px;font-weight:700;flex:none}
.gtp .gtcard .v{font-size:20px;font-weight:700;margin-top:2px}
.gtp .gtbox{background:#fff;border-radius:18px;padding:16px;margin-bottom:16px;box-shadow:0 2px 10px rgba(75,84,209,.06)}
.gtp .gtbox h2{font-size:16px;margin:0 0 12px}
.gtp .gttools{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;align-items:center}
.gtp .gttools input[type=search],.gtp .gttools select{border:1px solid #dcdaf3;border-radius:12px;padding:8px 12px;font:inherit;width:260px;max-width:100%;flex:0 0 auto}
.gtp .gttools input[type=search]{width:300px}
.gtp .gtlech{display:flex;align-items:center;gap:6px;color:#4b4f7a;white-space:nowrap;width:auto;flex:0 0 auto}
.gtp .gtlech input{width:auto;margin:0}
.gtp .gtnap{margin-left:auto;display:flex;align-items:center;gap:8px}
.gtp .gtbtn{border:0;border-radius:12px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;background:linear-gradient(90deg,#4b54d1,#7253e0);color:#fff}
.gtp .gtw{max-height:calc(100vh - 150px);overflow-x:hidden;overflow-y:auto;border:1px solid #eeedf8;border-radius:12px}
.gtp .gtw table{table-layout:fixed;border-collapse:collapse}
.gtp table th,.gtp table td{padding:9px 10px;border-bottom:1px solid #eeedf8;text-align:right;white-space:nowrap}
.gtp table th{font-size:12px;color:#5b5f88;font-weight:600;background:#faf9ff}
.gtp .gtw th{position:sticky;top:0;z-index:2;box-shadow:0 1px 0 #dcdaf3;white-space:normal;overflow-wrap:anywhere;vertical-align:bottom;line-height:1.3}
.gtp .gtw td{overflow:hidden;text-overflow:ellipsis}
.gtp table th:first-child,.gtp table td:first-child,.gtp .gtw .ma{text-align:left}
.gtp .gtw .nv{font-weight:700}
.gtp .gthbar{position:sticky;bottom:0;overflow-x:scroll;overflow-y:hidden;height:16px;background:#f1effb;border-radius:0 0 12px 12px;z-index:4}.gtp .gthbar div{height:1px}
.gtp .rz{position:absolute;top:0;right:-4px;width:9px;height:100%;cursor:col-resize;z-index:3}
.gtp .rz:hover,.gtp .rz.on{background:linear-gradient(90deg,transparent 3px,#7253e0 3px,#7253e0 5px,transparent 5px)}
.gtp tr.r{cursor:pointer}.gtp tr.r:hover{background:#f7f5ff}.gtp tr.r.sel{background:#efeaff}
.gtp td.tot{font-weight:700}.gtp .cg{color:#b07a00;font-size:12px;font-style:italic}
.gtp .up{color:#c0392b;font-weight:600}.gtp .dn{color:#1d7a4c;font-weight:600}.gtp .warnc{color:#b07a00;font-weight:600}.gtp .mu{color:#8a8db0}
.gtp .gtfiles{display:flex;gap:12px;flex-wrap:wrap;align-items:stretch}
.gtp .gtfc{flex:1 1 260px;border:1px solid #e6e4f6;border-radius:14px;padding:10px 14px;display:flex;gap:12px;align-items:center;color:inherit;text-decoration:none}
.gtp a.gtfc:hover{border-color:#7253e0;background:#faf9ff}.gtp .gtfc.no{opacity:.6}
.gtp .gtfc .fi{width:38px;height:38px;border-radius:10px;display:grid;place-items:center;font-size:19px;flex:none;background:#eceafd}
.gtp .gtfc b{display:block}.gtp .gtfc small{color:#6b6f95}
.gtp .gtchot{display:flex;flex-direction:column;gap:6px;justify-content:center;align-items:flex-end;flex:none}
.gtp .gtst{padding:2px 8px;border-radius:99px;font-size:12px;font-weight:600;background:#fff1d6;color:#8a5a00}.gtp .gtst.ok{background:#e3f5e9;color:#1b7a3d}
.gtp .gtbtn.o{background:#fff;color:#4b54d1;border:1px solid #c9c6f3}
.gtp .gthist{margin-top:10px;font-size:13px;color:#4b4f7a}.gtp .gthist div{padding:3px 0;border-top:1px dashed #eceaf6}
.gtpd .gtbtn{border:1px solid #c9c6f3;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;background:#fff;color:#4b54d1;margin-left:6px}
.gtpd .why{background:#fff4f6;border-left:3px solid #c0392b;padding:8px 12px;border-radius:8px;margin-top:10px}.gtpd .why.i{background:#f2f1fd;border-left-color:#7253e0}
.gtpd{background:#fff;border-radius:14px;padding:16px}.gtpd h2{font-size:17px;margin:0 0 12px;padding-right:30px}
.gtpd .gtdet{display:grid;grid-template-columns:1.3fr 1fr;gap:16px;align-items:start}
.gtpd .gtmini td,.gtpd .gtmini th{padding:8px 10px;border-bottom:1px solid #eeedf8;text-align:right;white-space:nowrap}
.gtpd .gtmini th{font-size:12px;color:#5b5f88;font-weight:600;background:#faf9ff}
.gtpd .gtmini td:first-child,.gtpd .gtmini th:first-child{text-align:left}
.gtpd .cg{color:#b07a00;font-size:12px;font-style:italic}
.gtp .gtmini,.gtpop .gtmini{width:100%;border-collapse:collapse}.gtp .gtmini td,.gtp .gtmini th{padding:7px 8px}
.gtp .gtdt,.gtpop .gtdt{table-layout:fixed}.gtp .gtdt td,.gtp .gtdt th,.gtpop .gtdt td,.gtpop .gtdt th{white-space:normal;text-align:left;vertical-align:top;font-size:13px;padding:7px 8px;border-bottom:1px solid #eeedf8}.gtdt td div+div{margin-top:2px}
.gtpop .up{color:#c0392b;font-weight:600}.gtpop .dn{color:#1d7a4c;font-weight:600}.gtpop .warnc{color:#b07a00;font-weight:600}.gtpop .mu{color:#8a8db0}
.gtp .arow{display:flex;align-items:center;gap:10px;padding:9px 4px;border-bottom:1px solid #eeedf8}.gtp .arow:last-child{border:0}.gtp .arow .t{flex:1;min-width:0}
.gtp .arow.clk{cursor:pointer}.gtp .arow.clk:hover{background:#faf9ff}.gtp .arow .r{font-size:13px;font-weight:600;white-space:nowrap}
.gtp .adet{padding:4px 46px 10px 34px}
.gtp .ic{width:24px;height:24px;border-radius:50%;display:inline-grid;place-items:center;font-size:11px;font-weight:700;flex:none;color:#fff}.gtp .ic.u{background:#e0736a}.gtp .ic.d{background:#4fb487}.gtp .ic.w{background:#e0b84a}
.gtp .dots{border:1px solid #dfe2ea;background:#fff;color:#1f2433;border-radius:8px;padding:3px 12px;height:28px;font-size:12px;font-weight:600;line-height:1;cursor:pointer;flex:none}.gtp .dots:hover{border-color:#4b54d1;color:#4b54d1}
.gtp .more{margin-top:8px;border:0;background:none;color:#7253e0;font:inherit;font-weight:600;cursor:pointer}
.gtp .gtnote{background:#fff6d6;border:1px solid #f0dc9a;color:#7a5a00;border-radius:12px;padding:10px 14px;margin-bottom:14px}
@media (max-width:820px){.gtpd .gtdet{grid-template-columns:1fr}}`;document.head.appendChild(s)}

const GT_COLS=()=>[["Sản phẩm",200],["Mã sản phẩm",100,"ma"],...GT_VT.map(c=>[c[1],76]),["NVL trực tiếp",92,"nv"],...GT_CP.map(c=>[c[1],76]),["Giá thành",82],["Kế toán (MISA)",86],["Chênh",70]];
/* Giá MISA từng mã: file Kế toán nạp cho đúng tháng thì lấy file, chưa nạp thì lấy số trong bảng tháng */
/* 5 chỉ số giá thành cần quan tâm (CEO chọn bản mẫu 12/12, thay 11 ô theo từng khoản) */
function gtKpi(S,R,Tt){
  const sl=R.reduce((a,o)=>a+o.sl,0),M=R.filter(o=>o.misa),web=M.reduce((a,o)=>a+o.tong,0),mis=M.reduce((a,o)=>a+o.misa*o.sl,0),d=web-mis;
  const nl=M.filter(o=>Math.abs(o.tong/o.sl-o.misa)/o.misa>0.02).length;
  const k=[["Tổng giá thành tháng",gtTr(Tt.tong),gtF(sl)+" sản phẩm nhập kho"],
    ["So sổ kế toán (MISA)",M.length?(d>0?"+":"−")+gtTr(Math.abs(d)):"Chưa có",M.length?`web ${d>0?"cao":"thấp"} hơn ${Math.abs(d/mis*100).toFixed(1).replace(".",",")}% · <span class="up">${nl} mã lệch trên 2%</span>`:"Nạp file giá thành MISA để so",M.length?(d>0?"up":"dn"):"mu"]];
  const L=GT.live,B=L&&L.ban;
  if(!B)k.push(["Lãi gộp theo giá NPP","…","đang lấy giá bán","mu"]);
  else{const X=R.map(o=>{const b=B[o.ma.toLowerCase()];return b&&b.npp?{o,l:(b.npp-o.tong/o.sl)/b.npp}:null}).filter(Boolean);
    if(!X.length)k.push(["Lãi gộp theo giá NPP","Chưa có","chưa có mã nào có giá NPP","mu"]);
    else{const w=X.reduce((a,x)=>a+x.l*x.o.tong,0)/X.reduce((a,x)=>a+x.o.tong,0),mn=X.reduce((a,x)=>x.l<a.l?x:a);
      k.push(["Lãi gộp theo giá NPP",(w*100).toFixed(1).replace(".",",")+"%",`thấp nhất ${(mn.l*100).toFixed(1).replace(".",",")}%: ${esc(gtSc(mn.o.ten))}`,mn.l<0.1?"up":""])}}
  if(!L)k.push(["Giá vật tư nhập về","…","đang lấy giá nhập","mu"]);
  else{const A=gtAlerts(),n=new Set(A.flatMap(a=>a.sp.map(s=>s.ma))).size,lo=new Set(A.flatMap(a=>a.lo?a.sp.map(s=>s.ma):[])).size;
    k.push(["Giá vật tư nhập về",A.length?A.length+" vật tư lệch giá":"Không lệch",A.length?`${n} mã đổi giá thành · ${lo?`<span class="up">${lo} mã bán lỗ</span>`:"0 mã bán lỗ"}`:"giá nhập mới lệch dưới 3%",A.length?"up":"dn"])}
  const ks=Object.keys((gtStore()||{}).thang||{}).sort(),pk=ks[ks.indexOf(S.ky)-1],P=pk&&gtStore().thang[pk];
  if(!P)k.push(["So tháng trước","Chưa có","có khi web có số tháng trước","mu"]);
  else{const a=Tt.tong/sl,ps=P.P.reduce((x,o)=>x+o.sl,0),b=P.T.tong/ps,c=(a-b)/b*100;k.push(["So tháng trước (1 SP bình quân)",(c>0?"+":"")+c.toFixed(1).replace(".",",")+"%",`${gtF(b)} → ${gtF(a)} đ`,c>0?"up":"dn"])}
  return k}
/* chị Hoa 19/12/2026: nạp file tháng mới không làm mất file các tháng trước (giữ theo tháng ở dutru.gvKy) */
function gvLuuThang(du){const f=du.gvFile;if(f&&f.ky){du.gvKy=du.gvKy||{};du.gvKy[f.ky]=f}}
function gtMisa(S){const du=D().dutru||{},f=du.gvFile&&du.gvFile.ky===S.ky?du.gvFile:(du.gvKy||{})[S.ky],m={};if(f&&f.ky===S.ky)(f.rows||[]).forEach(r=>m[String(r.code).toLowerCase()]=r.dv);return {m,file:f&&f.ky===S.ky?f:null}}

function pGiaThanh(m){
  const T="Giá thành sản xuất";
  if(!gtSee()){
    m.innerHTML=H(T)+(gtCan()&&typeof ADMIN_URL!=="undefined"&&ADMIN_URL?`<div class="note">Giá thành có số giá vốn nên chỉ xem ở trang quản trị. <a href="${esc(ADMIN_URL)}/hub/#go=gt_boc" target="_blank" rel="noopener">Mở trang quản trị →</a></div>`:`<div class="note amb">Trang này có giá vốn nên chỉ CEO và kế toán xem.</div>`);return}
  gtCss();gtLoadLive();
  const store=gtStore(),mo=gtMonth(),S=store&&store.thang&&store.thang[mo];
  if(!S){const ks=store&&store.thang?Object.keys(store.thang).sort():[];
    m.innerHTML=H(T)+`<div class="gtp"><div class="gtnote">Tháng ${esc(gtKy(mo))} chưa có bảng giá thành.${ks.length?` Tháng đã có: ${ks.map(gtKy).join(", ")}. Chọn tháng ở ô thời gian trên cùng để xem.`:""}</div>${gtAlertBoxes()}</div>`;
    gtWire(m,null);return}
  const R=S.P.map(o=>Object.assign({},o,{ten:gtSc(o.ten),nvl:gtNvl(o)})),MI_=gtMisa(S);
  R.forEach(o=>{const v=MI_.m[o.ma.toLowerCase()];if(v!=null)o.misa=v});
  const Tt=Object.assign({},S.T);Tt.nvl=gtNvl(Tt);
  if(GT.sel&&!R.some(o=>o.ma===GT.sel))GT.sel="";
  const COLS=GT_COLS();if(!GT.CW||GT.CW.length!==COLS.length)GT.CW=COLS.map(c=>c[1]);
  const cards=gtKpi(S,R,Tt).map(([l,v,sub,cl])=>`<div class="gtcard"><div class="k">${esc(l)}</div><div class="v${cl?" "+cl:""}">${v}</div><div class="s">${sub}</div></div>`).join("");
  const n1=R.filter(o=>o.g===1).length,n2=R.length-n1;
  m.innerHTML=H(T)+`<div class="gtp">
    <div class="gtcards">${cards}</div>
    ${gtFileBox(S)}
    <div class="gtbox"><h2>Giá thành 1 sản phẩm · tháng ${esc(gtKy(S.ky))}</h2>
      <div class="gttools"><input type="search" id="gt-q" placeholder="Tìm mã hoặc tên sản phẩm" value="${esc(GT.q)}">
        <label class="gtlech"><input type="checkbox" id="gt-lech"${GT.lech?" checked":""}> Chỉ mã lệch MISA trên 2%</label>
        <select id="gt-f"><option value="">Tất cả ${R.length} mã</option><option value="2"${GT.f==="2"?" selected":""}>Đóng gói ở giai đoạn 2 (${n2} mã)</option><option value="1"${GT.f==="1"?" selected":""}>Làm ở giai đoạn 1 (${n1} mã)</option></select>
        <span class="gtnap">${MI_.file?`<span class="hint">Đã nạp: file MISA tháng ${esc(gtKy(MI_.file.ky))} · ${esc(MI_.file.by||"")} </span>`:""}<button type="button" class="gtbtn" id="gt-nap">Nạp file giá thành MISA</button><input type="file" id="gt-file" accept=".xlsx,.xls" hidden></span></div>
      <div class="gtw" id="gt-w"><table id="gt-tb"></table></div><div class="gthbar" id="gt-hb"><div></div></div></div>
    ${gtAlertBoxes(S)}</div>`;
  GT.S=S;gtTable(m,R,COLS);gtWire(m,S);
}
function gtTable(m,R,COLS){
  const tb=m.querySelector("#gt-tb");if(!tb)return;const CW=GT.CW,kd=x=>String(x||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d"),q=kd(GT.q).trim();/* tìm không cần dấu, khớp cả mã vật tư, BTP dùng (vd "bot" ra tẩy vạn năng dùng BOTTAYVANNANG) */
  const cell=(o,k)=>GT_CHUA.includes(k)&&!o[k]?'<span class="cg">chưa ghi</span>':gtF(o[k]/o.sl);
  const L=R.filter(o=>(!GT.f||String(o.g)===GT.f)&&(!GT.lech||(o.misa&&Math.abs(o.tong/o.sl-o.misa)/o.misa>0.02))&&(!q||kd(o.ma+" "+o.ten+" "+((GT.live&&GT.live.ten&&GT.live.ten[String(o.ma).toLowerCase()])||"")+" "+(o.lines||[]).map(l=>l[0]).join(" ")).includes(q)));
  tb.innerHTML=`<colgroup>${CW.map(w=>`<col style="width:${w}px">`).join("")}</colgroup><tr>${COLS.map((c,i)=>`<th class="${c[2]||""}" style="position:sticky">${c[0]}<span class="rz" data-i="${i}"></span></th>`).join("")}</tr>`+
    L.map(o=>{const ch=o.misa?o.tong/o.sl-o.misa:null;return `<tr class="r${o.ma===GT.sel?" sel":""}" data-m="${esc(o.ma)}">${(()=>{/* CEO 13/12: tên theo bảng giá web, tên trên phiếu MISA khác thì ghi nhỏ bên dưới */const w=GT.live&&GT.live.nm&&GT.live.nm[String(o.ma).toLowerCase()],kd=x=>String(x||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/\s+/g," ").trim();
      return w&&kd(w)!==kd(o.ten)?`<td title="${esc(w)} · trên phiếu MISA: ${esc(o.ten)}"><b>${esc(w)}</b><small class="gtmisa">MISA: ${esc(o.ten)}</small></td>`:`<td title="${esc(o.ten)}"><b>${esc(o.ten)}</b></td>`})()}<td class="ma" title="${esc(o.ma)}">${esc(o.ma)}</td>${GT_VT.map(c=>`<td>${cell(o,c[0])}</td>`).join("")}<td class="nv">${gtF(o.nvl/o.sl)}</td>${GT_CP.map(c=>`<td>${cell(o,c[0])}</td>`).join("")}<td class="tot">${gtF(o.tong/o.sl)}</td><td>${o.misa?gtF(o.misa):"—"}</td><td class="${ch>0?"up":"dn"}">${ch==null?"":(ch>0?"+":"")+gtF(ch)}</td></tr>`}).join("");
  tb.style.width=CW.reduce((a,b)=>a+b,0)+"px";
  tb.querySelectorAll("tr.r").forEach(x=>x.onclick=()=>{GT.sel=x.dataset.m;tb.querySelectorAll("tr.r.sel").forEach(y=>y.classList.remove("sel"));x.classList.add("sel");gtDetail(R)});
  tb.querySelectorAll(".rz").forEach(z=>z.onmousedown=e=>{e.preventDefault();e.stopPropagation();const i=+z.dataset.i,x0=e.clientX,w0=CW[i],col=tb.querySelectorAll("col")[i];z.classList.add("on");
    const mv=ev=>{CW[i]=Math.max(50,w0+ev.clientX-x0);col.style.width=CW[i]+"px";tb.style.width=CW.reduce((a,b)=>a+b,0)+"px";gtSync(m)};
    const up=()=>{z.classList.remove("on");removeEventListener("mousemove",mv);removeEventListener("mouseup",up)};
    addEventListener("mousemove",mv);addEventListener("mouseup",up)});
  gtSync(m)}
function gtSync(m){const w=m.querySelector("#gt-w"),b=m.querySelector("#gt-hb");if(!w||!b)return;b.firstChild.style.width=(w.scrollWidth+b.clientWidth-w.clientWidth)+"px";b.scrollLeft=w.scrollLeft}
function gtDetail(R){
  const o=R.find(x=>x.ma===GT.sel);if(!o)return;const p=1/o.sl;
  openPop(`<div class="gtpop gtpd"><h2>${esc(o.ten)} <small class="mu">${esc(o.ma)}</small> – giá 1 sản phẩm ${gtF(o.tong*p)} đ</h2><div class="gtdet"><div>
    <div style="overflow:auto"><table class="gtmini"><tr><th>Vật tư theo phiếu</th><th>Mục</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th><th>1 sản phẩm</th></tr>${(o.lines||[]).map(l=>`<tr><td>${esc(l[0])}</td><td style="text-align:left">${l[1]==="vo"?"Vỏ "+gtVoName(l[0]):esc(GT_LN[l[1]]||l[1])}</td><td>${(+l[2]).toLocaleString("vi-VN")}</td><td>${gtF(l[3])}</td><td>${gtF(l[4])}</td><td>${gtF(l[4]*p)}</td></tr>`).join("")}
    ${o.td?`<tr><td colspan="6" style="text-align:left;color:#5b5f88">Trong BTP có ${gtF(o.td)} đ bán thành phẩm lấy từ tồn đầu tháng</td></tr>`:""}</table></div></div>
    <div><table class="gtmini"><tr><th>Khoản</th><th>1 sản phẩm</th></tr>${[...GT_VT.map(c=>[c[1],o[c[0]],c[0]]),["<b>NVL trực tiếp</b>",o.nvl],...GT_CP.map(c=>[c[1],o[c[0]],c[0]]),["<b>Giá thành</b>",o.tong],["Kế toán (MISA)",o.misa?o.misa*o.sl:null]]
      .map(([l,v,k])=>`<tr><td style="text-align:left">${l.startsWith("<b>")?l:esc(l)}</td>${GT_CHUA.includes(k)&&!v?'<td><span class="cg">chưa ghi trong phiếu</span></td>':`<td>${v==null?"—":l.startsWith("<b>")?"<b>"+gtF(v*p)+"</b>":gtF(v*p)}</td>`}</tr>`).join("")}</table></div></div>${gtDetMisa(o)}</div>`);
  const gb=document.getElementById("gt-giao");if(gb)gb.onclick=()=>{closePop();if(typeof ccGive==="function")ccGive({k:"gt-misa-"+o.ma,t:`Kiểm giá thành ${o.ten} (${o.ma}) lệch MISA`,s:`Web ${gtF(o.tong/o.sl)} đ, MISA ${gtF(o.misa)} đ / 1 SP`,de:"kiểm giá thành lệch MISA",who:/kế toán/i})}}
function gtDetMisa(o){
  if(!o.misa)return "";const c=o.tong/o.sl-o.misa,p=c/o.misa*100;if(Math.abs(p)<=2)return `<div class="why i">Khớp MISA (chênh ${gtF(c)} đ / 1 SP).</div>`;
  const W=gtWhy(o,GT.S||{});
  return `<div class="why${W.length?"":" i"}"><b class="${c>0?"up":"dn"}">Web ${c>0?"cao":"thấp"} hơn MISA ${gtF(Math.abs(c))} đ / 1 SP (${c>0?"+":""}${p.toFixed(1).replace(".",",")}%)</b>, cả tháng ${gtF(Math.abs(c*o.sl))} đ.
    ${W.length?W.map(w=>`<div>Lý do đã biết: ${esc(w)}</div>`).join(""):`<div>Chưa rõ lý do. File MISA chỉ có tổng 1 sản phẩm, chưa tách theo mục, nên chưa chỉ ra lệch ở BTP, vỏ hay chi phí chung. <button type="button" class="gtbtn o" id="gt-giao" style="padding:4px 10px">Giao Kế toán kiểm</button></div>`}</div>`}

function gtAlertRows(){
  const S=gtLatest(),A=gtAlerts();
  const PA=A.map(a=>({id:"g-"+a.key,up:a.pct>0,t:`<b>${esc(a.ten)}</b> ${gtPctTxt(a)}${a.lo?` · <span class="up"><b>${a.lo} mã bán lỗ</b></span>`:""}`,txt:gtAlertTxt(a),r:`${a.sp.length} mã ${a.pct>0?"tăng":"giảm"} giá thành`,a}));
  const W=((S&&S.warns)||[]).map((t,i)=>({id:"d-"+i,warn:1,t:esc(t),txt:t}));
  return {PA:PA.filter(x=>!gtHidden(x.id)),W:W.filter(x=>!gtHidden(x.id))}}
function gtARow(x){const op=x.a&&GT.openA===x.id;return `<div class="arow${x.a?" clk":""}" data-gta="${esc(x.id)}"><span class="ic ${x.warn?"w":x.up?"u":"d"}">${x.warn?"!":x.up?"▲":"▼"}</span><span class="t">${x.t}</span>${x.r?`<span class="r ${x.up?"up":"dn"}">${x.r} ${op?"▴":"▾"}</span>`:""}<button type="button" class="dots" title="Xem" data-gtd="${esc(x.id)}">Xem</button></div>${op?`<div class="adet">${gtDetTable(x.a)}</div>`:""}`}
function gtAlertBoxes(){
  const {PA,W}=gtAlertRows(),n=GT.all?PA.length:6;
  const body=!GT.live?`<p class="hint">${GT.err?esc(GT.err):"Đang lấy giá nhập mới nhất…"}</p>`:PA.length?PA.slice(0,n).map(gtARow).join("")+(PA.length>6?`<button type="button" class="more" id="gt-more">${GT.all?"Thu gọn":"Xem thêm "+(PA.length-6)+" cảnh báo"}</button>`:""):`<p class="hint">Không có vật tư nào nhập về lệch giá từ ${GT_NG}%.</p>`;
  return `<div class="gtbox"><h2>Cảnh báo giá vật tư nhập về</h2>${body}</div>`+(W.length?`<div class="gtbox"><h2>Cảnh báo dữ liệu giá thành</h2>${W.map(gtARow).join("")}</div>`:"")}
function gtWire(m,S){
  const $m=s=>m.querySelector(s);
  if($m("#gt-chot"))$m("#gt-chot").onclick=()=>gtChot(S);
  if($m("#gt-q"))$m("#gt-q").oninput=e=>{GT.q=e.target.value;const p=e.target.selectionStart;renderMain();const q=document.getElementById("gt-q");if(q){q.focus();q.setSelectionRange(p,p)}};
  if($m("#gt-lech"))$m("#gt-lech").onchange=e=>{GT.lech=e.target.checked;renderMain()};
  if($m("#gt-f"))$m("#gt-f").onchange=e=>{GT.f=e.target.value;renderMain()};
  const w=$m("#gt-w"),hb=$m("#gt-hb");
  if(w&&hb){hb.onscroll=()=>{w.scrollLeft=hb.scrollLeft};w.addEventListener("wheel",e=>{if(e.deltaX||e.shiftKey){w.scrollLeft+=e.deltaX||e.deltaY;hb.scrollLeft=w.scrollLeft;e.preventDefault()}},{passive:false});
    if(window.ResizeObserver)new ResizeObserver(()=>gtSync(m)).observe($m("#gt-tb"));if(document.fonts)document.fonts.ready.then(()=>gtSync(m))}
  if($m("#gt-nap")){const fi=$m("#gt-file");$m("#gt-nap").onclick=()=>fi.click();fi.onchange=()=>{if(fi.files[0])gtImport(fi.files[0],S)}}
  if($m("#gt-more"))$m("#gt-more").onclick=()=>{GT.all=!GT.all;renderMain()};
  m.querySelectorAll(".arow.clk").forEach(r=>r.onclick=e=>{if(e.target.closest(".dots"))return;GT.openA=GT.openA===r.dataset.gta?"":r.dataset.gta;renderMain()});
  m.querySelectorAll("[data-gtd]").forEach(b=>b.onclick=e=>{e.stopPropagation();gtMenu(b)})}
function gtFind(id){const {PA,W}=gtAlertRows();return PA.concat(W).find(x=>x.id===id)}
/* CEO 14/12: bấm "Xem" ra cửa sổ chi tiết ngay; cuối cửa sổ có Bỏ qua · Giao việc (dòng này đang ở đúng trang xử lý nên không cần Xem chi tiết sang trang khác) */
function gtMenu(btn){
  const x=gtFind(btn.dataset.gtd);if(!x)return;const a=x.a;
  openPop((a?`<div class="gtpop"><h2 style="margin:0 0 4px">${esc(a.ten)} <small class="mu">${esc(a.ma)}</small></h2><p>Phiếu nhập ${a.ngay?esc(a.ngay.slice(8,10)+"/"+a.ngay.slice(5,7)):""}: ${gtF(a.cu)} → ${gtF(a.moi)} đ (<b class="${a.pct>0?"up":"dn"}">${a.pct>0?"+":""}${a.pct.toLocaleString("vi-VN",{maximumFractionDigits:1})}%</b>)</p>${gtDetTable(a)}</div>`:`<h2 style="margin:0 0 8px">Cảnh báo dữ liệu giá thành</h2><p>${x.t}</p>`)
    +`<div class="acts bq-acts"><button type="button" class="btn" id="gt-pb">Bỏ qua</button><button type="button" class="btn pri" id="gt-pg">Giao việc</button></div>`);
  document.getElementById("gt-pb").onclick=()=>{closePop(true);gtHide(x.id,x.txt);renderMain()};
  document.getElementById("gt-pg").onclick=()=>{closePop(true);if(typeof ccGive==="function")ccGive({k:"gt-"+x.id,t:x.txt,skip:()=>{gtHide(x.id,x.txt);renderMain()},s:a?`${a.sp.length} mã ${a.pct>0?"tăng":"giảm"} giá thành`:"",de:a?(a.lo?"xem lại giá bán các mã bán lỗ":"kiểm tra giá nhập, cập nhật giá thành"):"sửa dữ liệu giá thành",who:/kế toán/i})}}
function gtImport(file,S){
  if(typeof XLSX==="undefined"||typeof dzParseGiaThanh!=="function"){toast("Chưa tải được bộ đọc Excel, thử lại sau");return}
  const rd=new FileReader();rd.onload=async()=>{try{
    const wb=XLSX.read(rd.result,{type:"array"}),aoa=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:""}),r=dzParseGiaThanh(aoa);
    if(r.err||!r.rows.length){toast(r.err||"Không đọc được dòng giá thành nào");return}
    if(!r.ky&&S)r.ky=S.ky;
    if(S&&r.ky!==S.ky&&!confirm(`File là giá thành tháng ${gtKy(r.ky)}, trang đang xem tháng ${gtKy(S.ky)}. Vẫn nạp?`))return;
    /* Dùng chung chỗ lưu với Dự trù giá bán (một file MISA cho cả hai trang) */
    DB.mutate(ME.name,"nạp bảng giá thành MISA tháng "+gtKy(r.ky),d=>{d.dutru=d.dutru||{};gvLuuThang(d.dutru);d.dutru.gvFile={ky:r.ky,rows:r.rows,by:ME&&ME.name||"",at:new Date().toLocaleString("vi-VN")}});
    toast("Đã nạp "+r.rows.length+" mã giá thành MISA");renderMain();
    gtUp({ky:r.ky,loai:"goc",name:file.name,mime:file.type||"application/octet-stream",data:await bcB64(file)},"File MISA")}catch(e){toast("Không đọc được file: "+e.message)}};
  rd.readAsArrayBuffer(file)}

/* ---------- File giá thành tháng lưu Drive (CEO duyệt bản mẫu 12/12) ----------
   Dùng cầu nối lưu file báo cáo (bcfile.js, routes/baocaoFile.ts), kenh "gt":
   Drive "Báo cáo kênh (web ABOS)" › tháng › "Giá thành sản xuất" › "1. File gốc" (file MISA) | "2. File tính toán" (file web lập khi bấm Chốt). */
const GT_NHOM="Giá thành sản xuất";
function gtFilesLoad(ky,force){
  if(GT.fBusy||(!force&&GT.filesKy===ky&&GT.files))return;GT.fBusy=true;GT.filesKy=ky;
  svApi("/api/hub/bc-file?kenh=gt&ky="+ky).then(r=>{GT.files=r.files||[];GT.ready=!!r.ready}).catch(()=>{GT.files=[]}).finally(()=>{GT.fBusy=false;if(PAGE==="gt_boc"&&!gtTyping())renderMain()})}
const gtTyping=()=>{const a=document.activeElement;return !!a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=="checkbox"&&a.type!=="file"};
const gtAt=a=>{const d=new Date(new Date(a).getTime()+7*3600e3).toISOString();return d.slice(8,10)+"/"+d.slice(5,7)+" "+d.slice(11,16)};
async function gtUp(meta,lbl){
  try{await svApi("/api/hub/bc-file",{method:"POST",body:JSON.stringify(Object.assign({kenh:"gt",nhom:GT_NHOM},meta))});toast("Đã lưu "+lbl+" lên Drive");GT.files=null;gtFilesLoad(meta.ky,true);return true}
  catch(e){toast(lbl+": "+e.message);return false}}
function gtFileBox(S){
  gtFilesLoad(S.ky);const F=(GT.files||[]).filter(f=>f.ky===S.ky).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const g=F.find(f=>f.loai==="goc"),t=F.find(f=>f.loai==="tinh");
  const card=(f,ic,ten,no)=>f?`<a class="gtfc" href="${esc(f.url)}" target="_blank" rel="noopener"><span class="fi">${ic}</span><span><b>${ten}</b><small>${esc(f.name)} · ${esc(f.vai||"")} · ${gtAt(f.at)}</small></span></a>`:`<div class="gtfc no"><span class="fi">${ic}</span><span><b>${ten}</b><small>${no}</small></span></div>`;
  const fold=(t||g||{}).folderUrl;
  return `<div class="gtbox"><h2>File giá thành tháng ${esc(gtKy(S.ky))}</h2>
    <div class="gtfiles">${card(g,"📁","File MISA (file gốc)","Chưa nạp. Bấm Nạp file giá thành MISA ở bảng dưới")}${card(t,"📊","File tính toán của web","Chưa chốt. Bấm Chốt để web lập file và lưu lên Drive")}
      <div class="gtchot"><span class="gtst${t?" ok":""}">${t?"Đã chốt "+gtAt(t.at)+" · "+esc(t.vai||""):"Chưa chốt tháng này"}</span>${(()=>{const low=x=>String(x).toLowerCase(),SK=D().skus||[],P=S.P.filter(p=>p.sl>0&&p.tong>0),n=P.filter(p=>{const k=SK.find(x=>low(x.ma)===low(p.ma));return k&&k.giaVon&&+k.giaVon[S.ky]===Math.round(p.tong/p.sl)}).length;return `<span class="gtst${n===P.length?" ok":""}">Giá vốn đã nhận ${n}/${P.length} mã</span>`})()}<button type="button" class="gtbtn${t?" o":""}" id="gt-chot"${GT.files?"":" disabled"}>${t?"Chốt lại giá thành tháng":"Chốt giá thành tháng"}</button></div></div>
    <div class="hint" style="margin-top:8px">Lưu ở Drive: Báo cáo kênh (web ABOS) › ${esc(S.ky)} › ${GT_NHOM} › 1. File gốc | 2. File tính toán${fold?` · <a href="${esc(fold)}" target="_blank" rel="noopener">mở thư mục</a>`:""} · chỉ CEO và Kế toán xem được</div>
    ${F.length?`<div class="gthist">${F.slice(0,6).map(f=>`<div>${gtAt(f.at)} · ${esc(f.vai||"Kế toán")} · ${f.loai==="tinh"?"chốt, lưu File tính toán (bản cũ vẫn giữ trên Drive)":"nạp File MISA"}</div>`).join("")}</div>`:""}</div>`}
async function gtChot(S){
  if(typeof XLSX==="undefined"){toast("Chưa tải được bộ ghi Excel, thử lại sau");return}
  const b=document.getElementById("gt-chot");if(b){b.disabled=true;b.textContent="Đang lập file…"}
  try{const name=`Gia thanh ${gtKy(S.ky).replace("/","-")} - web ABOS (${bcStamp()}).xlsx`;
    if(!await gtUp({ky:S.ky,loai:"tinh",name,mime:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",data:gtBook(S)},"File tính toán"))return;
    if(b)b.textContent="Đang đưa vào giá vốn…";const g=await gtGvGhi(S);if(g)toast(`Đã đưa giá vốn ${gtKy(S.ky)} vào ${g.n} mã (${g.doi} mã đổi giá)`);
    if(b)b.textContent="Đang tính lại các kênh…";await gtGvKenh(S.ky)}
  finally{if(b)b.disabled=false;renderMain()}}
/* CEO 13/12: giá vốn = giá thành web. Chốt giá thành tháng thì ghi giá 1 SP từng mã vào Giá vốn SKU tháng đó (có lịch sử giá cũ → mới);
   tháng sau chưa chốt thì mọi kênh tự tạm dùng giá tháng gần nhất (ttMakeCostOf lấy tháng gần nhất không sau tháng báo cáo). */
async function gtGvGhi(S){const ky=S.ky,low=s=>String(s).toLowerCase(),SK=D().skus||[];
  const W=S.P.filter(p=>p.sl>0&&p.tong>0).map(p=>{const s=SK.find(x=>low(x.ma)===low(p.ma)),o=s&&s.giaVon&&+s.giaVon[ky]>0?Math.round(+s.giaVon[ky]):null;return {ma:p.ma,ten:p.ten,v:Math.round(p.tong/p.sl),old:o}});
  const C=W.filter(w=>w.old!==w.v);if(!C.length)return {n:W.length,doi:0};
  try{for(const w of C)await svApi("/api/hub/sanpham/cost-log",{method:"POST",body:JSON.stringify({code:w.ma,ky,old:w.old,new:w.v})})}
  catch(e){toast("Chưa đưa vào giá vốn vì không ghi được lịch sử giá: "+e.message);return null}
  await DB.mutate(ME.name,"giá vốn tháng "+gtKy(ky)+" = giá thành web",dt=>{dt.skus=dt.skus||[];C.forEach(w=>{let s=dt.skus.find(x=>low(x.ma)===low(w.ma));
    if(!s){s={ma:w.ma,ten:w.ten,k:typeof guessSku==="function"?guessSku(w.ten)||"KHAC":"KHAC",qc:"",giaVon:{},giaBan:0,active:true};dt.skus.push(s)}s.giaVon=s.giaVon||{};s.giaVon[ky]=w.v})});
  return {n:W.length,doi:C.length}}
/* Báo cáo TikTok, Shopee đã lưu từ tháng chốt trở đi: tính lại giá vốn theo giá mới rồi lưu (Facebook, Kênh phân phối, OEM tự nhân theo giá nên không cần). */
async function gtGvKenh(ky){const now=iso(new Date()).slice(0,7),ks=[];for(let m=ky;m<=now;m=plYmAdd(m,1))ks.push(m);const out=[];
  try{if(typeof tsbGvAuto==="function"){const r=await tsbGvAuto(ks);if(r.n)out.push(`TikTok ${r.n} tháng`);if(r.bo.length)toast("TikTok chưa tính lại: "+r.bo.join("; "))}}catch(e){toast("TikTok: "+e.message)}
  try{if(typeof speGvAuto==="function"){const r=await speGvAuto(ks);if(r.n)out.push(`Shopee ${r.n} shop-tháng`);if(r.bo.length)toast("Shopee chưa tính lại: "+r.bo.join("; "))}}catch(e){toast("Shopee: "+e.message)}
  if(typeof dtLoadRows==="function")try{dtLoadRows(true)}catch(e){}
  if(out.length)toast("Đã tính lại giá vốn "+out.join(", "))}
/* Lý do đã biết: dòng lưu ý có nhắc mã, hoặc phần trước dấu ":" có một cụm mà mọi chữ đều nằm trong tên sản phẩm (vd "tẩy lồng túi" ~ "Tẩy lồng giặt túi Ailla") */
function gtWhy(o,S){const n=o.ten.toLowerCase(),m=o.ma.toLowerCase(),nw=new Set(n.split(/\s+/));return (S.warns||[]).filter(w=>{const t=w.toLowerCase();if(t.includes(m))return true;const h=t.split(":");return h.length>1&&h[0].split(",").some(x=>{const ws=x.trim().split(/\s+/).filter(Boolean);return ws.length>=3&&ws.every(y=>nw.has(y))})})}
function gtBook(S){
  const MI_=gtMisa(S),R=S.P.map(o=>Object.assign({},o,{nvl:gtNvl(o),misa:(MI_.m[o.ma.toLowerCase()]!=null?MI_.m[o.ma.toLowerCase()]:o.misa)}));
  const TN=R.reduce((a,o)=>a+o.nvl,0),r0=x=>Math.round(x),pc=o=>o.misa?Math.round((o.tong/o.sl-o.misa)/o.misa*1000)/10:"";
  const wb=XLSX.utils.book_new(),sh=(aoa,w)=>{const s=XLSX.utils.aoa_to_sheet(aoa);if(w)s["!cols"]=w.map(x=>({wch:x}));return s};
  const VT=GT_VT.map(c=>c[0]),CP=GT_CP.map(c=>c[0]);
  XLSX.utils.book_append_sheet(wb,sh([["Mã","Tên","Giai đoạn","Số lượng",...GT_VT.map(c=>c[1]),"NVL trực tiếp",...GT_CP.map(c=>c[1]),"Tổng","Giá 1 SP","MISA 1 SP","Chênh %"],
    ...R.map(o=>[o.ma,o.ten,o.g,o.sl,...VT.map(k=>o[k]||0),o.nvl,...CP.map(k=>o[k]||0),o.tong,r0(o.tong/o.sl),o.misa||"",pc(o)]),
    ["","CỘNG","","",...VT.map(k=>S.T[k]||0),TN,...CP.map(k=>S.T[k]||0),S.T.tong,"","",""]],[22,40,9,10,12,13,11,10,10,14,12,12,12,12,14,11,11,9]),"Tong hop");
  XLSX.utils.book_append_sheet(wb,sh([["Mã SP","Tên SP","Mã vật tư","Mục","Số lượng","Đơn giá","Thành tiền","Phiếu gốc"],...R.flatMap(o=>(o.lines||[]).map(l=>[o.ma,o.ten,l[0],l[1]==="vo"?"Vỏ "+gtVoName(l[0]):(GT_LN[l[1]]||l[1]),l[2],l[3],l[4],""]))],[22,40,22,14,10,10,13,14]),"Chi tiet tung ma");
  XLSX.utils.book_append_sheet(wb,sh([["Mã vật tư","Tên","Giá bình quân cuối kỳ"],...Object.entries(S.gia||{}).map(([k,v])=>[k,v[0],v[1]])],[22,36,18]),"Don gia vat tu");
  XLSX.utils.book_append_sheet(wb,sh([["Mã BTP","Số lít mẻ","Hóa chất","Lượng dùng"],...Object.entries(S.v1||{}).flatMap(([b,a])=>a.map((x,i)=>[i?"":b,i?"":((S.lit||{})[b]||""),x[0],x[1]]))],[22,10,22,12]),"Cong thuc BTP");
  XLSX.utils.book_append_sheet(wb,sh([["Mã","Tên","Giá trị NVL","Tỷ lệ %",...GT_CP.map(c=>c[1])],["","TỔNG CẦN CHIA",TN,100,...CP.map(k=>S.T[k]||0)],...R.map(o=>[o.ma,o.ten,o.nvl,Math.round(o.nvl/TN*10000)/100,...CP.map(k=>o[k]||0)])],[22,40,14,9,12,12,12,12]),"Chia chi phi chung");
  XLSX.utils.book_append_sheet(wb,sh([["Mã","Tên","Số lượng","Web 1 SP","MISA 1 SP","Chênh 1 SP","Chênh %","Tiền chênh cả tháng","Lý do"],...R.filter(o=>o.misa&&Math.abs(o.tong/o.sl-o.misa)/o.misa>0.02).sort((a,b)=>Math.abs((b.tong/b.sl-b.misa)*b.sl)-Math.abs((a.tong/a.sl-a.misa)*a.sl)).map(o=>[o.ma,o.ten,o.sl,r0(o.tong/o.sl),o.misa,r0(o.tong/o.sl-o.misa),pc(o),r0((o.tong/o.sl-o.misa)*o.sl),gtWhy(o,S).join("; ")||"Chưa rõ, Kế toán kiểm"])],[22,40,10,11,11,11,9,16,60]),"Doi chieu MISA");
  XLSX.utils.book_append_sheet(wb,sh([["Cách tính giá thành tháng "+gtKy(S.ky)],
    ["1. NVL trực tiếp = BTP + can/chai/túi + tem + vòi xịt + màng siu, theo phiếu đóng gói, nhân giá bình quân cuối kỳ (trang Don gia vat tu)."],
    ["2. BTP tính theo công thức mẻ (trang Cong thuc BTP)."],
    ["3. Nhân công, khấu hao CCDC, chi phí khác, NVL gián tiếp chia cho từng mã theo tỷ lệ giá trị NVL trực tiếp, cách của Kế toán (MISA)."],
    ["4. Giá 1 SP = tổng ÷ số lượng nhập kho. Lệch MISA trên 2% ghi ở trang Doi chieu MISA."],
    ...(S.warns||[]).map(w=>["Lưu ý: "+w]),[""],["Nguồn: "+(S.nguon||"")],["Lập trên web ABOS lúc "+bcStamp()]],[130]),"Cach tinh");
  return XLSX.write(wb,{type:"base64",bookType:"xlsx"})}

PAGES.gt_boc=pGiaThanh;
MODULES.push({k:"q_gt",adm:true,zone:"Quản trị",ic:"spark",n:"Giá thành sản xuất",sub:"",groups:()=>[["",[MI("gt_boc","Giá thành sản xuất",()=>gtSee())]]]});
/* Lấy giá nhập + báo chuông một lần sau khi mở web (chỉ tài khoản xem được giá vốn) */
setTimeout(()=>{try{if(gtCan()&&gtLatest())gtLoadLive()}catch(e){}},8000);
/* CEO 14/12: trang Giá vốn SKU có khung "Mã bán trong tháng chưa có giá vốn" (Kênh phân phối, Kênh OEM): nhập giá 1 đơn vị kho/MISA,
   lưu vào Giá vốn SKU đúng tháng ở ô thời gian (có lịch sử giá), Lãi lỗ tự tính lại. Mã chưa có trong danh sách SKU thì tạo mới. */
function gtThieuGv(){const from=PERIOD.from,to=PERIOD.to,d=typeof plB2b==="function"?plB2b(from,to):null;if(!d)return null;const m=new Map();
  (d.lines||[]).filter(l=>+l.revenue>0&&b2bUnitCost(l.sku,l.month)==null).forEach(l=>{const mp=B2BR.map&&B2BR.map.get(String(l.sku).toLowerCase()),code=mp?mp.misa_code:l.sku,f=mp?(+mp.factor||1):1;
    const x=m.get(code)||{code,ten:(mp&&mp.misa_name)||l.name,dvt:(mp&&mp.misa_unit)||"",sku:new Set(),ch:new Set(),q:0,dt:0};x.sku.add(l.sku);x.ch.add(l.channel==="GIA_CONG"?"Kênh OEM":"Kênh phân phối");x.q+=(+l.qty||0)*f;x.dt+=+l.revenue||0;m.set(code,x)});
  return [...m.values()].sort((a,b)=>b.dt-a.dt)}
async function gtThieuGvLuu(code,ten,v,ky){const low=s=>String(s).toLowerCase(),s=(D().skus||[]).find(x=>low(x.ma)===low(code)),old=s&&s.giaVon&&+s.giaVon[ky]>0?+s.giaVon[ky]:null;
  await svApi("/api/hub/sanpham/cost-log",{method:"POST",body:JSON.stringify({code,ky,old,new:v})});
  await DB.mutate(ME.name,"giá vốn "+code+" tháng "+ky.slice(5)+"/"+ky.slice(0,4),dt=>{dt.skus=dt.skus||[];let x=dt.skus.find(y=>low(y.ma)===low(code));
    if(!x){x={ma:code,ten,k:typeof guessSku==="function"?guessSku(ten)||"KHAC":"KHAC",qc:"",giaVon:{},giaBan:0,active:true};dt.skus.push(x)}x.giaVon=x.giaVon||{};x.giaVon[ky]=v})}
{const _p=PAGES.sku;PAGES.sku=function(m){const r=_p.apply(this,arguments);try{
  const ky=pMonth(),L=gtThieuGv(),ed=can(ME,"thietlap.quanly");if(L===null){setTimeout(()=>{if(PAGE==="sku"&&gtThieuGv()!==null)renderMain()},4000)}
  if(L&&L.length){const sec=document.createElement("section");sec.className="card";sec.innerHTML=`<h3 style="margin:0 0 4px">Mã bán tháng ${ky.slice(5)}/${ky.slice(0,4)} chưa có giá vốn · ${L.length} mã · ${nf(L.reduce((a,x)=>a+x.dt,0))}đ doanh thu</h3>
    <p class="hint" style="margin:0 0 8px">Kênh phân phối và Kênh OEM. Nhập giá vốn 1 đơn vị kho, web lưu vào giá vốn tháng ${ky.slice(5)}/${ky.slice(0,4)} và tính lại Lãi lỗ.</p>
    <div class="tbl"><table><thead><tr><th>Mã kho / MISA</th><th>Tên</th><th>Kênh</th><th class="n">Số lượng</th><th class="n">Doanh thu</th><th class="n">Giá vốn 1 đơn vị</th></tr></thead><tbody>
    ${L.map(x=>`<tr><td class="mono">${esc(x.code)}</td><td>${esc(x.ten)}</td><td>${esc([...x.ch].join(", "))}</td><td class="n">${nf(x.q)} ${esc(x.dvt)}</td><td class="n">${nf(x.dt)}</td><td class="n">${ed?`<input class="gtgv-in n" inputmode="numeric" style="width:110px" data-c="${esc(x.code)}" data-n="${esc(x.ten)}" placeholder="đ / ${esc(x.dvt||"đơn vị")}">`:"—"}</td></tr>`).join("")}</tbody></table></div>`;
    const h=m.querySelector(".filters");if(h)h.insertAdjacentElement("beforebegin",sec);else m.prepend(sec);
    sec.querySelectorAll(".gtgv-in").forEach(x=>{x.onkeydown=e=>{if(e.key==="Enter")x.blur()};x.onchange=async()=>{const v=+String(x.value).replace(/[^0-9]/g,"");if(!(v>0)){toast("Giá vốn phải lớn hơn 0");return}
      if(!confirm("Lưu giá vốn "+x.dataset.c+" ("+x.dataset.n+") = "+nf(v)+"đ cho tháng "+ky.slice(5)+"/"+ky.slice(0,4)+"?"))return;
      x.disabled=true;try{await gtThieuGvLuu(x.dataset.c,x.dataset.n,v,ky);toast("Đã lưu giá vốn "+x.dataset.c+": "+nf(v)+"đ");renderMain()}catch(e){toast("Chưa lưu được: "+e.message);x.disabled=false}}})}
  }catch(e){}return r}}
