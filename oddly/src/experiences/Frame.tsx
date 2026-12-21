import type { ReactNode } from "react";

/** Shared stage layout: a question on top, the thing to do beneath it. */
export function Frame({ title, lead, children, wide }: { title: ReactNode; lead?: ReactNode; children?: ReactNode; wide?: boolean }) {
  return (
    <div className={`mx-auto flex w-full flex-1 flex-col justify-center px-5 pb-14 pt-8 ${wide ? "max-w-5xl" : "max-w-2xl"}`}>
      <h1 className="text-2xl sm:text-4xl">{title}</h1>
      {lead && <p className="mt-3 text-lg text-mute">{lead}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}
