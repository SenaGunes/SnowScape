/// <reference types="vite/client" />
import type { SnowScapeBridge } from '../electron/preload';

declare global {
  interface Window {
    snowscape?: SnowScapeBridge;
  }
}
