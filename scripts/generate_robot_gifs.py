from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
ASSET_DIR = ROOT / "public" / "robot"
BASE_PATH = ASSET_DIR / "robot-base.png"
SIZE = 512
ART_BOX = 440


def make_art(scale: float = 1.0, offset: tuple[int, int] = (0, 0)) -> Image.Image:
    base = Image.open(BASE_PATH).convert("RGBA")
    alpha = base.getchannel("A")
    bbox = alpha.getbbox()
    if bbox:
        base = base.crop(bbox)

    target = int(ART_BOX * scale)
    resample = getattr(Image, "Resampling", Image).LANCZOS
    base.thumbnail((target, target), resample)
    frame = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    x = (SIZE - base.width) // 2 + offset[0]
    y = (SIZE - base.height) // 2 + offset[1]
    frame.alpha_composite(base, (x, y))
    return frame


def add_effect(frame: Image.Image, kind: str, progress: float) -> Image.Image:
    if kind == "idle":
        return frame

    if kind == "listening":
        draw = ImageDraw.Draw(frame, "RGBA")
        pulse = 8 + int(6 * (0.5 + 0.5 * math.sin(progress * math.tau)))
        draw.ellipse((SIZE // 2 - pulse, 70 - pulse, SIZE // 2 + pulse, 70 + pulse), outline=(246, 220, 255, 210), width=3)
        return frame

    if kind == "thinking":
        draw = ImageDraw.Draw(frame, "RGBA")
        angle = progress * math.tau
        cx = SIZE // 2 + int(math.cos(angle) * 48)
        cy = 70 + int(math.sin(angle) * 12)
        draw.ellipse((cx - 5, cy - 5, cx + 5, cy + 5), fill=(242, 224, 255, 230))
        return frame

    if kind == "responding":
        draw = ImageDraw.Draw(frame, "RGBA")
        center_y = 382
        for bar_index, bar_x in enumerate((226, 256, 286)):
            wave = 0.5 + 0.5 * math.sin(progress * math.tau + bar_index * 1.4)
            height = 12 + int(wave * 22)
            draw.rectangle(
                (bar_x - 5, center_y - height // 2, bar_x + 5, center_y + height // 2),
                fill=(224, 216, 255, 210),
            )
        return frame

    if kind == "success":
        draw = ImageDraw.Draw(frame, "RGBA")
        alpha = int(220 * (1 - progress))
        for x, y, phase in ((150, 150, 0.0), (365, 150, 1.8)):
            size = 7 + int(4 * math.sin(progress * math.tau + phase))
            draw.line((x - size, y, x + size, y), fill=(255, 234, 255, alpha), width=3)
            draw.line((x, y - size, x, y + size), fill=(255, 234, 255, alpha), width=3)
        return frame

    if kind == "error":
        draw = ImageDraw.Draw(frame, "RGBA")
        pulse = 9 + int(4 * (0.5 + 0.5 * math.sin(progress * math.tau * 2)))
        draw.ellipse((SIZE // 2 - pulse, 70 - pulse, SIZE // 2 + pulse, 70 + pulse), outline=(255, 150, 185, 230), width=3)
        return frame

    return frame


def to_gif_frame(frame: Image.Image) -> Image.Image:
    alpha = frame.getchannel("A")
    visible = alpha.point(lambda value: 255 if value > 12 else 0)
    rgb = frame.convert("RGB")
    transparent_mask = visible.point(lambda value: 255 - value)
    rgb.paste((0, 255, 0), mask=transparent_mask)
    adaptive = getattr(getattr(Image, "Palette", Image), "ADAPTIVE", Image.ADAPTIVE)
    palette = rgb.convert("P", palette=adaptive, colors=255)
    palette.paste(0, mask=transparent_mask)
    colors = palette.getpalette()
    colors[0:3] = [0, 255, 0]
    palette.putpalette(colors)
    palette.info["transparency"] = 0
    return palette


def rotate_frame(frame: Image.Image, angle: float) -> Image.Image:
    resample = getattr(Image, "Resampling", Image).BICUBIC
    return frame.rotate(angle, resample=resample, expand=False)


def move_lower_hand(
    frame: Image.Image,
    side: str,
    angle: float,
    dx: int = 0,
    dy: int = 0,
) -> Image.Image:
    """Move one of the two lower hand pieces around its inner shoulder joint."""
    boxes = {
        "left": (105, 340, 200, 435),
        "right": (315, 340, 410, 435),
    }
    pivots = {
        "left": (183, 365),
        "right": (333, 365),
    }
    box = boxes[side]
    pivot = pivots[side]
    hand = frame.crop(box)
    frame.paste((0, 0, 0, 0), box)

    local_pivot = (pivot[0] - box[0], pivot[1] - box[1])
    pivot_layer = Image.new("RGBA", (180, 180), (0, 0, 0, 0))
    pivot_layer.alpha_composite(
        hand,
        (90 - local_pivot[0], 90 - local_pivot[1]),
    )
    pivot_layer = pivot_layer.rotate(
        angle,
        resample=getattr(Image, "Resampling", Image).BICUBIC,
        expand=False,
    )
    frame.alpha_composite(pivot_layer, (pivot[0] + dx - 90, pivot[1] + dy - 90))
    return frame


def make_large_motion_frame(kind: str, progress: float) -> Image.Image:
    if kind == "greeting-large":
        phase = progress * math.tau * 2
        wave = math.sin(phase)
        frame = make_art(
            scale=1.0 + 0.012 * wave,
            offset=(int(3 * wave), int(-3 * abs(wave))),
        )
        frame = move_lower_hand(frame, "right", angle=20 * wave, dy=int(-10 * abs(wave)))
        frame = move_lower_hand(frame, "left", angle=-4 * wave, dy=int(-2 * abs(wave)))
        return rotate_frame(frame, 1.8 * wave)

    if kind == "confused-large":
        phase = progress * math.tau
        sway = math.sin(phase)
        frame = make_art(
            scale=1.0 + 0.01 * math.sin(phase * 2),
            offset=(int(5 * sway), int(2 * math.sin(phase * 2))),
        )
        lift = 0.5 + 0.5 * sway
        frame = move_lower_hand(frame, "left", angle=-8 * sway, dy=int(-8 * lift))
        frame = move_lower_hand(frame, "right", angle=8 * sway, dy=int(-8 * lift))
        draw = ImageDraw.Draw(frame, "RGBA")
        # Keep the question mark attached to the robot while it settles.
        alpha = int(180 + 35 * (0.5 + 0.5 * math.sin(phase)))
        draw.arc((365, 48, 415, 98), 205, 335, fill=(246, 224, 255, alpha), width=4)
        draw.line((390, 88, 390, 104), fill=(246, 224, 255, alpha), width=4)
        draw.ellipse((386, 114, 394, 122), fill=(246, 224, 255, alpha))
        return rotate_frame(frame, 6 * sway)

    return make_art()


def write_large_motion_animation(name: str, kind: str, count: int, duration: int) -> None:
    frames = [
        to_gif_frame(make_large_motion_frame(kind, index / count))
        for index in range(count)
    ]
    output = ASSET_DIR / name
    frames[0].save(
        output,
        save_all=True,
        append_images=frames[1:],
        duration=duration,
        loop=0,
        disposal=2,
        transparency=0,
        background=0,
        optimize=False,
    )


def write_animation(name: str, kind: str, count: int, duration: int, scale_fn=None) -> None:
    frames = []
    for index in range(count):
        progress = index / count
        scale = scale_fn(progress) if scale_fn else 1.0
        offset = (0, int(math.sin(progress * math.tau) * 3))
        frame = make_art(scale=scale, offset=offset)
        frame = add_effect(frame, kind, progress)
        frames.append(to_gif_frame(frame))

    output = ASSET_DIR / name
    frames[0].save(
        output,
        save_all=True,
        append_images=frames[1:],
        duration=duration,
        loop=0,
        disposal=2,
        transparency=0,
        background=0,
        optimize=False,
    )


def main() -> None:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    write_animation("robot-idle.gif", "idle", 16, 80, lambda t: 1.0 + 0.012 * math.sin(t * math.tau))
    write_animation("robot-listening.gif", "listening", 16, 70, lambda t: 1.0 + 0.014 * math.sin(t * math.tau))
    write_animation("robot-thinking.gif", "thinking", 20, 70, lambda t: 1.0 + 0.016 * math.sin(t * math.tau))
    write_animation("robot-responding.gif", "responding", 18, 65, lambda t: 1.0 + 0.018 * math.sin(t * math.tau))
    write_animation("robot-success.gif", "success", 14, 75, lambda t: 0.96 + 0.05 * t)
    write_animation("robot-error.gif", "error", 14, 80, lambda t: 1.0 + 0.012 * math.sin(t * math.tau * 2))
    write_animation("robot-entrance.gif", "success", 18, 55, lambda t: 0.82 + 0.18 * t)
    write_large_motion_animation("robot-greeting-large.gif", "greeting-large", 18, 75)
    write_large_motion_animation("robot-confused-large.gif", "confused-large", 20, 75)


if __name__ == "__main__":
    main()
