import QRCode from 'qrcode';

export interface LabelItem { code: string; qrText: string; line1: string; line2?: string }

/** A4 sheet of QR labels (3 columns x 8 rows). ASCII text only (jsPDF built-in fonts). */
export async function downloadLabelSheet(items: LabelItem[], filename = 'labels.pdf') {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const cols = 3, rows = 8, w = 66, h = 34, mx = 6, my = 12;
  for (let i = 0; i < items.length; i++) {
    const idx = i % (cols * rows);
    if (i > 0 && idx === 0) doc.addPage();
    const x = mx + (idx % cols) * w;
    const y = my + Math.floor(idx / cols) * h;
    const img = await QRCode.toDataURL(items[i].qrText, { margin: 0, width: 220 });
    doc.setDrawColor(180); doc.rect(x, y, w - 2, h - 2);
    doc.addImage(img, 'PNG', x + 2, y + 2, 28, 28);
    doc.setFontSize(9); doc.setFont('helvetica', 'bold');
    doc.text(items[i].code, x + 32, y + 9);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
    doc.text(items[i].line1.slice(0, 26), x + 32, y + 15);
    if (items[i].line2) doc.text(items[i].line2!.slice(0, 26), x + 32, y + 20);
    doc.text('Scan to verify', x + 32, y + 28);
  }
  doc.save(filename);
}