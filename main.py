import os
import json
import logging
import requests
import xlrd
from flask import Flask, request, jsonify
from html.parser import HTMLParser
import re

app = Flask(__name__)
logging.basicConfig(level=logging.INFO)

BOT_TOKEN = os.environ.get("BOT_TOKEN")
APPS_SCRIPT_URL = os.environ.get("APPS_SCRIPT_URL")
ALLOWED_USER_ID = int(os.environ.get("ALLOWED_USER_ID", "0"))

TELEGRAM_API = f"https://api.telegram.org/bot{BOT_TOKEN}"


def send_message(chat_id, text):
    requests.post(f"{TELEGRAM_API}/sendMessage", json={
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML"
    })


def clean_cell(td):
    td = re.sub(r'<[^>]+>', '', td)
    return td.strip().lstrip("'").replace('="', '').replace('"', '')


def parse_xls_html(content):
    """Parse XLS file that is actually HTML (Mengantar.com format)"""
    rows = re.findall(r'<tr[^>]*>(.*?)</tr>', content, re.DOTALL | re.IGNORECASE)
    data_rows = []
    for row in rows[1:]:
        cells_raw = re.findall(r'<td[^>]*>(.*?)</td>', row, re.DOTALL | re.IGNORECASE)
        cells = [clean_cell(c) for c in cells_raw]
        if len(cells) >= 22:
            data_rows.append(cells)
    return data_rows


def process_file(file_path):
    """Try parsing as HTML-XLS (Mengantar format)"""
    try:
        with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
        if '<html' in content.lower() or '<table' in content.lower():
            return parse_xls_html(content)
    except Exception as e:
        logging.error(f"HTML parse error: {e}")

    # Fallback: try xlrd for real XLS
    try:
        wb = xlrd.open_workbook(file_path)
        ws = wb.sheet_by_index(0)
        rows = []
        for i in range(1, ws.nrows):
            row = [str(ws.cell_value(i, c)) for c in range(ws.ncols)]
            rows.append(row)
        return rows
    except Exception as e:
        logging.error(f"xlrd parse error: {e}")

    return None


@app.route(f"/webhook", methods=["POST"])
def webhook():
    update = request.json
    if not update:
        return jsonify({"ok": True})

    message = update.get("message", {})
    chat_id = message.get("chat", {}).get("id")
    user_id = message.get("from", {}).get("id")
    text = message.get("text", "")
    document = message.get("document")

    # Security: only allow specific user
    if ALLOWED_USER_ID and user_id != ALLOWED_USER_ID:
        send_message(chat_id, "⛔ Akses ditolak.")
        return jsonify({"ok": True})

    # Handle /start
    if text == "/start":
        send_message(chat_id, (
            "👋 Halo Admin Lokka Store!\n\n"
            "Kirim file <b>.xls</b> dari Mengantar.com ke sini,\n"
            "data akan otomatis masuk ke <b>Shipment Tracker</b>.\n\n"
            "📎 Tinggal kirim filenya saja!"
        ))
        return jsonify({"ok": True})

    # Handle file
    if document:
        file_name = document.get("file_name", "")
        if not (file_name.endswith(".xls") or file_name.endswith(".xlsx")):
            send_message(chat_id, "❌ File harus berformat <b>.xls</b> dari Mengantar.com")
            return jsonify({"ok": True})

        send_message(chat_id, "⏳ File diterima, sedang diproses...")

        # Download file from Telegram
        file_id = document.get("file_id")
        file_info = requests.get(f"{TELEGRAM_API}/getFile?file_id={file_id}").json()
        file_path_tg = file_info["result"]["file_path"]
        file_url = f"https://api.telegram.org/file/bot{BOT_TOKEN}/{file_path_tg}"

        local_path = f"/tmp/{file_name}"
        with open(local_path, 'wb') as f:
            f.write(requests.get(file_url).content)

        # Parse file
        rows = process_file(local_path)
        if not rows:
            send_message(chat_id, "❌ Gagal membaca file. Pastikan file adalah export dari Mengantar.com")
            return jsonify({"ok": True})

        # Send to Apps Script
        payload = {"rows": rows}
        try:
            resp = requests.post(APPS_SCRIPT_URL, json=payload, timeout=60)
            result = resp.json()
            updated = result.get("updated", 0)
            added = result.get("added", 0)
            send_message(chat_id, (
                f"✅ <b>Sync berhasil!</b>\n\n"
                f"🔄 Diupdate  : {updated} resi\n"
                f"🆕 Baru masuk: {added} resi\n\n"
                f"Data admin R/S/T tetap aman 🙏"
            ))
        except Exception as e:
            logging.error(f"Apps Script error: {e}")
            send_message(chat_id, f"❌ Gagal sync ke Google Sheets: {str(e)}")

    return jsonify({"ok": True})


@app.route("/", methods=["GET"])
def index():
    return "Lokka CRM Bot is running! 🚀"


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
