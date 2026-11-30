import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { take } from 'rxjs/operators';

import { IonContent, IonIcon, NavController, ToastController } from '@ionic/angular/standalone';
import { AuthService } from 'src/app/services/auth';
import { StudentService } from 'src/app/services/student';
import { addIcons } from 'ionicons';

import { 
  homeOutline, timeOutline, barbellOutline, 
  trophyOutline, alertCircleOutline, checkmarkOutline 
} from 'ionicons/icons';

@Component({
  selector: 'app-resumen',
  templateUrl: './resumen.page.html',
  styleUrls: ['./resumen.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon]
})
export class ResumenPage implements OnInit, OnDestroy {

  resumen = {
    nombreRutina: 'Entrenamiento',
    tiempo: '00:00',
    totalKilos: 0,
    xpGanada: 0,
    nivelUsuario: 1,
    progresoNivel: 0
  };

  xpDisplay = 0;
  guardando = false;
  guardadoExitoso = false;
  private procesoIniciado = false;
  private animacionTimer: any = null;

  iconHome = homeOutline;
  iconTime = timeOutline;
  iconBarbell = barbellOutline;
  iconTrophy = trophyOutline;
  iconCheck = checkmarkOutline;

  constructor(
    private navCtrl: NavController,
    private router: Router,
    private authService: AuthService,
    private studentService: StudentService,
    private toastCtrl: ToastController
  ) {
    addIcons({ 
      homeOutline, timeOutline, barbellOutline, 
      trophyOutline, alertCircleOutline, checkmarkOutline 
    });

    const navigation = this.router.getCurrentNavigation();
    const datosRecibidos = navigation?.extras?.state?.['datos'];

    if (!datosRecibidos) {
      // Blindaje: Si entran directo por URL o recargan sin datos de sesión, regresamos al inicio
      this.navCtrl.navigateRoot('/entreno');
      return;
    }

    // Sanitizamos valores numéricos para evitar manipulaciones de rango
    const xpSegura = Math.min(1000, Math.max(0, Number(datosRecibidos.xpGanada) || 0));
    const kilosSeguros = Math.max(0, Number(datosRecibidos.totalKilos) || 0);

    this.resumen = {
      ...this.resumen,
      nombreRutina: String(datosRecibidos.nombreRutina || 'Entrenamiento').slice(0, 80),
      tiempo: String(datosRecibidos.tiempo || '00:00'),
      totalKilos: kilosSeguros,
      xpGanada: xpSegura
    };

    this.procesarProgreso();
  }

  ngOnInit() {
    this.animarXP();
  }

  ngOnDestroy() {
    if (this.animacionTimer) clearInterval(this.animacionTimer);
  }

  procesarProgreso() {
    if (this.procesoIniciado) return;
    this.procesoIniciado = true;
    this.guardando = true;

    this.authService.user$.pipe(take(1)).subscribe(async user => {
      if (!user) {
        this.guardando = false;
        this.navCtrl.navigateRoot('/login');
        return;
      }

      try {
        // Candado de idempotencia diario por alumno + rutina para evitar envíos duplicados
        const hoy = new Date().toISOString().slice(0, 10);
        const claveUnica = `${user.uid}_${hoy}_${this.resumen.nombreRutina.toLowerCase().trim()}`;
        const yaRegistrado = localStorage.getItem('ultimo_entreno_registrado_key');

        const perfil: any = await this.studentService.obtenerMiPerfil(user.uid);
        const xpAnterior = perfil?.xpTotal || 0;
        const nuevaXP = xpAnterior + this.resumen.xpGanada;
        const nuevoNivel = Math.floor(nuevaXP / 1000) + 1;
        const xpEnNivelActual = nuevaXP % 1000;

        this.resumen.nivelUsuario = nuevoNivel;
        this.resumen.progresoNivel = xpEnNivelActual / 1000;

        if (yaRegistrado === claveUnica) {
          this.guardadoExitoso = true;
          this.guardando = false;
          return;
        }

        let minutosEntrenados = 0;
        if (this.resumen.tiempo && this.resumen.tiempo.includes(':')) {
          const partes = this.resumen.tiempo.split(':');
          const minutos = parseInt(partes[0], 10) || 0;
          const segundos = parseInt(partes[1], 10) || 0;
          minutosEntrenados = minutos + (segundos > 30 ? 1 : 0);
        }

        await this.studentService.registrarTerminoRutina(user.uid, {
          ...this.resumen,
          fecha: new Date(),
          nivelAlcanzado: nuevoNivel,
          duracionMinutos: minutosEntrenados
        });

        localStorage.setItem('ultimo_entreno_registrado_key', claveUnica);
        this.guardadoExitoso = true;

      } catch (error: any) {
        console.error('Error guardando resumen:', error);
        this.mostrarError(error?.message || 'No se pudo registrar el entrenamiento');
      } finally {
        this.guardando = false;
      }
    });
  }

  async mostrarError(mensaje: string) {
    const toast = await this.toastCtrl.create({
      message: mensaje,
      duration: 3500,
      position: 'top',
      mode: 'ios',
      color: 'danger',
      icon: 'alert-circle-outline'
    });
    toast.present();
  }

  animarXP() {
    if (this.animacionTimer) clearInterval(this.animacionTimer);
    const duration = 1600;
    const steps = 40;
    const increment = (this.resumen.xpGanada || 0) / steps;
    const intervalTime = duration / steps;

    this.animacionTimer = setInterval(() => {
      this.xpDisplay += increment;
      if (this.xpDisplay >= this.resumen.xpGanada) {
        this.xpDisplay = this.resumen.xpGanada;
        clearInterval(this.animacionTimer);
      }
    }, intervalTime);
  }

  volverAlHome() {
    this.navCtrl.navigateRoot('/entreno');
  }
}