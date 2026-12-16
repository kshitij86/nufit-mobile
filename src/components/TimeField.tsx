import React, { useState } from "react";
import { Keyboard, Platform, Pressable, Text, type TextStyle } from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";
import { PickerSheet } from "./DateField";

/** 8:30 am, 12:05 pm: the only form the field writes. */
export function formatTime12h(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/**
 * Reads a time the field wrote ("8:30 am"), or one typed before it existed ("8 am", "20:15"),
 * as a Date today; null if it isn't a time.
 */
export function parseTime12h(text: string, today = new Date()): Date | null {
  const match = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?\s*m?\.?\s*$/i.exec(text);
  if (!match) return null;
  let h = Number(match[1]);
  const m = Number(match[2] ?? 0);
  const half = match[3]?.toLowerCase();
  if (m > 59 || (half ? h < 1 || h > 12 : h > 23)) return null;
  if (half) h = (h % 12) + (half === "p" ? 12 : 0);
  const d = new Date(today);
  d.setHours(h, m, 0, 0);
  return d;
}

const defaultTime = () => {
  const d = new Date();
  d.setHours(8, 0, 0, 0);
  return d;
};

/**
 * A time picked from the phone's own time picker, always 12-hour with am/pm, stored as text
 * like "8:30 am". There's no typing, so nothing else can get in.
 */
export default function TimeField({
  value,
  onChange,
  placeholder,
  title,
  style,
}: {
  value: string;
  onChange: (time: string) => void;
  placeholder: string;
  /** Names the picker, e.g. "Breakfast time". */
  title: string;
  style?: TextStyle;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(defaultTime);
  const current = parseTime12h(value) ?? defaultTime();

  const open = () => {
    Keyboard.dismiss();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: current,
        mode: "time",
        is24Hour: false,
        onChange: (event, date) => {
          if (event.type === "set" && date) onChange(formatTime12h(date));
        },
      });
    } else {
      setDraft(current);
      setSheetOpen(true);
    }
  };

  return (
    <>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${value || "not set"}. Change`}
        style={[style, { flexDirection: "row", alignItems: "center" }]}
      >
        <Text
          style={{
            flex: 1,
            fontFamily: style?.fontFamily ?? "Nunito_600SemiBold",
            fontSize: style?.fontSize ?? 14,
            color: value ? colors.ink : colors.faint,
          }}
        >
          {value || placeholder}
        </Text>
        <Ionicons name="time-outline" size={17} color={colors.muted} />
      </Pressable>
      {Platform.OS === "ios" && (
        <PickerSheet
          visible={sheetOpen}
          title={title}
          mode="time"
          value={draft}
          onChange={setDraft}
          onCancel={() => setSheetOpen(false)}
          onDone={() => {
            onChange(formatTime12h(draft));
            setSheetOpen(false);
          }}
        />
      )}
    </>
  );
}
