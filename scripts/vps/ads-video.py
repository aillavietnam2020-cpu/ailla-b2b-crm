#!/usr/bin/env python3
"""Số quảng cáo theo từng video, TỪNG NGÀY (Digital › Video quảng cáo › Đang ra đơn). Chỉ ĐỌC, không dùng AI.
 - Facebook (chỉ đọc, khoá sẵn của lệnh fb-ads): chi phí từng quảng cáo theo ngày + video, ảnh đại diện đứng sau quảng cáo.
 - Pancake POS (chỉ đọc): đếm đơn và doanh thu theo mã quảng cáo (utm_content) và theo ngày; không lấy tên, số điện thoại, địa chỉ khách.
 - Gửi lên web /api/ingest/ads-video. Lần nào lỗi thì web GIỮ số tốt gần nhất và báo lỗi trên trang.
Dùng hàm sẵn của /opt/ailla/ads-fb.py (danh sách tài khoản, khoá POS) nên không chép lại và không sửa script đó.
Cách chạy:  python3 ads-video.py --dry          (chỉ in tóm tắt, không gửi)
            python3 ads-video.py                (7 ngày gần nhất, gửi lên web; cron 9h15 hằng ngày)
            python3 ads-video.py --backfill 30  (kéo bù 30 ngày gần nhất, mỗi đoạn 7 ngày gửi một lần)
Khoá gửi lên web: /root/.config/ailla/ingest.key. Script không in, không ghi lại khoá nào."""
import base64, importlib.machinery, json, ssl, sys, time, urllib.request
from collections import Counter
from datetime import datetime, timedelta

sys.dont_write_bytecode = True
WEB = "https://ailla-b2b-crm.aillavietnam2020.workers.dev/api/ingest/ads-video"
KEY_FILE = "/root/.config/ailla/ingest.key"
SKIP_ACC = {"1056409566271847"}  # BI 3 PAGE: không phải tiền công ty từ 01/12
THUMB_MAX = 40_000
ACC_OF = {}
DETAIL_CACHE = {}
THUMB_CACHE = {}


def clean(e):
    return str(e).split("api_key")[0][:140]


def spend_by_ad(fb, accounts, since, until, errors):
    """Chi phí từng quảng cáo từng ngày: {(mã quảng cáo, ngày): tiền}. Trang nhỏ (50), nghỉ giữa các lần, gặp lỗi thì chờ rồi thử lại."""
    out = {}
    for acc in accounts:
        rows, after, tries = [], None, 0
        while True:
            q = {"level": "ad", "time_increment": 1, "time_range": json.dumps({"since": since, "until": until}),
                 "fields": "ad_id,spend", "limit": 50}
            if after:
                q["after"] = after
            try:
                r = fb.call("GET", f"act_{acc}/insights", q)
            except BaseException as e:
                tries += 1
                if tries < 4:
                    time.sleep(60)
                    continue
                errors.append(f"FB {acc}: {clean(e)}")
                rows = None
                break
            tries = 0
            rows += r.get("data", [])
            pg = r.get("paging", {})
            if not pg.get("next"):
                break
            after = pg["cursors"]["after"]
            time.sleep(3)
        if rows is not None:
            for x in rows:
                k = (x["ad_id"], x["date_start"])
                out[k] = out.get(k, 0.0) + float(x.get("spend") or 0)
                ACC_OF[x["ad_id"]] = acc
        time.sleep(4)
    return out


def orders_by_ad(m, since, until, errors):
    """Đếm đơn và doanh thu theo (mã quảng cáo, ngày giờ Việt Nam). Doanh thu không tính đơn đã hủy."""
    cnt, rev, total = Counter(), Counter(), 0
    try:
        cfg = m.env_file(m.POS_ENV)
        d0 = datetime.strptime(since, "%Y-%m-%d").date()
        d1 = datetime.strptime(until, "%Y-%m-%d").date() + timedelta(days=1)
        start = int(datetime.combine(d0, datetime.min.time(), m.VN).timestamp())
        end = int(datetime.combine(d1, datetime.min.time(), m.VN).timestamp())
        page = 1
        while page <= 200:
            d = m.pos_get(cfg, "/shops/{shop}/orders", {"page_size": 100, "page_number": page, "startDateTime": start, "endDateTime": end})
            for o in d.get("data", []):
                total += 1
                v = o.get("p_utm_content")
                if not v:
                    continue
                try:
                    day = str((datetime.fromisoformat(str(o.get("inserted_at"))) + timedelta(hours=7)).date())
                except ValueError:
                    continue
                cnt[(str(v), day)] += 1
                if o.get("status_name") != "canceled":
                    rev[(str(v), day)] += float(o.get("total_price_after_sub_discount") or 0)
            if page >= int(d.get("total_pages") or 1):
                return cnt, rev, total
            page += 1
            time.sleep(0.3)
        errors.append("Pancake: quá nhiều trang, dừng sớm")
    except BaseException as e:
        errors.append(f"Pancake: {type(e).__name__} {clean(e)}")
    return cnt, rev, total


def ad_details(fb, ids, errors):
    """Tên, chiến dịch, video, ảnh của quảng cáo. Facebook bản mới bỏ tham số ids nên hỏi theo từng tài khoản, lọc theo mã quảng cáo."""
    out, by_acc = {}, {}
    for i in ids:
        if i in DETAIL_CACHE:
            out[i] = DETAIL_CACHE[i]
        elif i in ACC_OF:
            by_acc.setdefault(ACC_OF[i], []).append(i)
    fields = "name,account_id,campaign{id,name},creative{video_id,thumbnail_url,effective_object_story_id,object_story_spec,asset_feed_spec{videos}}"
    for acc, lst in by_acc.items():
        for i in range(0, len(lst), 50):
            part = lst[i:i + 50]
            for attempt in range(3):
                try:
                    res = fb.call("GET", f"act_{acc}/ads", {"fields": fields, "limit": 50,
                                  "filtering": json.dumps([{"field": "id", "operator": "IN", "value": part}])})
                    for d in res.get("data", []):
                        out[d["id"]] = DETAIL_CACHE[d["id"]] = d
                    break
                except BaseException as e:
                    if attempt < 2:
                        time.sleep(30)
                        continue
                    errors.append(f"Chi tiết quảng cáo {acc}: {clean(e)}")
            time.sleep(3)
    return out


def video_of(c):
    s = c.get("object_story_spec") or {}
    vs = [c.get("video_id") or (s.get("video_data") or {}).get("video_id")] + [x.get("video_id") for x in (c.get("asset_feed_spec") or {}).get("videos", [])]
    vs = sorted({v for v in vs if v})
    return vs[0] if vs else ""


def thumb_data(url):
    """Ảnh đại diện: link Facebook hết hạn sau vài ngày nên lưu luôn bản nhỏ; quá to hoặc lỗi thì bỏ ảnh, không báo lỗi."""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "ailla-ads-video/1.0"})
        with urllib.request.urlopen(req, timeout=20, context=ssl.create_default_context()) as r:
            b = r.read(THUMB_MAX + 1)
            if len(b) > THUMB_MAX:
                return ""
            return "data:" + (r.headers.get_content_type() or "image/jpeg") + ";base64," + base64.b64encode(b).decode()
    except BaseException:
        return ""


def run(m, fb, since, until, accounts, dry):
    errors = []
    spend = spend_by_ad(fb, accounts, since, until, errors)
    orders, revenue, total = orders_by_ad(m, since, until, errors)
    want = {k[0] for k, v in spend.items() if v > 0} | {k[0] for k in orders}
    det = ad_details(fb, want, errors)
    ads, vid = {}, {}
    for i in want:
        d = det.get(i)
        if not d:
            continue
        c = d.get("creative") or {}
        v = video_of(c)
        if not v:
            continue
        vid[i] = v
        ads[i] = {"ad_id": i, "ad": d.get("name", ""), "camp_id": (d.get("campaign") or {}).get("id", ""), "camp": (d.get("campaign") or {}).get("name", ""),
                  "acc": str(d.get("account_id", "")), "video_id": v, "story": c.get("effective_object_story_id") or "", "thumb_url": c.get("thumbnail_url", ""), "thumb": ""}
    days, vorders, best = {}, Counter(), {}
    for k in set(spend) | set(orders):
        i, day = k
        if i not in ads:
            continue
        sp, od, rv = spend.get(k, 0.0), orders.get(k, 0), revenue.get(k, 0.0)
        if sp <= 0 and od <= 0:
            continue
        days.setdefault(day, []).append([i, round(sp), od, round(rv)])
        vorders[vid[i]] += od
    per_ad = Counter()
    for k, v in orders.items():
        if k[0] in ads:
            per_ad[k[0]] += v
    for i, c in per_ad.items():
        v = vid[i]
        if v not in best or c > per_ad[best[v]]:
            best[v] = i
    for v, i in best.items():
        if v not in THUMB_CACHE and ads[i]["thumb_url"]:
            THUMB_CACHE[v] = thumb_data(ads[i]["thumb_url"])
        ads[i]["thumb"] = THUMB_CACHE.get(v, "")
    out_ads = []
    for a in ads.values():
        a.pop("thumb_url", None)
        out_ads.append(a)
    ok = not errors and bool(days) and sum(vorders.values()) > 0
    body = {"since": since, "until": until, "ok": ok, "errors": errors, "ads": out_ads, "days": days, "orders_total": total}
    tong = sum(r[1] for rows in days.values() for r in rows)
    print(f"{since}..{until} | tài khoản {len(accounts)} | quảng cáo có chi phí {len({k[0] for k, v in spend.items() if v > 0})} | đơn {total} (có mã quảng cáo {sum(orders.values())})")
    print(f"video ra đơn {sum(1 for v in vorders.values() if v > 0)} | quảng cáo gửi {len(out_ads)} | ngày {len(days)} | ảnh {sum(1 for a in out_ads if a['thumb'])}")
    print(f"tổng chi phí mọi quảng cáo (trước thuế): {round(sum(spend.values())):,} | chi phí các dòng gửi: {tong:,}")
    print("ok:", ok, "| lỗi:", errors or "không")
    if dry:
        return
    req = urllib.request.Request(WEB, data=json.dumps(body, ensure_ascii=False).encode(), method="POST", headers={
        "Content-Type": "application/json", "X-Ingest-Key": open(KEY_FILE).read().strip(), "User-Agent": "ailla-ads-video/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        print(r.status, r.read().decode()[:200])


def main():
    dry = "--dry" in sys.argv
    back = int(sys.argv[sys.argv.index("--backfill") + 1]) if "--backfill" in sys.argv else 0
    m = importlib.machinery.SourceFileLoader("adsfb", "/opt/ailla/ads-fb.py").load_module()
    fb = importlib.machinery.SourceFileLoader("fbads", "/usr/local/bin/fb-ads").load_module()
    today = datetime.now(m.VN).date()
    accounts = [a for a in m.ACCOUNTS + m.ACCOUNTS_OPT if a not in SKIP_ACC]
    if back:
        end = today - timedelta(days=1)
        # mỗi đoạn tối đa 7 ngày
        starts = [end - timedelta(days=d) for d in range(back - 1, -1, -7)]
        for st in reversed(starts):  # đoạn mới nhất trước, để trang có số gần nhất sớm nhất
            en = min(st + timedelta(days=6), end)
            run(m, fb, str(st), str(en), accounts, dry)
    else:
        run(m, fb, str(today - timedelta(days=7)), str(today - timedelta(days=1)), accounts, dry)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("LỖI:", clean(e), file=sys.stderr)
        sys.exit(1)
