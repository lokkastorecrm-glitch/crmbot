# Lokka CRM Bot — Setup Guide

## Yang dibutuhkan
- Akun GitHub (gratis)
- Akun Railway (gratis) — railway.app
- Bot Telegram baru (token dari @BotFather)

---

## LANGKAH 1 — Upload kode ke GitHub

1. Buka github.com → Login → klik "+" → "New repository"
2. Nama repo: `lokka-crm-bot` → Public → Create
3. Upload 3 file ini ke repo:
   - main.py
   - requirements.txt
   - Procfile

---

## LANGKAH 2 — Deploy ke Railway

1. Buka railway.app → New Project → Deploy from GitHub repo
2. Pilih repo `lokka-crm-bot`
3. Setelah deploy, buka tab "Variables" → tambahkan:

   | Variable         | Value                          |
   |-----------------|-------------------------------|
   | BOT_TOKEN        | token baru dari @BotFather     |
   | APPS_SCRIPT_URL  | (isi setelah langkah 4)        |
   | ALLOWED_USER_ID  | 1108694854                     |

4. Buka tab "Settings" → "Networking" → klik "Generate Domain"
   → Catat URL-nya, contoh: `https://lokka-crm-bot.up.railway.app`

---

## LANGKAH 3 — Setup Apps Script

1. Buka Google Sheets → Extensions → Apps Script
2. Tambahkan script dari file `appsscript_doPost.gs` 
   (paste di bawah script syncData yang sudah ada)
3. Klik "Deploy" → "New deployment"
4. Pilih type: "Web app"
5. Execute as: "Me"
6. Who has access: "Anyone"
7. Klik Deploy → Salin URL deployment-nya

---

## LANGKAH 4 — Isi APPS_SCRIPT_URL di Railway

1. Kembali ke Railway → Variables
2. Isi APPS_SCRIPT_URL dengan URL deployment dari langkah 3
3. Railway otomatis restart server

---

## LANGKAH 5 — Daftarkan Webhook Telegram

Buka browser, paste URL ini (ganti TOKEN dan RAILWAY_URL):

```
https://api.telegram.org/botTOKEN_BARU/setWebhook?url=RAILWAY_URL/webhook
```

Contoh:
```
https://api.telegram.org/bot1234567890:ABC.../setWebhook?url=https://lokka-crm-bot.up.railway.app/webhook
```

Jika berhasil akan muncul: `{"ok":true,"result":true}`

---

## SELESAI! Cara pakai:

1. Download data dari Mengantar.com → simpan sebagai .xls
2. Buka Telegram → cari @LokkaCRM1bot (atau nama bot kamu)
3. Kirim file .xls langsung ke bot
4. Tunggu balasan "✅ Sync berhasil!"
5. Cek Shipment Tracker — data sudah masuk otomatis!
