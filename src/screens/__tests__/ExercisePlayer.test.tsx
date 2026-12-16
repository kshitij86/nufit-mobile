/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories run before imports, so they must require(). */
import React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import ExercisePlayer from "../ExercisePlayer";

const mockListeners: Record<string, (payload: unknown) => void> = {};
const mockPlayer = { play: jest.fn(), pause: jest.fn(), seekBy: jest.fn(), replaceAsync: jest.fn(), playing: false, currentTime: 0, duration: 40 };

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("expo-status-bar", () => ({ StatusBar: () => null }));
jest.mock("expo", () => ({
  useEventListener: (_p: unknown, name: string, fn: (payload: unknown) => void) => {
    mockListeners[name] = fn;
  },
}));
jest.mock("expo-video", () => {
  const { View } = require("react-native");
  return { useVideoPlayer: () => mockPlayer, VideoView: () => <View testID="video" /> };
});
jest.mock("../../services/captions", () => ({
  ...jest.requireActual("../../services/captions"),
  useCaptions: (url: string | null) => ({ cues: url ? [{ start: 0, end: 5, text: "Knees soft" }] : [], failed: false }),
}));
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
  useRoute: () => ({
    params: {
      name: "Wall squat",
      cue: "3 rounds · 12 reps",
      video: {
        url: "https://v/en.mp4",
        thumbnailUrl: null,
        language: "en",
        audioVersions: [{ language: "en", url: "https://v/en.mp4" }],
        subtitles: [{ language: "en", url: "https://v/en.vtt" }],
        durationSec: 40,
        expiresAt: "",
        chapters: [],
      },
    },
  }),
}));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

test("captions show in their own strip under the video, not over it", async () => {
  await render(<ExercisePlayer />);
  expect(screen.queryByTestId("caption")).toBeNull();

  await fireEvent.press(screen.getByLabelText("Captions on"));
  await act(() => mockListeners.timeUpdate({ currentTime: 1 }));

  const caption = screen.getByTestId("caption");
  expect(caption).toHaveTextContent("Knees soft");
  // The strip isn't positioned over the video.
  let node = caption.parent;
  while (node) {
    expect(StyleSheet.flatten(node.props.style)?.position).not.toBe("absolute");
    if (node.props.style && StyleSheet.flatten(node.props.style)?.backgroundColor === "#000") break;
    node = node.parent;
  }
});

test("full screen turns the stage sideways and back", async () => {
  await render(<ExercisePlayer />);
  await fireEvent.press(screen.getByLabelText("Full screen"));
  expect(screen.getByLabelText("Exit full screen")).toBeTruthy();
  expect(screen.queryByText("HOW TO DO IT")).toBeNull();

  await fireEvent.press(screen.getByLabelText("Exit full screen"));
  expect(screen.getByText("HOW TO DO IT")).toBeTruthy();
});

test("play, then play again from the start once it ends", async () => {
  await render(<ExercisePlayer />);
  await fireEvent.press(screen.getByLabelText("Play Wall squat"));
  expect(mockPlayer.play).toHaveBeenCalledTimes(1);

  await act(() => mockListeners.playingChange({ isPlaying: true }));
  await act(() => mockListeners.playToEnd(undefined));
  await act(() => mockListeners.playingChange({ isPlaying: false }));
  mockPlayer.currentTime = 40;
  await fireEvent.press(screen.getAllByLabelText("Play again")[0]);
  expect(mockPlayer.currentTime).toBe(0);
  expect(mockPlayer.play).toHaveBeenCalledTimes(2);
});
