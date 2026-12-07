import { Component, OnInit, AfterViewInit, ViewChildren, QueryList, ElementRef, EnvironmentInjector, inject, runInInjectionContext } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { take } from 'rxjs/operators';
import { 
  IonContent, IonIcon, IonModal, IonHeader, IonToolbar, IonFooter,
  NavController, ToastController, LoadingController, ModalController, AlertController 
} from '@ionic/angular/standalone'; 
import { ActivatedRoute } from '@angular/router'; 
import { CoachService } from 'src/app/services/coach';
import { AuthService } from 'src/app/services/auth';
import { normalizarAvatarUrl } from 'src/app/utils/avatar.util';
import { SelectorEjerciciosPage } from 'src/app/modals/selector-ejercicios/selector-ejercicios.page';

import { addIcons } from 'ionicons';
import { 
  arrowBack, copyOutline, searchOutline, documentTextOutline, personOutline, 
  chevronDownOutline, createOutline, barbellOutline, trashOutline, flashOutline, 
  addCircleOutline, closeOutline, downloadOutline, checkmarkOutline, saveOutline, add
} from 'ionicons/icons';

@Component({
  selector: 'app-crear-rutina',
  templateUrl: './crear-rutina.page.html',
  styleUrls: ['./crear-rutina.page.scss'],
  standalone: true,
  imports: [
    IonContent, IonIcon, IonModal,
    IonHeader, IonToolbar, IonFooter,
    CommonModule, FormsModule
  ] 
})
export class CrearRutinaPage implements OnInit, AfterViewInit {

  private injector = inject(EnvironmentInjector);

  @ViewChildren('wheelCol1') wheelCol1List!: QueryList<ElementRef>;
  @ViewChildren('wheelCol2') wheelCol2List!: QueryList<ElementRef>;

  readonly avatarFallback = 'assets/avatar-coach/avatar-hombre-1.webp';
  readonly ejercicioFallback = 'assets/logo-bn.png';

  rutinaId: string | null = null; 
  uidCoach: string | null = null;
  cargandoDatos = true;
  esModoPlantilla = false;
  sesionActivaIndex = 0; 

  // Mapas de carga para skeleton de avatares e imágenes de ejercicios
  avataresListos: Record<string, boolean> = {};
  imagenesEjListas: Record<string, boolean> = {};

  private estadoInicialJson = '';

  iconArrowBack = arrowBack;
  iconCopy = copyOutline;
  iconSearch = searchOutline;
  iconDocumentText = documentTextOutline;
  iconPerson = personOutline;
  iconChevronDown = chevronDownOutline;
  iconCreate = createOutline;
  iconBarbell = barbellOutline;
  iconTrash = trashOutline;
  iconFlash = flashOutline;
  iconAddCircle = addCircleOutline;
  iconClose = closeOutline;
  iconDownload = downloadOutline;
  iconCheckmark = checkmarkOutline;
  iconSave = saveOutline;
  iconAdd = add;

  rutina = this.crearEstructuraInicial();

  alumnos: any[] = []; 
  misPlantillas: any[] = [];
  plantillasFiltradas: any[] = [];
  
  modalPlantillasAbierto = false;
  modalAlumnosAbierto = false; 

  mostrarModalPicker = false;
  pickerTipo: 'series' | 'reps' | 'descanso' = 'series';
  ejercicioSeleccionadoIndex: number = -1;
  pickerOpciones: any[] = [];
  pickerValorSeleccionado: any = null;
  pickerValorSeleccionado2: any = null;

  constructor(
    private navCtrl: NavController,
    private coachService: CoachService,
    private authService: AuthService,
    private toastCtrl: ToastController,
    private loadingCtrl: LoadingController,
    private modalCtrl: ModalController,
    private alertCtrl: AlertController,
    private route: ActivatedRoute 
  ) {
    addIcons({ 
      arrowBack, copyOutline, searchOutline, documentTextOutline, personOutline, 
      chevronDownOutline, createOutline, barbellOutline, trashOutline, flashOutline, 
      addCircleOutline, closeOutline, downloadOutline, checkmarkOutline, saveOutline, add
    });
  }

  private crearEstructuraInicial() {
    return {
      nombre: '',
      alumnoId: '', 
      semanas: 4, 
      nivel: 'Intermedio',
      sesiones: [
        { nombre: 'Día 1 · Push', ejercicios: [] as any[] },
        { nombre: 'Día 2 · Pull', ejercicios: [] as any[] },
        { nombre: 'Día 3 · Legs', ejercicios: [] as any[] },
        { nombre: 'Día 4 · Push 2', ejercicios: [] as any[] },
        { nombre: 'Día 5 · Pull 2', ejercicios: [] as any[] },
        { nombre: 'Día 6 · Legs 2', ejercicios: [] as any[] }
      ]
    };
  }

  private guardarSnapshotInicial() {
    this.estadoInicialJson = JSON.stringify(this.rutina);
  }

  get hayCambiosSinGuardar(): boolean {
    if (!this.estadoInicialJson) return false;
    return JSON.stringify(this.rutina) !== this.estadoInicialJson;
  }

  ngAfterViewInit() {}

  get alumnoSeleccionado(): any {
    return this.alumnos.find(a => a.uid === this.rutina.alumnoId) || null;
  }

  onAvatarCargado(uid: string) {
    if (uid) this.avataresListos[uid] = true;
  }

  onAvatarError(event: Event, uid?: string) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.avatarFallback)) {
      img.src = this.avatarFallback;
    }
    if (uid) this.avataresListos[uid] = true;
  }

  onImgEjercicioCargada(key: string) {
    this.imagenesEjListas[key] = true;
  }

  onImgEjercicioError(event: Event, key: string) {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.endsWith(this.ejercicioFallback)) {
      img.src = this.ejercicioFallback;
    }
    this.imagenesEjListas[key] = true;
  }

  ngOnInit() {}

  ionViewWillEnter() {
    const params = this.route.snapshot.paramMap;
    const queryParams = this.route.snapshot.queryParamMap;

    const idDetectado = queryParams.get('id') || params.get('id');
    const modoParam = queryParams.get('modo') || params.get('modo');
    const esPlantillaQuery = queryParams.get('esPlantilla');

    this.esModoPlantilla = (modoParam === 'plantilla' || esPlantillaQuery === 'true');
    this.rutinaId = idDetectado;
    this.sesionActivaIndex = 0;

    if (!this.rutinaId) {
      this.rutina = this.crearEstructuraInicial();
      this.guardarSnapshotInicial();
    }

    this.authService.user$.pipe(take(1)).subscribe(async user => {
      if (user) {
        this.uidCoach = user.uid;
        try {
          const [todosAlumnos, plantillas] = await Promise.all([
            runInInjectionContext(this.injector, () => this.coachService.obtenerMisAlumnos(this.uidCoach!)),
            runInInjectionContext(this.injector, () => this.coachService.obtenerMisPlantillas(this.uidCoach!))
          ]);

          this.alumnos = (todosAlumnos || [])
            .filter((a: any) => a.uid !== this.uidCoach)
            .map((a: any) => ({
              ...a,
              uid: a.uid || a.id,
              foto: normalizarAvatarUrl(a.foto, this.avatarFallback)
            }));

          this.misPlantillas = plantillas || [];
          this.plantillasFiltradas = [...this.misPlantillas];
        } catch (err) {
          console.error('Error cargando listas base:', err);
        }

        if (this.rutinaId) {
          await this.cargarDatosParaEditar(this.rutinaId);
        } else {
          this.cargandoDatos = false;
        }
      } else {
        this.cargandoDatos = false;
      }
    });
  }

  async cargarDatosParaEditar(id: string) {
    const loading = await this.loadingCtrl.create({ message: 'Cargando plan...', mode: 'ios' });
    await loading.present();
    try {
      const datos: any = await runInInjectionContext(this.injector, () =>
        this.coachService.obtenerRutinaPorId(id)
      );
      if (datos) {
        const sesionesCargadas = Array.isArray(datos.sesiones) && datos.sesiones.length > 0
          ? JSON.parse(JSON.stringify(datos.sesiones))
          : this.crearEstructuraInicial().sesiones;

        this.rutina = {
          ...this.crearEstructuraInicial(),
          ...datos,
          sesiones: sesionesCargadas
        };
        this.esModoPlantilla = (datos.esPlantilla === true);
        this.sesionActivaIndex = 0;
        this.guardarSnapshotInicial();
      } else {
        this.mostrarToast('No se encontró el plan solicitado', 'warning');
      }
    } catch (e) { 
      console.error('Error cargando rutina para editar:', e);
      this.mostrarToast('Error al cargar los datos del plan', 'danger');
    } finally { 
      loading.dismiss(); 
      this.cargandoDatos = false; 
    }
  }

  agregarSesion() {
    const siguienteNum = this.rutina.sesiones.length + 1;
    this.rutina.sesiones.push({
      nombre: `Día ${siguienteNum} · Sesión`,
      ejercicios: []
    });
    this.sesionActivaIndex = this.rutina.sesiones.length - 1;
  }

  eliminarSesionActual() {
    if (this.rutina.sesiones.length <= 1) return;
    this.rutina.sesiones.splice(this.sesionActivaIndex, 1);
    if (this.sesionActivaIndex >= this.rutina.sesiones.length) {
      this.sesionActivaIndex = this.rutina.sesiones.length - 1;
    }
  }

  async agregarEjercicio() {
    const modal = await this.modalCtrl.create({
      component: SelectorEjerciciosPage,
      breakpoints: [0, 0.9],
      initialBreakpoint: 0.9,
      handle: true
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss();
    if (role === 'confirm' && data) {
      const nuevos = data.map((ej: any) => ({
        nombre: ej.nombre,
        musculo: ej.musculo || 'General',
        imagen: ej.imagen || '',
        series: 4,
        repsMin: 8,
        repsMax: 12,
        descanso: 60,
        peso: null,
        nota: ''
      }));
      this.rutina.sesiones[this.sesionActivaIndex].ejercicios.push(...nuevos);
    }
  }

  eliminarEjercicio(index: number) {
    this.rutina.sesiones[this.sesionActivaIndex].ejercicios.splice(index, 1);
  }

  async guardarRutina() {
    if (!this.rutina.nombre.trim()) return this.mostrarToast('Agrega un nombre al plan', 'warning');
    if (!this.esModoPlantilla && !this.rutina.alumnoId) return this.mostrarToast('Selecciona un atleta', 'warning');
    this.ejecutarGuardadoFinal();
  }

  async ejecutarGuardadoFinal() {
    const loading = await this.loadingCtrl.create({ message: 'Guardando...', mode: 'ios' });
    await loading.present();
    try {
      const payload: any = {
        ...this.rutina,
        coachId: this.uidCoach,
        active: true,
        esPlantilla: this.esModoPlantilla
      };
      if (this.rutinaId) {
        payload.id = this.rutinaId;
      }

      await runInInjectionContext(this.injector, () =>
        this.coachService.crearRutina(payload)
      );
      
      this.guardarSnapshotInicial();
      const msj = this.esModoPlantilla ? 'Plantilla guardada con éxito' : 'Plan asignado con éxito';
      this.mostrarToast(msj, 'success');
      this.navCtrl.back();
    } catch (e) {
      this.mostrarToast('Error al guardar', 'danger');
    } finally {
      loading.dismiss();
    }
  }

  get tituloPicker(): string {
    if (this.pickerTipo === 'series') return 'Series';
    if (this.pickerTipo === 'reps') return 'Repeticiones';
    return 'Descanso';
  }

  private readonly ITEM_H = 44;

  private vibrarTick() {
    try {
      const capHaptics = (window as any)?.Capacitor?.Plugins?.Haptics;
      if (capHaptics?.selectionChanged) {
        capHaptics.selectionChanged();
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(8);
      }
    } catch {}
  }

  abrirPicker(tipo: 'series' | 'reps' | 'descanso', indexEjercicio: number) {
    this.pickerTipo = tipo;
    this.ejercicioSeleccionadoIndex = indexEjercicio;
    const ej = this.rutina.sesiones[this.sesionActivaIndex].ejercicios[indexEjercicio];

    if (tipo === 'series') {
      this.pickerOpciones = Array.from({ length: 10 }, (_, i) => ({ text: `${i + 1}`, value: i + 1 }));
      this.pickerValorSeleccionado  = ej.series;
      this.pickerValorSeleccionado2 = null;
    } else if (tipo === 'reps') {
      this.pickerOpciones = Array.from({ length: 30 }, (_, i) => ({ text: `${i + 1}`, value: i + 1 }));
      this.pickerValorSeleccionado  = ej.repsMin ?? 8;
      this.pickerValorSeleccionado2 = ej.repsMax ?? 12;
    } else {
      this.pickerOpciones = [
        { text: '15s',   value: 15  },
        { text: '30s',   value: 30  },
        { text: '45s',   value: 45  },
        { text: '60s',   value: 60  },
        { text: '75s',   value: 75  },
        { text: '90s',   value: 90  },
        { text: '2 min', value: 120 },
        { text: '3 min', value: 180 }
      ];
      this.pickerValorSeleccionado  = ej.descanso;
      this.pickerValorSeleccionado2 = null;
    }

    this.mostrarModalPicker = true;
    setTimeout(() => this.scrollToCurrentValues(false), 60);
  }

  private scrollToCurrentValues(smooth = true) {
    const behavior: ScrollBehavior = smooth ? 'smooth' : 'instant';
    const col1 = this.wheelCol1List?.first?.nativeElement as HTMLElement | undefined;
    if (col1) {
      const idx1 = this.pickerOpciones.findIndex((o: any) => o.value === this.pickerValorSeleccionado);
      if (idx1 >= 0) col1.scrollTo({ top: idx1 * this.ITEM_H, behavior });
    }
    if (this.pickerTipo === 'reps') {
      const col2 = this.wheelCol2List?.first?.nativeElement as HTMLElement | undefined;
      if (col2) {
        const idx2 = this.pickerOpciones.findIndex((o: any) => o.value === this.pickerValorSeleccionado2);
        if (idx2 >= 0) col2.scrollTo({ top: idx2 * this.ITEM_H, behavior });
      }
    }
  }

  seleccionarOpcionPicker(valor: any, columna: 1 | 2) {
    const idx = this.pickerOpciones.findIndex((o: any) => o.value === valor);
    if (idx < 0) return;

    if (columna === 1) {
      this.pickerValorSeleccionado = valor;
      const col1 = this.wheelCol1List?.first?.nativeElement as HTMLElement | undefined;
      col1?.scrollTo({ top: idx * this.ITEM_H, behavior: 'smooth' });
    } else {
      this.pickerValorSeleccionado2 = valor;
      const col2 = this.wheelCol2List?.first?.nativeElement as HTMLElement | undefined;
      col2?.scrollTo({ top: idx * this.ITEM_H, behavior: 'smooth' });
    }
    this.vibrarTick();
  }

  onWheelScroll(event: Event, columna: 1 | 2) {
    const el = event.target as HTMLElement;
    const rawIndex = Math.round(el.scrollTop / this.ITEM_H);
    const index = Math.max(0, Math.min(this.pickerOpciones.length - 1, rawIndex));
    const opt = this.pickerOpciones[index];
    if (!opt) return;

    if (columna === 1) {
      if (this.pickerValorSeleccionado !== opt.value) {
        this.pickerValorSeleccionado = opt.value;
        this.vibrarTick();
      }
    } else {
      if (this.pickerValorSeleccionado2 !== opt.value) {
        this.pickerValorSeleccionado2 = opt.value;
        this.vibrarTick();
      }
    }
  }

  confirmarPicker() {
    const ej = this.rutina.sesiones[this.sesionActivaIndex].ejercicios[this.ejercicioSeleccionadoIndex];

    if (this.pickerTipo === 'series') {
      ej.series = this.pickerValorSeleccionado;
    } else if (this.pickerTipo === 'reps') {
      const v1 = this.pickerValorSeleccionado ?? ej.repsMin;
      const v2 = this.pickerValorSeleccionado2 ?? ej.repsMax;
      ej.repsMin = Math.min(v1, v2);
      ej.repsMax = Math.max(v1, v2);
    } else {
      ej.descanso = this.pickerValorSeleccionado;
    }

    this.mostrarModalPicker = false;
  }

  async regresar() {
    if (!this.hayCambiosSinGuardar) {
      this.navCtrl.back();
      return;
    }

    const alert = await this.alertCtrl.create({
      mode: 'ios',
      header: '¿Salir sin guardar?',
      message: 'Se perderán los cambios realizados en esta rutina.',
      buttons: [
        { text: 'Seguir editando', role: 'cancel' },
        { text: 'Salir', role: 'destructive', handler: () => this.navCtrl.back() }
      ]
    });

    await alert.present();
  }

  async mostrarToast(m: string, c: string) {
    const t = await this.toastCtrl.create({ message: m, duration: 2200, color: c, mode: 'ios' });
    t.present();
  }

  abrirModalPlantillas()  { this.modalPlantillasAbierto = true;  }
  cerrarModalPlantillas() { this.modalPlantillasAbierto = false; }
  abrirModalAlumnos()     { this.modalAlumnosAbierto = true;     }
  cerrarModalAlumnos()    { this.modalAlumnosAbierto = false;    }

  seleccionarAlumno(a: any) {
    this.rutina.alumnoId = a.uid;
    this.cerrarModalAlumnos();
  }

  buscarPlantilla(ev: any) {
    const t = ev.target.value.toLowerCase();
    this.plantillasFiltradas = this.misPlantillas.filter(p => p.nombre.toLowerCase().includes(t));
  }

  seleccionarPlantilla(p: any) {
    this.rutina.sesiones = JSON.parse(JSON.stringify(p.sesiones || []));
    this.sesionActivaIndex = 0;
    this.cerrarModalPlantillas();
  }
}