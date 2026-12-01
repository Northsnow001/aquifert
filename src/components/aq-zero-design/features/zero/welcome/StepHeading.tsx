interface StepHeadingProps {
  step: number;
  title: string;
  sub: string;
  titleId: string;
}

export function StepHeading({ step, title, sub, titleId }: StepHeadingProps) {
  return (
    <div className="mb-6">
      <p className="text-eyebrow uppercase text-blue">Step {step} of 5</p>
      <h2 id={titleId} className="mt-1 text-2xl font-extrabold tracking-tight">{title}</h2>
      <p className="mt-1 text-[15px] text-ink-2">{sub}</p>
    </div>
  );
}
