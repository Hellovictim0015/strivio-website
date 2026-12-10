import QRCode from "qrcode";

// Public PNG QR that opens the membership/subscription (pricing) page when scanned.
// Partners can print it for their gym; admin can download it from the Memberships page.
export async function GET(request) {
  const base = (process.env.APP_URL || new URL(request.url).origin).replace(/\/$/, "");
  const buffer = await QRCode.toBuffer(`${base}/pricing`, { type: "png", margin: 2, width: 768 });
  return new Response(buffer, {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
