/* ================= QUẢN LÝ KÊNH · phần tính (CEO duyệt bản mẫu 06/12/2026) =================
   Không đụng giao diện, để test được: đọc file TikTok Studio / TikTok Shop, cộng số theo ngày (28 ngày, so 28 ngày trước),
   đo tiến độ kế hoạch. Tên toàn cục bắt đầu bằng "qlk". */
const qlkPad=n=>String(n).padStart(2,"0");
const qlkIso=(y,m,d)=>y+"-"+qlkPad(m)+"-"+qlkPad(d);
const qlkAdd=(iso,n)=>{const [y,m,d]=iso.split("-").map(Number),x=new Date(Date.UTC(y,m-1,d+n));return x.toISOString().slice(0,10)};
const qlkNz=s=>String(s==null?"":s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/g,"d").replace(/\s+/g," ").trim();
const QLK_THANG={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
/* số trong file: "1.234" (VN), "1,234" (US), "12.5%", "1,2K" */
function qlkNum(v){if(typeof v==="number")return isFinite(v)?v:0;let s=String(v==null?"":v).trim().replace(/[₫%\s]/g,"");if(!s||/^-+$/.test(s))return 0;
  let k=1;const m=s.match(/^(.*?)([kKmM])$/);if(m){s=m[1];k=/k/i.test(m[2])?1e3:1e6}
  const hd=s.includes("."),hc=s.includes(",");
  if(hd&&hc)s=s.lastIndexOf(",")>s.lastIndexOf(".")?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");
  else if(hc)s=/^-?\d{1,3}(,\d{3})+$/.test(s)?s.replace(/,/g,""):s.replace(",",".");
  else if(hd&&/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");
  const n=parseFloat(s);return isFinite(n)?n*k:0}
/* ngày trong file: số ngày Excel, 2026-12-05, 05/12/2026 hoặc 12/5/26 (order dm|md), December 5, 5 Dec 2026, 5 tháng 12.
   Không có năm thì lấy năm sao cho ngày không vượt quá hôm nay. */
function qlkDate(v,today,order){
  const ok=(y,mo,d)=>{if(mo<1||mo>12||d<1||d>31)return "";if(!y){const [ty,tm,td]=today.split("-").map(Number);y=ty;if(mo*100+d>tm*100+td)y--}const r=qlkIso(y,mo,d);return qlkAdd(r,0)===r?r:""};
  if(typeof v==="number"){if(v>20000&&v<80000)return new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10);return ""}
  const s=qlkNz(v);if(!s)return "";let m;
  if((m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)))return ok(+m[1],+m[2],+m[3]);
  if((m=s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?(?!\d)/))){let y=m[3]?+m[3]:0;if(y&&y<100)y+=2000;return order==="md"?ok(y,+m[1],+m[2]):ok(y,+m[2],+m[1])}
  if((m=s.match(/^([a-z]{3})[a-z]*\.? (\d{1,2})(?:,? (\d{4}))?/))&&QLK_THANG[m[1]])return ok(+m[3]||0,QLK_THANG[m[1]],+m[2]);
  if((m=s.match(/^(\d{1,2}) ([a-z]{3})[a-z]*\.?(?:,? (\d{4}))?/))&&QLK_THANG[m[2]])return ok(+m[3]||0,QLK_THANG[m[2]],+m[1]);
  if((m=s.match(/(\d{1,2}) thg (\d{1,2})(?:,? (\d{4}))?/)||s.match(/(\d{1,2}) thang (\d{1,2})(?:,? (?:nam )?(\d{4}))?/)))return ok(+m[3]||0,+m[2],+m[1]);
  /* TikTok Studio tiếng Việt: "6 tháng Mười", "1 tháng Mười Hai" */
  if((m=s.match(/^(\d{1,2}) thang ([a-z ]+?)(?:,? (?:nam )?(\d{4}))?$/))&&QLK_THANG_VN[m[2]])return ok(+m[3]||0,QLK_THANG_VN[m[2]],+m[1]);
  return ""}
const QLK_THANG_VN={"mot":1,"gieng":1,"hai":2,"ba":3,"tu":4,"bon":4,"nam":5,"sau":6,"bay":7,"tam":8,"chin":9,"muoi":10,"muoi mot":11,"muoi hai":12,"chap":12};
/* cả cột ngày: thử ngày/tháng và tháng/ngày, lấy cách đọc ra nhiều ngày hợp lệ và liền nhau nhất */
function qlkDates(vals,today){const run=o=>vals.map(v=>qlkDate(v,today,o)),A=run("dm"),B=run("md");
  const sc=L=>{const k=L.filter(Boolean);let g=0;for(let i=1;i<k.length;i++)if(Math.abs((Date.parse(k[i])-Date.parse(k[i-1]))/864e5)!==1)g++;return k.length*1000-g};
  return sc(B)>sc(A)?B:A}
/* tên cột TikTok Studio (tiếng Anh và tiếng Việt), tìm theo thứ tự để "Profile views" không bị nhận là "views" */
const QLK_COL={pt:["post time","thoi gian dang","ngay dang"],ln:["video link","lien ket video","lien ket","link"],ti:["video title","tieu de video","tieu de","title"],
  pf:["profile views","luot xem ho so","xem ho so"],fd:["difference","chenh lech","thay doi"],date:["date","ngay"],
  vv:["video views","luot xem video","total views","views","luot xem"],lk:["likes","luot thich","thich"],cm:["comments","binh luan"],sh:["shares","luot chia se","chia se"],fo:["followers","nguoi theo doi","follower"],
  nv:["new viewers","nguoi xem moi"],tv:["total viewers","tong nguoi xem","nguoi xem"],hr:["hour"]};
/* ngày đăng lấy từ mã video TikTok (32 bit đầu là giây đăng), vì file Nội dung chỉ ghi "30 tháng Năm" không có năm */
/* ngày đăng: ngày/tháng theo file, năm theo mã video (file không ghi năm) */
const qlkPost=(v,id,today)=>{const k=qlkVidDay(id),d=qlkDate(v,today,"dm");if(!k)return d;if(!d)return k;if(typeof v==="number"||/\d{4}/.test(String(v)))return d;const y=+k.slice(0,4),c=[y-1,y,y+1].map(n=>n+d.slice(4)).sort((a,b)=>Math.abs(Date.parse(a)-Date.parse(k))-Math.abs(Date.parse(b)-Date.parse(k)))[0];return c};
const qlkVidDay=id=>{try{if(!/^\d{18,20}$/.test(id))return "";const t=Number(BigInt(id)>>32n);return t>1.4e9&&t<2.2e9?new Date((t+7*3600)*1000).toISOString().slice(0,10):""}catch(e){return ""}};
function qlkCol(H,key,used){const N=H.map(qlkNz);for(const w of QLK_COL[key]){let i=N.findIndex((h,j)=>!used.includes(j)&&h===w);if(i<0)i=N.findIndex((h,j)=>!used.includes(j)&&h.includes(w));if(i>=0)return i}return -1}
/* file TikTok Shop "Video Performance List" (cùng cột với parseTikTok ở core.js) */
function qlkParseShop(rows,hi){const H=rows[hi].map(qlkNz),col=(...n)=>{for(const x of n){const i=H.indexOf(qlkNz(x));if(i>=0)return i}return -1},g=(r,i)=>i>=0?r[i]:"";
  const c={id:col("ID video"),tm:col("Thời gian"),ten:col("Thông tin video"),vv:col("VV"),don:col("Đơn hàng SKU đã ghi nhận","Đơn hàng SKU từ video"),gmv:col("GMV đến từ video (₫)","GMV video (₫)"),xh:col("Tỷ lệ xem hết video"),cl:col("Lượt nhấp sản phẩm")};
  const vids=rows.slice(hi+1).filter(r=>r&&r[c.id]).map(r=>({id:String(r[c.id]).replace(/\D/g,""),t:String(g(r,c.tm)||"").slice(0,10),ten:String(g(r,c.ten)||"").slice(0,120),vv:qlkNum(g(r,c.vv)),don:qlkNum(g(r,c.don)),gmv:qlkNum(g(r,c.gmv)),xh:qlkNum(g(r,c.xh)),cl:qlkNum(g(r,c.cl))})).filter(v=>v.id);
  const rg=(rows.slice(0,hi).flat().map(x=>String(x||"")).join(" ").match(/(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})/))||[];
  return {kind:"shop",vids,tu:rg[1]||"",den:rg[2]||""}}
/* một trang tính bất kỳ: nhận ra file Shop, danh sách video Studio, hoặc số theo ngày (tổng quan / người theo dõi) */
function qlkParseSheet(rows,today){rows=(rows||[]).filter(r=>Array.isArray(r));
  const hs=rows.findIndex(r=>r.some(x=>qlkNz(x)==="id video"));if(hs>=0)return qlkParseShop(rows,hs);
  /* file Follower: giới tính, khu vực (cột Distribution) */
  const h0=(rows[0]||[]).map(qlkNz);if(h0.length>=2&&/distribution|phan bo|ty le/.test(h0[1])){const what=/gender|gioi tinh/.test(h0[0])?"gender":/territor|khu vuc|quoc gia/.test(h0[0])?"terr":"";
    if(what)return {kind:"dist",what,rows:rows.slice(1).filter(r=>r[0]!==""&&r[0]!=null).map(r=>[String(r[0]),+String(r[1]).replace(",",".")||0])}}
  for(let hi=0;hi<Math.min(rows.length,12);hi++){const H=rows[hi].map(x=>String(x==null?"":x));if(H.filter(x=>x.trim()).length<2)continue;
    const u=[],c={};Object.keys(QLK_COL).forEach(k=>{const i=qlkCol(H,k,u);c[k]=i;if(i>=0)u.push(i)});
    const B=rows.slice(hi+1).filter(r=>r.some(x=>x!==""&&x!=null)),n=(r,k)=>c[k]>=0?qlkNum(r[c[k]]):0;
    if(c.date>=0&&c.hr>=0&&c.fo>=0){const S=Array(24).fill(0),N=Array(24).fill(0);B.forEach(r=>{const h=+r[c.hr],v=qlkNum(r[c.fo]);if(h>=0&&h<24&&v>0){S[h]+=v;N[h]++}});
      return {kind:"act",act:S.map((v,i)=>N[i]?Math.round(v/N[i]):0)}}
    if(c.ln>=0&&c.vv>=0){const vids=B.map(r=>{const u2=String(r[c.ln]||""),id=(u2.match(/\d{15,}/)||[""])[0];return {id,u:u2,ten:c.ti>=0?String(r[c.ti]||"").slice(0,120):"",t:qlkPost(c.pt>=0?r[c.pt]:"",id,today),vv:n(r,"vv"),lk:n(r,"lk"),cm:n(r,"cm"),sh:n(r,"sh")}}).filter(v=>v.id);
      if(vids.length)return {kind:"vids",vids}}
    if(c.date>=0&&(c.vv>=0||c.fo>=0||c.fd>=0||c.tv>=0)){const ds=qlkDates(B.map(r=>r[c.date]),today),days={};
      B.forEach((r,i)=>{if(!ds[i])return;const o={};["vv","pf","lk","cm","sh","fo","fd","tv","nv"].forEach(k=>{if(c[k]>=0)o[k]=qlkNum(r[c[k]])});if(Object.values(o).some(v=>v))days[ds[i]]=o}); /* ngày TikTok chưa chốt số (để trống, "undefined") thì bỏ */
      if(Object.keys(days).length)return {kind:"days",days}}}
  return {kind:"none"}}
/* gộp số theo ngày đã nạp với file mới, giữ tối đa `keep` ngày gần nhất */
function qlkMergeDays(old,add,keep){const o={};Object.keys(old||{}).forEach(k=>o[k]=Object.assign({},old[k]));Object.keys(add||{}).forEach(k=>o[k]=Object.assign(o[k]||{},add[k]));
  const K=Object.keys(o).sort(),cut=K.slice(0,Math.max(0,K.length-(keep||120)));cut.forEach(k=>delete o[k]);return o}
/* cửa sổ n ngày kết thúc ở `end` (mặc định ngày cuối có số) và n ngày trước đó; days = {ngày:[số theo thứ tự chỉ số]} */
function qlkWin(days,n,end){const keys=Object.keys(days||{}).sort();if(!keys.length)return null;end=end||keys[keys.length-1];
  const start=qlkAdd(end,-(n-1)),pe=qlkAdd(start,-1),ps=qlkAdd(start,-n),M=Math.max(...keys.map(k=>(days[k]||[]).length)),dates=[];for(let i=0;i<n;i++)dates.push(qlkAdd(start,i));
  const sumR=(a,b)=>{const o=Array(M).fill(0);keys.forEach(k=>{if(k>=a&&k<=b)(days[k]||[]).forEach((v,j)=>o[j]+=+v||0)});return o};
  return {start,end,ps,pe,dates,cur:sumR(start,end),prev:keys[0]<=ps?sumR(ps,pe):null,series:Array.from({length:M},(_,j)=>dates.map(d=>+((days[d]||[])[j])||0))}}
/* % thay đổi; null khi kỳ trước không có số */
const qlkPct=(a,b)=>b==null||!(b>0)?null:(a-b)/b*100; /* kỳ trước âm (bỏ theo dõi nhiều hơn) thì không so % */
/* tiến độ một nhóm bài: kh = kế hoạch (null nếu không có), P = bài tháng này, Pn = bài cùng kỳ tháng trước; chỉ bài có link mới tính là đã lên */
function qlkMet(kh,P,Pn,day,nd){const len=P.filter(p=>p.link).length,pl=Pn.filter(p=>p.link).length,can=kh==null?null:Math.round(kh*day/nd);
  return {kh,len,nol:P.length-len,pl,can,pct:kh?len/kh*100:null,bq:day?len/day:0,pbq:day?pl/day:0}}
