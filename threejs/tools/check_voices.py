"""Check Voices read permission without publishing workspace data or generating audio."""
import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener

from eleven import NoRedirect


def check():
    key = os.getenv('ELEVENLABS_API_KEY')
    if not key:
        raise SystemExit('Missing SMASH Actions secret')
    request = Request('https://api.elevenlabs.io/v2/voices?page_size=1',
                      headers={'xi-api-key': key, 'Accept': 'application/json'})
    try:
        with build_opener(NoRedirect).open(request, timeout=20) as response:
            data = json.load(response)
    except HTTPError as error:
        raise SystemExit(f'Voice check HTTP {error.code}. Check SMASH and Voices read access.') from None
    except (URLError, TimeoutError, ValueError):
        raise SystemExit('Voice check failed. Check connectivity and response format.') from None
    if not isinstance(data, dict) or not isinstance(data.get('voices'), list):
        raise SystemExit('Invalid voice response')
    print('Voice access OK.' if data['voices'] else 'Voice access OK. No voices available.')


if __name__ == '__main__':
    check()
