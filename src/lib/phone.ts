import {
  type CountryCode,
  parsePhoneNumberFromString,
} from "libphonenumber-js";

// Which countries' numbers are accepted, and which country to assume when a
// user types a number in national format (no "+"). Configure via env, e.g.
//   PHONE_COUNTRIES="GB,IE"
//   PHONE_DEFAULT_COUNTRY="GB"
// Defaults to UK-only.
function allowedCountries(): CountryCode[] {
  const raw = process.env.PHONE_COUNTRIES ?? "GB";
  const codes = raw
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean) as CountryCode[];
  return codes.length > 0 ? codes : ["GB"];
}

function defaultCountry(): CountryCode {
  const explicit = process.env.PHONE_DEFAULT_COUNTRY?.trim().toUpperCase();
  if (explicit) {
    return explicit as CountryCode;
  }
  return allowedCountries()[0];
}

export class InvalidPhoneError extends Error {
  constructor(message = "Please enter a valid phone number.") {
    super(message);
    this.name = "InvalidPhoneError";
  }
}

/**
 * Normalise a user-supplied phone number to E.164 (e.g. "+447700900123").
 * Accepts numbers from the configured {@link allowedCountries}; national-format
 * input is parsed using the configured {@link defaultCountry}.
 * Throws {@link InvalidPhoneError} for invalid or disallowed numbers.
 */
export function normalizePhone(
  input: string,
  country: CountryCode = defaultCountry(),
): string {
  const parsed = parsePhoneNumberFromString(input ?? "", country);
  if (
    !parsed ||
    !parsed.isValid() ||
    !parsed.country ||
    !allowedCountries().includes(parsed.country)
  ) {
    throw new InvalidPhoneError();
  }
  return parsed.number;
}

export function isValidPhone(
  input: string,
  country: CountryCode = defaultCountry(),
): boolean {
  const parsed = parsePhoneNumberFromString(input ?? "", country);
  return Boolean(
    parsed &&
    parsed.isValid() &&
    parsed.country &&
    allowedCountries().includes(parsed.country),
  );
}
