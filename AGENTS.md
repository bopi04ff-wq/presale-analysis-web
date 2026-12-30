# 實價行情簿：交接說明（2026-12-30）

## 接手與記錄（Codex、Claude 都一樣，必做）
開工：
1. `git pull --ff-only`
2. 讀本檔、`STATUS.md`、`WORKLOG.md` 最上面幾筆。
收工（每完成一件事就做，不要累積到最後）：
1. `WORKLOG.md` 最上面加一筆：日期、誰做的、改了什麼與為什麼、怎麼驗證的、沒做完或踩到的坑。
2. 覆寫 `STATUS.md`（40 行以內）：現在能用什麼、進行中、下一步、等擁有者決定的事。
3. 和程式一起提交並推送。沒寫紀錄、沒推送，就不算完成。
4. 做到一半要停：照樣寫紀錄；半成品放到分支 `wip/<主題>` 推上去，不要放進 main（main 一推就上線）。

同一時間只由一方改。

## 現況
- 公開網站：https://bopi04ff-wq.github.io/presale-analysis-web/
- Repo：https://github.com/bopi04ff-wq/presale-analysis-web （公開，分支 main）
- 工具的程式、文件、驗證結果都在 repo 裡；原始下載檔與資料庫不上傳（`scripts/01_download.py`、`02_build_db.py` 可重建）。
- 推送到 main 就會自動重建資料並部署；另排程每月 3、13、23 日 03:17（台灣）更新。失敗時 GitHub 寄信，網站保留舊版。
- 雲端每次更新後會自己提交 `status/last_update.txt`，**推送前先 `git pull --ff-only`**。

## 結構
- `app/`：純靜態前端。`app.js` 預售屋、`resale.js` 中古屋（六都）、`style.css`。`app/data/` 是產出物，不進版控。
- `scripts/`：`01_download` → `02_build_db` → `07_build_app_data`（預售）→ `09_build_resale_app_data`（中古）→ `10_check`（筆數異常就中止）。
- `scripts/common.py`、`resale_common.py`：特殊交易旗標規則。`03_validate.py` 有一份重複邏輯，改規則要一起改。
- `03` 驗證、`04` 產生 `驗證報告.md`（改報告內容要改 04）、`06` 捷運站行政區、`08` 中古轉手驗證、`run_all.py` 全部重跑。
- `out/` 驗證結果；`data/` 捷運站資料。`進度.md` 是 2026-12-30 前的紀錄，之後改記在 `STATUS.md`、`WORKLOG.md`。

## 本機執行
    python -X utf8 -I scripts\run_all.py
    python -X utf8 -m http.server 18765 --bind 127.0.0.1 --directory app

## 規則（擁有者定的）
- 只用政府公開資料，保留出處與授權標示。
- 不爬樂居或任何商業網站；不用螢幕控制，一律檔案與背景方式。
- 不沿用參考產品的外觀與品牌。
- repo 是公開的：不提交姓名、email、本機路徑、密碼、金鑰、客戶資料或任何其他專案內容；稱呼一律寫「擁有者」。提交前看一次 `git diff --staged`。
- 提交身分用 GitHub 的 noreply email。
- 要花錢、註冊、登入、取得金鑰的事，先問擁有者。
- 使用者看繁體中文，回報要短、白話。

## 已知限制與待辦
- 捷運步行地圖未做：資料只有地號或部分門牌，沒有合法的座標來源。國土測繪中心的地號查詢只供其網頁使用，曾被擋下，不要偽造來源標頭繞過。可行路徑是申請許可或 TGOS 金鑰。
- 中古屋沒有社區名稱，只能依門牌；預售建案無法自動對到交屋後中古行情。
- 預售屋的轉手賺賠已決定不做；中古屋「二手轉二手」與「預售登記後第一次轉手」價差已上線，需標明不是實際賺賠。
- 只保留最近 8 季；捷運站清單 `data/mrt_stations.json` 是固定檔。
- 可做的優化：中古屋比較功能、直接搜門牌（不用先選區）、屋齡與型態篩選、收藏、名詞解釋、缺字提醒、真機與無障礙測試。
- 檔案大小：部署約 45 MB，單檔最大約 1.1 MB。
