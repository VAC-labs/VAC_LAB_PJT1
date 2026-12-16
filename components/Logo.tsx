export default function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <path d="M2 2h7v22.5L2 30z" fill="#1d4ed8" />
      <path d="M2 30l7-5.5h23L25 32H2z" fill="#0f172a" />
    </svg>
  );
}
