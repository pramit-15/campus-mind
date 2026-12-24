import { Sparkle } from "@phosphor-icons/react/dist/ssr";

export function AiExtractedBadge({ label = "AI-extracted · Verify" }: { label?: string }) {
  return (
    <span className="badge-yellow inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide">
      <Sparkle size={10} weight="fill" />
      {label}
    </span>
  );
}
