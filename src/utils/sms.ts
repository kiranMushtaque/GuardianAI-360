export const sanitizePhone = (raw: string): string => {
  const sanitized = raw.replace(/[^\d+]/g, "");
  // Ensure only one leading plus sign if present
  return sanitized.startsWith("+")
    ? "+" + sanitized.slice(1).replace(/\+/g, "")
    : sanitized;
};

export const isIOSDevice = (): boolean => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    /iPhone|iPad|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
};

export const buildSmsLink = (
  phone: string | undefined,
  body: string,
  ios: boolean,
): string => {
  const phonePart = phone ? sanitizePhone(phone) : "";
  const separator = ios ? "&" : "?";
  return `sms:${phonePart}${separator}body=${encodeURIComponent(body)}`;
};

export const buildMapsLink = (lat: number, lng: number): string => {
  return `https://maps.google.com/?q=${lat},${lng}`;
};