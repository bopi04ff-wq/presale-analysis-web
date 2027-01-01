const assert=require('node:assert/strict'),g=require('../app/report-geo.js');
const places=[{county:'臺北市',district:'大安區',point:[25.03,121.54]},{county:'臺北市',district:'大安區',point:[25.04,121.55]},{county:'高雄市',district:'三民區',point:[22.65,120.31]}];
assert.deepEqual(g.areaView('台北市大安區合成路1號',places).center,[25.035,121.545]);
assert.equal(g.areaView('高雄市三民區合成路1號',places).zoom,14);
assert.equal(g.areaView('未知市未知區合成路1號',places),null);
assert.equal(g.areaView('臺北市大安區合成路1號',places).district,'臺北市大安區');
assert.equal(g.areaView('臺北市大安區合成路1號',[...places,{county:'臺北市',district:'大安區',point:null}]).center[0],25.035);
console.log('PASS local administrative view, city isolation, unknown fallback and missing coordinates');
