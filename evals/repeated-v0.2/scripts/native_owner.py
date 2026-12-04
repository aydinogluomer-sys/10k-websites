"""Windows campaign process ownership; no model runs when imported.

The gated Python child cannot launch the supplied executable until its parent
has assigned it to an owned job. Descendants inherit that job; normal completion
also drains it before another trial is admitted. This is process housekeeping,
not a security sandbox against deliberately escaping model-generated programs.
Windows mechanics: https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects
"""
import ctypes
from ctypes import wintypes as W
import json
import os
from pathlib import Path
import subprocess
import sys
import time


class BasicLimits(ctypes.Structure):
    _fields_ = [('ProcessTime', ctypes.c_longlong), ('JobTime', ctypes.c_longlong),
                ('Flags', W.DWORD), ('MinWorkingSet', ctypes.c_size_t),
                ('MaxWorkingSet', ctypes.c_size_t), ('ActiveLimit', W.DWORD),
                ('Affinity', ctypes.c_size_t), ('Priority', W.DWORD), ('Scheduling', W.DWORD)]


class IoCounters(ctypes.Structure):
    _fields_ = [(name, ctypes.c_ulonglong) for name in ('ReadOps', 'WriteOps', 'OtherOps', 'ReadBytes', 'WriteBytes', 'OtherBytes')]


class ExtendedLimits(ctypes.Structure):
    _fields_ = [('Basic', BasicLimits), ('Io', IoCounters), ('ProcessMemory', ctypes.c_size_t),
                ('JobMemory', ctypes.c_size_t), ('PeakProcessMemory', ctypes.c_size_t), ('PeakJobMemory', ctypes.c_size_t)]


class Accounting(ctypes.Structure):
    _fields_ = [(name, ctypes.c_longlong) for name in ('UserTime', 'KernelTime', 'PeriodUserTime', 'PeriodKernelTime')] + [
        (name, W.DWORD) for name in ('PageFaults', 'TotalProcesses', 'ActiveProcesses', 'TerminatedProcesses')]


class OwnedJob:
    MEMBER_LIMIT = 4096  # Assigned roots plus observed current members, not history.

    def __init__(self):
        self.handle = None
        self.members = {}
        self.member_origins = {}
        self.last_close_errors = []
        if os.name != 'nt':
            raise OSError('Native campaign ownership is implemented/tested on Windows only; no process launched')
        self.api = ctypes.WinDLL('kernel32', use_last_error=True)
        for name, args, result in (
            ('CreateJobObjectW', [ctypes.c_void_p, W.LPCWSTR], W.HANDLE),
            ('SetInformationJobObject', [W.HANDLE, ctypes.c_int, ctypes.c_void_p, W.DWORD], W.BOOL),
            ('QueryInformationJobObject', [W.HANDLE, ctypes.c_int, ctypes.c_void_p, W.DWORD, ctypes.c_void_p], W.BOOL),
            ('AssignProcessToJobObject', [W.HANDLE, W.HANDLE], W.BOOL),
            ('TerminateJobObject', [W.HANDLE, W.UINT], W.BOOL),
            ('OpenProcess', [W.DWORD, W.BOOL, W.DWORD], W.HANDLE),
            ('IsProcessInJob', [W.HANDLE, W.HANDLE, ctypes.POINTER(W.BOOL)], W.BOOL),
            ('WaitForSingleObject', [W.HANDLE, W.DWORD], W.DWORD),
            ('CloseHandle', [W.HANDLE], W.BOOL),
        ):
            function = getattr(self.api, name); function.argtypes = args; function.restype = result
        self.handle = self.api.CreateJobObjectW(None, None)
        if not self.handle:
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            limits = ExtendedLimits(); limits.Basic.Flags = 0x2000  # KILL_ON_JOB_CLOSE; no breakaway.
            if not self.api.SetInformationJobObject(self.handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
                raise ctypes.WinError(ctypes.get_last_error())
        except BaseException as error:
            try:
                self.close()
            except Exception as close_error:
                raise OSError(str(error) + '; ' + str(close_error)) from error
            if isinstance(error, Exception) and not isinstance(error, OSError):
                raise OSError('Owned job setup: ' + str(error)) from error
            raise

    def reject_transfer(self, pid, handle, error, previous_members, previous_origins, stage):
        """Roll back one uncommitted acquisition and consume its handle once."""
        secondary = []
        for mapping in (self.members, self.member_origins):
            try:
                mapping.pop(pid, None)
            except Exception as rollback_error:
                secondary.append('rollback:' + str(rollback_error))
        # Snapshots were made before acquisition. Even a failed rollback cannot
        # leave a now-consumed numeric handle classified as a live obligation.
        self.members, self.member_origins = previous_members, previous_origins
        try:
            if not self.api.CloseHandle(handle):
                raise ctypes.WinError(ctypes.get_last_error())
        except Exception as close_error:
            close_message = stage + ':' + str(error) + '; temporary close:' + str(close_error)
            self.last_close_errors = list(getattr(self, 'last_close_errors', [])) + [close_message]
            secondary.append('temporary close:' + str(close_error))
        if isinstance(error, Exception):
            raise OSError(stage + ':' + str(error) + ('; ' + '; '.join(secondary) if secondary else '')) from error
        raise error

    def assign(self, process):
        if process.pid in self.members or len(self.members) >= self.MEMBER_LIMIT:
            raise OSError('Assigned process identity/retained-member bound is ambiguous')
        previous_members, previous_origins = dict(self.members), dict(self.member_origins)
        # Assignment provenance retains this stable handle even after the root
        # exits and disappears from the current job PID list.
        handle = self.api.OpenProcess(0x0100 | 0x0001 | 0x100000 | 0x1000, False, process.pid)
        if not handle:
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            if not self.api.AssignProcessToJobObject(self.handle, handle):
                raise ctypes.WinError(ctypes.get_last_error())
            self.members[process.pid] = handle
            self.member_origins[process.pid] = 'SUCCESSFUL_ASSIGNMENT'
        except BaseException as error:
            self.reject_transfer(process.pid, handle, error, previous_members, previous_origins, 'Assignment transfer')

    def accounting(self):
        accounting = Accounting()
        if not self.api.QueryInformationJobObject(self.handle, 1, ctypes.byref(accounting), ctypes.sizeof(accounting), None):
            raise ctypes.WinError(ctypes.get_last_error())
        return {name: int(getattr(accounting, name)) for name in ('TotalProcesses', 'ActiveProcesses')}

    def active(self):
        return self.accounting()['ActiveProcesses']

    def current_pids(self, deadline):
        for capacity in (16, 128, 1024, self.MEMBER_LIMIT):
            if time.monotonic() >= deadline:
                raise OSError('Owned member capture exceeded shared cleanup deadline')
            class Pids(ctypes.Structure):
                _fields_ = [('assigned', W.DWORD), ('listed', W.DWORD), ('pids', ctypes.c_size_t * capacity)]
            value = Pids()
            ok = self.api.QueryInformationJobObject(self.handle, 3, ctypes.byref(value), ctypes.sizeof(value), None)
            error = ctypes.get_last_error()
            if ok and value.assigned == value.listed and value.listed <= capacity:
                result = [int(value.pids[n]) for n in range(value.listed)]
                if any(pid <= 0 for pid in result) or len(set(result)) != len(result):
                    raise OSError('Invalid/ambiguous owned PID list')
                return result
            if capacity == self.MEMBER_LIMIT or (not ok and error != 234):
                raise OSError('Owned PID list unavailable, truncated or over retained-member bound')
        raise OSError('Owned PID capture incomplete')

    def capture_members(self, initial, deadline):
        pids = self.current_pids(deadline)
        listed = self.accounting()
        if listed['TotalProcesses'] != initial['TotalProcesses'] or listed['ActiveProcesses'] != len(pids):
            raise OSError('Owned accounting changed during member snapshot; coverage unverified')
        for pid in pids:
            if time.monotonic() >= deadline:
                raise OSError('Owned member capture exceeded shared cleanup deadline')
            if pid in self.members:
                # Do not discard a stable assigned handle using only its PID.
                # A signaled handle also listed as current is an unresolved race.
                signal = int(self.api.WaitForSingleObject(self.members[pid], 0))
                error = ctypes.get_last_error() if signal == 0xffffffff else None
                if signal != 258:
                    raise OSError('Retained/current PID identity or signal state is ambiguous: ' + str((signal, error)))
                continue
            if len(self.members) >= self.MEMBER_LIMIT:
                raise OSError('Retained assigned/current member union exceeds bound')
            previous_members, previous_origins = dict(self.members), dict(self.member_origins)
            if time.monotonic() >= deadline:
                raise OSError('Owned member capture exceeded shared cleanup deadline')
            handle = self.api.OpenProcess(0x100000 | 0x1000, False, pid)
            if not handle:
                raise ctypes.WinError(ctypes.get_last_error())
            try:
                belongs = W.BOOL()
                if not self.api.IsProcessInJob(handle, self.handle, ctypes.byref(belongs)) or not belongs.value:
                    raise OSError('Current member exact-job membership unverified: ' + str(ctypes.get_last_error()))
                self.members[pid] = handle
                self.member_origins[pid] = 'CURRENT_EXACT_JOB_SNAPSHOT'
            except BaseException as error:
                self.reject_transfer(pid, handle, error, previous_members, previous_origins, 'Current member transfer')
        if self.accounting()['TotalProcesses'] != initial['TotalProcesses']:
            raise OSError('New owned process observed during capture; coverage unverified')
        return pids

    def drain(self):
        deadline = time.monotonic() + 10
        initial = None
        captured = []
        errors = []
        waits = []
        try:
            initial = self.accounting()
            captured = self.capture_members(initial, deadline)
        except Exception as error:
            errors.append('Member capture: ' + str(error))
        finally:
            # Even unknown accounting/capture or exhausted time cannot skip the
            # mandatory job termination. This is not an all-history PID tracker.
            try:
                if not self.api.TerminateJobObject(self.handle, 1):
                    raise ctypes.WinError(ctypes.get_last_error())
            except Exception as error:
                errors.append('Job termination: ' + str(error))
        remaining = None
        try:
            remaining = self.active()
            while remaining and time.monotonic() < deadline:
                time.sleep(min(.05, max(0, deadline - time.monotonic())))
                remaining = self.active()
            if remaining:
                raise OSError('Owned job remains nonempty')
            for pid, handle in self.members.items():
                milliseconds = max(0, int((deadline - time.monotonic()) * 1000))
                result = int(self.api.WaitForSingleObject(handle, milliseconds))
                error = ctypes.get_last_error() if result == 0xffffffff else None
                waits.append({'pid': pid, 'wait_result': result, 'winerror': error})
                if result != 0:
                    raise OSError('Retained member did not signal: ' + str(waits[-1]))
            final = self.accounting()
            if initial is None or final['TotalProcesses'] != initial['TotalProcesses'] or final['ActiveProcesses']:
                raise OSError('Observed member coverage/accounting changed through termination')
            if time.monotonic() >= deadline:
                raise OSError('Shared10s cleanup deadline exhausted')
        except Exception as error:
            errors.append('Bounded member/accounting verification: ' + str(error))
        self.last_drain_evidence = {'initial': initial, 'current_snapshot_pids': captured,
            'member_waits': waits, 'errors': errors,
            'scope': 'Successful assigned handles and current snapshot only',
            'all_historical_descendant_termination': 'NOT_ESTABLISHED',
            'file_deletion_availability': 'NOT_MEASURED'}
        if errors:
            raise OSError('Owned cleanup unverified; continuation forbidden: ' + '; '.join(errors)[:2000])
        return {'mechanism': 'Windows Job Object; gated launcher; no breakaway',
                'active_before_cleanup': initial['ActiveProcesses'], 'active_after_cleanup': remaining,
                'status': 'VERIFIED_EMPTY', 'retained_members': self.last_drain_evidence,
                'member_origins': dict(self.member_origins)}

    def close(self):
        errors = list(getattr(self, 'last_close_errors', []))
        if self.handle:
            handle, self.handle = self.handle, None
            try:
                if not self.api.CloseHandle(handle):
                    errors.append('job:' + str(ctypes.get_last_error()))
            except Exception as error:
                errors.append('job:' + str(error))
        # Consume ownership once, including failed closes: no accidental retry
        # against a handle value the OS might have reused. Report every failure.
        members, self.members = self.members, {}
        self.member_origins = {}  # No live provenance after ownership consumption.
        for pid, handle in members.items():
            try:
                if not self.api.CloseHandle(handle):
                    errors.append('member' + str(pid) + ':' + str(ctypes.get_last_error()))
            except Exception as error:
                errors.append('member' + str(pid) + ':' + str(error))
        self.last_close_errors = errors
        if errors:
            raise OSError('Owned handle close failed; continuation forbidden: ' + '; '.join(errors))


def gated_arguments():
    return [sys.executable, '-B', str(Path(__file__).resolve()), '--gated-child']


def child():
    # No executable is supplied on argv and nothing is spawned before this read.
    payload = json.loads(sys.stdin.buffer.readline())
    try:
        process = subprocess.Popen(payload['args'], stdin=subprocess.PIPE)
        process.communicate(payload['prompt'].encode('utf-8'))
        return process.returncode
    except OSError as error:
        print(json.dumps({'type': 'turn.failed', 'error': {'message': str(error)}}), flush=True)
        return 127


if __name__ == '__main__':
    if sys.argv[1:] != ['--gated-child']:
        raise SystemExit('Internal gated launcher only')
    raise SystemExit(child())
