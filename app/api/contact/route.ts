import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TARGET_EMAIL = "info.thearcraiders@gmail.com";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "Invalid request payload." },
        { status: 400 }
      );
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const topic = typeof body.topic === "string" ? body.topic.trim() : "General Question";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const honeypot = typeof body._honey === "string" ? body._honey.trim() : "";

    // Silently accept spam caught by the honeypot field.
    if (honeypot) {
      return NextResponse.json({ success: true });
    }

    if (!name || !email || !message) {
      return NextResponse.json(
        { success: false, message: "Please fill in your name, email address, and message." },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const upstream = await fetch(`https://formsubmit.co/ajax/${TARGET_EMAIL}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Origin: "https://www.thearc-raiders.com",
        Referer: "https://www.thearc-raiders.com/contact",
      },
      body: JSON.stringify({
        name,
        email,
        _replyto: email,
        topic,
        message,
        _subject: `[ARC Raiders Hub] ${topic} from ${name}`,
        _template: "table",
        _captcha: "false",
      }),
    });

    const rawText = await upstream.text();
    let data: { success?: string | boolean; message?: string } | null = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }

    if (!upstream.ok || !data) {
      return NextResponse.json(
        {
          success: false,
          message: "Email service temporarily unavailable. Please email us directly.",
        },
        { status: 502 }
      );
    }

    if (data.success === false || data.success === "false") {
      return NextResponse.json(
        {
          success: false,
          message:
            data.message || "Unable to deliver your message right now. Please try again.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while sending your message. Please try again.",
      },
      { status: 500 }
    );
  }
}
