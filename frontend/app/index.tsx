// Root entry — while auth is hydrating we render a branded splash-like view.
// The AuthGate in _layout.tsx redirects to /(auth)/login or /(tabs) once ready.
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "@/src/theme";
import { useAuth } from "@/src/auth";

export default function Index() {
  const { ready } = useAuth();
  return (
    <View style={styles.container} testID="splash-screen">
      <View style={styles.logoBadge}>
        <Text style={styles.logoText}>T</Text>
      </View>
      <Text style={styles.brand}>TaskOrbit</Text>
      <Text style={styles.tagline}>Ship your day.</Text>
      {!ready && (
        <ActivityIndicator color={colors.brandPrimary} style={{ marginTop: spacing.xl }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  logoText: {
    fontSize: 36,
    fontWeight: "500",
    color: colors.onBrandPrimary,
  },
  brand: {
    color: colors.onSurface,
    fontSize: 24,
    fontWeight: "500",
    letterSpacing: 0.5,
  },
  tagline: {
    color: colors.onSurfaceSecondary,
    fontSize: 14,
    marginTop: spacing.xs,
  },
});
