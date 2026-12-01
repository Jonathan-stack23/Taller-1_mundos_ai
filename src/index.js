// src/index.js
// Responsabilidad: orquestar los tres pasos en orden y manejar los errores.

const fs = require('node:fs');
const path = require('node:path');

const { USO, crearMundo, guardarMundo, leerMundo } = require('./mundo');
const { escribirVerso } = require('./verso');
const { generarVoz } = require('./voz');

// Rutas construidas desde la ubicación de este archivo (no desde donde se ejecuta).
const RUTA_ENV = path.join(__dirname, '..', '.env');
const CARPETA_VERSOS = path.join(__dirname, '..', 'versos');
const CARPETA_AUDIOS = path.join(__dirname, '..', 'audios');

function rutaVerso(id) {
  return path.join(CARPETA_VERSOS, `mundo_${id}.txt`);
}

function rutaAudio(id) {
  return path.join(CARPETA_AUDIOS, `mundo_${id}.wav`);
}

// Traducimos los errores técnicos a mensajes claros en español (Parte 5).
function mensajeClaro(error) {
  // Sin conexión o URL mal escrita: fetch lanza un TypeError.
  if (error instanceof TypeError) {
    return 'No se pudo conectar. Revisa tu internet o la URL.';
  }
  // Se acabó el tiempo de espera: AbortSignal.timeout.
  if (error.name === 'TimeoutError') {
    return 'El servicio tardó demasiado en responder.';
  }
  // Clave inválida o sin permisos.
  if (error.estado === 401 || error.estado === 403) {
    return 'La API key no es válida. Revisa tu archivo .env.';
  }
  // Límite de uso.
  if (error.estado === 402 || error.estado === 429) {
    return 'Superaste el límite gratuito. Espera un momento (revisa el encabezado retry-after si existe).';
  }
  // Petición rechazada (por ejemplo, el verso supera los 200 caracteres).
  if (error.estado === 400) {
    return 'El servicio rechazó la petición. Revisa el modelo, la voz o que el verso no supere los 200 caracteres.';
  }
  // Modelo, voz o URL incorrectos.
  if (error.estado === 404 || error.estado === 410) {
    return 'El modelo o la URL no existen. Revisa tu configuración.';
  }
  return error.message;
}

async function main() {
  // Cargamos las variables del archivo .env (Node 20.12 o superior).
  if (!fs.existsSync(RUTA_ENV)) {
    console.error('No se encontró el archivo .env. Copia .env.example a .env y pon tus claves.');
    process.exitCode = 1;
    return;
  }
  process.loadEnvFile(RUTA_ENV);

  const args = process.argv.slice(2);

  // ------------------ Paso 1: crear y guardar el objeto JSON ------------------
  let mundo;
  try {
    mundo = crearMundo(args);
  } catch (error) {
    // Error de validación de los argumentos.
    console.error(`Error: ${error.message}`);
    console.error(USO);
    process.exitCode = 1;
    return;
  }

  const rutaJson = guardarMundo(mundo);
  console.log(`Paso 1: mundo guardado en data/mundo_${mundo.id}.json`);

  // ------------- Paso 2: leer el JSON y pedir el verso ------------------
  const rutaTxt = rutaVerso(mundo.id);
  let verso;

  if (fs.existsSync(rutaTxt)) {
    // Ahorro de cuota: ya teníamos el verso.
    verso = fs.readFileSync(rutaTxt, 'utf-8');
    console.log('Paso 2: el verso ya existía, no se llamó al modelo de texto.');
  } else {
    try {
      // Consultamos el JSON guardado, no el objeto que teníamos en memoria.
      const mundoLeido = leerMundo(rutaJson);
      verso = await escribirVerso(mundoLeido);
    } catch (error) {
      console.error(`Paso 2: ${mensajeClaro(error)}`);
      process.exitCode = 1;
      return;
    }
    fs.mkdirSync(CARPETA_VERSOS, { recursive: true });
    fs.writeFileSync(rutaTxt, verso, 'utf-8');
    console.log(`Paso 2: verso guardado en versos/mundo_${mundo.id}.txt`);
  }

  // ------------------- Paso 3: generar y guardar el audio --------------------
  const rutaWav = rutaAudio(mundo.id);

  if (fs.existsSync(rutaWav)) {
    // Ahorro de cuota: ya teníamos el audio.
    console.log('Paso 3: el audio ya existía, no se llamó al modelo de voz.');
  } else {
    let bytes;
    try {
      // El verso se lee desde el archivo .txt guardado en el paso 2.
      bytes = await generarVoz(verso);
    } catch (error) {
      console.error(`Paso 3: ${mensajeClaro(error)}`);
      process.exitCode = 1;
      return;
    }
    fs.mkdirSync(CARPETA_AUDIOS, { recursive: true });
    // Los bytes se guardan tal cual, SIN pasar 'utf-8'.
    fs.writeFileSync(rutaWav, bytes);
    console.log(`Paso 3: audio guardado en audios/mundo_${mundo.id}.wav`);
  }

  console.log('Listo. Escucha la carpeta audios/');
}

main();
