/* Quy chuẩn cỡ chữ (chị Hoa duyệt 07/12/2026: "Đúng cỡ Pancake", xem chuan.css).
   Nhiều trang tự đặt cỡ chữ riêng (15,5 · 17 · 19 · 22 · 28...). Sau mỗi lần vẽ, đưa chữ trong trang và
   khung chi tiết về đúng thang: 12 · 13 · 14 · 15 (tên khung) · 16 · 18 (số nổi bật), đậm tối đa 600.
   Bỏ qua: tên trang/khung (chuan.css lo), biểu đồ, ô nhập, chữ viết tắt trong vòng tròn (ảnh đại diện, biểu tượng). */
const CZ_SKIP="svg,canvas,input,select,textarea,.ph h1,h2,h3,th";
function czSnap(px,bold){
  if(px<12)return 12;if(px<13)return 12;if(px<14)return 13;
  if(px<15)return 14;if(px<18)return bold?15:px<16?14:16;return 18}
function czRun(root){
  if(!root||innerWidth<=760)return;
  root.querySelectorAll("*:not([data-cz])").forEach(e=>{
    e.setAttribute("data-cz","");if(e.matches(CZ_SKIP)||e.closest("svg"))return;
    const c=getComputedStyle(e),px=parseFloat(c.fontSize),w=+c.fontWeight||400,p=e.parentElement&&getComputedStyle(e.parentElement);
    if((px>=24||px<12)&&(e.textContent||"").trim().length<=3)return;/* số đếm nhỏ trong chấm tròn giữ nguyên */
    if(w>600)e.style.fontWeight="600";
    if(p&&parseFloat(p.fontSize)===px)return;
    const n=czSnap(px,w>=600);if(n&&n!==px)e.style.fontSize=n+"px"})}
{let q=0;const go=()=>{q=0;czRun(document.getElementById("main"));czRun(document.getElementById("drawerIn"));czRun(document.getElementById("popIn"))};
 new MutationObserver(()=>{if(!q)q=requestAnimationFrame(go)}).observe(document.body,{childList:true,subtree:true})}
/* Ô ngày hiện ngày/tháng/năm dù máy dùng Chrome tiếng Anh (Thảo báo 07/12). Xem chuan.css "Ô ngày". */
{const ngVn=i=>{if(!i||i.type!=="date")return;const v=i.value||"";i.classList.add("ngvn");i.classList.toggle("ngtrong",!v);i.dataset.vn=v?v.slice(8,10)+"/"+v.slice(5,7)+"/"+v.slice(0,4):"ngày/tháng/năm"};
  const D=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value");
  Object.defineProperty(HTMLInputElement.prototype,"value",{configurable:true,enumerable:D.enumerable,get(){return D.get.call(this)},set(x){D.set.call(this,x);if(this.type==="date")ngVn(this)}});
  ["input","change","focusout"].forEach(ev=>document.addEventListener(ev,e=>ngVn(e.target),true));
  document.addEventListener("click",e=>{const t=e.target;if(t&&t.type==="date"&&!t.disabled&&!t.readOnly){try{t.showPicker()}catch(_){}}},true);
  const scan=n=>{if(n.nodeType!==1)return;if(n.matches("input[type=date]"))ngVn(n);else n.querySelectorAll("input[type=date]").forEach(ngVn)};
  new MutationObserver(L=>L.forEach(m=>m.addedNodes.forEach(scan))).observe(document.documentElement,{childList:true,subtree:true});
  scan(document.documentElement)}
/* Dòng shop trong bảng kênh (tr.kvs: TikTok, Shopee nhiều shop) gập sẵn; bấm ô đầu của dòng kênh mới sổ ra (chị Hoa 10/12: "bấm vào tiktok shopee là sổ ra").
   Áp cho mọi bảng có dòng kvs (Lãi lỗ, Tổng quan, So sánh kênh, Đối chiếu doanh thu). Nhớ dòng đang mở theo tên kênh. */
{const KV_OPEN=new Set();
 const kvRun=()=>{const m=document.getElementById("main");if(!m)return;
  m.querySelectorAll("tr.kvs:not([data-kv])").forEach(r=>{let p=r.previousElementSibling;while(p&&p.classList.contains("kvs"))p=p.previousElementSibling;r.setAttribute("data-kv","");if(!p)return;
    if(!p.classList.contains("kvp")){p.classList.add("kvp");const c=p.querySelector("td");if(!c)return;const key=(p.textContent||"").trim().split(/\s+/).slice(0,3).join(" ");p.dataset.kvk=key;
      c.insertAdjacentHTML("afterbegin",'<span class="kvcar">▶</span>');if(KV_OPEN.has(key))p.classList.add("open");
      c.addEventListener("click",e=>{/* 10/12: dòng có việc riêng khi bấm (Lãi lỗ: mở khung chi tiết kênh) thì chỉ mũi tên mới sổ shop */if(p.classList.contains("clk")&&!e.target.closest(".kvcar"))return;e.stopPropagation();const on=!p.classList.contains("open");p.classList.toggle("open",on);on?KV_OPEN.add(key):KV_OPEN.delete(key);
        let n=p.nextElementSibling;while(n&&n.classList.contains("kvs")){n.classList.toggle("kvh",!on);n=n.nextElementSibling}},true)}
    r.classList.toggle("kvh",!p.classList.contains("open"))})};
 const st=document.createElement("style");st.textContent="tr.kvs.kvh{display:none}tr.kvp>td:first-child{cursor:pointer;position:relative}.kvcar{position:absolute;left:-3px;top:50%;margin-top:-11px;width:16px;height:22px;line-height:22px;text-align:center;cursor:pointer;color:#98a2b3;font-size:9px;transition:transform .15s}.kvcar:hover{color:#4b54d1}tr.kvp.open .kvcar{transform:rotate(90deg)}";document.head.appendChild(st);
 let q=0;new MutationObserver(()=>{if(!q)q=requestAnimationFrame(()=>{q=0;kvRun()})}).observe(document.body,{childList:true,subtree:true})}
