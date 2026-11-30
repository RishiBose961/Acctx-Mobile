import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  computeChallengeResponse,
  computeTotpCode,
  getTotpRemainingSeconds,
} from "../crypto/offlineCrypto";
import type { PairedDesktop } from "../types/recovery";

interface DesktopVaultCardProps {
  desktop: PairedDesktop;
  onRemove: (desktop: PairedDesktop) => void;
}

export function DesktopVaultCard({ desktop, onRemove }: DesktopVaultCardProps) {
  const [totpCode, setTotpCode] = useState("------");
  const [remaining, setRemaining] = useState(30);
  const [challengeInput, setChallengeInput] = useState("");
  const [showFallbackCode, setShowFallbackCode] = useState(false);

  useEffect(() => {
    if (!desktop.totpSecret) return;

    const tick = () => {
      const now = Date.now();
      setTotpCode(computeTotpCode(desktop.totpSecret!, now));
      setRemaining(getTotpRemainingSeconds(now));
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [desktop.totpSecret]);

  const formattedTotp =
    totpCode.length === 6
      ? `${totpCode.slice(0, 3)} ${totpCode.slice(3)}`
      : totpCode;

  const challengeResponse =
    desktop.totpSecret && challengeInput.trim().length >= 6
      ? computeChallengeResponse(desktop.totpSecret, challengeInput)
      : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.name}>{desktop.desktopName}</Text>
          <Text style={styles.meta}>
            Paired {new Date(desktop.registeredAt).toLocaleDateString()}
          </Text>
        </View>
        <TouchableOpacity onPress={() => onRemove(desktop)}>
          <Text style={styles.removeLink}>Remove</Text>
        </TouchableOpacity>
      </View>

      {/* Method 1: Live 6-Digit TOTP */}
      {desktop.totpSecret ? (
        <View style={styles.totpBox}>
          <View style={styles.headerRow}>
            <Text style={styles.sectionLabel}>6-DIGIT OTP (TOTP)</Text>
            <Text style={styles.timerText}>{remaining}s</Text>
          </View>
          <Text selectable style={styles.totpDigits}>
            {formattedTotp}
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${(remaining / 30) * 100}%` },
              ]}
            />
          </View>
        </View>
      ) : (
        <Text style={styles.legacyHint}>
          Re-pair via QR in Acctx Settings to enable 6-Digit OTP &
          Challenge–Response.
        </Text>
      )}

      {/* Method 2: Offline Challenge-Response */}
      {desktop.totpSecret && (
        <View style={styles.challengeBox}>
          <Text style={styles.sectionLabel}>CHALLENGE–RESPONSE</Text>
          <TextInput
            style={styles.challengeInput}
            value={challengeInput}
            onChangeText={(t) =>
              setChallengeInput(t.replace(/\D/g, "").slice(0, 6))
            }
            keyboardType="number-pad"
            maxLength={6}
            placeholder="Enter 6-digit PC challenge"
            placeholderTextColor="#64748b"
          />
          {challengeResponse && (
            <View style={styles.responsePill}>
              <Text style={styles.responseLabel}>8-Digit Response:</Text>
              <Text selectable style={styles.responseDigits}>
                {challengeResponse}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Fallback 12-Char Recovery Code */}
      <TouchableOpacity
        style={styles.secondaryBtn}
        onPress={() => setShowFallbackCode((v) => !v)}
      >
        <Text style={styles.secondaryBtnText}>
          {showFallbackCode ? "Hide 12-Char Code" : "Reveal 12-Char Recovery Code"}
        </Text>
      </TouchableOpacity>

      {showFallbackCode && (
        <View style={styles.fallbackBox}>
          <Text style={styles.fallbackLabel}>Offline 12-Char Recovery Code:</Text>
          <Text selectable style={styles.fallbackCode}>
            {desktop.recoveryCode}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#09090b",
    borderColor: "#27272a",
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  name: {
    color: "#fafafa",
    fontSize: 16,
    fontWeight: "700",
  },
  meta: {
    color: "#71717a",
    fontSize: 11,
    marginTop: 2,
  },
  removeLink: {
    color: "#fb7185",
    fontSize: 12,
    fontWeight: "600",
  },
  totpBox: {
    backgroundColor: "rgba(139, 92, 246, 0.12)",
    borderColor: "rgba(139, 92, 246, 0.35)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  sectionLabel: {
    color: "#c4b5fd",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  timerText: {
    color: "#ddd6fe",
    fontSize: 12,
    fontWeight: "700",
  },
  totpDigits: {
    color: "#ffffff",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 3,
  },
  progressTrack: {
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
    marginTop: 2,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#a78bfa",
  },
  challengeBox: {
    backgroundColor: "#18181b",
    borderColor: "#27272a",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  challengeInput: {
    backgroundColor: "#09090b",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 10,
    color: "#fafafa",
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 2,
    textAlign: "center",
  },
  responsePill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: "rgba(16, 185, 129, 0.3)",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  responseLabel: {
    color: "#a7f3d0",
    fontSize: 11,
    fontWeight: "600",
  },
  responseDigits: {
    color: "#6ee7b7",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: "#18181b",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center",
  },
  secondaryBtnText: {
    color: "#e4e4e7",
    fontSize: 12,
    fontWeight: "600",
  },
  fallbackBox: {
    backgroundColor: "#18181b",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  fallbackLabel: {
    color: "#a1a1aa",
    fontSize: 11,
  },
  fallbackCode: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  legacyHint: {
    color: "#a1a1aa",
    fontSize: 11,
    lineHeight: 16,
  },
});
