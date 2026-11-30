import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PwaInstallService {
  private deferredPrompt: any = null;

  // Signals reactivos para mostrar/ocultar el botón en cualquier vista
  puedeInstalarNativo = signal(false);
  esIosNoInstalado = signal(false);
  yaInstalada = signal(false);

  constructor() {
    this.inicializar();
  }

  private inicializar() {
    // 1. Verificar si ya está abierta como app instalada (standalone)
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (isStandalone) {
      this.yaInstalada.set(true);
      return;
    }

    // 2. Capturar el prompt nativo de Chrome / Edge / Android
    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.puedeInstalarNativo.set(true);
    });

    // 3. Detectar cuando el usuario completa la instalación
    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.puedeInstalarNativo.set(false);
      this.yaInstalada.set(true);
    });

    // 4. Detectar iPhone / iPad en navegador
    const ua = window.navigator.userAgent.toLowerCase();
    const esIos = /iphone|ipad|ipod/.test(ua);
    if (esIos && !isStandalone) {
      this.esIosNoInstalado.set(true);
    }
  }

  async dispararInstalacion(): Promise<'accepted' | 'dismissed' | 'ios' | 'unavailable'> {
    if (this.deferredPrompt) {
      this.deferredPrompt.prompt();
      const { outcome } = await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      this.puedeInstalarNativo.set(false);
      return outcome;
    }

    if (this.esIosNoInstalado()) {
      return 'ios';
    }

    return 'unavailable';
  }
}