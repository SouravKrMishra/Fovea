import foveaLogo from '../../assets/final.gif';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  // Footer
  sm: 'h-8 w-10',
  // Prep Room header (matches the h-9 back & room-code pills on mobile)
  md: 'h-9 w-11 lg:h-12 lg:w-14',
  // Home Page header
  lg: 'h-11 w-14 sm:h-14 sm:w-[72px]',
};

export function BrandLogo({ size = 'lg' }: BrandLogoProps) {
  return (
    <div
      className={`${SIZE_MAP[size]} relative isolate flex items-center justify-center overflow-hidden bg-alabaster shrink-0 select-none`}
    >
      <img
        src={foveaLogo}
        alt="Fovea"
        className="h-full w-full object-cover object-center scale-[1.45] brightness-[1.06] contrast-[1.08] mix-blend-multiply pointer-events-none"
      />
    </div>
  );
}