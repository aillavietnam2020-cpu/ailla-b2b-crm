/* =====================================================================
   CSKH KHÁCH LẺ (chị Hoa duyệt demo 10/11/2026) — mục "CSKH khách lẻ" ở Bán hàng.
   - Khách lấy tự động từ đơn Facebook giao thành công trên Poscake (máy chủ kéo mỗi sáng 7h + kéo bù), gom theo số điện thoại.
   - CSKH chỉ thấy khách được chia cho mình; Lead Sale (quyền cskh.quanly / trưởng nhóm phòng CSKH, Sale Kênh bán lẻ) và CEO thấy hết.
   - Trang: Tổng quan · Việc hôm nay · Khách hàng · Đơn hàng · Chia khách · Báo cáo · Cài đặt. Hồ sơ khách mở ngay trong trang.
   - Ghi kết quả bắt buộc chọn ngày gọi lại. Đơn tạo trên web gửi sang Poscake (trạng thái Mới). Doanh thu bán thêm máy chủ tự khớp.
   Tên toàn cục bắt đầu bằng "cs" / "CSK".
   ===================================================================== */
const csApi=(p,o)=>svApi("/api/hub/cskh"+p,o);
const CSK={me:null,meBusy:null,err:"",open:null,prof:null,today:null,list:null,lf:{q:"",tier:"",state:"",owner:"",orders:"",days:"",goi:"",page:1},orders:null,month:"",ov:null,rep:null,chia:null,chiaKind:"moi",prods:null,gq:"",gres:null,tf:"all",ptab:"don",busy:false};
const CS_PAGES=["cs_tq","cs_today","cs_kh","cs_don","cs_chia","cs_bc","cs_cd"];
const CS_ST={qua:["Quá hạn","red"],nay:["Hôm nay gọi","amb"],moi:["Khách mới, chưa gọi","blu"],ky:["Đến kỳ mua lại","vio"],ngung:["Ngừng chăm sóc","red"],cho:["Chưa tới hạn","grn"],chua:["Chưa chia","gry"]};
const csLead=()=>!!(CSK.me&&CSK.me.me.lead);
const csToday=()=>(CSK.me&&CSK.me.today)||new Date(Date.now()+7*36e5).toISOString().slice(0,10);
const csFd=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
const csAdd=(d,n)=>new Date(Date.parse(d+"T00:00:00Z")+n*864e5).toISOString().slice(0,10);
const csDiff=(a,b)=>Math.round((Date.parse(a+"T00:00:00Z")-Date.parse(b+"T00:00:00Z"))/864e5);
const csAddr=c=>[c.addr_street,c.addr_ward,c.addr_district,c.addr_province].filter(Boolean).join(", ");
const csPh=p=>{p=String(p||"");return p.length===10?p.slice(0,4)+" "+p.slice(4,7)+" "+p.slice(7):p};
const csTierTop=t=>{const T=(CSK.me&&CSK.me.settings&&CSK.me.settings.tiers)||[];return T.some(x=>x.n===t)};
const csTier=c=>c.tier?pill(c.tier,csTierTop(c.tier)?(((CSK.me.settings.tiers[0]||{}).n===c.tier)?"pnk":"vio"):"gry"):"";
const csStP=s=>{const x=CS_ST[s]||["",""];return x[0]?pill(x[0],x[1]):""};
const csContact=c=>`<div class="cs-ct"><b><button type="button" class="lnk" data-cscall="${esc(c.phone)}" title="Chép số, mở Poscake để gọi">📞 ${esc(csPh(c.phone))}</button>${c.phone2?" · "+esc(c.phone2):""}</b><span>📍 ${esc(csAddr(c))||"<i>chưa có địa chỉ</i>"}</span></div>`;
const csCyc=p=>{const s=CSK.me&&CSK.me.settings;return s?(s.cycles[p]||s.defaultCycle):30};
function csGoiY(c){const p=c.last_product,d=c.last_order_day;if(!d)return "Khách chưa có đơn: hỏi nhu cầu, giới thiệu sản phẩm";const used=csDiff(csToday(),d),cy=csCyc(p);
  if(used>=cy-5)return `${p} mua ${used} ngày trước, thường dùng ${cy} ngày: hỏi đã gần hết chưa, mời mua lại`;
  if(c.order_count<=1&&used<=14)return `Đơn đầu ${p} giao ${csFd(d)}: hỏi đã nhận hàng chưa, hướng dẫn dùng đúng`;
  return `Hỏi cảm nhận ${p}, giới thiệu sản phẩm cùng bộ`}
/* Chỉ vẽ lại khi dữ liệu trang đang chờ vừa về. Không dùng svTyping() vì trang CSKH luôn có ô tìm khách (svTyping chặn 2 phút sau mỗi thao tác → trang treo "Đang tải…"). Chỉ hoãn khi đang gõ dở trong ô của trang hoặc đang mở hộp nhập. */
function csRe(){const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&a.closest("#main")&&a.value&&!/^cs/.test(a.id)){setTimeout(csRe,1500);return}if($("#crmm")&&!$("#crmm").hidden){setTimeout(csRe,1500);return}if(!(CS_PAGES.includes(PAGE)||PAGE==="fb_cskh"))return;const fid=a&&a.closest&&a.closest("#main")&&/^cs/.test(a.id)?a.id:"";renderMain();if(fid){const e=document.getElementById(fid);if(e){e.focus();try{e.setSelectionRange(e.value.length,e.value.length)}catch(er){}}}}
function csErr(e){toast(e&&e.message||"Lỗi");}

/* ---------- tải ---------- */
function csLoadMe(force){if(CSK.me&&!force)return Promise.resolve(CSK.me);if(CSK.meBusy)return CSK.meBusy;
  CSK.meBusy=csApi("/me").then(r=>{CSK.me=r;if(CSK.allToday===undefined)CSK.allToday=!!(r.me.lead&&!r.me.staff);CSK.err="";CSK.meBusy=null;return r}).catch(e=>{CSK.meBusy=null;CSK.err=e.message;CSK.me=null;throw e});return CSK.meBusy}
const csLoad=(k,p)=>csApi(p).then(r=>{CSK[k]=r;csRe();return r}).catch(e=>{CSK[k]={error:e.message};csRe()});

/* ---------- khung chung: tab, ô tìm, nút Thêm khách / Tạo đơn ---------- */
function csCss(){if($("#cskhcss"))return;const s=document.createElement("style");s.id="cskhcss";s.textContent=`
.cs-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px}.cs-bar .cs-s{position:relative;flex:0 1 320px;min-width:200px}.cs-bar .cs-sp{flex:1}.cs-bar select{width:auto;flex:none;height:40px;padding:4px 10px;border-radius:12px}.cs-bar .cs-s input{width:100%;height:40px;border-radius:12px;padding-left:12px}
.cs-drop{position:absolute;left:0;right:0;top:44px;background:var(--card,#fff);border:1px solid var(--line,#e5e7f2);border-radius:14px;box-shadow:0 12px 30px rgba(20,20,60,.15);z-index:30;overflow:hidden}
.cs-drop button{display:block;width:100%;text-align:left;border:0;background:none;padding:9px 12px;border-bottom:1px solid var(--line,#eee);cursor:pointer}.cs-drop button:hover{background:rgba(114,83,224,.07)}.cs-drop .lk{opacity:.7;cursor:default}
.cs-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.cs-tabs button{border:1px solid var(--line,#e5e7f2);background:var(--card,#fff);border-radius:999px;padding:6px 13px;font-weight:600;cursor:pointer}.cs-tabs button.on{background:linear-gradient(90deg,#4b54d1,#7253e0);color:#fff;border-color:transparent}.cs-tabs em{font-style:normal;background:#c0352b;color:#fff;border-radius:999px;padding:0 6px;font-size:11px;margin-left:5px}
.cs-pg{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:14px;margin-top:14px;align-items:start}.cs-pl,.cs-pr{display:flex;flex-direction:column;gap:14px;min-width:0}.cs-pg h3{margin:0 0 10px;font-size:15px}.cs-pg .card{margin:0}.cs-gn{background:#f6f7fc;border-radius:8px;padding:6px 9px;margin-top:4px;white-space:pre-wrap}.cs-ph{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start}.cs-pa{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:420px}.cs-facts{display:flex;gap:16px;flex-wrap:wrap;margin-top:8px;font-size:13.5px}.cs-ol>div{display:flex;gap:10px;padding:7px 0;border-bottom:1px solid var(--line,#eee);font-size:13.5px}.cs-ol>div>span:nth-child(2){flex:1;min-width:0}.cs-ol .hint{width:80px;flex:none}.cs-pomodal{width:min(1180px,96vw)!important;max-width:1180px!important;background:#f4f5fb}.cs-po{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:12px;align-items:start}.cs-pocol{display:flex;flex-direction:column;gap:12px;min-width:0}.cs-pbx{background:#fff;border:1px solid var(--line,#e5e7f2);border-radius:14px;padding:12px 14px}.cs-pbh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.cs-pg2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.cs-psr{position:relative}.cs-psr input{width:100%}.cs-pem{border:1px dashed #d4d7e6;border-radius:12px;padding:26px;text-align:center;color:#8a90aa;margin-top:10px}.cs-pit{width:100%;border-collapse:collapse;margin-top:10px;font-size:13.5px}.cs-pit th{font-size:12px;color:#646a85;text-align:left;padding:6px;border-bottom:1px solid #eee}.cs-pit td{padding:6px;border-bottom:1px solid #f1f1f5}.cs-kvr{grid-template-columns:1fr auto;align-items:center}.cs-kvr dd{text-align:right}.cs-kvr input{width:120px;text-align:right}.cs-pof{position:sticky;bottom:-16px;display:flex;gap:10px;align-items:center;background:#fff;border-top:1px solid var(--line,#e5e7f2);margin:12px -18px -16px;padding:12px 18px}.cs-po .cs-f input,.cs-po .cs-f3 input,.cs-po textarea{width:100%}@media(max-width:860px){.cs-po,.cs-pg2{grid-template-columns:1fr}}.cs-stp{display:flex;gap:2px}.cs-stp span{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:10.5px;color:#9aa0b8;min-width:0;text-align:center;position:relative}.cs-stp i{width:10px;height:10px;border-radius:50%;background:#dfe2ee;display:block}.cs-stp span.on{color:#137a4b}.cs-stp span.on i{background:#2f9e6b}.cs-stp span.cur{font-weight:700}.cs-cmp table{font-size:13px}.cs-cmp th{padding:7px 8px}.cs-cmp td{padding:6px 8px;vertical-align:middle;white-space:nowrap}.cs-cmp td.cnm{max-width:170px;overflow:hidden;text-overflow:ellipsis}.cs-cmp td.cad{max-width:260px;overflow:hidden;text-overflow:ellipsis;color:#4a5068}.cs-cmp td.csr{max-width:140px;overflow:hidden;text-overflow:ellipsis;color:#646a85;font-size:12px}.cs-cmp td.cow{max-width:120px;overflow:hidden;text-overflow:ellipsis}.cs-cmp .pill{font-size:11px;padding:0 7px}.cs-ib{border:1px solid var(--line,#e5e7f2);background:#fff;border-radius:8px;width:30px;height:28px;margin-left:4px;cursor:pointer;font-size:14px;line-height:1}.cs-ib.pri{background:linear-gradient(90deg,#4b54d1,#7253e0);color:#fff;border:0}.cs-ib:hover{filter:brightness(.95)}.cs-flt{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}.cs-flt input{flex:1;min-width:160px;width:auto;height:38px}.cs-ct{display:flex;flex-direction:column;gap:1px;font-size:13px}.cs-ct span{color:var(--muted,#646a85)}.cs-cmp tr.cs-done td{background:#f1faf4}.cs-ok{display:inline-block;background:#dcf5e5;color:#137a4b;border-radius:99px;padding:0 8px;font-size:11.5px;font-weight:700;white-space:nowrap}.cs-ity{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line,#e5e7f2);background:#fff;border-radius:18px;padding:5px 11px;font-size:12.5px;font-weight:600;white-space:nowrap}.cs-ity i{width:8px;height:8px;border-radius:50%;display:inline-block}
#csityov{position:fixed;inset:0;z-index:9998;background:rgba(20,24,40,.5);display:flex;align-items:center;justify-content:center;padding:16px}#csitybar{width:880px;max-width:100%;height:580px;max-height:calc(100vh - 32px);display:flex;border-radius:18px;overflow:hidden;background:#fff;color:#1f2433;box-shadow:0 24px 60px rgba(0,0,0,.3)}#csitybar svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}#csitybar .lf{flex:1 1 50%;min-width:0;display:flex;flex-direction:column}#csitybar .lh{padding:18px 26px;border-bottom:1px solid #eef0f4;font-size:16px;font-weight:700}#csitybar .lb{flex:1;overflow:auto;padding:22px 26px}#csitybar .hd{display:flex;align-items:center;gap:16px;margin-bottom:22px}#csitybar .av{border-radius:50%;background:radial-gradient(circle at 50% 30%,#fff 0,#fff3e2 45%,#ffd9a3 100%);color:#e8590c;display:flex;align-items:center;justify-content:center;flex:none}#csitybar .hd .av{width:48px;height:48px;font-size:17px}#csitybar .hd .nm{color:#6b7280;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#csitybar .hd .ph{font-size:19px;font-weight:500;letter-spacing:.2px}#csitybar .sec{font-size:12.5px;font-weight:600;color:#6b7280;margin:6px 0 8px}#csitybar .kv{display:flex;align-items:center;gap:10px;padding:7px 0;font-size:14px}#csitybar .kv span{display:flex;align-items:center;gap:10px;color:#4b5167;flex:none}#csitybar .kv span svg{color:#6b7280}#csitybar .kv b{flex:1;font-weight:400;text-align:right;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#csitybar .lg{padding:8px 0;border-bottom:1px solid #f2f3f6;font-size:13px}#csitybar .lg small{color:#6b7280}#csitybar .em{color:#9aa1b0;text-align:center;padding:18px 0;font-size:13.5px}#csitybar .rt{flex:1 1 50%;position:relative;display:flex;flex-direction:column;align-items:center;padding:96px 20px 30px;background:linear-gradient(180deg,#8e8e92 0%,#9b968f 55%,#b0a28c 100%);color:#fff;text-align:center}#csitybar .rt .av{width:100px;height:100px;font-size:18px;margin-bottom:28px;box-shadow:0 0 0 2px rgba(255,255,255,.6)}#csitybar .rt .nm{font-size:14px;font-weight:600;max-width:90%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#csitybar .rt .ph{font-size:20px;font-weight:700;margin-top:4px}#csitybar .st{margin-top:30px;font-size:15px;display:flex;align-items:center;gap:8px}#csitybar .st b{font-size:18px;font-variant-numeric:tabular-nums}#csitybar .ac{position:absolute;left:0;right:0;bottom:26px;display:flex;justify-content:center;gap:14px}#csitybar .ac button{width:48px;height:48px;border-radius:12px;border:0;cursor:pointer;background:rgba(70,62,52,.55);color:#fff;display:flex;align-items:center;justify-content:center}#csitybar .ac button svg{width:22px;height:22px}#csitybar .ac button:hover{background:rgba(70,62,52,.75)}#csitybar .ac button.on{background:#fff;color:#1f2433}#csitybar .ac button.end{width:64px;background:#f04848}#csitybar .ac button.end:hover{background:#dc3838}#csitybar .ac button.end svg{transform:rotate(135deg)}#csitybar .rg{width:8px;height:8px;border-radius:50%;background:#fff;flex:none;animation:csrg 1s infinite}@media(max-width:700px){#csitybar{flex-direction:column-reverse;height:auto}#csitybar .lf{max-height:40vh}#csitybar .rt{padding:30px 20px 100px}}@keyframes csrg{50%{opacity:.2}}
.cs-cmp.card{overflow:clip;margin-bottom:0}#main:has(.cs-cmp .cs-pgf){padding-bottom:10px}.cs-bar{margin-bottom:8px;gap:6px}.cs-bar select,.cs-bar .cs-s input,.cs-bar>.btn{height:34px!important;border-radius:9px!important;font-size:13px}.cs-bar .cs-s{flex:0 1 230px;min-width:160px}.cs-bar .cs-own{font-weight:600;color:#4b54d1}
.cs-st{display:flex;gap:4px;flex-wrap:wrap;align-items:center;background:#fff;border:1px solid var(--line,#e5e7f2);border-radius:12px;padding:5px;margin-bottom:8px}.cs-st button{border:1px solid transparent;background:none;border-radius:8px;padding:5px 10px;font-size:13px;cursor:pointer;color:#344054}.cs-st button.on{border-color:#4b54d1;color:#4b54d1;font-weight:700}.cs-st em{font-style:normal;background:#f1f3f8;color:#475066;border-radius:6px;padding:0 6px;font-size:11.5px;margin-left:3px}.cs-st button.red em{background:#fde8e6;color:#c0352b}.cs-st .cs-sp{flex:1}.cs-st .hint{padding-right:8px;font-size:12.5px}
.cs-cmp .tbl{max-height:calc(100vh - 230px);overflow:auto}.cs-cmp thead th{position:sticky;top:0;z-index:2;background:#f8f9fc}.cs-cmp table{font-size:12.5px}.cs-cmp th{font-size:12px;padding:6px 8px!important}.cs-cmp td{padding:3px 8px!important;line-height:1.35}.cs-cmp td b{font-weight:600}.cs-cmp .pill,.cs-cmp .cs-ok{font-size:11px;padding:0 6px;line-height:18px}.cs-cmp .cs-ib{width:26px;height:24px;font-size:12px}.cs-cmp td.cad{color:#4a5068}.cs-cmp td.csr{font-size:11.5px}.cs-pgf{padding:6px 12px}.cs-pgf>.hint{margin-right:12px}.cs-pgf{position:sticky;bottom:0;z-index:3;display:flex;gap:6px;align-items:center;justify-content:flex-end;flex-wrap:wrap;background:#fff;border-top:1px solid var(--line,#e5e7f2);padding:9px 14px;border-radius:0 0 14px 14px;font-size:13px}.cs-pgf .tt{margin-right:auto;margin-left:0;color:var(--muted,#646a85)}.cs-pgf button{min-width:30px;height:30px;border:1px solid var(--line,#e5e7f2);background:#fff;border-radius:8px;cursor:pointer}.cs-pgf button.on{border-color:#4b54d1;color:#4b54d1;font-weight:700}.cs-pgf button:disabled{opacity:.4;cursor:default}.cs-pgf select{height:30px;width:auto;margin-left:6px}.cs-dstat{display:flex;gap:18px;flex-wrap:wrap;align-items:center;background:#fff;border:1px solid var(--line,#e5e7f2);border-radius:12px;padding:8px 14px;margin-bottom:10px;font-size:13.5px}.cs-dstat b{font-size:17px}.cs-task.done{background:#f6fbf8}
.cs-tiles{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-bottom:12px}.cs-tile{background:var(--card,#fff);border:1px solid var(--line,#e5e7f2);border-radius:16px;padding:11px 13px;text-align:left;cursor:pointer;min-width:0}.cs-tile b{display:block;font-size:22px}.cs-tile span{font-size:12.5px;color:var(--muted,#646a85);font-weight:600}.cs-tile.on{outline:2px solid #7253e0}
.cs-task{display:flex;gap:12px;align-items:flex-start;padding:12px;border:1px solid var(--line,#e5e7f2);border-radius:14px;background:var(--card,#fff);margin-bottom:8px}.cs-task .sb{width:4px;align-self:stretch;border-radius:4px;flex:none}.cs-task .bd{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.cs-task .ac{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.cs-task .gy{font-size:13px}
.cs-g2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}.cs-kv{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:13.5px}.cs-kv dt{color:var(--muted,#646a85)}.cs-kv dd{margin:0;font-weight:600;min-width:0}
.cs-tl{display:flex;flex-direction:column;gap:10px}.cs-tl>div{border-left:3px solid #d9dcef;padding-left:10px}.cs-tl>div.buy{border-color:#7253e0}.cs-tl>div.no{border-color:#e6a23c}.cs-tl>div.ok{border-color:#2f9e6b}
.cs-chips{display:flex;gap:6px;flex-wrap:wrap}.cs-chip{border:1px solid var(--line,#e5e7f2);background:var(--card,#fff);border-radius:999px;padding:5px 12px;font-size:13px;font-weight:600;cursor:pointer}.cs-chip.on{background:#eef0ff;border-color:#7253e0;color:#4b54d1}
.cs-f{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.cs-f3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.cs-fl{display:flex;flex-direction:column;gap:4px;min-width:0}.cs-fl>span{font-size:12.5px;color:var(--muted,#646a85);font-weight:600}.cs-fl input,.cs-fl select,.cs-fl textarea{width:100%}
.cs-sec{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#646a85);font-weight:700;margin:6px 0 2px}
.cs-it{display:flex;gap:8px;align-items:center;margin-bottom:6px}.cs-it select{flex:1;min-width:0}.cs-it input{width:70px;text-align:right}.cs-it .n{width:90px;text-align:right}
.cs-bars{display:flex;align-items:flex-end;gap:6px;height:150px}.cs-bars div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;height:100%;min-width:0}.cs-bars i{display:block;width:100%;max-width:28px;background:linear-gradient(180deg,#7253e0,#4b54d1);border-radius:6px 6px 2px 2px}.cs-bars span{font-size:10.5px;color:var(--muted,#646a85);white-space:nowrap}
.cs-fun div{display:flex;align-items:center;gap:10px;font-size:13px;margin-bottom:6px}.cs-fun em{font-style:normal;width:110px;flex:none;color:var(--muted,#646a85);font-weight:600}.cs-fun i{display:block;height:22px;border-radius:6px;background:#eef0ff;position:relative;min-width:40px}.cs-fun i b{position:absolute;left:8px;top:1px;color:#4b54d1;font-size:12.5px}
.cs-prog{height:8px;border-radius:99px;background:#eef0f6;overflow:hidden;min-width:80px}.cs-prog i{display:block;height:100%;background:linear-gradient(90deg,#4b54d1,#7253e0)}
@media(max-width:760px){.cs-pg{grid-template-columns:1fr}.cs-bar .cs-s{flex-basis:100%}.cs-bar>.btn{flex:1}.cs-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.cs-g2,.cs-f,.cs-f3{grid-template-columns:1fr}.cs-task{flex-wrap:wrap}.cs-task .ac{width:100%;justify-content:flex-start}.cs-hm{display:none}}
/* ===== Kiểu Pancake (CEO 07/12) ===== */
.cs-bar select,.cs-bar .cs-s input{border:1px solid #edf0f3;border-radius:6px!important;background:#fff;box-shadow:none}.cs-bar .cs-own{color:#1d6fe8}
.cs-st{border:1px solid #edf0f3;border-radius:8px;padding:3px;gap:2px}.cs-st button{border-radius:6px;padding:7px 11px;color:#7a8190}.cs-st button.on{background:#eef4fe;border-color:transparent;color:#1d6fe8;font-weight:600}.cs-st em{background:#f0f2f5;color:#4b5563;border-radius:999px;font-weight:500}.cs-st button.on em{background:#dbe7fd;color:#1d6fe8}
.cs-tabs{display:inline-flex;background:#fff;border:1px solid #edf0f3;border-radius:8px;padding:3px;gap:2px}.cs-tabs button{border:1px solid transparent;background:none;border-radius:6px;padding:7px 12px;color:#7a8190;font-weight:500}.cs-tabs button.on{background:#eef4fe;color:#1d6fe8;font-weight:600}.cs-tabs em{background:#f0f2f5;color:#4b5563;font-weight:500}.cs-tabs button.on em{background:#dbe7fd;color:#1d6fe8}
.cs-tiles{gap:0;background:#fff;border:1px solid #edf0f3;border-radius:8px;overflow:hidden}.cs-tile{border:0;border-left:1px solid #edf0f3;border-radius:0;padding:12px 16px;background:none}.cs-tile:first-child{border-left:0}.cs-tile b{font-size:20px;font-weight:600;line-height:1.35}.cs-tile span{font-size:13px;font-weight:400;color:#7a8190}.cs-tile.on{outline:0;background:#eef4fe}.cs-tile.on b{color:#1d6fe8}
.cs-task{border-color:#edf0f3;border-radius:8px}.cs-task.done{background:#fafbfc}
.cs-chip{border-color:#edf0f3;border-radius:6px!important;font-weight:500;color:#1f2329}.cs-chip.on{background:#eef4fe;border-color:#1d6fe8;color:#1d6fe8}
.cs-sec{text-transform:none;letter-spacing:0;font-size:13px;font-weight:600;color:#1f2329;margin:10px 0 4px}.cs-fl>span{font-weight:400;color:#7a8190;font-size:13px}
.cs-cmp thead th{background:#f4f6f8;color:#1f2329;font-weight:500}.cs-ib{border-color:#edf0f3;border-radius:6px}.cs-ib.pri{background:#1d6fe8}
.cs-pgf{border-top-color:#edf0f3;border-radius:0 0 8px 8px}.cs-pgf button{border-color:#edf0f3;border-radius:6px}.cs-pgf button.on{border-color:#1d6fe8;color:#1d6fe8;font-weight:600}
.cs-drop{border-color:#edf0f3;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.1)}.cs-drop button{border-bottom-color:#edf0f3}.cs-drop button:hover{background:#f5f7fa}
.cs-gn{background:#f5f7fa;border-radius:6px}.cs-tl>div{border-left-color:#edf0f3}.cs-tl>div.buy{border-color:#1d6fe8}.cs-tl>div.ok{border-color:#16a34a}.cs-tl>div.no{border-color:#f08c00}
.cs-prog{background:#edf0f3}.cs-prog i,.cs-bars i{background:#1d6fe8}.cs-fun i{background:#eef4fe}.cs-fun i b{color:#1d6fe8}.cs-fun em{font-weight:400;color:#7a8190}
.cs-ok{background:#e7f6ec;color:#16a34a;font-weight:500}
.cs-ck4{grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:6px}.cs-ckh{margin:0 0 10px;font-size:12.5px}.cs-ckt{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid #edf0f3}.cs-ckt .cs-sp{flex:1}.cs-ckt select{width:auto;height:36px}.cs-ckf{display:flex;justify-content:flex-end;align-items:center;gap:12px;padding:10px 12px;border-top:1px solid #edf0f3}.cs-ckf .hint:first-child{margin-right:auto}.cs-ckf select{width:auto;height:36px}.cs-cke{text-align:center;color:#7a8190;padding:48px 16px}
@media(max-width:760px){.cs-ck4{grid-template-columns:1fr 1fr}.cs-ckt .cs-sp{display:none}}
.fbd-tabs:has([data-cskdtab]){display:inline-flex;background:#fff;border:1px solid #edf0f3;border-radius:8px;padding:3px;gap:2px}.fbd-tabs:has([data-cskdtab]) button{border:1px solid transparent;background:none;color:#7a8190;font-weight:500;border-radius:6px;padding:7px 12px}.fbd-tabs:has([data-cskdtab]) button.on{background:#eef4fe;color:#1d6fe8;font-weight:600}
.cskd-g .fbd-dl,.cskd-s .fbd-dl{background:none;padding:0;font-weight:500}.cskd-g .fbd-dl.g,.cskd-s .fbd-dl.g{color:#16a34a}.cskd-g .fbd-dl.r,.cskd-s .fbd-dl.r{color:#e5383b}.cskd-rk .b i{background:#1d6fe8}
.cs-bar2{justify-content:flex-end;margin-bottom:10px}.cs-bar2 .cs-sp{display:none}.cs-lt{display:flex;gap:8px;align-items:center;padding:12px 12px 8px}.cs-lt{flex-wrap:wrap}.cs-lt .cs-sp{flex:1}.cs-lt .cs-s{flex:0 1 240px;min-width:160px}.cs-lt>.btn{height:36px}.cs-lt .cs-s input,.cs-lt select,.cs-fr select{height:36px;border:1px solid #edf0f3;border-radius:6px;background:#fff;box-shadow:none;width:auto}.cs-lt .cs-s input{width:100%}.cs-lt .cs-own{color:#1d6fe8}.cs-fb{position:relative;width:36px;height:36px;border:1px solid #edf0f3;border-radius:6px;background:#fff;color:#4b5563;display:grid;place-items:center;cursor:pointer}.cs-fb.on,.cs-fb:hover{border-color:#1d6fe8;color:#1d6fe8}.cs-fb em{position:absolute;top:-6px;right:-6px;font-style:normal;background:#1d6fe8;color:#fff;border-radius:999px;font-size:10.5px;min-width:16px;height:16px;line-height:16px;text-align:center;padding:0 4px}.cs-fr{display:flex;flex-wrap:wrap;gap:8px;padding:0 12px 10px}.cs-fr[hidden]{display:none}.cs-cmp>.cs-st{margin:0 12px 10px;width:auto;border:0;padding:0;flex-wrap:wrap;align-items:center}.cs-cmp>.cs-st .cs-sp{flex:1}.cs-ckt{padding:8px 12px;gap:6px}.cs-ckt .btn,.cs-ckt select{height:32px!important;font-size:13px;padding:0 12px;border-radius:6px;font-weight:500}.cs-ckt .cs-tabs{padding:2px}.cs-ckt .cs-tabs button{padding:4px 10px;font-size:13px}.cs-ckt .cs-tabs em{font-size:11px}.cs-ity2{display:inline-grid!important;place-items:center;width:32px;height:32px;padding:0!important;border:1px solid;border-radius:50%!important;background:#fff!important;gap:0!important}.cs-ity2 i{display:none}.cskd-s .pc-strip{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;overflow:visible}.cskd-s .pc-ms{gap:10px;background:none;border:0}.cskd-s .pc-m{background:#fff;border:1px solid #edf0f3!important;border-radius:10px;display:grid;grid-template-columns:30px minmax(0,1fr);column-gap:8px;align-items:center;text-align:right;padding-left:10px!important}.cskd-s .pc-m .l{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;line-height:1.25}.cskd-s .pc-m.on{border-color:#1d6fe8!important;box-shadow:inset 0 -2px 0 #1d6fe8}.cskd-s .pc-m>*{grid-column:2}.cskd-s .pc-m>.cskd-ic{grid-column:1;grid-row:1/4;width:30px;height:30px;border-radius:8px;display:grid;place-items:center}.cs-cmp .tbl td{padding:2px 8px!important;line-height:1.4}.cs-cmp .cs-ib{height:22px!important;width:24px!important}.cs-cmp td.cnm{max-width:180px;width:180px}.cs-pkc{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 6px 0 10px;border:1px solid #edf0f3;border-radius:6px;font-size:13px;background:#fff}.cs-pkc button{border:0;background:none;cursor:pointer;color:#7a8190;font-size:12px}.cs-pkc[hidden],.cs-pkw[hidden],.cs-pkm[hidden]{display:none}.cs-pkw{position:relative}.cs-pkw>.btn{border-color:#1d6fe8!important;color:#1d6fe8;display:inline-flex;align-items:center;gap:5px}.cs-pkm{position:absolute;right:0;top:36px;z-index:20;background:#fff;border:1px solid #edf0f3;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.1);min-width:220px;padding:6px}.cs-pkm .hint{padding:4px 8px;font-size:12px}.cs-pkm button{display:block;width:100%;text-align:left;border:0;background:none;padding:8px;border-radius:6px;font-size:13px;cursor:pointer}.cs-pkm button:hover{background:#eef4fe;color:#1d6fe8}.cs-cmp select.cs-as{height:30px;font-size:13px;border:1px solid #edf0f3;border-radius:6px;padding:0 8px;width:100%}.cs-ckc.cs-cmp .tbl{max-height:calc(100vh - 260px)}.cs-don td.clk>b,.cs-don .cs-lk{color:#1d6fe8;font-weight:600}.cs-don td{vertical-align:middle;white-space:nowrap}.cs-don td .hint{font-size:11.5px}.cs-ps{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:500;background:#f0f2f5;color:#4b5563}.cs-ps.s1,.cs-ps.s2{background:#eef4fe;color:#1d6fe8}.cs-ps.s3{background:#fff4e5;color:#c2410c}.cs-ps.s4{background:#e7f6ec;color:#16a34a}.cs-ps.red{background:#fde8e8;color:#e5383b}.cs-cmp td.cnm b,.cs-cmp td.cnm{color:#1d6fe8}.cs-cmp .tbl td{font-size:13px!important;font-weight:400;color:#1f2433;padding:2px 8px!important;line-height:1.4;border-bottom:1px solid #f1f3f6}.cs-cmp .tbl th{font-size:12px!important;font-weight:600!important;background:#f8fafc!important;color:#1f2433}.cs-cmp td.cnm b{font-weight:600;font-size:13.5px}.cs-cmp td .pill{background:none!important;border:0;padding:0!important;font-size:13px;font-weight:400}.cs-cmp td .pill.p-red{color:#e5383b}.cs-cmp td .pill.p-vio{color:#7c3aed}.cs-cmp td .pill.p-gry{color:#4b5563}.cs-cmp td .pill.p-blu{color:#1f2433}.cs-cmp td .hint{font-size:12px}.cs-cmp .cs-ib{background:#fff!important;border:1px solid #edf0f3;color:#4b5563;width:28px;height:26px;display:inline-grid;place-items:center;margin-left:4px}.cs-cmp .cs-ib:hover{border-color:#1d6fe8;color:#1d6fe8}
@media(max-width:760px){.cs-tile:nth-child(odd){border-left:0}.cs-tile{border-top:1px solid #edf0f3;margin-top:-1px}}`;document.head.appendChild(s)}

function csFrame(m,title,sub,body,bar){
  csCss();if(CSK.open&&CSK.openPage!==PAGE){CSK.open=null;CSK.prof=null}
  if(!CSK.me){if(CSK.err){m.innerHTML=H(title,"")+`<section class="card"><p>${esc(CSK.err)}</p><p class="hint">Mục này dành cho CSKH, Lead Sale, CEO. Cần cấp quyền ở Cài đặt › Tài khoản & phân quyền (nhóm "CSKH khách lẻ") hoặc xếp nhân sự vào phòng CSKH / Sale Kênh bán lẻ.</p></section>`;return}
    m.innerHTML=H(title,"")+`<section class="card"><p class="hint">Đang tải…</p></section>`;csLoadMe().then(csRe).catch(()=>csRe());return}
  const lead=csLead(),cnt=CSK.today&&CSK.today.rows?CSK.today.rows.filter(r=>["qua","nay","moi"].includes(r.state)).length:0;
  const tabs=[["cs_tq","Tổng quan"],["cs_today","Việc hôm nay",cnt],["cs_kh","Khách hàng"],["cs_don","Đơn hàng"]].concat(lead?[["cs_chia","Chia khách"],["cs_bc","Báo cáo"],["cs_cd","Cài đặt"]]:[]);
  const cur=PAGE==="fb_cskh"?"cs_tq":PAGE;
  if(CSK.open){m.innerHTML=H("Hồ sơ khách","")+csProfile();csBind(m);csProfBind(m);return}
  const call=["cs_today","cs_kh"].includes(PAGE),don=PAGE==="cs_don";
  m.innerHTML=H(title,sub)+(call||don?`
   <div class="cs-bar">${bar&&bar.search||`<div class="cs-s"><input id="csgq" placeholder="Tìm khách: SĐT, tên, mã đơn" value="${esc(CSK.gq)}" autocomplete="off">${csDrop()}</div>`}${bar&&bar.extra||""}<span class="cs-sp"></span>${call?csItyDot()+`
   <button class="btn" data-csnewkh="1">＋ Thêm khách</button>`:""}<button class="btn pri" data-csnewdon="">＋ Tạo đơn</button></div>`:"")+(CSK.open?csProfile():body());
  csLt(m);csBind(m);csItyStart();
}
function csLt(m){const card=m.querySelector(".cs-cmp"),bar=m.querySelector(".cs-bar");if(!card||!bar||!bar.querySelector("#cstq,#cslq"))return;
  const lt=document.createElement("div");lt.className="cs-lt";const own=bar.querySelector("#csfo"),sel=[...bar.querySelectorAll("select")].filter(x=>x!==own),n=sel.filter(x=>x.value).length;
  const fb=document.createElement("button");fb.type="button";fb.className="cs-fb"+(CSK.fopen?" on":"");fb.title="Bộ lọc";fb.innerHTML=`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>${n?`<em>${n}</em>`:""}`;
  const fr=document.createElement("div");fr.className="cs-fr";fr.hidden=!CSK.fopen;sel.forEach(x=>fr.appendChild(x));
  lt.append(bar.querySelector(".cs-s"));if(own)lt.append(own);lt.append(fb);const sp=document.createElement("span");sp.className="cs-sp";lt.append(sp,...[...bar.children].filter(x=>!x.classList.contains("cs-sp")));bar.remove();const st=m.querySelector(".cs-st");card.prepend(...[lt,fr].concat(st?[st]:[]));
  fb.onclick=()=>{CSK.fopen=!CSK.fopen;fr.hidden=!CSK.fopen;fb.classList.toggle("on",CSK.fopen)}}
function csDrop(){if(!CSK.gq||CSK.gq.length<2||!CSK.gres)return "";const R=CSK.gres;
  return `<div class="cs-drop">${R.length?R.map(r=>r.lock?`<button class="lk" disabled><b>${esc(r.masked)}</b><div class="hint">Khách đang do ${esc(r.owner)} chăm, không xem được</div></button>`:`<button data-csopen="${r.phone}"><b>${esc(r.name)}</b> ${pill(r.tier,r.tier==="VIP"?"vio":"gry")}<div class="hint">${esc(csPh(r.phone))} · ${esc(r.addr)}</div></button>`).join(""):`<button data-csnewkh="${esc(CSK.gq.replace(/\D/g,""))}"><b>Không thấy khách "${esc(CSK.gq)}"</b><div class="hint">Bấm để thêm khách mới</div></button>`}</div>`}
let _csGqT=0;
function csBind(m){
  /* chị Hoa 11/11: bỏ hàng tab trong trang (menu trái đã có), ô chọn tháng đưa lên cùng hàng với ô tìm. */
  {const mon=m.querySelector("#csmon,#csdm,#csrm"),sp=m.querySelector(".cs-bar .cs-sp");if(mon&&sp&&!sp.parentElement.contains(mon)){const w=mon.parentElement;sp.insertAdjacentElement("afterend",mon);if(w&&!w.children.length)w.remove()}}
  const gq=m.querySelector("#csgq");if(gq){gq.oninput=()=>{CSK.gq=gq.value;clearTimeout(_csGqT);if(CSK.gq.trim().length<2){CSK.gres=null;const d=m.querySelector(".cs-drop");if(d)d.remove();return}
    _csGqT=setTimeout(()=>csApi("/search?q="+encodeURIComponent(CSK.gq.trim())).then(r=>{CSK.gres=r;const box=m.querySelector(".cs-s");if(!box)return;const old=box.querySelector(".cs-drop");if(old)old.remove();box.insertAdjacentHTML("beforeend",csDrop());csBind2(box)}).catch(csErr),300)};
    gq.onkeydown=e=>{if(e.key==="Escape"){CSK.gq="";CSK.gres=null;renderMain()}}}
  csBind2(m);
}
/* Gọi qua Poscake (cách tạm, chị Hoa 16/11, chờ ITY cấp kết nối tổng đài): Poscake không nhận số qua đường dẫn nên chép số rồi mở trang Đơn hàng. Bắt ở cả cửa sổ xem nhanh. */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-cscall]");if(!b)return;e.stopPropagation();e.preventDefault();const t=b.dataset.cscall,shop=CSK.me&&CSK.me.posShop;
    if(ITY.st==="on"){csItyCall(t);return}
    const w=shop?window.open("https://pos.pancake.vn/shop/"+encodeURIComponent(shop)+"/order","_blank"):null;if(w)try{w.opener=null}catch(er){}
    const msg=(w||!shop?"":"Trình duyệt chặn mở tab mới. ")+"Đã chép số "+t+". Bên Poscake: bấm ô Tìm đơn hàng, Ctrl+V, Enter rồi bấm vào số khách để gọi.";
    try{navigator.clipboard.writeText(t).then(()=>toast(msg),()=>toast("Số khách: "+t))}catch(er){toast("Số khách: "+t)}},true);
function csBind2(root){
  root.querySelectorAll("[data-csgo]").forEach(b=>b.onclick=()=>{CSK.open=null;PAGE=b.dataset.csgo;try{localStorage.setItem(SKEY+"_p",PAGE)}catch(e){}window.RM_TOP=true;render()});
  root.querySelectorAll("[data-csquick]").forEach(b=>b.onclick=e=>{if(e.target.closest("button"))return;e.stopPropagation();csQuick(b.dataset.csquick)});
  root.querySelectorAll("[data-csopen]").forEach(b=>b.onclick=e=>{e.stopPropagation();csOpen(b.dataset.csopen)});
  root.querySelectorAll("[data-csnewkh]").forEach(b=>b.onclick=e=>{e.stopPropagation();csKhForm(null,b.dataset.csnewkh)});
  root.querySelectorAll("[data-csnewdon]").forEach(b=>b.onclick=e=>{e.stopPropagation();csDonForm(b.dataset.csnewdon||"")});
  root.querySelectorAll("[data-cslog]").forEach(b=>b.onclick=e=>{e.stopPropagation();csLogForm(b.dataset.cslog)});
  root.querySelectorAll("[data-csedit]").forEach(b=>b.onclick=e=>{e.stopPropagation();csKhForm(b.dataset.csedit)});
  root.querySelectorAll("[data-cscopy]").forEach(b=>b.onclick=e=>{e.stopPropagation();const t=b.dataset.cscopy;try{navigator.clipboard.writeText(t).then(()=>toast("Đã chép: "+t),()=>toast(t))}catch(er){toast(t)}});
}
function csOpen(phone){CSK.open=phone;CSK.openPage=PAGE;CSK.prof=null;CSK.gq="";CSK.gres=null;CSK.ptab="don";window.RM_TOP=true;
  csApi("/customer/"+phone).then(r=>{CSK.prof=r;renderMain()}).catch(e=>{CSK.open=null;csErr(e);renderMain()});renderMain()}

/* ---------- Tổng quan ---------- */
/* ---------- Báo cáo kinh doanh CSKH (chị Hoa 16/11, demo https://claude.ai/artifact/7Jq6SjNsBMLPjBgXSou8Zf) ----------
   Theo kỳ chọn ở trên cùng (PERIOD), so với kỳ liền trước cùng số ngày. Doanh thu thực = đơn giao thành công, không GMV, không ước.
   Giá vốn, ship tính như báo cáo Facebook (giá thành web × số lượng xuất, phí hãng của đơn đã gửi); giá vốn = doanh thu thực × (giá vốn / tiền hàng đơn gửi trong kỳ).
   Lương CSKH = lương nhân sự phòng CSKH trong Bảng lương, chia đều theo ngày; chỉ ai xem được lương (CEO, kế toán) mới thấy. Quảng cáo = 0.
   CEO / Lead CSKH: tab theo nhóm chỉ số. Sale CSKH: số của mình + bảng xếp hạng nhân viên (chị Hoa 16/11). */
const CSKD={tab:"kq",c:{}};
function csKdRe(pg){if(PAGE!==pg)return;if(pg==="cskh_cu")renderMain();else csRe()}
function csKdGet(f,t,pg){const k=f+"|"+t,c=CSKD.c[k];if(c&&(c.busy||Date.now()-c.at<600000))return c.data||null;
  CSKD.c[k]={busy:1,at:Date.now(),data:c&&c.data};
  csApi("/kd?from="+f+"&to="+t).then(r=>{CSKD.c[k]={at:Date.now(),data:r};csKdRe(pg)}).catch(e=>{CSKD.c[k]={at:Date.now(),data:{error:e.message}};csKdRe(pg)});
  return CSKD.c[k].data||null}
/* Giá vốn / tiền hàng và ship theo ngày gửi của đơn CSKH đã gửi (cần số Facebook: FBM). */
function csKdCost(K){if(!K.me.lead||!FBM.raw||!FBM.lines||!FBM.cost)return null;
  const R=FBM.raw,C=FBM.cost,by={},cfs={},ids=new Set(K.sent.map(o=>o.id));
  FBM.lines.forEach(l=>{if(ids.has(l.order_id))(by[l.order_id]=by[l.order_id]||[]).push(l)});
  const cfOf=ym=>cfs[ym]||(cfs[ym]=typeof ttMakeCostOf==="function"?ttMakeCostOf({ky:ym,mapRows:C.map,skus:D().skus||[],khoCost:C.kho,isPack:C.isPack,alias:C.alias}):null);
  let tien=0,gv=0,thieu=0;const ship={};
  K.sent.forEach(o=>{const x=R.o&&R.o[o.id];if(x){tien+=x[1];ship[o.day]=(ship[o.day]||0)+x[2]}const cf=cfOf(o.day.slice(0,7));if(cf)(by[o.id]||[]).forEach(l=>{const k=cf(l.sku,null,l.variant);if(k.u==null)thieu++;else gv+=k.u*(+l.qty||0)})});
  return {rate:tien?gv/tien:0,ship,thieu}}
/* Lương phòng CSKH chia theo ngày; null nếu người xem không được xem lương. */
function csKdLuong(days){if(typeof cpLgRows!=="function"||!(typeof cpLgCan==="function"&&cpLgCan()))return null;
  const day={},miss=[],byM={};let tam=false;days.forEach(k=>(byM[k.slice(0,7)]=byM[k.slice(0,7)]||[]).push(k));
  Object.entries(byM).forEach(([ym,ks])=>{const S=cpLgRows(ym);if(!S.ok){miss.push(ym);return}if(!S.chot)tam=true;
    const tong=S.rows.filter(r=>r.pb==="CSKH").reduce((a,r)=>a+r.tong,0),dim=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();ks.forEach(k=>day[k]=tong/dim)});
  return {day,miss,tam}}
function csKdDays(K,days,cost,lg,meId){const o={};days.forEach(k=>o[k]={dt:0,giao:0,gui:0,sGiao:0,hoan:0,dang:0,ship:0,gv:0,luong:0,goi:0,chot:0,sl:0});
  K.delivered.forEach(d=>{const r=o[d.day];if(!r||(meId&&d.by!==meId))return;r.dt+=d.total;r.giao++;d.items.forEach(i=>r.sl+=+i.q||0)});
  if(!meId)K.sent.forEach(s=>{const r=o[s.day];if(!r)return;r.gui++;if(s.st==="giao")r.sGiao++;else if(s.st==="hoan")r.hoan++;else r.dang++});
  K.calls.forEach(c=>{const r=o[c.day];if(!r||(meId&&c.by_id!==meId))return;r.goi+=c.goi;r.chot+=c.chot});
  days.forEach(k=>{const r=o[k];if(cost){r.ship=cost.ship[k]||0;r.gv=r.dt*cost.rate}if(lg)r.luong=lg.day[k]||0});return o}
/* Bảng theo nhân viên CSKH trong kỳ. */
function csKdPer(K){const m=new Map(),nm=id=>(K.staff.find(s=>s.id===id)||{}).name||"";
  const g=id=>{let r=m.get(id);if(!r){r={id,name:id?nm(id)||"(chưa rõ tên)":"Chưa rõ người chốt",dt:0,don:0,goi:0,chot:0,khach:0,qua:0};m.set(id,r)}return r};
  K.staff.forEach(s=>g(s.id));K.delivered.forEach(d=>{const r=g(d.by);r.dt+=d.total;r.don++});
  K.calls.forEach(c=>{const r=g(c.by_id);r.goi+=c.goi;r.chot+=c.chot});K.own.forEach(o=>{const r=g(o.owner_id);if(r.name==="(chưa rõ tên)"&&o.name)r.name=o.name;r.khach=o.n;r.qua=o.qua});
  return [...m.values()].filter(r=>r.id||r.dt).sort((a,b)=>b.dt-a.dt||b.don-a.don||a.name.localeCompare(b.name))}
function csKdProds(K){const m=new Map();K.delivered.forEach(d=>{const seen=new Set();d.items.forEach(i=>{const a=m.get(i.n)||{n:i.n,q:0,v:0,don:0};a.q+=+i.q||0;a.v+=+i.p||0;if(!seen.has(i.n)){a.don++;seen.add(i.n)}m.set(i.n,a)})});return [...m.values()].sort((a,b)=>b.v-a.v)}
const csKdCard=(t,sub,body)=>`<section class="pc-card"><div class="pc-h"><b>${t}</b>${sub?`<span>${sub}</span>`:""}</div>${body}</section>`;
const csKdTbl=(h,rows)=>`<div class="pc-tw"><table class="pc-t"><thead><tr>${h.map((x,i)=>`<th${i?' class="n"':""}>${x}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
const csKdTr=(cells,b)=>`<tr>${cells.map((c,i)=>`<td${i?' class="n"':""}>${b?"<b>"+c+"</b>":c}</td>`).join("")}</tr>`;
const csKdPct=(a,b)=>b?(a/b*100).toLocaleString("vi-VN",{maximumFractionDigits:1})+"%":"—";
const CSKD_IP={"money":"<rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/>","box":"<path d=\"M21 8 12 3 3 8v8l9 5 9-5z\"/><path d=\"M3 8l9 5 9-5M12 13v8\"/>","truck":"<path d=\"M1 4h14v11H1zM15 8h4l3 3v4h-7z\"/><circle cx=\"5.5\" cy=\"18\" r=\"2\"/><circle cx=\"18.5\" cy=\"18\" r=\"2\"/>","user":"<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4 4-6 8-6s8 2 8 6\"/>","users":"<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4a3.5 3.5 0 0 1 0 7M22 20c0-3-2-4.8-5-5.3\"/>","receipt":"<path d=\"M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z\"/><path d=\"M9 7h6M9 11h6M9 15h4\"/>","up":"<path d=\"m3 17 6-6 4 4 8-8\"/><path d=\"M14 7h7v7\"/>","pct":"<path d=\"M19 5 5 19\"/><circle cx=\"6.5\" cy=\"6.5\" r=\"2.5\"/><circle cx=\"17.5\" cy=\"17.5\" r=\"2.5\"/>","back":"<path d=\"M3 12a9 9 0 1 0 3-6.7L3 8\"/><path d=\"M3 3v5h5\"/>","send":"<path d=\"m22 2-7 20-4-9-9-4z\"/><path d=\"M22 2 11 13\"/>","check":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m8 12 3 3 5-6\"/>","tag":"<path d=\"M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z\"/><circle cx=\"7\" cy=\"7\" r=\"1.5\"/>","phone":"<path d=\"M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>","pause":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M10 15V9M14 15V9\"/>","bag":"<path d=\"M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z\"/><path d=\"M3 6h18M16 10a4 4 0 0 1-8 0\"/>"};
const CSKD_IR=[[/hoàn/i,"back","#e5383b"],[/quá hạn/i,"clock","#e5383b"],[/ngừng/i,"pause","#7a8190"],[/chốt/i,"check","#16a34a"],[/giao thành công/i,"check","#16a34a"],[/đang giao|vận chuyển/i,"truck","#0d9488"],[/gửi/i,"send","#1d6fe8"],[/giá vốn/i,"box","#f08c00"],[/lương/i,"user","#7c3aed"],[/chi phí/i,"receipt","#e5383b"],[/lãi|biên/i,"up","#16a34a"],[/tỷ lệ|%/i,"pct","#7c3aed"],[/giá trị|tb/i,"tag","#f08c00"],[/gọi/i,"phone","#1d6fe8"],[/khách/i,"users","#0d9488"],[/sản phẩm/i,"bag","#f08c00"],[/doanh thu/i,"money","#1d6fe8"]];
function csKdIco(h){return h.replace(/(<button type="button" class="pc-m[^"]*"[^>]*>)<span class="l">([^<]*)<[/]span>/g,(m,a,l)=>{const r=CSKD_IR.find(x=>x[0].test(l))||[0,"money","#1d6fe8"];return a+`<i class="cskd-ic" style="color:${r[2]};background:${r[2]}14"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CSKD_IP[r[1]]}</svg></i><span class="l">${l}</span>`})}
function csKdRank(rows,n,f){const mx=Math.max(1,...rows.map(f.v));
  return rows.length?rows.slice(0,n).map((r,i)=>`<div class="cskd-rk"><span class="no${i<3?" g"+(i+1):""}">${i+1}</span><span class="nm">${esc(f.n(r))}<small>${f.s(r)}</small></span><span class="v">${nf(f.v(r))}<small>${f.vs(r)}</small></span><div class="b"><i style="width:${(f.v(r)/mx*100).toFixed(1)}%"></i></div></div>`).join(""):`<p class="empty" style="padding:10px 14px">Kỳ này chưa có số.</p>`}
function csKdBars(R,n,nm,full,sub){if(!R.length)return `<p class="empty" style="padding:10px 14px">Kỳ này chưa có số.</p>`;const mx=Math.max(1,...R.map(r=>+r.v||0));return `<div class="cskd-bs">${R.slice(0,n).map((r,i)=>`<div class="cskd-br${i?"":" f"}"><span class="no">${i+1}</span><span class="l" title="${esc(full(r))}">${esc(nm(r))}</span><span class="t"><i style="width:${(r.v/mx*100).toFixed(1)}%"></i></span><span class="v">${nf(r.v)}<small>${sub(r)}</small></span></div>`).join("")}</div>`}
const csKdTopSp=(P,n)=>csKdCard("Top sản phẩm bán chạy","theo doanh thu thực",csKdBars(P,n,r=>r.n,r=>r.n,r=>nf(r.q)+" sp · "+nf(r.don)+" đơn"));
function csKdCombos(K){const m=new Map();K.delivered.forEach(d=>{const ns=[...new Set(d.items.map(i=>i.n).filter(Boolean))].sort();if(ns.length<2)return;const k=ns.join(" + "),a=m.get(k)||{n:k,ns,sp:ns.length,v:0,don:0};a.v+=d.items.reduce((x,i)=>x+(+i.p||0),0);a.don++;m.set(k,a)});return [...m.values()].sort((a,b)=>b.v-a.v||b.don-a.don)}
const csKdTopCb=(C,n)=>csKdCard("Top combo bán chạy","đơn có từ 2 sản phẩm trở lên, theo doanh thu thực",csKdBars(C,n,r=>r.ns.length>2?r.ns.slice(0,2).join(" + ")+" +"+(r.ns.length-2)+" món":r.n,r=>r.n,r=>nf(r.don)+" đơn"));
const csKdTopNv=per=>csKdCard("Xếp hạng nhân viên CSKH","theo doanh thu thực",csKdRank(per,20,{n:r=>r.name,s:r=>"tỷ lệ chốt "+csKdPct(r.chot,r.goi),v:r=>r.dt,vs:r=>nf(r.don)+" đơn"}));
function csKdCss(){if($("#cskdcss"))return;const s=document.createElement("style");s.id="cskdcss";s.textContent=`
.cskd-rk{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:8px 14px;border-bottom:1px solid #eef0f5;font-variant-numeric:tabular-nums}.cskd-rk:last-child{border-bottom:0}
.cskd-rk .no{width:22px;height:22px;border-radius:50%;background:#f1f3f8;color:#475066;font-size:12px;font-weight:700;display:grid;place-items:center}.cskd-rk .no.g1{background:#fef0c7;color:#93370d}.cskd-rk .no.g2{background:#eaecf0;color:#344054}.cskd-rk .no.g3{background:#fbe4d6;color:#8a3a12}
.cskd-rk .nm{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cskd-rk small{display:block;font-weight:400;color:var(--muted);font-size:11.5px}.cskd-rk .v{text-align:right;font-weight:700}
.cskd-rk .b{grid-column:2/-1;height:6px;background:#eef0f5;border-radius:99px;overflow:hidden}.cskd-rk .b i{display:block;height:100%;border-radius:99px;background:#2457c5}
.cskd-sbar{display:flex;height:22px;border-radius:6px;overflow:hidden;margin:10px 14px 4px;font-size:11.5px;color:#fff;font-weight:600}.cskd-sbar div{display:flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden}
.cskd-g{display:grid;gap:10px;margin-top:10px}.cskd-s .pc-row:not(.one){grid-template-columns:repeat(2,minmax(0,1fr))}.cskd-s .pc-row>.pc-card:last-child:not(:first-child){max-height:430px;overflow:auto}.cskd-bs{padding:8px 16px 10px;max-height:290px;overflow:auto}.cskd-br{display:grid;grid-template-columns:24px minmax(0,48%) 1fr 92px;gap:10px;align-items:center;height:54px;font-variant-numeric:tabular-nums}.cskd-br .no{width:22px;height:22px;border-radius:50%;background:#f1f3f8;color:#475066;font-size:12px;font-weight:700;display:grid;place-items:center}.cskd-br .l{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cskd-br .t{height:18px;background:#f5f7fa;border-radius:4px;overflow:hidden}.cskd-br .t i{display:block;height:100%;background:#8db4f5;border-radius:4px}.cskd-br.f .t i{background:#1d6fe8}.cskd-br .v{text-align:right;font-weight:600}.cskd-br .v small{display:block;font-weight:400;color:#7a8190;font-size:11.5px}@media(max-width:600px){.cskd-bs{max-height:280px}.cskd-br{grid-template-columns:24px minmax(0,1fr) 84px;row-gap:5px;height:auto;padding:7px 0}.cskd-br .no{grid-row:1/3}.cskd-br .l{grid-column:2;grid-row:1}.cskd-br .t{grid-column:2;grid-row:2;height:8px}.cskd-br .v{grid-column:3;grid-row:1/3}}.cs-bar .cs-ity{margin-left:auto}@media(max-width:900px){.cskd-s .pc-row:not(.one){grid-template-columns:1fr}}.cskd-s .pc-m{flex:1 1 0;min-width:92px}.cskd-s .pc-m .l{max-width:100%;overflow:hidden;text-overflow:ellipsis}.cskd-note{color:var(--muted);font-size:12px;margin:0;padding:8px 14px 10px}`;document.head.appendChild(s)}
/* Trả HTML của báo cáo (đã gồm tab, dải chỉ số, thẻ chi tiết). pg: trang đang mở, để tải xong vẽ lại đúng trang. */
function csKdHtml(pg){csKdCss();
  const today=csToday(),from=PERIOD.from,to=PERIOD.to>today?today:PERIOD.to;
  if(to<from)return csKdCard("Kỳ chưa bắt đầu","",`<p class="cskd-note">Chọn kỳ đến hôm nay ở thanh trên cùng.</p>`);
  const days=fbdRange(from,to),len=days.length,pf=iso(addD(pdate(from),-len)),pt=iso(addD(pdate(from),-1)),pdays=fbdRange(pf,pt);
  const K=csKdGet(from,to,pg),KP=csKdGet(pf,pt,pg);
  if(!K||!KP)return `<section class="pc-card"><p class="cskd-note">Đang tải…</p></section>`;
  if(K.error||KP.error)return `<section class="pc-card"><p class="cskd-note">${esc(K.error||KP.error)}</p></section>`;
  const lead=K.me.lead;
  if(lead&&typeof fbmLoad==="function"&&!FBM.raw&&!FBM.busy&&!CSK.fbmAsk){CSK.fbmAsk=1;fbmLoad().then(()=>{CSK.fbmAsk=0;if(FBM.raw)csKdRe(pg)})}
  const cost=csKdCost(K),pcost=csKdCost(KP),lg=lead?csKdLuong(days):null,plg=lead?csKdLuong(pdays):null,meId=lead?"":K.me.id;
  const A=csKdDays(K,days,cost,lg,meId),B=csKdDays(KP,pdays,pcost,plg,meId),R=k=>A[k]||B[k]||{},f=fn=>k=>fn(R(k)||{});
  const S=ks=>{const o={};ks.forEach(k=>{const r=(A[k]||B[k]);for(const x in r)o[x]=(o[x]||0)+r[x]});return o},T=S(days),TP=S(pdays);
  const per=csKdPer(K),last=days[days.length-1],only=v=>k=>k===last?v:0;
  /* ---------- sale CSKH: số của mình ---------- */
  if(!lead){const me=per.find(r=>r.id===K.me.id)||{khach:0,qua:0};
    const defs=[{l:"Doanh thu của tôi",t:"m",n:f(r=>r.dt)},{l:"Đơn giao thành công",t:"n",n:f(r=>r.giao)},{l:"Cuộc gọi",t:"n",n:f(r=>r.goi)},{l:"Tỷ lệ chốt sau gọi",t:"p",n:f(r=>r.chot),d:f(r=>r.goi)},{l:"Khách đang chăm",t:"n",n:only(me.khach)},{l:"Quá hạn gọi",t:"n",rev:true,n:only(me.qua),warn:v=>v>0}];
    const T2=CSK.today&&CSK.today.rows?CSK.today.rows.filter(r=>["qua","nay","moi"].includes(r.state)):null;
    return `<div class="cskd-s">${fbdMetPanel("cskd_me",defs,days,pdays,"",null,true)}</div>`+`<div class="cskd-g">${csKdTopNv(per)}
      ${csKdCard("Việc gọi hôm nay",T2?nf(T2.length)+" khách cần gọi":"",T2?(T2.length?T2.slice(0,8).map(csTask).join("")+(T2.length>8?`<p class="cskd-note"><button class="lnk" data-csgo="cs_today">Xem đủ ${nf(T2.length)} khách →</button></p>`:""):`<p class="cskd-note">Hôm nay không còn khách nào cần gọi.</p>`):`<p class="cskd-note">Đang tải…</p>`)}</div>`}
  /* ---------- CEO / Lead CSKH: tab nhóm chỉ số ---------- */
  const hasC=!!cost,hasL=!!lg,cp=r=>r.gv+r.ship+(hasL?r.luong:0),lai=r=>r.dt-cp(r);
  const tabs=[["kq","Kết quả kinh doanh"],["don","Đơn hàng"],["kh","Khách & chăm sóc"],["sp","Sản phẩm"],["ns","Nhân sự"]];
  const tab=tabs.some(x=>x[0]===CSKD.tab)?CSKD.tab:"kq";
  const nav=`<nav class="fbd-tabs">${tabs.map(([k,t])=>`<button type="button" data-cskdtab="${k}" class="${tab===k?"on":""}">${t}</button>`).join("")}</nav>`;
  let defs,det="";
  if(tab==="kq"){
    defs=[{l:"Doanh thu thực",t:"m",n:f(r=>r.dt)}].concat(hasC?[{l:"Giá vốn",t:"m",rev:true,n:f(r=>r.gv)},{l:"Chi phí vận chuyển",t:"m",rev:true,n:f(r=>r.ship)}]:[]).concat(hasL?[{l:"Lương CSKH",t:"m",rev:true,n:f(r=>r.luong)}]:[])
      .concat(hasC?[{l:"Tổng chi phí",t:"m",rev:true,n:f(cp)},{l:"Lãi đóng góp",t:"m",n:f(lai)},{l:"Biên lãi đóng góp",t:"p",n:f(lai),d:f(r=>r.dt)}]:[]);
    const tot=cp(T),items=[["Giá vốn hàng bán",T.gv,"#6941c6"],["Chi phí vận chuyển",T.ship,"#175cd3"]].concat(hasL?[["Lương CSKH",T.luong,"#0e9384"]]:[]).concat([["Quảng cáo",0,"#e7357b"]]);
    const dl=(a,b,rev)=>b?fbdDelta(a,b,rev):"";
    const costCard=hasC?csKdCard("Cơ cấu chi phí","trên doanh thu thực "+nf(T.dt),`${tot?`<div class="cskd-sbar">${items.filter(x=>x[1]>0).map(([n,v,c])=>`<div style="width:${(v/tot*100).toFixed(2)}%;background:${c}">${v/tot>=.12?n+" "+csKdPct(v,T.dt):""}</div>`).join("")}</div>`:""}`+
      csKdTbl(["Khoản chi phí","Số tiền","% chi phí","% doanh thu"],items.map(([n,v,c])=>csKdTr([`<span class="pc-dot" style="background:${c}"></span>${n}`,nf(v),csKdPct(v,tot),csKdPct(v,T.dt)])).concat(hasL?[]:[csKdTr(['<span class="pc-dot" style="background:#d0d5dd"></span>Lương CSKH','<span class="hint">chỉ CEO, kế toán xem</span>',"",""])]).concat([csKdTr(["Tổng chi phí",nf(tot),tot?"100%":"—",csKdPct(tot,T.dt)],1)]))+
      `<p class="cskd-note">${cost.thieu?nf(cost.thieu)+" dòng sản phẩm chưa có giá thành, chưa vào giá vốn. ":""}${hasL?(lg.miss.length?"Chưa có bảng lương tháng "+lg.miss.map(x=>+x.slice(5)).join(", ")+". ":"")+(lg.tam?"Lương tháng chưa chốt là số tạm tính. ":"")+"Lương CSKH = lương nhân sự phòng CSKH trong Bảng lương, chia theo số ngày của kỳ.":""}</p>`):csKdCard("Cơ cấu chi phí","",`<p class="cskd-note">Đang tính giá vốn, phí vận chuyển từ số Facebook…</p>`);
    const plCard=csKdCard("Doanh thu, giá vốn, lãi lỗ","so với "+fbdVN2(pf)+" – "+fbdVN2(pt),csKdTbl(["","Kỳ này","Kỳ trước","Chênh"],[csKdTr(["Doanh thu thực",nf(T.dt),nf(TP.dt),dl(T.dt,TP.dt)])].concat(hasC?[csKdTr(["− Giá vốn",nf(T.gv),nf(TP.gv),dl(T.gv,TP.gv,1)]),csKdTr(["− Vận chuyển",nf(T.ship),nf(TP.ship),dl(T.ship,TP.ship,1)])]:[])
      .concat(hasL?[csKdTr(["− Lương CSKH",nf(T.luong),nf(TP.luong),dl(T.luong,TP.luong,1)])]:[]).concat([csKdTr(["− Quảng cáo","0","0",""])]).concat(hasC?[csKdTr(["= Lãi đóng góp"+(hasL?"":" (chưa trừ lương)"),nf(lai(T)),nf(lai(TP)),dl(lai(T),lai(TP))],1)]:[]))+
      `<p class="cskd-note">Doanh thu thực là đơn giao thành công, không GMV, không ước. Đơn CSKH là đơn Facebook nguồn "CSKH" trên Poscake hoặc tạo từ web CSKH, không tính vào báo cáo Facebook Ads.</p>`);
    det=`<div class="pc-2">${costCard}${plCard}</div><div class="pc-2">${csKdTopSp(csKdProds(K),10)}${csKdTopCb(csKdCombos(K),10)}</div>`}
  else if(tab==="don"){
    defs=[{l:"Đơn gửi đi",t:"n",n:f(r=>r.gui)},{l:"Đơn giao thành công",t:"n",n:f(r=>r.giao)},{l:"Đơn đang giao",t:"n",n:f(r=>r.dang)},{l:"Đơn hoàn",t:"n",rev:true,n:f(r=>r.hoan)},{l:"Tỷ lệ giao thành công",t:"p",n:f(r=>r.sGiao),d:f(r=>r.gui)},{l:"Tỷ lệ hoàn",t:"p",rev:true,n:f(r=>r.hoan),d:f(r=>r.gui)},{l:"Giá trị TB / đơn",t:"d",n:f(r=>r.dt),d:f(r=>r.giao)}];
    det=csKdCard("Đơn gửi đi trong kỳ theo tình trạng","tính trên đơn gửi hàng trong kỳ",csKdTbl(["Tình trạng","Số đơn","Tỷ lệ"],[["Giao thành công",T.sGiao],["Đang giao",T.dang],["Hoàn",T.hoan]].map(([n,v])=>csKdTr([n,nf(v),csKdPct(v,T.gui)])).concat([csKdTr(["Tổng đơn gửi",nf(T.gui),T.gui?"100%":"—"],1)]))+`<p class="cskd-note">Tỷ lệ hoàn tính riêng với hủy. Đơn đang giao chưa tính vào doanh thu thực.</p>`)}
  else if(tab==="kh"){
    defs=[{l:"Cuộc gọi",t:"n",n:f(r=>r.goi)},{l:"Cuộc chốt đơn",t:"n",n:f(r=>r.chot)},{l:"Tỷ lệ chốt sau gọi",t:"p",n:f(r=>r.chot),d:f(r=>r.goi)},{l:"Khách được gọi",t:"n",n:only(K.cared)},{l:"Khách quá hạn gọi",t:"n",rev:true,n:only(K.own.reduce((a,o)=>a+o.qua,0)),warn:v=>v>0},{l:"Khách ngừng chăm",t:"n",rev:true,n:only(K.stopped)}];
    const nG=K.results.reduce((a,r)=>a+r.n,0);
    det=`<div class="pc-2">${csKdCard("Kết quả cuộc gọi","",K.results.length?csKdTbl(["Kết quả","Cuộc","Tỷ lệ"],K.results.map(r=>csKdTr([esc(r.result||"Khác"),nf(r.n),csKdPct(r.n,nG)]))):`<p class="cskd-note">Kỳ này chưa có cuộc gọi nào được ghi.</p>`)}
      ${csKdCard("Khách theo hạng","khách có đơn giao thành công trong kỳ",csKdTbl(["Hạng","Khách","Doanh thu thực","TB / khách"],K.tiers.map(t=>csKdTr([esc(t.n),nf(t.khach),nf(t.dt),t.khach?nf(Math.round(t.dt/t.khach)):"—"]))))}</div>`}
  else if(tab==="sp"){
    defs=[{l:"Doanh thu thực",t:"m",n:f(r=>r.dt)},{l:"Đơn giao thành công",t:"n",n:f(r=>r.giao)},{l:"Sản phẩm bán ra",t:"n",n:f(r=>r.sl)}];
    const P=csKdProds(K);
    det=csKdCard("Sản phẩm bán trong kỳ","theo doanh thu thực",P.length?csKdTbl(["Sản phẩm","Số lượng","Đơn","Doanh thu thực","% doanh thu"],P.map(p=>csKdTr([esc(p.n),nf(p.q),nf(p.don),nf(p.v),csKdPct(p.v,T.dt)]))):`<p class="cskd-note">Kỳ này chưa có đơn CSKH giao thành công.</p>`)}
  else{
    defs=[{l:"Doanh thu thực",t:"m",n:f(r=>r.dt)},{l:"Cuộc gọi",t:"n",n:f(r=>r.goi)},{l:"Tỷ lệ chốt sau gọi",t:"p",n:f(r=>r.chot),d:f(r=>r.goi)}];
    det=`<div class="pc-2">${csKdTopNv(per)}${csKdCard("Chi tiết nhân viên CSKH","",csKdTbl(["Nhân viên","Doanh thu thực","Đơn","Khách đang chăm","Cuộc gọi","Tỷ lệ chốt","Quá hạn gọi"],per.map(r=>csKdTr([esc(r.name),nf(r.dt),nf(r.don),nf(r.khach),nf(r.goi),csKdPct(r.chot,r.goi),r.qua>4?`<b style="color:#b42318">${nf(r.qua)}</b>`:nf(r.qua)]))))}</div>`}
  FBD_LW=tab==="kq"?900:1500;const mp=fbdMetPanel("cskd_"+tab,defs,days,pdays,"",tab==="kq"?csKdTopNv(per):null);FBD_LW=900;
  return nav+`<div class="cskd-s">${mp}</div>`+`<div class="cskd-g">${det}</div>`}
function csKdBind(m){m.querySelectorAll("[data-cskdtab]").forEach(b=>b.onclick=()=>{CSKD.tab=b.dataset.cskdtab;renderMain()});if(typeof fbdBindMet==="function")fbdBindMet(m);csBind2(m)}

function pCsTq(m){
  if(CSK.me&&!csLead()&&!CSK.today)csLoad("today","/today");
  csFrame(m,"Tổng quan CSKH",(csLead()?"Kết quả kinh doanh CSKH":"Của tôi")+" · "+pLabel(),()=>csKdIco(csKdHtml(PAGE)));
  if(CSK.me)csKdBind(m);
}

/* ---------- Việc hôm nay ---------- */
function pCsToday(m){
  const lead=csLead(),F=CSK.tdf||(CSK.tdf={q:"",owner:"",days:"",orders:"",tier:""});
  if(CSK.me)csTodayFresh(lead);
  csFrame(m,"Việc hôm nay",csFd(csToday()),()=>{
    const T=CSK.today;if(!T)return `<section class="card"><p class="hint">Đang tải…</p></section>`;if(T.error)return `<section class="card"><p>${esc(T.error)}</p></section>`;
    const td=csToday(),q=csFold(F.q||""),qd=(F.q||"").replace(/\D/g,"");
    const ok=c=>(!lead||!F.owner||c.owner_id===F.owner)&&(!F.tier||c.tier===F.tier)&&csDaysOk(c,F.days,td)&&csOrdOk(c,F.orders)
      &&(!q||(qd.length>=3?String(c.phone).includes(qd):csFold((c.name||"")+" "+(c.addr_province||"")+" "+(c.addr_district||"")).includes(q)));
    const C=(T.called||[]).filter(ok),R=T.rows.filter(ok).filter(r=>!C.some(x=>x.phone===r.phone)),g=k=>R.filter(r=>r.state===k),sn=R.filter(r=>r.bday);
    const need=R.filter(r=>["qua","nay","moi"].includes(r.state)),f=CSK.tf||"all";
    const tabs=[["all","Cần gọi",need.length],["qua","Quá hạn",g("qua").length],["nay","Hẹn hôm nay",g("nay").length],["moi","Khách mới",g("moi").length],["ky","Đến kỳ mua lại",g("ky").length],["sn","Sinh nhật",sn.length],["da","✓ Đã gọi",C.length]];
    const show=f==="all"?need.concat(C):f==="sn"?sn:f==="da"?C:g(f);
    return `<div class="cs-st">${tabs.map(([k,t,n])=>`<button data-cstf="${k}" class="${f===k?"on":""}${k==="qua"&&n?" red":""}">${t} <em>${nf(n)}</em></button>`).join("")}<span class="cs-sp"></span><span class="hint">Đã gọi <b>${nf(C.length)}</b> · chốt <b style="color:#137a4b">${nf(C.filter(c=>c.last_result==="Đã chốt đơn").length)}</b>${T.more?` · còn ${nf(T.more)} khách chưa tải`:""}</span></div>
    ${csTodayTbl(show,f==="da"?"Hôm nay chưa gọi khách nào.":"Không còn khách nào trong mục này. Khách đã hẹn ngày khác sẽ tự quay lại đúng ngày.")}`},
    {search:`<div class="cs-s"><input id="cstq" placeholder="Tìm: tên, SĐT, tỉnh" value="${esc(F.q)}" autocomplete="off"></div>`,extra:csFilters(F,lead,false)});
  m.querySelectorAll("[data-cstf]").forEach(b=>b.onclick=()=>{CSK.tf=b.dataset.cstf;CSK.tpage=1;renderMain()});
  m.querySelectorAll("[data-cspg]").forEach(b=>b.onclick=()=>{CSK.tpage=+b.dataset.cspg;renderMain()});
  const sz=m.querySelector("#cspgs");if(sz)sz.onchange=()=>{try{localStorage.setItem("cs_size",sz.value)}catch(e){}CSK.tpage=1;renderMain()};
  let t=0;const qi=m.querySelector("#cstq");if(qi)qi.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{F.q=qi.value.trim();CSK.tpage=1;renderMain();const x=document.querySelector("#cstq");if(x){x.focus();x.setSelectionRange(x.value.length,x.value.length)}},300)};
  [["#csfo","owner"],["#csfd","days"],["#csfc","orders"],["#csft","tier"]].forEach(([k,v])=>{const e=m.querySelector(k);if(e)e.onchange=()=>{F[v]=e.value;CSK.tpage=1;renderMain()}});
  csFit(m);
}
/* Bảng cuộn bên trong, kéo dài vừa tới đáy màn hình (chị Hoa 17/11: còn hở một khoảng). */
/* Đo sau khi trang vẽ xong (thanh tab mục chèn sau, trang giữ vị trí cuộn cũ): tính vị trí bảng theo cả trang chứ không theo chỗ đang cuộn, rồi bù cho trang vừa khít màn hình, không hở, không phải cuộn cả trang. */
function csFit(m){setTimeout(()=>{const t=m.querySelector(".cs-cmp .tbl"),f=m.querySelector(".cs-pgf"),ih=window.innerHeight,se=document.scrollingElement;if(!t||!t.isConnected||ih<300)return;const top=t.getBoundingClientRect().top+window.scrollY;let h=Math.max(260,ih-top-(f?f.offsetHeight:0)-16);t.style.maxHeight=h+"px";const d=ih-se.scrollHeight;if(d&&Math.abs(d)<200&&t.scrollHeight>h){t.style.maxHeight=Math.max(260,h+d)+"px"}},0)}
window.addEventListener("resize",()=>{if(PAGE==="cs_today"||PAGE==="cs_kh"){const m=document.querySelector("#main");if(m)csFit(m)}});
/* Bộ lọc dùng chung Việc hôm nay / Khách hàng: CSKH (Lead, CEO), bao lâu chưa mua, số lần mua, hạng. */
function csFilters(F,lead,kh){return (lead?`<select id="csfo" class="cs-own">${opt([["","CSKH: Tất cả"]].concat(kh?[["_none","Chưa chia"]]:[]).concat((CSK.me&&CSK.me.staff||[]).map(x=>[x.id,x.name])),F.owner)}</select>`:"")+
  `<select id="csfd">${opt([["","Bao lâu chưa mua"],["lt5","Dưới 5 ngày"],["5-7","5 – 7 ngày"],["8-15","8 – 15 ngày"],["16-30","16 – 30 ngày"],["gt30","Trên 30 ngày"]],F.days||"")}</select><select id="csfc">${opt([["","Số lần mua"],["1","Mua 1 lần"],["2","Mua 2 lần"],["3","Mua 3 lần"],["4","Mua 4 lần"],["5","Mua 5 lần"],["6","Trên 5 lần"],["0","Chưa mua"]],F.orders||"")}</select><select id="csft">${opt([["","Hạng"]].concat(((CSK.me&&CSK.me.settings.tiers)||[]).map(t=>[t.n,t.n])).concat([["Thường","Thường"]]),F.tier||"")}</select>`}
/* Việc hôm nay tự tải lại: dữ liệu cũ hơn 1 phút thì lấy lại ngầm, vẫn hiện bảng cũ trong lúc chờ (chị Hoa 17/11: trang báo đã gọi 9 trong khi Huyền đã gọi 22, vì trang mở từ trưa không tải lại). */
function csTodayFresh(lead){if(CSK.todayBusy)return;if(CSK.today&&Date.now()-(CSK.todayAt||0)<60000)return;CSK.todayBusy=1;CSK.todayAt=Date.now();csApi("/today"+(lead?"?all=1":"")).then(r=>{CSK.today=r;CSK.todayAt=Date.now()}).catch(e=>{if(!CSK.today)CSK.today={error:e.message}}).finally(()=>{CSK.todayBusy=0;csRe()})}
setInterval(()=>{if(PAGE==="cs_today"&&CSK.me&&document.visibilityState==="visible")csTodayFresh(csLead())},30000);
function csDaysOk(c,k,td){if(!k)return true;if(!c.last_order_day)return false;const d=csDiff(td,c.last_order_day);return k==="lt5"?d<5:k==="5-7"?d>=5&&d<=7:k==="8-15"?d>=8&&d<=15:k==="16-30"?d>=16&&d<=30:d>30}
function csOrdOk(c,k){if(!k)return true;const n=+c.order_count||0;return k==="6"?n>5:n===+k}
/* Bảng việc hôm nay: cùng cột với trang Khách hàng; khách đã gọi hôm nay tô xanh, nằm cuối. */
function csTodayTbl(rows,empty){const td=csToday(),lead=csLead()&&!(CSK.tdf&&CSK.tdf.owner),sz=csSize(),n=Math.max(1,Math.ceil(rows.length/sz)),p=Math.min(Math.max(1,CSK.tpage||1),n),pg=rows.slice((p-1)*sz,p*sz);
  const viec=c=>c.last_call===td?`<span class="cs-ok" title="${esc(c.last_result||"")}">✓ Đã gọi</span> <span class="hint">${esc(c.last_result||"")}${c.next_call?" · hẹn "+csFd(c.next_call):""}</span>`:
    csStP(c.state)+(c.state==="qua"?` <span class="hint">trễ ${csDiff(td,c.next_call)} ngày</span>`:c.bday?" "+pill("🎂 "+c.birthday,"vio"):"");
  return `<section class="card flush cs-cmp">${rows.length?tbl(["Khách","SĐT","Địa chỉ","Việc","Hạng","Số đơn","Tổng mua","Mua gần nhất"].concat(lead?["CSKH"]:[]).concat([""]),pg.map(c=>`<tr class="clk${c.last_call===td?" cs-done":""}" data-csquick="${c.phone}" title="💡 ${esc(csGoiY(c))}"><td class="cnm"><b>${esc(c.name||"(chưa có tên)")}</b></td><td class="cph">${esc(csPh(c.phone))}</td><td class="cad" title="${esc(csAddr(c))}">${esc(csAddr(c))||"—"}</td><td>${viec(c)}</td><td>${csTier(c)}</td><td class="n">${nf(c.order_count)}</td><td class="n">${nf(c.total_spent)}</td><td class="csr" title="${esc(c.last_product||"")}">${c.last_order_day?csFd(c.last_order_day):"—"}${c.last_product?" · "+esc(c.last_product):""}</td>${lead?`<td class="cow">${esc(c.owner_name||"—")}</td>`:""}<td class="cac" style="text-align:right"><button class="cs-ib" data-csnewdon="${c.phone}" title="Tạo đơn">＋</button><button class="cs-ib pri" data-cslog="${c.phone}" title="Ghi cuộc gọi"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button></td></tr>`),"cs-cmpt")+csPager({total:rows.length,page:p,size:sz}):`<p class="hint pad">${empty}</p>`}</section>`}
function csTask(c,done){const col=done?"#2f9e6b":{qua:"#c0352b",nay:"#a15c00",moi:"#1d5fd1",ky:"#7253e0",cho:"#2f9e6b"}[c.state]||"#999";
  const sub=c.state==="qua"?`Hẹn ${csFd(c.next_call)}, trễ ${csDiff(csToday(),c.next_call)} ngày`:c.state==="nay"?"Hẹn gọi hôm nay":c.last_order_day?`Đơn gần nhất giao ${csFd(c.last_order_day)}`:"";
  if(done)return `<div class="cs-task done"><span class="sb" style="background:${col}"></span><div class="bd"><div class="acts" style="gap:6px;margin:0"><span class="cs-ok">✓ Đã gọi</span><b>${esc(c.name||"(chưa có tên)")}</b>${csTier(c)}${csLead()&&CSK.allToday?pill(c.owner_name||"","gry"):""}</div>${csContact(c)}<div class="hint">Kết quả: ${esc(c.last_result||"")}${c.next_call?" · hẹn gọi lại "+csFd(c.next_call):""}</div></div><div class="ac"><button class="btn sm" data-csnewdon="${c.phone}">Tạo đơn</button><button class="btn sm" data-csopen="${c.phone}">Hồ sơ</button></div></div>`;
  return `<div class="cs-task"><span class="sb" style="background:${col}"></span><div class="bd">
   <div class="acts" style="gap:6px;margin:0"><b>${esc(c.name||"(chưa có tên)")}</b>${csTier(c)}${csStP(c.state)}${c.bday?pill("🎂 "+c.birthday,"vio"):""}${csLead()&&CSK.allToday?pill(c.owner_name||"","gry"):""}</div>
   ${csContact(c)}<div class="hint">${sub}${c.order_count?` · ${c.order_count} đơn`:""}${c.last_result?` · lần trước: ${esc(c.last_result)}`:""}</div>
   <div class="gy">💡 ${esc(csGoiY(c))}</div></div>
   <div class="ac"><button class="btn sm pri" data-cslog="${c.phone}">📝 Ghi cuộc gọi</button><button class="btn sm" data-csnewdon="${c.phone}">Tạo đơn</button><button class="btn sm" data-csopen="${c.phone}">Hồ sơ</button></div></div>`}

/* ---------- Khách hàng ---------- */
function pCsKh(m){
  const F=CSK.lf,key=JSON.stringify(F)+csSize();
  if(CSK.me&&(!CSK.list||CSK.list.key!==key)&&!CSK.list_busy){CSK.list_busy=1;const q=new URLSearchParams({q:F.q,tier:F.tier,state:F.state,owner:F.owner,orders:F.orders||"",days:F.days||"",goi:F.goi||"",page:F.page||1,size:csSize()});
    csApi("/list?"+q).then(r=>{CSK.list={...r,key};CSK.list_busy=0;csRe()}).catch(e=>{CSK.list={error:e.message,key};CSK.list_busy=0;csRe()})}
  csFrame(m,"Khách hàng",csLead()?"Toàn bộ khách lẻ Facebook":"Khách được chia cho tôi",()=>{
    const L=CSK.list,lead=csLead(),staff=(CSK.me.staff||[]);
    if(!L||L.key!==key)return `<section class="card"><p class="hint">Đang tải…</p></section>`;if(L.error)return `<section class="card"><p>${esc(L.error)}</p></section>`;
    const td=csToday(),T=L.today||{goi:0,chot:0},who=!lead?"Hôm nay bạn đã gọi":F.owner&&F.owner!=="_none"?"Hôm nay "+((staff.find(x=>x.id===F.owner)||{}).name||"")+" đã gọi":"Hôm nay cả nhóm đã gọi";
    L.stat=`${esc(who)} <b>${nf(T.goi)}</b> khách · chốt <b style="color:#137a4b">${nf(T.chot)}</b>`;
    return `<section class="card flush cs-cmp">${L.rows.length?tbl(["Khách","SĐT","Địa chỉ","Hạng","Số đơn","Tổng mua","Gọi gần nhất","Gọi lần sau"].concat(lead?["CSKH"]:[]).concat([""]),L.rows.map(c=>`<tr class="clk${c.last_call===td?" cs-done":""}" data-csquick="${c.phone}"><td class="cnm" title="${esc(c.name)}"><b>${esc(c.name||"(chưa có tên)")}</b></td><td class="cph">${esc(csPh(c.phone))}</td><td class="cad" title="${esc(csAddr(c))}">${esc(csAddr(c))||"—"}</td><td>${csTier(c)}</td><td class="n">${nf(c.order_count)}</td><td class="n">${nf(c.total_spent)}</td><td title="${esc(c.last_result||"")}">${c.last_call?csFd(c.last_call)+(c.last_result?` <span class="hint">${esc(c.last_result)}</span>`:""):"—"}</td><td>${c.last_call===td?`<span class="cs-ok" title="${esc(c.last_result||"")}">✓ Đã gọi</span> `:""}${c.next_call?pill(csFd(c.next_call),CS_ST[c.state]?CS_ST[c.state][1]:"gry"):csStP(c.state)}</td>${lead?`<td class="cow">${esc(c.owner_name||"—")}</td>`:""}<td class="cac" style="text-align:right"><button class="cs-ib" data-csnewdon="${c.phone}" title="Tạo đơn">＋</button><button class="cs-ib pri" data-cslog="${c.phone}" title="Ghi cuộc gọi"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button></td></tr>`),"cs-cmpt"):`<p class="hint pad">${F.q||F.tier||F.state||F.orders||F.days||F.goi||F.owner?"Không có khách khớp bộ lọc.":lead?"Chưa có khách. Máy chủ đang kéo khách từ Poscake, xem tiến độ ở Cài đặt.":"Lead Sale chưa chia khách cho bạn."}</p>`}${csPager(L)}</section>`},{search:`<div class="cs-s"><input id="cslq" placeholder="Tìm: tên, SĐT, tỉnh" value="${esc(F.q)}" autocomplete="off"></div>`,
    extra:`${csFilters(F,csLead(),true)}<select id="cslg">${opt([["","Gọi hôm nay"],["da","Đã gọi hôm nay"],["chua","Chưa gọi hôm nay"]],F.goi||"")}</select><select id="csls">${opt([["","Trạng thái"],["qua","Quá hạn"],["nay","Hôm nay gọi"],["moi","Khách mới"],["ky","Đến kỳ mua lại"],["cho","Chưa tới hạn"],["ngung","Ngừng chăm sóc"]],F.state)}</select>`});
  let t=0;const q=m.querySelector("#cslq");if(q){q.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{F.q=q.value.trim();F.page=1;renderMain();const x=document.querySelector("#cslq");if(x){x.focus();x.setSelectionRange(x.value.length,x.value.length)}},400)}}
  [["#csfd","days"],["#csfc","orders"],["#cslg","goi"],["#csft","tier"],["#csls","state"],["#csfo","owner"]].forEach(([s,k])=>{const e=m.querySelector(s);if(e)e.onchange=()=>{F[k]=e.value;F.page=1;renderMain()}});
  m.querySelectorAll("[data-csgoi]").forEach(b=>b.onclick=()=>{F.goi=b.dataset.csgoi;F.page=1;renderMain()});
  m.querySelectorAll("[data-cspg]").forEach(b=>b.onclick=()=>{F.page=+b.dataset.cspg;renderMain();const mm=$("#main");if(mm)mm.scrollTop=0;window.scrollTo(0,0)});
  const sz=m.querySelector("#cspgs");if(sz)sz.onchange=()=>{try{localStorage.setItem("cs_size",sz.value)}catch(e){}F.page=1;renderMain()};
  csFit(m);
}
/* Chân trang danh sách khách, luôn hiện ở đáy màn hình (chị Hoa 17/11, kiểu Poscake): 20 / 50 / 100 khách mỗi trang. */
function csSize(){let v=50;try{v=+localStorage.getItem("cs_size")||50}catch(e){}return [20,50,100].includes(v)?v:50}
function csPager(L){const sz=L.size||50,n=Math.max(1,Math.ceil((L.total||0)/sz)),p=Math.min(L.page||1,n),from=L.total?(p-1)*sz+1:0,to=Math.min(L.total||0,p*sz);
  const nums=[...new Set([1,p-2,p-1,p,p+1,p+2,n])].filter(x=>x>=1&&x<=n).sort((a,b)=>a-b);let prev=0;
  const btns=nums.map(x=>{const gap=x-prev>1?'<span class="hint">…</span>':"";prev=x;return gap+'<button data-cspg="'+x+'" class="'+(x===p?"on":"")+'">'+x+'</button>'}).join("");
  return '<div class="cs-pgf">'+(L.stat?'<span class="hint">'+L.stat+'</span>':'')+'<span class="tt">'+nf(from)+'–'+nf(to)+' / <b>'+nf(L.total||0)+'</b> khách</span><button data-cspg="'+(p-1)+'" '+(p<=1?"disabled":"")+'>‹</button>'+btns+'<button data-cspg="'+(p+1)+'" '+(p>=n?"disabled":"")+'>›</button><select id="cspgs">'+opt([["20","20 / trang"],["50","50 / trang"],["100","100 / trang"]],String(sz))+'</select></div>'}

/* ---------- Hồ sơ ---------- */
const csTagsOf=c=>String(c.tags||"").split("|").filter(Boolean);
const CS_TRAITS0=["Có con nhỏ","Có người già","Dễ tính","Khó tính","Cả nể","Hay hỏi kỹ","Nhạy cảm về giá","Thích quà tặng","Mua làm quà","Chỉ nhắn Zalo","Ngại nghe điện thoại","Khách quen"];
const csItems=o=>{try{return JSON.parse(o.items)}catch(e){return []}};
function csLogsHtml(L,empty){return L.length?`<div class="cs-tl">${L.map(g=>`<div class="${g.result==="Đã chốt đơn"?"buy":["Không nghe máy","Hẹn gọi lại","Sai số / thuê bao"].includes(g.result)?"no":"ok"}"><div><b>${csFd(g.day)}</b> · ${esc(g.result)} <span class="hint">· ${esc(g.by_name||"")}${g.next_call?" · hẹn gọi lại "+csFd(g.next_call):""}</span></div>${g.note?`<div class="cs-gn">${esc(g.note)}</div>`:""}${g.reason?`<div class="hint">${g.result==="Khách từ chối"?"Lý do từ chối":"Lý do"}: ${esc(g.reason)}</div>`:""}${g.question?`<div class="hint">Khách hỏi: ${esc(g.question)}</div>`:""}</div>`).join("")}</div>`:`<p class="hint" style="margin:0">${empty}</p>`}
function csOrdList(P){return [...P.web.filter(w=>!w.pos_id||!P.orders.some(o=>String(o.id)===String(w.pos_id))).map(w=>({d:w.day,it:csItems(w),t:w.total,st:w.pos_id?"Chờ giao":"Chưa gửi Poscake"})),...P.orders.map(o=>({d:o.day,it:csItems(o),t:o.total,st:""}))].sort((a,b)=>String(b.d).localeCompare(String(a.d)))}
function csOrdHtml(ords){return ords.length?`<div class="cs-ol">${ords.map(o=>`<div><span class="hint">${csFd(o.d)}</span><span>${o.it.map(i=>esc(i.n)+(i.q>1?" × "+i.q:"")).join(", ")}${o.st?" "+pill(o.st,"amb"):""}</span><b>${nf(o.t)}</b></div>`).join("")}</div>`:`<p class="hint" style="margin:0">Chưa có đơn giao thành công.</p>`}
/* Bấm vào khách ở danh sách: cửa sổ xem nhanh. Nút "Xem hồ sơ chi tiết" mới sang trang hồ sơ (chị Hoa 10/11). */
function csQuick(phone){
  csApi("/customer/"+phone).then(P=>{const c=P.customer,tags=csTagsOf(c),ords=csOrdList(P);
    crmModal(esc(c.name||"(chưa có tên)")+" "+csTier(c),`${csContact(c)}
     <div class="cs-facts"><span><b>${c.order_count}</b> đơn</span><span><b>${nf(c.total_spent)}đ</b> tổng mua</span><span>Mua cuối <b>${c.last_order_day?csFd(c.last_order_day):"—"}</b></span><span>${c.next_call?"Gọi lại <b>"+csFd(c.next_call)+"</b>":csStP(c.state)}</span></div>
     ${tags.length?`<div class="cs-chips" style="margin-top:8px">${tags.map(t=>pill(t,"vio")).join("")}</div>`:""}
     ${c.stop_reason?`<div class="note red" style="margin-top:8px"><b>Đã ngừng chăm sóc:</b> ${esc(c.stop_reason)}${c.stop_note?" – "+esc(c.stop_note):""}</div>`:""}
     ${c.note?`<div class="cs-gn" style="margin-top:8px">📌 ${esc(c.note)}</div>`:""}
     <div class="cs-sec" style="margin-top:12px">Cuộc gọi gần nhất</div>${csLogsHtml(P.logs.slice(0,3),"Chưa gọi lần nào.")}
     <div class="cs-sec" style="margin-top:12px">Đơn gần nhất</div>${csOrdHtml(ords.slice(0,3))}
     <div class="acts" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="cqdon">Tạo đơn</button><button class="btn" id="cqlog">📝 Ghi cuộc gọi</button><button class="btn pri" id="cqopen">Xem hồ sơ chi tiết</button></div>`);
    $("#cqdon").onclick=()=>{closeCM();csDonForm(c.phone)};$("#cqlog").onclick=()=>{closeCM();csLogForm(c.phone)};$("#cqopen").onclick=()=>{closeCM();csOpen(c.phone)}}).catch(csErr)}
/* Ngừng chăm sóc: CSKH hoặc Lead bấm, chọn lý do (bắt buộc). Khách ra khỏi Việc hôm nay, không chia nữa; Lead / CEO bấm "Chăm sóc lại" khi cần. */
function csStopForm(phone){const R=(CSK.me&&CSK.me.stopReasons)||["Khách yêu cầu không gọi nữa","Sai số / không liên lạc được","Khách bom hàng, hay hoàn","Khách khiếu nại, không hài lòng","Là đại lý / khách sỉ","Khác"];let r="";
  crmModal("Ngừng chăm sóc khách",`<p class="hint" style="margin-top:0">Khách sẽ ra khỏi Việc hôm nay và không được chia nữa. Lịch sử vẫn giữ. Lead Sale / CEO cho chăm sóc lại được.</p>
   <div class="cs-chips">${R.map(x=>`<button type="button" class="cs-chip" data-sr="${esc(x)}">${esc(x)}</button>`).join("")}</div>
   <label class="cs-fl" style="margin-top:10px"><span>Ghi rõ (bắt buộc khi chọn Khác)</span><textarea id="csstn" rows="2"></textarea></label><div id="csste" class="err"></div>
   <div class="acts" style="justify-content:flex-end;margin-top:10px"><button class="btn" onclick="closeCM()">Hủy</button><button class="btn pri" id="csstok">Ngừng chăm sóc</button></div>`);
  $("#crmm").querySelectorAll("[data-sr]").forEach(b=>b.onclick=()=>{r=b.dataset.sr;$("#crmm").querySelectorAll("[data-sr]").forEach(x=>x.classList.toggle("on",x===b))});
  $("#csstok").onclick=()=>{if(!r){$("#csste").textContent="Chọn lý do";return}$("#csstok").disabled=true;csApi("/customer/"+phone+"/stop",{method:"POST",body:JSON.stringify({reason:r,note:$("#csstn").value})}).then(()=>{closeCM();toast("Đã ngừng chăm sóc khách");csAfterChange(phone)}).catch(e=>{$("#csstok").disabled=false;$("#csste").textContent=e.message})}}
/* Hồ sơ khách chi tiết, một trang (chị Hoa 10/11): trái = thông tin + đặc điểm + ghi nhớ; phải = ghi cuộc gọi tại chỗ + các lần gọi + đơn hàng. */
function csProfile(){
  const P=CSK.prof;if(!P)return `<p><button class="lnk" data-csback="1">← Quay lại</button></p><section class="card"><p class="hint">Đang tải hồ sơ…</p></section>`;
  const c=P.customer,tags=csTagsOf(c);
  const cnt={};P.orders.forEach(o=>csItems(o).forEach(i=>cnt[i.n]=(cnt[i.n]||0)+i.q));const fav=(Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0]||[""])[0];
  const since=c.last_order_day?csDiff(csToday(),c.last_order_day):null,row=(k,v)=>`<dt>${k}</dt><dd>${v}</dd>`;
  const traits=[...new Set([...((CSK.me&&CSK.me.traits)||CS_TRAITS0),...tags])];
  const RES=(CSK.me&&CSK.me.results)||["Đã chốt đơn","Không nghe máy","Hẹn gọi lại","Kết nối Zalo","Khách từ chối","Sai số / thuê bao"],REA=(CSK.me&&CSK.me.reasons)||[],cy=csCyc(c.last_product);
  const ords=csOrdList(P);
  return `<p style="margin:0 0 10px"><button class="lnk" data-csback="1">← Quay lại</button></p>
  <section class="card"><div class="cs-ph"><div style="flex:1;min-width:240px"><h2 style="margin:0 0 6px">${esc(c.name||"(chưa có tên)")} ${csTier(c)} ${c.next_call?pill("Gọi lại "+csFd(c.next_call),CS_ST[c.state]?CS_ST[c.state][1]:"gry"):csStP(c.state)}</h2>${csContact(c)}
    ${tags.length?`<div class="cs-chips" style="margin-top:6px">${tags.map(t=>pill(t,"vio")).join("")}</div>`:""}</div>
   <div class="cs-pa"><button class="btn" data-csnewdon="${c.phone}">Tạo đơn</button><button class="btn" data-csedit="${c.phone}">✎ Sửa liên hệ, địa chỉ</button><button class="btn" data-cscopy="${esc(c.phone+" - "+(c.name||"")+" - "+csAddr(c))}">Chép SĐT + địa chỉ</button>${c.stop_reason?"":`<button class="btn" id="csstop" style="color:#c0352b">Ngừng chăm sóc</button>`}</div></div>
   ${c.stop_reason?`<div class="note red" style="margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1"><b>Đã ngừng chăm sóc:</b> ${esc(c.stop_reason)}${c.stop_note?" – "+esc(c.stop_note):""} <span class="hint">· ${esc(c.stop_by)} ${c.stop_at?csFd(new Date(Date.parse(c.stop_at)+7*36e5).toISOString().slice(0,10)):""}</span></span>${csLead()?`<button class="btn sm" id="csresume">Chăm sóc lại</button>`:`<span class="hint">Lead Sale / CEO mới cho chăm sóc lại được</span>`}</div>`:""}</section>
  <div class="cs-pg">
   <div class="cs-pl">
    <section class="card"><h3>Thông tin</h3><dl class="cs-kv">${row("Đã mua",`<b>${c.order_count}</b> đơn · ${nf(c.total_spent)}đ`)}${row("Mua cuối",since===null?"—":csFd(c.last_order_day)+` <span class="hint">(${since} ngày trước)</span>`)}${row("Hạng",`<select id="cstier" style="width:auto;padding:3px 8px">${opt([["","Tự động ("+(c.tier_manual?"theo số đơn":c.tier)+")"]].concat(((CSK.me&&CSK.me.settings.tiers)||[]).map(t=>[t.n,t.n])).concat([["Thường","Thường"]]),c.tier_manual||"")}</select>${c.tier_manual?` <span class="hint">gán tay</span>`:""}`)}${row("Hay mua",esc(fav)||"—")}${row("Sinh nhật",esc(c.birthday)||"<span class='hint'>chưa có</span>")}${c.phone2?row("Số phụ",esc(c.phone2)):""}${row("Nguồn",esc(c.source)||"—")}${row("CSKH",esc(c.owner_name)||"Chưa chia")}</dl></section>
    <section class="card"><h3>Đặc điểm khách</h3><div class="cs-chips" id="cstr">${traits.map(t=>`<button type="button" class="cs-chip${tags.includes(t)?" on":""}" data-tr="${esc(t)}">${tags.includes(t)?"✓ ":""}${esc(t)}</button>`).join("")}</div>
     <div class="acts" style="margin:8px 0 0"><input id="cstradd" placeholder="Thêm đặc điểm khác…" style="flex:1;min-width:140px"><button class="btn sm" id="cstraddb">Thêm</button></div>
     <label class="cs-fl" style="margin-top:10px"><span>Ghi nhớ về khách</span><textarea id="csmemo" rows="3" placeholder="Hoàn cảnh, thói quen, điều cần nhớ khi gọi…">${esc(c.note)}</textarea></label>
     <div class="acts" style="justify-content:flex-end;margin:8px 0 0"><span class="hint" id="cstrmsg" style="flex:1"></span><button class="btn pri sm" id="cstrsave">Lưu đặc điểm</button></div></section>
   </div>
   <div class="cs-pr">
    <section class="card"><h3>Ghi cuộc gọi</h3><div class="note" style="margin:0 0 10px">💡 ${esc(csGoiY(c))}</div>
     <div class="cs-chips" id="csres">${RES.map(r=>`<button type="button" class="cs-chip" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div>
     <div id="csrsn2" hidden class="cs-fl" style="margin-top:8px"><span>Lý do từ chối</span><select id="csreason2">${opt(REA,"")}</select></div>
     <textarea id="csnote2" rows="2" placeholder="Ghi chú cuộc gọi: khách nói gì, hẹn gì…" style="margin-top:8px;width:100%"></textarea>
     <input id="csq2" placeholder="Câu hỏi khó của khách (nếu có)" style="margin-top:8px;width:100%">
     <div class="acts" style="margin:8px 0 0;align-items:center"><span class="hint">Gọi lại:</span>${[["3 ngày",3],["7 ngày",7],["30 ngày",30],[cy+" ngày (chu kỳ)",cy]].map(([t,n])=>`<button type="button" class="cs-chip" data-n="${n}">${t}</button>`).join("")}<button type="button" class="cs-chip" data-nostop="1">✕ Không chăm lại</button><input type="date" id="cshen2" min="${csAdd(csToday(),1)}" style="width:auto"></div>${csStopBox()}
     <div class="acts" style="justify-content:flex-end;margin:10px 0 0"><span class="err" id="cserr2" style="flex:1"></span><button class="btn pri" id="cslogsave">Lưu cuộc gọi</button></div></section>
    <section class="card"><h3>Các lần gọi (${P.logs.length})</h3>${csLogsHtml(P.logs,"Chưa có cuộc gọi nào. Ghi cuộc gọi đầu tiên ở ô bên trên.")}</section>
    <section class="card"><h3>Đơn hàng (${ords.length})</h3>${csOrdHtml(ords)}</section>
   </div></div>`}
/* Gắn nút trong hồ sơ (gọi sau mỗi lần vẽ). */
function csProfBind(m){const P=CSK.prof;if(!P||!m.querySelector("#cslogsave"))return;const c=P.customer;let tags=csTagsOf(c),res="";
  const ts=m.querySelector("#cstier");if(ts)ts.onchange=()=>csApi("/customer/"+c.phone+"/tier",{method:"PUT",body:JSON.stringify({tier:ts.value})}).then(()=>{toast("Đã đổi hạng");csAfterChange(c.phone)}).catch(csErr);
  const st=m.querySelector("#csstop");if(st)st.onclick=()=>csStopForm(c.phone);
  const rs=m.querySelector("#csresume");if(rs)rs.onclick=()=>{rs.disabled=true;csApi("/customer/"+c.phone+"/resume",{method:"POST"}).then(()=>{toast("Khách được chăm sóc lại");csAfterChange(c.phone)}).catch(e=>{rs.disabled=false;csErr(e)})};
  const msg=()=>{m.querySelector("#cstrmsg").textContent="Chưa lưu"};
  const tog=t=>{tags=tags.includes(t)?tags.filter(x=>x!==t):tags.concat(t);m.querySelectorAll("#cstr [data-tr]").forEach(b=>{const on=tags.includes(b.dataset.tr);b.classList.toggle("on",on);b.textContent=(on?"✓ ":"")+b.dataset.tr});msg()};
  const bindTr=b=>b.onclick=()=>tog(b.dataset.tr);
  m.querySelectorAll("#cstr [data-tr]").forEach(bindTr);
  m.querySelector("#cstraddb").onclick=()=>{const v=m.querySelector("#cstradd").value.trim();if(!v)return;m.querySelector("#cstradd").value="";if(m.querySelector(`#cstr [data-tr="${CSS.escape(v)}"]`)){if(!tags.includes(v))tog(v);return}
    m.querySelector("#cstr").insertAdjacentHTML("beforeend",`<button type="button" class="cs-chip" data-tr="${esc(v)}">${esc(v)}</button>`);bindTr(m.querySelector("#cstr").lastElementChild);tog(v)};
  m.querySelector("#csmemo").oninput=msg;
  m.querySelector("#cstrsave").onclick=e=>{e.target.disabled=true;csApi("/customer/"+c.phone+"/traits",{method:"PUT",body:JSON.stringify({tags,note:m.querySelector("#csmemo").value})}).then(r=>{c.tags=r.tags;c.note=r.note;toast("Đã lưu đặc điểm khách");renderMain()}).catch(er=>{e.target.disabled=false;csErr(er)})};
  m.querySelectorAll("#csres [data-r]").forEach(b=>b.onclick=()=>{res=b.dataset.r;m.querySelectorAll("#csres [data-r]").forEach(x=>x.classList.toggle("on",x===b));m.querySelector("#csrsn2").hidden=res!=="Khách từ chối";m.querySelector("#cslogsave").textContent=res==="Đã chốt đơn"?"Lưu và tạo đơn":"Lưu cuộc gọi"});
  const st2={stop:""};csStopBind(m.querySelector(".cs-pr"),"#cshen2",st2);
  m.querySelectorAll(".cs-pr [data-n]").forEach(b=>b.onclick=()=>{st2.stop="";csStopShow(m.querySelector(".cs-pr"),"#cshen2",false);m.querySelector("#cshen2").value=csAdd(csToday(),+b.dataset.n);m.querySelectorAll(".cs-pr [data-n]").forEach(x=>x.classList.toggle("on",x===b))});
  m.querySelector("#cslogsave").onclick=async e=>{const hen=m.querySelector("#cshen2").value,err=m.querySelector("#cserr2");
    if(!res){err.textContent="Chọn kết quả cuộc gọi";return}if(st2.stop===null){err.textContent="Chọn lý do không chăm lại";return}if(!st2.stop&&(!hen||hen<=csToday())){err.textContent="Chọn ngày gọi lại (sau hôm nay)";return}
    e.target.disabled=true;try{await csApi("/log/"+c.phone,{method:"POST",body:JSON.stringify({result:res,reason:res==="Khách từ chối"?m.querySelector("#csreason2").value:"",note:m.querySelector("#csnote2").value,question:m.querySelector("#csq2").value,next_call:st2.stop?"":hen,stop:st2.stop||""})});
      toast(st2.stop?"Đã lưu. Khách chuyển sang Ngừng chăm sóc":"Đã lưu cuộc gọi. Gọi lại "+csFd(hen));csAfterChange(c.phone);if(res==="Đã chốt đơn")csDonForm(c.phone)}catch(er){e.target.disabled=false;err.textContent=er.message}}}
document.addEventListener("click",e=>{const b=e.target.closest("[data-csback],[data-csptab]");if(!b||!$("#main")||!$("#main").contains(b))return;
  if(b.dataset.csback){CSK.open=null;CSK.prof=null;renderMain()}else{CSK.ptab=b.dataset.csptab;renderMain()}});

/* ---------- Ghi kết quả ---------- */
function csLogForm(phone,auto){
  const RES=(CSK.me&&CSK.me.results)||["Đã chốt đơn","Không nghe máy","Hẹn gọi lại","Kết nối Zalo","Khách từ chối","Sai số / thuê bao"],REA=(CSK.me&&CSK.me.reasons)||[];
  const st={res:auto&&!auto.ok?"Không nghe máy":"",n:0};
  const draw=c=>{const cy=csCyc(c.last_product),q=[["+3 ngày",3],["+7 ngày",7],["+30 ngày",30],[`Theo chu kỳ (${cy} ngày)`,cy]];
    crmModal("Ghi cuộc gọi · "+esc(c.name||""),`${auto?`<div class="note" style="margin:0 0 8px">${auto.ok?"✅ Cuộc gọi trên web <b>"+csItyFmt(auto.secs)+"</b>":"📵 Cuộc gọi không nối được"+(auto.why?": "+esc(auto.why):"")+". Web chọn sẵn Không nghe máy."}</div>`:""}${csContact(c)}
    <div class="cs-fl" style="margin-top:10px"><span>Kết quả cuộc gọi</span><div class="cs-chips">${RES.map(r=>`<button type="button" class="cs-chip${st.res===r?" on":""}" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div></div>
    <div id="csrsn" ${st.res==="Khách từ chối"?"":"hidden"} class="cs-fl" style="margin-top:8px"><span>Lý do từ chối</span><select id="csreason">${opt(REA,"")}</select></div>
    <div id="cschot" ${st.res==="Đã chốt đơn"?"":"hidden"} class="note" style="margin-top:8px">Khách đồng ý mua: lưu xong web mở luôn phiếu Tạo đơn, địa chỉ và số điện thoại điền sẵn.</div>
    <label class="cs-fl" style="margin-top:8px"><span>Ghi chú cuộc gọi</span><textarea id="csnote" rows="2" placeholder="Khách nói gì, cần nhớ gì cho lần sau">${auto?esc((auto.ok?"[Gọi trên web "+csItyFmt(auto.secs)+"] ":"[Gọi trên web, không nhấc máy] ")):""}</textarea></label>
    <label class="cs-fl" style="margin-top:8px"><span>Câu hỏi khó của khách (nếu có)</span><input id="csq"></label>
    <div class="cs-sec" style="margin-top:12px">Thông tin khách (sửa ở đây là lưu vào hồ sơ)</div>
    <div class="cs-f"><label class="cs-fl"><span>Họ tên</span><input id="ci-name" value="${esc(c.name)}"></label><label class="cs-fl"><span>Sinh nhật (ngày/tháng)</span><input id="ci-bd" value="${esc(c.birthday)}" placeholder="18/06"></label>
     <label class="cs-fl"><span>Số phụ</span><input id="ci-ph2" inputmode="tel" value="${esc(c.phone2)}"></label><label class="cs-fl"><span>Số nhà, đường</span><input id="ci-st" value="${esc(c.addr_street)}"></label></div>
    <div class="cs-f3" style="margin-top:8px"><label class="cs-fl"><span>Phường / xã</span><input id="ci-wd" value="${esc(c.addr_ward)}"></label><label class="cs-fl"><span>Quận / huyện</span><input id="ci-ds" value="${esc(c.addr_district)}"></label><label class="cs-fl"><span>Tỉnh / thành</span><input id="ci-pv" value="${esc(c.addr_province)}"></label></div>
    <div class="cs-fl" style="margin-top:8px"><span>Đặc điểm khách</span><div class="cs-chips" id="ci-tags">${[...new Set([...((CSK.me&&CSK.me.traits)||CS_TRAITS0),...csTagsOf(c)])].map(t=>`<button type="button" class="cs-chip${csTagsOf(c).includes(t)?" on":""}" data-tg="${esc(t)}">${esc(t)}</button>`).join("")}</div></div>
    <label class="cs-fl" style="margin-top:8px"><span>Ghi nhớ về khách (sở thích, hoàn cảnh, dùng sản phẩm gì…)</span><textarea id="ci-note" rows="2" placeholder="Ví dụ: nhà có trẻ nhỏ, dùng máy giặt cửa trước, thích giao giờ hành chính">${esc(c.note)}</textarea></label>
    <div class="cs-fl" style="margin-top:8px"><span>Gọi lại ngày (bắt buộc, trừ khi không chăm lại)</span><div class="cs-chips">${q.map(([t,n])=>`<button type="button" class="cs-chip" data-n="${n}">${t}</button>`).join("")}<button type="button" class="cs-chip" data-nostop="1">✕ Không chăm lại</button></div><input type="date" id="cshen" min="${csAdd(csToday(),1)}">${csStopBox()}</div>
    <div id="cserr" class="err"></div>
    <div class="acts" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="csx">Hủy</button><button class="btn pri" id="csok">Lưu</button></div>`);
    const root=$("#crmm");
    root.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{st.res=b.dataset.r;root.querySelectorAll("[data-r]").forEach(x=>x.classList.toggle("on",x===b));$("#csrsn").hidden=st.res!=="Khách từ chối";$("#cschot").hidden=st.res!=="Đã chốt đơn";$("#csok").textContent=st.res==="Đã chốt đơn"?"Lưu và tạo đơn":"Lưu"});
    root.querySelectorAll("[data-tg]").forEach(b=>b.onclick=()=>b.classList.toggle("on"));
    root.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{st.stop="";csStopShow(root,"#cshen",false);$("#cshen").value=csAdd(csToday(),+b.dataset.n);root.querySelectorAll("[data-n]").forEach(x=>x.classList.toggle("on",x===b))});
    csStopBind(root,"#cshen",st);
    $("#csx").onclick=closeCM;
    $("#csok").onclick=async()=>{const hen=st.stop===undefined||st.stop===""?$("#cshen").value:"";if(!st.res){$("#cserr").textContent="Chọn kết quả cuộc gọi";return}if(st.stop===null){$("#cserr").textContent="Chọn lý do không chăm lại";return}if(!st.stop&&(!hen||hen<=csToday())){$("#cserr").textContent="Chọn ngày gọi lại (sau hôm nay); nếu không, ngày mai khách bị tính Quá hạn";return}
      $("#csok").disabled=true;
      try{const info={tags:[...root.querySelectorAll("[data-tg].on")].map(b=>b.dataset.tg),name:$("#ci-name").value,birthday:$("#ci-bd").value,phone2:$("#ci-ph2").value,addr_street:$("#ci-st").value,addr_ward:$("#ci-wd").value,addr_district:$("#ci-ds").value,addr_province:$("#ci-pv").value,note:$("#ci-note").value};
        const changed=info.tags.join("|")!==csTagsOf(c).join("|")||["name","birthday","phone2","addr_street","addr_ward","addr_district","addr_province","note"].some(k=>String(info[k]||"").trim()!==String(c[k]||"").trim());
        if(changed){if(!info.name.trim()){$("#csok").disabled=false;$("#cserr").textContent="Cần họ tên khách";return}await csApi("/customer/"+c.phone,{method:"PUT",body:JSON.stringify(info)})}
        await csApi("/log/"+c.phone,{method:"POST",body:JSON.stringify({result:st.res,reason:st.res==="Khách từ chối"?$("#csreason").value:"",note:$("#csnote").value,question:$("#csq").value,next_call:hen,stop:st.stop||""})});
        closeCM();toast(st.stop?"Đã lưu. Khách chuyển sang Ngừng chăm sóc":"Đã lưu. Gọi lại "+csFd(hen));csAfterChange(c.phone);if(st.res==="Đã chốt đơn")csDonForm(c.phone)}catch(e){$("#csok").disabled=false;$("#cserr").textContent=e.message}}};
  csGetCus(phone).then(draw).catch(csErr)}
function csStopBox(){const R=(CSK.me&&CSK.me.stopReasons)||["Khách yêu cầu không gọi nữa","Sai số / không liên lạc được","Khách bom hàng, hay hoàn","Khách khiếu nại, không hài lòng","Là đại lý / khách sỉ","Khác"];
  return `<div class="cs-stopbox" hidden style="margin-top:6px"><span class="hint">Lý do không chăm lại (khách ra khỏi Việc hôm nay, Lead / CEO cho chăm sóc lại được; chọn Khác thì ghi rõ ở Ghi chú):</span><div class="cs-chips" style="margin-top:4px">${R.map(x=>`<button type="button" class="cs-chip" data-sr="${esc(x)}">${esc(x)}</button>`).join("")}</div></div>`}
function csStopShow(root,dateSel,on){const box=root.querySelector(".cs-stopbox"),d=root.querySelector(dateSel),b=root.querySelector("[data-nostop]");if(box)box.hidden=!on;if(d){d.style.display=on?"none":"";if(on)d.value=""}if(b)b.classList.toggle("on",on);if(!on)root.querySelectorAll(".cs-stopbox [data-sr]").forEach(x=>x.classList.remove("on"))}
function csStopBind(root,dateSel,st){const b=root.querySelector("[data-nostop]");if(!b)return;
  b.onclick=()=>{const on=!b.classList.contains("on");st.stop=on?null:"";csStopShow(root,dateSel,on);if(on)root.querySelectorAll("[data-n]").forEach(x=>x.classList.remove("on"))};
  root.querySelectorAll(".cs-stopbox [data-sr]").forEach(x=>x.onclick=()=>{st.stop=x.dataset.sr;root.querySelectorAll(".cs-stopbox [data-sr]").forEach(y=>y.classList.toggle("on",y===x))});
  const d=root.querySelector(dateSel);if(d)d.addEventListener("input",()=>{if(d.value){st.stop="";csStopShow(root,dateSel,false)}})}
function csGetCus(phone){if(CSK.prof&&CSK.prof.customer.phone===phone)return Promise.resolve(CSK.prof.customer);const T=CSK.today&&CSK.today.rows&&CSK.today.rows.find(r=>r.phone===phone);if(T)return Promise.resolve(T);return csApi("/customer/"+phone).then(r=>r.customer)}
function csAfterChange(phone){CSK.today=null;CSK.list=null;CSKD.c={};if(CSK.open===phone)csApi("/customer/"+phone).then(r=>{CSK.prof=r;csRe()}).catch(()=>{});csRe()}

/* ---------- Thêm / sửa hồ sơ ---------- */
function csKhForm(phone,prefill){
  const go=c=>{const isNew=!c;c=c||{phone:prefill||"",name:"",phone2:"",birthday:"",addr_street:"",addr_ward:"",addr_district:"",addr_province:"",note:"",owner_id:CSK.me.me.id};
    const staff=CSK.me.staff||[];
    crmModal(isNew?"Thêm khách mới":"Sửa hồ sơ · "+esc(c.name),`${isNew?`<p class="hint">Dùng cho khách gọi hotline, nhắn Zalo, chưa có đơn trên Poscake. Khách có đơn Facebook thì web tự thêm, không cần nhập.</p>`:""}
     <div class="cs-sec">Liên hệ</div>
     <div class="cs-f"><label class="cs-fl"><span>Họ tên *</span><input id="ck-name" value="${esc(c.name)}"></label><label class="cs-fl"><span>Sinh nhật (ngày/tháng)</span><input id="ck-bd" value="${esc(c.birthday)}" placeholder="18/06"></label>
     <label class="cs-fl"><span>Số điện thoại chính *</span><input id="ck-ph" inputmode="tel" value="${esc(c.phone)}" ${isNew?"":"disabled"}></label><label class="cs-fl"><span>Số phụ</span><input id="ck-ph2" inputmode="tel" value="${esc(c.phone2)}"></label></div>
     <div class="cs-sec">Địa chỉ giao hàng</div>
     <label class="cs-fl"><span>Số nhà, đường, thôn/xóm</span><input id="ck-st" value="${esc(c.addr_street)}"></label>
     <div class="cs-f3" style="margin-top:8px"><label class="cs-fl"><span>Phường / xã</span><input id="ck-wd" value="${esc(c.addr_ward)}"></label><label class="cs-fl"><span>Quận / huyện</span><input id="ck-ds" value="${esc(c.addr_district)}"></label><label class="cs-fl"><span>Tỉnh / thành</span><input id="ck-pv" value="${esc(c.addr_province)}"></label></div>
     <div class="cs-sec">Khác</div>
     ${csLead()?`<label class="cs-fl"><span>CSKH phụ trách</span><select id="ck-own">${opt([["","— chưa chia"]].concat(staff.map(s=>[s.id,s.name])),c.owner_id||"")}</select></label>`:""}
     <label class="cs-fl" style="margin-top:8px"><span>Ghi chú về khách</span><textarea id="ck-note" rows="2">${esc(c.note)}</textarea></label>
     <div id="ckerr" class="err"></div>
     <div class="acts" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="ckx">Hủy</button>${isNew?`<button class="btn" id="ckdon">Lưu và tạo đơn</button>`:""}<button class="btn pri" id="ckok">Lưu hồ sơ</button></div>`);
    $("#ckx").onclick=closeCM;
    const save=async toDon=>{const b={name:$("#ck-name").value,birthday:$("#ck-bd").value,phone:$("#ck-ph").value,phone2:$("#ck-ph2").value,addr_street:$("#ck-st").value,addr_ward:$("#ck-wd").value,addr_district:$("#ck-ds").value,addr_province:$("#ck-pv").value,note:$("#ck-note").value};
      if($("#ck-own")&&$("#ck-own").value)b.owner_id=$("#ck-own").value;
      try{const r=isNew?await csApi("/customer",{method:"POST",body:JSON.stringify(b)}):await csApi("/customer/"+c.phone,{method:"PUT",body:JSON.stringify(b)});
        closeCM();toast("Đã lưu hồ sơ");CSK.gq="";CSK.gres=null;csAfterChange(r.phone);if(toDon)csDonForm(r.phone);else if(isNew)csOpen(r.phone)}catch(e){$("#ckerr").textContent=e.message}};
    $("#ckok").onclick=()=>save(false);if($("#ckdon"))$("#ckdon").onclick=()=>save(true)};
  if(!phone)return go(null);csApi("/customer/"+phone).then(r=>go(r.customer)).catch(csErr)}

/* ---------- Tạo đơn (chị Hoa 10/11: làm giống màn Tạo đơn của Poscake) ----------
   Trái: Sản phẩm (ô tìm, bảng dòng) · Giá trị đơn hàng · Thanh toán · Ghi chú (Nội bộ / Để in).
   Phải: Thông tin (tạo lúc, người tạo) · Khách hàng · Nhận hàng. Dưới cùng: Tiền cần thu, COD, nút Tạo đơn. */
function csLoadCombos(){if(CSK.combos)return Promise.resolve(CSK.combos);return csApi("/combos").then(r=>{CSK.combos=r;return r}).catch(e=>{CSK.combos={list:[],error:e.message};return CSK.combos})}
/* Sản phẩm của một combo Poscake (khớp mẫu mã theo tên) + phần giảm = tổng giá lẻ − giá trị combo. */
function csComboItems(cb,L){const items=cb.items.map(i=>{const v=L.find(p=>p.name===i.name)||L.find(p=>p.name.startsWith(i.name+" - "));return {n:v?v.name:i.name,vid:v?v.id:null,q:i.qty,price:v?v.price:0}});
  const sum=items.reduce((a,i)=>a+i.q*i.price,0),disc=cb.value!=null?Math.max(0,sum-cb.value):cb.pct?Math.round(sum*cb.pct/100):Math.min(sum,cb.off||0);return {items,disc}}
function csLoadProds(){if(CSK.prods)return Promise.resolve(CSK.prods);return csApi("/products").then(r=>{CSK.prods=r;return r})}
const csFold=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/gi,"d").toLowerCase();
function csDonForm(phone){
  const st={c:null,items:[],ship:0,disc:0,ck:0,noteIn:"",notePr:"",ntab:"in",r:{},save:true,pq:"",mode:"sp",cbs:[]};
  /* Danh mục CSKH trước (combo, sản phẩm giá CSKH, spcfg.js), rồi mọi sản phẩm Pancake */
  const prods=()=>{const L=(CSK.prods&&CSK.prods.list)||[];return typeof spcfDonList==="function"?spcfDonList(L):L};
  const num=v=>+String(v||"").replace(/\D/g,"")||0;
  const sub=()=>st.items.reduce((a,i)=>a+i.q*i.price,0);
  const total=()=>Math.max(0,sub()+st.ship-st.disc);
  const keep=()=>{const g=id=>{const e=document.getElementById(id);return e?e.value:undefined};
    ["rn","rp","st","wd","ds","pv"].forEach(k=>{const v=g("cd-"+k);if(v!==undefined)st.r[k]=v});
    const n1=g("cd-noteIn"),n2=g("cd-notePr");if(n1!==undefined)st.noteIn=n1;if(n2!==undefined)st.notePr=n2;
    const sv=document.getElementById("cd-save");if(sv)st.save=sv.checked;
    if(st.newc){const a=g("cd-nn"),b=g("cd-np");if(a!==undefined)st.newc.name=a;if(b!==undefined)st.newc.phone=b}};
  const money=()=>{const t=total(),cod=Math.max(0,t-st.ck);[["#cd-sub",sub()],["#cd-tot",t],["#cd-need",cod],["#cd-cod",cod]].forEach(([s,v])=>{const e=$("#crmm").querySelector(s);if(e)e.textContent=nf(v)+" đ"})};
  const draw=()=>{const c=st.c||(st.newc?{name:st.newc.name,phone:st.newc.phone,addr_street:"",addr_ward:"",addr_district:"",addr_province:""}:null),P=prods(),now=new Date(Date.now()+7*36e5).toISOString();
    const CB=(CSK.combos&&CSK.combos.list)||[],src=st.mode==="cb"?CB:P;/* tab Combo: combo Poscake (chị Hoa 16/11) */
    const pm=st.pq.trim().length>=1?src.filter(p=>csFold(p.name).includes(csFold(st.pq))).slice(0,st.mode==="cb"?40:12):st.pOpen?src:[];/* bấm vào ô trống là xổ cả danh sách như Poscake (chị Hoa 16/11) */
    const box=(t,h,x)=>`<section class="cs-pbx"><div class="cs-pbh"><b>${t}</b>${x||""}</div>${h}</section>`;
    const left=box("Sản phẩm",`${typeof spcfDonKm==="function"?spcfDonKm(st):""}<div class="cs-psr"><div style="display:flex;gap:6px"><div class="cs-tabs" style="margin:0;flex:none"><button type="button" data-pmode="sp" class="${st.mode==="sp"?"on":""}">Sản phẩm</button><button type="button" data-pmode="cb" class="${st.mode==="cb"?"on":""}">Combo</button></div><input id="cd-pq" style="flex:1;min-width:0" placeholder="${st.mode==="cb"?"Tìm combo":"Tìm sản phẩm, combo CSKH theo tên…"}" value="${esc(st.pq)}" autocomplete="off"></div>${pm.length?`<div class="cs-drop" style="max-height:340px;overflow-y:auto">${st.mode==="cb"?pm.map(p=>`<button data-addc="${esc(p.id)}"><b>${esc(p.name)}</b><div class="hint">Giá trị: <b style="color:#175cd3">${p.value!=null?nf(p.value)+" đ":p.pct?"giảm "+p.pct+"%":"giảm "+nf(p.off)+" đ"}</b> · Miễn phí vận chuyển: ${p.freeShip?"Có":"không"} · ${esc(p.items.map(i=>i.qty+" "+i.name).join(", "))}</div></button>`).join(""):pm.map(p=>`<button data-addp="${esc(p.name)}" style="display:flex;gap:8px;align-items:baseline"><span style="flex:1;min-width:0">${p.combo?`<span class="pill p-vio">combo</span> `:p.cskh?`<span class="pill p-grn">CSKH</span> `:""}<b>${esc(p.name)}</b>${p.id?"":` <span class="hint">· chưa có mã Poscake</span>`}</span><b style="color:#175cd3;white-space:nowrap">${p.price?nf(p.price)+" đ":""}</b></button>`).join("")}</div>`:st.mode==="cb"&&CSK.combos&&CSK.combos.error&&!CB.length?`<div class="note red" style="margin-top:6px">Chưa lấy được combo Poscake (${esc(CSK.combos.error)}).</div>`:""}</div>${st.cbs.length?`<div class="cs-chips" style="margin-top:8px">${st.cbs.map(c=>`<span class="pill p-blu">${esc(c.n)}: ${c.q}</span>`).join("")}</div>`:""}
      ${st.items.length?`<table class="cs-pit"><thead><tr><th>Sản phẩm</th><th class="n">SL</th><th class="n">Đơn giá</th><th class="n">Thành tiền</th><th></th></tr></thead><tbody>${st.items.map((it,i)=>`<tr><td>${esc(it.n)}${it.vid?"":` <span class="pill p-amb">chưa có mã Poscake</span>`}</td><td class="n"><input data-isq="${i}" type="number" min="1" value="${it.q}" style="width:64px;text-align:right"></td><td class="n"><input data-ispr="${i}" inputmode="numeric" value="${nf(it.price)}" style="width:100px;text-align:right"></td><td class="n" data-ist="${i}">${nf(it.q*it.price)}</td><td><button class="lnk" data-isd="${i}" aria-label="Bỏ">✕</button></td></tr>`).join("")}</tbody></table>`:`<div class="cs-pem">Chưa có sản phẩm. Gõ tên vào ô tìm ở trên để thêm.</div>`}
      ${CSK.prods&&CSK.prods.error&&!P.some(p=>p.id)?`<div class="note red" style="margin-top:8px">Chưa lấy được danh mục Poscake (${esc(CSK.prods.error)}). Đơn vẫn lưu trên web nhưng phải lên tay ở Poscake.</div>`:""}`)+
      `<div class="cs-pg2">`+box("Giá trị đơn hàng",`<dl class="cs-kv cs-kvr"><dt>Tiền hàng</dt><dd id="cd-sub">${nf(sub())} đ</dd><dt>Giảm giá</dt><dd><input id="cd-disc" inputmode="numeric" value="${nf(st.disc)}"></dd><dt>Phí vận chuyển</dt><dd><input id="cd-ship" inputmode="numeric" value="${nf(st.ship)}"></dd><dt><b>Tổng số tiền</b></dt><dd><b id="cd-tot">${nf(total())} đ</b></dd></dl>`)+
      box("Thanh toán",`<dl class="cs-kv cs-kvr"><dt>Tiền chuyển khoản</dt><dd><input id="cd-ck" inputmode="numeric" value="${nf(st.ck)}"></dd></dl><p class="hint" style="margin:8px 0 0">Khách đã chuyển khoản bao nhiêu thì ghi vào, phần còn lại thu khi giao (COD).</p>`)+`</div>`+
      box("Ghi chú",`<div class="cs-tabs" style="margin:0 0 8px"><button type="button" data-nt="in" class="${st.ntab==="in"?"on":""}">Nội bộ</button><button type="button" data-nt="pr" class="${st.ntab==="pr"?"on":""}">Để in</button></div>
        <textarea id="cd-noteIn" rows="3" placeholder="Ghi chú nội bộ (kho, sale đọc)" ${st.ntab==="in"?"":"hidden"}>${esc(st.noteIn)}</textarea><textarea id="cd-notePr" rows="3" placeholder="Ghi chú in trên phiếu giao (ví dụ: gọi trước khi giao)" ${st.ntab==="pr"?"":"hidden"}>${esc(st.notePr)}</textarea>`);
    const right=box("Thông tin",`<dl class="cs-kv cs-kvr"><dt>Tạo lúc</dt><dd>${now.slice(11,16)} ${csFd(now.slice(0,10))}</dd><dt>Người tạo</dt><dd>${esc(CSK.me.me.name)}</dd><dt>Nguồn</dt><dd>CSKH</dd></dl>`)+
      box("Khách hàng",st.newc?`<div class="cs-f"><input id="cd-nn" placeholder="Tên khách *" value="${esc(st.newc.name)}"><input id="cd-np" inputmode="tel" placeholder="Số điện thoại *" value="${esc(st.newc.phone)}"></div><div class="acts" style="margin:6px 0 0"><span class="hint" style="flex:1">Khách mới, lưu vào danh sách khi bấm Tạo đơn</span><button class="btn sm" id="cdold">Chọn khách có sẵn</button></div>`:c?`<div style="display:flex;gap:8px;align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(c.name)}</b> ${csTier(c)}<div class="hint">${esc(csPh(c.phone))}${c.birthday?" · 🎂 "+esc(c.birthday):""} · ${nf(c.order_count)} đơn</div>${csTagsOf(c).length?`<div class="cs-chips" style="margin-top:4px">${csTagsOf(c).map(t=>pill(t,"vio")).join("")}</div>`:""}</div><button class="btn sm" id="cdchg">Đổi</button></div>`:
        `<input id="cdq" placeholder="Tìm khách: SĐT hoặc tên…" autocomplete="off"><div id="cdres" class="cs-chips" style="margin-top:6px"></div>`)+
      (c?box("Nhận hàng",`<div class="cs-f"><input id="cd-rn" placeholder="Tên người nhận" value="${esc(st.r.rn??c.name)}"><input id="cd-rp" inputmode="tel" placeholder="Số điện thoại" value="${esc(st.r.rp??c.phone)}"></div>
        <input id="cd-st" placeholder="Địa chỉ chi tiết (số nhà, đường)" value="${esc(st.r.st??c.addr_street)}" style="margin-top:8px;width:100%">
        <div class="cs-f3" style="margin-top:8px"><input id="cd-wd" placeholder="Phường / xã" value="${esc(st.r.wd??c.addr_ward)}"><input id="cd-ds" placeholder="Quận / huyện" value="${esc(st.r.ds??c.addr_district)}"><input id="cd-pv" placeholder="Tỉnh / thành" value="${esc(st.r.pv??c.addr_province)}"></div>
        <label class="ck" style="margin-top:6px"><input type="checkbox" id="cd-save" ${st.save?"checked":""}> Cập nhật địa chỉ vào hồ sơ khách</label>`):"");
    crmModal("Tạo đơn",`<div class="cs-po"><div class="cs-pocol">${left}</div><div class="cs-pocol">${right}</div></div>
     <div class="cs-pof"><div><div>Tiền cần thu: <b id="cd-need">${nf(Math.max(0,total()-st.ck))} đ</b></div><div class="hint">COD: <b id="cd-cod" style="color:#c0352b">${nf(Math.max(0,total()-st.ck))} đ</b></div></div><span id="cderr" class="err" style="flex:1;text-align:center"></span><button class="btn" id="cdx">Hủy</button><button class="btn pri" id="cdok">Tạo đơn</button></div>`,true);
    const R=$("#crmm");R.querySelector(".cm-in").classList.add("cs-pomodal");
    $("#cdx").onclick=closeCM;
    // tìm sản phẩm
    const pq=$("#cd-pq");pq.onfocus=()=>{if(st.pOpen||st.pq)return;keep();st.pOpen=1;draw();$("#cd-pq").focus()};pq.onkeydown=e=>{if(e.key==="Escape"&&st.pOpen){e.stopPropagation();st.pOpen=0;const d=R.querySelector(".cs-psr .cs-drop");if(d)d.remove()}};
    R.onmousedown=e=>{if(st.pOpen&&!e.target.closest(".cs-psr")){st.pOpen=0;const d=R.querySelector(".cs-psr .cs-drop");if(d)d.remove()}};
    pq.oninput=()=>{keep();st.pq=pq.value;draw();const x=$("#cd-pq");x.focus();x.setSelectionRange(x.value.length,x.value.length)};
    R.querySelectorAll("[data-pmode]").forEach(b=>b.onclick=()=>{keep();st.mode=b.dataset.pmode;st.pq="";st.pOpen=1;draw();$("#cd-pq").focus();if(st.mode==="cb"&&!CSK.combos)csLoadCombos().then(()=>{if($("#cd-pq"))draw()})});
    R.querySelectorAll("[data-addc]").forEach(b=>b.onclick=()=>{keep();st.pOpen=0;const cb=((CSK.combos&&CSK.combos.list)||[]).find(x=>x.id===b.dataset.addc);if(!cb)return;
      const r=csComboItems(cb,(CSK.prods&&CSK.prods.list)||[]);r.items.forEach(it=>{const ex=st.items.find(i=>i.n===it.n&&i.price===it.price);if(ex)ex.q+=it.q;else st.items.push(it)});st.disc+=r.disc;
      const c0=st.cbs.find(x=>x.n===cb.name);if(c0)c0.q++;else st.cbs.push({n:cb.name,q:1});st.pq="";if(r.items.some(i=>!i.vid))toast("Có sản phẩm trong combo chưa khớp danh mục Poscake, kiểm tra lại giá");else if(r.disc)toast("Đã thêm combo, phần giảm "+nf(r.disc)+" đ cộng vào Giảm giá");draw()});
    R.querySelectorAll("[data-addp]").forEach(b=>b.onclick=()=>{keep();st.pOpen=0;const p=prods().find(x=>x.name===b.dataset.addp);
      if(p&&p.combo&&typeof spcfDonCombo==="function"){const r=spcfDonCombo(p.combo,(CSK.prods&&CSK.prods.list)||[]);r.items.forEach(it=>{const ex=st.items.find(i=>i.n===it.n&&i.price===it.price);if(ex)ex.q+=it.q;else st.items.push(it)});st.disc+=r.disc;st.pq="";if(r.disc)toast("Đã thêm combo, phần chênh "+nf(r.disc)+" đ cộng vào Giảm giá");draw();return}const ex=st.items.find(i=>i.n===p.name);if(ex)ex.q++;else st.items.push({n:p.name,vid:p.id,q:1,price:p.price});st.pq="";draw()});
    R.querySelectorAll("[data-isq]").forEach(e=>e.oninput=()=>{const it=st.items[+e.dataset.isq];it.q=Math.max(1,+e.value||1);R.querySelector(`[data-ist="${e.dataset.isq}"]`).textContent=nf(it.q*it.price);money()});
    R.querySelectorAll("[data-ispr]").forEach(e=>e.oninput=()=>{const it=st.items[+e.dataset.ispr];it.price=num(e.value);R.querySelector(`[data-ist="${e.dataset.ispr}"]`).textContent=nf(it.q*it.price);money()});
    R.querySelectorAll("[data-isd]").forEach(e=>e.onclick=()=>{keep();st.items.splice(+e.dataset.isd,1);draw()});
    [["#cd-disc","disc"],["#cd-ship","ship"],["#cd-ck","ck"]].forEach(([s,k])=>{const e=R.querySelector(s);e.oninput=()=>{st[k]=num(e.value);money()};e.onblur=()=>{e.value=nf(st[k])}});
    R.querySelectorAll("[data-nt]").forEach(b=>b.onclick=()=>{keep();st.ntab=b.dataset.nt;draw()});
    // khuyến mãi CSKH đã duyệt (spcfg.js): bấm Áp thì cộng mức giảm vào ô Giảm giá, mỗi khuyến mãi một lần
    R.querySelectorAll("[data-kmap]").forEach(b=>b.onclick=()=>{keep();st.kmDone=st.kmDone||{};if(st.kmDone[b.dataset.kmap])return;st.kmDone[b.dataset.kmap]=1;st.disc+=+b.dataset.kmg||0;draw()});
    const vc=R.querySelector("#cd-vc");if(vc)vc.onchange=()=>{keep();st.voucher=vc.value.trim();draw()};
    // khách
    if(!c){let t=0;const q=$("#cdq");q.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{const v=q.value.trim();if(v.length<2){$("#cdres").innerHTML="";return}
      csApi("/search?q="+encodeURIComponent(v)).then(L=>{$("#cdres").innerHTML=L.filter(r=>!r.lock).map(r=>`<button class="cs-chip" data-pick="${r.phone}">${esc(r.name)} · ${esc(csPh(r.phone))}</button>`).join("")+`<button class="cs-chip" data-new="1">＋ Khách mới</button>`;
        $("#cdres").querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>{keep();pick(b.dataset.pick)});const nb=$("#cdres").querySelector("[data-new]");if(nb)nb.onclick=()=>{keep();st.newc={name:/\d/.test(v)?"":v,phone:v.replace(/\D/g,"")};st.r={};draw()}}).catch(csErr)},300)}}
    else if(st.newc){$("#cdold").onclick=()=>{keep();st.newc=null;st.r={};draw()};["#cd-nn","#cd-np"].forEach(x=>{const e=$(x);e.oninput=()=>{const rn=$("#cd-rn"),rp=$("#cd-rp");if(x==="#cd-nn"&&rn&&(!rn.value||rn.value===st.newc.name))rn.value=e.value;if(x==="#cd-np"&&rp&&(!rp.value||rp.value===st.newc.phone))rp.value=e.value;st.newc[x==="#cd-nn"?"name":"phone"]=e.value}})}
    else $("#cdchg").onclick=()=>{keep();st.c=null;st.r={};draw()};
    $("#cdok").onclick=async()=>{keep();const err=$("#cderr");if(!st.c&&!st.newc){err.textContent="Chọn khách hoặc thêm khách mới";return}if(st.newc&&(!st.newc.name.trim()||st.newc.phone.replace(/\D/g,"").length<9)){err.textContent="Khách mới cần tên và số điện thoại đủ 10 số";return}if(!st.items.length){err.textContent="Thêm sản phẩm";return}
      const addr={street:st.r.st,ward:st.r.wd,district:st.r.ds,province:st.r.pv},full=[addr.street,addr.ward,addr.district,addr.province].filter(Boolean).join(", ");
      if(!full){err.textContent="Cần địa chỉ nhận hàng";return}
      $("#cdok").disabled=true;$("#cdok").textContent="Đang gửi…";
      try{if(st.newc){const k=await csApi("/customer",{method:"POST",body:JSON.stringify({name:st.newc.name,phone:st.newc.phone,addr_street:addr.street,addr_ward:addr.ward,addr_district:addr.district,addr_province:addr.province,source:"Gọi điện / Zalo"})});st.c={phone:k.phone};st.newc=null}
        const r=await csApi("/order",{method:"POST",body:JSON.stringify({phone:st.c.phone,items:st.items.map(i=>({n:i.n,vid:i.vid||"",q:i.q,price:i.price})),recv_name:st.r.rn,recv_phone:st.r.rp,recv_addr:full,addr,save_addr:st.save,ship:st.ship,discount:st.disc,paid:st.ck,payment:st.ck>0?"CK":"COD",note:st.noteIn,note_print:st.notePr})});
        closeCM();CSK.orders=null;csAfterChange(st.c.phone);
        if(r.pos_id)toast(`Đã tạo đơn ${r.id}, đã gửi sang Poscake (#${r.pos_id})`);
        else crmModal("Đã lưu đơn "+esc(r.id),`<div class="note red">Poscake chưa nhận đơn: ${esc(r.error)}</div><p>Đơn đã lưu trên web. Lên đơn tay ở Poscake rồi ghi mã đơn Poscake ở mục <b>Đơn hàng</b> để tính doanh thu đúng người.</p><div class="acts" style="justify-content:flex-end"><button class="btn pri" onclick="closeCM()">Đã hiểu</button></div>`)}
      catch(e){$("#cdok").disabled=false;$("#cdok").textContent="Tạo đơn";err.textContent=e.message}}};
  const pick=ph=>csGetCus(ph).then(c=>{st.c=c;st.r={};if(!st.items.length){const lp=prods().find(p=>p.name===c.last_product);if(lp)st.items=[{n:lp.name,vid:lp.id,q:1,price:lp.price}]}draw()}).catch(csErr);
  csLoadProds().catch(e=>{CSK.prods={list:[],error:e.message}}).then(()=>{if(phone)pick(phone);else draw()});csLoadCombos();
}
/* ---------- Đơn hàng CSKH tạo ---------- */
/* Tiến trình đơn theo trạng thái trên Poscake: Mới → Xác nhận → Đóng hàng → Đã gửi → Giao thành công; hoàn / hủy hiện đỏ. */
function csPosPill(w){const s=w.pos_status,bad=[4,5,6,7,15].includes(s),st=w.delivered_day||s===3||s===16?4:s===2?3:[8,9,12,13].includes(s)?2:[1,11,20].includes(s)?1:0;
  return bad?`<span class="cs-ps red">${esc(w.pos_status_name||"Hủy")}</span>`:`<span class="cs-ps s${st}">${["Mới","Đã xác nhận","Đang đóng hàng","Đang giao","Giao thành công"][st]}</span>`}
function csPosSteps(w){const s=w.pos_status,n=w.pos_status_name||"Đang lấy trạng thái";
  const bad=[4,5,6,7,15].includes(s),st=w.delivered_day||s===3||s===16?4:s===2?3:[8,9,12,13].includes(s)?2:[1,11,20].includes(s)?1:0;
  const L=["Mới","Xác nhận","Đóng hàng","Đã gửi","Giao xong"];
  return `${bad?pill(n,"red"):`<div class="cs-stp">${L.map((t,i)=>`<span class="${i<=st?"on":""}${i===st?" cur":""}"><i></i>${t}</span>`).join("")}</div><div style="margin-top:4px;font-weight:600;font-size:12.5px">${esc(s===null||s===undefined?n:n)}</div>`}`}
function pCsDon(m){
  const month=pMonth();/* chị Hoa 07/12: tháng theo ô thời gian trên thanh trên cùng, không có ô chọn tháng riêng */
  if(CSK.me&&(!CSK.orders||CSK.orders.month!==month)&&!CSK.orders_busy){CSK.orders_busy=1;csApi("/orders?month="+month).then(r=>{CSK.orders={rows:r,month};CSK.orders_busy=0;csRe()}).catch(e=>{CSK.orders={error:e.message,month};CSK.orders_busy=0;csRe()})}
  csFrame(m,"Đơn hàng CSKH tạo","Gửi sang Poscake để kho đóng hàng như đơn thường",()=>{const O=CSK.orders;
    const head=`<div class="acts" style="justify-content:flex-end;margin-bottom:8px"><span class="pill p-blu">Tháng ${month.slice(5)}/${month.slice(0,4)}</span></div>`;
    if(!O||O.month!==month)return head+`<section class="card"><p class="hint">Đang tải…</p></section>`;if(O.error)return head+`<section class="card"><p>${esc(O.error)}</p></section>`;
    const it=w=>{try{return JSON.parse(w.items)}catch(e){return []}};
    return head+`<section class="card flush cs-cmp cs-don">${O.rows.length?tbl(["Mã đơn","Khách","Sản phẩm","Tổng tiền","Mã Poscake","Mã vận đơn","Trạng thái"].concat(csLead()?["CSKH"]:[]),O.rows.map(w=>{const I=it(w),all=I.map(i=>i.n+" × "+i.q).join(", ");return `<tr><td><b class="cs-lk">${esc(w.id)}</b><div class="hint">${csFd(w.day)}</div></td><td class="clk" data-csopen="${w.phone}" title="${esc(w.recv_addr||"")}"><b>${esc(w.cus_name||w.recv_name)}</b><div class="hint">${esc(csPh(w.recv_phone))}</div></td><td title="${esc(all)}">${I.length?esc(I[0].n)+" × "+I[0].q+(I.length>1?` <span class="hint">+${I.length-1} SP</span>`:""):"—"}</td><td class="n">${nf(w.total)}</td>${w.pos_id?`<td>#${esc(w.pos_id)}</td><td>${w.ship_code?`${esc(w.ship_code)}${w.carrier?`<div class="hint">${esc(w.carrier)}</div>`:""}`:`<span class="hint">—</span>`}</td><td>${csPosPill(w)}</td>`:`<td colspan="3"><span class="cs-ps red">Chưa gửi được</span> <button class="btn sm" data-csres="${esc(w.id)}">Gửi lại</button> <button class="btn sm" data-cspos="${esc(w.id)}">Đã lên tay, ghi mã</button><div class="hint">${esc(w.pos_error)}</div></td>`}${csLead()?`<td>${esc(w.by_name)}</td>`:""}</tr>`})):`<p class="hint pad">Chưa có đơn nào trong tháng. Bấm ＋ Tạo đơn ở trên.</p>`}</section>`});
  m.querySelectorAll("[data-csres]").forEach(b=>b.onclick=()=>{b.disabled=true;csApi("/order/"+b.dataset.csres+"/resend",{method:"POST"}).then(r=>{toast(r.pos_id?"Đã gửi sang Poscake #"+r.pos_id:"Vẫn chưa gửi được: "+r.error);CSK.orders=null;renderMain()}).catch(e=>{b.disabled=false;csErr(e)})});
  m.querySelectorAll("[data-cspos]").forEach(b=>b.onclick=()=>{crmModal("Ghi mã đơn Poscake · "+esc(b.dataset.cspos),`<label class="cs-fl"><span>Mã đơn trên Poscake</span><input id="cspid" inputmode="numeric"></label><div id="cspe" class="err"></div><div class="acts" style="justify-content:flex-end;margin-top:10px"><button class="btn" onclick="closeCM()">Hủy</button><button class="btn pri" id="cspok">Lưu</button></div>`);
    $("#cspok").onclick=()=>csApi("/order/"+b.dataset.cspos+"/pos",{method:"PUT",body:JSON.stringify({pos_id:$("#cspid").value})}).then(()=>{closeCM();toast("Đã ghi mã");CSK.orders=null;renderMain()}).catch(e=>{$("#cspe").textContent=e.message})});
}

/* ---------- Chia khách ---------- */
function pCsChia(m){
  const kind=CSK.chiaKind;
  if(CSK.me&&csLead()&&(!CSK.chia||CSK.chia.kind!==kind)&&!CSK.chia_busy){CSK.chia_busy=1;csApi("/chia?kind="+kind).then(r=>{CSK.chia={...r,kind};CSK.chia_busy=0;csRe()}).catch(e=>{CSK.chia={error:e.message,kind};CSK.chia_busy=0;csRe()})}
  csFrame(m,"Chia khách","Khách chưa có CSKH phụ trách",()=>{if(!csLead())return `<section class="card"><p>Chỉ Lead Sale, CEO chia khách.</p></section>`;const C=CSK.chia,S=CSK.me.settings,staff=CSK.me.staff||[];
    if(!C||C.kind!==kind)return `<section class="card"><p class="hint">Đang tải…</p></section>`;if(C.error)return `<section class="card"><p>${esc(C.error)}</p></section>`;
    if(kind==="moi"&&!C.moi){CSK.chiaKind="cu";setTimeout(renderMain);return `<section class="card"><p class="hint">Đang tải…</p></section>`}
    const n=kind==="moi"?C.moi:C.cu,cs=staff.map(s=>[s.id,s.name]);
    return `<p class="hint cs-ckh">${S.chia==="auto"?"Đang bật Web tự chia: mỗi sáng web tự giao khách mới, danh sách dưới là khách còn sót.":"Đang để Lead Sale chia tay."} Khách từng có người chăm được trả về người cũ. Đổi cách chia ở Cài đặt.</p>
    ${staff.length?"":`<div class="note red">Chưa có nhân sự CSKH nào: xếp nhân sự vào phòng CSKH / Sale Kênh bán lẻ hoặc cấp quyền "Chăm sóc khách lẻ" ở Tài khoản & phân quyền.</div>`}
    <section class="card flush cs-ckc cs-cmp"><div class="cs-ckt"><div class="cs-tabs">${C.moi?`<button data-csck="moi" class="${kind==="moi"?"on":""}">Khách mới <em>${nf(C.moi||0)}</em></button>`:""}<button data-csck="cu" class="${kind==="cu"?"on":""}">Khách cũ <em>${nf(C.cu||0)}</em></button></div><span class="cs-sp"></span>
      <span class="cs-pkc" hidden>Đã chọn: <b id="cspkn">0</b><button type="button" id="cspkx" title="Bỏ chọn">✕</button></span><span class="cs-pkw" hidden><button type="button" class="btn" id="cspkq"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg> Cập nhật nhanh</button><div class="cs-pkm" hidden><div class="hint">Giao khách đã chọn cho</div>${cs.map(([id,nm])=>`<button type="button" data-cspkto="${id}">${esc(nm)}</button>`).join("")}</div></span>
      <button class="btn" id="csauto" ${C.rows.length&&staff.length?"":"disabled"} title="Chia xoay vòng đều cho CSKH đang nhận khách; hoặc chọn từng khách ở cột Giao cho rồi bấm Lưu phân chia">Chia đều ${nf(n)} khách</button>
      <select id="csrel" title="Chọn CSKH để thu hồi">${opt([["","Mọi CSKH"]].concat(cs),"")}</select><button class="btn" id="csrelb" title="Đưa khách đã chia mà chưa có lần gọi nào về lại chưa chia (chia nhầm, người nghỉ)">Thu hồi khách chưa gọi</button></div>
    ${C.rows.length?tbl([`<input type="checkbox" id="csckall" title="Chọn cả danh sách">`,"Khách","SĐT","Địa chỉ","Mua gần nhất","Ngày mua","Số đơn","Nguồn","Giao cho"],C.rows.map(c=>`<tr><td style="width:34px"><input type="checkbox" data-cspk="${c.phone}"></td><td class="cnm" title="${esc(c.name||"")}"><b>${esc(c.name||"(chưa có tên)")}</b></td><td>${esc(csPh(c.phone))}</td><td class="cad" title="${esc(csAddr(c))}">${esc(csAddr(c))||"—"}</td><td class="cad" title="${esc(c.last_product||"")}">${esc(c.last_product||"—")}</td><td>${csFd(c.last_order_day)}</td><td class="n">${nf(c.order_count)}</td><td class="csr" title="${esc(c.source||"")}">${esc(c.source||"—")}</td><td style="min-width:150px"><select class="cs-as" data-csas="${c.phone}">${opt([["","Chọn CSKH"]].concat(cs),c.owner_prev&&staff.some(s=>s.id===c.owner_prev)?c.owner_prev:"")}</select></td></tr>`))+`<div class="cs-ckf"><span class="hint">${nf(C.rows.length)} khách${n>C.rows.length?" (hiện 500 khách mua gần nhất)":""}</span><button class="btn pri" id="cssave" title="Lưu theo cột Giao cho từng dòng">Lưu phân chia</button></div>`:`<div class="cs-cke">Không còn ${kind==="moi"?"khách mới":"khách cũ"} nào chưa chia.</div>`}</section>`});
  m.querySelectorAll("[data-csck]").forEach(b=>b.onclick=()=>{CSK.chiaKind=b.dataset.csck;renderMain()});
  const rb=m.querySelector("#csrelb");if(rb)rb.onclick=()=>{const o=m.querySelector("#csrel").value,nm=o?(m.querySelector("#csrel").selectedOptions[0].textContent):"mọi CSKH";crmModal("Thu hồi khách chưa gọi",`<p>Đưa toàn bộ khách đã chia cho <b>${esc(nm)}</b> mà chưa có lần gọi nào về lại <b>Chưa chia</b>. Khách đã gọi, đã tạo đơn, khách thêm tay giữ nguyên.</p><div class="acts" style="justify-content:flex-end"><button class="btn" onclick="closeCM()">Hủy</button><button class="btn pri" id="csrelok">Thu hồi</button></div>`);$("#csrelok").onclick=()=>{$("#csrelok").disabled=true;csApi("/chia/thu-hoi",{method:"POST",body:JSON.stringify({owner_id:o})}).then(r=>{closeCM();toast(`Đã thu hồi ${nf(r.released)} khách`);CSK.chia=null;CSKD.c={};CSK.today=null;CSK.list=null;renderMain()}).catch(e=>{closeCM();csErr(e)})}};
  const a=m.querySelector("#csauto");if(a)a.onclick=()=>{a.disabled=true;csApi("/chia",{method:"POST",body:JSON.stringify({auto:true,kind})}).then(r=>{toast(`Đã chia ${nf(r.assigned)} khách`);CSK.chia=null;CSKD.c={};CSK.today=null;renderMain()}).catch(e=>{a.disabled=false;csErr(e)})};
  const pk=()=>[...m.querySelectorAll("[data-cspk]:checked")].map(x=>x.dataset.cspk),pc=m.querySelector(".cs-pkc"),pw=m.querySelector(".cs-pkw"),pm=m.querySelector(".cs-pkm"),pkUp=()=>{const n=pk().length;if(!pc)return;pc.hidden=pw.hidden=!n;if(!n)pm.hidden=true;m.querySelector("#cspkn").textContent=nf(n)};
  const pq=m.querySelector("#cspkq");if(pq)pq.onclick=()=>{pm.hidden=!pm.hidden};
  m.querySelectorAll("[data-cspk]").forEach(x=>x.onchange=pkUp);const ca=m.querySelector("#csckall");if(ca)ca.onchange=()=>{m.querySelectorAll("[data-cspk]").forEach(x=>x.checked=ca.checked);pkUp()};
  const px=m.querySelector("#cspkx");if(px)px.onclick=()=>{m.querySelectorAll("[data-cspk]").forEach(x=>x.checked=false);if(ca)ca.checked=false;pkUp()};
  m.querySelectorAll("[data-cspkto]").forEach(b=>b.onclick=()=>{const ph=pk();if(!ph.length)return;const as={};ph.forEach(x=>as[x]=b.dataset.cspkto);m.querySelectorAll("[data-cspkto]").forEach(x=>x.disabled=true);csApi("/chia",{method:"POST",body:JSON.stringify({assign:as})}).then(r=>{toast(`Đã giao ${nf(r.assigned)} khách cho ${b.textContent}`);CSK.chia=null;CSKD.c={};CSK.today=null;renderMain()}).catch(e=>{m.querySelectorAll("[data-cspkto]").forEach(x=>x.disabled=false);csErr(e)})});
  const s=m.querySelector("#cssave");if(s)s.onclick=()=>{const as={};m.querySelectorAll("[data-csas]").forEach(x=>{if(x.value)as[x.dataset.csas]=x.value});if(!Object.keys(as).length){toast("Chọn CSKH cho khách");return}
    s.disabled=true;csApi("/chia",{method:"POST",body:JSON.stringify({assign:as})}).then(r=>{toast(`Đã giao ${nf(r.assigned)} khách`);CSK.chia=null;CSKD.c={};CSK.today=null;renderMain()}).catch(e=>{s.disabled=false;csErr(e)})};
}

/* ---------- Báo cáo ---------- */
function pCsBc(m){
  const month=pMonth();/* chị Hoa 07/12: tháng theo ô thời gian trên thanh trên cùng, không có ô chọn tháng riêng */
  if(CSK.me&&csLead()&&(!CSK.rep||CSK.rep.month!==month)&&!CSK.rep_busy){CSK.rep_busy=1;csApi("/report?month="+month).then(r=>{CSK.rep=r;CSK.rep_busy=0;csRe()}).catch(e=>{CSK.rep={error:e.message,month};CSK.rep_busy=0;csRe()})}
  csFrame(m,"Báo cáo CSKH","Theo nhân viên, theo tháng",()=>{if(!csLead())return `<section class="card"><p>Chỉ Lead Sale, CEO xem báo cáo.</p></section>`;const R=CSK.rep;
    const head=`<div class="acts" style="justify-content:flex-end;margin-bottom:8px"><span class="pill p-blu">Tháng ${month.slice(5)}/${month.slice(0,4)}</span></div>`;
    if(!R||R.month!==month)return head+`<section class="card"><p class="hint">Đang tải…</p></section>`;if(R.error)return head+`<section class="card"><p>${esc(R.error)}</p></section>`;
    return head+`<section class="card flush">${tbl(["CSKH","Khách phụ trách","Đã gọi","Bắt máy","Đơn CSKH","Doanh thu CSKH","Trung bình 1 đơn","Quá hạn"],R.rows.map(r=>`<tr><td><b>${esc(r.name||"(chưa rõ tên)")}</b></td><td class="n">${nf(r.khach)}</td><td class="n">${nf(r.goi)}</td><td class="n">${nf(r.bat)}</td><td class="n">${nf(r.don)}</td><td class="n">${nf(r.dt)}</td><td class="n">${nf(r.tb)}</td><td class="n"${r.qua>4?' style="color:#c0352b;font-weight:700"':""}>${nf(r.qua)}</td></tr>`))}</section>
    <p class="hint">Doanh thu CSKH = đơn của khách giao thành công, tạo trong 7 ngày sau cuộc gọi "Đã chốt đơn" của CSKH đó, hoặc đơn CSKH tạo trên web. Không nhập tay. Đã gọi, bắt máy tính theo số khách.</p>
    <div class="cs-g2"><section class="card"><h2>Kết quả cuộc gọi</h2>${R.results.length?tbl(["Kết quả","Số lần"],R.results.map(x=>`<tr><td>${esc(x.result)}</td><td class="n">${nf(x.n)}</td></tr>`)):`<p class="hint">Chưa có.</p>`}</section>
     <section class="card"><h2>Khách từ chối vì</h2>${R.reasons.length?tbl(["Lý do","Số lần"],R.reasons.map(x=>`<tr><td>${esc(x.reason||"Không ghi")}</td><td class="n">${nf(x.n)}</td></tr>`)):`<p class="hint">Chưa có.</p>`}</section></div>
    <section class="card"><h2>Câu hỏi khó của khách</h2>${R.questions.length?`<ul>${R.questions.map(q=>`<li>${esc(q.question)} <span class="hint">· ${esc(q.by_name)} ${csFd(q.day)}</span></li>`).join("")}</ul>`:`<p class="hint">Chưa có.</p>`}</section>`});
}

/* ---------- Cài đặt ---------- */
/* Nhân viên Poscake của từng người tạo đơn (chị Hoa 16/11: đơn chị tạo bị Poscake gán cho người khác vì tên không trùng). */
function csPosMapBlock(m){const box=document.createElement("section");box.className="card";box.id="csposmap";
  const ppl=[{id:CSK.me.me.id,name:CSK.me.me.name}].concat((CSK.me.staff||[]).filter(s=>s.id!==CSK.me.me.id));
  const P=CSK.posmap;
  box.innerHTML=`<h2>Người tạo đơn trên Poscake</h2><p class="hint">Đơn tạo từ web gửi sang Poscake ghi "Phân công cho" và "Nhân viên chăm sóc" là người chọn ở đây. Để trống thì web tìm nhân viên Poscake trùng tên; không trùng ai thì Poscake tự chia.</p>`+
    (!P||P.busy?`<p class="hint">Đang tải danh sách nhân viên Poscake…</p>`:P.error?`<p class="err">${esc(P.error)}</p>`:
    `<table><tbody>${ppl.map(u=>`<tr><td>${esc(u.name)}</td><td><select data-posmap="${esc(u.id)}" style="width:auto"><option value="">Trùng tên (tự khớp)</option>${P.users.map(x=>`<option value="${esc(x.id)}" ${P.map[u.id]===x.id?"selected":""}>${esc(x.name)}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>
     <div class="acts" style="justify-content:flex-end;margin-top:8px"><button class="btn pri" id="csposmapsv">Lưu</button></div>`);
  const old=m.querySelector("#csposmap");if(old)old.replaceWith(box);else{const cards=m.querySelectorAll("section.card");const last=cards[cards.length-1];if(last)last.insertAdjacentElement("afterend",box);else m.appendChild(box)}
  if(!P){CSK.posmap={users:[],map:{},busy:1};csApi("/pos-map").then(r=>{CSK.posmap=r;if(PAGE==="cs_cd")csPosMapBlock(m)}).catch(e=>{CSK.posmap={users:[],map:{},error:e.message};if(PAGE==="cs_cd")csPosMapBlock(m)});return}
  const sv=box.querySelector("#csposmapsv");if(sv)sv.onclick=()=>{const map={};box.querySelectorAll("[data-posmap]").forEach(x=>{if(x.value)map[x.dataset.posmap]=x.value});sv.disabled=true;
    csApi("/pos-map",{method:"PUT",body:JSON.stringify({map})}).then(r=>{CSK.posmap.map=r.map;sv.disabled=false;toast("Đã lưu")}).catch(e=>{sv.disabled=false;csErr(e)})}}
function pCsCd(m){
  csFrame(m,"Cài đặt CSKH","Chia khách, kéo khách từ Poscake, hạng khách, chu kỳ sản phẩm",()=>{if(!csLead())return `<section class="card"><p>Chỉ Lead Sale, CEO sửa cài đặt.</p></section>`;
    const S=CSK.me.settings,staff=CSK.me.staff||[],bf=CSK.me.backfill;const cyc=Object.entries(S.cycles).sort((a,b)=>a[0].localeCompare(b[0],"vi"));
    const radio=(v,t,sub)=>`<label class="cs-chip${S.chia===v?" on":""}" style="display:flex;gap:8px;align-items:flex-start;border-radius:12px;padding:9px 12px"><input type="radio" name="cschia" value="${v}" ${S.chia===v?"checked":""} style="width:auto;margin-top:3px"><span><b>${t}</b><br><span class="hint" style="font-weight:500">${sub}</span></span></label>`;
    return `<section class="card"><h2>Chia khách mới</h2><div class="cs-f">${radio("auto","Web tự chia","Mỗi sáng sau khi kéo đơn, chia xoay vòng đều cho CSKH đang nhận khách")}${radio("tay","Lead Sale chia tay","Khách mới nằm chờ ở mục Chia khách")}</div>
     <div class="cs-f" style="margin-top:10px"><label class="cs-fl"><span>Khách từng có người chăm</span><select id="cs-kc">${opt([["cu","Trả về đúng CSKH cũ"],["moi","Chia như khách mới"]],S.khachCu)}</select></label></div>
     <div class="cs-fl" style="margin-top:10px"><span>CSKH đang nhận khách (bỏ chọn khi nghỉ phép)</span><div class="cs-chips">${staff.length?staff.map(s=>`<label class="cs-chip${S.staffOff.includes(s.id)?"":" on"}"><input type="checkbox" data-cson="${s.id}" ${S.staffOff.includes(s.id)?"":"checked"} style="width:auto"> ${esc(s.name)}${s.lead?" (Lead)":""}</label>`).join(""):`<span class="hint">Chưa có ai. Xếp nhân sự vào phòng CSKH / Sale Kênh bán lẻ, hoặc cấp quyền "Chăm sóc khách lẻ" ở Tài khoản & phân quyền.</span>`}</div></div></section>
    <section class="card"><h2>Kéo khách từ Poscake</h2>
     <p class="hint" style="margin-top:0">Mỗi sáng 7h web tự kéo lại đơn Facebook giao thành công của 7 ngày gần nhất (khoảng 150–300 đơn mỗi ngày; kéo trùng không bị đếm hai lần, lỡ một sáng lỗi mạng vẫn không sót). Dữ liệu cũ hơn chỉ kéo khi bấm ở dưới.</p>
     <div class="acts"><button class="btn" id="cspull">Kéo đơn mới ngay</button></div>
     <div class="cs-sec" style="margin-top:10px">Kéo dữ liệu cũ</div>
     <div class="cs-f3"><label class="cs-fl"><span>Từ ngày</span><input type="date" id="cs-bf-from" value="${esc(bf&&bf.from||"")}" max="${csToday()}"></label><label class="cs-fl"><span>Đến ngày</span><input type="date" id="cs-bf-to" value="${esc(bf&&bf.to||csToday())}" max="${csToday()}"></label><div class="cs-fl"><span>&nbsp;</span>${bf&&bf.active?`<button class="btn" id="csbfstop">Dừng kéo</button>`:`<button class="btn pri" id="csbfgo">Bắt đầu kéo</button>`}</div></div>
     <div style="margin-top:8px">${bf&&bf.active?`<div class="note">Đang kéo từ ${csFd(bf.from||bf.target)} đến ${csFd(bf.to||"")}: đã xong tới ngày <b>${csFd(bf.cursor)}</b>, còn khoảng ${nf(Math.max(0,csDiff(bf.cursor,bf.target)))} ngày. Máy chủ tự kéo tiếp 4 ngày mỗi 15 phút (khoảng 16 ngày mỗi giờ), không cần để máy mở.</div>`:bf&&bf.from?`<p class="hint">Lần kéo gần nhất: ${csFd(bf.from)} – ${csFd(bf.to||"")}${bf.cursor<=bf.target?", đã xong":", đã dừng ở ngày "+csFd(bf.cursor)}.</p>`:""}${bf&&bf.last?`<div class="hint">${esc(bf.last)}</div>`:""}</div></section>
    <section class="card"><h2>Hạng khách</h2><p class="hint" style="margin-top:0">Xếp từ hạng cao xuống. Khách đạt <b>số đơn</b> hoặc <b>tổng mua</b> của hạng nào thì vào hạng đó; không đạt hạng nào là "Thường". Trong hồ sơ vẫn gán hạng tay được.</p>
     <div id="cstiers">${S.tiers.map((t,i)=>`<div class="cs-it"><input data-tn="${i}" value="${esc(t.n)}" placeholder="Tên hạng" style="flex:1;width:auto;text-align:left"><span class="hint">từ</span><input data-to="${i}" type="number" min="0" value="${t.o}"><span class="hint">đơn hoặc</span><input data-ts="${i}" inputmode="numeric" value="${t.s?nf(t.s):""}" style="width:120px"><span class="hint">đ</span></div>`).join("")}</div>
     <div class="acts"><button class="btn sm" id="cstieradd">＋ Thêm hạng</button></div></section>
    <section class="card"><h2>Chỉ tiêu và lịch gọi</h2><div class="cs-f3"><label class="cs-fl"><span>Gọi khách mới sau khi giao (ngày)</span><input type="number" id="cs-first" min="0" value="${S.firstCallDays}"></label><label class="cs-fl"><span>Chỉ tiêu doanh thu CSKH / tháng cả nhóm (đồng)</span><input id="cs-kpi" inputmode="numeric" value="${S.kpi?nf(S.kpi):""}"></label></div></section>
    <section class="card"><h2>Chu kỳ dùng hết sản phẩm</h2><p class="hint">Số ngày khách thường dùng hết một sản phẩm, để web đưa khách vào mục "Đến kỳ mua lại" và gợi ý ngày gọi. Sản phẩm chưa ghi thì tính <input type="number" id="cs-defc" value="${S.defaultCycle}" style="width:70px"> ngày.</p>
     <div id="cscyc">${cyc.map(([p,n],i)=>`<div class="cs-it"><input data-cycn="${i}" value="${esc(p)}" style="flex:1;width:auto;text-align:left"><input data-cycd="${i}" type="number" min="1" value="${n}"><span class="hint">ngày</span></div>`).join("")}</div>
     <div class="acts"><select id="cs-addp"><option value="">＋ Thêm sản phẩm…</option></select></div></section>
    <div class="acts" style="justify-content:flex-end"><button class="btn pri" id="cssv">Lưu cài đặt</button></div>`});
  if(!csLead()||!CSK.me)return;
  csPosMapBlock(m);csItyBlock(m);
  m.querySelectorAll("input[name=cschia]").forEach(r=>r.onchange=()=>{m.querySelectorAll("input[name=cschia]").forEach(x=>x.closest("label").classList.toggle("on",x.checked))});
  m.querySelectorAll("[data-cson]").forEach(c=>c.onchange=()=>c.closest("label").classList.toggle("on",c.checked));
  const ap=m.querySelector("#cs-addp");if(ap){csLoadProds().then(r=>{const have=new Set(Object.keys(CSK.me.settings.cycles));const names=[...new Set((r.list||[]).map(p=>p.name.split(" - ")[0]))].filter(n=>!have.has(n));ap.innerHTML=`<option value="">＋ Thêm sản phẩm…</option>`+opt(names,"")}).catch(()=>{});
    ap.onchange=()=>{if(!ap.value)return;const box=m.querySelector("#cscyc"),i=box.children.length;box.insertAdjacentHTML("beforeend",`<div class="cs-it"><input data-cycn="${i}" value="${esc(ap.value)}" style="flex:1;width:auto;text-align:left"><input data-cycd="${i}" type="number" min="1" value="30"><span class="hint">ngày</span></div>`);ap.value=""}}
  const csAfterPull=()=>{CSK.me=null;CSK.today=null;CSKD.c={};CSK.chia=null;CSK.list=null;csLoadMe().then(csRe)};
  m.querySelector("#cspull").onclick=e=>{const b=e.target;b.disabled=true;b.textContent="Đang kéo…";csApi("/pull",{method:"POST"}).then(r=>{toast("Đã kéo: "+r.recent.map(x=>x.note).join(" · "));csAfterPull()}).catch(er=>{b.disabled=false;b.textContent="Kéo đơn mới ngay";csErr(er)})};
  const go=m.querySelector("#csbfgo");if(go)go.onclick=()=>{const f=m.querySelector("#cs-bf-from").value,t=m.querySelector("#cs-bf-to").value;if(!f){toast("Chọn từ ngày");return}
    go.disabled=true;go.textContent="Đang bắt đầu…";csApi("/pull-range",{method:"POST",body:JSON.stringify({from:f,to:t})}).then(r=>{toast("Đã bắt đầu kéo. "+(r.first&&r.first.note||""));csAfterPull()}).catch(er=>{go.disabled=false;go.textContent="Bắt đầu kéo";csErr(er)})};
  const sp=m.querySelector("#csbfstop");if(sp)sp.onclick=()=>{sp.disabled=true;csApi("/pull-stop",{method:"POST"}).then(()=>{toast("Đã dừng kéo");csAfterPull()}).catch(er=>{sp.disabled=false;csErr(er)})};
  m.querySelector("#cstieradd").onclick=()=>{const box=m.querySelector("#cstiers"),i=box.children.length;box.insertAdjacentHTML("beforeend",`<div class="cs-it"><input data-tn="${i}" placeholder="Tên hạng" style="flex:1;width:auto;text-align:left"><span class="hint">từ</span><input data-to="${i}" type="number" min="0" value="0"><span class="hint">đơn hoặc</span><input data-ts="${i}" inputmode="numeric" style="width:120px"><span class="hint">đ</span></div>`)};
  m.querySelector("#cssv").onclick=e=>{const cyc={};m.querySelectorAll("[data-cycn]").forEach(x=>{const d=m.querySelector(`[data-cycd="${x.dataset.cycn}"]`);if(x.value.trim()&&d&&+d.value>0)cyc[x.value.trim()]=+d.value});
    const on=new Set([...m.querySelectorAll("[data-cson]")].filter(x=>x.checked).map(x=>x.dataset.cson));
    const b={chia:(m.querySelector("input[name=cschia]:checked")||{}).value||"tay",khachCu:m.querySelector("#cs-kc").value,staffOff:(CSK.me.staff||[]).map(s=>s.id).filter(id=>!on.has(id)),tiers:[...m.querySelectorAll("[data-tn]")].map(x=>{const i=x.dataset.tn;return {n:x.value.trim(),o:+(m.querySelector(`[data-to="${i}"]`).value||0),s:+(m.querySelector(`[data-ts="${i}"]`).value.replace(/\D/g,"")||0)}}).filter(t=>t.n),firstCallDays:+m.querySelector("#cs-first").value,kpi:+m.querySelector("#cs-kpi").value.replace(/\D/g,"")||0,defaultCycle:+m.querySelector("#cs-defc").value,cycles:cyc};
    e.target.disabled=true;csApi("/settings",{method:"PUT",body:JSON.stringify(b)}).then(s=>{CSK.me.settings=s;toast("Đã lưu cài đặt");CSKD.c={};CSK.today=null;renderMain()}).catch(er=>{e.target.disabled=false;csErr(er)})};
}

/* Đơn CSKH theo ngày tạo, để số Facebook Ads (dtcalc.js dtFbNgay) trừ ra. Tải một lần khi mở web, 30 phút làm mới. */
const CSFB={days:null,at:0,busy:0};
function csFbMinus(day){if(!CSFB.days&&!CSFB.busy&&Date.now()-CSFB.at>60000&&typeof svApi==="function"){CSFB.busy=1;CSFB.at=Date.now();
    csApi("/fb-days").then(r=>{CSFB.days=(r&&r.days)||{};CSFB.busy=0;if(Object.keys(CSFB.days).length&&typeof DTS!=="undefined"){DTS.fbAt="";try{dtSyncFb()}catch(e){}if(typeof dtRe==="function")dtRe()}}).catch(()=>{CSFB.busy=0})}
  if(CSFB.days&&Date.now()-CSFB.at>1800000){CSFB.days=null}
  return CSFB.days?CSFB.days[day]||null:null}

/* ---------- Gắn vào web: trang, menu, quyền ---------- */
Object.assign(PAGES,{cs_tq:pCsTq,cs_today:pCsToday,cs_kh:pCsKh,cs_don:pCsDon,cs_chia:pCsChia,cs_bc:pCsBc,cs_cd:pCsCd});
/* Quản trị › Điều hành CEO › Kênh bán hàng › CSKH cũ (chị Hoa 16/11): báo cáo riêng của mảng CSKH, không chung Facebook Ads. */
/* Quản trị › Điều hành CEO › Kênh bán hàng › CSKH: báo cáo kinh doanh CSKH theo kỳ (chị Hoa 16/11), không chung Facebook Ads. */
PAGES.cskh_cu=function(m){csCss();
  if(!CSK.me){m.innerHTML=H("CSKH","Báo cáo kinh doanh CSKH")+(CSK.err?`<section class="card"><p>${esc(CSK.err)}</p></section>`:`<section class="card"><p class="hint">Đang tải…</p></section>`);
    if(!CSK.err)csLoadMe().then(()=>{if(PAGE==="cskh_cu")renderMain()}).catch(()=>{if(PAGE==="cskh_cu")renderMain()});return}
  m.innerHTML=H("CSKH","Kết quả kinh doanh CSKH · "+pLabel()+" · đơn Facebook nguồn CSKH, tách riêng khỏi Facebook Ads")+csKdHtml("cskh_cu");csKdBind(m)};
/* Trang "Chăm sóc khách hàng" cũ ở Kênh bán lẻ (chỉ ghi "Sắp triển khai") nay mở Tổng quan CSKH. */
PAGES.fb_cskh=pCsTq;
/* Quyền ở Tài khoản & phân quyền. */
if(typeof PERMS!=="undefined"&&!PERMS.some(g=>g[0]==="CSKH khách lẻ"))PERMS.push(["CSKH khách lẻ",[["cskh.lam","Chăm sóc khách lẻ được chia (CSKH)"],["cskh.quanly","Chia khách, xem mọi khách, báo cáo, cài đặt CSKH (Lead Sale)"]]]);
const csSee=u=>!!u&&(u.role==="admin"||["CSKH","B2C","BDH"].includes(u.phongBan)||can(u,"cskh.lam")||can(u,"cskh.quanly"));
const csLeadSee=u=>!!u&&(u.role==="admin"||can(u,"cskh.quanly")||(["CSKH","B2C"].includes(u.phongBan)&&["lead","truongphong"].includes(u.role)));
/* Menu (chị Hoa 11/11: không để hai chỗ). CSKH nằm trong Kinh doanh: nhóm "Chăm sóc khách hàng" thay dòng fb_cskh cũ ở Kênh bán lẻ.
   Web quản trị / không có mục Kinh doanh thì vẫn vào được qua trang fb_cskh (PAGES.fb_cskh = Tổng quan CSKH). */
{const kd=MODULES.find(x=>x.k==="kd")||MODULES.find(x=>x.k==="b2c");
 if(kd){const g0=kd.groups;kd.groups=()=>{let G=[];try{G=g0()}catch(e){}
   G=G.map(([n,its])=>[n,its.filter(x=>x&&x[0]!=="fb_cskh")]).filter(x=>x[1].length);
   if(!csSee(ME))return G;if(!CSK.me&&!CSK.meBusy&&!CSK.err)csLoadMe().then(()=>{if(typeof render==="function"&&!(typeof svTyping==="function"&&svTyping()))render()}).catch(()=>{});
   const n=()=>{const T=CSK.today&&CSK.today.rows;return T?T.filter(r=>["qua","nay","moi"].includes(r.state)).length||"":""};
   const CS=["Chăm sóc khách hàng",[MI("cs_tq","Tổng quan CSKH"),MI("cs_today","Việc hôm nay",null,n),MI("cs_kh","Khách hàng"),MI("cs_don","Đơn hàng CSKH"),MI("cs_chia","Chia khách",csLeadSee),MI("cs_cd","Cài đặt CSKH",csLeadSee)].filter(x=>!x[2]||x[2](ME))];
   const at=G.findIndex(x=>x[0]==="Kênh bán lẻ");if(at>=0)G.splice(at+1,0,CS);else G.unshift(CS);return G}}}

window.NO_PP=window.NO_PP||new Set();["cs_today","cs_kh"].forEach(k=>NO_PP.add(k));

/* ---------- Tổng đài ITY: gọi ngay trên web (chị Hoa duyệt demo 17/11) ----------
   Máy nhánh dùng chung (CSKH làm theo ca). Web biết ai đang đăng nhập nên cuộc gọi ghi đúng người.
   Dùng thư viện JsSIP như tài liệu ITY. Gọi xong tự mở ô ghi kết quả, điền sẵn thời lượng. Ghi âm làm sau khi ITY trả lời. */
const ITY={st:"",cfg:null,ua:null,sess:null,why:""};
const csItyFmt=s=>String(Math.floor((s||0)/60)).padStart(2,"0")+":"+String((s||0)%60).padStart(2,"0");
function csItyDot(){if(!ITY.cfg||!ITY.cfg.pass)return "";const t={on:["#22a45d","📞 Sẵn sàng gọi"],wait:["#e0a800","📞 Đang nối tổng đài…"],err:["#d93a2f","📞 Chưa nối được tổng đài"],off:["#c9ccd6","📞 Mất kết nối tổng đài"]}[ITY.st]||["#c9ccd6","📞 Tổng đài"];
  return `<span class="cs-ity cs-ity2" title="${esc(t[1].replace("📞 ","")+" · "+(ITY.why||("Máy nhánh "+ITY.cfg.ext)))}" style="color:${t[0]};border-color:${t[0]}55"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg></span>`}
function csItySet(st,why){ITY.st=st;ITY.why=why||"";document.querySelectorAll(".cs-ity").forEach(e=>{const w=document.createElement("span");w.innerHTML=csItyDot();if(w.firstChild)e.replaceWith(w.firstChild)})}
function csItyStart(){if(ITY.st||!CSK.me)return;ITY.st="wait";
  csApi("/ity").then(cfg=>{ITY.cfg=cfg;if(!cfg.pass){ITY.st="none";return}csRe();
    const go=()=>{try{const sock=new JsSIP.WebSocketInterface(cfg.wss);
      const ua=new JsSIP.UA({sockets:[sock],uri:"sip:"+cfg.ext+"@"+cfg.domain,password:cfg.pass,register:true,session_timers:false});
      ua.on("registered",()=>csItySet("on"));ua.on("unregistered",()=>csItySet("off"));
      ua.on("registrationFailed",e=>csItySet("err",(e&&e.cause)||""));ua.on("disconnected",()=>{if(ITY.st==="on")csItySet("off","Mất mạng tới tổng đài, đang nối lại")});
      ITY.ua=ua;ua.start()}catch(er){csItySet("err",er.message)}};
    if(window.JsSIP)return go();const sc=document.createElement("script");sc.src="https://cdnjs.cloudflare.com/ajax/libs/jssip/3.12.0/jssip.min.js";
    sc.integrity="sha512-r/56cPG6CuT9+qu+thVVk1snQ23fyL+SjiH26g4IJJIcTIUBTNMM3O92xzZ7oJ2wjj1oZilCUtPgovgQ14A0dg==";sc.crossOrigin="anonymous";
    sc.onload=go;sc.onerror=()=>csItySet("err","Không tải được bộ gọi điện");document.head.appendChild(sc)}).catch(()=>{ITY.st="none"})}
const CSI={"gift":"<svg viewBox=\"0 0 24 24\"><polyline points=\"20 12 20 22 4 22 4 12\"/><rect x=\"2\" y=\"7\" width=\"20\" height=\"5\"/><line x1=\"12\" y1=\"22\" x2=\"12\" y2=\"7\"/><path d=\"M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z\"/><path d=\"M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z\"/></svg>","list":"<svg viewBox=\"0 0 24 24\"><line x1=\"9\" y1=\"6\" x2=\"21\" y2=\"6\"/><line x1=\"9\" y1=\"12\" x2=\"21\" y2=\"12\"/><line x1=\"9\" y1=\"18\" x2=\"21\" y2=\"18\"/><polyline points=\"3 6 4 7 6 5\"/><polyline points=\"3 12 4 13 6 11\"/><line x1=\"3\" y1=\"18\" x2=\"6\" y2=\"18\"/></svg>","star":"<svg viewBox=\"0 0 24 24\"><polygon points=\"12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2\"/></svg>","card":"<svg viewBox=\"0 0 24 24\"><rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/></svg>","tag":"<svg viewBox=\"0 0 24 24\"><path d=\"M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z\"/><line x1=\"7\" y1=\"7\" x2=\"7.01\" y2=\"7\"/></svg>","pin":"<svg viewBox=\"0 0 24 24\"><path d=\"M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/></svg>","mic":"<svg viewBox=\"0 0 24 24\"><path d=\"M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z\"/><path d=\"M19 10v2a7 7 0 0 1-14 0v-2\"/><line x1=\"12\" y1=\"19\" x2=\"12\" y2=\"23\"/><line x1=\"8\" y1=\"23\" x2=\"16\" y2=\"23\"/></svg>","phone":"<svg viewBox=\"0 0 24 24\"><path d=\"M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z\"/></svg>"};
function csItyCall(phone){if(ITY.sess){toast("Đang có cuộc gọi khác");return}
  const ph=String(phone).replace(/\D/g,"");if(ph.length<9){toast("Số điện thoại không đúng");return}
  const T=CSK.today&&CSK.today.rows&&CSK.today.rows.concat(CSK.today.called||[]).find(r=>r.phone===phone)||CSK.list&&CSK.list.rows&&CSK.list.rows.find(r=>r.phone===phone)||CSK.prof&&CSK.prof.customer.phone===phone&&CSK.prof.customer;
  const nm=T&&T.name||"Chưa có tên",ini=esc(ph.slice(-2));
  const kv=(k,t,v)=>`<div class="kv"><span>${CSI[k]}${t}</span><b title="${esc(v)}">${esc(v)}</b></div>`;
  const bar=document.createElement("div");bar.id="csityov";bar.innerHTML=`<div id="csitybar"><div class="lf"><div class="lh">Chi tiết khách hàng</div><div class="lb"><div class="hd"><span class="av">${ini}</span><div style="min-width:0"><div class="nm">${esc(nm)}</div><div class="ph">${esc(csPh(phone))}</div></div></div><div class="sec">Thông tin chung</div>${T?kv("gift","Ngày sinh",T.birthday||"Chưa có")+kv("list","Đã mua",nf(T.order_count||0))+kv("star","Lần mua cuối",T.last_order_day?csFd(T.last_order_day)+(T.last_product?" · "+T.last_product:""):"Chưa có")+kv("card","Đã chi",nf(T.total_spent||0)+" ₫")+kv("tag","Cấp độ khách hàng",T.tier||"—")+kv("pin","Địa chỉ",csAddr(T)||"—"):""}<div class="sec" style="margin-top:18px">Cuộc gọi gần đây</div><div id="csitylg"><div class="em">Đang tải…</div></div></div></div><div class="rt"><span class="av">${ini}</span><div class="nm">${esc(nm)}</div><div class="ph">${esc(csPh(phone))}</div><div class="st" id="csityst"><span class="rg"></span> Đang kết nối…</div><div class="ac"><button id="csitymu" title="Tắt tiếng">${CSI.mic}</button><button id="csityend" class="end" title="Kết thúc">${CSI.phone}</button></div></div></div><audio id="csityau" autoplay></audio>`;document.body.appendChild(bar);
  csApi("/customer/"+phone).then(r=>{const e=$("#csitylg");if(!e)return;const L=(r.logs||[]).slice(0,6);e.innerHTML=L.length?L.map(l=>`<div class="lg"><b>${esc(l.result||"")}</b> <small>· ${csFd(l.day)} · ${esc(l.by_name||"")}</small>${l.note?`<div>${esc(l.note)}</div>`:""}</div>`).join(""):`<div class="em">Không có lịch sử liên lạc</div>`}).catch(()=>{const e=$("#csitylg");if(e)e.innerHTML=`<div class="em">Không có lịch sử liên lạc</div>`});
  const C={ok:false,t0:0,iv:0,why:""};const stEl=()=>$("#csityst");
  const done=()=>{if(!ITY.sess)return;clearInterval(C.iv);ITY.sess=null;bar.remove();const secs=C.t0?Math.round((Date.now()-C.t0)/1000):0;csLogForm(phone,{ok:C.ok,secs,why:C.why})};
  try{ITY.sess=ITY.ua.call("sip:"+ph+"@"+ITY.cfg.domain,{mediaConstraints:{audio:true,video:false},pcConfig:{iceServers:[{urls:"stun:stun.l.google.com:19302"}]},
    extraHeaders:["X-userfield: cs-"+((CSK.me.me&&CSK.me.me.id)||"").slice(0,8)+"-"+Date.now()],
    eventHandlers:{progress:()=>{const e=stEl();if(e)e.innerHTML='<span class="rg"></span> Đang đổ chuông…'},
      confirmed:()=>{C.ok=true;C.t0=Date.now();C.iv=setInterval(()=>{const e=stEl();if(e)e.innerHTML='🟢 Đang nói <b>'+csItyFmt(Math.round((Date.now()-C.t0)/1000))+'</b>'},1000)},
      peerconnection:d=>d.peerconnection.addEventListener("track",ev=>{const a=$("#csityau");if(a&&ev.streams[0]){a.srcObject=ev.streams[0];a.play().catch(()=>{})}}),
      ended:()=>done(),failed:e=>{const k=e&&e.cause||"";C.why={"User Denied Media Access":"chưa cho phép dùng micro","No Answer":"không nhấc máy","Busy":"máy bận","Rejected":"khách tắt máy","Unavailable":"không liên lạc được","Not Found":"không liên lạc được","Address Incomplete":"số không đúng","Canceled":"đã hủy","Connection Error":"mất mạng tới tổng đài","Request Timeout":"tổng đài không phản hồi"}[k]||k;const sc=e&&e.message&&e.message.status_code;if(sc)C.why+=" · mã tổng đài "+sc+" "+(e.message.reason_phrase||"");done()}}})}
  catch(er){bar.remove();ITY.sess=null;toast("Không gọi được: "+er.message);return}
  $("#csitymu").onclick=e=>{const s=ITY.sess;if(!s)return;const on=!s.isMuted().audio;on?s.mute({audio:true}):s.unmute({audio:true});const bt=$("#csitymu");bt.classList.toggle("on",on);bt.title=on?"Đang tắt tiếng · bấm để bật lại":"Tắt tiếng"};
  $("#csityend").onclick=()=>{try{ITY.sess&&ITY.sess.terminate()}catch(er){done()}}}
window.addEventListener("beforeunload",e=>{if(ITY.sess){e.preventDefault();e.returnValue=""}});
/* Cài đặt CSKH › Tổng đài ITY: Lead / CEO điền tên miền, máy nhánh; mật khẩu CEO tự dán, web không hiện lại. */
function csItyBlock(m){const box=document.createElement("section");box.className="card";box.id="csity";m.querySelector("#main")?m.querySelector("#main").appendChild(box):m.appendChild(box);
  const draw=c=>{box.innerHTML=`<h2>Tổng đài ITY · gọi ngay trên web</h2><p class="hint" style="margin-top:0">Máy nhánh dùng chung cho CSKH làm theo ca; web ghi cuộc gọi theo người đang đăng nhập. Mật khẩu máy nhánh do CEO tự dán, lưu xong web không hiện lại.</p>
    <div class="cs-f3"><label class="cs-fl"><span>Tên miền tổng đài</span><input id="csity-d" value="${esc(c.domain)}" placeholder="vd: c90678.ity.vn"></label><label class="cs-fl"><span>Máy nhánh</span><input id="csity-e" inputmode="numeric" value="${esc(c.ext)}"></label>
    <label class="cs-fl"><span>Mật khẩu máy nhánh</span><input id="csity-p" type="password" autocomplete="new-password" placeholder="${c.hasPass?"Đã lưu · dán mật khẩu mới để đổi":"Dán mật khẩu máy nhánh"}"></label></div>
    <div class="acts" style="justify-content:flex-end;align-items:center;margin-top:10px"><span class="hint" style="flex:1">Máy này: ${ITY.cfg&&ITY.cfg.pass?(ITY.st==="on"?"🟢 đã nối tổng đài":ITY.st==="err"?"🔴 chưa nối được"+(ITY.why?" ("+esc(ITY.why)+")":""):"đang nối…"):"chưa cài"}</span><button class="btn pri" id="csity-s">Lưu tổng đài</button></div>`;
    box.querySelector("#csity-s").onclick=e=>{e.target.disabled=true;csApi("/ity",{method:"PUT",body:JSON.stringify({domain:box.querySelector("#csity-d").value.trim(),ext:box.querySelector("#csity-e").value.trim(),pass:box.querySelector("#csity-p").value})})
      .then(()=>{toast("Đã lưu tổng đài. Đang nối lại…");try{ITY.ua&&ITY.ua.stop()}catch(er){}ITY.ua=null;ITY.st="";ITY.cfg=null;csItyStart();setTimeout(()=>csApi("/ity").then(draw),300)}).catch(er=>{e.target.disabled=false;csErr(er)})}};
  csApi("/ity").then(draw).catch(()=>{box.remove()})}
