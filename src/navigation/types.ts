import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { CompositeNavigationProp } from "@react-navigation/native";
import { StepVideo } from "../types";

export type RootStackParamList = {
  /** `username` pre-fills the username field (an email or mobile number). */
  Login: { username?: string } | undefined;
  /** Pre-fills the mobile number: `country` is its ISO code (India if left out), `phone` the digits without the country code. */
  Register: { phone?: string; country?: string } | undefined;
  Welcome: undefined;
  Quiz: undefined;
  Match: undefined;
  Plans: undefined;
  AlmostThere: undefined;
  Consent: undefined;
  Checkout: undefined;
  Questionnaire: undefined;
  Measure: undefined;
  MeasureDone: undefined;
  Mood: undefined;
  /** Optionally opens a given tab, e.g. `{ screen: "Today" }`. */
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  Player: { sessionId: string };
  /** One exercise's clip, opened from a workout's list. */
  ExercisePlayer: { name: string; cue: string; video: StepVideo };
  Recipe: { recipeId: string };
  Sleep: undefined;
  Circle: undefined;
  Milestones: undefined;
  Streak: undefined;
  Reminders: undefined;
  Profile: undefined;
  Investigations: undefined;
};

/** The screens the member navigator can open on. */
export type MemberStartRoute = Extract<keyof RootStackParamList, "Measure" | "MainTabs">;

export type MainTabParamList = {
  Today: undefined;
  Move: undefined;
  Kitchen: undefined;
  Journey: undefined;
};

export type RootNav = NativeStackNavigationProp<RootStackParamList>;

export type TabNav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;
