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
users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.4.6 4 2.8 4 6"/>'
};
const KPI_MAU={g:"#3c9a2e",b:"#1e5bb8",o:"#f58a1f",t:"#17915f",x:"#8a93a8",p:"#7253e0",r:"#e5383b",c:"#14a3b8"};
/* thứ tự quan trọng: dòng trên khớp trước */
const KPI_LUAT=[
[/sau thuế/i,"receipt","x"],[/cộng dồn/i,"layers","p"],[/ròng/i,"dollar","t"],[/gộp|đóng góp/i,"up","b"],
[/ngân sách/i,"pie","p"],[/chi phí|quảng cáo|hoa hồng/i,"wallet","o"],[/tiền đủ/i,"clock","c"],
[/vật tư/i,"flask","p"],[/âm|trễ|hao hụt|cần sửa|<1k|chưa nhân bản/i,"alert","r"],[/sắp hết|đang thiếu/i,"down","o"],
[/doanh (thu|số)|gmv/i,"money","g"],[/mục tiêu/i,"target","b"],[/đăng/i,"send","g"],
[/đang làm|làm gấp|lệnh/i,"edit","o"],[/đã xong|tỷ lệ chốt|win|nhân bản/i,"check","g"],[/đúng hạn/i,"time","b"],
[/còn phải làm|chưa giao/i,"list","o"],[/trung bình/i,"users","b"],[/bán ra|đơn|mua/i,"cart","g"],
[/video|view|sản xuất|tiềm năng/i,"film","p"],[/chờ|kiểm/i,"bell","b"]
];
/* st: tình trạng của ô (grn/amb/red) nếu trang có — màu tình trạng thắng màu mặc định */
function kpIco(l,st){
  const r=KPI_LUAT.find(([re])=>re.test(String(l||"")))||[0,"list","b"];
  const m={grn:"#17915f",amb:"#f08c00",red:"#e5383b"}[st]||KPI_MAU[r[2]];
  return `<span class="kpic" style="background:${m}"><svg viewBox="0 0 24 24" aria-hidden="true">${KPI_SVG[r[1]]}</svg></span>`;
}
