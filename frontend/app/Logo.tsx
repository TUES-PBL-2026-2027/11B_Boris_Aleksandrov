import Image from "next/image";

const WIDTH_TO_HEIGHT = 0.74;

// The CallNine mark. Decorative: the name is always written next to it.
export default function Logo({ height, className }: { height: number; className?: string }) {
  const width = Math.round(height * WIDTH_TO_HEIGHT);
  return <Image src="/mark.svg" alt="" width={width} height={height} className={className} />;
}
