from collections import OrderedDict, deque
from dataclasses import dataclass
import math
from threading import Lock
import time
from typing import Callable

from fastapi import HTTPException, Request, status

from app.core.config import Settings, settings


RATE_LIMIT_DETAIL = "Too many failed login attempts. Please try again later."


def extract_client_ip(request: Request) -> str:
    """
    Extract the direct peer IP address from the ASGI request.
    Ignores untrusted X-Forwarded-For / Forwarded headers because no trusted-proxy
    configuration exists in this deployment.
    """
    if request.client and request.client.host:
        return str(request.client.host).strip() or "unknown"
    return "unknown"


def normalize_rate_limit_username(username: str) -> str:
    return username.strip().lower()


@dataclass(frozen=True)
class RateLimitCheckResult:
    allowed: bool
    retry_after_seconds: int = 0


class LoginRateLimiter:
    """
    Thread-safe, bounded, process-local sliding-window rate limiter for login attempts.

    Uses OrderedDict LRU tracking so expired or unblocked entries can be evicted
    without ever evicting active blocked buckets. If capacity is completely full of
    active blocked buckets, new unknown keys fail closed with HTTP 429 + Retry-After.

    Architectural limitation: State is stored in-memory per Python process.
    In multi-worker deployments (e.g. `uvicorn --workers N`) or across restarts,
    counters are not shared across workers; use a shared store (such as Redis)
    for distributed production enforcement.
    """

    def __init__(
        self,
        *,
        clock: Callable[[], float] | None = None,
        max_tracked_keys: int = 10_000,
    ) -> None:
        self._clock = clock or time.monotonic
        self._max_tracked_keys = max(10, max_tracked_keys)
        self._lock = Lock()
        self._user_ip_failures: OrderedDict[tuple[str, str], deque[float]] = OrderedDict()
        self._ip_failures: OrderedDict[str, deque[float]] = OrderedDict()

    def clear(self) -> None:
        with self._lock:
            self._user_ip_failures.clear()
            self._ip_failures.clear()

    @staticmethod
    def _prune_deque(bucket: deque[float], now: float, window_seconds: int) -> None:
        cutoff = now - window_seconds
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

    @staticmethod
    def _retry_after(bucket: deque[float], now: float, window_seconds: int) -> int:
        if not bucket:
            return 1
        remaining = (bucket[0] + window_seconds) - now
        return max(1, int(math.ceil(remaining)))

    def _ensure_capacity_for_new_key(
        self,
        store: OrderedDict,
        now: float,
        window_seconds: int,
        max_attempts: int,
    ) -> int:
        """
        Ensure `store` has at least 1 free slot (< _max_tracked_keys) for a new key.
        Returns 0 if a slot is available (after pruning expired entries or evicting
        an unblocked LRU entry), or a positive Retry-After duration if all entries
        are active and blocked (fail closed).
        """
        if len(store) < self._max_tracked_keys:
            return 0

        # 1. Prune expired entries first (oldest-to-newest)
        expired_keys = []
        for key, bucket in store.items():
            self._prune_deque(bucket, now, window_seconds)
            if not bucket:
                expired_keys.append(key)
        for key in expired_keys:
            del store[key]

        if len(store) < self._max_tracked_keys:
            return 0

        # 2. Evict oldest unblocked LRU entries until a slot opens
        while len(store) >= self._max_tracked_keys:
            evict_key = None
            for key, bucket in store.items():
                if len(bucket) < max_attempts:
                    evict_key = key
                    break
            if evict_key is None:
                break
            del store[evict_key]

        if len(store) < self._max_tracked_keys:
            return 0

        # 3. Every remaining entry is active and blocked: fail closed
        soonest = min(
            self._retry_after(bucket, now, window_seconds)
            for bucket in store.values()
        )
        return max(1, soonest)

    def check_allowed(
        self,
        *,
        client_ip: str,
        username: str,
        target_settings: Settings | None = None,
    ) -> RateLimitCheckResult:
        cfg = target_settings or settings
        norm_user = normalize_rate_limit_username(username)
        user_key = (client_ip, norm_user)
        now = self._clock()

        with self._lock:
            user_bucket = self._user_ip_failures.get(user_key)
            if user_bucket is not None:
                self._prune_deque(user_bucket, now, cfg.login_rate_limit_window_seconds)
                if not user_bucket:
                    del self._user_ip_failures[user_key]
                    user_bucket = None

            ip_bucket = self._ip_failures.get(client_ip)
            if ip_bucket is not None:
                self._prune_deque(ip_bucket, now, cfg.login_ip_rate_limit_window_seconds)
                if not ip_bucket:
                    del self._ip_failures[client_ip]
                    ip_bucket = None

            retry_after = 0
            if user_bucket is not None and len(user_bucket) >= cfg.login_rate_limit_max_attempts:
                retry_after = max(
                    retry_after,
                    self._retry_after(user_bucket, now, cfg.login_rate_limit_window_seconds),
                )
            if ip_bucket is not None and len(ip_bucket) >= cfg.login_ip_rate_limit_max_attempts:
                retry_after = max(
                    retry_after,
                    self._retry_after(ip_bucket, now, cfg.login_ip_rate_limit_window_seconds),
                )

            if retry_after > 0:
                return RateLimitCheckResult(allowed=False, retry_after_seconds=retry_after)

            if user_bucket is None:
                cap_retry = self._ensure_capacity_for_new_key(
                    self._user_ip_failures,
                    now,
                    cfg.login_rate_limit_window_seconds,
                    cfg.login_rate_limit_max_attempts,
                )
                if cap_retry > 0:
                    return RateLimitCheckResult(allowed=False, retry_after_seconds=cap_retry)

            if ip_bucket is None:
                cap_retry = self._ensure_capacity_for_new_key(
                    self._ip_failures,
                    now,
                    cfg.login_ip_rate_limit_window_seconds,
                    cfg.login_ip_rate_limit_max_attempts,
                )
                if cap_retry > 0:
                    return RateLimitCheckResult(allowed=False, retry_after_seconds=cap_retry)

            return RateLimitCheckResult(allowed=True, retry_after_seconds=0)

    def record_failure(
        self,
        *,
        client_ip: str,
        username: str,
        target_settings: Settings | None = None,
    ) -> RateLimitCheckResult:
        """
        Record a failed login attempt atomically.
        Returns allowed=False if either limit was already reached or if capacity
        is completely full of protected blocked buckets (fail closed).
        """
        cfg = target_settings or settings
        norm_user = normalize_rate_limit_username(username)
        user_key = (client_ip, norm_user)
        now = self._clock()

        with self._lock:
            user_bucket = self._user_ip_failures.get(user_key)
            if user_bucket is not None:
                self._prune_deque(user_bucket, now, cfg.login_rate_limit_window_seconds)
                if not user_bucket:
                    del self._user_ip_failures[user_key]
                    user_bucket = None

            ip_bucket = self._ip_failures.get(client_ip)
            if ip_bucket is not None:
                self._prune_deque(ip_bucket, now, cfg.login_ip_rate_limit_window_seconds)
                if not ip_bucket:
                    del self._ip_failures[client_ip]
                    ip_bucket = None

            already_blocked_retry = 0
            if user_bucket is not None and len(user_bucket) >= cfg.login_rate_limit_max_attempts:
                already_blocked_retry = max(
                    already_blocked_retry,
                    self._retry_after(user_bucket, now, cfg.login_rate_limit_window_seconds),
                )
            if ip_bucket is not None and len(ip_bucket) >= cfg.login_ip_rate_limit_max_attempts:
                already_blocked_retry = max(
                    already_blocked_retry,
                    self._retry_after(ip_bucket, now, cfg.login_ip_rate_limit_window_seconds),
                )

            if already_blocked_retry > 0:
                return RateLimitCheckResult(
                    allowed=False, retry_after_seconds=already_blocked_retry
                )

            if user_bucket is None:
                cap_retry = self._ensure_capacity_for_new_key(
                    self._user_ip_failures,
                    now,
                    cfg.login_rate_limit_window_seconds,
                    cfg.login_rate_limit_max_attempts,
                )
                if cap_retry > 0:
                    return RateLimitCheckResult(allowed=False, retry_after_seconds=cap_retry)

            if ip_bucket is None:
                cap_retry = self._ensure_capacity_for_new_key(
                    self._ip_failures,
                    now,
                    cfg.login_ip_rate_limit_window_seconds,
                    cfg.login_ip_rate_limit_max_attempts,
                )
                if cap_retry > 0:
                    return RateLimitCheckResult(allowed=False, retry_after_seconds=cap_retry)

            if user_bucket is None:
                user_bucket = deque()
                self._user_ip_failures[user_key] = user_bucket
            user_bucket.append(now)
            self._user_ip_failures.move_to_end(user_key)

            if ip_bucket is None:
                ip_bucket = deque()
                self._ip_failures[client_ip] = ip_bucket
            ip_bucket.append(now)
            self._ip_failures.move_to_end(client_ip)

            return RateLimitCheckResult(allowed=True, retry_after_seconds=0)

    def reset_on_success(self, *, client_ip: str, username: str) -> None:
        """Clear the per-(client_ip, normalized_username) failure counter after valid login."""
        norm_user = normalize_rate_limit_username(username)
        user_key = (client_ip, norm_user)
        with self._lock:
            self._user_ip_failures.pop(user_key, None)

    def bucket_counts(self) -> tuple[int, int]:
        """Diagnostic helper returning (user_ip_bucket_count, ip_bucket_count)."""
        with self._lock:
            return len(self._user_ip_failures), len(self._ip_failures)


login_rate_limiter = LoginRateLimiter()


def raise_rate_limit_exceeded(retry_after_seconds: int) -> None:
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=RATE_LIMIT_DETAIL,
        headers={"Retry-After": str(max(1, int(retry_after_seconds)))},
    )
