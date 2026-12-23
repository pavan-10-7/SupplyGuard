export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-[17px] font-semibold text-white">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8">
        <rect width="32" height="32" rx="8" fill="#a8458a" />
        <path d="M16 6l8 3.200v6.300c0 5-3.300 8.600-8 10.500-4.700-1.900-8-5.500-8-10.500V9.200z" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        <path d="M12.500 18.500v-2M16 18.500v-4M19.500 18.500v-6" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </svg>
      SupplyGuard
    </span>
  );
}
