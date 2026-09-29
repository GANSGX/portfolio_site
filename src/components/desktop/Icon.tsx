export function Icon({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <img
      className="win-icon"
      src={`/icons/${name}.${['showcase', 'profile', 'skills'].includes(name) ? 'svg' : 'ico'}`}
      width={size}
      height={size}
      alt=""
      draggable={false}
    />
  )
}
