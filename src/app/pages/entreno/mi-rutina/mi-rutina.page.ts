import { Component, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';

import { 
  IonHeader, IonToolbar, IonContent, IonIcon, IonFooter, 
  IonModal, NavController, ToastController 
} from '@ionic/angular/standalone'; 

import { AuthService } from 'src/app/services/auth';
import { StudentService } from 'src/app/services/student';
import { addIcons } from 'ionicons';

import { 
  timeOutline, barbellOutline, checkmarkOutline, arrowBackOutline, flameOutline, 
  playCircleOutline, reloadOutline, closeOutline, bulbOutline, 
  flashOutline, repeatOutline, informationCircleOutline, trophyOutline, 
  checkmarkCircle, lockClosedOutline
} from 'ionicons/icons';

import { Firestore, doc, updateDoc, increment } from '@angular/fire/firestore';

@Component({
  selector: 'app-mi-rutina',
  templateUrl: './mi-rutina.page.html',
  styleUrls: ['./mi-rutina.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule, 
    IonHeader, IonToolbar, IonContent, IonIcon, IonFooter, IonModal
  ]
})
export class MiRutinaPage implements OnDestroy {

  private firestore = inject(Firestore);
  uidAlumno: string = ''; 
  tieneRutina: boolean = false;

  iconArrowBack = arrowBackOutline;
  iconInfo = informationCircleOutline;
  iconTime = timeOutline;
  iconFlame = flameOutline;
  iconCheckCircle = checkmarkCircle;
  iconRepeat = repeatOutline;
  iconPlayCircle = playCircleOutline;
  iconFlash = flashOutline;
  iconCheck = checkmarkOutline;
  iconReload = reloadOutline;
  iconClose = closeOutline;
  iconBulb = bulbOutline;
  iconTrophy = trophyOutline;
  iconLock = lockClosedOutline;
  iconBarbell = barbellOutline;

  modalTecnicaAbierto = false;
  ejercicioSeleccionado: any = null;

  // Temporizador de descanso (inmune a segundo plano)
  descansoActivo = false;
  tiempoRestante = 0;
  private finDescansoMs = 0;
  intervaloDescanso: any = null;

  // Cronómetro total de sesión (inmune a segundo plano)
  tiempoSesionSegundos = 0;
  private inicioSesionMs = 0;
  intervaloSesion: any = null;

  // Screen Wake Lock (mantener pantalla encendida en PWA)
  private wakeLock: any = null;
  private onVisibilityChange = () => {
    if (document.visibilityState === 'visible' && this.tieneRutina) {
      this.activarPantallaEncendida();
      this.sincronizarTiempos();
    }
  };

  cicloCompleto: any = null;
  sesionHoy: any = null;
  cargando = true;

  // Reglas antitrampa y control de envío único
  private ultimoRegistroSetMs = 0;
  finalizandoSesion = false;
  readonly PORCENTAJE_MINIMO_FINALIZAR = 0.80; // 80% de series completadas (usa 1.0 para exigir 100%)
  readonly SEGUNDOS_MINIMOS_SESION = 120;      // Mínimo 2 minutos reales entrenando

  private subUser: Subscription | null = null;
  private subQueryParams: Subscription | null = null;

  constructor(
    private navCtrl: NavController,
    private toastCtrl: ToastController,
    private authService: AuthService,
    private studentService: StudentService,
    private route: ActivatedRoute
  ) {
    addIcons({ 
      timeOutline, barbellOutline, checkmarkOutline, arrowBackOutline, flameOutline, 
      playCircleOutline, reloadOutline, closeOutline, bulbOutline, 
      flashOutline, repeatOutline, informationCircleOutline, trophyOutline, 
      checkmarkCircle, lockClosedOutline
    });
  }

  get puedeFinalizarSesion(): boolean {
    if (!this.sesionHoy || this.finalizandoSesion) return false;
    const cumpleSeries = (this.sesionHoy.progreso || 0) >= this.PORCENTAJE_MINIMO_FINALIZAR;
    const cumpleTiempo = this.tiempoSesionSegundos >= this.SEGUNDOS_MINIMOS_SESION;
    return cumpleSeries && cumpleTiempo;
  }

  get mensajeBloqueoFinalizar(): string {
    if (!this.sesionHoy) return '';
    const pct = Math.round((this.sesionHoy.progreso || 0) * 100);
    const minPct = Math.round(this.PORCENTAJE_MINIMO_FINALIZAR * 100);

    if (pct < minPct) {
      return `Completa al menos el ${minPct}% de tus series (llevas ${pct}%)`;
    }
    if (this.tiempoSesionSegundos < this.SEGUNDOS_MINIMOS_SESION) {
      const faltan = this.SEGUNDOS_MINIMOS_SESION - this.tiempoSesionSegundos;
      return `Tiempo mínimo de sesión: espera ${faltan}s más`;
    }
    return 'Listo para finalizar';
  }

  ionViewWillEnter() {
    this.cargando = true;
    this.finalizandoSesion = false;
    this.limpiarSuscripciones();

    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.subUser = this.authService.user$.pipe(take(1)).subscribe(async user => {
      if (user) {
        this.uidAlumno = user.uid; 

        try {
          const perfil = await this.studentService.obtenerMiPerfil(user.uid);
          if (perfil?.['equipoId']) {
            const rutinaRaw: any = await this.studentService.obtenerRutinaActual(user.uid, perfil['equipoId']);
            
            if (rutinaRaw && Array.isArray(rutinaRaw.sesiones) && rutinaRaw.sesiones.length > 0) {
              this.tieneRutina = true;
              this.cicloCompleto = rutinaRaw;
              this.activarPantallaEncendida();
              
              this.subQueryParams = this.route.queryParams.subscribe(params => {
                // Conserva la sesión en memoria si el usuario cambió de tab y volvió
                if (this.sesionHoy?.ejercicios?.length > 0) {
                  this.reanudarCronometroSesion();
                  this.cargando = false;
                  return;
                }

                let indiceSesionAEntrenar = 0;
                if (params['dia'] !== undefined) {
                  indiceSesionAEntrenar = parseInt(params['dia'], 10);
                } else {
                  let diaSemana = new Date().getDay(); 
                  diaSemana = diaSemana === 0 ? 6 : diaSemana - 1; 
                  indiceSesionAEntrenar = diaSemana >= rutinaRaw.sesiones.length ? 0 : diaSemana; 
                }
                
                const datosSesion = rutinaRaw.sesiones[indiceSesionAEntrenar];
                if (!datosSesion) {
                  this.cargando = false;
                  return;
                }
                
                let diaReal = new Date().getDay();
                diaReal = diaReal === 0 ? 6 : diaReal - 1;
                const esDiaCorrecto = indiceSesionAEntrenar === diaReal;

                const duracionEstimada = datosSesion.ejercicios ? datosSesion.ejercicios.length * 5 : 30;

                this.sesionHoy = {
                  ...datosSesion,
                  progreso: 0,
                  esDiaCorrecto,
                  xp: 500, 
                  duracion: duracionEstimada, 
                  ejercicios: (datosSesion.ejercicios || []).map((e: any) => ({
                    ...e,
                    seriesHechas: 0,
                    peso: e.peso || null,
                    completado: false,
                    nota: e.nota || '' 
                  }))
                };

                this.iniciarCronometroSesion();
                this.cargando = false;
              });
            } else {
              this.tieneRutina = false;
              this.cargando = false;
            }
          } else {
            this.tieneRutina = false;
            this.cargando = false;
          }
        } catch (error) {
          console.error('Error cargando sesión:', error);
          this.cargando = false;
        }
      } else {
        this.cargando = false;
      }
    });
  }

  ionViewWillLeave() {
    this.limpiarSuscripciones();
    this.liberarPantallaEncendida();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.intervaloDescanso) clearInterval(this.intervaloDescanso); 
    if (this.intervaloSesion) clearInterval(this.intervaloSesion); 
  }

  ngOnDestroy() { 
    this.limpiarSuscripciones();
    this.liberarPantallaEncendida();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.intervaloDescanso) clearInterval(this.intervaloDescanso); 
    if (this.intervaloSesion) clearInterval(this.intervaloSesion); 
  }

  private limpiarSuscripciones() {
    if (this.subUser) this.subUser.unsubscribe();
    if (this.subQueryParams) this.subQueryParams.unsubscribe();
  }

  // ============================================================
  // SCREEN WAKE LOCK (PWA)
  // ============================================================
  private async activarPantallaEncendida() {
    try {
      if ('wakeLock' in navigator && !this.wakeLock) {
        this.wakeLock = await (navigator as any).wakeLock.request('screen');
        this.wakeLock.addEventListener('release', () => {
          this.wakeLock = null;
        });
      }
    } catch {
      // Silencioso si el navegador o modo ahorro de batería bloquea WakeLock
    }
  }

  private liberarPantallaEncendida() {
    if (this.wakeLock) {
      this.wakeLock.release().catch(() => {});
      this.wakeLock = null;
    }
  }

  // ============================================================
  // CRONÓMETROS CON Date.now() (INMUNES A SEGUNDO PLANO)
  // ============================================================
  iniciarCronometroSesion() {
    this.inicioSesionMs = Date.now();
    this.tiempoSesionSegundos = 0;
    this.reanudarCronometroSesion();
  }

  private reanudarCronometroSesion() {
    if (!this.inicioSesionMs) this.inicioSesionMs = Date.now();
    if (this.intervaloSesion) clearInterval(this.intervaloSesion);

    this.intervaloSesion = setInterval(() => {
      this.tiempoSesionSegundos = Math.floor((Date.now() - this.inicioSesionMs) / 1000);
    }, 1000);
  }

  private sincronizarTiempos() {
    if (this.inicioSesionMs) {
      this.tiempoSesionSegundos = Math.floor((Date.now() - this.inicioSesionMs) / 1000);
    }
    if (this.descansoActivo && this.finDescansoMs) {
      const restante = Math.ceil((this.finDescansoMs - Date.now()) / 1000);
      if (restante <= 0) {
        this.saltarDescanso();
      } else {
        this.tiempoRestante = restante;
      }
    }
  }

  obtenerTiempoFormateado() {
    const minutos = Math.floor(this.tiempoSesionSegundos / 60);
    const segundos = this.tiempoSesionSegundos % 60;
    return `${minutos.toString().padStart(2, '0')}:${segundos.toString().padStart(2, '0')}`;
  }

  iniciarDescanso(segundos = 60) {
    this.saltarDescanso();
    this.descansoActivo = true;
    this.finDescansoMs = Date.now() + segundos * 1000;
    this.tiempoRestante = segundos;

    this.intervaloDescanso = setInterval(() => {
      const restante = Math.ceil((this.finDescansoMs - Date.now()) / 1000);
      if (restante <= 0) {
        this.saltarDescanso();
      } else {
        this.tiempoRestante = restante;
      }
    }, 500);
  }

  sumarTiempo(s: number) {
    if (!this.descansoActivo) return;
    this.finDescansoMs += s * 1000;
    this.tiempoRestante = Math.max(0, Math.ceil((this.finDescansoMs - Date.now()) / 1000));
  }

  saltarDescanso() {
    this.descansoActivo = false;
    this.finDescansoMs = 0;
    if (this.intervaloDescanso) {
      clearInterval(this.intervaloDescanso);
      this.intervaloDescanso = null;
    }
  }

  // ============================================================
  // EJERCICIOS, CARGAS Y REGLAS ANTITRAMPA
  // ============================================================
  trackByEjercicios(index: number, item: any) {
    return item.nombre || index;
  }

  actualizarPeso(index: number, val: any) {
    if (this.sesionHoy?.ejercicios?.[index]) {
      const parsed = parseFloat(val);
      this.sesionHoy.ejercicios[index].peso = isNaN(parsed) || parsed < 0 ? 0 : parsed;
    }
  }

  ajustarPesoRapido(index: number, delta: number) {
    const ej = this.sesionHoy?.ejercicios?.[index];
    if (!ej || ej.completado) return;
    const actual = Number(ej.peso) || 0;
    ej.peso = Math.max(0, Number((actual + delta).toFixed(1)));
  }

  getNotaClass(nota: string) {
    const n = nota.toLowerCase();
    if (n.includes('fallo') || n.includes('pesada') || n.includes('top set')) 
      return 'bg-rose-50 border-rose-200/70 text-rose-600';
    if (n.includes('dropset') || n.includes('cluster') || n.includes('rest')) 
      return 'bg-violet-50 border-violet-200/70 text-violet-600';
    if (n.includes('lenta') || n.includes('negativa') || n.includes('tempo')) 
      return 'bg-blue-50 border-blue-200/70 text-[#1d7dfa]';
      
    return 'bg-amber-50 border-amber-200/70 text-amber-700';
  }

  async registrarSet(index: number) {
    if (!this.sesionHoy || this.finalizandoSesion) return;
    const ejercicio = this.sesionHoy.ejercicios[index];
    if (!ejercicio || ejercicio.completado) return;

    // Antitrampa 1: Cooldown de 3 segundos entre series para evitar clics en ráfaga
    const ahora = Date.now();
    if (ahora - this.ultimoRegistroSetMs < 3000) {
      const toastRapido = await this.toastCtrl.create({
        message: 'Espera unos segundos antes de registrar la siguiente serie',
        duration: 1400,
        color: 'warning',
        mode: 'ios',
        position: 'top'
      });
      toastRapido.present();
      return;
    }
    this.ultimoRegistroSetMs = ahora;
    
    ejercicio.seriesHechas++;
    
    const toast = await this.toastCtrl.create({
      message: `Serie ${ejercicio.seriesHechas} de ${ejercicio.series} registrada`,
      duration: 1100,
      color: 'dark',
      mode: 'ios',
      position: 'top'
    });
    toast.present();

    if (ejercicio.seriesHechas >= ejercicio.series) {
      ejercicio.completado = true;
      this.saltarDescanso();
    } else {
      this.iniciarDescanso(ejercicio.descanso || 60);
    }
    this.calcularProgreso();
  }

  undoSet(index: number) {
    if (this.finalizandoSesion) return;
    const ejercicio = this.sesionHoy?.ejercicios?.[index];
    if (ejercicio && ejercicio.seriesHechas > 0) {
      ejercicio.seriesHechas--;
      ejercicio.completado = false;
      this.calcularProgreso();
    }
  }

  calcularProgreso() {
    if (!this.sesionHoy) return;
    let total = 0, hechas = 0;
    this.sesionHoy.ejercicios.forEach((e: any) => {
      total += (e.series || 0);
      hechas += (e.seriesHechas || 0);
    });
    this.sesionHoy.progreso = total > 0 ? (hechas / total) : 0;
  }

  verTecnica(ejercicio: any) { 
    this.ejercicioSeleccionado = ejercicio; 
    this.modalTecnicaAbierto = true; 
  }

  cerrarTecnica() { 
    this.modalTecnicaAbierto = false; 
    setTimeout(() => {
      if (!this.modalTecnicaAbierto) this.ejercicioSeleccionado = null;
    }, 300);
  }
  
  async terminarRutina() {
    if (!this.sesionHoy || this.finalizandoSesion) return;

    this.sincronizarTiempos();

    // Antitrampa 2: Validar cumplimiento mínimo de series
    const progresoActual = this.sesionHoy.progreso || 0;
    if (progresoActual < this.PORCENTAJE_MINIMO_FINALIZAR) {
      const pct = Math.round(progresoActual * 100);
      const minPct = Math.round(this.PORCENTAJE_MINIMO_FINALIZAR * 100);
      const t = await this.toastCtrl.create({
        message: `Completa al menos el ${minPct}% de la rutina para finalizar (llevas ${pct}%).`,
        duration: 2600,
        color: 'warning',
        mode: 'ios',
        position: 'top'
      });
      t.present();
      return;
    }

    // Antitrampa 3: Validar tiempo mínimo real de sesión
    if (this.tiempoSesionSegundos < this.SEGUNDOS_MINIMOS_SESION) {
      const t = await this.toastCtrl.create({
        message: 'La sesión aún es demasiado corta para validarse como completada.',
        duration: 2600,
        color: 'warning',
        mode: 'ios',
        position: 'top'
      });
      t.present();
      return;
    }

    // Candado anti doble-clic al finalizar
    this.finalizandoSesion = true;
    if (this.intervaloSesion) clearInterval(this.intervaloSesion);
    this.saltarDescanso();
    this.liberarPantallaEncendida();

    let volumenTotal = 0;

    // Antitrampa 4: Solo sumar kilos de series realmente ejecutadas (seriesHechas > 0)
    if (Array.isArray(this.sesionHoy.ejercicios)) {
      this.sesionHoy.ejercicios.forEach((ej: any) => {
        const pesoNum = Number(ej.peso) || parseFloat(ej.peso) || 0;
        const seriesReales = Number(ej.seriesHechas) || 0;

        if (pesoNum > 0 && seriesReales > 0) {
          let repsNum = 10;
          if (ej.repsMin) {
            repsNum = Number(ej.repsMin);
          } else if (ej.reps) {
            const extraido = String(ej.reps).match(/\d+/);
            if (extraido) repsNum = Number(extraido[0]);
          }

          volumenTotal += pesoNum * repsNum * seriesReales;
        }
      });
    }

    const xpFinal = Math.round((this.sesionHoy.xp || 500) * Math.min(1, progresoActual));
    const nombreSesion = this.sesionHoy.nombre || 'Entrenamiento';
    const tiempoFinal = this.obtenerTiempoFormateado();

    // Limpiamos la sesión en memoria para evitar reenvíos si vuelven atrás
    this.sesionHoy = null;
    this.inicioSesionMs = 0;

    try {
      const alumnoRef = doc(this.firestore, `usuarios/${this.uidAlumno}`);
      await updateDoc(alumnoRef, {
        ultimaActividad: new Date(),
        rachaActual: increment(1) 
      });
    } catch (error) {
      console.error('Error al actualizar la racha:', error);
    }

    this.navCtrl.navigateRoot(['/entreno/resumen'], {
      state: { 
        datos: {
          nombreRutina: nombreSesion, 
          xpGanada: xpFinal,
          totalKilos: volumenTotal, 
          tiempo: tiempoFinal
        }
      }
    }); 
  }
  
  regresar() { this.navCtrl.back(); }
}