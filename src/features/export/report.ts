import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';

import { listAllClaims } from '@/features/claims/api';
import { CLAIM_KIND_LABEL, CLAIM_STATUS_LABEL } from '@/features/claims/schema';
import { shareFile } from '@/features/export/share';
import { listPurchases } from '@/features/purchases/api';
import { formatDate, formatMoney } from '@/features/purchases/format';
import { sortPurchases } from '@/features/purchases/sort';
import { summarizeWarranties } from '@/features/purchases/summary';
import { WARRANTY_STATUS_LABEL, getWarrantyInfo, toISODate } from '@/features/purchases/warranty';
import type { ClaimRow, PurchaseRow } from '@/lib/database.types';
import { FriendlyError } from '@/lib/errors';

export type ExportFormat = 'pdf' | 'csv';

/** A4 in PostScript points, since most users here print on A4. */
const A4 = { width: 595, height: 842 };

// ------------------------------------------------------------------- CSV --

/**
 * One RFC 4180 cell. Cells a spreadsheet would treat as a formula get a
 * leading apostrophe, so opening the export can never run one.
 */
function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildCsv(purchases: PurchaseRow[], claims: ClaimRow[]): string {
  const claimCounts = new Map<string, number>();
  for (const claim of claims) claimCounts.set(claim.purchase_id, (claimCounts.get(claim.purchase_id) ?? 0) + 1);

  const header = [
    'Product',
    'Brand',
    'Category',
    'Price',
    'Currency',
    'Purchase date',
    'Seller',
    'Warranty (months)',
    'Warranty ends',
    'Warranty status',
    'Return by',
    'Invoice number',
    'Serial number',
    'Claims',
    'Notes',
  ];

  const rows = purchases.map((purchase) => [
    purchase.product_name,
    purchase.brand,
    purchase.category,
    purchase.price,
    purchase.currency,
    purchase.purchase_date,
    purchase.seller,
    purchase.warranty_months,
    purchase.warranty_end,
    WARRANTY_STATUS_LABEL[getWarrantyInfo(purchase).status],
    purchase.return_by,
    purchase.invoice_number,
    purchase.serial_number,
    claimCounts.get(purchase.id) ?? 0,
    purchase.notes,
  ]);

  // The byte-order mark makes Excel read the file as UTF-8, so ₹ survives.
  return '﻿' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

// ------------------------------------------------------------------- PDF --

function escapeHtml(value: string | null | undefined): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STATUS_COLORS: Record<string, string> = {
  expired: '#8E8E93',
  expiring: '#E5484D',
  upcoming: '#F76B15',
  active: '#30A46C',
  none: '#8E8E93',
};

function buildPdfHtml(purchases: PurchaseRow[], claims: ClaimRow[], accountEmail: string | undefined): string {
  const summary = summarizeWarranties(purchases, undefined);
  const purchaseName = new Map(purchases.map((p) => [p.id, p.product_name]));
  const currencyOf = new Map(purchases.map((p) => [p.id, p.currency]));

  const purchaseRows = purchases
    .map((p) => {
      const { status } = getWarrantyInfo(p);
      const ids = [p.serial_number && `S/N ${escapeHtml(p.serial_number)}`, p.invoice_number && `Inv ${escapeHtml(p.invoice_number)}`]
        .filter(Boolean)
        .join('<br>');
      return `<tr>
        <td><strong>${escapeHtml(p.product_name)}</strong>${p.brand ? `<br><span class="muted">${escapeHtml(p.brand)}</span>` : ''}</td>
        <td>${formatDate(p.purchase_date)}${p.seller ? `<br><span class="muted">${escapeHtml(p.seller)}</span>` : ''}</td>
        <td class="num">${escapeHtml(formatMoney(p.price === null ? null : Number(p.price), p.currency))}</td>
        <td>${formatDate(p.warranty_end)}</td>
        <td style="color:${STATUS_COLORS[status]};font-weight:600">${WARRANTY_STATUS_LABEL[status]}</td>
        <td class="muted">${ids || '—'}</td>
      </tr>`;
    })
    .join('');

  const claimRows = claims
    .map(
      (c) => `<tr>
        <td><strong>${escapeHtml(purchaseName.get(c.purchase_id))}</strong></td>
        <td>${escapeHtml(c.issue)}${c.service_center ? `<br><span class="muted">${escapeHtml(c.service_center)}</span>` : ''}</td>
        <td>${CLAIM_KIND_LABEL[c.kind]}</td>
        <td>${CLAIM_STATUS_LABEL[c.status]}</td>
        <td>${formatDate(c.opened_on)}${c.resolved_on ? `<br><span class="muted">to ${formatDate(c.resolved_on)}</span>` : ''}</td>
        <td class="muted">${escapeHtml(c.reference_number) || '—'}</td>
        <td class="num">${c.cost === null ? '—' : escapeHtml(formatMoney(Number(c.cost), currencyOf.get(c.purchase_id) ?? 'INR'))}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { margin: 32px; }
  body { font-family: -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif; color: #111; font-size: 10px; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 24px 0 8px; }
  .meta, .muted { color: #6b6f76; }
  .summary { margin: 12px 0 16px; padding: 10px 12px; background: #f2f2f7; border-radius: 8px; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: .4px; color: #6b6f76; border-bottom: 1px solid #d1d1d6; padding: 6px 6px; }
  td { vertical-align: top; border-bottom: 0.5px solid #e5e5ea; padding: 6px; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
  <h1>Purchases &amp; warranties</h1>
  <div class="meta">Exported ${formatDate(toISODate(new Date()))}${accountEmail ? ` · ${escapeHtml(accountEmail)}` : ''}</div>
  <div class="summary">
    <strong>${purchases.length}</strong> purchase${purchases.length === 1 ? '' : 's'} ·
    <strong>${summary.activeCount}</strong> under warranty ·
    <strong>${summary.expiringCount}</strong> expiring within 30 days
  </div>
  <table>
    <thead><tr><th>Product</th><th>Purchased</th><th class="num">Price</th><th>Warranty ends</th><th>Status</th><th>Serial / invoice</th></tr></thead>
    <tbody>${purchaseRows}</tbody>
  </table>
  ${
    claims.length
      ? `<h2>Claims &amp; service</h2>
  <table>
    <thead><tr><th>Product</th><th>Issue</th><th>Type</th><th>Status</th><th>Dates</th><th>Reference</th><th class="num">Cost</th></tr></thead>
    <tbody>${claimRows}</tbody>
  </table>`
      : ''
  }
</body>
</html>`;
}

// ---------------------------------------------------------------- export --

/**
 * Builds a fresh export of every purchase (and, in the PDF, every claim) and
 * opens the share sheet for it. Always reads from the server, not the cache,
 * so the file is never missing recent changes.
 */
export async function exportData(format: ExportFormat, accountEmail: string | undefined): Promise<void> {
  const [purchases, claims] = await Promise.all([listPurchases(), listAllClaims()]);
  if (!purchases.length) throw new FriendlyError('There are no purchases to export yet.');

  const sorted = sortPurchases(purchases, 'expiry');
  const name = `warranty-manager-${toISODate(new Date())}.${format}`;
  const destination = new File(Paths.cache, name);
  if (destination.exists) destination.delete();

  if (format === 'csv') {
    destination.create();
    destination.write(buildCsv(sorted, claims));
  } else {
    const { uri } = await Print.printToFileAsync({
      html: buildPdfHtml(sorted, claims, accountEmail),
      ...A4,
      margins: { top: 32, bottom: 32, left: 32, right: 32 },
    });
    // Print names the file randomly; the share sheet shows this name to people.
    new File(uri).move(destination);
  }

  await shareFile(destination.uri, format, 'Export purchases');
}
