import Link from 'next/link';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Input, Textarea } from '@/components/aq-zero-design/ui/input';
import { cn } from '@/components/aq-zero-design/lib/utils';
import { SettingRow, SettingsSection } from './SettingsSection';
import type { SettingsFormProps } from './SettingsTypes';
import { SwitchCard } from './SwitchCard';
import { WeChatMessage } from './WeChatMessage';
import { WelcomeQuestions } from './WelcomeQuestions';

/** Sections 5 to 8: firm offers, publishing controls, WeChat message, welcome questions. */
export function DeskSections({ value: v, set }: SettingsFormProps) {
  return (
    <>
      <SettingsSection id="offers" num={5} title="Firm offers" sub="Defaults the desk uses when replying to a request">
        <SettingRow label="Default minimum quantity (MT)" htmlFor="min" help="Used when a product has no minimum of its own.">
          <Input id="min" inputMode="numeric" value={v.defaultMinimum} onChange={(e) => set({ defaultMinimum: e.target.value })} placeholder="Not set" className={cn('max-w-[200px]', !v.defaultMinimum.trim() && 'border-orange')} />
        </SettingRow>
        <SettingRow label="Hours for a firm offer reply" htmlFor="hours" help="The desk’s reply deadline, and how long an offer stays valid.">
          <Input id="hours" inputMode="numeric" value={v.replyHours} onChange={(e) => set({ replyHours: e.target.value })} className="max-w-[120px]" />
        </SettingRow>
        <SettingRow label="Firm offer terms" htmlFor="terms" help="Attached to every firm offer. Empty terms mean offers go out without them.">
          <Textarea id="terms" value={v.terms} onChange={(e) => set({ terms: e.target.value })} placeholder="Payment, inspection, tolerance and any other terms every firm offer carries" className={cn(!v.terms.trim() && 'border-orange')} />
        </SettingRow>
      </SettingsSection>
      <SettingsSection id="publishing" num={6} title="Publishing controls" sub="How weeks open and who signs off">
        <div className="grid gap-3 md:grid-cols-2">
          <SwitchCard id="auto-open" label="Open the next price week automatically" desc="The next week opens on its own after this one is published." checked={v.autoOpen} onChange={(on) => set({ autoOpen: on })} />
          <SwitchCard id="two-admin" label="A second admin must approve before publish" desc="Publish waits for another admin to sign off." checked={v.secondApproval} onChange={(on) => set({ secondApproval: on })} />
        </div>
      </SettingsSection>
      <SettingsSection id="wechat" num={7} title="WeChat price request" sub="The message suppliers get each week. {reference} is filled in for each week.">
        <WeChatMessage value={v.message} onChange={(message) => set({ message })} />
      </SettingsSection>
      <SettingsSection id="onboarding" num={8} title="Welcome questions" sub="What new AQ Zero subscribers are asked in the welcome pop-up. Answers shape their dashboard."
        action={<Button asChild size="sm" variant="secondary"><Link href="/hub/aq-zero?welcome=1">Preview pop-up</Link></Button>}>
        <WelcomeQuestions questions={v.questions} onChange={(i, p) => set({ questions: v.questions.map((q, j) => (j === i ? { ...q, ...p } : q)) })} />
      </SettingsSection>
    </>
  );
}
