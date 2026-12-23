import Logo from "../Logo";
import { Icon, Kbd } from "./ui";

type Props = {
  clinic?: string;
  offline: boolean;
  ready: boolean;
  search: () => void;
  help: () => void;
  newVisit: () => void;
  logout: () => void;
};

// The strip on top: the clinic, search, "new visit" and sign out.
export default function TopBar({ clinic, offline, ready, search, help, newVisit, logout }: Props) {
  return (
    <header className="top">
      <div className="topClinic">
        <Logo height={27} className="topMark" />
        <strong>{clinic ?? " "}</strong>
        <span className={"liveDot" + (offline ? " off" : "")} aria-hidden="true" />
      </div>
      {ready && (
        <>
          <button className="searchTrigger" aria-label="Търсене (Ctrl+K)" onClick={search}>
            <Icon name="search" size={18} />
            <span className="wide">Търсене на пациент или команда</span>
            <span className="wide keysHint">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
          <button
            className="iconButton helpButton"
            aria-label="Клавишни комбинации"
            title="Клавишни комбинации"
            onClick={help}
          >
            <Icon name="keyboard" />
          </button>
          <button className="primary" aria-label="Нов час" onClick={newVisit}>
            <Icon name="plus" />
            <span className="wide">Нов час</span>
          </button>
        </>
      )}
      <button className="iconButton" aria-label="Изход" title="Изход" onClick={logout}>
        <Icon name="out" />
      </button>
    </header>
  );
}
