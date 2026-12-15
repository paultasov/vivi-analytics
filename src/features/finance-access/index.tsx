import { useId, useState } from "react";
import { LockKeyhole } from "lucide-react";
export function FinanceAccess({ onUnlock }: { onUnlock: () => void }) {
  const helpId = useId();
  const timeoutId = useId();
  const [pin, setPin] = useState(""),
    [error, setError] = useState("");
  return (
    <section
      className="card lock"
      data-comment-anchor="finance-access"
      data-comment-label="Доступ к финансовой аналитике"
    >
      <div className="lock-icon">
        <LockKeyhole size={26} />
      </div>
      <p className="eyebrow">Финансовая аналитика</p>
      <h2>Подтвердите доступ</h2>
      <p className="muted">Введите PIN, чтобы посмотреть доходы и расходы.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pin === "123") onUnlock();
          else setError("Неверный PIN. Попробуйте ещё раз.");
        }}
      >
        <label>
          PIN
          <input
            aria-label="PIN"
            aria-describedby={`${helpId} ${timeoutId}`}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, ""));
              setError("");
            }}
            maxLength={3}
          />
        </label>
        <p id={helpId} className="small muted">
          Для демонстрации используйте PIN <strong>123</strong>.<br />
          PIN можно задать в настройках.
        </p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary">Открыть финансы</button>
        <p id={timeoutId} className="finance-timeout-note">
          После 3 минут бездействия доступ автоматически блокируется. Для
          повторного входа потребуется PIN.
        </p>
      </form>
    </section>
  );
}
