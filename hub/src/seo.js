/* Website & SEO (Marketing, CEO duyệt bản mẫu 14/12): kế hoạch từ khóa → viết bài → duyệt & đăng → kiểm web → đo lường.
   Dữ liệu ở /api/hub/seo (bảng riêng, không nằm trong bản chung). Ảnh bìa do agent Media vẽ qua đường "Nhắn agent".
   Ô đang nhập giữ trong biến F để web vẽ lại cũng không mất. */
(()=>{
const AG="media-ailla-agent";
const ANH={"Tinh dầu giặt sấy AILLA":"tinh-dau-giat-say","Nước giặt xả AILLA":"nuoc-giat-xa-ailla","Nước giặt xả AiBio":"nuoc-giat-xa-aibio","Nước giặt xả ARILA 10kg":"nuoc-giat-xa-arila","Bột tẩy lồng máy giặt AILLA 300g":"bot-tay-long-may-giat","Tẩy mốc gioăng cao su AILLA":"tay-moc-gioang-cao-su","Nước lau sàn bệnh viện AILLA":"nuoc-lau-san-benh-vien","Nước lau sàn AILLA (dòng phổ thông)":"nuoc-lau-san","Nước rửa chén AILLA":"nuoc-rua-chen","Bột tẩy vạn năng AILLA":"bot-tay-van-nang","Tẩy đa năng XClean":"tay-da-nang-xclean","Nước tẩy bồn cầu AILLA":"nuoc-tay-bon-cau","Bình xịt muỗi sinh học AiBio":"binh-xit-muoi-aibio","Bình xịt ruồi sinh học AiBio":"binh-xit-ruoi-aibio","Sáp thơm phòng AILLA 160g":"sap-thom-phong"};
const WEB=["Bán lẻ","Tuyển đối tác","Gia công"];
const F={web:"Bán lẻ",tuKhoa:"",sanPham:"",ghiChu:"",trang:"",dan:"",url:""};
let SP=null,DS=null,BAI=null,GOIY=null,SO=null,BAN=false,BAO="",CHO=null,NHAP=null,KIEM=null,ANHV=Date.now();
const DANG={};

const api=(p,m,b)=>svApi("/api/hub/seo"+p,m?{method:m,body:JSON.stringify(b||{})}:{});
const ve=()=>{if(/^seo_/.test(PAGE))render()};
const bao=t=>{BAO=t;const e=$("#seoBao");if(e)e.textContent=t};
async function lam(chu,viec){if(BAN)return toast("Đang làm việc trước, chờ xong đã");BAN=true;BAO=chu;ve();try{await viec();BAO=""}catch(e){BAO="Lỗi: "+e.message}BAN=false;ve()}
/* Tải dữ liệu lần đầu cho trang đang mở, mỗi loại chỉ hỏi một lượt. */
function nap(ten,co,fn){if(co||DANG[ten])return;DANG[ten]=1;fn().then(()=>{DANG[ten]=0;ve()},e=>{BAO="Lỗi: "+e.message;bao(BAO)})}

/* Markdown gọn (tiêu đề, danh sách, bảng, in đậm, link https), đã khử mã lạ trước. */
function md(s){
  const dam=t=>esc(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  return String(s).split(/\n\s*\n/).map(khoi=>{const d=khoi.trim().split("\n"),ra=[];
    for(let i=0;i<d.length;i++){
      const h=d[i].match(/^(#{1,4}) (.*)/);if(h){ra.push(`<h${h[1].length+1}>${dam(h[2])}</h${h[1].length+1}>`);continue}
      const re=/^\s*\|/.test(d[i])?/^\s*\|/:/^\s*[-*] /.test(d[i])?/^\s*[-*] /:/^\s*\d+\. /.test(d[i])?/^\s*\d+\. /:null;
      if(!re){ra.push(`<p>${dam(d[i])}</p>`);continue}
      const n=[];while(i<d.length&&re.test(d[i]))n.push(d[i++]);i--;
      if(n[0].trim()[0]==="|")ra.push('<div class="tbl"><table>'+n.filter(x=>!/^[\s|:-]+$/.test(x)).map((x,k)=>"<tr>"+x.trim().replace(/^\||\|$/g,"").split("|").map(o=>k?`<td class="wrap">${dam(o)}</td>`:`<th>${dam(o)}</th>`).join("")+"</tr>").join("")+"</table></div>");
      else{const t=/\d/.test(n[0].trim()[0])?"ol":"ul";ra.push(`<${t}>`+n.map(x=>`<li>${dam(x.replace(re,""))}</li>`).join("")+`</${t}>`)}
    }
    return ra.join("")}).join("");
}
const ul=(ds,f)=>"<ul>"+(ds||[]).map(x=>`<li>${f(x)}</li>`).join("")+"</ul>";
const tich=(nhom,ds,gt)=>ds.map((t,i)=>`<label class="seo-tich"><input type="checkbox" data-seo-tich="${nhom}" data-i="${i}"${gt&&gt[i]?" checked":""}> ${esc(t)}</label>`).join("");
const o=(k,nhan,ph)=>`<label class="seo-o"><span>${nhan}</span><input data-f="${k}" value="${esc(F[k])}" placeholder="${esc(ph||"")}"></label>`;
const chon=(k,nhan,ds)=>`<label class="seo-o"><span>${nhan}</span><select data-f="${k}">${opt(ds,F[k])}</select></label>`;
const vung=(k,nhan,ph,r)=>`<label class="seo-o"><span>${nhan}</span><textarea data-f="${k}" rows="${r||2}" placeholder="${esc(ph||"")}">${esc(F[k])}</textarea></label>`;
const the=(ten,than)=>`<div class="card">${ten?`<div class="card-h"><h2>${ten}</h2></div>`:""}${than}</div>`;
const dau=(t,s)=>H(t,s)+`<p id="seoBao" class="seo-bao" role="status">${esc(BAO)}</p>`;
const dangTai=(t,m)=>{m.innerHTML=dau(t)+'<p class="hint">Đang tải…</p>'};
function gan(m){
  m.querySelectorAll("[data-f]").forEach(x=>x.oninput=x.onchange=()=>F[x.dataset.f]=x.value);
  m.querySelectorAll("[data-seo]").forEach(x=>x.onclick=()=>VIEC[x.dataset.seo](x));
}

async function moBai(id){BAI=await api("/bai/"+id);NHAP=null;ANHV=Date.now()}
async function taiDS(){DS=await api("/bai")}

/* ---------- Ảnh bìa: nhờ agent Media ---------- */
async function anhSP(ten){
  if(!ANH[ten])return null;
  const r=await fetch("/seo-sp/"+ANH[ten]+".jpg");if(!r.ok||!/image/.test(r.headers.get("Content-Type")||""))return null;
  const b=await r.blob();
  return new Promise(ok=>{const rd=new FileReader();rd.onload=()=>ok({name:ANH[ten]+".jpg",mime:"image/jpeg",b64:String(rd.result).split(",")[1]});rd.readAsDataURL(b)});
}
async function nhoVe(){
  const b=BAI.bai,sp=BAI.sanPham,anh=await anhSP(sp);
  const ve_=!sp?"Bài này không nói riêng sản phẩm nào: tự làm ảnh minh họa đúng nội dung, không vẽ bao bì sản phẩm."
    :anh?`Bài nói về sản phẩm ${sp}. Ảnh đính kèm là ảnh chụp thật của sản phẩm: thiết kế trên ảnh thật đó, giữ đúng chai/hộp và nhãn, không đổi chữ trên nhãn.`
    :`Bài nói về sản phẩm ${sp}: lấy ảnh thật của sản phẩm trong kho ảnh rồi thiết kế, không tự bịa bao bì. Không có ảnh thật thì báo lại, đừng vẽ.`;
  const loi=`Làm 1 ảnh bìa ngang 3:2 cho bài viết website: "${b.tieu_de}".\n${ve_}\nDùng đúng nhận diện Ailla. Chữ trên ảnh chỉ gồm tiêu đề ngắn, không thêm lời quảng cáo hay công dụng.${F.dan?"\nDặn thêm: "+F.dan:""}\nChỉ làm và gửi lại 1 ảnh (dòng MEDIA:), không đăng đi đâu.`;
  const r=await svApi("/api/agent-chat",{method:"POST",body:JSON.stringify({agent:AG,body:loi,files:anh?[anh]:[]})});
  BAI=await api("/bai/"+BAI.ten,"PUT",{quan_ly:{anh_cho:r.id,anh_luc:Date.now()}});
}
/* Mỗi 10 giây hỏi một lần xem Media đã gửi ảnh chưa (chỉ khi đang mở khu này). */
function theoDoi(){
  clearTimeout(CHO);const id=BAI&&BAI.quan_ly&&BAI.quan_ly.anh_cho;if(!id)return;
  const ten=BAI.ten,luc=BAI.quan_ly.anh_luc||0;
  const thoi=async loi=>{const k=await api("/bai/"+ten,"PUT",{quan_ly:{anh_cho:0}});if(BAI&&BAI.ten===ten){BAI=k;ANHV=Date.now()}if(loi)BAO=loi;else toast("Media đã gửi ảnh");ve()};
  CHO=setTimeout(async()=>{
    if(!/^seo_/.test(PAGE))return;
    try{
      const tin=await svApi("/api/agent-chat?agent="+AG+"&after="+(id-1));
      const tl=tin.filter(x=>x.reply_to===id&&x.role!=="USER"),co=tl.find(x=>x.files&&x.files.length),gui=tin.find(x=>x.id===id);
      if(co){await api("/bai/"+ten+"/anh","POST",{fileId:co.files[0].id});return await thoi("")}
      /* Media vẽ không đồng bộ: trả lời chữ trước, ảnh về sau. Chờ tối đa 20 phút. */
      if((gui&&gui.status==="error")||Date.now()-luc>20*60000)return await thoi("Media chưa gửi được ảnh. Mở AI Agent › Media để xem Media trả lời gì, hoặc bấm vẽ lại.");
    }catch(e){}
    if(BAI&&BAI.ten===ten)theoDoi();
  },10000);
}

/* ---------- Bài viết + chấm điểm ---------- */
function khungBai(){
  if(!BAI)return the("Bài viết",'<p class="hint">Bài viết sẽ hiện ở đây.</p>');
  const b=BAI.bai,cho=BAI.quan_ly&&BAI.quan_ly.anh_cho,url=`/api/hub/seo/bai/${BAI.ten}/anh?v=${ANHV}`;
  return the("Ảnh bìa",`${BAI.coAnh||BAI.quan_ly&&BAI.quan_ly.anh_cho===0?`<img class="seo-bia" src="${url}" alt="${esc(b.tieu_de)}" onerror="this.remove()">`:""}
    ${cho?'<p class="seo-cho">Media đang vẽ, thường mất vài phút. Cứ để đó, ảnh về sẽ tự hiện.</p>':`${vung("dan","Dặn Media thêm (không bắt buộc)","ví dụ: nền phòng giặt sáng, chai đặt bên phải",2)}
    <div class="seo-nut"><button class="btn pri" data-seo="ve">Nhờ Media vẽ ảnh bìa</button><a class="btn" href="${url}" download="${esc(b.duong_dan)}.jpg">Tải ảnh</a></div>
    <p class="hint">Bài có sản phẩm thì Media thiết kế trên ảnh thật. Xem kỹ nhãn chai trước khi dùng.</p>`}`)
  +the("Hiện trên Google sẽ như sau",`<div class="seo-gg"><i>…/${esc(b.duong_dan)}</i><b>${esc(b.tieu_de)}</b>${esc(b.mo_ta)}</div>
    <div class="seo-nut"><button class="btn" data-seo="chep" data-l="bai">Chép bài</button><button class="btn" data-seo="chep" data-l="td">Chép tiêu đề</button><button class="btn" data-seo="chep" data-l="mt">Chép mô tả</button><button class="btn" data-seo="chep" data-l="ma">Chép mã cho người làm web</button></div>`)
  +the("Bài viết",`<div class="seo-van">${md(b.bai_viet)}<h3>Câu hỏi thường gặp</h3>${(b.cau_hoi||[]).map(x=>`<h4>${esc(x.hoi)}</h4><p>${esc(x.dap)}</p>`).join("")}</div>`)
  +the("",`<details><summary>Bài viết cho ai, từ khóa, dàn ý, nguồn</summary><p>${esc(b.y_dinh||"")} — ${esc(b.goc_tiep_can||"")}</p>
    ${b.insight?ul([["Người đọc",b.insight.nguoi_doc],["Chuyện khiến họ đi tìm",b.insight.tinh_huong],["Nỗi lo",b.insight.noi_lo],["Còn ngại",b.insight.e_ngai]],x=>`<b>${x[0]}:</b> ${esc(x[1])}`):""}
    <h4>Nguồn đối chiếu</h4>${ul(b.nguon,x=>`${esc(x.khang_dinh)} — ${esc(x.nguon)}`)}<h4>Từ khóa phụ</h4>${ul(b.tu_khoa_phu,esc)}<h4>Dàn ý</h4>${ul(b.dan_y,esc)}</details>
    <details><summary>Việc cần làm trước khi đăng</summary><h4>Liên kết nội bộ nên gắn</h4>${ul(b.lien_ket,x=>`<b>${esc(x.chu_gan_link)}</b> → ${esc(x.trang_dich)}`)}<h4>Ảnh trong bài</h4>${ul(b.anh,x=>`${esc(x.ten_file)}: ${esc(x.mo_ta)}`)}<h4>Bài nên viết tiếp</h4>${ul(b.bai_nen_viet_tiep,esc)}<h4>Cần kiểm tra</h4>${ul(b.can_kiem_tra,esc)}</details>`);
}
function khungDiem(){
  if(!BAI)return the("Chấm điểm",'<p class="hint">Viết hoặc chọn một bài để xem điểm.</p>');
  const ml=BAI.muoiLam||[],c=BAI.cham,dat=ml.filter(m=>m.dat).length,dong=(m,ghi)=>`<div class="seo-muc ${m.dat?"ok":"no"}"><i>${m.dat?"✓":"✕"}</i><span>${esc(m.ten)}${ghi?` <small>${esc(ghi)}</small>`:""}</span></div>`;
  return the("Chấm điểm",`<div class="seo-diem ${dat>=13?"ok":"no"}"><b>${dat}</b>/15 điểm</div>
    ${c.viPham.length?`<div class="seo-canh"><b>Chưa được đăng, có từ cấm:</b>${ul(c.viPham,esc)}</div>`:""}
    ${c.canBoSung?`<div class="seo-canh">Còn ${c.canBoSung} chỗ [CẦN BỔ SUNG] trong bài</div>`:""}
    ${ml.filter(m=>!m.dat).map(m=>dong(m,m.tay?"người duyệt tích":"")).join("")}
    <details><summary>${dat} mục đã đạt</summary>${ml.filter(m=>m.dat).map(m=>dong(m)).join("")}</details>
    <details><summary>Điểm hình thức chi tiết: ${c.diem}/100</summary>${c.muc.map(m=>dong(m,m.ghi)).join("")}</details>`);
}
const banChep=l=>{const b=BAI.bai;
  if(l==="td")return b.tieu_de;if(l==="mt")return b.mo_ta;
  if(l==="bai")return b.bai_viet+"\n\n## Câu hỏi thường gặp\n\n"+(b.cau_hoi||[]).map(x=>`### ${x.hoi}\n\n${x.dap}`).join("\n\n");
  return '<script type="application/ld+json">\n'+JSON.stringify([{"@context":"https://schema.org","@type":"Article",headline:b.tieu_de,description:b.mo_ta,author:{"@type":"Organization",name:"AILLA Việt Nam"}},{"@context":"https://schema.org","@type":"FAQPage",mainEntity:(b.cau_hoi||[]).map(x=>({"@type":"Question",name:x.hoi,acceptedAnswer:{"@type":"Answer",text:x.dap}}))}],null,2).replace(/[<]/g,"\\u003c")+"\n<\/script>"};

function pViet(m){
  nap("sp",SP,async()=>{SP=(await api("/san-pham")).ds});nap("ds",DS,taiDS);
  m.innerHTML=dau("Viết bài","Viết theo DNA AILLA. Bài lưu trên web này, không tự đăng lên website.")+
  `<div class="seo-ba"><div>${the("Đề bài",chon("web","Viết cho web nào",WEB)+o("tuKhoa","Từ khóa chính","ví dụ: vệ sinh lồng máy giặt")+chon("sanPham","Sản phẩm muốn nhắc tới",[["","Không gắn sản phẩm"],...(SP||[])])+vung("ghiChu","Khách hay hỏi, hay lo gì","ví dụ: sợ đổ bột vào hỏng máy")+vung("trang","Bài đã có trên web (mỗi dòng một địa chỉ)","",2)+
    `<div class="seo-nut"><button class="btn" data-seo="tim">Tìm từ khóa</button><button class="btn pri" data-seo="viet"${BAN?" disabled":""}>Viết bài</button></div>`+
    (GOIY?(GOIY.length?'<p class="hint">Người ta đang gõ tìm (bấm để chọn; không có số lượt tìm):</p>'+GOIY.map(n=>`<h4>${esc(n.ten)}</h4>`+n.ds.map(t=>`<button class="seo-goi" data-seo="chonTu">${esc(t)}</button>`).join("")).join(""):'<p class="hint">Không có gợi ý cho từ này.</p>'):""))}
    ${the("Bài đã viết",DS?(DS.length?DS.map(x=>`<button class="seo-dong${BAI&&BAI.ten===x.ten?" on":""}" data-seo="mo" data-id="${x.ten}"><span>${esc(x.tieuDe)}</span><small>${esc(x.web)} · ${x.d15}/15</small></button>`).join(""):'<p class="hint">Chưa có bài nào.</p>'):'<p class="hint">Đang tải…</p>')}</div>
  <div>${khungBai()}</div><div>${khungDiem()}</div></div>`;
  gan(m);theoDoi();
}

/* ---------- Duyệt & đăng ---------- */
const CONG=["Nguồn có xác nhận đúng từng câu đã viết","Giá, đơn vị, thời hạn khớp nhau giữa các tài liệu","Bài trả lời đúng câu hỏi và các đường dẫn mở đúng trang"];
const EEAT=["Trải nghiệm: có ảnh, ví dụ hay kết quả tự làm","Chuyên môn: người đủ hiểu đã kiểm cách làm và kết luận","Thẩm quyền: có nguồn khác nhắc hoặc xác nhận","Tin cậy: khách biết liên hệ, báo lỗi ở đâu"];
const GEO5=["Trả lời ngay","Giải thích cách tính / cách làm","Nêu giới hạn","Đưa nguồn để đối chiếu","Chỉ bước tiếp theo"];
const TT=["Nháp","Chờ duyệt","Đã duyệt","Đã đăng"];
function banNhap(){const q=BAI.quan_ly||{},b=BAI.bai;return NHAP||(NHAP={bai:b.bai_viet,trang_thai:q.trang_thai||"Nháp",nguoi_duyet:q.nguoi_duyet||"",chuyen_muc:q.chuyen_muc||b.chuyen_muc||"",chu_de:q.chu_de||b.chu_de_cum||"",url:q.url||"",chi_so:q.chi_so||b.hanh_dong||"",xem_lai:q.xem_lai||"",tru_cot:!!q.tru_cot,cong:[...(q.cong||[])],eeat:[...(q.eeat||[])],geo:[...(q.geo||[])],tay:[!!(q.tay&&q.tay[9])]})}
function khungDuyet(){
  if(!BAI)return the("Duyệt",'<p class="hint">Bấm tên một bài ở bảng trên để duyệt, sửa.</p>');
  const n=banNhap(),od=(k,nhan,type)=>`<label class="seo-o"><span>${nhan}</span><input ${type?`type="${type}"`:""} data-n="${k}" value="${esc(n[k])}"></label>`;
  const moDau=(n.bai.split(/\n\s*\n/).find(d=>d.trim()&&!d.startsWith("#"))||"").trim();
  return the("Duyệt: "+esc(BAI.bai.tieu_de),`<label class="seo-o"><span>Trạng thái</span><select data-n="trang_thai">${opt(TT,n.trang_thai)}</select></label>
    <div class="seo-hai"><div>${od("nguoi_duyet","Người duyệt (vai trò)")}${od("chuyen_muc","Chuyên mục")}${od("chu_de","Cụm chủ đề")}</div><div>${od("url","Địa chỉ bài trên web")}${od("chi_so","Hành động và chỉ số theo dõi")}${od("xem_lai","Ngày xem lại","date")}<label class="seo-tich"><input type="checkbox" data-n="tru_cot"${n.tru_cot?" checked":""}> Đây là bài trụ cột của cụm</label></div></div>
    <h4>Đọc riêng đoạn mở đầu: khách có hiểu đáp án áp dụng khi nào không?</h4><blockquote class="seo-trich">${esc(moDau)}</blockquote>
    <h4>Ba câu phải đạt trước khi duyệt</h4>${tich("cong",CONG,n.cong)}
    <h4>Vì sao người đọc tin được</h4>${tich("eeat",EEAT,n.eeat)}
    <h4>Câu trả lời đứng được một mình</h4>${tich("geo",GEO5,n.geo)}
    <h4>Người duyệt xem giúp máy</h4>${tich("tay",["Ảnh minh họa đúng ý (điểm 10)"],n.tay)}
    ${BAI.bai.can_kiem_tra&&BAI.bai.can_kiem_tra.length?`<div class="seo-canh"><b>Máy nhắc kiểm:</b>${ul(BAI.bai.can_kiem_tra,esc)}</div>`:""}
    <label class="seo-o"><span>Sửa nội dung bài</span><textarea data-n="bai" rows="16">${esc(n.bai)}</textarea></label>
    <div class="seo-nut"><button class="btn pri" data-seo="luu">Lưu</button></div>`);
}
function pDuyet(m){
  nap("ds",DS,taiDS);
  const ds=DS||[],nay=new Date().toISOString().slice(0,10),tt=x=>x.ql.trang_thai||"Nháp";
  const cay={};ds.forEach(x=>((cay[x.ql.chuyen_muc||x.chuyenMuc||"Chưa xếp chuyên mục"]||={})[x.ql.chu_de||x.cum||"Chưa xếp cụm"]||=[]).push(x));
  m.innerHTML=dau("Duyệt & đăng","Duyệt xong thì chép bài sang website, rồi ghi địa chỉ bài và chọn Đã đăng.")+
    `<div class="grid kpis">${TT.map(t=>kpi("Bài "+t.toLowerCase(),ds.filter(x=>tt(x)===t).length)).join("")}</div>`+
    the("Tất cả bài",ds.length?tbl(["Bài","Web","Điểm","Trạng thái","Người duyệt","Xem lại"],ds.map(x=>`<tr><td class="wrap"><button class="seo-link" data-seo="mo" data-id="${x.ten}">${esc(x.tieuDe)}</button></td><td>${esc(x.web)}</td><td>${pill(x.d15+"/15",x.d15>=13?"grn":"amb")}</td><td>${pill(tt(x),tt(x)==="Đã đăng"?"grn":tt(x)==="Đã duyệt"?"blu":"gry")}</td><td>${esc(x.ql.nguoi_duyet||"")}</td><td>${x.ql.xem_lai?pill(x.ql.xem_lai,x.ql.xem_lai<=nay?"red":"gry"):""}</td></tr>`)):'<p class="hint">Chưa có bài nào. Vào Viết bài để viết bài đầu tiên.</p>')+
    khungDuyet()+
    the("Chuyên mục và cụm chủ đề",Object.entries(cay).map(([cm,cum])=>`<b>${esc(cm)}</b>${ul(Object.entries(cum),([c,bai])=>`${esc(c)}${bai.some(x=>x.ql.tru_cot)?"":" "+pill("chưa có bài trụ cột","amb")}${ul(bai,x=>(x.ql.tru_cot?"★ ":"")+esc(x.tieuDe))}`)}`).join("")||'<p class="hint">Chưa có bài.</p>');
  gan(m);
  m.querySelectorAll("[data-n]").forEach(x=>x.oninput=x.onchange=()=>{NHAP[x.dataset.n]=x.type==="checkbox"?x.checked:x.value});
  m.querySelectorAll("[data-seo-tich]").forEach(x=>x.onchange=()=>{NHAP[x.dataset.seoTich][+x.dataset.i]=x.checked});
}

/* ---------- Kế hoạch từ khóa (slide 5-8, 10-13, 19, 24) ---------- */
const Y_TRANG=[["Tìm hiểu","Hướng dẫn từng bước","Ảnh minh họa và lỗi hay gặp"],["So sánh","Bài so sánh","Chi phí, ưu nhược điểm theo trường hợp"],["Giao dịch","Trang sản phẩm / dịch vụ","Khu vực phục vụ, cách mua hoặc hẹn"],["Điều hướng","Trang liên hệ","Địa chỉ, giờ mở cửa, chỉ đường"],["Hỗ trợ sau mua","Trang hỗ trợ","Cách dùng, cách xử lý lỗi"]];
const CAU30={"Tìm hiểu":["X là gì?","X giải quyết vấn đề nào?","Ai nên dùng X?","Khi nào chưa cần X?","Cần chuẩn bị gì trước khi dùng X?"],"Lựa chọn":["X có những loại nào?","Chọn X theo tiêu chí nào?","X khác giải pháp thay thế ở đâu?","Loại nào hợp với người mới?","Trường hợp nào nên chọn gói cao hơn?"],"Chi phí":["X có giá bao nhiêu?","Giá X phụ thuộc vào yếu tố nào?","Giá X đã bao gồm những gì?","Dùng X có khoản nào phải trả thêm?","Chi phí X thay đổi theo số lượng ra sao?"],"Bằng chứng":["Ai đã dùng X?","Có ví dụ thực tế nào khi dùng X?","Đánh giá kết quả của X bằng cách nào?","X có giới hạn gì?","Có thể xem mẫu X ở đâu?"],"Mua và đặt":["Mua X ở đâu?","Khu vực nào có X?","Bao lâu thì nhận được X?","Muốn báo giá X cần cung cấp gì?","Có thể dùng thử X trước không?"],"Sau khi mua":["Bắt đầu dùng X như thế nào?","Lỗi thường gặp khi dùng X là gì?","Liên hệ hỗ trợ X ở đâu?","Khi nào cần dùng lại X?","Điều kiện đổi hoặc hủy X là gì?"]};
const COT={banDo:[["nhom","Nhóm câu hỏi"],["nhu_cau","Nhu cầu"],["tinh_huong","Tình huống"],["url","Địa chỉ đang có"],["noi_dung","Nội dung còn thiếu"],["nguoi","Người sửa"],["chi_so","Chỉ số"],["co_khach","Có khách tìm","checkbox"],["thieu","Thiếu tin","checkbox"],["co_nguoi","Có người xác nhận","checkbox"]],
  kenh:[["loai","Loại (video, báo, cộng đồng, web phụ)"],["link","Địa chỉ"],["dan_ve","Dẫn về trang nào"],["ket_qua","Số yêu cầu / đơn"]],
  doLuong:[["trang","Trang"],["ky","Kỳ"],["hien_thi","Lượt hiển thị","number"],["nhap","Lượt nhấp","number"],["yeu_cau","Yêu cầu / đơn","number"]],
  geo:[["ngay","Ngày","date"],["cong_cu","Công cụ"],["cau_hoi","Câu hỏi"],["nhac_ten","Nhắc tên","checkbox"],["dung_url","Dẫn đúng địa chỉ","checkbox"],["sai","AI nói sai gì"]]};
const dangMo={A:true};let hanLuu=null;
const luuSo=()=>{clearTimeout(hanLuu);hanLuu=setTimeout(()=>api("/so","PUT",SO).then(()=>bao("Đã lưu."),e=>bao("Chưa lưu được: "+e.message)),700)};
function bang(k,tinh){
  const hang=SO[k]||[];
  return tbl([...COT[k].map(c=>c[1]),...(tinh?["Máy tính ra"]:[]),""],hang.map((h,i)=>`<tr>${COT[k].map(([f,,t])=>t==="checkbox"?`<td><input type="checkbox" data-b="${k}" data-h="${i}" data-k="${f}"${h[f]?" checked":""}></td>`:`<td><input type="${t||"text"}" data-b="${k}" data-h="${i}" data-k="${f}" value="${esc(h[f]??"")}"></td>`).join("")}${tinh?`<td>${tinh(h,i,hang)}</td>`:""}<td><button class="btn sm" data-seo="xoaDong" data-b="${k}" data-h="${i}">Bỏ</button></td></tr>`),"edit")+`<div class="seo-nut"><button class="btn" data-seo="themDong" data-b="${k}">Thêm dòng</button></div>`;
}
const gap=(k,ten,than)=>`<details class="card" data-gap="${k}"${dangMo[k]?" open":""}><summary>${ten}</summary>${than}</details>`;
function ganSo(m){
  gan(m);
  m.querySelectorAll("[data-gap]").forEach(d=>d.ontoggle=()=>dangMo[d.dataset.gap]=d.open);
  m.querySelectorAll("[data-b][data-k],[data-moc],[data-seo-tich],[data-x]").forEach(x=>x.onchange=()=>{
    const d=x.dataset,v=x.type==="checkbox"?x.checked:x.value;
    if(d.b)SO[d.b][+d.h][d.k]=v;else if(d.moc)((SO.moc||={})[d.moc]||={})[d.k]=v;else if(d.seoTich)(SO[d.seoTich]||=[])[+d.i]=v;else SO.x=v;
    luuSo();if(x.type==="checkbox"||x.type==="number"||d.x||d.k==="url")ve();
  });
}
const napSo=()=>nap("so",SO,async()=>{SO=await api("/so")});
function pKeHoach(m){
  if(!SO){napSo();return dangTai("Kế hoạch từ khóa",m)}
  const x=SO.x||"",viec=h=>{const n=String(h.url||"").split(/[\s,]+/).filter(Boolean).length;return n===0?"Viết mới":n===1?"Cập nhật trang đó":"Gộp các trang trùng"},uu=h=>["co_khach","thieu","co_nguoi"].filter(k=>h[k]).length;
  const nhanh=["Sản phẩm / dịch vụ (danh mục, trang chi tiết)","Kiến thức (bài tổng quan, hướng dẫn)","Độ tin cậy (đội ngũ, việc đã làm)","Hỗ trợ (liên hệ, chính sách)"],veTinh=["Có nhóm độc giả riêng?","Bỏ hết liên kết bán hàng vẫn hữu ích?","Có người chịu trách nhiệm cập nhật?"];
  const moc=[[7,"Người quản lý: chọn trang ưu tiên, người duyệt, ghi số liệu ban đầu"],[30,"Nhóm nội dung: cập nhật trang chính, nối các bài liên quan"],[60,"Kỹ thuật và bán hàng: kiểm lưu trên Google, truy vấn, nguồn AI dẫn, yêu cầu tư vấn"],[90,"Chủ doanh nghiệp: so mốc ban đầu, chọn trang sửa tiếp hoặc chủ đề mở rộng"]];
  m.innerHTML=dau("Kế hoạch từ khóa","Tự lưu khi nhập xong một ô.")+
    gap("A","A. 30 câu hỏi để xây bộ từ khóa",`<label class="seo-o"><span>X là sản phẩm hoặc dịch vụ nào?</span><input data-x="1" value="${esc(x)}" placeholder="ví dụ: bột tẩy lồng máy giặt"></label><p class="hint">Bấm một câu để đem sang viết. Nhiều câu cùng mục đích thì để chung một bài.</p>${Object.entries(CAU30).map(([n,ds])=>`<h4>${n}</h4>${ds.map(c=>`<button class="seo-goi" data-seo="sangViet">${esc(c.replace(/X/g,x||"X"))}</button>`).join("")}`).join("")}`)+
    gap("B","B. Ý định tìm kiếm quyết định loại trang",tbl(["Khách muốn","Trang phù hợp","Phải có"],Y_TRANG.map(r=>`<tr>${r.map(v=>`<td class="wrap">${v}</td>`).join("")}</tr>`)))+
    gap("C","C. Bảng giao việc từ khóa",`<p class="hint">Ưu tiên dòng có khách tìm, còn thiếu thông tin và có người trả lời được.</p>${bang("banDo",h=>`${viec(h)} · <b>Ưu tiên ${uu(h)}/3</b>`)}`)+
    gap("D","D. Cấu trúc 3 web: từ trang chủ bấm tới được chưa?",WEB.map((w,i)=>`<h4>${w}</h4>${tich("cau"+i,nhanh,SO["cau"+i])}`).join(""))+
    gap("E","E. Kênh bên ngoài và web phụ",bang("kenh")+`<h4>Có nên tách thêm web phụ?</h4>${tich("veTinh",veTinh,SO.veTinh)}<p>${veTinh.every((_,i)=>SO.veTinh&&SO.veTinh[i])?"Có thể thử một web riêng.":"<b>Chưa tách.</b> Giữ trong chuyên mục kiến thức của web chính."}</p>`)+
    gap("F","F. Kế hoạch 90 ngày",moc.map(([n,t])=>`<label class="seo-tich"><input type="checkbox" data-moc="${n}" data-k="xong"${SO.moc&&SO.moc[n]&&SO.moc[n].xong?" checked":""}> <b>Ngày ${n}.</b> ${t}</label><label class="seo-o"><input data-moc="${n}" data-k="ghi" placeholder="Người phụ trách, ngày xem lại" value="${esc(SO.moc&&SO.moc[n]&&SO.moc[n].ghi||"")}"></label>`).join(""));
  ganSo(m);
}
function pKiem(m){
  if(!SO){napSo();return dangTai("Kiểm tra web",m)}
  m.innerHTML=dau("Kiểm tra web","Kiểm một trang đang chạy, của mình hoặc của đối thủ.")+
    the("Kiểm một địa chỉ",o("url","Địa chỉ trang","https://www.giadungailla.online/")+`<div class="seo-nut"><button class="btn pri" data-seo="kiem">Kiểm tra</button></div>`+(KIEM?KIEM.map(k=>`<div class="seo-muc ${k.dat?"ok":"no"}"><i>${k.dat?"✓":"✕"}</i><span>${esc(k.ten)}<br><small>${esc(k.ghi)}</small></span></div>`).join(""):""))+
    the("Các lần đã kiểm",Object.entries(SO.kiemWeb||{}).map(([u,k])=>`<p><b>${esc(u)}</b><br><span class="hint">${esc(k.ngay)}: đạt ${k.ds.filter(x=>x.dat).length}/${k.ds.length}</span></p>`).join("")||'<p class="hint">Chưa có.</p>');
  gan(m);
}
function pDo(m){
  if(!SO){napSo();return dangTai("Đo lường",m)}
  const pc=(a,b)=>+b?(100*+a/+b).toFixed(1)+"%":"—";
  const tinh=(h,i,ds)=>{const t=ds.slice(0,i).reverse().find(x=>x.trang===h.trang),canh=t&&+h.nhap>+t.nhap&&+h.yeu_cau<+t.yeu_cau;return `Nhấp ${pc(h.nhap,h.hien_thi)} · Yêu cầu ${pc(h.yeu_cau,h.nhap)}${canh?" "+pill("nhấp tăng, yêu cầu giảm","red"):""}`};
  const g=SO.geo||[];
  m.innerHTML=dau("Đo lường","Số liệu nhập tay theo từng kỳ 28 ngày.")+
    the("Số liệu từng trang",`<p class="hint">Lượt hiển thị và lượt nhấp lấy từ Google Search Console; yêu cầu tư vấn hoặc đơn lấy từ bộ phận bán hàng.</p>${bang("doLuong",tinh)}`)+
    the("Sổ theo dõi AI trả lời (ChatGPT, Gemini, Perplexity)",bang("geo")+`<p><b>${g.length} lần thử: ${g.filter(x=>x.nhac_ten).length} lần nhắc tên, ${g.filter(x=>x.dung_url).length} lần dẫn đúng địa chỉ.</b></p>`);
  ganSo(m);
}

const VIEC={
  tim:()=>{if(!F.tuKhoa.trim())return toast("Nhập từ khóa trước đã");lam("Đang lấy gợi ý…",async()=>{GOIY=await api("/tu-khoa","POST",F)})},
  viet:()=>{if(!F.tuKhoa.trim())return toast("Nhập từ khóa trước đã");lam("Đang viết, thường mất vài phút. Giữ nguyên tab này…",async()=>{BAI=await api("/viet","POST",F);NHAP=null;await taiDS()})},
  chonTu:x=>{F.tuKhoa=x.textContent;ve()},
  sangViet:x=>{F.tuKhoa=x.textContent;PAGE="seo_viet";render()},
  mo:x=>lam("Đang mở bài…",async()=>{await moBai(x.dataset.id)}),
  ve:()=>lam("Đang gửi cho Media…",nhoVe),
  chep:x=>navigator.clipboard.writeText(banChep(x.dataset.l)).then(()=>toast("Đã chép")),
  luu:()=>lam("Đang lưu…",async()=>{const {bai,tay,...ql}=NHAP;ql.tay={9:!!tay[0]};const kq=await api("/bai/"+BAI.ten,"PUT",{bai_viet:bai,quan_ly:ql});const doi=kq.quan_ly.trang_thai!==ql.trang_thai;BAI=kq;NHAP=null;await taiDS();toast(doi?"Nội dung đã đổi nên bài quay về Chờ duyệt":"Đã lưu")}),
  kiem:()=>{const url=F.url.trim()||"https://www.giadungailla.online/";lam("Đang kiểm…",async()=>{KIEM=await api("/kiem-web","POST",{url});(SO.kiemWeb||={})[url]={ngay:new Date().toLocaleDateString("vi-VN"),ds:KIEM};await api("/so","PUT",SO)})},
  themDong:x=>{(SO[x.dataset.b]||=[]).push({});luuSo();ve()},
  xoaDong:x=>{if(!confirm("Bỏ dòng này?"))return;SO[x.dataset.b].splice(+x.dataset.h,1);luuSo();ve()},
};

const st=document.createElement("style");st.textContent=`
.seo-ba{display:grid;grid-template-columns:minmax(260px,320px) minmax(0,1fr) minmax(230px,280px);gap:16px;align-items:start}
@media(max-width:1200px){.seo-ba{grid-template-columns:minmax(0,1fr)}}
.seo-o{display:block;margin:0 0 10px}.seo-o>span{display:block;font-weight:600;font-size:13.5px;margin-bottom:4px}
.seo-o input,.seo-o select,.seo-o textarea{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;background:#fff}
.seo-nut{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.seo-hai{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0 16px}
.seo-bao{margin:0 0 10px;font-weight:600}.seo-bao:empty{display:none}.seo-cho{padding:12px;border-radius:10px;background:var(--gray-soft);font-weight:600}
.seo-bia{width:100%;border-radius:12px;display:block;margin-bottom:10px}
.seo-goi{border:1px solid var(--line);background:#fff;border-radius:99px;padding:3px 11px;margin:0 4px 6px 0;font-size:13px;cursor:pointer}
.seo-dong{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:none;padding:8px 4px;cursor:pointer;font:inherit}.seo-dong small{display:block;color:var(--muted)}.seo-dong.on{font-weight:700}
.seo-link{border:0;background:none;padding:0;font:inherit;font-weight:600;text-align:left;cursor:pointer;color:inherit;text-decoration:underline}
.seo-gg{border:1px solid var(--line);border-radius:12px;padding:12px}.seo-gg b{display:block;color:#1a0dab;font-size:18px;font-weight:500}.seo-gg i{color:#188038;font-style:normal;font-size:13px}
.seo-van{max-width:74ch;line-height:1.65;overflow-wrap:anywhere}.seo-van h2{font-size:23px}.seo-van h3{font-size:18px;margin-top:22px}
.seo-diem{font-size:16px;font-weight:600;margin-bottom:10px}.seo-diem b{font-size:40px}.seo-diem.ok b{color:#15803d}.seo-diem.no b{color:#b45309}
.seo-muc{display:flex;gap:8px;padding:6px 0;border-bottom:1px solid var(--line);font-size:14px}.seo-muc i{font-style:normal;font-weight:800}.seo-muc.ok i{color:#15803d}.seo-muc.no i{color:#c62828}.seo-muc small{color:var(--muted)}
.seo-canh{background:#fdecec;color:#a61b1b;border-radius:10px;padding:10px;margin-bottom:8px}
.seo-tich{display:flex;gap:8px;align-items:flex-start;margin:6px 0}.seo-tich input{width:auto;margin-top:3px}
.seo-trich{margin:6px 0;padding:8px 12px;border-left:3px solid var(--pink);background:var(--gray-soft)}
details.card summary{cursor:pointer;font-weight:700}details.card[open] summary{margin-bottom:10px}`;
document.head.appendChild(st);
window.NO_PP=window.NO_PP||new Set();["seo_kh","seo_viet","seo_duyet","seo_kiem","seo_do"].forEach(k=>NO_PP.add(k));
window.seoMd=md;
Object.assign(PAGES,{seo_kh:pKeHoach,seo_viet:pViet,seo_duyet:pDuyet,seo_kiem:pKiem,seo_do:pDo});
})();
