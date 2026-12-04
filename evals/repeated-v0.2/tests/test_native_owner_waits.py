"""Deterministic kernel oracles: no native API, sleep, subprocess or model call.

Expected rules were independently sealed in RW01-13 before implementation.
Exercise the actual OwnedJob constructor/assignment/capture/drain/close methods.
"""
import contextlib
import ctypes
from ctypes import wintypes as W
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from native_owner import Accounting, OwnedJob


class Clock:
    now = 0.0

    def monotonic(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


class Kernel:
    """Script API facts, not the candidate cleanup decision logic."""
    def __init__(self, **options):
        self.options = options
        self.clock = Clock()
        self.terminated = False
        self.calls = []
        self.account_queries = 0

    def __getattr__(self, name):
        def call(*args):
            self.calls.append((name, args))
            return self.result(name, args)
        setattr(self, name, call)
        return call

    def result(self, name, a):
        o = self.options
        if name == 'CreateJobObjectW':
            if o.get('create_raises'):
                raise OSError('synthetic creation exception')
            return 0 if o.get('create_fail') else 9000
        if name == 'SetInformationJobObject':
            if o.get('limits_error') is not None:
                raise o['limits_error']
            if o.get('limits_raises'):
                raise OSError('synthetic limit-setting exception')
            return not o.get('limits_fail')
        if name == 'OpenProcess':
            if a[2] == o.get('open_raises_pid'):
                raise OSError('synthetic open exception')
            return 0 if a[2] == o.get('open_fail_pid') else 100000 + a[2]
        if name == 'AssignProcessToJobObject':
            if o.get('assignment_error') is not None:
                raise o['assignment_error']
            if o.get('assign_raises'):
                raise OSError('synthetic assignment exception')
            return not o.get('assign_fail')
        if name == 'IsProcessInJob':
            if o.get('membership_error') is not None:
                raise o['membership_error']
            if o.get('membership_raises'):
                raise OSError('synthetic membership callback exception')
            ctypes.cast(a[2], ctypes.POINTER(W.BOOL))[0] = a[0] != 100000 + o.get('nonmember_pid', -1)
            return not o.get('membership_api_fail')
        if name == 'QueryInformationJobObject':
            if o.get('query_fail') or a[1] == 3 and o.get('pid_query_fail'):
                return False
            if a[1] == 1:
                self.account_queries += 1
                if o.get('post_capture_query_fail') and self.account_queries >= 3 and not self.terminated:
                    return False
                v = ctypes.cast(a[2], ctypes.POINTER(Accounting)).contents
                v.TotalProcesses = o.get('total', 2)
                if o.get('late_capture') and self.account_queries >= 2 or o.get('late_termination') and self.terminated:
                    v.TotalProcesses += 1
                v.ActiveProcesses = 0 if self.terminated else len(o.get('pids', [41, 42]))
                return True
            self.clock.now += o.get('capture_seconds', 0)
            pids = o.get('pids', [41, 42])
            capacity = (a[3] - 8) // ctypes.sizeof(ctypes.c_size_t)
            head = ctypes.cast(a[2], ctypes.POINTER(W.DWORD))
            head[0], head[1] = len(pids), min(len(pids), capacity)
            body = ctypes.cast(ctypes.cast(a[2], ctypes.c_void_p).value + 8, ctypes.POINTER(ctypes.c_size_t))
            for n, pid in enumerate(pids[:capacity]):
                body[n] = pid
            return True
        if name == 'TerminateJobObject':
            self.terminated = True
            return not o.get('terminate_fail')
        if name == 'WaitForSingleObject':
            pid = a[0] - 100000
            if not self.terminated:
                return 0 if o.get('already_signaled_current') else 258
            if pid == o.get('wait_failed_pid'):
                return 0xffffffff
            if pid == o.get('unexpected_wait_pid'):
                return 128
            delay = o.get('wait_seconds', {}).get(pid, 0)
            if pid == o.get('never_signal_pid'):
                delay = 20
            available = a[1] / 1000
            self.clock.now += min(delay, available)
            return 0 if delay <= available else 258
        if name == 'CloseHandle':
            if a[0] == o.get('close_raises_handle'):
                raise OSError('synthetic close failure')
            return a[0] != o.get('close_fail_handle') and a[0] not in o.get('close_fail_handles', set())
        raise AssertionError('Unexpected kernel API: ' + name)


@contextlib.contextmanager
def fake_job(kernel, assigned=True):
    with contextlib.ExitStack() as stack:
        stack.enter_context(mock.patch('native_owner.os.name', 'nt'))
        stack.enter_context(mock.patch('native_owner.ctypes.WinDLL', return_value=kernel))
        stack.enter_context(mock.patch('native_owner.ctypes.WinError', side_effect=lambda code: OSError('synthetic WinError' + str(code))))
        stack.enter_context(mock.patch('native_owner.ctypes.get_last_error', return_value=6))
        stack.enter_context(mock.patch('native_owner.time.monotonic', side_effect=kernel.clock.monotonic))
        stack.enter_context(mock.patch('native_owner.time.sleep', side_effect=kernel.clock.sleep))
        job = OwnedJob()
        try:
            if assigned:
                job.assign(SimpleNamespace(pid=41))
            yield job
        finally:
            job.close()


class RetainedOwnerOracleTests(unittest.TestCase):
    def assert_terminated_and_closed(self, kernel):
        names = [name for name, _ in kernel.calls]
        self.assertIn('TerminateJobObject', names)
        self.assertIn(('CloseHandle', (9000,)), kernel.calls)

    def test_RW01_assigned_handle_absent_from_current_list_must_signal(self):
        k = Kernel(pids=[], total=1, never_signal_pid=41)
        with self.assertRaises(OSError), fake_job(k) as job:
            job.drain()
        self.assert_terminated_and_closed(k)
        self.assertIn(('WaitForSingleObject', (100041, 10000)), k.calls)

    def test_RW02_zero_accounting_cannot_replace_each_member_signal(self):
        k = Kernel(never_signal_pid=42)
        with self.assertRaises(OSError), fake_job(k) as job:
            job.drain()
        self.assert_terminated_and_closed(k)
        self.assertIn(('CloseHandle', (100042,)), k.calls)

    def test_RW03_stable_all_signaled_has_only_bounded_scope(self):
        k = Kernel()
        with fake_job(k) as job:
            result = job.drain()
        self.assertEqual(result['status'], 'VERIFIED_EMPTY')
        self.assertEqual([w['wait_result'] for w in result['retained_members']['member_waits']], [0, 0])
        self.assertEqual(result['retained_members']['all_historical_descendant_termination'], 'NOT_ESTABLISHED')
        self.assertEqual(result['retained_members']['file_deletion_availability'], 'NOT_MEASURED')

    def test_RW04_stable_historical_excess_is_not_new_birth(self):
        with fake_job(Kernel(total=37)) as job:
            result = job.drain()
        self.assertEqual(result['retained_members']['initial']['TotalProcesses'], 37)
        self.assertEqual(len(result['retained_members']['member_waits']), 2)

    def test_RW05_observed_late_birth_blocks_success(self):
        for option in ('late_capture', 'late_termination'):
            k = Kernel(**{option: True})
            with self.subTest(option=option), self.assertRaises(OSError), fake_job(k) as job:
                job.drain()
            self.assert_terminated_and_closed(k)

    def test_RW06_capture_errors_and_invalid_lists_still_terminate(self):
        for options in ({'pid_query_fail': True}, {'pids': [42, 42]}, {'pids': [0]},
                        {'pids': list(range(1, 4098))}, {'open_fail_pid': 42}):
            k = Kernel(**options)
            with self.subTest(options=list(options)), self.assertRaises(OSError), fake_job(k) as job:
                job.drain()
            self.assert_terminated_and_closed(k)

    def test_RW07_new_nonmember_is_closed_not_silently_omitted(self):
        k = Kernel(nonmember_pid=42)
        with self.assertRaises(OSError), fake_job(k) as job:
            job.drain()
        self.assert_terminated_and_closed(k)
        self.assertEqual(k.calls.count(('CloseHandle', (100042,))), 1)

    def test_RW08_wait_and_accounting_errors_block_success(self):
        for options in ({'wait_failed_pid': 42}, {'unexpected_wait_pid': 42},
                        {'query_fail': True}, {'membership_api_fail': True}, {'terminate_fail': True}):
            k = Kernel(**options)
            with self.subTest(options=options), self.assertRaises(OSError), fake_job(k) as job:
                job.drain()
            self.assert_terminated_and_closed(k)

    def test_RW09_capture_and_all_members_share_the_original_deadline(self):
        for options in ({'capture_seconds': 9, 'wait_seconds': {41: .7, 42: .7}},
                        {'capture_seconds': 10}):
            k = Kernel(**options)
            with self.subTest(options=options), self.assertRaises(OSError), fake_job(k) as job:
                job.drain()
            waits = [a[1] for name, a in k.calls if name == 'WaitForSingleObject' and k.terminated]
            self.assertLessEqual(max(waits, default=0), 1000)
            self.assert_terminated_and_closed(k)

    def test_RW10_partial_capture_is_not_lost_on_error(self):
        k = Kernel(pids=[41, 42, 43], total=3, open_fail_pid=43)
        with self.assertRaises(OSError), fake_job(k) as job:
            job.drain()
        for handle in (9000, 100041, 100042):
            self.assertEqual(k.calls.count(('CloseHandle', (handle,))), 1)
        self.assert_terminated_and_closed(k)
        k = Kernel(membership_raises=True)
        with self.assertRaises(OSError), fake_job(k) as job:
            job.drain()
        self.assert_terminated_and_closed(k)
        for handle in (9000, 100041, 100042):
            self.assertEqual(k.calls.count(('CloseHandle', (handle,))), 1)

    def test_RW11_initialization_assignment_faults_close_only_owned_handles(self):
        for options in ({'create_fail': True}, {'limits_fail': True},
                        {'open_fail_pid': 41}, {'assign_fail': True}):
            k = Kernel(**options)
            with self.subTest(options=options), self.assertRaises(OSError), fake_job(k):
                self.fail('Fault must stop admission')
            closed = [a[0] for name, a in k.calls if name == 'CloseHandle']
            self.assertEqual(len(closed), len(set(closed)))
            self.assertEqual(9000 in closed, not options.get('create_fail', False))

    def test_RW12_close_failure_attempts_remaining_handles_and_is_not_retried(self):
        for options in ({'close_fail_handle': 9000}, {'close_raises_handle': 100041}):
            k = Kernel(**options)
            with self.subTest(options=options), self.assertRaises(OSError), fake_job(k) as job:
                job.drain()
            closed = [a[0] for name, a in k.calls if name == 'CloseHandle']
            self.assertEqual(set(closed), {9000, 100041, 100042})
            before = list(k.calls)
            with self.assertRaises(OSError):
                job.close()
            self.assertEqual(k.calls, before)

    def test_RW13_assigned_current_union_keeps_one_stable_handle(self):
        k = Kernel()
        with fake_job(k) as job:
            result = job.drain()
        self.assertEqual(k.calls.count(('OpenProcess', (0x0100 | 0x0001 | 0x100000 | 0x1000, False, 41))), 1)
        self.assertEqual(k.calls.count(('CloseHandle', (100041,))), 1)
        self.assertEqual(result['member_origins'][41], 'SUCCESSFUL_ASSIGNMENT')
        k = Kernel(already_signaled_current=True)
        with self.assertRaises(OSError), fake_job(k) as job:
            job.drain()
        self.assert_terminated_and_closed(k)


class InsertionFault(dict):
    """One insertion fault before/after mutation; optional rollback fault."""
    def __init__(self, values, target, after=False, rollback=False):
        super().__init__(values)
        self.target, self.after, self.rollback, self.fired = target, after, rollback, False

    def __setitem__(self, key, value):
        if key == self.target and not self.fired:
            self.fired = True
            if self.after:
                super().__setitem__(key, value)
            raise OSError('synthetic insertion ' + ('after' if self.after else 'before'))
        return super().__setitem__(key, value)

    def pop(self, key, default=None):
        if key == self.target and self.rollback:
            self.rollback = False
            raise OSError('synthetic rollback exception')
        return super().pop(key, default)


class AcquisitionOracleTests(unittest.TestCase):
    """AM01-24 were independently specified before the whole-transfer change."""
    def closed(self, kernel):
        return [a[0] for name, a in kernel.calls if name == 'CloseHandle']

    def test_AM01_04_constructor_whole_setup_and_secondary_faults(self):
        cases = [({'create_fail': True}, False), ({'create_raises': True}, False),
                 ({'limits_fail': True}, True), ({'limits_raises': True}, True),
                 ({'limits_raises': True, 'close_fail_handle': 9000}, True),
                 ({'limits_raises': True, 'close_raises_handle': 9000}, True)]
        for options, returned in cases:
            k = Kernel(**options)
            with self.subTest(options=options), self.assertRaises(OSError) as problem, fake_job(k):
                self.fail('Constructor must not succeed')
            self.assertEqual(self.closed(k), [9000] if returned else [])
            self.assertFalse(any(name == 'OpenProcess' for name, _ in k.calls))
            if options.get('limits_raises'):
                self.assertIn('synthetic limit-setting', str(problem.exception))
            if 'close_raises_handle' in options:
                self.assertIn('synthetic close', str(problem.exception))
        for target in ('ExtendedLimits', 'ctypes.byref', 'ctypes.sizeof'):
            k = Kernel()
            with self.subTest(setup=target), mock.patch('native_owner.' + target, side_effect=ValueError('synthetic setup expression')), self.assertRaises(OSError) as problem, fake_job(k):
                self.fail('Setup fault must not succeed')
            self.assertEqual(self.closed(k), [9000])
            self.assertIn('synthetic setup expression', str(problem.exception))

    def test_AM05_06_assignment_api_faults_preserve_job_and_prior_member(self):
        for options in ({'open_fail_pid': 41}, {'open_raises_pid': 41},
                        {'assign_fail': True}, {'assign_raises': True}):
            k = Kernel(**options)
            with self.subTest(options=options), fake_job(k, assigned=False) as job:
                # Seed a valid earlier assignment without the new-PID fault.
                saved = k.options.pop('assign_fail', None), k.options.pop('assign_raises', None)
                job.assign(SimpleNamespace(pid=99))
                if saved[0] is not None: k.options['assign_fail'] = saved[0]
                if saved[1] is not None: k.options['assign_raises'] = saved[1]
                with self.assertRaises(OSError):
                    job.assign(SimpleNamespace(pid=41))
                self.assertEqual(job.members, {99: 100099})
                self.assertEqual(job.member_origins, {99: 'SUCCESSFUL_ASSIGNMENT'})
                self.assertIsNotNone(job.handle)
            self.assertEqual(self.closed(k).count(100041), 0 if 'open_fail_pid' in options or 'open_raises_pid' in options else 1)
            self.assertEqual(self.closed(k).count(100099), 1)
            self.assertEqual(self.closed(k).count(9000), 1)

    def transfer_fault(self, current, field, after, rollback=False, close_kind=None):
        pid, prior = (42, 41) if current else (41, 99)
        options = {}
        if close_kind:
            options[close_kind] = 100000 + pid
        k = Kernel(**options)
        final_error = self.assertRaises(OSError) if close_kind else contextlib.nullcontext()
        with final_error, fake_job(k, assigned=current) as job:
            if not current:
                job.assign(SimpleNamespace(pid=prior))
            setattr(job, field, InsertionFault(getattr(job, field), pid, after, rollback))
            with self.assertRaises(OSError) as problem:
                job.drain() if current else job.assign(SimpleNamespace(pid=pid))
            self.assertIn('synthetic insertion', str(problem.exception))
            if rollback:
                self.assertIn('synthetic rollback', str(problem.exception))
            if close_kind == 'close_raises_handle':
                self.assertIn('synthetic close', str(problem.exception))
            self.assertEqual(job.members, {prior: 100000 + prior})
            self.assertEqual(job.member_origins, {prior: 'SUCCESSFUL_ASSIGNMENT'})
        for handle in (9000, 100000 + prior, 100000 + pid):
            self.assertEqual(self.closed(k).count(handle), 1)
        if current:
            self.assertEqual(sum(name == 'TerminateJobObject' for name, _ in k.calls), 1)

    def test_AM07_10_22_24_assigned_map_faults_rollback_and_close_once(self):
        for field in ('members', 'member_origins'):
            for after in (False, True):
                with self.subTest(field=field, after=after):
                    self.transfer_fault(False, field, after)
            with self.subTest(field=field, rollback=True):
                self.transfer_fault(False, field, True, rollback=True)
            for close_kind in ('close_fail_handle', 'close_raises_handle'):
                with self.subTest(field=field, close=close_kind):
                    self.transfer_fault(False, field, True, close_kind=close_kind)

    def test_AM11_12_current_api_faults_never_omit_owned_close(self):
        for options in ({'open_fail_pid': 42}, {'open_raises_pid': 42}, {'nonmember_pid': 42},
                        {'membership_api_fail': True}, {'membership_raises': True}):
            k = Kernel(**options)
            with self.subTest(options=options), self.assertRaises(OSError), fake_job(k) as job:
                job.drain()
            expected = 0 if 'open_fail_pid' in options or 'open_raises_pid' in options else 1
            self.assertEqual(self.closed(k).count(100042), expected)
            self.assertEqual(sum(name == 'TerminateJobObject' for name, _ in k.calls), 1)

    def test_AM13_15_24_current_map_faults_rollback_and_close_once(self):
        for field in ('members', 'member_origins'):
            for after in (False, True):
                with self.subTest(field=field, after=after):
                    self.transfer_fault(True, field, after)
            with self.subTest(field=field, rollback=True):
                self.transfer_fault(True, field, True, rollback=True)
            for close_kind in ('close_fail_handle', 'close_raises_handle'):
                with self.subTest(field=field, close=close_kind):
                    self.transfer_fault(True, field, True, close_kind=close_kind)

    def test_AM16_postcommit_error_keeps_handle_for_final_close(self):
        k = Kernel(post_capture_query_fail=True)
        with fake_job(k) as job:
            with self.assertRaises(OSError):
                job.drain()
            self.assertEqual(set(job.members), {41, 42})
            self.assertEqual(set(job.member_origins), {41, 42})
            self.assertNotIn(100042, self.closed(k))
        self.assertEqual(self.closed(k).count(100042), 1)

    def test_AM18_19_final_close_errors_persist_without_new_calls(self):
        k = Kernel(close_fail_handles={9000, 100041}, close_raises_handle=100042)
        with self.assertRaises(OSError), fake_job(k) as job:
            job.drain()
        self.assertEqual(set(self.closed(k)), {9000, 100041, 100042})
        previous, calls = list(job.last_close_errors), list(k.calls)
        self.assertEqual(len(previous), 3)
        self.assertEqual(job.members, {})
        self.assertEqual(job.member_origins, {})
        with self.assertRaises(OSError):
            job.close()
        self.assertEqual(job.last_close_errors, previous)
        self.assertEqual(k.calls, calls)

    def test_AM19_successful_repeated_close_has_no_new_obligation(self):
        k = Kernel()
        with fake_job(k) as job:
            job.drain()
        calls = list(k.calls)
        job.close()
        self.assertEqual(k.calls, calls)
        self.assertEqual(job.last_close_errors, [])
        self.assertEqual(job.member_origins, {})

    def test_AM20_cancel_unwind_attempts_cleanup_and_never_verifies(self):
        for stage in ('limits_error', 'assignment_error', 'membership_error'):
            k = Kernel(**{stage: KeyboardInterrupt('synthetic cancellation')})
            with self.subTest(stage=stage), self.assertRaises(KeyboardInterrupt), fake_job(k) as job:
                job.drain()
            self.assertEqual(self.closed(k).count(9000), 1)
            if stage != 'limits_error':
                self.assertEqual(self.closed(k).count(100041), 1)
            if stage == 'membership_error':
                self.assertEqual(self.closed(k).count(100042), 1)
                self.assertEqual(sum(name == 'TerminateJobObject' for name, _ in k.calls), 1)


if __name__ == '__main__':
    unittest.main()
