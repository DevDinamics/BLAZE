import { Component, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { take } from 'rxjs/operators';

import { 
  IonContent, IonIcon, IonModal,
  NavController, AlertController, LoadingController, ToastController 
} from '@ionic/angular/standalone';

import { CoachService } from 'src/app/services/coach';
import { AuthService } from 'src/app/services/auth';
import { normalizarAvatarUrl, estaEnLinea } from 'src/app/utils/avatar.util';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';

import { addIcons } from 'ionicons';
import { 
  add, timeOutline, layersOutline, arrowBack, search,
  documentTextOutline, folderOpenOutline, ellipsisHorizontal,
  createOutline, trashOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-rutinas',
  templateUrl: './rutinas.page.html',
  styleUrls: ['./rutinas.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    IonContent, IonIcon, IonModal
  ]
})
export class RutinasPage {

  private injector = inject(EnvironmentInjector);

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';
  readonly bannerFallback = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1000&auto=format&fit=crop';

  segmento: 'activas' | 'plantillas' = 'activas';
  busqueda = '';

  rutinasActivas: any[] = [];
  misPlantillas: any[] = [];
  cargando = true;

  bannersListos: Record<string, boolean> = {};
  avataresListos: Record<string, boolean> = {};

  mostrarModalOpciones = false;
  rutinaSeleccionada: any = null;

  iconAdd = add;
  iconArrowBack = arrowBack;
  iconEllipsis = ellipsisHorizontal;
  iconDocumentText = documentTextOutline;
  iconFolderOpen = folderOpenOutline;
  iconLayers = layersOutline;
  iconCreate = createOutline;
  iconTrash = trashOutline;
  iconTime = timeOutline;
  iconSearch = search;

  constructor(
    private firestore: Firestore,
    private coachService: CoachService,
    private authService: AuthService,
    private navCtrl: NavController,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController,
    private toastCtrl: ToastController
  ) {
    addIcons({
      add, timeOutline, layersOutline, arrowBack, search,
      documentTextOutline, folderOpenOutline, ellipsisHorizontal,
      createOutline, trashOutline
    });
  }

  ionViewWillEnter() {
    this.cargarRutinas();
  }

  get rutinasFiltradas(): any[] {
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return this.rutinasActivas;
    return this.rutinasActivas.filter(r =>
      (r.nombre || '').toLowerCase().includes(q) ||
      (r.nombreAlumno || '').toLowerCase().includes(q) ||
      (r.nivel || '').toLowerCase().includes(q)
    );
  }

  get plantillasFiltradas(): any[] {
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return this.misPlantillas;
    return this.misPlantillas.filter(p =>
      (p.nombre || '').toLowerCase().includes(q) ||
      (p.nivel || '').toLowerCase().includes(q)
    );
  }

  onBannerCargado(id: string) {
    if (id) this.bannersListos[id] = true;
  }

  onBannerError(event: Event, id: string) {
    const img = event.target as HTMLImageElement;
    if (img && img.src !== this.bannerFallback) {
      img.src = this.bannerFallback;
    }
    if (id) this.bannersListos[id] = true;
  }

  onAvatarCargado(key: string) {
    if (key) this.avataresListos[key] = true;
  }

  onAvatarError(event: Event, key: string) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.avatarFallback)) {
      img.src = this.avatarFallback;
    }
    if (key) this.avataresListos[key] = true;
  }

  cargarRutinas() {
    this.cargando = true;
    this.authService.user$.pipe(take(1)).subscribe(async user => {
      if (!user) {
        this.cargando = false;
        return;
      }

      try {
        const todas: any = await runInInjectionContext(this.injector, () =>
          this.coachService.obtenerMisRutinas(user.uid)
        );

        if (todas && Array.isArray(todas)) {
          const plantillas = todas.filter((r: any) => r.esPlantilla === true);
          const activas = todas.filter((r: any) => !r.esPlantilla);

          plantillas.forEach(p => p.totalEjercicios = this.contarEjercicios(p));
          activas.forEach(r => r.totalEjercicios = this.contarEjercicios(r));

          const idsAlumnos = [...new Set(activas.map(r => r.alumnoId).filter(Boolean))];
          const mapaAlumnos: Record<string, { nombre: string; foto: string; online: boolean }> = {};

          await Promise.all(
            idsAlumnos.map(async (alumnoId: string) => {
              try {
                const snap = await runInInjectionContext(this.injector, () =>
                  getDoc(doc(this.firestore, `usuarios/${alumnoId}`))
                );
                if (snap.exists()) {
                  const data = snap.data();
                  const nombreCompleto = `${data['nombre'] || ''} ${data['apellido'] || ''}`.trim();
                  mapaAlumnos[alumnoId] = {
                    nombre: nombreCompleto || 'Atleta',
                    foto: normalizarAvatarUrl(data['foto'], this.avatarFallback),
                    online: estaEnLinea(data)
                  };
                }
              } catch (e) {
                console.error('Error buscando alumno:', alumnoId, e);
              }
            })
          );

          activas.forEach(r => {
            if (r.alumnoId && mapaAlumnos[r.alumnoId]) {
              r.nombreAlumno = mapaAlumnos[r.alumnoId].nombre;
              r.fotoAlumno = mapaAlumnos[r.alumnoId].foto;
              r.alumnoOnline = mapaAlumnos[r.alumnoId].online;
            } else {
              r.fotoAlumno = this.avatarFallback;
              r.alumnoOnline = false;
            }
          });

          this.misPlantillas = plantillas;
          this.rutinasActivas = activas;
        } else {
          this.misPlantillas = [];
          this.rutinasActivas = [];
        }
      } catch (error) {
        console.error('Error cargando rutinas:', error);
        this.mostrarToast('Error al cargar las rutinas', 'danger');
      } finally {
        this.cargando = false;
      }
    });
  }

  private contarEjercicios(rutina: any): number {
    if (!rutina?.sesiones || !Array.isArray(rutina.sesiones)) return 0;
    return rutina.sesiones.reduce((acc: number, s: any) => {
      return acc + (Array.isArray(s.ejercicios) ? s.ejercicios.length : 0);
    }, 0);
  }

  limpiarNombre(nombre: string): string {
    if (!nombre) return 'Sin título';
    return nombre.replace(/\(Plantilla\)/gi, '').replace(/\(Copia\)/gi, '').trim();
  }

  crearNuevo() {
    if (this.segmento === 'plantillas') {
      this.navCtrl.navigateForward(['/coach/crear-rutina'], {
        queryParams: { modo: 'plantilla' }
      });
    } else {
      this.navCtrl.navigateForward(['/coach/crear-rutina']);
    }
  }

  abrirOpciones(rutina: any) {
    this.rutinaSeleccionada = rutina;
    this.mostrarModalOpciones = true;
  }

  cerrarOpciones() {
    this.mostrarModalOpciones = false;
    setTimeout(() => {
      if (!this.mostrarModalOpciones) {
        this.rutinaSeleccionada = null;
      }
    }, 350);
  }

  editarRutina() {
    const rutina = this.rutinaSeleccionada;
    if (!rutina?.id) {
      this.mostrarToast('No se encontró el ID de la rutina', 'warning');
      return;
    }

    this.mostrarModalOpciones = false;

    setTimeout(() => {
      this.navCtrl.navigateForward(['/coach/crear-rutina'], {
        queryParams: {
          id: rutina.id,
          ...(rutina.esPlantilla ? { modo: 'plantilla' } : {})
        }
      });
    }, 200);
  }

  async iniciarBorrado() {
    if (this.rutinaSeleccionada) {
      await this.confirmarBorrar(this.rutinaSeleccionada);
    }
  }

  async confirmarBorrar(rutina: any) {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar plan',
      message: `Se eliminará permanentemente ${rutina.esPlantilla ? 'esta plantilla' : 'esta rutina asignada'}.`,
      mode: 'ios',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            this.mostrarModalOpciones = false;
            const loading = await this.loadingCtrl.create({ message: 'Eliminando...', mode: 'ios' });
            await loading.present();

            try {
              await runInInjectionContext(this.injector, () =>
                this.coachService.eliminarRutina(rutina.id)
              );
              this.mostrarToast('Eliminado correctamente', 'success');
              this.cargarRutinas();
            } catch (error) {
              console.error('Error al borrar de Firestore:', error);
              this.mostrarToast('Error al eliminar de la base de datos', 'danger');
            } finally {
              loading.dismiss();
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async mostrarToast(mensaje: string, color: string) {
    const toast = await this.toastCtrl.create({
      message: mensaje,
      duration: 2400,
      color,
      mode: 'ios',
      position: 'top'
    });
    await toast.present();
  }

  regresar() {
    this.navCtrl.back();
  }
}