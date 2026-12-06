import type { ReactNode } from 'react'
import { DataPanel } from './DataPanel'

interface ChartPanelProps {
  title: string
  description?: string
  children: ReactNode
  query?: { isLoading?: boolean; isError?: boolean; error?: Error | null; refetch?: () => void }
  isEmpty?: boolean
  emptyMessage?: string
  actions?: ReactNode
  className?: string
  height?: number
}

export function ChartPanel({ height = 280, contentClassName, ...props }: ChartPanelProps & { contentClassName?: string }) {
  return <DataPanel {...props} contentClassName={contentClassName ?? `relative w-full`}>
    <div className="relative w-full" style={{ height }}>{props.children}</div>
  </DataPanel>
}
