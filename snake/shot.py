#!/usr/bin/env python3
"""Render a gameplay frame to screenshot.png (PIL, no game run needed)."""
import os

from PIL import Image, ImageDraw, ImageFont

from core import Config, Game, greedy_direction

CELL = 24
PAD = 28
HUD = 56


def run_until(score_target: int = 6, max_ticks: int = 8000) -> Game:
    game = Game(Config(seed=7))
    while game.alive and game.score < score_target and game.tick < max_ticks:
        game.turn(greedy_direction(game))
        game.step()
    return game


def main() -> None:
    game = run_until()
    w = game.cfg.width * CELL + 2 * PAD
    h = game.cfg.height * CELL + 2 * PAD + HUD
    img = Image.new("RGB", (w, h), "#14161f")
    d = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 22)
        small = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 15)
    except OSError:
        font = small = ImageFont.load_default()
    bx, by = PAD, PAD + HUD - 8

    def cell_rect(x, y):
        return [bx + x * CELL + 2, by + y * CELL + 2,
                bx + (x + 1) * CELL - 3, by + (y + 1) * CELL - 3]

    d.rectangle([bx - 4, by - 4,
                 bx + game.cfg.width * CELL + 4, by + game.cfg.height * CELL + 4],
                outline="#3b4261", width=3)
    for x, y in game.obstacles:
        d.rectangle(cell_rect(x, y), fill="#3b4261")
    fx, fy = game.food
    d.ellipse(cell_rect(fx, fy), fill="#ff5566")
    if game.golden:
        gx, gy = game.golden
        d.ellipse(cell_rect(gx, gy), fill="#ffd479")
    for i, (x, y) in enumerate(game.snake):
        d.rounded_rectangle(cell_rect(x, y), radius=5,
                            fill="#7bd88f" if i == 0 else "#4caf6d")
    d.text((PAD, PAD), f"SNAKE+   score {game.score}   level {game.level}   len {len(game.snake)}",
           font=font, fill="#e6e6ff")
    d.text((PAD, h - 30), "arrows/WASD move · P pause · Q quit · golden food $ = +5",
           font=small, fill="#8b93b5")
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "screenshot.png")
    img.save(out)
    print(f"saved {out} (ticks={game.tick}, score={game.score}, alive={game.alive})")


if __name__ == "__main__":
    main()
