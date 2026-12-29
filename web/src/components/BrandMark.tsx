export function BrandMark({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="ml-bm-bg" x1="24" y1="16" x2="232" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A96E36" />
          <stop offset="100%" stopColor="#74451D" />
        </linearGradient>
        <linearGradient id="ml-bm-paper" x1="68" y1="42" x2="188" y2="214" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="100%" stopColor="#F2E9DA" />
        </linearGradient>
        <linearGradient id="ml-bm-leaf" x1="138" y1="118" x2="198" y2="184" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6F9A66" />
          <stop offset="100%" stopColor="#476E40" />
        </linearGradient>
      </defs>
      <rect x="12" y="12" width="232" height="232" rx="54" fill="url(#ml-bm-bg)" />
      <path
        d="M84 48h64l42 42v102c0 9.941-8.059 18-18 18H84c-9.941 0-18-8.059-18-18V66c0-9.941 8.059-18 18-18Z"
        fill="url(#ml-bm-paper)"
      />
      <path d="M148 48v24c0 9.941 8.059 18 18 18h24l-42-42Z" fill="#DFCEB4" />
      <rect x="88" y="96" width="46" height="10" rx="5" fill="#9A622E" fillOpacity="0.88" />
      <rect x="88" y="122" width="76" height="8" rx="4" fill="#4A3D2C" fillOpacity="0.22" />
      <rect x="88" y="142" width="60" height="8" rx="4" fill="#4A3D2C" fillOpacity="0.18" />
      <rect x="88" y="162" width="44" height="8" rx="4" fill="#4A3D2C" fillOpacity="0.16" />
      <path
        d="M202 126C167 124 142 141 138 176C137 180 140 183 144 182C179 178 200 157 202 126Z"
        fill="url(#ml-bm-leaf)"
      />
      <path
        d="M132 190C148 172 167 154 189 138"
        stroke="#F8FBF5"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeOpacity="0.92"
      />
      <path
        d="M161 161L158 148M169 154L180 156"
        stroke="#F8FBF5"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />
    </svg>
  )
}
