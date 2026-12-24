import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { getUserByEmail, upsertUserFromAuth } from "@/lib/store";
import type { Role } from "@/types";

export const isGoogleAuthConfigured = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
);

const isDevFallbackAllowed = process.env.NODE_ENV !== "production" && !isGoogleAuthConfigured;

// Local preview sign-in is strictly unavailable on production deployments.
export const isPreviewAuthEnabled = isDevFallbackAllowed;

export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "pramitshrivastav15@gmail.com")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const providers = [];

if (isGoogleAuthConfigured) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    })
  );
}

// Local preview / unconfigured-env sign-in helper for testing accountability flows.
// Disable automatically once Google OAuth credentials are supplied in production.
if (isDevFallbackAllowed && !isGoogleAuthConfigured) {
  providers.push(
    Credentials({
      id: "campus-preview",
      name: "BIT Durg Preview Account",
      credentials: {
        email: { label: "College Email", type: "email" },
        name: { label: "Display Name", type: "text" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const name = String(credentials?.name ?? "").trim();
        if (!email || !email.includes("@")) return null;
        const user = await upsertUserFromAuth({
          email,
          name: name || email.split("@")[0].replace(/[._]/g, " "),
        });
        if (user.isBanned) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.displayName,
          image: user.avatarUrl,
        };
      },
    })
  );
}

// Never fall back to a predictable secret in production. If AUTH_SECRET is missing
// on Vercel, Auth.js fails closed with MissingSecret instead of accepting forged sessions.
const authSecret =
  process.env.AUTH_SECRET ??
  (process.env.NODE_ENV === "production"
    ? undefined
    : "campusmind-local-dev-secret-change-in-production");

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers,
  trustHost: true,
  session: { strategy: "jwt" },
  secret: authSecret,
  pages: {
    signIn: "/signin",
  },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;
      const profile = await upsertUserFromAuth({
        email: user.email,
        name: user.name ?? user.email.split("@")[0],
        avatarUrl: user.image ?? undefined,
      });
      if (profile.isBanned) return false;
      return true;
    },
    async jwt({ token }) {
      if (token.email) {
        const profile = await getUserByEmail(token.email);
        if (profile) {
          token.uid = profile.id;
          token.role = profile.role;
          token.isBanned = profile.isBanned;
          token.displayName = profile.displayName;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.uid ?? token.sub ?? "");
        (session.user as { role?: Role }).role = (token.role as Role) ?? "student";
        (session.user as { isBanned?: boolean }).isBanned = Boolean(token.isBanned);
        (session.user as { displayName?: string }).displayName = String(
          token.displayName ?? session.user.name ?? ""
        );
      }
      return session;
    },
  },
});

export async function getSessionUser() {
  const session = await auth();
  if (!session?.user?.email) return null;
  const profile = await getUserByEmail(session.user.email);
  if (!profile || profile.isBanned) return null;
  return profile;
}
