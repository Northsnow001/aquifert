interface AquibotIconProps {
  className?: string
}

export function AquibotIcon({ className = 'h-5 w-5' }: AquibotIconProps) {
  return (
    <img
      src="/aq-analytics/icons/aquibot.png"
      width={140}
      height={160}
      className={`shrink-0 select-none object-contain ${className}`}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  )
}
