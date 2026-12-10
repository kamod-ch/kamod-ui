import { createContext } from "preact";
import type { NavigationPolicy } from "./navigation";

/** Effective navigation policy for one renderer. The renderer prop replaces the library policy. */
export type KamodOpenUIHostPolicy = {
  navigation: NavigationPolicy;
  base: string;
};

export const KamodOpenUIHostContext = createContext<KamodOpenUIHostPolicy | null>(null);
