# 網站與報告全功能測試

日期：2027-01-01；基底 report-batch1 / 8c039d2。任務一213項先完成記錄，再執行後續7項；本表為最終重測。

**220 項：214 項 PASS、0 項 FAIL、6 項未驗。** 每列分列375px與1440px；選單內所有選項若同一列，已逐一操作。補充腳本210次操作檢查、22縣市44組整合、Python18項、既有12組Node腳本全數通過。

真瀏覽器：Playwright Chromium，獨立自動分配埠；未操作18765。合成邊界資料與本機政府資料並用。真實門牌及完整結果只在repo外 `%TEMP%/presale-report-full/`，含ux前後兩尺寸截圖、nationwide-after、final-after三縣市77頁PDF/PPTX。文件不複製實址。

修復：①租金章勾選重整遺失；②日期、坪數、樓層、屋齡反向範圍未阻止。`report_state_regressions`先在兩尺寸重現10個失敗，再修復通過；出價確認仍不自動恢復。

| 編號 | 功能／控制 | 怎麼測 | 375px | 1440px | 備註／證據腳本 |
|---|---|---|---|---|---|
| 1 | 全站導覽／品牌回首頁 | 點預售、中古、收藏、報告及回首頁，確認目標頁 | PASS | PASS | browser_smoke / remaining_actions |
| 2 | 新手指南與名詞解釋 | 實際開啟指南，核對中位數、坪數、特殊交易及轉手說明；點章內連結 | PASS | PASS | browser_smoke / remaining_actions |
| 3 | 預售建案名稱／區域／路名搜尋 | 輸入查詢，核對建案清單；不存在文字顯示限制說明 | PASS | PASS | browser_smoke |
| 4 | 預售走勢圖月份點選 | 點圖後讀取該月中位數與筆數 | PASS | PASS | browser_smoke |
| 5 | 走勢圖鍵盤 Home／End／左右 | 逐鍵操作並核對 aria-valuenow、讀值 | PASS | PASS | browser_smoke |
| 6 | 走勢圖數據表展開 | 點 summary，核對表格月份及成交筆數 | PASS | PASS | browser_smoke |
| 7 | 預售排除特殊交易 | 切換開關，驗證兩側比較使用相同條件 | PASS | PASS | browser_smoke |
| 8 | 預售走勢／銷售表／明細／說明分頁 | 各分頁實際點選，核對選取狀態與內容 | PASS | PASS | browser_smoke / report_full_browser |
| 9 | 預售成交細節開啟及關閉 | 點銷售格與明細查看按鈕，關閉明細 | PASS | PASS | browser_smoke / report_full_browser |
| 10 | 明細再顯示五十筆 | 按再顯示後確認列數增加 | PASS | PASS | remaining_actions |
| 11 | 本案相近成交：開價 | 輸入開價提交，核對結果；不進網址、備份及持久儲存 | PASS | PASS | browser_smoke |
| 12 | 本案相近成交：不含車位坪數 | 輸入坪數提交，比對上下20%邊界 | PASS | PASS | browser_smoke |
| 13 | 本案相近成交：車位選項 | 選有／無／不詳／不限定並提交 | PASS | PASS | browser_smoke / report_full_browser |
| 14 | 本案相近成交：清除 | 按清除本案，移除相近結果 | PASS | PASS | browser_smoke |
| 15 | 成交納入 | 點納入，核對共用案例與報告即時更新 | PASS | PASS | browser_smoke / report_search_browser |
| 16 | 成交排除 | 點排除，核對同筆其他位置同步及報告移除 | PASS | PASS | browser_smoke / report_search_browser |
| 17 | 成交原因欄 | 輸入原因、重整後保留且 JSON 一致 | PASS | PASS | browser_smoke |
| 18 | 成交清除註記 | 點清除，狀態與原因同時清空 | PASS | PASS | browser_smoke |
| 19 | 成交案例收藏及取消 | 點收藏切換，核對 aria-pressed 及收藏頁 | PASS | PASS | browser_smoke / remaining_actions |
| 20 | JSON 匯出下載 | 實際下載解析 schemaVersion、識別、原始數字與選取快照 | PASS | PASS | browser_smoke |
| 21 | JSON 舊案例補齊／無法補齊 | 以舊版案例開頁並匯出，缺失時阻止不完整輸出 | PASS | PASS | browser_smoke |
| 22 | 中古全台直接門牌搜尋 | 不先選區查地址，確認符合總數與資料讀取 | PASS | PASS | browser_smoke |
| 23 | 中古搜尋縣市下拉 | 先選縣市再搜，只讀該縣市分檔 | PASS | PASS | browser_smoke |
| 24 | 中古搜尋清除 | 查無後按清除，回行政區列表 | PASS | PASS | browser_smoke |
| 25 | 中古搜尋失敗重試 | 503 後點重新搜尋，恢復結果 | PASS | PASS | browser_smoke |
| 26 | 中古搜尋競態／進度 | 慢回應中換字串，確認共用請求與正確最後結果 | PASS | PASS | browser_smoke |
| 27 | 中古行政區／門牌舊連結 | 固定行政區ID連結可開；舊 a_0 連結明確提示 | PASS | PASS | browser_smoke / nationwide |
| 28 | 中古走勢／成交明細／轉手／說明 | 逐頁點選並確認內容 | PASS | PASS | browser_smoke |
| 29 | 中古特殊交易勾選 | 切換計入／排除，核對筆數與判讀口徑 | PASS | PASS | browser_smoke |
| 30 | 中古轉手兩種來源價差 | 合成較高／較低／持平，確認非實際賺賠說明 | PASS | PASS | browser_smoke |
| 31 | 建案收藏 | 點收藏、進收藏頁，備份中保留 | PASS | PASS | browser_smoke |
| 32 | 門牌收藏 | 點收藏、進收藏頁，備份中保留 | PASS | PASS | browser_smoke |
| 33 | 篩選收藏與套用 | 儲存後在收藏頁按套用，復原條件與相近坪數 | PASS | PASS | browser_smoke |
| 34 | 收藏頁移除建案 | 按移除後重整不再出現 | PASS | PASS | remaining_actions |
| 35 | 收藏頁移除門牌 | 按移除後重整不再出現 | PASS | PASS | remaining_actions |
| 36 | 收藏頁移除篩選 | 按移除後重整不再出現 | PASS | PASS | remaining_actions |
| 37 | 收藏頁取消案例收藏 | 取消後保留案例註記 | PASS | PASS | remaining_actions |
| 38 | 收藏頁移除註記及快照 | 移除後不再列出 | PASS | PASS | remaining_actions |
| 39 | 備份下載 | 實際下載 JSON，核對全部收藏及案例、不含開價 | PASS | PASS | browser_smoke |
| 40 | 備份匯入／重複合併 | 空瀏覽器匯入並再次匯入，保留本機新註記、不重複 | PASS | PASS | browser_smoke |
| 41 | 備份錯誤JSON／識別／快照 | 逐種上傳壞檔，顯示錯誤且不修改原資料 | PASS | PASS | browser_smoke |
| 42 | 儲存額度失敗 | 模擬 setItem 失敗後匯入／納入，明示失敗並保持可用 | PASS | PASS | browser_smoke / report_search_browser |
| 43 | 資料缺字提醒 | 含?原文不臆補；查詢、比較、收藏及匯出提示 | PASS | PASS | browser_smoke |
| 44 | 報告查門牌按鈕／Enter | 兩種方式實際查詢，四層互斥且數量正確 | PASS | PASS | report_search_browser |
| 45 | 報告門牌空白／缺縣市／缺區 | 輸入缺漏後點查詢，提示補正且不畫假結果 | PASS | PASS | remaining_actions / report_search_browser |
| 46 | 報告門牌全半形／台臺／巿市／號之 | 合成邊界及22縣市實址，保持精確號碼分層 | PASS | PASS | report_address / nationwide |
| 47 | 報告各層展開更多 | 按再顯示，從30筆展開至完整55筆 | PASS | PASS | report_search_browser |
| 48 | 報告換地址慢回應 | 舊請求延遲返回不得覆蓋新地址 | PASS | PASS | report_search_browser |
| 49 | 報告查詢失敗重試 | 503後重新查詢恢復，與空資料區分 | PASS | PASS | report_search_browser |
| 50 | 主要成交依據下拉 | 選主要依據，核對總表及醒目成交 | PASS | PASS | report_browser |
| 51 | 每坪下限與上限 | 填區間及反向值，反向阻擋，缺少三筆時停用 | PASS | PASS | report_browser / report_corrections |
| 52 | 出價確認勾選 | 自行確認後才進報告；變更資料或重載即取消 | PASS | PASS | report_browser / report_corrections |
| 53 | 20%區間提醒 | 測等於及超過20%邊界，報告與編輯器一致 | PASS | PASS | report_corrections |
| 54 | 成交統計與離群提醒 | 核對最低、中位、最高；不自動填價或排除 | PASS | PASS | report_corrections |
| 55 | 地圖目標下拉與圖號 | 本案／成交分組、同門牌圖號及總表交互引用 | PASS | PASS | report_map_browser |
| 56 | 本機開放門牌定位 | 本地資料比對、歧義不猜、手動點位優先 | PASS | PASS | report_map_browser / report_geo |
| 57 | 地圖實際點選 | 滑鼠／手機尺寸點地圖產生使用者指定點 | PASS | PASS | report_map_browser |
| 58 | 地圖經緯度欄及設定 | 有效臺灣座標可用；0與越界值提示錯誤 | PASS | PASS | report_map_browser |
| 59 | 地圖清除位置 | 清除後本案圖省略，未知距離不補造 | PASS | PASS | report_map_browser |
| 60 | 地圖地址變更失效 | 改門牌不沿用舊座標，慢定位不回填 | PASS | PASS | report_map_browser |
| 61 | 地圖圖磚失敗 | 中止圖磚，顯示失敗且仍可輸出點位示意 | PASS | PASS | report_map_browser |
| 62 | 生活圈名錄及距離 | 有座標列直線距離；無座標列同行政區並揭露限制 | PASS | PASS | report_map_browser / report_life_browser |
| 63 | 生活圈缺覆蓋與來源 | 無設施類別省略，來源頁說明而非宣稱沒有 | PASS | PASS | report_life_browser |
| 64 | 在售貼入欄 | Tab與／八欄，合法文字進報告，網址不請求 | PASS | PASS | report_listings / report_extensions_browser |
| 65 | 在售錯誤值與最長文字 | 負數／日期／超欄數阻止輸出；合法最長文字分頁 | PASS | PASS | report_listings / report_extensions_browser |
| 66 | 照片多選與解碼 | 實際上傳合成圖片，多張分頁，僅瀏覽器處理 | PASS | PASS | report_browser / report_extensions_browser |
| 67 | 照片說明 | 填說明，PDF與PPTX可見文字一致 | PASS | PASS | report_extensions_browser / report_pptx |
| 68 | 照片移除 | 點移除，頁面及照片數即時更新 | PASS | PASS | report_extensions_browser |
| 69 | 照片錯誤檔／超限 | 壞圖片提示不可用；20張、每張20MB限制 | PASS | PASS | report_extensions_browser |
| 70 | 照片重新整理 | 工作階段照片不保存，重整需重選，文字保留 | PASS | PASS | report_browser |
| 71 | 租金重載 | 503後重載恢復，型態分開查同路街 | PASS | PASS | report_extensions_browser |
| 72 | 租金門檻／矩陣／反推投入 | 核對3～7%公式、進位整數、偶數中位數 | PASS | PASS | report_rent / report_corrections |
| 73 | 租金空資料／不明欄位 | 缺資料不補零，不同型態不混算 | PASS | PASS | report_extensions_browser |
| 74 | 租金章勾選／取消與章號 | 勾選後05租金06總表，取消後05總表，目錄同步 | PASS | PASS | report_corrections |
| 75 | PDF列印按鈕 | 實際觸發輸出處理並呼叫列印；Chromium產生PDF，核對16:9及頁面邊界 | PASS | PASS | report_browser / report_corrections |
| 76 | PowerPoint下載 | 實際下載PPTX，ZIP/XML逐頁文字與頁數一致，存在可編輯形狀 | PASS | PASS | report_pptx / report_corrections |
| 77 | PowerPoint照片／地圖嵌入 | 合成圖磚及照片嵌入，檢查媒體數量 | PASS | PASS | report_pptx |
| 78 | 輸出等待／連點保護 | 輸出時等待載入、鎖定編輯及按鈕，完成後恢復 | PASS | PASS | report_browser / report_corrections |
| 79 | 手機橫向溢出／列印分頁 | 375與1440檢查頁面寬度，完整PDF逐頁邊界 | PASS | PASS | browser_smoke / report_browser / final acceptance |
| 80 | 隱私請求檢查 | 捕捉請求，使用者文字照片不外傳；圖磚僅視野座標 | PASS | PASS | report_browser / report_map_browser / final acceptance |
| 81 | pre-min10 | 取消／勾選成交十筆門檻，核對來源筆數 | PASS | PASS | report_full_browser |
| 82 | pre-county | 逐一選取縣市並核對符合數量 | PASS | PASS | report_full_browser |
| 83 | pre-sort-cnt | 選擇排序，核對前四十筆 ID 順序 | PASS | PASS | report_full_browser |
| 84 | pre-sort-hi | 選擇排序，核對前四十筆 ID 順序 | PASS | PASS | report_full_browser |
| 85 | pre-sort-lo | 選擇排序，核對前四十筆 ID 順序 | PASS | PASS | report_full_browser |
| 86 | pre-sort-new | 選擇排序，核對前四十筆 ID 順序 | PASS | PASS | report_full_browser |
| 87 | pre-more | 按再顯示四十個，確認實際列數增加 | PASS | PASS | report_full_browser |
| 88 | pre-long-search | 輸入一千字查無，清空後恢復 | PASS | PASS | report_full_browser |
| 89 | pre-compare-limit | 加入四案、第五案提示、比較模式、重整保留及清除 | PASS | PASS | report_full_browser |
| 90 | pre-room-all | 點房型並核對已選狀態 | PASS | PASS | report_full_browser |
| 91 | pre-room-1 | 點房型並核對已選狀態 | PASS | PASS | report_full_browser |
| 92 | pre-room-2 | 點房型並核對已選狀態 | PASS | PASS | report_full_browser |
| 93 | pre-room-3 | 點房型並核對已選狀態 | PASS | PASS | report_full_browser |
| 94 | pre-room-4 | 點房型並核對已選狀態 | PASS | PASS | report_full_browser |
| 95 | pre-sales-cells | 逐棟切換並點有成交格，關閉明細 | PASS | PASS | report_full_browser |
| 96 | pre-field-from | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 97 | pre-field-to | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 98 | pre-field-areaMin | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 99 | pre-field-areaMax | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 100 | pre-field-floorMin | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 101 | pre-field-floorMax | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 102 | pre-field-ageMin | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 103 | pre-field-ageMax | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 104 | pre-select-type-0 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 105 | pre-select-type-1 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 106 | pre-select-layout-0 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 107 | pre-select-layout-1 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 108 | pre-select-layout-2 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 109 | pre-select-layout-3 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 110 | pre-select-layout-4 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 111 | pre-select-layout-5 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 112 | pre-select-layout-6 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 113 | pre-select-parking-0 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 114 | pre-select-parking-1 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 115 | pre-select-parking-2 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 116 | pre-select-parking-3 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 117 | pre-invalid-filter | 最小坪數大於最大值時阻止套用並顯示下一步 | PASS | PASS | report_full_browser |
| 118 | resale-field-from | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 119 | resale-field-to | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 120 | resale-field-areaMin | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 121 | resale-field-areaMax | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 122 | resale-field-floorMin | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 123 | resale-field-floorMax | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 124 | resale-field-ageMin | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 125 | resale-field-ageMax | 輸入單一條件，套用後逐列核對並清除 | PASS | PASS | report_full_browser |
| 126 | resale-select-type-0 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 127 | resale-select-type-1 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 128 | resale-select-layout-0 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 129 | resale-select-layout-1 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 130 | resale-select-layout-2 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 131 | resale-select-layout-3 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 132 | resale-select-layout-4 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 133 | resale-select-parking-0 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 134 | resale-select-parking-1 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 135 | resale-select-parking-2 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 136 | resale-select-parking-3 | 選取選單選項、套用、核對保留值與篩選結果 | PASS | PASS | report_full_browser |
| 137 | resale-invalid-filter | 最小坪數大於最大值時阻止套用並顯示下一步 | PASS | PASS | report_full_browser |
| 138 | resale-global-age | 各屋齡選項搭配查無地址，清除後恢復行政區 | PASS | PASS | report_full_browser |
| 139 | resale-district-query | 行政區搜尋、超長字查無、清空恢復 | PASS | PASS | report_full_browser |
| 140 | resale-age-all | 逐一選屋齡、核對結果列與控制值 | PASS | PASS | report_full_browser |
| 141 | resale-age-0-9 | 逐一選屋齡、核對結果列與控制值 | PASS | PASS | report_full_browser |
| 142 | resale-age-10-19 | 逐一選屋齡、核對結果列與控制值 | PASS | PASS | report_full_browser |
| 143 | resale-age-20-29 | 逐一選屋齡、核對結果列與控制值 | PASS | PASS | report_full_browser |
| 144 | resale-age-30-39 | 逐一選屋齡、核對結果列與控制值 | PASS | PASS | report_full_browser |
| 145 | resale-age-40+ | 逐一選屋齡、核對結果列與控制值 | PASS | PASS | report_full_browser |
| 146 | resale-age-unknown | 逐一選屋齡、核對結果列與控制值 | PASS | PASS | report_full_browser |
| 147 | resale-type-全部 | 逐型態點選，核對按鈕與顯示卡片 | PASS | PASS | report_full_browser |
| 148 | resale-type-大樓 | 逐型態點選，核對按鈕與顯示卡片 | PASS | PASS | report_full_browser |
| 149 | resale-type-華廈 | 逐型態點選，核對按鈕與顯示卡片 | PASS | PASS | report_full_browser |
| 150 | resale-type-公寓 | 逐型態點選，核對按鈕與顯示卡片 | PASS | PASS | report_full_browser |
| 151 | resale-type-透天 | 逐型態點選，核對按鈕與顯示卡片 | PASS | PASS | report_full_browser |
| 152 | resale-type-套房 | 逐型態點選，核對按鈕與顯示卡片 | PASS | PASS | report_full_browser |
| 153 | resale-sort-cnt | 選排序並核對來源前四十筆順序 | PASS | PASS | report_full_browser |
| 154 | resale-sort-hi | 選排序並核對來源前四十筆順序 | PASS | PASS | report_full_browser |
| 155 | resale-sort-lo | 選排序並核對來源前四十筆順序 | PASS | PASS | report_full_browser |
| 156 | resale-sort-age | 選排序並核對來源前四十筆順序 | PASS | PASS | report_full_browser |
| 157 | resale-sort-pair | 選排序並核對來源前四十筆順序 | PASS | PASS | report_full_browser |
| 158 | resale-more | 載入更多門牌 | PASS | PASS | report_full_browser |
| 159 | resale-compare-remove | 加入門牌比較、重整、移除與空比較 | PASS | PASS | report_full_browser |
| 160 | favorites-empty-backup | 空收藏下載備份，JSON 可解析且無假資料 | PASS | PASS | report_full_browser |
| 161 | report-field-title | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 162 | report-field-address | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 163 | report-field-ask | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 164 | report-field-area | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 165 | report-field-parkArea | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 166 | report-field-parkPrice | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 167 | report-field-floor | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 168 | report-field-floors | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 169 | report-field-land | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 170 | report-field-age | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 171 | report-field-layout | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 172 | report-field-road | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 173 | report-field-condition | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 174 | report-field-reason | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 175 | report-field-rentCost | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 176 | report-field-rentCost2 | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 177 | report-field-rentCost3 | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 178 | report-field-rentMonthly | 以瀏覽器填欄位並核對本機儲存 | PASS | PASS | report_full_browser |
| 179 | report-rent-types | 逐一選五種出租型態 | PASS | PASS | report_full_browser |
| 180 | report-refresh-rent | 勾租金、重整後保留設定；出價確認不自動恢復 | PASS | PASS | report_full_browser |
| 181 | report-map-controls | 開關地圖、縮放、四方向、選中心、清除、重新整理保留座標 | PASS | PASS | report_full_browser |
| 182 | report-reload-double | 成交及生活資料連點重載、無例外、按鈕恢復 | PASS | PASS | report_full_browser |
| 183 | report-invalid-number | 負數、零面積阻止輸出，修正後恢復 | PASS | PASS | report_full_browser |
| 184 | report-length-limits | 案名、門牌、說明長文字遵守 maxlength | PASS | PASS | report_full_browser |
| 185 | browser-no-errors | 本輪無 JavaScript 未處理例外 | PASS | PASS | report_full_browser |
| 186 | 臺北市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 187 | 臺中市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 188 | 基隆市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 189 | 臺南市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 190 | 高雄市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 191 | 新北市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 192 | 宜蘭縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 193 | 桃園市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 194 | 嘉義市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 195 | 新竹縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 196 | 苗栗縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 197 | 南投縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 198 | 彰化縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 199 | 新竹市門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 200 | 雲林縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 201 | 嘉義縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 202 | 屏東縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 203 | 花蓮縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 204 | 臺東縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 205 | 金門縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 206 | 澎湖縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 207 | 連江縣門牌整合 | 實際門牌查詢、納入、舊門牌連結與JSON識別核對 | PASS | PASS | report_nationwide_acceptance |
| 208 | 實體手機與Safari／Firefox | 本次為Chromium真瀏覽器尺寸模擬，非實機 | 未驗 | 未驗 | 範圍限制 |
| 209 | 原生PowerPoint排版及編輯 | 已驗下載與原生XML物件；未驗桌面軟體 | 未驗 | 未驗 | 範圍限制 |
| 210 | 原生列印視窗互動／iPhone存檔 | 已驗列印呼叫及Chromium PDF；未操作系統另存對話框 | 未驗 | 未驗 | 範圍限制 |
| 211 | 真實圖磚PPTX跨來源輸出 | 已驗合成圖磚嵌入；真實服務跨來源行為未驗 | 未驗 | 未驗 | 範圍限制 |
| 212 | 現地座標／設施營業完整性 | 資料來源核對不代表現地驗證 | 未驗 | 未驗 | 範圍限制 |
| 213 | 正式站與雲端部署 | 依指示不部署、不推送 | 未驗 | 未驗 | 範圍限制 |
| 214 | 後續1：行政區初始視野 | 四縣市開圖、未知區、人工點位優先；不產生假本案座標 | PASS | PASS | report_area_view / report_area_browser |
| 215 | 後續2：桃園／臺南定位 | 50區195.95萬筆；三市兩尺寸實際地址、壓縮資料與原座標一致 | PASS | PASS | report_address_geo_acceptance / REPORT_ADDRESS_BUILD |
| 216 | 後續3：設施座標／名錄 | 嘉義4筆點位、新北1522筆空座標維持名錄；不保留電話／負責人 | PASS | PASS | test_report_facility_sources / report_map_browser |
| 217 | 後續4：生活圈閱讀 | 兩類一頁、內文16px、來源分頁、閱讀大小；PDF77頁及PPTX一致 | PASS | PASS | report_map_browser / report_wizard / report_final_acceptance |
| 218 | 後續5：操作簡化 | 同任務直接報告7→6操作、4→1必填；兩尺寸實測 | PASS | PASS | report_steps_compare |
| 219 | 後續6：整站改版／四步 | 首頁查詢→明細→納入→四步→PDF／PPTX；返回、重整、錯誤自動展開、44px | PASS | PASS | report_journey / report_wizard / browser_smoke |
| 220 | 後續7：精簡文字 | 11種頁面前後可見字數、說明展開、關鍵告知與完整截圖 | PASS | PASS | report_ux_capture / REPORT_UX_DECISIONS |

所有腳本名稱省略 tests/ 或 scripts/ 及 .cjs。單元測試不冒充瀏覽器操作；原生對話框、實機與外部服務另列未驗。後續改善完成並重測；原生／現地／部署限制維持未驗。另修復新增來源溢出與Enter查詢結果藏於第2步，均有回歸。
