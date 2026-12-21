import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import pdfmake from 'pdfmake';
import type { Content, ContentText, TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import ExcelJS from 'exceljs';
import { eq } from 'drizzle-orm';
import { db } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import { config } from "@/lib/config";
import { getBoqRows as fetchBoqRows } from './boqData';
import { listProjectCalculations, runProjectCalculations } from './calculationService';
import { EXPORT_COPY, type BoqLang } from "@/lib/calculations/boqI18n";

export type { BoqRow } from './boqData';
export { getBoqRows } from './boqData';

const FONTS_DIR = path.join(process.cwd(), "src/assets/fonts");

pdfmake.setFonts({
  DejaVu: {
    normal: path.join(FONTS_DIR, 'DejaVuSans.ttf'),
    bold: path.join(FONTS_DIR, 'DejaVuSans-Bold.ttf'),
    italics: path.join(FONTS_DIR, 'DejaVuSans.ttf'),
    bolditalics: path.join(FONTS_DIR, 'DejaVuSans-Bold.ttf'),
  },
});
pdfmake.setLocalAccessPolicy((filePath) => filePath.startsWith(FONTS_DIR));
pdfmake.setUrlAccessPolicy(() => false);

/** Ensure BOQ exists before export — runs calc if the project has no line items yet. */
export async function ensureBoqForExport(projectId: string): Promise<void> {
  const items = await fetchBoqRows(projectId, 'he');
  if (items.length === 0) {
    await runProjectCalculations(projectId);
  }
}

function localeTag(lang: BoqLang): string {
  return lang === 'he' ? 'he-IL' : 'en-US';
}

function cell(text: string | number, opts: Omit<ContentText, 'text'> = {}): TableCell {
  return {
    text: String(text),
    fontSize: 9,
    ...opts,
  };
}

export async function generatePdf(projectId: string, lang: BoqLang = 'he'): Promise<string> {
  await ensureBoqForExport(projectId);
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  const items = await fetchBoqRows(projectId, lang);
  const copy = EXPORT_COPY[lang];
  const rtl = lang === 'he';
  const align = rtl ? 'right' : 'left';

  const headers = [
    copy.colNo,
    copy.colDescription,
    copy.colUnit,
    copy.colQty,
    copy.colUnitPrice,
    copy.colTotal,
  ];

  const bodyRows: TableCell[][] = items.map((i) => [
    cell(i.itemNo, { alignment: align }),
    cell(i.description, { alignment: align }),
    cell(i.unit, { alignment: align }),
    cell(i.quantity.toLocaleString(localeTag(lang)), { alignment: align }),
    cell(i.unitPrice?.toLocaleString(localeTag(lang)) ?? '', { alignment: align }),
    cell(i.total?.toLocaleString(localeTag(lang)) ?? '', { alignment: align }),
  ]);

  if (bodyRows.length === 0) {
    bodyRows.push([
      { text: copy.empty, colSpan: 6, alignment: align, fontSize: 9 },
      {},
      {},
      {},
      {},
      {},
    ]);
  }

  // For RTL, reverse columns so the first logical column sits on the right.
  const orderedHeaders = rtl ? [...headers].reverse() : headers;
  const orderedBody = rtl ? bodyRows.map((row) => [...row].reverse()) : bodyRows;

  const tableBody: TableCell[][] = [
    orderedHeaders.map((h) =>
      cell(h, {
        bold: true,
        alignment: align,
        fillColor: '#eff6ff',
        color: '#1a1a1a',
      })
    ),
    ...orderedBody,
  ];

  const content: Content[] = [
    {
      text: copy.title,
      style: 'heading',
      alignment: align,
      margin: [0, 0, 0, 8],
    },
    {
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: 515,
          y2: 0,
          lineWidth: 2,
          lineColor: '#2563eb',
        },
      ],
      margin: [0, 0, 0, 12],
    },
    {
      text: [
        { text: `${copy.project}: `, bold: true },
        project?.title ?? copy.fallbackProject,
      ],
      alignment: align,
      margin: [0, 0, 0, 2],
    },
    {
      text: [
        { text: `${copy.address}: `, bold: true },
        project?.address ?? '',
      ],
      alignment: align,
      margin: [0, 0, 0, 2],
    },
    {
      text: [
        { text: `${copy.date}: `, bold: true },
        new Date().toLocaleDateString(localeTag(lang)),
      ],
      alignment: align,
      margin: [0, 0, 0, 16],
    },
    {
      table: {
        headerRows: 1,
        widths: rtl ? ['auto', 'auto', 'auto', 'auto', '*', 'auto'] : ['auto', '*', 'auto', 'auto', 'auto', 'auto'],
        body: tableBody,
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => '#cccccc',
        vLineColor: () => '#cccccc',
        paddingLeft: () => 6,
        paddingRight: () => 6,
        paddingTop: () => 5,
        paddingBottom: () => 5,
        fillColor: (rowIndex: number) => (rowIndex > 0 && rowIndex % 2 === 0 ? '#f9fafb' : null),
      },
    },
    {
      text: copy.footer,
      alignment: 'center',
      color: '#888888',
      fontSize: 8,
      margin: [0, 24, 0, 0],
    },
  ];

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 40],
    defaultStyle: {
      font: 'DejaVu',
      fontSize: 10,
      color: '#1a1a1a',
    },
    styles: {
      heading: {
        fontSize: 18,
        bold: true,
        color: '#2563eb',
      },
    },
    info: {
      title: `${copy.title} — Kammut AI`,
      author: 'Kammut AI',
    },
    content,
  };

  const outDir = path.join(config.uploadsDir, 'exports');
  await fsPromises.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `boq-${projectId}-${Date.now()}.pdf`);

  const pdf = pdfmake.createPdf(docDefinition);
  await pdf.write(outPath);

  return outPath;
}

export async function generateExcel(projectId: string, lang: BoqLang = 'he'): Promise<string> {
  await ensureBoqForExport(projectId);
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  const items = await fetchBoqRows(projectId, lang);
  const breakdown = await listProjectCalculations(projectId, lang);
  const copy = EXPORT_COPY[lang];
  const rtl = lang === 'he';

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Kammut AI';
  wb.created = new Date();

  const summary = wb.addWorksheet(copy.sheetSummary, { views: [{ rightToLeft: rtl }] });
  summary.columns = [
    { width: 8 },
    { width: 42 },
    { width: 12 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
  ];

  summary.mergeCells('A1:F1');
  summary.getCell('A1').value = project?.title ?? copy.sheetSummary;
  summary.getCell('A1').font = { bold: true, size: 14 };
  summary.getCell('A2').value = project?.address ?? '';
  summary.getCell('A3').value = `${copy.date}: ${new Date().toLocaleDateString(localeTag(lang))}`;

  const headerRow = summary.getRow(5);
  headerRow.values = [
    copy.colNo,
    copy.colDescription,
    copy.colUnit,
    copy.colQty,
    copy.colUnitPrice,
    copy.colTotal,
  ];
  headerRow.font = { bold: true };
  headerRow.alignment = { horizontal: 'center' };

  let rowIdx = 6;
  for (const item of items) {
    const row = summary.getRow(rowIdx++);
    row.values = [
      item.itemNo,
      item.description,
      item.unit,
      item.quantity,
      item.unitPrice ?? '',
      item.total ?? (item.unitPrice != null ? item.quantity * item.unitPrice : ''),
    ];
    row.getCell(4).numFmt = '#,##0.00';
  }

  if (items.length === 0) {
    summary.getRow(rowIdx).values = ['', copy.empty, '', '', '', ''];
  }

  const detail = wb.addWorksheet(copy.sheetDetail, { views: [{ rightToLeft: rtl }] });
  detail.columns = [
    { width: 22 },
    { width: 8 },
    { width: 36 },
    { width: 12 },
    { width: 14 },
  ];

  const detailHeader = detail.getRow(1);
  detailHeader.values = [copy.colRoom, copy.colFloor, copy.colItem, copy.colUnit, copy.colQty];
  detailHeader.font = { bold: true };

  let dRow = 2;
  for (const line of breakdown) {
    detail.getRow(dRow++).values = [
      line.roomName,
      line.floorNo ?? 1,
      line.description,
      line.unit,
      line.quantity,
    ];
  }

  if (breakdown.length === 0) {
    detail.getRow(2).values = ['—', '', copy.emptyDetail, '', ''];
  }

  const outDir = path.join(config.uploadsDir, 'exports');
  await fsPromises.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `boq-${projectId}-${Date.now()}.xlsx`);
  await wb.xlsx.writeFile(outPath);

  if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 100) {
    throw new Error('Excel file generation failed');
  }

  return outPath;
}

export async function generateCsv(projectId: string, lang: BoqLang = 'he'): Promise<string> {
  await ensureBoqForExport(projectId);
  const items = await fetchBoqRows(projectId, lang);
  const header = 'item_no,description,unit,quantity,unit_price,total\n';
  const body = items
    .map((i) =>
      [i.itemNo, `"${i.description.replace(/"/g, '""')}"`, i.unit, i.quantity, i.unitPrice ?? '', i.total ?? ''].join(',')
    )
    .join('\n');

  const outDir = path.join(config.uploadsDir, 'exports');
  await fsPromises.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `boq-${projectId}-${Date.now()}.csv`);
  await fsPromises.writeFile(outPath, '\uFEFF' + header + body, 'utf-8');
  return outPath;
}
