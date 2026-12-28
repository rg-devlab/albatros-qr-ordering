import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';
import { LOCATION_TYPE_LABEL, ZONE_KIND_LABEL, type LocationType, type ZoneKind } from '@albatros/shared';

export function orderUrl(base: string, slug: string, token: string) {
  return `${base}/${slug}/order/${token}`;
}

export async function qrPng(url: string, size = 512): Promise<Buffer> {
  return QRCode.toBuffer(url, { type: 'png', width: size, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0B2545', light: '#FFFFFF' } });
}

export interface LabelInput { url: string; zoneKind: ZoneKind; zoneName: string; type: LocationType; label: string }

/** Printable A4 sheet of QR labels (3 x 3 per page) with the tenant wordmark and a Romanian call to action. */
export async function qrLabelsPdf(tenant: { name: string; logoText: string; brandColor: string; accentColor: string }, labels: LabelInput[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 28, info: { Title: `${tenant.name} – etichete QR` } });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const cols = 3, rows = 3;
  const pw = doc.page.width - 56, ph = doc.page.height - 56;
  const cw = pw / cols, ch = ph / rows;

  for (let i = 0; i < labels.length; i++) {
    const l = labels[i]!;
    const idx = i % (cols * rows);
    if (i > 0 && idx === 0) doc.addPage();
    const x = 28 + (idx % cols) * cw;
    const y = 28 + Math.floor(idx / cols) * ch;
    const pad = 10;

    doc.save();
    doc.roundedRect(x + pad / 2, y + pad / 2, cw - pad, ch - pad, 14).fillAndStroke('#FFFFFF', '#E2E8F0');
    doc.roundedRect(x + pad / 2, y + pad / 2, cw - pad, 44, 14).fill(tenant.brandColor);
    doc.rect(x + pad / 2, y + pad / 2 + 30, cw - pad, 14).fill(tenant.brandColor);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(17).text(tenant.logoText.toUpperCase(), x + pad, y + pad + 12, { width: cw - 2 * pad, align: 'center', characterSpacing: 2 });

    const qr = await QRCode.toBuffer(l.url, { type: 'png', width: 400, margin: 1, color: { dark: '#0B2545', light: '#FFFFFF' } });
    const qs = Math.min(cw, ch) * 0.52;
    doc.image(qr, x + (cw - qs) / 2, y + 58, { width: qs, height: qs });

    doc.fillColor(tenant.accentColor).font('Helvetica-Bold').fontSize(13).text('Scanează și comandă', x + pad, y + 62 + qs, { width: cw - 2 * pad, align: 'center' });
    doc.fillColor('#0B2545').font('Helvetica-Bold').fontSize(15).text(`${LOCATION_TYPE_LABEL[l.type]} ${l.label}`, x + pad, y + 82 + qs, { width: cw - 2 * pad, align: 'center' });
    doc.fillColor('#64748B').font('Helvetica').fontSize(10).text(`${ZONE_KIND_LABEL[l.zoneKind]} · ${l.zoneName}`, x + pad, y + 102 + qs, { width: cw - 2 * pad, align: 'center' });
    doc.fillColor('#94A3B8').fontSize(7).text('Meniu digital · comandă direct de la locul tău · fără aplicație', x + pad, y + ch - 24, { width: cw - 2 * pad, align: 'center' });
    doc.restore();
  }
  doc.end();
  return done;
}
