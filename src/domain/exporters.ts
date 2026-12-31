import * as XLSX from 'xlsx';
import { downloadBlob } from '../lib/utils';

export function exportRowsToCSV(rows: Record<string, unknown>[], filename: string): void {
  if (!rows.length) {
    downloadBlob('', filename.endsWith('.csv') ? filename : `${filename}.csv`, 'text/csv;charset=utf-8;');
    return;
  }
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  downloadBlob(csv, filename.endsWith('.csv') ? filename : `${filename}.csv`, 'text/csv;charset=utf-8;');
}

export function exportRowsToExcel(
  rows: Record<string, unknown>[],
  filename: string,
  sheetName = 'Sheet1'
): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  downloadBlob(
    out,
    filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

export function exportJSON(data: unknown, filename: string): void {
  const text = JSON.stringify(data, null, 2);
  downloadBlob(text, filename.endsWith('.json') ? filename : `${filename}.json`, 'application/json');
}

export async function parseSpreadsheetFile(
  file: File
): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    throw new Error('The uploaded file contains no sheets.');
  }
  const sheet = workbook.Sheets[firstSheet];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (rawMatrix.length === 0) {
    return { headers: [], rows: [] };
  }
  const headers = (rawMatrix[0] as unknown[]).map((h) => String(h ?? '').trim()).filter(Boolean);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < rawMatrix.length; i++) {
    const arr = rawMatrix[i] as unknown[];
    if (!arr || arr.every((v) => String(v ?? '').trim() === '')) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = String(arr[idx] ?? '').trim();
    });
    rows.push(obj);
  }
  return { headers, rows };
}

export function triggerPrint(): void {
  window.print();
}
