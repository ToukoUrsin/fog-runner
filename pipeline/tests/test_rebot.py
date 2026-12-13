"""rebot.py sizes its pool from the CPUs this process may use, not the host's cores (Task 30)."""
import os
import rebot

def test_workers_follow_the_affinity_not_the_host(monkeypatch):
    monkeypatch.setattr(os, 'sched_getaffinity', lambda pid: {0, 1, 2, 3}, raising=False)
    monkeypatch.setattr(os, 'cpu_count', lambda: 128)
    assert rebot.workers() == 4

def test_workers_cap_at_64(monkeypatch):
    monkeypatch.setattr(os, 'sched_getaffinity', lambda pid: set(range(200)), raising=False)
    assert rebot.workers() == 64

def test_workers_fall_back_to_cpu_count(monkeypatch):
    monkeypatch.delattr(os, 'sched_getaffinity', raising=False)
    monkeypatch.setattr(os, 'cpu_count', lambda: 6)
    assert rebot.workers() == 6
    monkeypatch.setattr(os, 'cpu_count', lambda: None)
    assert rebot.workers() == 1
