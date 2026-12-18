# Quy tắc làm việc khi nhiều chat cùng sửa web ABOS

Viết ngày 23/10/2026 sau lần ghép các nhánh (main = 8927e71). Chị Hoa (CEO) chạy nhiều chat song song trên cùng một máy và cùng một kho code. Quy tắc này để các chat không đè lên nhau, không đưa việc dở lên web, và không trùng số cập nhật dữ liệu. Đọc hết trước khi sửa code.

## 1. Mỗi chat một nhánh riêng, một thư mục riêng

- KHÔNG sửa code trực tiếp trong thư mục chung `G:\CODE\CRM\ailla-b2b-crm`. Thư mục chung chỉ là bản gốc để tạo nhánh.
- Mỗi chat làm trong một worktree riêng, ví dụ `G:\CODE\CRM\ailla-b2b-crm\.claude\worktrees\<tên>` với nhánh `claude/<tên>`. Cần `node_modules`: tạo junction trỏ về `G:\CODE\CRM\ailla-b2b-crm\node_modules`.
- Bắt đầu mỗi phiên: `git fetch origin` rồi `git merge origin/main` vào nhánh của mình (trong thư mục riêng) trước khi làm tiếp.
- Cấm trong thư mục chung (khi chưa hỏi chị Hoa): `git pull`, `merge`, `rebase`, `reset`, `checkout`, `stash`.

## 2. Lưu từng việc nhỏ, đúng file của mình

- Commit thường xuyên, mỗi commit một việc, tin commit nói rõ làm gì (ví dụ "Hàng hoàn: phiếu nhập theo ngày").
- Chỉ `git add <đường dẫn cụ thể>`. KHÔNG dùng `git add -A` hoặc `git add .` (lần trước commit của chat Ads đã chép nhầm 5 file agent của chat khác vì vậy).
- Trước khi commit: `npx tsc --noEmit` và `npx vitest run` đều phải qua. Sửa `hub/src/*` thì chạy `node hub/build.mjs`.
- Lưu nhánh riêng lên GitHub (`git push origin claude/<tên>`) khi tới điểm dừng, để không mất nếu máy hỏng.

## 3. Một cổng ghép và đưa web lên

- Chat nào làm xong việc thì báo chị Hoa và chat điều phối; KHÔNG tự ghi vào `main` và KHÔNG tự đưa lên web khi việc của mình chưa qua kiểm tra.
- Ghép vào `main` làm trong một worktree sạch riêng từ `origin/main`, ghép từng nhánh, chạy toàn bộ kiểm tra, rồi mới đưa lên web, sau đó mới ghi `main`. Chỗ trùng thì xử lý từng chỗ, giữ cả hai phần, không lấy nguyên một bản.
- BẮT BUỘC trước khi đưa lên web: so thư mục chung `G:\CODE\CRMilla-b2b-crm` (file sửa dở và file mới chưa theo dõi) với bản vừa ghép, từng file bằng `git hash-object`. File nào có trong thư mục chung mà không có trong bản ghép thì tìm chủ chat trước (tra bằng nội dung file, ngày sửa, lịch sử các chat). Lý do: ngày 23/10 bản ghép đã đưa lên web làm mất tạm thời Task giao việc (Tổng quan 7 phòng), trang Quy đổi mã các sàn và màu giao diện sáng, vì các phần đó đã chạy trên web từ trước nhưng chưa bao giờ được lưu vào git. Đã vá cùng ngày (main 6d03dbc).
- Mỗi lần đưa một phần lên web từ thư mục chung (trước đây hay làm), phải lưu (commit) đúng phần đó vào nhánh của chat ngay sau đó, không để "đang chạy trên web mà chưa lưu".
- KHÔNG đưa web lên từ nhánh riêng của chat mình. Nhánh riêng không có phần của chat khác, nên đưa lên sẽ làm MẤT tính năng đang chạy của họ (đã xảy ra 23/10). Chỉ đưa web lên từ bản đã `git merge origin/main` mới nhất, đã chạy tsc + vitest, và đã được chị Hoa đồng ý; xong thì ghi bản đó vào `main` ngay.
- Đã có chốt chặn trong máy (từ 23/10): `npm run deploy:prod` tự dừng nếu bản đang làm chưa chứa `origin/main` mới nhất (script `scripts/check-deploy.mjs`). Bị dừng thì làm theo thông báo (`git merge origin/main`, kiểm tra lại), KHÔNG tự đặt `SKIP_DEPLOY_GUARD=1` (chỉ chị Hoa được dùng).
- Chốt chặn có thêm KHÓA đưa web lên (cùng ngày): mỗi lúc chỉ một chat đưa web lên được; chat khác thấy khóa thì chờ 1–2 phút. Sau khi dựng xong còn kiểm tra lần cuối xem có chat nào vừa ghi main trong lúc dựng không; nếu có thì dừng, phải merge lại. Khóa tự hết hạn sau 10 phút.
- Đưa lên web = `npm run deploy:prod`; cập nhật dữ liệu = `npm run db:migrate:prod` (chạy từ worktree đã ghép). Cần chị Hoa đồng ý trong chat. Máy có thể chặn; khi bị chặn thì dừng, báo chị, không vòng qua.

## 4. Số file cập nhật dữ liệu (migration) theo khối

File trong `migrations/` chạy theo số thứ tự tên file. Hai chat cùng tạo một số là hỏng. Từ 0063 trở đi, mỗi chat chỉ dùng khối của mình (tạm thời, chị Hoa có thể đổi):

| Chat | Khối số |
|---|---|
| Sản xuất / Kho / Hàng hoàn | 0070–0079 |
| Agent | 0080–0089 |
| Ads / Facebook | 0090–0099 |
| Marketing | 0100–0109 |
| Đồ dùng văn phòng & nhà máy (HCNS) | 0320–0329 |
| Đào tạo & onboarding | 0240–0249 |
| Đơn hàng / Kế toán / Hàng trả (góp ý chị Thảo) | 0110–0119 |
| Trang quản trị / Mua hàng / Phiếu chi | 0120–0129 |
| Báo cáo sàn TikTok / Shopee (lãi lỗ tháng, hiệu suất theo ngày) | 0130–0139 |
| Báo cáo sàn tải hằng tuần (Shopee 2 shop, nạp tự động) | 0180–0189 |
| Task giao việc + Tin nhắn | 0250–0259 |
| Nhân sự (chấm công, đơn nghỉ, phiếu lương) | 0260–0269 |
| Pha chế (yêu cầu pha chế, công thức, báo tồn xưởng, hao hụt) | 0270–0279 |
| Đấu nối (sổ chi ↔ tài sản ↔ mua hàng ↔ kho, hàng lệch đơn mua) | 0220–0229 |
| Nhận đơn B2B qua Zalo (đọc ảnh đơn, link khách chốt, trợ lý nhóm Zalo) | 0290–0299 |
| CSKH khách lẻ (B2C) | 0300–0309 |
| Quản trị phòng ban (Lead tự quản nhân sự, phân quyền, menu, nhật ký) | 0330–0339 |
| Zalo trong CRM (nick Zalo công việc, hộp tin, gắn khách, agent CSKH B2B, cài AI soạn sẵn) | 0340–0349 |
| Kênh phân phối (bảng khách, mã khách KPP, bảng giá, khuyến mại NPP) | 0350–0359 |
| Nhiều shop (sổ shop, nguồn đơn Pancake từng shop, kho và báo cáo theo shop) | 0360–0369 |
| Tuyển dụng (vị trí, ứng viên, phỏng vấn, onboarding, đánh giá thử việc) | 0370–0379 |
| Chat khác (điện thoại, nhân sự...) | xin khối mới ở chị Hoa, ghi vào bảng này |

- File đã chạy lên production thì KHÔNG đổi tên, KHÔNG sửa nội dung. Hiện cả hai file `0061_*` đều đã chạy.
- Chỉ thêm bảng/cột (không xóa, không đổi kiểu) trừ khi chị Hoa duyệt.
- Kiểm tra số đã chạy: `select name from d1_migrations` (qua `wrangler d1 execute ailla_crm_prod --remote --env production`; nếu báo lỗi tài khoản thì bỏ biến `CLOUDFLARE_API_TOKEN` rồi chạy lại).

## 5. Những chỗ nối giữa các phần (đụng vào thì báo chị Hoa và cập nhật bảng này)

| Chỗ nối | Các phần liên quan | File chung dễ vướng |
|---|---|---|
| Khung chung và danh sách trang | mọi trang trong `hub/src/*.js` | `hub/build.mjs` (danh sách file nạp), `hub/src/server.js`, `hub/src/setup.js`, `hub/src/style.css` |
| Khóa dữ liệu dùng chung | Ads, Facebook P&L, Kinh doanh | `src/server/routes/hub.ts` (BLOB_KEYS và danh sách bỏ nhật ký) |
| Số liệu quảng cáo tự động | Ads ↔ Facebook (trang Doanh thu, P&L) ↔ Digital | `hub/src/adsday.js` (hàm `adf*`, `adfMergeDays`) |
| Đơn hàng ↔ kho ↔ hàng hoàn ↔ MISA | CRM đơn, kho, hàng hoàn, chứng từ | `src/server/routes/kho*.ts`, `src/server/services/returnScan.ts`, `src/server/services/payments.ts` |
| Agent ↔ web | Agent Sale/CSKH, giấy ủy quyền, Huấn luyện agent | `src/server/routes/agent*.ts`, `src/shared/agent*.ts`, `hub/src/dieuhanhagent.js` |
| Thanh toán ↔ công nợ ↔ kế toán | thu tiền, phiếu thu, khoản kế toán | `src/server/services/payments.ts`, `src/server/routes/finance.ts` |
| Mua hàng ↔ công nợ NCC ↔ Sổ chi phí ↔ Tài sản & CCDC ↔ tồn kho ↔ Lãi lỗ / giá thành | đơn mua, chứng từ, phiếu chi, sổ tài sản, kho, P&L | theo `docs/DAU-NOI-SO-CHI-TAI-SAN-KHO.md`; đụng chỗ nối thì nhắn chat Đấu nối |

Khi sửa một file ở cột "file chung dễ vướng": sửa ít nhất có thể, đừng viết lại cả file, và `git merge origin/main` ngay trước khi commit để thấy thay đổi của chat khác.

### 5b. BẮT BUỘC trước khi báo "xong": sửa luôn mọi chỗ ăn theo (chị Hoa 28/10)

Chị Hoa: "cứ làm mà không sửa cái liên quan là dở hơi". Ví dụ đã xảy ra: chứng từ đơn ezpack thêm 65.000 vận chuyển mà sổ Công cụ dụng cụ không tự điều chỉnh, chị Huệ phải nhắc.

Mỗi lần sửa một số liệu hay một luồng, trước khi báo xong phải:
1. Rà cả chuỗi ăn theo: Mua hàng (đơn, chứng từ, trả tiền) → công nợ nhà cung cấp → Nhật ký chi / Sổ chi phí → Tài sản & CCDC → tồn kho → Lãi lỗ / giá thành. Bán hàng, giá vốn, doanh thu (chị Hoa: "thực tế là cả luồng giá vốn, doanh thu các kiểu cũng thế đấy"): đơn hàng / doanh thu → kho xuất → đối soát tiền về → công nợ khách → giá vốn SKU / giá thành (định mức, NVL, khấu hao 154, quy đổi combo kênh) → tồn kho → Lãi lỗ theo kênh / P&L công ty / Tổng quan.
2. Chỗ nào phải đổi theo thì sửa luôn, ưu tiên làm thành luồng tự động để không ai phải nhắc. Nếu chỗ đó thuộc chat khác thì nhắn chat đó (hoặc chat Đấu nối / điều phối) trước khi báo xong.
3. Mở web thật kiểm cả chỗ sửa lẫn các chỗ ăn theo. Chưa kiểm được chỗ nào thì nói rõ trong báo cáo.

## 6. Chat dành riêng cho việc dọn dẹp

- Việc dọn thư mục chung (đưa nó về giống `main`) chỉ làm khi tất cả chat đang rảnh và chị Hoa đã đồng ý.
- File lạ trong thư mục chung chưa rõ chủ: lưu vào một nhánh riêng trên GitHub rồi hỏi các chat; không xóa.

## 7. Cách báo chị Hoa

Chị Hoa không rành kỹ thuật: báo bằng lời đời thường, nói thứ nhìn thấy trên màn hình, nói rõ đã làm gì và còn việc gì chị cần quyết. Không dán khóa, mật khẩu hay mã bí mật vào chat.

## 8. Báo chị Hoa ngắn gọn, và được tự động (23/10)

Xem phần đầu `CLAUDE.md`. Tóm tắt: báo tối đa 4 dòng đời thường, nói chị thấy gì, đã lên web chưa, chị có phải làm gì không (mặc định "Chị không cần làm gì"). Chat được tự ghép `main` và tự đưa web lên khi đủ 5 điều kiện (merge origin/main, tsc + vitest qua, chốt chặn cho qua, không xóa/sửa đè dữ liệu thật, đúng phạm vi chị nhờ). Thứ tự: ghi main trước rồi deploy ngay sau, để chat khác thấy main mới và không đè nhau.

## 9. Không nhắn tiến độ sang chat khác (chị Hoa 31/10)

Chị Hoa đọc thấy mọi tin chat nhắn qua lại, tin tiến độ làm chị rối mà không có tác dụng.
- KHÔNG nhắn chat điều phối hay chat khác để báo "đang làm", "đã xong", "đã deploy", "hiện trạng…". Xong việc thì chỉ báo chị ngay trong chat của mình.
- Chỉ nhắn chat khác khi chat đó PHẢI làm hoặc quyết một việc: đụng file/vùng của chat đó, chặn việc của nó, xung đột khi ghép. Một tin, nói rõ cần nó làm gì; không kèm tường thuật.
- Nhận tin từ chat khác: làm việc được nhờ, KHÔNG nhắn lại để xác nhận "đã nhận / đã xong" (trừ khi bên kia hỏi đúng câu cần trả lời).
- Việc cần chị quyết: hỏi chị ngay trong chat của mình, không nhờ chat điều phối chuyển lời. Chat điều phối chỉ nhắc chị khi một chat chờ chị trả lời quá 15 phút.
