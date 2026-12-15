#!/usr/bin/env python3
"""Số quảng cáo theo từng video (Digital › Video đang ra đơn), 7 ngày gần nhất. Chỉ ĐỌC, không dùng AI.
 - Facebook (chỉ đọc, khoá sẵn của lệnh fb-ads): chi phí từng quảng cáo + video, ảnh đại diện đứng sau quảng cáo.
 - Pancake POS (chỉ đọc): đếm đơn theo mã quảng cáo (utm_content); không lấy tên, số điện thoại, địa chỉ khách.
 - Gửi lên web /api/ingest/ads-video. Lần nào lỗi thì web GIỮ số tốt gần nhất và báo lỗi trên trang.
Dùng hàm sẵn của /opt/ailla/ads-fb.py (danh sách tài khoản, khoá POS) nên không chép lại và không sửa script đó.
Cách chạy:  python3 ads-video.py --dry   (chỉ in tóm tắt, không gửi)
            python3 ads-video.py         (gửi lên web; cron 9h15 hằng ngày)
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


def clean(e):
    return str(e).split("api_key")[0][:140]


def spend_by_ad(fb, accounts, errors):
    """Chi phí từng quảng cáo. Trang nhỏ (50), nghỉ giữa các lần, gặp 'quá nhiều lệnh' thì chờ rồi thử lại."""
    out, since, until = {}, SINCE, UNTIL
    ACC_OF.clear()
    for acc in accounts:
        rows, after, tries = [], None, 0
        while True:
            q = {"level": "ad", "time_range": json.dumps({"since": since, "until": until}), "fields": "ad_id,spend", "limit": 50}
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
                out[x["ad_id"]] = out.get(x["ad_id"], 0.0) + float(x.get("spend") or 0)
                ACC_OF[x["ad_id"]] = acc
        time.sleep(4)
    return out


def orders_by_ad(m, errors):
    """Đếm đơn theo mã quảng cáo trong 7 ngày. Trả về (Counter, tổng đơn)."""
    cnt, total = Counter(), 0
    try:
        cfg = m.env_file(m.POS_ENV)
        start = int(datetime.combine(TODAY - timedelta(days=7), datetime.min.time(), m.VN).timestamp())
        end = int(datetime.combine(TODAY, datetime.min.time(), m.VN).timestamp())
        page = 1
        while page <= 60:
            d = m.pos_get(cfg, "/shops/{shop}/orders", {"page_size": 100, "page_number": page, "startDateTime": start, "endDateTime": end})
            for o in d.get("data", []):
                total += 1
                v = o.get("p_utm_content")
                if v:
                    cnt[str(v)] += 1
            if page >= int(d.get("total_pages") or 1):
                return cnt, total
            page += 1
            time.sleep(0.3)
        errors.append("Pancake: quá nhiều trang, dừng sớm")
    except BaseException as e:
        errors.append(f"Pancake: {type(e).__name__} {clean(e)}")
    return cnt, total


def ad_details(fb, ids, errors):
    """Tên, chiến dịch, video, ảnh của quảng cáo. Facebook bản mới bỏ tham số ids nên hỏi theo từng tài khoản, lọc theo mã quảng cáo."""
    out, by_acc = {}, {}
    for i in ids:
        if i in ACC_OF:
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
                        out[d["id"]] = d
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


def main():
    global TODAY, SINCE, UNTIL
    dry = "--dry" in sys.argv
    m = importlib.machinery.SourceFileLoader("adsfb", "/opt/ailla/ads-fb.py").load_module()
    fb = importlib.machinery.SourceFileLoader("fbads", "/usr/local/bin/fb-ads").load_module()
    TODAY = datetime.now(m.VN).date()
    SINCE, UNTIL = str(TODAY - timedelta(days=7)), str(TODAY - timedelta(days=1))
    errors = []
    accounts = [a for a in m.ACCOUNTS + m.ACCOUNTS_OPT if a not in SKIP_ACC]
    spend = spend_by_ad(fb, accounts, errors)
    orders, total = orders_by_ad(m, errors)
    want = {i for i, v in spend.items() if v > 0} | set(orders)
    det = ad_details(fb, want, errors)
    ads = []
    for i in want:
        d = det.get(i)
        if not d:
            continue
        c = d.get("creative") or {}
        story = c.get("effective_object_story_id") or ""
        ads.append({"ad_id": i, "ad": d.get("name", ""), "camp_id": (d.get("campaign") or {}).get("id", ""), "camp": (d.get("campaign") or {}).get("name", ""),
                    "acc": str(d.get("account_id", "")), "video_id": video_of(c), "story": story, "thumb_url": c.get("thumbnail_url", ""),
                    "spend": round(spend.get(i, 0.0)), "orders": orders.get(i, 0)})
    ads = [a for a in ads if a["video_id"]]
    vorders = Counter()
    for a in ads:
        vorders[a["video_id"]] += a["orders"]
    keep = [a for a in ads if vorders[a["video_id"]] > 0]
    no_order_spend = sum(a["spend"] for a in ads if vorders[a["video_id"]] == 0)
    best = {}
    for a in keep:
        b = best.get(a["video_id"])
        if not b or a["orders"] > b["orders"]:
            best[a["video_id"]] = a
    thumbs = {v: thumb_data(a["thumb_url"]) for v, a in best.items() if a["thumb_url"]}
    for a in keep:
        a["thumb"] = thumbs.get(a["video_id"], "") if best[a["video_id"]] is a else ""
        a.pop("thumb_url", None)
    ok = not errors and bool(keep)
    body = {"since": SINCE, "until": UNTIL, "ok": ok, "errors": errors, "ads": keep, "orders_total": total, "no_order_spend": no_order_spend}
    if dry:
        print(f"{SINCE}..{UNTIL} | tài khoản {len(accounts)} | quảng cáo có chi phí {sum(1 for v in spend.values() if v > 0)} | đơn {total} (có mã quảng cáo {sum(orders.values())})")
        print(f"video ra đơn {len(vorders) and sum(1 for v in vorders.values() if v > 0)} | dòng gửi {len(keep)} | ảnh {sum(1 for v in thumbs.values() if v)} | chi phí video chưa ra đơn {no_order_spend:,}")
        print(f"tổng chi phí mọi quảng cáo (trước thuế): {round(sum(spend.values())):,} | chi phí các dòng gửi: {sum(a['spend'] for a in keep):,}")
        print("ok:", ok, "| lỗi:", errors or "không")
        return
    req = urllib.request.Request(WEB, data=json.dumps(body, ensure_ascii=False).encode(), method="POST", headers={
        "Content-Type": "application/json", "X-Ingest-Key": open(KEY_FILE).read().strip(), "User-Agent": "ailla-ads-video/1.0"})
    with urllib.request.urlopen(req, timeout=90) as r:
        print(r.status, r.read().decode()[:200], "| ok:", ok, "| lỗi:", errors or "không")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("LỖI:", clean(e), file=sys.stderr)
        sys.exit(1)
