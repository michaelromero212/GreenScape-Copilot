/** GreenScape leaf mark, used in the header (and mirrored in the favicon). */
function Logo({ size = 36 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id="gs-logo-bg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#22C55E" />
                    <stop offset="1" stopColor="#15803D" />
                </linearGradient>
            </defs>
            <rect width="32" height="32" rx="9" fill="url(#gs-logo-bg)" />
            <path d="M8.5 23.5C8.5 14 14 8.5 23.5 8.5C23.5 18 18 23.5 8.5 23.5Z" fill="white" />
            <path d="M8.5 23.5L18.5 13.5" stroke="#16A34A" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
    )
}

export default Logo
