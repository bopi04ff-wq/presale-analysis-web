# 預售屋分析工具｜階段一：資料驗證

資料來源：內政部不動產成交案件實價登錄（預售屋買賣）https://plvr.land.moi.gov.tw/DownloadOpenData
授權：政府資料開放授權條款第 1 版（可商用，須標示出處）。

## 一行指令重新跑（下載最新 8 季 → 重建資料庫 → 重算驗證，約 30 秒）

```powershell
python -X utf8 -I scripts\run_all.py
```

紀錄寫在 `out\更新紀錄.log`；失敗時舊資料庫不會被覆蓋。需要 Windows 內建的 `curl`（政府站台憑證 Python 3.13+ 不接受，所以下載走 curl）。

## 網頁成品（預售屋行情簿）
- 位置：`app\`（`index.html`＋`style.css`＋`app.js`＋`data\*.json`），純靜態，不需後端。
- 本機預覽：`python -X utf8 -m http.server 18765 --directory app`，瀏覽器開 http://127.0.0.1:18765/
- 資料由 `scripts\07_build_app_data.py` 產生，`run_all.py` 會一併重做。

## 資料夾
| 路徑 | 內容 |
|---|---|
| `驗證報告.md` | 給擁有者看的結論 |
| `進度.md` | 各工作項目狀態 |
| `raw\*.zip` | 政府原始檔，原樣保留 |
| `raw_extracted\` | 解壓出的預售屋 CSV 與欄位說明 |
| `data\presale.db` | SQLite：`presale`（主檔）、`park`（車位）、`land`（土地） |
| `out\` | 欄位盤點、各驗證的明細 CSV、results.json、更新紀錄 |
| `scripts\01_download.py` | 下載 8 季（最新兩季每次重抓） |
| `scripts\02_build_db.py` | 合併成 SQLite |
| `scripts\03_validate.py` | 全部驗證 → `out\` |
| `scripts\07_build_app_data.py` | 產生網頁資料到 `app\data\` |
| `scripts\06_mrt_districts.py` | 捷運站所在行政區（只需偶爾重跑） |
| `scripts\04_make_report.py` | 依 `out\results.json` 重寫 `驗證報告.md`（結論文字是 2026-12-19 的判斷，資料更新後請重新檢視） |
| `scripts\register_schedule.ps1` | 建立每 10 天更新的 Windows 排程（建完即停用） |

## 換季與部署前檢查

- 建庫只讀最新 8 季解壓資料；舊季度目錄保留也不會混入。
- 中古成交必須涵蓋臺灣本島 19 縣市；澎湖、金門、連江可能在期間內無可列住宅成交，不因此阻止部署。未知／重複代碼及空的縣市索引仍會失敗。
- 保留預售 60,000 筆／3,000 建案、中古 220,000 筆／至少 300 行政區、部署小於 300 MB 等異常檢查，不要求固定 22 縣市或 351 行政區。
- 報告頁辨識到沒有資料的縣市時會明確提示；舊連結及收藏仍可開啟缺資料說明，收藏不刪除。查無資料不代表未售出或沒有價值。
- 部署前執行 `python -X utf8 scripts/10_check.py`、`python -X utf8 -m unittest discover -s tests`、`npm run test:browser`。合成測試中的固定季別／縣市數不依賴當期政府資料。

## 排程（預設停用，等擁有者同意）
- 名稱：`PresaleDataRefresh10d`，每 10 天凌晨 3:17 執行 `run_all.py`。
- 啟動：`Enable-ScheduledTask -TaskName PresaleDataRefresh10d`
- 停用：`Disable-ScheduledTask -TaskName PresaleDataRefresh10d`
- 排程只更新資料與驗證數字，不會改寫 `驗證報告.md`。
