// "Ana ekrana ekle" desteği
interface InstallEvent extends Event { prompt(): Promise<void> }
let event: InstallEvent | null = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); event = e as InstallEvent; });
export const canInstall = () => event !== null;
export const install = async () => { await event?.prompt(); event = null; };
export const installed = matchMedia("(display-mode: standalone)").matches;
export const isApple = /iPhone|iPad/.test(navigator.userAgent);
