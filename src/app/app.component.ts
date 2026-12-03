import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonApp, IonRouterOutlet,
  NavController, ToastController, Platform
} from '@ionic/angular/standalone';
import { Router, NavigationEnd } from '@angular/router';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter, take } from 'rxjs/operators';
import { AuthService } from 'src/app/services/auth';
import { PresenceService } from 'src/app/services/presence.service';

import { addIcons } from 'ionicons';
import {
  logoGoogle, logoApple, mailOutline, lockClosedOutline,
  eyeOutline, arrowForwardOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: true,
  imports: [IonApp, IonRouterOutlet, CommonModule],
})
export class AppComponent implements OnInit {

  private swUpdate = inject(SwUpdate);
  private presenceService = inject(PresenceService);
  rutaActual = '';

  constructor(
    private authService: AuthService,
    private navCtrl: NavController,
    private router: Router,
    private toastCtrl: ToastController,
    private platform: Platform
  ) {
    addIcons({
      logoGoogle, logoApple, mailOutline,
      lockClosedOutline, eyeOutline, arrowForwardOutline
    });
    this.rastrearRutaActual();
  }

  async ngOnInit() {
    await this.platform.ready();
    this.presenceService.iniciarRastreo();
    this.iniciarActualizadorPwa();
    this.iniciarVigilanteSeguridad();
  }

  // ==========================================
  // 🔄 1. ACTUALIZADOR AUTOMÁTICO DE PWA
  // ==========================================
  iniciarActualizadorPwa() {
    if (!this.swUpdate.isEnabled) return;

    this.swUpdate.versionUpdates
      .pipe(filter((evt): evt is VersionReadyEvent => evt.type === 'VERSION_READY'))
      .subscribe(async () => {
        const toast = await this.toastCtrl.create({
          message: 'Actualizando Blaze a la última versión...',
          duration: 1500,
          position: 'top',
          mode: 'ios',
          color: 'dark'
        });
        await toast.present();
        setTimeout(() => document.location.reload(), 1200);
      });
  }

  // ==========================================
  // 📍 2. RASTREADOR DE RUTAS
  // ==========================================
  rastrearRutaActual() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe((event) => {
      this.rutaActual = event.urlAfterRedirects;
    });
  }

  // ==========================================
  // 🛡️ 3. VIGILANTE GLOBAL DE SESIONES
  // ==========================================
  iniciarVigilanteSeguridad() {
    this.authService.user$.pipe(
      filter(user => user !== undefined)
    ).subscribe((user) => {
      const rutasPublicas = ['/login', '/registro', '/auth/registro'];
      const esRutaPublica = rutasPublicas.some(ruta => this.rutaActual.startsWith(ruta));

      // Solo expulsar si perdió la sesión estando dentro de una ruta privada
      if (!user && !esRutaPublica && this.rutaActual !== '' && this.rutaActual !== '/') {
        this.navCtrl.navigateRoot('/login');
        this.mostrarAlertaExpulsion();
        return;
      }

      // Si ya tiene sesión verificada y cae en ruta pública, redirigir según onboarding y rol
      if (user && esRutaPublica) {
        const esPassword = user.providerData.some(p => p.providerId === 'password');
        if (esPassword && !user.emailVerified) return;

        this.redirigirPorRol();
      }
    });
  }

  // ==========================================
  // 🚀 4. UTILIDADES DE REDIRECCIÓN Y ALERTAS
  // ==========================================
  redirigirPorRol() {
    this.authService.perfilCompleto$.pipe(
      filter(perfil => perfil !== undefined),
      take(1)
    ).subscribe(perfil => {
      if (!perfil || !perfil['onboardingComplete'] || perfil['rol'] === 'pendiente') {
        this.navCtrl.navigateRoot('/onboarding');
        return;
      }

      if (perfil['rol'] === 'coach') {
        this.navCtrl.navigateRoot('/coach/dashboard');
      } else {
        this.navCtrl.navigateRoot('/entreno/dashboard');
      }
    });
  }

  async mostrarAlertaExpulsion() {
    const toast = await this.toastCtrl.create({
      message: 'Tu sesión fue cerrada por seguridad',
      duration: 3200,
      color: 'dark',
      position: 'top',
      mode: 'ios'
    });
    await toast.present();
  }
}