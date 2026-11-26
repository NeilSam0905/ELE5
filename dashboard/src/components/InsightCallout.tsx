import type { ReactNode } from 'react';

export default function InsightCallout({
  tone,
  headline,
  children,
}: {
  tone: 'working' | 'risk';
  headline: string;
  children: ReactNode;
}) {
  return (
    <div className={`callout ${tone}`}>
      <span className="callout-icon">{tone === 'working' ? '▲' : '▼'}</span>
      <div>
        <div className="callout-headline">{headline}</div>
        <div className="callout-body">{children}</div>
      </div>
    </div>
  );
}
