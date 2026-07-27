import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import { checkVerificationCode } from "@/lib/twilio";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { phone: rawPhone, code, name } = body;

    if (!rawPhone || !code) {
      return NextResponse.json({ error: "Phone and code are required." }, { status: 400 });
    }

    let phone: string;
    try {
      phone = normalizePhone(rawPhone);
    } catch {
      return NextResponse.json({ error: "Invalid phone number." }, { status: 400 });
    }

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
    }

    const approved = await checkVerificationCode(phone, code);
    if (!approved) {
      return NextResponse.json({ error: "Incorrect code. Please try again." }, { status: 401 });
    }

    const hostName = name || phone;
    const host = await prisma.host.upsert({
      where: { phone },
      update: { name: hostName, phoneVerifiedAt: new Date() },
      create: { name: hostName, phone, phoneVerifiedAt: new Date() },
    });

    const session = await getSession();
    session.hostId = host.id;
    session.hostName = host.name;
    await session.save();

    const response = NextResponse.json({ ok: true, hostId: host.id, name: host.name });
    // Forward the session cookie to the client
    const setCookie = response.headers.get("set-cookie");
    return response;
  } catch (err) {
    console.error("verify error:", err);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
