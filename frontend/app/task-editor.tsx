// Add / Edit Task screen (presented as a modal from the tabs).
import React, { useEffect, useState } from "react";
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
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, spacing, priorityColor } from "@/src/theme";
import { useAuth } from "@/src/auth";
import { api, Task } from "@/src/api";
import { hap } from "@/src/haptics";

const CATEGORIES = ["General", "Work", "Personal", "Shopping", "Health", "Learning"];
const PRIORITIES: { key: "low" | "medium" | "high"; label: string }[] = [
  { key: "low", label: "Low" },
  { key: "medium", label: "Medium" },
  { key: "high", label: "High" },
];

export default function TaskEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isEdit = !!id;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [category, setCategory] = useState("General");
  const [scheduledAt, setScheduledAt] = useState<Date | null>(null);
  const [deadline, setDeadline] = useState<Date | null>(null);

  const [pickerFor, setPickerFor] = useState<"scheduled" | "deadline" | null>(null);
  const [pickerMode, setPickerMode] = useState<"date" | "time">("date");

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load existing task if editing
  useEffect(() => {
    (async () => {
      if (!isEdit || !token) return;
      try {
        const list = await api.listTasks(token);
        const t = list.find((x) => x.id === id);
        if (t) {
          setTitle(t.title);
          setDescription(t.description || "");
          setPriority(t.priority);
          setCategory(t.category || "General");
          setScheduledAt(t.scheduled_at ? new Date(t.scheduled_at) : null);
          setDeadline(t.deadline ? new Date(t.deadline) : null);
        }
      } catch (e: any) {
        setError(e?.message || "Failed to load task");
      } finally {
        setLoading(false);
      }
    })();
  }, [id, token, isEdit]);

  const save = async () => {
    if (!token) return;
    setError(null);
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    setSaving(true);
    hap.light();
    try {
      const payload: Partial<Task> = {
        title: title.trim(),
        description: description.trim(),
        priority,
        category,
        scheduled_at: scheduledAt ? scheduledAt.toISOString() : null,
        deadline: deadline ? deadline.toISOString() : null,
      };
      if (isEdit && id) {
        await api.updateTask(token, id, payload);
      } else {
        await api.createTask(token, payload);
      }
      hap.success();
      router.back();
    } catch (e: any) {
      setError(e?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!isEdit || !id || !token) return;
    hap.medium();
    try {
      await api.deleteTask(token, id);
      router.back();
    } catch (e: any) {
      setError(e?.message || "Failed to delete");
    }
  };

  const openPicker = (which: "scheduled" | "deadline", mode: "date" | "time") => {
    setPickerFor(which);
    setPickerMode(mode);
  };

  const onPickerChange = (_e: any, selected?: Date) => {
    const target = pickerFor;
    // On Android the picker dismisses immediately.
    if (Platform.OS === "android") setPickerFor(null);
    if (!selected || !target) return;
    if (target === "scheduled") {
      setScheduledAt((prev) => mergeDate(prev, selected, pickerMode));
    } else {
      setDeadline((prev) => mergeDate(prev, selected, pickerMode));
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.container}
    >
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="editor-close" onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="close" size={24} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>{isEdit ? "Edit task" : "New task"}</Text>
        {isEdit ? (
          <Pressable testID="editor-delete" onPress={remove} hitSlop={12}>
            <Ionicons name="trash-outline" size={22} color={colors.error} />
          </Pressable>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.form}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TextInput
          testID="editor-title"
          value={title}
          onChangeText={setTitle}
          placeholder="What needs doing?"
          placeholderTextColor={colors.onSurfaceSecondary}
          style={styles.titleInput}
          autoFocus={!isEdit}
        />
        <TextInput
          testID="editor-description"
          value={description}
          onChangeText={setDescription}
          placeholder="Add a note (optional)"
          placeholderTextColor={colors.onSurfaceSecondary}
          multiline
          style={styles.descInput}
        />

        <Text style={styles.label}>Priority</Text>
        <View style={styles.segment}>
          {PRIORITIES.map((p) => {
            const active = priority === p.key;
            return (
              <Pressable
                key={p.key}
                testID={`editor-priority-${p.key}`}
                onPress={() => {
                  hap.selection();
                  setPriority(p.key);
                }}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: colors.surfaceTertiary, borderColor: priorityColor[p.key] },
                ]}
              >
                <View style={[styles.prDot, { backgroundColor: priorityColor[p.key] }]} />
                <Text style={[styles.segmentText, active && { color: colors.onSurface }]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Category</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContent}
        >
          {CATEGORIES.map((c) => {
            const active = category === c;
            return (
              <Pressable
                key={c}
                testID={`editor-category-${c}`}
                onPress={() => {
                  hap.selection();
                  setCategory(c);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>Start (date-time)</Text>
        <DateRow
          value={scheduledAt}
          onOpenDate={() => openPicker("scheduled", "date")}
          onOpenTime={() => openPicker("scheduled", "time")}
          onClear={() => setScheduledAt(null)}
          testID="scheduled"
        />

        <Text style={styles.label}>Deadline</Text>
        <DateRow
          value={deadline}
          onOpenDate={() => openPicker("deadline", "date")}
          onOpenTime={() => openPicker("deadline", "time")}
          onClear={() => setDeadline(null)}
          testID="deadline"
        />

        {error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          testID="editor-save"
          onPress={save}
          disabled={saving}
          style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.9 }]}
        >
          {saving ? (
            <ActivityIndicator color={colors.onBrandPrimary} />
          ) : (
            <Text style={styles.saveText}>{isEdit ? "Save changes" : "Add task"}</Text>
          )}
        </Pressable>
      </View>

      {pickerFor && Platform.OS !== "web" && (
        <DateTimePicker
          value={
            (pickerFor === "scheduled" ? scheduledAt : deadline) || new Date()
          }
          mode={pickerMode}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={onPickerChange}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function mergeDate(prev: Date | null, next: Date, mode: "date" | "time"): Date {
  const base = prev ? new Date(prev) : new Date();
  if (mode === "date") {
    base.setFullYear(next.getFullYear(), next.getMonth(), next.getDate());
  } else {
    base.setHours(next.getHours(), next.getMinutes(), 0, 0);
  }
  return base;
}

function DateRow({
  value,
  onOpenDate,
  onOpenTime,
  onClear,
  testID,
}: {
  value: Date | null;
  onOpenDate: () => void;
  onOpenTime: () => void;
  onClear: () => void;
  testID: string;
}) {
  return (
    <View style={styles.dateRow}>
      <Pressable
        testID={`editor-${testID}-date`}
        style={styles.dateBtn}
        onPress={onOpenDate}
      >
        <Ionicons name="calendar-outline" size={16} color={colors.onSurfaceSecondary} />
        <Text style={styles.dateText}>
          {value ? value.toLocaleDateString() : "Pick date"}
        </Text>
      </Pressable>
      <Pressable
        testID={`editor-${testID}-time`}
        style={styles.dateBtn}
        onPress={onOpenTime}
      >
        <Ionicons name="time-outline" size={16} color={colors.onSurfaceSecondary} />
        <Text style={styles.dateText}>
          {value
            ? value.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "Pick time"}
        </Text>
      </Pressable>
      {value && (
        <Pressable
          testID={`editor-${testID}-clear`}
          onPress={onClear}
          hitSlop={12}
          style={styles.clearBtn}
        >
          <Ionicons name="close" size={16} color={colors.onSurfaceSecondary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  centered: { alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  headerTitle: {
    color: colors.onSurface,
    fontSize: 16,
    fontWeight: "500",
  },
  form: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  titleInput: {
    color: colors.onSurface,
    fontSize: 24,
    fontWeight: "500",
    paddingVertical: spacing.md,
  },
  descInput: {
    color: colors.onSurface,
    fontSize: 14,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    minHeight: 90,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    letterSpacing: 1,
    fontWeight: "500",
    marginTop: spacing.md,
  },
  segment: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "transparent",
  },
  segmentText: { color: colors.onSurfaceSecondary, fontSize: 13, fontWeight: "500" },
  prDot: { width: 8, height: 8, borderRadius: 4 },

  chipsContent: { gap: spacing.sm, paddingVertical: spacing.xs },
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

  dateRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  dateBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    height: 48,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateText: { color: colors.onSurface, fontSize: 13 },
  clearBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },

  error: { color: colors.error, fontSize: 13, marginTop: spacing.sm },

  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  saveBtn: {
    backgroundColor: colors.brandPrimary,
    height: 56,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { color: colors.onBrandPrimary, fontSize: 16, fontWeight: "500" },
});
