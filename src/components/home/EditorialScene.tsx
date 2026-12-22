import type { ReactNode } from "react";

export type EditorialTone = "ivory" | "white" | "stone" | "charcoal" | "ink";

/**
 * One editorial page in the homepage story.
 * On desktop the stage becomes sticky and the panel is driven by CSS
 * variables that EditorialHome sets from scroll progress.
 * Every scene uses the same slide-up transition.
 */
export default function EditorialScene({
  id,
  tone = "ivory",
  className = "",
  labelledBy,
  children,
}: {
  id?: string;
  tone?: EditorialTone;
  className?: string;
  labelledBy?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`ed-scene ${className}`.trim()}
      data-ed-scene
      data-tone={tone}
      aria-labelledby={labelledBy}
    >
      <div className="ed-stage">
        <div className="ed-panel">
          <div className="ed-inner">{children}</div>
        </div>
      </div>
    </section>
  );
}
