import importlib.util
import json
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace
import unittest


class ContractError(Exception):
    pass


class Returned:
    def __init__(self, value):
        self.calldata = value


class VM:
    UserError = ContractError
    Return = Returned

    @staticmethod
    def run_nondet_unsafe(observe, validate):
        result = observe()
        if not validate(Returned(result)):
            raise ContractError("CONSENSUS_DISAGREEMENT")
        return result


def load(name):
    stub = ModuleType("genlayer")
    stub.gl = SimpleNamespace(
        Contract=object, vm=VM, message=SimpleNamespace(sender_address="editor"),
        public=SimpleNamespace(write=lambda fn: fn, view=lambda fn: fn),
        nondet=SimpleNamespace(),
    )
    stub.Address = str
    stub.TreeMap = dict
    path = Path(__file__).resolve().parents[1] / "contracts" / (name + ".py")
    spec = importlib.util.spec_from_file_location(name, path)
    contract = importlib.util.module_from_spec(spec)
    original = sys.modules.get("genlayer")
    sys.modules["genlayer"] = stub
    try:
        spec.loader.exec_module(contract)
    finally:
        if original is None:
            del sys.modules["genlayer"]
        else:
            sys.modules["genlayer"] = original
    return contract


class BrassQuireTest(unittest.TestCase):
    def setUp(self):
        self.module = load("brass_quire")
        self.job = self.module.BrassQuire()
        self.gl = self.module.gl
        self.valid = {"mode": "booklet", "binding": "left", "blank": "allow"}

    def test_padding_and_binding(self):
        left = self.module.make_plan(10, self.valid)
        right = self.module.make_plan(10, {**self.valid, "binding": "right"})
        self.assertEqual(left["sheets"][0], {"front": [10, 1], "back": [2, 0]})
        self.assertEqual(right["sheets"][0], {"front": [1, 10], "back": [0, 2]})
        for count in range(4, 33):
            proof = self.module.make_plan(count, self.valid)
            actual = [page for sheet in proof["sheets"] for side in ("front", "back")
                      for page in sheet[side]]
            self.assertEqual(sorted(page for page in actual if page), list(range(1, count + 1)))
            self.assertEqual(actual.count(0), (-count) % 4)

    def test_permission_and_immutable_lock(self):
        self.job.open_job("book", "operator", 10, "Explicit print instructions.")
        with self.assertRaisesRegex(ContractError, "OPERATOR_REQUIRED"):
            self.job.proof("editor", "book")
        with self.assertRaisesRegex(ContractError, "JOB_EXISTS"):
            self.job.open_job("book", "operator", 10, "Duplicate print instructions.")
        self.gl.message.sender_address = "operator"
        self.gl.nondet.exec_prompt = lambda *args, **kwargs: self.valid
        self.job.proof("editor", "book")
        self.job.lock_job("editor", "book")
        before = self.job.get_job("editor", "book")
        with self.assertRaisesRegex(ContractError, "JOB_NOT_PROOFED"):
            self.job.lock_job("editor", "book")
        self.assertEqual(json.loads(before)["state"], "LOCKED")
        self.assertEqual(self.job.get_job("editor", "book"), before)

    def test_missing_and_disagreement(self):
        self.assertEqual(self.job.get_job("editor", "missing"), "")
        self.job.open_job("book", "operator", 10, "Explicit print instructions.")
        before = self.job.get_job("editor", "book")
        self.gl.message.sender_address = "operator"
        values = iter([self.valid, {**self.valid, "blank": "forbid"}])
        self.gl.nondet.exec_prompt = lambda *args, **kwargs: next(values)
        with self.assertRaisesRegex(ContractError, "CONSENSUS_DISAGREEMENT"):
            self.job.proof("editor", "book")
        self.assertEqual(self.job.get_job("editor", "book"), before)

    def test_source_error_keeps_job_open(self):
        self.job.open_job("book", "operator", 10, "Explicit print instructions.")
        before = self.job.get_job("editor", "book")
        self.gl.message.sender_address = "operator"
        def unavailable(*args, **kwargs):
            raise ContractError("MODEL_UNAVAILABLE")
        self.gl.nondet.exec_prompt = unavailable
        with self.assertRaisesRegex(ContractError, "MODEL_UNAVAILABLE"):
            self.job.proof("editor", "book")
        self.assertEqual(self.job.get_job("editor", "book"), before)

    def test_blocked_brief(self):
        self.assertEqual(self.module.make_plan(10, {**self.valid, "blank": "forbid"})["reason"], "PADDING_FORBIDDEN")
        self.assertEqual(self.module.make_plan(10, {"mode": "unsupported"})["reason"], "UNSUPPORTED_BRIEF")
