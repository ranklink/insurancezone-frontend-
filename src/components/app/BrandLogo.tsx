export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src="/insurancezone-logo.png"
      alt="Insurance Zone"
      className={`block h-auto w-full object-contain ${className}`}
      width={738}
      height={290}
    />
  );
}
