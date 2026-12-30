import os
from PIL import Image, ImageDraw

S = 512
os.makedirs("extension/icons", exist_ok=True)
grad = Image.linear_gradient("L").resize((S, S))
bg = Image.composite(Image.new("RGBA", (S, S), "#3b0f7a"), Image.new("RGBA", (S, S), "#a855f7"), grad)
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), 120, fill=255)
icon = Image.new("RGBA", (S, S))
icon.paste(bg, (0, 0), mask)
d = ImageDraw.Draw(icon)
d.line((310, 310, 420, 420), fill="white", width=58)
d.ellipse((72, 72, 360, 360), fill="#120b22", outline="white", width=34)
for x, top in ((140, 232), (196, 190), (252, 150)):
    d.rounded_rectangle((x, top, x + 40, 290), 10, fill="#c4b5fd")
for s in (16, 48, 128):
    icon.resize((s, s), Image.LANCZOS).save(f"extension/icons/icon{s}.png")
