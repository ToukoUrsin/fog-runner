"""Task 25: qodana.yaml excludes PyPep8Naming in the files that use the maths' single capital letters (P, E, L, ...).
This keeps that exclusion narrow: no function argument or local in pipeline/ or scripts/ may be anything but lowercase,
except one capital letter with an optional digit."""
import ast, glob, os, re

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
MATHS_LETTER = re.compile(r'[A-Z][0-9]?')

def sources():
    return sorted(glob.glob(os.path.join(ROOT, 'pipeline', '**', '*.py'), recursive=True)
                  + glob.glob(os.path.join(ROOT, 'scripts', '*.py')))

def stored(node):
    """Names a statement or comprehension binds."""
    if isinstance(node, (ast.Assign, ast.AugAssign, ast.AnnAssign, ast.For, ast.comprehension, ast.withitem)):
        return [n for n in ast.walk(node) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)]
    return []

def function_names(fn):
    """A function's arguments and the locals it binds (not names it declares global)."""
    declared = {g for n in ast.walk(fn) if isinstance(n, ast.Global) for g in n.names}
    args = [(a.arg, a.lineno) for a in fn.args.posonlyargs + fn.args.args + fn.args.kwonlyargs]
    local = [(n.id, n.lineno) for node in ast.walk(fn) for n in stored(node) if n.id not in declared]
    return args + local

def bad_names(path):
    tree = ast.parse(open(path).read(), path)
    out = set()
    for fn in ast.walk(tree):
        if isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
            for name, line in function_names(fn):
                if name != name.lower() and not MATHS_LETTER.fullmatch(name):
                    out.add('%s:%d %s' % (os.path.relpath(path, ROOT), line, name))
    return out

def test_the_pipeline_sources_are_found():
    assert any(p.endswith('lib.py') for p in sources())

def test_only_single_capitals_break_the_lowercase_rule():
    assert sorted(set().union(*(bad_names(p) for p in sources()))) == []

def test_a_multi_letter_capital_is_caught(tmp_path):
    f = tmp_path / 'sample.py'
    f.write_text('def f(P, Tw):\n    E0 = P\n    Ep = Tw\n    return E0, Ep\n')
    assert sorted(n.split(' ')[1] for n in bad_names(str(f))) == ['Ep', 'Tw']
