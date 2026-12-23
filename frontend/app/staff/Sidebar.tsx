import Logo from "../Logo";
import { Tab, tabs } from "./tabs";
import { Icon } from "./ui";

type Props = {
  tab: Tab | null; // null during the setup wizard, when the tabs are locked
  offline: boolean;
  folded: boolean;
  setFolded: (folded: boolean) => void;
  go: (tab: Tab) => void;
};

// The menu on the left: one button for each tab.
export default function Sidebar({ tab, offline, folded, setFolded, go }: Props) {
  return (
    <aside className="side">
      <div className="brand">
        <Logo height={33} />
        <span className="label">CallNine</span>
      </div>
      <nav aria-label="Основна навигация">
        {tabs.map(([name, icon]) => (
          <button
            key={name}
            className="navItem"
            aria-current={tab === name ? "page" : undefined}
            disabled={tab === null}
            title={folded ? name : undefined}
            onClick={() => go(name)}
          >
            <Icon name={icon} />
            <span className="label">{name}</span>
          </button>
        ))}
      </nav>
      <div className="sideFoot">
        <p className={"liveBadge" + (offline ? " off" : "")} role="status">
          <span aria-hidden="true" />
          <span className="label">{offline ? "Няма връзка" : "На живо"}</span>
        </p>
        <button
          className="iconButton fold"
          aria-label={folded ? "Разгъни менюто" : "Свий менюто"}
          aria-pressed={folded}
          onClick={() => setFolded(!folded)}
        >
          <Icon name="sidebar" />
        </button>
      </div>
    </aside>
  );
}
