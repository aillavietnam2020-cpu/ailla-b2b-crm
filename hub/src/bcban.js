/* Trang kênh TikTok / Shopee / Facebook: dòng "Doanh thu thực …" (doanhthu.js chèn dưới tiêu đề) đổi thành MỘT DÒNG MẢNH dưới tiêu đề:
   nhãn chốt + số + trạng thái ngắn, phần giải thích cách tính gấp lại sau chữ "Cách tính ▾" (CEO chọn cách 2 theo demo, 06/12/2026).
   Số lấy đúng từ tqKenhRows như doanhthu.js, chỉ đổi cách trình bày. Nạp sau doanhthu.js. */
[["bc_tiktok","tts"],["bc_shopee","spe"],["bc_fb","fb"]].forEach(([id,k])=>{const _p=PAGES[id];if(typeof _p!=="function")return;
  PAGES[id]=function(m){const x=_p.apply(this,arguments);try{const b=m.querySelector(".dt-ban");if(b){const r=tqKenhRows().find(z=>z.k===k);if(r)b.outerHTML=bcbLine(r)}}catch(e){}return x}});
function bcbLine(r){
  const P=String(r.src||"").split(" · ").map(s=>s.trim()).filter(Boolean),dau=(P.shift()||"").replace(/^chưa chốt – /,"").replace(/^đã chốt /,"chốt ngày "),
    chot=r.chot==="chot"&&r.frozen,
    li=[...P,"Cùng số với Tổng quan công ty, P&L, So sánh kênh, Đối chiếu doanh thu"].map(s=>`<li>${esc(s)}</li>`).join("");
  return `<div class="dt-ban" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid var(--line,#e5e7eb);border-radius:8px;padding:6px 12px;margin:0 0 12px;font-size:13px">`
    +(r.chot?pill(chot?"đã chốt":"chưa chốt",chot?"grn":"amb"):"")
    +`<span style="white-space:nowrap">Doanh thu thực ${esc(pLabel())} <b>${r.dt==null?"chưa có số":tr(r.dt)}</b></span>`
    +(dau?`<span class="hint">· ${esc(dau)}</span>`:"")
    +`<details style="font-size:12.5px"><summary style="cursor:pointer;color:var(--accent,#2563eb)">Cách tính</summary><ul style="margin:6px 0 2px;padding-left:16px">${li}</ul></details></div>`}
