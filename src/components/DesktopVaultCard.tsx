import React, { useEffect, useRef, useState } from "react";
import {
  Keyboard,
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
  onChallengeFocus?: (yOffsetInCard: number) => void;
}

export function DesktopVaultCard({
  desktop,
  onRemove,
  onChallengeFocus,
}: DesktopVaultCardProps) {
  const [totpCode, setTotpCode] = useState("------");
  const [remaining, setRemaining] = useState(30);
  const [challengeInput, setChallengeInput] = useState("");
  const [challengeFocused, setChallengeFocused] = useState(false);
  const [showFallbackCode, setShowFallbackCode] = useState(false);

  const challengeBoxY = useRef(0);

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

  const progressColor =
    remaining <= 3 ? "#fb7185" : remaining <= 7 ? "#f59e0b" : "#a78bfa";

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.nameGroup}>
          <View style={styles.statusDot} />
          <View>
            <Text style={styles.name}>{desktop.desktopName}</Text>
            <Text style={styles.meta}>
              Paired {new Date(desktop.registeredAt).toLocaleDateString()}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => onRemove(desktop)}
          hitSlop={10}
          style={styles.removeBtn}
        >
          <Text style={styles.removeLink}>Remove</Text>
        </TouchableOpacity>
      </View>

      {/* Method 1: Live 6-Digit TOTP */}
      {desktop.totpSecret ? (
        <View style={styles.totpBox}>
          <View style={styles.headerRow}>
            <Text style={styles.sectionLabel}>6-DIGIT OTP (TOTP)</Text>
            <Text style={[styles.timerText, { color: progressColor }]}>
              {remaining}s
            </Text>
          </View>
          <Text selectable style={styles.totpDigits}>
            {formattedTotp}
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(remaining / 30) * 100}%`,
                  backgroundColor: progressColor,
                },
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
        <View
          style={styles.challengeBox}
          onLayout={(e) => {
            challengeBoxY.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.headerRow}>
            <Text style={styles.sectionLabel}>CHALLENGE–RESPONSE</Text>
            {challengeFocused && (
              <TouchableOpacity
                onPress={() => Keyboard.dismiss()}
                hitSlop={8}
                style={styles.donePill}
              >
                <Text style={styles.donePillText}>Done</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.helperText}>
            Type the 6-digit code shown on your PC
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              style={[
                styles.challengeInput,
                challengeFocused && styles.challengeInputFocused,
              ]}
              value={challengeInput}
              onChangeText={(t) =>
                setChallengeInput(t.replace(/\D/g, "").slice(0, 6))
              }
              onFocus={() => {
                setChallengeFocused(true);
                onChallengeFocus?.(challengeBoxY.current);
              }}
              onBlur={() => setChallengeFocused(false)}
              keyboardType="number-pad"
              returnKeyType="done"
              maxLength={6}
              placeholder="000000"
              placeholderTextColor="#52525b"
            />
            {challengeInput.length > 0 && (
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={() => setChallengeInput("")}
                hitSlop={6}
              >
                <Text style={styles.clearBtnText}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>

          {challengeResponse && (
            <View style={styles.responsePill}>
              <Text style={styles.responseLabel}>8-Digit Response</Text>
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
        activeOpacity={0.8}
      >
        <Text style={styles.secondaryBtnText}>
          {showFallbackCode
            ? "Hide Backup Recovery Code"
            : "Show Backup Recovery Code"}
        </Text>
      </TouchableOpacity>

      {showFallbackCode && (
        <View style={styles.fallbackBox}>
          <Text style={styles.fallbackLabel}>
            Offline 12-Char Recovery Code
          </Text>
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
  nameGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#10b981",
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
  removeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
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
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  totpDigits: {
    color: "#ffffff",
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: 3,
    fontVariant: ["tabular-nums"],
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
  },
  challengeBox: {
    backgroundColor: "#18181b",
    borderColor: "#27272a",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  helperText: {
    color: "#a1a1aa",
    fontSize: 12,
  },
  donePill: {
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderColor: "rgba(139, 92, 246, 0.4)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  donePillText: {
    color: "#ddd6fe",
    fontSize: 11,
    fontWeight: "700",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  challengeInput: {
    flex: 1,
    backgroundColor: "#09090b",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 10,
    color: "#fafafa",
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 4,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  challengeInputFocused: {
    borderColor: "#a78bfa",
  },
  clearBtn: {
    backgroundColor: "#27272a",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    justifyContent: "center",
    alignItems: "center",
  },
  clearBtnText: {
    color: "#e4e4e7",
    fontSize: 12,
    fontWeight: "600",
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
    paddingVertical: 10,
  },
  responseLabel: {
    color: "#a7f3d0",
    fontSize: 12,
    fontWeight: "600",
  },
  responseDigits: {
    color: "#6ee7b7",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 1.5,
    fontVariant: ["tabular-nums"],
  },
  secondaryBtn: {
    backgroundColor: "#18181b",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  secondaryBtnText: {
    color: "#e4e4e7",
    fontSize: 13,
    fontWeight: "600",
  },
  fallbackBox: {
    backgroundColor: "#18181b",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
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
    fontVariant: ["tabular-nums"],
  },
  legacyHint: {
    color: "#a1a1aa",
    fontSize: 11,
    lineHeight: 16,
  },
});
