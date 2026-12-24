"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  BookOpen,
  CloudArrowUp,
  HandHeart,
  ShieldCheck,
  SignOut,
  Trophy,
  UserCircle,
  GraduationCap,
} from "@phosphor-icons/react";
import { ThemeToggle } from "./ThemeToggle";

const NAV_ITEMS = [
  { href: "/library", label: "Library", icon: BookOpen },
  { href: "/upload", label: "Upload", icon: CloudArrowUp },
  { href: "/requests", label: "Requests", icon: HandHeart },
  { href: "/contributors", label: "Contributors", icon: Trophy },
];

export function Navbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const isStaff = role === "admin" || role === "moderator";

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          background: "color-mix(in srgb, var(--bg) 88%, transparent)",
          borderColor: "var(--border)",
        }}
      >
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-md"
              style={{ background: "var(--accent-ink)", color: "var(--accent-ink-fg)" }}
            >
              <GraduationCap size={16} weight="bold" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight" style={{ color: "var(--text-strong)" }}>
              CampusMind
            </span>
            <span
              className="hidden rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider sm:inline-block"
              style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}
            >
              BIT Durg
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors"
                  style={{
                    color: active ? "var(--text-strong)" : "var(--text-muted)",
                    background: active ? "var(--surface-hover)" : "transparent",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
            {isStaff && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors"
                style={{
                  color: pathname.startsWith("/admin") ? "var(--text-strong)" : "var(--text-muted)",
                  background: pathname.startsWith("/admin") ? "var(--surface-hover)" : "transparent",
                }}
              >
                <ShieldCheck size={14} weight="bold" />
                Mod
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {session?.user ? (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/admin"
                  className="btn-secondary hidden h-8 items-center gap-1.5 px-2.5 text-xs font-medium sm:inline-flex"
                  title={isStaff ? "Open Moderation Panel" : session.user.email ?? "Signed in"}
                >
                  <UserCircle size={15} weight="bold" />
                  <span className="max-w-[110px] truncate">{session.user.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="btn-secondary inline-flex h-8 w-8 items-center justify-center"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <SignOut size={14} weight="bold" />
                </button>
              </div>
            ) : (
              <Link
                href="/signin"
                className="btn-primary inline-flex h-8 items-center px-3 text-xs font-medium"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile bottom tab navigation */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 grid border-t backdrop-blur-md md:hidden"
        style={{
          gridTemplateColumns: isStaff ? "repeat(5, 1fr)" : "repeat(4, 1fr)",
          background: "color-mix(in srgb, var(--surface) 94%, transparent)",
          borderColor: "var(--border)",
        }}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium"
              style={{ color: active ? "var(--text-strong)" : "var(--text-muted)" }}
            >
              <Icon size={18} weight={active ? "fill" : "regular"} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        {isStaff && (
          <Link
            href="/admin"
            className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium"
            style={{ color: pathname.startsWith("/admin") ? "var(--text-strong)" : "var(--text-muted)" }}
          >
            <ShieldCheck size={18} weight={pathname.startsWith("/admin") ? "fill" : "regular"} />
            <span>Mod</span>
          </Link>
        )}
      </nav>
    </>
  );
}
