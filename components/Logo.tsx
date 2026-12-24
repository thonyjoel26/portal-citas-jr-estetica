import Image from "next/image";

export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-xl bg-onyx" style={{ width: size, height: size }}>
      <Image src="/marca/monograma-jr.png" alt="" width={Math.round(size * 0.56)} height={Math.round(size * 0.56 * 507 / 493)} priority />
    </span>
  );
}
