import ExcelJS from "exceljs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "..", "docs", "sheets-backup");
fs.mkdirSync(outDir, { recursive: true });

const sheets = [
  {
    name: "delivery_requests",
    headers: [
      "id",
      "dr_number",
      "direction",
      "status",
      "truck_plate",
      "transport_note",
      "requester_id",
      "requester_name",
      "created_at",
      "occurred_at",
      "actual_truck_plate",
      "signatory",
      "operator_id",
      "operator_name",
      "completed_at",
      "discrepancy_note",
      "resolution_note",
      "synced_at",
    ],
  },
  {
    name: "delivery_request_lines",
    headers: ["id", "request_id", "dr_number", "mold_number", "quantity", "synced_at"],
  },
  {
    name: "delivery_request_events",
    headers: [
      "id",
      "request_id",
      "dr_number",
      "actor_id",
      "actor_name",
      "event_type",
      "note",
      "created_at",
      "synced_at",
    ],
  },
  {
    name: "movements",
    headers: [
      "id",
      "request_id",
      "dr_number",
      "mold_number",
      "direction",
      "occurred_at",
      "truck_plate",
      "created_at",
      "synced_at",
    ],
  },
];

const wb = new ExcelJS.Workbook();
wb.creator = "gvpv-app";
wb.created = new Date();
wb.description = "GVPV warehouse backup template for Google Sheets import";

for (const def of sheets) {
  const ws = wb.addWorksheet(def.name, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  ws.addRow(def.headers);
  const header = ws.getRow(1);
  header.font = { bold: true };
  header.alignment = { vertical: "middle", wrapText: true };
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: def.headers.length },
  };
  def.headers.forEach((h, i) => {
    ws.getColumn(i + 1).width = Math.min(28, Math.max(12, h.length + 2));
  });
}

const out = path.join(outDir, "gvpv-warehouse-backup-template.xlsx");
await wb.xlsx.writeFile(out);
console.log(`Wrote ${out}`);
