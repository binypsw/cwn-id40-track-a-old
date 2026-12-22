"""Run: python -m pytest hw/app/ai/tests -q   (or: python hw/app/ai/tests/test_metrics.py)"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "eval"))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from metrics import compute_metrics, status_of  # noqa: E402
from sitegate_common import answer_from_boxes  # noqa: E402


def a(p=3, nh=0, nm=0, nv=0):
    return {"P": p, "NH": nh, "NM": nm, "NV": nv}


def test_hand_example():
    # 10 images: 4 true positives (NH>=1); 5 predicted positive, 3 of them true -> TP3 FP2 FN1
    truth = [a(nh=1)] * 4 + [a()] * 6
    pred = [a(nh=1)] * 3 + [a()] + [a(nh=1)] * 2 + [a()] * 4
    m = compute_metrics(truth, pred)
    assert (m["tp"], m["fp"], m["fn"]) == (3, 2, 1)
    assert m["recall_no_hardhat"] == 0.750
    assert m["precision_no_hardhat"] == 0.600
    assert m["f1_no_hardhat"] == 0.667


def test_null_answer_is_negative_and_mismatch():
    m = compute_metrics([a(nh=1), a()], [None, None])
    assert (m["tp"], m["fn"], m["fp"]) == (0, 1, 0)
    assert m["status_agreement"] == 0.0 and m["f1_no_hardhat"] == 0.0


def test_zero_denominators():
    m = compute_metrics([a()], [a()])
    assert m["recall_no_hardhat"] == m["precision_no_hardhat"] == m["f1_no_hardhat"] == 0.0
    assert m["status_agreement"] == 100.0


def test_status_boundary_table():  # table in 07_sitegate.md section 5
    cases = [
        (a(5, 0, 0, 0), "OK"), (a(5, 1), "ALERT"), (a(5, 2), "ALERT"),
        (a(5, 0, 1), "WARN"), (a(5, 0, 2), "ALERT"), (a(5, 0, 3), "ALERT"),
        (a(4, 0, 0, 1), "WARN"), (a(4, 0, 0, 2), "WARN"), (a(4, 0, 0, 3), "ALERT"),
        (a(0), "INVALID"), (a(1), "OK"), (a(2), "OK"), (a(15), "OK"), (a(16), "INVALID"), (a(17), "INVALID"),
        (a(16, 1), "INVALID"),            # G7
        (a(5, 0, 1, 3), "ALERT"),         # WARN + ALERT -> ALERT
    ]
    for ans, want in cases:
        assert status_of(ans) == want, (ans, want)


def test_answer_from_boxes_threshold_inclusive_and_names():
    boxes = [{"cls": "NO-Hardhat", "conf": 0.25}, {"cls": "NO-Hardhat", "conf": 0.2499},
             {"cls": "Person", "conf": 0.9}, {"cls": "Hardhat", "conf": 0.99}, {"cls": "Safety Vest", "conf": 0.9}]
    assert answer_from_boxes(boxes, 0.25) == {"P": 1, "NH": 1, "NM": 0, "NV": 0}


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
