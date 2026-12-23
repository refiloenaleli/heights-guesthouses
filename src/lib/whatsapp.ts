export function normalizeWhatsAppNumber(value: string, defaultCountryCode = "266"): string {
  const trimmed = value.trim();
  const hasInternationalPrefix = trimmed.startsWith("+") || trimmed.startsWith("00");
  let digits = trimmed.replace(/\D/g, "");

  if (digits.startsWith("00")) digits = digits.slice(2);
  if (!hasInternationalPrefix && digits.startsWith("0")) digits = digits.slice(1);
  if (!hasInternationalPrefix && !digits.startsWith(defaultCountryCode)) {
    digits = `${defaultCountryCode}${digits}`;
  }

  return digits;
}

export function whatsappHref(phone: string, message: string): string {
  return `https://wa.me/${normalizeWhatsAppNumber(phone)}?text=${encodeURIComponent(message)}`;
}
