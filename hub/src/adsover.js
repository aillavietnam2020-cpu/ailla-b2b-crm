/* =====================================================================
   TỔNG QUAN DIGITAL (bố cục theo bản demo duyệt 02/12): dải 6 số · nhân sự và tiến độ mục tiêu ·
   biểu đồ theo ngày · việc cần chú ý · theo sản phẩm. Bảng chỉ hiện số, bấm "So sánh hiệu quả" mới hiện tăng giảm.
   ===================================================================== */
const ADQ={cmp:false,met:"rev",who:""};
const ADQ_P=["Việt Anh","Thảo","Duẩn"],ADQ_COL={"Việt Anh":"#2457c5","Thảo":"#0f9b8e","Duẩn":"#d9822b"},ADQ_TRAN=0.38;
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
const ADQ_CSS=`<style>
.adq .card{margin-bottom:12px}.adq .up{color:#087a55;font-weight:600}.adq .dn{color:#c92a2a;font-weight:600}
.adq-kp{display:grid;grid-template-columns:repeat(6,1fr);padding:0}.adq-k{padding:12px 14px;border-left:1px solid var(--line,#e6e9f2)}.adq-k:first-child{border:0}.adq-k .l,.adq-k .s{font-size:12px;color:var(--muted)}.adq-k .v{font-size:21px;font-weight:700;margin:2px 0;white-space:nowrap}.adq-k .s{line-height:18px;min-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.adq .adq-k .kchg{display:inline;margin:0;padding:0;font-size:11.5px;line-height:18px}
.adq table{font-size:12.5px;width:100%}.adq th,.adq td{padding:7px 6px;white-space:nowrap}.adq th{white-space:nowrap;line-height:1.25}.adq td:first-child{white-space:normal;min-width:120px;max-width:190px}.adq td:first-child b{font-weight:600}.adq .card-h.pad{flex-wrap:nowrap;align-items:flex-start}.adq .card-h.pad>div:first-child{flex:1;min-width:0}.adq .card-h.pad .adq-seg{flex:none;flex-wrap:nowrap}.adq .card-h.pad .adq-seg .btn{padding:6px 12px;font-size:13px}.adq td small{display:block}.adq tr.clk{cursor:pointer}.adq tr.on td{background:#edf3ff}.adq tr.tot td{font-weight:700;background:#f7f9fd}
.adq th,.adq td{white-space:nowrap}.adq .adq-scr{max-height:206px;overflow:auto}.adq .adq-scr thead th{position:sticky;top:0;z-index:2;background:#fff}.adq .adq-scr tr.tot td{position:sticky;bottom:0;z-index:1;box-shadow:0 -1px 0 #e6e9f2}.adq tr.phu td{padding-top:4px;padding-bottom:4px;font-size:12px;color:#7a8190}.adq tr.phu td b{font-weight:500}
.adq-dat .adq-bar{display:inline-block;width:90px;height:6px;vertical-align:middle;margin-right:10px;flex:none;background:#edf0f3}.adq-dat em{font-style:normal;font-weight:600;display:inline-block;min-width:34px;text-align:right}.adq-prg{width:175px;min-width:150px}.adq-gl{display:flex;align-items:center;gap:6px}.adq-bar{flex:1;position:relative;height:8px;background:#e9edf6;border-radius:5px}.adq-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:5px}.adq-bar b{position:absolute;top:-3px;bottom:-3px;width:2px;background:#14213d}.adq-sub{font-size:11px;color:var(--muted);margin-top:3px;white-space:normal}
.adq-tag{display:inline-block;border-radius:20px;padding:0 8px;font-size:11.5px;font-weight:600;line-height:19px}.adq-tag.g{background:#e3f6ee;color:#087a55}.adq-tag.a{background:#fff2dc;color:#8f5c00}.adq-tag.r{background:#fde8e8;color:#b42323}
.adq-dot{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}
.adq-two{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px}.adq-two>.card{min-width:0}.adq-two svg{width:100%;height:auto;display:block}
.adq-seg{display:inline-flex;gap:4px;margin-left:auto;flex-wrap:wrap}
.adq-al{display:flex;gap:9px;padding:9px 0;border-bottom:1px solid var(--line,#eef1f7)}.adq-al:last-child{border:0}.adq-al i{flex:none;width:8px;height:8px;border-radius:50%;margin-top:6px}
.adq .adp-tx{padding:5px 7px;border:1px solid var(--line,#d5d7ea);border-radius:8px;font:inherit;background:var(--surface,#fff);color:inherit;width:100%}
.adq details>summary{cursor:pointer;font-weight:600;padding:10px 2px}
@media(max-width:1200px){.adq table{font-size:11.5px}.adq th,.adq td{padding:6px 4px}.adq th{font-size:10.5px}.adq-prg{width:130px;min-width:122px}}
@media(max-width:960px){.adq-kp{grid-template-columns:repeat(3,1fr)}.adq-k:nth-child(4){border-left:0}.adq-k:nth-child(n+4){border-top:1px solid var(--line,#e6e9f2)}.adq-two{grid-template-columns:1fr}}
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
function adfOverview(){
  adfLoad();if(!(ADF.raw&&ADF.raw.days))return null;const D=adfData();if(!D.keys.length)return null;
  /* Chỉ tính ngày đã trọn: ngày đang chạy (hôm nay, hoặc ngày máy mới kéo dở) không đưa vào số, bảng, biểu đồ. Kỳ chỉ có ngày đang chạy thì mới hiện và ghi rõ. */
  const all=D.keys.filter(k=>k>=PERIOD.from&&k<=PERIOD.to),td=iso(new Date()),pulled=iso(new Date(D.at)),cut=pulled<td?pulled:td,whole=all.filter(k=>k<cut),running=!whole.length,days=running?all:whole;
  if(!days.length)return `<div class="note">Chưa có số quảng cáo tự động trong kỳ ${esc(pLabel())}. Số có từ ${vnd(D.keys[0])} đến ${vnd(D.last)}: chọn "Tháng này" hoặc "7 ngày qua" ở thanh trên.</div>`;
  const {C,unmatched,unOrders}=adfAgg(D,days),L=C.filter(x=>x.spend||x.rev),T=adqSum(L);
  const PV=adfPrev(D,days),okPV=!!(PV&&PV.ok),aggL=ks=>adfAgg(D,ks).C.filter(x=>x.spend||x.rev),PC=okPV?aggL(PV.cur):null,PP=okPV?aggL(PV.prev):null;
  const dm=k=>vnd(k).slice(0,5),pc1=v=>(v*100).toFixed(1).replace(".",",")+"%",dong=v=>nf(Math.round(v))+"đ";
  const pvTxt=!PV?"Chưa có ngày trọn nào trong kỳ để so với kỳ trước.":!PV.ok?`Chưa đủ số kỳ trước (${dm(PV.pf)} – ${dm(PV.pt)}) để so.`:`▲▼ là so ${dm(PV.cur[0])} – ${dm(PV.cur[PV.cur.length-1])} với kỳ trước ${dm(PV.pf)} – ${dm(PV.pt)}.`;
  const two=f=>okPV?[adqSum(PC.filter(f)),adqSum(PP.filter(f))]:null;
  const chgOf=(p,k,inv)=>p&&p[0][k]&&p[1][k]?exChg(p[0][k],p[1][k],inv):"";
  /* 1) dải số */
  const TT=two(()=>true);
  const K=[["Doanh số","rev",money,0],["Chi quảng cáo","spend",money,1],["% chi phí sau thuế","pct",pc1,1],["Đơn chốt","orders",v=>nf(Math.round(v)),0],["Chi phí mỗi đơn","cpo",dong,1],["ROAS","roas",adlR,0]];
  const strip=`<section class="card adq-kp">${K.map(([l,k,f,inv])=>`<div class="adq-k"><div class="l">${l}</div><div class="v">${f(T[k])}</div><div class="s">${chgOf(TT,k,inv)||"&nbsp;"}</div><div class="s">${TT&&TT[1][k]?"kỳ trước "+f(TT[1][k]):"&nbsp;"}</div></div>`).join("")}</section>`;
  /* 2) bảng */
  const cell=(v,p,k,inv)=>`<td class="n">${v}${ADQ.cmp&&p?`<small>${chgOf(p,k,inv)}</small>`:""}</td>`;
  const HD=`<th class="n">Doanh số</th><th class="n">Chi QC</th><th class="n">% CP trước thuế</th><th class="n" title="Chi quảng cáo cộng thuế 10% chia doanh số">% CP sau thuế</th><th class="n">Data</th><th class="n">Giá data</th><th class="n">Đơn</th><th class="n">Tỉ lệ chốt</th><th class="n">TB đơn</th><th class="n">Chi / đơn</th><th class="n">ROAS</th>`;
  const cols=(s,p,cap=ADQ_TRAN)=>{const h=s.spend>0,q=h?p:null,d=s.msgs>0;return cell(s.rev?money(s.rev):"—",p,"rev")+cell(h?money(s.spend):"—",q,"spend",1)+cell(h&&s.rev?pc1(s.pre):"—",q,"pre",1)+cell(h&&s.rev?`<span class="${s.pct>cap?"dn":""}">${pc1(s.pct)}</span>`:"—",q,"pct",1)+cell(d?nf(Math.round(s.msgs)):"—",d?p:null,"msgs")+cell(d&&h?dong(s.giaMsg):"—",d?q:null,"giaMsg",1)+cell(s.orders?nf(Math.round(s.orders)):"—",p,"orders")+cell(d?pc1(s.cr):"—",d?p:null,"cr")+cell(s.orders?dong(s.aov):"—",p,"aov")+cell(h&&s.orders?dong(s.cpo):"—",q,"cpo",1)+cell(h?adlR(s.roas):"—",q,"roas")};
  const cmpBtn=`<button class="btn${ADQ.cmp?" pri":""}" data-adq="cmp"${okPV?"":" disabled"}>${ADQ.cmp?"Ẩn so sánh":"So sánh hiệu quả"}</button>`;
  /* tiến độ mục tiêu chỉ tính khi kỳ đang chọn là một tháng (từ mùng 1) */
  const mo=PERIOD.to.slice(0,7),isMo=PERIOD.from===mo+"-01",N=new Date(+mo.slice(0,4),+mo.slice(5,7),0).getDate(),full=running?[]:days,done=full.length?+full[full.length-1].slice(8):0,left=Math.max(0,N-done),tp=done/N;
  const fullL=isMo&&done?aggL(full):[],tgOf=w=>w?adfTarget(w,mo):((adfPlan(mo)||{})["Tổng"]||{}).rev||ADQ_P.reduce((a,x)=>a+adfTarget(x,mo),0);
  const PLN=adfPlan(mo)||{},capOf=w=>((PLN[w||"Tổng"]||{}).cap)||ADQ_TRAN,bud=(w,s)=>{const b=(PLN[w||"Tổng"]||{}).budget;return b?`<div class="adq-sub${s.spend>b?" dn":""}">chi QC ${adpVnd(s.spend)}<br>/ ${adpVnd(b)}</div>`:""};
  /* Mục tiêu tách 4 cột, mỗi ô một dòng (CEO 07/12 chê bảng xấu): Mục tiêu · Đạt (thanh + %) · Dự báo cả tháng · Cần mỗi ngày. Ngân sách chi QC (nếu có) ở chú thích ô Mục tiêu. */
  const goal=(w,s)=>{if(!isMo)return "";const tg=tgOf(w);if(!tg)return `<td class="n"><span class="hint">chưa có</span></td><td></td><td></td><td></td>`;
    const r=s.rev/tg,fc=done?adqSum(fullL.filter(x=>!w||x.owner===w)).rev/done*N:0,fr=left?fc/tg:r,lv=fr>=1?"g":fr>=.85?"a":"r",bg={g:"#12a174",a:"#e6a23c",r:"#d9534f"}[lv],need=left?Math.max(0,tg-s.rev)/left:0;
    const b=(PLN[w||"Tổng"]||{}).budget,tip=`Mục tiêu ${adpVnd(tg)}`+(b?` · ngân sách chi QC ${adpVnd(b)}, đã chi ${adpVnd(s.spend)}`:"");
    return `<td class="n" title="${tip}">${tr(tg)}${b&&s.spend>b?' <span class="dn" title="vượt ngân sách chi QC">●</span>':""}</td><td class="adq-dat"><span class="adq-bar"><i style="width:${Math.min(100,r*100)}%;background:${bg}"></i></span><em style="color:${bg}">${Math.round(r*100)}%</em></td><td class="n">${done&&left?`<span class="adq-tag ${lv}">${Math.round(fr*100)}%</span>`:"—"}</td><td class="n">${left?tr(need):"—"}</td>`};
  const others=[...new Set(L.map(x=>x.owner))].filter(w=>!ADQ_P.includes(w));
  const people=ADQ_P.concat(others).map(w=>[w,adqSum(L.filter(x=>x.owner===w))]).filter(([w,s])=>ADQ_P.includes(w)||s.rev||s.spend).sort((a,b)=>(ADQ_P.includes(b[0])-ADQ_P.includes(a[0]))||b[1].rev-a[1].rev);/* 07/12 CEO: nhân sự lên trên, TK chiết khấu chung / Chưa rõ xuống dưới, dòng gọn */
  const prow=(w,s)=>`<tr class="clk${ADQ.who===w?" on":""}${ADQ_P.includes(w)?"":" phu"}" data-adq="who" data-v="${esc(w)}"><td title="${esc(w)}" style="white-space:nowrap"><span class="adq-dot" style="background:${ADQ_COL[w]||"#9aa3bd"}"></span><b>${esc(w===ADF_CK_CHUNG?"TK chiết khấu chung":w)}</b></td>${isMo?(ADQ_P.includes(w)?goal(w,s):"<td></td><td></td><td></td><td></td>"):""}${cols(s,two(x=>x.owner===w),isMo?capOf(w):ADQ_TRAN)}</tr>`;
  const hasPlan=adfHasPlan(mo),mm=mo.slice(5)+"/"+mo.slice(0,4);
  const tPeople=`<section class="card flush"><div class="card-h pad"><div><h2>${isMo?"Nhân sự và tiến độ mục tiêu tháng "+mm:"Theo nhân sự"}</h2>${ADQ.cmp||(isMo&&!hasPlan)?`<span class="hint">${ADQ.cmp?pvTxt+" ":""}${isMo&&!hasPlan?'<span class="adq-tag a">chưa nhập mục tiêu, đang tạm lấy số cũ</span>':""}</span>`:""}</div><div class="adq-seg">${cmpBtn}${adfCanPlan()?`<button class="btn pri" data-adp-act="open" data-adpmo="${mo}">Nhập mục tiêu tháng</button>`:""}</div></div>
    <div class="tbl adq-scr"><table><thead><tr><th>Nhân sự</th>${isMo?'<th class="n">Mục tiêu</th><th>Đạt</th><th class="n" title="Dự báo cả tháng theo nhịp các ngày đã qua">Dự báo</th><th class="n">Cần / ngày</th>':""}${HD}</tr></thead><tbody>${people.map(([w,s])=>prow(w,s)).join("")}<tr class="tot clk" data-adq="who" data-v=""><td>Cả nhóm</td>${goal("",T)}${cols(T,TT,isMo?capOf(""):ADQ_TRAN)}</tr></tbody></table></div></section>`;
  /* 3) việc cần chú ý */
  const al=[];ADQ_P.forEach(w=>{const s=adqSum(L.filter(x=>x.owner===w)),p=two(x=>x.owner===w),t=[];
    const cap=isMo?capOf(w):ADQ_TRAN;if(s.pct>cap)t.push(`chi phí sau thuế <b>${pc1(s.pct)}</b> (ngưỡng ${+(cap*100).toFixed(1)}%)`);
    if(p&&p[1].rev&&p[0].rev/p[1].rev<.85)t.push(`doanh số giảm <b>${Math.round((1-p[0].rev/p[1].rev)*100)}%</b> so kỳ trước`);
    if(isMo&&done){const tg=tgOf(w),f=tg?(left?adqSum(fullL.filter(x=>x.owner===w)).rev/done*N:s.rev)/tg:1;if(f<.85)t.push(`${left?"dự báo":"chỉ đạt"} <b>${Math.round(f*100)}%</b> mục tiêu`)}
    if(t.length)al.push([s.pct>cap?"#d9534f":"#e6a23c",`<b>${esc(w)}</b><br>${t.join(" · ")}`])});
  if(isMo&&!hasPlan)al.push(["#e6a23c","<b>Chưa nhập mục tiêu tháng</b><br>% đạt đang tính theo số cũ"]);
  if(isMo&&left&&done<4)al.push(["#9aa3bd",`<b>Mới có ${done} ngày trọn</b><br>dự báo và tăng giảm còn dao động mạnh`]);
  const alerts=`<section class="card"><div class="card-h"><h2>Việc cần chú ý</h2></div>${al.map(([c,t])=>`<div class="adq-al"><i style="background:${c}"></i><div>${t}</div></div>`).join("")||`<p class="empty">Chưa có cảnh báo.</p>`}</section>`;
  /* 4) sản phẩm: ẩn đơn chưa rõ sản phẩm (vẫn tính ở số tổng) */
  const known=x=>x.prod&&x.prod!=="LANDING"&&x.prod!=="INBOX",PR={};L.filter(known).forEach(x=>(PR[x.prod]=PR[x.prod]||[]).push(x));
  const prods=Object.entries(PR).map(([k,a])=>[k,adqSum(a)]).sort((a,b)=>b[1].rev-a[1].rev),prT=prods.reduce((a,[,s])=>a+s.rev,0);
  const tProd=`<section class="card flush"><div class="card-h pad"><div><h2>Theo sản phẩm</h2><span class="hint">xếp theo doanh số · đơn chưa rõ sản phẩm đã ẩn, vẫn tính ở số tổng phía trên</span></div><div class="adq-seg">${cmpBtn}</div></div>
    <div class="tbl"><table><thead><tr><th>Sản phẩm</th><th class="n">Tỷ trọng</th>${HD}</tr></thead><tbody>${prods.map(([k,s])=>`<tr><td><b>${esc(ADF_PROD[k]||k)}</b></td><td class="n">${prT?pc1(s.rev/prT):"—"}</td>${cols(s,two(x=>x.prod===k))}</tr>`).join("")}</tbody></table></div></section>`;
  let ins="";try{if(days.length>=4)ins=adfInsights(D)||""}catch(e){console.warn("nhận định",e)}
  const at=new Date(D.at);
  return ADF_CSS+ADQ_CSS+`<div class="adq">`+adfPartial(D,PERIOD.from,PERIOD.to)+strip+tPeople+(isMo?adpOtherCard(D,mo,days):"")+`<div class="adq-two">${adqChart(D,days,PV?PV.prev:[])}${alerts}</div>`+tProd
    +`<div class="note">${pvTxt} Doanh số chưa gắn chiến dịch: ${money(unmatched)} (${nf(unOrders)} đơn). Tự lấy từ Facebook và Pancake mỗi sáng 8h (lần cuối ${at.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})} ${at.toLocaleDateString("vi-VN")}), số có tới ngày ${vnd(D.last)}. Xem từng ngày ở <a href="#" data-go="fb_ads">Báo cáo theo ngày</a>.</div>`
    +(ins&&!/Tiến độ mục tiêu tháng/.test(ins)?`<details${ADP.modal?" open":""}><summary>Nhận định chi tiết, chi phí so kế hoạch, chiến dịch cần tắt</summary>${ins}</details>`:adfPlanModal(mo))+`</div>`;
}
if(!window.__adqBound){window.__adqBound=1;document.addEventListener("click",e=>{const b=e.target&&e.target.closest?e.target.closest("[data-adq]"):null;if(!b)return;const a=b.dataset.adq,v=b.dataset.v;
  if(a==="cmp")ADQ.cmp=!ADQ.cmp;else if(a==="met")ADQ.met=v;else if(a==="who")ADQ.who=ADQ.who===v?"":v;renderMain()})}
