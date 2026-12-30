// 原始資料的問號與替代字元可能代表缺字，不猜測或補寫。
(function () {
  'use strict';
  function hasMissing() { return Array.prototype.some.call(arguments, function (x) { return typeof x === 'string' && /[?？\uFFFD]/.test(x); }); }
  function rowHasMissing(row, kind) { var raw = kind === 'pre' ? row[17] : row[14]; return hasMissing(kind === 'pre' ? row[12] : row[10], raw && raw[0], raw && raw[8], raw && raw[9]); }
  function snapshotHasMissing(snapshot) {
    if (!snapshot || !snapshot.transaction) return false;
    var t=snapshot.transaction, q=snapshot.query || {}; if (q.originalSelectionContextAvailable === false) q=q.recoveredFrom || {};
    return (Array.isArray(t.qualityFlags) && t.qualityFlags.indexOf('source_missing_character') >= 0) || hasMissing(t.address,t.unit,t.buildingType,t.floor,q.project,q.building,q.county,q.district);
  }
  function tag(value) { return value ? '<span class="tag missing-tag">資料可能缺字</span>' : ''; }
  function notice(value) { return value ? '<p class="note missing-notice" role="note">原始資料含「?」等字元，可能有缺字；請查官方登錄或權狀確認，勿自行補字。</p>' : ''; }
  window.DataQuality={hasMissing:hasMissing,rowHasMissing:rowHasMissing,snapshotHasMissing:snapshotHasMissing,tag:tag,notice:notice};
})();
