/* =====================================================================
   TỔNG QUAN DIGITAL (CEO duyệt demo 07/12): kết luận một dòng · dải 8 số · bảng xếp hạng nhân sự ·
   nhận định + đề xuất (bấm mở chi tiết, có Giao việc) · top 5 sản phẩm bán chạy. Bảng chỉ hiện số, bấm "So sánh hiệu quả" mới hiện tăng giảm.
   ===================================================================== */
const ADQ={cmp:false,met:"rev",who:"",sp:{}};
const ADQ_COL={"Việt Anh":"#2457c5","Thảo":"#0f9b8e","Duẩn":"#d9822b"};
/* So với kỳ trước. Kỳ bắt đầu mùng 1 trong một tháng: so cùng các ngày của tháng trước (cả tháng đã khép thì so cả tháng trước); kỳ khác: so quãng cùng độ dài ngay trước. Hôm nay chưa trọn ngày nên không đem so. */
function adfPrev(D,days){
  const today=iso(new Date()),cur=days.filter(k=>k<today);if(!cur.length)return null;
  const f=pdate(PERIOD.from),t=pdate(PERIOD.to),n=Math.round((pdate(cur[cur.length-1])-f)/864e5)+1;let pf,pt;
  if(PERIOD.from.slice(8)==="01"&&PERIOD.from.slice(0,7)===PERIOD.to.slice(0,7)){
    const y=f.getFullYear(),m=f.getMonth(),whole=PERIOD.to<today&&PERIOD.to===iso(new Date(y,m+1,0)),pn=new Date(y,m,0).getDate();
    pf=iso(new Date(y,m-1,1));pt=iso(new Date(y,m-1,whole?pn:Math.min(n,pn)))}
  else{const len=Math.round((t-f)/864e5)+1,a=addD(f,-len);pf=iso(a);pt=iso(addD(a,n-1))}
  const prev=D.keys.filter(k=>k>=pf&&k<=pt),need=Math.round((pdate(pt)-pdate(pf))/864e5)+1;
  return {cur,prev,pf,pt,ok:prev.length>=need*.8};
}
const adqSum=L=>{const s=adfSum(L);return Object.assign(s,{pre:s.rev?s.spend/s.rev:0,aov:s.orders?s.rev/s.orders:0,cr:s.msgs?s.orders/s.msgs:0})};
/* 18/12 chị Hoa: số tiền ở chi tiết Tổng quan Digital hiện đủ đồng; chỉ gọn thành "…tr" khi lệch dưới 50.000đ so với số triệu tròn (199.980.000 → 200tr; 199.500.000 giữ nguyên). */
const adoMn=n=>{if(!n)return "0";if(Math.abs(n)<1e6)return money(n);const m=Math.round(n/1e6)*1e6;return Math.abs(n-m)<=50000?money(m):nf(Math.round(n))+"đ"};
const ADQ_CSS=`<style>
.adq .card{margin-bottom:12px}.adq .up{color:#087a55;font-weight:600}.adq .dn{color:#c92a2a;font-weight:600}.adq td .dn,.adq td .up{display:inline}
.adq-kp{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));padding:0}.adq-k{padding:12px 14px;border-left:1px solid var(--line,#e6e9f2)}.adq-k:first-child{border:0}.adq-k .l,.adq-k .s{font-size:12px;color:var(--muted)}.adq-k .v{font-size:19px;font-weight:700;margin:2px 0;white-space:nowrap}.adq-k .s{line-height:18px;min-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.adq .adq-k .kchg{display:inline;margin:0;padding:0;font-size:11.5px;line-height:18px}
.adq table{font-size:12.5px;width:100%}.adq th,.adq td{padding:7px 6px;white-space:nowrap}.adq th{white-space:nowrap;line-height:1.25}.adq td:first-child{white-space:normal;min-width:120px;max-width:190px}.adq td:first-child b,.adq td:nth-child(2) b{font-weight:600}.adq .card-h.pad{flex-wrap:nowrap;align-items:flex-start}.adq .card-h.pad>div:first-child{flex:1;min-width:0}.adq .card-h.pad .adq-seg{flex:none;flex-wrap:nowrap}.adq .card-h.pad .adq-seg .btn{padding:6px 12px;font-size:13px}.adq td small{display:block}.adq tr.clk{cursor:pointer}.adq tr.on td{background:#edf3ff}.adq tr.tot td{font-weight:700;background:#f7f9fd}
.adq th,.adq td{white-space:nowrap}.adq .adq-scr{max-height:236px;overflow:auto}.adq .adq-scr thead tr.grp th{position:static;font-size:11.5px;color:#4a5263;padding:6px 6px 3px;text-align:center}.adq tr.grp th.gp{border-bottom:2px solid #c9dafb}.adq tr.grp th.ge{border-bottom:2px solid #e3e7ee}.adq td.adq-rk{color:var(--muted);font-weight:600;width:1%;min-width:0!important;padding-right:2px}.adq tr.grp th:first-child,.adq thead tr:not(.grp) th:first-child{width:1%}.adq .adq-scr thead tr:not(.grp) th:first-child{text-align:right}.adq .adq-scr thead th{position:sticky;top:0;z-index:2;background:#fff}.adq .adq-scr tr.tot td{position:sticky;bottom:0;z-index:1;box-shadow:0 -1px 0 #e6e9f2}.adq tr.phu td{padding-top:4px;padding-bottom:4px;font-size:12px;color:#7a8190}.adq tr.phu td b{font-weight:500}
.adq-dat .adq-bar{display:inline-block;width:90px;height:6px;vertical-align:middle;margin-right:10px;flex:none;background:#edf0f3}.adq-dat em{font-style:normal;font-weight:600;display:inline-block;min-width:34px;text-align:right}.adq-prg{width:175px;min-width:150px}.adq-gl{display:flex;align-items:center;gap:6px}.adq-bar{flex:1;position:relative;height:8px;background:#e9edf6;border-radius:5px}.adq-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:5px}.adq-bar b{position:absolute;top:-3px;bottom:-3px;width:2px;background:#14213d}.adq-sub{font-size:11px;color:var(--muted);margin-top:3px;white-space:normal}
.adq-tag{display:inline-block;border-radius:20px;padding:0 8px;font-size:11.5px;font-weight:600;line-height:19px}.adq-tag.g{background:#e3f6ee;color:#087a55}.adq-tag.a{background:#fff2dc;color:#8f5c00}.adq-tag.r{background:#fde8e8;color:#b42323}
.adq-dot{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}
.adq-two{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px}.adq-two>.card{min-width:0}.adq-two svg{width:100%;height:auto;display:block}
.adq-seg{display:inline-flex;gap:4px;margin-left:auto;flex-wrap:wrap}
.adq-vd{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;padding:6px 12px;border-left:3px solid #12a174;background:#effaf5;border-radius:10px;margin-bottom:8px}.adq-vd.a{border-color:#e6a23c;background:#fff8ec}.adq-vd.r{border-color:#d9534f;background:#fdf1f1}.adq-vd b{font-size:13px}.adq-vd span{color:#3d4656;font-size:12px}
.adq-how{font-size:12px;color:var(--muted);margin:-4px 4px 12px}
.adq-two2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-bottom:12px}.adq-two2>.card{margin:0}
.adq-ls{list-style:none;margin:0;padding:0 16px 8px}.adq-ls li{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line,#edf0f3);cursor:pointer}.adq-ls li:first-child{border-top:0}.adq-ls li>i{flex:none;width:8px;height:8px;border-radius:50%}.adq-ls li b{font-weight:600;flex:0 1 auto}.adq-ls li .hint{flex:1}.adq-ls li:hover b{color:#1d6fe8}.adq-ls .go{margin-left:auto;color:#b6bccb;font-size:18px;line-height:1}
.adq-al{display:flex;gap:9px;padding:9px 0;border-bottom:1px solid var(--line,#eef1f7)}.adq-al:last-child{border:0}.adq-al i{flex:none;width:8px;height:8px;border-radius:50%;margin-top:6px}
.adq .adp-tx{padding:5px 7px;border:1px solid var(--line,#d5d7ea);border-radius:8px;font:inherit;background:var(--surface,#fff);color:inherit;width:100%}
.adq-ar{display:inline-block;width:16px;color:#5b50d6}.adq tr.adq-con td{color:#3d4656;background:#fcfcff;padding-top:5px;padding-bottom:5px}.adq tr.adq-con.kem td{color:#7a8194}.adq-lo{display:inline-block;margin:0 8px 0 16px;border-radius:5px;padding:0 7px;font-size:11.5px;background:#e9e7ff;color:#4a40c4}.adq tr.kem .adq-lo{background:#eef0f4;color:#6b728c}
.adq details>summary{cursor:pointer;font-weight:600;padding:10px 2px}
@media(max-width:1200px){.adq table{font-size:11.5px}.adq th,.adq td{padding:6px 4px}.adq th{font-size:10.5px}.adq-prg{width:130px;min-width:122px}}
@media(max-width:1100px){.adq-kp{grid-template-columns:repeat(4,minmax(0,1fr))}.adq-k:nth-child(5){border-left:0}.adq-k:nth-child(n+5){border-top:1px solid var(--line,#e6e9f2)}}
@media(max-width:960px){.adq-two,.adq-two2{grid-template-columns:1fr}}
@media(max-width:560px){.adq-kp{grid-template-columns:repeat(2,1fr)}.adq-k{border-left:0}.adq-k:nth-child(even){border-left:1px solid var(--line,#e6e9f2)}.adq-k:nth-child(n+3){border-top:1px solid var(--line,#e6e9f2)}.adq-k .v{font-size:18px}}
</style>`;
function adqChart(D,days,prevDays){
  const MET={rev:["Doanh số",money],spend:["Chi QC",money],orders:["Đơn",v=>nf(Math.round(v))],pct:["% CP sau thuế",v=>Math.round(v*100)+"%"]},k=ADQ.met,[label,f]=MET[k];
  const val=d=>adqSum(adfAgg(D,[d]).C.filter(x=>!ADQ.who||x.owner===ADQ.who))[k],a=days.map(val),b=prevDays.map(val),n=Math.max(a.length,b.length,1),mx=(Math.max(...a,...b)||1)*1.12;
  const narrow=innerWidth<560,W=narrow?420:760,H=narrow?240:280,x=i=>n<2?(50+W)/2:62+i*(W-74)/(n-1),y=v=>H-24-v/mx*(H-36),col=ADQ_COL[ADQ.who]||"#2457c5";
  const line=(v,c,d,w)=>v.length?`<polyline fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-dasharray="${d}" points="${v.map((z,i)=>x(i)+","+y(z)).join(" ")}"/>`:"";
  let g="";for(let j=0;j<=4;j++){const v=mx*j/4;g+=`<line x1="62" x2="${W-12}" y1="${y(v)}" y2="${y(v)}" stroke="#eef1f8"/><text x="56" y="${y(v)+4}" font-size="11" fill="#6b7590" text-anchor="end">${v?f(v):0}</text>`}
  const step=Math.max(1,Math.ceil(n/(narrow?5:11)));for(let i=0;i<n;i+=step)g+=`<text x="${x(i)}" y="${H-7}" font-size="11" fill="#6b7590" text-anchor="middle">${days[i]?+days[i].slice(8):i+1}</text>`;
  const dots=a.map((z,i)=>`<circle cx="${x(i)}" cy="${y(z)}" r="${a.length<3?5:3}" fill="${col}"><title>${vnd(days[i]).slice(0,5)}: ${f(z)}${prevDays[i]?" · kỳ trước "+vnd(prevDays[i]).slice(0,5)+": "+f(b[i]):""}</title></circle>`).join("");
  const pdots=b.length<2?b.map((z,i)=>`<circle cx="${x(i)}" cy="${y(z)}" r="5" fill="#fff" stroke="#a8b1ca" stroke-width="2"><title>kỳ trước ${vnd(prevDays[i]).slice(0,5)}: ${f(z)}</title></circle>`).join(""):"";
  return `<section class="card"><div class="card-h"><div><h2>${label} theo ngày · ${esc(ADQ.who||"Cả nhóm")}</h2><span class="hint">${!b.length?"chưa có kỳ trước":n<2?"chấm đặc: kỳ này · chấm rỗng: kỳ trước":"nét liền: kỳ này · nét đứt: kỳ trước"}</span></div><div class="adq-seg">${Object.entries(MET).map(([m,v])=>`<button class="btn${m===k?" pri":""}" data-adq="met" data-v="${m}">${v[0]}</button>`).join("")}</div></div><svg viewBox="0 0 ${W} ${H}">${g}${line(b,"#a8b1ca","5 4",1.8)}${line(a,col,"",2.4)}${pdots}${dots}</svg></section>`;
}
/* Số để đối chiếu với báo cáo của Lead Digital (CEO duyệt mẫu 08/12): chi sau thuế, đơn xác nhận trong ngày theo Pancake và giá trị đơn theo đúng số đó,
   giá một data (quảng cáo chuyển đổi) tách khỏi giá một tin nhắn (quảng cáo tin nhắn). */
function adfDcVals(days,L){
  if(typeof fbsLoad==="function")fbsLoad();
  const X=(typeof FBS!=="undefined"&&FBS.raw&&FBS.raw.xn)||{},du=days.length&&days.every(k=>X[k]),don=du?sum(days,k=>X[k].don):0,dt=du?sum(days,k=>X[k].dt):0;
  const S=f=>adfSum(L.filter(x=>x.spend&&f(x)));
  return {du,don,dt,lead:S(x=>x.typ!=="Tin nhắn"),mess:S(x=>x.typ==="Tin nhắn"),sp:sum(L,x=>x.spend)};
}
function adfDoiChieu(days,L){
  if(typeof fbsLoad==="function")fbsLoad();
  const X=(typeof FBS!=="undefined"&&FBS.raw&&FBS.raw.xn)||{},du=days.length&&days.every(k=>X[k]),don=du?sum(days,k=>X[k].don):0,dt=du?sum(days,k=>X[k].dt):0;
  const S=f=>adfSum(L.filter(x=>x.spend&&f(x))),lead=S(x=>x.typ!=="Tin nhắn"),mess=S(x=>x.typ==="Tin nhắn"),sp=sum(L,x=>x.spend),d=v=>nf(Math.round(v))+"đ";
  const o=(l,v,s)=>`<div class="adq-k"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  return `<style>.adq-dc{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding:0;margin-bottom:12px}.adq-dc .adq-k{padding:10px 14px;border-left:1px solid var(--line,#e6e9f2)}.adq-dc .adq-k:first-child{border:0}.adq-dc .l,.adq-dc .s{font-size:12px;color:var(--muted)}.adq-dc .v{font-size:19px;font-weight:700;white-space:nowrap}</style><section class="card adq-dc">`
    +o("Chi quảng cáo sau thuế",money(sp*1.1),"trước thuế "+money(sp))
    +o("Đơn xác nhận trong ngày",du?nf(don):"—",du?"Pancake, cả kênh Facebook":"chưa đủ số Pancake cho kỳ này")
    +o("Giá trị đơn xác nhận TB",don?d(dt/don):"—",don?"doanh thu "+money(dt):"&nbsp;")
    +o("Giá một data",lead.msgs?d(lead.giaMsg):"—",nf(Math.round(lead.msgs))+" data · quảng cáo chuyển đổi")
    +o("Giá một tin nhắn",mess.msgs?d(mess.giaMsg):"—",nf(Math.round(mess.msgs))+" tin · quảng cáo tin nhắn")
    +`</section>`;
}
/* Top sản phẩm tách dung tích (CEO duyệt demo 08/12): khác mùi gộp một, khác dung tích tách riêng, hàng khác bán cùng ghi "Bán kèm", không kê quà tặng.
   Số theo mã hàng: đơn gắn chiến dịch (cpp) + đơn inbox từ page (fbp), cùng cách gán sản phẩm như adfAgg. */
const adqDt=n=>{const m=String(n||"").toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*(ml|kg|lít|g|l)(?![a-zà-ỹ])/);return m?m[1]+(m[2]==="lít"?"l":m[2]):""};
/* món bán kèm lặt vặt (dưới 500k trong kỳ) gộp một dòng cho gọn, như bản mẫu */
const adqGop=L=>{const it=L.filter(x=>x.kem&&x.rev<5e5);return it.length<2?L:L.filter(x=>!(x.kem&&x.rev<5e5)).concat({kem:true,ten:`Hàng khác (${it.length} loại)`,rev:it.reduce((a,x)=>a+x.rev,0),don:it.reduce((a,x)=>a+x.don,0)})};
function adqDong(D,days){
  const R={};
  const add=(sp,r,don)=>{const ten=String(r.name||r.code||"").trim();if(!sp||!(r.revenue>0)||/(^|\s)(chổi|cọ|quà|tặng)(\s|$)/i.test(ten))return;
    const q=adfMessProd(r.code),kem=q!==sp,dt=adqDt(ten),key=!kem?"="+dt:q!=="INBOX"?q+" "+dt:ten.toLowerCase();
    const P=R[sp]||(R[sp]={}),x=P[key]||(P[key]={kem,ten:!kem?dt:q!=="INBOX"?((ADF_PROD[q]||q)+" "+dt).trim():ten===ten.toUpperCase()?ten[0]+ten.slice(1).toLowerCase():ten,rev:0,don:0,ma:{}});
    x.rev+=r.revenue;x.don+=don;x.ma[String(r.code||ten).toUpperCase()]=1};
  days.forEach(k=>{const d=D.days[k]||{};
    (d.cpp||[]).forEach(r=>{const nm=D.names[r.campaign_id];if(nm)add(adfParse(nm.name,nm.account).prod,r,(r.orders||0)-(r.canceled||0))});
    (d.fbp||[]).forEach(r=>{if(adfPageWho(r.page,k)){const p=adfMessProd(r.code);if(p!=="INBOX")add(p,r,r.orders||0)}})});
  return Object.fromEntries(Object.entries(R).map(([sp,P])=>[sp,Object.values(P).map(x=>(x.kem||x.ten?x:Object.assign(x,{ten:"Chưa ghi dung tích"+(Object.keys(x.ma).length>1?` (${Object.keys(x.ma).length} mùi)`:"")}))).sort((a,b)=>a.kem-b.kem||b.rev-a.rev)]).map(([sp,L])=>[sp,adqGop(L)]));
}
function adfOverview(){
  const ADQ_P=adfPeople();adfLoad();if(!(ADF.raw&&ADF.raw.days))return null;const D=adfData();if(!D.keys.length)return null;
  /* Chỉ tính ngày đã trọn: ngày đang chạy (hôm nay, hoặc ngày máy mới kéo dở) không đưa vào số, bảng, biểu đồ. Kỳ chỉ có ngày đang chạy thì mới hiện và ghi rõ. */
  const all=D.keys.filter(k=>k>=PERIOD.from&&k<=PERIOD.to),td=iso(new Date()),pulled=iso(new Date(D.at)),cut=pulled<td?pulled:td,whole=all.filter(k=>k<cut),running=!whole.length,days=running?all:whole;
  if(!days.length)return `<div class="note">Chưa có số quảng cáo tự động trong kỳ ${esc(pLabel())}. Số có từ ${vnd(D.keys[0])} đến ${vnd(D.last)}: chọn "Tháng này" hoặc "7 ngày qua" ở thanh trên.</div>`;
  const {C}=adfAgg(D,days),L=C.filter(x=>x.spend||x.rev),T=adqSum(L);
  /* Doanh số chốt, % CP: theo chiến dịch như cũ. Doanh số thực (đơn đã nhận) tính theo NGUỒN ĐƠN, khớp Pancake (CEO 09/12) */
  const NG=adfNguon(D,days),ngW=(s,w)=>{s.real=w==null?NG.tot.real:(NG.by[w]||{real:0}).real;return s};ngW(T,null);
  const PV=adfPrev(D,days),okPV=!!(PV&&PV.ok),aggL=ks=>adfAgg(D,ks).C.filter(x=>x.spend||x.rev),PC=okPV?aggL(PV.cur):null,PP=okPV?aggL(PV.prev):null;
  const dm=k=>vnd(k).slice(0,5),pc1=v=>(v*100).toFixed(1).replace(".",",")+"%",dong=v=>nf(Math.round(v))+"đ";
  const two=f=>okPV?[adqSum(PC.filter(f)),adqSum(PP.filter(f))]:null;
  const chgOf=(p,k,inv)=>p&&p[0][k]&&p[1][k]?exChg(p[0][k],p[1][k],inv):"";
  /* 1) dải số */
  const TT=two(()=>true);
  /* 18/12 chị Hoa duyệt demo: gom 13 ô số thành 3 nhóm (Kết quả bán hàng · Chi phí quảng cáo · Hiệu quả), mỗi nhóm một số chính, có icon nhỏ. Không bỏ, không đổi số nào; thêm Tỷ lệ hoàn. */
  const V=adfDcVals(days,L),FA=(typeof fbdAgg==="function"&&typeof DAYD!=="undefined"&&DAYD.fb)?fbdAgg(days):null,hoanR=FA&&(FA.giao+FA.hoan)?FA.hoan/(FA.giao+FA.hoan):null,hoanMax=typeof FBBC_HOAN!=="undefined"?FBBC_HOAN:0.09;
  const IC={dollar:'<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',cart:'<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',tag:'<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1"/>',ok:'<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',card:'<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>',pct:'<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',up:'<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',msg:'<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',db:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',back:'<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>'};
  const ic=(n,c)=>`<svg class="adq-i" viewBox="0 0 24 24" fill="none" stroke="${c||"currentColor"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
  const ln=(i,l,v,c)=>`<div class="adq-ln"><span>${ic(i)}${l}</span><b>${v}${c?" "+c:""}</b></div>`,dg=v=>nf(Math.round(v))+"đ";
  const grp=(i,col,t,hero,sub,lines)=>`<div class="adq-gp"><h3><span class="adq-hi" style="background:${col}1f;color:${col}">${ic(i,col)}</span>${t}</h3><div class="adq-hero">${hero}</div><div class="adq-hs">${sub}</div><div class="adq-ls">${lines}</div></div>`;
  const kyT=(k,f)=>TT&&TT[1][k]?` · kỳ trước ${f(TT[1][k])}`:"";
  const strip=`<style>.adq-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:12px}.adq-gp{background:var(--card,#fff);border:1px solid var(--line,#e6e9f2);border-radius:14px;padding:16px 18px}.adq-gp h3{margin:0;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#4b54d1;display:flex;align-items:center;gap:8px}.adq-hi{width:24px;height:24px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center}.adq-hi .adq-i{width:14px;height:14px}.adq-hero{font-size:30px;font-weight:700;margin-top:8px;white-space:nowrap}.adq-hs{font-size:12px;color:var(--muted)}.adq-ls{margin-top:10px;border-top:1px solid var(--line,#e6e9f2)}.adq-ln{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:8px 0;border-bottom:1px dashed var(--line,#e6e9f2);font-size:13px}.adq-ln:last-child{border-bottom:0}.adq-ln>span{display:flex;align-items:center;gap:6px;color:var(--muted)}.adq-ln .adq-i{width:13px;height:13px;opacity:.75;flex:none}.adq-ln b{font-weight:600;white-space:nowrap}@media(max-width:900px){.adq-g3{grid-template-columns:1fr}}</style><div class="adq-g3">`
    +grp("cart","#2e9d57","Kết quả bán hàng",money(T.rev),"Doanh số "+(chgOf(TT,"rev",0)||"")+kyT("rev",money),
      ln("ok","Đơn chốt",nf(Math.round(T.orders)),chgOf(TT,"orders",0))+ln("tag","Giá trị đơn TB",dong(T.aov),chgOf(TT,"aov",0))+ln("ok","Đơn xác nhận trong ngày",V.du?nf(V.don):"—")+ln("tag","Giá trị đơn xác nhận TB",V.don?dong(V.dt/V.don):"—")+ln("back","Tỷ lệ hoàn (cả kênh Facebook)",hoanR==null?"—":`<span class="${hoanR>hoanMax?"dn":""}">${pc1(hoanR)}</span>`))
    +grp("card","#f28c1f","Chi phí quảng cáo",money(T.spend),"Chi quảng cáo trước thuế "+(chgOf(TT,"spend",1)||"")+kyT("spend",money),
      ln("card","Chi quảng cáo sau thuế",money(V.sp*1.1))+ln("pct","% CP trước thuế",pc1(T.pre),chgOf(TT,"pre",1))+ln("pct","% CP sau thuế",pc1(T.pct),chgOf(TT,"pct",1))+ln("dollar","Chi phí mỗi đơn",dong(T.cpo),chgOf(TT,"cpo",1)))
    +grp("up","#17915f","Hiệu quả",adlR(T.roas),"ROAS "+(chgOf(TT,"roas",0)||"")+kyT("roas",adlR),
      ln("db","Giá một data",V.lead.msgs?dg(V.lead.giaMsg):"—")+ln("db","Data quảng cáo chuyển đổi",nf(Math.round(V.lead.msgs)))+ln("msg","Giá một tin nhắn",V.mess.msgs?dg(V.mess.giaMsg):"—")+ln("msg","Tin nhắn quảng cáo",nf(Math.round(V.mess.msgs))))
    +`</div>`;
  /* 2) bảng */
  const cell=(v,p,k,inv)=>`<td class="n">${v}${ADQ.cmp&&p?`<small>${chgOf(p,k,inv)}</small>`:""}</td>`;
    const HD=`<th class="n" title="Doanh số chốt, theo chiến dịch">Doanh số</th><th class="n" title="Đơn đã nhận, không gồm hoàn. Chốt khoảng ngày 10 tháng sau; trước đó là số tạm">Doanh số thực${NG.tam?" (tạm)":""}</th><th class="n">Chi QC</th><th class="n">% CP trước thuế</th><th class="n" title="Chi quảng cáo cộng thuế 10% chia doanh số">% CP sau thuế</th><th class="n">Data</th><th class="n">Giá data</th><th class="n">Đơn</th><th class="n">Tỉ lệ chốt</th><th class="n">TB đơn</th><th class="n">Chi / đơn</th><th class="n">ROAS</th>`;
  const cols=(s,p,cap)=>{const h=s.spend>0,q=h?p:null,d=s.msgs>0;return cell(s.rev?adoMn(s.rev):"—",p,"rev")+cell(s.real?adoMn(s.real):"—",null,"real")+cell(h?adoMn(s.spend):"—",q,"spend",1)+cell(h&&s.rev?pc1(s.pre):"—",q,"pre",1)+cell(h&&s.rev?`<span class="${s.pct>cap?"dn":""}">${pc1(s.pct)}</span>`:"—",q,"pct",1)+cell(d?nf(Math.round(s.msgs)):"—",d?p:null,"msgs")+cell(d&&h?dong(s.giaMsg):"—",d?q:null,"giaMsg",1)+cell(s.orders?nf(Math.round(s.orders)):"—",p,"orders")+cell(d?pc1(s.cr):"—",d?p:null,"cr")+cell(s.orders?dong(s.aov):"—",p,"aov")+cell(h&&s.orders?dong(s.cpo):"—",q,"cpo",1)+cell(h?adlR(s.roas):"—",q,"roas")};
  const cmpBtn=`<button class="btn${ADQ.cmp?" pri":""}" data-adq="cmp"${okPV?"":" disabled"}>${ADQ.cmp?"Ẩn so sánh":"So sánh hiệu quả"}</button>`;
  /* tiến độ mục tiêu chỉ tính khi kỳ đang chọn là một tháng (từ mùng 1) */
  const mo=PERIOD.to.slice(0,7),isMo=PERIOD.from===mo+"-01",N=new Date(+mo.slice(0,4),+mo.slice(5,7),0).getDate(),full=running?[]:days,done=full.length?+full[full.length-1].slice(8):0,left=Math.max(0,N-done),tp=done/N;
  const fullL=isMo&&done?aggL(full):[],tgOf=w=>w?adfTarget(w,mo):((adfPlan(mo)||{})["Tổng"]||{}).rev||ADQ_P.reduce((a,x)=>a+adfTarget(x,mo),0);
  const PLN=adfPlan(mo)||{},capOf=w=>adsCap(mo,w),bud=(w,s)=>{const b=(PLN[w||"Tổng"]||{}).budget;return b?`<div class="adq-sub${s.spend>b?" dn":""}">chi QC ${adpVnd(s.spend)}<br>/ ${adpVnd(b)}</div>`:""};
  /* Mục tiêu tách 4 cột, mỗi ô một dòng (CEO 07/12 chê bảng xấu): Mục tiêu · Đạt (thanh + %) · Dự báo cả tháng · Cần mỗi ngày. Ngân sách chi QC (nếu có) ở chú thích ô Mục tiêu. */
  const goal=(w,s)=>{if(!isMo)return "";const tg=tgOf(w);if(!tg)return `<td class="n"><span class="hint">chưa có</span></td><td></td><td></td><td></td>`;
    const r=s.rev/tg,fc=done?adqSum(fullL.filter(x=>!w||x.owner===w)).rev/done*N:0,fr=left?fc/tg:r,lv=fr>=1?"g":fr>=.85?"a":"r",bg={g:"#12a174",a:"#e6a23c",r:"#d9534f"}[lv],need=left?Math.max(0,tg-s.rev)/left:0;
    const b=(PLN[w||"Tổng"]||{}).budget,tip=`Mục tiêu ${adpVnd(tg)}`+(b?` · ngân sách chi QC ${adpVnd(b)}, đã chi ${adpVnd(s.spend)}`:"");
    return `<td class="n" title="${tip}">${tr(tg)}${b&&s.spend>b?' <span class="dn" title="vượt ngân sách chi QC">●</span>':""}</td><td class="adq-dat"><span class="adq-bar"><i style="width:${Math.min(100,r*100)}%;background:${bg}"></i></span><em style="color:${bg}">${Math.round(r*100)}%</em></td><td class="n">${done&&left?`<span class="adq-tag ${lv}">${Math.round(fr*100)}%</span>`:"—"}</td><td class="n">${left?tr(need):"—"}</td>`};
  const others=[...new Set(L.map(x=>x.owner).concat(NG.by["Chưa rõ người"].rev>0?["Chưa rõ người"]:[]))].filter(w=>!ADQ_P.includes(w));
  const people=ADQ_P.concat(others).map(w=>[w,ngW(adqSum(L.filter(x=>x.owner===w)),w)]).filter(([w,s])=>ADQ_P.includes(w)||s.rev||s.spend).sort((a,b)=>(ADQ_P.includes(b[0])-ADQ_P.includes(a[0]))||b[1].rev-a[1].rev);/* 07/12 CEO: nhân sự lên trên, TK chiết khấu chung / Chưa rõ xuống dưới, dòng gọn */
  const prow=(w,s,i)=>`<tr class="clk${ADQ.who===w?" on":""}${ADQ_P.includes(w)?"":" phu"}" data-adq="who" data-v="${esc(w)}"><td class="n adq-rk">${ADQ_P.includes(w)?i+1:""}</td><td title="${esc(w)}" style="white-space:nowrap"><span class="adq-dot" style="background:${ADQ_COL[w]||"#9aa3bd"}"></span><b>${esc(w===ADF_CK_CHUNG?"TK chiết khấu":w)}</b></td>${isMo?(ADQ_P.includes(w)?goal(w,s):"<td></td><td></td><td></td><td></td>"):""}${cols(s,two(x=>x.owner===w),capOf(w))}</tr>`;
  const hasPlan=adfHasPlan(mo),mm=mo.slice(5)+"/"+mo.slice(0,4);
  const tPeople=`<section class="card flush"><div class="card-h pad"><div><h2>Bảng xếp hạng nhân sự <span class="hint">· ${isMo?"tháng "+mm+", ":""}xếp theo doanh số</span></h2>${ADQ.cmp||(isMo&&!hasPlan)?`<span class="hint">${ADQ.cmp?pvTxt+" ":""}${isMo&&!hasPlan?'<span class="adq-tag a">chưa nhập mục tiêu, đang tạm lấy số cũ</span>':""}</span>`:""}</div><div class="adq-seg">${cmpBtn}<button class="btn pri" data-adp-act="open" data-adpmo="${mo}">${adfCanPlan()?"Nhập":"Xem"} mục tiêu tháng</button></div></div>
    <div class="tbl adq-scr"><table><thead>${isMo?`<tr class="grp"><th></th><th></th><th class="gp" colspan="4">Tiến độ mục tiêu</th><th class="ge" colspan="12">Hiệu quả quảng cáo</th></tr>`:""}<tr><th class="n">#</th><th>Nhân sự</th>${isMo?'<th class="n">Mục tiêu</th><th>Đạt</th><th class="n" title="Dự báo cả tháng theo nhịp các ngày đã qua">Dự báo</th><th class="n">Cần / ngày</th>':""}${HD}</tr></thead><tbody>${people.map(([w,s],i)=>prow(w,s,i)).join("")}<tr class="tot clk" data-adq="who" data-v=""><td class="adq-rk"></td><td>Cả nhóm</td>${goal("",T)}${cols(T,TT,capOf(""))}</tr></tbody></table></div></section>`;
  /* 3) Nhận định + đề xuất (CEO 07/12): mỗi ý một dòng, bấm mở cửa sổ chi tiết, có nút Giao việc. Chỉ ý quan trọng. */
  const known=x=>x.prod&&x.prod!=="LANDING"&&x.prod!=="INBOX",PR={};L.filter(known).forEach(x=>(PR[x.prod]=PR[x.prod]||[]).push(x));
  const prods=Object.entries(PR).map(([k,a])=>[k,adqSum(a)]).sort((a,b)=>b[1].rev-a[1].rev),prT=prods.reduce((a,[,s])=>a+s.rev,0),pn=k=>ADF_PROD[k]||k;
  const topOwner=k=>{const by={};(PR[k]||[]).forEach(x=>{if(ADQ_P.includes(x.owner))by[x.owner]=(by[x.owner]||0)+x.spend});return Object.entries(by).sort((a,b)=>b[1]-a[1]).map(z=>z[0])[0]||""};
  const chgPlain=(p,k)=>{const a=p[0][k],b=p[1][k];return b?(a>=b?"tăng ":"giảm ")+Math.abs((a-b)/b*100).toFixed(1).replace(".",",")+"%":"chưa có kỳ trước"};
  const cap0=capOf(""),capT=adsCapTxt(cap0),ND=[],DX=[];
  let ins=null;try{if(days.length>=4){adfInsights(D);ins=adfInsights}}catch(e){console.warn("nhận định",e)}
  if(T.rev){const c1=TT?chgPlain(TT,"rev"):"",c2=TT?chgPlain(TT,"spend"):"",best=people.filter(([w])=>ADQ_P.includes(w)&&w).sort((a,b)=>a[1].pct-b[1].pct)[0];
    ND.push({lv:T.pct>cap0?"a":"g",t:`% CP sau thuế ${pc1(T.pct)}${T.pct>cap0?`, cao hơn ngưỡng ${capT}`:`, dưới ngưỡng ${capT}`}`,
      b:(TT?`Doanh số ${c1}, chi quảng cáo ${c2} so kỳ trước; % CP sau thuế kỳ trước ${pc1(TT[1].pct)}.`:"")+(best?`<br><br>Hiệu quả nhất: <b>${esc(best[0])}</b>, % CP sau thuế ${pc1(best[1].pct)}, ROAS ${adlR(best[1].roas)}, mang về ${T.rev?Math.round(best[1].rev/T.rev*100):0}% doanh số cả nhóm.`:"")})}
  const over=people.filter(([w,s])=>ADQ_P.includes(w)&&s.rev&&s.pct>capOf(w)).sort((a,b)=>b[1].pct-a[1].pct);
  if(over.length){ND.push({lv:"r",t:over.every(([w])=>capOf(w)===cap0)?over.map(([w,s])=>`${esc(w)} ${pc1(s.pct)}`).join(", ")+` vượt ngưỡng ${capT}`:over.map(([w,s])=>`${esc(w)} ${pc1(s.pct)} (ngưỡng ${adsCapTxt(capOf(w))})`).join(", ")+" vượt ngưỡng",b:over.map(([w,s])=>`<b>${esc(w)}</b>: giá data ${dong(s.giaMsg)}, chi phí mỗi đơn ${dong(s.cpo)}, ROAS ${adlR(s.roas)}.`).join("<br>")});
    over.forEach(([w,s])=>DX.push({lv:"r",who:w,t:"Soát chiến dịch có giá data cao",b:`% CP sau thuế của ${esc(w)} là ${pc1(s.pct)}, giá data ${dong(s.giaMsg)}, chi phí mỗi đơn ${dong(s.cpo)}.`,todo:"Giữ nhóm quảng cáo có giá data thấp, dừng phần chi nhiều mà ít đơn, chuyển ngân sách sang creative đang tốt"}))}
  const pOver=prods.filter(([k,s])=>s.rev&&s.spend&&s.pct>cap0).sort((a,b)=>b[1].pct-a[1].pct);
  if(pOver.length){ND.push({lv:"r",t:`${pOver.length} sản phẩm vượt ngưỡng ${capT}`,b:pOver.map(([k,s])=>`${esc(pn(k))} <b>${pc1(s.pct)}</b> (doanh số ${money(s.rev)}, ROAS ${adlR(s.roas)})`).join("<br>")});
    pOver.slice(0,2).forEach(([k,s])=>DX.push({lv:s.pct>cap0*1.3?"r":"a",who:topOwner(k),t:`Xem lại ngân sách và creative ${pn(k)}`,b:`% CP sau thuế ${pc1(s.pct)}, ROAS ${adlR(s.roas)}, chi ${money(s.spend)} cho ${money(s.rev)} doanh số.`,todo:`Giảm ngân sách ${pn(k)} và thử creative mới trước khi tăng lại`}))}
  const crAvg=T.msgs?T.orders/T.msgs:0,lowCr=prods.filter(([k,s])=>s.msgs>=50&&s.cr<Math.min(.7,crAvg*.75));
  lowCr.forEach(([k,s])=>{ND.push({lv:"a",t:`${esc(pn(k))} chốt kém`,b:`${nf(Math.round(s.msgs))} data chỉ ra ${nf(Math.round(s.orders))} đơn, tỉ lệ chốt ${pc1(s.cr)} (cả nhóm ${pc1(crAvg)}).`});
    DX.push({lv:"a",who:"",t:`Kiểm tra data ${pn(k)}`,b:`${nf(Math.round(s.msgs))} data chỉ ra ${nf(Math.round(s.orders))} đơn (${pc1(s.cr)}).`,todo:`Xem sale đã gọi hết data ${pn(k)} chưa, data có trùng hay sai số không`})});
  if(ins)(ins.items||[]).forEach(x=>{if(x.lv==="g"||/đi đúng nhịp|Chưa nhập mục tiêu/.test(x.t))return;if(x.todo)DX.push({lv:x.lv,who:(x.t.match(/^(Việt Anh|Thảo|Duẩn)\b/)||[])[1]||"",t:x.t,b:x.b,todo:x.todo});else ND.push(x)});
  const ord={r:0,a:1,g:2},srt=A=>A.sort((a,b)=>ord[a.lv]-ord[b.lv]).slice(0,5);srt(ND);srt(DX);
  ADQ.nd=ND.slice(0,5);ADQ.dx=DX.slice(0,5);
  const lc={r:"#d9534f",a:"#e6a23c",g:"#12a174"},li=(x,i,k)=>`<li data-adqd="${k}" data-i="${i}"><i style="background:${k==="dx"?"#1d6fe8":lc[x.lv]}"></i><b>${x.t}</b>${k==="dx"&&x.who?`<span class="hint"> · ${esc(x.who)}</span>`:""}<span class="go">›</span></li>`;
  const tIns=`<div class="adq-two2"><section class="card"><div class="card-h"><h2>Nhận định</h2><span class="hint">bấm từng ý để xem chi tiết</span></div><ul class="adq-ls">${ADQ.nd.map((x,i)=>li(x,i,"nd")).join("")||'<p class="empty">Chưa có nhận định.</p>'}</ul></section>
    <section class="card"><div class="card-h"><h2>Đề xuất việc cần làm</h2><span class="hint">web tự đề xuất từ số liệu</span></div><ul class="adq-ls">${ADQ.dx.map((x,i)=>li(x,i,"dx")).join("")||'<p class="empty">Chưa có đề xuất.</p>'}</ul></section></div>`;
  /* 4) Top sản phẩm bán chạy: 5 dòng, đánh số. Sản phẩm lấy theo mã trong tên chiến dịch: cùng sản phẩm khác mùi đã chung một mã. */
  const DT=adqDong(D,days),con=(k,tong)=>{const L2=DT[k]||[],t=L2.reduce((a,x)=>a+x.rev,0);return L2.map(x=>`<tr class="adq-con${x.kem?" kem":""}"><td class="adq-rk"></td><td><span class="adq-lo">${x.kem?"Bán kèm":"Dung tích"}</span>${esc(x.ten)}</td><td class="n">${pc1(x.rev/t)}</td><td class="n">${money(x.rev/t*tong)}</td>${"<td></td>".repeat(5)}<td class="n">${nf(Math.round(x.don))}</td>${"<td></td>".repeat(4)}</tr>`).join("")};
  const tProd=`<section class="card flush"><div class="card-h pad"><div><h2>Top sản phẩm bán chạy <span class="hint">· 5 sản phẩm doanh số cao nhất</span></h2></div><div class="adq-seg">${cmpBtn}</div></div>
    <div class="tbl"><table><thead><tr><th class="n">#</th><th>Sản phẩm</th><th class="n">Tỷ trọng</th>${HD}</tr></thead><tbody>${prods.slice(0,5).map(([k,s],i)=>{const co=!!DT[k],mo2=co&&ADQ.sp[k];return `<tr${co?` class="clk${mo2?" on":""}" data-adq="sp" data-v="${k}"`:""}><td class="n adq-rk">${i+1}</td><td>${co?`<span class="adq-ar">${mo2?"▾":"▸"}</span>`:""}<b>${esc(pn(k))}</b></td><td class="n">${prT?pc1(s.rev/prT):"—"}</td>${cols(s,two(x=>x.prod===k))}</tr>`+(mo2?con(k,s.rev):"")}).join("")}</tbody></table></div></section>`;
  /* kết luận một dòng */
  const H0=ins&&ins.head,tg0=isMo?tgOf(""):0,head=isMo&&H0&&tg0?`<div class="adq-vd ${H0.lv}"><b>${H0.t}</b><span>Đã được ${tr(T.rev)} / ${tr(tg0)} (${Math.round(T.rev/tg0*100)}%) sau ${done}/${N} ngày${left?` · cần ${tr(Math.max(0,tg0-T.rev)/left)} mỗi ngày còn lại`:""}</span></div>`:"";
  const at=new Date(D.at);
  return ADF_CSS+ADQ_CSS+`<div class="adq">`+adfPartial(D,PERIOD.from,PERIOD.to)+(Date.now()-at>26*36e5?`<div class="adq-vd r"><b>Số chưa cập nhật</b><span>Lần lấy số Facebook và Pancake gần nhất là ${at.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})} ${at.toLocaleDateString("vi-VN")}; bình thường 8h sáng nào cũng lấy, có thể việc lấy số đã bị đứt.</span></div>`:"")+head+strip
    +`<div class="adq-how">Doanh số = doanh thu Pancake của các đơn đã xác nhận do đội Digital chạy ra (đơn từ chiến dịch quảng cáo và đơn inbox, không gồm đơn chăm sóc khách hàng), tính theo ngày xác nhận; số đơn đã trừ đơn hủy · % CP sau thuế = chi QC cộng 10% thuế chia doanh số</div>`
    +tPeople+(isMo?adpOtherCard(D,mo,days):"")+tIns+tProd
    +adfPlanModal(mo)+`</div>`;
}
/* cửa sổ chi tiết của một ý nhận định / đề xuất */
function adqOpen(k,i){const x=(ADQ[k]||[])[i];if(!x)return;const todo=x.todo||"";
  openPop(`<h2 style="margin:0 30px 6px 0">${x.t}</h2>${x.who?`<p class="hint" style="margin:0 0 8px">Người làm: ${esc(x.who)}</p>`:""}<div style="line-height:1.55">${x.b||""}</div>${todo?`<p style="margin:12px 0 0"><b>Việc nên làm:</b> ${todo}</p>`:""}
   <div class="acts" style="justify-content:flex-end;margin-top:14px;border-top:1px solid var(--line,#edf0f3);padding-top:12px">${typeof ktXem==="function"&&ktXem(ME)?"":'<button class="btn pri" id="adq-gv">Giao việc</button>'}</div>`);
  const b=document.getElementById("adq-gv");if(b)b.onclick=()=>{const tx=s=>String(s||"").replace(/<br\s*\/?>/g,"\n").replace(/<[^>]+>/g,"").replace(/&nbsp;/g," ").trim();closePop(true);
    if(typeof ccGive!=="function"){toast("Chưa mở được khung giao việc");return}
    let uid0="";try{const U=(D().users||[]).filter(u=>u.active!==false&&u.name),u=x.who?U.find(u=>u.name===x.who||u.name.endsWith(" "+x.who)):null;uid0=u?u.id:""}catch(e){}
    ccGive({k:"dg:"+tx(x.t),t:tx(x.t),s:tx(x.b),de:tx(todo||x.t),who:null});
    const sel=document.getElementById("cc-ng");if(sel&&uid0)sel.value=uid0}}
if(!window.__adqBound){window.__adqBound=1;document.addEventListener("click",e=>{const li=e.target&&e.target.closest?e.target.closest("[data-adqd]"):null;if(li){adqOpen(li.dataset.adqd,+li.dataset.i);return}const b=e.target&&e.target.closest?e.target.closest("[data-adq]"):null;if(!b)return;const a=b.dataset.adq,v=b.dataset.v;
  if(a==="cmp")ADQ.cmp=!ADQ.cmp;else if(a==="met")ADQ.met=v;else if(a==="who")ADQ.who=ADQ.who===v?"":v;else if(a==="sp")ADQ.sp[v]=!ADQ.sp[v];renderMain()})}
