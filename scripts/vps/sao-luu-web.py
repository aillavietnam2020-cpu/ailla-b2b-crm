#!/usr/bin/env python3
"""sao-luu-web: sao lưu CẢ WEB ABOS mỗi tuần lên Drive, Ailla Center (Thảo, bot AILLA_CENTER) trông và báo chị Hoa.
Chị Hoa duyệt 19/12/2026: "đến ngày sao lưu mà không lên thì phải báo chị; trước ngày sao lưu cũng phải báo".

Cài ở VPS: /usr/local/bin/sao-luu-web (bản gốc trong repo: scripts/vps/sao-luu-web.py), lấy dữ liệu bằng /opt/ailla/sao-luu.mjs
(= scripts/sao-luu.mjs, cùng cách máy văn phòng sao lưu mỗi ngày vào ổ F). Khoá: /root/.config/ailla/sao-luu.json (chmod 600).

  sao-luu-web chay        sao lưu + đẩy lên Drive ổ 05 › "Sao lưu web ABOS" + báo web; lỗi thì nhắn chị ngay
  sao-luu-web nhac        nhắn chị: đêm nay sẽ sao lưu
  sao-luu-web kiem        sáng hôm sau: xem lần đêm qua đã lên Drive chưa, nhắn chị kết quả (lỗi / chưa chạy thì báo rõ)
  sao-luu-web trang-thai  in 5 lần gần nhất (để Ailla Center trả lời khi chị hỏi)

Bản trên Drive giữ mãi, không xóa. Trên VPS chỉ giữ 21 ngày cho đỡ đầy ổ (bản Drive vẫn còn).
"""
import datetime, glob, json, os, re, subprocess, sys, urllib.request

HOA = "8959489474"
CFG = "/root/.config/ailla/sao-luu.json"
OUT = "/root/sao-luu-web"
STATE = "/root/.config/ailla/sao-luu-drive.json"  # id thư mục Drive
O5 = "0AKUsD-7zJtqbUk9PVA"  # ổ 05 Lưu trữ báo cáo (chỉ tài khoản chị + tài khoản máy)
ACC = "aillavietnam2020@gmail.com"
LOG = "/var/log/sao-luu-web.log"
ENV = dict(os.environ, XDG_RUNTIME_DIR=os.environ.get("XDG_RUNTIME_DIR", "/run/user/0"),
           PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:" + os.environ.get("PATH", ""))


def ghi(m):
    line = datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S") + "  " + m
    print(line)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def nhan(text):
    """Ailla Center nhắn Telegram chị Hoa. Gateway lỗi thì gửi thẳng qua bot AILLA_CENTER."""
    p = subprocess.run(["openclaw", "message", "send", "--channel", "telegram", "--target", HOA, "-m", text, "--json"],
                       capture_output=True, text=True, timeout=120, env=ENV)
    if p.returncode == 0:
        ghi("đã nhắn chị: " + text.splitlines()[0])
        return True
    try:
        c = json.load(open("/root/.openclaw/openclaw.json"))
        acc = c["channels"]["telegram"]["accounts"]["default"]
        tok = acc.get("botToken") or acc.get("token")
        req = urllib.request.Request(f"https://api.telegram.org/bot{tok}/sendMessage",
                                     data=json.dumps({"chat_id": HOA, "text": text}).encode(), headers={"Content-Type": "application/json"})
        urllib.request.urlopen(req, timeout=60).read()
        ghi("đã nhắn chị (gửi thẳng bot): " + text.splitlines()[0])
        return True
    except Exception as e:  # không in khoá
        ghi("KHÔNG nhắn được chị: " + type(e).__name__)
        return False


def web(path, body=None):
    cfg = json.load(open(CFG))
    req = urllib.request.Request(cfg["url"].rstrip("/") + "/api/backup" + path, method="POST" if body is not None else "GET",
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"X-Backup-Key": cfg["key"], "Content-Type": "application/json", "User-Agent": "ailla-sao-luu-web/1.0"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read()).get("data")


def gog(*args):
    p = subprocess.run(["/usr/local/bin/aduca-google", "drive", *args, "-a", ACC, "--json", "--no-input"],
                       capture_output=True, text=True, timeout=1800, env=ENV)
    if p.returncode != 0:
        raise RuntimeError("Drive: " + (p.stderr or p.stdout).strip()[-200:])
    return json.loads(p.stdout)


def thu_muc():
    try:
        return json.load(open(STATE))["folder"]
    except Exception:
        pass
    for f in gog("ls", "--parent", O5).get("files", []):
        if f.get("name") == "Sao lưu web ABOS" and f.get("mimeType", "").endswith("folder"):
            fid = f["id"]
            break
    else:
        r = gog("mkdir", "Sao lưu web ABOS", "--parent", O5)
        fid = (r.get("file") or r.get("folder") or r)["id"]
    json.dump({"folder": fid}, open(STATE, "w"))
    return fid


def chay():
    os.makedirs(OUT, exist_ok=True)
    ten, bang, dong = "", 0, 0
    try:
        env = dict(ENV, SAO_LUU_DIR=OUT, SAO_LUU_GIU_NGAY="21", SAO_LUU_CFG=CFG)
        p = subprocess.run(["node", "/opt/ailla/sao-luu.mjs"], capture_output=True, text=True, timeout=5400, env=env)
        m = re.search(r"Đã sao lưu: (\S+) \((\d+) bảng, (\d+) dòng", p.stdout)
        if p.returncode != 0 or not m:
            raise RuntimeError("lấy dữ liệu từ web lỗi: " + (p.stdout + p.stderr).strip()[-200:])
        ten, bang, dong = m.group(1), int(m.group(2)), int(m.group(3))
        file = os.path.join(OUT, ten)
        if subprocess.run(["gzip", "-t", file]).returncode != 0:
            raise RuntimeError("file sao lưu hỏng (giải nén thử không được)")
        if bang < 150 or dong < 1000:
            raise RuntimeError(f"file sao lưu thiếu bất thường ({bang} bảng, {dong} dòng)")
        size = os.path.getsize(file)
        up = gog("upload", file, "--parent", thu_muc(), "--name", ten)["file"]
        got = gog("get", up["id"])["file"]
        if int(got.get("size") or 0) != size:
            raise RuntimeError(f"Drive nhận {got.get('size')} byte, file trên máy {size} byte")
        link = got.get("webViewLink") or f"https://drive.google.com/file/d/{up['id']}/view"
        web("/ket-qua", {"ok": True, "file": ten, "bytes": size, "tables": bang, "rows": dong, "link": link})
        ghi(f"XONG {ten} {size} byte, {bang} bảng, {dong} dòng, đã lên Drive")
    except Exception as e:
        loi = str(e)[:400]
        ghi("LỖI " + loi)
        try:
            web("/ket-qua", {"ok": False, "file": ten, "loi": loi})
        except Exception as e2:
            ghi("không báo được web: " + str(e2)[:200])
        nhan(f"❌ SAO LƯU WEB ABOS ĐÊM NAY KHÔNG LÊN DRIVE\nLỗi: {loi}\n\nEm (Ailla Center) sẽ báo kỹ thuật xử lý. Bản sao lưu hằng ngày trên máy văn phòng (ổ F) vẫn còn.")
        sys.exit(1)


def nhac():
    nhan("🔔 Nhắc lịch: đêm nay 0 giờ 30 web ABOS tự sao lưu toàn bộ dữ liệu lên Drive (ổ 05 › Sao lưu web ABOS). "
         "Sáng mai 7 giờ 30 em báo chị kết quả.")


def kiem():
    try:
        ds = web("/ket-qua") or []
    except Exception as e:
        nhan("⚠️ Sáng nay em không đọc được kết quả sao lưu từ web (" + str(e)[:120] + "). Chị cho kỹ thuật kiểm tra giúp em.")
        return
    gan = [x for x in ds if (datetime.datetime.now(datetime.timezone.utc) - datetime.datetime.fromisoformat(x["at"].replace("Z", "+00:00"))).total_seconds() < 14 * 3600]
    ok = [x for x in gan if x.get("ok")]
    if ok:
        x = ok[-1]
        nhan(f"✅ Sao lưu web ABOS đêm qua đã lên Drive: {x.get('file')}, {round((x.get('bytes') or 0) / 1048576)} MB, "
             f"{x.get('tables')} bảng, {format(x.get('rows') or 0, ',').replace(',', '.')} dòng.\n{x.get('link', '')}")
    elif gan:
        nhan("❌ Sao lưu web ABOS đêm qua bị lỗi, CHƯA lên Drive: " + (gan[-1].get("loi") or "") + "\nChị cho kỹ thuật xử lý giúp em.")
    else:
        nhan("❌ Đêm qua sao lưu web ABOS KHÔNG CHẠY (không có kết quả nào). Chị cho kỹ thuật kiểm tra VPS giúp em.")


def trang_thai():
    for x in (web("/ket-qua") or [])[-5:]:
        print(("XONG " if x.get("ok") else "LỖI  ") + x["at"][:16].replace("T", " ") + " UTC  " +
              (f"{x.get('file')} {round((x.get('bytes') or 0) / 1048576)} MB, {x.get('rows')} dòng  {x.get('link', '')}" if x.get("ok") else x.get("loi", "")))


if __name__ == "__main__":
    lenh = sys.argv[1] if len(sys.argv) > 1 else ""
    {"chay": chay, "nhac": nhac, "kiem": kiem, "trang-thai": trang_thai}.get(lenh, lambda: print(__doc__))()
