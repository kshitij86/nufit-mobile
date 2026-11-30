import React, { useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, Text, View } from "react-native";
import { File } from "expo-file-system";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";
import { Card } from "./Primitives";
import {
  deleteReport,
  InvestigationReport,
  MAX_REPORTS,
  REPORT_MAX_BYTES,
  ReportKind,
  reportAllowance,
  uploadReport,
} from "../services/questionnaire";
import { userMessage } from "../services/http";
import { formatDay } from "../utils/format";

export const REPORT_KINDS: { kind: ReportKind; title: string; sub: string; icon: string }[] = [
  { kind: "serum", title: "Serum", sub: "Blood tests: sugar, thyroid, lipids, vitamins…", icon: "water-outline" },
  { kind: "radiology", title: "Radiology", sub: "X-ray, ultrasound, MRI, CT scan…", icon: "scan-outline" },
  { kind: "other", title: "Others", sub: "Any other report", icon: "document-text-outline" },
];

const megabytes = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

/**
 * Serum, radiology and other reports as PDFs, uploaded one at a time with progress.
 * In the questionnaire a member adds up to three; from the account, up to three more each week.
 * Tapping a PDF opens it; × removes it (from the clinic's view too).
 */
export default function InvestigationReports({
  reports,
  onUploading,
  mode,
}: {
  reports: InvestigationReport[];
  /** Told when an upload starts and ends, so the screen can hold the member there meanwhile. */
  onUploading?: (busy: boolean) => void;
  mode: "questionnaire" | "account";
}) {
  const [uploading, setUploading] = useState<{ kind: ReportKind; name: string; progress: number } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const weekly = reportAllowance(reports);
  const left = mode === "questionnaire" ? Math.min(weekly.left, Math.max(0, MAX_REPORTS - reports.length)) : weekly.left;
  const limitMessage =
    mode === "questionnaire" && reports.length >= MAX_REPORTS
      ? `You've added ${MAX_REPORTS} PDFs. You can add newer reports later from your account.`
      : weekly.nextAt
        ? `You can add up to ${MAX_REPORTS} PDFs a week. You can add more from ${formatDay(weekly.nextAt.toISOString())}, or remove one to make room.`
        : "";

  const add = async (kind: ReportKind) => {
    if (left === 0) {
      Alert.alert("That's the limit for now", limitMessage);
      return;
    }
    let file: File;
    try {
      const picked = await File.pickFileAsync({ mimeTypes: "application/pdf" });
      if (picked.canceled) return;
      file = picked.result;
    } catch (e) {
      Alert.alert("Couldn't open your files", userMessage(e));
      return;
    }
    if (file.type && file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      Alert.alert("PDF only", "Please choose a PDF file.");
      return;
    }
    if (file.size >= REPORT_MAX_BYTES) {
      Alert.alert("File too large", `"${file.name}" is ${megabytes(file.size)}. Each PDF must be under 100 MB.`);
      return;
    }
    setUploading({ kind, name: file.name, progress: 0 });
    onUploading?.(true);
    try {
      await uploadReport(kind, file, (progress) => setUploading((u) => (u ? { ...u, progress } : u)));
    } catch (e) {
      Alert.alert("Upload failed", userMessage(e));
    } finally {
      setUploading(null);
      onUploading?.(false);
    }
  };

  const open = (r: InvestigationReport) =>
    void Linking.openURL(r.url).catch(() => Alert.alert("Couldn't open it", "Please try again in a moment."));

  const remove = (r: InvestigationReport) =>
    Alert.alert("Delete this PDF?", `${r.fileName}\n\nDr. Kanika's team won't see it any more.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setRemoving(r.id);
          try {
            await deleteReport(r.id);
          } catch (e) {
            Alert.alert("Couldn't delete it", userMessage(e));
          } finally {
            setRemoving(null);
          }
        },
      },
    ]);

  return (
    <View style={{ gap: 12 }}>
      {REPORT_KINDS.map(({ kind, title, sub, icon }) => {
        // Newest first: the latest result is the one that matters.
        const mine = reports.filter((r) => r.kind === kind).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
        const here = uploading?.kind === kind ? uploading : null;
        const canAdd = left > 0 && !uploading;
        return (
          <Card key={kind} style={{ padding: 14, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.sky, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={icon as never} size={20} color={colors.skyInk} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 15, color: colors.ink }}>{title}</Text>
                <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 12, color: colors.muted }}>{sub}</Text>
              </View>
              <Pressable
                onPress={() => void add(kind)}
                disabled={!!uploading}
                accessibilityRole="button"
                accessibilityLabel={`Add ${title} PDF`}
                accessibilityState={{ disabled: !canAdd }}
                hitSlop={8}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: canAdd ? colors.blushTint : colors.hairline }}
              >
                <Ionicons name="add" size={16} color={canAdd ? colors.roseText : colors.faint} />
                <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 13, color: canAdd ? colors.roseText : colors.faint }}>PDF</Text>
              </Pressable>
            </View>
            {mine.map((r) => (
              <View key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.cream, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 }}>
                <Pressable onPress={() => open(r)} accessibilityRole="link" accessibilityLabel={`Open ${r.fileName}`} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Ionicons name="document-attach-outline" size={18} color={colors.roseText} />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontFamily: "Nunito_700Bold", fontSize: 13, color: colors.ink }}>{r.fileName}</Text>
                    <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 11, color: colors.muted }}>
                      {megabytes(r.sizeBytes)} · added {formatDay(r.uploadedAt)}
                    </Text>
                  </View>
                </Pressable>
                {removing === r.id ? (
                  <ActivityIndicator color={colors.rose} />
                ) : (
                  <Pressable onPress={() => remove(r)} disabled={!!uploading} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Delete ${r.fileName}`}>
                    <Ionicons name="close-circle" size={22} color={colors.faint} />
                  </Pressable>
                )}
              </View>
            ))}
            {here && (
              <View style={{ gap: 6, backgroundColor: colors.cream, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 }} accessibilityLiveRegion="polite">
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: "Nunito_700Bold", fontSize: 13, color: colors.ink }}>{here.name}</Text>
                  <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 13, color: colors.roseText }}>
                    {here.progress >= 1 ? "Finishing…" : `${Math.round(here.progress * 100)}%`}
                  </Text>
                </View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.hairline, overflow: "hidden" }}>
                  <View style={{ width: `${Math.round(here.progress * 100)}%`, height: "100%", backgroundColor: colors.rose }} />
                </View>
              </View>
            )}
          </Card>
        );
      })}
      <Text style={{ textAlign: "center", fontFamily: "Nunito_700Bold", fontSize: 12, color: colors.muted }}>
        {left === 0
          ? limitMessage
          : mode === "questionnaire"
            ? `${reports.length} of ${MAX_REPORTS} PDFs added · each under 100 MB`
            : `You can add ${left} more this week · each under 100 MB`}
      </Text>
    </View>
  );
}
