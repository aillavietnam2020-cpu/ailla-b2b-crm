/* =====================================================================
   NÚT SO GIAO DIỆN A / B / DUNG HÒA — chỉ ở trang quản trị (CEO thử 03/12/2026).
   Lựa chọn lưu trên máy người dùng. Chốt xong kiểu nào thì bỏ file này, giữ một kiểu.
   ===================================================================== */
(function(){
  if(typeof HOST_MODE==="undefined"||HOST_MODE!=="admin")return;
  const K="abos_giaodien",KIEU=[["a","A"],["b","B"],["mix","Dung hòa"]];
  const doc=()=>{try{return localStorage.getItem(K)||"a"}catch(e){return "a"}};
  const ap=k=>{const h=document.documentElement;h.classList.remove("ui-b","ui-mix");if(k!=="a")h.classList.add("ui-"+k)};
  ap(doc());
  function dat(){
    const me=document.querySelector("aside .me");
    if(!me||me.querySelector(".gdsw"))return;
    const w=document.createElement("div");w.className="gdsw";
    w.innerHTML='<span>Giao diện</span>'+KIEU.map(([k,t])=>`<button type="button" data-gd="${k}">${t}</button>`).join("");
    me.appendChild(w);
    const to=()=>w.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.gd===doc()));
    w.addEventListener("click",e=>{const b=e.target.closest("[data-gd]");if(!b)return;try{localStorage.setItem(K,b.dataset.gd)}catch(er){}ap(b.dataset.gd);to()});
    to();
  }
  setInterval(()=>{try{dat()}catch(e){}},1500);
})();
