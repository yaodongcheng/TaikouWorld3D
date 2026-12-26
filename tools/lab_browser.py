"""Offline lab checks. Bind to the current socket so a browser restart is safe."""
import json
import time


def connect(socket, *, gesture=False):
    def call(method, **params):
        ws = socket()
        ws.send(json.dumps(dict(id=1, method=method, params=params)))
        while True:
            event = json.loads(ws.recv())
            if event.get('method') == 'Runtime.exceptionThrown':
                raise RuntimeError(str(event['params']['exceptionDetails'].get('exception', event))[:1200])
            if event.get('method') == 'Runtime.consoleAPICalled' and event['params']['type'] == 'error':
                message = str(event['params']['args'])
                raise RuntimeError(message if len(message) <= 4900 else message[:3200] + '…' + message[-1700:])
            if 'error' in event:
                raise RuntimeError(event['error'])
            if event.get('id') == 1:
                return event['result']

    def js(expr):
        value = call('Runtime.evaluate', expression=expr, userGesture=gesture,
                     returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in value:
            raise RuntimeError(str(value)[:500])
        return value['result'].get('value')

    return call, js


def wait_for_dom(js, condition, timeout=20):
    stop = time.monotonic() + timeout
    while time.monotonic() < stop:
        if js(condition):
            return
        time.sleep(.06)
    raise RuntimeError(condition + ' ' + str(js('document.body?.innerText.slice(0,360)')))


def wait_for_stats(stats, fn, timeout=15):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = stats()
        if fn(value):
            return value
        time.sleep(.04)
    raise AssertionError(stats())
