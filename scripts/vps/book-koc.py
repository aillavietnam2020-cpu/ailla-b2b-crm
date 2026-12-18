#!/usr/bin/env python3
"""Đọc tab "Book KOC" của file agency (CHỈ ĐỌC) rồi đẩy lên Trang quản trị Ailla (web tự đọc từng dòng ra bảng KOC).
Chạy bằng cron mỗi sáng 7h30 (30 7 * * *). Không dùng AI, không tốn token. Khoá đẩy lên web: /root/.config/ailla/ingest.key.
Cột P (Thông tin nhận hàng: tên, SĐT, địa chỉ người thật) bị bỏ trống TRƯỚC khi gửi, không rời khỏi VPS.
Thử không gửi: python3 book-koc.py --dry"""
import json, subprocess, sys, urllib.request

SHEET = "1Fd8YPlfhTMC6qELYohoOdFhxMExzZh2_3YedEDyodaw"
TAB = "Book KOC"
URL = "https://ailla-b2b-crm.aillavietnam2020.workers.dev/api/ingest/book-koc"
COT_NHAN_HANG = 15  # cột P

def read():
    out = subprocess.run(["aduca-google", "sheets", "get", SHEET, f"{TAB}!A1:AF2000", "--json"],
                         capture_output=True, text=True, timeout=180)
    if out.returncode != 0:
        raise RuntimeError(f"đọc tab lỗi: {out.stderr.strip()[-300:]}")
    return json.loads(out.stdout).get("values", [])

def main():
    V = read()
    for r in V[2:]:
        if len(r) > COT_NHAN_HANG:
            r[COT_NHAN_HANG] = ""
    n = sum(1 for r in V[2:] if len(r) > 5 and str(r[5]).strip())
    print(f"đọc {len(V)} dòng, {n} dòng có tên KOC")
    if "--dry" in sys.argv:
        return
    if n < 50:
        raise RuntimeError("quá ít dòng, nghi file đổi cấu trúc, không gửi")
    key = open("/root/.config/ailla/ingest.key").read().strip()
    req = urllib.request.Request(URL, data=json.dumps({"values": V}, ensure_ascii=False).encode(),
                                 headers={"Content-Type": "application/json", "X-Ingest-Key": key, "User-Agent": "ailla-book-koc/1.0"}, method="POST")
    with urllib.request.urlopen(req, timeout=60) as r:
        print(r.status, r.read().decode()[:200])

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("LỖI:", e, file=sys.stderr)
        sys.exit(1)
