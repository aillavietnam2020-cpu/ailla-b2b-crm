/* Công nhân (chị Hoa 05/12): chỉ thấy Công việc của mình, Của tôi (chấm công, nghỉ phép, tạm ứng, phiếu lương)
   và Phiếu sản xuất, Tiến độ xưởng (xem). Không kho, không tồn kho, không khu khác.
   Nạp sau cùng để lọc cả các mục do file khác thêm vào menu. */
{
  const CN_OK=id=>CN_PAGES.includes(id)||/^(cv_|cc_toi$|np_toi$|tu_toi$|pl_toi$|hr_kpime$|anhdaidien$|thongbao$|matkhau$)/.test(id);
  MODULES.forEach(mo=>{const g=mo.groups;mo.groups=()=>{const G=g();if(!(typeof svCongNhan==="function"&&svCongNhan()))return G;
    return G.map(([n,its])=>[n,its.filter(i=>i&&CN_OK(i[0]))]).filter(x=>x[1].length)}});
}
