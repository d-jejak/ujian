import { AchievementBadgeInfo } from "../lib/pancasilaReportUtils";

interface AchievementBadgeProps {
  badge: AchievementBadgeInfo;
  score: number;
  studentName: string;
}

export function AchievementBadge({ badge, score, studentName }: AchievementBadgeProps) {
  const gradId = `medal-grad-${badge.id}`;
  const starGradId = `star-grad-${badge.id}`;

  return (
    <div className="flex flex-col items-center text-center select-none">
      {/* High-craft Ceremonial Medallion SVG */}
      <div className="relative w-40 h-44 flex items-center justify-center transition-transform duration-200 hover:scale-[1.03]">
        <svg
          viewBox="0 0 200 224"
          className="w-full h-full drop-shadow-md"
          role="img"
          aria-label={`Lencana Penghargaan ${badge.title} untuk ${studentName}`}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={badge.secondaryHex} />
              <stop offset="100%" stopColor={badge.primaryHex} />
            </linearGradient>
            <linearGradient id={starGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="100%" stopColor="#FACC15" />
            </linearGradient>
          </defs>

          {/* Left & Right Ceremonial Ribbons */}
          <path
            d="M66 132 L46 214 L76 196 L96 216 L98 134 Z"
            fill={badge.ribbonHex}
            opacity="0.95"
          />
          <path
            d="M134 132 L154 214 L124 196 L104 216 L102 134 Z"
            fill={badge.ribbonHex}
            opacity="0.95"
          />
          <path d="M68 138 L54 198 L72 187 L82 138 Z" fill="#FFFFFF" opacity="0.16" />
          <path d="M132 138 L146 198 L128 187 L118 138 Z" fill="#FFFFFF" opacity="0.16" />

          {/* Outer Rosette Seal */}
          <circle cx="100" cy="92" r="78" fill={`url(#${gradId})`} />
          <circle
            cx="100"
            cy="92"
            r="72"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeDasharray="6 4"
            opacity="0.7"
          />

          {/* Inner Core Shield */}
          <circle cx="100" cy="92" r="58" fill={badge.accentHex} />
          <circle
            cx="100"
            cy="92"
            r="53"
            fill="none"
            stroke="#FEF3C7"
            strokeWidth="1.5"
            opacity="0.85"
          />

          {/* Subtle Laurel Arcs */}
          <path
            d="M58 110 A46 46 0 0 1 68 58"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d="M142 110 A46 46 0 0 0 132 58"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Sila Pertama 5-Pointed Star */}
          <polygon
            points="100,48 110,73 137,75 116,92 123,118 100,104 77,118 84,92 63,75 90,73"
            fill={`url(#${starGradId})`}
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Score Medallion Plate */}
          <rect
            x="64"
            y="146"
            width="72"
            height="24"
            rx="12"
            fill="#0F172A"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <text
            x="100"
            y="162"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, monospace"
          >
            {score}/100
          </text>
        </svg>
      </div>

      <p className="text-xs font-semibold text-slate-500 mt-1">{badge.tierLabel}</p>
      <h3
        className={`text-lg font-bold tracking-tight mt-0.5 ${badge.textClass}`}
        style={{ fontFamily: "var(--font-display)" }}
      >
        {badge.title}
      </h3>
      <p className="text-xs text-slate-600 mt-1 max-w-[240px] leading-relaxed">
        {badge.subtitle}
      </p>
    </div>
  );
}
