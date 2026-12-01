// src/verso.js
// Responsabilidad: consultar al modelo de lenguaje (fetch) y devolver
// un verso literario corto que evoque el mundo imaginario.

// Mensaje de sistema: instrucciones que el modelo debe seguir.
// El idioma se inyecta con un template literal desde la variable VERSO_IDIOMA
// del .env, para que coincida con el idioma de la voz.
function construirMensajeSistema(idioma) {
  return [
    `You are a poet who writes loading-screen verses for a video game studio. Write in ${idioma}.`,
    'You will receive a JSON with a "situacion" (situation), a "mundo" (world) and exactly three "sentimientos" (feelings).',
    'Reply with ONE literary verse of 2 to 4 lines: poetry, not an explanation and not a story.',
    'Evoke the situation and the world with images and metaphors.',
    'Express the three feelings: it is better to suggest them with images than to list them.',
    'Maximum 180 characters in total, counting spaces and line breaks.',
    'Do not write a title, markdown, quotes, brackets, emojis or notes: the voice will read out loud everything it receives.',
    'Reply with the verse only.',
  ].join(' ');
}

// paso 1: pedir el verso al modelo de texto
async function escribirVerso(mundo) {
  const url = process.env.TEXTO_URL;
  const clave = process.env.TEXTO_API_KEY;
  const modelo = process.env.TEXTO_MODELO;
  const idioma = process.env.VERSO_IDIOMA || 'English';

  // El mensaje del usuario es el contenido del JSON del mundo.
  const cuerpo = {
    model: modelo,
    messages: [
      { role: 'system', content: construirMensajeSistema(idioma) },
      { role: 'user', content: JSON.stringify(mundo) },
    ],
  };

  // AbortSignal.timeout corta la petición si tarda más de 30 segundos.
  const respuesta = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${clave}`,
    },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(30000),
  });

  // Si la respuesta no es correcta, guardamos el estado para que index.js
  // lo traduzca a un mensaje claro en español.
  if (!respuesta.ok) {
    const error = new Error(`El modelo de texto respondió con estado ${respuesta.status}.`);
    error.estado = respuesta.status;
    throw error;
  }

  const datos = await respuesta.json();
  let verso = datos?.choices?.[0]?.message?.content?.trim() || '';

  // Validación: si llega vacío, lanzamos un Error.
  if (verso === '') {
    throw new Error('El modelo de texto devolvió un verso vacío.');
  }

  // Validación: si supera los 200 caracteres, lo recortamos en el último salto de
  // línea que quepa (el servicio de voz admite hasta 200) y avisamos al usuario.
  if (verso.length > 200) {
    const corte = verso.lastIndexOf('\n', 200);
    verso = corte > 0 ? verso.slice(0, corte) : verso.slice(0, 200);
    console.log('Aviso: el verso era muy largo y se recortó a 200 caracteres.');
  }

  return verso;
}

module.exports = { escribirVerso };
