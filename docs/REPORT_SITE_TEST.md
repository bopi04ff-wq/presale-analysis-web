# 全站完整測試：改版 A

日期：2027-01-02。執行：Codex。分支 `test-full`，基底 `21a9a2cba892b55ab0d3299608cd8640ad68a3f8`。

## 結論與邊界

- 本機已修正 3 類問題：報告連點跳步、來源地址重複行政區／「巿」異體字造成查不到、已納入無路街地址卻提示尚未納入。
- 22 縣市各抽一筆可用門牌，375px、1280px 共 44 組實際完成「首頁輸入→查詢→明細納入→報告四步驟→下載→重整→上一頁／下一頁」。這是抽樣覆蓋，不代表全資料庫每一個地址都查過。
- 原有全套 21 支腳本、其中補充操作 210 項、Python 26 項、新增 14 項回歸通過；UI A 每種寬度 67 狀態通過。新版操作測試直接使用真實導覽，沒有套用舊介面導航 adapter。
- 公開站已完成主要流程只讀驗收。公開站仍是 `21a9a2c`，本次修正僅在工作樹，不能將本機修後結果當成已上線結果。
- PDF 逐頁檢查 PASS；PPTX 內容／結構 PASS，**原生 PowerPoint／LibreOffice 排版未驗**。Firefox 已下載但無法啟動測試，未驗。WebKit 通過不等於實機 Safari 通過。
- 未提交、未推送、未部署、未花錢、未爬商業網站。真實門牌、截圖與匯出檔留在 repo 外 TEMP；本文件不收錄門牌。

標記：PASS＝本次有成功證據；FAIL＝本次驗出失敗；未驗＝沒有完成該項必要驗證。修正項保留「修前 FAIL → 修後 PASS」，不抹去失敗紀錄。

## 環境與方法

先讀 `AGENTS.md`、`REPORT-RULES.md`、`docs/ui-a/SPEC.md`，以及 ROADMAP／STATUS／WORKLOG。開工 `git pull --ff-only` 因 `.git/FETCH_HEAD` 寫入權限遭拒；未繞過，讀回目前分支與 SHA 後在指定工作樹測試。使用者本次「不提交、不推送」優先於 AGENTS 的收工提交要求。

- Windows、Node／Playwright 1.62.1；Python 3.14；本機純靜態伺服器，測試也可自行開隔離隨機連接埠。
- Chromium：375×812、1280×812 主流程；狀態矩陣為 375×900、1280×900，另有頁尾遮擋檢查。
- WebKit 26.5（v2336）：兩寬度 67 狀態與一縣市兩寬度完整主流程、PPTX 下載通過。列印只確認按鈕呼叫，不冒充原生 PDF 儲存。
- Firefox v1538：下載成功，兩種啟動診斷均卡在 `RenderCompositorSWGL failed mapping default framebuffer, no dt`，不能進入頁面；列未驗。
- 除原有回歸外，以隔離新瀏覽器從首頁逐步操作；另用互動式 Playwright 讀目前畫面、亂搜、縮短關鍵字、查看無結果、開門牌、納入、收藏、匯出案例、下載備份、移除收藏再匯回。沒有只依賴腳本既有成功訊息。
- 故障狀態以受控延遲、503、失效 JSON、Storage 寫入失敗注入；不破壞公開站資料。

## 頁面與操作清單

以下 PASS 均包含 375px、1280px；未標示的其他瀏覽器範圍以「環境與方法」為準。舊全套部分測試使用既有 adapter；新版狀態矩陣、全縣市主流程及新增回歸直接操作新版 UI，兩者合併判定。

| 區域 | 實際操作與狀態 | 結果 | 主要證據 |
|---|---|---|---|
| 共用導覽 | 查行情、收藏、報告、教學、回首頁、桌機頂列／手機底列 | PASS | UI A、互動走查 |
| 共用說明 | ⓘ 展開／收合、資料期間、來源與排除規則 | PASS | 67 狀態矩陣 |
| 首頁 | 空白、門牌／路名／建案、Enter、查行情、中古／預售切換 | PASS | 新主流程、UI A |
| 最近查過 | 出現、重整保存、重新查詢、清除、無紀錄隱藏 | PASS | UI A shell／revision |
| 預售列表 | 搜尋、縣市、排序、10 筆門檻、更多、無結果、加入比較 | PASS | browser_smoke、補充 210 項 |
| 預售詳情 | 走勢、銷售表、明細、說明、房型、特殊交易開關 | PASS | UI A、browser_smoke |
| 圖表／彈窗 | 數字表、游標／鍵盤、銷售格交易彈窗、關閉／Escape | PASS | browser_smoke、UI A |
| 預售成交 | 卡片納入／取消、篩選、原有明細、更多、排除原因、清註記 | PASS | UI A、case／補充回歸 |
| 預售比較 | 加入、托盤、比較頁、移除、清空、重整 | PASS | browser_smoke、remaining_actions |
| 中古全台 | 直接搜門牌、縣市、行政區、屋齡、兩字門檻、無結果 | PASS | 22 縣市、新增地址回歸 |
| 中古區域列表 | 搜尋、排序、屋齡／型態、更多、篩選保存 | PASS | 補充 210 項、browser_smoke |
| 中古詳情 | 走勢、成交明細、轉手價差、說明、特殊交易／房型 | PASS | UI A、browser_smoke |
| 中古成交 | 點卡片／＋納入與取消、本案、更多、原始明細、註記 | PASS | UI A、22 縣市 |
| 中古比較 | 加入、重整、比較、移除、空比較 | PASS | report_full_browser |
| 收藏 | 建案、門牌、篩選、案例註記、回原位置、逐項移除、空白 | PASS | browser_smoke、remaining_actions、互動走查 |
| 備份 | 空白／有資料 JSON 下載、匯入合併、保留目前版本、跨 context 還原 | PASS | browser_smoke、互動走查 |
| 備份錯誤 | 壞 JSON、錯版本／結構、寫入失敗、錯誤後再匯出比對未損壞 | PASS | 原有備份回歸、新增 adversarial |
| 案例匯出 | 真實 download、JSON 可解析、選取時快照、原值與來源欄位 | PASS | browser_smoke、互動走查 |
| 案例匯入 | 透過完整備份還原案例與註記 | PASS | 備份測試 |
| 單獨案例 JSON 匯入 | 現有匯入入口只支援備份格式；沒有獨立案例檔匯入功能 | 未驗 | 功能建議，不新增入口 |
| 新手指南 | 所有折疊章節、連結、頁尾、375px 長頁 | PASS | UI A、remaining_actions |
| 報告第 1 步 | 門牌必填、本案欄位、補充資料、照片／圖說、租金、在售貼入 | PASS | wizard、full_browser、extensions |
| 報告照片 | 合法圖片、錯格式／數量限制、圖說、刪除、重新整理提示 | PASS | extensions、remaining_actions |
| 報告第 2 步 | 同門牌／巷弄／路段／其他分層、計數、更多、納入／排除 | PASS | UI A、report_search、22 縣市 |
| 查詢失敗 | 不完整門牌、未辨識區域、無同門牌、載入中、失敗、重試 | PASS | UI A、report_state_regressions |
| 地圖／設施 | 開關、縮放、四方向、中心／清除、座標欄、手動來源、失敗重試 | PASS | map／geo／area／life、補充 210 項 |
| 地圖無資料 | 無座標不造點、行政區後備、跨市隔離、未知地區提示 | PASS | area_view、area_browser |
| 報告第 3 步 | 0／1／3 筆、統計、至少 3 筆才可確認、出價欄位與確認 | PASS | UI A、report_browser、wizard |
| 報告第 4 步 | 預覽縮放、列印按鈕、PPTX、返回修改、說明、長頁頁尾 | PASS | journey、PPTX、UI A |
| 四步驟導覽 | 下一步／上一步／步驟鈕、必填驗證、雙擊、鍵盤 Enter | PASS | 新增雙擊回歸 |
| 租金／在售 | 各型態／期間、欄位驗證、計算、手動來源、章節開關、匯出 | PASS | rent、listings、extensions |
| 數值與文字輸入 | 負數、0、範圍反轉、超長字、極大金額、HTML 字串 | PASS | state_regressions、full_browser、adversarial |
| 舊本機資料 | 舊收藏／本案／案例、破損 JSON、錯型別、不再可用資料 | PASS | UI A、新增 adversarial |
| 返回與重整 | 44 組路徑保存地址與第 4 步；回上一頁再前進；出價確認不自動恢復 | PASS | 22 縣市主流程 |
| 連點 | 導覽、查詢、資料重載、PDF 鎖定；無重複下載／未處理例外 | PASS | 新增回歸、remaining_actions |
| 慢速／錯誤 | 人工延遲、503、查詢取消／晚回覆、重試、Storage 不可用 | PASS | UI A、state_regressions、missing_coverage |
| 版面 | ≥15px 內文、≥44px 觸控、無頁面橫向溢出、固定列不遮頁尾 | PASS | 每寬度 67 狀態與完整頁截圖 |
| 無障礙基本操作 | 標籤、Tab／方向鍵、Escape、展開狀態、錯誤訊息 | PASS | browser_smoke、UI A；非完整 WCAG 認證 |
| 實機與輔助科技 | iPhone／Android 真機、VoiceOver／NVDA、實際印表機 | 未驗 | 本環境未具備 |

## 修正紀錄

| 編號 | 修前 FAIL | 最小修正 | 修後證據 |
|---|---|---|---|
| B1 | 下一步雙擊由 1 跳到 3，上一步也可能跳兩步 | `report-flow.js` 忽略同一次多擊的第 2 次 click；鍵盤啟動仍有效 | 兩寬度：空白不前進、有值只到第 2 步、第 4 步雙擊返回第 3 步、Enter 回第 2 步 |
| B2 | 政府門牌含重複縣市／區名，或使用「巿」；一般完整門牌搜尋失敗，報告誤分為非同門牌 | `resale.js` 搜尋索引與 `report-search.js` 分層比對統一比對字形並移除重複前綴；來源原文不改 | 屏東、連江實際流程；合成重複前綴兩寬度；快照仍保留來源原字串 |
| B3 | 村里門牌已納入成交，但末頁仍叫使用者「請先納入」 | `report.js` 改為「未查得可辨識路街名，無法建立同路街成交總表。」 | 嘉義縣、金門、澎湖、連江兩寬度實檔，另合成兩寬度回歸；已納入成交仍在報告 |

沒有新增彙整模式、改計價、改版型或重建原始資料。B3 是錯誤狀態文案修正，沒有把村里名猜成路街。

測試工具也修正三處：匯出證據後恢復 screen media，避免 print media 隱藏後續按鈕；WebKit 從 print 回 screen 後等待恢復的樣式實際套用（獨立探針可重現非同步），保留原 15px 與所有斷言；全縣市樣本組字不再自行把完整來源地址加上重複縣市。工具問題與產品缺陷分開計算。

新增 `site_full_adversarial.cjs`、`site_address_prefix.cjs`、`site_full_journeys.cjs`、隔離伺服器 runner；`test:full` 納入新增回歸，`test:site` 可重跑全縣市。未新增套件。

## PDF／PPTX 逐頁檢查

| 檢查 | 結果 | 證據與限制 |
|---|---|---|
| 最終視覺集合 | PASS | 47 組：本機 44、完整五章合成 1、公開站 2；共 1,047 頁 PDF 與相同頁數 PPTX |
| 每頁渲染與目視 | PASS | PDF 全部逐頁渲染；像素完全相同的頁去重後 364 頁均目視，不只抽模板；合成關鍵頁另放大檢查 |
| 重疊／裁切／空白／頁尾 | PASS | 逐頁文字邊界及目視未見意外空白、溢出或明顯重疊；章節封面與無資料提示頁不是意外空白頁 |
| 兩寬度輸出版型 | PASS | 22 縣市各自兩寬度 PDF 每頁像素完全相同；r10 黑黃橫式未被 UI A 主題改動 |
| 最後重跑與已審閱版 | PASS | `parity-final` 44 份／986 頁 raster SHA 與已目視集合逐頁完全一致，差異 0；見 `visual-review/parity-final-equivalence.json` |
| PDF 對 PPTX | PASS | 1,047 頁數字 token 一致、忽略空白後文字字元集合與數量一致、頁數一致 |
| 畫面對 PPTX | PASS | 完整五章合成報告逐頁可見文字與數字一致；最後一輪全縣市 44 組／986 頁逐頁畫面文字與 PPTX 嚴格一致（含數字） |
| PPTX 結構 | PASS | 原生可編輯文字／形狀、圖片嵌入；所有 shape 在投影片邊界內（1pt 誤差） |
| 原生 PowerPoint 排版 | 未驗 | COM 啟動回報 -2147023584（指定登入工作階段不存在），不能目視原生換行／字型 |
| LibreOffice 排版 | 未驗 | 無現成安裝；官方 MSI 嘗試解壓至 TEMP 失敗 1603／2503／2502，未系統安裝 |
| 實際列印／Safari 儲存 PDF | 未驗 | Chromium 產生 PDF 與 print 呼叫不能代替作業系統列印視窗或實機操作 |

PPTX XML 邊界／內容比對不能替代原生應用程式排版驗收。完整合成資料含一張測試用單像素白圖，屬刻意的圖片嵌入測試，不是照片遺失。

## 公開站

[GitHub Actions 53227915378](https://github.com/bopi04ff-wq/presale-analysis-web/actions/runs/53227915378) 已 `completed/success`，SHA 為 `21a9a2cba892b55ab0d3299608cd8640ad68a3f8`。隨後實際開啟 [公開站](https://bopi04ff-wq.github.io/presale-analysis-web/)，不是只檢查 HTTP 200。

- PASS：375px、1280px 首頁查詢→成交納入→報告四步驟→PDF／PPTX→重整→返回／前進，無未處理 JavaScript 例外；網路請求均 GET。
- PASS：另外互動走訪兩寬度的預售首頁查詢、建案四分頁、收藏頁與新手指南全部展開；375px 加收藏、1280px 下載備份。結果記於 `public/exploratory.json`，同樣只有 GET 且無頁面例外。
- 本機新建隔離 context 的收藏／案例狀態只寫該 context 的 localStorage；沒有伺服器寫入、上傳或外發。
- 公開站只做主要流程抽樣，沒有在線上重跑 22 縣市與故障注入。公開站原版仍未套用 B1～B3；修後正式站結果未驗。

## 建議清單（未實作）

1. 若希望「案例 JSON」也能匯回，需新增明確的匯入格式／衝突規則；目前可用完整備份還原，兩種下載用途應再說清楚。
2. 村里門牌沒有路／街時，同路街總表目前只能說明未查得；改用村里或行政區彙整屬分析功能選擇，不能本次自行改。
3. 政府原文的重複縣市／區名仍可能出現在收藏與案例快照。搜尋已可正常使用；若要整理顯示，應保留原文與出處，另定顯示規則。
4. 補原生 PowerPoint 開檔逐頁、Firefox 可運作環境、實機 Safari／Chrome 與螢幕閱讀器驗收。這些是本次未驗範圍，不列為已完成。

## 重跑與證據位置

```powershell
npm run test:full
npm run test:ui-a
npm run test:site
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $env:TEMP 'presale-test-browsers'
$env:TEST_BROWSER = 'webkit'
node tests/ui_a_states.cjs
```

若只跑 WebKit 主流程，可設定 `SITE_TEST_COUNTIES=a`、`SITE_TEST_RUN=webkit-journey` 後執行 `npm run test:site`；此時 PDF 只驗按鈕呼叫。公開站可用 `SITE_TEST_URL` 設定，runner 自動縮為一縣市，不使用 POST。避免把瀏覽器環境變數沿用到不相關測試。

- 本機日誌：`output/playwright/site-full/`（不納入版控）；`full-final.log`、`ui-final.log`、`ui-states-restored.log`、`regressions-final.log`、`nationwide-parity-final.log`、`python.log`、`webkit-restored.log`、`webkit-journey.log`、`public.log`。
- 失敗與修後證據並存：`address-prefix-red.log`／`address-prefix-final.log`、`table-notice-red.log`／`adversarial-final.log`、原 nationwide 失敗與 `affected-counties-final.log`。
- repo 外私有證據：`%TEMP%/presale-site-full/` 的 `nationwide`、`recheck`、`parity-final`、`public`、`adversarial`、`final-results.json`；不把真實地址抄進追蹤文件。
- 匯出視覺：同目錄 `visual-review/REVIEW_SUMMARY.md`、`audit-final.json`、`coverage-final.json`、`final-stats.json`、逐頁圖與 contact sheets。q/t/w/x/z 採修後 `recheck` 檔案，其餘採 `nationwide`；總數含公開站與合成報告。
- UI：`%TEMP%/presale-ui-a/` 與 `presale-ui-a-webkit/` 的 `states.json`、每狀態首屏／完整頁；Chromium 134 張首屏已逐張目視，完整頁另有自動尺寸與頁尾驗證，不把未單獨放大閱讀的長截圖稱為全文人工逐字審查。

下列附錄不含真實門牌，只列樣本縣市代碼、頁數與狀態識別碼，供重跑追蹤。


## 附錄 A：22 縣市抽樣

每列均實際查詢、納入、報告、PDF／PPTX、重整及返回；頁數為單一寬度，每筆只納入一筆成交，所以沒有自動確認出價。

| 縣市 | 代碼 | 375px | 1280px | 每份頁數 |
|---|---|---|---|---:|
| 臺北市 | a | PASS | PASS | 24 |
| 臺中市 | b | PASS | PASS | 48 |
| 基隆市 | c | PASS | PASS | 22 |
| 臺南市 | d | PASS | PASS | 19 |
| 高雄市 | e | PASS | PASS | 20 |
| 新北市 | f | PASS | PASS | 73 |
| 宜蘭縣 | g | PASS | PASS | 24 |
| 桃園市 | h | PASS | PASS | 22 |
| 嘉義市 | i | PASS | PASS | 18 |
| 新竹縣 | j | PASS | PASS | 19 |
| 苗栗縣 | k | PASS | PASS | 17 |
| 南投縣 | m | PASS | PASS | 15 |
| 彰化縣 | n | PASS | PASS | 19 |
| 新竹市 | o | PASS | PASS | 15 |
| 雲林縣 | p | PASS | PASS | 35 |
| 嘉義縣 | q | PASS | PASS | 12 |
| 屏東縣 | t | PASS | PASS | 23 |
| 花蓮縣 | u | PASS | PASS | 16 |
| 臺東縣 | v | PASS | PASS | 16 |
| 金門縣 | w | PASS | PASS | 12 |
| 澎湖縣 | x | PASS | PASS | 12 |
| 連江縣 | z | PASS | PASS | 12 |

## 附錄 B：逐狀態矩陣

狀態 ID 對應同名截圖；每格均含實際操作／可見狀態斷言、字體、觸控、頁寬、首屏與完整頁截圖。WebKit 欄為兩種寬度，不代表 Safari 真機。

| 狀態 ID | Chromium 375 | Chromium 1280 | WebKit 375／1280 |
|---|---|---|---|
| home-empty | PASS | PASS | PASS |
| home-data-description | PASS | PASS | PASS |
| presale-search | PASS | PASS | PASS |
| presale-empty | PASS | PASS | PASS |
| presale-trend | PASS | PASS | PASS |
| data-period-expanded | PASS | PASS | PASS |
| presale-chart-data | PASS | PASS | PASS |
| presale-sales | PASS | PASS | PASS |
| presale-detail-dialog | PASS | PASS | PASS |
| presale-list | PASS | PASS | PASS |
| presale-transaction-card | PASS | PASS | PASS |
| presale-filters | PASS | PASS | PASS |
| presale-selection-more | PASS | PASS | PASS |
| presale-original-list | PASS | PASS | PASS |
| presale-about | PASS | PASS | PASS |
| presale-compare-tray | PASS | PASS | PASS |
| presale-tray-bottom | PASS | PASS | PASS |
| presale-compare | PASS | PASS | PASS |
| resale-home | PASS | PASS | PASS |
| resale-empty | PASS | PASS | PASS |
| resale-district | PASS | PASS | PASS |
| resale-trend | PASS | PASS | PASS |
| resale-list | PASS | PASS | PASS |
| resale-transaction-card | PASS | PASS | PASS |
| resale-filters | PASS | PASS | PASS |
| resale-subject | PASS | PASS | PASS |
| resale-original-list | PASS | PASS | PASS |
| resale-pair | PASS | PASS | PASS |
| resale-about | PASS | PASS | PASS |
| resale-compare | PASS | PASS | PASS |
| favorites-legacy | PASS | PASS | PASS |
| favorites-import-error | PASS | PASS | PASS |
| favorites-empty | PASS | PASS | PASS |
| favorites-bottom | PASS | PASS | PASS |
| guide | PASS | PASS | PASS |
| guide-expanded | PASS | PASS | PASS |
| guide-bottom | PASS | PASS | PASS |
| home-recent | PASS | PASS | PASS |
| report-step1-legacy | PASS | PASS | PASS |
| report-step3-empty | PASS | PASS | PASS |
| report-subject-extra | PASS | PASS | PASS |
| report-subject-photos | PASS | PASS | PASS |
| report-subject-help | PASS | PASS | PASS |
| report-rent-extra | PASS | PASS | PASS |
| report-listings-extra | PASS | PASS | PASS |
| report-step2 | PASS | PASS | PASS |
| report-data-description | PASS | PASS | PASS |
| report-selected | PASS | PASS | PASS |
| report-more-excluded | PASS | PASS | PASS |
| report-layer-1 | PASS | PASS | PASS |
| report-layer-2 | PASS | PASS | PASS |
| report-layer-3 | PASS | PASS | PASS |
| report-pagination-bottom | PASS | PASS | PASS |
| report-map-extra | PASS | PASS | PASS |
| report-step3 | PASS | PASS | PASS |
| report-step3-bottom | PASS | PASS | PASS |
| report-step4 | PASS | PASS | PASS |
| report-download-help | PASS | PASS | PASS |
| report-preview-bottom | PASS | PASS | PASS |
| report-step3-ready | PASS | PASS | PASS |
| report-price-description | PASS | PASS | PASS |
| report-no-house | PASS | PASS | PASS |
| report-invalid-address | PASS | PASS | PASS |
| report-loading | PASS | PASS | PASS |
| report-error | PASS | PASS | PASS |
| report-retry | PASS | PASS | PASS |
| report-storage-error | PASS | PASS | PASS |
