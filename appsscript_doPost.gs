// ================================================================
// LOKKA CRM — Apps Script untuk menerima data dari Telegram Bot
// Paste script ini di Apps Script yang SAMA dengan syncData()
// ================================================================

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var rows = payload.rows;

    if (!rows || rows.length === 0) {
      return ContentService.createTextOutput(
        JSON.stringify({ error: "No rows received" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    var result = upsertToTracker(rows);

    return ContentService.createTextOutput(
      JSON.stringify({ updated: result.updated, added: result.added })
    ).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ error: err.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function upsertToTracker(importData) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var trackerSheet = ss.getSheetByName("📦 Shipment Tracker");

  var TRACKER_START = 4;
  var srcCols = [0,1,2,4,5,6,7,8,9,14,19,20,21,22,23];

  // Load existing tracker data
  var lastTrackerRow = trackerSheet.getLastRow();
  var resiRowMap = {};
  var adminMap = {};

  if (lastTrackerRow >= TRACKER_START) {
    var existingResi = trackerSheet.getRange(
      TRACKER_START, 2, lastTrackerRow - TRACKER_START + 1, 1
    ).getValues();
    var existingAdmin = trackerSheet.getRange(
      TRACKER_START, 18, lastTrackerRow - TRACKER_START + 1, 3
    ).getValues();

    for (var i = 0; i < existingResi.length; i++) {
      var resi = existingResi[i][0];
      if (resi) {
        resiRowMap[resi] = TRACKER_START + i;
        adminMap[resi] = existingAdmin[i];
      }
    }
  }

  var PROBLEM = ["UNDELIVERED","SHIPPING PROBLEM","DELIVERY PROBLEM","RTS","SHIPMENT RETURN"];
  var nextNewRow = lastTrackerRow < TRACKER_START ? TRACKER_START : lastTrackerRow + 1;
  var updatedCount = 0;
  var newCount = 0;

  for (var r = 0; r < importData.length; r++) {
    var noResi = importData[r][1];
    if (!noResi) continue;

    var tr;
    if (resiRowMap.hasOwnProperty(noResi)) {
      tr = resiRowMap[noResi];
      updatedCount++;
    } else {
      tr = nextNewRow;
      nextNewRow++;
      resiRowMap[noResi] = tr;
      newCount++;
    }

    // Write cols A-O
    for (var c = 0; c < srcCols.length; c++) {
      trackerSheet.getRange(tr, c + 1).setValue(importData[r][srcCols[c]]);
    }

    // Restore admin cols R, S, T
    var saved = adminMap[noResi] || ["", "", ""];
    trackerSheet.getRange(tr, 18).setValue(saved[0]);
    trackerSheet.getRange(tr, 19).setValue(saved[1]);
    trackerSheet.getRange(tr, 20).setValue(saved[2]);

    // Formulas P, Q, U
    var pCheck = PROBLEM.map(function(s) {
      return 'M' + tr + '="' + s + '"';
    }).join(",");
    trackerSheet.getRange(tr, 16).setFormula(
      '=IF(B'+tr+'="","",IF(OR('+pCheck+'),"⚠️ MASALAH","✓ OK"))'
    );

    var tkt = '=IF(P'+tr+'="⚠️ MASALAH",'
      + '"🚨 TIKET MASALAH PENGIRIMAN 🚨"&CHAR(10)'
      + '&"━━━━━━━━━━━━━━━━━━━━━━"&CHAR(10)'
      + '&"📌 No Resi  : "&B'+tr+'&CHAR(10)'
      + '&"📦 No Order : "&C'+tr+'&CHAR(10)'
      + '&"👤 Penerima : "&D'+tr+'&CHAR(10)'
      + '&"📞 HP       : "&E'+tr+'&CHAR(10)'
      + '&"🏠 Alamat   : "&F'+tr+'&CHAR(10)'
      + '&"🌆 Kota     : "&I'+tr+'&CHAR(10)'
      + '&"📋 Produk   : "&J'+tr+'&CHAR(10)'
      + '&"❌ Status   : "&M'+tr+'&CHAR(10)'
      + '&"💬 Ket.     : "&N'+tr+'&CHAR(10)'
      + '&"📅 Tgl Kirim: "&K'+tr+'&CHAR(10)'
      + '&"━━━━━━━━━━━━━━━━━━━━━━"&CHAR(10)'
      + '&"Mohon ditindaklanjuti. Terima kasih 🙏","-")';
    trackerSheet.getRange(tr, 17).setFormula(tkt);

    trackerSheet.getRange(tr, 21).setFormula(
      '=IF(B'+tr+'="","",IF(S'+tr+'="✅ Selesai","✅ DONE",'
      + 'IF(P'+tr+'="✓ OK","✓ Normal","🔄 Proses")))'
    );
  }

  return { updated: updatedCount, added: newCount };
}
