// Complete fictional fixtures for suites that exercise a valid comparable report.
// Missing-field tests deliberately do not use these helpers.
function transaction(t){
  const area=t.netAreaPing||30,price=t.unitPriceManPerPing||50;
  return Object.assign({mainUse:'住家用',totalFloors:'五層',completionDate:'0800101',buildingType:'公寓',floor:'二層',transactionTarget:'房地(土地+建物)',parkingAreaSqm:'0',parkingPriceNtd:'0',parkingType:'',buildingAreaSqm:String(area*3.305785),totalPriceNtd:String(area*price*10000)},t);
}
function row(r){r[15]='五層';r[16]='住家用';return r;}
function subject(s){return Object.assign({purpose:'住家',type:'公寓',age:'36',floors:'5',floor:'2',area:'30',parkArea:'0'},s);}
module.exports={transaction,row,subject};
