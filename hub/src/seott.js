/* Tiến trình SEO (Marketing › Website & SEO, CEO duyệt bản xem thử 19/12/2026, ảnh ở v18-build/demo/agent-seo-tien-trinh.png).
   Agent tự tìm từ khóa mỗi sáng, chị duyệt từ khóa, agent viết bài, chị duyệt bài ở trang Duyệt & đăng.
   Số liệu Google (hạng, lượt hiển thị, lượt bấm, đơn) chưa có nguồn thật nên ghi "Chưa nối Google", không đặt số mẫu.
   Dữ liệu ở /api/hub/seo/agent (seoAgent.ts). */
(()=>{
let A=null,DANG=false,BAN="",LOC="cho",CAI=false,LUC=0;const CHON=new Set();
const api=(p,m,b)=>svApi("/api/hub/seo/agent"+p,m?{method:m,body:JSON.stringify(b||{})}:{});
const ve=()=>{if(PAGE==="seo_tt")render()};
const tai=()=>{if(DANG)return;DANG=true;LUC=Date.now();api("").then(d=>{A=d;DANG=false;ve()},e=>{DANG=false;BAN="Lỗi: "+e.message;ve()})};
async function lam(chu,viec){if(BAN)return toast("Đang làm việc trước, chờ xong đã");BAN=chu;ve();try{await viec();BAN="";A=await api("")}catch(e){BAN="";toast("Lỗi: "+e.message)}ve()}

const ngayVn=(d=new Date())=>new Date(d.getTime()+7*36e5).toISOString().slice(0,10);
const gio=iso=>{const d=new Date(Date.parse(iso)+7*36e5).toISOString();return (d.slice(0,10)===ngayVn()?"":d.slice(8,10)+"/"+d.slice(5,7)+" ")+d.slice(11,16)};
const NHOM_MAU={"Giặt giũ":"t1","Vệ sinh máy giặt":"t2","Lau sàn, rửa chén":"t3","Côn trùng (AiBio)":"t4","Làm đại lý":"t5"};
const NHOM_NGAN={"Vệ sinh máy giặt":"Máy giặt","Lau sàn, rửa chén":"Lau sàn, rửa chén","Côn trùng (AiBio)":"Côn trùng","Làm đại lý":"Đại lý"};
const baiCua=t=>t.bai&&A.bai.find(b=>b.ten===t.bai);
/* Trạng thái một từ khóa: [chữ, lớp màu] */
function ttTu(t){
  if(t.tt==="cho")return["Chờ duyệt","s-cho"];if(t.tt==="bo")return["Đã bỏ","s-moi"];
  if(t.tt==="viet")return["Agent đang viết","s-viet"];if(t.tt==="duyet")return[t.loi?"Chưa viết được, mai thử lại":"Đã duyệt, chờ viết","s-viet"];
  const b=baiCua(t);if(!b)return["Bài đã xóa","s-moi"];
  return b.tt==="Đã đăng"?["Đã đăng","s-dang"]:b.tt==="Đã duyệt"?["Bài đã duyệt","s-dang"]:["Chờ duyệt bài","s-cho"];
}
const LOCS=[["cho","Chờ duyệt"],["duyet","Đã duyệt, chờ viết"],["bai","Đã có bài"],["bo","Đã bỏ"],["","Tất cả"]];

function luong(){
  const tk=A.tk,bai=A.bai,tuan=Date.now()-7*864e5,thu2=(()=>{const d=new Date(ngayVn()+"T00:00:00Z");d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10)})();
  const n=k=>tk.filter(t=>t.tt===k).length,cho=n("cho"),viet=n("viet"),hang=n("duyet");
  const choBai=bai.filter(b=>b.tt==="Chờ duyệt").length,dang=bai.filter(b=>b.tt==="Đã đăng");
  const o=(so,ten,phu,lop,di)=>`<div class="stt-st ${lop||""}"${di?` data-stt="di" data-p="${di}" role="button" tabindex="0"`:""}><small>${ten}</small><b>${so}</b><i>${phu}</i></div>`;
  return `<div class="stt-flow">${o(tk.length,"1. Tìm từ khóa",`+${tk.filter(t=>Date.parse(t.luc)>tuan).length} từ khóa mới tuần này`)}
    ${o(cho,"2. Chờ chị duyệt từ khóa",cho?"Cần chị bấm duyệt":"Không có từ đang chờ",cho?"cho":"")}
    ${o(viet+hang,"3. Agent đang viết",viet?"Đang viết, xong trong vài phút":hang?`Viết lúc ${A.gio} sáng, ${A.baiNgay} bài/ngày`:"Chưa có từ khóa đã duyệt",viet+hang?"chay":"")}
    ${o(choBai,"4. Chờ duyệt bài","Đã chấm 15 điểm + lọc từ cấm",choBai?"cho":"","seo_duyet")}
    ${o(dang.length,"5. Đã đăng ailla.vn",`Tuần này ${dang.filter(b=>b.ngay>=thu2).length} bài`)}
    ${o("—","6. Theo dõi thứ hạng","Chưa nối Google")}</div>`;
}
function oSo(){
  return `<div class="stt-kpi">${["Từ khóa trong top 10 Google","Lượt hiện trên Google (7 ngày)","Lượt bấm vào web (7 ngày)","Đơn + đăng ký tư vấn từ Google"].map(t=>`<div><small>${t}</small><b class="chua">Chưa nối Google</b></div>`).join("")}</div>`;
}
function bangTu(){
  const ds=A.tk.filter(t=>!LOC||t.tt===LOC).slice().reverse().slice(0,150),nut=t=>t.tt==="cho"||t.tt==="bo"||t.tt==="duyet";
  [...CHON].forEach(id=>{if(!A.tk.some(t=>t.id===id&&t.tt==="cho"))CHON.delete(id)});
  const dong=ds.map(t=>{const [tt,lop]=ttTu(t);return `<tr><td>${t.tt==="cho"?`<input type="checkbox" data-chon="${esc(t.id)}"${CHON.has(t.id)?" checked":""} aria-label="Chọn ${esc(t.tu)}">`:""}</td>
    <td class="wrap">${esc(t.tu)}<small class="stt-nguon">${esc(t.nguon)}</small></td><td><span class="stt-tag ${NHOM_MAU[t.nhom]||""}">${esc(NHOM_NGAN[t.nhom]||t.nhom)}</span></td>
    <td class="stt-trong" title="Chưa có nguồn số thật">—</td><td class="stt-trong" title="Chưa có nguồn số thật">—</td><td class="stt-trong" title="Chưa nối Google">—</td>
    <td><span class="stt-tag ${lop}"${t.loi?` title="${esc(t.loi)}"`:""}>${tt}</span></td>
    <td class="stt-nut">${nut(t)?`${t.tt!=="duyet"?`<button class="stt-mini ok" data-stt="mot" data-tt="duyet" data-id="${esc(t.id)}">Duyệt</button>`:""}${t.tt!=="bo"?`<button class="stt-mini" data-stt="mot" data-tt="bo" data-id="${esc(t.id)}">Bỏ</button>`:""}`:""}</td></tr>`}).join("");
  const nCho=A.tk.filter(t=>t.tt==="cho").length;
  return `<div class="card"><div class="stt-h2"><h2>Từ khóa agent tìm được</h2><div class="stt-loc">
    <label>Lọc: <select data-stt-loc>${LOCS.map(([k,t])=>`<option value="${k}"${k===LOC?" selected":""}>${t}</option>`).join("")}</select></label>
    ${LOC==="cho"&&nCho?`<button class="btn sm" data-stt="tatca">${CHON.size===nCho?"Bỏ chọn":"Chọn tất cả"}</button>`:""}
    <button class="btn sm pri" data-stt="nhieu"${CHON.size?"":" disabled"}>Duyệt ${CHON.size} dòng đã chọn</button></div></div>
    <div class="tbl"><table class="stt-bang"><thead><tr><th></th><th>Từ khóa (khách gõ)</th><th>Nhóm</th><th>Lượt tìm/tháng</th><th>Độ khó</th><th>Hạng hiện tại</th><th>Trạng thái</th><th></th></tr></thead>
    <tbody>${dong||`<tr><td colspan="8" class="empty">${A.tk.length?"Không có từ khóa ở mục này.":"Chưa có từ khóa. Bấm “Cho agent tìm từ khóa ngay”."}</td></tr>`}</tbody></table></div>
    <p class="stt-note">Agent lấy từ: gợi ý tìm kiếm của Google (cả dạng câu hỏi: cách, tại sao, có nên) và câu khách hỏi qua Zalo. Lượt tìm, độ khó, hạng để trống vì chưa có số thật; sẽ có khi nối Google Search Console (sau khi chị cho mở Google cho ailla.vn). Từ khóa chị duyệt sẽ được viết bài, bài chấm 15 điểm và lọc từ cấm, rồi chờ chị duyệt ở trang Duyệt & đăng.</p></div>`;
}
function nhatKy(){
  const ds=A.nk.slice().reverse().slice(0,12);
  return `<div class="card"><h2>Agent đang làm gì</h2><div class="stt-log">${ds.map(x=>`<div><time>${gio(x.luc)}</time><span>${esc(x.chu)}</span></div>`).join("")||'<p class="hint">Chưa có việc nào.</p>'}</div></div>`;
}
function nhomChuDe(){
  const dem=A.nhom.map(n=>[n,A.tk.filter(t=>t.nhom===n&&t.tt==="bai").length,A.tk.filter(t=>t.nhom===n&&t.tt!=="bo").length]),max=Math.max(1,...dem.map(x=>x[1]));
  return `<div class="card"><h2>5 nhóm chủ đề</h2><div class="stt-nhom">${dem.map(([n,b,k])=>`<div><span>${esc(n)}</span><div class="stt-bar"><i style="width:${Math.round(100*b/max)}%"></i></div><b>${b} bài</b><small>${k} từ khóa</small></div>`).join("")}</div></div>`;
}
function lich(){
  const homNay=ngayVn(),d0=new Date(homNay+"T00:00:00Z");d0.setUTCDate(d0.getUTCDate()-((d0.getUTCDay()+6)%7));
  const hang=A.tk.filter(t=>t.tt==="duyet"),dangViet=A.tk.find(t=>t.tt==="viet");let k=0;
  const o=Array.from({length:7},(_,i)=>{const d=new Date(d0);d.setUTCDate(d.getUTCDate()+i);const ngay=d.toISOString().slice(0,10),ten=(i<6?"T"+(i+2):"CN")+" "+ngay.slice(8,10)+"/"+ngay.slice(5,7);
    const viet=A.tk.filter(t=>t.ngayViet===ngay&&t.tt==="bai");let lop="",chu=[];
    viet.forEach(t=>{const b=baiCua(t);if(!b)return;if(b.tt==="Đã đăng"){lop="x";chu.push("Đã đăng: "+t.tu)}else{lop=lop||"z";chu.push((b.tt==="Đã duyệt"?"Bài đã duyệt: ":"Chờ chị duyệt: ")+t.tu)}});
    /* Hôm nay đã qua giờ chạy thì lượt viết còn lại dời sang sáng mai. */
    const quaGio=ngay===homNay&&new Date(Date.now()+7*36e5).toISOString().slice(11,16)>="07:30";
    const con=ngay<homNay||quaGio?0:Math.max(0,A.baiNgay-viet.length);
    if(ngay===homNay&&dangViet){lop="y";chu.push("Agent đang viết: "+dangViet.tu)}
    else if(con&&A.tamDung)chu.push("Agent tạm dừng");
    else if(con){const sap=hang.slice(k,k+con);k+=sap.length;if(sap.length){lop=lop||"y";chu.push(...sap.map(t=>"Agent sẽ viết: "+t.tu))}else if(!chu.length)chu.push("Trống, chờ chị duyệt từ khóa")}
    if(!chu.length)chu.push("Không có bài");
    return `<div class="${lop}"><b>${ten}</b>${chu.map(esc).join("<br>")}</div>`});
  return `<div class="card"><div class="stt-h2"><h2>Lịch đăng tuần này</h2><div class="stt-loc"><span class="stt-note">Đang đặt: ${A.baiNgay} bài/ngày</span><button class="btn sm" data-stt="caidat">Cài đặt agent</button></div></div>
    ${CAI?`<div class="stt-cai"><label>Số bài agent viết mỗi ngày <select data-stt-bai>${[1,2,3].map(n=>`<option value="${n}"${n===A.baiNgay?" selected":""}>${n} bài/ngày</option>`).join("")}</select></label><span class="stt-note">Agent chạy mỗi sáng lúc ${A.gio}: tìm từ khóa mới, rồi viết bài cho từ khóa chị đã duyệt. Bài không tự đăng lên web.</span></div>`:""}
    <div class="stt-week">${o.join("")}</div></div>`;
}
function pTienTrinh(m){
  /* Số cũ hơn nửa phút (vd. vừa duyệt bài ở trang Duyệt & đăng) thì hỏi lại ngầm. */
  if(A&&!BAN&&Date.now()-LUC>30000)tai();
  if(!A){tai();m.innerHTML=H("Tiến trình SEO · ailla.vn")+`<p class="hint">${BAN||"Đang tải…"}</p>`;return}
  m.innerHTML=`<div class="stt-top"><h1>Tiến trình SEO · ailla.vn</h1><div class="stt-loc">
    <button class="btn" data-stt="dung">${A.tamDung?"▶ Cho agent chạy lại":"⏸ Tạm dừng agent"}</button>
    <button class="btn pri" data-stt="tim"${BAN?" disabled":""}>▶ Cho agent tìm từ khóa ngay</button></div></div>
    ${BAN?`<p class="stt-ban" role="status">${esc(BAN)}</p>`:""}
    <div class="card"><div class="stt-h2"><h2>Luồng việc của agent SEO</h2><span class="stt-note">${A.tamDung?"<b>Agent đang tạm dừng</b>":`Agent tự chạy mỗi sáng ${A.gio}`}${A.lanCuoi?` · lần tìm gần nhất ${gio(A.lanCuoi)}`:""}</span></div>${luong()}</div>
    ${oSo()}
    <div class="stt-hai"><div>${bangTu()}</div><div>${nhatKy()}${nhomChuDe()}</div></div>
    ${lich()}`;
  m.querySelectorAll("[data-stt]").forEach(x=>x.onclick=()=>VIEC[x.dataset.stt](x));
  m.querySelectorAll("[data-chon]").forEach(x=>x.onchange=()=>{x.checked?CHON.add(x.dataset.chon):CHON.delete(x.dataset.chon);ve()});
  const l=m.querySelector("[data-stt-loc]");if(l)l.onchange=()=>{LOC=l.value;ve()};
  const b=m.querySelector("[data-stt-bai]");if(b)b.onchange=()=>lam("Đang lưu…",async()=>{await api("/cai-dat","PUT",{baiNgay:+b.value});toast("Đã đổi: "+b.value+" bài/ngày")});
}
const duyet=(ids,tt)=>lam("Đang lưu…",async()=>{const r=await api("/duyet","POST",{ids,tt});ids.forEach(i=>CHON.delete(i));toast(tt==="duyet"?`Đã duyệt ${r.n} từ khóa`:`Đã bỏ ${r.n} từ khóa`)});
const VIEC={
  tim:()=>lam("Agent đang tìm từ khóa, khoảng nửa phút…",async()=>{const r=await api("/tim","POST");toast(r.them?`Tìm được ${r.them} từ khóa mới, chờ chị duyệt`:"Không có từ khóa mới so với bảng");LOC="cho"}),
  dung:()=>lam("Đang lưu…",async()=>{const r=await api("/cai-dat","PUT",{tamDung:!A.tamDung});toast(r.tamDung?"Đã tạm dừng agent":"Agent chạy lại từ sáng mai")}),
  mot:x=>duyet([x.dataset.id],x.dataset.tt),
  nhieu:()=>CHON.size&&duyet([...CHON],"duyet"),
  tatca:()=>{const ds=A.tk.filter(t=>t.tt==="cho").map(t=>t.id);if(CHON.size===ds.length)CHON.clear();else ds.forEach(i=>CHON.add(i));ve()},
  caidat:()=>{CAI=!CAI;ve()},
  di:x=>{PAGE=x.dataset.p;render()},
};
const st=document.createElement("style");st.textContent=`
.stt-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}.stt-top h1{margin:0;font-size:22px}
.stt-loc{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.stt-loc select{border:1px solid var(--line);border-radius:8px;padding:4px 8px;font:inherit;font-size:13px;background:#fff}
.stt-ban{padding:10px 12px;border-radius:10px;background:#efedff;color:#4338ca;font-weight:600}
.stt-h2{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}.stt-h2 h2{margin:0}
.stt-note{font-size:12.5px;color:var(--muted)}
.stt-flow{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.stt-st{border-radius:12px;padding:12px;background:#f7f7fd;border:1px solid #ececf7;position:relative}.stt-st[data-p]{cursor:pointer}
.stt-st small{color:#6b7088;font-size:12px;display:block}.stt-st b{font-size:24px;display:block;margin:4px 0}.stt-st i{font-style:normal;font-size:12px;color:#5b4fe0;font-weight:600}
.stt-st.chay{border-color:#5b4fe0;background:#efedff}.stt-st.cho{border-color:#f59e0b;background:#fff8eb}.stt-st.cho i{color:#b45309}
.stt-st:not(:last-child)::after{content:'›';position:absolute;right:-9px;top:34%;font-size:20px;color:#a3a3c2}
.stt-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}.stt-kpi div{background:#fff;border-radius:12px;padding:13px 15px;border:1px solid var(--line)}
.stt-kpi small{color:#6b7088;font-size:12px}.stt-kpi b{display:block;font-size:22px;margin-top:3px}.stt-kpi b.chua{font-size:15px;color:#9ca3af;font-weight:600}
.stt-hai{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(0,1fr);gap:14px;align-items:start}
@media(max-width:1100px){.stt-flow{grid-template-columns:repeat(3,1fr)}.stt-hai{grid-template-columns:1fr}.stt-kpi{grid-template-columns:repeat(2,1fr)}.stt-st::after{display:none}}
.stt-bang td{vertical-align:middle}.stt-bang td.wrap{white-space:normal;max-width:none;overflow:visible;text-overflow:clip;min-width:220px}.stt-loc label{display:flex;align-items:center;gap:6px;white-space:nowrap}.stt-nguon{display:block;color:var(--muted);font-size:11.5px}.stt-trong{color:#9ca3af}
.stt-tag{font-size:11.5px;border-radius:8px;padding:2px 8px;font-weight:700;white-space:nowrap}
.stt-tag.t1{background:#e0f2fe;color:#0369a1}.stt-tag.t2{background:#fce7f3;color:#be185d}.stt-tag.t3{background:#dcfce7;color:#15803d}.stt-tag.t4{background:#fef3c7;color:#92400e}.stt-tag.t5{background:#ede9fe;color:#5b21b6}
.stt-tag.s-cho{background:#fff4e0;color:#b45309}.stt-tag.s-viet{background:#efedff;color:#5b4fe0}.stt-tag.s-dang{background:#dcfce7;color:#15803d}.stt-tag.s-moi{background:#f1f5f9;color:#475569}
.stt-nut{white-space:nowrap}.stt-mini{border:1px solid #dcdcec;background:#fff;border-radius:7px;padding:3px 8px;font-size:12px;font-weight:600;margin-right:3px;cursor:pointer}.stt-mini.ok{background:#5b4fe0;color:#fff;border-color:#5b4fe0}
.stt-log div{display:flex;gap:10px;padding:7px 0;border-bottom:1px solid #f2f2f6;font-size:13px}.stt-log time{color:#8a8fa8;min-width:44px;flex:none}
.stt-nhom>div{display:grid;grid-template-columns:130px 1fr 44px;gap:4px 10px;align-items:center;padding:7px 0;border-bottom:1px solid #f2f2f6;font-size:13px}.stt-nhom small{grid-column:1/-1;color:var(--muted);font-size:11.5px;margin-top:-4px}
.stt-bar{height:8px;background:#eee;border-radius:5px;overflow:hidden}.stt-bar i{display:block;height:100%;background:#5b4fe0}
.stt-week{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}.stt-week>div{background:#f7f7fd;border-radius:10px;padding:8px;font-size:12px;min-height:78px}.stt-week b{display:block;font-size:12px;color:#6b7088;margin-bottom:4px}
.stt-week .x{background:#dcfce7}.stt-week .y{background:#efedff}.stt-week .z{background:#fff8eb}
@media(max-width:900px){.stt-week{grid-template-columns:repeat(2,1fr)}}
.stt-cai{display:flex;gap:14px;align-items:center;flex-wrap:wrap;background:#f7f7fd;border-radius:10px;padding:10px 12px;margin-bottom:10px}.stt-cai select{margin-left:6px;border:1px solid var(--line);border-radius:8px;padding:4px 8px;font:inherit}`;
document.head.appendChild(st);
window.NO_PP=window.NO_PP||new Set();NO_PP.add("seo_tt");
PAGES.seo_tt=pTienTrinh;
})();
