import { NextRequest, NextResponse } from "next/server";
import { extractTagsFromHeading } from "@/lib/ai";
import { getSubjects } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    let fileName = "";
    let title = "";
    let file: File | null = null;

    if (contentType.includes("application/json")) {
      const body = (await req.json()) as { fileName?: unknown; title?: unknown };
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json({ error: "Invalid auto-tag request." }, { status: 400 });
      }
      fileName = String(body.fileName ?? "").trim().slice(0, 260);
      title = String(body.title ?? "").trim().slice(0, 240);
    } else {
      const form = await req.formData();
      fileName = String(form.get("fileName") ?? "").trim().slice(0, 260);
      title = String(form.get("title") ?? "").trim().slice(0, 240);
      const formFile = form.get("file");
      if (formFile instanceof File) file = formFile;
    }

    let imageBase64: string | undefined;
    let mimeType: string | undefined;

    if (file && file.type.startsWith("image/") && file.size <= 3 * 1024 * 1024) {
      imageBase64 = Buffer.from(await file.arrayBuffer()).toString("base64");
      mimeType = file.type;
    }

    const subjects = await getSubjects();
    const result = await extractTagsFromHeading({
      fileName: fileName || file?.name || "",
      title,
      mimeType,
      imageBase64,
      subjects,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Could not extract tags automatically. Please select them manually." },
      { status: 500 }
    );
  }
}
