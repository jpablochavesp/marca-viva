# Marca Viva

Herramienta para el abogado que defiende una marca frente a una solicitud de declaración administrativa de caducidad por falta de uso ante el IMPI. Ordena las pruebas de uso, las califica, muestra qué meses y qué productos están cubiertos y detecta los huecos.

Proyecto construido durante el Legal AI Hackathon by Lawgic. El esqueleto del proyecto salió del generador oficial de Next.js (`create-next-app`); todo lo demás se escribió el día del evento.

## Qué hace

1. Alta del asunto: marca, clase, productos o servicios, titular, licenciatarios y fecha de la solicitud de caducidad. Calcula la ventana de tres años.
2. Carga de pruebas: facturas CFDI en XML, PDF, fotos y capturas.
3. Ficha por prueba con cuatro preguntas: si cae en la ventana, a qué producto corresponde, si la marca aparece como fue registrada y quién la usó.
4. Matriz de cobertura: meses de la ventana por producto.
5. Reporte de huecos.
6. Borrador del capítulo de pruebas.

## Qué no hace

- No predice el resultado. La valoración de la prueba corresponde al IMPI.
- No consulta bases del IMPI ni del SAT ni ningún portal externo.
- No inventa fundamentos legales. Los criterios judiciales se muestran solo por registro digital, como apoyo, y deben verificarse antes de citarse.

## Uso de IA

| Parte | Cómo se resuelve |
|---|---|
| Cálculo de la ventana de tres años | Sin IA. Regla fija en `lib/ventana.ts` |
| Lectura del CFDI en XML (fecha, emisor, receptor, conceptos, importes, timbre) | Sin IA. Lector determinista en `lib/xml.ts` y `lib/cfdi.ts` |
| Relación inicial entre concepto facturado, marca y producto | Sin IA. Coincidencia de texto, corregible a mano |
| Calificación de fuerza de cada prueba | Sin IA. Reglas configurables en `lib/calificacion.ts` |
| Matriz de cobertura y huecos | Sin IA. Cálculo en `lib/cobertura.ts` |
| Relación de conceptos de factura que el texto no permite ubicar | Con IA. Solo propone a qué producto del registro corresponde el concepto |
| Borrador del capítulo de pruebas | Sin IA. Texto armado con las fichas en `lib/capitulo.ts` |
| Descripción de imágenes y PDF | Con IA. Describe qué se ve, si aparece la marca, qué producto muestra y si hay fecha visible. Propone los datos de la ficha |
| Factura impresa (PDF) de un CFDI ya cargado | Con IA. Revisa si aparece el logotipo y propone marcar la casilla; la decisión es del abogado |

La IA se consume por OpenRouter desde una sola ruta del servidor (`app/api/analizar/route.ts`). La IA nunca califica la prueba ni decide: propone datos que el abogado revisa y puede corregir. La llave vive en una variable de entorno del servidor y no está en el repositorio.

El código se escribió con asistencia de Claude Code, bajo la dirección jurídica del autor.

## Datos

Todos los datos de ejemplo son ficticios (ver `ejemplo/LEEME.md`). El repositorio no contiene datos de clientes ni llaves.

## Pruebas

La lógica se prueba con el corredor de pruebas integrado de Node, sin dependencias:

```
npm test
```

## Estado

En construcción.
