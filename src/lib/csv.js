/**
 * RFC 4180 CSV helpers with spreadsheet formula-injection protection.
 * Excel / Google Sheets compatible (UTF-8 with BOM on download).
 */

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** Escape a single CSV field; neutralize formula injection. */
export function escapeCsvValue(value) {
  let text = value == null ? "" : String(value);
  if (FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function serializeCsv(headers, rows) {
  const lines = [headers.map(escapeCsvValue).join(",")];
  rows.forEach((row) => {
    lines.push(headers.map((h) => escapeCsvValue(row[h])).join(","));
  });
  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Parse CSV text into { headers, rows } where rows are objects keyed by header.
 * Supports quoted fields, escaped quotes, UTF-8 (BOM stripped).
 */
export function parseCsv(text) {
  if (text == null) {
    return { headers: [], rows: [], errors: [{ row: 0, message: "Empty CSV." }] };
  }
  let input = String(text);
  if (input.charCodeAt(0) === 0xfeff) input = input.slice(1);

  const records = [];
  let field = "";
  let row = [];
  let inQuotes = false;
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ",") {
      row.push(field);
      field = "";
      i += 1;
      continue;
    }
    if (ch === "\r") {
      i += 1;
      if (input[i] === "\n") i += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      continue;
    }
    if (ch === "\n") {
      i += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      continue;
    }
    field += ch;
    i += 1;
  }

  if (field.length || row.length) {
    row.push(field);
    records.push(row);
  }

  // Drop trailing empty line
  while (records.length && records[records.length - 1].every((c) => c === "")) {
    records.pop();
  }

  if (!records.length) {
    return { headers: [], rows: [], errors: [{ row: 0, message: "CSV has no header row." }] };
  }

  const headers = records[0].map((h) => String(h || "").trim());
  const errors = [];
  if (headers.some((h) => !h)) {
    errors.push({ row: 1, message: "Header row contains an empty column name." });
  }

  const rows = [];
  for (let r = 1; r < records.length; r += 1) {
    const cells = records[r];
    if (cells.every((c) => String(c).trim() === "")) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cells[idx] != null ? cells[idx] : "";
    });
    rows.push({ rowNumber: r + 1, values: obj });
  }

  return { headers, rows, errors };
}

export function downloadCsv(filename, csvText) {
  const bom = "\uFEFF";
  const blob = new Blob([bom + csvText], { type: "text/csv;charset=utf-8" });
  triggerDownload(filename, blob);
}

export function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  triggerDownload(filename, blob);
}

export function triggerDownload(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsText(file, "UTF-8");
  });
}
