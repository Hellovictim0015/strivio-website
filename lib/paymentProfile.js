import { query, queryOne } from "./db";

export async function getPaymentProfile(ownerType, ownerId) {
  return queryOne(
    "SELECT * FROM payment_profiles WHERE owner_type = ? AND owner_id = ?",
    [ownerType, ownerId]
  );
}

// Upserts the owner's reusable payment details (bank/UPI/QR image).
export async function savePaymentProfile(ownerType, ownerId, { bankAccountName, bankAccountNumber, bankIfsc, upiId, qrImage }) {
  const existing = await getPaymentProfile(ownerType, ownerId);
  if (existing) {
    await query(
      `UPDATE payment_profiles SET bank_account_name = ?, bank_account_number = ?, bank_ifsc = ?, upi_id = ?, qr_image = COALESCE(?, qr_image)
       WHERE owner_type = ? AND owner_id = ?`,
      [bankAccountName, bankAccountNumber, bankIfsc, upiId, qrImage, ownerType, ownerId]
    );
  } else {
    await query(
      `INSERT INTO payment_profiles (owner_type, owner_id, bank_account_name, bank_account_number, bank_ifsc, upi_id, qr_image)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [ownerType, ownerId, bankAccountName, bankAccountNumber, bankIfsc, upiId, qrImage]
    );
  }
  return getPaymentProfile(ownerType, ownerId);
}
