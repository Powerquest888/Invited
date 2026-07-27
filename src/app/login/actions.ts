"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import { recordAndCheckCodeRequest } from "@/lib/rate-limit";
import { checkVerificationCode, sendVerificationCode } from "@/lib/twilio";

export interface LoginActionState {
  ok: boolean;
  error?: string;
  phone?: string;
}

export async function requestCode(
  _prev: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();

  if (!name) {
    return { ok: false, error: "Please enter your name." };
  }

  let phone: string;
  try {
    phone = normalizePhone(rawPhone);
  } catch {
    return { ok: false, error: "Please enter a valid phone number." };
  }

  const { allowed } = await recordAndCheckCodeRequest(phone);
  if (!allowed) {
    return {
      ok: false,
      error: "Too many code requests. Please wait 10 minutes and try again.",
    };
  }

  await sendVerificationCode(phone);
  return { ok: true, phone };
}

export async function verifyCode(
  _prev: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();

  if (!name) {
    return { ok: false, error: "Please enter your name." };
  }

  let phone: string;
  try {
    phone = normalizePhone(rawPhone);
  } catch {
    return { ok: false, error: "Please enter a valid phone number." };
  }

  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: "Enter the 6-digit code from the text.", phone };
  }

  const approved = await checkVerificationCode(phone, code);
  if (!approved) {
    return {
      ok: false,
      error: "That code is incorrect. Please try again.",
      phone,
    };
  }

  const host = await prisma.host.upsert({
    where: { phone },
    update: { name, phoneVerifiedAt: new Date() },
    create: { name, phone, phoneVerifiedAt: new Date() },
  });

  const session = await getSession();
  session.hostId = host.id;
  session.hostName = host.name;
  await session.save();

  redirect("/app");
}

export async function logout(): Promise<void> {
  const session = await getSession();
  session.destroy();
  redirect("/login");
}
