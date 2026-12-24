import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  canUserModerateResource,
  getAllUsers,
  getModerationLogs,
  getReportsForResource,
  getResourceById,
  getResources,
  moderateResource,
  setUserBanStatus,
  setUserRoleAndScopes,
} from "@/lib/store";
import type { Role } from "@/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user || (user.role !== "admin" && user.role !== "moderator")) {
    return NextResponse.json(
      { error: "Moderator or Admin access required." },
      { status: 403 }
    );
  }

  const [allResources, allReports, users, logs] = await Promise.all([
    getResources({ status: "all" }),
    getReportsForResource(),
    getAllUsers(),
    getModerationLogs(),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));

  const scoped = allResources.filter((r) => canUserModerateResource(user, r));
  const queue = scoped
    .filter((r) => r.status === "quarantined" || r.status === "pending_ai")
    .map((r) => ({
      ...r,
      uploader: userMap.get(r.uploaderId)
        ? {
            id: r.uploaderId,
            displayName: userMap.get(r.uploaderId)!.displayName,
            email: userMap.get(r.uploaderId)!.email,
            isBanned: userMap.get(r.uploaderId)!.isBanned,
          }
        : undefined,
      reports: allReports.filter((rep) => rep.resourceId === r.id),
    }));

  const recentPublished = scoped
    .filter((r) => r.status === "published")
    .slice(0, 15)
    .map((r) => ({
      ...r,
      uploader: userMap.get(r.uploaderId)
        ? {
            id: r.uploaderId,
            displayName: userMap.get(r.uploaderId)!.displayName,
            email: userMap.get(r.uploaderId)!.email,
            isBanned: userMap.get(r.uploaderId)!.isBanned,
          }
        : undefined,
    }));

  return NextResponse.json({
    actor: user,
    queue,
    recentPublished,
    users: user.role === "admin" ? users : [],
    logs: logs.slice(0, 30),
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || (user.role !== "admin" && user.role !== "moderator")) {
    return NextResponse.json(
      { error: "Moderator or Admin access required." },
      { status: 403 }
    );
  }

  const body = (await req.json()) as {
    type: "resource" | "ban" | "role";
    resourceId?: string;
    action?: "approve" | "restore" | "delete";
    note?: string;
    targetUserId?: string;
    isBanned?: boolean;
    banReason?: string;
    role?: Role;
    moderatorScopes?: { branchId: string; semester: number }[];
  };

  if (body.type === "resource" && body.resourceId && body.action) {
    const target = await getResourceById(body.resourceId);
    if (!target) {
      return NextResponse.json({ error: "Resource not found." }, { status: 404 });
    }
    if (!canUserModerateResource(user, target)) {
      return NextResponse.json(
        { error: "You can only moderate resources inside your assigned branch & semester." },
        { status: 403 }
      );
    }
    const updated = await moderateResource({
      resourceId: body.resourceId,
      action: body.action,
      actorId: user.id,
      note: body.note ?? `${body.action} by ${user.displayName}`,
    });
    return NextResponse.json({ resource: updated });
  }

  if (body.type === "ban" && body.targetUserId) {
    if (user.role !== "admin") {
      return NextResponse.json({ error: "Only Admins can ban or unban accounts." }, { status: 403 });
    }
    const updated = await setUserBanStatus(
      body.targetUserId,
      Boolean(body.isBanned),
      body.banReason ?? "Repeated policy violation",
      user.id
    );
    return NextResponse.json({ user: updated });
  }

  if (body.type === "role" && body.targetUserId && body.role) {
    if (user.role !== "admin") {
      return NextResponse.json({ error: "Only Admins can assign moderator roles." }, { status: 403 });
    }
    const updated = await setUserRoleAndScopes(
      body.targetUserId,
      body.role,
      body.moderatorScopes ?? [],
      user.id
    );
    return NextResponse.json({ user: updated });
  }

  return NextResponse.json({ error: "Invalid moderation action." }, { status: 400 });
}
