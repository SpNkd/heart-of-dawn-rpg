"""Unit tests for Snake+ core logic."""
import os
import sys
import unittest
from collections import deque

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from core import (
    OPPOSITE, Config, Game, UP, DOWN, LEFT, RIGHT,
    FOOD_SCORE, GOLDEN_SCORE, FOODS_PER_LEVEL, greedy_direction,
)


def eat_one(g: Game) -> None:
    """Put food on a free neighbour cell and move the snake onto it."""
    hx, hy = g.head
    for d in (RIGHT, DOWN, LEFT, UP):
        if d == OPPOSITE[g.direction]:
            continue
        cell = (hx + d[0], hy + d[1])
        if not (0 <= cell[0] < g.cfg.width and 0 <= cell[1] < g.cfg.height):
            continue
        if cell in g.snake or cell in g.obstacles or cell == g.golden:
            continue
        g.food = cell
        g.turn(d)
        before = len(g.snake)
        g.step()
        assert g.alive, "eat_one killed the snake"
        assert len(g.snake) == before + 1, "eat_one did not grow the snake"
        return
    raise AssertionError("no free neighbour cell")


class TestBasics(unittest.TestCase):
    def test_initial_state(self):
        g = Game(Config(seed=1))
        self.assertTrue(g.alive)
        self.assertEqual(len(g.snake), 4)
        self.assertNotIn(g.food, g.snake)

    def test_moves_forward(self):
        g = Game(Config(seed=1))
        hx, hy = g.head
        g.step()
        self.assertEqual(g.head, (hx + 1, hy))

    def test_turn_changes_direction(self):
        g = Game(Config(seed=1))
        g.turn(UP)
        hx, hy = g.head
        g.step()
        self.assertEqual(g.head, (hx, hy - 1))

    def test_no_reversal(self):
        g = Game(Config(seed=1))
        g.turn(LEFT)  # moving RIGHT, reversal must be ignored
        hx, hy = g.head
        g.step()
        self.assertEqual(g.head, (hx + 1, hy))

    def test_deterministic_seed(self):
        a, b = Game(Config(seed=42)), Game(Config(seed=42))
        self.assertEqual(a.food, b.food)

    def test_tail_cell_is_free_to_move_into(self):
        g = Game(Config(seed=1))
        g.snake = deque([(1, 1), (1, 2), (2, 2), (2, 1)])  # head (1,1), tail (2,1)
        g.direction = g.next_direction = RIGHT
        g.step()
        self.assertTrue(g.alive)
        self.assertEqual(g.head, (2, 1))


class TestCollisions(unittest.TestCase):
    def test_wall_collision_kills(self):
        g = Game(Config(seed=1))
        g.snake = deque([(5, 0), (5, 1), (5, 2), (5, 3)])
        g.direction = g.next_direction = UP
        g.step()
        self.assertFalse(g.alive)

    def test_self_collision_kills(self):
        g = Game(Config(seed=1))
        g.snake = deque([(2, 2), (2, 1), (3, 1), (3, 2)])
        g.direction = g.next_direction = UP  # new head (2,1) is body, not tail
        g.step()
        self.assertFalse(g.alive)

    def test_obstacle_collision_kills(self):
        g = Game(Config(seed=1))
        hx, hy = g.head
        g.obstacles.add((hx + 1, hy))
        g.step()
        self.assertFalse(g.alive)

    def test_wrap_walls(self):
        g = Game(Config(seed=1, wrap_walls=True))
        g.snake = deque([(0, 5), (1, 5), (2, 5), (3, 5)])
        g.direction = g.next_direction = LEFT
        g.step()
        self.assertTrue(g.alive)
        self.assertEqual(g.head, (g.cfg.width - 1, 5))


class TestEating(unittest.TestCase):
    def test_eat_food_grows_and_scores(self):
        g = Game(Config(seed=1))
        hx, hy = g.head
        g.food = (hx + 1, hy)
        length = len(g.snake)
        g.step()
        self.assertEqual(g.score, FOOD_SCORE)
        self.assertEqual(g.foods_eaten, 1)
        self.assertEqual(len(g.snake), length + 1)

    def test_golden_food_gives_bonus(self):
        g = Game(Config(seed=1))
        hx, hy = g.head
        g.food = (0, 0)
        g.golden = (hx + 1, hy)
        g.golden_ttl = 10
        length = len(g.snake)
        g.step()
        self.assertEqual(g.score, GOLDEN_SCORE)
        self.assertIsNone(g.golden)
        self.assertEqual(len(g.snake), length + 1)

    def test_golden_food_expires(self):
        g = Game(Config(seed=1))
        g.golden = (0, 0)
        g.golden_ttl = 1
        g.step()
        self.assertIsNone(g.golden)

    def test_level_up_speeds_up(self):
        g = Game(Config(seed=5))
        g._add_obstacles = lambda n: None  # keep the board clean for the test
        base_speed = g.speed
        for _ in range(FOODS_PER_LEVEL):
            eat_one(g)
        self.assertEqual(g.foods_eaten, FOODS_PER_LEVEL)
        self.assertEqual(g.level, 2)
        self.assertGreater(g.speed, base_speed)
        self.assertTrue(g.alive)

    def test_obstacles_added_on_level_up(self):
        g = Game(Config(seed=5))
        g._add_obstacles(4)
        self.assertEqual(len(g.obstacles), 4)
        self.assertFalse(g.obstacles & set(g.snake))
        self.assertNotIn(g.food, g.obstacles)


class TestAutoplay(unittest.TestCase):
    def test_greedy_bot_scores(self):
        g = Game(Config(seed=42))
        for _ in range(5000):
            if not g.alive:
                break
            g.turn(greedy_direction(g))
            g.step()
        self.assertGreaterEqual(g.score, FOODS_PER_LEVEL)


if __name__ == "__main__":
    unittest.main()
