// QUY TẮC BẢNG (CEO chốt 03/12/2026) — áp cho MỌI bảng trên web.
// Một ý một dòng: ô ngắn (tên, số, ngày, nút) không bị bẻ thành nhiều dòng.
// Ô chữ dài (ghi chú, mô tả, địa chỉ...) mới được xuống dòng, cột đó rộng tối thiểu 260px.
// CSS đi kèm ở cuối styles.css. Ô cần xuống dòng chủ động thì gắn className "wrap".
const DAI = 48;

function danhDau() {
  document.querySelectorAll<HTMLTableCellElement>('td:not(.auto-wrap)').forEach((td) => {
    if ((td.textContent || '').replace(/\s+/g, ' ').trim().length > DAI) td.classList.add('auto-wrap');
  });
}

export function batQuyTacBang() {
  let t: ReturnType<typeof setTimeout> | undefined;
  danhDau();
  new MutationObserver(() => {
    clearTimeout(t);
    t = setTimeout(danhDau, 120);
  }).observe(document.body, { childList: true, subtree: true });
}
