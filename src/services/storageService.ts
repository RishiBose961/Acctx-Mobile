import * as SecureStore from "expo-secure-store";
import type { PairedDesktop } from "../types/recovery";

const STORAGE_KEY = "acctxm_paired_desktops_v2";
const LEGACY_KEY = "acctxm_paired_desktops_v1";

export async function loadPairedDesktops(): Promise<PairedDesktop[]> {
  try {
    const raw =
      (await SecureStore.getItemAsync(STORAGE_KEY)) ||
      (await SecureStore.getItemAsync(LEGACY_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PairedDesktop[]) : [];
  } catch {
    return [];
  }
}

export async function savePairedDesktops(
  desktops: PairedDesktop[]
): Promise<void> {
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(desktops));
}
