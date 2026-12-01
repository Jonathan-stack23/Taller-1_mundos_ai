# PROMPT.md — Cómo construí `versos-ia`

## A. Declaración

**Usé IA: sí.**

Usé un asistente de IA dentro del editor para escribir la mayor parte del código, pero
dirigiendo yo las decisiones (servicios, sistema de módulos, validaciones) y revisando cada
bloque contra la ficha del taller y la lista de herramientas permitidas.

## B. Herramienta y modelo

- **Herramienta:** Trae (asistente de código "TraeCode") dentro del IDE.
- **Modelo:** DeepSeek-V4.1-Flash (no conozco la fecha exacta de la versión).

## C. Prompt inicial (literal)

Le pasé a la IA la ficha completa del taller (Ficha 3406211 y 3406204 · Node.js · Sesiones 0 a 5)
y le pedí seguirla al pie de la letra, usando la plantilla de prompt que la propia ficha
recomienda. El prompt fue:

```
Actúa como un instructor de Node.js para principiantes del SENA.
Quiero construir un programa de consola llamado "versos-ia".

CONTEXTO: solo conozco estos temas: process.argv, módulos con require,
el módulo nativo fs (writeFileSync, readFileSync, existsSync, mkdirSync),
path, npm (init, install, scripts), el paquete object-hash, variables de
entorno con .env y process.loadEnvFile, async/await con try/catch y el fetch
nativo de Node.

OBJETIVO:
1. Recibir por parámetros una situación, un mundo y 3 sentimientos, y
   guardarlos en un objeto JSON en data/mundo_<id>.json.
2. Leer ese JSON y enviarlo con fetch a la API de un modelo de lenguaje para
   que escriba un verso literario corto (máximo 200 caracteres). Guardarlo en
   versos/mundo_<id>.txt.
3. Enviar ese verso con fetch a la API de un modelo de texto a voz y guardar
   el audio (bytes) en audios/mundo_<id>.wav.

RESTRICCIONES:
- No uses dotenv, axios, SDK de proveedores, librerías de audio, readline,
  commander ni frameworks.
- Código simple, con comentarios en español numerados ("paso 1", "paso 2"...).
- Las API keys se leen del archivo .env y nunca se escriben en el código.
- Si el .txt o el audio ya existen, no vuelvas a llamar a las APIs.
- Divide el código en src/index.js, src/mundo.js, src/verso.js y src/voz.js.

SERVICIOS: texto con Groq, voz con Groq Orpheus.

FORMA DE RESPONDER: dame un archivo a la vez, explica cada bloque en 2 líneas
y no uses nada que no esté en el CONTEXTO.

Además: sigue la ficha completa al pie de la letra, incluyendo las Partes 1 a 8
(estructura, validaciones, manejo de errores, README, npm publish --dry-run, etc.).
```

## D. Prompts siguientes (los 3 más importantes)

**1. "¿Qué combinación de servicios gratuitos uso?"**
La IA me mostró las combinaciones de la sección 5.3 y me preguntó cuál elegir. Le respondí:
**Groq para texto y Groq Orpheus para voz** (una sola clave, verso en inglés). Con eso definió
el `.env`, la URL y el modelo de cada servicio.

**2. "¿CommonJS o ES Modules?"**
La IA me pidió elegir un solo sistema de módulos para todo el proyecto. Elegí **CommonJS**
(`require` / `module.exports`) porque es lo que vimos primero en clase y usa `__dirname`
directamente (más simple que `import.meta.dirname`).

**3. "Pásame el proceso para configurar el `.env` y terminar el código."**
Le pedí el paso a paso para crear el `.env` a partir del `.env.example` y pegar las claves.
La IA me devolvió el procedimiento (`Copy-Item .env.example .env` y pegar `gsk_...`) y con eso
completé la configuración sin dejar claves en el código.

## E. Cambios que hice yo sobre lo que entregó la IA

1. **Elegí CommonJS en lugar de ES Modules.** Aunque la IA podía haber usado `import`/`export`,
   decidí `require`/`module.exports` porque es el sistema que ya conocía de clase y mantiene
   `__dirname` sin trucos.
2. **Fijé los servicios y no dejé que la IA inventara uno.** Le indiqué Groq para texto y voz
   para no meter librerías/SDK no permitidos y para reutilizar la clave que ya tenía.
3. **Verifiqué la lista de herramientas permitidas.** Confirmé que el código no usara `dotenv`,
   `axios`, `node-fetch` ni SDK: las variables del `.env` se leen con `process.loadEnvFile` y
   las peticiones se hacen con el `fetch` nativo.
4. **Ajusté el manejo del `id` para que no incluyera la fecha**, de forma que los mismos datos
   den siempre el mismo `id` y los archivos se puedan reutilizar (ahorro de cuota).
5. **Hice que `voz.js` soporte dos servicios.** Detecta por `VOZ_URL` si es Groq (Orpheus, con
   `input`/`voice`/`response_format`) o Cloudflare (Aura-2, con `text`/`speaker`), y valida que
   los bytes empiecen por `RIFF`.

## F. Una línea de código que no entendía al principio

```js
const bytes = Buffer.from(await respuesta.arrayBuffer());
```

**Con mis palabras:** el servicio de voz no me devuelve el audio como texto, me devuelve los
bytes. `respuesta.arrayBuffer()` los entrega en bruto y `Buffer.from(...)` los convierte en un
`Buffer`, que es el tipo de Node para datos binarios. Ese `Buffer` es lo que guardo con
`writeFileSync` **sin** `'utf-8'`. En la sesión 5 ya había visto un `Buffer` al leer un audio
con `readFileSync`; aquí ocurre al revés.

## G. Un error y cómo lo resolví

Al ejecutar `npm publish --dry-run` dentro del proyecto salió:

```
npm error code ENOENT
npm error syscall open
npm error path C:\Users\Acer\Documents\Jonathan SENA\NodeJs\package.json
npm error enoent Could not read package.json
```

La causa era el carácter **`#`** en el nombre de la carpeta del taller (`Taller#1`): npm
interpreta la ruta como una URL y corta en el `#`, así que buscaba el `package.json` en la
carpeta equivocada. Lo resolví creando un **acceso directo (junction)** a una ruta sin `#` y
ejecutando el `--dry-run` desde ahí:

```powershell
New-Item -ItemType Junction -Path "$env:TEMP\versos-ia-link" -Target "<ruta del proyecto>"
```

De ahí salió la evidencia de la Parte 6 (qué archivos se publican con y sin `.gitignore`).
