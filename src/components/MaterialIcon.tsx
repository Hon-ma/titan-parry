import { memo, type ReactElement } from 'react';
import { MATERIAL_MAP } from '../game/equipmentData';

interface MaterialIconProps {
  materialId: string;
  size?: number;
  className?: string;
}

interface PixelSpriteDef {
  palette: Record<string, string>;
  rows: readonly string[];
}

// 16x16 handcrafted pixel-art sprites for all 15 real boss materials.
// Legend: '.' = transparent; any other char maps to `palette[char]`.
const MATERIAL_SPRITES: Record<string, PixelSpriteDef> = {
  // ===== ヴォルカノス（黒鉄・蒼焔） =====
  volc_iron_shard: {
    // リベット付き重装甲プレート＋蒼い亀裂エネルギー
    palette: {
      O: '#090b12',
      D: '#1a2233',
      M: '#2d3b54',
      B: '#4a5f82',
      L: '#7a94bd',
      H: '#b6cce8',
      C: '#1f8ce0',
      A: '#66ecff',
      W: '#e8fbff',
    },
    rows: [
      '.....OOOOOO.....',
      '....OBBBBBHO....',
      '...OBBMMBHLHO...',
      '..OBMHLBMLLBBO..',
      '.OBBMBBOMMBMMO..',
      '.OBMOABCMMBBMLO.',
      'OBMMOAWACMBMLHO.',
      'ODBMOCABOMBHMMO.',
      'ODBMMODDOMMMBBO.',
      'ODDMDDMMOMDMMDO.',
      '.ODMBBMDMMBDDO..',
      '.ODDMHBDMBMDDO..',
      '..ODDMDDDDDDO...',
      '...ODDDDMDDO....',
      '....OOOOOOO.....',
      '................',
    ],
  },
  volc_azure_ember: {
    // 古代石碑の魔紋台座から立ち昇る蒼焔の火種
    palette: {
      O: '#090b12',
      S: '#252f42',
      G: '#475773',
      K: '#0f3f88',
      D: '#1668c4',
      M: '#299cf0',
      L: '#5edfff',
      A: '#a6f6ff',
      W: '#ffffff',
    },
    rows: [
      '.......OO.......',
      '......OLAO......',
      '.....OMLAAO..O..',
      '....ODMLAWO.OLO.',
      '...OKDMLAAO.OMO.',
      '..O.OKMLAWLLMO..',
      '.OLOOKDMAWWLMO..',
      '.OMOODMLAWWLAO..',
      '..OKDMMLAWWMLO..',
      '..OKDMLLAAWMLO..',
      '...ODDMLLLMMO...',
      '...OOGGMMMMGO...',
      '..OOGSSGGSGGSO..',
      '..OSSSSSSSSSSO..',
      '...OOOOOOOOOO...',
      '................',
    ],
  },
  volc_ancient_core: {
    // 黄金歯車枠の六角古代動力核＋脈動する蒼光コア
    palette: {
      O: '#090b12',
      Y: '#754c12',
      G: '#b87f24',
      T: '#e8b648',
      H: '#fff09c',
      D: '#112f59',
      M: '#1c7cd6',
      C: '#4cd8ff',
      A: '#b8f7ff',
      W: '#ffffff',
    },
    rows: [
      '......OOOO......',
      '....OOGTTGOO....',
      '...OGTHHHHTGO...',
      '..OTGDMMMMDGTO..',
      '.OGTDMMCCMMDTGO.',
      '.OTDMCCAAWCMDTO.',
      'OGTMMCAAWWCCMTGO',
      'OTHMCAAWWWWCMHTO',
      'OTHMMCAAWWCCMHTO',
      'OGTMMCCAAACCMTGO',
      '.OTDMCCCCCCMDTO.',
      '.OYTDMMCCMMDTYO.',
      '..OYGDMMMMDGYO..',
      '...OYYGTTGGYO...',
      '....OOYYYYOO....',
      '................',
    ],
  },

  // ===== ゲル・アビス（スライム） =====
  slime_gel_drop: {
    // 透き通る蒼緑の粘液雫＋小さな飛沫
    palette: {
      O: '#071416',
      D: '#0d4745',
      M: '#187d76',
      B: '#2ab3a4',
      L: '#5de8d6',
      A: '#a8fff3',
      W: '#ffffff',
    },
    rows: [
      '.......OO.......',
      '......OBAO......',
      '......OBWO..OO..',
      '.....OBLAO.OLAO.',
      '.....OBBAO..OO..',
      '....OBBLBBO.....',
      '...OBWABBBMO....',
      '...OBWABBBMO....',
      '..OBBALBBMMMO...',
      '..OBBBLBBMMDO...',
      '..OMBBBBBMMDO...',
      '...OMMBMMMDO....',
      '....OODDDDO.....',
      '.OOO.OOOOO..OO..',
      'OBLAO......OMBO.',
      '.OOO........OO..',
    ],
  },
  slime_gel_chunk: {
    // 気泡が浮かぶ半透明の蒼緑ゲル角切片
    palette: {
      O: '#071416',
      D: '#0e4742',
      M: '#1a7a70',
      B: '#2bb8a5',
      L: '#63e8d5',
      A: '#b4fff4',
      W: '#ffffff',
    },
    rows: [
      '................',
      '....OOOOOOOO....',
      '...OLLLLLLAAO...',
      '..OLAWLLLLLLAO..',
      '.OLLLLBBBBBBLLO.',
      '.OOBBBWWBBBBMBO.',
      '.OBBBLLBBLBMMDO.',
      '.OBLBBBBBBLMMDO.',
      '.OBBBBBWBBMMMDO.',
      '.OBBBLLBBLBMMDO.',
      '.OMBBBBBMMMDDDO.',
      '.OMMBBMMMDDMMDO.',
      '..OMMDDDDDDMDO..',
      '...OODDDDDDDO...',
      '....OOOOOOOO....',
      '................',
    ],
  },
  slime_abyss_core: {
    // 蒼緑の粘膜に包まれた桃紅色の脈動生体核
    palette: {
      O: '#0f0812',
      G: '#136b63',
      T: '#2dc2b0',
      H: '#8cfaf0',
      D: '#4f0c29',
      M: '#9c1c4e',
      P: '#e13776',
      L: '#ff7dad',
      A: '#ffc4db',
      W: '#ffffff',
    },
    rows: [
      '......OOOO......',
      '....OOTHHTOO....',
      '...OTGDDDDGTO...',
      '..OTGDMMPMDGTO..',
      '.OHTDMPPLPPMDTO.',
      '.OTDMPLAAWLPMTO.',
      'OTGDMPPAWWLPMDTO',
      'OHGDMPPLAAWPMDTO',
      'OTGDMPPLLLLPMDTO',
      'OTGDMPPPPPPMMTO.',
      '.OGTDMPPPPMMTO..',
      '.OOGTDMMMMDTHO..',
      '..OOGTDDDDTGO...',
      '...OOGTTTTGO....',
      '....OOGGGGOO....',
      '................',
    ],
  },

  // ===== デザート・イーター（砂王） =====
  sand_carapace_shard: {
    // 層状に重なる灼熱砂王の褐色甲殻鱗
    palette: {
      O: '#140c09',
      D: '#3b211a',
      M: '#5f372a',
      B: '#85513b',
      L: '#b07b54',
      H: '#dfc092',
      W: '#f7e9cd',
    },
    rows: [
      '................',
      '.....OOOOOO.....',
      '...OOHHHHHWOO...',
      '..OHLLLLLLBHHO..',
      '.OOBLLLLLBBMBLO.',
      '.ODBMMMMBBDMMDO.',
      'ODDHHHHLLBHHMDO.',
      'ODDLLLLLLBMMBDO.',
      '.ODBBMMBBMMMDDO.',
      '.ODMMHHHLLMDDO..',
      '..ODDMLLBMDDDO..',
      '..ODDDMMMDMDO...',
      '...ODDDDDDDO....',
      '....OODDDDO.....',
      '.....OOOOO......',
      '................',
    ],
  },
  sand_fang_shard: {
    // 鋸歯エッジを持つ象牙色の穿孔大牙
    palette: {
      O: '#140d09',
      D: '#6e5c44',
      M: '#9e8868',
      B: '#c9b490',
      L: '#ebd9b5',
      H: '#fff4da',
      R: '#8a3c24',
    },
    rows: [
      '..........OO....',
      '.........OHWO...',
      '........OHLWO...',
      '.......OOHLBO...',
      '......OHLLBMO...',
      '.....OOHLBBMO...',
      '....OHLLBMMDO...',
      '....OHLBBMMDO...',
      '...OHLBBMMODO...',
      '..OOHLBBMMDDRO..',
      '..OHLLBMMDDRRO..',
      '.OOHLBBMMDDRRO..',
      '.OMBBMMMDDDRRO..',
      '..OMMDDDDRRRO...',
      '...OODDDRRRO....',
      '....OOOOOOO.....',
    ],
  },
  sand_scorched_core: {
    // ひび割れた甲殻から赤熱マグマが漏れる琥珀の砂核
    palette: {
      O: '#140906',
      C: '#42231a',
      R: '#8c1f0d',
      D: '#cc3a14',
      M: '#fe6521',
      L: '#fea42b',
      A: '#ffe073',
      W: '#fff8d4',
    },
    rows: [
      '.....OOOOOO.....',
      '...OOMCCCCMOO...',
      '..OCCLOMMLLCCO..',
      '.OCCMAOMMAAWCCO.',
      '.OCMOAMWWAMODCO.',
      'OCLOMAAWWAOMLDCO',
      'OCMLOMAAAAOMLDCO',
      'OCMMOMLLMMOMMCCO',
      'OCCOOMMAWWMOOCCO',
      'OCCDRMMAAWMMDCCO',
      '.OCDDRMMMMDDCCO.',
      '.OCCDDRRRDDCCCO.',
      '..OCCCCRRCCCCO..',
      '...OCCCCCCCCO...',
      '....OOOOOOOO....',
      '................',
    ],
  },

  // ===== エルダ・コア（霊花） =====
  elder_petal_shard: {
    // 金縁と葉脈を持つ尖った深緑の花弁殻
    palette: {
      O: '#071410',
      D: '#133d2c',
      M: '#1e6346',
      B: '#329668',
      L: '#5ed196',
      G: '#c9a336',
      H: '#fff08c',
    },
    rows: [
      '.......OO.......',
      '......OGHO......',
      '.....OGLBGO.....',
      '....OGLBMGGO....',
      '...OGLBHLBMGO...',
      '..OGLBMMHBMGGO..',
      '..OGBBMMHBBMGO..',
      '.OGBMMMHBBMMBGO.',
      '.OGBMMMHBBMMBGO.',
      '.OGMBBMHMBBMDGO.',
      '..OGDMMHMMMDGO..',
      '..OOGDMMHMDDGO..',
      '...OOGDMMDDGO...',
      '....OOGDDGGO....',
      '.....OOGGGO.....',
      '......OOOO......',
    ],
  },
  elder_gold_vein: {
    // 淡い魔光を宿した黄金の葉脈リーフ
    palette: {
      O: '#171104',
      D: '#705113',
      M: '#a87d21',
      B: '#dbb039',
      L: '#f7d863',
      H: '#fff6b0',
      W: '#ffffff',
      G: '#3cf2a6',
    },
    rows: [
      '...........OO...',
      '.........OOHWO..',
      '.......OOHLLHO..',
      '......OBHLLHLO..',
      '....OOBLHLLBMO..',
      '...OBBHLHHLBDO..',
      '..OBMLLHLLBMDO..',
      '..OBLHLHWLBMO...',
      '.OBMLLHGHLBDO...',
      '.ODBMHGLHBMDO...',
      '..ODBLHBBMDO....',
      '...ODHBMDDDO....',
      '..OOHDDMMDO.....',
      '.OHO.OOOOO......',
      '.OO.............',
      '................',
    ],
  },
  elder_azure_core: {
    // 黄金の三日月萼に抱かれた蒼光の菱形結晶
    palette: {
      O: '#08121c',
      G: '#9e7a24',
      T: '#e6c24c',
      H: '#fff3a6',
      D: '#15548a',
      M: '#2296d6',
      C: '#52dcff',
      A: '#bdf5ff',
      W: '#ffffff',
    },
    rows: [
      '.......OO.......',
      '......OAAO......',
      '.....OCWWAO.....',
      '....OMCAWAAO....',
      '...ODMCAAWCCO...',
      '..ODMMCAACCMDO..',
      '.OHTDMMCCMMDTHO.',
      '.OGTDMMMMMMDTGO.',
      '.OGTHDDMMMDHTGO.',
      '..OGTHDDDDHTGO..',
      '..OOGTHTTHGTGO..',
      '...OOGTTTGGGO...',
      '....OOGGGGOO....',
      '.....OOMMOO.....',
      '......OAAO......',
      '.......OO.......',
    ],
  },

  // ===== ダークアシュラ（修羅） =====
  ashura_obsidian_shard: {
    // 黄金の縁飾りと紅紋を持つ漆黒の武者甲冑片
    palette: {
      O: '#06060a',
      D: '#141320',
      M: '#262338',
      B: '#3f3a59',
      L: '#635d85',
      G: '#a87c24',
      T: '#e8b648',
      H: '#fff09c',
      R: '#ff245b',
    },
    rows: [
      '......OOOO......',
      '....OOGTTHOO....',
      '...OGTMMBLTGO...',
      '..OGTMBBLBMTGO..',
      '.OOTMBBRRBMMTOO.',
      '.OOMBBMRRBMDDDO.',
      'OGBMMBBRRBMDDGHO',
      'OGTMMBMMBMMMDTGO',
      '.OGDMMBMMMMDDGO.',
      '.OODDMDDMDDMDDO.',
      '..OODDDMMDDDOO..',
      '..OGGDDDDDDGGO..',
      '...OTGGDDGGTO...',
      '....OOGTTGOO....',
      '.....OOOOOO.....',
      '................',
    ],
  },
  ashura_violet_spark: {
    // 鋭く分岐して閃く紫電の雷糸束
    palette: {
      O: '#0e0617',
      D: '#4a147d',
      M: '#8a2be2',
      B: '#be5eff',
      L: '#e1a8ff',
      W: '#fff0ff',
    },
    rows: [
      '........OO......',
      '.......OLLO.....',
      '......OBWLO..O..',
      '.....OBWBO..OLO.',
      '....OMWLO..OMBO.',
      '..OOBWWO..OBWLO.',
      '.OLWWWWWWWBWBO..',
      '.OODMWWWWLWLO...',
      '....OMWWBMMO....',
      '...OBWWBO..O....',
      '..ODWLBO..OLO...',
      '..OOMWLO.OMDO...',
      '...OMWLO..OO....',
      '...ODLO.........',
      '....OO..........',
      '................',
    ],
  },
  ashura_crimson_soul: {
    // 黒棘の光背輪に包まれた紅蓮に燃える修羅核
    palette: {
      O: '#090409',
      K: '#1b1424',
      G: '#b88628',
      T: '#f2ca58',
      D: '#660824',
      M: '#b50e3d',
      R: '#ff245b',
      L: '#ff759b',
      A: '#ffc4d5',
      W: '#ffffff',
    },
    rows: [
      'O......OO......O',
      '.KO...OTTO...OK.',
      '..KO.OKDDKO.OK..',
      '...OGKDMMPKGO...',
      '..OGKDMRRMDKGO..',
      '.OKGDMRLAWMDGKO.',
      '.OTDMRLAWWRMDTO.',
      'OOTDMRRAWWLMDTOO',
      '.OTDMRLAAARMDTO.',
      '.OKGDMRRRRMDGKO.',
      '..OGKDMMMMDKGO..',
      '...OGKDDDDKGO...',
      '..KO.OKDDKO.OK..',
      '.KO...OTTO...OK.',
      'O......OO......O',
      '................',
    ],
  },

  // ===== セラフィオン（双晶・機神） =====
  seraph_crystal_shard: {
    // 蒼白に透き通る双晶の鋭い結晶片
    palette: {
      O: '#090b12',
      D: '#1a68a8',
      M: '#2d9ee0',
      B: '#5ad8ff',
      L: '#b6f6ff',
      W: '#ffffff',
    },
    rows: [
      '.......OO.......',
      '......OLWO......',
      '.....OLBWO......',
      '....OLBBWMO.OO..',
      '...OBBBLWMOOBWO.',
      '..OOBBMWWMOOBLO.',
      '..ODBMBLWMOOBMO.',
      '..ODMMBLWMOOBDO.',
      '..ODMMBBMMOOBDO.',
      '...ODMBBMMOOBO..',
      '...ODMMBMOOBO...',
      '....ODMMOOBO....',
      '.....ODDDOO.....',
      '......OOOO......',
      '................',
      '................',
    ],
  },
  seraph_alloy_plate: {
    // 黄金の縁取りが残る濃紺の古代機神装甲片
    palette: {
      O: '#090b12',
      D: '#151929',
      M: '#232b45',
      B: '#3b486e',
      g: '#c98e26',
      G: '#e8b33d',
      Y: '#ffe066',
      C: '#4cd5ff',
      W: '#e8fbff',
    },
    rows: [
      '................',
      '...OOOOOOOOOO...',
      '..OGGYYYYYYGGO..',
      '.OGgMMMMMMMMgGO.',
      '.OGMBBBMMBBBMGO.',
      '.OGMBDMMCMDBMGO.',
      '.OGMMDMCWCMDMGO.',
      '.OGMMDMCCMDMMGO.',
      '.OGgDMMMMMMDgGO.',
      '..OGgDDDDDDgGO..',
      '...OGgGGGGgGO...',
      '....OGYYYYGO....',
      '.....OOOOOO.....',
      '................',
      '................',
      '................',
    ],
  },
  seraph_twin_core: {
    // 黄金の環に抱かれた双晶機神の蒼輝核
    palette: {
      O: '#090b12',
      D: '#151929',
      g: '#c98e26',
      G: '#e8b33d',
      Y: '#ffe066',
      K: '#1f8fd8',
      C: '#4cd5ff',
      L: '#b6f6ff',
      W: '#ffffff',
    },
    rows: [
      '......OOOO......',
      '....OOGYYGOO....',
      '...OGYDDDDYGO...',
      '..OGDDKCCKDDGO..',
      '.OGDDKCLLCKDDGO.',
      '.OYDKCLWWLCKDYO.',
      '.OYDKCLWWLCKDYO.',
      '.OGDDKCLLCKDDGO.',
      '.OGDDKCCCCKDDGO.',
      '..OGgDDKKDDgGO..',
      '...OgGYGGYGgO...',
      '....OOgGGgOO...',
      '......OOOO......',
      '................',
      '................',
      '................',
    ],
  },
};

// Merge consecutive horizontal pixels of the same color to emit compact, razor-sharp SVG rects.
function renderMergedRects(sprite: PixelSpriteDef) {
  const rects: ReactElement[] = [];
  for (let y = 0; y < sprite.rows.length; y++) {
    const row = sprite.rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') {
        x++;
        continue;
      }
      const fill = sprite.palette[ch];
      if (!fill) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < row.length && row[x + w] === ch) {
        w++;
      }
      rects.push(<rect key={`${y}-${x}`} x={x} y={y} width={w} height={1} fill={fill} />);
      x += w;
    }
  }
  return rects;
}

const PREBUILT_RECTS: Record<string, ReactElement[]> = {};
for (const [id, def] of Object.entries(MATERIAL_SPRITES)) {
  PREBUILT_RECTS[id] = renderMergedRects(def);
}

export const MaterialIcon = memo(function MaterialIcon({
  materialId,
  size = 20,
  className = '',
}: MaterialIconProps) {
  const rects = PREBUILT_RECTS[materialId];
  if (rects) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        className={`shrink-0 ${className}`}
        style={{ imageRendering: 'pixelated' }}
        aria-hidden="true"
      >
        {rects}
      </svg>
    );
  }

  // Fallback for any future un-sprited material ID
  const def = MATERIAL_MAP[materialId];
  const color = def?.color ?? '#64748b';
  const accent = def?.accentColor ?? '#cbd5e1';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className={`shrink-0 ${className}`}
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      <rect x="4" y="2" width="8" height="12" fill="#090b12" />
      <rect x="2" y="4" width="12" height="8" fill="#090b12" />
      <rect x="4" y="4" width="8" height="8" fill={color} />
      <rect x="6" y="6" width="4" height="4" fill={accent} />
    </svg>
  );
});
