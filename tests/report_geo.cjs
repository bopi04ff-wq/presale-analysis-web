const assert=require('node:assert/strict');
const fs=require('node:fs');
assert(fs.existsSync('app/report-geo.js'),'report geospatial module must exist');
const g=require('../app/report-geo.js');
assert.equal(g.point('',121),null);
assert.equal(g.point(null,121),null);
assert.equal(g.point(91,121),null);
assert.equal(g.point(25,0),null);
assert.equal(g.distance(null,[25,121]),null);
assert.equal(g.distance([25,121],[25,121]),0);
assert(Math.abs(g.distance([25,121],[25.01,121])-1111.95)<1);
assert.equal(g.house('台北市合成區合成路一段１０號之１三樓'),'臺北市合成區合成路1段10號之1');
assert.notEqual(g.house('臺北市合成區合成路10號'),g.house('臺北市合成區合成路10號之1'));
assert.equal(g.house('臺北市合成區合成路10～20號'), '');
const records=[['合成市合成區合成路10號',25,121],['合成市合成區合成路10號',25.1,121]];
assert.equal(g.lookup('合成市合成區合成路10號',records),null,'ambiguous points must not be guessed');
assert.deepEqual(g.lookup('合成市合成區合成路10號三樓',records.slice(0,1)),[25,121]);
for(const p of [[25,121],[23,119],[26,120]])for(const z of [8,15,18]){
 const q=g.unproject(g.project(p,z),z);assert(Math.abs(p[0]-q[0])<1e-8 && Math.abs(p[1]-q[1])<1e-8);
}
const grouped=g.groups([{address:'合成市合成區路10號二樓'},{address:'合成市合成區路10號三樓'},{address:'合成市合成區路10號之1'}]);
assert.equal(grouped.length,2);assert.equal(grouped[0].rows.length,2);
assert.equal(g.house('新竹市新竹市合成路８號２Ｆ之３'),'新竹市合成路8號');
assert.equal(g.house('新竹市合成路２７號地下室一樓之１３'),'新竹市合成路27號');
const cityIndex=g.addressIndex([['新竹市東區合成路10號',24.8,121],['新竹市北區合成路20號',24.81,121],['新竹市東區重複路1號',24.8,121],['新竹市北區重複路1號',24.81,121]]);
assert.deepEqual(cityIndex.get(g.house('新竹市新竹市合成路10號2F')),[24.8,121]);
assert.equal(cityIndex.get('新竹市重複路1號'),null,'cross-district ambiguity must not pick the first');
console.log('PASS report geo: missing coordinates, straight distances, exact addresses, ambiguity, projection and grouping');
