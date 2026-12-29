import { useEffect } from "react";
import { AppState } from "react-native";
import { checkInStreak } from "../services/journey";

const localDay = () => new Date().toDateString();

/**
 * Counts a steady day each day the member opens the app: on mount and whenever the app comes back
 * to the foreground on a new day. Renders nothing. The server counts at most one per clinic day.
 */
export default function StreakCheckIn() {
  useEffect(() => {
    let lastDay: string | null = null;
    const checkIn = () => {
      const today = localDay();
      if (today === lastDay) return;
      lastDay = today;
      checkInStreak().catch((e) => {
        lastDay = null; // try again next time the app opens
        console.warn("Streak check-in failed", e);
      });
    };
    checkIn();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") checkIn();
    });
    return () => subscription.remove();
  }, []);

  return null;
}
