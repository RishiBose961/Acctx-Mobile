export interface PairedDesktop {
  id: string;
  desktopName: string;
  recoveryCode: string;
  totpSecret?: string;
  registeredAt: string;
}

export interface ParsedPairing {
  desktopName: string;
  recoveryCode: string;
  totpSecret?: string;
}
