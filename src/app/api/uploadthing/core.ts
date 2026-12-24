import { createUploadthing, type FileRouter } from "uploadthing/next";
import { getSessionUser } from "@/lib/auth";
import { ALLOWED_MIME_TYPES } from "@/lib/upload-policy";

const f = createUploadthing();

const allowedRouteConfig = Object.fromEntries(
  Array.from(ALLOWED_MIME_TYPES).map((mime) => [
    mime,
    { maxFileSize: "16MB" as const, maxFileCount: 1 },
  ])
);

export const uploadRouter = {
  campusResource: f(allowedRouteConfig)
    .middleware(async () => {
      const user = await getSessionUser();
      if (!user) {
        throw new Error("Please sign in to upload resources.");
      }
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      return {
        uploadedBy: metadata.userId,
        url: file.ufsUrl ?? file.url,
      };
    }),
} satisfies FileRouter;

export type CampusMindFileRouter = typeof uploadRouter;
