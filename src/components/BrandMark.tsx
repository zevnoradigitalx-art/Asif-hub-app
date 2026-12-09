interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'w-8 h-8' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#0B192C" />
      <path
        d="M32 14L48 48H40.5L36.8 39.5H27.2L23.5 48H16L32 14ZM29.6 33.5H34.4L32 27.6L29.6 33.5Z"
        fill="#FFFFFF"
      />
      <circle cx="46" cy="18" r="4.5" fill="#06B6D4" />
    </svg>
  );
}
