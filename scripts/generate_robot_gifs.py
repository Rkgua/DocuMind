"""Render DocuMind's floating reading companion. Python 3.10+, NumPy and Pillow.

Run python scripts/generate_robot_gifs.py to regenerate every transparent loop.
The model is built entirely from superellipsoids, with a procedural LED display.
Coordinates are in a 320-unit orthographic stage, Y down, Z towards the viewer.
"""
from concurrent.futures import ProcessPoolExecutor
from math import cos, sin, tau, pi
from pathlib import Path
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "public" / "robot"
# 20 fps. One-shot gestures have a short settle at the end of the loop.
FRAMES = dict(idle=96, entrance=36, listening=48, thinking=64, responding=48,
              success=32, error=38, wave=48, sleepy=84)
SIZE = 288


def rotate(yaw=0, pitch=0, roll=0):
    c, s = cos(yaw), sin(yaw)
    a, b = cos(pitch), sin(pitch)
    u, v = cos(roll), sin(roll)
    return np.array([[u, -v, 0], [v, u, 0], [0, 0, 1]]) @ np.array(
        [[c, 0, s], [0, 1, 0], [-s, 0, c]]) @ np.array([[1, 0, 0], [0, a, b], [0, -b, a]])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def pulse(t, a, b, c, d):
    return smooth(a, b, t) * smooth(d, c, t)


def mix(a, b, t):
    return a + (np.asarray(b, np.float32) - a) * np.asarray(t)[..., None]


def rgb(*channels):
    return np.array(channels, np.float32)


def spot(x, y, w, h):
    return np.exp(-((x / w) ** 2 + (y / h) ** 2))


def capsule(x, y, half, radius):
    return np.hypot(x, np.maximum(0, abs(y) - half)) - radius


def self_lit(c, d, color, glow=(18, 94, 138)):
    c += spot(np.maximum(d, 0), 0, 6, 1)[:, None] * rgb(*glow)
    return mix(c, color, smooth(.32, -.32, d))


def display(c, x, y, pose):
    # Paint expressions in local visor coordinates so they turn with the head.
    x = x - pose['gaze']
    y = y - pose['look']
    for side in (-1, 1):
        dx, dy = x - side * 32, y + 2
        blink = pose['blink'] if side == 1 else max(pose['blink'], pose['wink'])
        joy, worry = pose['joy'], pose['worry']
        closed = max(blink, joy, pose['sleep'])
        d = capsule(dx, dy - worry * side * dx * .5, 6 * (1 - closed),
                    8.2 - 5.9 * closed)
        if closed > 0:
            arch = (joy * 6 - pose['sleep'] * 3) * (1 - np.minimum(1, (dx / 10)**2))
            line = capsule(dy + arch, dx, 10, 2.6)
            d = d * (1 - closed) + line * closed
        if worry > 0:
            d = d * (1 - worry) + (capsule(dy - side * dx * .52, dx, 9, 2.7)) * worry
        color = mix(rgb(200, 253, 255), (53, 196, 255), smooth(-14, 12, dy))
        c = self_lit(c, d, color)
        c += (spot(dx + 2, dy + 9, 4, 3) * (1 - closed))[:, None] * rgb(62, 42, 36)
        blush = spot(dx - side * 12, dy - 16, 10, 4.3)
        c += blush[:, None] * rgb(193, 49, 110)
        c = mix(c, (255, 162, 201), smooth(.38, .85, blush) * .82)
    # The mouth changes from a smile to a little equalizer when speaking.
    if pose['speech']:
        d = np.full_like(x, 100)
        for i in range(-2, 3):
            height = 1 + (5 - abs(i) * 1.8) * (.5 + .5 * sin(pose['speech'] + i * 1.45))
            d = np.minimum(d, capsule(x - i * 5, y - 10, height, 1.6))
    else:
        w = 7.5 + 2 * pose['joy']
        curve = (4.6 - 9.5 * pose['worry']) * (1 - np.minimum(1, (x / w)**2))
        d = capsule(y - 9 - curve, x, w, 2.05)
        if pose['sleep']:
            d = np.hypot(x, y - 10) - 3.2
    return self_lit(c, d, (136, 231, 255), (9, 39, 75))


# Shadow, midtone, key and bounce light for each finish.
FINISH = {
    'pearl': ((88, 65, 166), (175, 160, 237), (251, 249, 255), (168, 221, 255)),
    'cover': ((41, 24, 119), (74, 42, 196), (164, 122, 255), (140, 164, 255)),
    'violet': ((41, 24, 119), (114, 72, 231), (206, 167, 255), (140, 164, 255)),
    'iris': ((56, 29, 134), (150, 105, 255), (246, 181, 255), (130, 210, 255)),
    'trim': ((20, 10, 76), (57, 42, 122), (140, 133, 222), (133, 156, 255)),
    'ice': ((63, 71, 204), (49, 194, 255), (181, 255, 255), (154, 247, 255)),
    'rose': ((125, 28, 107), (244, 81, 168), (255, 203, 231), (255, 164, 224)),
    'paper': ((130, 118, 208), (219, 222, 255), (255, 255, 255), (207, 229, 255)),
}


def shade(material, local, normal, pose):
    x, y, z = local
    nx, ny, nz = normal
    key = -.52 * nx - .65 * ny + .55 * nz
    rim = (1 - np.maximum(nz, 0)) ** 2
    if material == 'glass':
        c = mix(rgb(13, 11, 43), (39, 35, 94), smooth(3, -42, y))
        c += spot(x + 39, y + 43, 48, 17)[:, None] * rgb(30, 36, 64)
        c += spot(x - 34, y - 48, 64, 13)[:, None] * rgb(24, 18, 65)
        c += rim[:, None] * rgb(57, 77, 140)
        # Curved studio softbox reflection along the upper edge.
        shine = spot(nx + .29, ny + .56, .48, .13)
        c += shine[:, None] * rgb(55, 62, 80)
        c += spot(nx + .47, ny + .44, .13, .055)[:, None] * rgb(91, 96, 103)
        return display(c, x, y, pose)
    name = {'chest': 'pearl', 'case': 'pearl', 'bulb': 'iris'}.get(material, material)
    low, mid, high, edge = FINISH[name]
    c = mix(rgb(*low), mid, smooth(-.86, .08, key))
    c = mix(c, high, smooth(-.03, .9, key))
    # Lavender ambient occlusion and cool reflected light.
    if material == 'chest':
        c *= (1 - .36 * smooth(4, -24, y))[:, None]
    if material == 'case':
        c *= (1 - .15 * spot(x, y + 66, 21, 5))[:, None]
    if material == 'cover':
        # Gilt border and a four-point star embossed on the front cover.
        border = np.maximum(abs(x) - 23, abs(y) - 20)
        c = mix(c, (193, 174, 255), smooth(1, 0, abs(border)))
        star = (np.sqrt(abs(x)) + np.sqrt(abs(y))) ** 2
        c = mix(c, (255, 241, 178), smooth(14, 12, star))
    if material == 'paper':
        c = mix(rgb(190, 199, 255), (255, 255, 255), smooth(19, -22, y))
    c = mix(c, edge, np.maximum(0, nx * .94 + .34 * ny) ** 6 * .76)
    c += rim[:, None] * rgb(49, 37, 65)
    spec = spot(nx + .39, ny + .54, .24, .17)
    c += spec[:, None] * rgb(55, 55, 75)
    c += spot(nx + .43, ny + .54, .125, .085)[:, None] * rgb(100, 100, 100)
    c += spot(nx - .72, ny + .36, .09, .32)[:, None] * rgb(48, 58, 71)
    if material == 'bulb':
        c += (pose['pulse'] * spot(nx, ny, .78, .78))[:, None] * rgb(58, 54, 52)
    if material == 'chest':
        # Inset star badge.
        d = np.hypot(x, y - 4)
        c = mix(c, (84, 57, 177), smooth(13, 11, d))
        c = mix(c, (37, 25, 99), smooth(11, 10, d))
        star = (np.sqrt(abs(x)) + np.sqrt(abs(y - 4))) ** 2
        c = self_lit(c, star - 10, (206, 255, 255), (0, 128, 188))
    return c


class Stage:
    def __init__(self, pose, width):
        self.depth = np.full((width, width), -1000, np.float32)
        self.color = np.zeros((width, width, 4), np.uint8)
        self.pose = pose
        self.scale = width / 320
        self.axis = ((np.arange(width, dtype=np.float32) + .5) / self.scale)
        self.unit = pose['scale']
        self.center = np.array([160 + pose['drift'], 138 + pose['bob'], 0])

    def part(self, origin, rot, radii, material, power=2):
        # Orthographic rays. Clip to the local box, then Newton-solve the
        # front intersection of sum(abs(local / radii) ** power) = 1.
        center = self.center + self.unit * origin
        r = np.asarray(radii, np.float32)
        bound = np.abs(rot[:2]) @ r * self.unit
        x0, y0 = np.maximum(0, np.floor((center[:2]-bound)*self.scale).astype(int))
        x1, y1 = np.ceil((center[:2]+bound)*self.scale).astype(int)
        if min(x1-x0, y1-y0) <= 0:
            return
        xs = (self.axis[x0:x1] - float(center[0])) / self.unit
        ys = (self.axis[y0:y1] - float(center[1])) / self.unit
        delta = rot.T.astype(np.float32) / r[:, None]
        base = delta[:, 0, None, None] * xs + delta[:, 1, None, None] * ys[:, None]
        ray = delta[:, 2, None, None]
        z = np.full(base.shape[1:], 1000, np.float32)
        back = -z
        for p, v in zip(base, ray[:, 0, 0]):
            if abs(v) < 1e-7:
                z[abs(p) > 1] = -2000
            else:
                z = np.minimum(z, (np.sign(v) - p) / v)
                back = np.maximum(back, (-np.sign(v) - p) / v)
        j, i = np.where(z >= back)
        z = z[j, i]
        ray = ray[:, 0]
        base = base[:, j, i]
        for _ in range(7):
            q = base + ray * z
            grad = q if power == 2 else q * abs(q) ** (power - 2)
            f = (grad * q).sum(axis=0) - 1
            dz = f / np.maximum(power * (grad * ray).sum(axis=0), .0001)
            z = np.maximum(-1000, z - dz)
        depth = z * self.unit + center[2]
        j, i = j + y0, i + x0
        visible = (abs(f) < .001) & (depth > self.depth[j, i])
        j, i = j[visible], i[visible]
        self.depth[j, i] = depth[visible]
        normal = rot.astype(np.float32) @ (grad[:, visible] / r[:, None])
        normal /= np.sqrt((normal ** 2).sum(axis=0))
        color = shade(material, q[:, visible] * r[:, None], normal, self.pose)
        self.color[j, i, :3] = np.clip(color + .5, 0, 255)
        self.color[j, i, 3] = 255

    def group(self, origin, rotation):
        def draw(pos, radii, material, power=2, angles=(0, 0, 0)):
            self.part(origin + rotation @ pos, rotation @ rotate(*angles), radii, material, power)
        return draw

def pose_at(kind, t):
    a = t * tau
    idle, read, listen = kind == 'idle', kind == 'thinking', kind == 'listening'
    wave = kind in ('entrance', 'wave')
    sleep, talk = kind == 'sleepy', kind == 'responding'
    jump = pulse(t, .09, .29, .43, .76) if kind == 'success' else 0
    greet = pulse(t, .01, .23, .71, 1) if wave else 0
    sad = pulse(t, 0, .23, .65, 1) if kind == 'error' else 0
    turn = (pulse(t, .24, .34, .49, .63) - .5 * pulse(t, .67, .77, .85, .98)) if idle else 0
    phase = a * (2 if idle or read or sleep else 1)
    bob = -6 * sin(phase) + 11 * sad - 16 * jump
    roll = .045 * sin(a) - .14 * greet + .15 * listen + .12 * sad
    pitch = -.055 + .24 * read + .22 * sad + .23 * sleep + .052 * sin(phase - .35)
    yaw = .115 + .16 * turn + .09 * sin(a) + .14 * listen - .22 * read * sin(phase)
    if talk:
        pitch += .08 * sin(3*a)
    if wave:
        yaw -= .25 * greet
        bob += 16 * (1 - smooth(0, .21, t)) * (kind == 'entrance')
    if sleep:
        roll += .15
    if jump:
        roll += jump * .22 * sin(a * 1.6)
    blink = pulse(t, .12, .145, .16, .19) if idle else pulse(t, .69, .73, .75, .79)
    if idle:
        blink += pulse(t, .59, .608, .62, .646)
    if wave or sad or jump:
        blink = 0
    return dict(kind=kind, t=t, yaw=yaw, pitch=pitch, roll=roll, bob=bob,
                drift=4 * sin(a) - 8 * greet - 7 * listen,
                scale=1 - .17 * (1 - smooth(0, .24, t)) * (kind == 'entrance'),
                gaze=turn * 5 - 6 * sin(phase) * read + 4 * listen,
                look=5 * read + 2 * listen + sad * 2, blink=blink,
                wink=pulse(t, .3, .38, .51, .63) if wave else 0,
                joy=jump, worry=sad, sleep=int(sleep), greet=greet,
                speech=(.1 + a * 5) if talk else 0, pulse=.5 + .5 * cos(phase * 2))


def model(stage):
    p = stage.pose
    a = p['t'] * tau
    kind = p['kind']
    read, listen = kind == 'thinking', kind == 'listening'
    head = stage.group(np.zeros(3), rotate(p['yaw'], p['pitch'], p['roll']))
    head((0, 0, 0), (95, 68, 61), 'case', 3)
    head((0, 3, 27), (84, 55, 41), 'violet', 3)
    head((0, 4, 31), (82, 52, 41), 'trim', 3)
    head((0, 4, 36), (79.5, 49.5, 39), 'glass', 3)
    for s in (-1, 1):
        head((s * 91, 5, -3), (14, 31, 29), 'trim', 2.6)
        head((s * 99, 5, -3), (14, 27, 25), 'violet', 2.5)
        head((s * 108, 5, -3), (7, 19, 17), 'iris', 2.4)
        head((s * 113, 5, -3), (3, 10, 10), 'ice')
    # Spring-mounted antenna
    swing = -.16 + .17 * sin(2*a - .5) + .28 * p['worry']
    head((0, -66, 0), (15, 7, 13), 'violet')
    head((15*sin(swing), -81, 0), (3.5, 19, 3.5), 'trim', 2, (0, 0, swing))
    head((30*sin(swing), -66 - 30*cos(swing), 0), (12, 12, 12), 'bulb')
    body = stage.group(np.array([0, 92 + 2 * sin(a - .8), -3]), rotate(p['yaw']*.7, 0, p['roll']*.45))
    body((0, -26, 0), (34, 14, 29), 'trim', 2.5)
    body((0, 32, 0), (26, 10, 19), 'violet', 2.5)
    body((0, 40, 0), (16, 5, 14), 'ice')
    body((0, 0, 0), (43, 39, 35), 'chest', 2.3)
    for s in (-1, 1):
        lift = p['joy'] if s < 0 else max(p['greet'], p['joy'])
        motion = p['greet'] * sin(3 * a) if s > 0 else 0
        if read:
            pos = (s * 55, 98, 75)
            angle = s * .68
        else:
            pos = (s * (63 + 45 * lift + motion * 9 + 3 * cos(2*a)),
                   91 + 4 * sin(2*a + s) - 54 * lift + 10 * motion + 10 * p['worry'],
                   18 + 50 * lift)
            angle = -s * (.48 + .15 * sin(2*a+s) + 1.98 * lift + .6 * motion)
        arm = stage.group(np.array(pos), rotate(0, .18, angle))
        arm((0, -14, 0), (14, 11, 14), 'violet')
        arm((0, 2, 0), (15, 23, 16), 'pearl', 2.2)
    if read:
        book = stage.group(np.array([0, 93, 71]), rotate(.04, -.35, .035 * sin(a*2)))
        for s in (-1, 1):
            book((s*26, 2, 0), (28, 25, 3), 'cover', 5, (s*.18, 0, -s*.18))
            book((s*25, -3, -6), (26, 24, 4), 'paper', 5, (s*.18, 0, -s*.18))
        book((0, 6, 5), (4, 25, 4), 'iris', 3)
        page = pi * smooth(.07, .88, (p['t'] * 2) % 1)
        book((23*cos(page), -5 - 14*sin(page), -9 - 20*sin(page)), (24, 22, 1.2),
             'paper', 4, (page, 0, -.32*cos(page)))


def render(task):
    kind, t = task
    stage = Stage(pose_at(kind, t), SIZE * 2)
    model(stage)
    image = Image.fromarray(stage.color)
    effects(image, stage.pose)
    return image.resize((SIZE, SIZE), Image.Resampling.LANCZOS)


def effects(image, pose):
    d = ImageDraw.Draw(image)
    k = image.width / 320
    t, kind = pose['t'], pose['kind']

    def point(x, y):
        return (round(k * x), round(k * y))

    def dot(x, y, r, color):
        if r > .5:
            d.ellipse([point(x-r, y-r), point(x+r, y+r)], fill=color)

    def star(x, y, r, color, angle=0):
        if r < 1:
            return
        pts = []
        for i in range(32):
            a = tau * i / 32
            dx, dy = r * cos(a)**3, r * sin(a)**3
            pts.append(point(x + dx*cos(angle) - dy*sin(angle), y + dx*sin(angle) + dy*cos(angle)))
        d.polygon(pts, color)
        dot(x, y, r * .15, '#fffffe')

    if kind in ('entrance', 'success'):
        for i, (x, y) in enumerate([(52, 64), (260, 42), (27, 184), (273, 217),
                                     (86, 247), (222, 266), (283, 112), (98, 27)]):
            phase = t - (i % 3) * .07
            size = pulse(phase, .03, .2, .3, .83)
            star(x, y + 26 - 42 * phase, size * (10 + 5 * (i % 2)),
                 ('#ffcb78', '#66eaff', '#eaabff')[i % 3], phase * 1.4)
            dot(x + 9, y + 41 - 45 * phase, 2.4 * size, '#ab96ff')
    elif kind == 'wave':
        # A little heart springs out of the antenna.
        r = 12 * pulse(t, .09, .29, .65, .92)
        if r > 1:
            pts = []
            for i in range(60):
                a = tau * i / 60
                dy = 13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)
                pts.append(point(238 + r * sin(a)**3, 70 - 37*t - r*dy/16))
            d.polygon(pts, '#ff84be')
            dot(238 - .49*r, 70 - 37*t - .45*r, r*.16, '#ffdbf3')
        star(53, 67, 11*sin(t*pi)**2, '#ffeab2', t * 1.3)
    elif kind == 'listening':
        for j in range(2):
            h = (t * 2 + j * .5) % 1
            r = 18 + 24*h
            x, y = 260, 147 + pose['bob']
            d.arc([point(x-r, y-r), point(x+r, y+r)], -37, 37,
                  ('#76e7ff', '#bbafff')[j], max(1, round(4*k*sin(h*pi))))
    elif kind == 'thinking':
        for i in range(3):
            v = .5 + .5 * sin(4*pi*t - i * 1.4)
            dot(223 + i*16, 58 - i*6 - 5*v, 3 + v*2.6, ('#7de5ff', '#a196ff', '#eaa2ff')[i])
    elif kind == 'error':
        r = 8 * pose['worry']
        x, y = 244, 77 + 50*t**2
        if r > .5:
            d.polygon([point(x-r, y), point(x, y-2*r), point(x+r, y)], '#70cbff')
            dot(x, y, r, '#70cbff')
            dot(x-2, y-2, r*.29, '#ebffff')
    elif kind == 'sleepy':
        for i in range(2):
            h = (t + i * .5) % 1
            r = (5 + 4*h) * pulse(h, 0, .22, .75, 1)
            x, y = 225 + h * 38, 85 - 50 * h
            if r > 1:
                d.line([point(x-r, y-r), point(x+r, y-r), point(x-r, y+r),
                        point(x+r, y+r)], '#ad9fff', max(1, int(r * k * .45)), joint='curve')
    elif kind == 'idle':
        for i, (x, y) in enumerate([(42, 86), (261, 211), (244, 48)]):
            h = (t + .35*i) % 1
            star(x, y - 13*h, 10 * pulse(h, .2, .31, .32, .53),
                 ('#ffd599', '#9df0ff', '#d5adff')[i], h*1.45)


def indexed_frames(frames):
    # One stable palette per animation avoids flicker in the gradients.
    samples = Image.new("RGB", (96, 96 * len(frames)))
    for i, frame in enumerate(frames):
        samples.paste(frame.resize((96, 96), Image.Resampling.NEAREST), (0, i*96))
    palette = samples.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    for frame in frames:
        result = frame.convert("RGB").quantize(palette=palette, dither=Image.Dither.NONE)
        result.paste(255, mask=frame.getchannel('A').point(lambda alpha: 255 if alpha < 128 else 0))
        yield result


def main():
    OUT.mkdir(exist_ok=True)
    with ProcessPoolExecutor(max_workers=min(8, os.cpu_count() or 1)) as workers:
        for kind in sys.argv[1:] or FRAMES:
            n = FRAMES[kind]
            frames = list(workers.map(render, [(kind, t/n) for t in range(n)], chunksize=3))
            if kind == 'idle':
                frames[0].save(OUT / 'robot-base.png')
            out = OUT / f'robot-{kind}.gif'
            head, *tail = indexed_frames(frames)
            head.save(out, save_all=True, append_images=tail, duration=50, loop=0,
                      disposal=2, transparency=255, background=255, optimize=False)
            print(f'{kind}: {n} frames, {out.stat().st_size // 1024} KB', flush=True)


if __name__ == '__main__':
    main()
