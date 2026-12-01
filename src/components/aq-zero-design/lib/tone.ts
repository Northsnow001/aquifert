import type { BadgeTone } from '@/components/aq-zero-design/ui/badge';
import type { Tone } from '@/components/aq-zero-design/types';

/** Map a data tone to a Badge tone. */
export const badgeTone = (tone: Tone): BadgeTone => tone;
