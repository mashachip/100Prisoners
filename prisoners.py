"""
The 100 Prisoners Problem.

100 prisoners are numbered 1-100. Their numbers are placed randomly into
100 boxes (one per box). Each prisoner may open up to 50 boxes. All
prisoners succeed only if EVERY prisoner finds their own number.

Two strategies are compared:
- optimal: prisoner i first opens box i, then follows the number found
  inside to the next box, forming a cycle, until either their number is
  found or they've opened `limit` boxes.
- random: prisoner i opens `limit` random distinct boxes.

The optimal strategy succeeds whenever the random permutation of boxes
has no cycle longer than `limit` (~31% for 100 prisoners / limit 50).
The random strategy succeeds with probability (limit/n)^n, which is
astronomically small for n=100.
"""
import argparse
import random


def random_permutation(n: int) -> list[int]:
    boxes = list(range(n))
    random.shuffle(boxes)
    return boxes


def prisoner_finds_number_optimal(boxes: list[int], prisoner: int, limit: int) -> bool:
    box = prisoner
    for _ in range(limit):
        if boxes[box] == prisoner:
            return True
        box = boxes[box]
    return False


def prisoner_finds_number_random(boxes: list[int], prisoner: int, limit: int) -> bool:
    n = len(boxes)
    opened = random.sample(range(n), limit)
    return any(boxes[box] == prisoner for box in opened)


def run_trial(n: int, limit: int, strategy) -> bool:
    boxes = random_permutation(n)
    return all(strategy(boxes, prisoner, limit) for prisoner in range(n))


def simulate(n: int, limit: int, trials: int, strategy_name: str) -> float:
    strategy = {
        "optimal": prisoner_finds_number_optimal,
        "random": prisoner_finds_number_random,
    }[strategy_name]
    successes = sum(run_trial(n, limit, strategy) for _ in range(trials))
    return successes / trials


def main() -> None:
    parser = argparse.ArgumentParser(description="Simulate the 100 prisoners problem.")
    parser.add_argument("--prisoners", type=int, default=100, help="number of prisoners/boxes")
    parser.add_argument("--limit", type=int, default=None, help="boxes each prisoner may open (default: prisoners/2)")
    parser.add_argument("--trials", type=int, default=10_000, help="number of simulated trials")
    parser.add_argument("--strategy", choices=["optimal", "random", "both"], default="both")
    parser.add_argument("--seed", type=int, default=None, help="random seed for reproducibility")
    args = parser.parse_args()

    if args.seed is not None:
        random.seed(args.seed)

    limit = args.limit if args.limit is not None else args.prisoners // 2

    strategies = ["optimal", "random"] if args.strategy == "both" else [args.strategy]
    for name in strategies:
        rate = simulate(args.prisoners, limit, args.trials, name)
        print(f"{name:8s} strategy: {rate:.4%} success over {args.trials} trials "
              f"({args.prisoners} prisoners, limit {limit})")


if __name__ == "__main__":
    main()
