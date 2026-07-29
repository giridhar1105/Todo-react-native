// Profile / account screen.
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { colors, radius, spacing } from "@/src/theme";
import { useAuth } from "@/src/auth";
import { api } from "@/src/api";
import { hap } from "@/src/haptics";

export default function ProfileScreen() {
  const { user, token, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<{
    total: number;
    completed: number;
    active: number;
    high_priority_active: number;
    completion_rate: number;
  } | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const s = await api.stats(token);
      setStats(s);
    } catch {}
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const initial = (user?.name || user?.email || "?").charAt(0).toUpperCase();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 140 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.headerWrap, { paddingTop: insets.top + spacing.md }]}>
        <LinearGradient
          colors={[colors.brandTertiary, colors.surface]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.name} testID="profile-name">
          {user?.name || "TaskOrbit User"}
        </Text>
        <Text style={styles.email} testID="profile-email">
          {user?.email}
        </Text>
      </View>

      <View style={styles.statsGrid}>
        <StatCell label="Total" value={stats?.total ?? 0} />
        <StatCell label="Active" value={stats?.active ?? 0} />
        <StatCell label="Completed" value={stats?.completed ?? 0} />
        <StatCell
          label="Completion"
          value={`${stats?.completion_rate ?? 0}%`}
          highlight
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>

        <Row icon="flame-outline" label="High priority active" value={String(stats?.high_priority_active ?? 0)} />
        <Row icon="calendar-outline" label="Member since" value={user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"} />

        <Pressable
          testID="logout-button"
          onPress={() => {
            hap.medium();
            logout();
          }}
          style={({ pressed }) => [styles.logoutRow, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.error} />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function StatCell({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
}) {
  return (
    <View style={[styles.statCell, highlight && styles.statCellHi]}>
      <Text style={[styles.statValue, highlight && { color: colors.onBrandPrimary }]}>
        {value}
      </Text>
      <Text style={[styles.statLabel, highlight && { color: colors.onBrandPrimary, opacity: 0.8 }]}>
        {label}
      </Text>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: string;
}) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.onSurfaceSecondary} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  headerWrap: {
    alignItems: "center",
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  avatarText: { color: colors.onBrandPrimary, fontSize: 36, fontWeight: "500" },
  name: { color: colors.onSurface, fontSize: 20, fontWeight: "500" },
  email: { color: colors.onSurfaceSecondary, fontSize: 13, marginTop: 4 },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: spacing.xl,
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  statCell: {
    width: "47%",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statCellHi: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  statValue: { color: colors.onSurface, fontSize: 24, fontWeight: "500" },
  statLabel: { color: colors.onSurfaceSecondary, fontSize: 12, marginTop: 4 },

  section: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.xl,
  },
  sectionTitle: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    letterSpacing: 1,
    marginBottom: spacing.md,
    fontWeight: "500",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowLabel: { flex: 1, color: colors.onSurface, fontSize: 14 },
  rowValue: { color: colors.onSurfaceSecondary, fontSize: 13 },
  logoutRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logoutText: { color: colors.error, fontSize: 14, fontWeight: "500" },
});
