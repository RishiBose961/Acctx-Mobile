import React, { useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { CameraView } from "expo-camera";

interface QrScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScanned: (rawData: string) => void;
}

export function QrScannerModal({
  visible,
  onClose,
  onScanned,
}: QrScannerModalProps) {
  const [locked, setLocked] = useState(false);

  const handleScan = ({ data }: { data: string }) => {
    if (locked || !data) return;
    setLocked(true);
    onScanned(data);
    setTimeout(() => setLocked(false), 600);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={handleScan}
        />
        <View style={styles.overlay}>
          <Text style={styles.title}>Scan Acctx Desktop QR</Text>
          <View style={styles.frame} />
          <Text style={styles.hint}>
            Point your camera at the QR code in Acctx → Settings → AcctxM
            Recovery
          </Text>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000000",
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 24,
  },
  title: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "800",
  },
  frame: {
    width: 240,
    height: 240,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: "#a78bfa",
    backgroundColor: "transparent",
  },
  hint: {
    color: "#e4e4e7",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 280,
  },
  cancelBtn: {
    backgroundColor: "rgba(24, 24, 27, 0.9)",
    borderColor: "#3f3f46",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  cancelText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});
