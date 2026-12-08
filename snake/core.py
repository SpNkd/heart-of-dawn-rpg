"""Snake+ core: pure game logic, no UI. Fully unit-testable."""
from __future__ import annotations

import random
from collections import deque
from dataclasses import dataclass

UP = (0, -1)
DOWN = (0, 1)
LEFT = (-1, 0)
RIGHT = (1, 0)
OPPOSITE = {UP: DOWN, DOWN: UP, LEFT: RIGHT, RIGHT: LEFT}

FOOD_SCORE = 1
GOLDEN_SCORE = 5
FOODS_PER_LEVEL = 5
GOLDEN_FOOD_TTL = 40
GOLDEN_EVERY = 3
OBSTACLES_PER_LEVEL = 4


@dataclass(frozen=True)
class Config:
    width: int = 30
    height: int = 18
    start_length: int = 4
    base_speed: float = 8.0
    speed_gain: float = 1.5
    max_speed: float = 22.0
    wrap_walls: bool = False
    seed: int | None = None


class Game:
    def __init__(self, config: Config | None = None) -> None:
        self.cfg = config or Config()
        self.rng = random.Random(self.cfg.seed)
        cx, cy = self.cfg.width // 2, self.cfg.height // 2
        self.snake = deque((cx - i, cy) for i in range(self.cfg.start_length))
        self.direction = RIGHT
        self.next_direction = RIGHT
        self.alive = True
        self.score = 0
        self.foods_eaten = 0
        self.level = 1
        self.tick = 0
        self.obstacles: set[tuple[int, int]] = set()
        self.golden: tuple[int, int] | None = None
        self.golden_ttl = 0
        self.food: tuple[int, int] = self._place()

    @property
    def head(self) -> tuple[int, int]:
        return self.snake[0]

    @property
    def speed(self) -> float:
        return min(self.cfg.max_speed, self.cfg.base_speed + (self.level - 1) * self.cfg.speed_gain)

    def _occupied(self) -> set[tuple[int, int]]:
        occ = set(self.snake) | self.obstacles
        food = getattr(self, "food", None)
        if food is not None:
            occ.add(food)
        if self.golden is not None:
            occ.add(self.golden)
        return occ

    def _place(self, extra: set[tuple[int, int]] | None = None) -> tuple[int, int]:
        extra = extra or set()
        free = [
            (x, y)
            for x in range(self.cfg.width)
            for y in range(self.cfg.height)
            if (x, y) not in self._occupied() and (x, y) not in extra
        ]
        return self.rng.choice(free)

    def turn(self, direction: tuple[int, int]) -> None:
        """Queue a turn; 180-degree reversals are ignored."""
        if direction != OPPOSITE[self.direction]:
            self.next_direction = direction

    def step(self) -> None:
        if not self.alive:
            return
        self.tick += 1
        self.direction = self.next_direction
        hx, hy = self.head
        dx, dy = self.direction
        nx, ny = hx + dx, hy + dy
        if self.cfg.wrap_walls:
            nx %= self.cfg.width
            ny %= self.cfg.height
        elif not (0 <= nx < self.cfg.width and 0 <= ny < self.cfg.height):
            self.alive = False
            return
        tail = self.snake[-1]
        if (nx, ny) in self.obstacles or ((nx, ny) in self.snake and (nx, ny) != tail):
            self.alive = False
            return
        self.snake.appendleft((nx, ny))
        grew = False
        if (nx, ny) == self.food:
            self.score += FOOD_SCORE
            self.foods_eaten += 1
            grew = True
            self.food = self._place()
            if self.foods_eaten % GOLDEN_EVERY == 0:
                self.golden = self._place()
                self.golden_ttl = GOLDEN_FOOD_TTL
            if self.foods_eaten % FOODS_PER_LEVEL == 0:
                self._level_up()
        elif self.golden is not None and (nx, ny) == self.golden:
            self.score += GOLDEN_SCORE
            self.golden = None
            self.golden_ttl = 0
            grew = True
        if not grew:
            self.snake.pop()
        if self.golden is not None:
            self.golden_ttl -= 1
            if self.golden_ttl <= 0:
                self.golden = None

    def _level_up(self) -> None:
        self.level += 1
        self._add_obstacles(OBSTACLES_PER_LEVEL)

    def _add_obstacles(self, count: int) -> None:
        hx, hy = self.head
        near_head = {(hx + dx, hy + dy) for dx, dy in (UP, DOWN, LEFT, RIGHT)}
        for _ in range(count):
            cell = self._place(near_head)
            self.obstacles.add(cell)


def _safe_step(game: Game, d: tuple[int, int]) -> bool:
    hx, hy = game.head
    nx, ny = hx + d[0], hy + d[1]
    if game.cfg.wrap_walls:
        nx %= game.cfg.width
        ny %= game.cfg.height
    elif not (0 <= nx < game.cfg.width and 0 <= ny < game.cfg.height):
        return False
    tail = game.snake[-1]
    return (nx, ny) not in game.obstacles and ((nx, ny) not in game.snake or (nx, ny) == tail)


def greedy_direction(game: Game) -> tuple[int, int]:
    """Head toward the food without dying immediately. Used by tests and --demo."""
    hx, hy = game.head
    tx, ty = game.food
    options = [d for d in (UP, DOWN, LEFT, RIGHT) if d != OPPOSITE[game.direction]]
    options.sort(key=lambda d: (abs(hx + d[0] - tx) + abs(hy + d[1] - ty), d))
    for d in options:
        if _safe_step(game, d):
            return d
    return game.direction
