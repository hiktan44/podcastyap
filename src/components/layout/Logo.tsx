// PODCASTYAP logosu: VU metresi çubukları + kelime işareti. İmza öğesi; renkler globals.css'teki .vu-meter'da.

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-foreground ${className}`}>
      <span className="vu-meter" aria-hidden="true">
        <span /><span /><span /><span /><span />
      </span>
      <span>
        PODCAST<span className="text-primary">YAP</span>
      </span>
    </span>
  )
}
