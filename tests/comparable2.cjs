const assert=require('node:assert/strict');
const c=require('../app/one-address.js');
const subject={purpose:'辦公商業',type:'辦公商業大樓',area:'30',parkArea:'0',age:'30',floor:'3',floors:'10'};
function row(id,{area=30,age=30,date=20261201,use='辦公用',type='辦公商業大樓',floor=3,price=50}={}){
  return {b:{a:'合成路'+id+'號',ty:type},r:[date,floor,price*area,price,area,'',0,2027-age-1911,0,'','',type,'房地(土地+建物)',['115S3','a',String(id)],['合成路'+id+'號',String(price*area*10000),'',String(area*3.305785),'0','0','','',type,floor+'層',String(2027-age-1911).padStart(3,'0')+'0101','房地(土地+建物)'],'十層',use]};
}
const date=new Date('2027-01-02T00:00:00Z');
let result=c.analyze([[],[],[row(1)],[row(2,{age:44}),row(3,{age:44})]],subject,36863,date);
assert.equal(result.rows.length,3);assert.equal(result.profile.age,15);assert(result.relaxations.some(x=>x.includes('行政區')));
assert(result.relaxations.some(x=>x.includes('15')));assert.equal(result.confidence,'較低');
assert.equal(result.attempts[0].steps.find(x=>x.key==='purpose').removed,0);
assert.equal(result.attempts.at(-1).steps.at(-1).remaining,3);
result=c.analyze([[],[],[row(1),row(2),row(3)],[row(4,{age:44})]],subject,36863,date);
assert.equal(result.attempts.length,3,'stop at street once three qualify');assert.deepEqual(result.relaxations,[]);
for(const patch of [{use:'住家用'},{use:''},{type:'公寓'},{floor:1},{area:46},{age:51},{date:20230101}]){
  result=c.analyze([[row(1),row(2),row(3,patch)]],subject,36863,date);assert.equal(result.rows.length,2,JSON.stringify(patch));
}
result=c.analyze([[row(1),row(2),row(3,{area:44,age:49,date:20240701})]],subject,36863,date);
assert.equal(result.rows.length,3);assert.equal(result.profile.months,36);assert.equal(result.profile.area,.5);
assert(c.warnings(c.transaction(row(3,{area:44,date:20240701})),subject,date).join().includes('超過 2 年'));
assert(c.warnings(c.transaction(row(3,{area:44})),subject,date).join().includes('20%'));
assert.equal(c.analyze([[row(1),row(2),row(3)]],{...subject,purpose:''},36863,date).rows.length,0);
result=c.analyze([[row(1),row(2),row(3,{price:100})]],subject,36863,date);assert.equal(result.rows.length,2);assert.match(result.reason,/不足/);
assert.equal(c.analyze([[row(1),row(1),row(2)]],subject,36863,date).rows.length,2);
assert.equal(c.closest(Array.from({length:40},(_,i)=>row(i,{area:i===39?30:40})),subject,date,30)[0].r[13][2],'39');
console.log('PASS comparable2 staged relaxation, hard limits, audit, warnings, dedup and ranking');

result=c.analyze([[80,80,100,100,120,120,120].map((price,i)=>({...row(i,{price}),distance:i}))],subject,36863,date);
const values=result.rows.map(x=>c.price(c.transaction(x))).sort((a,b)=>a-b);assert(values.every(p=>Math.abs(p-values[1])<=values[1]*.2),'selected triple remains valid under its own median');
