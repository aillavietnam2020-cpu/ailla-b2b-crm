/* =====================================================================
   KÉO ĐỔI ĐỘ RỘNG CỘT cho MỌI bảng (CEO hỏi 03/12/2026, giống phần Content).
   Rê chuột tới mép phải tiêu đề cột rồi kéo. Bấm đúp vào mép: về độ rộng tự động.
   Độ rộng lưu trên máy người dùng, mở lại trang vẫn giữ.
   ===================================================================== */
(function () {
  const EDGE = 6, KEY = 'keo_cot_v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const heads = (table) => {
    const h = table && table.tHead;
    if (!h || h.rows.length !== 1) return null; // bảng tiêu đề 2 tầng: bỏ qua
    const ths = Array.from(h.rows[0].cells);
    if (!ths.length || ths.some((th) => th.colSpan > 1 || th.querySelector('.cm-rz'))) return null; // Content đã có cách kéo riêng
    return ths;
  };
  const khoa = (ths) => location.pathname + location.hash.split('?')[0] + '|' + ths.map((t) => (t.textContent || '').trim().slice(0, 24)).join('/');
  const ganDoRong = (table, ths, ws) => {
    ths.forEach((th, i) => { th.style.width = ws[i] + 'px'; });
    table.style.tableLayout = 'fixed';
    table.style.width = ws.reduce((a, b) => a + b, 0) + 'px';
    table.style.minWidth = '0';
    table.classList.add('rz-fixed');
  };
  const boDoRong = (table, ths) => {
    ths.forEach((th) => { th.style.width = ''; });
    table.style.tableLayout = table.style.width = table.style.minWidth = '';
    table.classList.remove('rz-fixed');
  };
  const timMep = (e) => {
    if (window.innerWidth <= 860) return null;
    const th = e.target && e.target.closest ? e.target.closest('th') : null;
    if (!th) return null;
    if (th.getBoundingClientRect().right - e.clientX > EDGE) return null;
    const table = th.closest('table');
    const ths = heads(table);
    return ths ? { th, table, ths, i: ths.indexOf(th) } : null;
  };
  let keo = null, thTruoc = null, chanClick = false;
  document.addEventListener('pointermove', (e) => {
    if (keo) {
      keo.ws[keo.i] = Math.max(40, Math.round(keo.w0 + e.clientX - keo.x0));
      ganDoRong(keo.table, keo.ths, keo.ws);
      return;
    }
    const m = timMep(e);
    if (thTruoc && (!m || m.th !== thTruoc)) { thTruoc.style.cursor = ''; thTruoc.classList.remove('rz-on'); thTruoc = null; }
    if (m) { m.th.style.cursor = 'col-resize'; m.th.classList.add('rz-on'); thTruoc = m.th; } // rz-on: hiện vạch xanh (khuonbang.js)
  }, { passive: true });
  document.addEventListener('pointerdown', (e) => {
    const m = timMep(e);
    if (!m || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const ws = m.ths.map((t) => Math.round(t.getBoundingClientRect().width));
    ganDoRong(m.table, m.ths, ws);
    keo = { ...m, ws, x0: e.clientX, w0: ws[m.i] };
    document.body.style.userSelect = 'none';
  }, true);
  document.addEventListener('pointerup', () => {
    if (!keo) return;
    const o = load(); o[khoa(keo.ths)] = keo.ws; save(o);
    keo = null; chanClick = true; document.body.style.userSelect = '';
    setTimeout(() => { chanClick = false; }, 0);
  }, true);
  // Kéo xong không tính là bấm vào tiêu đề (tránh đổi thứ tự sắp xếp).
  document.addEventListener('click', (e) => { if (chanClick) { e.preventDefault(); e.stopPropagation(); chanClick = false; } }, true);
  // Bấm đúp vào mép cột: trả bảng về độ rộng tự động.
  document.addEventListener('dblclick', (e) => {
    const m = timMep(e);
    if (!m) return;
    e.preventDefault(); e.stopPropagation();
    const o = load(); delete o[khoa(m.ths)]; save(o);
    boDoRong(m.table, m.ths);
  }, true);
  // Mở lại trang: bảng nào đã kéo thì giữ độ rộng đã kéo.
  const apLai = () => {
    if (window.innerWidth <= 860) return;
    const o = load();
    document.querySelectorAll('table:not(.rz-fixed)').forEach((table) => {
      const ths = heads(table);
      if (!ths) return;
      const ws = o[khoa(ths)];
      if (ws && ws.length === ths.length) ganDoRong(table, ths, ws);
    });
  };
  let t;
  const batDau = () => { apLai(); new MutationObserver(() => { clearTimeout(t); t = setTimeout(apLai, 150); }).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) batDau(); else document.addEventListener('DOMContentLoaded', batDau);
})();
