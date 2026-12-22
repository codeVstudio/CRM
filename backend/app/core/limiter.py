import sys

from slowapi import Limiter
from slowapi.util import get_remote_address

# Rate limiting is disabled while running under pytest so existing suites that
# log in many times from the same client are not throttled. Tests that verify
# limiting flip `limiter.enabled` on explicitly.
limiter = Limiter(key_func=get_remote_address, enabled="pytest" not in sys.modules)
