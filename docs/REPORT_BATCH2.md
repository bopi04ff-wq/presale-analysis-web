# 報告第 2 批：全台門牌查詢

## 實作與驗收計畫
- 資料：用 `scripts/01_download.py --local-only` 解出本機最近 8 季全國買賣檔，再執行 02、09、10。不得連線下載。原行政區、建築及交易識別算法不變；重建前後比對既有六都分檔。
- 查詢：報告完整門牌欄下直接查詢，只讀摘要索引及指定行政區；同門牌、同巷弄、同路街、同行政區互斥分組，各組分批顯示。沿用現有案例控制及快照契約。
- 邊界：台／臺與全形字正規化；號、之號、段、巷弄不做子字串誤配；農村無路名地址仍可同門牌／同行政區查詢。缺縣市、缺行政區、查無交易、載入失敗各自說明，不推估。
- 驗證：新增離線解壓、22 縣市資料覆蓋與容量檢查；合成查詢測試涵蓋分層、換地址競態、失敗重試、快照及儲存失敗；22 縣市實際地址於手機與桌機驗收，輸出僅放 repo 外；重跑原全站與報告測試。
- 本批只留工作區，不推送、不部署；完成更新 STATUS、WORKLOG 後停止。

## 使用方式
1. 開啟 `report.html`，在「完整門牌」填寫縣市、鄉鎮市區與門牌號，按查詢或 Enter。
2. 結果依同門牌、同巷弄、同路街（含段）、同行政區互斥列出，每層先顯示 30 筆，可繼續展開。沒有巷弄或路街的地址會說明不適用的層級。
3. 每筆可看原始門牌、成交日、坪數、樓層、成交時屋齡、型態、價格及特殊交易旗標；就地納入／排除、寫原因、收藏案例。納入後報告立即更新。
4. 選取沿用網站案例快照與識別格式，既有門牌頁、收藏備份及 JSON 匯出仍可接續使用。使用者輸入不放入請求網址，不上傳。

搜尋正規化台／臺、全形數字、數字段巷弄號及來源的巿／市字形；畫面與快照保留來源原文。比對使用逐筆原始門牌，處理來源省略縣市或重複行政區及舊建築分組合併「號之」的情況。這是同門牌分層，不代表同戶或距離接近。無法辨識或未有資料的行政區會明確說明，不查鄰區、不推估。

## 本機重建與測試
```text
python -X utf8 scripts/01_download.py --local-only
python -X utf8 scripts/02_build_db.py
python -X utf8 scripts/09_build_resale_app_data.py
python -X utf8 scripts/10_check.py
python -X utf8 -m unittest discover -s tests
npm run test:browser
node scripts/report_nationwide_acceptance.cjs <repo 外的輸出資料夾>
```
本批未重新下載；使用本機 113S4～115S3。既有預售網頁資料未改，若需要完整重建預售產物，可另執行 `07_build_app_data.py`。請勿用預設會下載的 `run_all.py` 取代此離線流程。

`10_check.py` 會更新本機產製紀錄；本批保留原 `status/last_update.txt`，避免把本機重建誤當上線日期。GitHub Actions 仍在 main 才部署，新增全台覆蓋、容量及報告查詢測試；本批沒有執行雲端流程。

## 驗證與限制
- Python 12 項資料／離線解壓測試、原網站及報告 375px／1440px 瀏覽器回歸通過。
- 四層互斥、段巷弄號邊界、缺資料不補零、分批顯示、Enter 查詢、失敗重試、舊請求不覆蓋新地址、瀏覽器儲存失敗提示均有合成資料測試。
- 全台 22 縣市、351 行政區、277,365 筆中古成交；原六都 156 個分檔逐檔雜湊完全不變，涵蓋舊建築 ID 與交易識別。
- 22 縣市各一址在 375px／1440px 共 44 組實測均查得同門牌成交，逐一驗證只載入索引與單一行政區，並驗證舊門牌頁與 JSON 快照識別一致。
- 部署目錄 203,058,036 bytes（203.06 MB／193.65 MiB），最大檔案 7,384,980 bytes；低於 250 MB 檢查上限，遠低於 1 GB。
- 真實門牌驗收結果與截圖只在 repo 外 `%TEMP%/presale-report-batch2/`；不提交、不作為公開產物。
- 未驗：實體手機、Safari／Firefox、實體輔具、真實手機網路效能、雲端 Actions 與部署。本批不包含地圖、生活圈、租金等後續批次。

## 變更檔案
- 資料與 CI：`scripts/01_download.py`、`02_build_db.py`、`09_build_resale_app_data.py`、`10_check.py`、`.github/workflows/update.yml`。
- 報告與共用案例：`app/report-search.js`（新增）、`report.html`、`report.js`、`report.css`、`transaction-filter.js`。
- 全台文字與操作說明：`app/app.js`、`resale.js`、`index.html`、`.github/README.md`。
- 測試與驗收：`tests/test_download.py`、`report_address.cjs`、`report_search_browser.cjs`、`scripts/report_nationwide_acceptance.cjs`（新增）；`tests/test_app_data.py`、`browser_smoke.cjs`、`package.json`（更新）。
- 交接：本文件、`STATUS.md`、`WORKLOG.md`。產生的資料庫與 `app/data/` 沿用忽略規則，不納入提交。
