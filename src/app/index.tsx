import { useCameraPermissions } from "expo-camera";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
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
  const [showManualInput, setShowManualInput] = useState(false);
  const [desktops, setDesktops] = useState<PairedDesktop[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const pairCardY = useRef(0);
  const listSectionY = useRef(0);
  const cardOffsets = useRef<Record<string, number>>({});

  useEffect(() => {
    loadPairedDesktops().then(setDesktops);
  }, []);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const scrollToOffset = (targetY: number) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, targetY),
        animated: true,
      });
    }, 120);
  };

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
      setShowManualInput(false);
      Keyboard.dismiss();
      setStatusMessage(`Paired "${parsed.desktopName}" for offline recovery.`);
    } catch {
      setErrorMessage("Could not save pairing key to secure storage.");
    }
  };

  const handleOpenScanner = async () => {
    Keyboard.dismiss();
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

  const renderPairCard = () => (
    <View
      style={styles.card}
      onLayout={(e) => {
        pairCardY.current = e.nativeEvent.layout.y;
      }}
    >
      <View style={styles.cardHeaderRow}>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>
            {desktops.length === 0 ? "Pair Your PC" : "Pair Another PC"}
          </Text>
          <Text style={styles.cardDesc}>
            On PC, open{" "}
            <Text style={styles.bold}>Settings → AcctxM Recovery</Text> and
            click <Text style={styles.bold}>Generate QR</Text>.
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.primaryBtn}
        onPress={handleOpenScanner}
        activeOpacity={0.85}
      >
        <Text style={styles.primaryBtnText}>Scan QR Code</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.linkBtn}
        onPress={() => setShowManualInput((prev) => !prev)}
        hitSlop={8}
      >
        <Text style={styles.linkBtnText}>
          {showManualInput
            ? "Hide manual code entry"
            : "Or enter pairing code manually"}
        </Text>
      </TouchableOpacity>

      {showManualInput && (
        <View style={styles.manualBox}>
          <TextInput
            style={styles.input}
            value={pairingInput}
            onChangeText={setPairingInput}
            onFocus={() => scrollToOffset(pairCardY.current + 90)}
            placeholder="ACCTXM|PC-NAME|XXXX-XXXX-XXXX|..."
            placeholderTextColor="#64748b"
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (pairingInput.trim()) {
                saveFromRawPairing(pairingInput);
              }
            }}
          />
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                styles.flexBtn,
                !pairingInput.trim() && styles.disabledBtn,
              ]}
              disabled={!pairingInput.trim()}
              onPress={() => saveFromRawPairing(pairingInput)}
            >
              <Text style={styles.secondaryBtnText}>Save Code</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dismissKeyBtn}
              onPress={() => Keyboard.dismiss()}
            >
              <Text style={styles.dismissKeyText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.container,
            keyboardVisible && styles.containerKeyboardOpen,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.headerTopRow}>
              <Text style={styles.title}>AcctxM Recovery</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {desktops.length === 0
                    ? "OFFLINE"
                    : `${desktops.length} PAIRED`}
                </Text>
              </View>
            </View>
            <Text style={styles.subtitle}>
              Offline 6-digit codes & recovery keys for your Acctx Desktop
            </Text>
          </View>

          {statusMessage && (
            <TouchableOpacity
              style={styles.successBanner}
              onPress={() => setStatusMessage(null)}
              activeOpacity={0.85}
            >
              <Text style={styles.successText}>{statusMessage}</Text>
              <Text style={styles.bannerDismiss}>Dismiss</Text>
            </TouchableOpacity>
          )}

          {errorMessage && (
            <TouchableOpacity
              style={styles.errorBanner}
              onPress={() => setErrorMessage(null)}
              activeOpacity={0.85}
            >
              <Text style={styles.errorText}>{errorMessage}</Text>
              <Text style={styles.bannerDismiss}>Dismiss</Text>
            </TouchableOpacity>
          )}

          {desktops.length === 0 && renderPairCard()}

          <View
            style={styles.card}
            onLayout={(e) => {
              listSectionY.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.cardTitle}>Registered Computers</Text>
              {desktops.length > 0 && (
                <Text style={styles.countMeta}>{desktops.length} active</Text>
              )}
            </View>

            {desktops.length === 0 ? (
              <Text style={styles.cardDesc}>
                No computer registered yet. Tap{" "}
                <Text style={styles.bold}>Scan QR Code</Text> above to pair
                your PC in seconds.
              </Text>
            ) : (
              <View style={styles.list}>
                {desktops.map((item) => (
                  <View
                    key={item.id}
                    onLayout={(e) => {
                      cardOffsets.current[item.id] = e.nativeEvent.layout.y;
                    }}
                  >
                    <DesktopVaultCard
                      desktop={item}
                      onRemove={handleRemove}
                      onChallengeFocus={(yInCard) => {
                        const cardY = cardOffsets.current[item.id] ?? 0;
                        scrollToOffset(listSectionY.current + cardY + yInCard);
                      }}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>

          {desktops.length > 0 && renderPairCard()}
        </ScrollView>
      </KeyboardAvoidingView>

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
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: "#09090b",
  },
  container: {
    padding: 18,
    paddingBottom: 40,
    gap: 16,
  },
  containerKeyboardOpen: {
    paddingBottom: 140,
  },
  header: {
    marginTop: 4,
    gap: 4,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  badge: {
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
    fontSize: 28,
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
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    color: "#f4f4f5",
    fontSize: 17,
    fontWeight: "700",
  },
  countMeta: {
    color: "#a1a1aa",
    fontSize: 12,
    fontWeight: "600",
  },
  cardDesc: {
    color: "#a1a1aa",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  bold: {
    color: "#e4e4e7",
    fontWeight: "700",
  },
  manualBox: {
    gap: 10,
    paddingTop: 4,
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
  },
  primaryBtn: {
    backgroundColor: "#7c3aed",
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryBtn: {
    backgroundColor: "#27272a",
    borderColor: "#3f3f46",
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  secondaryBtnText: {
    color: "#fafafa",
    fontSize: 14,
    fontWeight: "700",
  },
  dismissKeyBtn: {
    backgroundColor: "#09090b",
    borderColor: "#3f3f46",
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  dismissKeyText: {
    color: "#c4b5fd",
    fontSize: 13,
    fontWeight: "700",
  },
  linkBtn: {
    alignSelf: "center",
    paddingVertical: 4,
  },
  linkBtnText: {
    color: "#a78bfa",
    fontSize: 13,
    fontWeight: "600",
  },
  list: {
    gap: 14,
  },
  successBanner: {
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderColor: "rgba(16, 185, 129, 0.35)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  successText: {
    color: "#6ee7b7",
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  errorBanner: {
    backgroundColor: "rgba(244, 63, 94, 0.14)",
    borderColor: "rgba(244, 63, 94, 0.35)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  errorText: {
    color: "#fda4af",
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  bannerDismiss: {
    color: "#a1a1aa",
    fontSize: 11,
    fontWeight: "700",
  },
});
