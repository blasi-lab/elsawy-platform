#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يولّد رسومات الأحياء (SVG) بمقاسات مدروسة للموبايل: 400x380"""
import math, os

OUT = os.path.dirname(os.path.abspath(__file__))

INK = "#1C2413"
GOLD = "#C6D122"
PAPER = "#F7F8EF"

def badge(n, x, y, r=10):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{INK}" stroke="{PAPER}" stroke-width="1.6"/>'
            f'<text x="{x}" y="{y+3.6}" text-anchor="middle" font-size="11" font-weight="700" '
            f'fill="{GOLD}" font-family="Cairo,Segoe UI,Tahoma,Arial,sans-serif">{n}</text>')

def svg(body, w=400, h=380):
    return (f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" role="img" '
            f'preserveAspectRatio="xMidYMid meet">{body}</svg>')

# ============================ الخلية الحيوانية ============================
cell = []
cell.append('<circle cx="200" cy="190" r="166" fill="#F4F8E6"/>')
cell.append('<circle cx="200" cy="190" r="166" fill="none" stroke="#3F5D2C" stroke-width="5"/>')
cell.append('<circle cx="200" cy="190" r="157" fill="none" stroke="#9BB87A" stroke-width="1.6" stroke-dasharray="3 5"/>')
# السيتوبلازم: تظليل خفيف
cell.append('<circle cx="200" cy="190" r="150" fill="#EFF5DA" opacity=".55"/>')
# النواة والنوية
cell.append('<circle cx="150" cy="150" r="57" fill="#E4D9F2" stroke="#6B4C93" stroke-width="3.4"/>')
cell.append('<circle cx="150" cy="150" r="50" fill="none" stroke="#A98CC9" stroke-width="1.4"/>')
cell.append('<circle cx="136" cy="138" r="19" fill="#6B4C93"/>')
# ميتوكوندريا
def mito(cx, cy, rot, s=1.0):
    return (f'<g transform="translate({cx},{cy}) rotate({rot}) scale({s})">'
            '<ellipse rx="34" ry="15" fill="#F2CBC8" stroke="#B2453D" stroke-width="2.6"/>'
            '<path d="M-25 -7 Q -18 7 -11 -7 Q -4 7 3 -7 Q 10 7 17 -7 Q 22 1 25 -3" fill="none" '
            'stroke="#B2453D" stroke-width="1.8" stroke-linecap="round"/></g>')
cell.append(mito(292, 232, -22))
cell.append(mito(118, 258, 34, 0.86))
cell.append(mito(272, 116, 14, 0.8))
# الشبكة الإندوبلازمية الخشنة (موجات + ريبوسومات)
rough = ('<path d="M196 258 q 20 -26 40 0 q 20 26 40 0 q 20 -26 40 0" fill="none" stroke="#3F6E96" '
         'stroke-width="4.4" stroke-linecap="round"/>'
         '<path d="M188 282 q 20 -26 40 0 q 20 26 40 0 q 20 -26 40 0" fill="none" stroke="#3F6E96" '
         'stroke-width="4.4" stroke-linecap="round"/>')
cell.append(rough)
rib = []
for x, y in [(204,252),(216,246),(228,252),(240,258),(252,252),(264,246),(276,252),(288,258),
             (196,276),(208,270),(220,276),(232,282),(244,276),(256,270),(268,276),(280,282)]:
    rib.append(f'<circle cx="{x}" cy="{y}" r="2.6" fill="{INK}"/>')
cell.append(''.join(rib))
# الشبكة الإندوبلازمية الملساء
cell.append('<path d="M78 232 q 16 -22 32 0 q 16 22 32 0" fill="none" stroke="#6FA8C9" stroke-width="4.4" stroke-linecap="round"/>')
cell.append('<path d="M74 258 q 16 -22 32 0 q 16 22 32 0" fill="none" stroke="#6FA8C9" stroke-width="4.4" stroke-linecap="round"/>')
# جهاز جولجي
for i, (y, r) in enumerate([(300, 34), (314, 28), (327, 22), (338, 16)]):
    cell.append(f'<path d="M{124-r} {y} q {r} -{r*0.5} {2*r} 0" fill="none" stroke="#C98A2E" '
                f'stroke-width="5" stroke-linecap="round"/>')
# ليزوسومات
cell.append('<circle cx="243" cy="316" r="12" fill="#D9A9CE" stroke="#B45FA0" stroke-width="2.4"/>')
cell.append('<circle cx="306" cy="300" r="9" fill="#D9A9CE" stroke="#B45FA0" stroke-width="2.2"/>')
# مريكزات
cell.append('<g transform="translate(214,96) rotate(18)"><rect x="-3.4" y="-11" width="6.8" height="22" rx="2.4" fill="#7C8A6A"/></g>')
cell.append('<g transform="translate(232,104) rotate(-24)"><rect x="-3.4" y="-11" width="6.8" height="22" rx="2.4" fill="#7C8A6A"/></g>')
# أرقام
cell.append(badge(1, 200, 26))
cell.append(badge(2, 330, 168))
cell.append(badge(3, 172, 176))
cell.append(badge(4, 136, 138, 9))
cell.append(badge(5, 292, 232))
cell.append(badge(6, 216, 300))
cell.append(badge(7, 92, 245))
cell.append(badge(8, 100, 322))
cell.append(badge(9, 243, 316))
cell.append(badge(10, 240, 268))
cell.append(badge(11, 223, 96))
open(os.path.join(OUT, 'svg-cell.svg'), 'w').write(svg(''.join(cell)))

# ================================== DNA ==================================
d = []
A, TOP, BOT, TURNS, CX = 54, 46, 330, 1.6, 200
def pt(t, phase):
    ang = 2 * math.pi * TURNS * t + phase
    return CX + A * math.sin(ang), TOP + (BOT - TOP) * t
def path(phase):
    pts = [pt(i / 120.0, phase) for i in range(121)]
    s = f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    for x, y in pts[1:]:
        s += f' L{x:.1f} {y:.1f}'
    return s
# روابط القواعد
for i in range(1, 15):
    t = i / 15.0
    x1, y1 = pt(t, 0)
    x2, y2 = pt(t, math.pi)
    d.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#C98A2E" '
             f'stroke-width="4" stroke-linecap="round" opacity=".9"/>')
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    d.append(f'<line x1="{mx-3:.1f}" y1="{my:.1f}" x2="{mx+3:.1f}" y2="{my:.1f}" stroke="{PAPER}" stroke-width="2.4"/>')
# السلسلتان
d.append(f'<path d="{path(0)}" fill="none" stroke="#3F6E96" stroke-width="9" stroke-linecap="round"/>')
d.append(f'<path d="{path(math.pi)}" fill="none" stroke="#8FA30E" stroke-width="9" stroke-linecap="round"/>')
d.append(f'<path d="{path(0)}" fill="none" stroke="#7FB0D2" stroke-width="3" stroke-linecap="round"/>')
d.append(f'<path d="{path(math.pi)}" fill="none" stroke="{GOLD}" stroke-width="3" stroke-linecap="round"/>')
# أرقام
d.append(badge(1, 200, 40))
d.append(badge(2, 200, 190))
d.append(badge(3, 238, 232))
d.append(badge(4, 200, 352))
open(os.path.join(OUT, 'svg-dna.svg'), 'w').write(svg(''.join(d)))

# ================================= القلب =================================
h = []
EDGE = '#8E3A34'
ART = '#C0563F'; VEIN = '#3F6E96'
BLUE = '#BBD2E8'; RED = '#F0B3AC'
outline = ('M110 140 C110 104 146 90 200 90 C254 90 290 104 290 140 L290 214 '
           'C290 286 250 332 200 332 C150 332 110 286 110 214 Z')
# الأوعية (تحت القلب)
h.append(f'<path d="M240 120 L240 60 Q240 36 268 36 L318 36" fill="none" stroke="{ART}" stroke-width="17" stroke-linecap="round"/>')
h.append(f'<path d="M160 120 L160 70 Q160 50 138 50 L102 50" fill="none" stroke="{VEIN}" stroke-width="15" stroke-linecap="round"/>')
h.append(f'<path d="M138 110 L138 28" fill="none" stroke="{VEIN}" stroke-width="15" stroke-linecap="round"/>')
h.append(f'<path d="M132 158 L60 158" fill="none" stroke="{VEIN}" stroke-width="15" stroke-linecap="round"/>')
h.append(f'<path d="M272 148 L342 148" fill="none" stroke="{ART}" stroke-width="11" stroke-linecap="round"/>')
h.append(f'<path d="M272 176 L342 176" fill="none" stroke="{ART}" stroke-width="11" stroke-linecap="round"/>')
# الغرف
h.append(f'<clipPath id="hc"><path d="{outline}"/></clipPath>')
h.append('<g clip-path="url(#hc)">')
h.append(f'<rect x="100" y="84" width="99" height="112" fill="{BLUE}"/>')
h.append(f'<rect x="200" y="84" width="99" height="112" fill="{RED}"/>')
h.append(f'<rect x="100" y="196" width="99" height="146" fill="{BLUE}"/>')
h.append(f'<rect x="200" y="196" width="99" height="146" fill="{RED}"/>')
h.append('</g>')
h.append(f'<path d="{outline}" fill="none" stroke="{EDGE}" stroke-width="4.4" stroke-linejoin="round"/>')
h.append('<g clip-path="url(#hc)">')
h.append(f'<path d="M199 84 L199 332" stroke="{EDGE}" stroke-width="3.2" fill="none"/>')
h.append(f'<path d="M104 195 L296 195" stroke="{EDGE}" stroke-width="3.2" fill="none"/>')
h.append('</g>')
# أرقام
h.append(badge(1, 152, 142))
h.append(badge(2, 248, 142))
h.append(badge(3, 152, 256))
h.append(badge(4, 248, 256))
h.append(badge(5, 272, 36))
h.append(badge(6, 116, 50))
h.append(badge(7, 138, 28))
h.append(badge(8, 74, 158))
h.append(badge(9, 340, 148))
h.append(badge(10, 199, 306))
open(os.path.join(OUT, 'svg-heart.svg'), 'w').write(svg(''.join(h)))

print('written', [f for f in os.listdir(OUT) if f.endswith('.svg')])
