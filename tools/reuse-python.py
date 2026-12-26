"""Collect Python syntax fingerprints without importing the scanned programs."""
import ast
import copy
import hashlib
import json
import sys
import tarfile
from pathlib import Path


class Normalize(ast.NodeTransformer):
    def __init__(self):
        self.names = {}

    def visit_Name(self, node):
        node.id = self.names.setdefault(node.id, str(len(self.names)))
        return node

    def visit_Constant(self, node):
        if type(node.value) in (float, int):
            node.value = 0
        return node


def scan(file):
    tree = ast.parse(Path(file).read_text(encoding='utf-8-sig'), file)
    for fn in ast.walk(tree):
        if not isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        body = ast.Module(body=fn.body[int(ast.get_docstring(fn) is not None):], type_ignores=[])
        size = sum(1 for _ in ast.walk(body))
        if size < 40:
            continue
        syntax = ast.dump(Normalize().visit(copy.deepcopy(body)))
        yield dict(file=file, name=fn.name, line=fn.lineno, size=size,
                   key=hashlib.sha256(syntax.encode()).hexdigest())


if __name__ == '__main__':
    args = json.load(sys.stdin)
    modules = {}
    for archive in args['archives']:
        with tarfile.open(archive, 'r:gz') as package:
            manifest = json.load(package.extractfile('package/package.json'))
            for key, source in manifest['exports'].items():
                name = manifest['name'] + '@' + manifest['version'] + key[1:]
                code = package.extractfile('package/' + source.removeprefix('./')).read().decode()
                if modules.setdefault(name, code) != code:
                    raise ValueError('Different Astra sources for ' + name)
    print(json.dumps(dict(modules=modules, functions=[
        entry for file in args['paths'] for entry in scan(file)])))
