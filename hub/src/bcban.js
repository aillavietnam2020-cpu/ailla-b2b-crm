/* Trang kênh TikTok / Shopee / Facebook: dòng "Doanh thu thực …" (doanhthu.js chèn dưới tiêu đề) đổi thành MỘT DÒNG MẢNH dưới tiêu đề:
   nhãn chốt + số + trạng thái ngắn, phần giải thích cách tính gấp lại sau chữ "Cách tính ▾" (CEO chọn cách 2 theo demo, 06/12/2026).
   Số lấy đúng từ tqKenhRows như doanhthu.js, chỉ đổi cách trình bày. Nạp sau doanhthu.js. */
[["bc_tiktok","tts"],["bc_shopee","spe"],["bc_fb","fb"]].forEach(([id,k])=>{const _p=PAGES[id];if(typeof _p!=="function")return;
  PAGES[id]=function(m){const x=_p.apply(this,arguments);try{const b=m.querySelector(".dt-ban");if(b){const r=tqKenhRows().find(z=>z.k===k);if(r)b.outerHTML=bcbLine(r)}bcbShopDown(m)}catch(e){}return x}});
/* chị Hoa 10/12: ô chọn shop xuống đầu dòng này (bên trái), chữ diễn giải ngắn sang góc phải. Gọi cả ở kenhtkqc.js vì TikTok chèn ô shop sau. */
function bcbShopDown(m){const b=m.querySelector(".dt-ban"),s=m.querySelector(".tb2-shopsel");if(b&&s&&s.parentElement!==b){b.prepend(s);s.insertAdjacentHTML("beforebegin",'<span class="bcb-lb" style="font-size:15px;font-weight:600;color:#1f2937;white-space:nowrap">Phân tích kênh</span>')}}
function bcbLine(r){
  const P=String(r.src||"").split(" · ").map(s=>s.trim()).filter(Boolean),dau=(P.shift()||"").replace(/^chưa chốt – /,"").replace(/^đã chốt /,"chốt ngày "),
    chot=r.chot==="chot"&&r.frozen,
    li=[dau,...P,"Cùng số với Tổng quan công ty, P&L, So sánh kênh, Đối chiếu doanh thu"].filter(Boolean).map(s=>`<li>${esc(s)}</li>`).join("");
  /* 10/12: dòng ngắn ở góc phải (nhãn + số + Cách tính); diễn giải dài nằm trong Cách tính */
  return `<div class="dt-ban" style="display:flex;align-items:center;gap:10px;margin:0 0 12px;font-size:13px">`
    +`<span style="margin-left:auto;display:flex;align-items:center;gap:8px;white-space:nowrap">`+(r.chot?pill(chot?"đã chốt":"chưa chốt",chot?"grn":"amb"):"")
    +`<span>Doanh thu thực <b>${r.dt==null?"chưa có số":tr(r.dt)}</b></span>`
    +`<details style="font-size:12.5px;position:relative"><summary style="cursor:pointer;color:var(--accent,#2563eb)">Cách tính</summary><ul style="position:absolute;right:0;top:22px;z-index:20;width:420px;white-space:normal;background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:8px;box-shadow:0 8px 24px rgba(16,24,40,.12);margin:0;padding:10px 12px 10px 26px">${li}</ul></details></span></div>`}
