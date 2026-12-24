import { NextResponse } from "next/server";
import { getContributorLeaderboard } from "@/lib/store";

export async function GET() {
  const contributors = await getContributorLeaderboard();
  return NextResponse.json({ contributors });
}
