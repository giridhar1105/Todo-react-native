// TaskCard component — a single row in the tasks list with swipe actions.
import React from "react";
import { StyleSheet, Text, View, Pressable, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Swipeable, RectButton } from "react-native-gesture-handler";
import { colors, radius, spacing, priorityColor } from "@/src/theme";
import { Task } from "@/src/api";
import { hap } from "@/src/haptics";

type Props = {
  task: Task;
  onToggle: (task: Task) => void;
  onDelete: (task: Task) => void;
  onEdit: (task: Task) => void;
};

function formatDeadline(iso?: string | null) {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    const diffMs = d.getTime() - now.getTime();
    const diffH = Math.round(diffMs / (1000 * 60 * 60));
    if (diffH < 0) return `Overdue • ${d.toLocaleDateString()}`;
    if (diffH < 24) return `Due in ${diffH}h`;
    const diffD = Math.round(diffH / 24);
    if (diffD < 7) return `Due in ${diffD}d`;
    return `Due ${d.toLocaleDateString()}`;
  } catch {
    return null;
  }
}

export default function TaskCard({ task, onToggle, onDelete, onEdit }: Props) {
  const deadlineText = formatDeadline(task.deadline);
  const isOverdue =
    !!task.deadline &&
    !task.completed &&
    new Date(task.deadline).getTime() < Date.now();

  const renderRightActions = () => (
    <RectButton
      testID={`task-delete-swipe-${task.id}`}
      style={styles.deleteAction}
      onPress={() => {
        hap.medium();
        onDelete(task);
      }}
    >
      <Ionicons name="trash-outline" size={22} color={colors.onError} />
      <Text style={styles.deleteText}>Delete</Text>
    </RectButton>
  );

  const renderLeftActions = () => (
    <RectButton
      testID={`task-complete-swipe-${task.id}`}
      style={styles.completeAction}
      onPress={() => {
        hap.success();
        onToggle(task);
      }}
    >
      <Ionicons name="checkmark-done" size={22} color={colors.onBrandPrimary} />
      <Text style={styles.completeText}>
        {task.completed ? "Undo" : "Done"}
      </Text>
    </RectButton>
  );

  // On web Swipeable is a no-op; use the row directly.
  const Wrapper: any = Platform.OS === "web" ? View : Swipeable;
  const wrapperProps =
    Platform.OS === "web"
      ? {}
      : { renderRightActions, renderLeftActions, friction: 2, overshootFriction: 8 };

  return (
    <Wrapper {...wrapperProps}>
      <Pressable
        testID={`task-card-${task.id}`}
        onPress={() => onEdit(task)}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
      >
        <Pressable
          testID={`task-toggle-${task.id}`}
          onPress={() => {
            hap.selection();
            onToggle(task);
          }}
          hitSlop={12}
          style={[
            styles.checkbox,
            task.completed && { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
          ]}
        >
          {task.completed && (
            <Ionicons name="checkmark" size={16} color={colors.onBrandPrimary} />
          )}
        </Pressable>

        <View style={{ flex: 1 }}>
          <Text
            style={[styles.title, task.completed && styles.titleDone]}
            numberOfLines={1}
          >
            {task.title}
          </Text>
          {!!task.description && (
            <Text style={styles.desc} numberOfLines={1}>
              {task.description}
            </Text>
          )}
          <View style={styles.metaRow}>
            <View
              style={[
                styles.priorityDot,
                { backgroundColor: priorityColor[task.priority] || colors.info },
              ]}
            />
            <Text style={styles.metaText}>
              {task.priority.toUpperCase()}
            </Text>
            {!!task.category && (
              <>
                <View style={styles.metaDivider} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {task.category}
                </Text>
              </>
            )}
            {deadlineText && (
              <>
                <View style={styles.metaDivider} />
                <Ionicons
                  name="time-outline"
                  size={12}
                  color={isOverdue ? colors.error : colors.onSurfaceSecondary}
                />
                <Text
                  style={[
                    styles.metaText,
                    isOverdue && { color: colors.error },
                  ]}
                  numberOfLines={1}
                >
                  {deadlineText}
                </Text>
              </>
            )}
          </View>
        </View>

        <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceSecondary} />
      </Pressable>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    minHeight: 76,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "500",
  },
  titleDone: {
    color: colors.onSurfaceSecondary,
    textDecorationLine: "line-through",
  },
  desc: {
    color: colors.onSurfaceSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.sm,
    flexWrap: "wrap",
  },
  priorityDot: { width: 6, height: 6, borderRadius: 3 },
  metaText: { color: colors.onSurfaceSecondary, fontSize: 11, fontWeight: "500", letterSpacing: 0.4 },
  metaDivider: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
  },
  deleteAction: {
    backgroundColor: colors.error,
    justifyContent: "center",
    alignItems: "center",
    width: 96,
    marginLeft: spacing.sm,
    borderRadius: radius.md,
  },
  deleteText: { color: colors.onError, fontSize: 12, fontWeight: "500", marginTop: 4 },
  completeAction: {
    backgroundColor: colors.brandPrimary,
    justifyContent: "center",
    alignItems: "center",
    width: 96,
    marginRight: spacing.sm,
    borderRadius: radius.md,
  },
  completeText: { color: colors.onBrandPrimary, fontSize: 12, fontWeight: "500", marginTop: 4 },
});
