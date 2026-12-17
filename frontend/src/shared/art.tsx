/** Brand art as inline SVG (crisp at any size), drawn from design/customer/amperi-design.png. */

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <g className="fill-none stroke-primary-600" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
        <path d="M44 88H22q-10 0-10-10V38l33-25" />
        <path d="M56 13l32 25v40q0 10-10 10H60" />
      </g>
      <g className="fill-primary-600">
        <path d="M51 8.5 41.6 6.8 50 18z" />
        <path d="M51 88l8-7.5v15z" />
      </g>
      <path className="fill-bolt" d="M56 28 35 57h14l-4 19 21-30H52z" />
    </svg>
  )
}

const FRONT_VENTS = [24, 29, 34, 39]
const SIDE_VENTS = [148, 154]

export function GeneratorArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 112" className={className} aria-hidden="true">
      <ellipse cx="90" cy="104" rx="80" ry="5" className="fill-ink/10" />
      <rect x="12" y="90" width="152" height="9" rx="2" className="fill-ink/85" />
      <g className="stroke-ink/15" strokeWidth="1">
        <path d="M16 22 38 12h124l-22 10z" className="fill-line" />
        <path d="M140 22 162 12v70l-22 10z" className="fill-page" />
        <rect x="16" y="22" width="124" height="70" rx="3" className="fill-card" />
        <rect x="52" y="30" width="38" height="54" rx="2" className="fill-none" />
        <rect x="95" y="30" width="38" height="54" rx="2" className="fill-none" />
      </g>
      <path d="M18 84h120v6H18zM141 84l20-9v6l-20 9z" className="fill-ink/15" />
      <path d="M22 99h20v4H22zM120 99h20v4h-20z" className="fill-ink/75" />
      <path d="M62 5h3V2h12v3H62z" className="fill-ink/75" />
      <path d="M26 69h16l-2 10H24z" className="fill-primary-50 stroke-primary/35" />
      <path d="M32 70h4l-2 3h2l-5 5 1-4h-2z" className="fill-primary" />
      <path d="M68 45h7l-4 7h5L66 65l2-10h-5z" className="fill-bolt" />
      <path d="M54 37v7m0 25v7m77-39v7m0 25v7" className="stroke-ink/40" strokeWidth="2" />
      <rect x="60" y="5" width="7" height="10" rx="1.5" className="fill-ink/60" />
      {FRONT_VENTS.map((x) => <rect key={x} x={x} y="30" width="2.4" height="54" rx="1" className="fill-ink/20" />)}
      {SIDE_VENTS.map((x) => <path key={x} d={`M${x} ${26 - (x - 148) / 3}v52`} className="stroke-ink/20" strokeWidth="2.4" strokeLinecap="round" />)}
      <rect x="103" y="38" width="20" height="13" rx="1.5" className="fill-ink/80" />
      <circle cx="108" cy="44.5" r="2" className="fill-bolt" />
      <circle cx="116" cy="44.5" r="2" className="fill-primary-50" />
      <rect x="84" y="54" width="2.5" height="9" rx="1" className="fill-ink/40" />
      <rect x="98" y="54" width="2.5" height="9" rx="1" className="fill-ink/40" />
    </svg>
  )
}
