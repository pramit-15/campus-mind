import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getBranches, updateUserProfile } from "@/lib/store";
import { sanitizeSocialLinksInput } from "@/lib/validation";
import type { SocialLinks } from "@/types";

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

  let body: {
    displayName?: string;
    branchId?: string;
    semester?: number;
    linkedin?: string;
    github?: string;
    instagram?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const patch: {
    displayName?: string;
    branchId?: string;
    semester?: number;
    socialLinks?: SocialLinks;
  } = {};

  if (body.displayName !== undefined) {
    const displayName = String(body.displayName).trim();
    if (displayName.length < 2 || displayName.length > 60) {
      return NextResponse.json(
        { error: "Display name must be between 2 and 60 characters." },
        { status: 400 }
      );
    }
    patch.displayName = displayName;
  }

  if (body.branchId !== undefined && body.branchId !== "") {
    const branches = await getBranches();
    if (!branches.some((b) => b.id === body.branchId)) {
      return NextResponse.json({ error: "Branch not found." }, { status: 400 });
    }
    patch.branchId = body.branchId;
  }

  if (body.semester !== undefined) {
    if (!Number.isInteger(body.semester) || body.semester < 1 || body.semester > 8) {
      return NextResponse.json({ error: "Semester must be between 1 and 8." }, { status: 400 });
    }
    patch.semester = body.semester;
  }

  const { links, errors } = sanitizeSocialLinksInput({
    linkedin: body.linkedin,
    github: body.github,
    instagram: body.instagram,
  });
  if (errors.length > 0) {
    return NextResponse.json({ error: errors[0] }, { status: 400 });
  }
  if (Object.keys(links).length > 0) {
    patch.socialLinks = { ...user.socialLinks, ...links };
  }

  const updated = await updateUserProfile(user.id, patch);
  return NextResponse.json({ user: updated });
}
