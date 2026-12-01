import Image from "next/image";

type BrandLogoProps = {
  size?: number;
  showWordmark?: boolean;
  wordmarkClassName?: string;
};

export function BrandLogo({
  size = 24,
  showWordmark = true,
  wordmarkClassName = "text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50",
}: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src="/logo.svg"
        alt={showWordmark ? "" : "Alive"}
        width={size}
        height={size}
        className="shrink-0"
      />
      {showWordmark ? <span className={wordmarkClassName}>Alive</span> : null}
    </span>
  );
}
