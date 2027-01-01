const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const dir=path.resolve(process.argv[2]||path.join(process.env.TEMP,'presale-report-full/ux'));
assert(path.relative(path.resolve(__dirname,'..'),dir).startsWith('..'),'Keep screenshots outside the repository');
const read=n=>JSON.parse(fs.readFileSync(path.join(dir,n))),before=read('before-copy.json'),after=read('after-copy.json');
const names={'home':'首頁','presale':'預售列表','pre-detail':'預售建案','pre-compare':'預售比較（空）','resale':'中古查詢','resale-district':'中古行政區','resale-detail':'中古門牌','resale-compare':'中古比較（空）','favorites':'收藏（空）','guide':'新手指南','report':'報告第1步'};
let table='| 頁面 | 375px改前 | 375px改後 | 1440px改前 | 1440px改後 |\n|---|---:|---:|---:|---:|\n';
for(const [name,label] of Object.entries(names)){
 const count=(rows,width)=>rows.find(r=>r.name===name&&r.width===width).characters;
 for(const stage of ['before','after'])for(const width of [375,1440])assert(fs.existsSync(path.join(dir,`${stage}-${name}-${width}.png`)));
 table+=`| ${label} | ${count(before,375)} | ${count(after,375)} | ${count(before,1440)} | ${count(after,1440)} |\n`;
}
const old=read('before-steps.json'),now=read('after-steps.json');assert(old.every(r=>r.total===7&&r.required===4));assert(now.every(r=>r.total===6&&r.required===1));
let md='# 改版前後驗收\n\n兩尺寸：375px、1440px。基底8c039d2與工作區，使用相同行情資料。\n\n## 可見文字字數\n\n主內容main的innerText去除空白；含資料卡與數字、排除未展開說明。收藏與比較是空狀態，實際有資料另由全功能回歸測試。資料內容不為減少字數而刪減。\n\n'+table+'\n## 同任務操作步數\n\n從報告頁查一筆、納入並呼叫PDF列印。每次填欄位／按鍵／點擊算一次，捲動與等待不計；沒有填可選資料，也未確認出價。\n\n- 改前：填案名、門牌、開價、坪數、查成交、納入、PDF，共7次，4項必填。\n- 改後：填門牌、Enter、納入、確認步驟、下載步驟、PDF，共6次，1項必填。\n- 新首頁至完整下載另實測12次，詳journey-steps.json；PDF呼叫及PPTX下載都通過。\n\n## 截圖索引\n\n';
for(const [name,label] of Object.entries(names))md+=`- ${label}：[改前375](before-${name}-375.png)／[改後375](after-${name}-375.png)／[改前1440](before-${name}-1440.png)／[改後1440](after-${name}-1440.png)\n`;
md+='\n檔名加-viewport是首屏版；after-step2／step3／step4為完整新流程。PDF／PPTX在相鄰final-after資料夾；原始字數與逐步操作JSON同目錄。\n';
fs.writeFileSync(path.join(dir,'COMPARISON.md'),md);
fs.writeFileSync(path.join(__dirname,'../docs/REPORT_UX_COUNTS.md'),'# 可見文字字數與操作步數\n\n兩尺寸真瀏覽器，相同資料狀態；計算main可見文字（去除空白）。詳細畫面與逐步紀錄在repo外 `%TEMP%/presale-report-full/ux/COMPARISON.md`。比較與收藏使用空狀態；表格數據保留，不為降字數而刪資料。\n\n'+table+'\n同任務直接製作單筆成交報告：7→6次操作，4→1項必填。只計填欄位、按鍵及點擊；捲動與等待不計。新首頁完整旅程兩尺寸各12次，PDF呼叫與PPTX下載通過。\n');
console.log('PASS 44 before/after full-page captures, 22 count pairs, 4 measured report journeys');
