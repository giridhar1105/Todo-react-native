// Reusable Auth form used by both Login and Signup screens.
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { colors, radius, spacing } from "@/src/theme";
import { useAuth } from "@/src/auth";
import { hap } from "@/src/haptics";

type Props = {
  mode: "login" | "signup";
};

const HERO =
  "https://images.unsplash.com/photo-1517241034903-9a4c3ab12f00?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAxODF8MHwxfHNlYXJjaHwyfHxkYXJrJTIwYWJzdHJhY3QlMjBnZW9tZXRyaWMlMjB0ZXh0dXJlJTIwYmFja2dyb3VuZHxlbnwwfHx8fDE3ODUzMDY2NTh8MA&ixlib=rb-4.1.0&q=85";

export default function AuthForm({ mode }: Props) {
  const { login, register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLogin = mode === "login";

  const submit = async () => {
    if (loading) return;
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError("Email and password are required.");
      return;
    }
    if (!isLogin && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    hap.light();
    try {
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password, name.trim() || undefined);
      }
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.surface }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Image source={HERO} style={styles.heroImg} contentFit="cover" />
          <LinearGradient
            colors={["transparent", "rgba(10,10,10,0.7)", colors.surface]}
            style={styles.scrim}
          />
          <View style={styles.heroContent}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoText}>T</Text>
            </View>
            <Text style={styles.brand}>TaskOrbit</Text>
            <Text style={styles.tagline}>
              {isLogin ? "Welcome back. Let's get things done." : "Create your account. Own your day."}
            </Text>
          </View>
        </View>

        <View style={styles.form}>
          {!isLogin && (
            <View style={styles.inputWrap}>
              <Ionicons name="person-outline" size={18} color={colors.onSurfaceSecondary} />
              <TextInput
                testID="auth-name-input"
                value={name}
                onChangeText={setName}
                placeholder="Name (optional)"
                placeholderTextColor={colors.onSurfaceSecondary}
                style={styles.input}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={styles.inputWrap}>
            <Ionicons name="mail-outline" size={18} color={colors.onSurfaceSecondary} />
            <TextInput
              testID="auth-email-input"
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={colors.onSurfaceSecondary}
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputWrap}>
            <Ionicons name="lock-closed-outline" size={18} color={colors.onSurfaceSecondary} />
            <TextInput
              testID="auth-password-input"
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.onSurfaceSecondary}
              style={styles.input}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <Pressable
              testID="auth-toggle-password"
              onPress={() => setShowPassword((s) => !s)}
              hitSlop={12}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={18}
                color={colors.onSurfaceSecondary}
              />
            </Pressable>
          </View>

          {error && (
            <Text testID="auth-error" style={styles.error}>
              {error}
            </Text>
          )}

          <Pressable
            testID="auth-submit-button"
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.9 }]}
            onPress={submit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.onBrandPrimary} />
            ) : (
              <Text style={styles.ctaText}>{isLogin ? "Log in" : "Create account"}</Text>
            )}
          </Pressable>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>
              {isLogin ? "New here?" : "Already have an account?"}
            </Text>
            <Link
              href={isLogin ? "/(auth)/signup" : "/(auth)/login"}
              replace
              asChild
            >
              <Pressable testID="auth-switch-mode" hitSlop={12}>
                <Text style={styles.switchLink}>
                  {isLogin ? "Create account" : "Log in"}
                </Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { height: 300, position: "relative" },
  heroImg: { width: "100%", height: "100%" },
  scrim: { ...StyleSheet.absoluteFillObject },
  heroContent: {
    position: "absolute",
    bottom: spacing.xl,
    left: spacing.xl,
    right: spacing.xl,
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  logoText: {
    fontSize: 22,
    fontWeight: "500",
    color: colors.onBrandPrimary,
  },
  brand: {
    color: colors.onSurface,
    fontSize: 28,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
  tagline: {
    color: colors.onSurfaceSecondary,
    fontSize: 14,
    marginTop: spacing.xs,
  },
  form: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    height: 56,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 15,
    height: "100%",
  },
  cta: {
    marginTop: spacing.sm,
    backgroundColor: colors.brandPrimary,
    borderRadius: radius.md,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    color: colors.onBrandPrimary,
    fontSize: 16,
    fontWeight: "500",
  },
  error: {
    color: colors.error,
    fontSize: 13,
    marginTop: -spacing.xs,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  switchLabel: {
    color: colors.onSurfaceSecondary,
    fontSize: 14,
  },
  switchLink: {
    color: colors.brandPrimary,
    fontSize: 14,
    fontWeight: "500",
  },
});
