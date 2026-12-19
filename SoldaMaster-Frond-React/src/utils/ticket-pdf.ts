import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { CartItem } from '@/store/useCartStore';
import type { VentaResponse } from '@/types/api';
import { formatMoney } from '@/utils/format';

export interface TicketPdfData {
  venta: VentaResponse;
  clienteNombre: string;
  clienteDoc: string;
  items: CartItem[];
  subtotal: number;
  igv: number;
  total: number;
  descuentoGlobal: number;
  conditionLabel: string;
  schedule: { numeroCuota: number; fechaVencimiento: string; monto: number }[];
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildTicketHtml(data: TicketPdfData): string {
  const fecha = new Date(data.venta.fechaEmision || Date.now()).toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  const rowsHtml = data.items
    .map((it) => {
      const lineTotal = Math.max(0, it.precioUnitario * it.cantidad - it.descuentoProducto);
      const descNote =
        it.descuentoProducto > 0
          ? `<div style="font-size:10px;color:#64748b;">Desc: -${formatMoney(it.descuentoProducto)}</div>`
          : '';
      return `
        <tr>
          <td style="padding:5px 0;vertical-align:top;">
            <div style="font-weight:600;color:#0f172a;">${escapeHtml(it.nombreDescripcion)}</div>
            <div style="font-size:10px;color:#64748b;">${it.cantidad} x ${formatMoney(it.precioUnitario)}</div>
            ${descNote}
          </td>
          <td style="padding:5px 0;text-align:right;font-family:monospace;font-weight:700;vertical-align:top;white-space:nowrap;">
            ${formatMoney(lineTotal)}
          </td>
        </tr>
      `;
    })
    .join('');

  const scheduleHtml =
    data.schedule.length > 0
      ? `
      <div style="margin-top:10px;padding:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#334155;margin-bottom:4px;">
          Cronograma de Pagos (Crédito)
        </div>
        ${data.schedule
          .map(
            (c) => `
          <div style="display:flex;justify-content:space-between;font-size:11px;padding:2px 0;">
            <span>Cuota ${c.numeroCuota} (${c.fechaVencimiento})</span>
            <span style="font-family:monospace;font-weight:700;">${formatMoney(c.monto)}</span>
          </div>
        `,
          )
          .join('')}
      </div>
    `
      : '';

  const globalDiscountHtml =
    data.descuentoGlobal > 0
      ? `
      <div style="display:flex;justify-content:space-between;font-size:11px;color:#475569;">
        <span>Descuento Global:</span>
        <span style="font-family:monospace;">-${formatMoney(data.descuentoGlobal)}</span>
      </div>
    `
      : '';

  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="utf-8" />
      <style>
        @page { margin: 12mm; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: #1e293b;
          margin: 0;
          padding: 12px;
          background: #ffffff;
        }
        .ticket {
          max-width: 360px;
          margin: 0 auto;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 16px;
        }
        .header {
          text-align: center;
          border-bottom: 2px dashed #cbd5e1;
          padding-bottom: 12px;
          margin-bottom: 10px;
        }
        .badge {
          display: inline-block;
          margin-top: 6px;
          background: #f1f5f9;
          color: #0f172a;
          font-family: monospace;
          font-size: 12px;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: 6px;
        }
        .meta {
          border-bottom: 1px dashed #e2e8f0;
          padding-bottom: 8px;
          margin-bottom: 8px;
          font-size: 11px;
        }
        .meta-row {
          display: flex;
          justify-content: space-between;
          padding: 2px 0;
          gap: 8px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          font-size: 11px;
          border-bottom: 1px dashed #e2e8f0;
          margin-bottom: 8px;
        }
        .totals {
          border-bottom: 1px dashed #e2e8f0;
          padding-bottom: 8px;
        }
        .total-row {
          display: flex;
          justify-content: space-between;
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          margin-top: 4px;
        }
        .footer {
          text-align: center;
          margin-top: 12px;
          font-size: 10px;
          color: #64748b;
        }
      </style>
    </head>
    <body>
      <div class="ticket">
        <div class="header">
          <div style="font-size:16px;font-weight:800;color:#0f172a;">SOLDA-MASTER E.I.R.L.</div>
          <div style="font-size:11px;font-family:monospace;color:#475569;">RUC: 20601234567</div>
          <div style="font-size:10px;color:#64748b;">Av. Los Conquistadores 450, Chiclayo</div>
          <div class="badge">${escapeHtml(data.venta.tipoComprobante?.toUpperCase() || 'COMPROBANTE')} ${escapeHtml(data.venta.serieCorrelativa)}</div>
        </div>

        <div class="meta">
          <div class="meta-row"><span>Fecha:</span><span style="font-family:monospace;">${escapeHtml(fecha)}</span></div>
          <div class="meta-row"><span>Cliente:</span><span style="font-weight:700;text-align:right;">${escapeHtml(data.clienteNombre)}</span></div>
          <div class="meta-row"><span>Documento:</span><span style="font-family:monospace;">${escapeHtml(data.clienteDoc)}</span></div>
          <div class="meta-row"><span>Condición:</span><span style="font-weight:700;color:#2563eb;">${escapeHtml(data.conditionLabel)}</span></div>
        </div>

        <table>
          <thead>
            <tr style="font-size:9px;text-transform:uppercase;color:#94a3b8;">
              <th style="text-align:left;padding-bottom:4px;">Cant / Descripción</th>
              <th style="text-align:right;padding-bottom:4px;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="totals">
          ${globalDiscountHtml}
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#475569;">
            <span>Op. Gravada:</span>
            <span style="font-family:monospace;">${formatMoney(data.subtotal)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#475569;">
            <span>I.G.V. (18%):</span>
            <span style="font-family:monospace;">${formatMoney(data.igv)}</span>
          </div>
          <div class="total-row">
            <span>TOTAL:</span>
            <span style="font-family:monospace;color:#2563eb;">${formatMoney(data.total)}</span>
          </div>
        </div>

        ${scheduleHtml}

        <div class="footer">
          <div>¡Gracias por su preferencia!</div>
          <div style="margin-top:2px;">Comprobante emitido desde Solda-Master</div>
        </div>
      </div>
    </body>
    </html>
  `;
}

export async function printTicketPdf(data: TicketPdfData): Promise<void> {
  const html = buildTicketHtml(data);
  await Print.printAsync({ html });
}

export async function shareTicketPdf(data: TicketPdfData): Promise<void> {
  const html = buildTicketHtml(data);
  const result = await Print.printToFileAsync({ html, base64: true });
  if (!result?.uri && !result?.base64) {
    throw new Error('No se pudo generar el archivo PDF.');
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    await Print.printAsync({ html });
    return;
  }

  const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  if (!baseDir) {
    throw new Error('No hay directorio disponible para guardar el PDF.');
  }

  const safeName = `comprobante-${(data.venta.serieCorrelativa || 'ticket').replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf`;
  const destUri = `${baseDir}${safeName}`;

  if (result.base64) {
    await FileSystem.writeAsStringAsync(destUri, result.base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } else {
    await FileSystem.copyAsync({ from: result.uri, to: destUri });
  }

  const info = await FileSystem.getInfoAsync(destUri);
  if (!info.exists || (info.size ?? 0) === 0) {
    throw new Error(`El PDF generado está vacío (0 B).`);
  }

  await Sharing.shareAsync(destUri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: `Comprobante ${data.venta.serieCorrelativa}`,
  });
}
