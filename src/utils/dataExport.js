import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { strToU8, zipSync } from "fflate";

export async function fetchAllFiltered(fetchPage, filters) {
  const size = 75;
  const first = await fetchPage({ ...filters, page: 0, size });
  const rows = [...(first.content || [])];
  const pages = Number(first.totalPages || 0);
  for (let start = 1; start < pages; start += 4) {
    const batch = await Promise.all(Array.from({ length: Math.min(4, pages - start) }, (_, offset) => fetchPage({ ...filters, page: start + offset, size })));
    batch.forEach(result => rows.push(...(result.content || [])));
  }
  return rows;
}

export async function downloadXlsx(filename, sheetName, columns, records, metadata = {}) {
  const escapeXml = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
  const sheet = sheetName.slice(0, 31).replace(/[\\/?*\[\]:]/g, " ").trim() || "Report";
  const rows = [["Wajuzi Power Tools"], ...Object.entries(metadata).map(([key, value]) => [key, value]), [], columns.map(([, label]) => label), ...records.map(record => columns.map(([key]) => record?.[key] ?? ""))];
  const colName = (index) => { let value = ""; for (let number = index + 1; number; number = Math.floor((number - 1) / 26)) value = String.fromCharCode(65 + ((number - 1) % 26)) + value; return value; };
  const xmlRows = rows.map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((value, colIndex) => {
    const reference = `${colName(colIndex)}${rowIndex + 1}`;
    if (typeof value === "number" && Number.isFinite(value)) return `<c r="${reference}"><v>${value}</v></c>`;
    return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
  }).join("")}</row>`).join("");
  const parts = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(sheet)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${xmlRows}</sheetData></worksheet>`,
  };
  const archive = zipSync(Object.fromEntries(Object.entries(parts).map(([path, content]) => [path, strToU8(content)])));
  const blob = new Blob([archive], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadPdf(filename, title, columns, records, metadata = {}) {
  const pdf = new jsPDF({ orientation: columns.length > 7 ? "landscape" : "portrait", unit: "pt", format: "a4" });
  pdf.setFontSize(16);
  pdf.text("Wajuzi Power Tools", 40, 40);
  pdf.setFontSize(12);
  pdf.text(title, 40, 60);
  pdf.setFontSize(9);
  const lines = Object.entries(metadata).map(([key, value]) => `${key}: ${value}`);
  if (lines.length) pdf.text(lines, 40, 78);
  autoTable(pdf, {
    startY: 88 + Math.max(0, lines.length - 1) * 12,
    head: [columns.map(([, label]) => label)],
    body: records.map(record => columns.map(([key]) => String(record?.[key] ?? ""))),
    styles: { fontSize: 7, cellPadding: 4, overflow: "linebreak" },
    headStyles: { fillColor: [61, 74, 95] },
    margin: { left: 36, right: 36 },
  });
  pdf.save(filename);
}

export function exportMetadata(filters) {
  return { "Generated": new Date().toLocaleString("en-KE"), "Filters": Object.entries(filters).filter(([, value]) => value).map(([key, value]) => `${key}=${value}`).join("; ") || "All records" };
}
