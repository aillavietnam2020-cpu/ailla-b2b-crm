/* Tài liệu chính thức (CEO duyệt demo 14/12): một nguồn tổng các tài liệu đã chốt (thang bảng lương, xếp bậc,
   cơ chế lương thưởng từng vị trí, onboarding từng bộ phận, nội quy, mẫu biểu) + tài liệu riêng của từng vị trí tuyển dụng.
   Danh sách cất ở D().tlct; file nằm trên Drive (HCNS › "Tài liệu chính thức (đã chốt)"), web chỉ giữ link.
   Một tài liệu: {id,ten,nhom,ad:"all"|"pb:<phòng>"|"vt:<id vị trí>",link,gc,st:"chot"|"cho"|"tra"|"rieng",ver,ngay,by,byId,at,cu:[{link,ver,ngay}]} */
const TLC_NHOM=[["luong","Lương & cơ chế"],["onb","Onboarding theo bộ phận"],["nq","Nội quy & quy định"],["mau","Mẫu biểu HCNS"],["test","Bài test"],["khac","Khác"]];
const TLC_ST={chot:["Đã chốt","grn"],cho:["Chờ CEO chốt","amb"],tra:["CEO trả lại","red"],rieng:["Tài liệu riêng","gry"]};
const TLC_IC={luong:["₫","#f59e0b"],onb:["➜","#0ea5e9"],nq:["§","#6366f1"],mau:["▤","#8b5cf6"],test:["✎","#ec4899"],khac:["•","#64748b"]};
const TLC={f:"",pb:"",vt:""};
const TLC_CSS=`<style>.tl-doc{display:flex;align-items:center;gap:10px;padding:10px 2px;border-bottom:1px solid var(--line,#eef0f6);flex-wrap:wrap}.tl-doc:last-child{border-bottom:0}
.tl-ic{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:13px;font-weight:700;flex:none}.tl-t{flex:1;min-width:180px}.tl-t b{display:block}.tl-t small{color:var(--mut,#7a7ea3)}
.tl-chips{display:flex;flex-wrap:wrap;gap:6px}.tl-chips button{border:1px solid var(--line,#dcdff0);background:#fff;border-radius:99px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}.tl-chips button.on{background:#4b54d1;color:#fff;border-color:#4b54d1}
.tl-grp td{font-weight:600;color:#4b54d1;padding-top:14px}</style>`;
const tlcL=()=>D().tlct||[];
const tlcCeo=()=>ME&&ME.role==="admin";
const tlcHr=()=>tlcCeo()||can(ME,"nhansu.quanly")||can(ME,"tuyendung.lam");
const tlcNhom=k=>(TLC_NHOM.find(x=>x[0]===k)||["","Khác"])[1];
const tlcToday=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const tlcDm=s=>s?s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4):"—";
const tlcStP=x=>pill(...(TLC_ST[x.st]||TLC_ST.rieng));
function tlcPbs(){const s=new Set();(TD.v||[]).forEach(p=>p.pb&&s.add(p.pb));(D().users||[]).forEach(u=>u.phongBan&&s.add(u.phongBan));return [...s].sort((a,b)=>a.localeCompare(b,"vi"))}
function tlcAdTen(ad){if(!ad||ad==="all")return "Toàn công ty";const i=ad.indexOf(":"),k=ad.slice(0,i),v=ad.slice(i+1);if(k==="pb")return "Phòng: "+v;const p=(TD.v||[]).find(x=>String(x.id)===v);return "Vị trí: "+(p?p.ten:"—")}
function tlcHop(x,p){const a=x.ad||"all";return a==="all"||a==="pb:"+p.pb||a==="vt:"+p.id}
/* Tài liệu hiện ở trang một vị trí: tài liệu chính thức áp cho vị trí (toàn công ty, phòng, đúng vị trí) + tài liệu riêng của vị trí */
const tlcOfPos=p=>tlcL().filter(x=>tlcHop(x,p));
const tlcOpen=x=>x.link?`<a class="btn sm" href="${esc(x.link)}" target="_blank" rel="noopener">Mở ↗</a>`:"";
function tlcActs(x){return tlcOpen(x)+(tlcCeo()&&x.st==="cho"?`<button class="btn sm pri" data-tl="chot" data-id="${x.id}">Chốt</button><button class="btn sm" data-tl="tra" data-id="${x.id}">Trả lại</button>`:"")+((x.cu||[]).length?`<button class="btn sm" data-tl="cu" data-id="${x.id}">Bản cũ (${x.cu.length})</button>`:"")+(tlcHr()?`<button class="btn sm" data-tl="sua" data-id="${x.id}">Sửa</button>`:"")}
/* Một dòng tài liệu (dùng ở trang vị trí) */
function tlcRow(x){const ic=TLC_IC[x.nhom]||TLC_IC.khac;
  return `<div class="tl-doc"><span class="tl-ic" style="background:${ic[1]}">${ic[0]}</span><div class="tl-t"><b>${esc(x.ten)}</b><small>${x.st==="rieng"?"Riêng vị trí":"Từ Tài liệu chính thức · "+esc(tlcAdTen(x.ad))}${x.ver>1?" · bản "+x.ver:""}${x.ngay?" · chốt "+tlcDm(x.ngay):""}</small></div>${tlcStP(x)}${tlcActs(x)}</div>`}

function tlcForm(id,preset){const x=id?tlcL().find(z=>z.id===id):null;if(id&&!x)return;
  const pre=preset||{},ad=x?x.ad:(pre.ad||"all"),chinh=x?x.st!=="rieng":pre.chinh!==false;
  const ads=[["all","Toàn công ty"]].concat(tlcPbs().map(b=>["pb:"+b,"Phòng: "+b]),(TD.v||[]).map(p=>["vt:"+p.id,"Vị trí: "+p.ten]));
  if(!ads.some(a=>a[0]===ad))ads.push([ad,tlcAdTen(ad)]);
  crmModal(x?"Sửa tài liệu":"Thêm tài liệu",`<form class="frm" id="tlf"><label class="field">Tên tài liệu<input id="tlf-ten" required value="${esc(x?x.ten:"")}" placeholder="VD: Cơ chế lương thưởng Sale B2B"></label>
   <div class="row4"><label class="field">Loại<select id="tlf-nh">${opt(TLC_NHOM,x?x.nhom:(pre.nhom||"luong"))}</select></label><label class="field">Áp dụng cho<select id="tlf-ad">${opt(ads,ad)}</select></label></div>
   <label class="field">${x?"Đổi sang bản mới (để trống nếu giữ file cũ)":"File"}<input id="tlf-link" placeholder="Dán link file trên Drive" value=""></label>
   <div style="display:flex;gap:8px;align-items:center;margin:-4px 0 10px"><label class="btn sm" style="cursor:pointer">Hoặc tải file từ máy<input type="file" id="tlf-file" hidden></label><span class="hint" id="tlf-fn">${x&&x.link?`Đang dùng: <a href="${esc(x.link)}" target="_blank" rel="noopener">bản ${x.ver||1}</a>`:""}</span></div>
   <label class="field">Ghi chú<input id="tlf-gc" value="${esc(x?x.gc||"":"")}" placeholder="VD: lương cứng + hoa hồng 2%"></label>
   <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="tlf-ch"${chinh?" checked":""}> Đưa vào Tài liệu chính thức${tlcCeo()?"":" (gửi CEO chốt)"}</label>
   <p class="hint" style="margin:0 0 8px">Bỏ tích: chỉ là tài liệu riêng của vị trí. Tích: hiện ở mục Tài liệu chính thức${tlcCeo()?"":" sau khi CEO chốt"}. Đổi sang bản mới thì bản cũ vẫn xem lại được ở nút Bản cũ.</p>
   <div class="acts">${x?`<button type="button" class="btn" id="tlf-go" style="margin-right:auto">Gỡ khỏi web</button>`:""}<button type="button" class="btn" id="tlf-huy">Hủy</button><button class="btn pri" id="tlf-ok">Lưu</button></div></form>`);
  let file=null;$("#tlf-huy").onclick=closeCM;
  $("#tlf-file").onchange=e=>{file=e.target.files[0]||null;if(file&&file.size>25*1024*1024){toast("File lớn hơn 25 MB");file=null}$("#tlf-fn").textContent=file?"Sẽ tải lên: "+file.name:""};
  if(x)$("#tlf-go").onclick=()=>{if(!confirm(`Gỡ "${x.ten}" khỏi web? File trên Drive vẫn giữ nguyên.`))return;DB.mutate(ME.name,"gỡ tài liệu "+x.ten,dt=>{dt.tlct=(dt.tlct||[]).filter(z=>z.id!==x.id)});closeCM();toast("Đã gỡ");renderMain()};
  $("#tlf").onsubmit=async e=>{e.preventDefault();const ten=$("#tlf-ten").value.trim(),pasted=$("#tlf-link").value.trim();
    if(pasted&&!/^https?:\/\//.test(pasted)){toast("Link chưa đúng, chép link trên thanh địa chỉ của file");return}
    let link=pasted;
    if(file){const b=$("#tlf-ok");b.disabled=true;b.textContent="Đang tải lên Drive…";
      try{const r=await svApi("/api/hub/tuyendung/tl-upload?"+new URLSearchParams({name:ten+((/\.[a-z0-9]{1,5}$/i.exec(file.name)||[""])[0])}),{method:"POST",body:file,headers:{"Content-Type":file.type||"application/octet-stream"}});link=r.link}
      catch(er){b.disabled=false;b.textContent="Lưu";toast(er.message||"Chưa tải được file lên Drive");return}}
    if(!x&&!link){toast("Dán link Drive hoặc tải file từ máy");return}
    const ch=$("#tlf-ch").checked,st=ch?(tlcCeo()?"chot":"cho"):"rieng",today=tlcToday(),f={ten,nhom:$("#tlf-nh").value,ad:$("#tlf-ad").value,gc:$("#tlf-gc").value.trim()};
    const moi=!!link&&!!x&&link!==x.link;
    DB.mutate(ME.name,(x?"sửa":"thêm")+" tài liệu "+ten,dt=>{dt.tlct=dt.tlct||[];
      let r=x?dt.tlct.find(z=>z.id===x.id):null;
      if(!r){r={id:uid("tl"),ver:1,cu:[],at:Date.now(),by:ME.name,byId:ME.id,link};dt.tlct.push(r);Object.assign(r,f,{st,ngay:st==="chot"?today:""})}
      else{Object.assign(r,f);
        if(moi){(r.cu=r.cu||[]).unshift({link:r.link,ver:r.ver||1,ngay:r.ngay||""});r.link=link;r.ver=(r.ver||1)+1;r.st=st;r.ngay=st==="chot"?today:"";r.by=ME.name;r.byId=ME.id}
        else if((r.st==="rieng")!==(st==="rieng")||r.st==="tra"){r.st=st;r.ngay=st==="chot"?today:""}}
      if(r.st==="cho")notifyU(dt,(dt.users||[]).filter(u=>u.role==="admin").map(u=>u.id),`Tài liệu "${ten}" chờ CEO chốt · Nhân sự › Tài liệu chính thức`,"tlct")});
    closeCM();toast(st==="cho"?"Đã lưu, chờ CEO chốt":"Đã lưu");renderMain()}}

function tlcCu(id){const x=tlcL().find(z=>z.id===id);if(!x)return;
  crmModal("Bản cũ · "+x.ten,tbl(["Bản","Ngày chốt",""],[`<tr><td><b>Bản ${x.ver||1} (đang dùng)</b></td><td>${tlcDm(x.ngay)}</td><td>${tlcOpen(x)}</td></tr>`].concat((x.cu||[]).map(c=>`<tr><td>Bản ${c.ver}</td><td>${tlcDm(c.ngay)}</td><td>${tlcOpen(c)}</td></tr>`)))+`<div class="acts"><button class="btn" onclick="closeCM()">Đóng</button></div>`)}

function tlcAct(a,id,b){
  if(a==="add")return tlcForm(null,{ad:b.dataset.ad,chinh:b.dataset.chinh!=="0",nhom:b.dataset.nhom});
  if(a==="sua")return tlcForm(id);
  if(a==="cu")return tlcCu(id);
  if(a==="f"){TLC.f=b.dataset.v;renderMain();return}
  const x=tlcL().find(z=>z.id===id);if(!x||!tlcCeo())return;
  if(a==="chot"){DB.mutate(ME.name,"chốt tài liệu "+x.ten,dt=>{const r=(dt.tlct||[]).find(z=>z.id===id);if(!r)return;r.st="chot";r.ngay=tlcToday();if(r.byId)notifyU(dt,[r.byId],`CEO đã chốt tài liệu "${r.ten}"`,"tlct")});toast("Đã chốt");renderMain();return}
  if(a==="tra"){const ly=prompt("Lý do trả lại (không bắt buộc)","");if(ly===null)return;DB.mutate(ME.name,"trả lại tài liệu "+x.ten,dt=>{const r=(dt.tlct||[]).find(z=>z.id===id);if(!r)return;r.st="tra";if(ly.trim())r.gc=("CEO: "+ly.trim()+(r.gc?" · "+r.gc:"")).slice(0,300);if(r.byId)notifyU(dt,[r.byId],`CEO trả lại tài liệu "${r.ten}"${ly.trim()?": "+ly.trim():""}`,"tlct")});toast("Đã trả lại");renderMain()}}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-tl]");if(!b||!["hr_tailieu","hr_td"].includes(PAGE))return;e.stopPropagation();tlcAct(b.dataset.tl,b.dataset.id,b)},true);

function pTaiLieu(m){m.onclick=null;m.onchange=null;
  if(!tlcHr()){m.innerHTML=H("Tài liệu chính thức","")+`<section class="card"><p class="hint">Chỉ CEO và HCNS xem được mục này.</p></section>`;return}
  if(!TD.v&&typeof tdLoad==="function")tdLoad();
  const pbs=tlcPbs(),pos=TD.v||[];
  let A=tlcL().filter(x=>x.st!=="rieng");
  if(TLC.pb)A=A.filter(x=>x.ad==="all"||x.ad==="pb:"+TLC.pb||pos.some(p=>p.pb===TLC.pb&&x.ad==="vt:"+p.id));
  if(TLC.vt){const p=pos.find(z=>String(z.id)===TLC.vt);if(p)A=A.filter(x=>tlcHop(x,p))}
  const cnt=k=>A.filter(x=>x.nhom===k).length,L=TLC.f?A.filter(x=>x.nhom===TLC.f):A,cho=A.filter(x=>x.st==="cho");
  const rows=[];TLC_NHOM.forEach(g=>{const G=L.filter(x=>x.nhom===g[0]).sort((a,b)=>(a.st==="cho"?0:1)-(b.st==="cho"?0:1)||a.ten.localeCompare(b.ten,"vi"));if(!G.length)return;
    rows.push(`<tr class="tl-grp"><td colspan="6">${g[1]}</td></tr>`);
    G.forEach(x=>rows.push(`<tr><td><b>${esc(x.ten)}</b>${x.gc?`<div class="hint">${esc(x.gc)}</div>`:""}</td><td>${esc(tlcAdTen(x.ad))}</td><td>${x.ver>1?"bản "+x.ver:"bản 1"}</td><td>${tlcDm(x.ngay)}</td><td>${tlcStP(x)}</td><td><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${tlcActs(x)}</div></td></tr>`))});
  m.innerHTML=TLC_CSS+H("Tài liệu chính thức","Tài liệu CEO đã chốt: lương, xếp bậc, cơ chế lương thưởng, onboarding, nội quy. Tra ở đây khi tuyển dụng, deal lương, onboarding.")
   +(tlcCeo()&&cho.length?`<section class="card" style="border:1px solid #f6d38a"><b>${cho.length} tài liệu chờ chị chốt</b> <span class="hint">· bấm Chốt hoặc Trả lại ở từng dòng bên dưới</span></section>`:"")
   +`<section class="card"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><div class="tl-chips"><button class="${TLC.f?"":"on"}" data-tl="f" data-v="">Tất cả (${A.length})</button>${TLC_NHOM.filter(g=>cnt(g[0])).map(g=>`<button class="${TLC.f===g[0]?"on":""}" data-tl="f" data-v="${g[0]}">${g[1]} (${cnt(g[0])})</button>`).join("")}</div><span style="flex:1"></span><button class="btn pri" data-tl="add" data-ad="all">+ Thêm tài liệu</button></div>
   <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px"><span class="hint">Lọc theo:</span><select id="tl-pb" class="btn sm" style="width:auto"><option value="">Mọi phòng ban</option>${opt(pbs,TLC.pb)}</select><select id="tl-vt" class="btn sm" style="width:auto"><option value="">Mọi vị trí</option>${opt(pos.map(p=>[String(p.id),p.ten]),TLC.vt)}</select><span style="flex:1"></span><a class="hint" href="${typeof TD_DRIVE_HCNS!=="undefined"?TD_DRIVE_HCNS:"#"}" target="_blank" rel="noopener">📁 File tải lên nằm ở Drive › HCNS › Tài liệu chính thức (đã chốt) ↗</a></div></section>
   <section class="card">${rows.length?`<div class="tbl"><table><thead><tr><th>Tài liệu</th><th>Áp dụng cho</th><th>Bản</th><th>Ngày chốt</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`:`<p class="hint">Chưa có tài liệu nào. Bấm + Thêm tài liệu, dán link file trên Drive hoặc tải file từ máy.</p>`}
   <p class="hint" style="margin-top:8px">Có bản mới: bấm Sửa, dán link hoặc tải file bản mới${tlcCeo()?"":", CEO chốt lại"}. Bản cũ vẫn xem lại được ở nút Bản cũ. Tài liệu áp cho một phòng hoặc một vị trí tự hiện trong trang vị trí tuyển dụng đó.</p></section>`;
  m.onchange=e=>{if(e.target.id==="tl-pb"){TLC.pb=e.target.value;renderMain()}else if(e.target.id==="tl-vt"){TLC.vt=e.target.value;renderMain()}}}
Object.assign(PAGES,{hr_tailieu:pTaiLieu});
try{window.NO_PP&&window.NO_PP.add("hr_tailieu")}catch(e){}
