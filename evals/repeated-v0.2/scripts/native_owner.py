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
    def __init__(self):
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
            ('CloseHandle', [W.HANDLE], W.BOOL),
        ):
            function = getattr(self.api, name); function.argtypes = args; function.restype = result
        self.handle = self.api.CreateJobObjectW(None, None)
        if not self.handle:
            raise ctypes.WinError(ctypes.get_last_error())
        limits = ExtendedLimits(); limits.Basic.Flags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE; no breakaway.
        if not self.api.SetInformationJobObject(self.handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
            error = ctypes.WinError(ctypes.get_last_error()); self.close(); raise error

    def assign(self, process):
        handle = self.api.OpenProcess(0x0100 | 0x0001, False, process.pid)  # SET_QUOTA | TERMINATE
        if not handle:
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            if not self.api.AssignProcessToJobObject(self.handle, handle):
                raise ctypes.WinError(ctypes.get_last_error())
        finally:
            self.api.CloseHandle(handle)

    def active(self):
        accounting = Accounting()
        if not self.api.QueryInformationJobObject(self.handle, 1, ctypes.byref(accounting), ctypes.sizeof(accounting), None):
            raise ctypes.WinError(ctypes.get_last_error())
        return accounting.ActiveProcesses

    def drain(self):
        before = self.active()
        if before and not self.api.TerminateJobObject(self.handle, 1):
            raise ctypes.WinError(ctypes.get_last_error())
        deadline = time.monotonic() + 10
        remaining = self.active()
        while remaining and time.monotonic() < deadline:
            time.sleep(.05); remaining = self.active()
        if remaining:
            raise OSError('Owned Windows job remains nonempty; campaign continuation forbidden')
        return {'mechanism': 'Windows Job Object; gated launcher; no breakaway',
                'active_before_cleanup': before, 'active_after_cleanup': remaining, 'status': 'VERIFIED_EMPTY'}

    def close(self):
        if self.handle:
            handle, self.handle = self.handle, None
            if not self.api.CloseHandle(handle):
                raise ctypes.WinError(ctypes.get_last_error())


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
