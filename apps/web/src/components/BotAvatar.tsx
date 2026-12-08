'use client';

export type BotAvatarId = 'hermes' | 'owl' | 'sentinel' | 'ghost' | 'shield' | 'orb';
export type BotMood = 'idle' | 'thinking' | 'alert' | 'paused';

export const BOT_AVATARS: { id: BotAvatarId; label: string; color: string }[] = [
  { id: 'hermes', label: 'Hermes Visor', color: '#34d399' },
  { id: 'owl', label: 'Local Owl', color: '#38bdf8' },
  { id: 'sentinel', label: 'Code Sentinel', color: '#f59e0b' },
  { id: 'ghost', label: 'Cyber Ghost', color: '#a855f7' },
  { id: 'shield', label: 'Shield Core', color: '#fb7185' },
  { id: 'orb', label: 'Orbital AI', color: '#22d3ee' },
];

export function BotAvatar({
  avatar = 'hermes',
  mood = 'idle',
  size = 34,
}: {
  avatar?: BotAvatarId;
  mood?: BotMood;
  size?: number;
}) {
  const meta = BOT_AVATARS.find((a) => a.id === avatar) ?? BOT_AVATARS[0];
  const color =
    mood === 'alert' ? '#fb7185' : mood === 'paused' ? '#94a3b8' : meta.color;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 select-none"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className={`overflow-visible ${mood === 'thinking' ? 'bot-think' : 'bot-float'}`}
      >
        <defs>
          <radialGradient id={`bg-${avatar}-${size}`} cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor="#090d14" stopOpacity="0.95" />
          </radialGradient>
        </defs>

        {/* Breathing outer halo */}
        <circle
          cx="32"
          cy="32"
          r="29"
          fill={`url(#bg-${avatar}-${size})`}
          stroke={color}
          strokeWidth={mood === 'thinking' ? '2.4' : '1.6'}
          strokeOpacity="0.85"
        />

        {/* Rotating ring when thinking */}
        {mood === 'thinking' && (
          <circle
            cx="32"
            cy="32"
            r="31"
            fill="none"
            stroke={color}
            strokeWidth="1.8"
            strokeDasharray="10 8"
            className="bot-spin"
          />
        )}

        {/* Unique Bot Silhouettes */}
        {avatar === 'hermes' && (
          <g>
            {/* Wing fins */}
            <path d="M8 29 L16 24 L15 33 Z" fill={color} opacity="0.85" />
            <path d="M56 29 L48 24 L49 33 Z" fill={color} opacity="0.85" />
            {/* Helmet head */}
            <rect x="16" y="17" width="32" height="28" rx="11" fill="#0e1622" stroke={color} strokeWidth="2" />
            {/* Visor band */}
            <rect x="20" y="25" width="24" height="11" rx="5.5" fill={color} fillOpacity="0.16" />
          </g>
        )}

        {avatar === 'owl' && (
          <g>
            <path d="M18 19 L23 12 L28 19 Z" fill={color} opacity="0.85" />
            <path d="M46 19 L41 12 L36 19 Z" fill={color} opacity="0.85" />
            <rect x="15" y="17" width="34" height="30" rx="14" fill="#0e1622" stroke={color} strokeWidth="2" />
            <polygon points="32,35 29,39 35,39" fill={color} opacity="0.9" />
          </g>
        )}

        {avatar === 'sentinel' && (
          <g>
            <line x1="32" y1="10" x2="32" y2="17" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="32" cy="9" r="2.5" fill={color} />
            <rect x="14" y="18" width="36" height="27" rx="8" fill="#0e1622" stroke={color} strokeWidth="2" />
            <rect x="19" y="25" width="26" height="10" rx="3" fill={color} fillOpacity="0.18" />
          </g>
        )}

        {avatar === 'ghost' && (
          <g>
            <path
              d="M17 34 C17 20, 23 15, 32 15 C41 15, 47 20, 47 34 L47 47 L41 43 L36 47 L32 43 L28 47 L23 43 L17 47 Z"
              fill="#0e1622"
              stroke={color}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        )}

        {avatar === 'shield' && (
          <g>
            <path
              d="M32 13 L48 19 L46 36 C45 43, 38 48, 32 51 C26 48, 19 43, 18 36 L16 19 Z"
              fill="#0e1622"
              stroke={color}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        )}

        {avatar === 'orb' && (
          <g>
            <ellipse
              cx="32"
              cy="32"
              rx="23"
              ry="9"
              fill="none"
              stroke={color}
              strokeWidth="1.4"
              opacity="0.55"
              transform="rotate(-22 32 32)"
            />
            <circle cx="32" cy="32" r="15" fill="#0e1622" stroke={color} strokeWidth="2" />
          </g>
        )}

        {/* Expressive Living Eyes */}
        {mood === 'paused' ? (
          <g stroke={color} strokeWidth="2.4" strokeLinecap="round">
            <line x1="23" y1="30" x2="29" y2="30" />
            <line x1="35" y1="30" x2="41" y2="30" />
          </g>
        ) : mood === 'alert' ? (
          <g>
            <path d="M23 27 L29 31 L23 33" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M41 27 L35 31 L41 33" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : (
          <g className="bot-blink">
            <circle cx="26" cy="30" r={avatar === 'owl' ? '3.6' : '3.1'} fill={color} />
            <circle cx="38" cy="30" r={avatar === 'owl' ? '3.6' : '3.1'} fill={color} />
            <circle cx="27" cy="29" r="1" fill="#ffffff" />
            <circle cx="39" cy="29" r="1" fill="#ffffff" />
          </g>
        )}
      </svg>
    </div>
  );
}
