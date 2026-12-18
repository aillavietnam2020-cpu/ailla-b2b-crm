/* =====================================================================
   BOOKING KOC: ĐỒNG BỘ TỪ FILE AGENCY (tab "Book KOC", chỉ đọc).
   VPS (scripts/vps/book-koc.py) đọc tab mỗi sáng rồi đẩy lên /api/ingest/book-koc (khóa INGEST_KEY có sẵn, như ads-live).
   Web tự đọc từng dòng ra KOC thuộc đội Agency (doi "ag"), chỉ xem, không sửa ở web. Cột thông tin nhận hàng bị bỏ trống từ VPS.
   Dòng agency nằm chung bảng với KOC đội nội bộ (d.bookKoc); đơn và doanh số vẫn lấy từ báo cáo TikTok theo tên kênh.
   ===================================================================== */
const BKAG={rows:[],at:"",busy:false,loaded:false,t:0};
const bkAgRows=()=>BKAG.rows;
const bkIso=s=>{const m=String(s||"").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(!m)return "";const y=+m[3];return y<2020||y>2100?"":`${y}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`};
const bkInt=v=>{const n=parseInt(String(v||"").replace(/[^\d]/g,""),10);return isNaN(n)?0:n};
const bkTxt=v=>String(v||"").replace(/\s*\n\s*/g," · ").trim();
function bkBsNorm(v){const t=String(v||"").trim().toLowerCase();return BK_BS.find(x=>x.toLowerCase()===t)||bkTxt(v)}
function bkGuiNorm(v){const t=String(v||"").trim().toLowerCase();if(!t)return "";if(/nhận/.test(t))return "Đã nhận";if(/vận chuyển|đang giao/.test(t))return "Đang vận chuyển";if(/gửi/.test(t)&&!/chưa/.test(t))return "Đã gửi";if(/duyệt/.test(t))return "Duyệt mẫu";if(/chưa/.test(t))return "Chưa gửi";return bkTxt(v)}
function bkAgParse(V){
  const hi=V.findIndex(r=>r&&String(r[1]||"").trim().toUpperCase()==="STT"),out=[];if(hi<0)return out;
  for(let i=hi+1;i<V.length;i++){const r=V[i]||[],g=k=>r[k]==null?"":r[k],name=String(g(5)).trim().replace(/^@+/,"");
    if(!name||!/^\d+$/.test(String(g(1)).trim()))continue;
    out.push({id:"ag_"+i,ag:true,kenh:"TikTok chính",doi:"ag",h:"@"+name,ngay:bkIso(g(3)),nguoi:bkTxt(g(2)),uid:"",bs:bkBsNorm(g(4)),link:bkTxt(g(6)),fol:bkTxt(g(7)),field:bkTxt(g(8)),nd:bkTxt(g(9)),gmv:bkTxt(g(10)),mon:bkTxt(g(11)),hhA:bkTxt(g(12)),hhN:bkTxt(g(13)),lh:bkTxt(g(14)),
      sp:bkTxt(g(16)),ghi:bkTxt(g(17)),gui:bkGuiNorm(g(18)),mvd:bkTxt(g(19)),ng:bkIso(g(20)),nn:bkIso(g(21)),nnLoi:/\/(18|19)\d\d$/.test(String(g(21)).trim()),sv:bkInt(g(22)),sl:bkInt(g(23)),lv:bkTxt(g(24)),idv:bkTxt(g(25)),mqb:bkTxt(g(26)),don:0,ds:0})}
  return out}
function bkAgEnsure(){
  if(BKAG.busy||(BKAG.loaded&&Date.now()-BKAG.t<600000))return;BKAG.busy=true;
  svApi("/api/hub/blob/book_koc").then(b=>{if(b&&Array.isArray(b.values)){BKAG.rows=bkAgParse(b.values);BKAG.at=b.at||""}}).catch(()=>{}).finally(()=>{BKAG.busy=false;BKAG.loaded=true;BKAG.t=Date.now();if(PAGE==="bc_koc")renderMain()})}
const bkAgLine=()=>BKAG.at?`<span class="hint">Đọc file agency lần cuối: ${esc(new Date(BKAG.at).toLocaleString("vi-VN"))} · ${BKAG.rows.length} dòng</span>`:`<span class="hint">${BKAG.loaded?"Chưa có số từ file agency":"Đang tải số từ file agency…"}</span>`;
