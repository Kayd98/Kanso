import { useEffect, useState } from 'react';
import { useKansoStore } from '../../store/useKansoStore';
import './ClockWidget.css';

function formatClockValues(date) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  const weekday = new Intl.DateTimeFormat('es-ES', { weekday: 'long' }).format(date);
  const day = date.getDate();
  const monthRaw = new Intl.DateTimeFormat('es-ES', { month: 'short' })
    .format(date)
    .replace('.', '');

  const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  const capMonth = monthRaw.charAt(0).toUpperCase() + monthRaw.slice(1);

  return {
    time: `${hours}:${minutes}`,
    dateLabel: `${capWeekday}, ${day} ${capMonth}`,
  };
}

export function ClockWidget() {
  const showClock = useKansoStore((s) => s.showClock);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!showClock) return undefined;
    setNow(new Date());
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 10000);
    return () => window.clearInterval(intervalId);
  }, [showClock]);

  if (!showClock) return null;

  const { time, dateLabel } = formatClockValues(now);

  return (
    <div className="clock-widget kanso-hud-interactive" aria-label="Reloj actual">
      <div className="clock-time">{time}</div>
      <div className="clock-date">{dateLabel}</div>
    </div>
  );
}
