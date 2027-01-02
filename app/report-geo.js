// Pure geographic helpers. No network or browser storage.
(function(root){
  'use strict';
  var search=typeof module!=='undefined' && module.exports ? require('./report-search.js') : root.ReportSearch;
  function point(lat,lon){
    if(lat==null || lon==null || String(lat).trim()==='' || String(lon).trim()==='')return null;
    lat=Number(lat);lon=Number(lon);
    return Number.isFinite(lat) && Number.isFinite(lon) && lat>=20 && lat<=27 && lon>=116 && lon<=124 ? [lat,lon] : null;
  }
  function distance(a,b){
    if(!a || !b || !point(a[0],a[1]) || !point(b[0],b[1]))return null;
    var r=Math.PI/180,dlat=(b[0]-a[0])*r,dlon=(b[1]-a[1])*r;
    var h=Math.sin(dlat/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dlon/2)**2;
    return 6371008.8*2*Math.asin(Math.sqrt(Math.min(1,h)));
  }
  function house(value){
    var s=search.normal(value).replace(/^新竹市新竹市/,'新竹市');
    if(/[~～至,，、]/.test(s))return '';
    // Keep county/district identity; only discard floors after an exact house number.
    s=s.replace(/([區鄉鎮市])[^縣市區鄉鎮路街段巷弄號]{1,8}里(?:\d+鄰)?(?=.+(?:路|街|大道))/,'$1');
    var m=s.match(/^(.+?\d+(?:之\d+)?號(?:之\d+)?)(?:$|(?:地下(?:室)?|B)?[\d一二三四五六七八九十百]+[樓層Ff].*)/);
    return m ? m[1] : '';
  }
  function addressIndex(rows){
    var index=new Map();
    function add(k,p){if(!index.has(k))index.set(k,p);else{var old=index.get(k);if(!old || old[0]!==p[0] || old[1]!==p[1])index.set(k,null);}}
    rows.forEach(function(r){var k=house(r[0]),p=point(r[1],r[2]);if(!k || !p)return;add(k,p);var alias=k.replace(/^新竹市(?:東區|北區|香山區)/,'新竹市');if(alias!==k)add(alias,p);});
    return index;
  }
  function lookup(value,rows){
    var key=house(value);if(!key)return null;
    var found=rows.filter(function(r){return house(r[0])===key && point(r[1],r[2]);}).map(function(r){return point(r[1],r[2]);});
    return found.length && found.every(function(p){return p[0]===found[0][0] && p[1]===found[0][1];}) ? found[0] : null;
  }
  function project(p,z){var n=256*2**z,s=Math.sin(p[0]*Math.PI/180);return [(p[1]+180)/360*n,(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n];}
  function unproject(p,z){var n=256*2**z;return [Math.atan(Math.sinh(Math.PI*(1-2*p[1]/n)))*180/Math.PI,p[0]/n*360-180];}
  function groups(rows){var m=new Map();rows.forEach(function(r){var k=house(r.address) || r.address;if(!m.has(k))m.set(k,{key:k,address:r.address,rows:[],id:String(m.size+1).padStart(2,'0')});m.get(k).rows.push(r);});return Array.from(m.values());}
  // Existing public facility coordinates give an approximate district view, never a house point.
  function areaView(address,places,countyFallback){
    var a=search.normal(address),rows=(places || []).filter(r=>r.county && r.district && r.point && point(r.point[0],r.point[1]) && a.startsWith(search.normal(r.county+r.district)));
    var name;
    if(rows.length){name=rows.map(r=>search.normal(r.county+r.district)).sort((a,b)=>b.length-a.length)[0];rows=rows.filter(r=>search.normal(r.county+r.district)===name);}
    else if(countyFallback){rows=(places||[]).filter(r=>r.county&&a.startsWith(search.normal(r.county))&&r.point&&point(r.point[0],r.point[1]));name=rows.length?search.normal(rows[0].county):'';}
    if(!rows.length)return null;
    function mid(values){values.sort((a,b)=>a-b);return Number(((values[Math.floor((values.length-1)/2)]+values[Math.ceil((values.length-1)/2)])/2).toFixed(6));}
    return {center:[mid(rows.map(r=>r.point[0])),mid(rows.map(r=>r.point[1]))],zoom:14,district:name};
  }
  var api={point:point,distance:distance,house:house,lookup:lookup,addressIndex:addressIndex,project:project,unproject:unproject,groups:groups,areaView:areaView};
  if(typeof module!=='undefined' && module.exports)module.exports=api;else root.ReportGeo=api;
})(typeof window!=='undefined' ? window : globalThis);
