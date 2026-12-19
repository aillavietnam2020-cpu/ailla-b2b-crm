/* Website & SEO bố cục mới (chị Hoa duyệt bản xem thử 19/12/2026, demo-seo/index.html): agent SEO làm, chị duyệt.
   Trang: Bàn điều khiển agent · Kế hoạch & từ khóa · Bài viết (bảng / theo trạng thái) · Duyệt bài · chi tiết một bài · Cài đặt agent.
   Sức khỏe web và Đo lường dùng trang có sẵn ở seo.js. Số Google (hạng, lượt hiện, lượt bấm) chưa nối nên ghi "Chưa nối Google", không đặt số mẫu.
   Dữ liệu ở /api/hub/seo/agent (seoAgent.ts) và /api/hub/seo/bai/:ten (seo.ts). */
(()=>{
let A=null,DANG=false,BAN="",LUC=0,CT=null,CTT="",TAB="diem",TICK=[0,0,0],BACK="seo_bv",VIEW="bang",LOCB="",LOCBN="",TIM="",LOCTT="cho",LOCCL="",LOCK="",XEMCU=false,GIAO=false,BCI=99,GYDX="";
const SEL=new Set(),MOCUM=new Set();
const PG=["seo_tt","seo_bc","seo_tk","seo_bv","seo_dy","seo_ct","seo_cd"];
const api=(p,m,b)=>svApi("/api/hub/seo/agent"+p,m?{method:m,body:JSON.stringify(b||{})}:{});
const ve=()=>{if(PG.includes(PAGE))render()};
const di=p=>{PAGE=p;render();window.scrollTo(0,0)};
const demCho=()=>{window.SEO_CHO=A.bai.filter(b=>b.tt==="Chờ duyệt"&&!b.sua).length;demDX()};
const tai=()=>{if(DANG)return;DANG=true;LUC=Date.now();api("").then(d=>{A=d;demCho();DANG=false;ve()},e=>{DANG=false;BAN="Lỗi: "+e.message;ve()})};
async function lam(chu,viec){if(BAN)return toast("Đang làm việc trước, chờ xong đã");BAN=chu;ve();try{await viec();BAN="";A=await api("");LUC=Date.now();demCho()}catch(e){BAN="";toast("Lỗi: "+e.message)}ve()}

/* ---------- Giờ, nhóm, trạng thái ---------- */
const vn=iso=>new Date(Date.parse(iso)+7*36e5).toISOString();
const ngayVn=()=>vn(new Date().toISOString()).slice(0,10);
const gio=iso=>{if(!iso)return"";const d=vn(iso);return (d.slice(0,10)===ngayVn()?"Hôm nay ":d.slice(8,10)+"/"+d.slice(5,7)+" ")+d.slice(11,16)};
const NHOMC={"Tẩy lồng máy giặt":["#fce7f3","#be185d"],"Nước giặt":["#e0f2fe","#0369a1"],"Tinh dầu giặt sấy":["#dcfce7","#15803d"],"Xịt muỗi sinh học":["#fef3c7","#b45309"],"Xịt ruồi sinh học":["#ffedd5","#c2410c"],"Tuyển đại lý, NPP":["#ede9fe","#5b21b6"],"Vệ sinh máy giặt":["#fce7f3","#be185d"],"Giặt giũ":["#e0f2fe","#0369a1"],"Lau sàn, rửa chén":["#dcfce7","#15803d"],"Côn trùng (AiBio)":["#fef3c7","#b45309"],"Làm đại lý":["#ede9fe","#5b21b6"]};
const tag=(chu,mau)=>`<span class="sx-tag" style="background:${mau[0]};color:${mau[1]}">${esc(chu)}</span>`;
const tagN=n=>tag(n,NHOMC[n]||["#f1f5f9","#475569"]);
function hinh(cl,w){const c=NHOMC[cl]||["#f1f5f9","#64748b"];
  const v={"Vệ sinh máy giặt":`<rect x="34" y="14" width="52" height="56" rx="8" fill="#fff"/><circle cx="60" cy="46" r="16" fill="none" stroke="${c[1]}" stroke-width="5"/><circle cx="44" cy="23" r="3" fill="${c[1]}"/>`,
   "Giặt giũ":`<path d="M38 22l12-8h20l12 8-7 12-6-4v38H51V30l-6 4z" fill="#fff" stroke="${c[1]}" stroke-width="3" stroke-linejoin="round"/>`,
   "Lau sàn, rửa chén":`<path d="M60 12c12 18 20 28 20 40a20 20 0 0 1-40 0c0-12 8-22 20-40z" fill="#fff" stroke="${c[1]}" stroke-width="4"/>`,
   "Côn trùng (AiBio)":`<rect x="48" y="26" width="24" height="44" rx="6" fill="#fff" stroke="${c[1]}" stroke-width="3"/><rect x="53" y="14" width="14" height="12" rx="3" fill="${c[1]}"/><path d="M76 18h10M76 24h14M76 30h10" stroke="${c[1]}" stroke-width="3" stroke-linecap="round"/>`,
   "Làm đại lý":`<path d="M30 36h60v32H30z" fill="#fff" stroke="${c[1]}" stroke-width="3"/><path d="M26 36l8-18h52l8 18z" fill="${c[1]}"/><rect x="52" y="48" width="16" height="20" fill="${c[1]}"/>`}[cl]||`<rect x="40" y="18" width="40" height="48" rx="4" fill="#fff" stroke="${c[1]}" stroke-width="3"/>`;
  return `<svg viewBox="0 0 120 80" width="${w}" style="display:block;border-radius:8px;background:${c[0]};flex:none" aria-hidden="true">${v}</svg>`}
const anhBai=(b,w)=>b.coAnh?`<img src="/api/hub/seo/bai/${esc(b.ten)}/anh" alt="" style="width:${w}px;height:${Math.round(w*2/3)}px;object-fit:cover;border-radius:8px;flex:none">`:hinh(b.nhom,w);
/* Trạng thái bài: viet | sua | cho | duyet | dang | nhap */
const TTB={viet:["Agent đang viết","#efedff","#5b4fe0"],sua:["Agent đang sửa","#efedff","#5b4fe0"],cho:["Chờ chị duyệt","#fff4e0","#b45309"],duyet:["Đã duyệt, chờ đăng","#dcfce7","#15803d"],dang:["Đã đăng","#dcfce7","#15803d"],nhap:["Nháp (tự viết)","#f1f5f9","#475569"]};
const ttBai=b=>b.viet?"viet":b.sua?"sua":b.tt==="Chờ duyệt"?"cho":b.tt==="Đã duyệt"?"duyet":b.tt==="Đã đăng"?"dang":"nhap";
const tagTT=k=>tag(TTB[k][0],[TTB[k][1],TTB[k][2]]);
/* Danh sách bài: bài đã có + dòng "đang viết" lấy từ từ khóa agent đang viết */
const dsBai=()=>[...A.tk.filter(t=>t.tt==="viet").map(t=>({ten:"",viet:1,tieuDe:"Bài cho từ khóa “"+t.tu+"”",tuKhoa:t.tu,nhom:t.nhom,luc:new Date().toISOString(),d15:null})),...A.bai];
const diemO=d=>d==null?'<span class="sx-mut">—</span>':`<b class="sx-sc ${d>=13?"ok":"no"}">${d}/15</b>`;
function ring(d){const r=26,c=2*Math.PI*r;return `<svg viewBox="0 0 64 64" width="64" aria-label="${d} trên 15 điểm"><circle cx="32" cy="32" r="${r}" fill="none" stroke="#ececf4" stroke-width="7"/><circle cx="32" cy="32" r="${r}" fill="none" stroke="${d>=13?"#22c55e":"#f59e0b"}" stroke-width="7" stroke-dasharray="${c*d/15} ${c}" transform="rotate(-90 32 32)" stroke-linecap="round"/><text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">${d}</text></svg>`}
/* Khách muốn gì: agent đoán theo chữ trong từ khóa (bảng ý định tìm kiếm của tài liệu TAKI). */
const yDinh=t=>/so sánh|loại nào|tốt nhất|review|có tốt|nên mua|nên dùng|hay không/.test(t)?["So sánh","Bài so sánh"]:/giá|mua ở|mua đâu|đại lý|nhập sỉ|sỉ|phân phối|kinh doanh/.test(t)?["Muốn mua / hợp tác","Trang sản phẩm, đối tác"]:["Tìm hiểu","Bài hướng dẫn"];

/* ---------- Thanh agent trên mọi trang ---------- */
const BUOC=["Nhận từ khóa","Lấy câu khách gõ","Viết bài","Tự chấm 15 điểm","Lọc từ cấm DNA","Gửi chị duyệt"];
function thanhAgent(){
  const viet=A.tk.find(t=>t.tt==="viet"),sua=A.bai.find(b=>b.sua&&b.sua.dang),choSua=A.bai.filter(b=>b.sua).length,hang=A.tk.filter(t=>t.tt==="duyet").length;
  const dang=viet?`Đang viết bài “${viet.tu}”`:sua?`Đang sửa bài “${sua.tieuDe}” theo góp ý của chị`:A.dangChay?"Đang tìm từ khóa mới":"";
  const st=A.tamDung?["Đang tạm dừng","#fff4e0","#b45309"]:dang?["Đang làm việc","#efedff","#5b4fe0"]:["Đang nghỉ","#f1f5f9","#475569"];
  const viec=dang||(A.tamDung?"Agent không chạy cho tới khi chị bấm Chạy lại.":`Hàng chờ: ${hang} bài cần viết${choSua?`, ${choSua} bài chị góp ý cần sửa`:""}.`);
  return `<div class="card sx-ag"><div class="sx-av">SEO<i class="${dang&&!A.tamDung?"on":""}"></i></div><div class="sx-agm">
    <div class="sx-row"><b>Agent SEO</b>${tag(st[0],[st[1],st[2]])}<span class="sx-mut sx-sm">Lượt sau: ${A.gio} sáng mai · viết ${A.baiNgay} bài/ngày${choSua?" · bài góp ý sửa trong 15 phút":""}</span></div>
    <div class="sx-viec">${esc(viec)}</div>
    ${dang&&!A.dangChay?`<div class="sx-buoc">${BUOC.map((b,i)=>`<span class="${i<2?"xong":i===2?"dang":""}">${i<2?"✓ ":""}${b}</span>`).join("")}</div>`:""}</div>
    <div class="sx-row"><button class="btn" data-sx="dung">${A.tamDung?"▶ Chạy lại":"Tạm dừng"}</button><button class="btn pri" data-sx="giao">Giao việc cho agent</button></div></div>
  ${GIAO?khungGiao():""}${BAN?`<p class="sx-ban" role="status">${esc(BAN)}</p>`:""}`;
}
function khungGiao(){
  const sua=A.bai.filter(b=>!b.sua);
  return `<div class="card sx-giao"><div class="sx-hd"><h2>Giao việc cho agent</h2><button class="btn sm" data-sx="giao">Đóng</button></div>
   <div class="sx-g3">
    <div><h3>Viết bài mới</h3><p class="sx-mut sx-sm">Agent xếp lên đầu hàng, viết ở lượt ${A.gio} sáng.</p><input id="sxTu" placeholder="Từ khóa hoặc chủ đề, vd: cách tẩy mốc gioăng máy giặt" maxlength="120"><select id="sxNhom"><option value="">Nhóm: agent tự xếp</option>${A.nhom.map(n=>`<option>${esc(n)}</option>`).join("")}</select><button class="btn pri" data-sx="them">Giao viết bài</button></div>
    <div><h3>Sửa một bài</h3><p class="sx-mut sx-sm">Agent sửa trong khoảng 15 phút, ra bản mới để chị duyệt lại.</p><select id="sxBai">${sua.map(b=>`<option value="${esc(b.ten)}">${esc(b.tieuDe)}</option>`).join("")||"<option value=''>Chưa có bài</option>"}</select><textarea id="sxGy" rows="2" placeholder="Chị dặn sửa gì"></textarea><button class="btn pri" data-sx="gyGiao">Giao sửa bài</button></div>
    <div><h3>Tìm từ khóa ngay</h3><p class="sx-mut sx-sm">Không chờ tới ${A.gio} sáng. Khoảng nửa phút, từ mới vào mục Chờ duyệt.</p><button class="btn" data-sx="tim">Cho agent tìm ngay</button></div>
   </div></div>`;
}

/* ---------- Bàn điều khiển ---------- */
function hangViec(){
  const l=[];
  A.bai.filter(b=>b.sua).forEach(b=>l.push([`Sửa bài “${b.tieuDe}”: ${b.sua.gopY}`,"Chị góp ý "+gio(b.sua.luc),b.sua.dang?"Đang làm":"Trong 15 phút",!!b.sua.dang]));
  A.tk.filter(t=>t.tt==="viet").forEach(t=>l.push([`Viết bài “${t.tu}”`,t.nguon,"Đang làm",true]));
  const hang=A.tk.filter(t=>t.tt==="duyet"),daViet=A.tk.filter(t=>t.ngayViet===ngayVn()).length,qua=vn(new Date().toISOString()).slice(11,16)>="07:30";
  let ngay=0,con=qua?0:Math.max(0,A.baiNgay-daViet);
  hang.forEach(t=>{while(con<=0){ngay++;con=A.baiNgay}con--;const d=new Date(Date.now()+ngay*864e5+7*36e5).toISOString();l.push([`Viết bài “${t.tu}”`,t.nguon==="Chị giao"?"Chị giao":"Từ khóa chị duyệt",ngay?`Sáng ${d.slice(8,10)}/${d.slice(5,7)}`:`${A.gio} hôm nay`,false])});
  return l;
}
function nhatKy(){
  let truoc="";const homNay=ngayVn(),homQua=vn(new Date(Date.now()-864e5).toISOString()).slice(0,10);
  return A.nk.slice().reverse().map(x=>{const d=vn(x.luc),n=d.slice(0,10),ten=n===homNay?"Hôm nay":n===homQua?"Hôm qua":n.slice(8,10)+"/"+n.slice(5,7);const h=ten!==truoc?`<span class="sx-day">${ten}</span>`:"";truoc=ten;return h+`<div><time>${d.slice(11,16)}</time><span>${esc(x.chu)}</span></div>`}).join("")||'<p class="sx-mut">Chưa có việc nào.</p>';
}
function pTQ(){
  const cho=A.tk.filter(t=>t.tt==="cho").length,bai=A.bai.filter(b=>ttBai(b)==="cho"),bs=A.bai.filter(b=>b.canBoSung>0&&["cho","nhap"].includes(ttBai(b)));
  const o=(so,ten,phu,lop,p)=>`<button class="sx-st ${lop}" data-sx="di" data-p="${p}"><small>${ten}</small><b>${so}</b><i>${phu}</i></button>`;
  const dangLam=A.tk.some(t=>t.tt==="viet")||A.bai.some(b=>b.sua&&b.sua.dang),viet=A.tk.filter(t=>t.tt==="viet").length+A.bai.filter(b=>b.sua).length,hang=A.tk.filter(t=>t.tt==="duyet").length,dang=A.bai.filter(b=>b.tt==="Đã đăng").length;
  const hv=hangViec();
  return `<div class="sx-hd"><div><h1>Bàn điều khiển agent</h1><div class="sx-mut sx-sm">Agent tự chạy mỗi sáng ${A.gio}. Chị chỉ duyệt và góp ý.</div></div></div>
  <div class="sx-cho">
   <div class="${cho?"":"ok"}"><span class="sx-mut sx-sm">Từ khóa chờ chị duyệt</span><b>${cho}</b><span class="sx-sm">${cho?"Duyệt từ nào thì agent viết bài từ đó":"Không có từ đang chờ"}</span><div><button class="btn ${cho?"pri":""}" data-sx="di" data-p="seo_tk">Xem từ khóa</button></div></div>
   <div class="${bai.length?"":"ok"}"><span class="sx-mut sx-sm">Bài chờ chị duyệt</span><b>${bai.length}</b><span class="sx-sm">${bai.length?"Đã tự chấm 15 điểm và lọc từ cấm":"Không có bài đang chờ"}</span><div><button class="btn ${bai.length?"pri":""}" data-sx="di" data-p="seo_dy">Đọc và duyệt</button></div></div>
   <div class="${bs.length?"":"ok"}"><span class="sx-mut sx-sm">Agent cần chị bổ sung thông tin</span><b>${bs.length}</b><span class="sx-sm">${bs.length?"Bài có chỗ [CẦN BỔ SUNG] vì DNA chưa có số liệu":"Không có chỗ nào thiếu"}</span>${bs.length?`<div><button class="btn" data-sx="mo" data-ten="${esc(bs[0].ten)}">Mở bài cần bổ sung</button></div>`:""}</div>
  </div>
  <div class="card"><div class="sx-hd"><h2>Luồng việc</h2><span class="sx-mut sx-sm">Bấm từng ô để mở phần đó</span></div><div class="sx-flow">
   ${o(A.tk.length,"1. Tìm từ khóa",A.lanCuoi?"Tìm lần cuối "+gio(A.lanCuoi):"Chưa tìm","","seo_tk")}${o(cho,"2. Chờ chị duyệt từ khóa",cho?"Cần chị bấm duyệt":"Không có",cho?"w":"","seo_tk")}${o(viet+hang,"3. Agent viết, sửa",dangLam?"Đang làm":viet+hang?`${viet+hang} việc trong hàng`:"Hàng trống",dangLam?"a":"","seo_bv")}${o(bai.length,"4. Chờ chị duyệt bài","Đã chấm 15 điểm",bai.length?"w":"","seo_dy")}${o(dang,"5. Đã đăng","Sau khi chị duyệt","","seo_bv")}${o("—","6. Theo dõi thứ hạng","Chưa nối Google","","seo_do")}
  </div></div>
  <div class="sx-two sx-eqh">
   <div class="card"><div class="sx-hd"><h2>Hàng việc của agent</h2><button class="btn sm" data-sx="giao">+ Giao thêm việc</button></div><div class="sx-cuon">${hv.map((h,i)=>`<div class="sx-q${h[3]?" now":""}"><span class="n">${i+1}</span><div>${esc(h[0])}<div class="sx-mut sx-sm">${esc(h[1])}</div></div>${tag(h[2],h[3]?["#efedff","#5b4fe0"]:["#f1f5f9","#475569"])}</div>`).join("")||'<p class="sx-mut">Hàng trống. Chị duyệt từ khóa hoặc giao việc thì agent có việc làm.</p>'}</div></div>
   <div class="card"><div class="sx-hd"><h2>Agent đang làm gì</h2><span class="sx-mut sx-sm">Ghi theo giờ</span></div><div class="sx-log sx-cuon">${nhatKy()}</div></div>
  </div>
  <div class="card"><div class="sx-hd"><h2>Kết quả trên Google</h2><span class="sx-mut sx-sm">Có số khi nối Google Search Console</span></div><div class="sx-kpi">${["Từ khóa trong top 10","Lượt hiện trên Google, 7 ngày","Lượt bấm vào web, 7 ngày","Đơn và đăng ký tư vấn từ Google"].map(t=>`<div><small>${t}</small><b>Chưa nối Google</b></div>`).join("")}</div></div>`;
}

/* ---------- Kế hoạch & từ khóa ---------- */
const TTK={cho:["Chờ duyệt","#fff4e0","#b45309"],duyet:["Đã duyệt, chờ viết","#efedff","#5b4fe0"],viet:["Agent đang viết","#efedff","#5b4fe0"],bai:["Đã có bài","#dcfce7","#15803d"],bo:["Đã bỏ","#f1f5f9","#475569"]};
const chonLoc=(id,ten,ds,gt)=>`<label class="sx-dd"><span>${ten}:</span><select id="${id}">${ds.map(([v,t,n])=>`<option value="${esc(v)}"${v===gt?" selected":""}>${esc(t)}${n!=null?` (${n})`:""}</option>`).join("")}</select></label>`;
function pTK(){
  const cumOf=t=>t.cum&&A.cum.find(c=>c.ten===t.cum);
  const tk=A.tk.filter(t=>(!LOCTT||t.tt===LOCTT)&&(!LOCCL||t.nhom===LOCCL)&&(!LOCK||(t.kenh||"")===LOCK)).slice().reverse().sort((a,b)=>(a.uu||9)-(b.uu||9));
  [...SEL].forEach(id=>{if(!A.tk.some(t=>t.id===id&&t.tt==="cho"))SEL.delete(id)});
  const the=A.nhom.map(n=>{const cs=A.cum.filter(c=>c.nhom===n),k=cs.reduce((s,c)=>s+c.phu.length+1,0)||A.tk.filter(t=>t.nhom===n&&t.tt!=="bo").length,b=A.bai.filter(x=>x.nhom===n).length,d=A.bai.filter(x=>x.nhom===n&&x.tt==="Đã đăng").length;
    return `<button class="sx-cl${LOCCL===n?" on":""}" data-sx="locCl" data-v="${esc(n)}">${tagN(n)}<div class="sx-clr"><span>Cụm (bài)</span><b>${cs.length}</b></div><div class="sx-clr"><span>Từ khóa</span><b>${k}</b></div><div class="sx-clr"><span>Bài đã viết · đăng</span><b>${b} · ${d}</b></div><div class="sx-bar"><i style="width:${cs.length?Math.min(100,Math.round(100*b/cs.length)):0}%"></i></div></button>`}).join("");
  const nCho=A.tk.filter(t=>t.tt==="cho"&&(!LOCCL||t.nhom===LOCCL)).length;
  const nap=!A.khaoSat&&A.coKhaoSat?`<div class="sx-canh tim sx-row" style="justify-content:space-between"><span><b>Bảng khảo sát từ khóa ${A.coKhaoSat.slice(8,10)}/${A.coKhaoSat.slice(5,7)} chưa nạp.</b> 31 cụm theo 5 sản phẩm bán chạy và tệp đại lý, NPP. Nạp xong, từ khóa cũ chuyển sang Đã bỏ (không xóa).</span><button class="btn pri" data-sx="napKS">Nạp bảng khảo sát</button></div>`:"";
  const dong=t=>{const c=cumOf(t),s=TTK[t.tt],y=c?[c.pheu,c.trang]:yDinh(t.tu),moi=c?c.phu.filter(p=>p.moi).length:0,mo=MOCUM.has(t.id);
    return `<tr><td>${t.tt==="cho"?`<input type="checkbox" data-chon="${esc(t.id)}"${SEL.has(t.id)?" checked":""} aria-label="Chọn ${esc(t.tu)}">`:""}</td>
     <td class="sx-wrap">${c?`<b class="sx-b">${esc(c.ten)}</b><span class="sx-why">Từ khóa chính: ${esc(c.chinh)} · <button class="sx-lnk" data-sx="moCum" data-id="${esc(t.id)}">${mo?"Ẩn":"Xem"} ${c.phu.length+1} từ trong cụm</button>${moi?` · <b style="color:#15803d">+${moi} từ mới</b>`:""}</span>`:`<b class="sx-b">${esc(t.tu)}</b><span class="sx-why">${esc(t.nguon)} · ${gio(t.luc)}${t.luu?" · "+esc(t.luu):""}${t.loi?` · <span style="color:#b91c1c">Chưa viết được, agent thử lại sáng mai</span>`:""}</span>`}</td>
     <td>${tagN(t.nhom)}</td><td class="sx-sm">${t.kenh==="B2B"?"B2B":t.kenh?"Bán lẻ":"—"}</td><td>${t.uu?tag(t.uu===1?"1 · Trước":"2 · Sau",t.uu===1?["#fdecec","#b91c1c"]:["#f1f5f9","#475569"]):'<span class="sx-mut">—</span>'}</td>
     <td class="sx-sm sx-wrap">${esc(y[0])}<span class="sx-why">${esc(y[1])}</span></td><td class="sx-sm sx-mut sx-wrap" style="font-size:12px">Chưa nối Google</td><td>${tag(s[0],[s[1],s[2]])}</td>
     <td class="sx-nut">${t.tt==="cho"||t.tt==="bo"?`<button class="btn pri sm" data-sx="mot" data-tt="duyet" data-id="${esc(t.id)}">Duyệt</button>`:""}${t.tt==="cho"||t.tt==="duyet"?`<button class="btn sm" data-sx="mot" data-tt="bo" data-id="${esc(t.id)}">Bỏ</button>`:""}${t.tt==="bai"&&t.bai?`<button class="btn sm" data-sx="mo" data-ten="${esc(t.bai)}">Xem bài</button>`:""}</td></tr>
     ${c&&mo?`<tr class="sx-phu"><td></td><td colspan="8">${c.ghi?`<div class="sx-why" style="margin-bottom:6px">Lưu ý: ${esc(c.ghi)} · Dẫn tới: ${esc(c.dan)}</div>`:`<div class="sx-why" style="margin-bottom:6px">Dẫn tới: ${esc(c.dan)}</div>`}<div class="sx-chips">${[{tu:c.chinh},...c.phu].map(p=>`<span class="sx-chip${p.moi?" moi":""}" title="${esc([p.yd,p.pheu,p.nguon,p.moi?"Agent tìm "+gio(p.moi):""].filter(Boolean).join(" · "))}">${esc(p.tu)}</span>`).join("")}</div></td></tr>`:""}`};
  return `<div class="sx-hd"><div><h1>Kế hoạch & từ khóa</h1><div class="sx-mut sx-sm">Mỗi cụm là 1 bài hoặc 1 trang (tài liệu TAKI Phần 4). Chị duyệt cụm nào thì agent viết cụm đó. Agent tìm từ mới mỗi sáng ${A.gio} và gắn vào cụm.</div></div><div class="sx-row"><button class="btn" data-sx="di" data-p="seo_kh">Sổ kế hoạch TAKI</button><button class="btn pri" data-sx="tim">Cho agent tìm từ khóa ngay</button></div></div>
  ${nap}<div class="sx-cls">${the}</div>
  <div class="card"><div class="sx-hd"><div class="sx-row">${chonLoc("sxLocTT","Trạng thái",[["","Tất cả",A.tk.length],...Object.entries(TTK).map(([k,v])=>[k,v[0],A.tk.filter(t=>t.tt===k).length])],LOCTT)}${chonLoc("sxLocCL","Sản phẩm",[["","Tất cả"],...A.nhom.map(n=>[n,n,A.tk.filter(t=>t.nhom===n).length])],LOCCL)}${chonLoc("sxLocK","Kênh",[["","Tất cả"],["Bán lẻ","Bán lẻ"],["B2B","Đối tác (B2B)"]],LOCK)}${LOCTT||LOCCL||LOCK?'<button class="btn sm" data-sx="xoaLoc">Xóa lọc</button>':""}</div><span class="sx-mut sx-sm">${tk.length} dòng</span></div>
   ${SEL.size?`<div class="sx-bulk"><b>Đã chọn ${SEL.size}</b><button class="btn pri sm" data-sx="nhieu" data-tt="duyet">Duyệt</button><button class="btn sm" data-sx="nhieu" data-tt="bo">Bỏ</button><button class="btn sm" data-sx="boChon">Bỏ chọn</button></div>`:""}
   <div class="tbl khb-tu"><table class="sx-tb"><colgroup><col style="width:34px"><col style="width:26%"><col style="width:14%"><col style="width:7%"><col style="width:9%"><col style="width:12%"><col style="width:7%"><col style="width:9%"><col style="width:120px"></colgroup>
    <thead><tr><th>${LOCTT==="cho"&&nCho?`<input type="checkbox" data-sx="tatca" aria-label="Chọn tất cả"${SEL.size===nCho?" checked":""}>`:""}</th><th>Cụm (1 bài / 1 trang)</th><th>Sản phẩm</th><th>Kênh</th><th>Ưu tiên</th><th>Tầng phễu · loại trang</th><th>Lượng tìm</th><th>Trạng thái</th><th></th></tr></thead>
    <tbody>${tk.slice(0,200).map(dong).join("")||`<tr><td colspan="9" class="empty">${A.tk.length?"Không có dòng ở mục này.":"Chưa có từ khóa."}</td></tr>`}</tbody></table></div>
   <p class="sx-mut sx-sm" style="margin:10px 0 0">Lượng tìm và độ cạnh tranh chưa có số thật: sẽ có khi nối Google. Từ khóa cũ không bị xóa, nằm ở mục Đã bỏ.</p></div>`;
}

/* ---------- Bài viết ---------- */
const dauBang=(cot,ten)=>`<div class="tbl"><table class="sx-tb"><colgroup>${cot.map(w=>`<col style="width:${w}">`).join("")}</colgroup><thead><tr>${ten.map(t=>`<th>${t}</th>`).join("")}</tr></thead><tbody>`;
function pBV(){
  const all=dsBai(),ds=all.filter(b=>(!LOCB||ttBai(b)===LOCB)&&(!LOCBN||b.nhom===LOCBN)&&(!TIM||(b.tieuDe+" "+b.tuKhoa).toLowerCase().includes(TIM.toLowerCase())));
  const ks=Object.keys(TTB).filter(k=>k!=="nhap"||all.some(b=>ttBai(b)==="nhap")),dem=k=>all.filter(b=>ttBai(b)===k).length;
  const dong=b=>`<tr${b.ten?` data-sx="mo" data-ten="${esc(b.ten)}" tabindex="0"`:""} title="${esc(b.tieuDe)}"><td><div class="sx-t1">${anhBai(b,34)}<span>${esc(b.tieuDe)}</span>${b.viPham?`<i class="sx-dot" title="${b.viPham} từ cấm"></i>`:""}</div></td><td>${tagN(b.nhom)}</td><td class="sx-sm">${gio(b.luc)}</td><td>${diemO(b.d15)}</td><td>${tagTT(ttBai(b))}</td><td>${b.tt==="Đã đăng"?`<span class="sx-sm" title="${esc(b.url)}">${b.dangLuc?gio(b.dangLuc).replace(/ \d\d:\d\d$/,""):esc(b.ngay)}</span>`:'<span class="sx-mut">—</span>'}</td></tr>`;
  const bang=dauBang(["40%","15%","11%","7%","17%","10%"],["Bài viết","Nhóm","Viết lúc","Điểm","Trạng thái","Đăng"])+(ds.map(dong).join("")||`<tr><td colspan="6" class="empty">Không có bài ở mục này.</td></tr>`)+"</tbody></table></div>";
  const cot=`<div class="sx-board">${ks.map(k=>{const x=ds.filter(b=>ttBai(b)===k);return `<div class="sx-col"><h3>${TTB[k][0]}<span class="sx-mut">${x.length}</span></h3>${x.map(b=>`<button class="sx-bc" ${b.ten?`data-sx="mo" data-ten="${esc(b.ten)}"`:"disabled"}>${b.coAnh?`<img src="/api/hub/seo/bai/${esc(b.ten)}/anh" alt="">`:hinh(b.nhom,"100%")}<span class="t">${esc(b.tieuDe)}</span><span class="sx-row">${diemO(b.d15)}<span class="sx-mut sx-sm">${gio(b.luc)}</span></span></button>`).join("")||'<p class="sx-mut sx-sm" style="margin:6px 4px">Trống</p>'}</div>`}).join("")}</div>`;
  return `<div class="sx-hd"><div><h1>Bài viết</h1><div class="sx-mut sx-sm">Agent viết, tự chấm, sửa theo ý chị. Bấm một bài để xem chi tiết.</div></div><div class="sx-row"><button class="btn" data-sx="di" data-p="seo_viet">Tự viết một bài</button><button class="btn pri" data-sx="giao">+ Nhờ agent viết bài</button></div></div>
  <div class="sx-sum">${ks.map(k=>`<button class="sx-sumc${LOCB===k?" on":""}" data-sx="locB" data-v="${k}">${tagTT(k)}<b>${dem(k)}</b></button>`).join("")}</div>
  <div class="card"><div class="sx-hd"><div class="sx-row">${chonLoc("sxLocB","Trạng thái",[["","Tất cả",all.length],...ks.map(k=>[k,TTB[k][0],dem(k)])],LOCB)}${chonLoc("sxLocBN","Nhóm",[["","Tất cả"],...A.nhom.map(n=>[n,n])],LOCBN)}<input id="sxTim" placeholder="Tìm tên bài, từ khóa" value="${esc(TIM)}">${LOCB||LOCBN||TIM?'<button class="btn sm" data-sx="xoaLocB">Xóa lọc</button>':""}</div>
   <div class="sx-row"><span class="sx-mut sx-sm">${ds.length} bài</span><div class="sx-seg">${[["bang","Bảng"],["cot","Theo trạng thái"]].map(([k,t])=>`<button class="${VIEW===k?"on":""}" data-sx="view" data-v="${k}">${t}</button>`).join("")}</div></div></div>
   ${VIEW==="bang"?bang:cot}</div>`;
}

/* ---------- Duyệt bài: danh sách chờ duyệt ---------- */
function pDY(){
  const ds=A.bai.filter(b=>ttBai(b)==="cho");
  return `<div class="sx-hd"><div><h1>Duyệt bài</h1><div class="sx-mut sx-sm">Bài agent đã viết xong, tự chấm 15 điểm và lọc từ cấm. Chị bấm vào để đọc, rồi duyệt hoặc dặn sửa.</div></div>${tag(ds.length+" bài chờ chị",["#fff4e0","#b45309"])}</div>
  ${ds.length?`<div class="card">${dauBang(["40%","15%","11%","7%","15%","12%"],["Bài chờ duyệt","Nhóm","Viết lúc","Điểm","Cần chị để ý",""])}${ds.map(b=>`<tr data-sx="mo" data-ten="${esc(b.ten)}" tabindex="0" title="${esc(b.tieuDe)}"><td><div class="sx-t1">${anhBai(b,34)}<span>${esc(b.tieuDe)}</span></div></td><td>${tagN(b.nhom)}</td><td class="sx-sm">${gio(b.luc)}</td><td>${diemO(b.d15)}</td><td>${b.viPham?tag(b.viPham+" từ cấm",["#fdecec","#b91c1c"]):b.canBoSung?tag(b.canBoSung+" chỗ bổ sung",["#fff4e0","#b45309"]):'<span class="sx-mut sx-sm">Không có</span>'}</td><td style="text-align:right"><span class="btn pri sm">Đọc, duyệt</span></td></tr>`).join("")}</tbody></table></div></div>`
  :`<div class="card empty"><b>Không còn bài chờ duyệt</b><br>Agent viết xong bài mới sẽ hiện ở đây.</div>`}`;
}

/* ---------- Chi tiết một bài ---------- */
const CONG=["Nguồn có xác nhận đúng từng câu đã viết","Giá, đơn vị, thời hạn khớp nhau giữa các tài liệu","Bài trả lời đúng câu hỏi, các đường dẫn mở đúng trang"];
const moBai=ten=>{if(CTT!==ten){CT=null;CTT=ten;TAB="diem";TICK=[0,0,0];XEMCU=false}if(PAGE!=="seo_ct")BACK=PAGE;di("seo_ct")};
let NAPCT=false;
function napCT(){if(NAPCT)return;NAPCT=true;svApi("/api/hub/seo/bai/"+CTT).then(d=>{NAPCT=false;CT=d;ve()},e=>{NAPCT=false;toast("Lỗi: "+e.message);di(BACK)})}
const soChu=s=>String(s).split(/\s+/).filter(Boolean).length.toLocaleString("vi");
function quaTrinh(b,q){
  const l=[[b.luc,`Agent viết xong bài cho từ khóa “${b.tuKhoa}”${q.agent?"":" (bài tự viết ở trang Viết bài)"}, tự chấm 15 điểm và lọc từ cấm DNA.`]];
  (q.lich_su||[]).forEach(x=>l.push([x.luc,x.chu]));
  if(q.sua)l.push([q.sua.dang||q.sua.luc,q.sua.dang?"Agent đang sửa theo góp ý.":"Agent sẽ sửa trong khoảng 15 phút."]);
  return l.sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
}
function pCT(){
  if(!CT||CT.ten!==CTT){napCT();return `<p class="sx-mut">Đang mở bài…</p>`}
  const b=CT,q=b.quan_ly||{},s=A.bai.find(x=>x.ten===b.ten)||{nhom:"Khác"},k=q.sua?"sua":ttBai({tt:q.trang_thai||"Nháp"}),cho=k==="cho";
  const d15=b.muoiLam.filter(m=>m.dat).length,vp=b.cham.viPham,ok=TICK.every(Boolean)&&!vp.length;
  const info=[["Từ khóa",b.tuKhoa],["Agent viết lúc",gio(b.luc)],["Độ dài",soChu(b.bai.bai_viet)+" chữ"],["Điểm",d15+"/15"],["Đăng",q.url?gio(q.dang_luc)||"Đã đăng":"Chưa"]];
  const van=XEMCU&&q.ban_truoc?q.ban_truoc:b.bai.bai_viet;
  const html=(window.seoMd?seoMd(van):`<p>${esc(van)}</p>`).replace(/\[CẦN BỔ SUNG[^\]]*\]/g,m=>`<mark class="sx-bs">${m}</mark>`);
  const tabs=[["diem","Chấm điểm"],["qt","Quá trình"],["gy","Góp ý, sửa"],...(cho?[["cong","Trước khi duyệt"]]:[])];
  const phai=TAB==="diem"?`<div class="sx-row" style="gap:14px;margin-bottom:10px">${ring(d15)}<div><b>${d15}/15 điểm</b><div class="sx-mut sx-sm">Agent tự chấm theo 15 mục của tài liệu TAKI.</div></div></div>
     ${vp.length?`<div class="sx-canh"><b>Có ${vp.length} từ cấm DNA:</b> ${vp.map(esc).join("; ")}.${k!=="sua"?'<br><button class="btn sm" data-sx="gyCam" style="margin-top:6px">Nhờ agent sửa từ cấm</button>':""}</div>`:""}
     ${b.cham.canBoSung?`<div class="sx-canh vang">Còn ${b.cham.canBoSung} chỗ [CẦN BỔ SUNG]: DNA chưa có số liệu. Chị ghi số vào ô Góp ý để agent điền.</div>`:""}
     ${b.muoiLam.map(m=>`<div class="sx-ck ${m.dat?"ok":"no"}"><i>${m.dat?"✓":"✕"}</i><span>${esc(m.ten)}</span></div>`).join("")}`
   :TAB==="qt"?`<div class="sx-tl">${quaTrinh(b,q).map(([g,t])=>`<div><time>${esc(gio(g))}</time><span>${esc(t)}</span></div>`).join("")}</div>`
   :TAB==="cong"?`<p class="sx-sm sx-mut" style="margin-top:0">Ba câu phải đạt theo tài liệu TAKI. Chị tích đủ thì nút Duyệt mới bấm được.</p>${CONG.map((c,i)=>`<label class="sx-tog"><input type="checkbox" data-tick="${i}"${TICK[i]?" checked":""}> ${c}</label>`).join("")}`
   :`${q.sua?`<div class="sx-canh tim">Chị đã dặn: “${esc(q.sua.gopY)}”. ${q.sua.dang?"Agent đang sửa.":"Agent sửa trong khoảng 15 phút."}</div>`:""}
     <div class="sx-chips">${["Viết ngắn lại","Thêm ví dụ thực tế","Đổi tiêu đề cho dễ bấm hơn","Viết lại đoạn mở đầu","Thêm câu hỏi thường gặp"].map(c=>`<button data-sx="chip" data-v="${c}">${c}</button>`).join("")}</div>
     <textarea id="sxGyCT" rows="3" placeholder="${k==="dang"?"Chị muốn agent cập nhật gì trên bài đã đăng":"Chị dặn agent sửa gì (có thể ghi số liệu còn thiếu)"}"></textarea>
     <div class="sx-row" style="margin-top:8px"><button class="btn pri" data-sx="gyGui">Gửi agent sửa</button><span class="sx-mut sx-sm">Sửa xong ra bản mới, chị duyệt lại.</span></div>`;
  const act=cho?`<div class="sx-act"><button class="btn pri" data-sx="duyet"${ok?"":" disabled"}>Duyệt bài</button><button class="btn" data-sx="tab" data-v="gy">Yêu cầu sửa</button><button class="btn sx-do" data-sx="boBai">Bỏ bài</button><span class="sx-mut sx-sm">${vp.length?"Còn từ cấm, nhờ agent sửa trước":ok?"Đủ điều kiện duyệt":"Tích đủ 3 câu ở “Trước khi duyệt”"}</span></div>`
   :k==="duyet"?`<div class="sx-act"><div style="flex:1"><div class="sx-sm"><b>Đã duyệt, chờ đăng.</b> Agent tự đăng lên ailla.vn chưa nối: tạm thời đăng tay rồi dán địa chỉ bài vào đây.</div><div class="sx-row" style="margin-top:6px"><input id="sxUrl" placeholder="https://ailla.vn/..." style="flex:1"><button class="btn pri" data-sx="dang">Ghi đã đăng</button></div></div></div>`
   :k==="nhap"?`<div class="sx-act"><span class="sx-mut sx-sm" style="flex:1">Bài tự viết đang ở Nháp. Nhờ agent sửa thì bài sẽ vào Chờ duyệt.</span><button class="btn sx-do" data-sx="boBai">Bỏ bài</button></div>`:"";
  const ve1={seo_dy:"Danh sách chờ duyệt",seo_tk:"Kế hoạch & từ khóa",seo_tt:"Bàn điều khiển"}[BACK]||"Danh sách bài";
  return `<div class="sx-hd"><div><button class="btn sm" data-sx="di" data-p="${BACK}">‹ ${ve1}</button><h1 style="margin:10px 0 6px">${esc(b.bai.tieu_de)}</h1><div class="sx-row">${tagTT(k)}${tagN(s.nhom)}<span class="sx-mut sx-sm">Bản ${q.ver||1}</span>${q.ban_truoc?`<button class="btn sm" data-sx="cu">${XEMCU?"Xem bản mới":"Xem bản trước"}</button>`:""}</div></div>${q.url?`<a class="btn" href="${esc(q.url)}" target="_blank" rel="noopener">Xem trên web</a>`:""}</div>
  <div class="sx-info">${info.map(([a,v])=>`<div><small>${a}</small><b>${esc(v)}</b></div>`).join("")}</div>
  <div class="sx-rv"><div class="card">${b.coAnh?`<img class="sx-cover" src="/api/hub/seo/bai/${esc(b.ten)}/anh" alt="${esc(b.bai.tieu_de)}">`:""}
    <div class="sx-gg"><i>ailla.vn › ${esc(b.bai.duong_dan||"")}</i><b>${esc(b.bai.tieu_de)}</b>${esc(b.bai.mo_ta||"")}</div>
    ${XEMCU?'<p class="sx-canh tim">Đang xem bản trước khi agent sửa.</p>':""}<div class="sx-art">${html}${!XEMCU&&(b.bai.cau_hoi||[]).length?`<h3>Câu hỏi thường gặp</h3>${b.bai.cau_hoi.map(x=>`<h4>${esc(x.hoi)}</h4><p>${esc(x.dap)}</p>`).join("")}`:""}</div></div>
   <div class="card sx-side"><div class="sx-tabs">${tabs.map(([t,n])=>`<button class="${TAB===t?"on":""}" data-sx="tab" data-v="${t}">${n}</button>`).join("")}</div>${phai}${act}</div></div>`;
}

/* ---------- Cài đặt agent ---------- */
function pCD(){
  return `<div class="sx-hd"><div><h1>Cài đặt agent</h1><div class="sx-mut sx-sm">Chị đổi ở đây, agent làm theo từ lượt sau.</div></div></div>
  <div class="card sx-set">
   <div><div><b>Agent tự chạy</b><div class="sx-mut sx-sm">Tạm dừng thì agent không tìm, không viết, không sửa.</div></div><button class="btn${A.tamDung?" pri":""}" data-sx="dung">${A.tamDung?"▶ Cho chạy lại":"Tạm dừng"}</button></div>
   <div><div><b>Số bài agent viết mỗi ngày</b><div class="sx-mut sx-sm">Viết lúc ${A.gio} sáng, lấy từ khóa chị đã duyệt, cũ trước.</div></div><select id="sxBaiNgay">${[1,2,3].map(n=>`<option value="${n}"${n===A.baiNgay?" selected":""}>${n} bài/ngày</option>`).join("")}</select></div>
   <div><div><b>Giờ chạy mỗi sáng</b><div class="sx-mut sx-sm">Tìm từ khóa mới rồi viết bài.</div></div><b>${A.gio}</b></div>
   <div><div><b>Sửa bài theo góp ý</b><div class="sx-mut sx-sm">Chị góp ý xong, agent sửa ở lượt 15 phút kế tiếp, cả ngày.</div></div><b>Trong 15 phút</b></div>
   <div><div><b>Nguồn tìm từ khóa</b><div class="sx-mut sx-sm">Gợi ý tìm kiếm Google và câu khách hỏi qua Zalo 7 ngày gần nhất. Bỏ từ không dấu, lạc chủ đề, tên hãng khác.</div></div><b>Miễn phí</b></div>
   <div><div><b>Luật cứng khi viết</b><div class="sx-mut sx-sm">Viết theo DNA AILLA. Còn từ cấm thì không duyệt được. Phải tích đủ 3 câu kiểm tra TAKI. Không tự đăng lên web.</div></div><b>Luôn bật</b></div>
   <div><div><b>Báo cáo tuần</b><div class="sx-mut sx-sm">Sáng thứ Hai 8:00 agent lập báo cáo, kèm đề xuất, nhắn chị qua trợ lý trên web.</div></div><b>Thứ Hai 8:00</b></div>
  </div>${oAnh()}`;
}

/* ---------- Báo cáo tuần (chị Hoa duyệt demo 19/12): số thật trên web, số Google chưa nối thì ghi "Chưa nối Google" ---------- */
const dm=s=>s?s.slice(8,10)+"/"+s.slice(5,7):"";
const LOAI_ANH=[["chung","Bối cảnh chung (mọi ảnh)"],["aibio","Bài côn trùng, sản phẩm AiBio"],["kienThuc","Bài chia sẻ kiến thức"],["daiLy","Bài tuyển đại lý, NPP"],["banLe","Bài bán lẻ"]];
const demDX=()=>{const b=A&&A.bc&&A.bc[A.bc.length-1];window.SEO_DX=b?b.dx.filter(d=>d.tt==="cho").length:0};
function pBC(){
  const ds=A.bc||[],i=Math.min(BCI,ds.length-1),b=ds[i<0?ds.length-1:i];
  const nut=`<div class="sx-row">${ds.length>1?`<select id="sxBcTuan" style="width:auto">${ds.map((x,k)=>`<option value="${k}"${x===b?" selected":""}>Tuần ${dm(x.tu)} đến ${dm(x.den)}</option>`).reverse().join("")}</select>`:""}<button class="btn" data-sx="lapBC">Lập báo cáo ngay</button></div>`;
  const kn=A.ketNoi||{},cn='<span class="sx-mut">Chưa nối Google</span>';
  const quyen=`<div class="card"><h2 style="margin-bottom:8px">Việc cần chị cấp quyền (làm một lần)</h2><table class="sx-bct"><tr><th>Việc</th><th>Để làm gì</th><th></th></tr>
   ${[["Tài khoản Biên tập trên ailla.vn","Agent đăng bài chị đã duyệt",kn.aillaVn],["Google Search Console","Biết hạng, lượt hiện, lượt bấm thật",kn.google],["Hồ sơ Google Maps","Đăng tin, trả lời đánh giá (chị duyệt lời đáp)",kn.maps],["Tài khoản vẽ ảnh ChatGPT","Vẽ ảnh bìa theo bối cảnh ở Cài đặt agent",kn.chatgpt]].map(([a,c,x])=>`<tr><td>${a}</td><td class="sx-mut">${c}</td><td>${x?tag("Đã nối",["#e8f7ee","#15803d"]):tag("Chưa nối",["#eef0ff","#4338ca"])}</td></tr>`).join("")}</table></div>`;
  const dan=`<div class="card"><h2 style="margin-bottom:8px">Trao đổi với agent</h2><p class="sx-sm sx-mut" style="margin:0 0 8px">Chị dặn gì chung (giọng văn, điều nên tránh, hướng làm), agent làm theo ở mọi bài sau.</p>
   <div class="sx-row"><input id="sxDan" style="flex:1;min-width:200px" placeholder="Chị ghi lời dặn hoặc giao thêm việc…"><button class="btn pri" data-sx="dan">Gửi</button></div>
   ${(A.dan||[]).length?`<div class="sx-sm" style="margin-top:10px">${A.dan.slice(-5).reverse().map(d=>`<div style="padding:5px 0;border-top:1px solid #f2f2f6"><span class="sx-mut">${gio(d.luc)}</span> · ${esc(d.chu)}</div>`).join("")}</div>`:""}</div>`;
  if(!b)return `<div class="sx-hd"><div><h1>Báo cáo tuần</h1><div class="sx-mut sx-sm">Agent tự lập sáng thứ Hai 8:00 và nhắn chị qua trợ lý trên web.</div></div>${nut}</div>
   <div class="card"><p style="margin:0">Chưa có báo cáo nào. Sáng thứ Hai tới agent lập báo cáo đầu tiên; chị muốn xem ngay thì bấm "Lập báo cáo ngay".</p></div><div class="sx-two">${quyen}${dan}</div>`;
  const s=b.so,cho=b.dx.filter(d=>d.tt==="cho").length;
  const kpi=(t,v,g)=>`<div class="sx-bck"><span class="sx-mut sx-sm">${t}</span><b>${v}</b><span class="sx-sm sx-mut">${g||""}</span></div>`;
  return `<div class="sx-hd"><div><h1>Báo cáo tuần ${dm(b.tu)} đến ${dm(b.den)}</h1><div class="sx-mut sx-sm">Agent lập lúc ${gio(b.luc)} · tự lập sáng thứ Hai 8:00 và nhắn chị qua trợ lý trên web.</div></div><div class="sx-row">${cho?tag(`Chờ chị bấm ${cho} đề xuất`,["#fff4e0","#b45309"]):""}${nut}</div></div>
  <div class="sx-bc4">${kpi("Bài agent viết",s.viet,`chị duyệt ${s.duyet}, ${s.lanDau} bài duyệt ngay lần đầu`)}${kpi("Bài ghi đã đăng",s.dang,"lên ailla.vn")}${kpi("Lượt hiện trên Google",cn)}${kpi("Lượt bấm vào web",cn)}</div>
  <div class="sx-two">
   <div class="card"><h2 style="margin-bottom:8px">Tuần này agent đã làm</h2><table class="sx-bct"><tr><th>Việc</th><th>Kết quả</th></tr>
    <tr><td>Viết bài</td><td>${s.viet} bài; chị duyệt ${s.duyet}; ${s.dangSua} bài đang sửa theo góp ý</td></tr>
    <tr><td>Chờ chị duyệt</td><td>${s.choDuyet} bài${s.choDuyet?` · <button class="sx-lnk" data-sx="di" data-p="seo_dy">Mở Duyệt bài</button>`:""}</td></tr>
    <tr><td>Tìm từ khóa mới</td><td>${s.tuMoi} từ, gắn vào ${s.cumTuMoi} cụm; còn ${s.cumChuaViet} cụm chưa viết</td></tr>
    <tr><td>Số bài mỗi ngày</td><td>${s.baiNgay} bài/ngày</td></tr>
    <tr><td>Google Maps</td><td class="sx-mut">Chưa nối</td></tr></table></div>
   <div class="card"><h2 style="margin-bottom:8px">Bài nào đang lên</h2><p class="sx-mut" style="margin:0">Hạng trên Google, lượt hiện và lượt bấm của từng bài sẽ hiện ở đây khi nối Google Search Console. Em không đặt số mẫu.</p></div>
  </div>
  <div class="card"><h2 style="margin-bottom:10px">Agent đề xuất tuần sau (chị chỉ cần bấm)</h2>
   ${b.dx.length?b.dx.map((d,k)=>`<div class="sx-dx"><div class="sx-dxs">${k+1}</div><div style="flex:1;min-width:0"><b>${esc(d.tieu)}</b><div class="sx-mut sx-sm" style="margin-top:3px">Lý do: ${esc(d.lyDo)}</div>${d.tt==="gop_y"?`<div class="sx-sm" style="margin-top:4px">Chị góp ý: ${esc(d.gopY)}</div>`:""}
     ${d.tt==="cho"&&GYDX===d.id?`<div class="sx-row" style="margin-top:8px"><input id="sxGyDx" style="flex:1" placeholder="Chị muốn đổi thế nào?"><button class="btn pri sm" data-sx="dxGui" data-id="${esc(d.id)}">Gửi</button></div>`:""}</div>
     <div class="sx-row" style="flex:none">${d.tt==="cho"?`<button class="btn pri sm" data-sx="dxOk" data-id="${esc(d.id)}">Đồng ý</button><button class="btn sm" data-sx="dxGy" data-id="${esc(d.id)}">Góp ý</button>`:tag(d.tt==="dong_y"?"Đã đồng ý":"Đã góp ý",d.tt==="dong_y"?["#e8f7ee","#15803d"]:["#eef0ff","#4338ca"])}</div></div>`).join(""):`<p class="sx-mut" style="margin:0">Tuần này agent không đề xuất đổi gì: giữ ${s.baiNgay} bài/ngày, viết tiếp các cụm chị đã duyệt.</p>`}</div>
  <div class="sx-two">${quyen}${dan}</div>`;
}
function oAnh(){
  const v=A.anh||{};
  return `<div class="card sx-anh" style="margin-top:14px"><h2>Bối cảnh ảnh bìa cho ChatGPT</h2>
   <p class="sx-sm sx-mut" style="margin:4px 0 10px">Agent viết xong bài sẽ gửi ChatGPT: bối cảnh chung + bối cảnh theo loại bài + tiêu đề, tóm tắt bài + file logo thật. ChatGPT tự sáng tạo bố cục, màu, hình. Ảnh hiện cùng bài để chị duyệt. ${A.ketNoi&&A.ketNoi.chatgpt?"":"<b>Chưa nối tài khoản ChatGPT</b>, nối xong agent mới vẽ được."}</p>
   ${LOAI_ANH.map(([k,t])=>`<label class="sx-sm"><b>${t}</b></label><textarea id="sxAnh_${k}" rows="3">${esc(v[k]||"")}</textarea>`).join("")}
   <div class="sx-row" style="margin-top:8px"><button class="btn pri" data-sx="luuAnh">Lưu bối cảnh</button><span class="sx-mut sx-sm">Xóa trống một ô rồi lưu là quay về mặc định.</span></div></div>`;
}

/* ---------- Gắn trang ---------- */
const VE={seo_tt:pTQ,seo_bc:pBC,seo_tk:pTK,seo_bv:pBV,seo_dy:pDY,seo_ct:pCT,seo_cd:pCD};
function trang(m){
  if(A&&!BAN&&Date.now()-LUC>30000)tai();
  if(!A){tai();m.innerHTML=`<p class="sx-mut">${esc(BAN)||"Đang tải…"}</p>`;return}
  m.innerHTML=`<div class="sx">${thanhAgent()}${VE[PAGE]()}</div>`;
  m.onclick=e=>{const t=e.target.closest("[data-sx]");if(t&&!t.disabled&&m.contains(t))VIEC[t.dataset.sx](t)};
  m.onkeydown=e=>{const r=e.target.closest&&e.target.closest("tr[data-sx]");if(r&&e.key==="Enter")r.click()};
  m.querySelectorAll("[data-chon]").forEach(x=>x.onchange=()=>{x.checked?SEL.add(x.dataset.chon):SEL.delete(x.dataset.chon);ve()});
  m.querySelectorAll("[data-tick]").forEach(x=>x.onchange=()=>{TICK[+x.dataset.tick]=x.checked?1:0;ve()});
  const on=(id,f)=>{const x=m.querySelector("#"+id);if(x)x.onchange=()=>f(x.value)};
  on("sxLocTT",v=>{LOCTT=v;SEL.clear();ve()});on("sxLocCL",v=>{LOCCL=v;SEL.clear();ve()});on("sxLocK",v=>{LOCK=v;SEL.clear();ve()});on("sxLocB",v=>{LOCB=v;ve()});on("sxLocBN",v=>{LOCBN=v;ve()});
  on("sxBcTuan",v=>{BCI=+v;ve()});
  on("sxBaiNgay",v=>lam("Đang lưu…",async()=>{await api("/cai-dat","PUT",{baiNgay:+v});toast("Đã đổi: "+v+" bài/ngày")}));
  const ti=m.querySelector("#sxTim");if(ti)ti.oninput=()=>{TIM=ti.value;clearTimeout(window._sxTi);window._sxTi=setTimeout(()=>{ve();const x=$("#sxTim");if(x){x.focus();x.setSelectionRange(TIM.length,TIM.length)}},350)};
}
const duyetTu=(ids,tt)=>lam("Đang lưu…",async()=>{const r=await api("/duyet","POST",{ids,tt});ids.forEach(i=>SEL.delete(i));toast(tt==="duyet"?`Đã duyệt ${r.n} từ khóa`:`Đã bỏ ${r.n} từ khóa`)});
const gopY=(ten,gy)=>lam("Đang gửi agent…",async()=>{await api("/gop-y","POST",{ten,gopY:gy});if(ten===CTT){CT=null;TAB="gy"}toast("Đã gửi. Agent sửa trong khoảng 15 phút")});
const VIEC={
  di:x=>di(x.dataset.p),
  lapBC:()=>lam("Agent đang lập báo cáo…",async()=>{await api("/bao-cao","POST");BCI=99;toast("Đã lập báo cáo")}),
  dxOk:x=>{const b=A.bc[Math.min(BCI,A.bc.length-1)];lam("Đang lưu…",async()=>{await api("/de-xuat","POST",{tuan:b.tuan,id:x.dataset.id,viec:"dong_y"});toast("Đã đồng ý, agent làm từ lượt sau")})},
  dxGy:x=>{GYDX=GYDX===x.dataset.id?"":x.dataset.id;ve();const i=$("#sxGyDx");if(i)i.focus()},
  dxGui:x=>{const v=$("#sxGyDx").value.trim();if(!v)return toast("Ghi góp ý trước đã");const b=A.bc[Math.min(BCI,A.bc.length-1)];lam("Đang gửi…",async()=>{await api("/de-xuat","POST",{tuan:b.tuan,id:x.dataset.id,viec:"gop_y",gopY:v});GYDX="";toast("Đã gửi góp ý cho agent")})},
  dan:()=>{const v=$("#sxDan").value.trim();if(!v)return toast("Ghi lời dặn trước đã");lam("Đang gửi…",async()=>{await api("/dan","POST",{chu:v});toast("Agent đã ghi nhận, làm theo ở các bài sau")})},
  luuAnh:()=>{const b={};LOAI_ANH.forEach(([k])=>b[k]=$("#sxAnh_"+k).value);lam("Đang lưu…",async()=>{await api("/anh","PUT",b);toast("Đã lưu bối cảnh ảnh bìa")})},
  mo:x=>moBai(x.dataset.ten),
  giao:()=>{GIAO=!GIAO;ve()},
  dung:()=>lam("Đang lưu…",async()=>{const r=await api("/cai-dat","PUT",{tamDung:!A.tamDung});toast(r.tamDung?"Đã tạm dừng agent":"Agent chạy lại")}),
  tim:()=>lam("Agent đang tìm từ khóa, khoảng nửa phút…",async()=>{const r=await api("/tim","POST");toast(r.them?`Tìm được ${r.them} từ khóa mới, chờ chị duyệt`:"Không có từ khóa mới so với bảng");LOCTT="cho";GIAO=false}),
  them:()=>{const tu=$("#sxTu").value.trim();if(!tu)return toast("Ghi từ khóa trước đã");const nhom=$("#sxNhom").value;lam("Đang giao việc…",async()=>{await api("/them","POST",{tu,nhom});GIAO=false;toast("Đã giao. Agent viết ở lượt "+A.gio+" sáng")})},
  gyGiao:()=>{const ten=$("#sxBai").value,gy=$("#sxGy").value.trim();if(!ten||!gy)return toast("Chọn bài và ghi góp ý");GIAO=false;gopY(ten,gy)},
  mot:x=>duyetTu([x.dataset.id],x.dataset.tt),
  nhieu:x=>SEL.size&&duyetTu([...SEL],x.dataset.tt),
  boChon:()=>{SEL.clear();ve()},
  tatca:()=>{const ds=A.tk.filter(t=>t.tt==="cho"&&(!LOCCL||t.nhom===LOCCL)).map(t=>t.id);if(SEL.size===ds.length)SEL.clear();else ds.forEach(i=>SEL.add(i));ve()},
  locCl:x=>{LOCCL=LOCCL===x.dataset.v?"":x.dataset.v;SEL.clear();ve()},
  xoaLoc:()=>{LOCTT="";LOCCL="";LOCK="";SEL.clear();ve()},
  moCum:x=>{MOCUM.has(x.dataset.id)?MOCUM.delete(x.dataset.id):MOCUM.add(x.dataset.id);ve()},
  napKS:()=>lam("Đang nạp bảng khảo sát…",async()=>{const r=await api("/nap-khao-sat","POST");LOCTT="cho";toast(`Đã nạp ${r.cum} cụm. ${r.cu} từ khóa cũ chuyển sang Đã bỏ`)}),
  locB:x=>{LOCB=LOCB===x.dataset.v?"":x.dataset.v;ve()},
  xoaLocB:()=>{LOCB="";LOCBN="";TIM="";ve()},
  view:x=>{VIEW=x.dataset.v;ve()},
  tab:x=>{TAB=x.dataset.v;ve()},
  cu:()=>{XEMCU=!XEMCU;ve()},
  chip:x=>{const t=$("#sxGyCT");t.value=(t.value?t.value+". ":"")+x.dataset.v;t.focus()},
  gyGui:()=>{const v=$("#sxGyCT").value.trim();if(!v)return toast("Ghi góp ý trước đã");gopY(CTT,v)},
  gyCam:()=>gopY(CTT,"Sửa các chỗ có từ cấm DNA ("+CT.cham.viPham.join("; ")+") bằng câu đúng DNA, giữ nguyên ý."),
  duyet:()=>lam("Đang duyệt…",async()=>{await api("/bai","POST",{ten:CTT,viec:"duyet",cong:TICK.map(Boolean)});CT=null;toast("Đã duyệt bài")}),
  dang:()=>{const url=$("#sxUrl").value.trim();lam("Đang lưu…",async()=>{await api("/bai","POST",{ten:CTT,viec:"dang",url});CT=null;toast("Đã ghi bài đã đăng")})},
  boBai:()=>{if(!confirm("Bỏ bài này? Bài sẽ không hiện trong danh sách nữa."))return;const v=BACK;lam("Đang bỏ bài…",async()=>{await api("/bai","POST",{ten:CTT,viec:"bo"});CT=null;CTT="";toast("Đã bỏ bài")}).then(()=>di(v))},
};

const st=document.createElement("style");st.textContent=`
.sx{--sxp:#5b4fe0}.sx h1{margin:0;font-size:20px}.sx h2{margin:0;font-size:16px}.sx h3{font-size:14px;margin:0 0 4px}
.sx-hd{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.sx-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.sx-mut{color:var(--muted)}.sx-sm{font-size:12.5px}
.sx-tag{font-size:12px;border-radius:8px;padding:2px 9px;font-weight:600;white-space:nowrap;display:inline-block}
.sx-ag{display:flex;gap:14px;align-items:center;margin-bottom:14px}.sx-agm{flex:1;min-width:0}
.sx-av{width:46px;height:46px;border-radius:50%;background:var(--sxp);color:#fff;font-weight:700;font-size:13px;display:grid;place-items:center;position:relative;flex:none}.sx-av i{position:absolute;right:0;bottom:0;width:12px;height:12px;border-radius:50%;background:#cbd5e1;border:2px solid #fff}.sx-av i.on{background:#22c55e}
.sx-viec{margin:3px 0 5px;font-size:14px}.sx-buoc{display:flex;gap:5px;flex-wrap:wrap}.sx-buoc span{font-size:11.5px;border-radius:7px;padding:2px 8px;background:#f1f1f6;color:var(--muted)}.sx-buoc .xong{background:#dcfce7;color:#15803d}.sx-buoc .dang{background:var(--sxp);color:#fff}
.sx-ban{padding:10px 12px;border-radius:10px;background:#efedff;color:#4338ca;font-weight:600}
.sx-giao{margin-bottom:14px}.sx-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.sx-g3>div{display:flex;flex-direction:column;gap:7px;align-items:flex-start}.sx-g3 input,.sx-g3 select,.sx-g3 textarea{width:100%;box-sizing:border-box}.sx-g3 p{margin:0}
.sx input:not([type=checkbox]),.sx select,.sx textarea{border:1px solid var(--line);border-radius:9px;padding:6px 10px;font:inherit;font-size:14px;background:#fff}
.sx-cho{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:14px}.sx-cho>div{background:#fff8eb;border:1px solid #f6d79b;border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:4px}.sx-cho>div.ok{background:#fff;border-color:var(--line)}.sx-cho b{font-size:26px}.sx-cho>div>div{margin-top:6px}
.sx-flow{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}.sx-st{border-radius:12px;padding:11px 12px;background:#f7f7fd;border:1px solid #ececf7;text-align:left;font:inherit;cursor:pointer}.sx-st small{display:block;color:#6b7088;font-size:12px}.sx-st b{display:block;font-size:22px;margin:3px 0}.sx-st i{font-style:normal;font-size:12px;color:var(--sxp);font-weight:600}.sx-st.w{background:#fff8eb;border-color:#f59e0b}.sx-st.w i{color:#b45309}.sx-st.a{background:#efedff;border-color:var(--sxp)}
.sx-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;margin:14px 0}.sx-eqh>.card{height:400px;display:flex;flex-direction:column;min-height:0;margin:0}.sx-cuon{flex:1;min-height:0;overflow-y:auto;padding-right:6px;scrollbar-width:thin}
.sx-q{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px solid #f2f2f6;font-size:14px}.sx-q>div{flex:1;min-width:0}.sx-q .n{width:22px;height:22px;border-radius:50%;background:#f1f1f6;display:grid;place-items:center;font-size:12px;font-weight:700;flex:none}.sx-q.now .n{background:var(--sxp);color:#fff}
.sx-log>div{display:flex;gap:10px;padding:7px 0;border-bottom:1px solid #f2f2f6;font-size:13.5px}.sx-log time{color:#8a8fa8;min-width:42px;flex:none}.sx-day{display:block;font-weight:700;font-size:12.5px;color:#6b7088;margin:10px 0 2px}
.sx-kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.sx-kpi div{border:1px solid var(--line);border-radius:12px;padding:10px 13px}.sx-kpi small{display:block;color:var(--muted);font-size:12px}.sx-kpi b{color:#9ca3af;font-size:14px}
.sx-cls{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:14px}.sx-cl{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px;text-align:left;font:inherit;cursor:pointer;display:flex;flex-direction:column;gap:5px;align-items:stretch}.sx-cl .sx-tag{align-self:flex-start}.sx-cl.on{border-color:var(--sxp);box-shadow:0 0 0 2px #e3e1fb}.sx-clr{display:flex;justify-content:space-between;font-size:13px}.sx-clr span{color:var(--muted)}
.sx-bar{height:6px;background:#eee;border-radius:4px;overflow:hidden;margin-top:4px}.sx-bar i{display:block;height:100%;background:var(--sxp)}
.sx-dd{display:flex;align-items:center;gap:4px;font-size:13.5px;border:1px solid #d9d9ea;border-radius:10px;padding:1px 2px 1px 10px;background:#fff}.sx .sx-dd select{border:0;font-weight:700;padding:4px 6px;background:transparent}
.sx-bulk{display:flex;gap:8px;align-items:center;background:#efedff;border-radius:10px;padding:8px 12px;margin-bottom:10px;flex-wrap:wrap}
.sx-tb{table-layout:fixed;width:100%}.sx-tb td{vertical-align:middle;padding-top:8px;padding-bottom:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sx-tb td.sx-wrap{white-space:normal}.sx-b{font-weight:600}.sx-why{display:block;color:var(--muted);font-size:12px}.sx-nut{text-align:right}.sx-nut .btn{margin-left:4px}
.sx tr[data-sx]{cursor:pointer}.sx tr[data-sx]:hover{background:#f8f7ff}
.sx-t1{display:flex;align-items:center;gap:10px;min-width:0}.sx-t1 span{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal;font-weight:600;line-height:1.35}.sx-dot{flex:none;width:8px;height:8px;border-radius:50%;background:#dc2626}
.sx-sc.ok{color:#15803d}.sx-sc.no{color:#b45309}
.sx-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}.sx-sumc{background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;font:inherit;cursor:pointer}.sx-sumc b{font-size:20px}.sx-sumc.on{border-color:var(--sxp);box-shadow:0 0 0 2px #e3e1fb}
.sx-seg{display:flex;border:1px solid #d9d9ea;border-radius:10px;overflow:hidden}.sx-seg button{border:0;background:#fff;padding:6px 12px;font:inherit;font-size:13px;font-weight:600;color:var(--muted);cursor:pointer}.sx-seg button.on{background:var(--sxp);color:#fff}
.sx-board{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.sx-col{background:#f7f7fd;border-radius:12px;padding:8px}.sx-col h3{display:flex;justify-content:space-between;font-size:13px;margin:2px 4px 8px}
.sx-bc{display:flex;flex-direction:column;gap:6px;width:100%;background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px;margin-bottom:8px;text-align:left;font:inherit;cursor:pointer}.sx-bc svg,.sx-bc img{width:100%;height:auto;border-radius:8px}.sx-bc .t{font-weight:600;font-size:13px}
.sx-info{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:14px}.sx-info div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:9px 13px}.sx-info small{display:block;color:var(--muted);font-size:12px}.sx-info b{font-weight:600;font-size:13.5px;overflow-wrap:anywhere}
.sx-rv{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(320px,1fr);gap:14px;align-items:start}.sx-rv>.card{margin:0}.sx-side{position:sticky;top:12px}
.sx-cover{width:100%;max-height:280px;object-fit:cover;border-radius:12px;margin-bottom:12px}
.sx-gg{border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:14px;font-size:13.5px;color:#4d5156}.sx-gg i{display:block;color:#188038;font-style:normal;font-size:12.5px}.sx-gg b{display:block;color:#1a0dab;font-size:18px;font-weight:500}
.sx-art{line-height:1.7;max-width:76ch;overflow-wrap:anywhere}.sx-art h2{font-size:20px}.sx-art h3{font-size:17px;margin-top:20px}.sx-bs{background:#fef08a;padding:0 3px;border-radius:4px}
.sx-tabs{display:flex;gap:2px;border-bottom:1px solid var(--line);margin-bottom:12px;flex-wrap:wrap}.sx-tabs button{border:0;background:none;padding:8px 10px;font:inherit;font-weight:600;color:var(--muted);cursor:pointer;border-bottom:2px solid transparent}.sx-tabs button.on{color:var(--sxp);border-color:var(--sxp)}
.sx-ck{display:flex;gap:8px;padding:5px 0;border-bottom:1px solid #f2f2f6;font-size:13.5px}.sx-ck i{font-style:normal;font-weight:800;width:14px}.sx-ck.ok i{color:#15803d}.sx-ck.no i{color:#dc2626}
.sx-canh{background:#fdecec;color:#991b1b;border-radius:10px;padding:10px;margin:0 0 10px;font-size:13.5px}.sx-canh.vang{background:#fff8eb;color:#92400e}.sx-canh.tim{background:#efedff;color:#4338ca}
.sx-tl{border-left:2px solid #e3e1fb;margin-left:6px;padding-left:16px}.sx-tl div{position:relative;padding:0 0 14px;font-size:13.5px}.sx-tl div::before{content:'';position:absolute;left:-22px;top:4px;width:10px;height:10px;border-radius:50%;background:var(--sxp)}.sx-tl time{display:block;color:var(--muted);font-size:12px}
.sx-tog{display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-bottom:1px solid #f2f2f6;font-size:14px}
.sx-chips{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 8px}.sx-chips button{border:1px solid #d9d9ea;background:#fff;border-radius:99px;padding:3px 11px;font:inherit;font-size:12.5px;cursor:pointer}
.sx-side textarea{width:100%;box-sizing:border-box}
.sx-act{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);margin-top:14px;padding-top:12px}.sx-do{color:#b91c1c}
.sx-set>div{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:12px 0;border-bottom:1px solid #f2f2f6}
.sx td .sx-t1{display:flex!important}.sx-bc4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}.sx-bck{background:#fff;border:1px solid var(--line,#ebeaf5);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}.sx-bck b{font-size:22px}.sx-bct{width:100%;border-collapse:collapse}.sx-bct th,.sx-bct td{text-align:left;padding:8px 8px;border-bottom:1px solid #f2f2f6;font-size:13.5px;vertical-align:top;white-space:normal}.sx-bct th{color:var(--muted);font-weight:500}.sx-dx{display:flex;gap:12px;align-items:flex-start;border:1px solid #ebeaf5;border-radius:12px;padding:12px 14px;margin-bottom:10px}.sx-dxs{flex:0 0 28px;height:28px;border-radius:50%;background:#eef0ff;color:var(--sxp);font-weight:700;display:grid;place-items:center}.sx-anh textarea{width:100%;margin:4px 0 10px;font:inherit;font-size:13.5px}.sx-lnk{border:0;background:none;padding:0;font:inherit;color:var(--sxp);cursor:pointer;text-decoration:underline}.sx-phu td{background:#fafaff;white-space:normal!important}.sx-chip{display:inline-block;border:1px solid #e3e1fb;background:#fff;border-radius:99px;padding:2px 10px;font-size:12.5px;margin:0 4px 4px 0}.sx-chip.moi{border-color:#22c55e;background:#f0fdf4}.sx-cls{grid-template-columns:repeat(6,minmax(0,1fr))}.sx .sx-dd select{width:auto;min-width:0}.sx .sx-dd span{white-space:nowrap}.sx #sxTim{width:220px}.sx .sx-dd{width:auto}
@media(max-width:1100px){.sx-bc4{grid-template-columns:repeat(2,minmax(0,1fr))}.sx-flow{grid-template-columns:repeat(3,minmax(0,1fr))}.sx-two,.sx-rv,.sx-g3,.sx-cho{grid-template-columns:minmax(0,1fr)}.sx-cls{grid-template-columns:repeat(2,minmax(0,1fr))}.sx-info,.sx-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}.sx-side{position:static}.sx-eqh>.card{height:340px}}`;
document.head.appendChild(st);
window.NO_PP=window.NO_PP||new Set();PG.forEach(k=>NO_PP.add(k));
if(typeof NAV_AN_MO!=="undefined")["seo_ct","seo_kh","seo_viet","seo_duyet"].forEach(k=>NAV_AN_MO.add(k));
PG.forEach(k=>PAGES[k]=trang);
})();
