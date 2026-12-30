# 實價行情簿案例匯出格式 1.0.0

這是提供個案報告工具讀取的本機 JSON 契約。下載完全在瀏覽器產生；不傳送使用者註記、本案開價或客戶資料。報告工具不在本專案內，也不假定它已支援此格式。輸出檔含使用者填寫的原因，應自行保管。

## 根物件

- `schemaVersion`: 固定字串 `1.0.0`；消費端遇到不支援的主版應拒絕或提示，不可默默誤讀。
- `exportedAt`: 匯出時間，ISO 8601 UTC。
- `dataSources`: 本次案例涉及的來源清單。各項 `kind` 為 `pre` 或 `resale`，`built` 為產製日，`period.from/to` 為原始成交涵蓋期間（ISO 日期），另含 `exclusionRuleVersion`、`exclusionMask`、`flagNames`、`unitPriceFormula` 和 `netAreaFormula`。不同批次來源會各自列出。
- `currentQuery`: 匯出時所在頁的查詢、既有排除開關、房型及逐筆篩選；若啟用相近成交，`similarity` 記錄坪數、容許百分比和車位條件。未套用條件為空物件或空字串。本案開價不放進匯出檔。
- `cases`: 所有已收藏、已納入、已排除或有原因的本機案例。沒有案例時不下載；有舊版註記缺快照時，下載會先從目前公開資料嘗試補齊；若資料已超出保留期間或下載失敗，停止匯出並提示，不會默默漏掉。

## 案例

- `status`: `confirmed`（使用者納入）、`excluded`（使用者排除）或 `pending`（已收藏或僅有原因、尚未決定）。這是使用者選擇，不代表主管機關確認。
- `reason`: 使用者輸入字串，可為空。
- `snapshot`: 選取時的資料快照，之後的網站更新不會覆寫；`capturedAt` 為擷取時間。清除此筆後重新選取才會使用新的快照。
- `snapshot.identity`: `kind`、政府資料 `season`、`countyCode` 和 `transactionId`。政府編號跨季度可能重複，四欄共同辨識，不能只用編號。
- `snapshot.source`: 選取時的來源產製日、期間、單價與坪數公式、特殊交易旗標字典及排除規則版本；同根物件 `dataSources` 對應項。
- `snapshot.query`: 選取時所在建案／門牌、區域、特殊交易開關、房型及逐筆篩選；從相近表選取時另有 `similarity`。舊版註記若從目前資料補快照，原選取條件與當時數值無法復原；補的是目前公開資料，`originalSelectionContextAvailable` 為 `false`，`recoveredFrom` 是補快照時的條件，不可當作原條件。
- `snapshot.transaction`: `date`、政府提供的 `address`、`totalPriceNtd`、`officialUnitPriceNtdPerSqm`、`buildingAreaSqm`、`parkingAreaSqm`、`parkingPriceNtd`、`parkingType`、`buildingType`、`floor`、`completionDate`、`transactionTarget`、`unit`、`layout`、`qualityFlags`、`unitPriceManPerPing`、`netAreaPing` 和 `specialFlags`。原始數值欄位以字串保留政府值；空值為 `null`，不得當成 0。日期為 ISO 日期；面積原始單位平方公尺，衍生坪數及萬元／坪四捨五入至一位。

`qualityFlags` 為資料品質提醒陣列；`source_missing_character` 表示來源名稱或欄位含「?」、全形問號或替代字元，可能缺字，應回查官方資料而非猜測。較早快照匯出時會依原始欄位補上此提醒，原始內容不變。

`specialFlags` 為整數位元旗標，對照該筆 `snapshot.source.flagNames`；排除判斷為 `specialFlags & exclusionMask`。此旗標為系統依規則判讀，並非政府正式結論。總價含車位；政府單價欄位換算成萬元／坪，並非對開價自行估算。車位金額 0、缺漏或未能拆分不能推定為無車位。

政府自由文字備註可能含個人資料，不發布或匯出原文；`remarks` 固定為 `null`。特殊交易旗標仍以原始備註及其他欄位計算並保存在快照。地址依政府公開內容原樣保留，可能經遮罩或不完整，不應推測缺字。

```json
{
  "schemaVersion": "1.0.0",
  "exportedAt": "2026-12-30T00:00:00.000Z",
  "dataSources": [{
    "kind": "pre", "built": "2026-12-30",
    "period": {"from": "2024-07-01", "to": "2026-12-01"},
    "exclusionRuleVersion": "presale-2026-12-30-v1", "exclusionMask": 511,
    "flagNames": {"1": "親友交易"}, "unitPriceFormula": "政府單價換算", "netAreaFormula": "面積換算"
  }],
  "currentQuery": {"kind": "pre", "projectId": "example", "county": "測試市", "district": "測試區", "project": "合成建案", "excludeSpecial": true, "room": "all", "filters": {}},
  "cases": [{
    "status": "confirmed", "reason": "合成測試",
    "snapshot": {
      "capturedAt": "2026-12-30T00:00:00.000Z",
      "identity": {"kind": "pre", "season": "example-season", "countyCode": "z", "transactionId": "example-id"},
      "source": {"kind": "pre", "built": "2026-12-30", "period": {"from": "2024-07-01", "to": "2026-12-01"}, "exclusionRuleVersion": "presale-2026-12-30-v1", "exclusionMask": 511, "flagNames": {"1": "親友交易"}, "unitPriceFormula": "政府單價換算", "netAreaFormula": "面積換算"},
      "query": {"kind": "pre", "projectId": "example", "county": "測試市", "district": "測試區", "project": "合成建案", "excludeSpecial": true, "room": "all", "filters": {}},
      "transaction": {"date": "2026-01-01", "qualityFlags": [], "address": "測試路 1 號", "totalPriceNtd": "10000000", "officialUnitPriceNtdPerSqm": "100000", "buildingAreaSqm": "100", "parkingAreaSqm": null, "parkingPriceNtd": null, "parkingType": null, "remarks": null, "buildingType": "住宅大樓", "floor": "二層", "completionDate": null, "transactionTarget": "房地(土地+建物)", "unit": "A棟1號", "layout": "2/1/1", "unitPriceManPerPing": 33.1, "netAreaPing": 30.3, "specialFlags": 0}
    }
  }]
}
```
