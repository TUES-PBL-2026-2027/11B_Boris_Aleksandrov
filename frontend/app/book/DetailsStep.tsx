import { longDate, time } from "./dates";
import { formatPhone, validPhone } from "./phone";

type Person = { name: string; phone: string };
type Props = {
  person: Person;
  setPerson: (person: Person) => void;
  touched: boolean; // mistakes are shown only after the first try
  busy: boolean;
  problem: { text: string; alternatives: string[] };
  submit: () => void;
  chooseOther: (start: string) => void;
};

const validName = (name: string) => name.trim().length >= 2;
export const validPerson = (person: Person) => validName(person.name) && validPhone(person.phone);

// Step 4: name and phone, and what is wrong with them.
export default function DetailsStep({ person, setPerson, touched, busy, problem, submit, chooseOther }: Props) {
  const nameError = touched && !validName(person.name);
  const phoneError = touched && !validPhone(person.phone);
  return (
    <form id="details" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
      <label>Име и фамилия
        <input value={person.name} onChange={(e) => setPerson({ ...person, name: e.target.value })} autoComplete="name" maxLength={80} required
          aria-invalid={nameError} aria-describedby={nameError ? "name-err" : undefined} />
        {nameError && <small id="name-err" className="field-error">Въведете име и фамилия.</small>}
      </label>
      <label>Телефон
        <input value={person.phone} onChange={(e) => setPerson({ ...person, phone: formatPhone(e.target.value) })} type="tel" inputMode="tel" autoComplete="tel" placeholder="0888 123 456" required
          aria-invalid={phoneError} aria-describedby={phoneError ? "phone-err" : undefined} />
        {phoneError && <small id="phone-err" className="field-error">Въведете български номер, например 0888 123 456.</small>}
      </label>
      <p className="consent">Със запазването разрешавате на клиниката да ви изпрати SMS напомняне за часа.</p>
      {problem.text && (
        <div className="msg error" role="alert">
          {problem.text}
          {problem.alternatives.length > 0 && (
            <div className="time-list">
              {problem.alternatives.map((at) => (
                <button key={at} type="button" className="time wide" disabled={busy} onClick={() => chooseOther(at)}>{longDate(at)}, {time(at)}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </form>
  );
}
