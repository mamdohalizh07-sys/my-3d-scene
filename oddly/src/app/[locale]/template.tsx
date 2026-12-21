/** Re-mounts on every navigation, which replays the page's arrival. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="veil">{children}</div>;
}
