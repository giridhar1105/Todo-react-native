// Home / Task Dashboard screen.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, spacing } from "@/src/theme";
import { useAuth } from "@/src/auth";
import { api, Task } from "@/src/api";
import { smartSort } from "@/src/sort";
import TaskCard from "@/src/components/TaskCard";
import { hap } from "@/src/haptics";

type Filter = "all" | "active" | "completed" | "high";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "high", label: "High Priority" },
];

export default function TasksScreen() {
  const { token, user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const data = await api.listTasks(token);
      setTasks(data);
    } catch (e: any) {
      setError(e?.message || "Failed to load tasks");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  // Also refresh whenever this tab regains focus (e.g. after closing task-editor).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const filtered = useMemo(() => {
    let list = tasks;
    if (filter === "active") list = list.filter((t) => !t.completed);
    else if (filter === "completed") list = list.filter((t) => t.completed);
    else if (filter === "high") list = list.filter((t) => t.priority === "high" && !t.completed);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          (t.category || "").toLowerCase().includes(q)
      );
    }
    return smartSort(list);
  }, [tasks, filter, search]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const active = total - completed;
    const pct = total ? Math.round((completed / total) * 100) : 0;
    return { total, completed, active, pct };
  }, [tasks]);

  const toggle = async (t: Task) => {
    if (!token) return;
    // optimistic update
    setTasks((prev) =>
      prev.map((p) => (p.id === t.id ? { ...p, completed: !p.completed } : p))
    );
    try {
      await api.toggleTask(token, t.id);
    } catch {
      load();
    }
  };

  const remove = async (t: Task) => {
    if (!token) return;
    setTasks((prev) => prev.filter((p) => p.id !== t.id));
    try {
      await api.deleteTask(token, t.id);
    } catch {
      load();
    }
  };

  const edit = (t: Task) => {
    router.push({ pathname: "/task-editor", params: { id: t.id } });
  };

  const addNew = () => {
    hap.light();
    router.push("/task-editor");
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>Hey, {user?.name || "there"} 👋</Text>
          <Text style={styles.headline}>Your day, on track.</Text>
        </View>
      </View>

      {/* Progress card */}
      <View style={styles.statsCard} testID="stats-card">
        <View style={{ flex: 1 }}>
          <Text style={styles.statsLabel}>Progress</Text>
          <Text style={styles.statsValue}>{stats.pct}%</Text>
          <Text style={styles.statsSub}>
            {stats.completed} of {stats.total} tasks completed
          </Text>
        </View>
        <View style={styles.statsBadge}>
          <Text style={styles.statsBadgeNum}>{stats.active}</Text>
          <Text style={styles.statsBadgeLabel}>active</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={colors.onSurfaceSecondary} />
        <TextInput
          testID="search-input"
          value={search}
          onChangeText={setSearch}
          placeholder="Search tasks, categories..."
          placeholderTextColor={colors.onSurfaceSecondary}
          style={styles.searchInput}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")} hitSlop={12}>
            <Ionicons name="close-circle" size={16} color={colors.onSurfaceSecondary} />
          </Pressable>
        )}
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsRow}
        contentContainerStyle={styles.chipsContent}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              testID={`filter-${f.key}`}
              onPress={() => {
                hap.selection();
                setFilter(f.key);
              }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* List */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brandPrimary} />
        </View>
      ) : (
        <FlatList
          testID="tasks-list"
          data={filtered}
          keyExtractor={(t) => t.id}
          renderItem={({ item }) => (
            <TaskCard task={item} onToggle={toggle} onDelete={remove} onEdit={edit} />
          )}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          contentContainerStyle={{
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.md,
            paddingBottom: 140,
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.brandPrimary}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty} testID="empty-state">
              <View style={styles.emptyBadge}>
                <Ionicons name="sparkles" size={28} color={colors.brandPrimary} />
              </View>
              <Text style={styles.emptyTitle}>All clear!</Text>
              <Text style={styles.emptyText}>
                {search || filter !== "all"
                  ? "No tasks match your filters."
                  : "Tap the + button to add your first task."}
              </Text>
            </View>
          }
        />
      )}

      {error && (
        <View style={styles.errorBar} testID="error-bar">
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Floating Action Button */}
      <Pressable
        testID="add-task-fab"
        onPress={addNew}
        style={({ pressed }) => [
          styles.fab,
          { bottom: 88 + insets.bottom },
          pressed && { transform: [{ scale: 0.96 }] },
        ]}
      >
        <Ionicons name="add" size={28} color={colors.onBrandPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
  },
  hello: { color: colors.onSurfaceSecondary, fontSize: 13 },
  headline: { color: colors.onSurface, fontSize: 24, fontWeight: "500", marginTop: 2 },

  statsCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brandPrimary,
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  statsLabel: {
    color: colors.onBrandPrimary,
    fontSize: 12,
    letterSpacing: 1,
    fontWeight: "500",
    opacity: 0.7,
  },
  statsValue: {
    color: colors.onBrandPrimary,
    fontSize: 42,
    fontWeight: "500",
    marginTop: spacing.xs,
    letterSpacing: -1,
  },
  statsSub: {
    color: colors.onBrandPrimary,
    opacity: 0.8,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  statsBadge: {
    backgroundColor: "rgba(0,0,0,0.15)",
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
  },
  statsBadgeNum: { color: colors.onBrandPrimary, fontSize: 24, fontWeight: "500" },
  statsBadgeLabel: { color: colors.onBrandPrimary, fontSize: 10, opacity: 0.8 },

  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    marginHorizontal: spacing.xl,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    height: 44,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 14,
    height: "100%",
  },

  chipsRow: { marginTop: spacing.md, flexGrow: 0, height: 56 },
  chipsContent: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    alignItems: "center",
  },
  chip: {
    height: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  chipActive: { borderColor: colors.brandPrimary, backgroundColor: colors.brandTertiary },
  chipText: { color: colors.onSurfaceSecondary, fontSize: 13, fontWeight: "500" },
  chipTextActive: { color: colors.onBrandTertiary },

  centered: { flex: 1, alignItems: "center", justifyContent: "center" },

  empty: {
    alignItems: "center",
    padding: spacing.xxxl,
    marginTop: spacing.xl,
  },
  emptyBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  emptyTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "500" },
  emptyText: {
    color: colors.onSurfaceSecondary,
    fontSize: 13,
    marginTop: spacing.xs,
    textAlign: "center",
    maxWidth: 260,
  },

  errorBar: {
    position: "absolute",
    left: spacing.xl,
    right: spacing.xl,
    bottom: 160,
    backgroundColor: colors.error,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  errorText: { color: colors.onError, fontSize: 13 },

  fab: {
    position: "absolute",
    right: spacing.xl,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.brandPrimary,
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
});
