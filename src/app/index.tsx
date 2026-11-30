import { useCameraPermissions } from "expo-camera";
import { useEffect, useState } from "react";
import {
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DesktopVaultCard } from "../components/DesktopVaultCard";
import { QrScannerModal } from "../components/QrScannerModal";
import { parsePairingInput } from "../crypto/offlineCrypto";
import {
    loadPairedDesktops,
    savePairedDesktops,
} from "../services/storageService";
import type { PairedDesktop } from "../types/recovery";

export default function Index() {
  const [pairingInput, setPairingInput] = useState("");
  const [desktops, setDesktops] = useState<PairedDesktop[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => {
    loadPairedDesktops().then(setDesktops);
  }, []);

  const persistDesktops = async (next: PairedDesktop[]) => {
    setDesktops(next);
    await savePairedDesktops(next);
  };

  const saveFromRawPairing = async (raw: string) => {
    setErrorMessage(null);
    setStatusMessage(null);

    const parsed = parsePairingInput(raw);
    if (!parsed) {
      setErrorMessage(
        "Invalid pairing code. Scan the QR code from Acctx → Settings → AcctxM Recovery.",
      );
      return;
    }

    const entry: PairedDesktop = {
      id: `${Date.now()}`,
      desktopName: parsed.desktopName,
      recoveryCode: parsed.recoveryCode,
      totpSecret: parsed.totpSecret,
      registeredAt: new Date().toISOString(),
    };

    try {
      const next = [
        entry,
        ...desktops.filter((d) => d.desktopName !== parsed.desktopName),
      ];
      await persistDesktops(next);
      setPairingInput("");
      setStatusMessage(`Paired "${parsed.desktopName}" for offline recovery.`);
    } catch {
      setErrorMessage("Could not save pairing key to secure storage.");
    }
  };

  const handleOpenScanner = async () => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setErrorMessage(
          "Camera permission is required to scan the Acctx Desktop QR code.",
        );
        return;
      }
    }
    setScannerOpen(true);
  };

  const handleRemove = (item: PairedDesktop) => {
    Alert.alert(
      "Remove Paired Computer?",
      `Remove offline recovery keys for "${item.desktopName}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            const next = desktops.filter((d) => d.id !== item.id);
            await persistDesktops(next);
            setStatusMessage(`Removed "${item.desktopName}".`);
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>AcctxM Recovery</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Pair Acctx Desktop</Text>
          <Text style={styles.cardDesc}>
            In Acctx on your PC, open{" "}
            <Text style={styles.bold}>Settings → AcctxM Recovery</Text>, click{" "}
            <Text style={styles.bold}>Generate QR</Text>, and scan it below:
          </Text>

          <TextInput
            style={styles.input}
            value={pairingInput}
            onChangeText={setPairingInput}
            placeholder="ACCTXM|PC-NAME|XXXX-XXXX-XXXX|..."
            placeholderTextColor="#64748b"
            autoCapitalize="characters"
            autoCorrect={false}
          />

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.primaryBtn, styles.flexBtn]}
              onPress={handleOpenScanner}
            >
              <Text style={styles.primaryBtnText}>Scan QR Code</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryBtn, styles.flexBtn]}
              onPress={() => saveFromRawPairing(pairingInput)}
            >
              <Text style={styles.secondaryBtnText}>Save Code</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Registered Computers</Text>
          {desktops.length === 0 ? (
            <Text style={styles.cardDesc}>
              No computer registered yet. Scan your Acctx Desktop QR code above.
            </Text>
          ) : (
            <View style={styles.list}>
              {desktops.map((item) => (
                <DesktopVaultCard
                  key={item.id}
                  desktop={item}
                  onRemove={handleRemove}
                />
              ))}
            </View>
          )}
        </View>

        {statusMessage && (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>{statusMessage}</Text>
          </View>
        )}

        {errorMessage && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}
      </ScrollView>

      <QrScannerModal
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanned={(data) => {
          setScannerOpen(false);
          saveFromRawPairing(data);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#09090b",
  },
  container: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  header: {
    marginTop: 8,
    marginBottom: 4,
    gap: 6,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(139, 92, 246, 0.18)",
    borderColor: "rgba(139, 92, 246, 0.4)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    color: "#c4b5fd",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  title: {
    color: "#fafafa",
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: {
    color: "#a1a1aa",
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    backgroundColor: "#18181b",
    borderColor: "#27272a",
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    color: "#f4f4f5",
    fontSize: 16,
    fontWeight: "700",
  },
  cardDesc: {
    color: "#a1a1aa",
    fontSize: 13,
    lineHeight: 19,
  },
  bold: {
    color: "#e4e4e7",
    fontWeight: "700",
  },
  input: {
    backgroundColor: "#09090b",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 12,
    color: "#fafafa",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13,
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
  },
  flexBtn: {
    flex: 1,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  primaryBtn: {
    backgroundColor: "#7c3aed",
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  secondaryBtn: {
    backgroundColor: "#27272a",
    borderColor: "#3f3f46",
    borderWidth: 1,
  },
  secondaryBtnText: {
    color: "#fafafa",
    fontSize: 14,
    fontWeight: "700",
  },
  list: {
    gap: 12,
  },
  successBanner: {
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderColor: "rgba(16, 185, 129, 0.35)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  successText: {
    color: "#6ee7b7",
    fontSize: 13,
    fontWeight: "600",
  },
  errorBanner: {
    backgroundColor: "rgba(244, 63, 94, 0.14)",
    borderColor: "rgba(244, 63, 94, 0.35)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: "#fda4af",
    fontSize: 13,
    fontWeight: "600",
  },
});
