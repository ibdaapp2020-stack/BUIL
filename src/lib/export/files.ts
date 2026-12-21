import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import { EXPORT_COPY, boqDescription, boqUnit } from "@/lib/calculations/client/boq-i18n";
import type { BoqLine, BreakdownLine, Lang, Project } from "@/types/domain";
import { toVisualRtl } from "@/utils/format";
import { zipStore } from "@/utils/zip-store";

export interface ExportPayload {
  project: Project;
  lang: Lang;
  boq: BoqLine[];
  breakdown: BreakdownLine[];
}

function xml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function column(index: number): string {
  return String.fromCharCode(65 + index);
}

function sheetXml(rows: (string | number)[][], rtl: boolean): string {
  const body = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, columnIndex) => {
          const ref = `${column(columnIndex)}${rowIndex + 1}`;
          if (typeof value === "number") return `<c r="${ref}"><v>${value}</v></c>`;
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"${rtl ? ' rightToLeft="1"' : ""}/></sheetViews>
  <sheetData>${body}</sheetData>
</worksheet>`;
}

export function buildExcel(payload: ExportPayload): Uint8Array {
  const copy = EXPORT_COPY[payload.lang];
  const rtl = payload.lang === "he";
  const summary: (string | number)[][] = [
    [copy.title],
    [`${copy.project}: ${payload.project.title}`],
    [`${copy.address}: ${payload.project.address ?? ""}`],
    [copy.colNo, copy.colDescription, copy.colUnit, copy.colQty, copy.colUnitPrice, copy.colTotal],
  ];
  if (payload.boq.length === 0) summary.push([copy.empty]);
  for (const line of payload.boq) {
    summary.push([
      line.itemNo,
      line.description,
      line.unit,
      line.quantity,
      line.unitPrice ?? "",
      line.total ?? "",
    ]);
  }
  const detail: (string | number)[][] = [
    [copy.colRoom, copy.colDescription, copy.colUnit, copy.colQty],
  ];
  for (const line of payload.breakdown) {
    detail.push([
      line.roomName,
      boqDescription(line.itemKey, payload.lang),
      boqUnit(line.itemKey, payload.lang),
      line.quantity,
    ]);
  }
  const encoder = new TextEncoder();
  const files = [
    {
      name: "[Content_Types].xml",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`),
    },
    {
      name: "_rels/.rels",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    },
    {
      name: "xl/workbook.xml",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${xml(copy.sheetSummary)}" sheetId="1" r:id="rId1"/>
    <sheet name="${xml(copy.sheetDetail)}" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`),
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
</Relationships>`),
    },
    { name: "xl/worksheets/sheet1.xml", data: encoder.encode(sheetXml(summary, rtl)) },
    { name: "xl/worksheets/sheet2.xml", data: encoder.encode(sheetXml(detail, rtl)) },
  ];
  return zipStore(files);
}

async function loadFont(): Promise<Uint8Array> {
  if (typeof window === "undefined") {
    const { readFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const file = await readFile(path.join(process.cwd(), "public/fonts/DejaVuSans.ttf"));
    return new Uint8Array(file);
  }
  const response = await fetch("/fonts/DejaVuSans.ttf");
  if (!response.ok) throw new Error("Hebrew font missing");
  return new Uint8Array(await response.arrayBuffer());
}

export async function buildPdf(payload: ExportPayload): Promise<Uint8Array> {
  const copy = EXPORT_COPY[payload.lang];
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(await loadFont(), { subset: true });
  const margin = 40;
  const pageWidth = 595;
  const pageHeight = 842;
  const rtl = payload.lang === "he";
  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const draw = (text: string, size: number, color = rgb(0.07, 0.09, 0.16)) => {
    if (y < margin + 24) {
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    const visual = rtl ? toVisualRtl(text) : text;
    const width = font.widthOfTextAtSize(visual, size);
    const x = rtl ? pageWidth - margin - width : margin;
    page.drawText(visual, { x, y, size, font, color });
    y -= size + 8;
  };

  draw(copy.title, 18);
  draw(`${copy.project}: ${payload.project.title}`, 12);
  if (payload.project.address) draw(`${copy.address}: ${payload.project.address}`, 11);
  draw(`${copy.date}: ${new Date().toLocaleDateString(payload.lang === "he" ? "he-IL" : "en-GB")}`, 10);
  y -= 6;
  if (payload.boq.length === 0) draw(copy.empty, 11);
  for (const line of payload.boq) {
    const price = line.unitPrice == null ? "" : ` · ${line.unitPrice}`;
    const total = line.total == null ? "" : ` = ${line.total}`;
    draw(`${line.itemNo}. ${line.description} — ${line.quantity} ${line.unit}${price}${total}`, 10);
  }
  y -= 8;
  draw(copy.footer, 8, rgb(0.4, 0.45, 0.5));
  return pdf.save();
}
