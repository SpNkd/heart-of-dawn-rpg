#!/usr/bin/env python3
"""Локальный сервер игры: статика + /api/ai (прокси ИИ-правок сюжета).

Запуск:  python3 server.py          -> http://localhost:8777/
Нужен ключ:  export OPENCODE_API_KEY=...   (для кнопки «AI-правка»)
"""
import json
import os
import urllib.request
from http.server import HTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
API_BASE = os.environ.get('OPENCODE_API_BASE', 'https://opencode.ai/inference/go/openai/v1')
MODEL = os.environ.get('OPENCODE_MODEL', 'mimo-v2.6-pro')

SYSTEM_PROMPT = (
    'Ты — редактор сценария фэнтезийной RPG. Ты получаешь фрагмент сюжета '
    '(JSON со сценой: title, bg, lines, choices) и инструкцию игрока. '
    'Верни ТОЛЬКО исправленный JSON того же формата, без пояснений и без markdown.'
)


def ai_edit(payload):
    key = os.environ.get('OPENCODE_API_KEY', '')
    if not key:
        raise RuntimeError('Не задана переменная OPENCODE_API_KEY — ИИ-правка недоступна')
    body = {
        'model': MODEL,
        'temperature': 0.8,
        'messages': [
            {'role': 'system', 'content': SYSTEM_PROMPT},
            {'role': 'user', 'content': (
                f"ИНСТРУКЦИЯ:\n{payload.get('instruction', '')}\n\n"
                f"ТЕКУЩИЙ ФРАГМЕНТ (JSON):\n{payload.get('text', '')}"
            )},
        ],
    }
    req = urllib.request.Request(
        API_BASE.rstrip('/') + '/chat/completions',
        data=json.dumps(body, ensure_ascii=False).encode('utf-8'),
        headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode('utf-8'))
    return data['choices'][0]['message']['content'].strip()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_POST(self):
        if self.path != '/api/ai':
            self.send_error(404)
            return
        try:
            n = int(self.headers.get('Content-Length', 0))
            payload = json.loads(self.rfile.read(n) or b'{}')
            self.send_json(200, {'text': ai_edit(payload)})
        except Exception as exc:  # игроку — понятный текст, в лог — traceback
            self.send_json(200, {'error': str(exc)})

    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        print('[server]', fmt % args)


if __name__ == '__main__':
    port = int(os.environ.get('PORT', '8777'))
    print(f'«Сердце Зари»: http://localhost:{port}/  (Ctrl+C — остановить)')
    HTTPServer(('127.0.0.1', port), Handler).serve_forever()
