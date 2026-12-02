# Google Sheets backup (Option A)

Automatic upsert of delivery request data into a Google Spreadsheet via a service account. Postgres remains the source of truth; Sheets is a read-only backup.

## One-time setup

1. Import [`gvpv-warehouse-backup-template.xlsx`](./gvpv-warehouse-backup-template.xlsx) into Google Sheets (**File → Import**). Keep the four tab names unchanged:
   - `delivery_requests`
   - `delivery_request_lines`
   - `delivery_request_events`
   - `movements`
2. In [Google Cloud Console](https://console.cloud.google.com/): create or select a project → enable **Google Sheets API** → create a **service account** → download a JSON key.
3. Share the spreadsheet with the service account email as **Editor**.
4. Set env vars (local `.env` or Cursor Apps secrets):

```env
GOOGLE_SHEETS_SPREADSHEET_ID=your_spreadsheet_id_from_url
GOOGLE_SERVICE_ACCOUNT_EMAIL=...@....iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

If any of these are missing, sync is a no-op and the app behaves normally.

## When rows sync

After a successful DB commit, the app fire-and-forgets an upsert for that DR:

| App action | Sheets effect |
|------------|----------------|
| Create DR | Upsert request + lines + `created` event |
| Print / discrepancy / resolve | Upsert request + new events |
| Complete DR | Upsert request + `completed` event + movements |

Failures are logged (`[sheets-backup]`) and never fail the warehouse API.

## Admin backfill

Signed in as `admin`:

```http
GET  /api/admin/sheets-sync   → { "configured": true|false }
POST /api/admin/sheets-sync   → syncs every delivery request (idempotent upsert by id)
```
