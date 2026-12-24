import { isGoogleAuthConfigured, isPreviewAuthEnabled } from "@/lib/auth";
import { SignInCard } from "@/components/SignInCard";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="py-6 sm:py-10">
      <SignInCard
        googleEnabled={isGoogleAuthConfigured}
        previewEnabled={isPreviewAuthEnabled}
        callbackUrl={params.callbackUrl}
      />
    </div>
  );
}
