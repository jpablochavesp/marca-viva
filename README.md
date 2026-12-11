# Marca Viva

Herramienta para el abogado que defiende una marca frente a una solicitud de declaración administrativa de caducidad por falta de uso ante el IMPI. Ordena las pruebas de uso, las califica, muestra qué meses y qué productos están cubiertos, detecta los huecos y arma el borrador del capítulo de pruebas.

**Aplicación publicada:** https://marca-viva.vercel.app/

Proyecto construido durante el Legal AI Hackathon by Lawgic. El esqueleto del proyecto salió del generador oficial de Next.js (`create-next-app`); todo lo demás se escribió el día del evento.

## El problema

Cuando un tercero pide la caducidad de una marca por falta de uso, el titular debe demostrar que sí la usó. El cliente entrega una carpeta desordenada con facturas, fotos, publicidad y capturas. El abogado revisa pieza por pieza, decide cuál sirve, detecta qué periodos o productos quedaron sin prueba y redacta el capítulo de pruebas, todo dentro del plazo para contestar.

## Cómo se usa

1. **Asunto.** Se captura la marca, la clase, los productos o servicios del registro, el titular, los usuarios vinculados y la fecha de presentación de la solicitud de caducidad. La aplicación calcula la ventana de tres años.
2. **Pruebas.** Se arrastran los archivos. Los CFDI en XML se leen al instante; las imágenes y los PDF los describe la IA. Cada prueba tiene una ficha con cuatro preguntas, la razón de cada respuesta y una calificación de fuerza. Todo se puede corregir a mano.
3. **Matriz de cobertura.** Meses de la ventana contra productos del registro. Rojo: ninguna prueba dentro de la ventana. Ámbar: periodos largos sin factura. Verde: cobertura mensual.
4. **Reporte de huecos.** Productos sin prueba, periodos sin factura, uso que puede verse esporádico, vínculos por acreditar, diferencias de marca por decidir y pruebas fuera de periodo.
5. **Capítulo de pruebas.** Borrador numerado, clasificado en documentales privadas, documentales públicas e inspección a sitios de internet. Se copia o se descarga.

Para verlo completo sin capturar nada, use el botón "Cargar asunto de ejemplo".

## Las cuatro preguntas de cada prueba

1. ¿Su fecha cae dentro de los tres años anteriores a la solicitud de caducidad? (artículos 235 y 260, fracción II, de la LFPPI)
2. ¿A qué producto o servicio del registro corresponde? (artículo 235 de la LFPPI)
3. ¿La marca aparece como fue registrada, o con cambios que no alteran su carácter distintivo? (artículo 233 de la LFPPI)
4. ¿Quién la usó: el titular, un licenciatario o un tercero? (artículo 235 de la LFPPI)

## Qué no hace

- No predice el resultado. La valoración de la prueba corresponde al IMPI.
- No consulta bases del IMPI ni del SAT ni ningún portal externo.
- No inventa fundamentos legales. Los criterios judiciales se muestran solo por registro digital, como apoyo orientador, con la nota de verificar su texto antes de citarlos.
- La calificación de fuerza es criterio profesional configurable, no una regla legal.

## Uso de IA

| Parte | Cómo se resuelve |
|---|---|
| Cálculo de la ventana de tres años | Sin IA. Regla fija en `lib/ventana.ts` |
| Lectura del CFDI en XML (fecha, emisor, receptor, conceptos, importes, timbre) | Sin IA. Lector determinista en `lib/xml.ts` y `lib/cfdi.ts` |
| Relación inicial entre concepto facturado, marca y producto | Sin IA. Coincidencia de texto, corregible a mano |
| Calificación de fuerza de cada prueba | Sin IA. Reglas configurables en `lib/calificacion.ts` |
| Matriz de cobertura y reporte de huecos | Sin IA. Cálculo en `lib/cobertura.ts` |
| Borrador del capítulo de pruebas | Sin IA. Texto armado con las fichas en `lib/capitulo.ts` |
| Conceptos de factura que el texto no permite ubicar | Con IA. Propone a qué producto del registro corresponde el concepto |
| Imágenes y PDF | Con IA. Describe qué se ve, si aparece la marca, qué producto muestra y si hay fecha visible. Propone los datos de la ficha |
| Factura impresa (PDF) de un CFDI ya cargado | Con IA. Revisa si aparece el logotipo y propone marcar la casilla; la decisión es del abogado |

La IA nunca califica la prueba ni decide. Propone datos que el abogado revisa y puede corregir. Si detecta una diferencia entre el signo usado y el registrado, la ficha queda en "diferencia por decidir" y la calificación no baja hasta que el abogado elige.

La IA se consume por OpenRouter desde una sola ruta del servidor (`app/api/analizar/route.ts`), con el modelo `anthropic/claude-haiku-5.5`, temperatura 0 y el signo registrado como referencia. La ruta tiene tope de tamaño de archivo y un límite simple de solicitudes por minuto.

El código se escribió con asistencia de Claude Code, bajo la dirección jurídica del autor.

## Privacidad

- El asunto y sus fichas se guardan únicamente en el navegador (`localStorage`). No hay base de datos ni cuentas de usuario.
- Los CFDI en XML se procesan en el navegador y no salen de él.
- Las imágenes y los PDF se envían al servicio de IA solo para describirlos. La aplicación no los guarda.
- La llave de OpenRouter vive en una variable de entorno del servidor y no está en el repositorio.

## Datos de ejemplo

Todos los datos de ejemplo son ficticios: la marca VARUMA, el titular, la distribuidora, los clientes, los RFC, los folios y los UUID. Ver `ejemplo/LEEME.md`. El repositorio no contiene datos de clientes.

## Correrlo en una computadora

Requiere Node.js 22.18 o posterior.

```
npm install
npm run dev
```

Para el análisis con IA hay que definir la variable de entorno `OPENROUTER_API_KEY` en un archivo `.env.local`, que no se sube al repositorio. Sin ella, todo lo demás funciona.

## Pruebas

La lógica se prueba con el corredor de pruebas integrado de Node, sin dependencias:

```
npm test
```

## Estructura

- `lib/`: lógica pura en TypeScript (ventana, CFDI, calificación, cobertura, capítulo).
- `components/`: pantallas.
- `app/api/analizar/`: ruta del servidor que llama a la IA.
- `tests/`: pruebas de la lógica.
- `ejemplo/` y `public/ejemplo/`: asunto ficticio.
- `scripts/`: generadores del asunto ficticio.
