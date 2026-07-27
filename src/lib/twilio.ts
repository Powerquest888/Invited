import twilio from "twilio";

/** The code accepted in mock mode (TWILIO_MOCK=true). */
export const MOCK_VERIFICATION_CODE = "000000";

export function isTwilioMock(): boolean {
  return process.env.TWILIO_MOCK === "true";
}

function verifyService() {
  const client = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN,
  );
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!serviceSid) {
    throw new Error("TWILIO_VERIFY_SERVICE_SID is not configured.");
  }
  return client.verify.v2.services(serviceSid);
}

/** Send an SMS verification code to the given E.164 phone number. */
export async function sendVerificationCode(phone: string): Promise<void> {
  if (isTwilioMock()) {
    console.info(
      `[twilio-mock] verification code for ${phone} is ${MOCK_VERIFICATION_CODE}`,
    );
    return;
  }
  await verifyService().verifications.create({ to: phone, channel: "sms" });
}

function messagingClient() {
  return twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

/**
 * Send an outbound reminder SMS to a guest. In mock mode the message is logged
 * instead of sent, so local dev / CI never contacts Twilio.
 */
export async function sendReminderSms(
  phone: string,
  body: string,
): Promise<void> {
  if (isTwilioMock()) {
    console.info(`[twilio-mock] SMS to ${phone}: ${body}`);
    return;
  }
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
  if (!messagingServiceSid) {
    throw new Error("TWILIO_MESSAGING_SERVICE_SID is not configured.");
  }
  await messagingClient().messages.create({
    to: phone,
    body,
    messagingServiceSid,
  });
}

/** Check a verification code. Returns true when the code is approved. */
export async function checkVerificationCode(
  phone: string,
  code: string,
): Promise<boolean> {
  if (isTwilioMock()) {
    return code === MOCK_VERIFICATION_CODE;
  }
  const result = await verifyService().verificationChecks.create({
    to: phone,
    code,
  });
  return result.status === "approved";
}
