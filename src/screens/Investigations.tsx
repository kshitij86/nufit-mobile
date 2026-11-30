import React, { useState } from "react";
import { Alert, View } from "react-native";
import { usePreventRemove } from "@react-navigation/native";
import ScreenScaffold from "../components/ScreenScaffold";
import ResourceState from "../components/ResourceState";
import InvestigationReports from "../components/InvestigationReports";
import { BackButton, Body, Heading } from "../components/Primitives";
import { useReloadOnFocus } from "../navigation/useReloadOnFocus";
import { useQuestionnaire } from "../services/questionnaire";

/**
 * Recent investigations, from the account: the PDFs sent so far (open or delete them) and room
 * for newer reports as the programme goes on. Dr. Kanika's team sees the same list.
 */
export default function Investigations() {
  const questionnaire = useQuestionnaire();
  // Read links last an hour: fetch fresh ones whenever the member comes back here.
  useReloadOnFocus(questionnaire.reload);
  const [uploading, setUploading] = useState(false);

  // Leaving mid-upload (back button, swipe, Android back) would lose it, so hold them here.
  usePreventRemove(uploading, () => Alert.alert("Uploading…", "Please wait for your PDF to finish uploading."));

  return (
    <ScreenScaffold header={uploading ? <View style={{ height: 38 }} /> : <BackButton />}>
      <Heading size={24}>Recent investigations</Heading>
      <Body style={{ marginTop: 8, marginBottom: 20 }}>
        Add new blood tests, scans and other reports as PDFs when you get them, so Dr. Kanika can adjust your plan. Only her team sees them.
      </Body>
      {questionnaire.data ? (
        <InvestigationReports reports={questionnaire.data.reports} onUploading={setUploading} mode="account" />
      ) : (
        <ResourceState resource={questionnaire} />
      )}
    </ScreenScaffold>
  );
}
