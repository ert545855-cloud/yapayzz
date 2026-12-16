import { createContext } from "react";
/** Özel klasördeki görselin adresini verir. */
export const FileContext = createContext<(path: string) => Promise<string>>(async () => "");
