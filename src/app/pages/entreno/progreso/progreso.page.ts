import { Component, OnDestroy, inject, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { 
  IonHeader, IonToolbar, IonContent, IonIcon, IonModal, 
  ToastController, LoadingController 
} from '@ionic/angular/standalone';
import { AuthService } from 'src/app/services/auth';
import { Firestore, doc, onSnapshot, collection, query, getDocs, where, Unsubscribe } from '@angular/fire/firestore';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { addIcons } from 'ionicons';
import html2canvas from 'html2canvas';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';

import { 
  flame, barbellOutline, time, checkmarkSharp,
  logoInstagram, downloadOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-progreso',
  templateUrl: './progreso.page.html',
  styleUrls: ['./progreso.page.scss'],
  standalone: true,
  imports: [
    IonHeader, IonToolbar, IonContent, IonIcon, IonModal,
    CommonModule, FormsModule, RouterModule
  ]
})
export class ProgresoPage implements OnDestroy {

  private firestore = inject(Firestore);
  private ngZone = inject(NgZone);
  
  perfil: any = null;
  private suscripcionPerfil?: Unsubscribe;
  private suscripcionAuth?: Subscription;

  nivelActual = 1;
  xpParaSiguienteNivel = 1000;
  xpEnNivelActual = 0;
  xpRestante = 1000;
  porcentajeProgreso = 0;

  stats = {
    entrenosCompletados: 0,
    rachaDias: 0,
    kilosLevantados: 0,
    minutosEntrenados: 0,
    tendenciaEntrenos: '+0',
    tendenciaKilos: '+0 kg'
  };

  barrasSesiones: number[] = [20, 20, 20, 20, 20, 20];
  barrasVolumen: number[] = [20, 20, 20, 20, 20, 20];
  historialReciente: any[] = [];

  semana = [
    { dia: 'L', completado: false, fecha: '' },
    { dia: 'M', completado: false, fecha: '' },
    { dia: 'X', completado: false, fecha: '' },
    { dia: 'J', completado: false, fecha: '' },
    { dia: 'V', completado: false, fecha: '' },
    { dia: 'S', completado: false, fecha: '' },
    { dia: 'D', completado: false, fecha: '' },
  ];

  cargandoMetricas = true;
  modalPreviewAbierto = false;
  imagenPreviewBase64 = '';
  imagenPreviewUri = '';
  avatarBase64 = '';
  fechaHoyStory = '';

  constructor(
    private authService: AuthService,
    private toastCtrl: ToastController,
    private loadingCtrl: LoadingController
  ) {
    addIcons({ 
      flame, barbellOutline, time, checkmarkSharp, logoInstagram, downloadOutline
    });
  }

  ionViewWillEnter() {
    this.configurarFechasSemanaActual();
    this.fechaHoyStory = new Date().toLocaleDateString('es-ES', {
      day: 'numeric', month: 'short', year: 'numeric'
    }).toUpperCase();

    if (this.suscripcionAuth) this.suscripcionAuth.unsubscribe();
    this.suscripcionAuth = this.authService.user$.pipe(take(1)).subscribe(user => {
      if (user) {
        this.cargarPerfilReal(user.uid);
        this.calcularMetricas(user.uid);
      } else {
        this.cargandoMetricas = false;
      }
    });
  }

  ionViewWillLeave() {
    this.limpiarSuscripciones();
  }

  ngOnDestroy() {
    this.limpiarSuscripciones();
  }

  private limpiarSuscripciones() {
    this.suscripcionPerfil?.();
    this.suscripcionPerfil = undefined;
    this.suscripcionAuth?.unsubscribe();
    this.suscripcionAuth = undefined;
  }

  get diasCompletadosSemana(): number {
    return this.semana.filter(d => d.completado).length;
  }

  get porcentajeSemana(): number {
    return Math.round((this.diasCompletadosSemana / 7) * 100);
  }

  cargarPerfilReal(uid: string) {
    this.suscripcionPerfil?.();
    const perfilRef = doc(this.firestore, 'usuarios', uid);
    this.suscripcionPerfil = onSnapshot(perfilRef, (docSnap) => {
      this.ngZone.run(() => {
        if (docSnap.exists()) {
          this.perfil = docSnap.data();
          this.calcularNivel(this.perfil.xpTotal || 0);
          this.prepararAvatarBase64();
        }
      });
    });
  }

  async prepararAvatarBase64() {
    let urlFoto = this.perfil?.foto;
    if (!urlFoto) {
      const nombreCodificado = this.perfil?.nombre ? encodeURIComponent(this.perfil.nombre) : 'Atleta';
      urlFoto = `https://ui-avatars.com/api/?name=${nombreCodificado}&background=1d7dfa&color=fff`;
    }

    try {
      const urlSegura = urlFoto.includes('?') ? `${urlFoto}&_t=${Date.now()}` : `${urlFoto}?_t=${Date.now()}`;
      const response = await fetch(urlSegura);
      const blob = await response.blob();
      const reader = new FileReader();
      reader.onloadend = () => {
        this.avatarBase64 = reader.result as string;
      };
      reader.readAsDataURL(blob);
    } catch {
      this.avatarBase64 = urlFoto;
    }
  }

  async calcularMetricas(uid: string) {
    this.cargandoMetricas = true;
    try {
      const historialRef = collection(this.firestore, 'solicitudes_aprobacion');
      const q = query(
        historialRef,
        where('alumnoId', '==', uid),
        where('estado', '==', 'aprobado')
      );

      const querySnapshot = await getDocs(q);
      const entrenos: any[] = [];

      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        let fechaRegistro = new Date();

        if (data['fecha']?.seconds) {
          fechaRegistro = new Date(data['fecha'].seconds * 1000);
        } else if (typeof data['fecha'] === 'string') {
          fechaRegistro = new Date(data['fecha']);
        }

        entrenos.push({
          id: docSnap.id,
          ...data,
          fechaReal: fechaRegistro,
          fechaTexto: fechaRegistro.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
        });
      });

      // Orden descendente (más reciente primero)
      entrenos.sort((a, b) => b.fechaReal.getTime() - a.fechaReal.getTime());

      let totalEntrenos = 0;
      let totalKilos = 0;
      let totalMinutos = 0;
      let rachaActual = 0;
      let ultimaFechaEntreno: Date | null = null;
      const fechasEntrenadas: string[] = [];

      const inicioEstaSemana = new Date(this.semana[0].fecha + 'T00:00:00').getTime();
      let entrenosEstaSemana = 0;
      let kilosEstaSemana = 0;

      entrenos.forEach((data) => {
        totalEntrenos++;
        const kilosSesion = Number(data['totalKilos']) || 0;
        const minsSesion = Number(data['duracionMinutos']) || 0;

        totalKilos += kilosSesion;
        totalMinutos += minsSesion;

        const fechaRegistro: Date = data.fechaReal;
        const fechaFormat = this.formatearFechaLocal(fechaRegistro);
        if (!fechasEntrenadas.includes(fechaFormat)) {
          fechasEntrenadas.push(fechaFormat);
        }

        if (fechaRegistro.getTime() >= inicioEstaSemana) {
          entrenosEstaSemana++;
          kilosEstaSemana += kilosSesion;
        }

        if (!ultimaFechaEntreno) {
          ultimaFechaEntreno = fechaRegistro;
          rachaActual = 1;
        } else {
          const diferenciaDias = this.diasEntreFechas(fechaRegistro, ultimaFechaEntreno);
          if (diferenciaDias === 1) {
            rachaActual++;
            ultimaFechaEntreno = fechaRegistro;
          } else if (diferenciaDias === 0) {
            // Mismo día, conserva racha sin duplicar
          }
        }
      });

      if (ultimaFechaEntreno && this.diasEntreFechas(ultimaFechaEntreno, new Date()) > 1) {
        rachaActual = 0;
      }

      this.stats.entrenosCompletados = totalEntrenos;
      this.stats.kilosLevantados = totalKilos;
      this.stats.minutosEntrenados = totalMinutos;
      this.stats.rachaDias = Math.max(rachaActual, Number(this.perfil?.rachaActual) || 0);
      this.stats.tendenciaEntrenos = `+${entrenosEstaSemana}`;
      this.stats.tendenciaKilos = kilosEstaSemana >= 1000
        ? `+${(kilosEstaSemana / 1000).toFixed(1)} t`
        : `+${Math.round(kilosEstaSemana)} kg`;

      // Construir gráficas reales con las últimas 6 sesiones (orden cronológico)
      const ultimas6 = [...entrenos].slice(0, 6).reverse();
      if (ultimas6.length > 0) {
        const maxMin = Math.max(...ultimas6.map(e => Number(e.duracionMinutos) || 30), 1);
        const maxKilos = Math.max(...ultimas6.map(e => Number(e.totalKilos) || 100), 1);

        const relleno = Array(Math.max(0, 6 - ultimas6.length)).fill(18);
        this.barrasSesiones = [
          ...relleno,
          ...ultimas6.map(e => Math.max(25, Math.round(((Number(e.duracionMinutos) || 30) / maxMin) * 100)))
        ];
        this.barrasVolumen = [
          ...relleno,
          ...ultimas6.map(e => Math.max(25, Math.round(((Number(e.totalKilos) || 100) / maxKilos) * 100)))
        ];
      }

      this.historialReciente = entrenos.slice(0, 5);
      this.mapearSemanaVisual(fechasEntrenadas);

    } catch (error) {
      console.error('Error calculando métricas:', error);
    } finally {
      this.cargandoMetricas = false;
    }
  }

  private formatearFechaLocal(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  configurarFechasSemanaActual() {
    const hoy = new Date();
    const diaSemana = hoy.getDay();
    const diferenciaLunes = hoy.getDate() - diaSemana + (diaSemana === 0 ? -6 : 1);
    const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), diferenciaLunes);

    for (let i = 0; i < 7; i++) {
      const fechaDia = new Date(lunes);
      fechaDia.setDate(lunes.getDate() + i);
      this.semana[i].fecha = this.formatearFechaLocal(fechaDia);
    }
  }

  mapearSemanaVisual(fechasEntrenadas: string[]) {
    this.semana.forEach(dia => {
      dia.completado = fechasEntrenadas.includes(dia.fecha);
    });
  }

  diasEntreFechas(fechaAntigua: Date, fechaReciente: Date) {
    const f1 = new Date(fechaAntigua.getFullYear(), fechaAntigua.getMonth(), fechaAntigua.getDate());
    const f2 = new Date(fechaReciente.getFullYear(), fechaReciente.getMonth(), fechaReciente.getDate());
    return Math.round((f2.getTime() - f1.getTime()) / 86400000);
  }

  // ============================================================
  // GENERACIÓN Y COMPARTICIÓN PARA INSTAGRAM STORIES (9:16)
  // ============================================================
  async compartirLogro() {
    const loading = await this.loadingCtrl.create({
      message: 'Generando tarjeta Story...', spinner: 'crescent', mode: 'ios'
    });
    await loading.present();

    try {
      const element = document.getElementById('shareImageNode');
      if (!element) throw new Error('No se encontró el lienzo de exportación');

      const canvas = await html2canvas(element, {
        scale: 1.5,
        useCORS: true,
        backgroundColor: '#0f172a',
        allowTaint: true
      });

      this.imagenPreviewBase64 = canvas.toDataURL('image/png', 1.0);

      if (Capacitor.isNativePlatform()) {
        const fileName = `blaze_story_${Date.now()}.png`;
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: this.imagenPreviewBase64,
          directory: Directory.Cache
        });
        this.imagenPreviewUri = savedFile.uri;
      }

      await loading.dismiss();
      this.modalPreviewAbierto = true;
    } catch (error) {
      console.error('Error al generar Story:', error);
      await loading.dismiss();
      this.mostrarToast('No se pudo generar la imagen.', 'danger');
    }
  }

  cerrarPreview() {
    this.modalPreviewAbierto = false;
  }

  async compartirNativo() {
    try {
      // 1. Plataforma Nativa (Capacitor iOS / Android): abre hoja nativa con Instagram Stories
      if (Capacitor.isNativePlatform() && this.imagenPreviewUri) {
        await Share.share({
          title: 'Progreso en Blaze',
          text: `Nivel ${this.nivelActual} · ${this.stats.rachaDias} días de racha en Blaze`,
          files: [this.imagenPreviewUri],
          dialogTitle: 'Compartir en Instagram Stories'
        });
        return;
      }

      // 2. Web Móvil / PWA con Web Share Level 2 (Safari iOS / Chrome Android)
      const res = await fetch(this.imagenPreviewBase64);
      const blob = await res.blob();
      const file = new File([blob], 'blaze-story.png', { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Mi progreso en Blaze'
        });
        return;
      }

      // 3. Fallback Desktop: descarga directa
      this.descargarImagen();
    } catch (err) {
      console.warn('Compartir cancelado o no disponible:', err);
    }
  }

  descargarImagen() {
    const a = document.createElement('a');
    a.href = this.imagenPreviewBase64;
    a.download = `blaze_story_${Date.now()}.png`;
    a.click();
    this.mostrarToast('Imagen guardada en tu dispositivo', 'success');
  }

  calcularNivel(xpTotal: number) {
    const limitesNiveles = [0, 1000, 2500, 4500, 7000, 10000, 15000];
    let nivel = 1;
    let xpBaseDeNivel = 0;
    let xpMetaDeNivel = limitesNiveles[1];

    for (let i = 1; i < limitesNiveles.length; i++) {
      if (xpTotal >= limitesNiveles[i]) {
        nivel = i + 1;
        xpBaseDeNivel = limitesNiveles[i];
        xpMetaDeNivel = limitesNiveles[i + 1] || Math.round(limitesNiveles[i] * 1.5);
      } else {
        break;
      }
    }

    this.nivelActual = nivel;
    this.xpEnNivelActual = xpTotal - xpBaseDeNivel;
    const xpNecesaria = Math.max(1, xpMetaDeNivel - xpBaseDeNivel);

    this.porcentajeProgreso = Math.round(Math.min((this.xpEnNivelActual / xpNecesaria) * 100, 100));
    this.xpParaSiguienteNivel = xpMetaDeNivel;
    this.xpRestante = Math.max(0, xpMetaDeNivel - xpTotal);
  }

  async mostrarToast(m: string, c: string) {
    const t = await this.toastCtrl.create({ message: m, duration: 2200, color: c, mode: 'ios', position: 'top' });
    t.present();
  }
}