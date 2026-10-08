import { cookies } from "next/headers";
import { getEitherAuth } from "@/lib/auth";
import { saveUploadedImage } from "@/lib/upload";
import { getPaymentProfile, savePaymentProfile } from "@/lib/paymentProfile";

export async function GET() {
  const cookieStore = await cookies();
  const auth = await getEitherAuth(cookieStore);
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const profile = await getPaymentProfile(auth.role, auth.id);
  return Response.json({ profile });
}

// Saves reusable payment collection details (bank account and/or UPI, plus an
// optional UPI QR code image) that auto-fill into new paid events.
export async function PUT(request) {
  const cookieStore = await cookies();
  const auth = await getEitherAuth(cookieStore);
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  const bankAccountName = formData.get("bankAccountName")?.toString().trim() || null;
  const bankAccountNumber = formData.get("bankAccountNumber")?.toString().trim() || null;
  const bankIfsc = formData.get("bankIfsc")?.toString().trim() || null;
  const upiId = formData.get("upiId")?.toString().trim() || null;

  let qrImage = null;
  const qrFile = formData.get("qrImage");
  if (qrFile && typeof qrFile === "object" && qrFile.size > 0) {
    try {
      qrImage = await saveUploadedImage(qrFile, "payments");
    } catch (err) {
      return Response.json({ error: err.message }, { status: 400 });
    }
  }

  const profile = await savePaymentProfile(auth.role, auth.id, {
    bankAccountName,
    bankAccountNumber,
    bankIfsc,
    upiId,
    qrImage,
  });

  return Response.json({ profile });
}
