import type { Dict } from "@/lib/i18n";
import { RULES, type Platform } from "@/lib/platforms";
import { Time } from "./i18n";

export interface Activity { id: number; action: keyof Dict["history"]["actions"]; meta: Record<string, unknown>; created_at: string }

export function ActivityList({ t, items }: { t: Dict; items: Activity[] }) {
  return (
    <ul className="list">
      {items.map((a) => {
        const m = a.meta as { platform?: Platform; count?: number; rows?: number; username?: string; names?: string[]; format?: string };
        const names = m.names ?? (m.username ? [m.username] : []);
        return (
          <li key={a.id} className="row between">
            <div>
              <div>{t.history.actions[a.action]}{(m.count ?? m.rows) !== undefined && <> <span className="num muted">({m.count ?? m.rows})</span></>}</div>
              <div className="small muted">
                {m.platform && RULES[m.platform].label}{m.format && <span className="mono">{m.format.toUpperCase()}</span>}
                {names.length > 0 && <> <span className="mono">{names.join("  ")}</span></>}
              </div>
            </div>
            <span className="small muted"><Time iso={a.created_at} /></span>
          </li>
        );
      })}
    </ul>
  );
}
