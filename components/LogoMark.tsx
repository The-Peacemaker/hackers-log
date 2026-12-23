export default function LogoMark({ className = '' }: { className?: string }) {
  return (
    <span className={`logo-mark ${className}`} aria-hidden="true">
      <span className="logo-mask logo-mask--base" />
      <span className="logo-mask logo-mask--sheen" />
    </span>
  );
}
