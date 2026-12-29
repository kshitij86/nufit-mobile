import React from "react";
import { render, screen, userEvent } from "@testing-library/react-native";
import TextField from "../TextField";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

test("a password starts hidden and the eye button shows and hides it", async () => {
  const user = userEvent.setup();
  await render(<TextField label="Password" value="s3cret!" secureTextEntry testID="field" />);
  expect(screen.getByTestId("field").props.secureTextEntry).toBe(true);

  await user.press(screen.getByRole("button", { name: "Show password" }));
  expect(screen.getByTestId("field").props.secureTextEntry).toBe(false);

  await user.press(screen.getByRole("button", { name: "Hide password" }));
  expect(screen.getByTestId("field").props.secureTextEntry).toBe(true);
});

test("other fields have no eye button", async () => {
  await render(<TextField label="Email" value="" />);
  expect(screen.queryByRole("button")).toBeNull();
});
