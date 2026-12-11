/* Trang kênh TikTok / Shopee / Facebook: dòng "Doanh thu thực …" (doanhthu.js chèn dưới tiêu đề) đổi thành MỘT DÒNG MẢNH dưới tiêu đề:
   nhãn chốt + số + trạng thái ngắn, phần giải thích cách tính gấp lại sau chữ "Cách tính ▾" (CEO chọn cách 2 theo demo, 06/12/2026).
   Số lấy đúng từ tqKenhRows như doanhthu.js, chỉ đổi cách trình bày. Nạp sau doanhthu.js. */
[["bc_tiktok","tts"],["bc_shopee","spe"],["bc_fb","fb"]].forEach(([id,k])=>{const _p=PAGES[id];if(typeof _p!=="function")return;
  PAGES[id]=function(m){const x=_p.apply(this,arguments);try{const b=m.querySelector(".dt-ban");if(b){const r=tqKenhRows().find(z=>z.k===k);if(r)b.outerHTML=bcbLine(r)}bcbShopDown(m);bcbOneRow(m);bcbOpenUp(m)}catch(e){}return x}});
/* CEO 11/12: nút "Việc cần làm" (hiện khi đã Ẩn cột phải) lên cùng hàng với dòng này, không chiếm hàng riêng. Bấm vẫn qua nút gốc trong khung trang. */
function bcbOpenUp(m){const d=m.querySelector(".dt-ban")||m.querySelector("nav.fbd-tabs"),h=m.querySelector(".tq3x>.tq2-head");if(!d||!h||h.children.length!==1)return;const ob=h.querySelector(".tq3-open"),sp=d.querySelector(".bcb-r");if(!ob||!sp)return;
  const c=ob.cloneNode(true);[...c.attributes].forEach(a=>{if(a.name.startsWith("data-"))c.removeAttribute(a.name)});c.classList.add("bcb-open");Object.assign(c.style,{margin:"0 0 0 6px",background:"#4b54d1",color:"#fff",border:"0"});c.onclick=()=>ob.click();sp.append(c);h.style.display="none"}
/* CEO 11/12: trang Facebook — dòng này lên cùng hàng với các nút tab (Tổng quan, Quảng cáo…), nằm góc phải, không chiếm một hàng riêng */
function bcbOneRow(m){const nv=m.querySelector("nav.fbd-tabs"),d=m.querySelector(".dt-ban");if(!nv||!d||d.querySelector(".tb2-shopsel"))return;const sp=d.lastElementChild;if(!sp)return;
  Object.assign(nv.style,{display:"flex",alignItems:"center",flexWrap:"wrap"});sp.style.order="99";sp.style.fontSize="13px";nv.append(sp);d.remove()}
/* chị Hoa 10/12: ô chọn shop xuống đầu dòng này (bên trái), chữ diễn giải ngắn sang góc phải. Gọi cả ở kenhtkqc.js vì TikTok chèn ô shop sau. */
function bcbShopDown(m){const b=m.querySelector(".dt-ban"),s=m.querySelector(".tb2-shopsel");if(b&&s&&s.parentElement!==b){b.prepend(s);s.insertAdjacentHTML("beforebegin",'<span class="bcb-lb" style="font-size:15px;font-weight:600;color:#1f2937;white-space:nowrap">Phân tích kênh</span>')}}
function bcbLine(r){
  const P=String(r.src||"").split(" · ").map(s=>s.trim()).filter(Boolean),dau=(P.shift()||"").replace(/^chưa chốt – /,"").replace(/^đã chốt /,"chốt ngày "),
    chot=r.chot==="chot"&&r.frozen,
    li=[dau,...P,"Cùng số với Tổng quan công ty, P&L, So sánh kênh, Đối chiếu doanh thu"].filter(Boolean).map(s=>`<li>${esc(s)}</li>`).join("");
  /* CEO 11/12: một tên "Doanh thu thực tế" (đã trừ hủy, hoàn), nhãn chưa chốt / đã chốt cho biết tình trạng */
  /* 10/12: dòng ngắn ở góc phải (nhãn + số + Cách tính); diễn giải dài nằm trong Cách tính */
  return `<div class="dt-ban" style="display:flex;align-items:center;gap:10px;margin:0 0 12px;font-size:13px">`
    +`<span class="bcb-r" style="margin-left:auto;display:flex;align-items:center;gap:8px;white-space:nowrap">`+(r.chot?pill(chot?"đã chốt":"chưa chốt",chot?"grn":"amb"):"")
    /* CEO 11/12: chữ nhỏ chỉ còn nhãn chốt + Cách tính, không nhắc lại số doanh thu */
    +`<style>body:has(.tq3x.closed) .bcb-open{display:inline-block}</style>`
    +`<details style="font-size:12.5px;position:relative"><summary style="cursor:pointer;color:var(--accent,#2563eb)">Cách tính</summary><ul style="position:absolute;right:0;top:22px;z-index:20;width:420px;white-space:normal;background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:8px;box-shadow:0 8px 24px rgba(16,24,40,.12);margin:0;padding:10px 12px 10px 26px">${li}</ul></details></span></div>`}
