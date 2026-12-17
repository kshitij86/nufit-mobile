import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Image, ScrollView, BackHandler, useWindowDimensions, type LayoutChangeEvent, type GestureResponderEvent } from "react-native";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useEventListener } from "expo";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import { colors } from "../theme/colors";
import { cueAt, languageLabel, useCaptions } from "../services/captions";
import { RootStackParamList, RootNav } from "../navigation/types";

const STAGE = "#000";
const SURFACE = "#17141C";
const DIM = "rgba(255,255,255,0.6)";
const CONTROLS_HIDE_MS = 3000;

/** The player is a native object driven imperatively; keeping writes here keeps them out of render. */
function resume(player: VideoPlayer, at: number, play: boolean) {
  player.currentTime = at;
  if (play) player.play();
}

function seekTo(player: VideoPlayer, at: number) {
  player.currentTime = at;
}

function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: selected ? colors.rose : "rgba(255,255,255,0.08)",
      }}
    >
      <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 13, color: selected ? colors.roseInk : colors.white }}>{label}</Text>
    </Pressable>
  );
}

function OptionRow({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 20 }}>
      <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 1, color: DIM, marginBottom: 8 }}>{title.toUpperCase()}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>
    </View>
  );
}

function IconButton({ icon, label, onPress, size = 22, active = false }: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  size?: number;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={8}
      style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: active ? "rgba(235,163,182,0.22)" : "transparent" }}
    >
      <Ionicons name={icon} size={size} color={active ? colors.rose : colors.white} />
    </Pressable>
  );
}

/** A track you tap or drag along to seek. Children ignore touches so locations stay on the track. */
function Scrubber({ time, duration, onSeek }: { time: number; duration: number; onSeek: (at: number) => void }) {
  const width = useRef(1);
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? time;
  const fraction = duration > 0 ? Math.min(1, shown / duration) : 0;

  const at = (e: GestureResponderEvent) => Math.max(0, Math.min(1, e.nativeEvent.locationX / width.current)) * duration;

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => (width.current = Math.max(1, e.nativeEvent.layout.width))}
      onStartShouldSetResponder={() => duration > 0}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => setDragging(at(e))}
      onResponderMove={(e) => setDragging(at(e))}
      onResponderRelease={(e) => {
        onSeek(at(e));
        setDragging(null);
      }}
      onResponderTerminate={() => setDragging(null)}
      accessibilityRole="adjustable"
      accessibilityLabel="Video position"
      accessibilityValue={{ text: `${clock(shown)} of ${clock(duration)}` }}
      style={{ height: 28, justifyContent: "center" }}
    >
      <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.22)" }}>
        <View style={{ width: `${fraction * 100}%`, height: 4, borderRadius: 2, backgroundColor: colors.rose }} />
      </View>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: `${fraction * 100}%`,
          marginLeft: -(dragging != null ? 9 : 7),
          width: dragging != null ? 18 : 14,
          height: dragging != null ? 18 : 14,
          borderRadius: 9,
          backgroundColor: colors.white,
        }}
      />
    </View>
  );
}

/**
 * The caption strip. It sits under the video, never over it, and keeps its height while captions
 * are on so the video doesn't jump between cues.
 */
function CaptionBand({ text, compact = false }: { text: string | null; compact?: boolean }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ minHeight: compact ? 52 : 64, paddingHorizontal: 20, paddingVertical: 8, alignItems: "center", justifyContent: "center", backgroundColor: STAGE }}
    >
      <Text
        testID="caption"
        numberOfLines={2}
        style={{ fontFamily: "Nunito_700Bold", fontSize: compact ? 15 : 16, lineHeight: compact ? 20 : 22, color: colors.white, textAlign: "center" }}
      >
        {text ?? ""}
      </Text>
    </View>
  );
}

/**
 * Plays one exercise's clip on a dark stage with its own controls. Captions show in a strip under
 * the video rather than over it. Full screen turns the stage sideways to fill the phone (the app
 * stays in portrait), keeping the caption strip under the video. Audio switches between the
 * clip's language versions (whole files) at the same moment.
 */
export default function ExercisePlayer() {
  const navigation = useNavigation<RootNav>();
  const { name, cue, video } = useRoute<RouteProp<RootStackParamList, "ExercisePlayer">>().params;
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();

  const [audio, setAudio] = useState(video.language);
  const [captionLang, setCaptionLang] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [controlsShown, setControlsShown] = useState(true);
  // Where to pick up after swapping to another language's file.
  const resumeAt = useRef<{ at: number; play: boolean } | null>(null);

  const player = useVideoPlayer({ uri: video.url }, (p) => {
    p.timeUpdateEventInterval = 0.25;
  });

  useEventListener(player, "timeUpdate", ({ currentTime }) => setTime(currentTime));
  useEventListener(player, "sourceLoad", ({ duration: d }) => setDuration(d));
  useEventListener(player, "playToEnd", () => setEnded(true));
  useEventListener(player, "playingChange", ({ isPlaying }) => {
    setPlaying(isPlaying);
    if (isPlaying) {
      setStarted(true);
      setEnded(false);
    }
  });
  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "error") setError("This video couldn't play. Check your connection and try again.");
    if (status === "readyToPlay") {
      setError(null);
      if (player.duration > 0) setDuration(player.duration);
      const pending = resumeAt.current;
      if (pending) {
        resumeAt.current = null;
        resume(player, pending.at, pending.play);
      }
    }
  });

  const subtitleUrl = video.subtitles.find((s) => s.language === captionLang)?.url ?? null;
  const captions = useCaptions(subtitleUrl);
  const caption = subtitleUrl ? cueAt(captions.cues, time) : null;
  const captionsOn = captionLang !== null;

  // Full screen: controls fade after a few seconds of playing; a tap brings them back.
  useEffect(() => {
    if (!full || !playing || !controlsShown) return;
    const id = setTimeout(() => setControlsShown(false), CONTROLS_HIDE_MS);
    return () => clearTimeout(id);
  }, [full, playing, controlsShown]);

  const exitFull = useCallback(() => {
    setFull(false);
    setControlsShown(true);
  }, []);

  // Android back leaves full screen before it leaves the player.
  useEffect(() => {
    if (!full) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      exitFull();
      return true;
    });
    return () => sub.remove();
  }, [full, exitFull]);

  const togglePlay = () => {
    setControlsShown(true);
    if (ended) {
      seekTo(player, 0);
      player.play();
    } else if (player.playing) player.pause();
    else player.play();
  };

  const skip = (by: number) => {
    setControlsShown(true);
    player.seekBy(by);
  };

  const toggleCaptions = () => setCaptionLang(captionsOn ? null : (video.subtitles[0]?.language ?? null));

  const switchAudio = (language: string) => {
    const next = video.audioVersions.find((a) => a.language === language);
    if (!next || language === audio) return;
    resumeAt.current = { at: player.currentTime, play: player.playing };
    setAudio(language);
    void player.replaceAsync({ uri: next.url });
  };

  // Full screen lays the stage sideways across the portrait screen.
  const fullW = Math.max(screenW, screenH);
  const fullH = Math.min(screenW, screenH);
  const stageStyle = full
    ? ({
        position: "absolute",
        width: fullW,
        height: fullH,
        left: (screenW - fullW) / 2,
        top: (screenH - fullH) / 2,
        transform: [{ rotate: "90deg" }],
        backgroundColor: STAGE,
        zIndex: 10,
      } as const)
    : ({ width: "100%", backgroundColor: STAGE } as const);
  // Sideways, the notch is at the stage's left or right.
  const sideInset = full ? Math.max(insets.top, insets.bottom, 12) : 0;
  const hasCaptions = video.subtitles.length > 0;

  const transport = (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 28 }}>
      <IconButton icon="play-back" label="Back 10 seconds" onPress={() => skip(-10)} />
      <Pressable
        onPress={togglePlay}
        accessibilityRole="button"
        accessibilityLabel={ended ? "Play again" : playing ? "Pause" : "Play"}
        style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.rose, alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name={ended ? "refresh" : playing ? "pause" : "play"} size={28} color={colors.roseInk} style={{ marginLeft: playing || ended ? 0 : 3 }} />
      </Pressable>
      <IconButton icon="play-forward" label="Forward 10 seconds" onPress={() => skip(10)} />
    </View>
  );

  const timeline = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={{ fontFamily: "Nunito_700Bold", fontSize: 12, color: DIM, minWidth: 36 }}>{clock(time)}</Text>
      <View style={{ flex: 1 }}>
        <Scrubber time={time} duration={duration} onSeek={(at) => seekTo(player, at)} />
      </View>
      <Text style={{ fontFamily: "Nunito_700Bold", fontSize: 12, color: DIM, minWidth: 36, textAlign: "right" }}>{clock(duration)}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: SURFACE }}>
      <StatusBar style="light" hidden={full} />

      {!full && (
        <View style={{ flexDirection: "row", alignItems: "center", paddingTop: insets.top + 6, paddingBottom: 10, paddingHorizontal: 16, gap: 12 }}>
          <IconButton icon="chevron-down" label="Close" size={26} onPress={() => navigation.goBack()} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: "Outfit_700Bold", fontSize: 18, color: colors.white, textAlign: "center" }}>
            {name}
          </Text>
          <View style={{ width: 44 }} />
        </View>
      )}

      <View style={stageStyle}>
        <View style={full ? { flex: 1 } : { width: "100%", aspectRatio: 16 / 9 }}>
          <VideoView
            player={player}
            style={{ width: "100%", height: "100%" }}
            contentFit="contain"
            nativeControls={false}
            // A TextureView turns with the stage in full screen; a SurfaceView wouldn't.
            surfaceType="textureView"
            fullscreenOptions={{ enable: false }}
            allowsPictureInPicture={false}
          />
          {started && (
            <Pressable
              testID="stage"
              onPress={full ? () => setControlsShown((v) => !v) : togglePlay}
              accessibilityLabel={full ? "Show controls" : playing ? "Pause" : "Play"}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            />
          )}
          {full && controlsShown && (
            <View
              pointerEvents="box-none"
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "space-between", paddingHorizontal: sideInset, paddingVertical: 10 }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: "Outfit_700Bold", fontSize: 17, color: colors.white }}>{name}</Text>
                {hasCaptions && <IconButton icon="text" label={captionsOn ? "Captions off" : "Captions on"} onPress={toggleCaptions} active={captionsOn} />}
                <IconButton icon="contract" label="Exit full screen" onPress={exitFull} />
              </View>
              {transport}
              {timeline}
            </View>
          )}
          {!started && (
            <Pressable
              onPress={togglePlay}
              accessibilityRole="button"
              accessibilityLabel={`Play ${name}`}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}
            >
              {video.thumbnailUrl && (
                <Image source={{ uri: video.thumbnailUrl }} resizeMode="cover" style={{ position: "absolute", width: "100%", height: "100%" }} />
              )}
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.rose, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="play" size={32} color={colors.roseInk} style={{ marginLeft: 4 }} />
              </View>
            </Pressable>
          )}
        </View>
        {captionsOn && <CaptionBand text={caption} compact={full} />}
      </View>

      {!full && (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: insets.bottom + 24 }}>
          {timeline}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
            {hasCaptions ? (
              <IconButton icon="text" label={captionsOn ? "Captions off" : "Captions on"} onPress={toggleCaptions} active={captionsOn} />
            ) : (
              <View style={{ width: 44 }} />
            )}
            {transport}
            <IconButton icon="expand" label="Full screen" onPress={() => setFull(true)} />
          </View>

          {error && (
            <Text style={{ fontFamily: "Nunito_700Bold", fontSize: 13, color: colors.coralInk, backgroundColor: colors.coral, padding: 10, borderRadius: 12, marginTop: 16 }}>
              {error}
            </Text>
          )}

          {!!cue && (
            <View style={{ marginTop: 22, padding: 16, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.06)" }}>
              <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 1, color: DIM, marginBottom: 6 }}>HOW TO DO IT</Text>
              <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 15, lineHeight: 22, color: colors.white }}>{cue}</Text>
            </View>
          )}

          {video.audioVersions.length > 1 && (
            <OptionRow title="Audio">
              {video.audioVersions.map((a) => (
                <Chip key={a.language} label={languageLabel(a.language)} selected={audio === a.language} onPress={() => switchAudio(a.language)} />
              ))}
            </OptionRow>
          )}

          <OptionRow title="Captions">
            {!hasCaptions ? (
              <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 13, color: DIM }}>No captions for this video yet.</Text>
            ) : (
              <>
                <Chip label="Off" selected={captionLang === null} onPress={() => setCaptionLang(null)} />
                {video.subtitles.map((s) => (
                  <Chip key={s.language} label={languageLabel(s.language)} selected={captionLang === s.language} onPress={() => setCaptionLang(s.language)} />
                ))}
              </>
            )}
          </OptionRow>
          {captions.failed && (
            <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 12, color: colors.coral, marginTop: 8 }}>
              Couldn&apos;t load these captions. Try again in a moment.
            </Text>
          )}
        </ScrollView>
      )}
    </View>
  );
}
