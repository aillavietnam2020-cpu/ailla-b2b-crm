/* =====================================================================
   CÀI ĐẶT LƯƠNG — phần tính thuần (CEO duyệt demo 03/12). Không đụng giao diện, có kiểm thử ở tests/unit/luongcalc.test.ts.
   Cấu hình cfg = {BN,HS,K,VT,GOIY,CS,SAN}. Công thức do HCNS viết được đọc bằng bộ đọc riêng (không chạy như mã lệnh).
   ===================================================================== */
const LC_so=n=>Number(n||0).toLocaleString("vi-VN"),LC_vn=n=>Math.round(n||0).toLocaleString("vi-VN");

const LC_CS=[["Lương bậc","luong","Thang bảng lương"],["Lương cứng","cung","Deal riêng, không có thì theo bậc"],["Công chuẩn","chuan","Cài đặt lương"],["Ngày công","cong","Chốt công tháng (không gồm lễ, phép)"],["Ngày phép, lễ có lương","phep","Chốt công tháng"],["Số bữa ăn","bua","Chấm công điện thoại"],["Ngày nghỉ","nghi","Nghỉ không lương ở Chốt công"],["Đi muộn","muon","Muộn, về sớm không phép ở Chốt công"],["Giờ tăng ca","tca","Tăng ca đã duyệt (giờ ngày lễ, chủ nhật đã quy đổi)"],["Giờ làm","gio","Nhập theo tháng"],["Thưởng lễ Tết đã duyệt","tet","Phiếu thưởng lễ, Tết đã duyệt"],["Thưởng nóng đã duyệt","nong","Phiếu thưởng nóng đã duyệt"],["Tháng lương","thang","Kỳ lương"],["Số tháng làm trong năm","thnam","12 tháng gần nhất, tính từ ngày vào làm"],["Doanh số","ds","Nhập theo tháng","triệu",1],["Chi phí quảng cáo %","qc","Nhập theo tháng","%",1],["Tỷ lệ upsale %","up","Nhập theo tháng","%",1],["Khách tiếp cận","kh","Nhập theo tháng","khách",1],["Video win","video","Số video đạt mốc đơn (Marketing)","",1],["Doanh thu công ty","dtct","Nhập theo tháng, chung cả công ty","triệu",1],["Hệ số đánh giá","dg","Nhập theo tháng, để trống là 1"]].map(([ten,ma,nguon,dv,kpi])=>({ten,ma,nguon,dv:dv||"",kpi:!!kpi}));
/* Chỉ số phải nhập tay theo tháng (còn lại web tự lấy). */
const LC_NHAP=["ds","qc","up","kh","video","gio","dg"];

const LC_KIEU={tien:"Số tiền",bac:"Theo bậc hoặc deal riêng",t13:"Tháng 13",gio:"Theo giờ",cd:"Cố định mỗi tháng",cong:"Theo ngày công",bua:"Theo số bữa",cc:"Chuyên cần",dv:"Theo số lượng",pt:"% doanh số",tc:"Tăng ca",quy:"Chia quỹ chung",ct:"Tự viết công thức",kpi:"Theo mốc KPI / OKR"};
const LC_NHOM={luong:"Lương cứng",pc:"Phụ cấp",thuong:"Thưởng khác",le:"Phép · Lễ Tết · Tháng 13",nong:"Thưởng nóng"};

function LC_macdinh(){
  const m=(muc,v)=>({muc,v}),k=(id,ten,nhom,kieu,o)=>Object.assign({id,ten,nhom,kieu,dk:"",bh:"Không"},o);
  const vt=(ten,bp,nhom,ds)=>({ten,bp,nhom,L:ds.concat(nhom?["phep","tet","t13","nong"]:["tet","nong"]).map(id=>({id}))});
  return {SAN:5310000,
   BN:[["L1a",5650000,"Học việc / thử việc"],["L1b",6600000,"Học việc đủ 6 tháng"],["L2a",7700000,"Nhân viên"],["L2b",8850000,"Nhân viên vững"],["L3a",10200000,"Chuyên viên"],["L3b",11550000,"Chuyên viên vững"],["L4a",13050000,"Lead / Chuyên gia / Thợ cả"],["L4b",14500000,"Lead vững"],["L5a",16100000,"Trưởng phòng"],["L5b",17550000,"Trưởng phòng vững"]].map(([ma,luong,vai])=>({ma,luong,vai})),
   HS:[["Kế toán sản xuất",1.10],["Kỹ thuật / R&D",1.00],["Kế toán nội bộ",1.00],["Content & Media",1.10],["Sale B2B",0.95],["Vận hành TMĐT / Booking KOC",0.95],["Hành chính / Nhân sự",0.95],["Digital Marketing / Ads",0.84],["Sản xuất - Đóng gói - Kho",0.70],["Phụ trợ",0.60],["Sale B2C",0.64]].map(([ten,hs])=>({ten,hs})),
   CS:[],
   K:[
    k("bac","Lương cứng","luong","bac",{bh:"Có"}),
    k("gio","Lương theo giờ","luong","gio",{tien:25000}),
    k("an","Ăn trưa","pc","bua",{tien:25000,dk:"Chỉ ngày có mặt, nửa ngày không tính"}),
    k("cc","Chuyên cần","pc","cc",{tien:200000,nghi:1,muon:2}),
    k("dh","Độc hại","pc","cd",{tien:200000,dk:"Đóng gói, kỹ thuật tiếp xúc hóa chất",bh:"Cần xác nhận"}),
    k("kt","Phụ cấp kỹ thuật","pc","cd",{tien:500000,bh:"Cần xác nhận"}),
    k("dt","Đào tạo người mới","pc","cd",{tien:1000000,dk:"Chỉ khi đang kèm người",bh:"Có"}),
    k("xx","Xăng xe","pc","cd",{tien:800000,dk:"Đi thị trường từ 8 ngày"}),
    k("dth","Điện thoại","pc","cd",{tien:300000}),
    k("dgh","Phụ cấp đóng hàng","pc","cd",{tien:100000}),
    k("tca","Tiền tăng ca","pc","tc",{heso:150,bh:"Cần xác nhận"}),
    k("hh","KPI hoa hồng Sale","thuong","kpi",{cs:"Doanh số",xet:"giatri",thuong:"pt",nen:"Doanh số",luy:"het",chitieu:0,thap:false,dk:"Chưa có bảng",moc:[m("",0)]}),
    k("vd","KPI video win","thuong","kpi",{cs:"Video win",xet:"giatri",thuong:"moi",nen:"Doanh số",luy:"het",chitieu:0,thap:false,dk:"Video đạt 100 đơn",moc:[m("",200000)]}),
    k("quy","Quỹ thưởng chung","thuong","quy",{tyle:0.3,nguong:2800000000,tongHs:14.9,hsBac:1.3,dk:"Vị trí không có thưởng doanh số"}),
    k("ds","KPI doanh số cá nhân","thuong","kpi",{cs:"Doanh số",xet:"giatri",thuong:"pt",nen:"Doanh số",luy:"het",chitieu:0,thap:false,moc:[m(200,0),m(500,0.4),m(1000,0.5),m(1500,0.6),m(2000,0.7),m(2500,0.8),m("",0.9)]}),
    k("qc","KPI chi phí quảng cáo","thuong","kpi",{cs:"Chi phí quảng cáo %",xet:"giatri",thuong:"pt",nen:"Doanh số",luy:"het",chitieu:0,thap:false,moc:[m(25,1.2),m(30,0.8),m(35,0.5),m(40,0.3),m("",0)]}),
    k("up","OKR tỷ lệ upsale","thuong","kpi",{donvi:"%",xet:"hoanthanh",thuong:"tien",nen:"Doanh số",luy:"het",chitieu:20,thap:false,dk:"Số tiền đang là ví dụ",moc:[m(100,500000),m(110,700000),m(120,1000000)]}),
    k("tcan","OKR tiếp cận khách hàng","thuong","kpi",{donvi:"khách",xet:"hoanthanh",thuong:"tien",nen:"Doanh số",luy:"het",chitieu:100000,thap:false,dk:"Số tiền đang là ví dụ",moc:[m(100,800000),m(110,1200000),m(120,1600000)]}),
    k("phep","Lương phép, lễ","le","ct",{bt:"[Lương cứng] / [Công chuẩn] * [Ngày phép, lễ có lương]",bh:"Có"}),
    k("tet","Thưởng lễ, Tết","le","ct",{bt:"[Thưởng lễ Tết đã duyệt]",dk:"Theo phiếu đề xuất được duyệt"}),
    k("t13","Thưởng tháng 13","le","t13",{thang:1,tyle:100,dk:"Tháng trả và mức đang là ví dụ"}),
    k("nong","Thưởng nóng","nong","ct",{bt:"[Thưởng nóng đã duyệt]",dk:"Theo phiếu đề xuất được duyệt"})],
   VT:[
    vt("Digital Marketing","Phòng Marketing","Digital Marketing / Ads",["bac","an","cc","ds","qc"]),
    vt("Content","Phòng Marketing","Content & Media",["bac","an","cc","vd","tcan"]),
    vt("Sale online","Kinh doanh","Sale B2C",["bac","hh","up"]),
    vt("Sale theo giờ","Kinh doanh","",["gio","hh"]),
    vt("Hành chính / Nhân sự","Văn phòng","Hành chính / Nhân sự",["bac","an","cc","quy"]),
    vt("Kế toán","Văn phòng","Kế toán nội bộ",["bac","an","cc","quy"]),
    vt("Quản lý xưởng","Nhà máy","Sản xuất - Đóng gói - Kho",["bac","an","cc","quy"]),
    vt("Kỹ thuật sản xuất","Nhà máy","Kỹ thuật / R&D",["bac","an","cc","dh","quy"]),
    vt("Công nhân đóng gói","Nhà máy","Sản xuất - Đóng gói - Kho",["bac","an","cc","dh","tca","quy"]),
    vt("Kho vận","Nhà máy","Sản xuất - Đóng gói - Kho",["bac","an","cc","tca","quy"]),
    vt("Phụ trợ dán tem","Nhà máy","Phụ trợ",["bac","an","cc","tca","quy"])],
   GOIY:{"Digital Marketing / Ads":[{ds:0,bac:"L1b"},{ds:300,bac:"L2a"},{ds:500,bac:"L3a"}]}};
}

const LC_chiso=cfg=>LC_CS.concat((cfg&&cfg.CS)||[]);
const LC_cs=(cfg,ten)=>LC_chiso(cfg).find(c=>c.ten.toLowerCase()===String(ten).trim().toLowerCase());
const LC_k=(cfg,id)=>cfg.K.find(x=>x.id===id);
const LC_vt=(cfg,ten)=>cfg.VT.find(x=>x.ten===ten);
/* Công thức của một người = công thức vị trí + KPI, OKR được áp riêng cho người đó (CEO 03/12). */
const LC_vtNguoi=(cfg,ten,ma)=>{const p=LC_vt(cfg,ten);if(!p)return p;const them=cfg.K.filter(k=>k.kieu==="kpi"&&(k.nv||[]).some(x=>x.ma===ma)&&!p.L.some(x=>x.id===k.id));return them.length?Object.assign({},p,{L:p.L.concat(them.map(k=>({id:k.id})))}):p};
const LC_heso=(cfg,n)=>(cfg.HS.find(x=>x.ten===n)||{hs:0}).hs;
function LC_khung(cfg,bac,nhom){const b=cfg.BN.find(x=>x.ma===bac);if(!b||!nhom)return 0;return Math.max(cfg.SAN,Math.round(b.luong*Math.round(LC_heso(cfg,nhom)*100)/100000)*1000)}

function LC_btMacDinh(k){switch(k.kieu){
  case"bac":return "[Lương cứng] / [Công chuẩn] * [Ngày công]";
  case"t13":return `NẾU([Tháng lương] = ${+k.thang}; [Lương cứng] * ${LC_so(k.tyle)}% * [Số tháng làm trong năm] / 12; 0)`;
  case"gio":return `${LC_vn(k.tien)} * [Giờ làm]`;
  case"cd":case"tien":return LC_vn(k.tien);
  case"cong":return `${LC_vn(k.tien)} * [Ngày công]`;
  case"bua":return `${LC_vn(k.tien)} * [Số bữa ăn]`;
  case"cc":return `NẾU([Ngày nghỉ] <= ${+k.nghi} VÀ [Đi muộn] <= ${+k.muon}; ${LC_vn(k.tien)}; 0)`;
  case"dv":return `${LC_vn(k.tien)} * [${k.donvi}]`;
  case"pt":return `[Doanh số] * ${LC_so(k.pt)}%`;
  case"tc":return `[Lương cứng] / [Công chuẩn] / 8 * [Giờ tăng ca] * ${LC_so(k.heso)}%`;
  case"quy":return `NẾU([Doanh thu công ty] >= ${LC_vn(k.nguong)}; [Doanh thu công ty] * ${LC_so(k.tyle)}% * ${LC_so(k.hsBac)} * [Ngày công] / [Công chuẩn] * [Hệ số đánh giá] / ${LC_so(k.tongHs)}; 0)`;
  case"ct":return k.bt||"0";
}return "0"}

/* Đọc công thức tiếng Việt: + - * / ( ) ; % số, [chỉ số], NẾU MIN MAX VÀ HOẶC, so sánh. Trả {dung, tinh(v)}. */
function LC_dich(cfg,bt){
  let s=String(bt==null?"":bt).trim();if(!s)throw new Error("Chưa viết công thức.");if(s.length>600)throw new Error("Công thức dài quá.");
  const re=/^(\s+|\[([^\]]+)\]|\d{1,3}(?:\.\d{3})+(?:,\d+)?%?|\d+(?:[.,]\d+)?%?|NẾU|MIN|MAX|VÀ|HOẶC|<=|>=|<|>|=|[+\-*\/×÷();])/i,T=[],dung=[];
  while(s){const m=s.match(re);if(!m)throw new Error("Không hiểu chỗ: “"+s.slice(0,18)+"”. Chỉ số phải nằm trong ngoặc vuông.");const t=m[1];s=s.slice(t.length);
    if(/^\s/.test(t))continue;
    if(m[2]!=null){const c=LC_cs(cfg,m[2]);if(!c)throw new Error("Chưa có chỉ số “"+m[2]+"”.");dung.push(c.ma);T.push({v:c.ma})}
    else if(/^\d/.test(t)){let n=t.replace("%","");n=/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(n)?n.replace(/\./g,"").replace(",","."):n.replace(",",".");T.push({n:t.endsWith("%")?Number(n)/100:Number(n)})}
    else T.push({o:{"×":"*","÷":"/"}[t]||t.toUpperCase()})}
  const sai=()=>{throw new Error("Công thức viết chưa đúng, kiểm tra lại dấu ngoặc và phép tính.")};
  let i=0;const la=o=>T[i]&&T[i].o===o,an=o=>{if(!la(o))sai();i++};
  const hoac=()=>{let a=va();while(la("HOẶC")){i++;const x=a,b=va();a=v=>x(v)||b(v)?1:0}return a};
  const va=()=>{let a=ss();while(la("VÀ")){i++;const x=a,b=ss();a=v=>x(v)&&b(v)?1:0}return a};
  const ss=()=>{const a=cong();const o=T[i]&&T[i].o;if(!["<=",">=","<",">","="].includes(o))return a;i++;const b=cong();return v=>{const x=a(v),y=b(v);return (o==="<="?x<=y:o===">="?x>=y:o==="<"?x<y:o===">"?x>y:Math.abs(x-y)<1e-9)?1:0}};
  const cong=()=>{let a=nhan();while(la("+")||la("-")){const o=T[i++].o,x=a,b=nhan();a=o==="+"?v=>x(v)+b(v):v=>x(v)-b(v)}return a};
  const nhan=()=>{let a=don();while(la("*")||la("/")){const o=T[i++].o,x=a,b=don();a=o==="*"?v=>x(v)*b(v):v=>x(v)/b(v)}return a};
  const don=()=>{const t=T[i];if(!t)sai();
    if(t.o==="-"){i++;const a=don();return v=>-a(v)}
    if(t.n!=null){i++;return ()=>t.n}
    if(t.v){i++;return v=>+v[t.v]||0}
    if(t.o==="("){i++;const a=hoac();an(")");return a}
    if(t.o==="NẾU"){i++;an("(");const c=hoac();an(";");const a=hoac();an(";");const b=hoac();an(")");return v=>c(v)?a(v):b(v)}
    if(t.o==="MIN"||t.o==="MAX"){i++;an("(");const A=[hoac()];while(la(";")){i++;A.push(hoac())}an(")");const f=t.o==="MIN"?Math.min:Math.max;return v=>f(...A.map(a=>a(v)))}
    return sai()};
  const f=hoac();if(i!==T.length)sai();
  return {dung,tinh:f}}
function LC_chay(cfg,bt,v){const r=LC_dich(cfg,bt).tinh(v);if(!isFinite(r))throw new Error("Công thức không ra số (có chia cho 0?).");return r}

const LC_dv=(cfg,t)=>(LC_cs(cfg,t)||{}).dv||"";
const LC_tran=x=>x.muc===""?Infinity:+x.muc;
const LC_xepMoc=k=>k.moc.slice().sort((a,b)=>LC_tran(a)-LC_tran(b));
/* v: giá trị các chỉ số theo mã (tiền tính bằng đồng); v["okr_<id>"] là số đạt được của OKR. */
function LC_tinhKPI(cfg,k,v){
  const c=LC_cs(cfg,k.cs),val=k.xet==="hoanthanh"?+v["okr_"+k.id]||0:c?(c.dv==="triệu"?(+v[c.ma]||0)/1e6:+v[c.ma]||0):0,nen=LC_cs(cfg,k.nen),base=nen?+v[nen.ma]||0:0;let row,gt;
  if(k.xet==="giatri"){row=LC_xepMoc(k).find(x=>val<=LC_tran(x));gt=`${k.cs} ${LC_so(val)}${LC_dv(cfg,k.cs)==="%"?"%":" "+LC_dv(cfg,k.cs)}`;
    /* chưa nhập số thì không thưởng (nếu không, chi phí quảng cáo 0% sẽ rơi vào mốc thưởng cao nhất) */
    if(!(val>0))return [0,gt+" → chưa có số"]}
  else{const p=!(+k.chitieu>0)?0:k.thap?(val>0?k.chitieu/val*100:0):val/k.chitieu*100,r=Math.round(p*10)/10;row=k.moc.filter(x=>x.muc!==""&&r>=+x.muc).sort((a,b)=>b.muc-a.muc)[0];gt=`được ${LC_so(val)} ${k.donvi||""}, đạt ${LC_so(r)}% chỉ tiêu ${LC_so(k.chitieu)}`}
  if(!row)return [0,gt+" → chưa chạm mốc"];
  if(k.thuong==="tien")return [+row.v,`${gt} → thưởng ${LC_vn(row.v)}đ`];
  if(k.thuong==="moi")return [val*row.v,`${gt} → ${LC_so(val)} × ${LC_vn(row.v)}đ`];
  if(k.xet==="giatri"&&k.luy==="khuc"&&k.cs===k.nen){let d=0;const he=LC_dv(cfg,k.cs)==="triệu"?1e6:1,tong=LC_xepMoc(k).reduce((a,y)=>{const z=a+Math.max(0,Math.min(val,LC_tran(y))-d)*he*y.v/100;d=LC_tran(y);return z},0);return [tong,gt+" → lũy tiến từng khúc"]}
  return [base*row.v/100,`${gt} → ${LC_so(row.v)}% × ${LC_vn(base)}`]}

const LC_btCua=(cfg,x)=>x.bt||LC_btMacDinh(LC_k(cfg,x.id));
function LC_moTaKPI(cfg,k){const ht=k.xet==="hoanthanh",dv=ht?"":LC_dv(cfg,k.cs);return `${ht?`mục tiêu ${LC_so(k.chitieu)} ${k.donvi||""}${k.thap?" (càng thấp càng tốt)":""}`:"đo "+k.cs} · ${k.thuong==="pt"?"thưởng % "+k.nen+(k.luy==="khuc"?" (lũy tiến)":""):k.thuong==="moi"?"tiền cho mỗi "+k.cs:"thưởng tiền"} · ${(ht?k.moc:LC_xepMoc(k)).map(x=>`${ht?"từ "+x.muc+"%":x.muc===""?"trên cùng":"đến "+LC_so(x.muc)+(dv==="%"?"%":"")}: ${k.thuong==="pt"?LC_so(x.v)+"%":LC_vn(x.v)+"đ"}`).join(", ")}`}

/* Tính lương một vị trí. v phải có chuan, deal (0 = đúng bậc) và các chỉ số. Trả {luong,cung,tong,dong:[{id,ten,nhom,kieu,tien,gt,loi}]}. */
function LC_tinh(cfg,vtTen,bac,v){
  const p=LC_vtNguoi(cfg,vtTen,v.ma);if(!p)throw new Error("Chưa có công thức cho vị trí “"+vtTen+"”.");
  const luong=LC_khung(cfg,bac,p.nhom),cung=+v.deal>0?+v.deal:luong,V=Object.assign({},v,{luong,cung});
  const dong=p.L.map(x=>{const k=LC_k(cfg,x.id);if(!k)return null;let tien=0,gt="",loi=false;
    try{if(k.kieu==="cd"&&V.pc&&V.pc[k.id]!=null){tien=+V.pc[k.id];gt="HCNS điền riêng"}else if(k.kieu==="kpi")[tien,gt]=LC_tinhKPI(cfg,k,V);else{gt=LC_btCua(cfg,x);tien=LC_chay(cfg,gt,V)}}catch(e){loi=true;gt=e.message}
    return {id:k.id,ten:k.ten,nhom:k.nhom,kieu:k.kieu,tien:Math.round(tien),gt,loi}}).filter(Boolean);
  /* Thưởng đã được duyệt thì luôn trả, kể cả công thức vị trí không kê khoản đó. */
  [["tet","tet","Thưởng lễ, Tết","le"],["nong","nong","Thưởng nóng","nong"]].forEach(([id,ma,ten,nhom])=>{if(+V[ma]>0&&!dong.some(r=>r.id===id))dong.push({id,ten,nhom,kieu:"ct",tien:Math.round(+V[ma]),gt:"Phiếu đã duyệt"})});
  return {luong,cung,dong,tong:dong.reduce((a,r)=>a+r.tien,0)}}

/* Kiểm cả bộ cấu hình trước khi gửi duyệt: trả danh sách chỗ sai. */
function LC_loi(cfg){
  const R=[],v={chuan:26,deal:0};
  cfg.K.forEach(k=>{if(k.kieu==="kpi"){if(!k.moc||!k.moc.length)R.push(`“${k.ten}” chưa có mốc thưởng.`);return}try{LC_dich(cfg,LC_btMacDinh(k))}catch(e){R.push(`“${k.ten}”: ${e.message}`)}});
  cfg.VT.forEach(p=>{if(p.L.some(x=>x.id==="bac")&&!p.nhom)R.push(`Vị trí ${p.ten} có “Lương cứng” theo bậc nhưng chưa chọn nhóm nghề.`);p.L.forEach(x=>{if(x.bt)try{LC_dich(cfg,x.bt)}catch(e){R.push(`${p.ten}: ${e.message}`)}})});
  return R}

/* Danh sách thay đổi giữa bản đang áp dụng (a) và bản đang sửa (b), viết bằng lời. */
function LC_khacNhau(a,b){
  const R=[],J=JSON.stringify,mt=(s,id)=>{const k=LC_k(s,id);return k.kieu==="kpi"?LC_moTaKPI(s,k):LC_btMacDinh(k)};
  (b.CS||[]).forEach(c=>{if(!(a.CS||[]).some(x=>x.ma===c.ma))R.push(`Thêm chỉ số “${c.ten}”`)});
  const boNv=k=>Object.assign({},k,{nv:undefined});
  b.K.forEach(k=>{const c=LC_k(a,k.id),loai=k.kieu==="kpi"?"KPI":"Khoản";
    if(J((c&&c.nv)||[])!==J(k.nv||[]))R.push(`“${k.ten}” áp dụng riêng cho: ${(k.nv||[]).map(x=>x.ten).join(", ")||"không còn ai"}`);
    if(!c)R.push(`Tạo ${loai==="KPI"?"KPI":"khoản"} “${k.ten}”: ${mt(b,k.id)}`);
    else if(J(boNv(c))!==J(boNv(k))){const x=mt(a,k.id),y=mt(b,k.id);R.push(`${loai} “${c.ten}”${c.ten!==k.ten?` → đổi tên “${k.ten}”`:""}${x!==y?`: ${x} → ${y}`:c.ten===k.ten?": đổi điều kiện / bảo hiểm":""}`)}});
  a.K.forEach(c=>{if(!LC_k(b,c.id))R.push(`Xóa “${c.ten}”`)});
  const ct=(s,p)=>p.L.map(x=>(LC_k(s,x.id)||{}).ten).join(" + ")||"(trống)";
  b.VT.forEach(p=>{const c=LC_vt(a,p.ten);if(!c){R.push(`Thêm công thức ${p.ten} (${p.bp}) = ${ct(b,p)}`);return}
    if(c.bp!==p.bp||c.nhom!==p.nhom)R.push(`${p.ten}: đổi phòng ban / nhóm nghề thành ${p.bp} · ${p.nhom||"không xếp bậc"}`);
    if(ct(a,c)!==ct(b,p))R.push(`Công thức ${p.ten}: ${ct(a,c)} → ${ct(b,p)}`);
    p.L.forEach(x=>{const y=c.L.find(z=>z.id===x.id);if(y&&(x.bt||"")!==(y.bt||""))R.push(`${p.ten} · ${(LC_k(b,x.id)||{}).ten}: ${y.bt||mt(a,x.id)} → ${x.bt||mt(b,x.id)}`)})});
  a.VT.forEach(c=>{if(!LC_vt(b,c.ten))R.push(`Xóa công thức ${c.ten}`)});
  b.BN.forEach(x=>{const y=a.BN.find(z=>z.ma===x.ma);if(y&&x.luong!==y.luong)R.push(`Thang lương ${x.ma}: ${LC_vn(y.luong)} → ${LC_vn(x.luong)}`)});
  b.HS.forEach(x=>{const y=a.HS.find(z=>z.ten===x.ten);if(y&&x.hs!==y.hs)R.push(`Hệ số ${x.ten}: ${LC_so(y.hs)} → ${LC_so(x.hs)}`)});
  if(a.SAN!==b.SAN)R.push(`Lương tối thiểu vùng: ${LC_vn(a.SAN)} → ${LC_vn(b.SAN)}`);
  Object.keys(b.GOIY||{}).forEach(n=>{if(J((a.GOIY||{})[n])!==J(b.GOIY[n]))R.push(`Mốc gợi ý bậc theo doanh số · ${n}: ${b.GOIY[n].map(x=>x.ds+" triệu → "+x.bac).join(", ")||"bỏ hết"}`)});
  return R}

/* Bản đang áp dụng cho kỳ lương: bản đã duyệt mới nhất có tháng áp dụng ≤ kỳ đó. */
const LC_hieuLuc=(L,thang)=>(L||[]).filter(x=>x.tu<=thang).sort((a,b)=>a.tu.localeCompare(b.tu)||a.so-b.so).pop()||null;
/* Số tháng có làm trong 12 tháng liền trước kỳ lương (dùng cho tháng 13). */
function LC_thangLam(ngayVao,thang){const y=+thang.slice(0,4),m=+thang.slice(5);if(!/^\d{4}-\d{2}/.test(ngayVao||""))return 12;return Math.max(0,Math.min(12,y*12+m-(+ngayVao.slice(0,4)*12+ +ngayVao.slice(5,7))))}
