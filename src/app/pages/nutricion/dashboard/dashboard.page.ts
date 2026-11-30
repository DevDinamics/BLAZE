import { Component, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonToolbar, IonIcon,
  NavController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  waterOutline, restaurantOutline, leafOutline, flameOutline,
  addOutline, removeOutline, checkmarkOutline, lockClosedOutline, timeOutline
} from 'ionicons/icons';

import {
  Firestore, collection, query, where, getDocs, doc, updateDoc, limit
} from '@angular/fire/firestore';
import { AuthService } from 'src/app/services/auth';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';

interface MetasNutricionales {
  calorias: number;
  proteina: number;
  carbos: number;
  grasa: number;
  agua: number;
}

interface MacrosNum {
  proteina: number;
  carbos: number;
  grasa: number;
}

interface Comida {
  tipo: string;
  hora: string;
  nombre: string;
  calorias: number;
  macros: string;
  macrosNum?: MacrosNum;
  imagen: string;
  completado: boolean;
}

interface Consumo {
  calorias: number;
  proteina: number;
  carbos: number;
  grasa: number;
  agua: number;
}

@Component({
  selector: 'app-nutricion',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: true,
  imports: [
    IonContent, IonHeader, IonToolbar, IonIcon,
    CommonModule, FormsModule
  ]
})
export class NutricionPage implements OnDestroy {

  private firestore = inject(Firestore);

  cargando = true;
  tienePlan = false;
  nombrePlan = '';
  suscripcionAuth: Subscription | null = null;

  private dietaDocId: string | null = null;
  private guardandoAgua = false;

  metas: MetasNutricionales = {
    calorias: 2500, proteina: 180, carbos: 260, grasa: 75, agua: 3000
  };

  consumo: Consumo = {
    calorias: 0, proteina: 0, carbos: 0, grasa: 0, agua: 0
  };

  comidas: Comida[] = [];

  constructor(
    private navCtrl: NavController,
    private authService: AuthService,
    private toastCtrl: ToastController
  ) {
    addIcons({
      waterOutline, restaurantOutline, leafOutline, flameOutline,
      addOutline, removeOutline, checkmarkOutline,
      lockClosedOutline, timeOutline
    });
  }

  ionViewWillEnter() {
    if (this.suscripcionAuth) this.suscripcionAuth.unsubscribe();
    this.suscripcionAuth = this.authService.user$.pipe(take(1)).subscribe(user => {
      if (user) {
        this.verificarPlanNutricional(user.uid);
      } else {
        this.navCtrl.navigateRoot('/login');
      }
    });
  }

  ngOnDestroy() {
    if (this.suscripcionAuth) this.suscripcionAuth.unsubscribe();
  }

  private obtenerFechaHoyClave(): string {
    const hoy = new Date();
    const y = hoy.getFullYear();
    const m = String(hoy.getMonth() + 1).padStart(2, '0');
    const d = String(hoy.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  async verificarPlanNutricional(uid: string) {
    this.cargando = true;
    try {
      const q = query(
        collection(this.firestore, 'dietas'),
        where('alumnoId', '==', uid),
        where('activa', '==', true),
        limit(1)
      );

      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        this.tienePlan = true;
        const docSnap = snapshot.docs[0];
        this.dietaDocId = docSnap.id;
        const datosDieta = docSnap.data();

        this.nombrePlan = datosDieta['nombrePlan'] || '';
        if (datosDieta['metas']) this.metas = { ...this.metas, ...datosDieta['metas'] };

        const comidasCargadas: Comida[] = Array.isArray(datosDieta['comidas']) ? datosDieta['comidas'] : [];
        const hoyClave = this.obtenerFechaHoyClave();
        const ultimoRegistroDia = datosDieta['fechaRegistroDiario'] || '';

        // Si cambió el día, reiniciamos el progreso diario de comidas y agua automáticamente
        if (ultimoRegistroDia !== hoyClave) {
          this.comidas = comidasCargadas.map(c => ({ ...c, completado: false }));
          this.consumo.agua = 0;

          await updateDoc(doc(this.firestore, 'dietas', this.dietaDocId), {
            comidas: this.comidas,
            consumoAgua: 0,
            fechaRegistroDiario: hoyClave
          });
        } else {
          this.comidas = comidasCargadas;
          this.consumo.agua = Number(datosDieta['consumoAgua'] || 0);
        }

        this.calcularTotales();
      } else {
        this.tienePlan = false;
      }
    } catch (error) {
      console.error('Error al buscar dieta:', error);
      this.tienePlan = false;
    } finally {
      this.cargando = false;
    }
  }

  regresar() {
    this.navCtrl.back();
  }

  irAlChat() {
    this.navCtrl.navigateForward('/entreno/chat');
  }

  async toggleComida(index: number) {
    if (!this.comidas[index]) return;

    this.comidas[index].completado = !this.comidas[index].completado;
    this.calcularTotales();

    if (this.dietaDocId) {
      try {
        const dietaRef = doc(this.firestore, 'dietas', this.dietaDocId);
        await updateDoc(dietaRef, {
          comidas: this.comidas,
          fechaRegistroDiario: this.obtenerFechaHoyClave()
        });
      } catch (error) {
        console.error('Error guardando la comida:', error);
        this.comidas[index].completado = !this.comidas[index].completado;
        this.calcularTotales();
      }
    }
  }

  async agregarAgua() {
    if (this.guardandoAgua) return;

    if (this.consumo.agua >= this.metas.agua) {
      const toast = await this.toastCtrl.create({
        message: 'Meta diaria de hidratación completada',
        duration: 2000,
        color: 'success',
        mode: 'ios',
        position: 'top'
      });
      toast.present();
      return;
    }

    this.consumo.agua = Math.min(this.consumo.agua + 250, this.metas.agua);
    await this.persistirAgua();
  }

  async restarAgua() {
    if (this.guardandoAgua || this.consumo.agua <= 0) return;
    this.consumo.agua = Math.max(0, this.consumo.agua - 250);
    await this.persistirAgua();
  }

  private async persistirAgua() {
    if (!this.dietaDocId) return;
    this.guardandoAgua = true;
    try {
      await updateDoc(doc(this.firestore, 'dietas', this.dietaDocId), {
        consumoAgua: this.consumo.agua,
        fechaRegistroDiario: this.obtenerFechaHoyClave()
      });
    } catch (e) {
      console.warn('No se pudo guardar el agua:', e);
    } finally {
      this.guardandoAgua = false;
    }
  }

  calcularTotales() {
    let totalCal = 0;
    let totalProt = 0;
    let totalCarbs = 0;
    let totalGrasa = 0;

    this.comidas.forEach(comida => {
      if (comida.completado) {
        totalCal += Number(comida.calorias) || 0;

        if (comida.macrosNum) {
          totalProt  += Number(comida.macrosNum.proteina) || 0;
          totalCarbs += Number(comida.macrosNum.carbos) || 0;
          totalGrasa += Number(comida.macrosNum.grasa) || 0;
        } else {
          const macros = this.parseMacros(comida.macros || '');
          totalProt  += macros.proteina;
          totalCarbs += macros.carbos;
          totalGrasa += macros.grasa;
        }
      }
    });

    this.consumo.calorias = totalCal;
    this.consumo.proteina = totalProt;
    this.consumo.carbos   = totalCarbs;
    this.consumo.grasa    = totalGrasa;
  }

  parseMacros(textoMacros: string): MacrosNum {
    const matches = textoMacros.match(/[\d.]+/g) ?? [];
    return {
      proteina: parseFloat(matches[0] ?? '0'),
      carbos:   parseFloat(matches[1] ?? '0'),
      grasa:    parseFloat(matches[2] ?? '0')
    };
  }

  get comidasCompletadasCount(): number {
    return this.comidas.filter(c => c.completado).length;
  }

  get pCalorias() { return this.metas.calorias ? Math.min(this.consumo.calorias / this.metas.calorias, 1) : 0; }
  get pProteina() { return this.metas.proteina ? Math.min(this.consumo.proteina / this.metas.proteina, 1) : 0; }
  get pCarbos()   { return this.metas.carbos   ? Math.min(this.consumo.carbos   / this.metas.carbos,   1) : 0; }
  get pGrasa()    { return this.metas.grasa    ? Math.min(this.consumo.grasa    / this.metas.grasa,    1) : 0; }
  get pAgua()     { return this.metas.agua     ? Math.min(this.consumo.agua     / this.metas.agua,     1) : 0; }

  get mensajeMotivacional(): string {
    const pct = this.pCalorias;
    if (pct === 0) return 'Inicia tu registro nutricional del día';
    if (pct < 0.5) return 'Buen ritmo, mantén tus tiempos de comida';
    if (pct < 1)   return 'Estás cerca de alcanzar tu objetivo calórico';
    return 'Objetivo nutricional diario completado';
  }
}