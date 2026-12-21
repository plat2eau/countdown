import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getPublicPass } from '../../../../server/pass.js';

export const dynamic = 'force-dynamic';
export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    if (!/^[a-f0-9]{48}$/.test(token)) return NextResponse.json({ error: 'Pass unavailable' }, { status: 404 });
    const pass = await getPublicPass(token) as unknown as { ticket_code: string; [key: string]: unknown } | null;
    if (!pass) return NextResponse.json({ error: 'Pass unavailable' }, { status: 404 });
    const qrCode = await QRCode.toDataURL(JSON.stringify({ token }), {
      errorCorrectionLevel: 'M', margin: 2, width: 320,
      color: { dark: '#171922', light: '#ffffff' },
    });
    return NextResponse.json({ pass, qrCode }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Pass unavailable' }, { status: 503 });
  }
}
