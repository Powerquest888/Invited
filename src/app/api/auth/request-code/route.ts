import { NextRequest, NextResponse } from "next/server";
import { normalizePhone } from "@/lib/phone";
import { recordAndCheckCodeRequest } from "@/lib/rate-limit";
import { sendVerificationCode } from "@/lib/twilio";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { phone: rawPhone, name } = body;

    if (!rawPhone) {
      return NextResponse.json({ error: "Phone number is required." }, { status: 400 });
    }

    let phone: string;
    try {
      phone = normalizePhone(rawPhone);
    } catch {
      return NextResponse.json({ error: "Please enter a valid UK phone number." }, { status: 400 });
    }

    const { allowed } = await recordAndCheckCodeRequest(phone);
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait 10 minutes." }, { status: 429 });
    }

    await sendVerificationCode(phone);
    return NextResponse.json({ ok: true, phone });
  } catch (err) {
    console.error("request-code error:", err);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
