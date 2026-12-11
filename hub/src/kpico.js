/* 11/12 chị Hoa duyệt: ô số kiểu Pancake — biểu tượng tròn màu đặc, nét trắng, nằm cạnh tên ô.
   Dùng chung cho dải ô số: Tổng quan công ty, Báo cáo P&L, Content, Công việc, Sản xuất. */
const KPI_SVG={
money:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
up:'<path d="M4 18l5-6 4 3 7-8"/><path d="M15 7h5v5"/>',
wallet:'<path d="M3 7h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l3-3h10"/><circle cx="16" cy="13" r="1.2"/>',
dollar:'<path d="M12 3v18"/><path d="M16 7c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.8 2.6 4 3 4 1.3 4 3-1.8 3-4 3-4-1.3-4-3"/>',
receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
layers:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
pie:'<path d="M12 3v9h9"/><circle cx="12" cy="12" r="9"/>',
target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
film:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 12h18"/>',
send:'<path d="M21 3L3 11l7 3 3 7z"/><path d="M10 14l11-11"/>',
edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
check:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/>',
alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5"/>',
cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l3 12h11l2-8H6"/>',
box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
down:'<path d="M12 4v14M6 12l6 6 6-6"/>',
flask:'<path d="M9 3h6M10 3v6L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3"/>',
bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
truck:'<path d="M2 6h11v10H2zM13 10h5l3 3v3h-8"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
tool:'<path d="M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 0-2-2z"/>',
share:'<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 11l7.6-4M8.2 13l7.6 4"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
scale:'<path d="M12 3v18M5 21h14M4 8h16"/><path d="M4 8l-2 6h4zM20 8l-2 6h4z"/>',
tag:'<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
hash:'<path d="M5 9h14M5 15h14M10 3L8 21M16 3l-2 18"/>',
minus:'<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
building:'<path d="M4 21V5l8-3v19M12 8h8v13"/><path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2"/>',
trenddown:'<path d="M4 6l5 6 4-3 7 8"/><path d="M15 17h5v-5"/>',
bot:'<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13h.5M15 13h.5M9 17h6"/>',
power:'<path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>',
cpu:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
route:'<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H17a3.5 3.5 0 0 0 0-7H7a3.5 3.5 0 0 1 0-7h8.5"/>',
book:'<path d="M4 4h6a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3"/><path d="M20 4v15h-7"/>',
refresh:'<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M4 3v5h5M20 21v-5h-5"/>',
folder:'<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
plus:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.4.6 4 2.8 4 6"/>'
};
const KPI_MAU={g:"#3c9a2e",b:"#1e5bb8",o:"#f58a1f",t:"#17915f",x:"#8a93a8",p:"#7253e0",r:"#e5383b",c:"#14a3b8"};
/* thứ tự quan trọng: dòng trên khớp trước */
const KPI_LUAT=[
[/% ?CP|chi phí \/ doanh/i,"pie","p"],[/lương/i,"money","g"],[/hợp đồng/i,"receipt","o"],[/thử việc/i,"time","o"],[/nhân viên|nhân sự/i,"users","b"],
[/quá hạn/i,"alert","r"],[/kiểm tra|xác minh/i,"search","p"],[/khách mới/i,"plus","g"],[/quay lại/i,"refresh","p"],[/phân công/i,"users","o"],
[/\bads\b|\bqc\b|quảng cáo/i,"wallet","o"],[/roas/i,"up","t"],[/tin nhắn|data/i,"send","b"],[/đơn (tb|trung bình)/i,"tag","b"],
[/sau thuế/i,"receipt","x"],[/cộng dồn/i,"layers","p"],[/ròng/i,"dollar","t"],[/gộp|đóng góp/i,"up","b"],
[/ngân sách/i,"pie","p"],[/chi phí|quảng cáo|hoa hồng/i,"wallet","o"],[/tiền đủ/i,"clock","c"],
[/vật tư/i,"flask","p"],[/âm|trễ|hao hụt|cần sửa|<1k|chưa nhân bản/i,"alert","r"],[/sắp hết|đang thiếu/i,"down","o"],
[/doanh (thu|số)|gmv/i,"money","g"],[/mục tiêu/i,"target","b"],[/đăng/i,"send","g"],
[/đang làm|làm gấp|lệnh/i,"edit","o"],[/đã xong|tỷ lệ chốt|win|nhân bản/i,"check","g"],[/đúng hạn/i,"time","b"],
[/còn phải làm|chưa giao/i,"list","o"],[/trung bình/i,"users","b"],[/bán ra|đơn|mua/i,"cart","g"],
[/video|view|sản xuất|tiềm năng/i,"film","p"],[/chờ|kiểm/i,"bell","b"]
];
/* Đợt 2 (11/12 chị Hoa duyệt ảnh 9 trang): tên ô đúng nguyên văn → hình, màu. Khớp trước luật chung. */
const KPI_TEN={"Tiền đã thu":"money:g","Công nợ chính thức":"receipt:b","Chờ ghi nợ":"edit:o","Chờ tiền về":"clock:c","Công nợ dự kiến":"receipt:p","Nợ quá 30 ngày ›":"alert:r","Lệnh hôm nay":"list:b","Đơn cần xuất hôm nay":"truck:o","Giờ công trực tiếp hôm nay":"clock:g","Giờ công gián tiếp hôm nay":"tool:p",
"Tổng chi phí trong sổ":"wallet:o","Chi phí phân bổ theo kênh":"share:b","Chi chung, chờ phân bổ":"pie:p","Chờ xác minh":"search:r","Đã phân bổ":"check:g","Còn chưa phân bổ":"minus:r",
"Chi phí ghi nhận được":"wallet:o","Chi phí / doanh thu thực":"pie:p","So với kỳ trước":"trenddown:b","Nhận phân bổ chi chung":"scale:c","Ghi thẳng cho kênh":"edit:g",
"Số đơn":"cart:g","Số mã sàn khác nhau":"tag:b","Tổng số lượng trên đơn":"hash:p","Trừ kho":"check:t","Chưa trừ (thiếu quy tắc / thiếu mã)":"minus:r",
"Nguyên giá":"building:b","Giá trị công cụ":"building:b","Giá trị còn lại":"money:g","Còn chờ phân bổ (TK 242)":"money:g","Khấu hao tài sản":"trenddown:o","Phân bổ công cụ":"trenddown:o","Vào sản xuất (TK 154)":"tool:b","Vào chi phí bán hàng, quản lý":"wallet:o",
"Cần quyết định":"bell:r","Đơn chờ xuất":"truck:o","Mã thiếu cho đơn chờ":"box:p","Đang sản xuất":"tool:b","Hàng chờ nhập":"truck:b","Chờ kiểm kê":"search:p",
"Lộ trình onboarding":"route:b","Bắt buộc chưa đọc":"book:o","Đã xác nhận hiểu":"check:g","Có bản mới cần đọc lại":"refresh:p",
"File đang lưu":"folder:b","Thêm mới 7 ngày":"plus:g","Việc cần xử lý":"list:o",
"Giá trị đơn trung bình":"tag:b","ROAS Ads Facebook":"up:t","Tỷ lệ hủy Facebook":"minus:r","Chưa có hạn":"time:x","Xong tuần này":"check:g","Hoàn thành":"check:g","Đang mở":"list:b","Tổng việc":"list:b","Quá hạn":"alert:r","Hạn 3 ngày":"time:o","Hạn 7 ngày":"time:b"};
/* st: tình trạng của ô (grn/amb/red) nếu trang có — màu tình trạng thắng màu mặc định */
function kpIco(l,st){
  /* st dạng "hình:màu" thì dùng thẳng */
  const t=String(st||"").includes(":")?st:KPI_TEN[l]||(/^(Khấu hao|Phân bổ) tháng/.test(l)?"trenddown:o":"");
  const r=t?[0,...t.split(":")]:KPI_LUAT.find(([re])=>re.test(String(l||"")))||[0,"list","b"];
  const m={grn:"#17915f",amb:"#f08c00",red:"#e5383b"}[st]||KPI_MAU[r[2]];
  return `<span class="kpic" style="background:${m}"><svg viewBox="0 0 24 24" aria-hidden="true">${KPI_SVG[r[1]]}</svg></span>`;
}
/* 11/12 chị Hoa: ô số nào cũng phải có biểu tượng. Dải ô số trên web làm theo nhiều kiểu riêng,
   nên tự gắn vào tên ô của các kiểu còn lại (cách làm như oinfo.js); chỉ chèn biểu tượng, không vẽ lại trang. */
const KP_AUTO=".fbv3-dash .pc-m>.l,.kpi .l,.xkstrip .xk .xkl,.cqtk>span,.hs-k>small,.cwdkk>div>span,.tctile>span";
/* ô số kiểu chung: tên ô (.l) đứng ngay trên con số (.v) — Nhân sự, Báo cáo quảng cáo, TikTok, Facebook, Digital... */
function kpLaOSo(el){const n=el.nextElementSibling;return !!n&&n.classList.contains("v")&&!el.closest("table")}
function kpAuto(root){
  const R=root||document;
  [...R.querySelectorAll(KP_AUTO),...[...R.querySelectorAll(".l")].filter(kpLaOSo)].forEach(el=>{
    if(el.dataset.kpi||el.querySelector(".kpic"))return;const t=(el.textContent||"").trim();if(!t||t.length>40)return;
    el.dataset.kpi="1";el.classList.add("kpl");el.insertAdjacentHTML("afterbegin",kpIco(t))})
}
if(typeof document!=="undefined"&&typeof MutationObserver!=="undefined"){
  let kpT=0;new MutationObserver(()=>{clearTimeout(kpT);kpT=setTimeout(()=>{try{kpAuto(document)}catch(e){}},40)}).observe(document.documentElement,{childList:true,subtree:true});
}
