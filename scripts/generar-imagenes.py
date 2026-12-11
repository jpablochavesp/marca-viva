# Dibuja los archivos de ejemplo que no son XML. Todo es ficticio.
# Uso: python scripts/generar-imagenes.py   (requiere Pillow)
import os
from PIL import Image, ImageDraw, ImageFont

SALIDA = 'public/ejemplo/archivos'
os.makedirs(SALIDA, exist_ok=True)
F = 'C:/Windows/Fonts/'
def fuente(nombre, t): return ImageFont.truetype(F + nombre, t)
TINTA, AMBAR, GRIS = '#1c1917', '#b45309', '#78716c'

def logo(d, x, y, escala=1.0, color=TINTA):
    """Signo ficticio VARUMA y diseño: doble V y denominación."""
    e = escala
    d.line([(x + 42*e, y), (x + 84*e, y + 70*e), (x + 126*e, y)], fill=color, width=int(9*e), joint='curve')
    d.line([(x + 60*e, y), (x + 84*e, y + 40*e), (x + 108*e, y)], fill=AMBAR, width=int(9*e), joint='curve')
    d.text((x + 84*e, y + 104*e), 'V A R U M A', font=fuente('georgiab.ttf', int(30*e)), fill=color, anchor='mm')

# 1. Representación impresa de la factura VAR-0011
img = Image.new('RGB', (1240, 1600), 'white'); d = ImageDraw.Draw(img)
logo(d, 70, 70, 1.3)
d.text((1170, 80), 'FACTURA', font=fuente('arialbd.ttf', 40), fill=TINTA, anchor='ra')
for i, t in enumerate(['Serie y folio: VAR-0011', 'Fecha de emisión: 2025-05-13T11:30:00', 'Tipo de comprobante: I - Ingreso', 'Lugar de expedición: 00000']):
    d.text((1170, 140 + i*34), t, font=fuente('arial.ttf', 24), fill=TINTA, anchor='ra')
d.line([(70, 300), (1170, 300)], fill=TINTA, width=2)
def bloque(x, y, titulo, lineas):
    d.text((x, y), titulo, font=fuente('arialbd.ttf', 22), fill=GRIS)
    for i, t in enumerate(lineas): d.text((x, y + 34 + i*32), t, font=fuente('arial.ttf', 24), fill=TINTA)
bloque(70, 330, 'EMISOR', ['Titular Ficticio de Prendas, S.A. de C.V.', 'RFC: FIC200101TT1', 'Régimen fiscal: 601'])
bloque(660, 330, 'RECEPTOR', ['Comercializadora Ficticia Tres, S.A. de C.V.', 'RFC: FIC200101C03', 'Uso del CFDI: G01'])
d.rectangle([70, 520, 1170, 570], fill='#e7e5e4')
for x, t in [(90, 'Cantidad'), (230, 'Unidad'), (370, 'Descripción'), (870, 'Valor unitario'), (1060, 'Importe')]:
    d.text((x, 532), t, font=fuente('arialbd.ttf', 22), fill=TINTA)
for x, t in [(90, '200'), (230, 'Pieza'), (370, 'Playera cuello redondo algodón'), (870, '$140.00'), (1060, '$28,000.00')]:
    d.text((x, 592), t, font=fuente('arial.ttf', 24), fill=TINTA)
d.line([(70, 650), (1170, 650)], fill='#d6d3d1', width=2)
for i, (a, b) in enumerate([('Subtotal', '$28,000.00'), ('IVA 16%', '$4,480.00'), ('Total', '$32,480.00 MXN')]):
    f = fuente('arialbd.ttf' if a == 'Total' else 'arial.ttf', 26)
    d.text((930, 690 + i*42), a, font=f, fill=TINTA, anchor='ra'); d.text((1170, 690 + i*42), b, font=f, fill=TINTA, anchor='ra')
d.text((70, 900), 'Folio fiscal (UUID): 00000000-0000-4000-8000-00000000000B', font=fuente('arial.ttf', 24), fill=TINTA)
d.text((70, 940), 'Fecha de timbrado: 2025-05-13T11:31:00    RFC del proveedor de certificación: FIC000000PAC', font=fuente('arial.ttf', 22), fill=TINTA)
d.text((70, 1010), 'Este documento es una representación impresa de un CFDI.', font=fuente('arial.ttf', 22), fill=GRIS)
d.rectangle([70, 1420, 1170, 1500], outline=AMBAR, width=3)
d.text((620, 1460), 'DOCUMENTO FICTICIO PARA DEMOSTRACIÓN. NO ES UN COMPROBANTE FISCAL.', font=fuente('arialbd.ttf', 24), fill=AMBAR, anchor='mm')
img.save(f'{SALIDA}/factura-impresa-VAR-0011.pdf', 'PDF', resolution=150)

# 2. Captura de una publicación en red social, con fecha visible
img = Image.new('RGB', (1100, 1250), '#f5f5f4'); d = ImageDraw.Draw(img)
d.rectangle([0, 0, 1100, 70], fill='#e7e5e4')
d.rounded_rectangle([30, 15, 1070, 55], 20, fill='white')
d.text((50, 23), 'https://redsocial.invalid/varuma-ficticia/publicacion/0002', font=fuente('arial.ttf', 22), fill=GRIS)
d.rounded_rectangle([100, 110, 1000, 1200], 24, fill='white', outline='#d6d3d1', width=2)
d.ellipse([140, 145, 210, 215], fill=TINTA); d.text((175, 180), 'V', font=fuente('georgiab.ttf', 38), fill='white', anchor='mm')
d.text((230, 150), 'varuma.ficticia', font=fuente('arialbd.ttf', 28), fill=TINTA)
d.text((230, 186), '9 de septiembre de 2025', font=fuente('arial.ttf', 22), fill=GRIS)
d.rectangle([140, 250, 960, 900], fill='#e7e5e4')
# gorra
d.pieslice([340, 380, 760, 800], 180, 360, fill=TINTA)
d.rounded_rectangle([300, 585, 640, 640], 26, fill='#44403c')
d.ellipse([536, 372, 564, 400], fill=AMBAR)
d.text((550, 500), 'V A R U M A', font=fuente('georgiab.ttf', 40), fill='white', anchor='mm')
d.text((140, 930), 'Nueva gorra VARUMA visera curva. Ya disponible en tiendas.', font=fuente('arial.ttf', 28), fill=TINTA)
d.text((140, 980), '#varuma #gorras', font=fuente('arial.ttf', 26), fill='#0369a1')
d.text((140, 1050), '248 Me gusta   ·   17 comentarios', font=fuente('arial.ttf', 24), fill=GRIS)
d.text((550, 1160), 'Captura ficticia para demostración', font=fuente('arial.ttf', 20), fill=GRIS, anchor='mm')
img.save(f'{SALIDA}/publicacion-gorra-2025-09-09.png')

# 3. Fotografía de producto sin fecha
img = Image.new('RGB', (1100, 800), '#d6d3d1'); d = ImageDraw.Draw(img)
d.rectangle([0, 560, 1100, 800], fill='#a8a29e')
for x in (300, 560):
    d.rounded_rectangle([x, 150, x + 190, 520], 40, fill='#fafaf9', outline='#78716c', width=3)
    d.rounded_rectangle([x, 430, x + 330, 610], 70, fill='#fafaf9', outline='#78716c', width=3)
    d.rectangle([x + 4, 432, x + 186, 520], fill='#fafaf9')
    for k in range(3): d.line([(x + 6, 175 + k*18), (x + 184, 175 + k*18)], fill=AMBAR, width=6)
    d.text((x + 95, 330), 'VARUMA', font=fuente('georgiab.ttf', 30), fill=TINTA, anchor='mm')
d.rounded_rectangle([760, 90, 1040, 250], 12, fill='white', outline=TINTA, width=3)
logo(d, 816, 112, 0.6)
d.text((900, 228), 'Calcetines · par', font=fuente('arial.ttf', 20), fill=TINTA, anchor='mm')
img.save(f'{SALIDA}/foto-calcetines-sin-fecha.png')
print('Archivos de ejemplo generados en', SALIDA)
