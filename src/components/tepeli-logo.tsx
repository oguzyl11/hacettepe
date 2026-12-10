import Image from "next/image";
import { cn } from "@/lib/utils";

export function TakastepeMark({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-block shrink-0", className)}>
      <Image
        src="/takastepe-mark.png"
        alt=""
        fill
        sizes="64px"
        className="object-contain"
        priority
      />
    </span>
  );
}

export function TakastepeWordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-display font-extrabold tracking-tight text-[#7b0d15]",
        className,
      )}
    >
      takastepe
    </span>
  );
}

export function TakastepeLogo({
  markClassName,
  wordClassName,
  className,
}: {
  markClassName?: string;
  wordClassName?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <TakastepeMark className={markClassName ?? "size-9"} />
      <TakastepeWordmark className={wordClassName ?? "text-lg"} />
    </span>
  );
}

export function TakastepeVerticalLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/takastepe-logo.png"
      alt="takastepe"
      width={148}
      height={159}
      priority
      className={cn("h-auto w-32 object-contain sm:w-36", className)}
    />
  );
}

// Backwards-compatible exports
export const TepeliMark = TakastepeMark;
export const TepeliWordmark = TakastepeWordmark;
export const TepeliLogo = TakastepeLogo;
