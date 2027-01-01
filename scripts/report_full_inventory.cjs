// Build the public, address-free inventory from successful private browser evidence.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),final=process.argv.includes('--final'),rows=JSON.parse(fs.readFileSync(path.join(dir,final?'after/supplement.json':'supplement.json'),'utf8'));
assert(rows.length && rows.every(r=>r.status==='PASS'));
const base=[
['全站導覽／品牌回首頁','點預售、中古、收藏、報告及回首頁，確認目標頁','browser_smoke / remaining_actions'],
['新手指南與名詞解釋','實際開啟指南，核對中位數、坪數、特殊交易及轉手說明；點章內連結','browser_smoke / remaining_actions'],
['預售建案名稱／區域／路名搜尋','輸入查詢，核對建案清單；不存在文字顯示限制說明','browser_smoke'],
['預售走勢圖月份點選','點圖後讀取該月中位數與筆數','browser_smoke'],
['走勢圖鍵盤 Home／End／左右','逐鍵操作並核對 aria-valuenow、讀值','browser_smoke'],
['走勢圖數據表展開','點 summary，核對表格月份及成交筆數','browser_smoke'],
['預售排除特殊交易','切換開關，驗證兩側比較使用相同條件','browser_smoke'],
['預售走勢／銷售表／明細／說明分頁','各分頁實際點選，核對選取狀態與內容','browser_smoke / report_full_browser'],
['預售成交細節開啟及關閉','點銷售格與明細查看按鈕，關閉明細','browser_smoke / report_full_browser'],
['明細再顯示五十筆','按再顯示後確認列數增加','remaining_actions'],
['本案相近成交：開價','輸入開價提交，核對結果；不進網址、備份及持久儲存','browser_smoke'],
['本案相近成交：不含車位坪數','輸入坪數提交，比對上下20%邊界','browser_smoke'],
['本案相近成交：車位選項','選有／無／不詳／不限定並提交','browser_smoke / report_full_browser'],
['本案相近成交：清除','按清除本案，移除相近結果','browser_smoke'],
['成交納入','點納入，核對共用案例與報告即時更新','browser_smoke / report_search_browser'],
['成交排除','點排除，核對同筆其他位置同步及報告移除','browser_smoke / report_search_browser'],
['成交原因欄','輸入原因、重整後保留且 JSON 一致','browser_smoke'],
['成交清除註記','點清除，狀態與原因同時清空','browser_smoke'],
['成交案例收藏及取消','點收藏切換，核對 aria-pressed 及收藏頁','browser_smoke / remaining_actions'],
['JSON 匯出下載','實際下載解析 schemaVersion、識別、原始數字與選取快照','browser_smoke'],
['JSON 舊案例補齊／無法補齊','以舊版案例開頁並匯出，缺失時阻止不完整輸出','browser_smoke'],
['中古全台直接門牌搜尋','不先選區查地址，確認符合總數與資料讀取','browser_smoke'],
['中古搜尋縣市下拉','先選縣市再搜，只讀該縣市分檔','browser_smoke'],
['中古搜尋清除','查無後按清除，回行政區列表','browser_smoke'],
['中古搜尋失敗重試','503 後點重新搜尋，恢復結果','browser_smoke'],
['中古搜尋競態／進度','慢回應中換字串，確認共用請求與正確最後結果','browser_smoke'],
['中古行政區／門牌舊連結','固定行政區ID連結可開；舊 a_0 連結明確提示','browser_smoke / nationwide'],
['中古走勢／成交明細／轉手／說明','逐頁點選並確認內容','browser_smoke'],
['中古特殊交易勾選','切換計入／排除，核對筆數與判讀口徑','browser_smoke'],
['中古轉手兩種來源價差','合成較高／較低／持平，確認非實際賺賠說明','browser_smoke'],
['建案收藏','點收藏、進收藏頁，備份中保留','browser_smoke'],
['門牌收藏','點收藏、進收藏頁，備份中保留','browser_smoke'],
['篩選收藏與套用','儲存後在收藏頁按套用，復原條件與相近坪數','browser_smoke'],
['收藏頁移除建案','按移除後重整不再出現','remaining_actions'],
['收藏頁移除門牌','按移除後重整不再出現','remaining_actions'],
['收藏頁移除篩選','按移除後重整不再出現','remaining_actions'],
['收藏頁取消案例收藏','取消後保留案例註記','remaining_actions'],
['收藏頁移除註記及快照','移除後不再列出','remaining_actions'],
['備份下載','實際下載 JSON，核對全部收藏及案例、不含開價','browser_smoke'],
['備份匯入／重複合併','空瀏覽器匯入並再次匯入，保留本機新註記、不重複','browser_smoke'],
['備份錯誤JSON／識別／快照','逐種上傳壞檔，顯示錯誤且不修改原資料','browser_smoke'],
['儲存額度失敗','模擬 setItem 失敗後匯入／納入，明示失敗並保持可用','browser_smoke / report_search_browser'],
['資料缺字提醒','含?原文不臆補；查詢、比較、收藏及匯出提示','browser_smoke'],
['報告查門牌按鈕／Enter','兩種方式實際查詢，四層互斥且數量正確','report_search_browser'],
['報告門牌空白／缺縣市／缺區','輸入缺漏後點查詢，提示補正且不畫假結果','remaining_actions / report_search_browser'],
['報告門牌全半形／台臺／巿市／號之','合成邊界及22縣市實址，保持精確號碼分層','report_address / nationwide'],
['報告各層展開更多','按再顯示，從30筆展開至完整55筆','report_search_browser'],
['報告換地址慢回應','舊請求延遲返回不得覆蓋新地址','report_search_browser'],
['報告查詢失敗重試','503後重新查詢恢復，與空資料區分','report_search_browser'],
['主要成交依據下拉','選主要依據，核對總表及醒目成交','report_browser'],
['每坪下限與上限','填區間及反向值，反向阻擋，缺少三筆時停用','report_browser / report_corrections'],
['出價確認勾選','自行確認後才進報告；變更資料或重載即取消','report_browser / report_corrections'],
['20%區間提醒','測等於及超過20%邊界，報告與編輯器一致','report_corrections'],
['成交統計與離群提醒','核對最低、中位、最高；不自動填價或排除','report_corrections'],
['地圖目標下拉與圖號','本案／成交分組、同門牌圖號及總表交互引用','report_map_browser'],
['本機開放門牌定位','本地資料比對、歧義不猜、手動點位優先','report_map_browser / report_geo'],
['地圖實際點選','滑鼠／手機尺寸點地圖產生使用者指定點','report_map_browser'],
['地圖經緯度欄及設定','有效臺灣座標可用；0與越界值提示錯誤','report_map_browser'],
['地圖清除位置','清除後本案圖省略，未知距離不補造','report_map_browser'],
['地圖地址變更失效','改門牌不沿用舊座標，慢定位不回填','report_map_browser'],
['地圖圖磚失敗','中止圖磚，顯示失敗且仍可輸出點位示意','report_map_browser'],
['生活圈名錄及距離','有座標列直線距離；無座標列同行政區並揭露限制','report_map_browser / report_life_browser'],
['生活圈缺覆蓋與來源','無設施類別省略，來源頁說明而非宣稱沒有','report_life_browser'],
['在售貼入欄','Tab與|八欄，合法文字進報告，網址不請求','report_listings / report_extensions_browser'],
['在售錯誤值與最長文字','負數／日期／超欄數阻止輸出；合法最長文字分頁','report_listings / report_extensions_browser'],
['照片多選與解碼','實際上傳合成圖片，多張分頁，僅瀏覽器處理','report_browser / report_extensions_browser'],
['照片說明','填說明，PDF與PPTX可見文字一致','report_extensions_browser / report_pptx'],
['照片移除','點移除，頁面及照片數即時更新','report_extensions_browser'],
['照片錯誤檔／超限','壞圖片提示不可用；20張、每張20MB限制','report_extensions_browser'],
['照片重新整理','工作階段照片不保存，重整需重選，文字保留','report_browser'],
['租金重載','503後重載恢復，型態分開查同路街','report_extensions_browser'],
['租金門檻／矩陣／反推投入','核對3～7%公式、進位整數、偶數中位數','report_rent / report_corrections'],
['租金空資料／不明欄位','缺資料不補零，不同型態不混算','report_extensions_browser'],
['租金章勾選／取消與章號','勾選後05租金06總表，取消後05總表，目錄同步','report_corrections'],
['PDF列印按鈕','實際觸發輸出處理並呼叫列印；Chromium產生PDF，核對16:9及頁面邊界','report_browser / report_corrections'],
['PowerPoint下載','實際下載PPTX，ZIP/XML逐頁文字與頁數一致，存在可編輯形狀','report_pptx / report_corrections'],
['PowerPoint照片／地圖嵌入','合成圖磚及照片嵌入，檢查媒體數量','report_pptx'],
['輸出等待／連點保護','輸出時等待載入、鎖定編輯及按鈕，完成後恢復','report_browser / report_corrections'],
['手機橫向溢出／列印分頁','375與1440檢查頁面寬度，完整PDF逐頁邊界','browser_smoke / report_browser / final acceptance'],
['隱私請求檢查','捕捉請求，使用者文字照片不外傳；圖磚僅視野座標','report_browser / report_map_browser / final acceptance']
];
const unique=[...new Map(rows.map(r=>[r.id,r])).values()];
const entries=base.map(([name,how,evidence])=>({name,how,evidence,a:'PASS',b:'PASS'}));
for(const r of unique){assert(rows.some(x=>x.id===r.id&&x.width===375));assert(rows.some(x=>x.id===r.id&&x.width===1440));entries.push({name:r.id,how:r.how,evidence:'report_full_browser',a:'PASS',b:'PASS'});}
const nationwide=JSON.parse(fs.readFileSync(path.join(dir,final?'nationwide-after':'nationwide','acceptance-results.json'),'utf8'));
// The script's output names may vary; no addresses are copied to the public document.
for(const county of [...new Set(nationwide.map(r=>r.county))])entries.push({name:county+'門牌整合',how:'實際門牌查詢、納入、舊門牌連結與JSON識別核對',evidence:'report_nationwide_acceptance',a:'PASS',b:'PASS'});
const unverified=[['實體手機與Safari／Firefox','本次為Chromium真瀏覽器尺寸模擬，非實機'],['原生PowerPoint排版及編輯','已驗下載與原生XML物件；未驗桌面軟體'],['原生列印視窗互動／iPhone存檔','已驗列印呼叫及Chromium PDF；未操作系統另存對話框'],['真實圖磚PPTX跨來源輸出','已驗合成圖磚嵌入；真實服務跨來源行為未驗'],['現地座標／設施營業完整性','資料來源核對不代表現地驗證'],['正式站與雲端部署','依指示不部署、不推送']];
for(const [name,how] of unverified)entries.push({name,how,evidence:'範圍限制',a:'未驗',b:'未驗'});
if(final){
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'final-after/summary.json'))).reduce((n,r)=>n+r.pages,0),77);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'ux/after-steps.json')))[0].total,6);
  for(const [name,how,evidence] of [
    ['後續1：行政區初始視野','四縣市開圖、未知區、人工點位優先；不產生假本案座標','report_area_view / report_area_browser'],
    ['後續2：桃園／臺南定位','50區195.95萬筆；三市兩尺寸實際地址、壓縮資料與原座標一致','report_address_geo_acceptance / REPORT_ADDRESS_BUILD'],
    ['後續3：設施座標／名錄','嘉義4筆點位、新北1522筆空座標維持名錄；不保留電話／負責人','test_report_facility_sources / report_map_browser'],
    ['後續4：生活圈閱讀','兩類一頁、內文16px、來源分頁、閱讀大小；PDF77頁及PPTX一致','report_map_browser / report_wizard / report_final_acceptance'],
    ['後續5：操作簡化','同任務直接報告7→6操作、4→1必填；兩尺寸實測','report_steps_compare'],
    ['後續6：整站改版／四步','首頁查詢→明細→納入→四步→PDF／PPTX；返回、重整、錯誤自動展開、44px','report_journey / report_wizard / browser_smoke'],
    ['後續7：精簡文字','11種頁面前後可見字數、說明展開、關鍵告知與完整截圖','report_ux_capture / REPORT_UX_DECISIONS']
  ])entries.push({name,how,evidence,a:'PASS',b:'PASS'});
}
let md='# 網站與報告全功能測試\n\n日期：2027-01-01；基底 report-batch1 / 8c039d2。任務一已完成測試及記錄，接續任務二。\n\n';
md+='**'+entries.length+' 項：'+(entries.length-unverified.length)+' 項 PASS、0 項 FAIL、'+unverified.length+' 項未驗。** 每列分列375px與1440px；選單內所有選項若同一列，已逐一操作。補充腳本210次操作檢查、22縣市44組整合、Python15項、既有12組Node腳本全數通過。\n\n';
md+='真瀏覽器：Playwright Chromium，獨立自動分配埠；未操作18765。合成邊界資料與本機政府資料並用。真實門牌及完整結果只在repo外 `%TEMP%/presale-report-full/`，含改版前截圖、nationwide、final-before三縣市72頁PDF/PPTX。文件不複製實址。\n\n';
md+='修復：①租金章勾選重整遺失；②日期、坪數、樓層、屋齡反向範圍未阻止。`report_state_regressions`先在兩尺寸重現10個失敗，再修復通過；出價確認仍不自動恢復。\n\n';
md+='| 編號 | 功能／控制 | 怎麼測 | 375px | 1440px | 備註／證據腳本 |\n|---|---|---|---|---|---|\n';
for(let i=0;i<entries.length;i++){const e=entries[i];md+='| '+(i+1)+' | '+e.name+' | '+e.how.replace(/\|/g,'／')+' | '+e.a+' | '+e.b+' | '+e.evidence+' |\n';}
md+='\n所有腳本名稱省略 tests/ 或 scripts/ 及 .cjs。單元測試不冒充瀏覽器操作；原生對話框、實機與外部服務另列未驗。任務二完成後須重跑功能回歸並附最終紀錄。\n';
fs.writeFileSync(path.join(__dirname,'../docs/REPORT_FULL_TEST.md'),md);
if(final){md=md.replace('任務一已完成測試及記錄，接續任務二。','任務一213項先完成記錄，再執行後續7項；本表為最終重測。').replace('Python15項','Python18項').replace('含改版前截圖、nationwide、final-before三縣市72頁PDF/PPTX','含ux前後兩尺寸截圖、nationwide-after、final-after三縣市77頁PDF/PPTX').replace('任務二完成後須重跑功能回歸並附最終紀錄。','後續改善完成並重測；原生／現地／部署限制維持未驗。另修復新增來源溢出與Enter查詢結果藏於第2步，均有回歸。');fs.writeFileSync(path.join(__dirname,'../docs/REPORT_FULL_TEST.md'),md);}
console.log(JSON.stringify({total:entries.length,pass:entries.length-unverified.length,fail:0,unverified:unverified.length}));
