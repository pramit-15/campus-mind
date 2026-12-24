import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { deleteStoredFile } from "@/lib/storage";
import {
  canUserModerateResource,
  getAllUsers,
  getBranches,
  getModerationLogs,
  getReportsForResource,
  getResourceById,
  getResources,
  getUserById,
  moderateResource,
  setUserBanStatus,
  setUserRoleAndScopes,
} from "@/lib/store";

const RESOURCE_ACTIONS = new Set(["approve", "restore", "delete"]);
const ASSIGNABLE_ROLES = new Set(["student", "moderator"]);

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

  let body: {
    type?: "resource" | "ban" | "role";
    resourceId?: string;
    action?: string;
    note?: string;
    targetUserId?: string;
    isBanned?: boolean;
    banReason?: string;
    role?: string;
    moderatorScopes?: { branchId: string; semester: number }[];
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid moderation action." }, { status: 400 });
  }

  const note =
    typeof body.note === "string" && body.note.trim()
      ? body.note.trim().slice(0, 500)
      : undefined;

  if (body.type === "resource" && body.resourceId && body.action) {
    if (!RESOURCE_ACTIONS.has(body.action)) {
      return NextResponse.json({ error: "Unsupported moderation action." }, { status: 400 });
    }
    const action = body.action as "approve" | "restore" | "delete";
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
      action,
      actorId: user.id,
      note: note ?? `${action} by ${user.displayName}`,
    });
    if (!updated) {
      return NextResponse.json({ error: "Resource not found." }, { status: 404 });
    }

    // A permanent removal also deletes the directly uploaded file from the free
    // cloud pool when possible. External links and local demo docs are left alone.
    if (action === "delete" && target.storageProvider !== "external_url" && target.storageProvider !== "local") {
      await deleteStoredFile({
        storageProvider: target.storageProvider,
        fileUrl: target.fileUrl,
      });
    }

    return NextResponse.json({ resource: updated });
  }

  if (body.type === "ban" && body.targetUserId) {
    if (user.role !== "admin") {
      return NextResponse.json({ error: "Only Admins can ban or unban accounts." }, { status: 403 });
    }
    const targetUser = await getUserById(body.targetUserId);
    if (!targetUser) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    if (targetUser.role === "admin") {
      return NextResponse.json({ error: "Admin accounts cannot be debarred." }, { status: 400 });
    }
    const reason =
      typeof body.banReason === "string" && body.banReason.trim()
        ? body.banReason.trim().slice(0, 300)
        : "Repeated policy violation";
    const updated = await setUserBanStatus(
      body.targetUserId,
      Boolean(body.isBanned),
      reason,
      user.id
    );
    if (!updated) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  }

  if (body.type === "role" && body.targetUserId && body.role) {
    if (user.role !== "admin") {
      return NextResponse.json({ error: "Only Admins can assign moderator roles." }, { status: 403 });
    }
    if (!ASSIGNABLE_ROLES.has(body.role)) {
      return NextResponse.json(
        { error: "Role must be student or moderator. Admin access is controlled by ADMIN_EMAILS." },
        { status: 400 }
      );
    }
    const targetUser = await getUserById(body.targetUserId);
    if (!targetUser) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    if (targetUser.role === "admin") {
      return NextResponse.json({ error: "Admin roles are managed by ADMIN_EMAILS." }, { status: 400 });
    }

    let scopes: { branchId: string; semester: number }[] = [];
    if (body.role === "moderator" && body.moderatorScopes !== undefined) {
      if (!Array.isArray(body.moderatorScopes) || body.moderatorScopes.length > 20) {
        return NextResponse.json({ error: "Moderator scopes must be a small list." }, { status: 400 });
      }
      const branches = await getBranches();
      const validBranchIds = new Set([
        "common",
        ...branches.map((b) => b.id),
      ]);
      const seen = new Set<string>();
      for (const scope of body.moderatorScopes) {
        if (!scope || typeof scope !== "object") {
          return NextResponse.json({ error: "Invalid moderator scope." }, { status: 400 });
        }
        const branchId = String(scope.branchId ?? "").trim();
        const semester = Number(scope.semester);
        if (!validBranchIds.has(branchId)) {
          return NextResponse.json({ error: "Moderator scope branch is invalid." }, { status: 400 });
        }
        if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
          return NextResponse.json({ error: "Moderator scope semester must be 1 to 8." }, { status: 400 });
        }
        const key = `${branchId}:${semester}`;
        if (seen.has(key)) continue;
        seen.add(key);
        scopes.push({ branchId, semester });
      }
    }

    const updated = await setUserRoleAndScopes(
      body.targetUserId,
      body.role as "student" | "moderator",
      body.role === "moderator" ? scopes : [],
      user.id
    );
    if (!updated) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  }

  return NextResponse.json({ error: "Invalid moderation action." }, { status: 400 });
}
