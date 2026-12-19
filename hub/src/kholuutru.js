/* Kho lưu trữ (chị Hoa duyệt 19/12/2026: số trên web lưu năm này qua năm khác, không xóa).
   Ba phần: báo cáo tháng đã lưu lên Drive (ngày 2 web tự lưu, CEO lưu bù được), bản cũ cất lại trước khi bấm nút thay cả bộ,
   và các ngăn số theo tháng mà trang thường đã bớt ra (tải về được). Chỉ CEO và kế toán, ở trang quản trị. */
const KLT={busy:false,at:0,kho:[],banCu:[],bot:[],files:[],ready:false,err:"",luu:""};
const kltSee=()=>typeof SV!=="undefined"&&!!SV.me&&(SV.me.role==="CEO"||(SV.perms||[]).includes("debt.read.all"));
const KLT_TEN={ads_fb:"Chi phí quảng cáo Facebook",ads_video:"Quảng cáo theo video",fb_money:"Tiền đơn Facebook (giá vốn, ship)",koc_videos:"Video KOC đã ra khỏi trang",ads_live:"File Digital (ads live), bản chụp cuối tháng",book_koc:"Tab Book KOC, bản chụp cuối tháng"};
/* tên dễ đọc cho danh sách bị bớt (path dạng ngăn.tên[.tên2]) */
const KLT_BOT={"main.activity":"Nhật ký thao tác","main.notifs":"Thông báo (chuông)","main.cards":"Thẻ việc / video đã xóa","main.cards.chat":"Trao đổi trong thẻ","main.ttWeeks":"Số TikTok theo tuần","main.qlkBaoCao":"Báo cáo kênh gửi CEO","main.fin.pblog":"Lịch sử quy tắc phân bổ","main.costs":"Chi phí đã xóa / thay","luong.nk":"Nhật ký duyệt lương","luong.ganPx":"Phiếu gán lương cũ","luong.lct":"Phiếu lên chính thức cũ"};
const KLT_XOA={orders:"Đơn hàng",order_items:"Dòng hàng trong đơn",payments:"Phiếu thu",payment_allocations:"Phân bổ phiếu thu",customers:"Khách hàng",customer_prices:"Giá riêng của khách",kho_moves:"Phiếu kho",kho_items:"Mã hàng kho",kho_bom:"Định mức sản xuất",po_lines:"Dòng mua hàng",product_prices:"Bảng giá",td_ungvien:"Ứng viên tuyển dụng",td_vitri:"Vị trí tuyển dụng",tasks:"Việc khách hàng",user_permissions:"Quyền tài khoản",ret_scans:"Phiếu hàng hoàn",channel_out:"Hàng xuất sàn",dd_tb:"Thiết bị",cc_xepca:"Xếp ca"};
const kltBotTen=p=>KLT_BOT[p]||(p.startsWith("xoa.")?"Đã xóa: "+(KLT_XOA[p.slice(4)]||"bảng "+p.slice(4)):p.startsWith("main.chat.")?"Chat phòng "+p.slice(10):p);
const kltThang=k=>{const m=String(k).split("@")[1]||"";return m.slice(5,7)+"/"+m.slice(0,4)};
const kltLuc=s=>{const d=new Date(s);return isNaN(d)?String(s||""):d.toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit",year:"numeric"})};
const kltKb=n=>n>=1048576?(n/1048576).toFixed(1).replace(".",",")+" MB":Math.max(1,Math.round(n/1024))+" KB";
function kltLoad(){if(KLT.busy)return;KLT.busy=true;KLT.err="";
  Promise.all([svApi("/api/hub/kho-luu-tru"),svApi("/api/hub/bc-file?kenh=luu")]).then(([a,b])=>{KLT.kho=a.kho||[];KLT.banCu=a.banCu||[];KLT.bot=a.bot||[];KLT.sl=a.saoLuu||[];KLT.files=b.files||[];KLT.ready=!!b.ready})
    .catch(e=>{KLT.err=e.message}).finally(()=>{KLT.busy=false;KLT.at=Date.now();if(PAGE==="kho_luu_tru")renderMain()})}
async function kltTai(key,bot){try{const r=await fetch("/api/hub/kho-luu-tru/tai?"+(bot?"bot=":"key=")+encodeURIComponent(key),{credentials:"same-origin"});if(!r.ok)throw new Error("Lỗi "+r.status);const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([await r.text()],{type:"application/json"}));a.download=key.replace(/[^\w@.-]/g,"_")+".json";document.body.appendChild(a);a.click();a.remove()}catch(e){toast("Chưa tải được: "+e.message)}}
function pKhoLuuTru(m){
  if(!kltSee()){m.innerHTML=H("Kho lưu trữ")+`<div class="note">Chỉ CEO và kế toán xem kho lưu trữ.</div>`;return}
  if(!KLT.at)kltLoad();
  const thangs=[...new Set(KLT.files.map(f=>f.ky))].sort().reverse();
  const opt=Array.from({length:14},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1-i);return d.toISOString().slice(0,7)});
  const fileRows=thangs.map(ky=>{const fs=KLT.files.filter(f=>f.ky===ky).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
    return `<tr><td><b>${ky.slice(5,7)}/${ky.slice(0,4)}</b></td><td>${fs.map(f=>`<div><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a> <span class="hint">${esc(kltLuc(f.at))} · ${esc(f.vai==="Tự động"?"web tự lưu":f.by||"")}</span></div>`).join("")}</td><td>${fs[0]&&fs[0].folderUrl?`<a href="${esc(fs[0].folderUrl)}" target="_blank" rel="noopener">Mở thư mục</a>`:""}</td></tr>`});
  const nhom={};KLT.kho.forEach(k=>{const t=k.key.split("@")[0];(nhom[t]=nhom[t]||[]).push(k)});
  const khoRows=Object.keys(nhom).sort().flatMap(t=>nhom[t].sort((a,b)=>b.key.localeCompare(a.key)).map(k=>`<tr><td>${esc(KLT_TEN[t]||t)}</td><td>${kltThang(k.key)}</td><td class="n">${kltKb(k.size)}</td><td>${esc(kltLuc(k.at))}</td><td><button class="btn sm" data-klt="${esc(k.key)}">Tải về</button></td></tr>`));
  const banRows=KLT.banCu.map(b=>`<tr><td>${esc(kltLuc(b.at))}</td><td>${esc(b.what)}</td><td>${esc(b.by)}</td><td><button class="btn sm" data-klt="${esc(b.key)}">Tải về</button></td></tr>`);
  const bang=(h,rows,trong)=>rows.length?`<div class="tbl"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`:`<div class="note">${trong}</div>`;
  const botRows=KLT.bot.map(b=>`<tr><td>${esc(kltBotTen(b.path))}</td><td class="n">${nf(b.n)}</td><td>${esc(kltLuc(b.at))}</td><td><button class="btn sm" data-kltb="${esc(b.path)}">Tải về</button></td></tr>`);
  const sl=KLT.sl||[],slOk=sl.find(x=>x.ok),slTre=!slOk||Date.now()-Date.parse(slOk.at)>8*864e5;
  const slRows=sl.map(x=>`<tr><td>${esc(kltLuc(x.at))}</td><td>${x.ok?`<span class="t-grn">✓ Đã lên Drive</span>`:`<span class="t-red">✗ Lỗi</span>`}</td><td>${x.ok?(x.link?`<a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.file)}</a>`:esc(x.file)):esc(x.loi||"")}</td><td class="n">${x.bytes?kltKb(x.bytes):""}</td><td class="n">${x.rows?nf(x.rows):""}</td></tr>`);
  m.innerHTML=H("Kho lưu trữ","Số cũ của web không bị xóa: số theo tháng, báo cáo tháng trên Drive và bản cũ trước khi thay cả bộ")+
  (KLT.err?`<div class="note">Chưa tải được kho lưu trữ: ${esc(KLT.err)}</div>`:"")+(KLT.busy&&!KLT.at?`<div class="note">Đang tải…</div>`:"")+
  `<section class="card"><div class="card-h"><h2>Sao lưu cả web lên Drive</h2><span class="hint">0 giờ 30 đêm thứ Bảy rạng sáng Chủ nhật, cất vào Drive ổ 05 › Sao lưu web ABOS, giữ mãi; Ailla Center nhắc trước và báo chị nếu lỗi</span></div>
    ${slTre?`<div class="note red">${slOk?"Đã quá 8 ngày chưa có bản sao lưu mới (lần xong gần nhất "+esc(kltLuc(slOk.at))+").":"Chưa có bản sao lưu nào lên Drive."}</div>`:""}
    ${bang(["Lúc","Kết quả","File","Dung lượng","Số dòng"],slRows,"Chưa chạy lần nào.")}</section>
  <section class="card"><div class="card-h"><h2>Báo cáo tháng trên Drive</h2><span class="hint">9 giờ sáng ngày 2 hằng tháng web tự lưu 3 file của tháng trước</span></div>
    ${isCeo()?`<div class="acts"><select id="klt-ky">${opt.map(k=>`<option value="${k}">Tháng ${k.slice(5,7)}/${k.slice(0,4)}</option>`).join("")}</select> <button class="btn" id="klt-luu" ${KLT.luu?"disabled":""}>${KLT.luu?"Đang lưu "+esc(KLT.luu)+"…":"Lưu tháng này lên Drive"}</button>${KLT.ready?"":` <span class="hint">Web chưa nối Drive</span>`}</div>`:""}
    ${bang(["Tháng","File","Thư mục"],fileRows,"Chưa có báo cáo tháng nào trên Drive.")}</section>
  <section class="card"><div class="card-h"><h2>Bản cũ trước khi thay cả bộ</h2><span class="hint">khôi phục file sao lưu, nạp file nhân sự kiểu cũ, mở lại kỳ lương, thay bảng giá sàn</span></div>
    ${bang(["Lúc lưu","Nội dung","Người bấm",""],banRows,"Chưa có bản cũ nào.")}</section>
  <section class="card"><div class="card-h"><h2>Số theo tháng</h2><span class="hint">phần trang thường đã bớt ra cho nhẹ; trang xem kỳ cũ vẫn tự đọc lại</span></div>
    ${bang(["Loại số","Tháng","Dung lượng","Cập nhật",""],khoRows,"Chưa có tháng nào phải chuyển vào kho.")}</section>
  <section class="card"><div class="card-h"><h2>Dòng đã bớt khỏi trang</h2><span class="hint">nhật ký, thông báo, chat, thẻ đã xóa… trang chỉ hiện phần gần đây, phần cũ cất ở đây</span></div>
    ${bang(["Loại","Số dòng","Cất gần nhất",""],botRows,"Chưa có dòng nào bị bớt.")}</section>`;
  m.querySelectorAll("[data-kltb]").forEach(b=>b.onclick=()=>kltTai(b.dataset.kltb,1));
  m.querySelectorAll("[data-klt]").forEach(b=>b.onclick=()=>kltTai(b.dataset.klt));
  const lb=$("#klt-luu");if(lb)lb.onclick=async()=>{const ky=$("#klt-ky").value;if(!confirm("Lưu báo cáo tháng "+ky.slice(5,7)+"/"+ky.slice(0,4)+" lên Drive? Tháng đã có file thì thêm bản mới, bản cũ vẫn giữ."))return;
    KLT.luu=ky.slice(5,7)+"/"+ky.slice(0,4);renderMain();
    try{const r=await svApi("/api/hub/bc-file/luu-thang",{method:"POST",body:JSON.stringify({ky})});toast("Đã lưu "+r.length+" file lên Drive")}catch(e){toast("Chưa lưu được: "+e.message)}
    KLT.luu="";KLT.at=0;renderMain()};
}
PAGES.kho_luu_tru=pKhoLuuTru;
MODULES.push({k:"q_klt",adm:true,zone:"Quản trị",ic:"box",n:"Kho lưu trữ",sub:"",groups:()=>[["",[MI("kho_luu_tru","Kho lưu trữ",()=>kltSee())]]]});
