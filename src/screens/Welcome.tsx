import React from "react";
import { useNavigation } from "@react-navigation/native";
import ScreenScaffold from "../components/ScreenScaffold";
import PillButton from "../components/PillButton";
import { AccountHeader } from "../components/AccountButton";
import WelcomeArt from "../components/WelcomeArt";
import { Eyebrow, Heading, Body } from "../components/Primitives";
import { RootNav } from "../navigation/types";

export default function Welcome() {
  const navigation = useNavigation<RootNav>();

  return (
    <ScreenScaffold
      header={<AccountHeader back={false} />}
      footer={<PillButton label="Browse programmes" onPress={() => navigation.navigate("Plans")} />}
    >
      <WelcomeArt style={{ height: 300, borderRadius: 28, marginTop: 12, marginBottom: 24 }} />

      <Eyebrow>Holistic · clinical · yours</Eyebrow>
      <Heading size={32}>Start where your body actually is today.</Heading>
      <Body style={{ marginTop: 14 }}>
        360° Fitness asks how you feel before it tells you what to do. Dr. Kanika writes the plan; the app adapts the
        day around you.
      </Body>
    </ScreenScaffold>
  );
}
