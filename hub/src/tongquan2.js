/* =====================================================================
   TỔNG QUAN CÔNG TY (trang quản trị) — bố cục gọn chị Hoa duyệt 29/10/2026 (bản xem thử demo-tong-quan-cong-ty.html bản 4).
   Một trang, đọc từ trên xuống: Sức khỏe công ty (6 ô) → 4 khối (Kênh bán lẻ, Kênh phân phối, Content & Media, Sản xuất & kho)
   → Việc chờ chị (gom theo loại, bấm để xổ) → Cảnh báo & đề xuất.
   Bỏ: tab Lãi theo kênh, Tháng chốt (đã có ở P&L), hàng 6 ô thứ hai, khung kế hoạch trống, Hoạt động mới nhất.
   Tab Giá thành & cảnh báo, Tiền & cảnh báo, Thiết lập vẫn mở được bằng nút ở đầu trang (giữ nguyên nội dung cũ).
   CHỈ ĐỌC, không tự tính số mới: lãi lỗ lấy plMonth / plcTot (cùng nguồn P&L công ty), tiền và ngân sách lấy skTiles (suckhoe.js),
   việc chờ lấy vcItems (vieccho.js), tái mua lấy kpCalc (kenhpp.js), công nợ lấy kpDebt, kho lấy execStock / SX / mhNeedBuy.
   Trang cũ vẫn chạy trước (để các phần tải dữ liệu của nó chạy như cũ), rồi trang này vẽ đè lên.
   ===================================================================== */
const TQ2={open:{}};
/* Bỏ tab Lãi theo kênh, Tháng chốt khỏi thanh tab của các tab cũ còn giữ; tab đầu đổi tên thành Tổng quan. */
try{for(let i=TQ_TABS.length-1;i>=0;i--){if(TQ_TABS[i][0]==="kenh"||TQ_TABS[i][0]==="thang")TQ_TABS.splice(i,1);else if(TQ_TABS[i][0]==="homnay")TQ_TABS[i]=["homnay","‹ Tổng quan"]}}catch(e){}
const tq2P=v=>(Math.round(v*1000)/10).toLocaleString("vi-VN");
const tq2Strip=s=>String(s==null?"":s).replace(/<[^>]+>/g,"");
/* Cửa sổ Thiết lập (ngưỡng cảnh báo, tỷ lệ tạm tính, lương team theo kênh): cùng nội dung, cùng nút lưu với thẻ Thiết lập cũ. Lưu xong trang vẽ lại thì cửa sổ cũng vẽ lại. */
function tq2CaiDat(){let h="";try{h=dhTabCaiDat()}catch(e){h=`<div class="note red">Lỗi: ${esc(e.message)}</div>`}
  openPop(`<div class="tq2-cd"><h2 style="margin:4px 0 12px;font-size:17px">Thiết lập</h2>${h}</div>`);const p=document.getElementById("popIn");if(p)try{dhBind(p,"caidat")}catch(e){}}
const tq2Go=(pg,sub)=>{if(typeof CC_CAP!=="undefined"&&CC_CAP){CC_CAP.pg=sub?"exec":pg;CC_CAP.sub=sub||"";return}if(sub){SUB.exec=sub;PAGE="exec"}else PAGE=pg;try{localStorage.setItem(SKEY+"_p",PAGE)}catch(e){}renderMain();scrollTo(0,0)};
/* Kênh bán lẻ theo đơn đã lên trong khoảng ngày: Facebook doanh thu đơn chốt (Pancake), TikTok GMV (Key metrics agent nạp), Shopee báo cáo theo ngày
   (chưa có thì đếm đơn xuất kho Poscake). Quảng cáo: Facebook cả kỳ gồm thuế, TikTok GMV Max gồm VAT, Shopee Ads theo báo cáo. */
function tq2Don(from,to){const r=(s,i)=>rSum(s,i,from,to).v,co=typeof tqCo==="function"?tqCo(from,to)||{}:{},spe=r("spe",0),adsSpe=typeof tqSpeAds==="function"?tqSpeAds(from,to):0;
  const adsFb=rAds(0,from,to)*(1+(typeof FB_ADS_TAX!=="undefined"?FB_ADS_TAX:0.1)),adsTt=r("tts",10);
  return {dt:r("fb",6)+r("tts",0)+spe,don:r("fb",1)+r("tts",1)+(r("spe",4)||co.SHOPEE||0),ads:adsFb+adsTt+adsSpe,spe,adsSpe}}
/* Kênh phân phối "theo đơn" trên Tổng quan công ty (chị Hoa 13/12): đơn đã duyệt theo ngày lên đơn, gồm cả đơn chờ xuất kho,
   trừ đơn hoàn, cho cùng kiểu với Facebook (đơn chốt) và TikTok (GMV). Doanh thu thực (P&L) vẫn theo ngày xuất kho. */
const tq2PpBook=o=>kpOk(o)&&o.delivery_status!=="HOAN",tq2PpDay=o=>String(o.order_date||"").slice(0,10);
function tq2PpDon(from,to){const O=typeof KP!=="undefined"&&KP.d&&KP.d.orders;if(!O)return null;
  return O.filter(o=>tq2PpBook(o)&&tq2PpDay(o)>=from&&tq2PpDay(o)<=to).reduce((a,o)=>a+kpRev(o),0)}
/* Số của tháng đang xem (theo ô thời gian trên cùng), cùng nguồn với P&L công ty. */
function tq2Nums(){const ym=plYmNow(),A=plMonth(ym),PA=plMonth(plYmAdd(ym,-1)),T=plcTot(A,""),P=plcTot(PA,"");
  const ch=ks=>{const cs=ks.map(k=>A.cols[k]).filter(Boolean),s=f=>cs.reduce((a,c)=>a+(c[f]||0),0);if(!cs.length)return null;
    return {dt:s("dt"),cp:cs.reduce((a,c)=>a+(c.gv||0)+(c.phi||0)+(c.ads||0)+(c.cpk||0)+(c.luong||0),0),lai:cs.filter(c=>c.lai!=null).reduce((a,c)=>a+c.lai,0),ads:s("ads"),adsCa:cs.reduce((a,c)=>a+(c.adsCa!=null?c.adsCa:(c.ads||0)),0),don:s("don"),thieu:ks.filter(k=>!A.cols[k])}};
  return {ym,A,PA,T,P,le:ch(["tts","fb","spe"]),pp:ch(["b2b"])}}
function tq2Health(N){const T=N.T,P=N.P,ng=dhGet().nguong||{},out=[],add=(go,l,v,sub,st,sv)=>out.push({go,sv,l,v,sub,st});
  let SK=[];try{SK=typeof skTiles==="function"?skTiles():[]}catch(e){}const sk=l=>SK.find(x=>x.l===l);
  if(!T){add("pl","Doanh thu thực","—","đang tải","gry");return out}
  const KH=mtGet(N.ym),run=N.A.R.partial;
  /* Tháng đang chạy: ô đầu theo đơn đã lên, cập nhật liên tục (chị Hoa 06/11), mọi kênh = bán lẻ theo đơn + Kênh phân phối, OEM (đơn đã xuất kho).
     Doanh thu thực (P&L) ghi dòng dưới; tháng đã qua giữ doanh thu thực. */
  if(run){const LD=tq2Don(N.A.R.from,N.A.R.to),bd=tq2PpDon(N.A.R.from,N.A.R.to),b=(bd!=null?bd:(N.A.cols.b2b||{}).dt||0)+((N.A.cols.gc||{}).dt||0),v=LD.dt+b;
    add("pl","Doanh số theo đơn",tr(v),(KH&&KH.tong?"đạt "+Math.round(v/KH.tong*100)+"% kế hoạch · ":"")+"doanh thu thực đã giao "+tr(T.dt)+", chốt cuối tháng",KH&&KH.tong?(v/KH.tong>=.95?"grn":v/KH.tong>=.8?"amb":"red"):"gry")}
  else add("pl","Doanh thu thực",tr(T.dt),KH&&KH.tong?"đạt "+Math.round(T.dt/KH.tong*100)+"% kế hoạch · kế hoạch "+tr(KH.tong):"chưa có kế hoạch tháng",KH&&KH.tong?(T.dt/KH.tong>=.95?"grn":T.dt/KH.tong>=.8?"amb":"red"):"gry");
  const parts=[["quảng cáo",T.ads],["giá vốn",T.gv],["phí sàn, ship",T.phi],["chi phí chung",T.chung||0]].sort((a,b)=>b[1]-a[1]);
  /* Tổng chi phí = mọi chi phí của tháng (chị Hoa 06/11). Tháng đang chạy, cùng rổ với Doanh số theo đơn: quảng cáo cả tháng mọi kênh,
     giá vốn + ship Facebook theo đơn đã gửi (số thật), Kênh phân phối / OEM (giá vốn, chi kênh, lương), TikTok / Shopee theo báo cáo đã có,
     Sổ chi phí (chi chung, sản xuất). Khoản chưa có số thì ghi rõ, không ước. Tháng đã qua: theo P&L. */
  if(run){const R=N.A.R,LD=tq2Don(R.from,R.to),FM=typeof fbmSum==="function"?fbmSum(R.from,R.to):{gv:0,ship:0,days:0},col=k=>N.A.cols[k]||{},thieu=[];
    const san=["tts","spe"].reduce((a,k)=>{const c=N.A.cols[k];if(!c){thieu.push((PLC_K.find(x=>x[0]===k)||[])[1]+" (giá vốn, phí sàn chờ báo cáo)");return a}return a+(c.gv||0)+(c.phi||0)+(c.cpk||0)+(c.luong||0)},0);
    const kpp=["b2b","gc"].reduce((a,k)=>{const c=col(k);return a+(c.gv||0)+(c.phi||0)+(c.cpk||0)+(c.luong||0)},0),fbk=(col("fb").cpk||0)+(col("fb").luong||0);
    const parts2=[["quảng cáo cả tháng",LD.ads],["giá vốn, ship Facebook (đơn đã gửi)",FM.gv+FM.ship],["Kênh phân phối, OEM",kpp],["TikTok, Shopee",san],["Sổ chi phí (chi chung, sản xuất, chi kênh)",(T.chung||0)+(T.sx||0)+fbk]].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    const tot=parts2.reduce((a,x)=>a+x[1],0),vD=LD.dt+((N.A.cols.b2b||{}).dt||0)+((N.A.cols.gc||{}).dt||0);
    if(!FM.days)thieu.push("giá vốn Facebook (đang tải)");if(T.chung==null)thieu.push("chi phí chung (Sổ chi phí chưa ghi)");
    N.cp={parts:parts2,tot,thieu,base:vD};
    add("pl","Tổng chi phí",tot?tr(tot):"—",!tot?"chưa có số":(vD?tq2P(tot/vD)+"% doanh số theo đơn · ":"")+parts2.slice(0,2).map(x=>x[0]+" "+tr(x[1])).join(", ")+(thieu.length?" · chưa có: "+thieu.join(", "):""),thieu.length?"amb":"grn")}
  else N.cp={parts:parts.filter(x=>x[1]>0),tot:T.cp,thieu:T.cp==null?["chi phí chung"]:[],base:T.dt};
  if(!run)add("pl","Tổng chi phí",T.cp==null?"—":tr(T.cp),T.cp==null?"chưa có chi phí chung":tq2P(T.cp/T.dt)+"% doanh thu · "+parts[0][0]+" "+tr(parts[0][1])+" là khoản lớn nhất","amb");
  const m=T.dt?T.lai/T.dt:0;add("pl",run?"Lãi đóng góp (tạm tính)":"Lãi đóng góp",tr(T.lai),tq2P(m)+"% doanh thu"+(run?" thực đã giao":"")+" · trước chi phí chung",m<.1?"red":m<.2?"amb":"grn");
  if(T.ln==null)add("pl","Lợi nhuận ròng","—","chưa có chi phí chung tháng này","gry");
  else{const thieu=[];if(!T.luong)thieu.push("chưa trừ lương");thieu.push("chưa trừ thuế");const it=P&&P.chung&&T.chung!=null&&T.chung<P.chung*.3;
    add("pl","Lợi nhuận ròng",tr(T.ln),tq2P(T.ln/T.dt)+"% · "+thieu.join(", ")+(it?" · chi chung mới ghi "+tr(T.chung):""),T.ln<0?"red":(!T.luong||it)?"amb":"grn")}
  const t=sk("Tiền đủ dùng");add(t?t.go:"tien_lich","Tiền đủ dùng",t?t.v:"—",t?t.sub:"chưa nhập số dư tài khoản",t?t.st:"gry");
  const b=sk("Chi phí / ngân sách");add(b?b.go:"ngan_sach","Chi phí / ngân sách",b?b.v:"—",b?b.sub:"chưa đặt ngân sách tháng này",b?b.st:"gry");
  return out}
/* Việc chờ: gom theo loại. Cảnh báo kinh doanh (tag "Cảnh báo") chuyển xuống khung Cảnh báo & đề xuất. */
function tq2Viec(){if(typeof vcItems!=="function"||!mhManage())return null;if(!(MH.orders&&MH.inv&&MH.pay&&MH.sup))return {loading:true};
  const L=vcItems(),G=[],by={},cb=[];
  L.forEach(x=>{if(x.tag[0]==="Cảnh báo"){cb.push(x);return}const k=x.tag[0];if(!by[k]){by[k]={k,c:x.tag[1],items:[],team:!!x.team};G.push(by[k])}by[k].items.push(x)});
  G.forEach(g=>{g.over=Math.max(0,...g.items.map(x=>x.over||0));g.leo=g.items.filter(x=>x.leo).length;
    const names={};g.items.forEach(x=>{const n=tq2Strip(x.t).replace(/^Ghi chứng từ của /,"").replace(/^Trả tiền cho /,"");names[n]=(names[n]||0)+1});
    const nl=Object.entries(names).map(([n,c])=>c>1?`${n} (${c})`:n);g.sub=nl.slice(0,4).join(" · ")+(nl.length>4?" · …":"");
    const n=g.items.length;g.title=g.k==="Chờ chứng từ"?`${n} phiếu mua đã nhập kho, chưa có chứng từ`:g.k==="Quá hạn"?`${n} việc của team trễ hạn`:g.k==="Âm kho"?`${n} mã thành phẩm âm kho`:n===1?tq2Strip(g.items[0].t):`${n} việc · ${g.k.toLowerCase()}`;
    if(n===1)g.sub=tq2Strip(g.items[0].s)});
  G.sort((a,b)=>(b.leo>0)-(a.leo>0)||(b.c==="red")-(a.c==="red")||b.over-a.over);
  return {G,cb,n:L.length-cb.length,leo:L.filter(x=>x.leo&&x.tag[0]!=="Cảnh báo").length,qh:L.filter(x=>x.over>0&&x.tag[0]!=="Cảnh báo").length}}
/* Cảnh báo & đề xuất: mỗi cảnh báo kèm một việc nên làm, theo ngưỡng ở Ngưỡng cảnh báo & chỉ số. */
function tq2Warn(N,V,D2,C,stk,HL){const W=[],ng=dhGet().nguong||{},T=N.T,P=N.P,nx=plYmAdd(N.ym,1).slice(5,7);
  PLC_K.forEach(([k,n])=>{const c=N.A.cols[k],qc=adsTranKenh(k);if(!c||!c.dt||!(adsSo(k,c.ads)/(c.qb||c.dt)>qc))return;
    W.push(["red",`Quảng cáo ${n} chiếm ${Math.round(adsSo(k,c.ads)/(c.qb||c.dt)*100)}% doanh thu${c.qb&&c.qb!==c.dt?" dự kiến":""}`,`Chi ${tr(adsSo(k,c.ads))}${adsThue(k)}, doanh thu ${c.qb&&c.qb!==c.dt?"dự kiến "+tr(c.qb):"thực "+tr(c.dt)}, kênh còn lãi ${c.lai==null?"—":tq2P(c.lai/c.dt)+"%"}.`,`Đề xuất: đặt trần quảng cáo ${n} ≤ ${Math.round(qc*100)}% doanh thu${adsThue(k)}, xem và tắt các combo, sản phẩm đang lỗ ở trang kênh.`,()=>tq2Go((N.A.by[k]||{}).go||"pl")])});
  if(D2&&D2.debt){const late=D2.b90p+D2.old,nk=D2.rows.filter(r=>(+r.b90p||0)+(+r.old||0)>0);
    if(late>0)W.push(["red",`${tr(late)} nợ quá 90 ngày (${nk.length} khách)`,`Chiếm ${Math.round(late/D2.debt*100)}% công nợ Kênh phân phối${nk.length?", nhiều nhất "+nk.sort((a,b)=>(b.b90p+b.old)-(a.b90p+a.old)).slice(0,2).map(r=>r.customer_name).join(", "):""}.`,"Đề xuất: giao sale lịch thu nợ từng khách trong tuần, tạm dừng giao hàng công nợ cho khách quá 90 ngày.",()=>tq2Go("phai_thu"),[["Khách","Nợ quá 90 ngày"],nk.map(r=>[r.customer_name,tr((+r.b90p||0)+(+r.old||0))])]])}
  if(T&&T.ln!=null){const it=P&&P.chung&&T.chung!=null&&T.chung<P.chung*.3;
    if(!T.luong||it)W.push(["amb","Lợi nhuận tháng này đang cao hơn thật",[!T.luong?"Chưa có bảng lương chốt":"",it?`chi phí chung mới ghi ${tr(T.chung)} (tháng trước ${tr(P.chung)})`:""].filter(Boolean).join(" · ")+".",`Đề xuất: nhắc kế toán ghi đủ Sổ chi phí, chốt lương trước ngày 10/${nx} để chốt sổ.`,()=>tq2Go("so_cp")])}
  if(C&&(C.dang>=10||C.late>0))W.push(["amb",`${C.dang} video làm xong chưa đăng, mới đăng ${C.xong}${C.muc?"/"+C.muc:""}`,`${C.late} thẻ trễ hạn, ${C.cg} thẻ chưa giao người.`,"Đề xuất: giao người giữ kênh đăng hết video tồn trong tuần, Lead Content & Media giao các thẻ còn lại.",()=>tq2Go("bang_video"),[["Chỉ số","Số"],[["Video làm xong chưa đăng",nf(C.dang)],["Đã đăng",nf(C.xong)],["Thẻ trễ hạn",nf(C.late)],["Thẻ chưa giao người",nf(C.cg)]]]]);
  const ct=V&&V.G?V.G.find(g=>g.k==="Chờ chứng từ"):null;
  if(ct)W.push(["amb",`${ct.items.length} phiếu mua chưa có chứng từ${ct.over?", lâu nhất "+ct.over+" ngày":""}`,"Hàng đã nhập kho, chưa có hóa đơn: "+ct.sub+".","Đề xuất: chưa duyệt trả tiền phiếu chưa đủ chứng từ, giao người đòi hóa đơn nhà cung cấp.",()=>ct.items[0].go(),[["Nhà cung cấp","Số phiếu","Lâu nhất"],(()=>{const m={};ct.items.forEach(x=>{const n=tq2Strip(x.t).replace(/^Ghi chứng từ của /,""),z=m[n]||(m[n]=[n,0,0]);z[1]++;z[2]=Math.max(z[2],x.over||0)});return Object.values(m).sort((a,b)=>b[1]-a[1]||b[2]-a[2]).map(z=>[z[0],nf(z[1]),z[2]?z[2]+" ngày":"—"])})()]]);
  const am=(stk||[]).filter(r=>r.st[1]==="red");
  if(am.length)W.push(["amb",`${am.length} mã âm kho`,am.slice(0,3).map(r=>r.ten).join(", ")+(am.length>3?"…":"")+".","Đề xuất: kế toán kho kiểm lại phiếu xuất, nhập bù hoặc điều chỉnh tồn.",()=>tq2Go("sx_kho"),[["Mã","Tồn"],am.map(r=>[r.ten,String(r.ton).replace(".",",")])]]);
  const ti=(HL||[]).find(x=>x.l==="Tiền đủ dùng");
  if(ti&&ti.st==="gry")W.push(["blu","Chưa biết tiền đủ dùng bao lâu","Chưa nhập số dư tài khoản ngân hàng, tiền mặt.","Đề xuất: kế toán nhập số dư ở Dòng tiền mỗi tuần.",()=>tq2Go("tien_lich")]);
  (V&&V.cb||[]).filter(x=>!/quảng cáo/i.test(tq2Strip(x.t))).forEach(x=>W.push(["blu",tq2Strip(x.t),tq2Strip(x.s).replace(/ · —$/,""),"",()=>x.go()]));
  return W.sort((a,b)=>["red","amb","blu"].indexOf(a[0])-["red","amb","blu"].indexOf(b[0]))}
function tq2Page(m){
  const N=tq2Nums(),T=N.T,vn=N.ym.slice(5,7)+"/"+N.ym.slice(0,4);
  /* Đơn Kênh phân phối (tái mua): tải một lần cho kỳ đang xem, xong thì vẽ lại một lần (kpLoad chỉ tự vẽ lại trang bc_b2b). */
  try{const k=PERIOD.from+"|"+PERIOD.to;if(typeof kpLoad==="function"&&TQ2.kp!==k&&!(KP.key===k&&(KP.d||KP.err))){TQ2.kp=k;kpLoad().then(()=>{if(PAGE==="exec")renderMain()})}}catch(e){}
  let K=null,D2=null;try{if(typeof KP!=="undefined"&&KP.d)K=kpCalc(KP.d)}catch(e){}try{D2=typeof kpDebt==="function"?kpDebt():null}catch(e){}
  const d=D(),cards=(d.cards||[]),cnt=st=>cards.filter(c=>st.includes(c.step)).length,muc=+((d.kpiTargets||{}).videoTT)||0;
  const C={xong:cnt(["xong"]),dang:cnt(["dang"]),lam:cnt(["kb","dkb","quay","edit","worker","dvd","dceo"]),cg:cnt(["cg"]),late:cards.filter(c=>{try{return isLate(c)}catch(e){return false}}).length,muc,gmv:cards.filter(c=>c.step==="xong").reduce((a,c)=>a+(+c.gmv||0),0)};
  /* cùng cách đếm với Content › Tổng quan (cmVids + ô thời gian đầu trang): đã đăng = đăng trong kỳ, còn lại là tình trạng hiện tại (rà 07/12) */
  try{if(typeof cmVids==="function"){const VV=cmVids(),N2=cmCnt(VV);C.xong=N2.air;C.dang=N2.cd;C.lam=N2.lam+N2.cho+N2.sua;C.gmv=VV.filter(v=>v.src==="card"&&cmIn(v.dang)).reduce((a,v)=>a+(+v.gmv||0),0)}}catch(e){}
  let stk=[],sx=null,need=[];try{stk=typeof execStock==="function"?execStock()||[]:[]}catch(e){}try{sx=typeof SX==="function"?SX():null}catch(e){}try{need=typeof mhNeedBuy==="function"?mhNeedBuy():[]}catch(e){}
  const V=tq2Viec(),HL=tq2Health(N),W=tq2Warn(N,V,D2,C,stk,HL);
  const chot=N.ym<plYmAdd(iso(new Date()).slice(0,7),-1)||(N.ym===plYmAdd(iso(new Date()).slice(0,7),-1)&&+iso(new Date()).slice(8,10)>=10);
  const pc=(a,b)=>a==null||!b?"—":(Math.round(a/b*1000)/10).toLocaleString("vi-VN")+"%";
  const kv=(l,v,cl)=>`<div class="tq2-kv"><span>${l}</span><b class="${cl||""}">${v}</b></div>`,mu=s=>` <span class="hint">· ${s}</span>`;
  /* Chữ phụ cuối khung: một dòng, cắt "…", bấm vào xem đủ (chị Hoa 07/12) */
  const note=(c,t)=>`<div class="tq2-note" title="Bấm để xem đủ"><i class="tq2-dot ${c}"></i><span>${t}</span></div>`;
  /* Kênh bán lẻ */
  const le=N.le,qc=(dhGet().nguong||{}).qcMax||.4;
  const worst=PLC_K.filter(([k])=>["tts","fb","spe"].includes(k)&&N.A.cols[k]&&N.A.cols[k].dt).map(([k,n])=>({n,c:N.A.cols[k]})).sort((a,b)=>b.c.ads/b.c.dt-a.c.ads/a.c.dt)[0];
  /* Kênh bán lẻ theo đơn đã lên, cập nhật liên tục (chị Hoa 06/11 chọn): cùng nguồn Tổng quan vận hành / trang Kinh doanh.
     Quảng cáo chia cho doanh số theo đơn (cùng rổ mọi đơn đã lên). Doanh thu thực đã giao + lãi đóng góp (P&L) ghi dòng dưới. */
  const LD=tq2Don(N.A.R.from,N.A.R.to),rq=LD.dt&&LD.ads?LD.ads/LD.dt:null;
  const bLe=!LD.dt&&!le?`<p class="hint">Chưa có số.</p>`:kv("Doanh số theo đơn",tr(LD.dt))+kv("Đơn hàng",nf(LD.don))+kv("Quảng cáo · % doanh số",tr(LD.ads)+(rq!=null?mu(pc(LD.ads,LD.dt)):""),rq>qc?"t-red":"")
    +(le?kv("Doanh thu thực đã giao",tr(le.dt))+kv("Lãi đóng góp (P&L, tạm tính)",tr(le.lai)+mu(pc(le.lai,le.dt))):"")
    +note(rq>qc?"red":"amb",`Theo đơn đã lên: Facebook đơn chốt Pancake, TikTok GMV ngày đã nạp, Shopee ${LD.spe?"theo báo cáo":"mới đếm đơn (chưa có số tiền)"}. Quảng cáo ${LD.adsSpe?"":"chưa gồm Shopee"}. Doanh thu thực chốt cuối tháng.`);
  /* Kênh phân phối */
  const pp=N.pp,reP=K&&K.buyers.length?K.re.length/K.buyers.length:null,preP=K&&K.pBuyers.length?K.pRe.length/K.pBuyers.length:null;
  const bPp=(!pp?kv("Doanh thu thực","—"):kv("Doanh thu thực",tr(pp.dt))+kv("Tổng chi phí",tr(pp.cp)+mu(pc(pp.cp,pp.dt)))+kv("Lãi đóng góp",tr(pp.lai)+mu(pc(pp.lai,pp.dt))))
    +kv("Khách tái mua",K?`${K.re.length}/${K.buyers.length} khách · ${reP==null?"—":Math.round(reP*100)+"%"}`:`<span class="hint">đang tải</span>`)
    +kv("Công nợ · quá 90 ngày",D2?tr(D2.debt)+" · "+tr(D2.b90p+D2.old):`<span class="hint">đang tải</span>`,D2&&D2.b90p+D2.old>0?"t-red":"")
    +(K&&preP!=null?note(reP>=preP?"grn":"amb",`Tái mua tháng trước ${K.pRe.length}/${K.pBuyers.length} khách (${Math.round(preP*100)}%) · ${K.moi.length} khách mới`):"");
  /* Content & Media */
  const bCt=kv("Video đã đăng",nf(C.xong)+(C.muc?` <span class="hint">/ ${nf(C.muc)} mục tiêu</span>`:""))+kv("Chờ đăng",nf(C.dang))+kv("Đang làm (kịch bản, quay, dựng)",nf(C.lam))+kv("Chưa giao người",nf(C.cg),C.cg?"t-amb":"")+kv("Doanh số từ video",C.gmv?tr(C.gmv):`<span class="hint">chưa có số</span>`)
    +(C.late||C.dang?note(C.late?"red":"amb",`${nf(C.late)} thẻ video trễ hạn · ${nf(C.dang)} video làm xong chưa đăng`):note("grn","Không có thẻ trễ"));
  /* Sản xuất & kho */
  const amb=stk.filter(r=>r.st[1]==="amb"||r.st[1]==="red"),r0=stk.find(x=>x.st[1]==="red")||stk.find(x=>x.st[1]==="amb");
  const bKho=kv("Đang sản xuất",sx?nf(sx.requests.filter(r=>r.st==="DANG_LAM").length)+" phiếu":"—")+kv("Lô chờ kiểm",sx?nf(sx.batches.filter(b=>b.st==="CHO_KIEM").length):"—")+kv("Sắp hết / âm kho",nf(amb.length)+" mã",stk.some(r=>r.st[1]==="red")?"t-red":"")+kv("Vật tư dưới tồn tối thiểu",nf(need.length)+" mã",need.length?"t-amb":"")
    +(r0?note(r0.st[1]==="red"?"red":"amb",`${esc(r0.ten)}: ${esc(r0.st[0].toLowerCase())}`):note("grn","Không có mã sắp hết"));
  const blk=(t,go,body)=>`<section class="card tq2-blk"><div class="tq2-ch"><h2>${t}</h2><a data-tq2go="${go}">Chi tiết ›</a></div>${body}</section>`;
  /* ===== 11/12 CEO duyệt bố cục dashboard (bản xem thử demo-tong-quan-cong-ty-dashboard-11-12.html, theo mẫu TikTok Shop):
     5 ô số có so kỳ trước → doanh số theo kênh + 4 ô mảng (bấm mở chi tiết ngay dưới) → doanh số, quảng cáo theo ngày + lãi theo kênh
     → tổng chi phí + các ô còn lại → bảng hiệu quả theo kênh. Cột phải "Việc cần làm" (Việc cần xử lý + Cảnh báo & đề xuất),
     bấm dòng nào mở cửa sổ to: danh sách từng việc, nút mở trang xử lý, nút Giao việc. Màn nhỏ cột phải thu thành ngăn kéo.
     Quy tắc CEO 11/12: không bỏ ô, số, cảnh báo, đề xuất nào; chỉ thêm hoặc dời chỗ. Số vẫn lấy từ các hàm cũ ở trên. ===== */
  const R=N.A.R,run=!!R.partial,today=iso(new Date()),last=R.to<today?R.to:today,days=[];
  for(let t=Date.parse(R.from+"T00:00:00Z");t<=Date.parse(last+"T00:00:00Z")&&days.length<62;t+=864e5)days.push(new Date(t).toISOString().slice(0,10));
  /* kỳ trước = cùng ngày của tháng trước (ngày không có ở tháng trước, ví dụ 31/11, bỏ qua) */
  const pvD=d=>{const y=+d.slice(0,4),mm=+d.slice(5,7)-1,dd=+d.slice(8,10),x=new Date(Date.UTC(y,mm-1,dd));return x.getUTCDate()===dd?x.toISOString().slice(0,10):""};
  const cmp=days.length>0&&days.length<=31,pf=cmp?pvD(days[0]):"",pt=cmp?pvD(last)||plYmEnd(plYmAdd(last.slice(0,7),-1)):"",pm=pf?+pf.slice(5,7):0;
  const KS=((typeof KP!=="undefined"&&KP.d&&KP.d.orders)||[]).filter(tq2PpBook),KM={};KS.forEach(o=>{const d=tq2PpDay(o);KM[d]=(KM[d]||0)+kpRev(o)});
  const kpIn=(a,b)=>KS.filter(o=>tq2PpDay(o)>=a&&tq2PpDay(o)<=b),sumR=A=>A.reduce((a,o)=>a+kpRev(o),0),ppC=kpIn(R.from,R.to),ppP=pf?kpIn(pf,pt):[];
  const tax=1+(typeof FB_ADS_TAX!=="undefined"?FB_ADS_TAX:0.1),r1=(s,i,a,b)=>rSum(s,i,a,b||a).v,spA=(a,b)=>typeof tqSpeAds==="function"?tqSpeAds(a,b):0;
  const day=d=>!d?{le:0,pp:0,ads:0,ok:0}:{le:r1("fb",6,d)+r1("tts",0,d)+r1("spe",0,d),pp:KM[d]||0,ads:rAds(0,d,d)*tax+r1("tts",10,d)+spA(d,d),ok:1};
  const cur=days.map(day),old=days.map(d=>day(pvD(d))),S=(A,k)=>A.reduce((a,x)=>a+x[k],0),LP=pf?tq2Don(pf,pt):null;
  const chg=(a,b,low,bare)=>{if(!cmp||!b||a==null)return "";const v=(a-b)/b,up=v>=0;return `<b class="${up!==!!low?"tq3-up":"tq3-dn"}">${up?"↑":"↓"} ${(Math.abs(v)*100).toFixed(1).replace(".",",")}%</b>${bare?"":" so kỳ trước"}`};
  const SD={grn:"#17915f",amb:"#f5a524",red:"#d92d20",gry:"#b8bfd0"};
  const kt=(l,v,ch,sub,st,hi)=>`<div class="card tq3-k${hi>=0?" tq3-ck":""}"${hi>=0?` data-tq2h="${hi}"`:""}><div class="tq3-hd">${kpIco(l)}<small>${esc(l)}</small>${st?`<i class="tq3-sd" style="background:${SD[st]||SD.gry}" title="xanh: ổn · vàng: cần để ý · đỏ: cần xử lý · xám: chưa có số"></i>`:""}</div><div class="tq3-v">${esc(v)}</div>${ch?`<small>${ch}</small>`:""}${tq3Ln(esc(sub||""))}</div>`;
  const fi=re=>HL.findIndex(x=>re.test(x.l)),iL=fi(/^Lãi đóng góp/),iT=fi(/^Tiền đủ dùng/),iC=fi(/^Tổng chi phí/),H0=HL[0];
  const g0=S(cur,"le")+S(cur,"pp"),g1=S(old,"le")+S(old,"pp"),don=LD.don+ppC.length,donP=LP?LP.don+ppP.length:0;
  const kp=`<div class="tq3-kp">${kt(H0.l,H0.v,run?chg(g0,g1):T&&N.P?chg(T.dt,N.P.dt):"",H0.sub,H0.st,0)}${kt("Đơn hàng",nf(don),chg(don,donP),"","",-1)}${kt("Chi quảng cáo",tr(LD.ads),chg(LD.ads,LP?LP.ads:0,1),"","",-1)}${[iL,iT].filter(i=>i>=0).map(i=>kt(HL[i].l,HL[i].v,"",HL[i].sub,HL[i].st,i)).join("")}</div>`;
  /* doanh số theo kênh */
  const CO=typeof tqCo==="function"?tqCo(R.from,R.to)||{}:{},col=k=>N.A.cols[k]||{};
  const CH=[["Facebook","#1877f2","fb"],["TikTok Shop","#111827","tts"],["Shopee","#ee4d2d","spe"],["Kênh phân phối","#0e9384","b2b"],["Kênh OEM","#7a5af8","gc"]].map(([n,c,k])=>{const cl=N.A.cols[k];
    const x=k==="fb"?{dt:r1("fb",6,R.from,R.to),pv:pf?r1("fb",6,pf,pt):0,don:r1("fb",1,R.from,R.to),ads:rAds(0,R.from,R.to)*tax}
      :k==="tts"?{dt:r1("tts",0,R.from,R.to),pv:pf?r1("tts",0,pf,pt):0,don:r1("tts",1,R.from,R.to),ads:r1("tts",10,R.from,R.to)}
      :k==="spe"?{dt:r1("spe",0,R.from,R.to),pv:pf?r1("spe",0,pf,pt):0,don:r1("spe",4,R.from,R.to)||CO.SHOPEE||0,ads:LD.adsSpe}
      :k==="b2b"?{dt:run&&KP.d?sumR(ppC):col("b2b").dt||0,pv:sumR(ppP),don:ppC.length,ads:0}:{dt:col("gc").dt||0,pv:0,don:col("gc").don||0,ads:0};
    return Object.assign(x,{n,c,k,thuc:cl?cl.dt:null,lai:cl&&cl.lai!=null?cl.lai:null})});
  const CS=CH.filter(x=>x.dt),tot=CS.reduce((a,x)=>a+x.dt,0);let off=25;
  const donut=tot?`<div class="tq3-donut"><svg viewBox="0 0 42 42">${CS.map(x=>{const p=x.dt/tot*100,h=`<circle cx="21" cy="21" r="15.915" fill="none" stroke="${x.c}" stroke-width="5.5" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${off}"><title>${x.n} ${tr(x.dt)}</title></circle>`;off-=p;return h}).join("")}<text x="21" y="21" text-anchor="middle" font-size="5" font-weight="700">${tr(tot)}</text><text x="21" y="26" text-anchor="middle" font-size="3" fill="#8a91a5">doanh số</text></svg>
    <table class="tq3-t"><thead><tr><th>Kênh</th><th class="n">Doanh số</th><th class="n">Tỷ trọng</th><th class="n">Kỳ trước</th></tr></thead><tbody>${CH.filter(x=>x.dt||x.pv||x.don).map(x=>`<tr><td><i class="tq3-dot" style="background:${x.c}"></i>${x.n}</td><td class="n">${x.dt?`<b>${tr(x.dt)}</b>`:'<span class="hint">chưa có số tiền</span>'}</td><td class="n">${x.dt?pc(x.dt,tot):"—"}</td><td class="n">${x.dt&&x.pv?chg(x.dt,x.pv,0,1):"—"}</td></tr>`).join("")}</tbody></table></div>`:`<p class="hint">Kỳ này chưa có số.</p>`;
  const spark=(a,c)=>{if(a.length<2)return "";const mx=Math.max(...a,1),pts=a.map((q,i)=>`${i*100/(a.length-1)},${38-q/mx*34}`).join(" ");return `<svg class="tq3-sp" viewBox="0 0 100 40" preserveAspectRatio="none"><polygon points="0,40 ${pts} 100,40" fill="${c}" opacity=".12"/><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`};
  const q4=[["le","Kênh bán lẻ","Kênh bán lẻ",tr(LD.dt),chg(LD.dt,LP?LP.dt:0),spark(cur.map(x=>x.le),"#d6246c")],["pp","Kênh phân phối","Kênh phân phối",run&&KP.d?tr(sumR(ppC)):pp?tr(pp.dt):"—",run&&KP.d?chg(sumR(ppC),sumR(ppP)):pp?chg(pp.dt,sumR(ppP)):"",spark(cur.map(x=>x.pp),"#0e9384")||tq3Ft("chưa có số theo ngày")],
    ["cm","Content & Media","Video đã đăng",nf(C.xong)+" video","đã đăng · "+nf(C.dang)+" chờ đăng",`<div class="tq3-ft"><span class="tq3-dn">${nf(C.late)} thẻ trễ hạn</span></div>`],
    ["sx","Sản xuất & kho","Sắp hết / âm kho",nf(amb.length)+" mã","sắp hết, âm kho",`<div class="tq3-ft"><span class="${need.length?"tq3-dn":""}">${nf(need.length)} vật tư dưới tồn tối thiểu</span></div>`]];
  const qH=`<div class="tq3-q">${q4.map(([k,l,ic,v,s,ft])=>`<div class="card tq3-tile${TQ2.mang===k?" sel":""}" data-tq3o="${k}"><div class="tq3-hd">${kpIco(ic)}<small class="tq3-tl">${l}</small></div><div class="tq3-v">${v}</div><small>${s||"&nbsp;"}</small>${ft}<span class="tq3-go">Xem chi tiết ▾</span></div>`).join("")}</div>`;
  /* khung chi tiết của 4 mảng: giữ đủ các dòng số của 4 khối cũ */
  const lineCh=(v,o,c,lb)=>{if(days.length<2)return "";const W=1100,H=200,L=56,B=22,T0=12,n=days.length,co=cmp&&o.some(Boolean),mx=Math.max(...v,...(co?o:[]),1)*1.1,x=i=>L+i*(W-L-16)/(n-1),y=q=>H-B-q/mx*(H-B-T0),ln=A=>A.map((q,i)=>x(i)+","+y(q)).join(" ");
    return `<div class="tq3-lg"><span><i style="background:${c}"></i>${lb}</span>${co?`<span><i style="background:#b8bfd0"></i>cùng ngày tháng ${pm}</span>`:""}</div><svg class="tq3-svg" viewBox="0 0 ${W} ${H}">${[0,1,2,3].map(i=>`<line x1="${L}" x2="${W}" y1="${y(mx*i/3.3)}" y2="${y(mx*i/3.3)}" stroke="#eef0f5"/><text x="${L-8}" y="${y(mx*i/3.3)+4}" text-anchor="end">${i?tr(mx*i/3.3):0}</text>`).join("")}${days.map((d,i)=>n<=16||i%Math.ceil(n/12)===0?`<text x="${x(i)}" y="${H-5}" text-anchor="middle">${d.slice(8,10)}/${d.slice(5,7)}</text>`:"").join("")}${co?`<polyline fill="none" stroke="#b8bfd0" stroke-width="2" stroke-dasharray="5 4" points="${ln(o)}"/>`:""}<polyline fill="none" stroke="${c}" stroke-width="2.5" points="${ln(v)}"/></svg>`};
  const cum=a=>{let s=0;return a.map(q=>s+=q)};
  TQ2.pn={le:["Kênh bán lẻ","bc_tong",bLe+lineCh(cur.map(x=>x.le),old.map(x=>x.le),"#d6246c","Doanh số theo đơn")],pp:["Kênh phân phối","bc_b2b",bPp+lineCh(cum(cur.map(x=>x.pp)),cum(old.map(x=>x.pp)),"#0e9384",run?"Doanh số theo đơn cộng dồn":"Doanh thu cộng dồn")],cm:["Content & Media","bang_video",bCt],sx:["Sản xuất & kho","sx_tq",bKho]};
  if(TQ2.mang&&!TQ2.pn[TQ2.mang])TQ2.mang="";
  const pnH=k=>{const p=TQ2.pn[k];return `<div class="tq3-ph"><h2>Chi tiết · ${p[0]}</h2><a data-tq2go="${p[1]}">Mở trang ›</a><button type="button" class="tq3-x" data-tq3x>Đóng ✕</button></div><div class="tq3-mets">${p[2]}</div>`};TQ2.pnH=pnH;
  /* doanh số và quảng cáo theo ngày */
  let chart=`<p class="hint">Kỳ này chưa có số theo ngày.</p>`;
  if(days.length){const W=640,H=215,L=40,B=22,T0=10,n=days.length,st=(W-L)/n,bw=Math.max(2,Math.min(16,st/2-2)),mx=Math.max(1,...cur.map(x=>Math.max(x.le+x.pp,x.ads)),...(cmp?old.map(x=>x.le+x.pp):[]))*1.08,y=v=>H-B-v/mx*(H-B-T0),cx=i=>L+(i+.5)*st;
    const dm=d=>d.slice(8,10)+"/"+d.slice(5,7),pts=cmp&&old.some(x=>x.le+x.pp)?old.map((x,i)=>x.ok?cx(i)+","+y(x.le+x.pp):"").filter(Boolean).join(" "):"";
    chart=`<div class="tq3-lg"><span><i style="background:#4b54d1"></i>Doanh số</span><span><i style="background:#f58a1f"></i>Quảng cáo</span>${pts?`<span><i style="background:#9aa1b5"></i>Doanh số tháng ${pm}</span>`:""}</div><svg class="tq3-svg" viewBox="0 0 ${W} ${H}">${[0,1,2,3].map(i=>`<line x1="${L}" x2="${W}" y1="${y(mx*i/3.2)}" y2="${y(mx*i/3.2)}" stroke="#eef0f5"/><text x="${L-6}" y="${y(mx*i/3.2)+4}" text-anchor="end">${Math.round(mx*i/3.2/1e6)}tr</text>`).join("")}${cur.map((x,i)=>`<rect x="${cx(i)-bw-1}" y="${y(x.le+x.pp)}" width="${bw}" height="${H-B-y(x.le+x.pp)}" rx="2" fill="#4b54d1"><title>${dm(days[i])} · doanh số ${tr(x.le+x.pp)}</title></rect><rect x="${cx(i)+1}" y="${y(x.ads)}" width="${bw}" height="${H-B-y(x.ads)}" rx="2" fill="#f58a1f"><title>${dm(days[i])} · quảng cáo ${tr(x.ads)}</title></rect>${n<=16||i%Math.ceil(n/10)===0?`<text x="${cx(i)}" y="${H-6}" text-anchor="middle">${dm(days[i])}</text>`:""}`).join("")}${pts?`<polyline fill="none" stroke="#9aa1b5" stroke-width="2" stroke-dasharray="5 4" points="${pts}"/>`:""}</svg>`}
  const bar=(l,w,c,r)=>`<div class="tq3-rate"><span>${l}</span><span class="tq3-bar">${w==null?"":`<i style="width:${Math.max(0,Math.min(100,w))}%;background:${c}"></i>`}</span><span>${r}</span></div>`;
  const laiH=CH.filter(x=>x.dt||x.pv||x.thuc).map(x=>x.lai!=null&&x.thuc?bar(x.n,x.lai/x.thuc*100,x.c,`<b>${tr(x.lai)}</b> · ${pc(x.lai,x.thuc)}`):bar(x.n,null,"",`<span class="hint">${["tts","spe"].includes(x.k)?"chờ báo cáo sàn":"chưa có số"}</span>`)).join("")||`<p class="hint">Chưa có số.</p>`;
  /* tổng chi phí: đủ các khoản của ô Tổng chi phí cũ */
  const CP=N.cp,cpC=["#f58a1f","#1877f2","#0e9384","#111827","#7253e0"],cH=iC<0?"":`<section class="card tq3-ck" data-tq2h="${iC}"><div class="tq3-hd">${kpIco("Tổng chi phí")}<h2>Tổng chi phí</h2><i class="tq3-sd" style="background:${SD[HL[iC].st]||SD.gry}"></i></div>${CP&&CP.tot?CP.parts.map((x,i)=>bar(x[0],x[1]/CP.tot*100,cpC[i%5],`<b>${tr(x[1])}</b>`)).join("")+bar("<b>Tổng chi phí</b>",CP.base?CP.tot/CP.base*100:0,"#7253e0",`<b>${tr(CP.tot)}</b>${CP.base?" · "+pc(CP.tot,CP.base)+(run?" doanh số theo đơn":" doanh thu"):""}`)+(CP.thieu.length?`<div class="tq3-nt">Chưa có: ${esc(CP.thieu.join(", "))}</div>`:""):`<div class="tq3-v">${esc(HL[iC].v)}</div><small>${esc(HL[iC].sub)}</small>`}</section>`;
  const rest=HL.map((x,i)=>i).filter(i=>i&&![iL,iT,iC].includes(i));
  const q2=`<div class="tq3-q">${rest.map(i=>kt(HL[i].l,HL[i].v,"",HL[i].sub,HL[i].st,i)).join("")}</div>`;
  /* bảng hiệu quả theo kênh */
  const sT=f=>CH.reduce((a,x)=>a+(x[f]||0),0),tThuc=CH.reduce((a,x)=>a+(x.thuc||0),0),tLai=CH.filter(x=>x.lai!=null).reduce((a,x)=>a+x.lai,0);
  const tb=`<table class="tq3-t"><thead><tr><th>Kênh</th><th class="n">Doanh số theo đơn</th><th class="n">Kỳ trước</th><th class="n">Đơn</th><th class="n">Quảng cáo</th><th class="n">% doanh số</th><th class="n">Doanh thu thực</th><th class="n">Lãi đóng góp</th></tr></thead><tbody>${CH.filter(x=>x.dt||x.pv||x.don||x.thuc).map(x=>`<tr><td><i class="tq3-dot" style="background:${x.c}"></i>${x.n}</td><td class="n">${x.dt?`<b>${tr(x.dt)}</b>`:'<span class="hint">chưa có số tiền</span>'}</td><td class="n">${x.dt&&x.pv?chg(x.dt,x.pv,0,1):x.pv?tr(x.pv):"—"}</td><td class="n">${nf(x.don)}</td><td class="n">${x.ads?tr(x.ads):"—"}</td><td class="n">${x.ads&&x.dt?pc(x.ads,x.dt):"—"}</td><td class="n">${x.thuc?tr(x.thuc):"—"}</td><td class="n">${x.lai!=null&&x.thuc?`<b>${tr(x.lai)}</b> · ${pc(x.lai,x.thuc)}`:"—"}</td></tr>`).join("")}<tr class="tq3-tot"><td>Tổng</td><td class="n">${tr(sT("dt"))}</td><td class="n">${chg(sT("dt"),sT("pv"),0,1)||"—"}</td><td class="n">${nf(sT("don"))}</td><td class="n">${tr(sT("ads"))}</td><td class="n">${pc(sT("ads"),sT("dt"))}</td><td class="n">${tThuc?tr(tThuc):"—"}</td><td class="n">${tThuc?`${tr(tLai)} · ${pc(tLai,tThuc)}`:"—"}</td></tr></tbody></table>`;
  /* cột phải: Việc cần xử lý + Cảnh báo & đề xuất, bấm dòng mở cửa sổ to */
  {const k=W.filter(w=>!tq3BoHas("tq",w[1]));W.splice(0,W.length,...k)}
  TQ2.V=V;TQ2.W=W;
  const VC2={red:"red",amb:"amb"},nAl=(V&&V.G?V.G.length:0)+W.length;
  const alV=!V?"":V.loading?`<h3>Việc cần xử lý</h3><p class="hint">Đang tải…</p>`:`<h3>Việc cần xử lý · ${V.G.length}</h3><div class="tq3-sub">${V.leo?V.leo+" cần CEO quyết · ":""}${V.n} việc${V.qh?" · "+V.qh+" quá hạn":""}</div>${V.G.length?V.G.map((g,gi)=>`<button type="button" class="tq3-al" data-tq3v="${gi}">${kpIco(g.k,VC2[g.c]||"")}<span class="tq3-at"><b>${esc(g.k)}</b><small>${esc(g.title)}</small></span>${g.over&&!g.team?`<span class="tq3-tg">trễ ${g.over} ngày</span>`:""}</button>`).join(""):`<p class="hint">Không có việc nào.</p>`}`;
  const alW=`<h3>Cảnh báo & đề xuất · ${W.length}</h3><div class="tq3-sub">xếp theo mức ảnh hưởng tới tiền và lãi</div>${W.length?W.map(([c,b,s,de],i)=>`<button type="button" class="tq3-al" data-tq3w="${i}">${kpIco("Cảnh báo",VC2[c]||"")}<span class="tq3-at"><b>${esc(b)}</b><small>${esc(s)}</small>${de?`<span class="tq3-dx">${esc(de)}</span>`:""}</span></button>`).join(""):`<p class="hint">Không có cảnh báo.</p>`}`;
  const html=`<div class="tq2"><!-- chị Hoa 10/12 (theo mẫu): hàng thẻ thay 4 nút; Tổng quan ở đây, các thẻ khác mở tab mới -->
    <div class="tq2-tabs"><button type="button" class="on">Tổng quan</button><button type="button" data-tq2go="pl">Lãi lỗ<i>↗</i></button><button type="button" data-tq2go="tien_lich">Dòng tiền<i>↗</i></button><button type="button" data-tq2sub="gia">Giá thành & cảnh báo<i>↗</i></button><button type="button" data-tq2cd>⚙ Thiết lập</button></div>
    <div class="tq3x${TQ2.hideAl?" closed":""}"><!-- CEO 11/12: nhãn tháng nằm trên cả hai cột, Việc cần làm ngang hàng ô số và cao bằng phần trên (giống trang TikTok) -->
    <div class="tq2-head"><span class="tq2-tag ${chot?"ok":""}">Tháng ${vn} · ${chot?"đã chốt":"dự kiến · chốt ngày 10/"+plYmAdd(N.ym,1).slice(5,7)}</span><button type="button" class="tq3-open" data-tq3al>Việc cần làm (${nAl})</button></div>
    <div>${kp}
    <div class="tq3-g tq3-src"><section class="card"><h2>Doanh số theo kênh</h2>${donut}</section>${qH}</div></div>
    <aside class="card tq3-side"><div class="tq3-ph"><h2>Việc cần làm</h2><button type="button" class="tq3-x" data-tq3hide>Ẩn</button></div>${alV}${alW}${tq3BoLine("tq")}</aside>
    <div class="tq3-bot">
    <section class="card tq3-pn" id="tq3-pn"${TQ2.mang?"":" hidden"}>${TQ2.mang?pnH(TQ2.mang):""}</section>
    <div class="tq3-g"><section class="card"><h2>Doanh số và quảng cáo theo ngày</h2>${chart}</section><section class="card"><h2>Lãi đóng góp theo kênh</h2>${laiH}</section></div>
    <div class="tq3-g">${cH}${q2}</div>
    <section class="card"><h2>Hiệu quả theo kênh</h2><div class="tq3-tw">${tb}</div></section>
    </div></div></div>`;
  m.innerHTML=html;
  /* chị Hoa 10/12: 4 nút đầu trang mở trang ở tab mới, Tổng quan vẫn giữ nguyên ở tab cũ */
  m.querySelectorAll(".tq2-tabs [data-tq2go]").forEach(b=>b.onclick=()=>hubTab(b.dataset.tq2go));
  m.querySelectorAll("[data-tq2go]:not(.tq2-tabs *)").forEach(b=>b.onclick=()=>tq2Go(b.dataset.tq2go));
  m.querySelectorAll("[data-tq2sub]").forEach(b=>b.onclick=()=>hubTab("exec",b.dataset.tq2sub));
  /* chị Hoa 10/12: Thiết lập mở cửa sổ ngay trên trang, không ra tab mới */
  m.querySelectorAll("[data-tq2cd]").forEach(b=>b.onclick=()=>tq2CaiDat());
  {const pc=document.querySelector("#popIn .tq2-cd"),pw=document.getElementById("pop");if(pc&&pw&&!pw.hidden&&!(pc.contains(document.activeElement)&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)))tq2CaiDat()}
  m.querySelectorAll("[data-tq2h]").forEach(b=>b.onclick=()=>tq2Go(HL[+b.dataset.tq2h].go));
  m.querySelectorAll(".tq2-note").forEach(n=>n.onclick=()=>n.classList.toggle("open"));
  tq3Bind(m);tq3BoBind(m);
}
/* 11/12 CEO: bấm việc / cảnh báo ở cột phải mở cửa sổ to — danh sách từng việc, nút mở trang xử lý, nút Giao việc (form giao xử lý có sẵn, canchi.js). */
const TQ3_WHO=s=>/nợ/i.test(s)?/phân phối|kinh doanh|sale/i:/âm kho|tồn kho/i.test(s)?/kho/i:/chứng từ|trả tiền|nhập giá|phiếu mua|trễ hàng|cần mua/i.test(s)?/kế toán|mua/i:/video|thẻ/i.test(s)?/content|media/i:/quảng cáo|hủy/i.test(s)?/digital|ads|sale/i:null;
/* CEO 11/12: nút "Bỏ qua" trong cửa sổ việc cần làm — bỏ rồi không hiện lại (lưu chung trên web: ai bỏ, lúc nào).
   Khóa = trang + tiêu đề, nên việc cùng tên mà số đổi (vd "13 SKU biên mỏng" thành "15 SKU…") vẫn hiện lại. Có dòng "Hiện lại" ở cuối cột. */
/* CEO 11/12 (tối): ô số các trang thẳng hàng — mỗi ý một dòng, không xuống dòng lửng; ô phụ có biểu đồ nhỏ theo ngày */
function tq3Ln(t){return t?String(t).split(" · ").filter(Boolean).map(x=>`<small class="tq3-s2" title="${String(x).replace(/<[^>]*>/g,"").replace(/"/g,"&quot;")}">${x}</small>`).join(""):""}
function tq3Sp(a,col){a=(a||[]).map(v=>isFinite(v)?+v:0);if(a.length<2||!a.some(Boolean))return "";const mx=Math.max(...a,1e-9),pts=a.map((q,i)=>`${(i*100/(a.length-1)).toFixed(2)},${(38-q/mx*34).toFixed(2)}`).join(" ");return `<svg class="tq3-sp" viewBox="0 0 100 40" preserveAspectRatio="none"><polygon points="0,40 ${pts} 100,40" fill="${col}" opacity=".12"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`}
function tq3Ft(t){return `<div class="tq3-ft">${t?`<span class="hint">${t}</span>`:""}</div>`}
const tq3BoK=(pg,t)=>pg+":"+String(t||"").replace(/\s+/g," ").trim();
function tq3BoHas(pg,t){try{return !!((D().ccBo||{})[tq3BoK(pg,t)])}catch(e){return false}}
function tq3BoCut(pg,A){const k=A.filter(x=>!tq3BoHas(pg,x.t));A.splice(0,A.length,...k);return A}
function tq3BoSet(pg,t){DB.mutate(ME.name,"bỏ qua cảnh báo: "+t,dt=>{dt.ccBo=dt.ccBo||{};dt.ccBo[tq3BoK(pg,t)]={at:nowISO(),by:ME.name}});closePop(true);toast("Đã bỏ qua, việc này không hiện lại");renderMain()}
function tq3BoLine(pg){let n=0;try{n=Object.keys(D().ccBo||{}).filter(k=>k.startsWith(pg+":")).length}catch(e){}
  return n?`<p class="hint" style="margin:10px 0 0">Đã bỏ qua ${n} việc · <a href="javascript:void 0" data-tq3boclr="${pg}">Hiện lại</a></p>`:""}
function tq3BoBind(m){m.querySelectorAll("[data-tq3boclr]").forEach(a=>a.onclick=()=>{const pg=a.dataset.tq3boclr;DB.mutate(ME.name,"hiện lại cảnh báo đã bỏ qua",dt=>{const b=dt.ccBo||{};Object.keys(b).forEach(k=>{if(k.startsWith(pg+":"))delete b[k]})});renderMain()})}
function tq3Md(kind,i){
  const V=TQ2.V,W=TQ2.W,run=f=>()=>{closePop(true);try{f&&f()}catch(e){console.error(e)}};
  let ic="",t="",s="",de="",go=null,job="",give=true,hd=[],rows=[],acts=[];
  if(kind==="v"){const g=V&&V.G&&V.G[i];if(!g)return;ic=kpIco(g.k,{red:"red",amb:"amb"}[g.c]||"");t=g.k;s=tq2Strip(g.title)+(g.sub&&g.sub!==g.title?" · "+tq2Strip(g.sub):"");
    go=()=>g.items[0].go();give=!g.team;job="Xử lý: "+tq2Strip(g.title);
    hd=["Việc","Chi tiết","Hạn","Quá hạn",""];acts=g.items.map(x=>()=>x.go());
    rows=g.items.map((x,j)=>`<tr><td class="w">${x.t}</td><td class="w hint">${x.s}</td><td>${x.han?"hạn "+esc(mhDM(x.han)):""}</td><td>${x.over>0?`<b class="t-red">quá ${x.over} ngày</b>`:""}</td><td class="n"><button type="button" class="btn sm" data-tq3i="${j}">${esc(x.btn||"Mở")}</button></td></tr>`)}
  else{const w=W&&W[i];if(!w)return;const [c,b,ss,d0,fn,L]=w;ic=kpIco("Cảnh báo",{red:"red",amb:"amb"}[c]||"");t=b;s=ss;de=d0;go=fn;job=(d0||"").replace(/^Đề xuất:\s*/,"")||b;
    if(L){hd=L[0];rows=L[1].map(r=>`<tr>${r.map((v,j)=>`<td class="${j?"n":"w"}">${esc(v)}</td>`).join("")}</tr>`)}}
  openPop(`<div class="tq3-md"><div class="tq3-mh">${ic}<div><h2>${esc(t)}</h2><p>${esc(s)}</p></div></div>${de?`<div class="tq3-mde">${esc(de)}</div>`:""}
   <div class="tq3-mact"><button type="button" class="btn pri" data-tq3go>Mở trang xử lý ↗</button>${give?`<button type="button" class="btn" data-tq3give>Giao việc</button>`:""}${kind==="w"?`<button type="button" class="btn" data-tq3bo>Bỏ qua</button>`:""}</div>
   ${rows.length?`<div class="tq3-tw"><table class="tq3-t"><thead><tr>${hd.map((h,j)=>`<th${j&&kind==="w"?' class="n"':""}>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`:""}</div>`);
  const p=document.getElementById("popIn");if(!p)return;
  p.querySelector("[data-tq3go]").onclick=run(go);
  const bb=p.querySelector("[data-tq3bo]");if(bb)bb.onclick=()=>tq3BoSet("tq",t);
  const gb=p.querySelector("[data-tq3give]");if(gb)gb.onclick=()=>ccGive({k:"tq3:"+kind+":"+t,t,s,de:job,who:TQ3_WHO(t+" "+s),goFn:go});
  p.querySelectorAll("[data-tq3i]").forEach(b=>b.onclick=run(acts[+b.dataset.tq3i]))}
/* bấm trong trang: mở / đóng chi tiết 4 mảng, mở cửa sổ việc, ẩn / hiện cột Việc cần làm */
function tq3Bind(m){
  const box=m.querySelector(".tq3x");if(!box)return;const pn=box.querySelector("#tq3-pn");
  const draw=()=>{box.querySelectorAll("[data-tq3o]").forEach(x=>x.classList.toggle("sel",x.dataset.tq3o===TQ2.mang));pn.hidden=!TQ2.mang;pn.innerHTML=TQ2.mang?TQ2.pnH(TQ2.mang):"";
    pn.querySelectorAll("[data-tq2go]").forEach(b=>b.onclick=()=>tq2Go(b.dataset.tq2go));pn.querySelectorAll(".tq2-note").forEach(n=>n.onclick=()=>n.classList.toggle("open"))};
  box.onclick=e=>{const el=s=>e.target.closest(s);let x;
    if((x=el("[data-tq3o]"))){TQ2.mang=TQ2.mang===x.dataset.tq3o?"":x.dataset.tq3o;draw();if(TQ2.mang)pn.scrollIntoView({behavior:"smooth",block:"nearest"})}
    else if(el("[data-tq3x]")){TQ2.mang="";draw()}
    else if((x=el("[data-tq3v]")))tq3Md("v",+x.dataset.tq3v);
    else if((x=el("[data-tq3w]")))tq3Md("w",+x.dataset.tq3w);
    else if(el("[data-tq3hide]")){if(innerWidth>1380){TQ2.hideAl=1;box.classList.add("closed")}else box.classList.remove("drawer")}
    else if(el("[data-tq3al]")){if(innerWidth>1380){TQ2.hideAl=0;box.classList.remove("closed")}else box.classList.toggle("drawer")}}}
{const _ex=PAGES.exec;PAGES.exec=function(m){
  const on=typeof HOST_MODE!=="undefined"&&HOST_MODE==="admin"&&typeof dhOk==="function"&&dhOk();
  if(on&&["kenh","thang"].includes(SUB.exec))SUB.exec="homnay";
  const r=_ex.apply(this,arguments);
  if(on&&(SUB.exec||"homnay")==="homnay"){try{tq2Page(m)}catch(e){console.error("Tổng quan mới lỗi, giữ trang cũ:",e)}}
  return r}}
(function(){if(typeof document==="undefined"||document.getElementById("tq2-css"))return;const s=document.createElement("style");s.id="tq2-css";s.textContent=`
.tq2{font-size:12.5px}.tq2 .hint{font-size:11.5px}
.tq2-tabs{display:flex;gap:2px;border-bottom:1px solid #e3e6ee;margin:-2px 0 12px}.tq2-tabs button{border:0;background:none;padding:9px 14px;font:inherit;font-size:14px;font-weight:500;color:#4b5563;border-bottom:2px solid transparent;margin-bottom:-1px;cursor:pointer;white-space:nowrap}.tq2-tabs button.on{color:#4b54d1;border-color:#4b54d1;cursor:default}.tq2-tabs button:not(.on):hover{color:#4b54d1}.tq2-tabs .sp{margin-left:auto}.tq2-tabs i{font-style:normal;font-size:11px;color:#98a2b3;margin-left:4px}.tq2 .card{margin:0 0 10px;padding:10px 12px}
.tq2-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:2px 0 10px}.tq2-head h1{font-size:19px;font-weight:800;margin:0;color:#1d3266}
.tq2-tag{font-size:11px;padding:2px 8px;border-radius:10px;font-weight:600;background:#fff3df;color:#c2810f}.tq2-tag.ok{background:#e2f5ec;color:#17915f}
.tq2-links{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}
.tq2-ch{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}.tq2-ch h2{font-size:13.5px;font-weight:700;margin:0}.tq2-ch>.hint{margin-left:auto}.tq2-ch a{color:#3b6fd8;cursor:pointer;font-size:12px;font-weight:600}
.tq2-sk{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.tq2-skt{display:flex;flex-direction:column;align-items:flex-start;text-align:left;font:inherit;color:inherit;background:#fff;border:1px solid #e5e9f0;border-left:4px solid #c9cfdb;border-radius:8px;padding:8px 10px;cursor:pointer}
.tq2-skt>span{font-size:12px;font-weight:600}.tq2-skt b{font-size:18px;font-weight:800;margin:3px 0 1px}.tq2-skt small{font-size:11.5px;color:#6b7590}
.tq2-skt.s-grn{border-left-color:#17915f}.tq2-skt.s-amb{border-left-color:#c2810f}.tq2-skt.s-red{border-left-color:#d63c3c;background:#fffafa}.tq2-skt.s-red b{color:#d63c3c}
.tq2-blks{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:10px}.tq2-blks .card{margin:0}.tq2-blk .tq2-ch a{margin-left:4px}
.tq2-kv{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed #eef1f6}.tq2-kv b{font-weight:700;text-align:right}
.tq2-note{margin-top:6px;font-size:11.5px;display:flex;gap:5px;align-items:flex-start;color:#4b5570}.tq2-note{cursor:pointer}.tq2-note>span{min-width:0;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tq2-note.open>span{white-space:normal}
.tq2-dot{width:7px;height:7px;border-radius:50%;margin-top:5px;flex:none;background:#b7bfcf}.tq2-dot.red{background:#d63c3c}.tq2-dot.amb{background:#e0a020}.tq2-dot.grn{background:#17915f}
.tq2-leo{font-size:11px;font-weight:700;color:#fff;background:#d63c3c;border-radius:10px;padding:2px 8px}
.tq2-g{border-top:1px solid #e5e9f0}.tq2-g:first-of-type{border-top:0}
.tq2-gs{display:grid;grid-template-columns:16px 110px 1fr auto auto;gap:10px;align-items:center;padding:7px 4px;cursor:pointer}.tq2-gs:hover{background:#f7f9fd}
.tq2-vg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.tq2-vt{display:flex;align-items:center;gap:10px;border:1px solid #e8ebf1;border-radius:9px;padding:8px 12px;cursor:pointer;min-width:0;background:#fff;font:inherit;text-align:left}
.tq2-vt:hover{border-color:#c7cbf5;background:#fafaff}.tq2-vt.on{border-color:#4b54d1;background:#f3f2ff}
.tq2-vt i{width:8px;height:8px;border-radius:50%;flex:none}.tq2-vt .k{font-size:13px;font-weight:600;white-space:nowrap;flex:none;width:96px}
.tq2-vt .t{font-size:13.5px;color:#1f2937;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}.tq2-vt .o{font-size:12px;color:#d92d20;white-space:nowrap;flex:none}
.tq2-vc .tq2-gl{margin-top:10px;border:1px solid #e8ebf1;border-radius:9px;padding:8px 12px}.tq2-vc .tq2-gl table{width:100%;margin:0}.tq2-glh{display:flex;align-items:center;gap:10px;margin-bottom:4px;min-width:0}.tq2-glh b{white-space:nowrap}.tq2-glh .hint{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tq2-glh .sp{display:none}
.tq2-vc .tq2-gl .tq2-gls{max-height:340px;overflow:auto}.tq2-vc .tq2-gl table{table-layout:fixed}.tq2-vc .tq2-gl td{white-space:nowrap;padding:5px 8px;overflow:hidden;text-overflow:ellipsis}.tq2-vc .tq2-gl td:nth-child(1){width:40%}.tq2-vc .tq2-gl td:nth-child(3){width:90px}.tq2-vc .tq2-gl td:nth-child(4){width:115px}.tq2-vc .tq2-gl td:nth-child(5){width:70px}
@media(max-width:1100px){.tq2-vg{grid-template-columns:1fr 1fr}}@media(max-width:640px){.tq2-vg{grid-template-columns:1fr}}
.tq2-ar{color:#6b7590;font-size:9px;transition:transform .15s}.tq2-g.open .tq2-ar{transform:rotate(90deg)}
/* gập: một dòng tiêu đề; bấm mới sổ tên chi tiết + nút Giao việc (chị Hoa 08/12) */.tq2-g:not(.open) .tq2-gt small,.tq2-g:not(.open) [data-tq2give]{display:none}.tq2-g:not(.open) .tq2-gs{padding:5px 4px}.tq2-gs .pill{text-align:center}.tq2-gt b{font-weight:700}.tq2-gt small{display:block;color:#6b7590;font-size:11.5px}
.tq2-over{color:#d63c3c;font-weight:700;white-space:nowrap;font-size:12px}.tq2-btns{display:flex;gap:5px}
.tq2-gl table{width:calc(100% - 26px);margin:0 0 8px 26px;border-collapse:collapse}.tq2-gl td{padding:4px 6px;border-bottom:1px solid #f0f2f6;font-size:12px}.tq2-gl td.n{text-align:right;white-space:nowrap}
.tq2-wa{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.tq2-w{border:1px solid;border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:3px;cursor:pointer}.tq2-w b{font-size:12.5px}.tq2-w span{font-size:11.5px;color:#56607a}.tq2-w i{font-style:normal;font-size:12px;font-weight:600;margin-top:2px}
.tq2-w.red{background:#fff4f4;border-color:#f6caca}.tq2-w.red b,.tq2-w.red i{color:#d63c3c}.tq2-w.amb{background:#fff9ec;border-color:#f3dcab}.tq2-w.amb b,.tq2-w.amb i{color:#9a6508}.tq2-w.blu{background:#f2f6fe;border-color:#cfdbf7}.tq2-w.blu b,.tq2-w.blu i{color:#3b6fd8}
@media(max-width:1100px){.tq2-sk{grid-template-columns:repeat(3,1fr)}.tq2-blks{grid-template-columns:repeat(2,1fr)}.tq2-wa{grid-template-columns:1fr 1fr}}
@media(max-width:640px){.tq2-sk,.tq2-blks{grid-template-columns:1fr 1fr}.tq2-wa{grid-template-columns:1fr}.tq2-gs{grid-template-columns:14px 1fr}.tq2-gs .pill,.tq2-over,.tq2-btns{grid-column:2}}
/* bố cục dashboard 11/12 */
.tq3x{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:0 12px;align-items:stretch}.tq3x>div{min-width:0}.tq3x>.tq2-head,.tq3x>.tq3-bot{grid-column:1/-1}.tq3x.closed{grid-template-columns:minmax(0,1fr)}.tq3x.closed>aside{display:none}
.tq3x .card{margin:0 0 10px;min-width:0}.tq3x h2{font-size:14px;font-weight:700;margin:0 0 8px}.tq3x .tq2-head{margin:0 0 10px}
.tq3-kp{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:10px}.tq3-kp .card{margin:0}
.tq3-k small,.tq3-tile small{display:block;color:#6b7280;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tq3x .tq3-k,.tq3x .tq3-tile{padding:14px 16px;position:relative}.tq3-k .tq3-sd{position:absolute;top:10px;right:10px}.tq3-ft .hint,.tq3-ft span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tq3-k .tq3-s2{margin-top:2px;font-size:11.5px}.tq3-ck{cursor:pointer}.tq3-ck:hover{border-color:#4b54d1}
.tq3-hd{display:flex;gap:9px;align-items:center}.tq3-hd small,.tq3-hd h2{margin:0;flex:1;min-width:0}.tq3-hd small{line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:normal}.tq3x .tq3-hd{min-height:30px;gap:7px}.tq3x .tq3-hd .kpic{width:26px;height:26px;flex:none}.tq3-k .tq3-hd{padding-right:6px}.tq3-src .tq3-tile .tq3-sp{flex:1 1 42px;height:auto;min-height:42px}.tq3-src .tq3-tile .tq3-ft{flex:1 1 42px;height:auto}.tq3-sd{width:9px;height:9px;border-radius:50%;flex:none}
.tq3-v{font-size:23px;font-weight:700;margin:4px 0 2px;white-space:nowrap}.tq3-up{color:#17915f}.tq3-dn{color:#d92d20}
.tq3-g{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:10px;margin-bottom:10px}.tq3-g>.card,.tq3-g>.tq3-q>.card{margin:0}.tq3-src{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}.tq3-src>.tq3-q{grid-auto-rows:1fr;align-content:stretch}.tq3-src .tb-donut{width:160px;height:160px}.tq3-src .tb-donut:after{inset:30px}
.tq3-q{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-content:start}.tq3-tile{cursor:pointer;position:relative}.tq3-tile:hover{border-color:#4b54d1}.tq3-tile.sel{outline:2px solid #4b54d1;background:#f6f6fe}
.tq3-tile{display:flex;flex-direction:column}.tq3-go{margin-top:auto;padding-top:8px;text-align:center;font-size:12px;color:#4b54d1;font-weight:600}.tq3-tile.sel .tq3-go{color:#2f37b0}.tq3-sp{width:100%;height:42px;display:block;margin-top:4px}.tq3-ft{height:42px;display:flex;align-items:flex-end;font-size:12px}
.tq3-donut{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:center}.tq3-donut>svg{width:170px;flex:none}.tq3-donut>table{flex:1 1 340px}
.tq3-dot{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:7px}.tq3-t{width:100%;border-collapse:collapse}.tq3-t th{text-align:left;font-size:11.5px;font-weight:500;color:#6b7280;padding:6px 5px;white-space:nowrap}
.tq3-t td{font-size:13px;padding:8px 5px;border-top:1px solid #eef0f5;white-space:nowrap}.tq3-t .n{text-align:right}.tq3-t td.w{white-space:normal}.tq3-tot td{font-weight:700;background:#f8f9fc}.tq3-tw{overflow-x:auto}
.tq3-svg{width:100%;height:auto}.tq3-svg text{font-size:11px;fill:#8a91a5}.tq3-lg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:#6b7280;margin-bottom:4px}.tq3-lg span{display:inline-flex;gap:6px;align-items:center}.tq3-lg i{width:10px;height:10px;border-radius:3px}
.tq3-rate{display:grid;grid-template-columns:minmax(90px,170px) minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid #eef0f5;font-size:13px}.tq3-bar{height:8px;border-radius:5px;background:#eef0f6}.tq3-bar i{display:block;height:8px;border-radius:5px}
.tq3-nt{margin-top:8px;font-size:12px;color:#9a6508;background:#fff9ec;border-radius:8px;padding:7px 10px}
.tq3-pn{border:2px solid #4b54d1}.tq3-ph{display:flex;align-items:center;gap:10px;margin-bottom:10px}.tq3-ph h2{margin:0 auto 0 0}.tq3-ph a{color:#4b54d1;cursor:pointer;font-size:12.5px;font-weight:600}
.tq3-x{border:0;background:#f2f3f8;border-radius:8px;padding:5px 11px;cursor:pointer;font:inherit}
.tq3-mets{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:9px;margin-bottom:10px}.tq3-mets>.tq2-kv{display:flex;flex-direction:column;justify-content:flex-start;border:1px solid #e8eaf1;border-radius:10px;padding:9px 12px;background:#fff}
.tq3-mets>.tq2-kv span{color:#6b7280;font-size:12px}.tq3-mets>.tq2-kv b{text-align:left;font-size:17px}.tq3-mets>.tq2-note,.tq3-mets>.tq3-lg,.tq3-mets>.tq3-svg{grid-column:1/-1}
.tq3-open{display:none;margin-left:auto;background:#4b54d1;color:#fff;border:0;border-radius:9px;padding:7px 13px;cursor:pointer;font:inherit}.tq3x.closed .tq3-open{display:block}
.tq3-side{overflow:auto;contain:size}.tq3-side h3{font-size:13.5px;margin:12px 0 0}.tq3-sub{font-size:11.5px;color:#6b7280;margin-bottom:4px}
.tq3-al{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;border-top:1px solid #eef0f5;padding:9px 4px;cursor:pointer;border-radius:8px}.tq3-al:hover{background:#f6f6fe}
.tq3-at{flex:1;min-width:0}.tq3-at b{display:block;font-size:13px}.tq3-at small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;color:#6b7280;font-size:12px}.tq3-dx{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:11.5px;color:#4b54d1;margin-top:3px}.tq3-tg{font-size:11.5px;color:#d92d20;white-space:nowrap}
.tq3-md{background:#fff;border-radius:12px;padding:16px 18px}.tq3-mh{display:flex;gap:12px;align-items:flex-start;margin-bottom:12px;padding-right:40px}.tq3-mh h2{font-size:18px;margin:0}.tq3-mh p{margin:3px 0 0;color:#6b7280}
.tq3-mde{background:#f3f4fe;border-radius:10px;padding:10px 12px;color:#3b42b0;margin-bottom:12px}.tq3-mact{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
@media(max-width:1380px){.tq3x,.tq3x.closed{grid-template-columns:minmax(0,1fr)}.tq3x>aside{display:none;position:fixed;right:0;top:0;bottom:0;width:300px;max-height:none;z-index:60;box-shadow:-10px 0 30px rgba(20,24,50,.18);margin:0}.tq3x.drawer>aside{display:block}.tq3-open{display:block}}
@media(max-width:1100px){.tq3-kp{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:900px){.tq3-g,.tq3-src{grid-template-columns:minmax(0,1fr)}.tq3-kp{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;document.head.appendChild(s)})();
