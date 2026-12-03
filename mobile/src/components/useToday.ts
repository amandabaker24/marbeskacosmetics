import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { localDay } from "../domain/dates";

export function useToday() {
  const [today, setToday] = useState(() => localDay());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const now = new Date();
      setToday(localDay(now));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(refresh, Math.min(60_000, midnight.getTime() - now.getTime() + 10));
    };
    const listener = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    refresh();
    return () => { listener.remove(); clearTimeout(timer); };
  }, []);
  return today;
}
