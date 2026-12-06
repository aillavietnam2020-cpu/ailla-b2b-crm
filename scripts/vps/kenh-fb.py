#!/usr/bin/env python3
"""Số liệu Fanpage cho trang Marketing › Quản lý kênh (CEO duyệt 06/12/2026).

Mỗi sáng: với mọi page đã nối trong /root/.config/openclaw/facebook-pages.json (công cụ fb-page),
lấy số theo ngày 90 ngày gần nhất (lượt xem, xem video ≥3 giây, thời gian xem, tương tác,
theo dõi mới, bỏ theo dõi, lượt xem trang) và bài 35 ngày gần nhất kèm số từng bài,
rồi đẩy lên web /api/ingest/kenh-fb. Chỉ ĐỌC Facebook, không đăng, không sửa gì trên page.

Cài: chép vào /opt/ailla/kenh-fb.py, cron: 20 8 * * * /usr/bin/python3 /opt/ailla/kenh-fb.py >> /var/log/kenh-fb.log 2>&1
Khoá gửi lên web: /root/.config/ailla/ingest.key. Script không in, không ghi lại khoá nào."""
import datetime as dt
import importlib.machinery
import importlib.util
import json
import sys
import urllib.request
from pathlib import Path

WEB = "https://ailla-b2b-crm.aillavietnam2020.workers.dev/api/ingest/kenh-fb"
KEY_FILE = Path("/root/.config/ailla/ingest.key")
METRICS = ["page_media_view", "page_video_views", "page_video_view_time", "page_post_engagements",
           "page_daily_follows", "page_daily_unfollows", "page_views_total"]
POST_METRICS = ["post_media_view", "post_total_media_view_unique", "post_video_views", "post_clicks"]


def load_fbpage():
    ld = importlib.machinery.SourceFileLoader("fbpage", "/usr/local/bin/fb-page")
    spec = importlib.util.spec_from_loader("fbpage", ld)
    mod = importlib.util.module_from_spec(spec)
    ld.exec_module(mod)
    return mod


def page_token(page):
    for k, v in page.items():
        if "token" in k.lower() and isinstance(v, str) and v:
            return v
    return ""


def num(v):
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, dict):
        return sum(x for x in v.values() if isinstance(x, (int, float)))
    return 0


def day_of(end_time):
    # Facebook ghi end_time là nửa đêm đầu ngày hôm sau (giờ Thái Bình Dương) -> lùi 1 ngày cho đúng ngày Meta hiển thị
    d = dt.date.fromisoformat(end_time[:10]) - dt.timedelta(days=1)
    return d.isoformat()


def page_days(fb, page, tok, since, until):
    days, errs = {}, []

    def put(metric, payload):
        i = METRICS.index(metric)
        for row in payload.get("data", []):
            if row.get("period") != "day":
                continue
            for v in row.get("values", []):
                d = day_of(v["end_time"])
                days.setdefault(d, [0] * len(METRICS))[i] = num(v.get("value"))

    def get(metrics):
        return fb.call("GET", f"{page['id']}/insights", {"metric": ",".join(metrics), "period": "day",
                       "since": since, "until": until, "access_token": tok}, secrets=(tok,))
    try:
        r = get(METRICS)
        for row in r.get("data", []):
            if row.get("name") in METRICS:
                put(row["name"], {"data": [row]})
    except Exception:  # một chỉ số không hỗ trợ thì lấy từng chỉ số
        for m in METRICS:
            try:
                put(m, get([m]))
            except Exception as e:  # noqa: BLE001
                errs.append(f"{m}: {str(getattr(e, 'message', e))[:80]}")
    return days, errs


def page_posts(fb, page, tok, since):
    out, url_params = [], {
        "fields": "id,created_time,message,permalink_url,shares,reactions.summary(total_count).limit(0),"
                  "comments.summary(total_count).limit(0),insights.metric(" + ",".join(POST_METRICS) + ")",
        "since": since, "limit": 100, "access_token": tok}
    path = f"{page['id']}/posts"
    for _ in range(3):
        r = fb.call("GET", path, url_params, secrets=(tok,))
        for p in r.get("data", []):
            ins = {}  # Facebook trả cả số trọn đời (lifetime) lẫn theo ngày cho cùng chỉ số: lấy số trọn đời
            for x in (p.get("insights") or {}).get("data", []):
                if x.get("period") == "lifetime":
                    ins[x.get("name")] = num((x.get("values") or [{}])[0].get("value"))
            out.append({"id": p["id"], "t": p.get("created_time", ""), "m": (p.get("message") or "").split("\n")[0][:120],
                        "u": p.get("permalink_url", ""), "v": ins.get("post_media_view", 0), "r": ins.get("post_total_media_view_unique", 0),
                        "vv": ins.get("post_video_views", 0), "cl": ins.get("post_clicks", 0),
                        "re": ((p.get("reactions") or {}).get("summary") or {}).get("total_count", 0),
                        "c": ((p.get("comments") or {}).get("summary") or {}).get("total_count", 0),
                        "s": (p.get("shares") or {}).get("count", 0)})
        nxt = ((r.get("paging") or {}).get("cursors") or {}).get("after")
        if not nxt or len(r.get("data", [])) < 100:
            break
        url_params = {**url_params, "after": nxt}
    return out


def main():
    fb = load_fbpage()
    cfg = fb.load()
    pages = cfg["pages"] if isinstance(cfg, dict) and "pages" in cfg else cfg
    today = dt.date.today()
    since, until = (today - dt.timedelta(days=89)).isoformat(), today.isoformat()
    psince = (today - dt.timedelta(days=35)).isoformat()
    out = {}
    for page in pages:
        tok = page_token(page)
        row = {"name": page.get("name", ""), "days": {}, "posts": [], "err": []}
        if not tok:
            row["err"].append("không có mã truy cập page")
        else:
            try:
                row["days"], row["err"] = page_days(fb, page, tok, since, until)
            except Exception as e:  # noqa: BLE001
                row["err"].append("số ngày: " + str(getattr(e, "message", e))[:120])
            try:  # tên trong link page (facebook.com/<user>) để web nhận ra page khi thêm kênh bằng link
                row["user"] = fb.call("GET", str(page["id"]), {"fields": "username", "access_token": tok}, secrets=(tok,)).get("username", "")
            except Exception:  # noqa: BLE001
                pass
            try:
                row["posts"] = page_posts(fb, page, tok, psince)
            except Exception as e:  # noqa: BLE001
                row["err"].append("bài: " + str(getattr(e, "message", e))[:120])
        out[str(page["id"])] = row
    body = json.dumps({"metrics": METRICS, "pages": out}, ensure_ascii=False).encode()
    if "--thu" in sys.argv:  # chạy thử: chỉ in tóm tắt, không gửi
        for k, v in out.items():
            print(k, v["name"], len(v["days"]), "ngày,", len(v["posts"]), "bài", v["err"][:2])
        print("tổng", len(body), "byte")
        return 0
    req = urllib.request.Request(WEB, data=body, method="POST", headers={
        "Content-Type": "application/json", "X-Ingest-Key": KEY_FILE.read_text().strip(), "User-Agent": "ailla-kenh-fb/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        print(dt.datetime.now().isoformat(timespec="seconds"), "gửi", len(out), "page,", len(body), "byte:", r.status)


if __name__ == "__main__":
    sys.exit(main())
