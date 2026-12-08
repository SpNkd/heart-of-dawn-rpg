#!/usr/bin/env python3
"""Snake+ — terminal game with levels, obstacles and golden food.

Controls: arrows / WASD — move, P — pause, Q — quit, R — restart.
Run:      python3 game.py          (interactive)
          python3 game.py --demo   (headless bot run, for CI)
"""
from __future__ import annotations

import curses
import json
import os
import sys
import time

from core import Config, Game, UP, DOWN, LEFT, RIGHT, greedy_direction

HIGHSCORE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "highscore.json")

KEYS = {
    curses.KEY_UP: UP, curses.KEY_DOWN: DOWN,
    curses.KEY_LEFT: LEFT, curses.KEY_RIGHT: RIGHT,
    ord("w"): UP, ord("s"): DOWN, ord("a"): LEFT, ord("d"): RIGHT,
    ord("W"): UP, ord("S"): DOWN, ord("A"): LEFT, ord("D"): RIGHT,
}


def load_highscore() -> int:
    try:
        with open(HIGHSCORE_FILE) as f:
            return int(json.load(f).get("highscore", 0))
    except (OSError, ValueError):
        return 0


def save_highscore(score: int) -> None:
    with open(HIGHSCORE_FILE, "w") as f:
        json.dump({"highscore": score}, f)


def draw(stdscr, game: Game, highscore: int, message: str = "") -> None:
    stdscr.erase()
    h, w = stdscr.getmaxyx()
    ox = max(1, (w - game.cfg.width) // 2)
    oy = max(2, (h - game.cfg.height - 3) // 2)

    def put(y, x, ch, attr=0):
        try:
            stdscr.addch(y, x, ch, attr)
        except curses.error:
            pass

    def text(y, s, attr=0):
        try:
            stdscr.addnstr(y, 0, s.ljust(w - 1), w - 1, attr)
        except curses.error:
            pass

    color = curses.color_pair if curses.has_colors() else lambda *_: 0
    text(0, f" SNAKE+   Score: {game.score}   Level: {game.level}   "
            f"High: {highscore}   Speed: {game.speed:.1f} ", curses.A_BOLD)
    for x in range(game.cfg.width):
        put(oy - 1, ox + x, ord("#"), color(4))
        put(oy + game.cfg.height, ox + x, ord("#"), color(4))
    for y in range(game.cfg.height):
        put(oy + y, ox - 1, ord("#"), color(4))
        put(oy + y, ox + game.cfg.width, ord("#"), color(4))
    for x, y in game.obstacles:
        put(oy + y, ox + x, ord("x"), color(4))
    fx, fy = game.food
    put(oy + fy, ox + fx, ord("*"), color(2) | curses.A_BOLD)
    if game.golden:
        gx, gy = game.golden
        put(oy + gy, ox + gx, ord("$"), color(3) | curses.A_BOLD)
    for i, (x, y) in enumerate(game.snake):
        put(oy + y, ox + x, ord("@") if i == 0 else ord("o"),
            (color(5) if i == 0 else color(1)) | curses.A_BOLD)
    text(h - 1, message or " arrows/WASD move   P pause   Q quit", color(3))
    stdscr.refresh()


def play(stdscr) -> None:
    curses.curs_set(0)
    stdscr.keypad(True)
    if curses.has_colors():
        curses.start_color()
        curses.use_default_colors()
        curses.init_pair(1, curses.COLOR_GREEN, -1)
        curses.init_pair(2, curses.COLOR_RED, -1)
        curses.init_pair(3, curses.COLOR_YELLOW, -1)
        curses.init_pair(4, curses.COLOR_WHITE, -1)
        curses.init_pair(5, curses.COLOR_CYAN, -1)
    highscore = load_highscore()
    while True:  # one pass per game, restart on R
        game = Game(Config())
        paused = False
        while game.alive:
            delay = max(0.03, 1.0 / game.speed)
            t0 = time.monotonic()
            while time.monotonic() - t0 < delay:
                stdscr.timeout(20)
                ch = stdscr.getch()
                if ch == -1:
                    continue
                if ch in (ord("q"), ord("Q")):
                    return
                if ch in (ord("p"), ord("P")):
                    paused = not paused
                if ch in KEYS:
                    game.turn(KEYS[ch])
            if paused:
                draw(stdscr, game, highscore, " PAUSED — P to continue, Q to quit")
                continue
            game.step()
            draw(stdscr, game, highscore)
        highscore = max(highscore, game.score)
        save_highscore(highscore)
        draw(stdscr, game, highscore, f" GAME OVER — score {game.score}!  R: restart, Q: quit")
        stdscr.timeout(-1)
        while True:
            ch = stdscr.getch()
            if ch in (ord("q"), ord("Q")):
                return
            if ch in (ord("r"), ord("R")):
                break


def demo(ticks: int = 5000) -> None:
    game = Game(Config(seed=42))
    for _ in range(ticks):
        if not game.alive:
            break
        game.turn(greedy_direction(game))
        game.step()
    print(f"demo: ticks={game.tick} score={game.score} level={game.level} alive={game.alive}")


if __name__ == "__main__":
    if "--demo" in sys.argv:
        idx = sys.argv.index("--demo")
        n = int(sys.argv[idx + 1]) if len(sys.argv) > idx + 1 else 5000
        demo(n)
    else:
        curses.wrapper(play)
