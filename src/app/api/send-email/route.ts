import { createBriefingEmail, sendEmail } from "@/lib/email";

export async function POST(request: Request) {
  let email;
  try {
    email = createBriefingEmail(await request.json());
  } catch (error) {
    console.error("[send-email] 晨報資料格式不正確", error);
    return Response.json({ error: "晨報資料格式不正確" }, { status: 400 });
  }

  try {
    await sendEmail(email);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[send-email]", error);
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ error: message }, { status: 500 });
  }
}
