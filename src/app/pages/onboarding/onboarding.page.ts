import { Component, OnDestroy, ViewChild, ElementRef, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  NavController,
  ToastController,
  IonContent,
  IonIcon,
  IonModal,
  IonDatetime,
  IonAlert
} from '@ionic/angular/standalone';

import { addIcons } from 'ionicons';
import {
  arrowBackOutline, personOutline, peopleOutline, scaleOutline,
  barbellOutline, checkmarkOutline, calendarOutline, bodyOutline,
  fitnessOutline, flashOutline
} from 'ionicons/icons';

import { firstValueFrom, timeout } from 'rxjs';
import { filter, take } from 'rxjs/operators';

import { AuthService } from 'src/app/services/auth';
import { Firestore, doc, getDoc, setDoc, serverTimestamp } from '@angular/fire/firestore';

@Component({
  selector: 'app-onboarding',
  templateUrl: './onboarding.page.html',
  styleUrls: ['./onboarding.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, IonContent, IonIcon, IonModal, IonDatetime, IonAlert]
})
export class OnboardingPage implements OnDestroy {

  @ViewChild('confettiCanvas') confettiCanvas?: ElementRef<HTMLCanvasElement>;

  private firestore = inject(Firestore);
  private setupTimers: any[] = [];
  private animFrameId: number | null = null;

  pasoActual = 1;
  totalPasos = 1;
  edadMostrada: number | null = null;

  mostrarAlertaEdad = false;
  imagenesCargadas: { [url: string]: boolean } = {};

  // Estados de la pantalla de transición estilo Apple
  preparandoExperiencia = false;
  setupCompletado = false;
  progresoSetup = 0;
  mensajeTransicion = 'Estamos preparando todo para ti...';

  avataresAtleta = [
    'assets/avatar-entreno/avatar_h_1.webp',
    'assets/avatar-entreno/avatar_h_2.webp',
    'assets/avatar-entreno/avatar_h_3.webp',
    'assets/avatar-entreno/avatar_m_1.webp',
    'assets/avatar-entreno/avatar_m_2.webp',
    'assets/avatar-entreno/avatar_m_3.webp'
  ];

  avataresCoach = [
    'assets/avatar-coach/avatar-hombre-1.webp',
    'assets/avatar-coach/avatar-hombre-2.webp',
    'assets/avatar-coach/avatar-hombre-3.webp',
    'assets/avatar-coach/avatar-mujer-1.webp',
    'assets/avatar-coach/avatar-mujer-2.webp',
    'assets/avatar-coach/avatar-mujer-3.webp'
  ];

  iconArrowBack = arrowBackOutline;
  iconPerson = personOutline;
  iconPeople = peopleOutline;
  iconCalendar = calendarOutline;
  iconScale = scaleOutline;
  iconBarbell = barbellOutline;
  iconCheckmark = checkmarkOutline;

  opcionesObjetivo = [
    {
      label: 'Perder peso',
      value: 'Perder peso',
      desc: 'Reducir porcentaje de grasa manteniendo masa muscular',
      icon: scaleOutline
    },
    {
      label: 'Ganar músculo',
      value: 'Aumentar músculo',
      desc: 'Hipertrofia progresiva y desarrollo de fuerza',
      icon: barbellOutline
    },
    {
      label: 'Recomposición corporal',
      value: 'Recomposición',
      desc: 'Mejorar composición física y definición general',
      icon: bodyOutline
    },
    {
      label: 'Mejorar rendimiento',
      value: 'Rendimiento',
      desc: 'Potencia, resistencia y capacidad atlética',
      icon: flashOutline
    }
  ];

  get avataresDisponibles() {
    return this.datos.rol === 'coach' ? this.avataresCoach : this.avataresAtleta;
  }

  datos: any = {
    rol: '',
    genero: '',
    fechaNacimiento: '',
    peso: null,
    estatura: null,
    objetivo: '',
    experiencia: '',
    diasPorSemana: 4,
    tieneLesion: null,
    detalleLesion: '',
    especialidad: '',
    bio: '',
    avatar: ''
  };

  constructor(
    private navCtrl: NavController,
    private authService: AuthService,
    private toastCtrl: ToastController
  ) {
    addIcons({
      arrowBackOutline, personOutline, peopleOutline, scaleOutline,
      barbellOutline, checkmarkOutline, calendarOutline, bodyOutline,
      fitnessOutline, flashOutline
    });
  }

  ngOnDestroy() {
    this.setupTimers.forEach(t => clearTimeout(t));
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
  }

  generarArregloPasos(): number[] {
    return Array(this.totalPasos).fill(0);
  }

  seleccionarRol(rol: string) {
    this.datos.rol = rol;
    // Atleta: 1 Rol, 2 Género, 3 Fecha, 4 Medidas, 5 Objetivo, 6 Nivel/Días, 7 Lesiones, 8 Avatar
    // Coach:  1 Rol, 2 Especialidad/Bio, 3 Avatar
    this.totalPasos = rol === 'atleta' ? 8 : 3;
  }

  puedeAvanzar(): boolean {
    if (this.pasoActual === 1) return this.datos.rol !== '';

    if (this.datos.rol === 'atleta') {
      if (this.pasoActual === 2) return this.datos.genero !== '';
      if (this.pasoActual === 3) return this.datos.fechaNacimiento !== '';
      if (this.pasoActual === 4) return Number(this.datos.peso) >= 30 && Number(this.datos.estatura) >= 100;
      if (this.pasoActual === 5) return this.datos.objetivo !== '';
      if (this.pasoActual === 6) return this.datos.experiencia !== '' && this.datos.diasPorSemana > 0;
      if (this.pasoActual === 7) {
        if (this.datos.tieneLesion === null) return false;
        if (this.datos.tieneLesion && !this.datos.detalleLesion?.trim()) return false;
        return true;
      }
      if (this.pasoActual === 8) return this.datos.avatar !== '';
    }

    if (this.datos.rol === 'coach') {
      if (this.pasoActual === 2) return !!this.datos.especialidad?.trim() && !!this.datos.bio?.trim();
      if (this.pasoActual === 3) return this.datos.avatar !== '';
    }

    return true;
  }

  pasoSiguiente() {
    if (this.pasoActual < this.totalPasos) {
      this.pasoActual++;
    } else {
      this.finalizarOnboarding();
    }
  }

  pasoAnterior() {
    if (this.pasoActual > 1) {
      this.pasoActual--;
    }
  }

  actualizarEdad() {
    if (this.datos.fechaNacimiento) {
      const edadCalculada = this.calcularEdad(this.datos.fechaNacimiento);
      if (edadCalculada < 18) {
        this.mostrarAlertaEdad = true;
        this.datos.fechaNacimiento = '';
        this.edadMostrada = null;
      } else {
        this.edadMostrada = edadCalculada;
      }
    }
  }

  calcularEdad(fechaNacimiento: string): number {
    if (!fechaNacimiento) return 0;
    const hoy = new Date();
    const cumpleanos = new Date(fechaNacimiento);
    let edad = hoy.getFullYear() - cumpleanos.getFullYear();
    const mes = hoy.getMonth() - cumpleanos.getMonth();
    if (mes < 0 || (mes === 0 && hoy.getDate() < cumpleanos.getDate())) {
      edad--;
    }
    return isNaN(edad) ? 0 : edad;
  }

  async finalizarOnboarding() {
    if (this.preparandoExperiencia) return;

    this.preparandoExperiencia = true;
    this.setupCompletado = false;
    this.progresoSetup = 18;
    this.mensajeTransicion = 'Estamos preparando todo para ti...';

    // Secuencia progresiva de mensajes estilo Apple
    this.setupTimers.push(setTimeout(() => {
      this.progresoSetup = 55;
      this.mensajeTransicion = this.datos.rol === 'coach'
        ? 'Configurando tu panel de entrenador...'
        : 'Calibrando tus métricas y objetivos...';
    }, 1000));

    this.setupTimers.push(setTimeout(() => {
      this.progresoSetup = 85;
      this.mensajeTransicion = 'Personalizando tu experiencia Blaze...';
    }, 2100));

    try {
      const user = await firstValueFrom(
        this.authService.user$.pipe(
          filter(u => u !== undefined),
          take(1),
          timeout(7000)
        )
      ).catch(() => null);

      if (!user) {
        this.preparandoExperiencia = false;
        this.navCtrl.navigateRoot('/login');
        return;
      }

      const userRef = doc(this.firestore, `usuarios/${user.uid}`);
      const docExistente = await getDoc(userRef);
      const datosPrevios = docExistente.exists() ? docExistente.data() : {};

      // Sincronizamos todos los campos para que lleguen completos al Coach y al Perfil
      const perfilActualizado: any = {
        uid: user.uid,
        email: datosPrevios['email'] || user.email || '',
        nombre: datosPrevios['nombre'] || user.displayName || 'Atleta',
        rol: this.datos.rol,
        foto: this.datos.avatar,
        onboardingComplete: true
      };

      if (!datosPrevios['fechaRegistro']) {
        perfilActualizado.fechaRegistro = serverTimestamp();
      }

      if (this.datos.rol === 'atleta') {
        const pesoCalc = Number(this.datos.peso) || 0;
        const estaturaCm = Number(this.datos.estatura) || 0;
        const alturaMetros = estaturaCm > 3 ? Number((estaturaCm / 100).toFixed(2)) : estaturaCm;
        const lesionTexto = this.datos.tieneLesion ? this.datos.detalleLesion.trim() : '';

        perfilActualizado.genero = this.datos.genero;
        perfilActualizado.fechaNacimiento = this.datos.fechaNacimiento;
        perfilActualizado.edad = this.calcularEdad(this.datos.fechaNacimiento);
        perfilActualizado.peso = pesoCalc;
        perfilActualizado.estatura = estaturaCm;
        perfilActualizado.altura = alturaMetros; // Compatibilidad con Perfil y Coach
        perfilActualizado.objetivo = this.datos.objetivo;
        perfilActualizado.experiencia = this.datos.experiencia;
        perfilActualizado.diasPorSemana = Number(this.datos.diasPorSemana) || 4;
        perfilActualizado.tieneLesion = !!this.datos.tieneLesion;
        perfilActualizado.detalleLesion = lesionTexto;
        perfilActualizado.lesiones = lesionTexto; // Compatibilidad con Perfil y Coach
        perfilActualizado.xpTotal = datosPrevios['xpTotal'] ?? 0;
        perfilActualizado.rachaActual = datosPrevios['rachaActual'] ?? 0;
      } else {
        perfilActualizado.especialidad = this.datos.especialidad.trim() || 'Entrenamiento Personalizado';
        perfilActualizado.cargo = this.datos.especialidad.trim() || 'Coach Oficial';
        perfilActualizado.bio = this.datos.bio.trim() || 'Coach en BLAZE';
      }

      await setDoc(userRef, perfilActualizado, { merge: true });

      // Esperamos a que se complete la narrativa visual y lanzamos el confeti
      this.setupTimers.push(setTimeout(() => {
        this.progresoSetup = 100;
        this.setupCompletado = true;
        this.mensajeTransicion = 'Tu nuevo comienzo empieza hoy';
        this.lanzarConfeti();
      }, 3100));

      this.setupTimers.push(setTimeout(async () => {
        const destino = this.datos.rol === 'coach' ? '/coach/dashboard' : '/entreno';
        const viajeExitoso = await this.navCtrl.navigateRoot(destino, {
          animated: true,
          animationDirection: 'forward'
        });

        if (!viajeExitoso) {
          window.location.href = destino;
        }
      }, 5000));

    } catch (error: any) {
      this.setupTimers.forEach(t => clearTimeout(t));
      this.preparandoExperiencia = false;
      const toast = await this.toastCtrl.create({
        message: 'Error al guardar tu perfil: ' + (error.message || 'Verifica tu conexión.'),
        duration: 4000,
        color: 'danger',
        position: 'top',
        mode: 'ios'
      });
      await toast.present();
    }
  }

  // ============================================================
  // CONFETI NATIVO EN CANVAS (SIN LIBRERÍAS EXTERNAS)
  // ============================================================
  private lanzarConfeti() {
    const canvas = this.confettiCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colores = ['#56a8fb', '#1d7dfa', '#10b981', '#ffffff', '#38bdf8'];
    const particulas = Array.from({ length: 90 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 140,
      y: canvas.height * 0.45,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 1.15) * 15,
      size: Math.random() * 7 + 4,
      color: colores[Math.floor(Math.random() * colores.length)],
      rotation: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 12,
      alpha: 1
    }));

    const animar = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let activas = 0;

      particulas.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.38; // Gravedad
        p.vx *= 0.985;
        p.rotation += p.vRot;
        p.alpha -= 0.011;

        if (p.alpha > 0 && p.y < canvas.height + 20) {
          activas++;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate((p.rotation * Math.PI) / 180);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        }
      });

      if (activas > 0) {
        this.animFrameId = requestAnimationFrame(animar);
      }
    };

    this.animFrameId = requestAnimationFrame(animar);
  }
}