import { Injectable } from '@angular/core';

export type GrupoMuscular =
  | 'Pecho'
  | 'Espalda'
  | 'Piernas'
  | 'Brazos'
  | 'Cardio'
  | 'Abdomen'
  | 'Hombros';

export interface Ejercicio {
  readonly id: string;
  readonly nombre: string;
  readonly musculo: GrupoMuscular;
  readonly imagen: string;
  readonly dificultad?: string;
}

const CDN_BASE = 'https://cdn.jsdelivr.net/gh/DevDinamics/baco_de_imagenes_guia@main';
const FALLBACK_IMAGEN = 'assets/logo-bn.png';

const CATALOGO_BASE: readonly Ejercicio[] = [
  // ==========================================
  // 🏋️‍♂️ PECHO (13 Ejercicios)
  // ==========================================
  { id: '1', nombre: 'Press de Banca plano', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Press-plano-bar.webp` },
  { id: '2', nombre: 'Aperturas banco plano', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Aperturas_con_mancuernas%20.webp` },
  { id: '3', nombre: 'Aperturas en banco inclinado', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Aperturas_inclinadas_con_mancuernas.webp` },
  { id: '4', nombre: 'Crossover en polea', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Cable-Crossover_.webp` },
  { id: '5', nombre: 'Fondos', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Parallel-Dip-Bar_.webp` },
  { id: '6', nombre: 'Peck Deck', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Peck-Deck_.webp` },
  { id: '7', nombre: 'Press de Banca inclinado', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Press%20banca%20inclinado%20con%20mancuernas%20.webp` },
  { id: '8', nombre: 'Press inclinado con mancuernas', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Press_de_banca_con_mancuernas.webp` },
  { id: '9', nombre: 'Press declinado con barra', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Press_de_banca_declinado_con_barra.webp` },
  { id: '10', nombre: 'Press declinado con mancuerna', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Press_de_banca_declinado_con_mancuernas.webp` },
  { id: '11', nombre: 'Press de banca en maquina', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Press_de_banca_en_m%C3%A1quina_sentado.webp` },
  { id: '12', nombre: 'Press inclinado con barra', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Press_de_banca_inclinado_con_barra.webp` },
  { id: '13', nombre: 'Flexiones para pecho', musculo: 'Pecho', imagen: `${CDN_BASE}/pectorales/Push-Ups_.webp` },

  // ==========================================
  // 🦇 ESPALDA (14 Ejercicios)
  // ==========================================
  { id: '14', nombre: 'Dominadas Estrictas', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Pull-Up_.webp` },
  { id: '15', nombre: 'Dominadas Cerradas', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Dominadas_cerradas_.webp` },
  { id: '16', nombre: 'Jalón al Pecho Agarre Cerrado Neutro', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Jal%C3%B3n_al_pecho_con_agarre_cerrado.webp` },
  { id: '17', nombre: 'Jalón al Pecho Agarre Supino', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Jal%C3%B3n_al_pecho_con_agrarre_invertido.webp` },
  { id: '18', nombre: 'Jalón Abierto', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Jal%C3%B3n_con_agarre_ancho.webp` },
  { id: '19', nombre: 'Pull Over con Cuerda', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Jal%C3%B3n_en_polea_con_cuerda%20.webp` },
  { id: '20', nombre: 'Jalón tras Nuca', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Jal%C3%B3n_tras_nuca%20.webp` },
  { id: '21', nombre: 'Dominadas Tras Nuca', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Behind-the-Neck-Pull-Up_.webp` },
  { id: '22', nombre: 'Pull Over con Mancuerna', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Pull_over_con_%20mancuerna_.webp` },
  { id: '23', nombre: 'Remo con Barra Agarre Supino', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Remo%20inclinado_con_barra_con_agarre_supinado.webp` },
  { id: '24', nombre: 'Remo con Barra Agarre Prono', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Remo_con_barra.webp` },
  { id: '25', nombre: 'Remo con Mancuerna Unilateral', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Remo_con_mancuerna_a_una_mano.webp` },
  { id: '26', nombre: 'Remo T', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Remo_en_barra_T.webp` },
  { id: '122', nombre: 'Remo en Polea', musculo: 'Espalda', imagen: `${CDN_BASE}/espalda/Remo_en_m%C3%A1quina%20.webp` },

  // ==========================================
  // 🦵 PIERNAS (38 Ejercicios)
  // ==========================================
  { id: '27', nombre: 'Abducción con Banda de Resistencia', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Band-Seated-Hip-Abduction_.webp` },
  { id: '28', nombre: 'Clamshells con Banda de Resistencia', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Banded-Clams_.webp` },
  { id: '29', nombre: 'Sentadilla Búlgara', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Barbell-Bulgarian-Split-Squat_.webp` },
  { id: '30', nombre: 'Hip Thrust con Barra', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Barbell-Hip-Thrust_.webp` },
  { id: '31', nombre: 'Peso Muerto Rumano', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Barbell-Romanian-Deadlift_.webp` },
  { id: '32', nombre: 'Bird Dog', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Bird-Dog_.webp` },
  { id: '33', nombre: 'Frog Pump', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Bodyweight-Frog-Pump_.webp` },
  { id: '34', nombre: 'Glute Bridge', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Bodyweight-Glute-Bridge_.webp` },
  { id: '35', nombre: 'Sentadilla', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Bodyweight-Squat_.png` },
  { id: '36', nombre: 'Burpees', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Burpees_.png` },
  { id: '37', nombre: 'Donkey Kicks', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Donkey-Kicks_.webp` },
  { id: '38', nombre: 'Sentadilla Goblet', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Dumbbell-Goblet-Squat_.webp` },
  { id: '39', nombre: 'Peso Muerto Rumano con Mancuerna', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Dumbbell-Romanian-Deadlift_.webp` },
  { id: '40', nombre: 'Step Up', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Dumbbell-Step-Up_.webp` },
  { id: '41', nombre: 'Fire Hydrant', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Fire-Hydrant_.webp` },
  { id: '42', nombre: 'Sentadilla Frontal', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Front-Squat_.webp` },
  { id: '43', nombre: 'Buenos Días', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Good-Morning_.webp` },
  { id: '44', nombre: 'Groiners', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Groiners_.webp` },
  { id: '45', nombre: 'Sentadilla Hack', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Hack-Squat_.webp` },
  { id: '46', nombre: 'Sentadilla con Salto', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Jump-Squat_.webp` },
  { id: '47', nombre: 'Sentadilla Sumo', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Kettlebell-Sumo-Deadlift_.webp` },
  { id: '48', nombre: 'Kettlebell Swing', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Kettlebell-Swing_.webp` },
  { id: '49', nombre: 'Knee Tuck Jumps', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Knee-Tuck-Jumps_.webp` },
  { id: '50', nombre: 'Extensión de Pierna', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Leg-Extension_.webp` },
  { id: '51', nombre: 'Prensa de Piernas', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Leg-Press_.webp` },
  { id: '52', nombre: 'Desplantes', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Lunge_.webp` },
  { id: '53', nombre: 'Curl Femoral', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Lying-Leg-Curl_.webp` },
  { id: '54', nombre: 'Abducción en Maquina', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Seated-Hip-Abduction-Machine_.webp` },
  { id: '55', nombre: 'Femoral Sentado en Maquina', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Seated-Leg-Curl_.webp` },
  { id: '56', nombre: 'Elevación Lateral de Piernas', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Side-Lying-Leg-Raise_.webp` },
  { id: '57', nombre: 'Peso Muerto Unilateral', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Single-Leg-Bodyweight-Deadlift_.webp` },
  { id: '58', nombre: 'Extensión de Piernas Unilateral', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Single-Leg-Extension_.webp` },
  { id: '59', nombre: 'Hip Thrust Unilateral', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Single-Leg-Glute-Bridge_.webp` },
  { id: '60', nombre: 'Hip Thrust en Maquina Smith', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Smith-Machine-Hip-Thrust_.webp` },
  { id: '61', nombre: 'Sentadilla Libre', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Squat_.webp` },
  { id: '62', nombre: 'Abducción en Polea', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Standing-Cable-Abduction_.webp` },
  { id: '63', nombre: 'Patada de Glúteo en Polea', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Standing-Cable-Kickback_.webp` },
  { id: '64', nombre: 'Sentadilla Isometrica', musculo: 'Piernas', imagen: `${CDN_BASE}/pierna/Wall-Sit_.webp` },

  // ==========================================
  // 💪 BRAZOS (14 Ejercicios)
  // ==========================================
  { id: '68', nombre: 'Curls de Bíceps', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Barbell-Curl_.webp` },
  { id: '69', nombre: 'Curl con mancuerna alternado', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Alternating-Dumbbell-Curl_.webp` },
  { id: '70', nombre: 'Curl de Bíceps Concentrado', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Dumbbell-Concentration-Curl_.webp` },
  { id: '71', nombre: 'Curl de Bíceps Barra Z Supino', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/EZ-Barbell-Curl_.webp` },
  { id: '72', nombre: 'Curl de Bíceps Banco Predicador', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/EZ-Barbell-Preacher-Curl_.webp` },
  { id: '73', nombre: 'Curl Martillo', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Hammer-Curl_.webp` },
  { id: '74', nombre: 'Curl en Banco Inclinado', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Incline-Dumbbell-Curl.webp` },
  { id: '75', nombre: 'Curl Invertido con Barra', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Reverse-Barbell-Curl_.webp` },
  { id: '76', nombre: 'Curl en Polea con Cuerda', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Rope-Cable-Curl_.webp` },
  { id: '77', nombre: 'Curl de Muñeca con Barra', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Seated-Barbell-Wrist-Curl_.webp` },
  { id: '78', nombre: 'Extensión de Muñeca con Barra', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Seated-Barbell-Wrist-Extension_.webp` },
  { id: '79', nombre: 'Curl Unilateral en Polea Baja', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Single-Arm-Low-Pulley-Cable-Curl_.webp` },
  { id: '80', nombre: 'Curl en Polea Alta', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Standing-High-Pulley-Cable-Curl_.webp` },
  { id: '81', nombre: 'Curl en Polea Baja Barra Recta', musculo: 'Brazos', imagen: `${CDN_BASE}/bicepcs/Straight-Bar-Low-Pulley-Cable-Curl_.webp` },

  // ==========================================
  // 🍫 ABDOMEN (8 Ejercicios)
  // ==========================================
  { id: '95', nombre: 'Plancha Abdominal', musculo: 'Abdomen', imagen: `${CDN_BASE}/abdominales/Plank_.webp` },
  { id: '96', nombre: 'Crunch Inverso con Rodillas Flexionadas', musculo: 'Abdomen', imagen: `${CDN_BASE}/abdominales/Bent-Knee-Reverse-Crunch_.webp` },
  { id: '97', nombre: 'Crunch Abdominal', musculo: 'Abdomen', imagen: `${CDN_BASE}/abdominales/Crunch_.webp` },
  { id: '98', nombre: 'Elevación de Piernas Colgado', musculo: 'Abdomen', imagen: `${CDN_BASE}/abdominales/Hanging-Leg-Raise_.webp` },
  { id: '99', nombre: 'Crunch con Brazos Extendidos', musculo: 'Abdomen', imagen: `${CDN_BASE}/abdominales/Long-Arm-Crunch_.webp` },
  { id: '100', nombre: 'Crunch Oblicuo', musculo: 'Abdomen', imagen: `${CDN_BASE}/abdominales/Oblique-Crunch_.webp` },
  { id: '101', nombre: 'Crunch en Polea Alta con Cuerda', musculo: 'Abdomen', imagen: `${CDN_BASE}/abdominales/Rope-Ab-Pulldown_.webp` },
  { id: '102', nombre: 'Plancha Comando (Up-Downs)', musculo: 'Abdomen', imagen: `${CDN_BASE}/abdominales/plank-get-ups.svg` },

  // ==========================================
  // 🏃‍♂️ HOMBROS (19 Ejercicios)
  // ==========================================
  { id: '103', nombre: 'Cruces Inversos en Polea Alta', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Cruces_inversos_en_polea_alta.webp` },
  { id: '104', nombre: 'Elevación Lateral con Mancuerna', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevacion_lateral_con_mancuerna_.webp` },
  { id: '105', nombre: 'Elevaciones Frontales con Barra', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevaciones_frontales_con_barra.webp` },
  { id: '106', nombre: 'Elevaciones Frontales en Polea a Una Mano', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevaciones_frontales_con_cable_a_una_mano.webp` },
  { id: '107', nombre: 'Elevaciones Posteriores (Pájaros)', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevaciones_posteriores_para_hombros_%22p%C3%A1jaro%22.webp` },
  { id: '108', nombre: 'Elevación Frontal en Polea Baja Agarre Neutro', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevaci%C3%B3n%20frontal%20con%20un_brazo_en_polea_baja_agarre_neutro.webp` },
  { id: '109', nombre: 'Elevación Frontal con Mancuerna a Dos Manos', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevaci%C3%B3n%20frontal_con_mancuerna_a_dos_manos%20.webp` },
  { id: '110', nombre: 'Elevación Lateral en Polea a Una Mano', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevaci%C3%B3n%20lateral%20con%20cable%20a%20una%20mano.webp` },
  { id: '111', nombre: 'Elevación Frontal con Mancuerna', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevaci%C3%B3n_frontal_con%20_mancuerna.webp` },
  { id: '112', nombre: 'Elevación Frontal con Mancuernas Agarre Neutro', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Elevaci%C3%B3n_frontal_con_mancuernas_agarre_neutro.webp` },
  { id: '113', nombre: 'Press Militar', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Press_Militar.webp` },
  { id: '114', nombre: 'Press Militar con Mancuernas', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Press_Militar_con_mancuernas.webp` },
  { id: '115', nombre: 'Press de Hombro con Mancuerna', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Press_de_hombro_con_mancuerna_.webp` },
  { id: '116', nombre: 'Press de Hombro en Máquina Smith', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Press_de_hombro_en_maquina_smith.webp` },
  { id: '117', nombre: 'Press Militar de Pie', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Press_militar_de_pie.webp` },
  { id: '118', nombre: 'Press Militar de Pie Tras Nuca', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Press_militar_de_pie_tras_nuca.webp` },
  { id: '119', nombre: 'Press Militar Sentado con Barra', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Press_militar_sentado_con_barra.webp` },
  { id: '120', nombre: 'Press Tras Nuca Sentado', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Press_tras_nuca_sentado.webp` },
  { id: '121', nombre: 'Remo al Mentón con Barra', musculo: 'Hombros', imagen: `${CDN_BASE}/hombro/Remo-al_menton_con_barra_.webp` },

  // ==========================================
  // 🫀 CARDIO / FULL BODY (1 Ejercicio)
  // ==========================================
  { id: '123', nombre: 'Burpees', musculo: 'Cardio', imagen: `${CDN_BASE}/pierna/Burpees_.png` }
];

@Injectable({
  providedIn: 'root'
})
export class EjerciciosService {
  private readonly catalogo = new Map<string, Ejercicio>(
    CATALOGO_BASE.map((ej) => [ej.id, Object.freeze({ ...ej })])
  );

  getEjercicios(): Ejercicio[] {
    return Array.from(this.catalogo.values(), (ej) => ({ ...ej }));
  }

  getEjercicioPorId(id: string): Ejercicio | undefined {
    const encontrado = this.catalogo.get(id);
    return encontrado ? { ...encontrado } : undefined;
  }

  getEjerciciosPorMusculo(musculo: GrupoMuscular): Ejercicio[] {
    return this.getEjercicios().filter((ej) => ej.musculo === musculo);
  }

  editarEjercicio(
    id: string,
    cambios: Partial<Pick<Ejercicio, 'nombre' | 'musculo' | 'dificultad' | 'imagen'>>
  ): Ejercicio | null {
    const actual = this.catalogo.get(id);
    if (!actual) return null;

    const nombreLimpio = typeof cambios.nombre === 'string'
      ? cambios.nombre.trim().slice(0, 80)
      : actual.nombre;

    const dificultadLimpia = typeof cambios.dificultad === 'string'
      ? cambios.dificultad.trim().slice(0, 30)
      : actual.dificultad;

    const imagenSegura = cambios.imagen !== undefined
      ? this.sanitizarUrlImagen(cambios.imagen, actual.imagen)
      : actual.imagen;

    const actualizado: Ejercicio = Object.freeze({
      id: actual.id,
      nombre: nombreLimpio || actual.nombre,
      musculo: cambios.musculo ?? actual.musculo,
      imagen: imagenSegura,
      ...(dificultadLimpia ? { dificultad: dificultadLimpia } : {})
    });

    this.catalogo.set(id, actualizado);
    return { ...actualizado };
  }

  private sanitizarUrlImagen(url: string, fallback: string): string {
    const limpia = (url || '').trim();
    if (!limpia) return fallback || FALLBACK_IMAGEN;
    if (limpia.startsWith('assets/')) return limpia;

    try {
      const parsed = new URL(limpia);
      return parsed.protocol === 'https:' ? parsed.toString() : fallback;
    } catch {
      return fallback;
    }
  }
}