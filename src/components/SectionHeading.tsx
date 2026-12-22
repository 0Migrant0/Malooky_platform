import type { ReactNode } from "react";

export default function SectionHeading({
  index,
  kicker,
  title,
  sub,
}: {
  /** رقم الفصل، مثل «01» */
  index?: string;
  kicker?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <div className="chapter-head">
      {(index || kicker) && (
        <div className="eyebrow">
          {index && <span dir="ltr">{index}</span>}
          {index && kicker && <span aria-hidden="true">·</span>}
          {kicker && <span>{kicker}</span>}
        </div>
      )}
      <h2 className="section-title">{title}</h2>
      {sub && <p className="section-sub">{sub}</p>}
    </div>
  );
}
