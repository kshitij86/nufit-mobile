import React, { useRef, useState } from "react";
import { Alert, TextInput, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";
import { HorizontalLogo } from "../components/brand/BrandLockup";
import ScreenScaffold from "../components/ScreenScaffold";
import PillButton, { TextButton } from "../components/PillButton";
import TextField from "../components/TextField";
import { Body, Eyebrow, Heading } from "../components/Primitives";
import { useAuth } from "../state/Auth";
import { userMessage } from "../services/http";
import { RootNav, RootStackParamList } from "../navigation/types";

// Logging in with a code sent to the phone is switched off for now; it's kept, commented out,
// in PhoneLogin.tsx.

/**
 * The first logged-out screen: a username (email or mobile number) and a password. The API reads a
 * number without a country code as Indian.
 */
export default function Login() {
  const navigation = useNavigation<RootNav>();
  const { params } = useRoute<RouteProp<RootStackParamList, "Login">>();
  const { signIn } = useAuth();
  const [username, setUsername] = useState(params?.username ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const canSubmit = username.trim().length > 0 && password.length > 0;

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    try {
      // On success the app switches to the signed-in screens.
      await signIn(username.trim(), password);
    } catch (e) {
      setError(userMessage(e));
      setBusy(false);
    }
  };

  const forgotPassword = () =>
    Alert.alert(
      "Forgot your password?",
      "Contact Dr. Kanika's team and they'll help you reset it."
    );

  return (
    <ScreenScaffold
      footer={
        <>
          <PillButton label="Log in" loading={busy} disabled={!canSubmit} onPress={submit} />
          <PillButton
            label="Create account"
            variant="outline"
            disabled={busy}
            onPress={() => navigation.navigate("Register")}
          />
        </>
      }
    >
      <View style={{ marginTop: 24, marginBottom: 28 }}>
        <View style={{ marginBottom: 28 }}>
          <HorizontalLogo size={56} />
        </View>
        <Eyebrow>Welcome back</Eyebrow>
        <Heading size={28}>Log in to your account</Heading>
      </View>

      <View style={{ gap: 16 }}>
        <TextField
          label="Username"
          value={username}
          onChangeText={(text) => {
            setUsername(text);
            setError(null);
          }}
          placeholder="Email or mobile number"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!busy}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setError(null);
          }}
          placeholder="Your password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={!busy}
        />
      </View>

      <View style={{ marginTop: 12, alignItems: "flex-end" }}>
        <TextButton label="Forgot password?" onPress={busy ? undefined : forgotPassword} />
      </View>

      {error && (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start", marginTop: 16 }}>
          <Ionicons name="alert-circle" size={18} color={colors.coralInk} style={{ marginTop: 2 }} />
          <Body color={colors.coralInk} size={14} style={{ flex: 1 }}>
            {error}
          </Body>
        </View>
      )}
      {busy && (
        <Body size={13} style={{ marginTop: 16 }}>
          Signing you in. The first sign-in can take a few seconds.
        </Body>
      )}
    </ScreenScaffold>
  );
}
