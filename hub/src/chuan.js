/* Quy chuẩn cỡ chữ (chị Hoa duyệt 07/12/2026: "Đúng cỡ Pancake", xem chuan.css).
   Nhiều trang tự đặt cỡ chữ riêng (15,5 · 17 · 19 · 22 · 28...). Sau mỗi lần vẽ, đưa chữ trong trang và
   khung chi tiết về đúng thang: 12 · 13 · 14 · 15 (tên khung) · 16 · 18 (số nổi bật), đậm tối đa 600.
   Bỏ qua: tên trang/khung (chuan.css lo), biểu đồ, ô nhập, chữ viết tắt trong vòng tròn (ảnh đại diện, biểu tượng). */
const CZ_SKIP="svg,canvas,input,select,textarea,.ph h1,h2,h3,th";
function czSnap(px,bold){
  if(px<12)return 0;if(px<13)return 12;if(px<14)return 13;
  if(px<15)return 14;if(px<18)return bold?15:px<16?14:16;return 18}
function czRun(root){
  if(!root||innerWidth<=760)return;
  root.querySelectorAll("*:not([data-cz])").forEach(e=>{
    e.setAttribute("data-cz","");if(e.matches(CZ_SKIP)||e.closest("svg"))return;
    const c=getComputedStyle(e),px=parseFloat(c.fontSize),w=+c.fontWeight||400,p=e.parentElement&&getComputedStyle(e.parentElement);
    if(px>=24&&(e.textContent||"").trim().length<=3)return;
    if(w>600)e.style.fontWeight="600";
    if(p&&parseFloat(p.fontSize)===px)return;
    const n=czSnap(px,w>=600);if(n&&n!==px)e.style.fontSize=n+"px"})}
{let q=0;const go=()=>{q=0;czRun(document.getElementById("main"));czRun(document.getElementById("drawerIn"));czRun(document.getElementById("popIn"))};
 new MutationObserver(()=>{if(!q)q=requestAnimationFrame(go)}).observe(document.body,{childList:true,subtree:true})}
