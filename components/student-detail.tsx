import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useStudents } from "../context/students-context";
import { Student } from "../data/students";
import { api } from "../services/api";
import { showAlert } from "../services/alert";

interface StudentDetailProps {
    student: Student;
}

export default function StudentDetail({ student }: StudentDetailProps) {
    const { dispatch } = useStudents();

    // Edit mode state (Feature 2)
    const [isEditing, setIsEditing] = useState(false);
    const [bioDraft, setBioDraft] = useState(student.bio);
    const [isSaving, setIsSaving] = useState(false);

    // Refresh state (Feature 1)
    const [refreshError, setRefreshError] = useState(false);

    // Feature 1: when the card opens (or a different student is shown),
    // refetch that student from GET /students/:id so we show the freshest
    // server data. The result goes into the context, which stays the single
    // source of truth, so `student` (a prop from the context) updates itself.
    useEffect(() => {
        let cancelled = false;
        setRefreshError(false);
        setIsEditing(false); // switching student closes edit mode

        api.get<Student>(`/students/${student.id}`)
            .then(({ data }) => {
                if (!cancelled) dispatch({ type: "UPDATE_STUDENT", payload: data });
            })
            .catch(() => {
                // Keep showing the cached copy, but tell the user it may be old
                if (!cancelled) setRefreshError(true);
            });

        return () => {
            cancelled = true; // ignore a late response for a student that is no longer shown
        };
    }, [student.id, dispatch]);

    // Feature 2: PATCH only the bio, then dispatch the updated student the server returns
    const startEditing = () => {
        setBioDraft(student.bio);
        setIsEditing(true);
    };

    const saveBio = async () => {
        const bio = bioDraft.trim();
        if (bio.length < 10) {
            showAlert("Invalid bio", "Bio must be at least 10 characters.");
            return;
        }
        setIsSaving(true);
        try {
            const { data } = await api.patch<Student>(`/students/${student.id}`, { bio });
            dispatch({ type: "UPDATE_STUDENT", payload: data });
            setIsEditing(false);
        } catch {
            showAlert("Error", "Could not update bio. Is the server running?");
        } finally {
            setIsSaving(false);
        }
    };

    const removeStudent = async () => {
        try {
            await api.delete(`/students/${student.id}`);
            // Only remove from context after the server confirms
            dispatch({ type: "REMOVE_STUDENT", payload: student.id });
        } catch {
            showAlert("Error", "Could not remove student. Is the server running?");
        }
    };

    // Ask for confirmation, then remove the student.
    // Alert.alert does nothing in the web browser, so on web we use the
    // browser's own confirm dialog instead.
    const handleRemove = () => {
        const message = `Remove ${student.name} from the directory?`;

        if (Platform.OS === "web") {
            if (window.confirm(message)) {
                removeStudent();
            }
            return;
        }

        Alert.alert("Remove Student", message, [
            { text: "Cancel", style: "cancel" },
            { text: "Remove", style: "destructive", onPress: removeStudent },
        ]);
    };

    return (
        <View style={styles.card}>
            {/* Header row: name + department */}
            <Text style={styles.name}>{student.name}</Text>
            <Text style={styles.department}>{student.department}</Text>
            <Text style={styles.idBadge}>ID: {student.studentId}</Text>

            <View style={styles.divider} />

            {/* Bio */}
            <View style={styles.aboutHeader}>
                <Text style={[styles.sectionLabel, { marginBottom: 0 }]}>About</Text>
                {!isEditing && (
                    <Pressable onPress={startEditing}>
                        <Text style={styles.editLink}>Edit Bio</Text>
                    </Pressable>
                )}
            </View>
            {isEditing ? (
                <View style={styles.editBox}>
                    <TextInput style={styles.bioInput} value={bioDraft} onChangeText={setBioDraft} multiline editable={!isSaving} placeholder="Write a short bio..." />
                    <View style={styles.editActions}>
                        <Pressable style={styles.cancelButton} onPress={() => setIsEditing(false)} disabled={isSaving}>
                            <Text style={styles.cancelText}>Cancel</Text>
                        </Pressable>
                        <Pressable style={[styles.saveButton, isSaving && styles.saveButtonDisabled]} onPress={saveBio} disabled={isSaving}>
                            <Text style={styles.saveText}>{isSaving ? "Saving..." : "Save"}</Text>
                        </Pressable>
                    </View>
                </View>
            ) : (
                <Text style={styles.bio}>{student.bio}</Text>
            )}
            {refreshError && <Text style={styles.refreshError}>Could not refresh from the server. Showing saved data.</Text>}

            {/* Skills */}
            <Text style={styles.sectionLabel}>Skills</Text>
            <View style={styles.skillsRow}>
                {student.skills.map((skill, index) => (
                    <View key={index} style={styles.skillBadge}>
                        <Text style={styles.skillText}>{skill}</Text>
                    </View>
                ))}
            </View>

            {/* Remove this student from the directory (DELETE on the server) */}
            <Pressable style={styles.removeButton} onPress={handleRemove}>
                <Text style={styles.removeText}>Remove from Directory</Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        margin: 12,
        padding: 20,
        backgroundColor: "#FFFFFF",
        borderRadius: 14,
        elevation: 3,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
    },
    name: {
        fontSize: 18,
        fontWeight: "bold",
        color: "#0D1F4E",
        marginBottom: 2,
    },
    department: {
        fontSize: 13,
        color: "#0D9488",
        marginBottom: 6,
    },
    idBadge: {
        fontSize: 11,
        color: "#0D9488",
        backgroundColor: "#E1F5EE",
        alignSelf: "flex-start",
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 20,
        overflow: "hidden",
        marginBottom: 14,
    },
    divider: {
        height: 1,
        backgroundColor: "#F1F5F9",
        marginBottom: 14,
    },
    sectionLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: "#94A3B8",
        textTransform: "uppercase",
        letterSpacing: 1,
        marginBottom: 6,
    },
    bio: {
        fontSize: 13,
        color: "#64748B",
        lineHeight: 20,
        marginBottom: 14,
    },
    skillsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    skillBadge: {
        backgroundColor: "#EFF6FF",
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: "#BFDBFE",
    },
    skillText: {
        fontSize: 12,
        color: "#1D4ED8",
        fontWeight: "500",
    },
    aboutHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 6,
    },
    editLink: { fontSize: 12, fontWeight: "600", color: "#0D9488" },
    editBox: { marginBottom: 14 },
    bioInput: {
        backgroundColor: "#F1F5F9",
        borderRadius: 8,
        padding: 10,
        fontSize: 13,
        color: "#1E293B",
        minHeight: 70,
        textAlignVertical: "top",
    },
    editActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 8 },
    cancelButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: "#CBD5E1" },
    cancelText: { fontSize: 13, color: "#64748B", fontWeight: "600" },
    saveButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: "#0D9488" },
    saveButtonDisabled: { backgroundColor: "#CBD5E1" },
    saveText: { fontSize: 13, color: "#FFFFFF", fontWeight: "700" },
    refreshError: { fontSize: 11, color: "#EF4444", marginBottom: 10 },
    removeButton: {
        marginTop: 16,
        paddingVertical: 10,
        alignItems: "center",
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#EF4444",
    },
    removeText: {
        color: "#EF4444",
        fontSize: 13,
        fontWeight: "600",
    },
});
