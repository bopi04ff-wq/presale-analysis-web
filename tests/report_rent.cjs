const assert=require('node:assert/strict'),fs=require('node:fs');
assert(fs.existsSync('app/report-rent.js'),'rental module must exist');
const r=require('../app/report-rent.js');
assert.equal(r.yieldRate(25000,2000),1.5);
assert.equal(r.yieldRate('',2000),null);
assert.equal(r.yieldRate(25000,0),null);
assert.equal(r.requiredRent(1980,5),82500);
assert.equal(r.investmentLimit(35100,5),842.4);
const rows=[['2026-01-01','合成路10號','整戶',25000,30],['2026-01-01','合成路20號','分租套房',9000,5],['2026-01-01','別路10號','整戶',40000,40]];
assert.equal(r.select(rows,'合成市合成區合成路12號','整戶').length,1);
assert.equal(r.select(rows,'合成市合成區合成路12號','分租套房')[0][3],9000);
assert.equal(r.select(rows,'合成市合成區查無路12號','整戶').length,0);
console.log('Rental formulas, independent types and street matching PASS');

for(const city of ['新竹市','嘉義市']){const records=[['2026',city+'合成路10號','整戶',1],['2026','合成路20號','整戶',2]];assert.equal(r.select(records,city+'東區合成路12號','整戶').length,2);assert.equal(r.select(records,city+'合成路12號','整戶').length,2);}
