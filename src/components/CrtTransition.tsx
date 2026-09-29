import '../crt.css'

export function CrtTransition() {
  return (
    <div className="crt-transition" aria-hidden="true">
      <div className="crt-beam" />
      <div className="crt-noise" />
      <div className="crt-scan" />
    </div>
  )
}
