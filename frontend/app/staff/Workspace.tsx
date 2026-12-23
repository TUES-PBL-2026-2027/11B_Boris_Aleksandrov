import { useRef, useState } from "react";
import Booking from "../Booking";
import { shortDate, sofia, Visit } from "../data";
import Onboarding from "../Onboarding";
import Settings from "../Settings";
import Calendar, { Slot, View } from "./Calendar";
import Inbox from "./Lists";
import Loading from "./Loading";
import Palette, { Help } from "./Palette";
import Patients, { PatientPanel } from "./Patients";
import Sidebar from "./Sidebar";
import { Tab, tabs } from "./tabs";
import Toasts, { useToast } from "./Toasts";
import Today from "./Today";
import TopBar from "./TopBar";
import { useChanges } from "./useChanges";
import { useClinicData } from "./useClinicData";
import { useNow } from "./useNow";
import { useShortcuts } from "./useShortcuts";
import VisitPanel from "./VisitPanel";

const PHONE_WIDTH = 700;
const FOLDED_KEY = "staff-side";

// The staff app after signing in: it remembers what is open and connects the parts.
export default function Workspace({ token, logout }: { token: string; logout: () => void }) {
  const [tab, setTab] = useState<Tab>("Днес");
  const [day, setDay] = useState(() => sofia().day);
  // Phones start on the day view: seven columns are too narrow there.
  const [view, setView] = useState<View>(() => (innerWidth < PHONE_WIDTH ? "day" : "week"));
  const [filter, setFilter] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  // The sidebar can fold to icons; the choice is remembered on this computer.
  const [folded, setFolded] = useState(() => localStorage.getItem(FOLDED_KEY) === "folded");
  const [booking, setBooking] = useState<Slot | null>(null);
  const [selected, setSelected] = useState<Visit | null>(null);
  const [patient, setPatient] = useState<number | null>(null);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);

  // True while a change is being sent, so changes and refreshes do not overlap.
  const writing = useRef(false);
  const now = useNow();
  const { toast, say, dismiss, dismissError } = useToast();
  const { catalog, activity, visits, upcoming, free, offline, version, fresh, refresh, addOwn } =
    useClinicData({
      token, day, view, writing, logout,
      paused: !!booking || !!selected,
      onCallBookings: announce,
    });
  const { saved, mutate, confirmMany } = useChanges({ token, writing, logout, refresh, addOwn, say });

  const setup = catalog?.clinic.onboarded === false;
  const ready = !!catalog && !!activity && !setup;
  useShortcuts(ready, {
    palette: () => setPalette(true),
    help: () => setHelp(true),
    today: () => go("Днес"),
    newVisit,
    findPatient,
  });

  function announce(added: Visit[]) {
    const first = added[0]!;
    const text =
      added.length > 1
        ? `${added.length} нови часа от обаждания`
        : `Нов час от обаждане: ${first.patient}, ${shortDate(first.date)} ${first.start}`;
    say(text, "live", first);
  }
  function go(next: string) {
    setTab(next as Tab);
    dismissError();
    // Each tab starts at the top, like a new page.
    scrollTo({ top: 0 });
  }
  function showDay(next: string) {
    setDay(next);
    go("Календар");
  }
  function newVisit() {
    setBooking({ day: tab === "Календар" ? day : now.day });
  }
  function findPatient() {
    go("Пациенти");
    // The input exists after the next render.
    requestAnimationFrame(() => document.getElementById("patient-search")?.focus());
  }
  function fold(next: boolean) {
    localStorage.setItem(FOLDED_KEY, next ? "folded" : "open");
    setFolded(next);
  }

  // The panel shows the newest copy of the visit after each refresh.
  const current =
    selected &&
    ([...(visits ?? []), ...upcoming].find((v) => v.reference === selected.reference) ?? selected);

  return (
    <div className={"shell" + (folded ? " folded" : "")}>
      <Sidebar tab={setup ? null : tab} offline={offline} folded={folded} setFolded={fold} go={go} />
      <div className="main">
        <TopBar
          clinic={catalog?.clinic.name}
          offline={offline}
          ready={ready}
          search={() => setPalette(true)}
          help={() => setHelp(true)}
          newVisit={newVisit}
          logout={logout}
        />
        <main className="content">
          {offline && (
            <p className="banner" role="alert">
              Няма връзка със сървъра. Опитваме отново на всеки 5 секунди.
            </p>
          )}
          {!catalog || !activity ? (
            <Loading />
          ) : setup ? (
            <Onboarding catalog={catalog} mutate={mutate} done={() => go("Днес")} />
          ) : (
            // A new key per tab replays the page entrance.
            <div key={tab} className="page">
              {tab === "Днес" && (
                <Today
                  catalog={catalog}
                  activity={activity}
                  upcoming={upcoming}
                  free={free}
                  now={now}
                  fresh={fresh}
                  mutate={mutate}
                  confirmMany={confirmMany}
                  open={setSelected}
                  openPatient={setPatient}
                  book={setBooking}
                  go={go}
                />
              )}
              {tab === "Календар" && (
                <>
                  <h1 className="sr">Календар</h1>
                  <Calendar
                    catalog={catalog}
                    visits={visits}
                    day={day}
                    view={view}
                    now={now}
                    fresh={fresh}
                    filter={filter}
                    setFilter={setFilter}
                    setDay={setDay}
                    setView={setView}
                    onSlot={setBooking}
                    onOpen={setSelected}
                  />
                </>
              )}
              {tab === "Пациенти" && (
                <Patients
                  patients={activity.patients}
                  upcoming={upcoming}
                  query={query}
                  setQuery={setQuery}
                  openPatient={setPatient}
                />
              )}
              {tab === "Обаждания" && (
                <Inbox activity={activity} now={now} mutate={mutate} openPatient={setPatient} />
              )}
              {tab === "Управление" && (
                <Settings catalog={catalog} activity={activity} mutate={mutate} />
              )}
            </div>
          )}
        </main>
      </div>
      {booking && catalog && activity && (
        <Booking
          token={token}
          catalog={catalog}
          patients={activity.patients}
          start={booking}
          close={() => setBooking(null)}
          booked={(receipt) => {
            setBooking(null);
            setPatient(null);
            saved(receipt, "Часът е записан.");
            showDay(String(receipt.start).slice(0, 10));
          }}
        />
      )}
      {patient !== null && !booking && (
        <PatientPanel
          key={patient}
          id={patient}
          token={token}
          now={now}
          version={version}
          close={() => setPatient(null)}
          book={setBooking}
          open={(visit) => {
            setPatient(null);
            setSelected(visit);
          }}
          unauthorized={logout}
        />
      )}
      {current && catalog && (
        <VisitPanel
          key={current.reference}
          visit={current}
          catalog={catalog}
          token={token}
          saved={saved}
          close={() => setSelected(null)}
          moved={(next) => {
            setSelected(null);
            showDay(next);
          }}
          openPatient={(id) => {
            setSelected(null);
            setPatient(id);
          }}
        />
      )}
      {palette && activity && (
        <Palette
          patients={activity.patients}
          tabs={tabs}
          go={go}
          openPatient={setPatient}
          newVisit={newVisit}
          help={() => setHelp(true)}
          close={() => setPalette(false)}
        />
      )}
      {help && <Help close={() => setHelp(false)} />}
      <Toasts
        toast={toast}
        dismiss={dismiss}
        open={(visit) => {
          showDay(visit.date);
          setSelected(visit);
        }}
      />
    </div>
  );
}
