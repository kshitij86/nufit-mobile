import React, { useState } from "react";
import { Pressable, Text, TextInput, TextInputProps, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";

/**
 * A labelled text input. A password field (`secureTextEntry`) gets an eye button to show or hide
 * what's typed; it starts hidden.
 */
export default function TextField({
  label,
  error,
  hint,
  prefix,
  ...props
}: TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  /** Rendered inside the field's border, before the input (e.g. a country code picker). */
  prefix?: React.ReactNode;
  ref?: React.Ref<React.ComponentRef<typeof TextInput>>;
}) {
  const [focused, setFocused] = useState(false);
  const secret = !!props.secureTextEntry;
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: "Nunito_700Bold", fontSize: 13, color: colors.secondary }}>{label}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: colors.card,
          borderRadius: 16,
          borderWidth: 1.5,
          borderColor: error ? colors.coralInk : focused ? colors.rose : colors.hairline,
        }}
      >
        {prefix}
        <TextInput
          placeholderTextColor={colors.faint}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            paddingVertical: 14,
            paddingHorizontal: 16,
            fontFamily: "Nunito_600SemiBold",
            fontSize: 15,
            color: colors.ink,
          }}
          {...props}
          secureTextEntry={secret && !revealed}
        />
        {secret && (
          <Pressable
            onPress={() => setRevealed((r) => !r)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            hitSlop={8}
            style={{ paddingHorizontal: 14, alignSelf: "stretch", justifyContent: "center" }}
          >
            <Ionicons name={revealed ? "eye-off-outline" : "eye-outline"} size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>
      {(error || hint) && (
        <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 12, color: error ? colors.coralInk : colors.muted }}>
          {error ?? hint}
        </Text>
      )}
    </View>
  );
}
