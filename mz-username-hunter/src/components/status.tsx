import type { Dict } from "@/lib/i18n";
import { Icon, type IconName } from "./icons";

const icons: Record<keyof Dict["status"], IconName> = {
  available_confirmed: "check", taken: "x", unconfirmed: "help", invalid: "ban", unchecked: "dot",
};
export const StatusTag = ({ t, status }: { t: Dict; status: keyof Dict["status"] }) => (
  <span className={`tag ${status}`}><Icon name={icons[status]} />{t.status[status]}</span>
);
