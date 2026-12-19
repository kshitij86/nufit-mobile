import React from "react";
import { View, Text } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { colors } from "../theme/colors";
import ScreenScaffold from "../components/ScreenScaffold";
import { AccountHeader } from "../components/AccountButton";
import PillButton, { TextButton } from "../components/PillButton";
import { Body, Card, CheckBadge, StatChip } from "../components/Primitives";
import ResourceState from "../components/ResourceState";
import { findProgramme, useProgrammes } from "../services/programmes";
import ProgrammeArt from "../components/ProgrammeArt";
import { useAppState } from "../state/AppState";
import { RootNav } from "../navigation/types";

export default function Match() {
  const navigation = useNavigation<RootNav>();
  const { data } = useAppState();
  const programmes = useProgrammes();
  const programme = findProgramme(programmes.data, data.programmeId);
  if (!programme) {
    return (
      <ScreenScaffold header={<AccountHeader />}>
        <ResourceState resource={programmes} minHeight={240} />
      </ScreenScaffold>
    );
  }

  return (
    <ScreenScaffold
      header={<AccountHeader />}
      footer={
        <>
          <PillButton label="Continue" onPress={() => navigation.navigate("Checkout")} />
          <TextButton label="See all programmes" onPress={() => navigation.goBack()} />
        </>
      }
    >
      <Card style={{ padding: 0, overflow: "hidden" }}>
        <ProgrammeArt programme={programme} style={{ height: 150 }} label />
        <View style={{ padding: 18 }}>
          <Text style={{ color: programme.tintInk, fontFamily: "Nunito_800ExtraBold", fontSize: 12, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>
            {programme.category}
          </Text>
          <Text style={{ color: colors.ink, fontFamily: "Outfit_700Bold", fontSize: 22, marginBottom: 8 }}>
            {programme.name}
          </Text>
          <Body style={{ marginBottom: 16 }}>{programme.blurb}</Body>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {programme.stats.map(([value, label]) => (
              <StatChip key={label} value={value} label={label} tint={programme.tintBg} ink={programme.tintInk} />
            ))}
          </View>
        </View>
      </Card>

      <View style={{ marginTop: 20, gap: 12 }}>
        {programme.includes.map((item) => (
          <View key={item} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <CheckBadge />
            <Body color={colors.ink} style={{ flex: 1 }}>
              {item}
            </Body>
          </View>
        ))}
      </View>
    </ScreenScaffold>
  );
}
