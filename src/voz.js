// src/voz.js
// Responsabilidad: consultar al modelo de voz (texto a voz) con fetch y devolver
// los bytes (Buffer) del audio generado.

// paso 1: pedir el audio al modelo de voz
async function generarVoz(verso) {
  const url = process.env.VOZ_URL;
  const clave = process.env.VOZ_API_KEY;
  const voz = process.env.VOZ_NOMBRE || 'hannah';

  let cuerpo;

  // --- Servicio con clave estilo OpenAI (Groq · Orpheus): el modelo va en el cuerpo.
  //     La respuesta llega como los bytes del audio (WAV). ---
  if (!url.includes('cloudflare')) {
    cuerpo = {
      model: process.env.VOZ_MODELO,
      input: verso,
      voice: voz,
      response_format: 'wav',
    };
  } else {
    // --- Cloudflare Workers AI (Deepgram Aura-2): el modelo va dentro de la URL
    //     y el cuerpo usa otros campos. ---
    cuerpo = {
      text: verso,
      speaker: voz,
      encoding: 'linear16',
      container: 'wav',
    };
  }

  // Generar audio puede tardar más que generar texto: usamos 60 segundos.
  const respuesta = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${clave}`,
    },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(60000),
  });

  if (!respuesta.ok) {
    const error = new Error(`El modelo de voz respondió con estado ${respuesta.status}.`);
    error.estado = respuesta.status;
    throw error;
  }

  // Según el servicio, el audio llega de una forma u otra.
  const tipo = respuesta.headers.get('content-type') || '';
  let bytes;

  if (tipo.includes('application/json')) {
    // Caso alternativo: el audio viene como texto base64 dentro de un JSON.
    const datos = await respuesta.json();
    const base64 = datos?.result?.audio || datos?.audio;
    if (!base64) {
      throw new Error('El servicio de voz no devolvió el audio.');
    }
    // Decodificamos el base64 para obtener los bytes reales.
    bytes = Buffer.from(base64, 'base64');
  } else {
    // Caso habitual: la respuesta son directamente los bytes del audio.
    bytes = Buffer.from(await respuesta.arrayBuffer());
  }

  // Validación: que los bytes no vengan vacíos y que empiecen por RIFF,
  // la marca que tiene todo archivo WAV. Así evitamos guardar un mensaje de error.
  if (bytes.length === 0) {
    throw new Error('El servicio de voz devolvió un audio vacío.');
  }
  if (bytes.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error('El archivo recibido no es un WAV válido (no empieza por RIFF).');
  }

  return bytes;
}

module.exports = { generarVoz };
