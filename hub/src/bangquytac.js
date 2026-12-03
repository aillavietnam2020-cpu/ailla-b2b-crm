/* =====================================================================
   QUY TẮC BẢNG (CEO chốt 03/12/2026) — áp cho MỌI bảng trên web.
   Một ý một dòng: ô ngắn (tên, số, ngày, nút) không bị bẻ thành nhiều dòng.
   Ô chữ dài (ghi chú, mô tả, địa chỉ...) mới được xuống dòng, và cột đó rộng tối thiểu 260px.
   CSS đi kèm ở cuối style.css. Ô cần xuống dòng chủ động thì gắn class "wrap" hoặc "wide".
   ===================================================================== */
(function () {
  const DAI = 48; // quá số ký tự này coi là chữ dài
  function danhDau() {
    for (const td of document.querySelectorAll('td:not(.auto-wrap)')) {
      if ((td.textContent || '').replace(/\s+/g, ' ').trim().length > DAI) td.classList.add('auto-wrap');
    }
  }
  let t;
  const chay = () => { clearTimeout(t); t = setTimeout(danhDau, 120); };
  const batDau = () => {
    danhDau();
    new MutationObserver(chay).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) batDau(); else document.addEventListener('DOMContentLoaded', batDau);
})();
