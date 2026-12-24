import { NextRequest, NextResponse } from "next/server";
import { extractTagsFromHeading } from "@/lib/ai";
import { getSubjects } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const fileName = String(form.get("fileName") ?? "").trim();
    const title = String(form.get("title") ?? "").trim();
    const file = form.get("file");

    let imageBase64: string | undefined;
    let mimeType: string | undefined;

    if (file instanceof File && file.type.startsWith("image/") && file.size <= 3 * 1024 * 1024) {
      imageBase64 = Buffer.from(await file.arrayBuffer()).toString("base64");
      mimeType = file.type;
    }

    const subjects = await getSubjects();
    const result = await extractTagsFromHeading({
      fileName: fileName || (file instanceof File ? file.name : ""),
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
