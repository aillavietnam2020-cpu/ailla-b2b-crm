import { flowCron } from './services/flowGate';
import { nhacNgayLe, nhacNgayVangChung } from './services/nhacNgayLe';
import type { Env } from './env';
import { createApp } from './app';
import { loadConfig } from './lib/settings';
import { syncAlerts } from './services/alerts';
import { emitTimeEvents } from './services/timeEvents';
import { serveHub } from './hub/serve';
import { zaloWaitBell } from './routes/zaloInsight';
import { nhacThaiSan } from './routes/thaiSan';
import { nhacChinhThuc } from './routes/luong';
import HUB_HTML from './hub/hub.html';
import { shootReminders } from './services/shootReminders';
import { taskReminders } from './services/taskReminders';
import { doDungReminders } from './routes/doDung';
import { pushCron } from './services/pushDispatch';
import { taskRecurring } from './services/taskRecurring';
import { publishDue } from './services/fpPublish';
import { syncAllChannels } from './services/poscake';
import { pullTiktokAds } from './services/tiktokAds';
import { syncFbMoney } from './services/fbCost';
import { syncComboTasks } from './routes/sanpham';
import { syncReturns } from './services/returnScan';
import { syncFbSaleDays } from './services/fbSales';
import { backfillStep, syncCskhDays } from './services/cskh';
import { autoSyncEnabled, syncDrivePermissions } from './services/driveSync';
import { cronRefreshOne } from './services/driveIndex';
import { cronBaoCaoThang } from './services/baoCaoThang';
import { cronKiemSaoLuu } from './services/saoLuuKiem';
import { cronSeo } from './routes/seoAgent';
import { isAdminHost } from './lib/host';
import { syncAccessEmails } from './lib/access-sync';
import { readSessionCookie, resolveSession } from './lib/session';

const app = createApp();

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api') || url.pathname.startsWith('/d/')) {
      return app.fetch(request, env, ctx);
    }

    // Khu Marketing: trang tĩnh nhưng chỉ trả về sau khi kiểm tra đăng nhập.
    if (url.pathname === '/hub' || url.pathname.startsWith('/hub/')) {
      return serveHub(request, env, HUB_HTML);
    }
    // Ailla Chat: phần Tin nhắn dùng như ứng dụng riêng ngoài màn hình chính (không lên store).
    if (url.pathname === '/chat' || url.pathname === '/chat/') {
      return serveHub(request, env, HUB_HTML, true);
    }
    // Ailla Agent: nhắn agent toàn màn hình, mở ở tab riêng từ trang Điều hành agent.
    if (url.pathname === '/agent' || url.pathname === '/agent/') {
      return serveHub(request, env, HUB_HTML, false, true);
    }

    // Địa chỉ quản trị: đã đăng nhập thì mở gốc là vào luôn trang quản trị (không hiện giao diện CRM B2B).
    if (url.pathname === '/' && !url.searchParams.has('next') && isAdminHost(env, request)) {
      const token = readSessionCookie(request.headers);
      const session = token ? await resolveSession(env.DB, token) : null;
      if (session && session.status === 'ACTIVE') return Response.redirect(new URL('/hub/', url).toString(), 302);
    }

    // SPA React: mọi đường dẫn khác trả về static assets (không phải nguồn dữ liệu).
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Ứng dụng chưa được build. Chạy `npm run build` trước.', { status: 503 });
  },

  /**
   * Cron mỗi 15 phút. Mỗi lần: đăng bài Fanpage tới giờ (giờ lẻ phút 9:15, 9:30...).
   * Phần còn lại (cảnh báo quá hạn, tái nhập, công nợ, kế toán treo - mục 13.1, kéo đơn, nhắc việc) chỉ chạy ở lần đầu mỗi giờ như trước.
   */
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      (async () => {
        // Đăng bài Fanpage đã duyệt tới giờ (công tắc app_kv fp_publish: off / test / on).
        try {
          console.info('[cron] dang fanpage', JSON.stringify(await publishDue(env.DB, env.INGEST_KEY, (u, i) => fetch(u, i))));
        } catch (error) {
          console.error('[cron] dang fanpage loi', error);
        }
        // Cửa vào vanhanh: 15 phút tự cập nhật danh sách email được vào một lần, để CEO không phải bấm "Đồng bộ cửa vào vanhanh"
        // (thêm / đổi email / khóa tài khoản vẫn đồng bộ ngay; lần chạy này bù khi lần đó lỗi mạng).
        try {
          console.info('[cron] cua vao', JSON.stringify(await syncAccessEmails(env)));
        } catch (error) {
          console.error('[cron] cua vao loi', error);
        }
        // Zalo: khách chờ trả lời quá 30 phút thì chuông báo người phụ trách nick (trước khi đẩy thông báo về điện thoại).
        try {
          const n = await zaloWaitBell(env.DB);
          if (n) console.info('[cron] zalo cho tra loi', n);
        } catch (error) {
          console.error('[cron] zalo chuong loi', error);
        }
        // Thông báo đẩy về điện thoại: chuông do máy chủ ghi, báo gộp việc chờ duyệt / sau giờ yên lặng.
        try {
          await pushCron(env);
        } catch (error) {
          console.error('[cron] thong bao day loi', error);
        }
        // CSKH khách lẻ: kéo bù dần đơn Facebook giao thành công về ngày bắt đầu ở Cài đặt CSKH (mỗi 15 phút vài ngày, xong thì thôi).
        try {
          const bf = await backfillStep(env.DB, env.INGEST_KEY, (u) => fetch(u), 4);
          if (bf.done) console.info('[cron] cskh keo bu', JSON.stringify(bf));
        } catch (error) {
          console.error('[cron] cskh keo bu loi', error);
        }
        // Thư mục làm việc: mỗi 15 phút quét lại một thư mục Drive có mục lục cũ nhất (quá 6 giờ) để số file không quá cũ.
        try {
          const r = await cronRefreshOne(env.DB, env.GDRIVE_SA_JSON);
          if (r) console.info('[cron] muc luc drive', JSON.stringify(r));
        } catch (error) {
          console.error('[cron] muc luc drive loi', error);
        }
        // Báo cáo tháng trước lên Drive: 9 giờ sáng ngày 2 (chị Hoa duyệt 19/12/2026).
        try {
          const r = await cronBaoCaoThang(env, event.scheduledTime);
          if (r) console.info('[cron] bao cao thang len drive', r);
        } catch (error) {
          console.error('[cron] bao cao thang len drive loi', error);
        }
        // Sao lưu cả web lên Drive: quá 8 ngày chưa có lần nào xong thì chuông báo CEO (chị Hoa duyệt 19/12/2026).
        try {
          const r = await cronKiemSaoLuu(env, event.scheduledTime);
          if (r) console.info('[cron] kiem sao luu', r);
        } catch (error) {
          console.error('[cron] kiem sao luu loi', error);
        }
        // Agent SEO: 7:15 sáng tìm từ khóa mới và viết bài cho từ khóa chị đã duyệt (trang Tiến trình SEO, chị Hoa duyệt 19/12/2026).
        try {
          const r = await cronSeo(env, event.scheduledTime);
          if (r) console.info('[cron] agent seo', r);
        } catch (error) {
          console.error('[cron] agent seo loi', error);
        }
        if (new Date(event.scheduledTime).getUTCMinutes() >= 15) return;
        const config = await loadConfig(env.DB);
        const result = await syncAlerts(env.DB, config);
        console.info('[cron] alerts', JSON.stringify(result));
        // Sự kiện theo thời gian (đơn kẹt, quá lịch xuất, tồn dưới mức) cho agent đọc sau này.
        try {
          console.info('[cron] events', JSON.stringify(await emitTimeEvents(env.DB)));
        } catch (error) {
          console.error('[cron] events loi', error);
        }
        // Kéo đơn bán qua sàn (TikTok Shop, Shopee) từ Poscake: 7 giờ sáng giờ Việt Nam, hôm qua và hôm kia.
        try {
          const hourVn = (new Date().getUTCHours() + 7) % 24;
          if (hourVn === 8) {
            // Nghỉ thai sản: nhắc Hành chính nhân sự đúng ngày (hạn hồ sơ, sắp đi làm lại).
            console.info('[cron] nhac thai san', await nhacThaiSan(env.DB));
            console.info('[cron] nhac het thu viec', await nhacChinhThuc(env.DB));
          }
          if (hourVn === 7) {
            const day = (back: number) => new Date(Date.now() + 7 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);
            console.info('[cron] poscake', JSON.stringify(await syncAllChannels(env.DB, env.INGEST_KEY, [day(1), day(2)], (u) => fetch(u))));
            // Mã combo mới trên đơn mà kế toán chưa nhập: báo ở Việc hôm nay của kế toán (Sản phẩm & combo).
            console.info('[cron] combo moi', JSON.stringify(await syncComboTasks(env.DB)));
            // Đơn hoàn (TikTok, Shopee, Facebook): hôm nay, hôm qua, hôm kia.
            console.info('[cron] don hoan', JSON.stringify(await syncReturns(env.DB, env.INGEST_KEY, [day(0), day(1), day(2)], (u) => fetch(u))));
            // Số bán hàng Facebook theo người xử lý đơn (Pancake analytics), theo ngày tạo đơn: 45 ngày gần nhất, vì đơn giao xong và đơn hoàn
            // về chậm tới vài tuần (14/11: tháng 10 chỉ kéo lại 8 ngày nên web 996tr giao thành công, 66tr hoàn, Pancake đã 1.022tr và 176tr).
            console.info('[cron] fb sale', JSON.stringify(await syncFbSaleDays(env.DB, env.INGEST_KEY, Array.from({ length: 46 }, (_, i) => day(i)), (u) => fetch(u))));
            // Tiền đơn Facebook đã gửi hàng (giá vốn, ship Facebook trên trang quản trị): hôm qua, hôm kia.
            console.info('[cron] fb money', JSON.stringify(await syncFbMoney(env.DB, env.INGEST_KEY, [day(1), day(2)], (u) => fetch(u))));
            // CSKH khách lẻ: đơn Facebook giao thành công 7 ngày gần nhất (kéo trùng không sao, để lỡ một sáng lỗi mạng vẫn không sót).
            console.info('[cron] cskh', JSON.stringify(await syncCskhDays(env.DB, env.INGEST_KEY, [0, 1, 2, 3, 4, 5, 6].map(day), (u) => fetch(u))));
          }
        } catch (error) {
          console.error('[cron] poscake loi', error);
        }
        // Số TikTok Ads (chỉ đọc): 7 giờ sáng, kéo lại 8 ngày đã qua. Chưa kết nối thì bỏ qua.
        try {
          if ((new Date().getUTCHours() + 7) % 24 === 7) console.info('[cron] tiktok ads', JSON.stringify(await pullTiktokAds(env.DB, env.INGEST_KEY)));
        } catch (error) {
          console.error('[cron] tiktok ads loi', error);
        }
        // Thư mục làm việc: cấp / gỡ quyền Drive theo danh sách nhân viên ở trang quản trị (mỗi giờ).
        try {
          if (env.GDRIVE_SA_JSON && (await autoSyncEnabled(env.DB))) {
            const r = await syncDrivePermissions(env.DB, env.GDRIVE_SA_JSON, null);
            console.info('[cron] quyen drive', JSON.stringify(r.folders.map((f) => [f.pb, f.added.length, f.changed.length, f.removed.length, f.error ?? ''])));
          }
        } catch (error) {
          console.error('[cron] quyen drive loi', error);
        }
        // Nhắc buổi quay của khu Marketing (chỉ chạy lúc 8 giờ sáng giờ Việt Nam).
        try {
          console.info('[cron] nhac buoi quay', JSON.stringify(await shootReminders(env.DB)));
        } catch (error) {
          console.error('[cron] nhac buoi quay loi', error);
        }
        // Việc lặp lại (hằng ngày / tuần / tháng): máy chủ tự giao mỗi giờ, không chờ có người mở trang Việc (cùng mốc p.last với trình duyệt).
        try {
          console.info('[cron] viec lap lai', JSON.stringify(await taskRecurring(env.DB)));
        } catch (error) {
          console.error('[cron] viec lap lai loi', error);
        }
        // Work Flow của phòng (Quản trị phòng): báo người duyệt bước mới, nhắc / báo Lead / báo CEO khi quá hạn.
        try {
          console.info('[cron] work flow', JSON.stringify(await flowCron(env.DB)));
        } catch (error) {
          console.error('[cron] work flow loi', error);
        }
        // Nhắc việc Task giao việc: trễ, đến hạn, chờ duyệt + tóm tắt cho CEO, và tin nhắn của Trợ lý công việc (giờ đặt ở Cấu hình, mặc định 8 giờ).
        try {
          console.info('[cron] nhac task', JSON.stringify(await taskReminders(env.DB)));
        } catch (error) {
          console.error('[cron] nhac task loi', error);
        }
        // Phiếu lấy đồ (thiết bị quay, hàng mẫu) quá hạn trả: nhắc người lấy + HCNS lúc 8 giờ sáng (routes/doDung.ts).
        try {
          console.info('[cron] nhac tra do', JSON.stringify(await doDungReminders(env.DB)));
        } catch (error) {
          console.error('[cron] nhac tra do loi', error);
        }
        // Ngày 25 hằng tháng: nhắc HCNS điền ngày lễ tháng sau (services/nhacNgayLe.ts).
        try {
          console.info('[cron] nhac ngay le', JSON.stringify(await nhacNgayLe(env.DB)));
        } catch (error) {
          console.error('[cron] nhac ngay le loi', error);
        }
        try {
          console.info('[cron] nhac ngay ca may vang', JSON.stringify(await nhacNgayVangChung(env.DB)));
        } catch (error) {
          console.error('[cron] nhac ngay ca may vang loi', error);
        }
      })(),
    );
  },
};
