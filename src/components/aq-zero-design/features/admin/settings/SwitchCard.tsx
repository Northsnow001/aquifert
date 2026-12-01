import { Switch } from '@/components/aq-zero-design/ui/switch';

interface SwitchCardProps {
  id: string;
  label: string;
  desc: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}

export function SwitchCard({ id, label, desc, checked, onChange }: SwitchCardProps) {
  return (
    <div className="flex items-start gap-4 rounded-tile border border-line p-4">
      <div className="flex-1">
        <label htmlFor={id} className="block text-sm font-bold">{label}</label>
        <p className="text-xs text-ink-muted">{desc}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
