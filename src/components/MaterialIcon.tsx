import { MATERIAL_MAP } from '../game/equipmentData';

interface MaterialIconProps {
  materialId: string;
  size?: number;
}

export function MaterialIcon({ materialId, size = 20 }: MaterialIconProps) {
  const def = MATERIAL_MAP[materialId];
  const color = def?.color ?? '#64748b';
  const accent = def?.accentColor ?? '#cbd5e1';
  const kind = def?.iconKind ?? 'shard';

  if (kind === 'flame') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 12 12"
        className="shrink-0"
        style={{ imageRendering: 'pixelated' }}
        aria-hidden="true"
      >
        <rect x="5" y="1" width="2" height="2" fill="#090a12" />
        <rect x="4" y="2" width="4" height="3" fill="#090a12" />
        <rect x="2" y="4" width="8" height="6" fill="#090a12" />
        <rect x="3" y="9" width="6" height="2" fill="#090a12" />
        <rect x="5" y="2" width="2" height="2" fill={accent} />
        <rect x="4" y="4" width="4" height="5" fill={color} />
        <rect x="3" y="5" width="6" height="4" fill={color} />
        <rect x="5" y="5" width="2" height="3" fill={accent} />
        <rect x="5" y="6" width="1" height="2" fill="#ffffff" />
      </svg>
    );
  }

  if (kind === 'drop') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 12 12"
        className="shrink-0"
        style={{ imageRendering: 'pixelated' }}
        aria-hidden="true"
      >
        <rect x="5" y="1" width="2" height="2" fill="#090a12" />
        <rect x="4" y="2" width="4" height="2" fill="#090a12" />
        <rect x="3" y="4" width="6" height="5" fill="#090a12" />
        <rect x="2" y="5" width="8" height="4" fill="#090a12" />
        <rect x="3" y="8" width="6" height="3" fill="#090a12" />
        <rect x="5" y="2" width="2" height="2" fill="#30baa8" />
        <rect x="4" y="4" width="4" height="5" fill={color} />
        <rect x="3" y="5" width="6" height="4" fill={color} />
        <rect x="4" y="8" width="4" height="2" fill="#0e3a38" />
        <rect x="4" y="5" width="2" height="3" fill="#30baa8" />
        <rect x="4" y="5" width="1" height="2" fill={accent} />
        <rect x="7" y="7" width="1" height="1" fill="#8af8e8" />
      </svg>
    );
  }

  if (kind === 'gel') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 12 12"
        className="shrink-0"
        style={{ imageRendering: 'pixelated' }}
        aria-hidden="true"
      >
        <rect x="3" y="2" width="6" height="2" fill="#090a12" />
        <rect x="2" y="3" width="8" height="6" fill="#090a12" />
        <rect x="1" y="5" width="10" height="4" fill="#090a12" />
        <rect x="2" y="8" width="8" height="2" fill="#090a12" />
        <rect x="3" y="3" width="6" height="6" fill={color} />
        <rect x="2" y="5" width="8" height="3" fill={color} />
        <rect x="3" y="7" width="6" height="2" fill="#1a746c" />
        <rect x="3" y="3" width="3" height="2" fill={accent} />
        <rect x="7" y="5" width="2" height="2" fill="#1a746c" />
        <rect x="4" y="5" width="1" height="1" fill="#ffffff" />
      </svg>
    );
  }

  if (kind === 'core') {
    const coreRing =
      materialId === 'slime_abyss_core'
        ? '#480d28'
        : materialId === 'sand_scorched_core'
          ? '#4a1d0b'
          : materialId === 'elder_azure_core'
            ? '#1a4a78'
            : materialId === 'ashura_crimson_soul'
              ? '#4d0a2a'
              : '#13253a';
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 12 12"
        className="shrink-0"
        style={{ imageRendering: 'pixelated' }}
        aria-hidden="true"
      >
        <rect x="3" y="1" width="6" height="10" fill="#090a12" />
        <rect x="1" y="3" width="10" height="6" fill="#090a12" />
        <rect x="2" y="2" width="8" height="8" fill="#090a12" />
        <rect x="3" y="3" width="6" height="6" fill={color} />
        <rect x="4" y="2" width="4" height="8" fill={color} />
        <rect x="2" y="4" width="8" height="4" fill={color} />
        <rect x="4" y="4" width="4" height="4" fill={coreRing} />
        <rect x="5" y="5" width="2" height="2" fill={accent} />
        <rect x="5" y="5" width="1" height="1" fill="#ffffff" />
      </svg>
    );
  }

  // Default: iron shard
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      className="shrink-0"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      <rect x="4" y="1" width="4" height="2" fill="#090a12" />
      <rect x="2" y="3" width="8" height="6" fill="#090a12" />
      <rect x="3" y="8" width="6" height="3" fill="#090a12" />
      <rect x="5" y="2" width="3" height="2" fill={accent} />
      <rect x="3" y="4" width="6" height="4" fill={color} />
      <rect
        x="4"
        y="8"
        width="4"
        height="2"
        fill={
          materialId === 'sand_carapace_shard'
            ? '#442723'
            : materialId === 'sand_fang_shard'
              ? '#8f7d62'
              : materialId === 'elder_petal_shard'
                ? '#0a201a'
                : materialId === 'ashura_obsidian_shard'
                  ? '#141320'
                  : '#2a3347'
        }
      />
      <rect x="4" y="4" width="2" height="2" fill={accent} />
    </svg>
  );
}
