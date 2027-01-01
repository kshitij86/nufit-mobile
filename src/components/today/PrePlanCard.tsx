import React from "react";
import { Text } from "react-native";
import { colors } from "../../theme/colors";
import { Body, Card, ProgressBar } from "../Primitives";

/** Says the workouts shown are the programme's general ones, not yet the member's own plan. */
export default function PrePlanCard({ day, totalDays }: { day: number; totalDays: number }) {
  return (
    <Card bg={colors.sky} style={{ marginTop: 14, marginBottom: 14, gap: 8 }}>
      <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 1, textTransform: "uppercase", color: colors.skyInk }}>
        Pre-plan · Day {day} of {totalDays}
      </Text>
      <Text style={{ fontFamily: "Outfit_700Bold", fontSize: 18, color: colors.ink }}>Start gently while you wait</Text>
      <ProgressBar progress={day / totalDays} />
      <Body color={colors.ink} size={13}>
        These are general workouts for your programme, not yet tailored to you. Skip anything that hurts, or that your doctor has asked you to avoid.
      </Body>
    </Card>
  );
}
