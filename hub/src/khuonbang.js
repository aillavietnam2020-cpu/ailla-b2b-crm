/* =====================================================================
   KHUÔN BẢNG CHUNG kiểu Pancake (chị Hoa duyệt bản thử 08/12/2026, artifact "Khuôn bảng chung").
   Áp cho mọi bảng xem số trong trang (khung .tbl, .pc-tw), không áp bảng nhập liệu (.edit, .sheet, có ô gõ):
   - mỗi dòng một hàng, chữ dài hiện "…", rê chuột xem đủ;
   - tiêu đề một dòng, căn theo cột (cột số căn phải cả tiêu đề);
   - máy chia độ rộng: cột số hiện đủ, cột chữ rộng nhất co trước, phần trống chia đều cho khoảng hở giữa các cột;
   - kéo vạch giữa hai tiêu đề để đổi độ rộng (keocot.js lo phần kéo và nhớ độ rộng); bấm đúp trả về tự động;
   - bảng trên 15 dòng: khung cao vừa màn, tiêu đề cột và dòng tổng đứng yên;
   - th có class "phu": màn không đủ chỗ thì gập cột đó, bấm vào dòng để xem.
   Chỉ chạy trên máy tính (điện thoại giữ cách hiện thẻ của mobile.css).
   ===================================================================== */
const KHB_CSS=`
#main .khb>table{table-layout:fixed;border-collapse:collapse}
#main .khb>table>thead>tr>th{position:sticky;top:0;z-index:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;background:#f6f7fa;color:#6b7390;font-weight:500;font-size:13px;padding:10px 14px;border-bottom:1px solid #edf0f3;text-transform:none;letter-spacing:0}
#main .khb>table>tbody>tr>td,#main .khb>table>tfoot>tr>td{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:10px 14px;height:auto;vertical-align:middle;line-height:1.4;border-bottom:1px solid #f0f2f5}
#main .khb td>div,#main .khb td>.hint,#main .khb td>small{display:block;overflow:hidden;text-overflow:ellipsis}
#main .khb td [class*=pill],#main .khb td [class*=scp],#main .khb td [class*=chip],#main .khb td [class*=badge],#main .khb td [class*=-gr]{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}
#main .khb td select{max-width:100%}
#main .khb>table th.n,#main .khb>table td.n{text-align:right;font-variant-numeric:tabular-nums}
#main .khb>table>tfoot>tr>td,#main .khb>table>tbody>tr.tot>td{font-weight:600;background:#f8f9fc}
#main .khb>table>thead>tr>th:not(:last-child)::after{content:"";position:absolute;right:0;top:30%;bottom:30%;width:1px;background:#dfe3ea}
#main .khb>table>thead>tr>th.rz-on::after{top:0;bottom:0;right:1px;width:3px;background:#1a73e8}
#main .khb{overflow-x:auto}
#main .khb.dai{max-height:calc(100vh - 190px);overflow:auto}
#main .khb.dai>table>tfoot>tr>td{position:sticky;bottom:0;box-shadow:0 -1px 0 #edf0f3}
#main .khb.gon>table>thead>tr>th,#main .khb.gon>table>tbody>tr>td,#main .khb.gon>table>tfoot>tr>td{padding-left:6px;padding-right:6px}
#main .khb .an,#main .khb .khb-tat{display:none}
#main .khb tr.mo{cursor:pointer}#main .khb tr.mo.ra>td{background:#fbfbfe}
#main .khb-goi{margin:0;padding:8px 14px;font-size:13px;color:#6b7390}
#main .khb tr.ct>td{background:#fbfbfe;white-space:normal;font-size:13.5px}#main .khb tr.ct span{display:inline-block;margin:0 26px 4px 0}#main .khb tr.ct i{font-style:normal;color:#6b7390;margin-right:6px}`;
const KHB={CAP:240,MIN:90,SO:/^[▲▼+\-−]?\s?[\d.,]+\s?(%|đ|k|tr|tỷ)?([\s·\/▲▼]+[\d.,]+\s?(%|đ|k|tr|tỷ)?)*$/i};
/* Ô có phải số không (ngày 02/12 và số điện thoại 09… không tính là số). */
const khbLaSo=s=>KHB.SO.test(s)&&!/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(s)&&!/^0\d{8,}$/.test(s);
function khbChon(w){
  if(!w||w.closest(".edit,.sheet,.khb-tu"))return null;/* .khb-tu: bảng tự chia cột (có dòng mở rộng), không gập cột */
  const t=w.querySelector(":scope>table");if(!t||!t.tHead||t.tHead.rows.length!==1)return null;
  const th=[...t.tHead.rows[0].cells];if(th.length<3||th.some(c=>c.colSpan>1))return null;
  if(t.querySelector("tbody input:not([type=checkbox]),tbody textarea"))return null;
  return {t,th};
}
/* Dòng đã có việc riêng khi bấm (mở chi tiết) thì không gắn thêm việc mở dòng. */
const khbCoBam=r=>r.matches(".clk,[data-x],[data-id],[data-card],[onclick]")||getComputedStyle(r).cursor==="pointer";
function khbDeu(w,lan=0){
  const C=khbChon(w);if(!C)return;const {t,th}=C,n=th.length;
  t.querySelectorAll(":scope>tbody>tr.ct").forEach(r=>r.remove());
  const rows=[...t.querySelectorAll(":scope>tbody>tr,:scope>tfoot>tr")].filter(r=>r.cells.length===n);
  if(!rows.length)return;
  const avail=w.clientWidth-1;if(avail<=0)return;
  const ky=avail+"|"+rows.length+"|"+t.tBodies[0].textContent.length+"|"+t.classList.contains("rz-fixed");
  if(w.dataset.khb===ky)return;
  w.classList.add("khb");w.classList.toggle("dai",rows.length>15);
  t.querySelectorAll(".an").forEach(c=>c.classList.remove("an"));t.querySelectorAll("[data-cs]").forEach(c=>{c.colSpan=+c.dataset.cs;delete c.dataset.cs});rows.forEach(r=>r.classList.remove("mo","ra"));
  const so=th.map((c,i)=>{const cs=rows.map(r=>r.cells[i]).filter(x=>{const s=x.textContent.trim();return s&&!/^[–—-]+$/.test(s)});
    return cs.length?cs.filter(x=>x.classList.contains("n")||khbLaSo(x.textContent.trim())).length>=cs.length*.6:c.classList.contains("n")});
  th.forEach((c,i)=>{if(so[i]){c.classList.add("n");rows.forEach(r=>r.cells[i].classList.add("n"))}});
  th.forEach(c=>{if(!c.title)c.title=c.textContent.trim()});
  rows.forEach(r=>[...r.cells].forEach(c=>{const s=c.textContent.trim();if(s&&!c.title&&!c.querySelector("select,button,input"))c.title=s}));
  rows.forEach(r=>[...r.cells].slice(0,2).forEach(c=>c.querySelectorAll("span,i,b,em,div").forEach(e=>{/* vòng chữ viết tắt (TT, V1, NQ…) đầu tên: chị Hoa bảo bỏ cho đỡ rối mắt (08/12) */
    const x=e.textContent.trim();if(!x||x.length>3||e.children.length||e===c.firstChild&&c.childNodes.length===1)return;const st=getComputedStyle(e);
    if(parseFloat(st.borderRadius)>=6&&e.offsetWidth>=12&&e.offsetWidth<=36&&Math.abs(e.offsetWidth-e.offsetHeight)<=6)e.classList.add("khb-tat")})));
  let hien=th.map(()=>true);
  if(!t.classList.contains("rz-fixed")){/* người dùng đã kéo cột thì giữ độ rộng đã kéo (keocot.js) */
    const khac=[...t.querySelectorAll(":scope>tbody>tr,:scope>tfoot>tr")].filter(r=>!rows.includes(r));khac.forEach(r=>r.style.display="none");w.classList.remove("gon");/* dòng gộp ô (ghi chú dài) không được làm phình cột khi đo */
    th.forEach(c=>c.style.width="");t.style.width="max-content";t.style.tableLayout="auto";rows.forEach(r=>r.style.whiteSpace="nowrap");
    const mw=th.map(c=>Math.ceil(c.getBoundingClientRect().width));
    /* lề ô thật sự bớt được khi chuyển kiểu gọn (trang có thể tự đặt lề riêng, 18/12: số điện thoại CSKH bị cắt vì tưởng bớt 16) */
    const pd=()=>{const st=getComputedStyle(rows[0].cells[0]);return parseFloat(st.paddingLeft)+parseFloat(st.paddingRight)},pd0=pd();w.classList.add("gon");const PG=Math.max(0,pd0-pd());w.classList.remove("gon");
    t.tHead.style.display="none";const cw=[...rows[0].cells].map(c=>Math.ceil(c.getBoundingClientRect().width));t.tHead.style.display="";/* độ rộng riêng phần thân, không tính tiêu đề */
    t.style.width=t.style.tableLayout="";rows.forEach(r=>r.style.whiteSpace="");khac.forEach(r=>r.style.display="");
    const rg=document.createRange(),tatca=[...t.querySelectorAll(":scope>tbody>tr,:scope>tfoot>tr")];/* cột số: chỉ tính ô là số, ô ghi chú lẫn trong cột (vd "chưa có số") thì hiện "…"; tính cả dòng tổng có ô gộp */
    const so_m=th.map(()=>0);tatca.slice(0,300).forEach(r=>{let k=0;for(const c of r.cells){if(c.colSpan===1&&so[k]&&khbLaSo(c.textContent.trim())){rg.selectNodeContents(c);so_m[k]=Math.max(so_m[k],rg.getBoundingClientRect().width)}k+=c.colSpan}});
    th.forEach((_,i)=>{const m=so_m[i];if(!m)return;const st=getComputedStyle(rows[0].cells[i]);cw[i]=Math.ceil(m+parseFloat(st.paddingLeft)+parseFloat(st.paddingRight))+1;
      rg.selectNodeContents(th[i]);const sh=getComputedStyle(th[i]);mw[i]=Math.max(cw[i],Math.ceil(rg.getBoundingClientRect().width+parseFloat(sh.paddingLeft)+parseFloat(sh.paddingRight))+1)});
    const mot=th.map((_,i)=>{const x=rows.map(r=>r.cells[i].textContent.trim()).filter(Boolean);return x.length>0&&x.filter(s=>!/\s/.test(s)).length>=x.length*.7});
    const nut=th.map((_,i)=>rows.some(r=>r.cells[i].querySelector("button,a.btn")));
    let P=0,H=false,G=false;
    const chu=i=>!so[i]&&!nut[i]&&!(mot[i]&&mw[i]<=KHB.CAP&&!H);/* cột chữ: được co lại, hiện "…" */
    /* P: phần lề bớt đi khi chuyển sang kiểu gọn; H: tiêu đề cột số được co ("…") để nhường chỗ cho cột chữ */
    const can=(i,L)=>(chu(i)?Math.min(mw[i],L):H?Math.max(cw[i],Math.min(mw[i],70)):Math.max(cw[i],Math.min(mw[i],L)))-P;/* tiêu đề dài của cột số cũng co theo, hiện "…" */
    const tong=L=>th.reduce((a,_,i)=>a+(hien[i]?can(i,L):0),0);
    const ha=min=>{let L=KHB.CAP;while(L>min&&tong(L)>avail)L-=5;return L};/* cột chữ rộng nhất co trước */
    let L=ha(140);
    if(tong(L)>avail){H=true;L=ha(140)}
    if(tong(L)>avail&&th.some(c=>c.classList.contains("phu"))){th.forEach((c,i)=>{if(c.classList.contains("phu"))hien[i]=false});L=ha(140)}
    const coChu=i=>rows.some(r=>r.cells[i].textContent.trim()),chinh=th.findIndex((_,i)=>!so[i]&&!nut[i]&&rows.some(r=>r.cells[i].textContent.trim().length>2));/* chinh: cột tên chính, không bao giờ gập */
    const gapDuoc=i=>i>0&&i!==chinh&&hien[i]&&!so[i]&&!nut[i]&&coChu(i);
    const gap=()=>{const cu=[...hien];for(let i=n-1;i>0&&tong(L)>avail;i--)if(gapDuoc(i)){hien[i]=false;L=ha(140)}if(tong(L)>avail){hien=cu;L=ha(140)}};/* gập cột chữ từ phải sang (giữ cột đầu và cột tên), bấm dòng để xem */
    if(tong(L)>avail){G=true;P=PG;L=ha(140)}/* chật: thu lề trong ô từ 14 xuống 6 */
    if(tong(L)>avail&&!rows.some(r=>r.parentElement.tagName==="TBODY"&&khbCoBam(r)))gap();/* dòng không có việc bấm riêng: gập cột phụ để cột tên còn đủ rộng */
    if(tong(L)>avail)L=ha(KHB.MIN);
    for(let i=n-1;i>0&&tong(L)>avail;i--)if(gapDuoc(i)){hien[i]=false;L=ha(KHB.MIN)}/* vẫn chật: gập nốt */
    w.classList.toggle("gon",G);
    const dat=th.map((_,i)=>can(i,L));let du=avail-tong(L);
    if(du>0){th.forEach((_,i)=>{if(hien[i]&&chu(i)){const x=Math.min(mw[i]-P-dat[i],du);dat[i]+=x;du-=x}});
      for(let k=0;k<9&&du>1;k++){const thieu=th.map((_,i)=>i).filter(i=>hien[i]&&!chu(i)&&mw[i]-P-dat[i]>.5);if(!thieu.length)break;/* còn chỗ thì chia đều cho tiêu đề cột số đang bị co */
        const ph=du/thieu.length;thieu.forEach(i=>{const x=Math.min(mw[i]-P-dat[i],ph);dat[i]+=x;du-=x})}
      const V=th.map((_,i)=>i).filter(i=>hien[i]);V.forEach(i=>dat[i]+=du/V.length)}/* phần trống chia đều cho khoảng hở */
    th.forEach((c,i)=>{c.style.width=hien[i]?Math.floor(dat[i])+"px":""});
    t.style.width=Math.max(avail,th.reduce((a,_,i)=>a+(hien[i]?Math.floor(dat[i]):0),0))+"px";
  }
  const an=th.map((_,i)=>i).filter(i=>!hien[i]);
  th.forEach((c,i)=>c.classList.toggle("an",!hien[i]));
  rows.forEach(r=>{an.forEach(i=>r.cells[i].classList.add("an"));if(an.length&&r.parentElement.tagName==="TBODY"&&!khbCoBam(r))r.classList.add("mo")});
  if(an.length)t.querySelectorAll(":scope>tbody>tr,:scope>tfoot>tr").forEach(r=>{if(rows.includes(r))return;let k=0;/* dòng có ô gộp (dòng tổng, ghi chú): gập theo cho khỏi lệch cột */
    for(const c of r.cells){const sp=c.colSpan,bo=an.filter(i=>i>=k&&i<k+sp).length;if(bo===sp)c.classList.add("an");else if(bo){c.dataset.cs=sp;c.colSpan=sp-bo}k+=sp}});
  let g=w.nextElementSibling;if(g&&g.classList.contains("khb-goi"))g.remove();
  if(an.length){g=document.createElement("p");g.className="khb-goi";g.textContent="Bấm vào một dòng để xem thêm: "+an.map(i=>th[i].textContent.trim()).join(", ")+".";w.after(g)}
  w.dataset.khb=avail+"|"+rows.length+"|"+t.tBodies[0].textContent.length+"|"+t.classList.contains("rz-fixed");
  if(!lan&&w.clientWidth-1!==avail)khbDeu(w,1);/* thanh cuộn dọc vừa mọc ra (bảng dài) làm hẹp khung: chia lại một lần */
}
function khbChay(){
  if(innerWidth<=760)return;
  const m=document.getElementById("main");if(!m)return;
  m.querySelectorAll(".tbl,.pc-tw").forEach(w=>{try{khbDeu(w)}catch(e){console.error("khuonbang",e)}});
  /* bảng tự vẽ riêng (table.tbl, .gd, .cm-t, .ql-pt…): khung là thẻ cha khi thẻ cha chỉ chứa mỗi bảng đó; bảng dựng bằng lưới (TikTok .tta-pk) giữ nguyên */
  m.querySelectorAll("table").forEach(t=>{const w=t.parentElement;if(!w||w===m||w.matches(".tbl,.pc-tw")||w.children.length!==1||t.parentElement.closest("td"))return;
    if(getComputedStyle(t).display!=="table")return;try{khbDeu(w)}catch(e){console.error("khuonbang",e)}});
}
{
  const s=document.createElement("style");s.id="khb-css";s.textContent=KHB_CSS;document.head.appendChild(s);
  let q=0;const hen=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;khbChay()})};
  new MutationObserver(hen).observe(document.body,{childList:true,subtree:true});
  addEventListener("resize",()=>{document.querySelectorAll(".khb").forEach(w=>delete w.dataset.khb);hen()});
  document.addEventListener("dblclick",()=>setTimeout(hen,0));
  /* chữ trong bảng (Roboto, 18/12) tải xong sau lần đo đầu: đo lại cho đúng độ rộng */
  if(document.fonts)document.fonts.addEventListener("loadingdone",()=>{document.querySelectorAll(".khb").forEach(w=>delete w.dataset.khb);hen()});/* bấm đúp mép cột (keocot.js) trả về độ rộng tự động */
  /* cột bị gập: bấm vào dòng mở một dòng nhỏ hiện các cột đó */
  document.addEventListener("click",e=>{const r=e.target.closest(".khb tr.mo");if(!r||e.target.closest("a,button,select,input"))return;
    const nx=r.nextElementSibling;if(nx&&nx.classList.contains("ct")){nx.remove();r.classList.remove("ra");return}
    const th=[...r.closest("table").tHead.rows[0].cells],ct=document.createElement("tr"),td=document.createElement("td");
    ct.className="ct";td.colSpan=th.length;
    td.innerHTML=th.map((c,i)=>c.classList.contains("an")?`<span><i>${esc(c.textContent.trim())}</i>${r.cells[i].innerHTML}</span>`:"").join("");
    ct.appendChild(td);r.after(ct);r.classList.add("ra")});
  hen();
}
