import type { CoverStyle } from "@/lib/schemas";

interface ProductCoverProps {
  sku: string;
  title: string;
  category: string;
  coverStyle: CoverStyle;
  fileLabel: string;
  compact?: boolean;
}

const STYLE_PALETTE: Record<
  CoverStyle,
  { bg: string; text: string; accent: string; border: string; rule: string }
> = {
  ledger: {
    bg: "bg-[#EFECE3]",
    text: "text-[#141413]",
    accent: "text-[#166534]",
    border: "border-[#D8D3C7] dark:border-[#3A3832]",
    rule: "bg-[#141413]/15",
  },
  manual: {
    bg: "bg-[#1C1B19]",
    text: "text-[#F7F5F0]",
    accent: "text-[#E63946]",
    border: "border-[#1C1B19] dark:border-[#3A3832]",
    rule: "bg-[#F7F5F0]/20",
  },
  ratecard: {
    bg: "bg-[#EAE5DC]",
    text: "text-[#141413]",
    accent: "text-[#8C4A27]",
    border: "border-[#D4CEC2] dark:border-[#3A3832]",
    rule: "bg-[#141413]/15",
  },
  deck: {
    bg: "bg-[#B82924]",
    text: "text-[#FAF7F2]",
    accent: "text-[#FDE68A]",
    border: "border-[#A0201C] dark:border-[#7F1D1D]",
    rule: "bg-white/25",
  },
  manifest: {
    bg: "bg-[#1D3229]",
    text: "text-[#F4F1EA]",
    accent: "text-[#A7F3D0]",
    border: "border-[#1D3229] dark:border-[#2F4F42]",
    rule: "bg-[#F4F1EA]/20",
  },
  folio: {
    bg: "bg-[#E4E7EC]",
    text: "text-[#141413]",
    accent: "text-[#1D4ED8]",
    border: "border-[#CFD4DC] dark:border-[#3A3832]",
    rule: "bg-[#141413]/15",
  },
};

export function ProductCover({
  sku,
  title,
  category,
  coverStyle,
  fileLabel,
  compact = false,
}: ProductCoverProps) {
  const palette = STYLE_PALETTE[coverStyle] ?? STYLE_PALETTE.manual;

  return (
    <div
      className={`group/cover relative flex w-full flex-col justify-between overflow-hidden rounded-sm border shadow-sm transition-shadow duration-300 group-hover:shadow-md ${palette.bg} ${palette.border} ${palette.text} ${
        compact ? "aspect-[4/3] p-4" : "aspect-[4/3] p-5 sm:p-6"
      }`}
    >
      {/* Archival top rule */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] opacity-75">
          {sku}
        </span>
        <span
          className={`font-mono text-[10px] uppercase tracking-[0.12em] ${palette.accent}`}
        >
          {category}
        </span>
      </div>

      {/* Bespoke geometric motif with subtle GPU hover motion */}
      <div className="my-3 flex flex-col gap-2 transition-transform duration-300 ease-out group-hover/cover:translate-x-0.5">
        {coverStyle === "ledger" && (
          <div className="grid grid-cols-4 gap-1 opacity-40 transition-opacity duration-300 group-hover/cover:opacity-70">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className={`h-2 rounded-[1px] ${
                  i % 4 === 3 ? "bg-[#166534]" : palette.rule
                }`}
              />
            ))}
          </div>
        )}

        {coverStyle === "manual" && (
          <div className="flex items-center gap-1.5 opacity-65 transition-opacity duration-300 group-hover/cover:opacity-95">
            <span className="h-1.5 w-10 rounded-full bg-[#E63946] transition-transform duration-300 group-hover/cover:scale-x-110 origin-left" />
            <span className="h-1.5 w-5 rounded-full bg-white/30" />
            <span className="h-1.5 w-3 rounded-full bg-white/20" />
          </div>
        )}

        {coverStyle === "manifest" && (
          <div className="flex items-end gap-1 opacity-45 transition-opacity duration-300 group-hover/cover:opacity-80">
            <div className="h-2.5 w-8 bg-[#A7F3D0]" />
            <div className="h-4 w-8 bg-white/40" />
            <div className="h-6 w-8 bg-[#A7F3D0]/85" />
            <div className="h-3 w-8 bg-white/30" />
          </div>
        )}

        {coverStyle === "deck" && (
          <div className="flex items-center gap-1 opacity-60 transition-opacity duration-300 group-hover/cover:opacity-95">
            <span className="font-mono text-[9px] uppercase tracking-[0.2em]">
              01 — 60
            </span>
            <span className="h-px flex-1 bg-white/45" />
          </div>
        )}

        {coverStyle === "ratecard" && (
          <div className="flex items-center justify-between border-y border-[#141413]/15 py-1 font-mono text-[9px] uppercase tracking-[0.14em] opacity-70">
            <span>UGX</span>
            <span>2026 Rate Card</span>
          </div>
        )}

        {coverStyle === "folio" && (
          <div className="flex flex-col gap-1 opacity-40 transition-opacity duration-300 group-hover/cover:opacity-70">
            <div className="h-px w-full bg-[#141413]" />
            <div className="flex justify-between font-mono text-[8px]">
              <span>URSB</span>
              <span>TIN</span>
              <span>RECORDS</span>
            </div>
            <div className="h-px w-2/3 bg-[#141413]" />
          </div>
        )}

        <h4
          className={`font-serif leading-[1.06] tracking-tight ${
            compact ? "text-xl" : "text-2xl sm:text-[26px]"
          }`}
        >
          {title}
        </h4>
      </div>

      {/* Bottom edition imprint */}
      <div className="flex items-center justify-between border-t border-current/15 pt-2.5">
        <span className="font-mono text-[10px] opacity-75">{fileLabel}</span>
        <span className="font-serif text-xs italic opacity-80">Soko Press</span>
      </div>
    </div>
  );
}
