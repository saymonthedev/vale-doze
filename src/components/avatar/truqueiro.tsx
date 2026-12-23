import {
  BACKGROUNDS,
  CLOTH_COLORS,
  HAIR_COLORS,
  SKIN_TONES,
  type Avatar,
} from '@/lib/avatar/options'

// Retrato em traço de carta de baralho: contorno de tinta grosso e cor chapada, para
// continuar legível do tamanho de uma ficha pequena até a carta inteira.

const INK = '#16201B'
const PAPER = '#FBF7EC'
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const thin = { ...line, strokeWidth: 2 } as const
const stroke = { ...line, fill: 'none' } as const

type Cloth = { base: string; dark: string }

function Shirt({ kind, color, id }: { kind: string; color: Cloth; id: string }) {
  const torso = 'M14 124 C14 106 28 98 45 95 C49 103 71 103 75 95 C92 98 106 106 106 124 Z'
  switch (kind) {
    case 'xadrez':
      return (
        <>
          <clipPath id={`${id}-t`}>
            <path d={torso} />
          </clipPath>
          <path d={torso} fill={color.base} />
          <g clipPath={`url(#${id}-t)`} stroke={color.dark} strokeWidth="5" opacity=".85">
            <path d="M26 92V124M42 92V124M78 92V124M94 92V124M8 106H112M8 119H112" />
          </g>
          <path d={torso} {...stroke} />
          <path d="M45 95 L52 108 L60 101 L68 108 L75 95" fill={color.base} {...line} />
          <path d="M60 102V122" {...thin} />
        </>
      )
    case 'time':
      return (
        <>
          <clipPath id={`${id}-t`}>
            <path d={torso} />
          </clipPath>
          <path d={torso} fill={PAPER} />
          <g clipPath={`url(#${id}-t)`} fill={color.base}>
            <path d="M16 90h12v34H16zM40 90h12v34H40zM68 90h12v34H68zM92 90h12v34H92z" />
          </g>
          <path d={torso} {...stroke} />
          <path d="M45 95 C49 103 71 103 75 95" {...stroke} stroke={color.dark} strokeWidth="6" />
          <path d="M43 96 C48 107 72 107 77 96" {...stroke} strokeWidth="2.5" />
        </>
      )
    case 'regata':
      return (
        <path
          d="M30 124 C31 112 34 104 40 97 L47 95 C48 110 72 110 73 95 L80 97 C86 104 89 112 90 124 Z"
          fill={color.base}
          {...line}
        />
      )
    case 'florida':
      return (
        <>
          <path d={torso} fill={color.base} {...line} />
          {[
            [30, 112],
            [92, 109],
            [76, 119],
            [46, 118],
          ].map(([x, y]) => (
            <g key={`${x}-${y}`} fill={PAPER} transform={`translate(${x} ${y})`}>
              <circle cx="0" cy="-3.6" r="2.9" />
              <circle cx="3.4" cy="-1.1" r="2.9" />
              <circle cx="2.1" cy="2.9" r="2.9" />
              <circle cx="-2.1" cy="2.9" r="2.9" />
              <circle cx="-3.4" cy="-1.1" r="2.9" />
              <circle r="1.8" fill={color.dark} />
            </g>
          ))}
          <path d="M45 95 L50 109 L60 102 L70 109 L75 95" fill={color.base} {...line} />
        </>
      )
    case 'colete':
      return (
        <>
          <path d={torso} fill={PAPER} {...line} />
          <path d="M31 124 V101 L45 95 L60 116 L75 95 L89 101 V124 Z" fill={color.base} {...line} />
          <path d="M45 95 L54 106 L60 101 L66 106 L75 95" fill={PAPER} {...line} />
          <path d="M60 102 L50 97.5 V108 L60 103.5 L70 108 V97.5 Z" fill={INK} {...thin} />
        </>
      )
    default:
      return (
        <>
          <path d={torso} fill={color.base} {...line} />
          <path d="M43 97 C48 108 72 108 77 97" {...stroke} strokeWidth="2.5" />
        </>
      )
  }
}

function HairBack({ kind, color }: { kind: string; color: string }) {
  switch (kind) {
    case 'black':
      return <circle cx="60" cy="45" r="35" fill={color} {...line} />
    case 'cacheado':
      return (
        <path
          d="M34 74 C25 72 23 62 29 57 C22 51 25 40 34 39 C32 28 43 21 51 25 C55 17 68 17 71 25 C80 21 90 28 87 39 C96 41 98 51 91 57 C97 62 95 72 86 74 Z"
          fill={color}
          {...line}
        />
      )
    case 'comprido':
      return (
        <path
          d="M60 20 C38 20 30 34 30 54 C30 74 28 88 22 100 C32 106 44 104 48 98 L72 98 C76 104 88 106 98 100 C92 88 90 74 90 54 C90 34 82 20 60 20 Z"
          fill={color}
          {...line}
        />
      )
    case 'chanel':
      return (
        <path
          d="M60 20 C38 20 31 35 31 54 V82 C38 87 46 86 49 82 H71 C74 86 82 87 89 82 V54 C89 35 82 20 60 20 Z"
          fill={color}
          {...line}
        />
      )
    case 'coque':
      return <circle cx="60" cy="16" r="11" fill={color} {...line} />
    case 'trancas':
      return (
        <g fill={color} {...line}>
          {[70, 82, 94, 105].map((y, index) => (
            <g key={y}>
              <ellipse cx={33 - index * 1.4} cy={y} rx={7.4 - index * 0.5} ry="7" />
              <ellipse cx={87 + index * 1.4} cy={y} rx={7.4 - index * 0.5} ry="7" />
            </g>
          ))}
        </g>
      )
    default:
      return null
  }
}

function HairFront({ kind, color, covered }: { kind: string; color: string; covered: boolean }) {
  // Com chapéu, só aparecem as laterais.
  if (covered) {
    if (kind === 'careca') return null
    return (
      <g fill={color} {...line}>
        <path d="M37.5 42 L43.5 42 L42.5 58 C40 59 38.5 58 37.5 55 Z" />
        <path d="M82.5 42 L76.5 42 L77.5 58 C80 59 81.5 58 82.5 55 Z" />
      </g>
    )
  }
  switch (kind) {
    case 'topete':
      return (
        <path
          d="M37.5 54 C33 40 34 30 41 26 C40 15 57 8 70 12 C82 13 90 24 84 35 C85 42 84 49 82.5 54 C81 47 79 43 76 40 C64 44 48 42 43 38 C41 43 38.5 48 37.5 54 Z"
          fill={color}
          {...line}
        />
      )
    case 'black':
    case 'cacheado':
      return (
        <path
          d="M37.5 53 C38 40 43 35 48 37 C52 33 56 36 60 34 C64 36 68 33 72 37 C77 35 82 40 82.5 53 C86 38 78 24 60 24 C42 24 34 38 37.5 53 Z"
          fill={color}
        />
      )
    case 'comprido':
      return (
        <path
          d="M37.5 58 C36 38 44 25 60 25 C76 25 84 38 82.5 58 C81 48 76 39 62 32 C54 41 42 45 37.5 58 Z"
          fill={color}
          {...line}
        />
      )
    case 'chanel':
      return (
        <path
          d="M37.5 60 C34 38 43 24 60 24 C77 24 86 38 82.5 60 C82 52 81 47 80 44 H40 C39 47 38 52 37.5 60 Z"
          fill={color}
          {...line}
        />
      )
    case 'coque':
    case 'trancas':
      return (
        <path
          d="M37.5 54 C36 36 45 25 60 25 C75 25 84 36 82.5 54 C80 44 72 38 60 37 C48 38 40 44 37.5 54 Z"
          fill={color}
          {...line}
        />
      )
    case 'entradas':
      return (
        <g fill={color} {...line}>
          <path d="M37.5 56 C34 46 36 36 42 32 C44 38 42 46 41 56 Z" />
          <path d="M82.5 56 C86 46 84 36 78 32 C76 38 78 46 79 56 Z" />
          <path d="M53 28 C56 33 64 33 68 27" fill="none" strokeWidth="2" />
        </g>
      )
    case 'careca':
      return <path d="M48 36 C51 32 55 30.5 59 30.5" {...stroke} stroke="#fff" strokeWidth="3" opacity=".7" />
    default:
      return (
        <path
          d="M37.5 54 C33 36 43 21 61 21 C79 21 88 36 82.5 54 C82 46 79 41 74 38 C65 42 55 39 49 36 C44 40 39 46 37.5 54 Z"
          fill={color}
          {...line}
        />
      )
  }
}

function Eyes({ sign }: { sign: string }) {
  const dot = (x: number) => <circle cx={x} cy="58" r="3.1" fill={INK} />
  const closed = (x: number) => <path d={`M${x - 5.5} 59 Q${x} 54 ${x + 5.5} 59`} {...stroke} strokeWidth="3" />
  switch (sign) {
    case 'piscada':
      return (
        <>
          {dot(50)}
          <path d="M64.5 56.5 Q70 61.5 75.5 57" {...stroke} />
          <path d="M44.5 49 Q50 45.5 55 48.5M65 49.5 Q70 48 75 51" {...stroke} />
        </>
      )
    case 'sobrancelha':
      return (
        <>
          {dot(50)}
          {dot(70)}
          <path d="M44.5 51 H55.5M64 45.5 Q70 39.5 76.5 45" {...stroke} />
        </>
      )
    case 'blefe':
      return (
        <>
          {[50, 70].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="58" rx="6.2" ry="5.2" fill="#fff" {...thin} />
              <circle cx={x + 3} cy="58.4" r="2.7" fill={INK} />
            </g>
          ))}
          <path d="M44 48.5 L55 50M65 50 L76 48.5" {...stroke} />
          <path d="M87 44 C84 49 84.5 52 87.4 52 C90.3 52 90.6 48.6 87 44 Z" fill="#8EC5E8" {...thin} strokeWidth="1.6" />
        </>
      )
    case 'risada':
      return (
        <>
          {closed(50)}
          {closed(70)}
          <path d="M45 48.5 Q50 45.5 55 48M65 48 Q70 45.5 75 48.5" {...stroke} />
        </>
      )
    case 'bravo':
      return (
        <>
          {dot(50)}
          {dot(70)}
          <path d="M43.5 47.5 L55.5 53M76.5 47.5 L64.5 53" {...stroke} strokeWidth="3.6" />
        </>
      )
    default:
      return (
        <>
          {dot(50)}
          {dot(70)}
          <path d="M45 50.5 Q50 47.5 55 50M65 50 Q70 47.5 75 50.5" {...stroke} />
        </>
      )
  }
}

function Mouth({ sign, shade }: { sign: string; shade: string }) {
  switch (sign) {
    case 'piscada':
      return <path d="M50 75.5 Q60 83 70.5 74" {...stroke} />
    case 'sobrancelha':
      return <path d="M52 78 Q62 79.5 69 73.5" {...stroke} />
    case 'lingua':
      return (
        <>
          <path d="M61 77.5 C61 88 73 88 72.5 76.5 Z" fill="#E86A6A" {...line} strokeWidth="2.4" />
          <path d="M49 76 Q60 81 72.5 75.5" {...stroke} />
        </>
      )
    case 'bochecha':
      return (
        <>
          <circle cx="78" cy="73" r="9" fill={shade} stroke={INK} strokeWidth="2.4" />
          <path d="M73 66 C68.5 69 68.5 77 73 80" fill="none" stroke={shade} strokeWidth="4" />
          <path d="M53 78 Q58.5 75.5 64 78" {...stroke} />
        </>
      )
    case 'beijo':
      return (
        <>
          <path d="M55 77 C54.5 73.5 58.5 72.5 60.5 74.5 C62.5 72.5 66.5 73.5 66 77 C65 81.5 56 81.5 55 77 Z" fill="#D8382B" {...line} strokeWidth="2.4" />
          <path d="M56.5 77 H64.5" {...thin} strokeWidth="1.8" />
        </>
      )
    case 'blefe':
      return <path d="M50 78 Q53.5 75 57 78 T64 78 T71 77" {...stroke} />
    case 'risada':
      return (
        <>
          <path d="M47.5 73 H72.5 C72.5 87 47.5 87 47.5 73 Z" fill="#7A1F1A" {...line} />
          <path d="M49.5 74.5 H70.5 V77.5 H49.5 Z" fill="#fff" />
        </>
      )
    case 'bravo':
      return <path d="M51 80 Q60 73.5 69 80" {...stroke} />
    default:
      return <path d="M51 76.5 Q60 81.5 69 76.5" {...stroke} />
  }
}

function Beard({ kind, color }: { kind: string; color: string }) {
  const mustache = (
    <path
      d="M46.5 74.5 C49 68.5 56 67 60 70.5 C64 67 71 68.5 73.5 74.5 C68.5 77 63.5 76.5 60 73.5 C56.5 76.5 51.5 77 46.5 74.5 Z"
      fill={color}
      {...line}
      strokeWidth="2.2"
    />
  )
  switch (kind) {
    case 'bigode':
      return mustache
    case 'bigodao':
      return (
        <path
          d="M37 67 C36 76 45 80 52 76.5 C56 75 58.5 74 60 73 C61.5 74 64 75 68 76.5 C75 80 84 76 83 67 C80 71.5 76 71 72 68.5 C68 66 63 66.5 60 70 C57 66.5 52 66 48 68.5 C44 71 40 71.5 37 67 Z"
          fill={color}
          {...line}
          strokeWidth="2.2"
        />
      )
    case 'cavanhaque':
      return (
        <>
          <path d="M53 83.5 C55 82 65 82 67 83.5 C68 92 64 96 60 96 C56 96 52 92 53 83.5 Z" fill={color} {...line} strokeWidth="2.2" />
          {mustache}
        </>
      )
    case 'cheia':
      return (
        <path
          fillRule="evenodd"
          d="M37.5 58 C41 66 45 69 50 69 C54 66.5 58 67.5 60 70 C62 67.5 66 66.5 70 69 C75 69 79 66 82.5 58 C85 76 80 97 60 97 C40 97 35 76 37.5 58 Z M49 76.5 C52 84 68 84 71 76.5 C66 74.5 63 74.5 60 73.8 C57 74.5 54 74.5 49 76.5 Z"
          fill={color}
          {...line}
          strokeWidth="2.6"
        />
      )
    default:
      return null
  }
}

function Glasses({ kind }: { kind: string }) {
  switch (kind) {
    case 'escuros':
      return (
        <g>
          <path d="M39 53.5 H58 C58 63 55 67 48.5 67 C42 67 39 62 39 53.5 Z" fill={INK} {...line} />
          <path d="M62 53.5 H81 C81 62 78 67 71.5 67 C65 67 62 63 62 53.5 Z" fill={INK} {...line} />
          <path d="M57 55 H63" {...stroke} />
          <path d="M44 57 L49 57M67 57 L72 57" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".75" />
        </g>
      )
    case 'aviador':
      return (
        <g>
          <path d="M39.5 53 H57 C58.5 62 54 68 48.5 68 C42 68 38.5 62 39.5 53 Z" fill="#D98A2B" fillOpacity=".88" {...line} strokeWidth="2.6" />
          <path d="M63 53 H80.5 C81.5 62 78 68 71.5 68 C66 68 61.5 62 63 53 Z" fill="#D98A2B" fillOpacity=".88" {...line} strokeWidth="2.6" />
          <path d="M50 51.5 H70" {...stroke} strokeWidth="2.6" />
        </g>
      )
    case 'redondo':
      return (
        <g>
          <circle cx="49" cy="58.5" r="9" fill="#fff" fillOpacity=".28" {...line} strokeWidth="2.6" />
          <circle cx="71" cy="58.5" r="9" fill="#fff" fillOpacity=".28" {...line} strokeWidth="2.6" />
          <path d="M58 57 Q60 55 62 57" {...stroke} strokeWidth="2.6" />
        </g>
      )
    case 'quadrado':
      return (
        <g>
          <rect x="39.5" y="51.5" width="18" height="13.5" rx="3.5" fill="#fff" fillOpacity=".28" {...line} />
          <rect x="62.5" y="51.5" width="18" height="13.5" rx="3.5" fill="#fff" fillOpacity=".28" {...line} />
          <path d="M57.5 56 H62.5" {...stroke} />
        </g>
      )
    default:
      return null
  }
}

function Hat({ kind, color }: { kind: string; color: Cloth }) {
  switch (kind) {
    case 'palha':
      return (
        <g>
          <path d="M39 38 C39 18 47 11 60 11 C73 11 81 18 81 38 Z" fill="#EBC56B" {...line} />
          <path d="M47 17 L73 34M60 11.5 L79 24M73 17 L47 34M60 11.5 L41 24" stroke="#C99A3C" strokeWidth="1.8" />
          <path d="M38.8 31 C50 34.5 70 34.5 81.2 31 V39 H38.8 Z" fill={color.base} {...line} strokeWidth="2.6" />
          <path d="M11 41 C22 33 40 36.5 60 36.5 C80 36.5 98 33 109 41 C100 48.5 80 47.5 60 47.5 C40 47.5 20 48.5 11 41 Z" fill="#EBC56B" {...line} />
          <path d="M21 41.5 C38 39.5 82 39.5 99 41.5" stroke="#C99A3C" strokeWidth="1.8" fill="none" />
        </g>
      )
    case 'boiadeiro':
      return (
        <g>
          <path d="M37 38 C37 24 39 13 46 11 C52 9.5 55 16 60 16 C65 16 68 9.5 74 11 C81 13 83 24 83 38 Z" fill={color.base} {...line} />
          <path d="M37 32 C50 36 70 36 83 32 V39 H37 Z" fill={color.dark} {...line} strokeWidth="2.6" />
          <path d="M8 31 C17 42 38 37 60 37 C82 37 103 42 112 31 C113 42 98 50 60 48 C22 50 7 42 8 31 Z" fill={color.base} {...line} />
        </g>
      )
    case 'bone':
      return (
        <g>
          <path d="M36.5 45 C34 26 44 16 60 16 C76 16 86 26 83.5 45 Z" fill={color.base} {...line} />
          <path d="M60 16 V38M47 19.5 C43 26 41.5 34 42 42M73 19.5 C77 26 78.5 34 78 42" {...stroke} stroke={color.dark} strokeWidth="2.2" />
          <circle cx="60" cy="16" r="2.8" fill={color.dark} />
          <path d="M35 45 C42 37 78 37 85 45 C93 49 91 55 85 52.5 C76 47 44 47 35 52.5 C29 55 27 49 35 45 Z" fill={color.dark} {...line} />
        </g>
      )
    case 'boina':
      return (
        <g>
          <path d="M33 43 C24 30 38 16 62 15 C86 14 99 27 91 38 C88 43 80 43.5 72 42.5 C58 40.5 46 41 33 43 Z" fill={color.base} {...line} />
          <path d="M36 43 C50 38 72 38 86 42.5 C84 48 78 48 72 47 C60 45 48 45.5 41 48.5 C37 50 34 47 36 43 Z" fill={color.dark} {...line} />
          <path d="M46 23 C54 19 66 18 74 20" {...stroke} stroke={color.dark} strokeWidth="2.4" />
        </g>
      )
    case 'lenco':
      return (
        <g>
          <path d="M85 41 C93 38 100 42 103 49 C96 50 90 49 86 46 C90 52 91 58 88 64 C83 60 81 53 82 45 Z" fill={color.dark} {...line} />
          <path d="M36.5 47 C34 31 44 22 60 22 C76 22 86 31 83.5 47 C70 39 50 39 36.5 47 Z" fill={color.base} {...line} />
          <g fill={PAPER}>
            <circle cx="47" cy="34" r="2.6" />
            <circle cx="60" cy="29" r="2.6" />
            <circle cx="73" cy="34" r="2.6" />
            <circle cx="54" cy="37.5" r="1.8" />
            <circle cx="67" cy="37.5" r="1.8" />
          </g>
        </g>
      )
    case 'viseira':
      return (
        <g>
          <path d="M37 38 H83 V46 H37 Z" fill={INK} {...line} />
          <path d="M34 45 C44 41 76 41 86 45 C97 54 90 60 60 56 C30 60 23 54 34 45 Z" fill={color.base} fillOpacity=".88" {...line} />
          <path d="M42 49 C52 47 62 46.5 70 47" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".55" fill="none" />
        </g>
      )
    case 'gorro':
      return (
        <g>
          <circle cx="60" cy="11" r="7" fill={PAPER} {...line} />
          <path d="M37.5 41 C36 24 44 15 60 15 C76 15 84 24 82.5 41 Z" fill={color.base} {...line} />
          <path d="M50 17.5 V36M60 15.5 V36M70 17.5 V36" stroke={color.dark} strokeWidth="2.4" />
          <rect x="34.5" y="36" width="51" height="11.5" rx="5.5" fill={color.dark} {...line} />
        </g>
      )
    case 'coroa':
      return (
        <g>
          <path d="M37.5 43 L33.5 17 L47 28 L60 10 L73 28 L86.5 17 L82.5 43 C70 39.5 50 39.5 37.5 43 Z" fill="#F2C230" {...line} />
          <path d="M39 37 C52 33.5 68 33.5 81 37" {...stroke} stroke="#C99712" strokeWidth="2.2" />
          <circle cx="33.5" cy="16" r="3.4" fill={color.base} {...thin} />
          <circle cx="60" cy="9.5" r="3.4" fill={color.base} {...thin} />
          <circle cx="86.5" cy="16" r="3.4" fill={color.base} {...thin} />
        </g>
      )
    default:
      return null
  }
}

function Extra({ kind }: { kind: string }) {
  switch (kind) {
    case 'palito':
      return (
        <g>
          <path d="M67 77.5 L89 84.5" stroke={INK} strokeWidth="5.4" strokeLinecap="round" />
          <path d="M67 77.5 L89 84.5" stroke="#F0D9A0" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )
    case 'arruda':
      return (
        <g {...line} strokeWidth="2">
          <path d="M36 66 C31 58 28 50 27 40" fill="none" />
          <g fill="#7DB35A">
            <ellipse cx="27" cy="36" rx="3.8" ry="5.4" />
            <ellipse cx="20.5" cy="43" rx="3.6" ry="5.2" transform="rotate(-48 20.5 43)" />
            <ellipse cx="34" cy="44" rx="3.6" ry="5.2" transform="rotate(48 34 44)" />
            <ellipse cx="23.5" cy="53" rx="3.6" ry="5.2" transform="rotate(-56 23.5 53)" />
          </g>
        </g>
      )
    case 'carta':
      return (
        <g transform="rotate(14 86 40)">
          <rect x="79" y="22" width="19" height="27" rx="3" fill={PAPER} {...line} strokeWidth="2.4" />
          <path d="M88.5 42 C82 37 82 31 85.8 31 C87.4 31 88.5 32.6 88.5 33.6 C88.5 32.6 89.6 31 91.2 31 C95 31 95 37 88.5 42 Z" fill="#D8382B" />
        </g>
      )
    case 'brinco':
      return <circle cx="37" cy="70.5" r="4.2" fill="none" stroke="#F2C230" strokeWidth="2.8" />
    case 'corrente':
      return (
        <g>
          <path d="M44 98 C48 113 72 113 76 98" {...stroke} strokeWidth="5.4" />
          <path d="M44 98 C48 113 72 113 76 98" fill="none" stroke="#F2C230" strokeWidth="2.6" strokeDasharray="3.4 1.6" />
          <circle cx="60" cy="112" r="4.4" fill="#F2C230" {...thin} />
        </g>
      )
    default:
      return null
  }
}

const HEAD = 'M37.5 52 C37.5 34 46 25 60 25 C74 25 82.5 34 82.5 52 V63 C82.5 79 73 89 60 89 C47 89 37.5 79 37.5 63 Z'

export function Truqueiro({
  avatar,
  id,
  background = true,
  className,
}: {
  avatar: Avatar
  /** Prefixo dos recortes internos. Precisa ser único na página para o mesmo avatar. */
  id: string
  background?: boolean
  className?: string
}) {
  const skin = SKIN_TONES[avatar.pele as keyof typeof SKIN_TONES] ?? SKIN_TONES.morena
  const hair = HAIR_COLORS[avatar.corcabelo as keyof typeof HAIR_COLORS] ?? HAIR_COLORS.preto
  const shirt = CLOTH_COLORS[avatar.corcamisa as keyof typeof CLOTH_COLORS] ?? CLOTH_COLORS.vermelho
  const hat = CLOTH_COLORS[avatar.corchapeu as keyof typeof CLOTH_COLORS] ?? CLOTH_COLORS.vermelho
  const covered = avatar.chapeu !== 'nenhum'
  // Coque e topete não cabem embaixo do chapéu.
  const backKind = covered && avatar.cabelo === 'coque' ? 'nenhum' : avatar.cabelo

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false">
      {background && (
        <rect width="120" height="120" fill={BACKGROUNDS[avatar.fundo as keyof typeof BACKGROUNDS] ?? BACKGROUNDS.feltro} />
      )}
      <clipPath id={`${id}-h`}>
        <path d={HEAD} />
      </clipPath>
      <HairBack kind={backKind} color={hair} />
      {/* Ombros à mostra na regata */}
      {avatar.camisa === 'regata' && (
        <path d="M14 124 C14 106 28 98 45 95 H75 C92 98 106 106 106 124 Z" fill={skin.base} {...line} />
      )}
      <path d="M49.5 80 V97 C52 104 68 104 70.5 97 V80 Z" fill={skin.shade} {...line} />
      <Shirt kind={avatar.camisa} color={shirt} id={id} />
      <circle cx="37" cy="61" r="6" fill={skin.base} {...line} />
      <circle cx="83" cy="61" r="6" fill={skin.base} {...line} />
      <path d={HEAD} fill={skin.base} />
      <g clipPath={`url(#${id}-h)`}>
        <path d="M66 24 C80 44 82 74 60 90 H90 V24 Z" fill={skin.shade} opacity=".38" />
        {avatar.barba === 'rala' && (
          <path d="M34 62 C44 72 50 69 60 70 C70 69 76 72 86 62 V92 H34 Z" fill={hair} opacity=".3" />
        )}
        {covered && <path d="M34 24 H86 V51 C70 46 50 46 34 51 Z" fill={INK} opacity=".16" />}
      </g>
      <path d={HEAD} {...stroke} />
      <path d="M59.5 60 C58.5 64 56 66.5 57 68 C58 69 61 69 62.5 68.4" {...stroke} strokeWidth="2.4" />
      <Mouth sign={avatar.sinal} shade={skin.base} />
      <Beard kind={avatar.barba} color={hair} />
      <Eyes sign={avatar.sinal} />
      <HairFront kind={avatar.cabelo} color={hair} covered={covered} />
      {avatar.extra === 'arruda' && <Extra kind="arruda" />}
      <Glasses kind={avatar.oculos} />
      {avatar.extra === 'carta' && <Extra kind="carta" />}
      <Hat kind={avatar.chapeu} color={hat} />
      {!['arruda', 'carta'].includes(avatar.extra) && <Extra kind={avatar.extra} />}
    </svg>
  )
}
