import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { updateUserProfile } from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    displayName?: string;
    branchId?: string;
    semester?: number;
    linkedin?: string;
    github?: string;
    instagram?: string;
  };

  const updated = await updateUserProfile(user.id, {
    displayName: body.displayName?.trim().slice(0, 60),
    branchId: body.branchId,
    semester: body.semester,
    socialLinks: {
      linkedin: body.linkedin?.trim() || undefined,
      github: body.github?.trim() || undefined,
      instagram: body.instagram?.trim() || undefined,
    },
  });

  return NextResponse.json({ user: updated });
}
