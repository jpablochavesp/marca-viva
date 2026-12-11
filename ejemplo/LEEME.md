# Asunto de ejemplo: VARUMA

Todo lo que hay en esta carpeta es ficticio. La marca, el titular, la distribuidora, los clientes, los RFC, los folios y los UUID son inventados. Los XML imitan la estructura de un CFDI, pero no son comprobantes fiscales.

- Marca: VARUMA y diseño, clase 25.
- Productos del registro: playeras, sudaderas, gorras y calcetines.
- Solicitud de declaración administrativa de caducidad: 15 de octubre de 2026.
- Ventana: del 15 de octubre de 2023 al 15 de octubre de 2026.

## Huecos deliberados

| Producto | Qué tiene | Resultado esperado |
|---|---|---|
| Playeras | Factura del titular cada dos meses | Verde |
| Sudaderas | Sin facturas de marzo a junio de 2025 | Ámbar |
| Gorras | Solo cinco facturas de la distribuidora; el contrato no las ampara | Ámbar, vínculo por acreditar |
| Calcetines | Ninguna venta | Rojo |

Además hay una factura anterior a la ventana y una, del 13 de mayo de 2025, cuyo XML no menciona la marca: queda en media hasta marcar la casilla "la marca aparece en la representación impresa".

En `public/ejemplo/archivos` hay tres archivos para probar el análisis con IA: la representación impresa de la factura VAR-0011, una captura de publicación con fecha visible y una fotografía sin fecha. Se dibujan con `python scripts/generar-imagenes.py`.

Los XML están en `public/ejemplo/cfdi` para que la aplicación pueda cargarlos con el botón "Cargar asunto de ejemplo". Los archivos se generan con `node scripts/generar-ejemplo.ts` y se comprueban con `node scripts/verificar-ejemplo.ts`.
