# 一行重跑：python -X utf8 -I scripts\run_all.py   （下載 → 建庫 → 驗證，紀錄寫到 out\更新紀錄.log）
import subprocess, sys, os, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
log = open(os.path.join(ROOT, "out", "更新紀錄.log"), "a", encoding="utf-8")
def say(m):
    line = "%s %s" % (datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), m); print(line); log.write(line + "\n"); log.flush()
say("=== 開始更新 ===")
for s in ("01_download.py", "02_build_db.py", "03_validate.py", "07_build_app_data.py", "08_resale_pairs.py", "09_build_resale_app_data.py", "12_build_report_rent.py"):
    p = subprocess.run([sys.executable, "-X", "utf8", "-I", os.path.join(ROOT, "scripts", s)], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    say("%s 結束碼 %d" % (s, p.returncode)); log.write((p.stdout or "")[-1500:] + (p.stderr or "")[-1500:] + "\n")
    if p.returncode: say("失敗，停止（舊資料庫保持不變）"); sys.exit(1)
say("=== 完成 ===")
