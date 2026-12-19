import React from "react";
import { render, screen } from "@testing-library/react-native";
import ProgrammeArt from "../ProgrammeArt";
import WelcomeArt from "../WelcomeArt";
import { welcomeArt } from "../../assets/welcomeArt";
import { programmeArt, type ProgrammeArtKey } from "../../assets/programmeArt";
import { Programme } from "../../types";

const programme = (art: ProgrammeArtKey | null): Programme => ({
  id: "p",
  name: "Programme",
  category: "Category",
  weeks: 12,
  weeksLabel: "12 weeks",
  priceLabel: "₹1",
  price: 1,
  cadence: "",
  tintBg: "#FBEAF0",
  tintInk: "#9E3F5F",
  artLabel: "CATEGORY",
  art,
  blurb: "",
  includes: [],
  stats: [],
});

test.each(Object.keys(programmeArt) as ProgrammeArtKey[])("%s renders with its description", async (key) => {
  await render(<ProgrammeArt programme={programme(key)} style={{ height: 150 }} />);
  expect(screen.getByLabelText(programmeArt[key].alt)).toBeTruthy();
});

test("a programme with no matching illustration shows its tint and category", async () => {
  await render(<ProgrammeArt programme={programme(null)} style={{ height: 150 }} label />);
  expect(screen.getByTestId("programme-art-fallback")).toBeTruthy();
  expect(screen.getByText("CATEGORY")).toBeTruthy();
});

test("the welcome illustration renders with its description", async () => {
  await render(<WelcomeArt style={{ height: 300 }} />);
  expect(screen.getByLabelText(welcomeArt.alt)).toBeTruthy();
});
