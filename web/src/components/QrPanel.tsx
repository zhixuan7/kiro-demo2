import { QRCodeSVG } from 'qrcode.react';

export function QrPanel({ url }: { url: string }) {
  return (
    <div className="qr-panel">
      <div className="qr-box" data-testid="qr">
        <QRCodeSVG value={url} size={512} level="M" style={{ width: '100%', height: 'auto' }} role="img" aria-label="QR code to join the poll" />
      </div>
      <p className="qr-cta">Scan to vote</p>
      <p className="qr-url">{url}</p>
    </div>
  );
}
