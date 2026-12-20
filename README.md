# Kanso

**Entorno web minimalista de tracción visual y anclaje sensorial para el trabajo de escritorio**, diseñado para reducir la parálisis del inicio en personas con TDAH y otros perfiles neurodivergentes.

Frente a los gestores de productividad convencionales cargados de métricas y fricción, Kanso sustituye la sobrecarga cognitiva por un paisaje 3D que evoluciona de forma orgánica a medida que avanzas en tu sesión — **100% en el navegador, sin cuentas ni servidores externos**.

---

## Características principales

* **Check-in previo y activación suave:** Chequeo rápido de energía, necesidades físicas y movimiento antes de empezar, con un asistente opcional de estiramientos de 2 minutos guiado por voz sintética (`Web Speech API`) y avisos sonoros suaves (siempre saltable).
* **Monofoco no punitivo (*"Un paso cada vez"*):** Gestión ligera de bloques de tiempo con persistencia local (`localStorage`). Si pausas o descansas, el progreso nunca se pierde: el entorno simplemente entra en reposo.
* **Escenarios 3D en evolución (Blender + React Three Fiber + GSAP):**
  * Modelos `.glb` propios optimizados con compresión **Draco** y decodificador local en `public/draco/`.
  * Progresión por fases (`0 → 4`) con animaciones de aparición escalonada en GSAP.
  * Ciclo continuo **Noche estrellada → Amanecer → Día soleado** sincronizado con el avance de la sesión.
  * Shaders GLSL propios para la bóveda celeste, estelas de viento en el fondo y fuego volumétrico en propulsores (`fx_thruster_*`).
* **Motor procedural de sonido ambiente (`Web Audio API`):** Generación en tiempo real sin archivos de audio externos (`Ruido marrón`, `Lluvia suave`, `Viento sutil` y `Silencio`), con fundidos cruzados suaves y control de volumen.
* **Herramientas de flujo y accesibilidad:**
  * **Post-it** arrastrable (*"Idea rápida"*) y widget de **Reloj**.
  * **Modo Zen** con la tecla `H` para ocultar toda la interfaz y dejar solo el paisaje.
  * **Preferencias visuales:** `Texto ampliado`, `Contraste reforzado`, `Bajo deslumbramiento`, `Movimiento reducido` y `Modo oscuro`.
  * **Diseño responsive:** Adaptado a escritorio y dispositivos móviles (cámara vertical y panel inferior desplegable).

---

## Stack tecnológico

* **Frontend:** React 19 + Vite + Zustand
* **3D y Animación:** Three.js + React Three Fiber + Drei + GSAP
* **Modelado 3D:** Blender (`glTF 2.0 / .glb` con compresión Draco)
* **Audio y Voz:** Web Audio API + Web Speech API

---

## Estructura del proyecto

```text
kanso/
├── public/
│   ├── draco/                  # Decodificador Draco local (JS + WASM)
│   └── models/                 # Modelos .glb exportados desde Blender
├── src/
│   ├── config/                 # Escenarios, paletas día/noche y ambientes
│   ├── modules/
│   │   ├── audio/              # Motor procedural Web Audio API
│   │   ├── checkin/            # Modal de check-in y estiramientos guiados
│   │   ├── hud/                # TopBar, TimerPill y BottomDock
│   │   ├── preferences/        # Modal de accesibilidad y preferencias
│   │   ├── scene/              # Escena R3F, cargador Blender, atmósfera y shaders GLSL
│   │   ├── tasks/              # Panel de bloques ("Un paso cada vez")
│   │   └── widgets/            # Post-it rápido y reloj
│   ├── store/                  # Estado global persistente con Zustand
│   └── styles/                 # Design tokens y estilos globales
├── index.html
├── package.json
└── vite.config.js
```

---

## Instalación y uso local

```bash
# Instalar dependencias
npm install

# Arrancar servidor de desarrollo
npm run dev

# Generar build de producción en dist/
npm run build
```

*(En Windows PowerShell, si la política de ejecución restringe `npm.ps1`, utiliza `npm.cmd` en su lugar).*

---

## Despliegue en Vercel

1. Sube este repositorio a GitHub.
2. Importa el proyecto en [Vercel](https://vercel.com/).
3. Vercel detectará **Vite** automáticamente (`Build Command: npm run build`, `Output Directory: dist`).
4. Pulsa **Deploy** — no requiere variables de entorno.
