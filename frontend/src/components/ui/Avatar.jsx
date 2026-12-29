import { avatarTone, initials } from '../../utils/format';

const SIZES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-16 w-16 text-xl',
};

export default function Avatar({ name = '', size = 'md', className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-wide ${avatarTone(
        name
      )} ${SIZES[size] || SIZES.md} ${className}`}
    >
      {initials(name)}
    </span>
  );
}
